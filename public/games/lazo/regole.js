// Regole pure di Lazo al Volo, senza canvas né rete né `window`.
// Il caso arriva solo da seeded(seme). Prato rettangolare LARG × ALT centrato in (0, 0).

import { TAU, clamp, seeded } from '../../shared/util.js';

export const DURATA = 60;
export const T_TRANSUMANZA = 45; // da qui punti doppi e più pecore
export const LARG = 44; // prato, in unità logiche, centrato in (0, 0)
export const ALT = 22;
export const MEZZA_LARG = LARG / 2;
export const MEZZA_ALT = ALT / 2;
export const MARGINE = 0.6;
export const VEL = 9.5; // corsa, u/s
export const CORDA_MAX = 18; // la corda è lunga al massimo così: poi la coda ti segue
export const CORDA_MIN = 6; // sotto non si può tirare
export const PASSO_CORDA = 0.4; // un punto della corda ogni tanto spazio
export const RICARICA_TIRO = 0.7;
export const T_KO_CAPRONE = 1.1;
export const T_LEGATO = 0.9;
export const T_IMMUNE = 4; // dopo essere stato slegato
export const R_FUGA = 2.3; // le pecore scappano da chi arriva così vicino
export const VEL_FUGA = 4.6;

export const numPecore = (n) => Math.min(42, 12 + 2 * n);
export const numCaproni = (n) => (n <= 6 ? 1 : n <= 11 ? 2 : 3);
export const numGreggi = (n) => clamp(Math.round(n / 2) + 1, 3, 8);
// 1, 3, 6, 10, 15 e poi +3 per ogni pecora in più
export const puntiPecore = (k) => (k <= 5 ? (k * (k + 1)) / 2 : 15 + (k - 5) * 3);
export const obiettivoPecore = (n, t = 0) => numPecore(n) + (t >= T_TRANSUMANZA ? Math.round(n * 0.75) + 6 : 0);

// Tutti sullo stesso ovale, a passo uguale, girati verso il centro.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: Math.cos(a) * LARG * 0.4, y: Math.sin(a) * ALT * 0.36, dx: -Math.cos(a), dy: -Math.sin(a) };
  });
}

// La corda ricorda dove è passato il giocatore: g.corda = [[x, y], …], g.lunga = lunghezza totale.
export function stendiCorda(g) {
  const u = g.corda[g.corda.length - 1];
  if (!u) {
    g.corda.push([g.x, g.y]);
    return;
  }
  const d = Math.hypot(g.x - u[0], g.y - u[1]);
  if (d < PASSO_CORDA) return;
  g.corda.push([g.x, g.y]);
  g.lunga += d;
  while (g.lunga > CORDA_MAX && g.corda.length > 2) {
    const [a, b] = g.corda;
    g.lunga -= Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.corda.shift();
  }
}

// Vero se (x, y) è dentro il cappio. Conta gli avvolgimenti, quindi va bene anche se la corda
// si incrocia da sola o gira in senso orario (è la stessa regola "nonzero" di g.fill()).
export function dentroPoligono(poli, x, y) {
  let giri = 0;
  for (let i = 0; i < poli.length; i++) {
    const [x1, y1] = poli[i];
    const [x2, y2] = poli[(i + 1) % poli.length];
    const lato = (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1);
    if (y1 <= y) {
      if (y2 > y && lato > 0) giri++;
    } else if (y2 <= y && lato < 0) giri--;
  }
  return giri !== 0;
}

const VEL_PECORA = 1.5;
const VEL_CAPRONE = 2.2;
const INTERVALLO_RIMPIAZZO = 0.12;
const DIST_MIN_PARTENZA = 3;

function nuovoCentroGregge(caso) {
  return {
    x: caso.range(-LARG * 0.36, LARG * 0.36),
    y: caso.range(-ALT * 0.34, ALT * 0.34),
    tCambio: caso.range(4, 8),
  };
}

function puntoLontanoPartenze(caso, posti) {
  for (let i = 0; i < 80; i++) {
    const x = caso.range(-MEZZA_LARG + 1.4, MEZZA_LARG - 1.4);
    const y = caso.range(-MEZZA_ALT + 1.4, MEZZA_ALT - 1.4);
    let vicino = false;
    for (const p of posti) {
      if (Math.hypot(x - p.x, y - p.y) < DIST_MIN_PARTENZA) {
        vicino = true;
        break;
      }
    }
    if (!vicino) return { x, y };
  }
  return { x: 0, y: 0 };
}

