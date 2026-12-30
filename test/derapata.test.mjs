// Le regole di Tutto di Traverso: pista, distanza uguale per tutti, derapata e
// Mini-Turbo, cordoli, olio, pedane, classifica finale e pilota delle CPU.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/games/derapata/regole.js';
import { guidaBot } from '../public/games/derapata/mente.js';
import { angDiff } from '../public/shared/util.js';

const DT = 1 / 60;
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);
const vicino = (a, b, tolleranza, msg) => assert.ok(Math.abs(a - b) <= tolleranza, `${msg || ''} ${a} invece di ${b}`);

// un kart lanciato sul rettilineo del traguardo
function lanciato(s = -150, d = 0) {
  const pista = R.creaPista();
  const k = R.nuovoKart('a', pista, s, d);
  k.v = R.VEL_BASE;
  return { pista, k };
}
function avanti(k, pista, secondi, sx, dx) {
  const eventi = [];
  k.sx = sx;
  k.dx = dx;
  for (let i = 0; i < Math.round(secondi / DT); i++) R.passoKart(k, pista, DT, eventi);
  return eventi;
}
// senza cordoli di mezzo: il kart sta fermo sul posto, contano solo pedali e carica
function sulPosto(k, pista, secondi, sx, dx) {
  const eventi = [];
  const { x, y, indice } = k;
  k.sx = sx;
  k.dx = dx;
  for (let i = 0; i < Math.round(secondi / DT); i++) {
    R.passoKart(k, pista, DT, eventi);
    Object.assign(k, { x, y, indice });
  }
  return eventi;
}
function mondoVuoto(n) {
  const m = R.nuovoMondo(ids(n), 5);
  m.elementi = [];
  return m;
}

test('la pista è un anello chiuso, continuo e a passo costante', () => {
  const { campioni: c, L, passo } = R.creaPista();
  assert.equal(c.length, R.N_CAMPIONI);
  assert.ok(L >= 3400 && L <= 3800, `lunghezza ${L}`);
  c.forEach((p, i) => {
    const q = c[(i + 1) % c.length];
    vicino(Math.hypot(q.x - p.x, q.y - p.y), passo, 0.4, `passo ${i}`);
    assert.ok(Math.abs(angDiff(Math.atan2(p.ty, p.tx), Math.atan2(q.ty, q.tx))) < 0.2, 'nessuno spigolo');
    vicino(p.tx * p.nx + p.ty * p.ny, 0, 1e-9);
    assert.ok(p.x > 210 && p.x < 1710 && p.y > 190 && p.y < 950, 'dentro lo schermo');
  });
  // curve nei due versi, e mai più strette del cordolo interno
  assert.ok(c.some((p) => p.curva > 0.004) && c.some((p) => p.curva < -0.004));
  assert.ok(Math.max(...c.map((p) => Math.abs(p.curva))) < 1 / (R.MEZZA_PISTA + 11));
});

test('due tratti diversi della pista non si toccano mai', () => {
  const { campioni: c } = R.creaPista();
  for (let i = 0; i < c.length; i += 3) {
    for (let j = i + 50; j < c.length; j += 3) {
      if (c.length - (j - i) < 50) continue;
      assert.ok(Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y) > R.MEZZA_PISTA * 2 + 22);
    }
  }
});

test('la proiezione ritrova ascissa e distanza, anche a cavallo del traguardo', () => {
  const pista = R.creaPista();
  for (const s of [0.5, 400, 1700, 2600, pista.L - 3]) {
    for (const d of [-70, 0, 70]) {
      const p = R.puntoPista(pista, s, d);
      const tutta = R.proiettaSuPista(pista, p.x, p.y);
      const scarto = Math.abs(tutta.s - s);
      assert.ok(Math.min(scarto, pista.L - scarto) < 3, `s ${tutta.s} invece di ${s}`);
      vicino(tutta.d, d, 1);
      const locale = R.proiettaSuPista(pista, p.x, p.y, (p.i + 5) % R.N_CAMPIONI);
      vicino(locale.s, tutta.s, 1e-9);
    }
  }
  // d positiva = verso l'interno del circuito (sul rettilineo in basso, in su)
  assert.ok(R.puntoPista(pista, 0, 50).y < R.puntoPista(pista, 0, 0).y);
});

