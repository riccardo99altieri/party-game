// Regole di Pompieri al Volo, senza canvas né rete. La stessa fisica gira sul telefono
// (per le persone, così i pollici rispondono subito) e sullo schermo (per le CPU).
//
// Coordinate del campo, uguali a qualsiasi risoluzione: x da -1 (bordo sinistro) a
// +1 (bordo destro), y da 0 (tetto) a 1 (strada). Per gli angoli un'unità di y vale
// ALTO unità di x (il campo è verticale, come un telefono).

import { clamp, lerp, seeded } from '../../shared/util.js';

export const DURATA = 55;
export const ALTO = 3.2;

export const TIPI = {
  // g: gravità · alt: quanto sale dopo il rimbalzo · spinta: velocità di lato per radiante di inclinazione
  gatto: { punti: 1, emoji: '🐱', g: 0.8, alt: 0.46, spinta: 2.4 },
  inquilino: { punti: 2, emoji: '🧑‍🚒', g: 0.92, alt: 0.44, spinta: 2.35 },
  forziere: { punti: 3, emoji: '💎', g: 1.1, alt: 0.36, spinta: 2.2 },
  bomba: { punti: -2, emoji: '💣', g: 0.9, alt: 0, spinta: 0 },
};
export const buono = (tipo) => tipo !== 'bomba';

export const Y_FINESTRA = 0.12;
export const SALTINO = -0.15; // velocità iniziale: un piccolo salto dalla finestra
export const Y_TERRA = 1.05;

// Zone di salvataggio ai bordi (ambulanza a sinistra, autopompa a destra).
export const ZONA_X = 0.82;
export const ZONA_Y0 = 0.32;
export const ZONA_Y1 = 0.68;
const MURO = 0.98;

// Telo
export const LARG_MIN = 0.28;
export const LARG_MAX = 0.85;
export const DIFF_Y_MAX = 0.2;
export const ANGOLO_MAX = (38 * Math.PI) / 180;
export const TELO_Y_MIN = 0.65;
export const TELO_Y_MAX = 0.92;
export const RAGGIO = 0.06; // quanto si può sporgere dal bordo del telo e rimbalzare lo stesso
export const MAX_RIMBALZI = 3;

export const STORDITO = 1.5; // telo bruciacchiato dopo una bomba
export const OGNI_BONUS = 9;
export const SERIE_MIN = 4; // salvataggi di fila per accendere il +1 🔥

export const TELO_APERTO = Object.freeze({ intero: false, attivo: false });

// Da due dita (pL, pR = { x, y }, o null se il pollice è alzato) al telo vero.
export function normalizzaTelo(pL, pR, bruciato = 0) {
  if (!pL || !pR) return TELO_APERTO;
  const [sx, dx] = pL.x <= pR.x ? [pL, pR] : [pR, pL];
  const larg = clamp(dx.x - sx.x, LARG_MIN, LARG_MAX);
  const cx = clamp((sx.x + dx.x) / 2, -MURO + larg / 2, MURO - larg / 2);
  const dyMax = Math.min(DIFF_Y_MAX, (Math.tan(ANGOLO_MAX) * larg) / ALTO);
  const dy = clamp(dx.y - sx.y, -dyMax, dyMax);
  const cy = clamp((sx.y + dx.y) / 2, TELO_Y_MIN + Math.abs(dy) / 2, TELO_Y_MAX - Math.abs(dy) / 2);
  return { intero: true, attivo: !(bruciato > 0), xL: cx - larg / 2, yL: cy - dy / 2, xR: cx + larg / 2, yR: cy + dy / 2 };
}

// Inclinazione del telo in radianti: positiva se il pollice sinistro è più in alto (\),
// cioè se manda verso destra.
export const inclinazione = (t) => Math.atan2((t.yR - t.yL) * ALTO, t.xR - t.xL);

export const yTelo = (t, x) => t.yL + ((x - t.xL) / (t.xR - t.xL)) * (t.yR - t.yL);

// ---------------------------------------------------------------------------
// Programma dei lanci: tutto deciso dal seme, uguale per tutti.

// Secondi che un oggetto appena lanciato impiega ad arrivare all'altezza y.
export function tempoCaduta(tipo, y = 0.8) {
  const { g } = TIPI[tipo];
  return (-SALTINO + Math.sqrt(SALTINO * SALTINO + 2 * g * (y - Y_FINESTRA))) / g;
}

export const DISTANZA_BOMBA = 0.75; // secondi minimi tra l'arrivo di una bomba e quello di un buono
const TRA_BOMBE = 2.6;