function creaAnimale(mondo, tipo, x, y, gregge) {
  const caso = mondo.caso;
  const id = mondo.prossimoIdPecora++;
  if (tipo === 'caprone') {
    const a = caso.range(0, TAU);
    return {
      id,
      tipo: 'caprone',
      x,
      y,
      vx: 0,
      vy: 0,
      gregge: -1,
      tMeta: caso.range(1.2, 3.0),
      mx: Math.cos(a) * VEL_CAPRONE,
      my: Math.sin(a) * VEL_CAPRONE,
    };
  }
  return {
    id,
    tipo,
    x,
    y,
    vx: 0,
    vy: 0,
    gregge,
    tMeta: caso.range(0.1, 1.5),
    mx: 0,
    my: 0,
  };
}

function generaDaCancello(mondo) {
  const caso = mondo.caso;
  const lato = caso.int(0, 3); // 0: nord, 1: sud, 2: ovest, 3: est
  const tipo = caso.next() < 0.08 ? 'oro' : 'bianca';
  const gregge = caso.int(0, mondo.greggi.length - 1);
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  if (lato === 0) {
    x = caso.range(-1.2, 1.2);
    y = -MEZZA_ALT + MARGINE;
    vy = 2.6;
  } else if (lato === 1) {
    x = caso.range(-1.2, 1.2);
    y = MEZZA_ALT - MARGINE;
    vy = -2.6;
  } else if (lato === 2) {
    x = -MEZZA_LARG + MARGINE;
    y = caso.range(-1.2, 1.2);
    vx = 2.6;
  } else {
    x = MEZZA_LARG - MARGINE;
    y = caso.range(-1.2, 1.2);
    vx = -2.6;
  }
  const s = creaAnimale(mondo, tipo, x, y, gregge);
  s.vx = vx;
  s.vy = vy;
  s.mx = vx * 0.6;
  s.my = vy * 0.6;
  s.tMeta = caso.range(0.6, 1.3);
  return s;
}

export function creaMondo(ids, seme = 1) {
  const n = ids.length;
  const caso = seeded(seme);
  const posti = partenze(n);

  const giocatori = ids.map((id, i) => ({
    id,
    x: posti[i].x,
    y: posti[i].y,
    dx: posti[i].dx,
    dy: posti[i].dy,
    jx: 0,
    jy: 0,
    corda: [],
    lunga: 0,
    ricarica: 0,
    ko: 0,
    legato: 0,
    immune: 0,
    punti: 0,
    migliore: 0,
    legatoDa: null,
  }));

  const perId = new Map(giocatori.map((g) => [g.id, g]));
  const greggi = Array.from({ length: numGreggi(n) }, () => nuovoCentroGregge(caso));

  const mondo = {
    t: 0,
    n,
    caso,
    giocatori,
    perId,
    pecore: [],
    greggi,
    prossimoIdPecora: 1,
    tRimpiazzo: INTERVALLO_RIMPIAZZO,
    transumanza: false,
  };

  const totPecore = numPecore(n);
  for (let i = 0; i < totPecore; i++) {
    const pos = puntoLontanoPartenze(caso, posti);
    const tipo = caso.next() < 0.08 ? 'oro' : 'bianca';
    mondo.pecore.push(creaAnimale(mondo, tipo, pos.x, pos.y, i % greggi.length));
  }

  const totCaproni = numCaproni(n);
  for (let i = 0; i < totCaproni; i++) {
    const pos = puntoLontanoPartenze(caso, posti);
    mondo.pecore.push(creaAnimale(mondo, 'caprone', pos.x, pos.y, -1));
  }

  return mondo;
}

