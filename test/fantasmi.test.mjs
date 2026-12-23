// Test unitari per 👻 Raggi X (public/games/fantasmi/regole.js).
// Verifica segretezza della TV, raggio della lente privata, cattura, gara di velocità,
// trappole con cortocircuito, ricarica e fase finale di Mezzanotte.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA,
  T_MEZZANOTTE,
  R_LENTE,
  R_CATTURA,
  CD_SPARO,
  T_CORTOCIRCUITO,
  MOBILI,
  ASPECT,
  distanzaSala,
  quoteEntita,
  creaMondo,
  aggiungiEntita,
  passoMondo,
  spostaLente,
  vistaPubblicaTv,
  dentroLente,
  cattura,
  risultati,
} from '../public/games/fantasmi/regole.js';

function semina(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mondoVuoto(ids = ['a', 'b', 'c'], seme = 42) {
  const m = creaMondo({ ids, rng: semina(seme) });
  m.entita = [];
  m.orme = [];
  m.raggi = [];
  m.rivelati = [];
  m.prossimoRe = 999; // nessun re automatico durante i test deterministici
  return m;
}

test('layout salone: 12 arredi ben distanziati tra loro', () => {
  assert.equal(MOBILI.length, 12);
  for (let i = 0; i < MOBILI.length; i++) {
    for (let j = i + 1; j < MOBILI.length; j++) {
      const a = MOBILI[i];
      const b = MOBILI[j];
      const d = distanzaSala(a.x, a.y, b.x, b.y);
      assert.ok(d >= 0.15, `${a.id} e ${b.id} troppo vicini: ${d.toFixed(3)}`);
    }
  }
});

test('segretezza della TV: vistaPubblicaTv non espone MAI tipo né distingue fantasmi da trappole', () => {
  const m1 = mondoVuoto();
  const m2 = mondoVuoto();
  const m3 = mondoVuoto();
  const mob = MOBILI[0];

  aggiungiEntita(m1, 'fantasma', mob);
  aggiungiEntita(m2, 're', mob);
  aggiungiEntita(m3, 'trappola', mob);

  const tv1 = vistaPubblicaTv(m1);
  const tv2 = vistaPubblicaTv(m2);
  const tv3 = vistaPubblicaTv(m3);

  // Ogni vista segnala il mobile scosso...
  assert.equal(tv1.mobiliScossi.length, 1);
  assert.equal(tv1.mobiliScossi[0].id, mob.id);

  // ...ed è IDENTICA byte per byte tra fantasma, re e trappola!
  assert.deepEqual(tv1, tv2);
  assert.deepEqual(tv2, tv3);

  // Nessun campo contiene mai le parole chiave segrete prima di una cattura.
  const json = JSON.stringify(tv1);
  assert.ok(!json.includes('fantasma'));
  assert.ok(!json.includes('trappola'));
  assert.ok(!json.includes('"tipo"'));
  assert.ok(!json.includes('"re"'));
  for (const s of tv1.mobiliScossi) {
    assert.ok(!('tipo' in s));
    assert.ok(!('valore' in s));
    assert.ok(!('punti' in s));
  }
});

test('raggio della lente: dentroLente restituisce SOLO entità entro R_LENTE', () => {
  const m = mondoVuoto();
  const mobA = MOBILI[0]; // libreria (0.11, 0.17)
  const mobB = MOBILI[11]; // armadio (0.85, 0.80)
  const eVicino = aggiungiEntita(m, 'fantasma', mobA);
  eVicino.x = mobA.x;
  eVicino.y = mobA.y;
  const eLontano = aggiungiEntita(m, 'trappola', mobB);
  eLontano.x = mobB.x;
  eLontano.y = mobB.y;

  // Entità appena fuori dal bordo circolare della lente (corretto per ASPECT).
  const eBordoFuori = aggiungiEntita(m, 're', MOBILI[6]);
  eBordoFuori.x = mobA.x + R_LENTE + 0.005;
  eBordoFuori.y = mobA.y;

  const visti = dentroLente(m, mobA.x, mobA.y);
  assert.equal(visti.length, 1);
  assert.equal(visti[0].id, eVicino.id);
  assert.equal(visti[0].tipo, 'fantasma');

  // Controllo anche sull'asse Y corretto per ASPECT (cerchio perfetto 16:9).
  eBordoFuori.x = mobA.x;
  eBordoFuori.y = mobA.y + (R_LENTE - 0.01) * ASPECT;
  assert.ok(dentroLente(m, mobA.x, mobA.y).some((e) => e.id === eBordoFuori.id));
  eBordoFuori.y = mobA.y + (R_LENTE + 0.01) * ASPECT;
  assert.ok(!dentroLente(m, mobA.x, mobA.y).some((e) => e.id === eBordoFuori.id));
});

test('cattura fantasma (+1), Re d’Oro (+3) e gara di velocità (un secondo colpo va a vuoto)', () => {
  const m = mondoVuoto(['a', 'b', 'c']);
  const f = aggiungiEntita(m, 'fantasma', MOBILI[0]);
  f.x = MOBILI[0].x;
  f.y = MOBILI[0].y;
  const re = aggiungiEntita(m, 're', MOBILI[6]);
  re.x = MOBILI[6].x;
  re.y = MOBILI[6].y;

  const r1 = cattura(m, 'a', f.x, f.y);
  assert.equal(r1.esito, 'preso');
  assert.equal(r1.punti, 1);
  assert.equal(m.giocatori.get('a').punti, 1);
  assert.ok(Math.abs(m.giocatori.get('a').cd - CD_SPARO) < 1e-6);

  // Gara sul Re d'Oro: vince 'b' che spara per primo; 'c' subito dopo nello stesso punto va a vuoto!
  const rb = cattura(m, 'b', re.x, re.y);
  assert.equal(rb.esito, 'preso');
  assert.equal(rb.punti, 3);
  assert.equal(m.giocatori.get('b').punti, 3);
  assert.equal(m.giocatori.get('b').rePresi, 1);

  const rc = cattura(m, 'c', re.x, re.y);
  assert.equal(rc.esito, 'vuoto');
  assert.equal(rc.punti, 0);
  assert.equal(m.giocatori.get('c').punti, 0);
  assert.ok(Math.abs(m.giocatori.get('c').cd - CD_SPARO) < 1e-6);
});

test('trappola: toglie 2 pt (mai sotto 0) e blocca lo scanner per 2,0 s', () => {
  const m = mondoVuoto(['a', 'b']);
  m.giocatori.get('a').punti = 1; // deve fermarsi a 0, non andare a -1
  m.giocatori.get('b').punti = 5; // deve scendere a 3

  const t1 = aggiungiEntita(m, 'trappola', MOBILI[1]);
  t1.x = MOBILI[1].x;
  t1.y = MOBILI[1].y;
  const r1 = cattura(m, 'a', t1.x, t1.y);
  assert.equal(r1.esito, 'trappola');
  assert.equal(r1.punti, -1);
  assert.equal(m.giocatori.get('a').punti, 0);
  assert.equal(m.giocatori.get('a').blocco, T_CORTOCIRCUITO);

  // Durante il cortocircuito lo sparo è bloccato.
  const rb = cattura(m, 'a', 0.5, 0.5);
  assert.equal(rb.esito, 'bloccato');

  const t2 = aggiungiEntita(m, 'trappola', MOBILI[2]);
  t2.x = MOBILI[2].x;
  t2.y = MOBILI[2].y;
  const r2 = cattura(m, 'b', t2.x, t2.y);
  assert.equal(r2.esito, 'trappola');
  assert.equal(r2.punti, -2);
  assert.equal(m.giocatori.get('b').punti, 3);
  assert.equal(m.giocatori.get('b').blocco, T_CORTOCIRCUITO);

  // Dopo 2,0 s lo scanner torna operativo.
  for (let i = 0; i < 65; i++) passoMondo(m, 1 / 30);
  assert.equal(m.giocatori.get('a').blocco, 0);
  assert.equal(m.giocatori.get('a').cd, 0);
});

test('ricarica del raggio protonico impedisce raffiche continue', () => {
  const m = mondoVuoto(['a']);
  const r1 = cattura(m, 'a', 0.5, 0.5);
  assert.equal(r1.esito, 'vuoto');
  assert.equal(cattura(m, 'a', 0.5, 0.5).esito, 'ricarica');

  for (let i = 0; i < 25; i++) passoMondo(m, 1 / 30);
  assert.equal(cattura(m, 'a', 0.5, 0.5).esito, 'ricarica');

  for (let i = 0; i < 20; i++) passoMondo(m, 1 / 30);
  assert.equal(cattura(m, 'a', 0.5, 0.5).esito, 'vuoto');
});

test('spostaLente valida e clampa le coordinate in [0, 1]', () => {
  const m = mondoVuoto(['a']);
  assert.equal(spostaLente(m, 'a', -0.4, 1.8), true);
  assert.equal(m.giocatori.get('a').u, 0);
  assert.equal(m.giocatori.get('a').v, 1);
  assert.equal(spostaLente(m, 'a', NaN, 0.5), false);
});

test('fase finale di Mezzanotte (ultimi 15 s): raddoppia fantasmi e genera 2 Re d’Oro', () => {
  const qNorm = quoteEntita(6, false);
  const qMz = quoteEntita(6, true);
  assert.equal(qMz.fantasmi, qNorm.fantasmi * 2);
  assert.equal(qMz.re, 2);
  assert.ok(qMz.trappole > qNorm.trappole);

  const m = creaMondo({ ids: ['a', 'b', 'c', 'd', 'e', 'f'], rng: semina(99) });
  m.t = T_MEZZANOTTE - 0.1;
  const ev = passoMondo(m, 0.2);
  assert.ok(ev.some((e) => e.tipo === 'mezzanotte'));
  assert.equal(m.mezzanotteAttivata, true);
  assert.equal(vistaPubblicaTv(m).mezzanotte, true);

  const numRe = m.entita.filter((e) => e.tipo === 're').length;
  const numFant = m.entita.filter((e) => e.tipo === 'fantasma').length;
  assert.equal(numRe, 2);
  assert.equal(numFant, qMz.fantasmi);

  // Scadenza a DURATA (60 s) chiude la partita e restituisce punteggi validi.
  m.t = DURATA - 0.05;
  const evFine = passoMondo(m, 0.2);
  assert.ok(evFine.some((e) => e.tipo === 'fine'));
  assert.equal(m.finito, true);
  const ris = risultati(m);
  assert.equal(Object.keys(ris.punteggi).length, 6);
  assert.equal(ris.alto, true);
});
