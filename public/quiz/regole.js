// Regole pure del Quiz (niente DOM, niente rete): lettura della banca domande,
// pescaggio, punti e bonus, classifica, comportamento delle CPU.
// Si provano con test/quiz.test.mjs.

import { clamp } from '../shared/util.js';

export const TEMPO_DOMANDA = 30; // secondi
export const NUMERI_DOMANDE = [10, 15, 20, 30];
export const LETTERE = ['A', 'B', 'C', 'D'];
export const DIFFICOLTA = ['Facile', 'Media', 'Difficile'];

export const PUNTI = {
  base: 100,
  rapidita: 30, // al massimo, se si conferma subito
  fulmine: 15,
  serie: { 3: 10, 4: 20, 5: 30 }, // dalla 5ª in poi resta 30
  genio: 25,
};

const INFO_CATEGORIE = {
  'Cultura Generale': { emoji: '🌍', colore: '#3ec6ff' },
  Musica: { emoji: '🎵', colore: '#ff5fc4' },
  Cinema: { emoji: '🎬', colore: '#ffb52e' },
  Scienza: { emoji: '🔬', colore: '#3ddc97' },
};
export const CATEGORIE_BASE = Object.keys(INFO_CATEGORIE);
export const infoCategoria = (nome) => INFO_CATEGORIE[nome] || { emoji: '❓', colore: '#c7a6ff' };

// ---------------------------------------------------------------------------
// Lettura di domande-quiz.txt

const RE_TESTATA = /^\[([^\]|]+)(?:\|\s*([^\]]+))?\]\s+(.+)$/;

// Confronto tra testi scritti a mano: conta il contenuto, non maiuscole e spazi.
const chiave = (s) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

// Impronta stabile (FNV-1a a 32 bit) del testo: resta uguale tra una partita e l'altra.
export function idDomanda(testo) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(chiave(testo))) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function normalizzaCategoria(nome) {
  const pulito = nome.replace(/\s+/g, ' ').trim();
  const nota = CATEGORIE_BASE.find((c) => chiave(c) === chiave(pulito));
  if (nota) return nota;
  // Le sigle corte (TV, NBA) restano maiuscole, "SPORT" diventa "Sport".
  return pulito
    .split(' ')
    .map((p) => (p.length > 3 && p === p.toUpperCase() ? p.toLowerCase() : p))
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

const normalizzaDifficolta = (v) => DIFFICOLTA.find((d) => chiave(d) === chiave(v || '')) || 'Media';

// Legge tutto il file. Un blocco sbagliato viene scartato da solo, senza toccare
// quelli vicini. Restituisce { domande, errori: [{ riga, motivo }], categorie: [{ nome, n }] }.
export function analizzaDomandeQuiz(testo) {
  const blocchi = [];
  let blocco = null;
  let vuota = true; // c'era una riga vuota subito prima?
  String(testo ?? '')
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\r|\n/)
    .forEach((grezza, i) => {
      const riga = grezza.trim();
      if (!riga) {
        vuota = true;
        return;
      }
      if (riga.startsWith('#')) return;
      const opzione = /^[*-]/.test(riga);
      // Una riga che non è un'opzione apre sempre un blocco nuovo (magari sbagliato),
      // e così anche le opzioni "orfane" dopo un blocco già completo.
      if (!opzione || !blocco || (vuota && blocco.righe.length >= 4)) {
        blocco = { riga: i + 1, testata: opzione ? null : riga.match(RE_TESTATA), righe: [] };
        blocchi.push(blocco);
      }
      if (opzione) blocco.righe.push(riga);
      vuota = false;
    });

  const domande = [];
  const errori = [];
  const viste = new Set();
  const nomi = new Map(); // la prima grafia di una categoria nuova vale per tutte
  for (const b of blocchi) {
    const esito = leggiBlocco(b, nomi);
    if (esito.domanda && viste.has(esito.domanda.id)) esito.motivo = 'domanda doppia: è già nel file';
    if (esito.motivo) {
      errori.push({ riga: b.riga, motivo: esito.motivo });
      console.warn(`domande-quiz.txt, riga ${b.riga}: domanda saltata (${esito.motivo})`);
      continue;
    }
    viste.add(esito.domanda.id);
    domande.push(esito.domanda);
  }
  return { domande, errori, categorie: contaCategorie(domande) };
}

