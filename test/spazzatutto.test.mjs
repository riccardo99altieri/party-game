// Regole di Spazzatutto: parabola del salto, collisioni braccio rosso/blu,
// caduta in acqua, restringimento della pedana, attivazione blu e determinismo.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA,
  R_PERNO,
  R_GIOC,
  T_BLU,
  T_USCITA,
  INIZIO_STRINGE,
  FINE_STRINGE,
  FATTORE_MIN,
  Z_SOPRA_ROSSO,
  Z_TOCCA_BLU,
  STORDITO,
  IMMUNE,
  AVVISO_TURBO,
  DURATA_TURBO,
  creaStatoArena,
  creaProgrammaMotore,
  raggioArena,
  statoBracci,
  distanzaDaBraccio,
  creaGiocatore,
  salta,
  passoGiocatore,
  collisioniGiocatori,
  controllaBracci,
  calcolaGruppi,
} from '../public/games/spazzatutto/regole.js';

test('parabola del salto: supera Z_SOPRA_ROSSO e ritorna a terra (z = 0)', () => {
  const q = creaGiocatore('a', 240, 0);
  assert.equal(q.z, 0);
  assert.equal(salta(q), true);
  assert.equal(salta(q), false, 'doppio salto in aria non consentito');

  let zMax = 0;
  let tornatoATerra = false;
  const dt = 1 / 60;
  for (let i = 0; i < 60; i++) {
    passoGiocatore(q, dt, 480);
    if (q.z > zMax) zMax = q.z;
    if (i > 5 && q.z === 0) {
      tornatoATerra = true;
      break;
    }
  }
  assert.ok(zMax > Z_SOPRA_ROSSO + 30, `altezza massima troppo bassa: ${zMax}`);
  assert.equal(tornatoATerra, true, 'il giocatore non è atterrato');
  assert.equal(q.vz, 0);
});

test('non si può saltare mentre si è storditi o eliminati', () => {
  const q = creaGiocatore('a', 240, 0);
  q.stordito = 0.2;
  assert.equal(salta(q), false);
  q.stordito = 0;
  q.vivo = false;
  assert.equal(salta(q), false);
});

test('a terra (z = 0) colpisce il braccio rosso ma MAI il braccio blu', () => {
  const bracci = {
    rosso: { a: 0, w: 1.2 },
    blu: { a: Math.PI, w: -1.1, k: 1 },
    bluAttivo: true,
    avviso: 0,
    turbo: false,
    incroci: [],
  };

  // Caso 1: a terra sul braccio rosso
  const q1 = creaGiocatore('a', 240, 0);
  const colpiR = controllaBracci([q1], bracci, 480);
  assert.equal(colpiR.length, 1);
  assert.equal(colpiR[0].colore, 'rosso');
  assert.equal(colpiR[0].q, q1);
  assert.equal(q1.stordito, STORDITO);
  assert.equal(q1.immune, IMMUNE);
  assert.ok(Math.hypot(q1.vx, q1.vy) > 350, 'manca la spinta fisica');

  // Immunità: secondo controllo immediato non colpisce di nuovo
  assert.equal(controllaBracci([q1], bracci, 480).length, 0);

  // Caso 2: a terra esattamente sotto il braccio blu
  const q2 = creaGiocatore('b', -240, 0);
  assert.equal(controllaBracci([q2], bracci, 480).length, 0, 'chi è a terra non deve essere colpito dal braccio blu');
});

test('in salto (z >= Z_SOPRA_ROSSO) scavalca il rosso ma viene colpito dal blu', () => {
  const bracci = {
    rosso: { a: 0, w: 1.2 },
    blu: { a: Math.PI, w: -1.1, k: 1 },
    bluAttivo: true,
    avviso: 0,
    turbo: false,
    incroci: [],
  };

  const qR = creaGiocatore('a', 250, 0);
  qR.z = Z_SOPRA_ROSSO + 6;
  assert.equal(controllaBracci([qR], bracci, 480).length, 0, 'doveva scavalcare il braccio rosso');

  const qB = creaGiocatore('b', -250, 0);
  qB.z = Z_TOCCA_BLU + 10;
  const colpiB = controllaBracci([qB], bracci, 480);
  assert.equal(colpiB.length, 1);
  assert.equal(colpiB[0].colore, 'blu');
  assert.ok(Math.hypot(qB.vx, qB.vy) > 300, 'il braccio blu deve imprimere una spinta');
});

