// Regole pure di Bottino Pesante, senza canvas né rete né window.
// Coordinate logiche: arena rettangolare LARG × ALT unità con la Fontana-Forziere al centro
// e 4 Botole-Cassaforte equidistanti nei quattro quadranti.

import { TAU, clamp, gruppiDaPunteggi } from '../../shared/util.js';

export const LARG = 44;
export const ALT = 22;
export const CENTRO_X = LARG / 2;
export const CENTRO_Y = ALT / 2;
export const R_FONTANA = 2.0;

export const DURATA = 55;
export const FEBBRE = 12; // ultimi secondi: classifica nascosta + Pioggia di Diamanti

export const CASSEFORTI = [
  { x: 7, y: 5 },
  { x: 37, y: 5 },
  { x: 37, y: 17 },
  { x: 7, y: 17 },
];
export const R_CASSA = 2.1;
export const PERIODO_CASSA = 11;
export const PREAVVISO_CASSA = 2.5;
const ORDINE_SINGOLA = [0, 2, 1, 3]; // salti diagonali per massima equità e movimento

export const R_GIOC = 0.72;
export const R_TESORO = 1.05;
export const R_URTO_SCATTO = 1.85;
export const MAX_PEZZI = 10;
export const SOGLIA_RICCO = 8; // da 8 pt in spalla il giocatore brilla come "portavalori"

export const VEL_BASE = 10.5;
export const VEL_MIN_FATTORE = 0.55;
export const K_PESO = 0.032;

export const T_SCATTO = 0.26;
export const VEL_SCATTO = 18.5;
export const RICARICA_SPALLATA = 1.6;
export const T_STORDITO = 0.55;
export const T_IMMUNE = 1.4;
export const T_INCIAMPO = 0.65;
export const FATTORE_INCIAMPO = 0.35;
export const T_BLOCCO_PEZZO = 0.9;

export const TESORI = {
  moneta: { tipo: 'moneta', valore: 1, peso: 1, nome: 'Moneta' },
  lingotto: { tipo: 'lingotto', valore: 3, peso: 2, nome: 'Lingotto' },
  diamante: { tipo: 'diamante', valore: 5, peso: 3, nome: 'Diamante' },
};

let prossimoIdTesoro = 1;

export function nuovoIdTesoro() {
  return prossimoIdTesoro++;
}

export function creaGiocatore(id, x = CENTRO_X, y = CENTRO_Y + 6) {
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    jx: 0,
    jy: 0,
    dir: x > CENTRO_X ? -1 : 1,
    angVista: Math.atan2(CENTRO_Y - y, CENTRO_X - x),
    pila: [], // [{ tipo, valore, peso }]
    cassaforte: 0,
    cd: 0,
    scatto: 0,
    sdx: 1,
    sdy: 0,
    colpitiScatto: 0,
    giaColpiti: new Set(),
    inciampo: 0,
    stordito: 0,
    immune: 0,
    depositi: 0,
    furti: 0,
  };
}

export const pesoPila = (q) => q.pila.reduce((s, p) => s + p.peso, 0);
export const valorePila = (q) => q.pila.reduce((s, p) => s + p.valore, 0);

// Velocità massima in funzione del peso trasportato (da 100% fino a un minimo del 55%).
export function velocitaPerPeso(peso) {
  return VEL_BASE * clamp(1 - Math.max(0, peso) * K_PESO, VEL_MIN_FATTORE, 1);
}

// Partenze simmetriche in cerchio attorno alla fontana, ben dentro l'arena e lontane dalle casseforti.
export function partenze(n) {
  const r = 6.2;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU - Math.PI / 2;
    return {
      x: CENTRO_X + Math.cos(a) * r,
      y: CENTRO_Y + Math.sin(a) * r,
    };
  });
}

// Quali casseforti sono aperte al tempo t per n giocatori (1 fino a 7, 2 opposte da 8 a 16).
export function statoCasseforti(t, n) {
  const tt = Math.max(0, t);
  const ciclo = Math.floor(tt / PERIODO_CASSA);
  const nelCiclo = tt - ciclo * PERIODO_CASSA;
  const tempoAlCambio = PERIODO_CASSA - nelCiclo;
  const avviso = tempoAlCambio <= PREAVVISO_CASSA ? 1 - tempoAlCambio / PREAVVISO_CASSA : 0;

  let aperte;
  let prossime;
  if (n <= 7) {
    aperte = [ORDINE_SINGOLA[ciclo % 4]];
    prossime = [ORDINE_SINGOLA[(ciclo + 1) % 4]];
  } else {
    aperte = ciclo % 2 === 0 ? [0, 2] : [1, 3];
    prossime = ciclo % 2 === 0 ? [1, 3] : [0, 2];
  }
  return { aperte, prossime, avviso, tempoAlCambio, ciclo };
}

