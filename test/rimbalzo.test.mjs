// Test unitari per le regole pure di Rimbalzo Rovente.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APOTEMA,
  R_PARTENZE,
  R_SFERA,
  T_COMETA_ORO,
  T_SCOTTA,
  T_FINESTRA_PARATA,
  RICARICA_PARATA,
  VEL_TIRO,
  VEL_TURBO,
  VEL_CORSA,
  MAX_RIMBALZI,
  numSfereBase,
  dentroOttagono,
  partenze,
  creaMondo,
  creaSfera,
  impostaJoystick,
  premiAzione,
  aggiornaMondo,
  calcolaRisultato,
} from '../public/games/rimbalzo/regole.js';

const DT = 1 / 60;

// Un mondo "da laboratorio": giocatori dove servono (gli altri lontani) e nessuna sfera in giro.
function scena(posti) {
  const mondo = creaMondo(Object.keys(posti), 7);
  for (const g of mondo.giocatori) Object.assign(g, { x: posti[g.id][0], y: posti[g.id][1] });
  mondo.sfere = [];
  return mondo;
}

function dai(mondo, id, { oro = false } = {}) {
  const g = mondo.perId.get(id);
  const s = creaSfera(mondo.sfere.length + 1, g.x, g.y, oro);
  Object.assign(s, { stato: 'inMano', proprietario: id });
  g.sferaId = s.id;
  mondo.sfere.push(s);
  return s;
}

function mira(mondo, id, x, y) {
  const g = mondo.perId.get(id);
  impostaJoystick(g, x, y);
  g.jx = 0; // punta senza camminare
  g.jy = 0;
}

// Fa avanzare il mondo finché compare un evento del tipo voluto.
function finoA(mondo, tipo, secondi = 4, visti = []) {
  for (let t = 0; t < secondi; t += DT) {
    const eventi = aggiornaMondo(mondo, DT);
    visti.push(...eventi);
    const e = eventi.find((x) => x.tipo === tipo);
    if (e) return e;
  }
  return null;
}

test('partenze in cerchio simmetrico dentro l’ottagono per 3, 8 e 16 giocatori', () => {
  for (const n of [3, 8, 16]) {
    const posti = partenze(n);
    assert.equal(posti.length, n);
    const passo = Math.hypot(posti[1].x - posti[0].x, posti[1].y - posti[0].y);
    for (let i = 0; i < n; i++) {
      const p = posti[i];
      const q = posti[(i + 1) % n];
      assert.ok(Math.abs(Math.hypot(p.x, p.y) - R_PARTENZE) < 1e-9);
      assert.ok(Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - passo) < 1e-9, 'stessi vicini per tutti');
      assert.ok(dentroOttagono(p.x, p.y, 0.7));
    }
    const mondo = creaMondo(Array.from({ length: n }, (_, i) => `p${i}`), 3);
    assert.equal(mondo.sfere.length, numSfereBase(n));
    for (const g of mondo.giocatori) assert.ok(g.dirX * g.x + g.dirY * g.y < 0, 'rivolto al centro');
  }
});

test('le sfere iniziali sono su un anello, mai sotto i piedi di nessuno e uguali dallo stesso seme', () => {
  assert.deepEqual([numSfereBase(3), numSfereBase(5), numSfereBase(6), numSfereBase(10), numSfereBase(11), numSfereBase(16)], [2, 2, 3, 3, 4, 4]);
  for (let n = 3; n <= 16; n++) {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const a = creaMondo(ids, 11);
    assert.deepEqual(a.sfere, creaMondo(ids, 11).sfere);
    for (const s of a.sfere) {
      assert.equal(s.stato, 'libera');
      assert.ok(Math.abs(Math.hypot(s.x, s.y) - 3.2) < 1e-9);
      for (const g of a.giocatori) assert.ok(Math.hypot(g.x - s.x, g.y - s.y) > 1.15);
    }
  }
});

test('una sfera libera si raccoglie da sola e chi la porta corre al 90%', () => {
  const mondo = scena({ a: [6, 0], b: [-6, 0], c: [0, 6] });
  mondo.sfere.push(creaSfera(1, 6.5, 0));
  const e = finoA(mondo, 'raccolta', 0.1);
  assert.equal(e.id, 'a');
  assert.equal(mondo.sfere[0].stato, 'inMano');
  assert.equal(mondo.perId.get('a').sferaId, 1);
  impostaJoystick(mondo.perId.get('a'), 0, 1);
  impostaJoystick(mondo.perId.get('b'), 0, 1);
  for (let i = 0; i < 40; i++) aggiornaMondo(mondo, DT);
  assert.ok(Math.abs(mondo.perId.get('a').vy - VEL_CORSA * 0.9) < 0.1);
  assert.ok(Math.abs(mondo.perId.get('b').vy - VEL_CORSA) < 0.1);
});

