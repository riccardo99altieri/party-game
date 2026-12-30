// Regole di Canestro Pazzo, senza canvas né rete.
// Misure in pixel dello schermo grande (1920×1080). Tutti tirano dallo stesso punto, in
// basso al centro: la direzione del dito sul telefono è la direzione sullo schermo, la velocità è
// quanto lontano arriva il pallone. Il pallone sale più in alto del punto mirato e ci entra
// scendendo. I canestri volano.

import { clamp, lerp } from '../../shared/util.js';

export const DURATA = 70;
export const FASE_TRE = 20; // da qui i canestri sono tre
export const FASE_ORO = 43; // da qui uno alla volta diventa d'oro
export const DOPPIO = 10; // negli ultimi secondi i canestri valgono doppio
export const RICARICA = 0.9; // tempo tra un tiro e l'altro: quasi quanto un volo, così si vede com'è andata
export const GRAV = 3600; // px/s²: un tiro normale vola circa un secondo
export const SOPRA = 170; // la cima della parabola sta sempre così in alto sopra il punto mirato
export const ORIGINE = { x: 960, y: 975 }; // da qui partono tutti i palloni
export const D_MIN = 400; // distanza col tiro più piano
export const D_MAX = 1150; // e col tiro più forte
export const ANG_MAX = (70 * Math.PI) / 180; // rispetto a "dritto in su"
export const CAMBIO_ORO = 6;
export const PUNTI_ORO = 5;
export const SERIE_FUOCO = 3; // dal terzo canestro di fila +1
export const SPONDA = 1.5; // altezza del tabellone sopra il ferro (in raggi)
const PASSO = 1 / 120; // passo con cui si segue la discesa del pallone
const FONDO = 700; // sotto questa altezza non ci sono più canestri

// Velocità del dito (px/s) che danno forza 0 e forza 1. La scala è logaritmica: un dito
// sbaglia "in percentuale", così il margine d'errore è lo stesso per tiri piano e forte.
const V_MIN = 450;
const V_MAX = 6000;
const FINESTRA = 90; // ms di gesto, prima del rilascio, che contano

// (x, y) è il centro del volo, (ax, ay) quanto si sposta.
const BASE = [
  { id: 'centro', x: 960, y: 365, ax: 210, ay: 105, r: 100, punti: 2, fase: 0 },
  { id: 'sinistra', x: 360, y: 420, ax: 150, ay: 130, r: 95, punti: 3, fase: 2.1 },
  { id: 'destra', x: 1560, y: 420, ax: 150, ay: 130, r: 95, punti: 3, fase: 4.2 },
];

export const numFase = (t) => (t < FASE_TRE ? 0 : t < FASE_ORO ? 1 : 2);

// I canestri in campo al tempo t: (x, y) è il centro del ferro.
export function canestri(t) {
  const giro = t * 0.65 + t * t * 0.003; // sempre un po' più veloci
  const oro = t < FASE_ORO ? -1 : Math.floor((t - FASE_ORO) / CAMBIO_ORO) % 3;
  return BASE.slice(0, t < FASE_TRE ? 1 : 3).map((c, i) => ({
    id: c.id,
    r: c.r,
    fase: c.fase,
    x: c.x + c.ax * Math.sin(giro + c.fase),
    y: c.y + c.ay * Math.sin(giro * 1.6 + c.fase * 2),
    oro: i === oro,
    punti: i === oro ? PUNTI_ORO : c.punti,
  }));
}

// Quanto va lontano il pallone e viceversa.
export const distanzaDaForza = (f) => lerp(D_MIN, D_MAX, clamp(f, 0, 1));
export const forzaPerDistanza = (d) => clamp((d - D_MIN) / (D_MAX - D_MIN), 0, 1);

// Il punto dello schermo mirato da un tiro: il pallone ci arriva scendendo.
export function arrivo({ forza, ang }) {
  const d = distanzaDaForza(forza);
  return { x: ORIGINE.x + Math.sin(ang) * d, y: ORIGINE.y - Math.cos(ang) * d };
}

// Il tiro che arriva nel punto (x, y).
export function tiroVerso(x, y) {
  const dx = x - ORIGINE.x;
  const dy = ORIGINE.y - y;
  return { forza: forzaPerDistanza(Math.hypot(dx, dy)), ang: clamp(Math.atan2(dx, dy), -ANG_MAX, ANG_MAX) };
}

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