for (const n of [3, 8, 16]) {
  test(`${n} kart: tutti in pista e tutti con la stessa distanza da percorrere`, () => {
    const m = R.nuovoMondo(ids(n), 42);
    const { L } = m.pista;
    const file = new Set(m.kart.map((k) => k.sIniziale));
    assert.equal(file.size, n <= 5 ? 1 : n <= 11 ? 2 : 3);
    for (const k of m.kart) {
      assert.ok(Math.abs(k.d) <= R.LIMITE + 0.5);
      assert.equal(k.giri, 0);
      // portato avanti di 3 giri esatti dal suo posto, ha fatto 3 giri: né più né meno
      let percorsa = 0;
      for (let i = 1; i <= 3000; i++) {
        const p = R.puntoPista(m.pista, k.sIniziale + (3 * L * i) / 3000, 0);
        Object.assign(k, { x: p.x, y: p.y, v: 0, px: 0, py: 0 });
        percorsa += R.passoKart(k, m.pista, 1e-9);
      }
      vicino(percorsa, 3 * L, 1);
      vicino(k.giri, R.GIRI_TOT, 0.001);
    }
  });
}

test('tornare indietro oltre il traguardo non regala giri', () => {
  const { pista, k } = lanciato(30);
  k.ang += Math.PI;
  k.v = R.VEL_BASE;
  for (let i = 0; i < 20; i++) R.passoKart(k, pista, DT);
  assert.ok(k.s > pista.L / 2, 'ha ripassato la linea al contrario');
  assert.ok(k.giri < 0 && k.giri > -0.1, `giri ${k.giri}`);
});

test('un pedale curva dalla sua parte, nessun pedale va dritto', () => {
  for (const [sx, dx, verso] of [[true, false, -1], [false, true, 1], [false, false, 0]]) {
    const { pista, k } = lanciato();
    const prima = k.ang;
    avanti(k, pista, 0.2, sx, dx);
    vicino(angDiff(prima, k.ang), verso * R.STERZO_NORM * 0.2, 0.02);
    assert.equal(k.inDerapata, false);
  }
});

test('i due pedali insieme derapano solo in curva: a ruote dritte frenano', () => {
  const dritto = lanciato();
  avanti(dritto.k, dritto.pista, 0.8, true, true);
  assert.equal(dritto.k.inDerapata, false);
  assert.ok(dritto.k.v < R.VEL_BASE * 0.65);

  for (const lato of [-1, 1]) {
    const { pista, k } = lanciato();
    avanti(k, pista, 0.1, lato < 0, lato > 0);
    const prima = k.ang;
    avanti(k, pista, 0.2, true, true);
    assert.equal(k.inDerapata, true);
    assert.equal(k.versoDerapata, lato);
    vicino(angDiff(prima, k.ang), lato * R.STERZO_DRIFT * 0.2, 0.02);
    assert.ok(k.angDerapata * lato > 0.2, 'carrozzeria di traverso');
  }
});

test('la curva si ricorda per 0,18 s dopo aver alzato il pollice', () => {
  for (const [pausa, derapa] of [[0.1, true], [0.3, false]]) {
    const { pista, k } = lanciato();
    avanti(k, pista, 0.1, true, false);
    avanti(k, pista, pausa, false, false);
    avanti(k, pista, 0.05, true, true);
    assert.equal(k.inDerapata, derapa);
  }
});

test('scintille blu a 0,50 s, oro a 1,15 s', () => {
  const { pista, k } = lanciato();
  sulPosto(k, pista, 0.1, true, false);
  sulPosto(k, pista, 0.45, true, true);
  assert.equal(k.livelloCarica, 0);
  const blu = sulPosto(k, pista, 0.1, true, true);
  assert.equal(k.livelloCarica, 1);
  assert.deepEqual(blu.filter((e) => e.tipo === 'carica').map((e) => e.livello), [1]);
  sulPosto(k, pista, 0.55, true, true);
  assert.equal(k.livelloCarica, 1);
  sulPosto(k, pista, 0.1, true, true);
  assert.equal(k.livelloCarica, 2);
});

test('alzando un pollice (uno qualsiasi) parte il Mini-Turbo della carica giusta', () => {
  for (const [tenuta, livello] of [[0.2, 0], [0.7, 1], [1.3, 2]]) {
    for (const resta of ['sx', 'dx']) {
      const { pista, k } = lanciato();
      sulPosto(k, pista, 0.1, true, false);
      sulPosto(k, pista, tenuta, true, true);
      const eventi = sulPosto(k, pista, DT, resta === 'sx', resta === 'dx');
      assert.equal(k.inDerapata, false);
      assert.equal(k.livelloCarica, 0);
      if (!livello) {
        assert.equal(k.turbo.t, 0);
        continue;
      }
      assert.ok(eventi.some((e) => e.tipo === 'turbo' && e.livello === livello));
      assert.equal(k.turbo.mult, R.TURBO[livello].mult);
      sulPosto(k, pista, 0.5, false, false);
      vicino(k.v, R.VEL_BASE * R.TURBO[livello].mult, 12);
      sulPosto(k, pista, 1.5, false, false);
      assert.equal(k.turbo.t, 0);
    }
  }
});

