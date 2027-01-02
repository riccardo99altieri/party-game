// Ultimo Brindisi (modalità 🃏 Carte): tutta la logica, senza schermo, rete o timer.
// Lo stato è un oggetto semplice (si salva in JSON) e le funzioni lo modificano sul posto.
// Regole complete: modalita-carte/01-REGOLAMENTO-COMPLETO.md.
//
// Le fasi: pagine -> turno | (scelta -> giro) -> brindisi -> rivelazione -> verdetto -> …
//          … -> introUltimo -> versaUltimo -> sceltaUltimo -> rivelazione -> verdetto -> pagine | podio
//
// Segretezza: lo schermo legge solo vistaTv(stato), ogni telefono solo vistaTelefono(stato, id)
// e le CPU solo conoscenza(stato, id). Il resto dello stato contiene segreti.

import { seeded, clamp } from '../shared/util.js';

// ---------------------------------------------------------------------------
// Costanti

export const CARTE_MANO = 5;
export const MIN_CARTE_BRINDISI = 2;
export const MAX_CARTE_CALICE = 5;
export const MAX_CARTE_CALICE_INSIEME = 10;
export const CARTE_SOCCORSO = 3;
export const TIMER_FINESTRA_BRINDISI = 7;
export const CARTE_ULTIMO_CALICE = 4;
export const TIMER_ULTIMO_CALICE = 10;
export const PREMIO_MAX_ULTIMO_CALICE = 10;
export const BONUS_REALE = 3;
export const SECONDI_LENTE = 5;
export const ATTESA_SCOLLEGATO = 2;
export const PORTATE_POSSIBILI = [2, 3, 4];
export const TEMPI_TURNO = [15, 20, 35];
export const MODALITA = ['turno', 'insieme'];

// Ritmo delle animazioni sullo schermo grande (secondi).
export const RITMO = {
  regole: 40,
  portata: 4,
  tesori: 6,
  carta: 4.5,
  introUltimo: 3.5,
  chiBeve: 2, // le teste di chi beve, prima di girare le carte
  carteMax: 6, // la rivelazione non dura mai di più
  passoCarta: 0.9,
  dopoCarte: 1,
  verdetto: 5.5,
  lente: 1.6,
  giullare: 1.8,
  vendita: 0.9,
  versamento: 0.4,
  alzate: 2,
};

// ---------------------------------------------------------------------------
// Catalogo delle 13 carte

export const CARTE = {
  goccia_1: { nome: 'Goccia Rubino', simbolo: '🍷', badge: '+1', valore: 1, famiglia: 'tesoro', colore: '#f59e0b', testo: 'Vale +1 💎 nel Calice', spiega: 'Aggiunge 1 rubino al Calice. Coperta, sembra un Veleno!' },
  calice_2: { nome: 'Calice Ambrato', simbolo: '🏺', badge: '+2', valore: 2, famiglia: 'tesoro', colore: '#f59e0b', testo: 'Vale +2 💎 nel Calice', spiega: 'Aggiunge 2 rubini al Calice.' },
  rubino_3: { nome: 'Rubino Puro', simbolo: '💎', badge: '+3', valore: 3, famiglia: 'tesoro', colore: '#d97706', testo: 'Vale +3 💎 nel Calice', spiega: 'Aggiunge 3 rubini al Calice: scoperto è un’ottima esca.' },
  corona_4: { nome: 'Corona Liquida', simbolo: '👑', badge: '+4', valore: 4, famiglia: 'tesoro', colore: '#b45309', testo: 'Vale +4 💎 nel Calice', spiega: 'Aggiunge 4 rubini al Calice: il tesoro più grande.' },
  elisir_x2: { nome: 'Elisir Doppio', simbolo: '✨', badge: '×2', valore: 1, famiglia: 'tesoro', colore: '#eab308', testo: '+1 💎 e RADDOPPIA il Calice!', spiega: 'Vale +1 e raddoppia tutto il Calice, anche il bottino di un Veleno.' },
  veleno: { nome: 'Veleno Reale', simbolo: '☠️', badge: '☠️', valore: 0, famiglia: 'alchimia', colore: '#7c3aed', testo: 'Solo coperto. Rubi i 💎 a chi beve', spiega: 'Si versa solo coperto. Chi beve perde 2 rubini e il tesoro del Calice va a te.' },
  antidoto: { nome: 'Foglia d’Antidoto', simbolo: '🌿', badge: '+1', valore: 1, famiglia: 'alchimia', colore: '#10b981', testo: '+1 💎 · Cura o scuda dal ☠️', spiega: 'Vale +1. Cancella il Veleno che sta sotto, oppure blocca il prossimo che arriva sopra.' },
  specchio: { nome: 'Goccia Specchio', simbolo: '🪞', badge: '🪞', valore: 2, famiglia: 'alchimia', colore: '#6366f1', testo: 'Copia la carta subito sotto!', spiega: 'Diventa uguale alla carta subito sotto, ma a nome tuo. Sul fondo vale +2.' },
  mano_lesta: { nome: 'Mano Lesta', simbolo: '🦝', badge: '−2', valore: 0, famiglia: 'alchimia', colore: '#d946ef', testo: 'Rubi 2 💎 se un altro lo beve puro', spiega: 'Se un altro beve il Calice puro, prima gli rubi fino a 2 rubini.' },
  lente: { nome: 'Lente dell’Alchimista', simbolo: '👁️', badge: '👁️', valore: 0, famiglia: 'scena', colore: '#0284c7', testo: 'Sbircia un Calice + Pesca 1', spiega: 'Guardi in segreto tutte le carte di un Calice, poi peschi 1 carta.' },
  giullare: { nome: 'Mano del Giullare', simbolo: '🔀', badge: '🔀', valore: 0, famiglia: 'scena', colore: '#0ea5e9', testo: 'Sposta la carta in cima + Pesca 1', spiega: 'Sposti la carta in cima a un Calice sopra un altro, poi peschi 1 carta.' },
  scippo: { nome: 'Scippo al Volo', simbolo: '🦅', badge: '⚡', valore: 0, famiglia: 'reazione', colore: '#e11d48', testo: 'REAZIONE: Rubi tu il Brindisi!', spiega: 'Quando un altro brinda, gli strappi il Calice e lo bevi tu.' },
  anello: { nome: 'Anello d’Argento', simbolo: '🛡️', badge: '⚡', valore: 0, famiglia: 'reazione', colore: '#be123c', testo: 'REAZIONE: Bevi immune dal ☠️!', spiega: 'Bevi senza rischi: se c’è il Veleno non perdi niente e rubi 2 rubini all’avvelenatore.' },
};

export const TIPI = Object.keys(CARTE);
export const eIngrediente = (tipo) => CARTE[tipo].famiglia === 'tesoro' || CARTE[tipo].famiglia === 'alchimia';
export const eColpoDiScena = (tipo) => !eIngrediente(tipo);

// Quante copie di ogni carta nel mazzo base da 60, per scaglione di Portata.
export const COMPOSIZIONE = [
  { goccia_1: 14, calice_2: 12, rubino_3: 9, corona_4: 6, veleno: 12, antidoto: 7 },
  { goccia_1: 11, calice_2: 9, rubino_3: 7, corona_4: 5, veleno: 10, antidoto: 6, elisir_x2: 3, lente: 5, scippo: 4 },
  { goccia_1: 9, calice_2: 8, rubino_3: 6, corona_4: 4, veleno: 9, antidoto: 5, elisir_x2: 3, lente: 3, scippo: 2, specchio: 3, mano_lesta: 3, giullare: 3, anello: 2 },
];