// Il volo del pallone: una parabola vera, con la cima SOPRA px più in alto del punto mirato,
// che quindi si raggiunge in discesa. Tempi in secondi dal lancio.
export function volo(tiro) {
  const meta = arrivo(tiro);
  const vy = Math.sqrt(2 * GRAV * (ORIGINE.y - meta.y + SOPRA)); // verso l'alto
  const cima = vy / GRAV;
  const durata = cima + Math.sqrt((2 * SOPRA) / GRAV);
  return { vx: (meta.x - ORIGINE.x) / durata, vy, cima, durata };
}

// Dov'è il pallone s secondi dopo il lancio.
export const posizione = (v, s) => ({ x: ORIGINE.x + v.vx * s, y: ORIGINE.y - v.vy * s + (GRAV * s * s) / 2 });

// Com'è andato un tiro lanciato al tempo t0. Si segna solo in discesa, quando il pallone
// attraversa il ferro dall'alto verso il basso: in salita ci passa davanti e non conta.
// tipo: dentro | sponda (canestro di tabellone) | ferro | corto | lungo | sinistra | destra
// dopo: secondi dal lancio a quando si sa com'è andata.
export function esitoTiro(tiro, t0) {
  const v = volo(tiro);
  const esito = (tipo, canestro, s) => ({ tipo, segna: tipo === 'dentro' || tipo === 'sponda', canestro, dopo: s, ...posizione(v, s) });
  let prima = posizione(v, v.cima);
  let canPrima = canestri(t0 + v.cima);
  // il canestro mancato di meno: serve a dire cosa correggere
  let vicino = null;
  const manca = (c, s, e, sopra) => {
    if (!vicino || e < vicino.e) vicino = { c, s, e, sopra };
  };
  for (const c of canPrima) if (prima.y >= c.y) manca(c, v.cima, Math.hypot(prima.x - c.x, prima.y - c.y), false);
  for (let s = v.cima + PASSO; prima.y < FONDO; s += PASSO) {
    const ora = posizione(v, s);
    const can = canestri(t0 + s);
    for (const c of can) {
      const p = canPrima.find((o) => o.id === c.id);
      if (!p || prima.y >= p.y || ora.y < c.y) continue;
      // l'istante esatto in cui il pallone è all'altezza del ferro
      const k = (p.y - prima.y) / (p.y - prima.y + ora.y - c.y);
      const quando = s - PASSO * (1 - k);
      const dx = lerp(prima.x - p.x, ora.x - c.x, k);
      const e = Math.abs(dx);
      // il pallone passa intero nel ferro
      if (e <= c.r * 0.7) return esito('dentro', c, quando);
      // un filo lungo: tocca il tabellone e torna dentro
      if (e <= c.r * 0.95 && dx * v.vx > 0) return esito('sponda', c, quando);
      if (e <= c.r * 1.35) return esito('ferro', c, quando);
      manca(c, quando, e, true);
    }
    prima = ora;
    canPrima = can;
  }
  // cosa correggere: la forza (corto, lungo) o la direzione (sinistra, destra). Se il pallone
  // è arrivato sopra il ferro, la forza conta solo per quanto lo ha spostato di lato.
  const { c, s, sopra } = vicino;
  const giusto = tiroVerso(c.x, c.y);
  const d = distanzaDaForza(giusto.forza);
  const lungo = distanzaDaForza(tiro.forza) - d;
  const lato = (tiro.ang - giusto.ang) * d;
  const peso = Math.abs(lungo) * (sopra ? Math.abs(Math.sin(tiro.ang)) : 1);
  if (Math.abs(lato) > peso) return esito(lato < 0 ? 'sinistra' : 'destra', c, s);
  return esito(lungo < 0 ? 'corto' : 'lungo', c, s);
}

// Punti di un canestro: serie = canestri di fila compreso questo.
export function puntiCanestro(canestro, serie, tArrivo) {
  const base = canestro.punti + (serie >= SERIE_FUOCO ? 1 : 0);
  return tArrivo >= DURATA - DOPPIO ? base * 2 : base;
}
