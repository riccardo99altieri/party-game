// Regole di Tira e Molla: coppie, sega, segatore automatico, Compare e punti.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MANCHE, T_MANCHE, TEMPO_BANDA, TOLL, LIMITE, T_INCASTRO, VEL_MAX, CORSA_FETTA, T_FERMO,
  coppie, nuovaSega, totale, passoSega, nuovoSegatore, passoSegatore,
  creaPartita, iniziaManche, capoDi, muovi, passoPartita, punteggi, fascia,
} from '../public/games/segone/regole.js';
import { seeded, TAU } from '../public/shared/util.js';

const DT = 1 / 60;

// numeri a campana sempre uguali dallo stesso seme
function campana(seme) {
  const r = seeded(seme);
  return () => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(TAU * r.next());
}

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

test('coppie: tutti una volta sola, mai lo stesso compagno, mai due volte il Compare', () => {
  for (let n = 3; n <= 16; n++) {
    const viste = new Set();
    const conCompare = [];
    for (let m = 0; m < MANCHE; m++) {
      const c = coppie(ids(n), m);
      assert.equal(c.length, Math.ceil(n / 2), `n=${n}`);
      assert.deepEqual(c.flat().filter((x) => x !== null).sort(), ids(n).sort(), `n=${n} manche ${m}`);
      for (const [a, b] of c) {
        assert.notEqual(a, null, 'il Compare è sempre il secondo');
        if (b === null) conCompare.push(a);
        else {
          const chiave = [a, b].sort().join('+');
          assert.ok(!viste.has(chiave), `n=${n}: la coppia ${chiave} si ripete`);
          viste.add(chiave);
        }
      }
    }
    assert.equal(conCompare.length, n % 2 ? MANCHE : 0, `n=${n}`);
    assert.equal(new Set(conCompare).size, conCompare.length, `n=${n}: stessa persona due volte col Compare`);
  }
});

// muove la sega per `secondi` con le due posizioni date in funzione del tempo
function sega(a, b, secondi, s = nuovaSega()) {
  const eventi = [];
  for (let i = 1; i <= Math.round(secondi * 60); i++) eventi.push(...passoSega(s, a(i * DT), b(i * DT), DT));
  return { s, eventi };
}
const onda = (hz, sfas = 0) => (t) => 0.5 + 0.44 * Math.sin(TAU * (hz * t + sfas));

test('passoSega: insieme si taglia, con un pollice fermo no', () => {
  const insieme = sega(onda(1.2), onda(1.2), 16);
  assert.ok(totale(insieme.s) > 4, `${totale(insieme.s)} fette`);
  assert.ok(insieme.eventi.filter((e) => e === 'fetta').length === insieme.s.fette);
  assert.equal(insieme.s.strappi, 0);
  assert.equal(totale(sega(onda(1.2), () => 0.5, 16).s), 0);
});

test('passoSega: in controfase la lama si incastra e poi si libera', () => {
  const s = nuovaSega();
  let t = 0;
  let strappo = null;
  let libera = null;
  while (t < 6 && libera === null) {
    t += DT;
    for (const e of passoSega(s, onda(1)(t), onda(1, 0.5)(t), DT)) {
      if (e === 'strappo' && strappo === null) strappo = t;
      if (e === 'libera') libera = t;
    }
  }
  assert.ok(strappo !== null && libera !== null);
  assert.ok(Math.abs(libera - strappo - T_INCASTRO) < 0.05, `incastrata per ${libera - strappo} s`);
  assert.equal(totale(s), 0);
});

test('passoSega: resa piena fino a TOLL, zero da LIMITE, velocità limitata', () => {
  const resa = (scarto) => {
    const s = nuovaSega();
    passoSega(s, 0.2, 0.2 + scarto, DT);
    return s.resa;
  };
  assert.equal(resa(0), 1);
  assert.equal(resa(TOLL - 0.001), 1);
  assert.ok(resa(0.34) > 0.4 && resa(0.34) < 0.6);
  assert.ok(resa(LIMITE) < 1e-9);
  assert.equal(resa(0.7), 0);
  const s = nuovaSega();
  passoSega(s, 1, 1, DT); // mezza corsa in un fotogramma
  assert.ok(Math.abs(s.corsa - VEL_MAX * DT) < 1e-12);
  assert.equal(fascia(s), 2);
});

// due segatori automatici (come due CPU, o una CPU col Compare)
function dueAutomatici(seme, hz) {
  const g = campana(seme);
  const s = nuovaSega();
  const a = nuovoSegatore(hz, 0.43);
  const b = nuovoSegatore(hz, 0.46);
  let xa = 0.5;
  let xb = 0.5;
  for (let i = 0; i < T_MANCHE * 60; i++) {
    const t = i * DT;
    const na = passoSegatore(a, xb, t, DT, hz, g);
    const nb = passoSegatore(b, xa, t, DT, hz, g);
    xa = na;
    xb = nb;
    passoSega(s, xa, xb, DT);
  }
  return totale(s);
}

const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;

test('due segatori automatici tagliano qualcosa', () => {
  const fette = [];
  for (let seme = 1; seme <= 24; seme++) fette.push(dueAutomatici(seme, TEMPO_BANDA[seme % 3]));
  assert.ok(media(fette) >= 1.5, `media ${media(fette).toFixed(2)}`);
});