export function dentroArena(x, y, margine = R_GIOC) {
  return {
    x: clamp(x, margine, LARG - margine),
    y: clamp(y, margine, ALT - margine),
  };
}

export function fuoriDallaFontana(x, y, margine = R_GIOC) {
  const minD = R_FONTANA + margine;
  const dx = x - CENTRO_X;
  const dy = y - CENTRO_Y;
  const d = Math.hypot(dx, dy);
  if (d >= minD) return { x, y, urto: false, nx: 0, ny: 0 };
  const nx = d > 1e-6 ? dx / d : 1;
  const ny = d > 1e-6 ? dy / d : 0;
  return { x: CENTRO_X + nx * minD, y: CENTRO_Y + ny * minD, urto: true, nx, ny };
}

// Genera un tesoro che erutta dalla fontana centrale verso (tx, ty) con arco parabolico.
export function generaTesoro(tipo, angolo, distanza, rng = Math.random) {
  const def = TESORI[tipo] || TESORI.moneta;
  const rawX = CENTRO_X + Math.cos(angolo) * distanza;
  const rawY = CENTRO_Y + Math.sin(angolo) * distanza;
  const dentro = dentroArena(rawX, rawY, 1.3);
  const pos = fuoriDallaFontana(dentro.x, dentro.y, 1.1);
  return {
    id: nuovoIdTesoro(),
    tipo: def.tipo,
    valore: def.valore,
    peso: def.peso,
    x: CENTRO_X,
    y: CENTRO_Y,
    x0: CENTRO_X,
    y0: CENTRO_Y,
    tx: pos.x,
    ty: pos.y,
    tVolo: 0,
    durVolo: 0.55 + rng() * 0.2,
    eta: 0,
    bloccoChi: null,
    bloccoPer: 0,
  };
}

// Avanza il volo/vita di un tesoro. Restituisce true se è appena atterrato.
export function aggiornaTesoro(ts, dt) {
  const prima = ts.tVolo;
  if (ts.tVolo < ts.durVolo) {
    ts.tVolo = Math.min(ts.durVolo, ts.tVolo + dt);
    const k = ts.durVolo > 0 ? ts.tVolo / ts.durVolo : 1;
    ts.x = ts.x0 + (ts.tx - ts.x0) * k;
    ts.y = ts.y0 + (ts.ty - ts.y0) * k;
  } else {
    ts.x = ts.tx;
    ts.y = ts.ty;
  }
  ts.eta += dt;
  if (ts.bloccoPer > 0) {
    ts.bloccoPer = Math.max(0, ts.bloccoPer - dt);
    if (ts.bloccoPer <= 0) ts.bloccoChi = null;
  }
  return prima < ts.durVolo && ts.tVolo >= ts.durVolo;
}

export function tesoroATerra(ts) {
  return ts.tVolo >= ts.durVolo;
}

// Avvia uno scatto-spallata nella direzione data (o in quella in cui il giocatore si muove/guarda).
export function avviaSpallata(q, dx, dy) {
  if (q.scatto > 0 || q.cd > 0 || q.stordito > 0 || q.inciampo > 0) return false;
  let mx = dx;
  let my = dy;
  if (Math.hypot(mx || 0, my || 0) < 0.2) {
    if (Math.hypot(q.jx, q.jy) >= 0.2) {
      mx = q.jx;
      my = q.jy;
    } else if (Math.hypot(q.vx, q.vy) >= 0.8) {
      mx = q.vx;
      my = q.vy;
    } else {
      mx = Math.cos(q.angVista);
      my = Math.sin(q.angVista);
    }
  }
  const m = Math.hypot(mx, my) || 1;
  q.sdx = mx / m;
  q.sdy = my / m;
  q.angVista = Math.atan2(q.sdy, q.sdx);
  if (Math.abs(q.sdx) > 0.15) q.dir = q.sdx > 0 ? 1 : -1;
  q.scatto = T_SCATTO;
  q.cd = RICARICA_SPALLATA;
  q.colpitiScatto = 0;
  q.giaColpiti = new Set();
  return true;
}