test('il cordolo ferma, rallenta, spegne la derapata e non incastra nessuno', () => {
  const { pista, k } = lanciato();
  avanti(k, pista, 0.1, true, false);
  let toccato = false;
  k.sx = k.dx = true;
  for (let i = 0; i < 200 && !toccato; i++) {
    const eventi = [];
    R.passoKart(k, pista, DT, eventi);
    toccato = eventi.some((e) => e.tipo === 'muro');
  }
  assert.ok(toccato);
  assert.equal(k.inDerapata, false);
  assert.equal(k.livelloCarica, 0);
  assert.equal(k.turbo.t, 0);
  assert.ok(k.v <= R.VEL_BASE * 0.58 + 1e-6);
  // a pedali alzati riprende la gara da solo
  const prima = k.sAccumulato;
  avanti(k, pista, 3, false, false);
  assert.ok(k.sAccumulato - prima > 300, `avanzato di ${k.sAccumulato - prima}`);
});

test('nessun kart esce mai dalla pista, nemmeno premendo a caso', () => {
  const m = R.nuovoMondo(ids(16), 9);
  let x = 1;
  const caso = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60 * 40; i++) {
    for (const k of m.kart) {
      if (caso() < 0.05) k.sx = caso() < 0.5;
      if (caso() < 0.05) k.dx = caso() < 0.5;
    }
    R.passoMondo(m, DT);
    for (const k of m.kart) {
      const p = R.proiettaSuPista(m.pista, k.x, k.y);
      // la separazione degli urti può sforare di un soffio fino al passo dopo
      assert.ok(Math.abs(p.d) <= R.MEZZA_PISTA, `d ${p.d}`);
    }
  }
});

test('olio: testacoda e carica persa, ma col Turbo Oro ci si passa sopra', () => {
  for (const oro of [false, true]) {
    const m = mondoVuoto(3);
    const k = m.kart[0];
    k.v = R.VEL_BASE;
    k.inDerapata = true;
    k.livelloCarica = 1;
    k.sx = k.dx = true;
    k.versoDerapata = k.dirCurva = -1;
    if (oro) R.daiTurbo(k, 2);
    m.elementi = [{ tipo: 'olio', r: R.R_OLIO, x: k.x, y: k.y, attivo: true }];
    const eventi = R.passoMondo(m, DT);
    assert.equal(eventi.some((e) => e.tipo === 'olio' && e.id === k.id), !oro);
    if (oro) {
      assert.equal(k.tTestacoda, 0);
      continue;
    }
    vicino(k.tTestacoda, R.T_TESTACODA, 1e-9);
    assert.equal(k.livelloCarica, 0);
    const ang = k.ang;
    for (let i = 0; i < 24; i++) R.passoKart(k, m.pista, DT);
    assert.equal(k.ang, ang, 'in testacoda non si sterza');
    assert.ok(k.v < R.VEL_BASE * 0.6);
  }
});

test('le pedane danno la spinta senza togliere un turbo più forte', () => {
  const m = mondoVuoto(3);
  const k = m.kart[0];
  m.elementi = [{ tipo: 'pedana', r: R.R_PEDANA, x: k.x, y: k.y, attivo: true }];
  assert.ok(R.passoMondo(m, DT).some((e) => e.tipo === 'pedana' && e.id === k.id));
  assert.equal(k.turbo.mult, 1.42);
  R.daiTurbo(k, 2);
  R.daiTurbo(k, 'pedana');
  assert.equal(k.turbo.mult, R.TURBO[2].mult);
});

test('4 pedane, 4 macchie d’olio, 2 stelle: uguali dallo stesso seme e lontane dal via', () => {
  const pista = R.creaPista();
  assert.deepEqual(R.creaElementi(pista, 7), R.creaElementi(pista, 7));
  assert.notDeepEqual(R.creaElementi(pista, 7), R.creaElementi(pista, 8));
  for (let seme = 0; seme < 60; seme++) {
    const el = R.creaElementi(pista, seme);
    assert.deepEqual(['pedana', 'olio', 'stella'].map((t) => el.filter((e) => e.tipo === t).length), [4, 4, 2]);
    assert.ok(el.every((e) => e.s >= 200 && e.s <= pista.L - 200 && Math.abs(e.d) < R.LIMITE));
    assert.ok(el.filter((e) => e.tipo === 'olio').every((e) => Math.abs(e.d) >= 50), 'olio fuori traiettoria');
    for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) assert.ok(Math.hypot(el[i].x - el[j].x, el[i].y - el[j].y) > 45, `seme ${seme}: elementi sovrapposti`);
  }
});

