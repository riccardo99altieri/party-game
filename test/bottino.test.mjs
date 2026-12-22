// Test unitari per le regole pure di Bottino Pesante.

import test from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../public/shared/util.js';
import {
  LARG,
  ALT,
  CENTRO_X,
  CENTRO_Y,
  R_FONTANA,
  CASSEFORTI,
  R_CASSA,
  VEL_BASE,
  VEL_MIN_FATTORE,
  T_SCATTO,
  T_IMMUNE,
  T_INCIAMPO,
  T_STORDITO,
  T_BLOCCO_PEZZO,
  PERIODO_CASSA,
  PREAVVISO_CASSA,
  MAX_PEZZI,
  TESORI,
  creaGiocatore,
  pesoPila,
  valorePila,
  velocitaPerPeso,
  partenze,
  statoCasseforti,
  avviaSpallata,
  muoviGiocatore,
  risolviUrtoSpallata,
  rubaBottino,
  aggiornaTesoro,
  tentaRaccolta,
  tentaDeposito,
  calcolaRisultato,
} from '../public/games/bottino/regole.js';

test('la velocità cala monotonicamente col peso fino al minimo previsto (55%)', () => {
  let prec = velocitaPerPeso(0);
  assert.equal(prec, VEL_BASE);
  for (let p = 1; p <= 20; p++) {
    const v = velocitaPerPeso(p);
    assert.ok(v <= prec, `peso ${p}: ${v} deve essere <= ${prec}`);
    assert.ok(v >= VEL_BASE * VEL_MIN_FATTORE - 1e-9);
    prec = v;
  }
  assert.ok(velocitaPerPeso(1) < velocitaPerPeso(0));
  assert.ok(velocitaPerPeso(10) < velocitaPerPeso(5));
  assert.equal(velocitaPerPeso(10), VEL_BASE * (1 - 10 * 0.032));
  assert.equal(velocitaPerPeso(30), VEL_BASE * VEL_MIN_FATTORE);
});

test('cassaforte chiusa non deposita nulla; cassaforte aperta trasferisce tutto e azzera il peso', () => {
  const s3 = statoCasseforti(0, 3);
  assert.equal(s3.aperte.length, 1);
  const s12 = statoCasseforti(0, 12);
  assert.equal(s12.aperte.length, 2);
  // da 8 a 16 devono essere opposte (0 e 2 oppure 1 e 3)
  assert.equal(Math.abs(s12.aperte[0] - s12.aperte[1]), 2);

  // preavviso negli ultimi 2.5 s del ciclo
  const pre = statoCasseforti(PERIODO_CASSA - PREAVVISO_CASSA + 0.5, 5);
  assert.ok(pre.avviso > 0 && pre.avviso < 1);
  assert.notDeepEqual(pre.aperte, pre.prossime);

  const chiusaIdx = [0, 1, 2, 3].find((i) => !s3.aperte.includes(i));
  const apertaIdx = s3.aperte[0];
  const q = creaGiocatore('g1', CASSEFORTI[chiusaIdx].x, CASSEFORTI[chiusaIdx].y);
  q.pila.push(TESORI.diamante, TESORI.lingotto);
  assert.equal(valorePila(q), 8);
  assert.equal(pesoPila(q), 5);

  assert.equal(tentaDeposito(q, s3.aperte), null, 'su botola chiusa non deposita');
  assert.equal(q.cassaforte, 0);
  assert.equal(q.pila.length, 2);

  q.x = CASSEFORTI[apertaIdx].x + R_CASSA * 0.5;
  q.y = CASSEFORTI[apertaIdx].y;
  const dep = tentaDeposito(q, s3.aperte);
  assert.ok(dep, 'su botola aperta deve depositare');
  assert.equal(dep.valore, 8);
  assert.equal(dep.pezzi, 2);
  assert.equal(q.cassaforte, 8);
  assert.equal(q.pila.length, 0);
  assert.equal(pesoPila(q), 0);
});

