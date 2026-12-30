// Regole pure di Piove sul Bagnato: niente canvas, rete né `window`.
// Tutto il caso arriva solo da `seeded(seme)`.

import { TAU, clamp, seeded, fmtNum } from '../../shared/util.js';

export const DURATA = 60;
export const T_DILUVIO = 45;
export const LARG = 44; // piazza, in unità logiche, centrata in (0, 0)
export const ALT = 22;
export const VEL = 9.5; // corsa, u/s
export const R_NUVOLA = 2.6; // raggio della pioggia
export const VEL_NUVOLA = 8.2; // all'inizio dell'inseguimento è più lenta di te…
export const ACC_NUVOLA = 1.1; // …ma accelera (u/s ogni secondo) finché insegue la stessa preda
export const VEL_NUVOLA_MAX = 12.5;
export const PIOGGIA = 2; // litri al secondo
export const T_FULMINE = 5; // ogni nuvola scarica a questo ritmo
export const T_AVVISO = 0.9; // prima lampeggia
export const LITRI_FULMINE = 4;
export const T_STORDITO = 0.7;
export const T_IMMUNE = 1.2; // dopo aver usato lo scambio
export const R_NASO = 2; // chi passa così vicino a una nuvola lontana dalla sua preda se la prende
export const RAGGIO_SCAMBIO = 16;
export const CONO_SCAMBIO = 0.75; // radianti per lato
export const RICARICA_SCAMBIO = 5;
export const T_VOLO = 0.28; // durata del salto di scambio
export const R_SOLE = 2.6;
export const ASCIUGA = 1.6; // litri al secondo, divisi tra chi è al sole

export const numNuvole = (n) => (n <= 3 ? 1 : n <= 7 ? 2 : n <= 11 ? 3 : 4);

// Tutti sullo stesso ovale, a passo uguale, girati verso il centro.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: Math.cos(a) * LARG * 0.36, y: Math.sin(a) * ALT * 0.36, dx: -Math.cos(a), dy: -Math.sin(a) };
  });
}

// La prossima preda: il più asciutto non già inseguito da un'altra nuvola
// (a pari litri il più lontano), mai due volte di fila lo stesso.
export function piuAsciutto(m, nuvola) {
  let scelto = null;
  let voto = Infinity;
  for (const g of m.giocatori) {
    if (m.nuvole.some((q) => q !== nuvola && q.preda === g.id)) continue;
    if (g.id === nuvola.preda) continue;
    const v = g.litri * 100 - Math.hypot(g.x - nuvola.x, g.y - nuvola.y);
    if (v < voto) {
      voto = v;
      scelto = g;
    }
  }
  return scelto || m.giocatori[0];
}

// Con chi ci si scambierebbe adesso: il più in mira dentro al cono, altrimenti il più vicino a portata.
export function bersaglioScambio(m, id) {
  const g = m.giocatori.find((q) => q.id === id);
  let inMira = null;
  let voto = Infinity;
  let vicino = null;
  let dVicino = Infinity;
  for (const q of m.giocatori) {
    if (q === g || q.volo > 0) continue;
    const dx = q.x - g.x;
    const dy = q.y - g.y;
    const d = Math.hypot(dx, dy) || 0.001;
    if (d > RAGGIO_SCAMBIO) continue;
    if (d < dVicino) {
      dVicino = d;
      vicino = q;
    }
    const ang = Math.acos(clamp((dx * g.dx + dy * g.dy) / d, -1, 1));
    if (ang > CONO_SCAMBIO) continue;
    if (d + ang * 8 < voto) {
      voto = d + ang * 8;
      inMira = q;
    }
  }
  return inMira || vicino;
}

// Scambio di posto: chi lo usa si libera della nuvola e la lascia all'altro.
export function scambia(m, id) {
  const g = m.giocatori.find((q) => q.id === id);
  if (!g || g.ricarica > 0 || g.stordito > 0 || g.volo > 0) return null;
  const v = bersaglioScambio(m, id);
  if (!v) return null;
  for (const [a, b] of [[g, v], [v, g]]) {
    a.daX = a.x; // punto di partenza del salto, serve solo al disegno
    a.daY = a.y;
    a.aX = b.x;
    a.aY = b.y;
  }
  for (const q of [g, v]) {
    q.x = q.aX;
    q.y = q.aY;
    q.volo = T_VOLO;
  }
  g.immune = T_IMMUNE;
  g.ricarica = RICARICA_SCAMBIO;
  g.scambi++;
  v.ricarica = Math.max(v.ricarica, 1); // non può restituirla al volo
  const passate = [];
  for (const c of m.nuvole) {
    if (c.preda !== id || m.nuvole.some((q) => q !== c && q.preda === v.id)) continue;
    c.preda = v.id;
    c.vel = VEL_NUVOLA;
    passate.push(c.k);
  }
  return { tipo: 'scambio', da: id, a: v.id, passate };
}