function leggiBlocco(b, nomi) {
  if (!b.testata) return { motivo: 'manca "[Categoria] Domanda?"' };
  const giuste = b.righe.filter((r) => /^\*\s+\S/.test(r));
  const sbagliate = b.righe.filter((r) => /^-\s+\S/.test(r));
  if (b.righe.length !== 4 || giuste.length !== 1 || sbagliate.length !== 3) {
    return { motivo: `servono 1 riga "* " e 3 righe "- ", trovate ${giuste.length} e ${sbagliate.length}` };
  }
  const pulisci = (r) => r.slice(1).trim();
  const corretta = pulisci(giuste[0]);
  const errate = sbagliate.map(pulisci);
  if (new Set([corretta, ...errate].map(chiave)).size !== 4) return { motivo: 'due risposte sono uguali' };
  if (!b.testata[1].trim()) return { motivo: 'la categoria è vuota' };
  const categoria = normalizzaCategoria(b.testata[1]);
  const k = chiave(categoria);
  if (!nomi.has(k)) nomi.set(k, categoria);
  const testo = b.testata[3].trim();
  return {
    domanda: { id: idDomanda(testo), categoria: nomi.get(k), difficolta: normalizzaDifficolta(b.testata[2]), testo, corretta, errate },
  };
}

// Prima le quattro categorie ufficiali, poi quelle aggiunte, nell'ordine del file.
function contaCategorie(domande) {
  const conta = new Map(CATEGORIE_BASE.map((c) => [c, 0]));
  for (const d of domande) conta.set(d.categoria, (conta.get(d.categoria) || 0) + 1);
  return [...conta].filter(([, n]) => n > 0).map(([nome, n]) => ({ nome, n }));
}

// ---------------------------------------------------------------------------
// Pescaggio