test('spallata a segno fa cadere metà bottino (priorità ai più preziosi), blocca la vittima e dà immunità', () => {
  const rng = seeded(42).next;
  const a = creaGiocatore('att', 10, 10);
  const v = creaGiocatore('vit', 11.4, 10);
  v.pila.push(TESORI.moneta, TESORI.lingotto, TESORI.diamante, TESORI.moneta, TESORI.lingotto);
  // 5 pezzi -> ceil(5/2) = 3 caduti: diamante, lingotto, lingotto!
  assert.equal(avviaSpallata(a, 1, 0), true);
  assert.ok(a.scatto > 0);
  assert.ok(a.cd > 0);

  const hits = risolviUrtoSpallata(a, [a, v], rng);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].vittima.id, 'vit');
  const caduti = hits[0].rubati;
  assert.equal(caduti.length, 3);
  const tipi = caduti.map((t) => t.tipo).sort();
  assert.deepEqual(tipi, ['diamante', 'lingotto', 'lingotto']);
  assert.equal(v.pila.length, 2);
  assert.deepEqual(v.pila.map((p) => p.tipo), ['moneta', 'moneta']);
  assert.equal(v.stordito, T_STORDITO);
  assert.equal(v.immune, T_IMMUNE);

  // Niente bullismo a catena mentre la vittima è immune
  const a2 = creaGiocatore('att2', 11, 10);
  avviaSpallata(a2, 1, 0);
  assert.equal(risolviUrtoSpallata(a2, [a2, v], rng).length, 0);

  // La vittima non può riprendere subito i pezzi caduti, anche quando atterrano
  const ts = caduti[0];
  assert.equal(ts.bloccoChi, 'vit');
  assert.equal(ts.bloccoPer, T_BLOCCO_PEZZO);
  aggiornaTesoro(ts, 0.6); // atterra ma è ancora bloccato (0.6 < 0.9)
  v.x = ts.x;
  v.y = ts.y;
  v.stordito = 0;
  assert.equal(tentaRaccolta(v, ts), false, 'la vittima non può riprendere prima di 0.9 s');

  // Un altro giocatore invece può prenderlo subito appena atterra
  const terzo = creaGiocatore('terzo', ts.x, ts.y);
  assert.equal(tentaRaccolta(terzo, ts), true, 'un terzo giocatore può raccoglierlo');
  assert.equal(terzo.pila.length, 1);

  // Dopo 0.9 s il blocco scade
  const ts2 = caduti[1];
  aggiornaTesoro(ts2, 1.0);
  v.x = ts2.x;
  v.y = ts2.y;
  assert.equal(tentaRaccolta(v, ts2), true, 'dopo 0.9 s la vittima può riprendere');

  // Finendo lo scatto avendo colpito almeno 1 bersaglio NON scatta l'inciampo
  muoviGiocatore(a, T_SCATTO + 0.05);
  assert.equal(a.inciampo, 0);
});

test('spallata a vuoto attiva l’inciampo a fine scatto', () => {
  const a = creaGiocatore('solo', 10, 10);
  assert.equal(avviaSpallata(a, 1, 0), true);
  let inciampato = false;
  for (let i = 0; i < 20; i++) {
    const r = muoviGiocatore(a, 0.02);
    if (r.inciampato) inciampato = true;
  }
  assert.equal(inciampato, true);
  assert.ok(a.inciampo > 0 && a.inciampo <= T_INCIAMPO);
  // mentre è inciampato non può rilanciare spallata e cammina più lento
  assert.equal(avviaSpallata(a, 1, 0), false);
});

test('rubaBottino svuota 1 pezzo su 1 e gestisce pila vuota', () => {
  const rng = seeded(7).next;
  const v = creaGiocatore('v', 20, 5);
  assert.deepEqual(rubaBottino(v, 0, rng), []);
  v.pila.push(TESORI.moneta);
  const dropped = rubaBottino(v, 0, rng);
  assert.equal(dropped.length, 1);
  assert.equal(v.pila.length, 0);
});

test('limite massimo 10 pezzi trasportabili', () => {
  const q = creaGiocatore('max', 10, 10);
  for (let i = 0; i < MAX_PEZZI; i++) q.pila.push(TESORI.moneta);
  const extra = { id: 999, tipo: 'diamante', valore: 5, peso: 3, x: 10, y: 10, tVolo: 1, durVolo: 0.5, bloccoChi: null, bloccoPer: 0 };
  assert.equal(tentaRaccolta(q, extra), false);
  assert.equal(q.pila.length, MAX_PEZZI);
});

test('partenze simmetriche dentro l’arena per 3, 8 e 16 giocatori', () => {
  for (const n of [3, 8, 16]) {
    const p = partenze(n);
    assert.equal(p.length, n);
    const distCentro = p.map((q) => Math.hypot(q.x - CENTRO_X, q.y - CENTRO_Y));
    const dVicini = p.map((q, i) => {
      const succ = p[(i + 1) % n];
      return Math.hypot(succ.x - q.x, succ.y - q.y);
    });
    for (const q of p) {
      assert.ok(q.x > 2 && q.x < LARG - 2);
      assert.ok(q.y > 2 && q.y < ALT - 2);
      assert.ok(Math.hypot(q.x - CENTRO_X, q.y - CENTRO_Y) > R_FONTANA + 2);
    }
    for (const d of distCentro) assert.ok(Math.abs(d - distCentro[0]) < 1e-6, 'tutti alla stessa distanza dalla fontana');
    for (const d of dVicini) assert.ok(Math.abs(d - dVicini[0]) < 1e-6, 'tutti equidistanti dai vicini');
  }
});

test('classifica finale: contano solo i punti in cassaforte con spareggio sul bottino in mano', () => {
  const a = creaGiocatore('a');
  a.cassaforte = 10;
  a.pila = [TESORI.moneta]; // 1 in mano -> 10.01

  const b = creaGiocatore('b');
  b.cassaforte = 10;
  b.pila = [TESORI.diamante]; // 5 in mano -> 10.05

  const c = creaGiocatore('c');
  c.cassaforte = 11;
  c.pila = []; // 11.00

  const d = creaGiocatore('d');
  d.cassaforte = 0;
  d.pila = [TESORI.diamante, TESORI.diamante, TESORI.diamante]; // 15 in mano ma 0 in cassa!

  const { gruppi, dettagli } = calcolaRisultato([a, b, c, d]);
  assert.deepEqual(gruppi, [['c'], ['b'], ['a'], ['d']]);
  assert.equal(dettagli.c, '11 in cassa');
  assert.equal(dettagli.b, '10 in cassa (+5 in mano)');
  assert.equal(dettagli.a, '10 in cassa (+1 in mano)');
  assert.equal(dettagli.d, '0 in cassa (+15 in mano)');
});