// Muove un giocatore per un passo dt. Restituisce { inciampato: true } se termina una spallata a vuoto.
export function muoviGiocatore(q, dt) {
  q.cd = Math.max(0, q.cd - dt);
  q.stordito = Math.max(0, q.stordito - dt);
  q.immune = Math.max(0, q.immune - dt);
  q.inciampo = Math.max(0, q.inciampo - dt);

  let inciampato = false;
  if (q.scatto > 0) {
    const peso = pesoPila(q);
    // Lo scatto risente pochissimo del peso, così anche chi porta bottino può difendersi
    const velScatto = VEL_SCATTO * clamp(1 - peso * 0.008, 0.88, 1);
    q.vx = q.sdx * velScatto;
    q.vy = q.sdy * velScatto;
    q.scatto -= dt;
    if (q.scatto <= 0) {
      q.scatto = 0;
      if (q.colpitiScatto === 0) {
        q.inciampo = T_INCIAMPO;
        q.vx *= 0.35;
        q.vy *= 0.35;
        inciampato = true;
      }
    }
  } else if (q.stordito > 0) {
    const drag = Math.exp(-4.8 * dt);
    q.vx *= drag;
    q.vy *= drag;
  } else {
    const jMag = Math.hypot(q.jx, q.jy);
    const norm = jMag > 1 ? jMag : 1;
    const peso = pesoPila(q);
    const velMax = velocitaPerPeso(peso) * (q.inciampo > 0 ? FATTORE_INCIAMPO : 1);
    const k = 1 - Math.exp(-11 * dt);
    q.vx += ((q.jx / norm) * velMax - q.vx) * k;
    q.vy += ((q.jy / norm) * velMax - q.vy) * k;
  }

  q.x += q.vx * dt;
  q.y += q.vy * dt;

  // Confini rettangolari dell'arena
  const lim = dentroArena(q.x, q.y, R_GIOC);
  if (lim.x !== q.x) {
    q.x = lim.x;
    q.vx *= -0.15;
  }
  if (lim.y !== q.y) {
    q.y = lim.y;
    q.vy *= -0.15;
  }

  // Fontana centrale solida
  const pf = fuoriDallaFontana(q.x, q.y, R_GIOC);
  if (pf.urto) {
    q.x = pf.x;
    q.y = pf.y;
    const dentro = q.vx * pf.nx + q.vy * pf.ny;
    if (dentro < 0) {
      q.vx -= pf.nx * dentro * 1.15;
      q.vy -= pf.ny * dentro * 1.15;
    }
  }

  if (q.scatto <= 0 && Math.hypot(q.vx, q.vy) > 0.6) {
    q.angVista = Math.atan2(q.vy, q.vx);
    if (Math.abs(q.vx) > 0.45) q.dir = q.vx > 0 ? 1 : -1;
  }

  return { inciampato };
}

// Separazione morbida tra giocatori così da evitare sovrapposizioni in 16 giocatori.
export function risolviCollisioniCorpi(giocatori) {
  const minD = R_GIOC * 1.85;
  for (let i = 0; i < giocatori.length; i++) {
    const a = giocatori[i];
    for (let j = i + 1; j < giocatori.length; j++) {
      const b = giocatori[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= minD) continue;
      if (d < 1e-4) {
        dx = i % 2 ? 0.01 : -0.01;
        dy = 0.01;
        d = Math.hypot(dx, dy);
      }
      const nx = dx / d;
      const ny = dy / d;
      const push = (minD - d) * 0.5;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      // Mantieni entrambi dentro arena e fuori dalla fontana
      for (const p of [a, b]) {
        const dA = dentroArena(p.x, p.y, R_GIOC);
        const fF = fuoriDallaFontana(dA.x, dA.y, R_GIOC);
        p.x = fF.x;
        p.y = fF.y;
      }
    }
  }
}