test('la sfera tenuta più di 3,5 s scotta: -1 (mai sotto zero), stordimento e sfera libera', () => {
  const mondo = scena({ a: [6, 0], b: [-6, 0], c: [0, 6] });
  const a = mondo.perId.get('a');
  const s = dai(mondo, 'a');
  a.punti = 2;
  assert.equal(finoA(mondo, 'scotta', T_SCOTTA - 0.1), null);
  assert.ok(finoA(mondo, 'scotta', 0.2));
  assert.equal(a.punti, 1);
  assert.equal(a.sferaId, null);
  assert.ok(a.stordito > 0 && a.immuni > 0);
  assert.equal(s.stato, 'libera');
  assert.equal(premiAzione(mondo, 'a'), null, 'da storditi il pulsante non fa nulla');

  const zero = scena({ a: [6, 0], b: [-6, 0], c: [0, 6] });
  dai(zero, 'a');
  finoA(zero, 'scotta');
  assert.equal(zero.perId.get('a').punti, 0);
});

test('il tiro parte acceso davanti al lanciatore e rimbalza speculare sulle pareti', () => {
  const mondo = scena({ a: [9, 5], b: [-9, 0], c: [-6, 6] });
  const s = dai(mondo, 'a');
  mira(mondo, 'a', 1, 0);
  assert.equal(premiAzione(mondo, 'a').tipo, 'tiro');
  assert.equal(s.stato, 'attiva');
  assert.equal(s.proprietario, 'a');
  assert.equal(s.rimbalzi, 0);
  assert.ok(Math.abs(s.x - 9.85) < 1e-9);
  assert.ok(Math.abs(s.vx - VEL_TIRO) < 1e-9);
  // parete 1 (in basso a destra, a 45°): chi va a destra riparte verso l'alto
  const e = finoA(mondo, 'sponda', 0.5);
  assert.equal(e.k, 1);
  assert.equal(s.rimbalzi, 1);
  assert.ok(Math.abs(s.vx) < 1e-9 && Math.abs(s.vy + VEL_TIRO) < 1e-9);
  assert.ok(dentroOttagono(s.x, s.y, R_SFERA));
});

test('al terzo rimbalzo sulle pareti la sfera si spegne e rallenta', () => {
  const mondo = scena({ a: [8, 0], b: [-9, 0], c: [-6, 6] });
  const s = dai(mondo, 'a');
  mira(mondo, 'a', 1, 0);
  premiAzione(mondo, 'a');
  const visti = [];
  assert.ok(finoA(mondo, 'spenta', 3, visti));
  assert.equal(visti.filter((e) => e.tipo === 'sponda').length, MAX_RIMBALZI);
  assert.equal(s.stato, 'libera');
  assert.equal(s.proprietario, null);
  assert.ok(Math.hypot(s.vx, s.vy) <= 3.5 + 1e-9);
  assert.equal(mondo.perId.get('a').punti, 0, 'niente autogol');
});

test('colpo diretto +2, vittima -1 mai sotto zero e poi immune', () => {
  const mondo = scena({ a: [-7, 5], b: [0, 5], c: [6, -6] });
  const [a, b] = [mondo.perId.get('a'), mondo.perId.get('b')];
  const s = dai(mondo, 'a');
  dai(mondo, 'b');
  mira(mondo, 'a', 1, 0);
  premiAzione(mondo, 'a');
  const e = finoA(mondo, 'colpo', 1);
  assert.equal(e.vittima, 'b');
  assert.equal(e.punti, 2);
  assert.equal(a.punti, 2);
  assert.equal(a.colpiSpeciali, 0);
  assert.equal(b.punti, 0);
  assert.ok(b.stordito > 0 && b.immuni > 1);
  assert.equal(b.sferaId, null, 'la sfera che teneva cade');
  assert.equal(s.stato, 'libera');
});

test('colpo di sponda +3 e spareggio sui colpi speciali', () => {
  // a tira a destra da (9,5): la sfera sbatte sulla parete 1 e sale fino a b
  const mondo = scena({ a: [9, 5], b: [10.6, -2], c: [-6, 6] });
  dai(mondo, 'a');
  mira(mondo, 'a', 1, 0);
  premiAzione(mondo, 'a');
  const e = finoA(mondo, 'colpo', 1);
  assert.equal(e.sponda, true);
  assert.equal(e.punti, 3);
  assert.equal(mondo.perId.get('a').colpiSpeciali, 1);

  const r = calcolaRisultato([
    { id: 'x', punti: 6, colpiSpeciali: 2 },
    { id: 'y', punti: 6, colpiSpeciali: 0 },
    { id: 'z', punti: 7, colpiSpeciali: 0 },
  ]);
  assert.deepEqual(r.gruppi, [['z'], ['x'], ['y']]);
  assert.equal(r.dettagli.x, '6 pt (2 speciali)');
  assert.equal(r.dettagli.y, '6 pt');
});

