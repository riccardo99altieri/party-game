// Test unitari per le regole pure di Alveare Cadente.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  T_GRAZIA,
  T_CROLLO_FINALE,
  T_INCRINA,
  T_URTO_BALZO,
  T_RICRESCITA,
  COYOTE_TIME,
  DURATA_BALZO,
  RICARICA_BALZO,
  raggioAlveare,
  chiaveHex,
  distHex,
  hexAPiano,
  pianoAHex,
  viciniHex,
  creaPartita,
  incrinaEsagono,
  avviaBalzo,
  aggiornaPartita,
  classificaFinale,
} from '../public/games/alveare/regole.js';

function avanza(mondo, secondi, dt = 1 / 60) {
  const passi = Math.round(secondi / dt);
  const eventi = [];
  for (let i = 0; i < passi; i++) {
    eventi.push(...aggiornaPartita(mondo, dt));
  }
  return eventi;
}

test('geometria esagonale: conversioni hexAPiano <-> pianoAHex e conteggio celle', () => {
  assert.equal(raggioAlveare(3), 5);
  assert.equal(raggioAlveare(8), 5);
  assert.equal(raggioAlveare(9), 6);
  assert.equal(raggioAlveare(16), 6);

  const m8 = creaPartita(Array.from({ length: 8 }, (_, i) => `g${i}`), 123);
  const m9 = creaPartita(Array.from({ length: 9 }, (_, i) => `g${i}`), 123);
  assert.equal(m8.celle.size, 91);
  assert.equal(m9.celle.size, 127);

  for (const c of m9.listaCelle) {
    const p = hexAPiano(c.q, c.r);
    const back = pianoAHex(p.x, p.y);
    assert.equal(back.q, c.q);
    assert.equal(back.r, c.r);
    assert.ok(distHex(c.q, c.r) <= 6);
    assert.equal(viciniHex(c.q, c.r).length, 6);
  }
});

test('partenze simmetriche e distinte per 3, 8 e 16 giocatori', () => {
  for (const n of [3, 8, 16]) {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const mondo = creaPartita(ids, 42);
    const celleUsate = new Set();
    const distanze = [];
    for (const g of mondo.giocatori) {
      const h = pianoAHex(g.x, g.y);
      const k = chiaveHex(h.q, h.r);
      assert.equal(celleUsate.has(k), false, `esagono duplicato per n=${n}`);
      celleUsate.add(k);
      assert.ok(mondo.celle.has(k), 'giocatore fuori dall’alveare');
      distanze.push(Math.hypot(g.x, g.y));
    }
    const minD = Math.min(...distanze);
    const maxD = Math.max(...distanze);
    // Su griglia esagonale discreta i centri scelti attorno al cerchio sono tutti vicini a rSpawn.
    assert.ok(maxD - minD < 1.5, `partenze troppo sbilanciate per n=${n}: min=${minD.toFixed(2)}, max=${maxD.toFixed(2)}`);
  }
});

test('calpestio dopo T_GRAZIA incrina e fa crollare dopo 1.4 s; ricrescita prima di 40 s e stop dopo 40 s', () => {
  const mondo = creaPartita(['a', 'b', 'c'], 7);
  const a = mondo.perId.get('a');
  const b = mondo.perId.get('b');
  const c = mondo.perId.get('c');
  const startHex = pianoAHex(a.x, a.y);
  const cella = mondo.celle.get(chiaveHex(startHex.q, startHex.r));

  // Manteniamo 'b' e 'c' in movimento in un anello di volo virtuale per non far finire la partita prima del test di ricrescita
  const mantieniAltri = () => {
    b.z = 1; b.inBalzo = false; b.fuoriDa = 0; b.vivo = true;
    c.z = 1; c.inBalzo = false; c.fuoriDa = 0; c.vivo = true;
    mondo.fineTra = -1;
    mondo.finito = false;
  };
  mantieniAltri();

  // Durante T_GRAZIA gli esagoni restano intatti e nessuno cade
  avanza(mondo, 1.0);
  assert.equal(cella.stato, 'intatto');
  assert.equal(a.vivo, true);

  // Supera T_GRAZIA: l'esagono sotto 'a' si incrina e dopo ~1.4 s crolla
  avanza(mondo, T_GRAZIA - mondo.t + 0.05);
  assert.equal(cella.stato, 'incrinato');
  avanza(mondo, T_INCRINA + 0.05);
  assert.equal(cella.stato, 'caduto');
  assert.equal(cella.definitivo, false);

  // Dopo coyote time il giocatore fermo sul buco cade
  avanza(mondo, COYOTE_TIME + 0.05);
  assert.equal(a.vivo, false);

  // Prima di 40 s la cella ricresce dopo T_RICRESCITA
  avanza(mondo, T_RICRESCITA + 0.1);
  assert.equal(cella.stato, 'intatto');

  // Dopo T_CROLLO_FINALE (40 s) la cella crollata non ricresce più
  mondo.t = T_CROLLO_FINALE + 0.1;
  incrinaEsagono(cella, T_INCRINA);
  avanza(mondo, T_INCRINA + 0.1);
  assert.equal(cella.stato, 'caduto');
  assert.equal(cella.definitivo, true);
  avanza(mondo, T_RICRESCITA + 2.0);
  assert.equal(cella.stato, 'caduto');
});

