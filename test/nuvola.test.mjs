// Test unitari per le regole pure di Piove sul Bagnato (nuvola).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA,
  T_DILUVIO,
  LARG,
  ALT,
  VEL_NUVOLA,
  PIOGGIA,
  T_FULMINE,
  LITRI_FULMINE,
  T_STORDITO,
  T_IMMUNE,
  R_NASO,
  RAGGIO_SCAMBIO,
  RICARICA_SCAMBIO,
  T_VOLO,
  R_SOLE,
  ASCIUGA,
  numNuvole,
  partenze,
  piuAsciutto,
  bersaglioScambio,
  scambia,
  creaMondo,
  passo,
  classifica,
} from '../public/games/nuvola/regole.js';

function avanza(mondo, secondi, dt = 1 / 60) {
  const n = Math.round(secondi / dt);
  const eventi = [];
  for (let i = 0; i < n; i++) eventi.push(...passo(mondo, dt));
  return eventi;
}

function tuttePredaDistinte(mondo) {
  const prede = mondo.nuvole.map((c) => c.preda).filter((id) => id !== null);
  return new Set(prede).size === prede.length;
}

test('scambia inverte le posizioni, passa la nuvola, applica immunità e ricariche', () => {
  const m = creaMondo(['a', 'b', 'c'], 10);
  const [a, b, c] = m.giocatori;
  a.x = -4; a.y = 0; a.dx = 1; a.dy = 0;
  b.x = 4; b.y = 0; b.dx = -1; b.dy = 0;
  c.x = 18; c.y = 8; c.dx = 0; c.dy = -1;

  m.nuvole[0].preda = 'a';
  m.nuvole[0].vel = 11.8;

  const ev = scambia(m, 'a');
  assert.ok(ev);
  assert.equal(ev.tipo, 'scambio');
  assert.equal(ev.da, 'a');
  assert.equal(ev.a, 'b');
  assert.deepEqual(ev.passate, [0]);

  assert.equal(a.x, 4);
  assert.equal(a.y, 0);
  assert.equal(b.x, -4);
  assert.equal(b.y, 0);
  assert.equal(a.volo, T_VOLO);
  assert.equal(b.volo, T_VOLO);
  assert.equal(a.immune, T_IMMUNE);
  assert.equal(a.ricarica, RICARICA_SCAMBIO);
  assert.equal(a.scambi, 1);
  assert.ok(b.ricarica >= 1);
  assert.equal(m.nuvole[0].preda, 'b');
  assert.equal(m.nuvole[0].vel, VEL_NUVOLA);

  // Niente scambio se in volo, in ricarica, stordito o senza nessuno a portata.
  assert.equal(scambia(m, 'a'), null, 'in ricarica e in volo');
  b.volo = 0; b.ricarica = 0; b.stordito = 0.5;
  assert.equal(scambia(m, 'b'), null, 'stordito');
  b.stordito = 0; b.volo = 0.1;
  assert.equal(scambia(m, 'b'), null, 'in volo');
  b.volo = 0; b.ricarica = 0;
  a.x = -20; a.y = -9; c.x = 20; c.y = 9;
  b.x = 0; b.y = 9;
  assert.equal(scambia(m, 'b'), null, 'nessuno entro RAGGIO_SCAMBIO');
});

test('scambia non passa una nuvola se il bersaglio è già inseguito da un’altra nuvola', () => {
  const m = creaMondo(['a', 'b', 'c', 'd'], 22);
  const [a, b, c, d] = m.giocatori;
  a.x = -2; a.y = 0; a.dx = 1; a.dy = 0;
  b.x = 2; b.y = 0; b.dx = -1; b.dy = 0;
  c.x = -18; c.y = 8;
  d.x = 18; d.y = -8;
  assert.equal(m.nuvole.length, 2);
  m.nuvole[0].preda = 'a';
  m.nuvole[1].preda = 'b';

  const ev = scambia(m, 'a');
  assert.ok(ev);
  assert.deepEqual(ev.passate, []);
  assert.equal(m.nuvole[0].preda, 'a');
  assert.equal(m.nuvole[1].preda, 'b');
});