export function creaProgramma(seme) {
  const r = seeded(seme);
  const lista = [];
  const arrivo = (l) => l.t + tempoCaduta(l.tipo);
  const libero = (nuovo) =>
    lista.every((l) => {
      if (l.tipo === 'bomba' && nuovo.tipo === 'bomba') return Math.abs(l.t - nuovo.t) >= TRA_BOMBE;
      if (l.tipo !== 'bomba' && nuovo.tipo !== 'bomba') return true;
      return Math.abs(arrivo(l) - arrivo(nuovo)) >= DISTANZA_BOMBA;
    });
  const lancia = (t, tipo) => {
    const x = Math.round(r.range(-0.5, 0.5) * 100) / 100;
    const vx = Math.round(r.range(-0.06, 0.06) * 1000) / 1000;
    const nuovo = { t, tipo, x, vx };
    while (!libero(nuovo)) nuovo.t += 0.1;
    nuovo.t = Math.round(nuovo.t * 100) / 100;
    if (nuovo.t <= DURATA - 3.5) lista.push(nuovo);
    return nuovo.t;
  };
  const acaso = (bombe) => {
    const u = r.next();
    if (u < bombe) return 'bomba';
    const v = r.next();
    return v < 0.45 ? 'gatto' : v < 0.77 ? 'inquilino' : 'forziere';
  };

  // Primi 12 secondi: uno alla volta, piano, per imparare (compresa la prima bomba).
  for (const [t, tipo] of [[0.5, 'gatto'], [3.6, 'gatto'], [6.7, 'bomba'], [9.8, 'inquilino']]) lancia(t, tipo);

  let t = 12.6;
  while (t <= DURATA - 3.5) {
    const k = clamp((t - 12) / 38, 0, 1); // il ritmo cresce
    const usato = lancia(t, acaso(0.27));
    let extra = 0;
    if (r.next() < 0.08 + k * 0.26) {
      lancia(usato + 0.7, acaso(0.15));
      extra = 0.6;
    }
    t = Math.max(t, usato) + lerp(2.1, 1.3, k) + r.range(-0.15, 0.15) + extra;
  }
  return lista.sort((a, b) => a.t - b.t).map((l, id) => ({ id, ...l }));
}

// Lato con il ×2 al tempo t (0 = sinistra, 1 = destra): cambia ogni OGNI_BONUS secondi.
export function latoBonusA(seme, t) {
  const r = seeded((seme ^ 0x5eed) >>> 0);
  const turno = Math.floor(Math.max(0, t) / OGNI_BONUS);
  let ultimo = 0;
  let fila = 0;
  for (let i = 0; i <= turno; i++) {
    let lato = r.next() < 0.5 ? 0 : 1;
    if (lato === ultimo && fila >= 2) lato = 1 - lato; // mai tre volte di fila dallo stesso lato
    fila = i && lato === ultimo ? fila + 1 : 1;
    ultimo = lato;
  }
  return ultimo;
}

// Il massimo che si può avere al tempo t (lo schermo controlla che i telefoni non sforino).
export function puntiMassimi(programma, t) {
  let tot = 0;
  for (const l of programma) if (buono(l.tipo) && l.t <= t) tot += TIPI[l.tipo].punti * 2 + 1;
  return tot;
}

// ---------------------------------------------------------------------------
// Mondo di un giocatore

export function nuovoMondo(seme) {
  return { seme, programma: creaProgramma(seme), prossimo: 0, t: 0, oggetti: [], punti: 0, salvati: 0, serie: 0, bruciato: 0, teloPrec: null };
}

export const nuovoOggetto = (l) => ({ id: l.id, tipo: l.tipo, x: l.x, y: Y_FINESTRA, vx: l.vx, vy: SALTINO, rimbalzi: 0 });

// Solo il volo (gravità e pareti): lo usa anche lo schermo per ammorbidire i telefoni.
export function muovi(o, dt) {
  const { g } = TIPI[o.tipo];
  o.x += o.vx * dt;
  o.y += o.vy * dt + 0.5 * g * dt * dt;
  o.vy += g * dt;
  if (Math.abs(o.x) > MURO) {
    // contro la fiancata del mezzo di soccorso si scivola giù
    o.x = Math.sign(o.x) * MURO;
    o.vx *= -0.05;
  }
}

// 0 = dentro l'ambulanza di sinistra, 1 = dentro l'autopompa di destra, -1 = fuori.
export function zonaDi(o) {
  if (!o.rimbalzi || Math.abs(o.x) < ZONA_X || o.y < ZONA_Y0 || o.y > ZONA_Y1) return -1;
  return o.x < 0 ? 0 : 1;
}

