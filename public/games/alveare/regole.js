// Regole pure di Alveare Cadente, senza canvas né rete né `window`.
// Geometria esagonale assiale (q, r) pointy-top con lato LATO_HEX = 1.0.

import { TAU, clamp, seeded } from '../../shared/util.js';

export const DURATA = 65;
export const T_GRAZIA = 1.5;
export const T_CROLLO_FINALE = 40;
export const T_SGRETOLA_BORDO = 48;
export const T_SGRETOLA_INTERNO = 57;

export const LATO_HEX = 1.0;
export const SQRT3 = Math.sqrt(3);

export const T_INCRINA = 1.4;
export const T_URTO_BALZO = 0.75;
export const T_RICRESCITA = 2.5;
export const T_PREAVVISO_RICRESCITA = 0.7;
export const T_CADUTA_HEX = 0.28;
export const RITMO_SGRETOLA = 3; // celle al secondo

export const VEL_CORSA = 4.6;
export const R_GIOC = 0.42;
export const COYOTE_TIME = 0.09;

export const DURATA_BALZO = 0.42;
export const RICARICA_BALZO = 1.7;
export const VEL_BALZO = 7.8;
export const ALTEZZA_BALZO = 1.35;
export const RAGGIO_URTO_BALZO = 1.25;
export const IMPULSO_URTO_BALZO = 3.6;

export const ATTESA_FINE = 0.9;

const DIREZIONI_HEX = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];

// Raggio (in anelli) del favo: 91 celle per 3-8 giocatori, 127 per 9-16.
export const raggioAlveare = (n) => (n <= 8 ? 5 : 6);

export const chiaveHex = (q, r) => `${q === 0 ? 0 : q},${r === 0 ? 0 : r}`;

export const distHex = (q, r) => (Math.abs(q) + Math.abs(q + r) + Math.abs(r)) / 2;

export function hexAPiano(q, r) {
  return {
    x: LATO_HEX * SQRT3 * (q + r / 2),
    y: LATO_HEX * 1.5 * r,
  };
}

// Arrotondamento cubico esatto: garantisce q + r + s = 0.
export function cubeRound(qf, rf) {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);
  const dq = Math.abs(q - qf);
  const dr = Math.abs(r - rf);
  const ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q === 0 ? 0 : q, r: r === 0 ? 0 : r };
}

export function pianoAHex(x, y) {
  const qf = ((SQRT3 / 3) * x - (1 / 3) * y) / LATO_HEX;
  const rf = ((2 / 3) * y) / LATO_HEX;
  return cubeRound(qf, rf);
}

export function viciniHex(q, r) {
  return DIREZIONI_HEX.map(([dq, dr]) => ({ q: q + dq, r: r + dr }));
}

