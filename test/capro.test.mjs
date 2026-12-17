// Regole del Capro Espiatorio: Capro, parimerito, Branco e Fantasma.

import test from 'node:test';
import assert from 'node:assert/strict';
import { esitoRound } from '../public/games/capro/regole.js';

const ids = ['a', 'b', 'c', 'd'];

test('il più votato è il Capro (-3), chi lo ha votato +1, chi ha zero voti +2', () => {
  const e = esitoRound({ a: 'b', c: 'b', d: 'b', b: 'a' }, ids);
  assert.deepEqual(e.capri, ['b']);
  assert.deepEqual(e.punti, { a: 1, b: -3, c: 3, d: 3 });
});

test('parità al primo posto: il peso cade su tutti i parimerito', () => {
  const e = esitoRound({ a: 'b', b: 'a', c: 'a', d: 'b' }, ids);
  assert.deepEqual(e.capri, ['a', 'b']);
  assert.deepEqual(e.punti, { a: -2, b: -2, c: 3, d: 3 });
});

test('senza voti nessuno è Capro e tutti sono Fantasmi; i voti a se stessi non contano', () => {
  const e = esitoRound({ a: 'a' }, ids);
  assert.deepEqual(e.capri, []);
  assert.deepEqual(e.punti, { a: 2, b: 2, c: 2, d: 2 });
});