// Estrae metà dei pezzi della vittima (arrotondato per eccesso, dando priorità ai più preziosi/pesanti)
// e li lancia a ventaglio attorno alla vittima con blocco temporaneo per la vittima stessa.
export function rubaBottino(vittima, angoloUrto = 0, rng = Math.random) {
  const nPezzi = vittima.pila.length;
  if (nPezzi === 0) return [];
  const daCadere = Math.ceil(nPezzi / 2);

  // Ordina gli indici per valore decrescente, poi peso decrescente, poi cima della pila
  const indici = vittima.pila.map((p, i) => ({ i, valore: p.valore, peso: p.peso }));
  indici.sort((a, b) => b.valore - a.valore || b.peso - a.peso || b.i - a.i);
  const rimossi = new Set(indici.slice(0, daCadere).map((x) => x.i));

  const caduti = [];
  const rimasti = [];
  vittima.pila.forEach((p, i) => {
    if (rimossi.has(i)) caduti.push(p);
    else rimasti.push(p);
  });
  vittima.pila = rimasti;

  return caduti.map((p, k) => {
    const f = caduti.length > 1 ? k / (caduti.length - 1) - 0.5 : 0;
    const ang = angoloUrto + f * 2.2 + (rng() - 0.5) * 0.45;
    const dist = 2.6 + rng() * 2.3;
    const rawX = vittima.x + Math.cos(ang) * dist;
    const rawY = vittima.y + Math.sin(ang) * dist;
    const inside = dentroArena(rawX, rawY, 1.15);
    const out = fuoriDallaFontana(inside.x, inside.y, 1.0);
    return {
      id: nuovoIdTesoro(),
      tipo: p.tipo,
      valore: p.valore,
      peso: p.peso,
      x: vittima.x,
      y: vittima.y,
      x0: vittima.x,
      y0: vittima.y,
      tx: out.x,
      ty: out.y,
      tVolo: 0,
      durVolo: 0.36 + rng() * 0.16,
      eta: 0,
      bloccoChi: vittima.id,
      bloccoPer: T_BLOCCO_PEZZO,
    };
  });
}

// Controlla se l'attaccante in scatto urta avversari non immuni.
export function risolviUrtoSpallata(attaccante, giocatori, rng = Math.random) {
  if (attaccante.scatto <= 0) return [];
  const hits = [];
  for (const o of giocatori) {
    if (o === attaccante || o.immune > 0 || attaccante.giaColpiti.has(o.id)) continue;
    const dx = o.x - attaccante.x;
    const dy = o.y - attaccante.y;
    const d = Math.hypot(dx, dy);
    if (d > R_URTO_SCATTO) continue;

    attaccante.giaColpiti.add(o.id);
    attaccante.colpitiScatto++;

    const ang = d > 1e-4 ? Math.atan2(dy, dx) : Math.atan2(attaccante.sdy, attaccante.sdx);
    const spinta = 11.5;
    o.vx = Math.cos(ang) * spinta;
    o.vy = Math.sin(ang) * spinta;
    o.stordito = T_STORDITO;
    o.immune = T_IMMUNE;
    o.scatto = 0; // interrompe lo scatto della vittima

    const rubati = rubaBottino(o, ang, rng);
    if (rubati.length > 0) attaccante.furti += rubati.reduce((s, t) => s + t.valore, 0);
    hits.push({ vittima: o, rubati, angolo: ang });
  }
  return hits;
}

// Controlla se il giocatore raccoglie un tesoro a terra.
export function tentaRaccolta(q, tesoro) {
  if (q.pila.length >= MAX_PEZZI) return false;
  if (!tesoroATerra(tesoro)) return false;
  if (tesoro.bloccoPer > 0 && tesoro.bloccoChi === q.id) return false;
  if (q.stordito > 0) return false;
  if (Math.hypot(q.x - tesoro.x, q.y - tesoro.y) > R_TESORO) return false;
  q.pila.push({ tipo: tesoro.tipo, valore: tesoro.valore, peso: tesoro.peso });
  return true;
}

// Controlla se il giocatore tocca una cassaforte APERTA e deposita l'intera pila.
export function tentaDeposito(q, aperte) {
  if (q.pila.length === 0) return null;
  for (const idx of aperte) {
    const c = CASSEFORTI[idx];
    if (!c) continue;
    if (Math.hypot(q.x - c.x, q.y - c.y) <= R_CASSA) {
      const valore = valorePila(q);
      const pezzi = q.pila.length;
      q.cassaforte += valore;
      q.pila = [];
      q.depositi += 1;
      return { cassaIdx: idx, valore, pezzi };
    }
  }
  return null;
}

// Classifica finale: conta solo il bottino depositato in cassaforte; spareggio con valore in spalla × 0.01.
export function calcolaRisultato(giocatori) {
  const punteggi = {};
  const dettagli = {};
  for (const q of giocatori) {
    const inSpalla = valorePila(q);
    punteggi[q.id] = q.cassaforte + inSpalla * 0.01;
    dettagli[q.id] = `${q.cassaforte} in cassa${inSpalla ? ` (+${inSpalla} in mano)` : ''}`;
  }
  const gruppi = gruppiDaPunteggi(punteggi, true);
  return { gruppi, punteggi, dettagli };
}