export function mescolaConSeme(arr, caso) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(caso.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Crea l'intera partita (celle, giocatori equidistanti in cerchio, code di sgretolamento).
export function creaPartita(ids, seme = 1) {
  const n = ids.length;
  const R = raggioAlveare(n);
  const caso = seeded(seme);
  const celle = new Map();
  const listaCelle = [];
  const anelloEsterno = [];
  const anelloInterno = [];

  for (let r = -R; r <= R; r++) {
    const q1 = Math.max(-R, -r - R);
    const q2 = Math.min(R, -r + R);
    for (let q = q1; q <= q2; q++) {
      const anello = distHex(q, r);
      const pos = hexAPiano(q, r);
      const cella = {
        q,
        r,
        x: pos.x,
        y: pos.y,
        anello,
        stato: 'intatto',
        timer: 0,
        definitivo: false,
        tCrollo: -1,
      };
      celle.set(chiaveHex(q, r), cella);
      listaCelle.push(cella);
      if (anello === R) anelloEsterno.push(cella);
      else if (anello === R - 1) anelloInterno.push(cella);
    }
  }

  // Ordinate per y crescente (fondo -> fronte) per il painter's algorithm.
  listaCelle.sort((a, b) => a.y - b.y || a.x - b.x);

  // Distribuzione simmetrica in cerchio sui centri degli esagoni distinti più vicini.
  const rSpawn = R * LATO_HEX * SQRT3 * 0.58;
  const usati = new Set();
  const giocatori = ids.map((id, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    const tx = Math.cos(a) * rSpawn;
    const ty = Math.sin(a) * rSpawn;
    let migliore = null;
    let dMin = Infinity;
    for (const c of listaCelle) {
      const k = chiaveHex(c.q, c.r);
      if (usati.has(k)) continue;
      const d = Math.hypot(c.x - tx, c.y - ty);
      if (d < dMin) {
        dMin = d;
        migliore = c;
      }
    }
    usati.add(chiaveHex(migliore.q, migliore.r));
    const dm = Math.hypot(migliore.x, migliore.y) || 1;
    const dirX = -migliore.x / dm;
    const dirY = -migliore.y / dm;
    return {
      id,
      x: migliore.x,
      y: migliore.y,
      z: 0,
      vx: 0,
      vy: 0,
      impX: 0,
      impY: 0,
      jx: 0,
      jy: 0,
      dirX,
      dirY,
      vivo: true,
      fuoriDa: 0,
      inBalzo: false,
      tBalzo: 0,
      balzoDirX: dirX,
      balzoDirY: dirY,
      ricaricaBalzo: 0,
      ordineCaduta: 0,
      tCaduta: null,
    };
  });

  const perId = new Map(giocatori.map((g) => [g.id, g]));

  return {
    seme,
    R,
    t: 0,
    celle,
    listaCelle,
    giocatori,
    perId,
    caduti: 0,
    crolloFinale: false,
    sgretolaAttivo: false,
    sgretolaInternoAttivo: false,
    codaEsterna: mescolaConSeme(anelloEsterno, caso),
    codaInterna: mescolaConSeme(anelloInterno, caso),
    accSgretola: 0,
    fineTra: -1,
    finito: false,
  };
}

// Incrina un esagono: se è già incrinato può solo accorciare il timer residuo.
export function incrinaEsagono(cella, tempoInnesco = T_INCRINA) {
  if (!cella || cella.stato === 'caduto') return false;
  if (cella.stato === 'intatto') {
    cella.stato = 'incrinato';
    cella.timer = tempoInnesco;
    return true;
  }
  cella.timer = Math.min(cella.timer, tempoInnesco);
  return true;
}

export function cellaA(mondo, x, y) {
  const { q, r } = pianoAHex(x, y);
  return mondo.celle.get(chiaveHex(q, r)) || null;
}

// Avvia il tuffo 🚀 BALZO! nella direzione corrente del joystick (o nell'ultima direzione).
export function avviaBalzo(mondo, id) {
  const g = mondo.perId.get(id);
  if (!g || !g.vivo || g.inBalzo || g.z > 0 || g.ricaricaBalzo > 0 || mondo.finito) return false;
  let dx = g.dirX;
  let dy = g.dirY;
  const mj = Math.hypot(g.jx, g.jy);
  if (mj > 0.12) {
    dx = g.jx / mj;
    dy = g.jy / mj;
    g.dirX = dx;
    g.dirY = dy;
  }
  const md = Math.hypot(dx, dy);
  if (md < 1e-6) {
    const dc = Math.hypot(g.x, g.y) || 1;
    dx = -g.x / dc;
    dy = -g.y / dc;
    g.dirX = dx;
    g.dirY = dy;
  } else {
    dx /= md;
    dy /= md;
  }
  g.inBalzo = true;
  g.tBalzo = 0;
  g.balzoDirX = dx;
  g.balzoDirY = dy;
  g.ricaricaBalzo = RICARICA_BALZO;
  g.fuoriDa = 0;
  g.vx = dx * VEL_BALZO;
  g.vy = dy * VEL_BALZO;
  return true;
}

function impostaCaduta(mondo, g, eventi) {
  g.vivo = false;
  g.z = 0;
  g.inBalzo = false;
  g.jx = g.jy = 0;
  g.vx = g.vy = 0;
  g.ordineCaduta = ++mondo.caduti;
  g.tCaduta = mondo.t;
  eventi.push({ tipo: 'caduta', id: g.id, x: g.x, y: g.y, tCaduta: g.tCaduta });
}

function prelevaCellaDaSgretolare(coda) {
  while (coda.length > 0) {
    const c = coda.pop();
    if (c.stato !== 'caduto') return c;
  }
  return null;
}

// Avanza la simulazione di dt secondi e restituisce gli eventi avvenuti per effetti/suoni.
export function aggiornaPartita(mondo, dt) {
  const eventi = [];
  if (mondo.finito) return eventi;

  mondo.t += dt;

  // Attivazione Crollo Finale (da 40 s nessuna ricrescita)
  if (!mondo.crolloFinale && mondo.t >= T_CROLLO_FINALE) {
    mondo.crolloFinale = true;
    for (const c of mondo.listaCelle) {
      if (c.stato === 'caduto') {
        c.definitivo = true;
        c.timer = 0;
      }
    }
    eventi.push({ tipo: 'crollo_finale' });
  }

  // Sgretolamento progressivo anelli esterni
  if (!mondo.sgretolaAttivo && mondo.t >= T_SGRETOLA_BORDO) {
    mondo.sgretolaAttivo = true;
    eventi.push({ tipo: 'sgretola_bordo' });
  }
  if (!mondo.sgretolaInternoAttivo && mondo.t >= T_SGRETOLA_INTERNO) {
    mondo.sgretolaInternoAttivo = true;
  }
  if (mondo.sgretolaAttivo) {
    mondo.accSgretola += dt * RITMO_SGRETOLA;
    while (mondo.accSgretola >= 1) {
      mondo.accSgretola -= 1;
      let cella = prelevaCellaDaSgretolare(mondo.codaEsterna);
      if (!cella && mondo.sgretolaInternoAttivo) cella = prelevaCellaDaSgretolare(mondo.codaInterna);
      if (!cella) break;
      cella.definitivo = true;
      incrinaEsagono(cella, T_INCRINA);
    }
  }

  // Ciclo di vita degli esagoni
  for (const c of mondo.listaCelle) {
    if (c.stato === 'incrinato') {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.stato = 'caduto';
        c.tCrollo = mondo.t;
        if (mondo.t >= T_CROLLO_FINALE || c.definitivo) {
          c.definitivo = true;
          c.timer = 0;
        } else {
          c.timer = T_RICRESCITA;
        }
        eventi.push({ tipo: 'crollo', q: c.q, r: c.r, x: c.x, y: c.y, cella: c });
      }
    } else if (c.stato === 'caduto' && !c.definitivo && mondo.t < T_CROLLO_FINALE) {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.stato = 'intatto';
        c.timer = 0;
        c.tCrollo = -1;
        eventi.push({ tipo: 'ricrescita', q: c.q, r: c.r, x: c.x, y: c.y, cella: c });
      }
    }
  }

  // Aggiornamento movimento giocatori
  const smorzaImp = Math.exp(-7 * dt);
  for (const g of mondo.giocatori) {
    if (!g.vivo) continue;
    g.ricaricaBalzo = Math.max(0, g.ricaricaBalzo - dt);
    g.impX *= smorzaImp;
    g.impY *= smorzaImp;

    if (g.inBalzo) {
      g.tBalzo += dt;
      g.x += g.balzoDirX * VEL_BALZO * dt;
      g.y += g.balzoDirY * VEL_BALZO * dt;
      g.vx = g.balzoDirX * VEL_BALZO;
      g.vy = g.balzoDirY * VEL_BALZO;
      if (g.tBalzo >= DURATA_BALZO) {
        g.inBalzo = false;
        g.tBalzo = 0;
        g.z = 0;
        const { q, r } = pianoAHex(g.x, g.y);
        const cellaAtterr = mondo.celle.get(chiaveHex(q, r));
        if (cellaAtterr && cellaAtterr.stato !== 'caduto') {
          g.fuoriDa = 0;
          incrinaEsagono(cellaAtterr, T_INCRINA);
        }
        // Onda d'urto: incrina i 6 esagoni adiacenti, che cedono prima
        for (const v of viciniHex(q, r)) {
          const vc = mondo.celle.get(chiaveHex(v.q, v.r));
          if (vc && vc.stato !== 'caduto') incrinaEsagono(vc, T_URTO_BALZO);
        }
        // Spinta radiale agli avversari a terra vicini
        for (const o of mondo.giocatori) {
          if (o === g || !o.vivo || o.z > 0) continue;
          const dx = o.x - g.x;
          const dy = o.y - g.y;
          const d = Math.hypot(dx, dy);
          if (d <= RAGGIO_URTO_BALZO) {
            const nx = d > 1e-4 ? dx / d : g.balzoDirX;
            const ny = d > 1e-4 ? dy / d : g.balzoDirY;
            const k = clamp(1 - d / (RAGGIO_URTO_BALZO * 1.35), 0.35, 1);
            o.impX += nx * IMPULSO_URTO_BALZO * k;
            o.impY += ny * IMPULSO_URTO_BALZO * k;
            eventi.push({ tipo: 'spinto', id: o.id, da: g.id });
          }
        }
        eventi.push({ tipo: 'atterraggio', id: g.id, x: g.x, y: g.y, q, r });
      } else {
        const u = g.tBalzo / DURATA_BALZO;
        g.z = 4 * ALTEZZA_BALZO * u * (1 - u);
      }
    } else {
      let jx = g.jx;
      let jy = g.jy;
      const m = Math.hypot(jx, jy);
      if (m > 1) {
        jx /= m;
        jy /= m;
      }
      if (m > 0.12) {
        g.dirX = jx / Math.max(m, 1e-6);
        g.dirY = jy / Math.max(m, 1e-6);
        const dm = Math.hypot(g.dirX, g.dirY) || 1;
        g.dirX /= dm;
        g.dirY /= dm;
      }
      g.vx = jx * VEL_CORSA + g.impX;
      g.vy = jy * VEL_CORSA + g.impY;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
    }
  }

  // Spintarelle elastiche morbide spalla-a-spalla alla stessa quota
  const dMin = R_GIOC * 2;
  for (let i = 0; i < mondo.giocatori.length; i++) {
    const a = mondo.giocatori[i];
    if (!a.vivo) continue;
    for (let j = i + 1; j < mondo.giocatori.length; j++) {
      const b = mondo.giocatori[j];
      if (!b.vivo || Math.abs(a.z - b.z) > 0.55) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= dMin) continue;
      if (d < 1e-4) {
        dx = i % 2 ? 0.01 : -0.01;
        dy = 0.01;
        d = Math.hypot(dx, dy);
      }
      const nx = dx / d;
      const ny = dy / d;
      const sovra = (dMin - d) * 0.5;
      a.x -= nx * sovra;
      a.y -= ny * sovra;
      b.x += nx * sovra;
      b.y += ny * sovra;
      const spinta = Math.min(1.4, (dMin - d) * 4);
      if (!a.inBalzo) {
        a.impX -= nx * spinta * 0.35;
        a.impY -= ny * spinta * 0.35;
      }
      if (!b.inBalzo) {
        b.impX += nx * spinta * 0.35;
        b.impY += ny * spinta * 0.35;
      }
    }
  }

  // Controllo calpestio esagoni e caduta nel miele (con coyote time)
  if (mondo.t >= T_GRAZIA) {
    for (const g of mondo.giocatori) {
      if (!g.vivo || g.inBalzo || g.z > 0) continue;
      const cella = cellaA(mondo, g.x, g.y);
      if (cella && cella.stato !== 'caduto') {
        g.fuoriDa = 0;
        incrinaEsagono(cella, T_INCRINA);
      } else {
        g.fuoriDa += dt;
        if (g.fuoriDa >= COYOTE_TIME) impostaCaduta(mondo, g, eventi);
      }
    }
  }

  // Controllo fine partita
  const vivi = mondo.giocatori.filter((g) => g.vivo).length;
  if (mondo.fineTra < 0) {
    if (mondo.t >= DURATA) {
      mondo.fineTra = 0;
    } else if (vivi <= 1) {
      mondo.fineTra = ATTESA_FINE;
    }
  }
  if (mondo.fineTra >= 0) {
    mondo.fineTra -= dt;
    if (mondo.fineTra <= 0) {
      mondo.finito = true;
      eventi.push({ tipo: 'fine' });
    }
  }

  return eventi;
}

// Classifica finale: prima i sopravvissuti a pari merito, poi i caduti in ordine inverso di caduta.
export function classificaFinale(mondo) {
  const vivi = mondo.giocatori.filter((g) => g.vivo).map((g) => g.id);
  const caduti = mondo.giocatori
    .filter((g) => !g.vivo)
    .sort((a, b) => b.tCaduta - a.tCaduta);

  const gruppi = vivi.length ? [vivi] : [];
  let ultimo = null;
  for (const g of caduti) {
    if (ultimo && Math.abs(ultimo.tCaduta - g.tCaduta) < 1e-6) {
      gruppi[gruppi.length - 1].push(g.id);
    } else {
      gruppi.push([g.id]);
    }
    ultimo = g;
  }

  const dettagli = {};
  for (const g of mondo.giocatori) {
    dettagli[g.id] = g.vivo ? '🏆 Sopravvissuto!' : `🍯 Caduto a ${g.tCaduta.toFixed(1)} s`;
  }
  return { gruppi, dettagli };
}
