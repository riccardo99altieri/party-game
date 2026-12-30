// Maestro del Ritmo — regole pure (zero canvas, zero rete, zero window).
// Definisce strumenti, progressione dei 5 round, generazione deterministica
// delle frasi musicali, valutazione al millisecondo e Spareggio per perfetti.

import { seeded } from '../../shared/util.js';

// 4 pad disposti 2×2 in modo identico su TV e telefono:
// colore + emoji + forma + posizione fissa + nota dell'accordo di Do maggiore.
export const STRUMENTI = [
  { id: 0, nome: 'Tamburo', emoji: '🥁', simbolo: '▲', colore: '#ef4444', nota: 0 },  // Do
  { id: 1, nome: 'Tromba',  emoji: '🎺', simbolo: '●', colore: '#eab308', nota: 4 },  // Mi
  { id: 2, nome: 'Synth',   emoji: '🎹', simbolo: '■', colore: '#22c55e', nota: 7 },  // Sol
  { id: 3, nome: 'Campana', emoji: '🔔', simbolo: '★', colore: '#0284c7', nota: 12 }, // Do alto
];

// Finestre di precisione in millisecondi rispetto al battito atteso.
export const FINESTRA_PERFETTO = 95;
export const FINESTRA_BUONO = 220;
export const FINESTRA_QUASI = 380;

// Punteggi base prima del moltiplicatore di round.
export const PUNTI_PERFETTO = 3;
export const PUNTI_BUONO = 2;
export const PUNTI_QUASI = 1;
export const BONUS_ASSOLO = 3;
export const PENALITA_EXTRA = 1;

// Struttura temporale comune a host e test.
export const BATTITI_CONTEGGIO = 2;
export const BATTITI_PONTE = 2;
export const DURATA_ESITO = 2.2;

// 5 round progressivi (~55–62 s complessivi con conteggio, ponte ed esito).
export const ROUNDS = [
  {
    numero: 1,
    bpm: 110,
    numNote: 3,
    molt: 1,
    bis: false,
    patterns: [
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
    ],
  },
  {
    numero: 2,
    bpm: 114,
    numNote: 4,
    molt: 1,
    bis: false,
    patterns: [
      [0, 1, 2, 3],
    ],
  },
  {
    numero: 3,
    bpm: 116,
    numNote: 4,
    molt: 1,
    bis: false,
    patterns: [
      [0, 1, 1.5, 2.5],
      [0, 0.5, 1.5, 2.5],
      [0, 1, 2, 2.5],
    ],
  },
  {
    numero: 4,
    bpm: 120,
    numNote: 5,
    molt: 1,
    bis: false,
    patterns: [
      [0, 1, 2, 2.5, 3.5],
      [0, 0.5, 1.5, 2.5, 3.5],
      [0, 1, 1.5, 2.5, 3],
    ],
  },
  {
    numero: 5,
    bpm: 124,
    numNote: 6,
    molt: 1.5,
    bis: true,
    patterns: [
      [0, 0.5, 1.5, 2.5, 3, 4],
      [0, 1, 1.5, 2.5, 3, 4],
      [0, 0.5, 1.5, 2, 3, 3.5],
    ],
  },
];

// Numero massimo di tocchi accettati per giocatore in un singolo round.
export function maxTocchiRound(frase) {
  return frase.note.length + 2;
}

// Genera deterministicamente le 5 frasi del concerto a partire dal seme.
export function generaProgramma(seme) {
  const rng = seeded(Number(seme) || 1);
  return ROUNDS.map((cfg) => {
    const msBeat = 60000 / cfg.bpm;
    const beats = rng.pick(cfg.patterns);
    const note = [];

    for (let i = 0; i < beats.length; i++) {
      let pad = rng.int(0, STRUMENTI.length - 1);
      // Evita 3 note uguali di fila per rendere la frase orecchiabile e varia.
      if (i >= 2 && note[i - 1].pad === pad && note[i - 2].pad === pad) {
        pad = (pad + rng.int(1, STRUMENTI.length - 1)) % STRUMENTI.length;
      }
      note.push({ pad, beat: beats[i] });
    }

    // Garanzia extra: mai tutte note identiche nello stesso round.
    if (note.every((n) => n.pad === note[0].pad)) {
      const idx = note.length - 1;
      note[idx].pad = (note[idx].pad + 1 + rng.int(0, 2)) % STRUMENTI.length;
    }

    const maxBeat = beats[beats.length - 1];
    const durataBattutaBeats = Math.max(4, Math.ceil(maxBeat) + 1);

    return {
      numero: cfg.numero,
      bpm: cfg.bpm,
      msBeat,
      durataBattutaBeats,
      molt: cfg.molt,
      bis: cfg.bis,
      note,
    };
  });
}