test('bersaglioScambio preferisce chi è nel cono di mira al più vicino alle spalle', () => {
  const m = creaMondo(['a', 'dietro', 'mira', 'lontano'], 5);
  const [a, dietro, mira, lontano] = m.giocatori;
  a.x = 0; a.y = 0; a.dx = 1; a.dy = 0;
  dietro.x = -2; dietro.y = 0; // più vicino ma alle spalle
  mira.x = 8; mira.y = 1; // dentro il cono davanti
  lontano.x = RAGGIO_SCAMBIO + 2; lontano.y = 0;

  assert.equal(bersaglioScambio(m, 'a'), mira);

  // Senza nessuno nel cono davanti, sceglie il più vicino entro portata.
  mira.x = RAGGIO_SCAMBIO + 5;
  assert.equal(bersaglioScambio(m, 'a'), dietro);

  // Ignora chi è in volo.
  dietro.volo = 0.2;
  assert.equal(bersaglioScambio(m, 'a'), null);
});

test('piuAsciutto evita la preda attuale e quelle delle altre nuvole', () => {
  const m = creaMondo(['a', 'b', 'c', 'd'], 7);
  const [a, b, c, d] = m.giocatori;
  a.litri = 0; a.x = -10; a.y = 0;
  b.litri = 1; b.x = 10; b.y = 0;
  c.litri = 5; c.x = 0; c.y = 8;
  d.litri = 5; d.x = -15; d.y = -8;
  m.nuvole[0].x = 0; m.nuvole[0].y = 0; m.nuvole[0].preda = 'a';
  m.nuvole[1].x = 12; m.nuvole[1].y = 0; m.nuvole[1].preda = 'b';

  // 'a' escluso perché preda di nuvola 0; 'b' escluso perché preda di nuvola 1.
  // Fra 'c' e 'd' (pari litri), 'd' è più lontano da nuvola 0.
  assert.equal(piuAsciutto(m, m.nuvole[0]), d);

  // A parità di distanza/stato non sceglie mai la stessa preda di prima.
  m.nuvole[1].preda = 'c';
  assert.notEqual(piuAsciutto(m, m.nuvole[0]).id, 'a');
  assert.notEqual(piuAsciutto(m, m.nuvole[0]).id, 'c');
});

test('pioggia, fulmine (litri, stordimento, immunità) e nuova preda dopo il fulmine', () => {
  const m = creaMondo(['a', 'b', 'c'], 3);
  const [a, b, c] = m.giocatori;
  // Tutti fermi in angoli lontani tranne 'a' e 'b' sotto la nuvola.
  const nuv = m.nuvole[0];
  nuv.x = 0; nuv.y = 0; nuv.preda = 'a'; nuv.carica = T_FULMINE - 0.05;
  a.x = 0.2; a.y = 0; a.litri = 0; a.immune = 0;
  b.x = -0.3; b.y = 0; b.litri = 10; b.immune = 1.0; // immune!
  c.x = 18; c.y = 8; c.litri = 3;
  // Allontana il sole così non interferisce con la misura della pioggia.
  m.sole.x = -19; m.sole.y = -8; m.sole.mx = -19; m.sole.my = -8; m.sole.t = 10;

  const ev = passo(m, 0.1);
  const f = ev.find((e) => e.tipo === 'fulmine');
  assert.ok(f);
  assert.deepEqual(f.ids, ['a'], 'b era immune e c era lontano');
  assert.ok(a.litri >= LITRI_FULMINE + PIOGGIA * 0.1 - 1e-6);
  assert.equal(a.stordito, T_STORDITO);
  assert.equal(a.fulmini, 1);
  assert.equal(b.fulmini, 0, 'chi è immune non viene fulminato');
  assert.equal(b.stordito, 0);
  assert.ok(b.litri > 10, 'la pioggia bagna anche chi non è preda');
  assert.equal(nuv.carica, 0);
  assert.notEqual(nuv.preda, 'a', 'nuova preda diversa dopo il fulmine');
  assert.equal(nuv.preda, 'c', 'sceglie il più asciutto disponibile');
});

