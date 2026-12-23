// Regole di Canestro Pazzo, senza canvas né rete.
// Misure in metri: chi tira sta in (0, 0) e "dritto in su" sul telefono vuol dire sempre
// "verso il centro del campo", da qualunque posto (così nessuno è avvantaggiato).

import { clamp } from '../../shared/util.js';

export const DURATA = 70;
export const FASE_TRE = 20; // da qui i canestri sono tre
export const FASE_MOTO = 43; // da qui si muovono e uno alla volta diventa d'oro
export const DOPPIO = 10; // negli ultimi secondi i canestri valgono doppio
export const RICARICA = 0.7; // tempo tra un tiro e l'altro
export const VOLO = 0.95; // dal lancio all'arrivo all'altezza del ferro
export const H_FERRO = 3.6;
export const ANG_MAX = Math.PI / 3;
export const CAMBIO_ORO = 6;
export const PUNTI_ORO = 5;
export const SERIE_FUOCO = 3; // dal terzo canestro di fila +1

// Velocità del dito (px/s) che danno forza 0 e forza 1. La scala è logaritmica: un dito
// sbaglia "in percentuale", così il margine d'errore è lo stesso per tiri piano e forte.
const V_MIN = 450;
const V_MAX = 6000;
const FINESTRA = 90; // ms di gesto, prima del rilascio, che contano

const BASE = [
  { id: 'centro', x: 0, z: 5.6, r: 0.62, punti: 2, fase: 0 },
  { id: 'sinistra', x: -4.3, z: 6, r: 0.6, punti: 3, fase: 2.1 },
  { id: 'destra', x: 4.3, z: 6, r: 0.6, punti: 3, fase: 4.2 },
];

export const numFase = (t) => (t < FASE_TRE ? 0 : t < FASE_MOTO ? 1 : 2);

// I canestri in campo al tempo t.
export function canestri(t) {
  if (t < FASE_TRE) return [{ ...BASE[0], oro: false }];
  if (t < FASE_MOTO) return BASE.map((c) => ({ ...c, oro: false }));
  const s = t - FASE_MOTO;
  const ampiezza = 1.2 * clamp(s / 3, 0, 1);
  const giro = s * 0.9 + s * s * 0.012; // sempre un po' più veloci
  const oro = Math.floor(s / CAMBIO_ORO) % 3;
  return BASE.map((c, i) => ({
    ...c,
    x: c.x + ampiezza * Math.sin(giro + c.fase),
    oro: i === oro,
    punti: i === oro ? PUNTI_ORO : c.punti,
  }));
}

// Quanto va lontano il pallone (quando ripassa all'altezza del ferro) e viceversa.
export const distanzaDaForza = (f) => 2 + clamp(f, 0, 1) * 8.5;
export const forzaPerDistanza = (d) => clamp((d - 2) / 8.5, 0, 1);

// Dal gesto del dito [{ x, y, t }] (px e ms, y verso il basso) al tiro { forza, ang };
// null se non è un lancio (dito fermo, troppo piano o verso il basso).
export function gestoTiro(punti) {
  let ultimo = punti.length - 1;
  // il rilascio arriva spesso un attimo dopo l'ultimo movimento, nello stesso punto
  while (ultimo > 0) {
    const a = punti[ultimo - 1];
    const b = punti[ultimo];
    if (a.x !== b.x || a.y !== b.y || b.t - a.t > 30) break;
    ultimo--;
  }
  if (ultimo < 1) return null;
  const fine = punti[ultimo];
  let i = ultimo - 1;
  while (i > 0 && fine.t - punti[i - 1].t <= FINESTRA) i--;
  const dx = fine.x - punti[i].x;
  const dy = fine.y - punti[i].y;
  const dt = Math.max(8, fine.t - punti[i].t) / 1000;
  const v = Math.hypot(dx, dy) / dt;
  if (dy >= 0 || v < V_MIN || Math.hypot(dx, dy) < 12) return null;
  const forza = clamp(Math.log(v / V_MIN) / Math.log(V_MAX / V_MIN), 0, 1);
  return { forza, ang: clamp(Math.atan2(dx, -dy), -ANG_MAX, ANG_MAX) };
}

// Com'è andato un tiro che arriva al ferro al tempo tArrivo.
// tipo: dentro | sponda (canestro di tabellone) | ferro | corto | lungo | sinistra | destra
export function esitoTiro({ forza, ang }, tArrivo) {
  const d = distanzaDaForza(forza);
  const x = Math.sin(ang) * d;
  const z = Math.cos(ang) * d;
  let scelto = null;
  for (const c of canestri(tArrivo)) {
    const ex = x - c.x;
    const ez = z - c.z;
    const e = Math.hypot(ex, ez);
    if (!scelto || e < scelto.e) {
      // errore lungo la direzione del tiro e di lato
      const lungo = ex * Math.sin(ang) + ez * Math.cos(ang);
      const lato = ex * Math.cos(ang) - ez * Math.sin(ang);
      scelto = { c, e, lungo, lato };
    }
  }
  const { c, lungo, lato } = scelto;
  const l = Math.abs(lato);
  let tipo;
  if (l <= c.r * 0.8 && lungo >= -c.r * 0.8 && lungo <= c.r * 0.8) tipo = 'dentro';
  else if (l <= c.r * 0.8 && lungo > 0 && lungo <= c.r * 0.8 + 0.6) tipo = 'sponda';
  else if (l <= c.r * 1.3 && lungo >= -c.r * 1.3 && lungo <= c.r * 0.8 + 1) tipo = 'ferro';
  else if (l > Math.abs(lungo)) tipo = lato < 0 ? 'sinistra' : 'destra';
  else tipo = lungo < 0 ? 'corto' : 'lungo';
  return { tipo, segna: tipo === 'dentro' || tipo === 'sponda', canestro: c, x, z };
}

// Punti di un canestro: serie = canestri di fila compreso questo.
export function puntiCanestro(canestro, serie, tArrivo) {
  const base = canestro.punti + (serie >= SERIE_FUOCO ? 1 : 0);
  return tArrivo >= DURATA - DOPPIO ? base * 2 : base;
}

