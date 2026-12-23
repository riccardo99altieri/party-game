// Regole di Palloncino al Limite, senza canvas né rete.

import { seeded } from '../../shared/util.js';

export const DURATA = 55;
export const LIMITE_MIN = 52; // il palloncino più fragile scoppia qui
export const LIMITE_MAX = 98; // e il più elastico qui
export const ARIA_MIN_NODO = 10; // sotto non si annoda: eviti i tocchi a vuoto
export const ARIA_PER_CORSA = 12; // una pompata intera, da cima a fondo
export const ARIA_MAX_SEC = 42; // più in fretta di così non si pompa (~3,5 pompate al secondo)
export const ARIA_RAFFICA = ARIA_PER_CORSA + 2; // quanta aria può arrivare tutta insieme
export const STORDITO = 2.2;
export const PAUSA_NODO = 0.55; // il tempo di infilare il palloncino nuovo
export const PALLONCINI = 120;

// Il coraggio paga: il valore cresce più che in proporzione all'aria.
export const valorePalloncino = (aria) => Math.round(aria * 0.6 + (aria * aria) / 55);

// La serie dei palloncini della partita, uguale per tutti: il #k di uno è il #k di tutti.
// `limite` è segreto; `inizioLucido` e `inizioCritico` sono le frazioni del limite da cui
// la gomma cambia aspetto (un po' diverse ogni volta, così non è un semaforo).
export function seriePalloncini(seme, quanti = PALLONCINI) {
  const r = seeded(seme);
  return Array.from({ length: quanti }, () => ({
    limite: r.range(LIMITE_MIN, LIMITE_MAX),
    inizioLucido: r.range(0.62, 0.68),
    inizioCritico: r.range(0.81, 0.87),
  }));
}

// Quello che si vede sulla TV: 'normale' | 'lucido' | 'critico'.
export function statoGomma(aria, spec) {
  const s = aria / spec.limite;
  return s >= spec.inizioCritico ? 'critico' : s >= spec.inizioLucido ? 'lucido' : 'normale';
}

export const nuovoGonfiatore = (serie) => ({
  serie,
  k: 1, // numero del palloncino che ha in mano
  aria: 0,
  punti: 0, // solo quelli annodati
  migliore: 0,
  nodi: [], // [{ k, valore, aria, t }]
  scoppi: 0,
  stordito: 0, // fino a quando è stordito dallo scoppio
  pronto: 0, // da quando ha il palloncino nuovo in mano
  gettoni: ARIA_RAFFICA,
  tGettoni: 0,
});

export const specDi = (q) => q.serie[(q.k - 1) % q.serie.length];

const fermo = (q, t) => t >= DURATA || t < q.stordito || t < q.pronto;

// Spinge `delta` unità d'aria al tempo t. Restituisce 'ok' | 'scoppio' | 'niente'.
export function pompaAria(q, delta, t) {
  if (!Number.isFinite(delta) || delta <= 0 || fermo(q, t)) return 'niente';
  q.gettoni = Math.min(ARIA_RAFFICA, q.gettoni + Math.max(0, t - q.tGettoni) * ARIA_MAX_SEC);
  q.tGettoni = t;
  const aria = Math.min(delta, q.gettoni);
  if (aria <= 0) return 'niente';
  q.gettoni -= aria;
  q.aria += aria;
  if (q.aria < specDi(q).limite) return 'ok';
  q.scoppi++;
  q.k++;
  q.aria = 0;
  q.stordito = t + STORDITO;
  return 'scoppio';
}

// Annoda il palloncino al tempo t. Restituisce i punti incassati (0 se non si può).
export function annodaPalloncino(q, t) {
  if (fermo(q, t) || q.aria < ARIA_MIN_NODO) return 0;
  const valore = valorePalloncino(q.aria);
  q.punti += valore;
  q.migliore = Math.max(q.migliore, valore);
  q.nodi.push({ k: q.k, valore, aria: q.aria, t });
  q.k++;
  q.aria = 0;
  q.pronto = t + PAUSA_NODO;
  return valore;
}

// A pari punti vince chi ha annodato il palloncino più grosso.
export const punteggio = (q) => q.punti + q.migliore * 0.001;