export function raggioNuvola(mondo) {
  return mondo.t >= T_DILUVIO || mondo.diluvio ? R_NUVOLA * 1.25 : R_NUVOLA;
}

export function creaMondo(ids, seme = 1) {
  const n = ids.length;
  const caso = seeded(seme);
  const pos = partenze(n);

  const giocatori = ids.map((id, i) => ({
    id,
    x: pos[i].x,
    y: pos[i].y,
    dx: pos[i].dx,
    dy: pos[i].dy,
    daX: pos[i].x,
    daY: pos[i].y,
    aX: pos[i].x,
    aY: pos[i].y,
    jx: 0,
    jy: 0,
    litri: 0,
    ricarica: 0,
    stordito: 0,
    immune: 0,
    volo: 0,
    fulmini: 0,
    scambi: 0,
  }));

  const kTot = numNuvole(n);
  const ang0 = caso.range(0, TAU);
  const r0 = kTot === 1 ? 0.5 : 2.6;
  const nuvole = Array.from({ length: kTot }, (_, k) => {
    const a = ang0 + (k * TAU) / kTot;
    return {
      k,
      x: Math.cos(a) * r0,
      y: Math.sin(a) * r0,
      vx: 0,
      vy: 0,
      preda: null,
      vel: VEL_NUVOLA,
      carica: (k * T_FULMINE) / kTot,
    };
  });

  const sole = {
    x: caso.range(-LARG * 0.34, LARG * 0.34),
    y: caso.range(-ALT * 0.32, ALT * 0.32),
    mx: caso.range(-LARG * 0.34, LARG * 0.34),
    my: caso.range(-ALT * 0.32, ALT * 0.32),
    t: caso.range(3, 5),
  };

  return { t: 0, n, caso, diluvio: false, giocatori, nuvole, sole };
}