test('durante BALZO (z > 0) sorvola i buchi e l’atterraggio incrina i 6 esagoni adiacenti', () => {
  const mondo = creaPartita(['a', 'b', 'c'], 99);
  const a = mondo.perId.get('a');
  const b = mondo.perId.get('b');
  const c = mondo.perId.get('c');

  // Mettiamo 'a' al centro (0,0) e 'b','c' in disparte; rimuoviamo i due esagoni davanti (1,0) e (2,0)
  const p0 = hexAPiano(0, 0);
  a.x = p0.x;
  a.y = p0.y;
  a.dirX = 1;
  a.dirY = 0;
  a.jx = 1;
  a.jy = 0;
  const pB = hexAPiano(-3, 0);
  b.x = pB.x; b.y = pB.y;
  const pC = hexAPiano(0, -3);
  c.x = pC.x; c.y = pC.y;

  const h1 = mondo.celle.get(chiaveHex(1, 0));
  const h2 = mondo.celle.get(chiaveHex(2, 0));
  h1.stato = 'caduto'; h1.timer = 10;
  h2.stato = 'caduto'; h2.timer = 10;

  mondo.t = T_GRAZIA + 0.1;
  assert.equal(avviaBalzo(mondo, 'a'), true);
  assert.equal(avviaBalzo(mondo, 'a'), false, 'non può saltare mentre è in volo');
  assert.equal(a.ricaricaBalzo, RICARICA_BALZO);

  // Avanza a metà salto: deve essere in aria (z > 0) sopra il buco senza cadere
  avanza(mondo, DURATA_BALZO * 0.5);
  assert.ok(a.z > 0.5, `quota attesa > 0.5, ricevuta ${a.z}`);
  assert.equal(a.vivo, true);

  // Completa il salto fino all'atterraggio
  avanza(mondo, DURATA_BALZO * 0.6);
  assert.equal(a.inBalzo, false);
  assert.equal(a.z, 0);
  assert.equal(a.vivo, true);

  const atterr = pianoAHex(a.x, a.y);
  for (const v of viciniHex(atterr.q, atterr.r)) {
    const vc = mondo.celle.get(chiaveHex(v.q, v.r));
    if (!vc || vc.stato === 'caduto') continue;
    assert.equal(vc.stato, 'incrinato', `vicino ${v.q},${v.r} non incrinato`);
    assert.ok(vc.timer <= T_URTO_BALZO + 1e-6, `timer vicino troppo alto: ${vc.timer}`);
  }
});

test('classificaFinale ordina prima i sopravvissuti a pari merito poi i caduti in ordine inverso', () => {
  const mondo = creaPartita(['a', 'b', 'c', 'd', 'e'], 1);
  const [a, b, c, d, e] = mondo.giocatori;

  a.vivo = true;
  b.vivo = true;

  c.vivo = false;
  c.tCaduta = 22.4;

  d.vivo = false;
  d.tCaduta = 15.2;

  e.vivo = false;
  e.tCaduta = 15.2;

  const { gruppi, dettagli } = classificaFinale(mondo);
  assert.deepEqual(gruppi, [['a', 'b'], ['c'], ['d', 'e']]);
  assert.equal(dettagli.a, '🏆 Sopravvissuto!');
  assert.equal(dettagli.c, '🍯 Caduto a 22.4 s');
  assert.equal(dettagli.d, '🍯 Caduto a 15.2 s');
});