// Valuta i tocchi del giocatore rispetto a tZero e restituisce punteggio e dettaglio note.
export function valutaEsecuzione(frase, tocchi, tZero) {
  const ordinati = (Array.isArray(tocchi) ? tocchi : [])
    .filter((x) => x && Number.isFinite(Number(x.t)) && Number.isInteger(x.pad))
    .map((x) => ({ pad: x.pad, t: Number(x.t) }))
    .sort((a, b) => a.t - b.t);

  const usati = new Array(ordinati.length).fill(false);
  const esitiNote = [];
  let subtotale = 0;
  let perfetti = 0;
  let tutteBuone = frase.note.length > 0;

  for (let i = 0; i < frase.note.length; i++) {
    const nota = frase.note[i];
    const tAtteso = tZero + nota.beat * frase.msBeat;
    let bestIdx = -1;
    let bestAbs = Infinity;

    for (let j = 0; j < ordinati.length; j++) {
      if (usati[j]) continue;
      const abs = Math.abs(ordinati[j].t - tAtteso);
      if (abs <= FINESTRA_QUASI && abs < bestAbs) {
        bestAbs = abs;
        bestIdx = j;
      }
    }

    if (bestIdx === -1) {
      esitiNote.push({ esito: 'mancata', pad: nota.pad, dt: null, punti: 0 });
      tutteBuone = false;
      continue;
    }

    usati[bestIdx] = true;
    const tap = ordinati[bestIdx];
    const dt = Math.round(tap.t - tAtteso);

    if (tap.pad !== nota.pad) {
      esitiNote.push({ esito: 'errore', pad: nota.pad, padToccato: tap.pad, dt, punti: 0 });
      tutteBuone = false;
    } else if (bestAbs <= FINESTRA_PERFETTO) {
      esitiNote.push({ esito: 'perfetto', pad: nota.pad, dt, punti: PUNTI_PERFETTO });
      subtotale += PUNTI_PERFETTO;
      perfetti++;
    } else if (bestAbs <= FINESTRA_BUONO) {
      esitiNote.push({ esito: 'buono', pad: nota.pad, dt, punti: PUNTI_BUONO });
      subtotale += PUNTI_BUONO;
    } else {
      esitiNote.push({ esito: 'quasi', pad: nota.pad, dt, punti: PUNTI_QUASI });
      subtotale += PUNTI_QUASI;
      tutteBuone = false;
    }
  }

  let tocchiExtra = 0;
  for (let j = 0; j < usati.length; j++) {
    if (!usati[j]) tocchiExtra++;
  }

  const assolo = tutteBuone && tocchiExtra === 0;
  const bonusAssolo = assolo ? BONUS_ASSOLO : 0;
  const sub = Math.max(0, subtotale + bonusAssolo - tocchiExtra * PENALITA_EXTRA);
  const puntiRound = Math.round(sub * frase.molt);

  return { puntiRound, esitiNote, perfetti, assolo, tocchiExtra };
}

// Punteggio finale per la classifica con spareggio sul numero di note PERFETTO.
export function punteggioClassifica(puntiTotali, perfettiTotali) {
  return puntiTotali + perfettiTotali * 0.01;
}

export function dettaglioClassifica(puntiTotali, perfettiTotali) {
  return `${puntiTotali} pt (${perfettiTotali} perfetti)`;
}
