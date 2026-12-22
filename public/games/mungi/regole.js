// Regole di Mungi Mungi, senza canvas né rete.

import { seeded } from '../../shared/util.js';

export const DURATA = 45;
export const LITRI_TIRO = 0.1; // latte per ogni tirata giusta
export const TOLLERANZA = 0.45; // appena la mucca si gira c'è un attimo per fermarsi
export const CALCIO_LITRI = 1.5;
export const STORDITO = 1.6;
const MIN_TRA_TIRI = 0.07;

// Cosa fanno le mucche per tutta la partita: [{ tipo, da, a }], uguale per tutti.
// 'calma' -> 'avviso' (drizzano le orecchie) -> 'guarda' (guai a chi munge) -> 'calma'...
// Ogni tanto l'avviso è una finta e tornano a mangiare.
export function programma(seme) {
  const r = seeded(seme);
  const fasi = [];
  let t = 0;
  let volta = 0;
  const metti = (tipo, durata) => {
    fasi.push({ tipo, da: t, a: t + durata });
    t += durata;
  };
  while (t < DURATA) {
    metti('calma', volta === 0 ? r.range(4, 5.5) : r.range(2, 4.6));
    metti('avviso', r.range(0.55, 1.1));
    const finta = volta > 1 && r.next() < 0.3;
    if (!finta) metti('guarda', r.range(1.2, 2.3));
    volta++;
  }
  return fasi;
}

export const faseA = (fasi, t) => fasi.find((f) => t >= f.da && t < f.a) || { tipo: 'calma', da: 0, a: Infinity };

export const nuovoMungitore = () => ({ litri: 0, tiri: 0, calci: 0, ultimo: null, tUltimo: -1, stordito: -1 });

// Una tirata del lato 0 (sinistra) o 1 (destra) al tempo t.
// Restituisce 'ok' | 'stesso' (bisogna alternare) | 'calcio' | 'niente'.
export function tira(q, lato, t, fasi) {
  if (t < q.stordito || t - q.tUltimo < MIN_TRA_TIRI) return 'niente';
  const f = faseA(fasi, t);
  if (f.tipo === 'guarda' && t - f.da > TOLLERANZA) {
    q.litri = Math.max(0, Math.round((q.litri - CALCIO_LITRI) * 10) / 10);
    q.calci++;
    q.stordito = t + STORDITO;
    q.ultimo = null;
    return 'calcio';
  }
  if (lato === q.ultimo) return 'stesso';
  q.ultimo = lato;
  q.tUltimo = t;
  q.tiri++;
  q.litri = Math.round((q.litri + LITRI_TIRO) * 10) / 10;
  return 'ok';
}