test('le sportellate spingono; il Turbo Oro sfonda; alla partenza si è fantasmi', () => {
  const due = () => {
    const m = mondoVuoto(3);
    const [a, b] = m.kart;
    const p = R.puntoPista(m.pista, 300, 0);
    Object.assign(a, { x: p.x, y: p.y, v: 300, ang: 0 });
    Object.assign(b, { x: p.x + 30, y: p.y, v: 0, ang: 0 });
    return [a, b];
  };
  const [a, b] = due();
  assert.ok(R.urtoKart(a, b) > 0);
  assert.ok(b.px > 100 && a.px < -100);
  const [c, d] = due();
  R.daiTurbo(c, 2);
  R.urtoKart(c, d);
  assert.equal(c.px, 0);
  assert.ok(d.px > b.px);

  const m = mondoVuoto(16);
  for (const k of m.kart) Object.assign(k, { x: m.kart[0].x, y: m.kart[0].y });
  while (m.t < R.T_FANTASMA - 0.1) assert.ok(!R.passoMondo(m, DT).some((e) => e.tipo === 'urto'));
  assert.ok(m.kart.every((k) => k.px === 0 && k.py === 0));
});

test('ultimo giro con le stelle, poi 12 secondi dopo il primo arrivo', () => {
  const m = R.nuovoMondo(ids(3), 3);
  const [a, b] = m.kart;
  const porta = (k, giri) => {
    k.sIniziale = k.sAccumulato - giri * m.pista.L;
  };
  assert.ok(m.elementi.filter((e) => e.tipo === 'stella').every((e) => !e.attivo));
  porta(a, 2);
  let eventi = R.passoMondo(m, DT).concat(R.passoMondo(m, DT));
  assert.equal(eventi.filter((e) => e.tipo === 'ultimoGiro').length, 1);
  assert.ok(m.elementi.filter((e) => e.tipo === 'stella').every((e) => e.attivo));
  a.v = R.VEL_BASE;
  porta(a, 2.9999);
  eventi = [];
  while (a.tArrivo == null) eventi.push(...R.passoMondo(m, DT));
  assert.ok(eventi.some((e) => e.tipo === 'arrivo' && e.primo));
  vicino(m.tPrimo, m.t, DT);
  porta(b, 1.5);
  const t0 = m.tPrimo;
  while (!m.finita) R.passoMondo(m, DT);
  vicino(m.t - t0, R.T_CHIUSURA, 2 * DT);
});

test('una gara senza nessuno al traguardo finisce al tempo massimo', () => {
  const m = mondoVuoto(3);
  // tutti e due i pedali a ruote dritte: frenano e basta
  while (!m.finita) {
    for (const k of m.kart) k.v = 0;
    R.passoMondo(m, DT);
  }
  vicino(m.t, R.DURATA_MAX, 2 * DT);
});

test('classifica finale: prima gli arrivati per tempo, poi gli altri per strada fatta', () => {
  const k = (id, tArrivo, giri) => ({ id, tArrivo, giri });
  const { gruppi, dettagli } = R.classificaFinale({
    kart: [k('a', null, 2.71), k('b', 46.04, 3), k('c', 44.2, 3), k('d', null, 2.996), k('e', null, 1.2), k('f', null, 1.2), k('g', null, -0.01)],
  });
  assert.deepEqual(gruppi, [['c'], ['b'], ['d'], ['a'], ['e', 'f'], ['g']]);
  assert.equal(dettagli.c, '🏁 44,2 s');
  assert.equal(dettagli.a, '2,7 giri');
  assert.equal(dettagli.d, '2,9 giri', 'mai "3,0 giri" a chi non è arrivato');
  assert.equal(dettagli.g, '0,0 giri');
});

test('le CPU finiscono la gara e usano davvero il Mini-Turbo', () => {
  const m = R.nuovoMondo(ids(8), 11);
  const memorie = m.kart.map(() => ({}));
  const conta = { turbo: 0, derapa: 0 };
  while (!m.finita) {
    m.kart.forEach((k, i) => Object.assign(k, guidaBot(m.pista, k, memorie[i], DT)));
    for (const e of R.passoMondo(m, DT)) if (e.tipo in conta) conta[e.tipo]++;
  }
  assert.ok(m.tPrimo < 60, `primo in ${m.tPrimo} s`);
  assert.ok(m.kart.filter((k) => k.tArrivo != null).length >= 6);
  assert.ok(conta.turbo > 16, `solo ${conta.turbo} turbo`);
  assert.deepEqual(guidaBot(m.pista, { tArrivo: 1 }, {}, DT), { sx: false, dx: false });
});