// una persona che va al suo ritmo, col telefono che manda la posizione ogni 40 ms in ritardo,
// contro il Compare dentro la partita vera
function personaECompare(hzPersona, seme) {
  const p = creaPartita(['a', 'b', 'c'], seme);
  const manche = seme % 3;
  iniziaManche(p, manche);
  const coppia = p.coppie.find((c) => c.capi[1].id === null);
  const id = coppia.capi[0].id;
  const g = campana(seme + 100);
  const r = seeded(seme + 200);
  const inViaggio = [];
  let prossimo = 0;
  for (let i = 0; i < T_MANCHE * 60; i++) {
    const t = i * DT;
    if (t >= prossimo) {
      prossimo += 0.04;
      inViaggio.push({ t: t + r.range(0.03, 0.07), s: onda(hzPersona)(t) });
    }
    while (inViaggio.length && inViaggio[0].t <= t) muovi(p, id, inViaggio.shift().s);
    passoPartita(p, DT, { gauss: g });
  }
  return totale(coppia.sega);
}

test('il Compare si mette a tempo con una persona, lenta o veloce', () => {
  for (const hz of [1, 1.5, 2]) {
    const fette = [];
    for (let seme = 1; seme <= 12; seme++) fette.push(personaECompare(hz, seme));
    assert.ok(media(fette) > 2, `${hz} andate al secondo: media ${media(fette).toFixed(2)}`);
  }
});

// fa passare `secondi` muovendo i pollici di chi è in `chi`
function avanti(p, secondi, chi, opz = {}) {
  const eventi = [];
  for (let i = 0; i < Math.round(secondi * 60); i++) {
    for (const id of chi) muovi(p, id, onda(1.2)(p.t));
    eventi.push(...passoPartita(p, DT, { gauss: campana(7), ...opz }));
  }
  return eventi;
}

test('due persone a tempo prendono le stesse fette', () => {
  const p = creaPartita(ids(4), 5);
  avanti(p, T_MANCHE, ids(4));
  for (const { capi, sega: s } of p.coppie) {
    assert.ok(totale(s) > 4);
    for (const c of capi) assert.ok(Math.abs(p.somma[c.id] - totale(s)) < 1e-9);
  }
});

test('chi sta fermo per 2,5 s lascia il manico al Compare, e le fette contano solo per l’altro', () => {
  const p = creaPartita(ids(4), 5);
  const [a, b] = p.coppie[0].capi.map((c) => c.id);
  const prima = avanti(p, T_FERMO - 0.1, [a]);
  assert.ok(!prima.some((e) => e.tipo === 'aiuto' && e.i === 0));
  assert.equal(capoDi(p, b).capo.aiuto, false);
  assert.equal(totale(p.coppie[0].sega), 0, 'con uno fermo non si taglia');
  const dopo = avanti(p, 8, [a]);
  assert.ok(dopo.some((e) => e.tipo === 'aiuto' && e.i === 0));
  assert.equal(capoDi(p, b).capo.aiuto, true);
  assert.ok(p.somma[a] > 1, `${p.somma[a]} fette`);
  assert.equal(p.somma[b], 0);
  // appena torna a muoversi il manico è di nuovo suo
  avanti(p, 3, [a, b]);
  assert.equal(capoDi(p, b).capo.aiuto, false);
  assert.ok(p.somma[b] > 0);
});

test('un pollice che trema non conta, e chi è scollegato è sostituito subito', () => {
  const p = creaPartita(ids(4), 5);
  const [a, b] = p.coppie[0].capi.map((c) => c.id);
  for (let i = 0; i < 180; i++) {
    muovi(p, a, 0.5 + (i % 2) * 0.01);
    passoPartita(p, DT, { gauss: campana(1) });
  }
  assert.equal(capoDi(p, a).capo.aiuto, true);
  const q = creaPartita(ids(4), 5);
  passoPartita(q, DT, { gauss: campana(1), connesso: (id) => id !== b });
  assert.equal(capoDi(q, b).capo.aiuto, true);
  // ricollegato ma ancora fermo: il Compare resta
  passoPartita(q, DT, { gauss: campana(1) });
  assert.equal(capoDi(q, b).capo.aiuto, true);
});

test('l’ultima manche vale doppio', () => {
  const guadagno = (manche) => {
    const p = creaPartita(ids(4), 5);
    iniziaManche(p, manche);
    avanti(p, 8, ids(4));
    const c = p.coppie[0];
    return p.somma[c.capi[0].id] / totale(c.sega);
  };
  assert.ok(Math.abs(guadagno(0) - 1) < 1e-9);
  assert.ok(Math.abs(guadagno(1) - 1) < 1e-9);
  assert.ok(Math.abs(guadagno(2) - 2) < 1e-9);
});

test('i punti si sommano tra le manche, a due decimali', () => {
  const p = creaPartita(ids(5), 9);
  for (let m = 0; m < MANCHE; m++) {
    iniziaManche(p, m);
    avanti(p, 6, ids(5));
  }
  const punti = punteggi(p);
  assert.deepEqual(Object.keys(punti).sort(), ids(5));
  for (const v of Object.values(punti)) {
    assert.ok(v > 3, `${v}`);
    assert.equal(v, Math.round(v * 100) / 100);
  }
  assert.ok(CORSA_FETTA > 0);
});