export function passo(mondo, dt) {
  const eventi = [];
  const caso = mondo.caso;
  const limX = MEZZA_LARG - MARGINE;
  const limY = MEZZA_ALT - MARGINE;

  mondo.t += dt;

  if (!mondo.transumanza && mondo.t >= T_TRANSUMANZA) {
    mondo.transumanza = true;
    eventi.push({ tipo: 'transumanza' });
  }

  // Aggiornamento giocatori
  for (const g of mondo.giocatori) {
    g.ricarica = Math.max(0, g.ricarica - dt);
    g.ko = Math.max(0, g.ko - dt);
    if (g.legato > 0) {
      g.legato = Math.max(0, g.legato - dt);
      if (g.legato <= 0) g.legatoDa = null;
    }
    g.immune = Math.max(0, g.immune - dt);

    if (g.ko > 0 || g.legato > 0) continue;

    let jx = g.jx;
    let jy = g.jy;
    const mag = Math.hypot(jx, jy);
    if (mag > 1) {
      jx /= mag;
      jy /= mag;
    }
    if (mag > 0.05) {
      const mNorm = Math.max(mag, 1e-6);
      g.dx = jx / mNorm;
      g.dy = jy / mNorm;
    }

    g.x = clamp(g.x + jx * VEL * dt, -limX, limX);
    g.y = clamp(g.y + jy * VEL * dt, -limY, limY);
    stendiCorda(g);
  }

  // Spostamento periodico dei centri dei greggi
  for (const gr of mondo.greggi) {
    gr.tCambio -= dt;
    if (gr.tCambio <= 0) {
      const nuovo = nuovoCentroGregge(caso);
      gr.x = nuovo.x;
      gr.y = nuovo.y;
      gr.tCambio = nuovo.tCambio;
    }
  }

  // Repulsione tra pecore a distanza < 1 u
  const nPec = mondo.pecore.length;
  const sepX = new Float32Array(nPec);
  const sepY = new Float32Array(nPec);
  for (let i = 0; i < nPec; i++) {
    const a = mondo.pecore[i];
    for (let j = i + 1; j < nPec; j++) {
      const b = mondo.pecore[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= 1) continue;
      if (d < 1e-4) {
        dx = i % 2 === 0 ? 1 : -1;
        dy = 0;
        d = 1;
      }
      const forza = (1 - d) * 3.5;
      const nx = dx / d;
      const ny = dy / d;
      if (a.tipo !== 'caprone') {
        sepX[i] -= nx * forza;
        sepY[i] -= ny * forza;
      }
      if (b.tipo !== 'caprone') {
        sepX[j] += nx * forza;
        sepY[j] += ny * forza;
      }
    }
  }

  const liscia = Math.min(1, dt * 6);

  // Movimento pecore e caproni
  for (let i = 0; i < nPec; i++) {
    const s = mondo.pecore[i];
    s.tMeta -= dt;

    if (s.tipo === 'caprone') {
      if (s.tMeta <= 0) {
        const a = caso.range(0, TAU);
        s.mx = Math.cos(a) * VEL_CAPRONE;
        s.my = Math.sin(a) * VEL_CAPRONE;
        s.tMeta = caso.range(1.4, 3.2);
      }
      s.vx += (s.mx - s.vx) * liscia;
      s.vy += (s.my - s.vy) * liscia;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -limX) {
        s.x = -limX;
        s.vx = Math.abs(s.vx);
        s.mx = Math.abs(s.mx);
      } else if (s.x > limX) {
        s.x = limX;
        s.vx = -Math.abs(s.vx);
        s.mx = -Math.abs(s.mx);
      }
      if (s.y < -limY) {
        s.y = -limY;
        s.vy = Math.abs(s.vy);
        s.my = Math.abs(s.my);
      } else if (s.y > limY) {
        s.y = limY;
        s.vy = -Math.abs(s.vy);
        s.my = -Math.abs(s.my);
      }
      continue;
    }

    // Pecora bianca o d'oro
    if (s.tMeta <= 0) {
      s.tMeta = caso.range(0.8, 2.4);
      if (caso.next() < 0.35) {
        s.mx = 0;
        s.my = 0;
      } else {
        const gr = mondo.greggi[s.gregge] || mondo.greggi[0];
        let gx = gr.x - s.x;
        let gy = gr.y - s.y;
        const dg = Math.hypot(gx, gy);
        if (dg > 1e-4) {
          gx /= dg;
          gy /= dg;
        } else {
          gx = 0;
          gy = 0;
        }
        const a = caso.range(0, TAU);
        let dx = gx * 0.6 + Math.cos(a) * 0.4;
        let dy = gy * 0.6 + Math.sin(a) * 0.4;
        const md = Math.hypot(dx, dy) || 1;
        s.mx = (dx / md) * VEL_PECORA;
        s.my = (dy / md) * VEL_PECORA;
      }
    }

    // Fuga dai giocatori vicini
    let fugaX = 0;
    let fugaY = 0;
    for (const g of mondo.giocatori) {
      const dx = s.x - g.x;
      const dy = s.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < R_FUGA) {
        const forza = (1 - d / R_FUGA) * 7;
        if (d > 1e-4) {
          fugaX += (dx / d) * forza;
          fugaY += (dy / d) * forza;
        } else {
          const ang = (s.id * 2.39996) % TAU;
          fugaX += Math.cos(ang) * forza;
          fugaY += Math.sin(ang) * forza;
        }
      }
    }
    const modFuga = Math.hypot(fugaX, fugaY);
    if (modFuga > VEL_FUGA) {
      fugaX = (fugaX / modFuga) * VEL_FUGA;
      fugaY = (fugaY / modFuga) * VEL_FUGA;
    }

    let tx = s.mx + fugaX + sepX[i];
    let ty = s.my + fugaY + sepY[i];
    const modT = Math.hypot(tx, ty);
    if (modT > VEL_FUGA) {
      tx = (tx / modT) * VEL_FUGA;
      ty = (ty / modT) * VEL_FUGA;
    }

    s.vx += (tx - s.vx) * liscia;
    s.vy += (ty - s.vy) * liscia;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    if (s.x < -limX) {
      s.x = -limX;
      if (s.vx < 0) s.vx = 0;
    } else if (s.x > limX) {
      s.x = limX;
      if (s.vx > 0) s.vx = 0;
    }
    if (s.y < -limY) {
      s.y = -limY;
      if (s.vy < 0) s.vy = 0;
    } else if (s.y > limY) {
      s.y = limY;
      if (s.vy > 0) s.vy = 0;
    }
  }

  // Rimpiazzi dai 4 cancelli
  let nonNere = 0;
  for (const s of mondo.pecore) if (s.tipo !== 'caprone') nonNere++;
  const ob = obiettivoPecore(mondo.n, mondo.t);
  if (nonNere < ob) {
    mondo.tRimpiazzo -= dt;
    while (mondo.tRimpiazzo <= 0 && nonNere < ob) {
      mondo.tRimpiazzo += INTERVALLO_RIMPIAZZO;
      mondo.pecore.push(generaDaCancello(mondo));
      nonNere++;
    }
  } else {
    mondo.tRimpiazzo = INTERVALLO_RIMPIAZZO;
  }

  return eventi;
}