export function passo(mondo, dt) {
  const eventi = [];
  const LIM_X = LARG / 2 - 0.6;
  const LIM_Y = ALT / 2 - 0.6;

  mondo.t += dt;

  // Diluvio negli ultimi 15 secondi (emesso una sola volta).
  if (!mondo.diluvio && mondo.t >= T_DILUVIO) {
    mondo.diluvio = true;
    eventi.push({ tipo: 'diluvio' });
  }

  const rNuv = raggioNuvola(mondo);
  const tassoPioggia = mondo.diluvio ? PIOGGIA * 1.4 : PIOGGIA;
  const multVel = mondo.diluvio ? 1.1 : 1;

  // Timer e movimento dei giocatori.
  for (const g of mondo.giocatori) {
    g.ricarica = Math.max(0, g.ricarica - dt);
    g.stordito = Math.max(0, g.stordito - dt);
    g.immune = Math.max(0, g.immune - dt);
    g.volo = Math.max(0, g.volo - dt);

    if (g.stordito > 0 || g.volo > 0) continue;
    let jx = g.jx;
    let jy = g.jy;
    const mag = Math.hypot(jx, jy);
    if (mag > 1) {
      jx /= mag;
      jy /= mag;
    }
    const mEff = Math.min(mag, 1);
    if (mEff > 0.05) {
      g.x = clamp(g.x + jx * VEL * dt, -LIM_X, LIM_X);
      g.y = clamp(g.y + jy * VEL * dt, -LIM_Y, LIM_Y);
      g.dx = jx / mEff;
      g.dy = jy / mEff;
    }
  }

  // Nuvole: preda iniziale, passaggio "sotto il naso" e inseguimento con inerzia.
  for (const c of mondo.nuvole) {
    if (!c.preda) {
      const p = piuAsciutto(mondo, c);
      c.preda = p.id;
      c.vel = VEL_NUVOLA;
      eventi.push({ tipo: 'preda', nuvola: c.k, id: p.id });
    }

    let preda = mondo.giocatori.find((q) => q.id === c.preda);
    if (!preda) {
      preda = piuAsciutto(mondo, c);
      c.preda = preda.id;
      c.vel = VEL_NUVOLA;
      eventi.push({ tipo: 'preda', nuvola: c.k, id: preda.id });
    }

    let dx = preda.x - c.x;
    let dy = preda.y - c.y;
    let d = Math.hypot(dx, dy);

    // "Sotto il naso": se la preda è lontana, chi passa troppo vicino alla nuvola se la prende.
    if (d > 2 * R_NASO) {
      let vicino = null;
      let dMin = R_NASO;
      for (const g of mondo.giocatori) {
        if (g.id === c.preda || g.immune > 0 || g.volo > 0) continue;
        if (mondo.nuvole.some((q) => q !== c && q.preda === g.id)) continue;
        const dg = Math.hypot(g.x - c.x, g.y - c.y);
        if (dg < dMin) {
          dMin = dg;
          vicino = g;
        }
      }
      if (vicino) {
        c.preda = vicino.id;
        c.vel = VEL_NUVOLA;
        eventi.push({ tipo: 'preda', nuvola: c.k, id: vicino.id });
        preda = vicino;
        dx = preda.x - c.x;
        dy = preda.y - c.y;
        d = Math.hypot(dx, dy);
      }
    }

    // Inseguimento con accelerazione e inerzia.
    c.vel = Math.min(VEL_NUVOLA_MAX, c.vel + ACC_NUVOLA * dt);
    const vMeta = Math.min(c.vel * multVel, d * 5);
    const metaVx = d > 1e-4 ? (dx / d) * vMeta : 0;
    const metaVy = d > 1e-4 ? (dy / d) * vMeta : 0;
    const k = Math.min(1, dt * 3.2);
    c.vx += (metaVx - c.vx) * k;
    c.vy += (metaVy - c.vy) * k;
    c.x = clamp(c.x + c.vx * dt, -LIM_X, LIM_X);
    c.y = clamp(c.y + c.vy * dt, -LIM_Y, LIM_Y);
  }

  // Repulsione tra nuvole che si sovrappongono.
  const dMinNuv = rNuv * 1.75;
  for (let i = 0; i < mondo.nuvole.length; i++) {
    const a = mondo.nuvole[i];
    for (let j = i + 1; j < mondo.nuvole.length; j++) {
      const b = mondo.nuvole[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= dMinNuv) continue;
      if (d < 1e-4) {
        dx = 0.01;
        dy = 0;
        d = 0.01;
      }
      const nx = dx / d;
      const ny = dy / d;
      const spinta = (dMinNuv - d) * 0.5;
      a.x = clamp(a.x - nx * spinta, -LIM_X, LIM_X);
      a.y = clamp(a.y - ny * spinta, -LIM_Y, LIM_Y);
      b.x = clamp(b.x + nx * spinta, -LIM_X, LIM_X);
      b.y = clamp(b.y + ny * spinta, -LIM_Y, LIM_Y);
    }
  }

  // Pioggia e fulmini.
  for (const c of mondo.nuvole) {
    for (const g of mondo.giocatori) {
      if (g.volo > 0) continue;
      if (Math.hypot(g.x - c.x, g.y - c.y) <= rNuv) {
        g.litri += tassoPioggia * dt;
      }
    }

    c.carica += dt;
    if (c.carica >= T_FULMINE) {
      c.carica = 0;
      const ids = [];
      for (const g of mondo.giocatori) {
        if (g.immune > 0 || g.volo > 0) continue;
        if (Math.hypot(g.x - c.x, g.y - c.y) <= rNuv) {
          g.litri += LITRI_FULMINE;
          g.stordito = T_STORDITO;
          g.fulmini++;
          ids.push(g.id);
        }
      }
      eventi.push({ tipo: 'fulmine', nuvola: c.k, x: c.x, y: c.y, ids });

      const nuova = piuAsciutto(mondo, c);
      c.preda = nuova.id;
      c.vel = VEL_NUVOLA;
      eventi.push({ tipo: 'preda', nuvola: c.k, id: nuova.id });
    }
  }

  // Raggio di sole: si sposta a 2.6 u/s e asciuga dividendo i litri tra chi c'è sotto.
  const s = mondo.sole;
  s.t -= dt;
  if (s.t <= 0) {
    s.mx = mondo.caso.range(-LARG * 0.34, LARG * 0.34);
    s.my = mondo.caso.range(-ALT * 0.32, ALT * 0.32);
    s.t = mondo.caso.range(3, 5);
  }
  const sdx = s.mx - s.x;
  const sdy = s.my - s.y;
  const sd = Math.hypot(sdx, sdy);
  if (sd > 0.05) {
    const step = Math.min(sd, 2.6 * dt);
    s.x += (sdx / sd) * step;
    s.y += (sdy / sd) * step;
  }

  const alSole = mondo.giocatori.filter((g) => g.volo <= 0 && Math.hypot(g.x - s.x, g.y - s.y) <= R_SOLE);
  if (alSole.length > 0) {
    const asciugaOgnuno = (ASCIUGA / alSole.length) * dt;
    for (const g of alSole) {
      g.litri = Math.max(0, g.litri - asciugaOgnuno);
    }
  }

  return eventi;
}

export function classifica(mondo) {
  const punteggi = {};
  const dettagli = {};
  for (const g of mondo.giocatori) {
    const l = Math.round(g.litri * 10) / 10;
    punteggi[g.id] = l;
    dettagli[g.id] = `${fmtNum(l, 1)} litri · ${g.fulmini === 1 ? '1 fulmine' : `${g.fulmini} fulmini`}`;
  }
  return { punteggi, alto: false, dettagli };
}