export function rimbalza(o, telo) {
  const tipo = TIPI[o.tipo];
  const larg = telo.xR - telo.xL;
  // più stretto e teso = un po' più energico
  const forza = lerp(1.06, 0.95, clamp((larg - LARG_MIN) / (LARG_MAX - LARG_MIN), 0, 1));
  o.y = yTelo(telo, o.x) - 0.002;
  o.vx = clamp(tipo.spinta * inclinazione(telo) * forza + 0.2 * o.vx, -1.6, 1.6);
  o.vy = -Math.sqrt(2 * tipo.g * tipo.alt) * forza;
  o.rimbalzi++;
}

// Il telo ha preso l'oggetto in questo passo? (anche se il telo si è mosso verso l'alto)
function tocca(o, xPrima, yPrima, telo, prima) {
  if (o.vy < -0.1 || o.x < telo.xL - RAGGIO || o.x > telo.xR + RAGGIO) return false;
  const vecchio = prima || telo;
  return yPrima <= yTelo(vecchio, xPrima) + 0.008 && o.y >= yTelo(telo, o.x);
}

// Fa avanzare il mondo di dt secondi con quel telo. Restituisce quello che è successo.
export function passoMondo(mondo, telo, dt) {
  const eventi = [];
  mondo.t += dt;
  mondo.bruciato = Math.max(0, mondo.bruciato - dt);
  const programma = mondo.programma;
  while (mondo.prossimo < programma.length && programma[mondo.prossimo].t <= mondo.t) {
    const l = programma[mondo.prossimo++];
    if (mondo.t - l.t > 0.5) continue; // telefono appena rientrato: i lanci passati sono passati
    mondo.oggetti.push(nuovoOggetto(l));
    eventi.push({ ev: 'lancio', id: l.id, tipo: l.tipo, x: l.x, y: Y_FINESTRA });
  }

  const teso = telo.attivo && mondo.bruciato <= 0 ? telo : null;
  const via = new Set();
  for (const o of mondo.oggetti) {
    const xPrima = o.x;
    const yPrima = o.y;
    muovi(o, dt);
    const ev = (nome, altro) => eventi.push({ ev: nome, id: o.id, tipo: o.tipo, x: o.x, y: o.y, ...altro });

    if (teso && mondo.bruciato <= 0 && tocca(o, xPrima, yPrima, teso, mondo.teloPrec)) {
      if (o.tipo === 'bomba') {
        const perso = Math.min(mondo.punti, -TIPI.bomba.punti);
        mondo.punti -= perso;
        mondo.bruciato = STORDITO;
        mondo.serie = 0;
        via.add(o);
        ev('bomba', { delta: 0 - perso });
        continue;
      }
      if (o.rimbalzi < MAX_RIMBALZI) {
        rimbalza(o, teso);
        ev('rimbalzo');
        continue;
      }
    }

    const lato = buono(o.tipo) ? zonaDi(o) : -1;
    if (lato >= 0) {
      const doppio = lato === latoBonusA(mondo.seme, mondo.t);
      mondo.serie++;
      const fuoco = mondo.serie >= SERIE_MIN;
      const delta = TIPI[o.tipo].punti * (doppio ? 2 : 1) + (fuoco ? 1 : 0);
      mondo.punti += delta;
      mondo.salvati++;
      via.add(o);
      ev('salvo', { lato, doppio, fuoco, delta });
    } else if (o.y > Y_TERRA) {
      via.add(o);
      if (buono(o.tipo)) {
        mondo.serie = 0;
        ev('perso');
      } else ev('schivata');
    }
  }
  if (via.size) mondo.oggetti = mondo.oggetti.filter((o) => !via.has(o));
  mondo.teloPrec = teso;
  return eventi;
}

// ---------------------------------------------------------------------------
// Previsioni (quello che un occhio stima guardando una parabola): servono alle CPU.

// Tra quanti secondi l'oggetto, scendendo, arriva all'altezza y (null se non ci arriva).
export function quandoArriva(o, y) {
  const { g } = TIPI[o.tipo];
  const delta = o.vy * o.vy + 2 * g * (y - o.y);
  if (delta < 0) return null;
  const t = (-o.vy + Math.sqrt(delta)) / g;
  return t >= 0 ? t : null;
}

// Un oggetto già rimbalzato finirà da solo in un mezzo di soccorso?
export function andraInSalvo(o) {
  if (!o.rimbalzi || !buono(o.tipo)) return false;
  const c = { ...o };
  for (let i = 0; i < 50 && c.y <= TELO_Y_MAX; i++) {
    muovi(c, 0.05);
    if (zonaDi(c) >= 0) return true;
  }
  return false;
}

// Vince chi ha più punti; a parità, chi ha salvato più gente e forzieri.
export const punteggioFinale = ({ punti, salvati }) => punti + Math.min(salvati, 999) / 1000;
