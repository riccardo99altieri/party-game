// Test unitari per le regole pure di Lazo al Volo.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LARG,
  ALT,
  T_TRANSUMANZA,
  CORDA_MAX,
  CORDA_MIN,
  PASSO_CORDA,
  RICARICA_TIRO,
  T_KO_CAPRONE,
  T_LEGATO,
  T_IMMUNE,
  numPecore,
  obiettivoPecore,
  puntiPecore,
  partenze,
  stendiCorda,
  dentroPoligono,
  creaMondo,
  passo,
  tira,
  classifica,
} from '../public/games/lazo/regole.js';

function quadrato(cx, cy, lato, orario = false) {
  const m = lato / 2;
  const pts = [
    [cx - m, cy - m],
    [cx + m, cy - m],
    [cx + m, cy + m],
    [cx - m, cy + m],
  ];
  return orario ? pts : pts.reverse();
}

function preparaCorda(g, pts) {
  g.corda = pts.map(([x, y]) => [x, y]);
  let l = 0;
  for (let i = 1; i < pts.length; i++) {
    l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  g.lunga = l;
  const u = pts[pts.length - 1];
  g.x = u[0];
  g.y = u[1];
}

test('dentroPoligono: quadrato orario e antiorario, forma concava e corda incrociata', () => {
  const qOrario = quadrato(0, 0, 10, true);
  const qAnti = quadrato(0, 0, 10, false);

  assert.equal(dentroPoligono(qOrario, 0, 0), true);
  assert.equal(dentroPoligono(qAnti, 0, 0), true);
  assert.equal(dentroPoligono(qOrario, 8, 0), false);
  assert.equal(dentroPoligono(qAnti, -8, 0), false);

  // Forma a U (concava): bracci laterali dentro, insenatura centrale fuori
  const formaU = [
    [-5, -5],
    [-2, -5],
    [-2, 2],
    [2, 2],
    [2, -5],
    [5, -5],
    [5, 5],
    [-5, 5],
  ];
  assert.equal(dentroPoligono(formaU, -3.5, 0), true);
  assert.equal(dentroPoligono(formaU, 3.5, 0), true);
  assert.equal(dentroPoligono(formaU, 0, 3.5), true);
  assert.equal(dentroPoligono(formaU, 0, 0), false, 'l’insenatura centrale deve essere fuori');

  // Corda che si incrocia a otto (due lobi chiusi, entrambi con giri != 0)
  const otto = [
    [0, 0],
    [-4, -4],
    [-4, 4],
    [0, 0],
    [4, -4],
    [4, 4],
  ];
  assert.equal(dentroPoligono(otto, -2.5, 0), true);
  assert.equal(dentroPoligono(otto, 2.5, 0), true);
  assert.equal(dentroPoligono(otto, 0, 5), false);
});

test('stendiCorda: non supera mai CORDA_MAX e da fermi non cresce', () => {
  const g = { x: 0, y: 0, corda: [], lunga: 0 };
  stendiCorda(g);
  assert.equal(g.corda.length, 1);
  assert.equal(g.lunga, 0);

  // Spostamento inferiore a PASSO_CORDA: nessun punto aggiunto
  g.x = PASSO_CORDA * 0.5;
  stendiCorda(g);
  assert.equal(g.corda.length, 1);
  assert.equal(g.lunga, 0);

  // Da fermo non cresce
  g.x = 0;
  stendiCorda(g);
  assert.equal(g.corda.length, 1);
  assert.equal(g.lunga, 0);

  // Lungo percorso oltre CORDA_MAX: lunghezza sempre <= CORDA_MAX
  for (let i = 1; i <= 120; i++) {
    g.x = i * 0.5;
    stendiCorda(g);
    assert.ok(g.lunga <= CORDA_MAX + 1e-9, `lunghezza eccessiva: ${g.lunga}`);
  }
  assert.ok(g.lunga > CORDA_MAX - 1.0);
  const lenPrima = g.corda.length;
  const lungaPrima = g.lunga;
  stendiCorda(g);
  assert.equal(g.corda.length, lenPrima);
  assert.equal(g.lunga, lungaPrima);
});

test('tira: cattura solo pecore dentro, punti 1/3/6/10/15/18, oro +3, doppio da 45 s e rifiuti', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(puntiPecore), [1, 3, 6, 10, 15, 18]);

  const mondo = creaMondo(['a', 'b', 'c'], 11);
  const a = mondo.perId.get('a');
  const b = mondo.perId.get('b');
  const c = mondo.perId.get('c');
  // Sposta gli altri fuori dal cappio
  b.x = 18; b.y = 8;
  c.x = -18; c.y = 8;

  // Svuota e inserisci pecore controllate
  mondo.pecore = [
    { id: 1, tipo: 'bianca', x: 0, y: 0, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 2, tipo: 'bianca', x: 1, y: 0, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 3, tipo: 'bianca', x: -1, y: 1, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 4, tipo: 'oro', x: 0, y: -1, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 5, tipo: 'bianca', x: 12, y: 0, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 }, // fuori
  ];

  // Corda corta -> rifiuto
  preparaCorda(a, [[-1, 0], [1, 0]]);
  assert.ok(a.lunga < CORDA_MIN);
  assert.equal(tira(mondo, 'a'), null);

  // Tiro valido prima di 45 s: 4 pecore (10 pt) + 1 oro (+3 pt) = 13 pt
  const poliTest = quadrato(0, 0, 8, true);
  preparaCorda(a, poliTest);
  const ev = tira(mondo, 'a');
  assert.equal(ev.tipo, 'presa');
  assert.equal(ev.k, 4);
  assert.equal(ev.punti, 13);
  assert.equal(a.punti, 13);
  assert.equal(a.migliore, 4);
  assert.equal(a.corda.length, 0);
  assert.equal(a.lunga, 0);
  assert.equal(a.ricarica, RICARICA_TIRO);
  assert.equal(mondo.pecore.length, 1);
  assert.equal(mondo.pecore[0].id, 5, 'la pecora fuori deve restare sul prato');

  // In ricarica -> rifiuto
  preparaCorda(a, poliTest);
  assert.equal(tira(mondo, 'a'), null);

  // Rifiuto da ko e da legato
  a.ricarica = 0;
  a.ko = 0.5;
  assert.equal(tira(mondo, 'a'), null);
  a.ko = 0;
  a.legato = 0.5;
  assert.equal(tira(mondo, 'a'), null);
  a.legato = 0;

  // Da T_TRANSUMANZA (45 s) i punti delle pecore raddoppiano
  mondo.t = T_TRANSUMANZA;
  mondo.pecore.push(
    { id: 6, tipo: 'bianca', x: 0, y: 0, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 7, tipo: 'oro', x: 1, y: 1, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
  );
  preparaCorda(a, poliTest);
  const evDoppio = tira(mondo, 'a');
  // 2 pecore = 3 pt + 1 oro (+3) = 6 pt * 2 = 12 pt
  assert.equal(evDoppio.k, 2);
  assert.equal(evDoppio.punti, 12);
  assert.equal(a.punti, 25);

  // Tiro a vuoto
  a.ricarica = 0;
  preparaCorda(a, poliTest);
  const evVuoto = tira(mondo, 'a');
  assert.equal(evVuoto.tipo, 'presa');
  assert.equal(evVuoto.k, 0);
  assert.equal(evVuoto.punti, 0);
  assert.equal(evVuoto.legati.length, 0);
  assert.equal(a.corda.length, 0);
});

