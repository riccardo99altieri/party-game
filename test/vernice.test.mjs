// Regole di Vernice Fresca: pittura della griglia, conteggio, partenze, movimento.

import test from 'node:test';
import assert from 'node:assert/strict';
import { COL, RIG, VEL, R_RULLO, R_SPLAT, creaCampo, dipingi, conta, partenze, muovi } from '../public/games/vernice/regole.js';

test('si dipinge anche sopra agli altri e il conto torna sempre', () => {
  const campo = creaCampo();
  assert.deepEqual(conta(campo, 2), [0, 0]);
  const cambiate = [];
  const a = dipingi(campo, 10, 10, R_SPLAT, 0, (i) => cambiate.push(i));
  assert.equal(cambiate.length, a);
  assert.deepEqual(conta(campo, 2), [a, 0]);
  assert.equal(dipingi(campo, 10, 10, R_SPLAT, 0), 0, 'ripassare sul proprio colore non conta');
  const b = dipingi(campo, 10, 10, R_RULLO, 1);
  assert.ok(b > 0);
  assert.deepEqual(conta(campo, 2), [a - b, b]);
});

test('agli angoli non si esce dalla griglia', () => {
  const campo = creaCampo();
  for (const [x, y] of [[0, 0], [COL, 0], [0, RIG], [COL, RIG]]) dipingi(campo, x, y, 6, 3);
  assert.equal(campo.length, COL * RIG);
  const [, , , quante] = conta(campo, 4);
  assert.ok(quante > 50 && quante < 200);
});

test('partenze dentro al campo e simmetriche; il rullo non lascia buchi', () => {
  for (const n of [3, 8, 16]) {
    const p = partenze(n);
    assert.equal(p.length, n);
    for (const q of p) assert.ok(q.x > 2 && q.x < COL - 2 && q.y > 2 && q.y < RIG - 2);
  }
  const campo = creaCampo();
  const q = { x: 5, y: 10.3, vx: 0, vy: 0 };
  for (let i = 0; i < 90; i++) {
    muovi(q, 1, 0, 1 / 30);
    dipingi(campo, q.x, q.y, R_RULLO, 0);
  }
  assert.ok(q.x > 5 + VEL * 2.7);
  for (let x = 5; x < Math.floor(q.x); x++) assert.equal(campo[10 * COL + x], 0);
});
