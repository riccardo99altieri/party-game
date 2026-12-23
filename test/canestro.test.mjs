// Regole di Canestro Pazzo: fasi, gesto del dito, esito dei tiri e punti.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA, FASE_TRE, FASE_MOTO, DOPPIO, ANG_MAX, CAMBIO_ORO, PUNTI_ORO,
  canestri, distanzaDaForza, forzaPerDistanza, gestoTiro, esitoTiro, puntiCanestro,
} from '../public/games/canestro/regole.js';

// il tiro perfetto verso un canestro
const verso = (c, piu = 0, storto = 0) => ({ forza: forzaPerDistanza(Math.hypot(c.x, c.z) + piu), ang: Math.atan2(c.x, c.z) + storto });
// un dito che va dritto alla velocità (vx, vy) in px/s, un punto ogni 8 ms
const dito = (vx, vy, ms = 160) => Array.from({ length: ms / 8 + 1 }, (_, i) => ({ x: 200 + vx * i * 0.008, y: 600 + vy * i * 0.008, t: 1000 + i * 8 }));

test('un canestro fermo, poi tre fermi, poi tre che si muovono con uno d\'oro', () => {
  assert.equal(canestri(0).length, 1);
  assert.equal(canestri(FASE_TRE).length, 3);
  assert.deepEqual(canestri(FASE_TRE).map((c) => c.x), canestri(FASE_MOTO - 0.1).map((c) => c.x));
  assert.ok(canestri(FASE_MOTO - 0.1).every((c) => !c.oro));
  const mossi = canestri(FASE_MOTO + 8);
  assert.ok(mossi.some((c, i) => Math.abs(c.x - canestri(FASE_TRE)[i].x) > 0.3));
  const ori = new Set();
  for (let t = FASE_MOTO; t < DURATA; t += 0.05) {
    const l = canestri(t);
    const oro = l.filter((c) => c.oro);
    assert.equal(oro.length, 1);
    assert.equal(oro[0].punti, PUNTI_ORO);
    ori.add(oro[0].id);
    // i tabelloni (larghi 1,9 m) non si sovrappongono e non fanno scatti
    assert.ok(l[2].x - l[0].x > 1.9 && l[0].x - l[1].x > 1.9);
    canestri(t + 0.02).forEach((c, i) => assert.ok(Math.abs(c.x - l[i].x) < 0.06));
  }
  assert.equal(ori.size, 3, `l'oro cambia ogni ${CAMBIO_ORO} secondi`);
});

test('il gesto: più veloce = più forza, la direzione è la mira', () => {
  const piano = gestoTiro(dito(0, -900));
  const forte = gestoTiro(dito(0, -3000));
  assert.ok(piano.forza < forte.forza);
  assert.ok(Math.abs(piano.ang) < 1e-9);
  assert.ok(gestoTiro(dito(700, -1400)).ang > 0.4);
  assert.ok(gestoTiro(dito(-700, -1400)).ang < -0.4);
  assert.ok(Math.abs(gestoTiro(dito(5000, -100)).ang) <= ANG_MAX);
  assert.equal(gestoTiro(dito(0, -9999)).forza, 1);
});

test('non è un lancio: dito fermo, verso il basso, fermo prima di lasciare', () => {
  assert.equal(gestoTiro([{ x: 1, y: 1, t: 0 }]), null);
  assert.equal(gestoTiro(dito(0, 0)), null);
  assert.equal(gestoTiro(dito(0, 1500)), null);
  const fermato = dito(0, -1500);
  const f = fermato.at(-1);
  assert.equal(gestoTiro([...fermato, { ...f, t: f.t + 400 }]), null);
  // il rilascio poco dopo l'ultimo movimento invece non cambia la forza
  assert.ok(Math.abs(gestoTiro([...fermato, { ...f, t: f.t + 15 }]).forza - gestoTiro(fermato).forza) < 1e-9);
});

test('ogni canestro si può centrare, e si può raggiungere con angoli e forze normali', () => {
  for (const t of [5, 30, 50, 60, 69]) {
    for (const c of canestri(t)) {
      const tiro = verso(c);
      assert.ok(Math.abs(tiro.ang) < ANG_MAX && tiro.forza > 0.2 && tiro.forza < 0.85);
      const e = esitoTiro(tiro, t);
      assert.equal(e.tipo, 'dentro');
      assert.equal(e.canestro.id, c.id);
    }
  }
});

test('gli errori: corto, lungo, di lato, ferro e tabellone', () => {
  const [c] = canestri(0);
  assert.equal(esitoTiro(verso(c, 0.8), 0).tipo, 'sponda');
  assert.equal(esitoTiro(verso(c, -0.7), 0).tipo, 'ferro');
  assert.equal(esitoTiro(verso(c, -2), 0).tipo, 'corto');
  assert.equal(esitoTiro(verso(c, 3), 0).tipo, 'lungo');
  assert.equal(esitoTiro(verso(c, 0, 0.4), 0).tipo, 'destra');
  assert.equal(esitoTiro(verso(c, 0, -0.4), 0).tipo, 'sinistra');
  assert.ok(Math.abs(distanzaDaForza(forzaPerDistanza(6)) - 6) < 1e-9);
});

test('punti: serie da tre +1, negli ultimi secondi doppi', () => {
  const [c] = canestri(0);
  assert.equal(puntiCanestro(c, 1, 5), 2);
  assert.equal(puntiCanestro(c, 3, 5), 3);
  assert.equal(puntiCanestro(c, 1, DURATA - DOPPIO), 4);
  assert.equal(puntiCanestro(c, 4, DURATA), 6);
});