// Le carte mai viste che ogni scaglione porta in tavola (la TV le presenta).
export const CARTE_NUOVE = [
  ['veleno', 'antidoto'], // più i quattro Tesori, presentati insieme
  ['elisir_x2', 'lente', 'scippo'],
  ['specchio', 'mano_lesta', 'giullare', 'anello'],
];
export const TESORI_BASE = ['goccia_1', 'calice_2', 'rubino_3', 'corona_4'];

export const CALICI = [
  { id: 'rubino', nome: 'Rubino', emoji: '🔴', colore: '#ef2d4e' },
  { id: 'zaffiro', nome: 'Zaffiro', emoji: '🔵', colore: '#2f7bff' },
  { id: 'smeraldo', nome: 'Smeraldo', emoji: '🟢', colore: '#22c55e' },
  { id: 'ambra', nome: 'Ambra', emoji: '🟡', colore: '#ffb71b' },
  { id: 'ametista', nome: 'Ametista', emoji: '🟣', colore: '#b05cff' },
];

export const scaglione = (portata) => clamp(portata, 1, 3) - 1;

export function parametri(n) {
  if (n <= 4) return { calici: 3, riserva: 3, mazzi: 1 };
  if (n <= 6) return { calici: 3, riserva: 4, mazzi: 1 };
  if (n <= 10) return { calici: 4, riserva: 4, mazzi: 2 };
  return { calici: 5, riserva: 5, mazzi: 3 };
}

export function nomePortata(portata, totale) {
  if (portata >= totale) return 'L’Ultimo Brindisi';
  if (portata === 1) return 'Antipasto';
  return totale === 4 && portata === 2 ? 'Primo' : 'Portata Reale';
}

// Durata prevista di una partita, in minuti (stime di 04 §1.3 per 3 Portate).
export function minutiStimati(n, modalita, portate) {
  const fascia = n <= 3 ? 0 : n <= 4 ? 1 : n <= 6 ? 2 : n <= 10 ? 3 : 4;
  const classica = modalita === 'insieme' ? [16, 16, 16, 16, 19] : [14, 15, 18, 21, 27];
  return Math.round((classica[fascia] * portate) / 3);
}

// ---------------------------------------------------------------------------
// Caso con seme: il seme sta nello stato, così anche una partita ripresa resta ripetibile.

const PASSO_SEME = 0x6d2b79f5; // lo stesso passo interno di seeded(): si prosegue la stessa serie

function casoDi(stato) {
  const v = seeded(stato.seme).next();
  stato.seme = (stato.seme + PASSO_SEME) >>> 0;
  return v;
}

const scegliA = (stato, arr) => arr[Math.floor(casoDi(stato) * arr.length)];