test('distanzaDaBraccio e pilone centrale solido', () => {
  assert.ok(Math.abs(distanzaDaBraccio(200, 15, 0, 400) - 15) < 1e-9);
  assert.ok(Math.abs(distanzaDaBraccio(500, 0, 0, 400) - 100) < 1e-9);

  const q = creaGiocatore('a', 10, 0);
  q.vx = -200;
  passoGiocatore(q, 1 / 60, 480);
  assert.ok(Math.hypot(q.x, q.y) >= R_PERNO + R_GIOC - 1e-6);
});

test('caduta oltre raggioArena e ordinamento della classifica finale', () => {
  const a = creaGiocatore('a', 495, 0);
  const b = creaGiocatore('b', 200, 0);
  const c = creaGiocatore('c', -200, 0);
  const d = creaGiocatore('d', 0, 200);

  // a oltre il raggio attuale cade in acqua
  assert.equal(passoGiocatore(a, 1 / 60, 480), true);
  a.vivo = false;
  a.caduta = 12.4;

  // b eliminato dopo, c e d ancora vivi (1° posto a pari merito)
  b.vivo = false;
  b.caduta = 31.8;

  const { gruppi, dettagli } = calcolaGruppi([a, b, c, d]);
  assert.deepEqual(gruppi, [['c', 'd'], ['b'], ['a']]);
  assert.match(dettagli.c, /Asciutto/);
  assert.match(dettagli.a, /12,4/);

  // Pareggio entro 0,05 s tra due eliminati
  b.caduta = 31.82;
  a.caduta = 31.80;
  const pari = calcolaGruppi([a, b, c]);
  assert.deepEqual(pari.gruppi, [['c'], ['b', 'a']]);
});

test('carambola elastica tra un giocatore in volo e uno vicino', () => {
  const a = creaGiocatore('a', 200, 0);
  const b = creaGiocatore('b', 240, 0);
  a.vx = 600;
  a.volo = 0.4;
  const urti = collisioniGiocatori([a, b], 1 / 60);
  assert.equal(urti.length, 1);
  assert.ok(b.vx > 200, 'il compagno colpito deve essere spinto via');
  assert.ok(b.volo > 0, 'il compagno deve entrare in stato di volo');
});

test('restringimento pedana, attivazione braccio blu e determinismo per seme', () => {
  const s1 = creaStatoArena(8, 4242);
  const s2 = creaStatoArena(8, 4242);
  const s3 = creaStatoArena(8, 9999);

  assert.equal(raggioArena(s1.r0, 0), s1.r0);
  assert.equal(raggioArena(s1.r0, INIZIO_STRINGE), s1.r0);
  assert.ok(Math.abs(raggioArena(s1.r0, FINE_STRINGE) - s1.r0 * FATTORE_MIN) < 1e-9);
  assert.equal(raggioArena(s1.r0, DURATA), s1.r0 * FATTORE_MIN);

  // Prima di T_BLU il braccio blu non è attivo
  const bPrima = statoBracci(s1, T_BLU - 0.5);
  assert.equal(bPrima.bluAttivo, false);
  assert.equal(bPrima.blu.k, 0);

  // Dopo T_BLU + T_USCITA il braccio blu è completamente esteso e gira nel verso opposto
  const bDopo = statoBracci(s1, T_BLU + T_USCITA + 1);
  assert.equal(bDopo.bluAttivo, true);
  assert.equal(bDopo.blu.k, 1);
  assert.ok(bDopo.rosso.w > 0 && bDopo.blu.w < 0);
  assert.equal(bDopo.incroci.length, 2, 'devono essere calcolati i 2 prossimi incroci a forbice');

  // Determinismo a parità di seme
  assert.deepEqual(statoBracci(s1, 41.3), statoBracci(s2, 41.3));
  assert.notEqual(statoBracci(s1, 41.3).rosso.a, statoBracci(s3, 41.3).rosso.a);

  // Eventi motore turbo dopo i 35 s
  const eventi = creaProgrammaMotore(4242);
  assert.ok(eventi.length >= 2);
  for (const ev of eventi) {
    assert.ok(ev.avviso >= 35);
    assert.ok(Math.abs(ev.inizio - ev.avviso - AVVISO_TURBO) < 1e-9);
    assert.ok(Math.abs(ev.fine - ev.inizio - DURATA_TURBO) < 1e-9);
  }
});
