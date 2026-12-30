// Tutto di Traverso: regole pure (pista, fisica dei kart, derapata, Mini-Turbo, classifica).
// Niente canvas e niente rete: è la parte che si prova in test/derapata.test.mjs.
// Coordinate dello schermo virtuale (1920x1080, y verso il basso), angoli in radianti:
// girare a sinistra fa diminuire l'angolo, a destra lo fa crescere.

import { clamp, angDiff, seeded, fmtNum } from '../../shared/util.js';

export const N_CAMPIONI = 360;
export const MEZZA_PISTA = 96;
export const R_KART = 19;
export const LIMITE = MEZZA_PISTA - R_KART; // distanza massima dal centro della pista
export const GIRI_TOT = 3;
export const DURATA_MAX = 75;
export const T_CHIUSURA = 12;
export const T_FANTASMA = 2;

export const VEL_BASE = 295;
export const STERZO_NORM = 2.45;
export const STERZO_DRIFT = 2.85;
export const ANG_DRIFT = 0.46; // quanto si intraversa la carrozzeria
export const T_BLU = 0.5;
export const T_ORO = 1.15;
export const MEMORIA_CURVA = 0.18; // per quanto ci si ricorda la curva a pedali alzati
export const TURBO = {
  1: { mult: 1.34, durata: 0.95 }, // scintille blu
  2: { mult: 1.54, durata: 1.45 }, // scintille oro
  pedana: { mult: 1.42, durata: 0.85 },
};
export const T_TESTACODA = 0.7;
export const R_PEDANA = 34;
export const R_OLIO = 30;
export const R_STELLA = 30;
export const T_STELLA = 5; // dopo quanto ricompare una stella presa

const SCIVOLATA = 0.18; // scivolata laterale in derapata (frazione della velocità)
const FRENO = 0.55;
const MURO = 0.58;
const PASSO_FILA = 52;

// ---------------------------------------------------------------------------
// Pista a "biscotto": rettilineo del traguardo in basso verso destra, salita con una
// parabolica a sinistra, discesa nella chicane centrale (l'unica curva a destra) e
// tornante a sinistra che riporta sul rettilineo. Le curve strette hanno raggio ~120-200:
// una derapata piena (raggio ~97) ci sta dentro, tagliando verso l'interno.

export const PUNTI = [
  [960, 915],
  [1494, 825],
  [1369, 260],
  [1129, 271],
  [1076, 582],
  [960, 659],
  [844, 582],
  [791, 271],
  [551, 260],
  [426, 825],
];

function catmull(a, b, c, d, t) {
  const f = (p, q, r, s) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  return [f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])];
}

export function creaPista(punti = PUNTI) {
  const m = punti.length;
  const fitti = [];
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < 80; k++) fitti.push(catmull(punti[(i + m - 1) % m], punti[i], punti[(i + 1) % m], punti[(i + 2) % m], k / 80));
  }
  fitti.push(fitti[0]);
  const cum = [0];
  for (let i = 1; i < fitti.length; i++) cum.push(cum[i - 1] + Math.hypot(fitti[i][0] - fitti[i - 1][0], fitti[i][1] - fitti[i - 1][1]));
  const L = cum[cum.length - 1];
  // ricampiona a passo costante
  const c = [];
  for (let i = 0, j = 0; i < N_CAMPIONI; i++) {
    const s = (i * L) / N_CAMPIONI;
    while (cum[j + 1] < s) j++;
    const k = (s - cum[j]) / (cum[j + 1] - cum[j]);
    c.push({ x: fitti[j][0] + (fitti[j + 1][0] - fitti[j][0]) * k, y: fitti[j][1] + (fitti[j + 1][1] - fitti[j][1]) * k, s });
  }
  // tangente (verso di marcia) e normale (verso l'interno del circuito)
  c.forEach((p, i) => {
    const a = c[(i + N_CAMPIONI - 1) % N_CAMPIONI];
    const b = c[(i + 1) % N_CAMPIONI];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    p.tx = (b.x - a.x) / d;
    p.ty = (b.y - a.y) / d;
    p.nx = p.ty;
    p.ny = -p.tx;
  });
  // curvatura con segno: negativa a sinistra, positiva a destra
  c.forEach((p, i) => {
    const a = c[(i + N_CAMPIONI - 3) % N_CAMPIONI];
    const b = c[(i + 3) % N_CAMPIONI];
    p.curva = angDiff(Math.atan2(a.ty, a.tx), Math.atan2(b.ty, b.tx)) / ((6 * L) / N_CAMPIONI);
  });
  return { campioni: c, L, passo: L / N_CAMPIONI };
}

