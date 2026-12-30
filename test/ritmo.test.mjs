// Test unitari delle regole pure di Maestro del Ritmo.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STRUMENTI, ROUNDS,
  FINESTRA_PERFETTO, FINESTRA_BUONO, FINESTRA_QUASI,
  BONUS_ASSOLO,
  generaProgramma, valutaEsecuzione,
  punteggioClassifica, dettaglioClassifica,
} from '../public/games/ritmo/regole.js';

test('generaProgramma è deterministico sui 5 round crescenti con Gran Finale ×1,5', () => {
  const a = generaProgramma(4242);
  const b = generaProgramma(4242);
  const c = generaProgramma(9876);

  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 5);
  assert.deepEqual(a.map((f) => f.note.length), [3, 4, 4, 5, 6]);
  assert.deepEqual(a.map((f) => f.molt), [1, 1, 1, 1, 1.5]);
  assert.equal(a[4].bis, true);

  // Controlla range dei pad e assenza di frasi monotone identiche su più semi.
  for (let seme = 1; seme <= 30; seme++) {
    const prog = generaProgramma(seme * 17);
    assert.equal(prog.length, ROUNDS.length);
    for (const frase of prog) {
      assert.ok(frase.msBeat > 0);
      assert.ok(frase.durataBattutaBeats >= 4);
      const padUnici = new Set();
      for (const n of frase.note) {
        assert.ok(Number.isInteger(n.pad) && n.pad >= 0 && n.pad < STRUMENTI.length);
        assert.ok(typeof n.beat === 'number' && n.beat >= 0);
        padUnici.add(n.pad);
      }
      assert.ok(padUnici.size >= 2, `round ${frase.numero} ha tutti i pad identici`);
    }
  }
});

test('valutaEsecuzione premia Perfetto (±95 ms), Buono (±220 ms), Quasi (±380 ms) e Assolo Perfetto', () => {
  const tZero = 10_000;
  const frase = {
    numero: 1,
    bpm: 120,
    msBeat: 500,
    molt: 1,
    note: [
      { pad: 0, beat: 0 },
      { pad: 1, beat: 1 },
      { pad: 2, beat: 2 },
    ],
  };

  // Tutti perfetti entro ±95 ms -> 3*3 + 3 bonus Assolo = 12
  const esPerf = valutaEsecuzione(frase, [
    { pad: 0, t: tZero + 0 },
    { pad: 1, t: tZero + 500 + FINESTRA_PERFETTO },
    { pad: 2, t: tZero + 1000 - FINESTRA_PERFETTO },
  ], tZero);
  assert.equal(esPerf.assolo, true);
  assert.equal(esPerf.perfetti, 3);
  assert.equal(esPerf.tocchiExtra, 0);
  assert.equal(esPerf.puntiRound, 9 + BONUS_ASSOLO);

  // Mix Perfetto + Buono (±220 ms) -> ancora Assolo Perfetto (2*3 + 2 + 3 = 11)
  const esBuono = valutaEsecuzione(frase, [
    { pad: 0, t: tZero + 20 },
    { pad: 1, t: tZero + 500 + FINESTRA_BUONO },
    { pad: 2, t: tZero + 1000 - FINESTRA_BUONO },
  ], tZero);
  assert.equal(esBuono.assolo, true);
  assert.equal(esBuono.perfetti, 1);
  assert.equal(esBuono.puntiRound, 3 + 2 + 2 + BONUS_ASSOLO);

  // Nota Quasi (±380 ms) vale +1 ma annulla il bonus Assolo (3 + 2 + 1 = 6)
  const esQuasi = valutaEsecuzione(frase, [
    { pad: 0, t: tZero + 10 },
    { pad: 1, t: tZero + 500 + 150 },
    { pad: 2, t: tZero + 1000 + FINESTRA_QUASI },
  ], tZero);
  assert.equal(esQuasi.assolo, false);
  assert.equal(esQuasi.esitiNote[2].esito, 'quasi');
  assert.equal(esQuasi.puntiRound, 3 + 2 + 1);
});

test('valutaEsecuzione penalizza pad errato, fuori finestra e spam di tocchi extra senza scendere sotto 0', () => {
  const tZero = 5000;
  const frase = {
    numero: 2,
    bpm: 120,
    msBeat: 500,
    molt: 1,
    note: [
      { pad: 0, beat: 0 },
      { pad: 1, beat: 1 },
      { pad: 2, beat: 2 },
    ],
  };

  // Pad sbagliato e nota fuori finestra -> 0 e niente Assolo
  const esErr = valutaEsecuzione(frase, [
    { pad: 0, t: tZero },
    { pad: 3, t: tZero + 500 }, // colore sbagliato!
    { pad: 2, t: tZero + 1000 + FINESTRA_QUASI + 50 }, // troppo tardi
  ], tZero);
  assert.equal(esErr.assolo, false);
  assert.equal(esErr.esitiNote[0].esito, 'perfetto');
  assert.equal(esErr.esitiNote[1].esito, 'errore');
  assert.equal(esErr.esitiNote[2].esito, 'mancata');
  assert.equal(esErr.tocchiExtra, 1); // il tocco tardivo resta non associato
  assert.equal(esErr.puntiRound, 2); // 3 - 1 extra

  // Spam pesante sui tamburi -> mai sotto 0
  const esSpam = valutaEsecuzione(frase, [
    { pad: 3, t: tZero + 20 },
    { pad: 3, t: tZero + 120 },
    { pad: 3, t: tZero + 220 },
    { pad: 3, t: tZero + 320 },
    { pad: 3, t: tZero + 600 },
    { pad: 3, t: tZero + 1200 },
  ], tZero);
  assert.equal(esSpam.assolo, false);
  assert.equal(esSpam.puntiRound, 0);
  assert.ok(esSpam.tocchiExtra >= 3);
});

test('Gran Finale ×1,5 e spareggio classifica sul numero di note PERFETTO', () => {
  const tZero = 20_000;
  const fraseBis = {
    numero: 5,
    bpm: 124,
    msBeat: 60000 / 124,
    molt: 1.5,
    bis: true,
    note: [
      { pad: 0, beat: 0 },
      { pad: 1, beat: 0.5 },
      { pad: 2, beat: 1.5 },
      { pad: 3, beat: 2.5 },
      { pad: 1, beat: 3 },
      { pad: 0, beat: 4 },
    ],
  };

  const tocchi = fraseBis.note.map((n) => ({
    pad: n.pad,
    t: tZero + n.beat * fraseBis.msBeat,
  }));
  const esBis = valutaEsecuzione(fraseBis, tocchi, tZero);
  assert.equal(esBis.assolo, true);
  assert.equal(esBis.perfetti, 6);
  // (6*3 + 3 bonus Assolo) * 1.5 = 21 * 1.5 = 31.5 -> Math.round = 32
  assert.equal(esBis.puntiRound, 32);

  const s1 = punteggioClassifica(50, 8);
  const s2 = punteggioClassifica(50, 12);
  assert.ok(s2 > s1, 'a parità di punti vince chi ha fatto più Perfetti');
  assert.equal(dettaglioClassifica(50, 12), '50 pt (12 perfetti)');
});
