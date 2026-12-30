// Regole di Canestro Pazzo: fasi, gesto del dito, esito dei tiri e punti.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA, FASE_TRE, FASE_ORO, DOPPIO, ANG_MAX, CAMBIO_ORO, PUNTI_ORO, ORIGINE, SOPRA,
  canestri, arrivo, tiroVerso, volo, posizione, distanzaDaForza, forzaPerDistanza, gestoTiro, esitoTiro, puntiCanestro,
} from '../public/games/canestro/regole.js';

// il tiro perfetto lanciato al tempo t0: mira dove il canestro sarà quando arriva il pallone
const mira = (id, t0) => {
  let tiro;
  let dopo = 1;
  for (let i = 0; i < 20; i++) {
    const c = canestri(t0 + dopo).find((o) => o.id === id);
    tiro = tiroVerso(c.x, c.y);
    dopo = volo(tiro).durata;
  }
  return tiro;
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

test('la parabola: sale sopra il punto mirato e ci arriva scendendo', () => {
  for (let t = 0; t < DURATA; t += 0.25) {
    for (const c of canestri(t)) {
      const v = volo(tiroVerso(c.x, c.y));
      const cima = posizione(v, v.cima);
      const fine = posizione(v, v.durata);
      assert.ok(Math.hypot(fine.x - c.x, fine.y - c.y) < 1e-6);
      assert.ok(Math.abs(c.y - cima.y - SOPRA) < 1e-6);
      assert.ok(cima.y > 60, 'la cima resta nello schermo');
      assert.ok(v.durata > 0.8 && v.durata < 1.1);
      assert.ok(v.durata - v.cima > 0.25, 'la discesa si vede');
    }
  }
});

test('ogni canestro si può centrare, e si può raggiungere con angoli e forze normali', () => {
  let sfiorati = 0; // rarissimo: per strada tocca il ferro di un altro canestro
  for (let t = 0; t < DURATA; t += 0.25) {
    for (const { id } of canestri(t)) {
      const tiro = mira(id, t);
      assert.ok(Math.abs(tiro.ang) < ANG_MAX && tiro.forza > 0.1 && tiro.forza < 0.9);
      const e = esitoTiro(tiro, t);
      if (e.canestro.id !== id) {
        sfiorati++;
        continue;
      }
      assert.equal(e.tipo, 'dentro');
      assert.ok(Math.abs(e.y - e.canestro.y) < 2, 'si segna all\'altezza del ferro');
      assert.ok(e.dopo > volo(tiro).cima, 'e in discesa');
    }
  }
  assert.ok(sfiorati <= 3);
});

test('in salita non si segna, ricadendo sì', () => {
  // più forte del giusto: passa davanti al canestro salendo e ci ricade dentro
  let provati = 0;
  for (let t = 0; t < FASE_TRE - 2; t += 0.05) {
    for (const piu of [100, 200, 300]) {
      const giusto = mira('centro', t);
      const tiro = { forza: forzaPerDistanza(distanzaDaForza(giusto.forza) + piu), ang: 0 };
      const v = volo(tiro);
      const e = esitoTiro(tiro, t);
      assert.ok(e.dopo >= v.cima);
      const c = canestri(t + e.dopo)[0];
      assert.equal(e.segna, Math.abs(c.x - ORIGINE.x) <= c.r * 0.7);
      if (e.segna) provati++;
    }
  }
  assert.ok(provati > 20);
});

test('gli errori: corto, lungo, di lato, ferro e tabellone', () => {
  // un tiro spostato di dx px al livello del ferro del canestro di sinistra o di destra
  const t = 25;
  const spostato = (id, dx) => {
    const m = arrivo(mira(id, t));
    return esitoTiro(tiroVerso(m.x + dx, m.y), t).tipo;
  };
  // un filo lungo tocca il tabellone ed entra, un filo corto prende il ferro
  assert.equal(spostato('destra', 83), 'sponda');
  assert.equal(spostato('destra', -83), 'ferro');
  assert.equal(spostato('sinistra', -83), 'sponda');
  assert.equal(spostato('sinistra', 83), 'ferro');
  assert.equal(spostato('destra', 115), 'ferro');
  const sbagliato = (id, piu, storto) => {
    const m = mira(id, t);
    return esitoTiro({ forza: forzaPerDistanza(distanzaDaForza(m.forza) + piu), ang: m.ang + storto }, t).tipo;
  };
  assert.equal(sbagliato('destra', 300, 0), 'lungo');
  assert.equal(sbagliato('destra', -300, 0), 'corto');
  const uno = mira('centro', 0);
  assert.equal(esitoTiro({ ...uno, ang: uno.ang + 0.5 }, 0).tipo, 'destra');
  assert.equal(esitoTiro({ ...uno, ang: uno.ang - 0.5 }, 0).tipo, 'sinistra');
  assert.equal(esitoTiro({ ...mira('centro', 8.6), forza: 0 }, 8.6).tipo, 'corto'); // qui il canestro è in alto
  assert.ok(Math.abs(distanzaDaForza(forzaPerDistanza(600)) - 600) < 1e-9);
});

test('punti: serie da tre +1, negli ultimi secondi doppi', () => {
  const [c] = canestri(0);
  assert.equal(puntiCanestro(c, 1, 5), 2);
  assert.equal(puntiCanestro(c, 3, 5), 3);
  assert.equal(puntiCanestro(c, 1, DURATA - DOPPIO), 4);
  assert.equal(puntiCanestro(c, 4, DURATA), 6);
});