const modulo = (v, m) => ((v % m) + m) % m;

// Punto della pista all'ascissa s, spostato di d verso l'interno.
export function puntoPista(pista, s, d = 0) {
  const f = modulo(s, pista.L) / pista.passo;
  const i = Math.floor(f) % N_CAMPIONI;
  const k = f - Math.floor(f);
  const a = pista.campioni[i];
  const b = pista.campioni[(i + 1) % N_CAMPIONI];
  const tx = a.tx + (b.tx - a.tx) * k;
  const ty = a.ty + (b.ty - a.ty) * k;
  const m = Math.hypot(tx, ty);
  const nx = ty / m;
  const ny = -tx / m;
  return { x: a.x + (b.x - a.x) * k + nx * d, y: a.y + (b.y - a.y) * k + ny * d, tx: tx / m, ty: ty / m, nx, ny, curva: a.curva, i };
}

// Dove si trova (x, y) rispetto alla pista. Con l'indice dell'ultima volta guarda solo
// lì attorno (costo fisso); senza, cerca su tutto il circuito.
export function proiettaSuPista(pista, x, y, indice = null) {
  const c = pista.campioni;
  let migliore = 0;
  let dm = Infinity;
  const prova = (i) => {
    const q = (c[i].x - x) ** 2 + (c[i].y - y) ** 2;
    if (q < dm) {
      dm = q;
      migliore = i;
    }
  };
  if (indice == null) for (let i = 0; i < N_CAMPIONI; i++) prova(i);
  else for (let k = -8; k <= 8; k++) prova((indice + k + N_CAMPIONI) % N_CAMPIONI);
  // affina sui due segmenti attorno al campione più vicino
  let ris = null;
  for (const i of [(migliore + N_CAMPIONI - 1) % N_CAMPIONI, migliore]) {
    const a = c[i];
    const b = c[(i + 1) % N_CAMPIONI];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const k = clamp(((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey), 0, 1);
    const q = Math.hypot(a.x + ex * k - x, a.y + ey * k - y);
    if (!ris || q < ris.q) ris = { q, s: modulo((i + k) * pista.passo, pista.L) };
  }
  const p = puntoPista(pista, ris.s);
  return { s: ris.s, d: (x - p.x) * p.nx + (y - p.y) * p.ny, nx: p.nx, ny: p.ny, tx: p.tx, ty: p.ty, x: p.x, y: p.y, curva: p.curva, indice: migliore };
}

// ---------------------------------------------------------------------------
// Preparazione della gara

export const numeroFile = (n) => (n <= 5 ? 1 : n <= 11 ? 2 : 3);

// Griglia di partenza attorno a s = 0: [{ s, d }], uno per kart.
export function grigliaPartenza(n) {
  const file = numeroFile(n);
  const posti = [];
  for (let f = 0; f < file; f++) {
    const quanti = Math.floor(n / file) + (f < n % file ? 1 : 0);
    const passo = Math.min(36, (LIMITE * 2) / quanti);
    for (let k = 0; k < quanti; k++) posti.push({ s: ((file - 1) / 2 - f) * PASSO_FILA, d: (k - (quanti - 1) / 2) * passo });
  }
  return posti;
}

// Pedane nei tratti veloci, olio all'esterno delle curve, stelle per l'ultimo giro.
export function creaElementi(pista, seme) {
  const rng = seeded(seme * 97 + 13);
  const { L } = pista;
  const elementi = [];
  const libero = (s, spazio) => elementi.every((e) => Math.abs(modulo(s - e.s + L / 2, L) - L / 2) > spazio);
  const metti = (tipo, quanti, r, spazio, scelta) => {
    const candidati = pista.campioni.filter((c) => c.s > 200 && c.s < L - 200 && scelta(c));
    for (let k = 0; k < quanti; k++) {
      let c = rng.pick(candidati);
      for (let giro = 0; giro < 200 && !libero(c.s, spazio * (1 - giro / 250)); giro++) c = rng.pick(candidati);
      const lato = tipo === 'olio' ? (c.curva < 0 ? -1 : 1) * rng.range(52, 62) : rng.range(-38, 38);
      const p = puntoPista(pista, c.s, lato);
      elementi.push({ tipo, r, s: c.s, d: lato, x: p.x, y: p.y, ang: Math.atan2(p.ty, p.tx), attivo: tipo !== 'stella', torna: 0 });
    }
  };
  const curve = pista.campioni.map((c) => Math.abs(c.curva)).sort((a, b) => a - b);
  const dritto = curve[Math.floor(N_CAMPIONI * 0.4)];
  const stretto = curve[Math.floor(N_CAMPIONI * 0.5)];
  metti('pedana', 4, R_PEDANA, 420, (c) => Math.abs(c.curva) <= dritto);
  metti('olio', 4, R_OLIO, 260, (c) => Math.abs(c.curva) >= stretto);
  metti('stella', 2, R_STELLA, 220, () => true);
  return elementi;
}

export function nuovoKart(id, pista, s, d) {
  const p = puntoPista(pista, s, d);
  const giusto = proiettaSuPista(pista, p.x, p.y);
  return {
    id,
    x: p.x,
    y: p.y,
    ang: Math.atan2(p.ty, p.tx),
    v: 0,
    px: 0, // spinta degli urti
    py: 0,
    sx: false,
    dx: false,
    dirCurva: 0,
    tSenza: 0,
    inDerapata: false,
    versoDerapata: 0,
    tDerapata: 0,
    livelloCarica: 0,
    angDerapata: 0,
    turbo: { t: 0, mult: 1, livello: 0 },
    tTestacoda: 0,
    noOlio: 0,
    tMuro: 0,
    tUrto: 0,
    indice: giusto.indice,
    s: giusto.s,
    d: giusto.d,
    sIniziale: s,
    sAccumulato: s,
    giri: 0,
    giro: 1, // il giro che sta facendo
    tArrivo: null,
    pos: 0,
  };
}

export function nuovoMondo(ids, seme) {
  const pista = creaPista();
  const rng = seeded(seme * 31 + 7);
  const posti = grigliaPartenza(ids.length);
  // chi sta dove lo decide il seme, non l'ordine di ingresso nella festa
  for (let i = posti.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [posti[i], posti[j]] = [posti[j], posti[i]];
  }
  return {
    pista,
    t: 0,
    kart: ids.map((id, i) => nuovoKart(id, pista, posti[i].s, posti[i].d)),
    elementi: creaElementi(pista, seme),
    ultimoGiro: false,
    tPrimo: null,
    finita: false,
  };
}

// ---------------------------------------------------------------------------
// Guida

export function daiTurbo(k, quale) {
  const { mult, durata } = TURBO[quale];
  if (k.turbo.t > 0 && k.turbo.mult > mult) return; // tiene quello più forte
  k.turbo = { t: durata, mult, livello: quale === 'pedana' ? 0 : quale };
}

function spegniDerapata(k) {
  k.inDerapata = false;
  k.tDerapata = 0;
  k.livelloCarica = 0;
}

function pedali(k, dt, eventi) {
  const { sx, dx } = k;
  if (sx !== dx) k.dirCurva = sx ? -1 : 1;
  if (sx || dx) k.tSenza = 0;
  else {
    k.tSenza += dt;
    if (k.tSenza > MEMORIA_CURVA) k.dirCurva = 0;
  }
  if (sx && dx) {
    if (!k.inDerapata && k.dirCurva && k.tMuro <= 0) {
      k.inDerapata = true;
      k.versoDerapata = k.dirCurva;
      k.tDerapata = 0;
      k.livelloCarica = 0;
      eventi.push({ tipo: 'derapa', id: k.id });
    }
  } else if (k.inDerapata) {
    const livello = k.livelloCarica;
    spegniDerapata(k);
    if (livello) {
      daiTurbo(k, livello);
      eventi.push({ tipo: 'turbo', id: k.id, livello });
    } else eventi.push({ tipo: 'scarico', id: k.id });
  }
  if (k.inDerapata) {
    k.tDerapata += dt;
    const livello = k.tDerapata >= T_ORO ? 2 : k.tDerapata >= T_BLU ? 1 : 0;
    if (livello > k.livelloCarica) {
      k.livelloCarica = livello;
      eventi.push({ tipo: 'carica', id: k.id, livello });
    }
  }
}

// Un passo di un kart solo (senza urti con gli altri).
export function passoKart(k, pista, dt, eventi = []) {
  k.noOlio = Math.max(0, k.noOlio - dt);
  k.tMuro = Math.max(0, k.tMuro - dt);
  k.tUrto = Math.max(0, k.tUrto - dt);
  k.turbo.t = Math.max(0, k.turbo.t - dt);
  let velocita = 1;
  let sterzo = 0;
  let rapidita = 2.6;
  if (k.tArrivo != null) {
    // arrivato: giro d'onore da solo, piano, sul centro della pista
    const p = puntoPista(pista, k.s + 90);
    sterzo = clamp(angDiff(k.ang, Math.atan2(p.y - k.y, p.x - k.x)) * 5, -STERZO_NORM, STERZO_NORM);
    velocita = 0.5;
  } else if (k.tTestacoda > 0) {
    k.tTestacoda = Math.max(0, k.tTestacoda - dt);
    velocita = 0.45;
    rapidita = 8;
  } else {
    pedali(k, dt, eventi);
    if (k.inDerapata) {
      sterzo = k.versoDerapata * STERZO_DRIFT;
      velocita = 0.94;
    } else if (k.sx && k.dx) velocita = FRENO;
    else if (k.sx || k.dx) sterzo = k.dirCurva * STERZO_NORM;
    else if (Math.cos(k.ang) * k.tx + Math.sin(k.ang) * k.ty < -0.2) {
      // contromano a pedali alzati: il kart si rigira da solo
      sterzo = Math.sign(angDiff(k.ang, Math.atan2(k.ty, k.tx))) * STERZO_NORM;
    }
    if (k.turbo.t > 0) {
      velocita *= k.turbo.mult;
      rapidita = 8;
    }
  }
  k.ang = angDiff(0, k.ang + sterzo * dt);
  k.v += (VEL_BASE * velocita - k.v) * (1 - Math.exp(-rapidita * dt));
  k.angDerapata += ((k.inDerapata ? k.versoDerapata * ANG_DRIFT : 0) - k.angDerapata) * (1 - Math.exp(-12 * dt));

  const cx = Math.cos(k.ang);
  const cy = Math.sin(k.ang);
  const lato = k.inDerapata ? -k.versoDerapata * SCIVOLATA * k.v : 0; // verso l'esterno della curva
  k.x += (cx * k.v - cy * lato + k.px) * dt;
  k.y += (cy * k.v + cx * lato + k.py) * dt;
  const attrito = Math.exp(-5 * dt);
  k.px *= attrito;
  k.py *= attrito;

  // cordolo: si torna dentro e ci si riallinea alla pista, senza mai incastrarsi
  let p = proiettaSuPista(pista, k.x, k.y, k.indice);
  if (Math.abs(p.d) > LIMITE) {
    const verso = Math.sign(p.d);
    k.x = p.x + p.nx * verso * LIMITE;
    k.y = p.y + p.ny * verso * LIMITE;
    const spinta = (k.px * p.nx + k.py * p.ny) * verso;
    if (spinta > 0) {
      k.px -= p.nx * verso * spinta;
      k.py -= p.ny * verso * spinta;
    }
    if ((cx * p.nx + cy * p.ny) * verso > 0) k.ang = angDiff(0, k.ang + angDiff(k.ang, Math.atan2(p.ty, p.tx)) * (1 - Math.exp(-9 * dt)));
    k.v = Math.min(k.v, VEL_BASE * MURO);
    if (k.tMuro <= 0) eventi.push({ tipo: 'muro', id: k.id, x: p.x + p.nx * verso * MEZZA_PISTA, y: p.y + p.ny * verso * MEZZA_PISTA });
    k.tMuro = 0.2;
    spegniDerapata(k);
    p = proiettaSuPista(pista, k.x, k.y, p.indice);
  }

  // avanzamento continuo: tornare indietro oltre il traguardo toglie, non regala giri
  const delta = modulo(p.s - k.s + pista.L / 2, pista.L) - pista.L / 2;
  k.sAccumulato += delta;
  k.s = p.s;
  k.d = p.d;
  k.tx = p.tx;
  k.ty = p.ty;
  k.indice = p.indice;
  k.giri = (k.sAccumulato - k.sIniziale) / pista.L;
  return delta;
}

// Sportellate elastiche. Chi ha il Turbo Oro sfonda: vola via solo l'altro.
export function urtoKart(a, b) {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const dist = Math.hypot(ex, ey);
  if (dist >= R_KART * 2) return 0;
  const nx = dist > 1e-6 ? ex / dist : 1;
  const ny = dist > 1e-6 ? ey / dist : 0;
  const sovra = Math.min(4, (R_KART * 2 - dist) / 2);
  a.x -= nx * sovra;
  a.y -= ny * sovra;
  b.x += nx * sovra;
  b.y += ny * sovra;
  const vel = (k) => (Math.cos(k.ang) * k.v + k.px) * nx + (Math.sin(k.ang) * k.v + k.py) * ny;
  const vrel = vel(a) - vel(b);
  if (vrel <= 0) return 0;
  const oro = (k) => k.turbo.t > 0 && k.turbo.livello === 2;
  const spingi = (k, verso, forza) => {
    k.px += nx * verso * forza;
    k.py += ny * verso * forza;
    const m = Math.hypot(k.px, k.py);
    if (m > 420) {
      k.px *= 420 / m;
      k.py *= 420 / m;
    }
  };
  const imp = vrel * 0.9;
  if (oro(a) !== oro(b)) {
    if (oro(a)) spingi(b, 1, imp * 1.5 + 160);
    else spingi(a, -1, imp * 1.5 + 160);
  } else {
    spingi(a, -1, imp);
    spingi(b, 1, imp);
  }
  return vrel;
}

function tocca(mondo, k, eventi) {
  for (const e of mondo.elementi) {
    if (!e.attivo || (k.x - e.x) ** 2 + (k.y - e.y) ** 2 > (e.r + 8) ** 2) continue;
    if (e.tipo === 'pedana') {
      if (k.turbo.t < TURBO.pedana.durata - 0.3) eventi.push({ tipo: 'pedana', id: k.id, x: e.x, y: e.y });
      daiTurbo(k, 'pedana');
    } else if (e.tipo === 'stella') {
      e.attivo = false;
      e.torna = mondo.t + T_STELLA;
      daiTurbo(k, 2);
      eventi.push({ tipo: 'stella', id: k.id, x: e.x, y: e.y });
    } else if (k.noOlio <= 0 && !(k.turbo.t > 0 && k.turbo.livello === 2)) {
      k.tTestacoda = T_TESTACODA;
      k.noOlio = T_TESTACODA + 1;
      k.turbo.t = 0;
      spegniDerapata(k);
      eventi.push({ tipo: 'olio', id: k.id, x: e.x, y: e.y });
    }
  }
}

// Un passo di tutta la gara. Restituisce gli eventi per suoni, effetti e telefoni.
export function passoMondo(mondo, dt) {
  const eventi = [];
  mondo.t += dt;
  const { kart, pista } = mondo;
  for (const k of kart) {
    const delta = passoKart(k, pista, dt, eventi);
    if (k.tArrivo != null) continue;
    tocca(mondo, k, eventi);
    if (k.giri >= GIRI_TOT) {
      // l'istante esatto del traguardo, anche a metà del fotogramma
      const oltre = (k.giri - GIRI_TOT) * pista.L;
      k.tArrivo = mondo.t - (delta > 0 ? clamp(oltre / delta, 0, 1) * dt : 0);
      k.giri = GIRI_TOT;
      k.turbo.t = 0;
      spegniDerapata(k);
      eventi.push({ tipo: 'arrivo', id: k.id, primo: mondo.tPrimo == null });
      if (mondo.tPrimo == null) mondo.tPrimo = k.tArrivo;
    } else if (Math.floor(k.giri) + 1 > k.giro) {
      k.giro = Math.floor(k.giri) + 1;
      eventi.push({ tipo: 'giro', id: k.id, giro: k.giro });
      if (k.giro === GIRI_TOT && !mondo.ultimoGiro) {
        mondo.ultimoGiro = true;
        for (const e of mondo.elementi) if (e.tipo === 'stella') e.attivo = true;
        eventi.push({ tipo: 'ultimoGiro', id: k.id });
      }
    }
  }
  if (mondo.ultimoGiro) for (const e of mondo.elementi) if (e.tipo === 'stella' && !e.attivo && mondo.t >= e.torna) e.attivo = true;
  if (mondo.t >= T_FANTASMA) {
    for (let i = 0; i < kart.length; i++) {
      if (kart[i].tArrivo != null) continue;
      for (let j = i + 1; j < kart.length; j++) {
        if (kart[j].tArrivo != null) continue;
        const forza = urtoKart(kart[i], kart[j]);
        if (forza > 70 && kart[i].tUrto <= 0 && kart[j].tUrto <= 0) {
          kart[i].tUrto = kart[j].tUrto = 0.5;
          eventi.push({ tipo: 'urto', id: kart[i].id, altro: kart[j].id, forza, x: (kart[i].x + kart[j].x) / 2, y: (kart[i].y + kart[j].y) / 2 });
        }
      }
    }
  }
  ordine(mondo).forEach((k, i) => (k.pos = i + 1));
  if (kart.every((k) => k.tArrivo != null) || mondo.t >= DURATA_MAX || (mondo.tPrimo != null && mondo.t >= mondo.tPrimo + T_CHIUSURA)) mondo.finita = true;
  return eventi;
}

// ---------------------------------------------------------------------------
// Classifica

// Prima chi è arrivato (per tempo), poi gli altri per strada percorsa.
export function ordine(mondo) {
  return [...mondo.kart].sort((a, b) => {
    if (a.tArrivo != null && b.tArrivo != null) return a.tArrivo - b.tArrivo;
    if (a.tArrivo != null) return -1;
    if (b.tArrivo != null) return 1;
    return b.giri - a.giri;
  });
}

export function classificaFinale(mondo) {
  const gruppi = [];
  const dettagli = {};
  let prima = null;
  for (const k of ordine(mondo)) {
    const pari = prima && (k.tArrivo != null ? k.tArrivo === prima.tArrivo : prima.tArrivo == null && Math.abs(k.giri - prima.giri) < 1e-6);
    if (pari) gruppi[gruppi.length - 1].push(k.id);
    else gruppi.push([k.id]);
    // per difetto: chi è a un soffio dal traguardo non deve leggere "3,0 giri"
    dettagli[k.id] = k.tArrivo != null ? `🏁 ${fmtNum(k.tArrivo, 1)} s` : `${fmtNum(Math.floor(Math.max(0, k.giri) * 10) / 10, 1)} giri`;
    prima = k;
  }
  return { gruppi, dettagli };
}

// Quanto manca alla fine: { resta, totale, chiusura }.
export function tempoRimasto(mondo) {
  if (mondo.tPrimo == null) return { resta: DURATA_MAX - mondo.t, totale: DURATA_MAX, chiusura: false };
  const fine = Math.min(DURATA_MAX, mondo.tPrimo + T_CHIUSURA);
  return { resta: fine - mondo.t, totale: T_CHIUSURA, chiusura: true };
}