test('sole divide ASCIUGA tra chi è sotto e non scende mai sotto 0', () => {
  const m = creaMondo(['a', 'b', 'c'], 11);
  const [a, b, c] = m.giocatori;
  m.sole.x = -12; m.sole.y = 0; m.sole.mx = -12; m.sole.my = 0; m.sole.t = 10;
  m.nuvole[0].x = 12; m.nuvole[0].y = 0; m.nuvole[0].preda = 'c';
  a.x = -12; a.y = 0; a.litri = 5;
  b.x = -12 + R_SOLE * 0.5; b.y = 0; b.litri = 0.1;
  c.x = 12; c.y = 0; c.litri = 2;

  passo(m, 0.5);
  assert.ok(Math.abs(a.litri - (5 - (ASCIUGA / 2) * 0.5)) < 1e-6);
  assert.equal(b.litri, 0, 'i litri non scendono mai sotto 0');
});

test('sotto il naso passa la nuvola se la preda è lontana e diluvio si attiva una sola volta', () => {
  const m = creaMondo(['a', 'b', 'c'], 19);
  const [a, b, c] = m.giocatori;
  const nuv = m.nuvole[0];
  nuv.x = 0; nuv.y = 0; nuv.preda = 'a';
  a.x = 15; a.y = 0; // molto oltre 2 * R_NASO
  b.x = R_NASO * 0.5; b.y = 0; b.immune = 0; b.volo = 0;
  c.x = -15; c.y = 0;
  m.t = T_DILUVIO - 0.05;

  const ev1 = passo(m, 0.1);
  assert.ok(ev1.some((e) => e.tipo === 'diluvio'));
  assert.ok(ev1.some((e) => e.tipo === 'preda' && e.id === 'b'));
  assert.equal(nuv.preda, 'b');

  const ev2 = passo(m, 0.1);
  assert.equal(ev2.some((e) => e.tipo === 'diluvio'), false, 'diluvio emesso una sola volta');
});

test('invariante mai due nuvole con la stessa preda (3–16 giocatori), partenze simmetriche e determinismo', () => {
  for (const n of [3, 4, 7, 8, 11, 12, 16]) {
    const pos = partenze(n);
    assert.equal(pos.length, n);
    for (const p of pos) {
      const rNorm = Math.hypot(p.x / (LARG * 0.36), p.y / (ALT * 0.36));
      assert.ok(Math.abs(rNorm - 1) < 1e-6);
      assert.ok(p.x * p.dx + p.y * p.dy < 0, 'rivolto verso il centro');
    }

    const ids = Array.from({ length: n }, (_, i) => `g${i}`);
    const m = creaMondo(ids, 100 + n);
    assert.equal(m.nuvole.length, numNuvole(n));

    for (let step = 0; step < DURATA * 30; step++) {
      for (const g of m.giocatori) {
        const ang = step * 0.04 + parseInt(g.id.slice(1), 10) * 1.1;
        g.jx = Math.cos(ang);
        g.jy = Math.sin(ang);
        if (step % 45 === parseInt(g.id.slice(1), 10) % 45) scambia(m, g.id);
      }
      passo(m, 1 / 30);
      assert.ok(tuttePredaDistinte(m), `preda duplicata per n=${n} al passo ${step}`);
    }
  }

  // Determinismo con lo stesso seme.
  const ids = ['g0', 'g1', 'g2', 'g3', 'g4'];
  const m1 = creaMondo(ids, 4242);
  const m2 = creaMondo(ids, 4242);
  avanza(m1, 12, 1 / 30);
  avanza(m2, 12, 1 / 30);
  assert.deepEqual(classifica(m1), classifica(m2));
  assert.deepEqual(
    m1.giocatori.map((g) => [g.x, g.y, g.litri, g.fulmini]),
    m2.giocatori.map((g) => [g.x, g.y, g.litri, g.fulmini]),
  );
  assert.equal(classifica(m1).alto, false);
});
