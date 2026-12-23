// Regole di Cameriere Acrobata: fisica dell'asta, piatti, vento, classifica.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DURATA, AVVISO_VENTO, OGNI_PIATTO, nuovaAsta, passo, piattiDopo, raffiche, ventoA, punteggio } from '../public/games/cameriere/regole.js';

// secondi prima del crollo, con una mano guidata da f(asta)
function resiste(f, piatti, max = 20) {
  const a = nuovaAsta(0, 1);
  for (let t = 0; t < max; t += 1 / 120) if (passo(a, f(a), 1 / 120, piatti)) return t;
  return max;
}

test('con la mano ferma cade, e con più piatti cade prima', () => {
  const pochi = resiste(() => 0, 0);
  const tanti = resiste(() => 0, 15);
  assert.ok(pochi > 0.8 && pochi < 5, `${pochi}`);
  assert.ok(tanti < pochi);
});

test('seguendo la cima la si tiene in equilibrio; andando dalla parte sbagliata no', () => {
  assert.equal(resiste((a) => a.p + a.p * 0.3 + a.v * 0.4, 10), 20);
  assert.ok(resiste((a) => -a.p, 10) < 2);
});

test('un piatto ogni due secondi', () => {
  assert.equal(piattiDopo(0), 0);
  assert.equal(piattiDopo(OGNI_PIATTO * 3 + 0.1), 3);
  assert.equal(piattiDopo(-1), 0);
});

test('vento uguale per tutti con lo stesso seme, sempre annunciato e mai sovrapposto', () => {
  assert.deepEqual(raffiche(42), raffiche(42));
  for (let seme = 1; seme < 40; seme++) {
    const l = raffiche(seme);
    assert.ok(l.length >= 3);
    for (const r of l) {
      assert.ok(r.t > 5 && r.t < DURATA);
      assert.equal(ventoA(l, r.t - AVVISO_VENTO / 2).avviso, Math.sign(r.forza));
      assert.equal(ventoA(l, r.t - AVVISO_VENTO / 2).forza, 0);
      assert.equal(Math.sign(ventoA(l, r.t + 0.5).forza), Math.sign(r.forza));
    }
  }
});

test('vince la pila più alta, poi il totale dei piatti', () => {
  assert.ok(punteggio({ record: 9, totale: 9 }) > punteggio({ record: 8, totale: 30 }));
  assert.ok(punteggio({ record: 8, totale: 20 }) > punteggio({ record: 8, totale: 12 }));
});
