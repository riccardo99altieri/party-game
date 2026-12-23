// Regole di Canestro Pazzo: fasi, gesto del dito, esito dei tiri e punti.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA, FASE_TRE, FASE_ORO, DOPPIO, ANG_MAX, CAMBIO_ORO, PUNTI_ORO, ORIGINE,
  canestri, arrivo, tiroVerso, distanzaDaForza, forzaPerDistanza, gestoTiro, esitoTiro, puntiCanestro,
} from '../public/games/canestro/regole.js';

// il tiro perfetto verso un canestro, o sbagliato di `piu` px in distanza e `storto` rad
const verso = (c, piu = 0, storto = 0) => {
  const t = tiroVerso(c.x, c.y);
  return { forza: forzaPerDistanza(distanzaDaForza(t.forza) + piu), ang: t.ang + storto };
};
// un dito che va dritto alla velocità (vx, vy) in px/s, un punto ogni 8 ms
const dito = (vx, vy, ms = 160) => Array.from({ length: ms / 8 + 1 }, (_, i) => ({ x: 200 + vx * i * 0.008, y: 600 + vy * i * 0.008, t: 1000 + i * 8 }));

test('un canestro volante, poi tre, poi uno alla volta d\'oro', () => {
  assert.equal(canestri(0).length, 1);
  assert.equal(canestri(FASE_TRE).length, 3);
  assert.ok(canestri(FASE_ORO - 0.1).every((c) => !c.oro));
  const ori = new Set();
  for (let t = 0; t < DURATA; t += 0.05) {
    const l = canestri(t);
    // volano senza scatti, restano nello schermo, sopra il punto di lancio e staccati tra loro
    canestri(t + 0.02).forEach((c, i) => l[i] && assert.ok(Math.hypot(c.x - l[i].x, c.y - l[i].y) < 12));
    for (const c of l) assert.ok(c.x > 150 && c.x < 1770 && c.y > 220 && c.y < 600);
    if (l.length === 3) assert.ok(l[2].x - l[0].x > 220 && l[0].x - l[1].x > 220);
    if (t < FASE_ORO) continue;
    const oro = l.filter((c) => c.oro);
    assert.equal(oro.length, 1);
    assert.equal(oro[0].punti, PUNTI_ORO);
    ori.add(oro[0].id);
  }
  assert.equal(ori.size, 3, `l'oro cambia ogni ${CAMBIO_ORO} secondi`);
});

test('i canestri si muovono fin dall\'inizio, di lato e in su e giù', () => {
  const a = canestri(0)[0];
  const xs = [];
  const ys = [];
  for (let t = 0; t < FASE_TRE; t += 0.1) {
    xs.push(canestri(t)[0].x - a.x);
    ys.push(canestri(t)[0].y - a.y);
  }
  assert.ok(Math.max(...xs) - Math.min(...xs) > 300);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 100);
});

test('tutti tirano dal basso al centro: la direzione del dito è la direzione sullo schermo', () => {
  assert.equal(ORIGINE.x, 960);
  assert.ok(ORIGINE.y > 900 && ORIGINE.y < 1040);
  const su = arrivo({ forza: 0.5, ang: 0 });
  assert.ok(Math.abs(su.x - ORIGINE.x) < 1e-9 && su.y < ORIGINE.y);
  assert.ok(arrivo({ forza: 0.5, ang: 0.6 }).x > ORIGINE.x);
  assert.ok(arrivo({ forza: 0.5, ang: -0.6 }).x < ORIGINE.x);
  assert.ok(arrivo({ forza: 0.8, ang: 0 }).y < su.y);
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
  for (let t = 0; t < DURATA; t += 0.25) {
    for (const c of canestri(t)) {
      const tiro = verso(c);
      assert.ok(Math.abs(tiro.ang) < ANG_MAX && tiro.forza > 0.1 && tiro.forza < 0.9);
      const e = esitoTiro(tiro, t);
      assert.equal(e.tipo, 'dentro');
      assert.equal(e.canestro.id, c.id);
    }
  }
});

test('gli errori: corto, lungo, di lato, ferro e tabellone', () => {
  const [c] = canestri(0);
  // il tabellone sta sopra il ferro: da sotto, un filo troppo forte entra di sponda
  assert.equal(esitoTiro(tiroVerso(c.x, c.y - c.r), 0).tipo, 'sponda');
  assert.equal(esitoTiro(tiroVerso(c.x + c.r * 1.1, c.y), 0).tipo, 'ferro');
  assert.equal(esitoTiro(verso(c, -200), 0).tipo, 'corto');
  assert.equal(esitoTiro(verso(c, 300), 0).tipo, 'lungo');
  assert.equal(esitoTiro(verso(c, 0, 0.6), 0).tipo, 'destra');
  assert.equal(esitoTiro(verso(c, 0, -0.6), 0).tipo, 'sinistra');
  assert.ok(Math.abs(distanzaDaForza(forzaPerDistanza(600)) - 600) < 1e-9);
});

test('punti: serie da tre +1, negli ultimi secondi doppi', () => {
  const [c] = canestri(0);
  assert.equal(puntiCanestro(c, 1, 5), 2);
  assert.equal(puntiCanestro(c, 3, 5), 3);
  assert.equal(puntiCanestro(c, 1, DURATA - DOPPIO), 4);
  assert.equal(puntiCanestro(c, 4, DURATA), 6);
});
