// Regole dell'Uomo Nero: labirinto, movimento, luce, presa AFFERRA e punti.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  config,
  generaMappa,
  creaLab,
  distanze,
  indice,
  aperto,
  muovi,
  vede,
  nelCono,
  nelRaggioAfferra,
  bersaglioAfferra,
  codifica,
  decodifica,
  scegliRuoli,
  punteggi,
  AFFERRA,
  EST,
  OVEST,
} from '../public/games/uomonero/regole.js';

test('scaling per numero di giocatori', () => {
  assert.deepEqual([3, 4, 5, 6, 8, 10, 12, 16].map((n) => config(n).batterie), [3, 4, 5, 6, 6, 7, 8, 10]);
  assert.deepEqual([3, 6, 7, 10, 11, 16].map((n) => config(n).durata), [90, 90, 120, 120, 150, 150]);
  assert.deepEqual([3, 4, 6, 7, 16].map((n) => config(n).vite), [3, 2, 2, 1, 1]);
  assert.equal(config(6).echi, 0);
  assert.equal(config(9).echi, 0);
  assert.ok(config(10).echi >= 1 && config(16).echi <= 5);
  assert.equal(config(4).poteri, undefined);
});

test('labirinto: tutto raggiungibile, batterie e uscita al loro posto, stesso seme = stessa mappa', () => {
  for (const n of [3, 8, 16]) {
    for (let seme = 1; seme <= 20; seme++) {
      const cfg = config(n);
      const m = generaMappa(seme * 7919, cfg, n - 1);
      const d = distanze(m.lab, ...m.partenze[0]);
      assert.ok(d.every((v) => v >= 0), 'ogni casella è raggiungibile');
      assert.equal(m.batterie.length, cfg.batterie);
      assert.equal(new Set(m.batterie.map((b) => b.join())).size, cfg.batterie, 'batterie in caselle diverse');
      assert.equal(m.uscita[0], cfg.colonne - 1, "l'uscita è sul muro di destra");
      assert.equal(m.partenze.length, n - 1);
      // i muri sono coerenti dai due lati
      for (let y = 0; y < m.lab.rig; y++) for (let x = 0; x + 1 < m.lab.col; x++) assert.equal(aperto(m.lab, x, y, 1, 0), aperto(m.lab, x + 1, y, -1, 0));
    }
  }
  const a = generaMappa(42, config(8), 7);
  const b = generaMappa(42, config(8), 7);
  assert.equal(codifica(a.lab), codifica(b.lab));
  assert.deepEqual(decodifica(codifica(a.lab), a.lab.col, a.lab.rig).celle, a.lab.celle);
});

test('movimento nei corridoi: niente muri attraversati, ci si ferma al centro', () => {
  const { lab, partenze } = generaMappa(123, config(4), 3);
  const e = { cx: partenze[0][0], cy: partenze[0][1], dir: null, k: 0, vuole: [0, 0], x: 0, y: 0 };
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]];
  for (let i = 0; i < 3000; i++) {
    if (i % 25 === 0) e.vuole = dirs[Math.floor(Math.random() * dirs.length)];
    const prima = [e.cx, e.cy];
    muovi(lab, e, 0.1);
    const passo = [e.cx - prima[0], e.cy - prima[1]];
    if (passo[0] || passo[1]) assert.ok(Math.abs(passo[0]) + Math.abs(passo[1]) === 1 && aperto(lab, prima[0], prima[1], ...passo), 'passo tra caselle collegate');
  }
  e.vuole = [0, 0];
  for (let i = 0; i < 20; i++) muovi(lab, e, 0.1);
  assert.equal(e.dir, null);
  assert.equal(e.x, e.cx + 0.5);
});

test('la luce non passa i muri', () => {
  const { lab } = generaMappa(99, config(4), 3);
  for (let y = 0; y < lab.rig; y++) {
    for (let x = 0; x + 1 < lab.col; x++) {
      assert.equal(vede(lab, x + 0.5, y + 0.5, x + 1.5, y + 0.5), aperto(lab, x, y, 1, 0));
    }
  }
  // cono: dentro solo davanti
  const x = lab.celle.findIndex((v, i) => aperto(lab, i % lab.col, Math.floor(i / lab.col), 1, 0));
  const cx = x % lab.col;
  const cy = Math.floor(x / lab.col);
  assert.ok(nelCono(lab, { x: cx + 0.5, y: cy + 0.5, ang: 0 }, cx + 1.5, cy + 0.5));
  assert.ok(!nelCono(lab, { x: cx + 0.5, y: cy + 0.5, ang: Math.PI }, cx + 1.5, cy + 0.5));
  assert.equal(indice(lab, cx, cy), x);
});

test('AFFERRA: colpisce solo davanti entro il raggio, senza muri in mezzo, e sceglie il più vicino', () => {
  const lab = creaLab(3, 1, new Uint8Array([EST, OVEST | EST, OVEST]));
  const boss = { x: 1.5, y: 0.5, ang: 0 };
  assert.ok(nelRaggioAfferra(lab, boss, 1.5 + AFFERRA.raggio - 0.1, 0.5), 'davanti entro il raggio');
  assert.ok(!nelRaggioAfferra(lab, boss, 1.5 + AFFERRA.raggio + 0.1, 0.5), 'fuori raggio');
  assert.ok(!nelRaggioAfferra(lab, boss, 1.5 - (AFFERRA.vicino + 0.2), 0.5), 'dietro fuori dal contatto diretto');
  assert.ok(nelRaggioAfferra(lab, boss, 1.5 - (AFFERRA.vicino - 0.1), 0.5), 'a contatto diretto prende comunque');
  const chiuso = creaLab(3, 1, new Uint8Array([EST, OVEST, 0]));
  assert.ok(!nelRaggioAfferra(chiuso, boss, 2.4, 0.5), 'un muro in mezzo blocca la presa');

  const lontano = { id: 'l', x: 2.6, y: 0.5 };
  const vicino = { id: 'v', x: 2.1, y: 0.5 };
  const dietro = { id: 'd', x: 0.8, y: 0.5 };
  assert.equal(bersaglioAfferra(lab, boss, [lontano, dietro, vicino]), vicino);
  assert.equal(bersaglioAfferra(lab, boss, [dietro]), null);
});

test('ruoli: un solo Uomo Nero, nel torneo chi è più indietro', () => {
  const g = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const r = scegliRuoli(g, { punti: { a: 5, b: 1, c: 3, d: 9 } });
  assert.equal(Object.values(r).filter((x) => x === 'uomonero').length, 1);
  assert.equal(r.b, 'uomonero');
  assert.equal(scegliRuoli(g, { escludi: ['a', 'b', 'c'] }).d, 'uomonero');
});

test("punti: l'Uomo Nero sta sotto chi scappa e sopra chi ha preso", () => {
  const sopr = [
    { id: 'a', fuggito: true, preso: false, batterie: 2 },
    { id: 'b', fuggito: false, preso: true, batterie: 1 },
    { id: 'c', fuggito: false, preso: true, batterie: 0 },
  ];
  const r = punteggi({ boss: 'x', sopr });
  assert.equal(r.punti.a, 6);
  assert.ok(r.punti.x < r.punti.a && r.punti.x > r.punti.b);
  const notte = punteggi({ boss: 'x', sopr: sopr.map((s) => ({ ...s, fuggito: false })) });
  assert.ok(notte.notte && notte.punti.x === 7);
  const tutti = punteggi({ boss: 'x', sopr: sopr.map((s) => ({ ...s, fuggito: true })) });
  assert.equal(tutti.punti.x, 0);
});