function scambioConParata({ joystick = null, anticipo = 0.1 } = {}) {
  const mondo = scena({ a: [-9, 5], b: [0, 5], c: [7, 5] });
  const s = dai(mondo, 'a');
  const b = mondo.perId.get('b');
  mira(mondo, 'a', 1, 0);
  premiAzione(mondo, 'a');
  // si para quando mancano "anticipo" secondi all'arrivo nel raggio di parata
  while (b.x - s.x - 1.55 > VEL_TIRO * anticipo) aggiornaMondo(mondo, DT);
  if (joystick) impostaJoystick(b, ...joystick);
  assert.equal(premiAzione(mondo, 'b').tipo, 'scudo');
  return { mondo, s, b };
}

test('la contro-parata dentro la finestra cambia padrone, va a velocità turbo e vale +3', () => {
  const { mondo, s, b } = scambioConParata({ joystick: [1, 0] });
  const e = finoA(mondo, 'parata', T_FINESTRA_PARATA);
  assert.equal(e.id, 'b');
  assert.equal(e.ex, 'a');
  assert.equal(s.proprietario, 'b');
  assert.equal(s.parata, true);
  assert.equal(s.rimbalzi, 0);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vy) - VEL_TURBO) < 1e-9);
  assert.ok(s.vx > 0, 'va dove mira il joystick');
  assert.equal(b.punti, 0);
  assert.equal(b.tParata, 0);
  assert.ok(b.ricaricaParata < RICARICA_PARATA / 2);
  mondo.perId.get('c').y = b.y;
  b.jx = 0;
  const colpo = finoA(mondo, 'colpo', 1);
  assert.equal(colpo.att, 'b');
  assert.equal(colpo.punti, 3);
  assert.equal(b.punti, 3);
});

test('parata col joystick neutro: la sfera torna dritta a chi l’ha tirata', () => {
  const { mondo, s } = scambioConParata();
  assert.ok(finoA(mondo, 'parata', T_FINESTRA_PARATA));
  assert.ok(s.vx < 0 && Math.abs(s.vy) < 1e-6);
  assert.equal(finoA(mondo, 'colpo', 1).vittima, 'a');
});

test('parata troppo presto: la finestra si chiude, si viene colpiti e c’è la ricarica', () => {
  const { mondo, b } = scambioConParata({ anticipo: 0.34 });
  assert.equal(premiAzione(mondo, 'b'), null, 'ancora in ricarica');
  const visti = [];
  assert.equal(finoA(mondo, 'colpo', 1, visti).vittima, 'b');
  assert.ok(!visti.some((e) => e.tipo === 'parata'));
  assert.equal(b.tParata, 0);
});

test('la Maxi-Cometa d’Oro entra una volta sola a 45 s e vale doppio', () => {
  const mondo = creaMondo(['a', 'b', 'c'], 5);
  mondo.t = T_COMETA_ORO - 0.05;
  assert.ok(!mondo.sfere.some((s) => s.oro));
  assert.ok(finoA(mondo, 'oro', 0.1));
  for (let i = 0; i < 120; i++) aggiornaMondo(mondo, DT);
  assert.equal(mondo.sfere.filter((s) => s.oro).length, 1);
  for (const s of mondo.sfere) assert.ok(dentroOttagono(s.x, s.y, 0.4));

  for (const [rimbalzi, parata, atteso] of [[0, false, 4], [1, false, 6], [0, true, 6]]) {
    const m = scena({ a: [-7, 5], b: [0, 5], c: [6, -6] });
    m.oroLanciata = true;
    const s = dai(m, 'a', { oro: true });
    mira(m, 'a', 1, 0);
    premiAzione(m, 'a');
    s.rimbalzi = rimbalzi;
    s.parata = parata;
    assert.equal(finoA(m, 'colpo', 1).punti, atteso);
  }
});

test('i giocatori non escono dall’ottagono né entrano nella torretta', () => {
  const mondo = creaMondo(['a', 'b', 'c'], 2);
  for (let i = 0; i < 600; i++) {
    const a = i / 90;
    for (const g of mondo.giocatori) impostaJoystick(g, Math.cos(a), Math.sin(a));
    aggiornaMondo(mondo, DT);
    for (const g of mondo.giocatori) {
      assert.ok(dentroOttagono(g.x, g.y, 0.69), `fuori: ${g.x}, ${g.y} (apotema ${APOTEMA})`);
      assert.ok(Math.hypot(g.x, g.y) > 1.8);
    }
  }
});