export function mescola(arr, caso) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(caso() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// I tipi di carta del mazzo, ancora in ordine.
export function creaMazzo(nGiocatori, portata) {
  const { mazzi } = parametri(nGiocatori);
  return Object.entries(COMPOSIZIONE[scaglione(portata)]).flatMap(([tipo, n]) => Array(n * mazzi).fill(tipo));
}

// L'uid si assegna dopo aver mescolato: dal numero non si capisce mai che carta è.
function mazzoMescolato(stato, tipi) {
  return mescola(tipi, () => casoDi(stato)).map((tipo) => ({ uid: ++stato.uid, tipo }));
}

// ---------------------------------------------------------------------------
// Partita

const nuovoGiocatore = () => ({
  punti: 0,
  mano: [],
  nuove: [], // uid delle carte appena pescate (il telefono le evidenzia)
  gettoni: 0,
  avvelenamenti: 0,
  brindisiPuri: 0,
  dentro: false, // chi arriva a partita iniziata gioca dalla Portata dopo
  collegato: true,
  scollegatoDa: 0,
});

// opzioni: { id, modalita, portate, tempoTurno, tutorial }
export function creaPartitaCarte(ids, opzioni = {}, seme = 1) {
  const stato = {
    id: opzioni.id || `c${(seme >>> 0).toString(36)}`,
    modalita: MODALITA.includes(opzioni.modalita) ? opzioni.modalita : 'turno',
    portate: PORTATE_POSSIBILI.includes(opzioni.portate) ? opzioni.portate : 3,
    tempoTurno: TEMPI_TURNO.includes(opzioni.tempoTurno) ? opzioni.tempoTurno : 20,
    tutorial: !!opzioni.tutorial,
    seme: seme >>> 0,
    uid: 0,
    q: 0, // numero della fase: i telefoni lo rimandano indietro, così le mosse vecchie si scartano
    fase: 'pagine',
    trascorso: 0,
    durata: 0,
    portata: 0,
    pagine: [],
    pagina: 0,
    giocatori: Object.fromEntries(ids.map((id) => [id, nuovoGiocatore()])),
    ordine: [], // i posti a tavola
    posto: 0, // di chi è il turno (o la Candela)
    postoLiberato: false, // chi era di turno se n'è andato: "posto" indica già il successivo
    calici: [],
    riserva: 0,
    riservaIniziale: 0,
    mazzo: [],
    scarti: [],
    lenti: {},
    note: {},
    scelte: {},
    giro: null,
    brindisi: null,
    ultimo: null,
    classificaFerma: null, // l'ordine in classifica mentre i punti sono coperti da 🤫
    eventi: [], // gli ultimi fatti PUBBLICI, per le animazioni dello schermo
    nEvento: 0,
  };
  stato.ordine = mescola([...ids], () => casoDi(stato));
  iniziaPortata(stato, 1);
  return stato;
}

const g = (stato, id) => stato.giocatori[id];
export const diTurno = (stato) => stato.ordine[stato.posto] ?? null;
export const insieme = (stato) => stato.modalita === 'insieme';
export const ultimaPortata = (stato) => stato.portata >= stato.portate;
const attivi = (stato) => stato.calici.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
const seminati = (stato) => stato.ordine.map((_, k) => stato.ordine[(stato.posto + k) % stato.ordine.length]); // da chi ha la Candela in poi

function vaiA(stato, fase, durata) {
  stato.fase = fase;
  stato.durata = durata;
  stato.trascorso = 0;
  stato.q++;
}

function evento(stato, tipo, dati = {}) {
  stato.eventi.push({ n: ++stato.nEvento, tipo, ...dati });
  if (stato.eventi.length > 40) stato.eventi.shift();
}

function scarta(stato, carta) {
  stato.scarti.push({ uid: carta.uid, tipo: carta.tipo });
}

// Pesca fino a n carte senza superare le 5 in mano. Restituisce quante ne ha prese.
// Lo schermo fa volare le carte dal mazzo (quante sono lo vedono già tutti), tranne che nella distribuzione iniziale.
function pesca(stato, id, n, { annuncia = true } = {}) {
  const chi = g(stato, id);
  let prese = 0;
  while (prese < n && chi.mano.length < CARTE_MANO) {
    if (!stato.mazzo.length) {
      if (!stato.scarti.length) break;
      stato.mazzo = mazzoMescolato(stato, stato.scarti.map((c) => c.tipo));
      stato.scarti = [];
      evento(stato, 'rimescola');
    }
    const c = stato.mazzo.pop();
    chi.mano.push(c);
    chi.nuove.push(c.uid);
    prese++;
  }
  if (prese && annuncia) evento(stato, 'pesca', { chi: id, quante: prese });
  return prese;
}

function togliDallaMano(stato, id, uid) {
  const mano = g(stato, id).mano;
  const i = mano.findIndex((c) => c.uid === uid);
  return i < 0 ? null : mano.splice(i, 1)[0];
}

const nuovoCalice = (reale = false) => ({ reale, carte: [] });

function iniziaPortata(stato, numero) {
  stato.portata = numero;
  for (const id of Object.keys(stato.giocatori)) if (!stato.ordine.includes(id)) stato.ordine.push(id);
  const n = stato.ordine.length;
  const p = parametri(n);
  if (numero > 1) avanzaPosto(stato);
  stato.mazzo = mazzoMescolato(stato, creaMazzo(n, numero));
  stato.scarti = [];
  stato.calici = Array.from({ length: p.calici }, (_, i) => nuovoCalice(i === 0 && ultimaPortata(stato)));
  stato.riserva = stato.riservaIniziale = p.riserva;
  Object.assign(stato, { lenti: {}, note: {}, scelte: {}, giro: null, brindisi: null, ultimo: null, classificaFerma: null });
  const rincorsa = ultimaPortata(stato) ? fanaliniDiCoda(stato) : [];
  for (const id of stato.ordine) {
    const chi = g(stato, id);
    Object.assign(chi, { mano: [], nuove: [], dentro: true, gettoni: rincorsa.includes(id) ? 2 : 1 });
    pesca(stato, id, CARTE_MANO, { annuncia: false });
    chi.nuove = [];
  }
  const s = scaglione(numero);
  const nuove = numero <= 3 ? CARTE_NUOVE[s] : [];
  stato.pagine = [
    ...(numero === 1 && stato.tutorial ? [{ tipo: 'regole' }] : []),
    { tipo: 'portata', rincorsa },
    ...(numero === 1 ? [{ tipo: 'tesori', carte: TESORI_BASE }] : []),
    ...nuove.map((carta) => ({ tipo: 'carta', carta })),
  ];
  stato.pagina = 0;
  vaiA(stato, 'pagine', RITMO[stato.pagine[0].tipo]);
}

// Chi comincia l'ultima Portata in fondo alla classifica (gli ultimi 2 da 8 giocatori in su).
function fanaliniDiCoda(stato) {
  const punti = stato.ordine.map((id) => g(stato, id).punti).sort((a, b) => a - b);
  if (punti[punti.length - 1] === 0) return [];
  const soglia = punti[punti.length >= 8 ? 1 : 0];
  return stato.ordine.filter((id) => g(stato, id).punti <= soglia);
}

function voltaPagina(stato) {
  stato.pagina++;
  if (stato.pagina < stato.pagine.length) return vaiA(stato, 'pagine', RITMO[stato.pagine[stato.pagina].tipo]);
  comincia(stato);
}

// Primo turno (o primo giro) della Portata, e ogni ripartenza dopo un Brindisi.
function comincia(stato) {
  if (!stato.ordine.length) return vaiA(stato, 'podio', 0);
  if (insieme(stato)) iniziaGiro(stato);
  else iniziaTurno(stato);
}

function avanzaPosto(stato) {
  if (stato.postoLiberato) stato.postoLiberato = false;
  else stato.posto++;
  stato.posto = stato.ordine.length ? stato.posto % stato.ordine.length : 0;
}

// ---------------------------------------------------------------------------
// Che cosa si può fare

const brindabili = (stato) => attivi(stato).filter((i) => stato.calici[i].carte.length >= MIN_CARTE_BRINDISI);
const tuttiPieni = (stato) => attivi(stato).every((i) => stato.calici[i].carte.length >= MAX_CARTE_CALICE);

// Gli indici dei Calici dove ogni azione è possibile adesso, per quel giocatore.
export function possibilita(stato, id) {
  const niente = { versaIn: [], brindaIn: [], lenteIn: [], giullareDa: [], vendi: false, aspetta: false, obbligo: null };
  const chi = g(stato, id);
  if (!chi?.dentro) return niente;
  if (stato.fase === 'versaUltimo') return { ...niente, versaIn: [stato.ultimo.calice] };
  const tutti = attivi(stato);
  const daBere = brindabili(stato);
  const vuota = chi.mano.length === 0;
  const pieni = tuttiPieni(stato);
  const comanda = !insieme(stato) || id === diTurno(stato);
  if (vuota) return { ...niente, brindaIn: daBere, obbligo: daBere.length ? 'mano' : null };
  return {
    versaIn: tutti.filter((i) => stato.calici[i].carte.length < MAX_CARTE_CALICE),
    brindaIn: daBere,
    lenteIn: tutti.filter((i) => stato.calici[i].carte.some((c) => c.coperta)),
    giullareDa: tutti.length >= 2 ? tutti.filter((i) => stato.calici[i].carte.length) : [],
    vendi: !pieni,
    aspetta: pieni && !comanda,
    obbligo: pieni && comanda ? 'pieni' : null,
  };
}

// null se la mossa è valida, altrimenti il motivo. Le mosse arrivano dai telefoni: non ci si fida.
export function controllaMossa(stato, id, m) {
  const chi = g(stato, id);
  if (!chi?.dentro || !m || typeof m !== 'object') return 'mossa sconosciuta';
  const p = possibilita(stato, id);
  if (m.tipo === 'brinda') return p.brindaIn.includes(m.calice) ? null : 'questo Calice non si può bere';
  if (m.tipo === 'aspetta') return p.aspetta ? null : 'non si può aspettare';
  const carta = chi.mano.find((c) => c.uid === m.uid);
  if (!carta) return 'non hai questa carta';
  switch (m.tipo) {
    case 'versa':
      if (!eIngrediente(carta.tipo)) return 'questa carta non si versa';
      if (typeof m.coperta !== 'boolean') return 'scoperta o coperta?';
      if (carta.tipo === 'veleno' && !m.coperta) return 'il Veleno si versa solo coperto';
      return p.versaIn.includes(m.calice) ? null : 'qui non si può versare';
    case 'lente':
      if (carta.tipo !== 'lente') return 'non è una Lente';
      return p.lenteIn.includes(m.calice) ? null : 'qui non c’è niente da sbirciare';
    case 'giullare':
      if (carta.tipo !== 'giullare') return 'non è un Giullare';
      if (!p.giullareDa.includes(m.da)) return 'da qui non si può prendere';
      return m.a !== m.da && Number.isInteger(m.a) && stato.calici[m.a] ? null : 'scegli un altro Calice';
    case 'vendi':
      if (!eColpoDiScena(carta.tipo)) return 'questa carta non si vende';
      return p.vendi ? null : 'adesso non si può vendere';
    default:
      return 'mossa sconosciuta';
  }
}

// Esegue una mossa già controllata (tranne il Brindisi, che apre una sequenza a parte).
function esegui(stato, id, m) {
  const chi = g(stato, id);
  chi.nuove = [];
  const carta = togliDallaMano(stato, id, m.uid);
  if (!carta) return;
  if (m.tipo === 'versa') {
    const calice = stato.calici[m.calice];
    const trabocca = calice.carte.length >= (insieme(stato) ? MAX_CARTE_CALICE_INSIEME : MAX_CARTE_CALICE);
    if (trabocca) scarta(stato, carta);
    else calice.carte.push({ uid: carta.uid, tipo: carta.tipo, autore: id, coperta: m.coperta, visti: [] });
    evento(stato, 'versa', { chi: id, calice: m.calice, coperta: m.coperta, trabocca, ...(m.coperta ? {} : { carta: carta.tipo }) });
    if (!m.coperta) {
      chi.punti++;
      pesca(stato, id, 1);
    }
    stato.note[id] = { tipo: trabocca ? 'trabocca' : 'versata', calice: m.calice, coperta: m.coperta };
    return;
  }
  scarta(stato, carta);
  if (m.tipo === 'lente') {
    const calice = stato.calici[m.calice];
    for (const c of calice.carte) if (c.coperta && !c.visti.includes(id)) c.visti.push(id);
    stato.lenti[id] = { calice: m.calice, resta: SECONDI_LENTE, carte: calice.carte.map((c) => ({ tipo: c.tipo, autore: c.autore, coperta: c.coperta })) };
    evento(stato, 'lente', { chi: id, calice: m.calice });
    stato.note[id] = { tipo: 'lente', calice: m.calice };
  } else if (m.tipo === 'giullare') {
    const da = stato.calici[m.da];
    const a = stato.calici[m.a];
    const vuoto = !da?.carte.length || !a;
    if (!vuoto) {
      const presa = da.carte.pop();
      const scambio = a.carte.length >= MAX_CARTE_CALICE;
      if (scambio) da.carte.push(a.carte.pop());
      a.carte.push(presa);
      evento(stato, 'giullare', { chi: id, da: m.da, a: m.a, scambio });
    } else evento(stato, 'giullare', { chi: id, da: m.da, a: m.a, vuoto: true });
    stato.note[id] = { tipo: vuoto ? 'giullareVuoto' : 'giullare', da: m.da, a: m.a };
  } else if (m.tipo === 'vendi') {
    chi.punti++;
    evento(stato, 'vendi', { chi: id }); // quale carta fosse resta un segreto suo
    stato.note[id] = { tipo: 'vendita' };
  }
  pesca(stato, id, 1);
}

// La Mossa Automatica Gentile: tempo scaduto o telefono scollegato.
export function mossaAutomatica(stato, id) {
  const p = possibilita(stato, id);
  const mano = g(stato, id).mano;
  const ingredienti = mano.filter((c) => eIngrediente(c.tipo) && c.tipo !== 'veleno');
  const veleno = mano.find((c) => c.tipo === 'veleno');
  const valore = (c) => CARTE[c.tipo].valore;
  if (stato.fase === 'versaUltimo') {
    const carta = [...ingredienti].sort((a, b) => valore(a) - valore(b))[0] || veleno;
    return { tipo: 'versa', uid: carta.uid, calice: stato.ultimo.calice, coperta: carta.tipo === 'veleno' };
  }
  if (p.obbligo) return { tipo: 'brinda', calice: scegliA(stato, p.brindaIn) };
  if (p.aspetta) return { tipo: 'aspetta' };
  if (p.versaIn.length && ingredienti.length) {
    // prima i Tesori (dal più piccolo), poi le Alchimie; a pari valore l'Elisir si tiene
    const peso = (c) => (CARTE[c.tipo].famiglia === 'tesoro' ? 0 : 10) + valore(c) + (c.tipo === 'elisir_x2' ? 0.5 : 0);
    const carta = [...ingredienti].sort((a, b) => peso(a) - peso(b))[0];
    return { tipo: 'versa', uid: carta.uid, calice: scegliA(stato, p.versaIn), coperta: false };
  }
  const scena = mano.find((c) => eColpoDiScena(c.tipo));
  if (p.vendi && scena) return { tipo: 'vendi', uid: scena.uid };
  if (p.versaIn.length && veleno) return { tipo: 'versa', uid: veleno.uid, calice: scegliA(stato, p.versaIn), coperta: true };
  return null;
}

// Chi ha la mano vuota e nessun Calice da bere pesca 3 carte: il Soccorso del Coppiere.
function soccorso(stato, id, sempre = false) {
  if (g(stato, id).mano.length || (!sempre && brindabili(stato).length)) return;
  g(stato, id).nuove = [];
  if (pesca(stato, id, CARTE_SOCCORSO)) evento(stato, 'soccorso', { chi: id });
}

// ---------------------------------------------------------------------------
// Modalità a turno

function iniziaTurno(stato) {
  for (let k = 0; k < stato.ordine.length; k++) {
    const id = diTurno(stato);
    soccorso(stato, id);
    const p = possibilita(stato, id);
    if (g(stato, id).mano.length || p.brindaIn.length) return vaiA(stato, 'turno', stato.tempoTurno);
    avanzaPosto(stato); // né carte né Calici (mazzo e scarti finiti): tocca al prossimo
  }
  iniziaUltimo(stato);
}

function turnoFinito(stato) {
  avanzaPosto(stato);
  iniziaTurno(stato);
}

const no = (motivo) => ({ ok: false, motivo });
const si = { ok: true };

// Mossa del giocatore di turno (anche i quattro versamenti dell'Ultimo Calice).
export function applicaMossa(stato, id, m, q = stato.q) {
  if (q !== stato.q) return no('troppo tardi');
  if (stato.fase !== 'turno' && stato.fase !== 'versaUltimo') return no('non è il momento');
  if (id !== diTurno(stato)) return no('non è il tuo turno');
  const errore = controllaMossa(stato, id, m);
  if (errore) return no(errore);
  if (m.tipo === 'brinda') {
    g(stato, id).nuove = [];
    apriBrindisi(stato, m.calice, [id]);
    return si;
  }
  esegui(stato, id, m);
  if (stato.fase === 'versaUltimo') versatoUltimo(stato, id);
  else turnoFinito(stato);
  return si;
}

// ---------------------------------------------------------------------------
// Modalità "Tutti insieme"

function iniziaGiro(stato) {
  for (const id of stato.ordine) soccorso(stato, id);
  stato.scelte = {};
  stato.giro = null;
  stato.note = {};
  vaiA(stato, 'scelta', stato.tempoTurno);
}

// La scelta segreta. Senza conferma resta una bozza (vale se scade il tempo); mossa null la cancella.
export function scegliMossa(stato, id, m, { conferma = false, q = stato.q } = {}) {
  if (q !== stato.q) return no('troppo tardi');
  if (stato.fase !== 'scelta') return no('non è il momento');
  if (!g(stato, id)?.dentro) return no('giochi dalla prossima Portata');
  if (stato.scelte[id]?.confermata) return no('hai già confermato');
  if (m == null && !conferma) {
    delete stato.scelte[id];
    return si;
  }
  const errore = controllaMossa(stato, id, m);
  if (errore) return no(errore);
  const { tipo, uid, calice, coperta, da, a } = m;
  stato.scelte[id] = { mossa: JSON.parse(JSON.stringify({ tipo, uid, calice, coperta, da, a })), confermata: conferma };
  return si;
}

const GRUPPI = ['lente', 'giullare', 'vendi', 'versa'];

function chiudiScelta(stato) {
  const mosse = seminati(stato).map((id) => ({ id, m: stato.scelte[id]?.mossa || mossaAutomatica(stato, id) }));
  const alzate = attivi(stato)
    .map((calice) => ({ calice, chi: mosse.filter(({ m }) => m?.tipo === 'brinda' && m.calice === calice).map(({ id }) => id) }))
    .filter((x) => x.chi.length);
  stato.scelte = {};
  stato.giro = { coda: GRUPPI.flatMap((tipo) => mosse.filter(({ m }) => m?.tipo === tipo)), alzate, ultimaMossa: null, mostraAlzate: false };
  vaiA(stato, 'giro', 0.6);
}

const DURATA_MOSSA = { lente: 'lente', giullare: 'giullare', vendi: 'vendita', versa: 'versamento' };

// Un passo della risoluzione: una mossa alla volta, poi i Calici alzati.
function passoGiro(stato) {
  const { giro } = stato;
  const prossima = giro.coda.shift();
  stato.trascorso = 0;
  if (prossima) {
    if (g(stato, prossima.id)) esegui(stato, prossima.id, prossima.m);
    giro.ultimaMossa = prossima.m.tipo;
    // prima di cambiare tipo di mossa si lascia un attimo per capire
    const cambia = giro.coda.length && giro.coda[0].m.tipo !== prossima.m.tipo;
    stato.durata = RITMO[DURATA_MOSSA[prossima.m.tipo]] + (cambia || !giro.coda.length ? 0.6 : 0);
    return;
  }
  if (giro.alzate.length && !giro.mostraAlzate) {
    giro.mostraAlzate = true;
    evento(stato, 'alzate', { alzate: giro.alzate.map((x) => ({ calice: x.calice, chi: [...x.chi] })) });
    stato.durata = RITMO.alzate;
    return;
  }
  prossimaAlzata(stato);
}

function prossimaAlzata(stato) {
  while (stato.giro.alzate.length) {
    const { calice, chi } = stato.giro.alzate.shift();
    const presenti = chi.filter((id) => g(stato, id));
    if (presenti.length && stato.calici[calice]) return apriBrindisi(stato, calice, presenti);
  }
  avanzaPosto(stato);
  iniziaGiro(stato);
}

// ---------------------------------------------------------------------------
// Il Brindisi, atto 1: la finestra da 7 secondi

function apriBrindisi(stato, calice, brindatori) {
  stato.brindisi = {
    calice,
    ultimo: false,
    brindatori, // chi ha alzato il Calice, in ordine di Candela
    ex: [], // chi se l'è visto scippare
    scippo: null,
    // Chi si unisce resta segreto: Gettoni e carte si pagano solo alla fine della finestra,
    // così sullo schermo i contatori non si muovono prima.
    uniti: {},
    anelli: {},
    imbucati: [],
    esito: null,
    passo: 0,
  };
  evento(stato, 'brinda', { chi: [...brindatori], calice });
  vaiA(stato, 'brindisi', TIMER_FINESTRA_BRINDISI);
}

const haCarta = (stato, id, tipo) => !!g(stato, id)?.mano.some((c) => c.tipo === tipo);

// Quali reazioni può usare quel giocatore in questo momento della finestra.
export function reazioniPossibili(stato, id) {
  const b = stato.brindisi;
  const chi = g(stato, id);
  if (stato.fase !== 'brindisi' || !chi?.dentro || b.ex.includes(id)) return { unisciti: false, scippo: false, anello: false };
  const beve = b.brindatori.includes(id);
  return {
    unisciti: !beve && !b.uniti[id] && !b.anelli[id] && chi.gettoni > 0,
    scippo: !beve && b.scippo == null && haCarta(stato, id, 'scippo'),
    anello: !b.anelli[id] && haCarta(stato, id, 'anello'),
  };
}

// tipo: 'unisciti' | 'scippo' | 'anello'
export function applicaReazione(stato, id, tipo, q = stato.q) {
  if (q !== stato.q || stato.fase !== 'brindisi') return no('troppo tardi');
  if (!['unisciti', 'scippo', 'anello'].includes(tipo) || !reazioniPossibili(stato, id)[tipo]) return no('non puoi');
  const b = stato.brindisi;
  if (tipo === 'unisciti') b.uniti[id] = true;
  else if (tipo === 'anello') {
    b.anelli[id] = true;
    delete b.uniti[id]; // il Gettone torna indietro: l'Anello fa entrare gratis
  } else {
    scarta(stato, togliDallaMano(stato, id, g(stato, id).mano.find((c) => c.tipo === 'scippo').uid));
    b.ex = b.brindatori;
    for (const ex of b.ex) delete b.anelli[ex]; // l'Anello torna in mano a chi è stato scippato
    b.brindatori = [id];
    b.scippo = id;
    delete b.uniti[id];
    evento(stato, 'scippo', { chi: id, vittime: [...b.ex], calice: b.calice });
  }
  return si;
}

function pagaAnello(stato, id) {
  const carta = g(stato, id)?.mano.find((c) => c.tipo === 'anello');
  if (carta) scarta(stato, togliDallaMano(stato, id, carta.uid));
}

function chiudiFinestra(stato) {
  const b = stato.brindisi;
  for (const id of Object.keys(b.uniti)) g(stato, id).gettoni--;
  for (const id of Object.keys(b.anelli)) pagaAnello(stato, id);
  b.imbucati = stato.ordine.filter((id) => (b.uniti[id] || b.anelli[id]) && !b.brindatori.includes(id));
  const { carte, reale } = stato.calici[b.calice];
  b.esito = risolviCalice(carte, { reale, brindatori: b.brindatori, imbucati: b.imbucati, anelli: Object.keys(b.anelli) });
  iniziaRivelazione(stato);
}

// ---------------------------------------------------------------------------
// Atto 2: la risoluzione del Calice

// Passi 1, 2 e 3: Specchi, Veleno/Antidoto e valore. Restituisce anche ogni passo, per l'animazione.
export function risolviPila(carte, reale = false) {
  let base = reale ? BONUS_REALE : 0;
  let doppi = 0;
  let stato = 'puro';
  let scudo = false;
  let avvelenatore = null;
  const maniLeste = [];
  const passi = [];
  let sotto = null;
  for (const carta of carte) {
    // Lo Specchio copia la carta già risolta sotto di sé, ma resta di chi l'ha versato.
    const vera = carta.tipo !== 'specchio' ? carta.tipo : (sotto ?? 'specchio');
    sotto = vera;
    let effetto = null;
    base += CARTE[vera].valore;
    if (vera === 'veleno') {
      if (scudo) {
        scudo = false;
        effetto = 'parato';
      } else {
        stato = 'avvelenato';
        avvelenatore = carta.autore;
        effetto = 'avvelena';
      }
    } else if (vera === 'antidoto') {
      if (stato === 'avvelenato') {
        stato = 'puro';
        avvelenatore = null;
        effetto = 'cura';
      } else {
        scudo = true;
        effetto = 'scudo';
      }
    } else if (vera === 'elisir_x2') {
      doppi++;
      effetto = 'raddoppia';
    } else if (vera === 'mano_lesta') maniLeste.push(carta.autore);
    passi.push({ tipo: carta.tipo, vera, autore: carta.autore, coperta: !!carta.coperta, effetto, valore: base * (1 + doppi), stato, scudo, avvelenatore });
  }
  return { passi, stato, avvelenatore, valore: base * (1 + doppi), maniLeste };
}

// Ogni Mano Lesta di chi non beve toglie fino a 2 dal valore (e prende sempre almeno 1).
function scrematura(pila, bevitori, premi) {
  let v = pila.valore;
  for (const ladro of pila.maniLeste) {
    if (bevitori.includes(ladro)) continue;
    const rubati = Math.min(2, v);
    v -= rubati;
    premi.push({ id: ladro, delta: Math.max(1, rubati), motivo: 'manoLesta' });
  }
  return v;
}

function effettoVeleno(bevitori, anelli, A, premi) {
  for (const id of bevitori) {
    if (!anelli.includes(id)) premi.push({ id, delta: -2, motivo: 'avvelenato' });
    else if (id !== A) premi.push({ id, delta: 2, motivo: 'anello' });
    else premi.push({ id, delta: 0, motivo: 'anelloProprio' });
  }
  return bevitori.filter((id) => id !== A && anelli.includes(id)).length; // S
}

// Passo 4 di un Brindisi normale. brindatori: chi ha alzato (più di uno solo in "Tutti insieme").
export function risolviCalice(carte, { reale = false, brindatori, imbucati = [], anelli = [] }) {
  const pila = risolviPila(carte, reale);
  const premi = [];
  const bevitori = [...brindatori, ...imbucati];
  const esito = { ...pila, puro: pila.stato === 'puro', kamikaze: false, quota: 0, premi, intossicati: [], bevitori };
  if (esito.puro) {
    const v = Math.max(1, scrematura(pila, brindatori, premi));
    esito.quota = Math.ceil(v / brindatori.length);
    for (const id of brindatori) premi.push({ id, delta: esito.quota, motivo: brindatori.length > 1 ? 'diviso' : 'brindisi' });
    for (const id of imbucati) premi.push({ id, delta: Math.min(6, Math.max(1, Math.ceil(esito.quota / 2))), motivo: 'imbucato' });
    return esito;
  }
  const A = pila.avvelenatore;
  const [B] = brindatori; // gli altri che avevano alzato contano come Imbucati
  const S = effettoVeleno(bevitori, anelli, A, premi);
  const W = bevitori.filter((id) => id !== A && id !== B && !anelli.includes(id)).length;
  esito.intossicati = bevitori.filter((id) => id !== A && !anelli.includes(id));
  esito.kamikaze = A === B;
  const bottino = esito.kamikaze ? Math.max(0, Math.min(9, 3 * W) - 2 * S) : Math.max(1, Math.max(3, pila.valore) + Math.min(6, 2 * W) - 2 * S);
  premi.push({ id: A, delta: bottino, motivo: esito.kamikaze ? 'kamikaze' : 'bottino' });
  return esito;
}

// L'Ultimo Calice: chi beve prende il premio intero, chi avvelena incassa una taglia a testa.
export function risolviUltimoCalice(carte, { reale = false, bevitori, anelli = [] }) {
  const pila = risolviPila(carte, reale);
  const premi = [];
  const esito = { ...pila, puro: pila.stato === 'puro', kamikaze: false, quota: 0, premi, intossicati: [], bevitori };
  if (!bevitori.length) return esito;
  if (esito.puro) {
    const v = scrematura(pila, bevitori, premi);
    esito.quota = Math.min(PREMIO_MAX_ULTIMO_CALICE, Math.max(1, v));
    for (const id of bevitori) premi.push({ id, delta: esito.quota, motivo: 'brindisi' });
    return esito;
  }
  const A = pila.avvelenatore;
  const S = effettoVeleno(bevitori, anelli, A, premi);
  esito.intossicati = bevitori.filter((id) => id !== A && !anelli.includes(id));
  premi.push({ id: A, delta: Math.max(0, Math.min(9, 3 * esito.intossicati.length) - 2 * S), motivo: 'taglia' });
  return esito;
}

export const secondiCarta = (n) => Math.min(RITMO.passoCarta, RITMO.carteMax / Math.max(1, n));

function iniziaRivelazione(stato) {
  const b = stato.brindisi;
  const n = b.esito.passi.length;
  b.passo = 0;
  evento(stato, 'svela', { bevitori: [...b.esito.bevitori] });
  vaiA(stato, 'rivelazione', RITMO.chiBeve + n * secondiCarta(n) + RITMO.dopoCarte);
}

function passoRivelazione(stato) {
  const b = stato.brindisi;
  const n = b.esito.passi.length;
  b.passo = clamp(Math.floor((stato.trascorso - RITMO.chiBeve) / secondiCarta(n) + 1e-6) + 1, 0, n);
  if (stato.trascorso >= stato.durata) verdetto(stato);
}

function verdetto(stato) {
  const b = stato.brindisi;
  const { esito } = b;
  b.passo = esito.passi.length;
  // Prima le perdite, poi gli incassi: il punteggio non scende mai sotto zero.
  const inOrdine = [...esito.premi].sort((x, y) => (x.delta < 0 ? 0 : 1) - (y.delta < 0 ? 0 : 1));
  for (const { id, delta } of inOrdine) {
    const chi = g(stato, id); // chi è stato tolto dalla festa non prende niente
    if (chi) chi.punti = Math.max(0, chi.punti + delta);
  }
  const A = g(stato, esito.avvelenatore);
  if (A) A.avvelenamenti += esito.intossicati.length;
  if (esito.puro && !b.ultimo) for (const id of b.brindatori) if (g(stato, id)) g(stato, id).brindisiPuri++;
  if (b.ultimo) stato.classificaFerma = null; // via i 🤫
  evento(stato, 'verdetto', { puro: esito.puro });
  vaiA(stato, 'verdetto', RITMO.verdetto);
}

// ---------------------------------------------------------------------------
// Atto 3: pulizia, ricarica della mano e Calice nuovo

function pulizia(stato) {
  const b = stato.brindisi;
  for (const c of stato.calici[b.calice].carte) scarta(stato, c);
  stato.calici[b.calice].carte = [];
  stato.brindisi = null;
  if (b.ultimo) return finePortata(stato);
  for (const id of [...b.brindatori, ...b.ex]) {
    if (!g(stato, id)) continue;
    g(stato, id).nuove = [];
    pesca(stato, id, CARTE_MANO);
  }
  if (stato.riserva > 0) {
    stato.riserva--;
    stato.calici[b.calice] = nuovoCalice();
    evento(stato, 'caliceNuovo', { calice: b.calice });
  } else {
    stato.calici[b.calice] = null;
    evento(stato, 'caliceTolto', { calice: b.calice });
  }
  const finita = stato.riserva === 0 && attivi(stato).length === 1;
  if (insieme(stato)) return finita ? iniziaUltimo(stato) : prossimaAlzata(stato);
  if (!finita) return turnoFinito(stato);
  avanzaPosto(stato);
  iniziaUltimo(stato);
}

// ---------------------------------------------------------------------------
// L'Ultimo Calice

function iniziaUltimo(stato) {
  const calice = attivi(stato)[0];
  for (const c of stato.calici[calice].carte) scarta(stato, c);
  stato.calici[calice].carte = [];
  if (ultimaPortata(stato)) stato.classificaFerma = classificaCarte(stato).map((r) => ({ id: r.id, posizione: r.posizione }));
  stato.giro = null;
  stato.ultimo = { calice, versati: 0, tentativi: 0, versatore: null };
  if (stato.postoLiberato) avanzaPosto(stato);
  evento(stato, 'ultimoCalice', { calice });
  vaiA(stato, 'introUltimo', RITMO.introUltimo);
}

// Cerca il prossimo che può versare; dopo due giri di tavola si va avanti con quello che c'è.
function prossimoVersatore(stato) {
  const u = stato.ultimo;
  while (u.versati < CARTE_ULTIMO_CALICE && u.tentativi < 2 * stato.ordine.length) {
    const id = diTurno(stato);
    u.tentativi++;
    soccorso(stato, id, true);
    if (g(stato, id).mano.some((c) => eIngrediente(c.tipo))) return vaiA(stato, 'versaUltimo', stato.tempoTurno);
    evento(stato, 'saltato', { chi: id });
    avanzaPosto(stato);
  }
  // La Portata dopo comincia da chi viene dopo l'ultimo che ha versato.
  if (u.versatore != null && stato.ordine.includes(u.versatore)) stato.posto = stato.ordine.indexOf(u.versatore);
  stato.scelte = {};
  vaiA(stato, 'sceltaUltimo', TIMER_ULTIMO_CALICE);
}

function versatoUltimo(stato, id) {
  const u = stato.ultimo;
  u.versati++;
  u.versatore = id;
  if (u.versati < CARTE_ULTIMO_CALICE) avanzaPosto(stato);
  prossimoVersatore(stato);
}

// La scelta segreta: bere (con o senza Anello) o passare.
export function scegliUltimo(stato, id, { beve, anello = false }, q = stato.q) {
  if (q !== stato.q || stato.fase !== 'sceltaUltimo') return no('troppo tardi');
  if (!g(stato, id)?.dentro || stato.scelte[id]) return no('hai già scelto');
  if (anello && (!beve || !haCarta(stato, id, 'anello'))) return no('non hai l’Anello');
  stato.scelte[id] = { beve: !!beve, anello: !!anello, confermata: true };
  return si;
}

function chiudiUltimo(stato) {
  const { calice } = stato.ultimo;
  const bevitori = stato.ordine.filter((id) => stato.scelte[id]?.beve);
  const anelli = bevitori.filter((id) => stato.scelte[id].anello);
  for (const id of anelli) pagaAnello(stato, id);
  const { carte, reale } = stato.calici[calice];
  stato.brindisi = {
    calice,
    ultimo: true,
    brindatori: bevitori,
    ex: [],
    scippo: null,
    uniti: {},
    anelli: Object.fromEntries(anelli.map((id) => [id, true])),
    imbucati: [],
    esito: risolviUltimoCalice(carte, { reale, bevitori, anelli }),
    passo: 0,
  };
  stato.scelte = {};
  iniziaRivelazione(stato);
}

function finePortata(stato) {
  stato.ultimo = null;
  if (ultimaPortata(stato) || !stato.ordine.length) return vaiA(stato, 'podio', 0);
  iniziaPortata(stato, stato.portata + 1);
}

// ---------------------------------------------------------------------------
// Il tempo che passa

// Telefono spento da un attimo: non lo si aspetta.
const assente = (stato, id) => !g(stato, id).collegato && g(stato, id).scollegatoDa >= ATTESA_SCOLLEGATO;

export function passaTempo(stato, dt) {
  if (stato.fase === 'podio') return;
  stato.trascorso += dt;
  for (const chi of Object.values(stato.giocatori)) chi.scollegatoDa = chi.collegato ? 0 : chi.scollegatoDa + dt;
  for (const id of Object.keys(stato.lenti)) if ((stato.lenti[id].resta -= dt) <= 0) delete stato.lenti[id];
  const scaduto = stato.trascorso >= stato.durata;
  switch (stato.fase) {
    case 'pagine':
      if (scaduto) voltaPagina(stato);
      break;
    case 'turno':
    case 'versaUltimo': {
      const id = diTurno(stato);
      if (scaduto || (assente(stato, id) && stato.trascorso >= ATTESA_SCOLLEGATO)) {
        // (se per assurdo non c'è nessuna mossa, il turno passa lo stesso: la partita non si ferma mai)
        if (!applicaMossa(stato, id, mossaAutomatica(stato, id)).ok && stato.fase === 'turno') turnoFinito(stato);
      }
      break;
    }
    case 'scelta':
    case 'sceltaUltimo': {
      const attesi = stato.ordine.filter((id) => !assente(stato, id));
      const pronti = attesi.every((id) => stato.scelte[id]?.confermata) && (attesi.length || stato.trascorso >= ATTESA_SCOLLEGATO);
      if (scaduto || pronti) (stato.fase === 'scelta' ? chiudiScelta : chiudiUltimo)(stato);
      break;
    }
    case 'giro':
      if (scaduto) passoGiro(stato);
      break;
    case 'brindisi':
      if (scaduto) chiudiFinestra(stato);
      break;
    case 'rivelazione':
      passoRivelazione(stato);
      break;
    case 'verdetto':
      if (scaduto) pulizia(stato);
      break;
    case 'introUltimo':
      if (scaduto) prossimoVersatore(stato);
      break;
  }
}

// "Avanti ▶" dello schermo o del capo: vale solo dove c'è solo da guardare.
export const siPuoAvanzare = (stato) => stato.fase === 'pagine' || (stato.fase === 'verdetto' && stato.trascorso >= 1);

export function avanti(stato, q = stato.q) {
  if (q !== stato.q || !siPuoAvanzare(stato)) return false;
  if (stato.fase === 'pagine') voltaPagina(stato);
  else pulizia(stato);
  return true;
}

// ---------------------------------------------------------------------------
// Chi entra e chi esce. presenti: [{ id, collegato }]

export function sincronizza(stato, presenti) {
  let cambiato = false;
  for (const { id, collegato } of presenti) {
    if (!g(stato, id)) {
      stato.giocatori[id] = nuovoGiocatore();
      cambiato = true;
    }
    g(stato, id).collegato = collegato;
  }
  const ids = new Set(presenti.map((p) => p.id));
  for (const id of Object.keys(stato.giocatori)) {
    if (ids.has(id)) continue;
    togliGiocatore(stato, id);
    cambiato = true;
  }
  return cambiato;
}

export function togliGiocatore(stato, id) {
  const chi = g(stato, id);
  if (!chi) return;
  const posto = stato.ordine.indexOf(id);
  const toccavaALui = posto >= 0 && id === diTurno(stato) && !stato.postoLiberato;
  for (const c of chi.mano) scarta(stato, c);
  delete stato.giocatori[id];
  delete stato.scelte[id];
  delete stato.lenti[id];
  delete stato.note[id];
  if (stato.classificaFerma) stato.classificaFerma = stato.classificaFerma.filter((r) => r.id !== id);
  if (posto >= 0) {
    stato.ordine.splice(posto, 1);
    if (posto < stato.posto) stato.posto--;
    // Se il suo turno era già cominciato, il prossimo avanzamento non deve saltare nessuno.
    else if (toccavaALui && !['pagine', 'scelta', 'introUltimo'].includes(stato.fase)) stato.postoLiberato = true;
    // chi sedeva all'ultimo posto lascia il turno al primo della tavola
    if (stato.posto >= stato.ordine.length) stato.posto = 0;
  }
  if (!stato.ordine.length) {
    stato.brindisi = null;
    if (stato.fase !== 'podio') vaiA(stato, 'podio', 0);
    return;
  }
  if (toccavaALui && stato.fase === 'turno') turnoFinito(stato);
  else if (toccavaALui && stato.fase === 'versaUltimo') {
    avanzaPosto(stato);
    prossimoVersatore(stato);
  } else if (stato.fase === 'brindisi') {
    const b = stato.brindisi;
    delete b.uniti[id];
    delete b.anelli[id];
    b.ex = b.ex.filter((x) => x !== id);
    b.brindatori = b.brindatori.filter((x) => x !== id);
    if (!b.brindatori.length) {
      // Se n'è andato chi stava brindando: il Calice torna sul tavolo e nessuno paga niente.
      stato.brindisi = null;
      evento(stato, 'brindisiAnnullato', { calice: b.calice });
      if (insieme(stato)) prossimaAlzata(stato);
      else turnoFinito(stato);
    }
  }
}

// ---------------------------------------------------------------------------
// Classifica: rubini, poi avversari avvelenati, poi Brindisi puri

export function classificaCarte(stato) {
  const chiave = (id) => [g(stato, id).punti, g(stato, id).avvelenamenti, g(stato, id).brindisiPuri];
  const diff = (a, b) => {
    const [x, y] = [chiave(a), chiave(b)];
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
  };
  const ids = Object.keys(stato.giocatori).sort(diff);
  const righe = [];
  ids.forEach((id, i) => righe.push({ id, punti: g(stato, id).punti, posizione: i > 0 && !diff(ids[i - 1], id) ? righe[i - 1].posizione : i + 1 }));
  return righe;
}

// ---------------------------------------------------------------------------
// Viste: tutto quello che esce da qui è già ripulito dai segreti

// Una carta coperta non dice MAI che cos'è, nemmeno con un identificativo.
const cartaPubblica = (c) => (c.coperta ? { coperta: true, autoreId: c.autore } : { coperta: false, autoreId: c.autore, carta: c.tipo });

function calicePubblico(stato, i) {
  const c = stato.calici[i];
  if (!c) return null;
  const n = c.carte.length;
  return {
    i,
    ...CALICI[i],
    reale: c.reale,
    n,
    carte: c.carte.map(cartaPubblica),
    coperte: c.carte.filter((x) => x.coperta).length,
    // Solo la somma delle carte che tutti vedono (l'Elisir non si applica: dipende dalle coperte).
    visibili: c.carte.reduce((s, x) => s + (x.coperta || x.tipo === 'specchio' ? 0 : CARTE[x.tipo].valore), 0) + (c.reale ? BONUS_REALE : 0),
    brindabile: n >= MIN_CARTE_BRINDISI,
    pieno: n >= MAX_CARTE_CALICE,
  };
}

const passoPubblico = ({ tipo, vera, autore, coperta, effetto, valore, stato, scudo, avvelenatore }) => ({ tipo, vera, autore, coperta, effetto, valore, stato, scudo, avvelenatore });

function brindisiPubblico(stato) {
  const b = stato.brindisi;
  if (!b) return null;
  const aperta = stato.fase === 'brindisi';
  const finito = stato.fase === 'verdetto';
  return {
    calice: b.calice,
    ultimo: b.ultimo,
    brindatori: b.brindatori,
    ex: b.ex,
    scippo: b.scippo,
    // finché la finestra è aperta non si dice nemmeno quanti si sono uniti
    imbucati: aperta ? null : b.imbucati,
    anelli: aperta ? null : Object.keys(b.anelli),
    totale: stato.calici[b.calice].carte.length,
    svelate: aperta ? [] : b.esito.passi.slice(0, b.passo).map(passoPubblico),
    esito: finito
      ? { puro: b.esito.puro, valore: b.esito.valore, quota: b.esito.quota, avvelenatore: b.esito.avvelenatore, kamikaze: b.esito.kamikaze, premi: b.esito.premi.map((p) => ({ ...p })) }
      : null,
  };
}

const haConfermato = (stato) => stato.ordine.filter((id) => stato.scelte[id]?.confermata);

// Quello che si può mostrare a tutti sullo schermo grande.
export function vistaTv(stato) {
  const ferma = stato.classificaFerma;
  const classifica = ferma || classificaCarte(stato);
  const giro = stato.giro;
  return {
    id: stato.id,
    q: stato.q,
    fase: stato.fase,
    modalita: stato.modalita,
    trascorso: stato.trascorso,
    durata: stato.durata,
    portata: stato.portata,
    portate: stato.portate,
    nomePortata: nomePortata(stato.portata, stato.portate),
    ultimaPortata: ultimaPortata(stato),
    pagina: stato.fase === 'pagine' ? stato.pagine[stato.pagina] : null,
    mazzo: stato.mazzo.length,
    scarti: stato.scarti.length,
    riserva: stato.riserva,
    riservaIniziale: stato.riservaIniziale,
    calici: stato.calici.map((_, i) => calicePubblico(stato, i)),
    diTurno: diTurno(stato),
    obbligo: stato.fase === 'turno' ? possibilita(stato, diTurno(stato)).obbligo : null,
    puntiCoperti: !!ferma,
    giocatori: classifica.map(({ id, posizione }) => {
      const chi = g(stato, id);
      return { id, posizione, punti: ferma ? null : chi.punti, carte: chi.mano.length, gettoni: chi.gettoni, dentro: chi.dentro, collegato: chi.collegato };
    }),
    haScelto: haConfermato(stato),
    giro: giro && {
      gruppo: giro.mostraAlzate ? 'brindisi' : (giro.ultimaMossa ?? giro.coda[0]?.m.tipo ?? 'brindisi'),
      alzate: giro.mostraAlzate ? giro.alzate.map((x) => ({ calice: x.calice, chi: [...x.chi] })) : [],
    },
    brindisi: brindisiPubblico(stato),
    ultimo: stato.ultimo && { calice: stato.ultimo.calice, versati: stato.ultimo.versati, totale: CARTE_ULTIMO_CALICE },
    eventi: stato.eventi,
  };
}

// Quello che vede un telefono: il tavolo pubblico più la PROPRIA mano e le proprie scelte.
export function vistaTelefono(stato, id) {
  const chi = g(stato, id);
  if (!chi) return null;
  const b = stato.brindisi;
  const v = {
    q: stato.q,
    pagina: stato.fase === 'pagine' ? stato.pagine[stato.pagina].tipo : null,
    fase: stato.fase,
    modalita: stato.modalita,
    portata: stato.portata,
    portate: stato.portate,
    ultimaPortata: ultimaPortata(stato),
    dentro: chi.dentro,
    punti: stato.classificaFerma ? null : chi.punti,
    gettoni: chi.gettoni,
    mano: chi.mano.map((c) => ({ uid: c.uid, tipo: c.tipo, nuova: chi.nuove.includes(c.uid) })),
    calici: stato.calici.map((_, i) => calicePubblico(stato, i)),
    diTurno: diTurno(stato),
    tocca: (stato.fase === 'turno' || stato.fase === 'versaUltimo') && id === diTurno(stato),
    puoi: possibilita(stato, id),
    lente: stato.lenti[id] ? { ...stato.lenti[id] } : null,
    nota: stato.note[id] || null,
    ultimo: stato.ultimo && { calice: stato.ultimo.calice, versati: stato.ultimo.versati, totale: CARTE_ULTIMO_CALICE },
    brindisi: null,
    scelta: null,
  };
  if (!chi.dentro) return v;
  if (stato.fase === 'scelta') v.scelta = { confermata: !!stato.scelte[id]?.confermata };
  if (stato.fase === 'sceltaUltimo') v.scelta = { confermata: !!stato.scelte[id], anello: haCarta(stato, id, 'anello') };
  if (b) {
    const finestra = stato.fase === 'brindisi';
    v.brindisi = {
      calice: b.calice,
      ultimo: b.ultimo,
      brindatori: b.brindatori,
      ex: b.ex,
      scippo: b.scippo,
      ruolo: b.brindatori.includes(id) ? 'brindatore' : b.ex.includes(id) ? 'scippato' : (finestra ? b.uniti[id] || b.anelli[id] : b.imbucati.includes(id)) ? 'imbucato' : 'fuori',
      anello: !!b.anelli[id],
      puoi: reazioniPossibili(stato, id),
      esito: null,
    };
    if (finestra) {
      // Sul proprio telefono il Gettone e l'Anello risultano già usati.
      if (b.uniti[id]) v.gettoni--;
      if (b.anelli[id]) v.mano.splice(v.mano.findIndex((c) => c.tipo === 'anello'), 1);
    }
    if (stato.fase === 'verdetto') {
      const miei = b.esito.premi.filter((p) => p.id === id);
      v.brindisi.esito = { puro: b.esito.puro, delta: miei.reduce((s, p) => s + p.delta, 0), motivi: miei.map((p) => p.motivo), avvelenatore: b.esito.avvelenatore, conChi: b.brindatori.length > 1 && !b.ultimo ? b.brindatori.filter((x) => x !== id) : [] };
    }
  }
  return v;
}

// Quello che sa onestamente una CPU: il tavolo pubblico, la sua mano, le carte che ha versato
// lei e quelle che ha visto con la Lente (le segue anche se il Giullare le sposta).
export function conoscenza(stato, id) {
  const chi = g(stato, id);
  return {
    id,
    fase: stato.fase,
    modalita: stato.modalita,
    mano: chi.mano.map((c) => ({ uid: c.uid, tipo: c.tipo })),
    gettoni: chi.gettoni,
    puoi: possibilita(stato, id),
    reazioni: reazioniPossibili(stato, id),
    calici: stato.calici.map((c) => c && {
      reale: c.reale,
      carte: c.carte.map((x) => ({ autore: x.autore, coperta: x.coperta, tipo: !x.coperta || x.autore === id || x.visti.includes(id) ? x.tipo : null })),
    }),
    brindisi: stato.brindisi && { calice: stato.brindisi.calice, brindatori: [...stato.brindisi.brindatori] },
    ultimo: stato.ultimo && { calice: stato.ultimo.calice },
  };
}
