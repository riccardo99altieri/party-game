// Regole di Mungi Mungi: programma delle mucche, tirate alternate, calci.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DURATA, LITRI_TIRO, TOLLERANZA, CALCIO_LITRI, STORDITO, programma, faseA, nuovoMungitore, tira } from '../public/games/mungi/regole.js';

const fasi = [
  { tipo: 'calma', da: 0, a: 5 },
  { tipo: 'avviso', da: 5, a: 6 },
  { tipo: 'guarda', da: 6, a: 8 },
  { tipo: 'calma', da: 8, a: 99 },
];

test('la mucca si gira sempre dopo un avviso, e copre tutta la partita', () => {
  let finte = 0;
  for (let seme = 1; seme <= 60; seme++) {
    const f = programma(seme);
    assert.deepEqual(f, programma(seme));
    assert.equal(f[0].tipo, 'calma');
    assert.ok(f.at(-1).a >= DURATA);
    f.forEach((x, i) => {
      if (i) assert.equal(x.da, f[i - 1].a);
      if (x.tipo === 'guarda') assert.equal(f[i - 1].tipo, 'avviso');
      if (x.tipo === 'avviso' && f[i + 1]?.tipo === 'calma') finte++;
    });
    assert.ok(f.filter((x) => x.tipo === 'guarda' && x.da < DURATA).length >= 4);
  }
  assert.ok(finte > 10);
  assert.equal(faseA(fasi, 5.5).tipo, 'avviso');
});

test('bisogna alternare sinistra e destra', () => {
  const q = nuovoMungitore();
  assert.equal(tira(q, 1, 1, fasi), 'ok');
  assert.equal(tira(q, 1, 1.3, fasi), 'stesso');
  assert.equal(tira(q, 0, 1.6, fasi), 'ok');
  assert.equal(tira(q, 1, 1.61, fasi), 'niente', 'troppo ravvicinate');
  assert.ok(Math.abs(q.litri - 2 * LITRI_TIRO) < 1e-9);
});

test('se la mucca guarda: prima la tolleranza, poi il calcio', () => {
  const q = nuovoMungitore();
  q.litri = 4;
  assert.equal(tira(q, 0, 5.5, fasi), 'ok', "durante l'avviso si può ancora mungere");
  assert.equal(tira(q, 1, 6 + TOLLERANZA - 0.05, fasi), 'ok');
  const prima = q.litri;
  assert.equal(tira(q, 0, 7, fasi), 'calcio');
  assert.ok(Math.abs(prima - q.litri - CALCIO_LITRI) < 1e-9);
  assert.equal(q.calci, 1);
  assert.equal(tira(q, 1, 7 + STORDITO - 0.1, fasi), 'niente');
  assert.equal(tira(q, 1, 7 + STORDITO + 0.1, fasi), 'ok');
  // il latte non va mai sotto zero
  const povero = nuovoMungitore();
  tira(povero, 0, 7, fasi);
  assert.equal(povero.litri, 0);
});