test('caprone nel cappio: nessun punto, 1.1 s fermo (ko) e corda azzerata', () => {
  const mondo = creaMondo(['a', 'b', 'c'], 5);
  const a = mondo.perId.get('a');
  mondo.perId.get('b').x = 18;
  mondo.perId.get('c').x = -18;
  mondo.pecore = [
    { id: 1, tipo: 'bianca', x: -1, y: 0, vx: 0, vy: 0, gregge: 0, tMeta: 1, mx: 0, my: 0 },
    { id: 2, tipo: 'caprone', x: 1, y: 0, vx: 0, vy: 0, gregge: -1, tMeta: 1, mx: 0, my: 0 },
  ];

  preparaCorda(a, quadrato(0, 0, 8, true));
  const ev = tira(mondo, 'a');
  assert.equal(ev.tipo, 'caprone');
  assert.equal(a.punti, 0);
  assert.equal(a.ko, T_KO_CAPRONE);
  assert.equal(a.corda.length, 0);
  assert.equal(a.lunga, 0);
  assert.equal(mondo.pecore.length, 2, 'la pecora non deve sparire se c’è il caprone');

  // Durante ko il giocatore resta fermo e non stende corda
  const x0 = a.x;
  const y0 = a.y;
  a.jx = 1;
  a.jy = 0;
  passo(mondo, 0.5);
  assert.equal(a.x, x0);
  assert.equal(a.y, y0);
  assert.equal(a.corda.length, 0);
});

