// Il pilota delle CPU: una sola difficoltà, uguale per Facile, Normale e Difficile.
// Guarda la pista un po' più avanti del kart (come chi fissa la TV) e preme i due pedali,
// con le dita sempre in ritardo di un'occhiata sugli occhi.

import { angDiff } from '../../shared/util.js';
import { puntoPista, LIMITE, STERZO_NORM, STERZO_DRIFT } from './regole.js';

const OCCHIATA = [0.08, 0.13]; // ogni quanto riguarda la pista (e quanto ritardano le dita)
const AVANTI = 135; // dove punta il muso
const ANTICIPO = 80; // dove guarda per capire se sta girando troppo
const TOLLERANZA = 0.6; // quanto lascia andare il muso oltre la direzione della pista
const CURVA_TRA = 230; // dove guarda per capire se arriva una curva
const CURVA_DECISA = 1.1; // radianti da girare per decidersi a derapare
const SVISTA = 0.12; // quanto sbaglia la mira (radianti)
const DRIFT = [0.65, 1.3]; // quanto vuole tenere una derapata

const FERMO = { sx: false, dx: false };
const caso = ([a, b]) => a + Math.random() * (b - a);
const premi = (verso) => ({ sx: verso < 0, dx: verso > 0 });

function decidi(pista, k, m) {
  // tiene conto di quanto girerà il muso prima che le dita si muovano
  const { sx, dx } = m.pedali || FERMO;
  const gira = sx && dx ? k.dirCurva * STERZO_DRIFT : sx !== dx ? (sx ? -1 : 1) * STERZO_NORM : 0;
  const ang = k.ang + gira * m.t;
  const p = puntoPista(pista, k.s + AVANTI + m.corsia, m.corsia);
  const diff = angDiff(ang, Math.atan2(p.y - k.y, p.x - k.x)) + m.svista;
  const verso = Math.sign(diff);
  // quanto deve ancora girare per essere dritto con la pista più avanti
  const manca = (avanti) => {
    const q = puntoPista(pista, k.s + avanti);
    return angDiff(ang, Math.atan2(q.ty, q.tx));
  };
  if (sx && dx) {
    if (!k.inDerapata) return k.dirCurva && k.tMuro <= 0 ? { sx, dx } : premi(verso); // sta per partire
    const oltre = -manca(ANTICIPO) * k.versoDerapata;
    const internoVicino = -k.d * k.versoDerapata > LIMITE - 22 && oltre > 0;
    if (k.tDerapata < m.drift && oltre < TOLLERANZA && !internoVicino) return { sx: true, dx: true };
    m.drift = caso(DRIFT);
    return premi(k.versoDerapata); // alza il pollice esterno: Mini-Turbo!
  }
  // curva decisa in arrivo e pollice già giù da quella parte: anche l'altro, e si derapa
  const giaGiu = sx !== dx && sx === verso < 0;
  if (giaGiu && manca(CURVA_TRA) * verso > CURVA_DECISA) return { sx: true, dx: true };
  return Math.abs(diff) < 0.1 ? FERMO : premi(verso);
}

// m: memoria del bot (oggetto vuoto all'inizio). Restituisce i pedali { sx, dx }.
export function guidaBot(pista, k, m, dt) {
  if (k.tArrivo != null) return FERMO;
  m.tCorsia = (m.tCorsia ?? 0) - dt;
  if (m.tCorsia <= 0) {
    // ognuno ha la sua traiettoria, e la cambia ogni pochi secondi
    m.tCorsia = caso([1.5, 4]);
    m.corsia = caso([-35, 35]);
    m.drift ??= caso(DRIFT);
  }
  m.t = (m.t ?? caso([0.1, 0.35])) - dt;
  if (m.t <= 0) {
    m.t = caso(OCCHIATA);
    m.svista = caso([-1, 1]) * SVISTA;
    m.pedali = m.deciso; // quello che aveva deciso all'occhiata prima
    m.deciso = decidi(pista, k, m);
  }
  return m.pedali || FERMO;
}
