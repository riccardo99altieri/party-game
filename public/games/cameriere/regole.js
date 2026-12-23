// Regole di Cameriere Acrobata, senza canvas né rete. La stessa fisica gira sul telefono
// (per le persone, così il dito risponde subito) e sullo schermo (per le CPU).
// Un'asta in equilibrio sulla mano: h = posizione della mano, p = posizione della cima
// (con il vassoio), v = velocità della cima. L'unità è mezza larghezza del telefono.

import { clamp, seeded } from '../../shared/util.js';

export const DURATA = 50;
export const OGNI_PIATTO = 2; // secondi in equilibrio per avere un piatto in più
export const RIPRESA = 1.4; // dopo un crollo, prima di ricominciare
export const LIMITE = 0.6; // pendenza oltre la quale cade tutto
export const AVVISO_VENTO = 1.1;
export const DURATA_VENTO = 1.3;
const SMORZA = 0.6;

// Più piatti ci sono, più l'asta scappa via in fretta.
export const instabilita = (piatti) => 3 + Math.min(piatti, 26) * 1.15;

export const nuovaAsta = (h = 0, verso = 1) => ({ h, p: h, v: 0.06 * verso });

export function passo(a, h, dt, piatti, vento = 0) {
  a.h = clamp(h, -1, 1);
  a.v += (instabilita(piatti) * (a.p - a.h) + vento) * dt;
  a.v *= Math.exp(-SMORZA * dt);
  a.p += a.v * dt;
  return Math.abs(a.p - a.h) > LIMITE; // true = crollo!
}

export const piattiDopo = (secondi) => Math.max(0, Math.floor(secondi / OGNI_PIATTO));

// Raffiche di vento della partita: uguali per tutti (stesso seme su schermo e telefoni).
export function raffiche(seme) {
  const r = seeded(seme);
  const lista = [];
  let t = r.range(7, 9);
  while (t < DURATA - 3) {
    lista.push({ t, forza: r.range(0.7, 1.1 + t / 60) * (r.next() < 0.5 ? -1 : 1) });
    t += r.range(5.5, 8.5);
  }
  return lista;
}

// Vento al tempo t: { forza, avviso } (avviso = -1/1 quando una raffica sta arrivando, 0 altrimenti).
export function ventoA(lista, t) {
  for (const r of lista) {
    if (t >= r.t && t < r.t + DURATA_VENTO) return { forza: r.forza * Math.sin(((t - r.t) / DURATA_VENTO) * Math.PI), avviso: 0 };
    if (t >= r.t - AVVISO_VENTO && t < r.t) return { forza: 0, avviso: Math.sign(r.forza) };
  }
  return { forza: 0, avviso: 0 };
}

// Vince la pila più alta; a parità, chi ha messo in equilibrio più piatti in tutto.
export const punteggio = ({ record, totale }) => record + Math.min(totale, 999) / 1000;