export function mescola(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pesca n domande dividendole in parti uguali tra le categorie, partendo da quelle
// mai uscite, e le ordina dalle più facili alle più difficili alternando le categorie.
// Restituisce { scelte, usate }: "usate" è la memoria ripulita dalle categorie finite;
// le domande si segnano una per una quando escono davvero (segnaUsata).
export function estraiDomandeQuiz(domande, { n, categorie = null, usate = [], rng = Math.random }) {
  const memoria = new Set(usate);
  const perCategoria = new Map();
  for (const d of domande) {
    if (categorie && !categorie.includes(d.categoria)) continue;
    if (!perCategoria.has(d.categoria)) perCategoria.set(d.categoria, []);
    perCategoria.get(d.categoria).push(d);
  }
  const mazzi = mescola([...perCategoria.values()], rng).map((tutte) => ({
    tutte,
    nuove: mescola(tutte.filter((d) => !memoria.has(d.id)), rng),
    vecchie: mescola(tutte.filter((d) => memoria.has(d.id)), rng),
    prese: [],
  }));

  let mancano = n;
  while (mancano > 0) {
    let pescate = 0;
    for (const m of mazzi) {
      if (!mancano) break;
      if (!m.nuove.length && m.vecchie.length) {
        // Finite le domande nuove: la categoria ricomincia da capo.
        for (const d of m.tutte) memoria.delete(d.id);
        m.nuove = m.vecchie;
        m.vecchie = [];
      }
      if (!m.nuove.length) continue;
      m.prese.push(m.nuove.pop());
      mancano--;
      pescate++;
    }
    if (!pescate) break; // non ci sono più domande
  }

  const livello = (d) => DIFFICOLTA.indexOf(d.difficolta);
  for (const m of mazzi) m.prese.sort((a, b) => livello(a) - livello(b));
  const scelte = [];
  while (mazzi.some((m) => m.prese.length)) {
    const giro = mescola(mazzi.filter((m) => m.prese.length), rng);
    // Mai la stessa categoria due volte di fila a cavallo tra due giri.
    if (giro.length > 1 && scelte.length && giro[0].prese[0].categoria === scelte.at(-1).categoria) giro.push(giro.shift());
    for (const m of giro) scelte.push(m.prese.shift());
  }
  return { scelte, usate: [...memoria] };
}

export const segnaUsata = (usate, id) => (usate.includes(id) ? usate : [...usate, id]);

// Mescola le risposte: { ..., opzioni: [4 testi], corretta: indice }.
export function preparaDomanda(d, rng = Math.random) {
  const opzioni = mescola([d.corretta, ...d.errate], rng);
  return { id: d.id, categoria: d.categoria, difficolta: d.difficolta, testo: d.testo, opzioni, corretta: opzioni.indexOf(d.corretta) };
}

// Quante domande finali valgono doppio nello Sprint Finale.
export const domandeSprint = (totale) => Math.min(totale, totale < 15 ? 2 : 3);
export const inSprint = (indice, totale, attivo) => !!attivo && indice >= totale - domandeSprint(totale);

// ---------------------------------------------------------------------------
// Punti

export const nuovoGiocatore = () => ({ punti: 0, serie: 0, serieMax: 0, esatte: 0 });

export const bonusRapidita = (tempo) => Math.round(PUNTI.rapidita * clamp((TEMPO_DOMANDA - tempo) / TEMPO_DOMANDA, 0, 1));
export const bonusSerie = (serie) => (serie < 3 ? 0 : PUNTI.serie[Math.min(5, serie)]);

// I due orologi di una domanda. "lettura" corre da quando la domanda è sullo schermo (ci si
// regolano le CPU); "trascorso", cioè il conto alla rovescia, parte solo quando qualcuno
// ("primo") ha confermato.
export function avanzaOrologi(q, dt) {
  q.lettura = (q.lettura || 0) + dt;
  if (q.primo != null) q.trascorso = Math.min(TEMPO_DOMANDA, q.trascorso + dt);
}

// Tutti i giocatori confermati? (attivi = umani collegati + CPU)
export const tuttiConfermati = (attivi, risposte) => attivi.length > 0 && attivi.every((id) => risposte[id]?.confermata);

// stato: { id: { punti, serie, serieMax, esatte } }
// risposte: { id: { opzione, tempo, confermata } } — chi ha solo toccato una risposta senza
// confermarla la gioca lo stesso, ma come se fosse arrivata allo scadere (niente rapidità né Fulmine).
export function calcolaEsitoDomanda(stato, risposte, indiceCorretto, { puntiDoppi = false } = {}) {
  const ids = Object.keys(stato);
  const tempoDi = (r) => (r.confermata ? clamp(r.tempo, 0, TEMPO_DOMANDA) : TEMPO_DOMANDA);
  const esatti = ids.filter((id) => risposte[id]?.opzione === indiceCorretto);
  const confermati = esatti.filter((id) => risposte[id].confermata);
  const primo = Math.min(...confermati.map((id) => tempoDi(risposte[id])));
  const fulmini = confermati.filter((id) => tempoDi(risposte[id]) === primo);
  const genio = ids.length >= 3 && esatti.length === 1 ? esatti[0] : null;

  const esiti = {};
  const nuovo = {};
  for (const id of ids) {
    const g = stato[id];
    const r = risposte[id];
    const opzione = r?.opzione ?? null;
    if (!esatti.includes(id)) {
      esiti[id] = { esatta: false, opzione, base: 0, rapidita: 0, fulmine: 0, serie: 0, genio: 0, totale: 0 };
      nuovo[id] = { ...g, serie: 0 };
      continue;
    }
    const serie = g.serie + 1;
    const e = {
      esatta: true,
      opzione,
      base: PUNTI.base * (puntiDoppi ? 2 : 1),
      rapidita: bonusRapidita(tempoDi(r)),
      fulmine: fulmini.includes(id) ? PUNTI.fulmine : 0,
      serie: bonusSerie(serie),
      genio: genio === id ? PUNTI.genio : 0,
    };
    e.totale = e.base + e.rapidita + e.fulmine + e.serie + e.genio;
    esiti[id] = e;
    nuovo[id] = { punti: g.punti + e.totale, serie, serieMax: Math.max(g.serieMax, serie), esatte: g.esatte + 1 };
  }
  return { esiti, stato: nuovo, fulmini, genio, classifica: classificaQuiz(nuovo) };
}

// Dal primo all'ultimo; a pari punti stessa posizione (1°, 1°, 3°) e prima chi ne ha indovinate di più.
export function classificaQuiz(stato) {
  const righe = Object.entries(stato)
    .map(([id, g]) => ({ id, punti: g.punti, esatte: g.esatte }))
    .sort((a, b) => b.punti - a.punti || b.esatte - a.esatte);
  righe.forEach((r, i) => {
    r.posizione = i && righe[i - 1].punti === r.punti ? righe[i - 1].posizione : i + 1;
  });
  return righe;
}

// ---------------------------------------------------------------------------
// CPU: sanno o non sanno la risposta, e ci mettono il tempo di leggere e pensare.

const PROBABILITA = {
  Facile: [0.55, 0.75, 0.92],
  Media: [0.38, 0.6, 0.8],
  Difficile: [0.26, 0.45, 0.68],
};
export const probabilitaBot = (livello, difficolta) => PROBABILITA[difficolta][livello];

export function pianificaBot(cpu, domanda) {
  const sa = cpu.prob(probabilitaBot(cpu.livello, domanda.difficolta));
  const opzione = sa ? domanda.corretta : cpu.scegli([0, 1, 2, 3].filter((i) => i !== domanda.corretta));
  let pensiero = cpu.pensa(1.5, 9.5);
  if (sa) pensiero *= 0.8;
  if (domanda.difficolta === 'Difficile') pensiero = pensiero * 1.2 + 1;
  return { opzione, tempo: clamp(3.5 + domanda.testo.length * 0.035 + pensiero, 4, 24) };
}