export function tira(mondo, id) {
  const g = mondo.perId.get(id);
  if (!g || g.ko > 0 || g.legato > 0 || g.ricarica > 0 || g.lunga < CORDA_MIN) return null;

  const poli = [...g.corda, [g.x, g.y]];
  g.corda = [];
  g.lunga = 0;
  g.ricarica = RICARICA_TIRO;

  // Se nel cappio c'è almeno un caprone nero, la corda si spezza e non si prende niente.
  for (const s of mondo.pecore) {
    if (s.tipo === 'caprone' && dentroPoligono(poli, s.x, s.y)) {
      g.ko = T_KO_CAPRONE;
      return { tipo: 'caprone', id, poli, x: g.x, y: g.y, caproneX: s.x, caproneY: s.y };
    }
  }

  // Cattura tutte le pecore bianche e d'oro dentro il cappio.
  const prese = [];
  const rimaste = [];
  let oro = 0;
  for (const s of mondo.pecore) {
    if (s.tipo !== 'caprone' && dentroPoligono(poli, s.x, s.y)) {
      prese.push(s);
      if (s.tipo === 'oro') oro++;
    } else {
      rimaste.push(s);
    }
  }
  mondo.pecore = rimaste;

  const k = prese.length;
  const molt = mondo.t >= T_TRANSUMANZA ? 2 : 1;
  const puntiPec = k > 0 ? (puntiPecore(k) + 3 * oro) * molt : 0;
  if (k > g.migliore) g.migliore = k;

  // Cattura gli altri giocatori non immuni e non già legati (punti mai raddoppiati).
  const legati = [];
  let puntiLegati = 0;
  for (const o of mondo.giocatori) {
    if (o.id === g.id || o.immune > 0 || o.legato > 0) continue;
    if (dentroPoligono(poli, o.x, o.y)) {
      o.legato = T_LEGATO;
      o.immune = T_LEGATO + T_IMMUNE;
      o.legatoDa = g.id;
      o.corda = [];
      o.lunga = 0;
      const persi = Math.min(2, o.punti);
      o.punti -= persi;
      puntiLegati += Math.max(1, persi);
      legati.push(o.id);
    }
  }

  const punti = puntiPec + puntiLegati;
  g.punti += punti;

  return {
    tipo: 'presa',
    id,
    poli,
    pecore: prese.map((s) => ({ x: s.x, y: s.y, tipo: s.tipo })),
    legati,
    k,
    punti,
  };
}

export function classifica(mondo) {
  const punteggi = {};
  const dettagli = {};
  for (const g of mondo.giocatori) {
    punteggi[g.id] = g.punti + Math.min(g.migliore, 99) * 0.01;
    dettagli[g.id] = `${g.punti} pt · presa migliore ${g.migliore} 🐑`;
  }
  return { punteggi, dettagli };
}