test('giocatore nel cappio: legato, perde max 2 punti (mai sotto 0), guadagno non raddoppiato e immunità', () => {
  const mondo = creaMondo(['a', 'b', 'c'], 9);
  const a = mondo.perId.get('a');
  const b = mondo.perId.get('b');
  const c = mondo.perId.get('c');
  mondo.pecore = [];

  a.punti = 0;
  b.punti = 1;
  b.x = -1; b.y = 0;
  preparaCorda(b, [[-3, 0], [-2, 0], [-1, 0]]);
  c.punti = 10;
  c.x = 1; c.y = 0;

  // Anche in transumanza il guadagno per giocatori legati non viene raddoppiato
  mondo.t = T_TRANSUMANZA;
  preparaCorda(a, quadrato(0, 0, 8, true));
  const ev = tira(mondo, 'a');
  assert.equal(ev.tipo, 'presa');
  assert.equal(ev.k, 0);
  assert.deepEqual(ev.legati.sort(), ['b', 'c']);
  assert.equal(b.punti, 0, 'b aveva 1 pt e non deve andare sotto 0');
  assert.equal(c.punti, 8, 'c perde 2 pt');
  assert.equal(a.punti, 3, 'a guadagna max(1,1) + max(1,2) = 3 senza raddoppio');
  assert.equal(b.legato, T_LEGATO);
  assert.equal(b.immune, T_LEGATO + T_IMMUNE);
  assert.equal(b.corda.length, 0);

  // Un secondo tiro subito dopo (finita la ricarica) non può rilegare b o c immuni
  a.ricarica = 0;
  preparaCorda(a, quadrato(0, 0, 8, true));
  const ev2 = tira(mondo, 'a');
  assert.deepEqual(ev2.legati, []);
  assert.equal(ev2.punti, 0);
});

test('partenze simmetriche per 3, 8 e 16 giocatori, distanza pecore, transumanza, determinismo e classifica', () => {
  for (const n of [3, 8, 16]) {
    const posti = partenze(n);
    assert.equal(posti.length, n);
    // Verifica ovale esatto e passo angolare uguale
    for (let i = 0; i < n; i++) {
      const p = posti[i];
      const rx = p.x / (LARG * 0.4);
      const ry = p.y / (ALT * 0.36);
      assert.ok(Math.abs(Math.hypot(rx, ry) - 1) < 1e-6);
    }

    const ids = Array.from({ length: n }, (_, i) => `g${i}`);
    const m = creaMondo(ids, 42);
    for (const s of m.pecore) {
      for (const p of posti) {
        assert.ok(Math.hypot(s.x - p.x, s.y - p.y) >= 3 - 1e-6, `animale troppo vicino a partenza per n=${n}`);
      }
    }
    const nonNere = m.pecore.filter((s) => s.tipo !== 'caprone').length;
    assert.equal(nonNere, numPecore(n));
  }

  // Stessa partita con lo stesso seme
  const ids = ['a', 'b', 'c', 'd'];
  const m1 = creaMondo(ids, 777);
  const m2 = creaMondo(ids, 777);
  for (const m of [m1, m2]) {
    m.giocatori[0].jx = 1;
    m.giocatori[1].jy = -1;
  }
  for (let i = 0; i < 60; i++) {
    passo(m1, 1 / 30);
    passo(m2, 1 / 30);
  }
  assert.deepEqual(
    m1.pecore.map((s) => [s.id, s.tipo, s.x, s.y]),
    m2.pecore.map((s) => [s.id, s.tipo, s.x, s.y]),
  );
  assert.deepEqual(
    m1.giocatori.map((g) => [g.id, g.x, g.y, g.lunga]),
    m2.giocatori.map((g) => [g.id, g.x, g.y, g.lunga]),
  );

  // Rimpiazzi e singolo evento transumanza
  const mR = creaMondo(['a', 'b', 'c'], 2025);
  mR.pecore = mR.pecore.filter((s) => s.tipo === 'caprone');
  let nTrans = 0;
  for (let i = 0; i < 100; i++) {
    for (const ev of passo(mR, 0.05)) if (ev.tipo === 'transumanza') nTrans++;
  }
  assert.equal(nTrans, 0);
  assert.equal(mR.pecore.filter((s) => s.tipo !== 'caprone').length, obiettivoPecore(3, 0));

  mR.t = T_TRANSUMANZA - 0.02;
  for (let i = 0; i < 100; i++) {
    for (const ev of passo(mR, 0.05)) if (ev.tipo === 'transumanza') nTrans++;
  }
  assert.equal(nTrans, 1, 'evento transumanza deve partire una sola volta');
  assert.equal(mR.pecore.filter((s) => s.tipo !== 'caprone').length, obiettivoPecore(3, T_TRANSUMANZA));

  // Classifica con spareggio su migliore
  mR.perId.get('a').punti = 124;
  mR.perId.get('a').migliore = 7;
  mR.perId.get('b').punti = 124;
  mR.perId.get('b').migliore = 5;
  const cls = classifica(mR);
  assert.ok(cls.punteggi.a > cls.punteggi.b);
  assert.equal(cls.dettagli.a, '124 pt · presa migliore 7 🐑');
});
