// Regole pure di Rimbalzo Rovente, senza canvas, rete né window.
// Coordinate logiche: centro dell'arena in (0, 0), y verso il basso. L'arena è un
// ottagono regolare con 8 pareti elastiche e una torretta solida al centro.

import { TAU, clamp, gruppiDaPunteggi, seeded } from '../../shared/util.js';

export const DURATA = 60;
export const T_COMETA_ORO = 45; // negli ultimi 15 s entra la Maxi-Cometa d'Oro

export const APOTEMA = 11.5;
export const R_TORRETTA = 1.15;
export const R_PARTENZE = 0.72 * APOTEMA;
export const R_ANELLO_SFERE = 3.2;

export const R_GIOC = 0.7;
export const VEL_CORSA = 8.6;
export const FATTORE_PORTATORE = 0.9;
export const R_RACCOLTA = 1.15;

export const R_SFERA = 0.45;
export const R_SFERA_ORO = 0.65;
export const DIST_IN_MANO = 0.85;
export const T_SCOTTA = 3.5;
export const T_AVVISO_SCOTTA = 1.2;

export const VEL_TIRO = 17.5;
export const VEL_TURBO = 24.5;
export const VEL_SPENTA = 3.5;
export const VEL_SCHIZZO = 9; // la sfera che scoppia nei guanti
export const VEL_ORO = 10; // lancio della Maxi-Cometa dalla torretta
export const MAX_RIMBALZI = 3;
export const T_VOLO_MAX = 2.6;
export const ATTRITO_SFERA = 2.2;

export const T_FINESTRA_PARATA = 0.28;
export const RICARICA_PARATA = 0.95;
export const R_PARATA = 1.55;
export const R_COLPO = 0.8;

export const T_STORDITO = 0.55;
export const T_IMMUNE_COLPO = 1.25;
export const T_IMMUNE_SCOTTA = 1.1;
export const SPINTA_COLPO = 11;

export const ZONA_MORTA = 0.2; // sotto questa soglia il joystick è "neutro"
const PASSO_SFERA = 0.2; // le sfere veloci avanzano a piccoli passi per non saltare i bersagli

// Normali uscenti delle 8 pareti: la parete 0 è a destra, la 2 in basso, la 4 a sinistra, la 6 in alto.
export const NORMALI = Array.from({ length: 8 }, (_, k) => [Math.cos((k * TAU) / 8), Math.sin((k * TAU) / 8)]);

export const raggioSfera = (s) => (s.oro ? R_SFERA_ORO : R_SFERA);

export const numSfereBase = (n) => (n <= 5 ? 2 : n <= 10 ? 3 : 4);

export function dentroOttagono(x, y, raggio = 0) {
  return NORMALI.every(([nx, ny]) => x * nx + y * ny <= APOTEMA - raggio + 1e-9);
}

// Tutti su un cerchio chiuso attorno al centro: nessun posto è avvantaggiato.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: Math.cos(a) * R_PARTENZE, y: Math.sin(a) * R_PARTENZE };
  });
}

export function creaGiocatore(id, x = 0, y = R_PARTENZE) {
  const d = Math.hypot(x, y) || 1;
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    jx: 0,
    jy: 0,
    dirX: -x / d, // rivolto verso il centro
    dirY: -y / d,
    sferaId: null,
    stordito: 0,
    immuni: 0,
    tParata: 0,
    ricaricaParata: 0,
    punti: 0,
    colpiSpeciali: 0,
  };
}

export function creaSfera(id, x, y, oro = false) {
  return { id, x, y, vx: 0, vy: 0, stato: 'libera', proprietario: null, oro, parata: false, rimbalzi: 0, tVolo: 0, tMano: 0, lancio: 0 };
}

const mcd = (a, b) => (b ? mcd(b, a % b) : a);

export function creaMondo(ids, seme = 1) {
  const rng = seeded(seme);
  const n = ids.length;
  const posti = partenze(n);
  const giocatori = ids.map((id, i) => creaGiocatore(id, posti[i].x, posti[i].y));

  // Le sfere stanno su un anello simmetrico, sfasate il più possibile dagli angoli dei giocatori.
  const m = numSfereBase(n);
  const periodo = (n * m) / mcd(n, m);
  const sfasamento = -Math.PI / 2 + ((rng.int(0, periodo - 1) + 0.5) * TAU) / periodo;
  const sfere = Array.from({ length: m }, (_, i) => {
    const a = sfasamento + (i * TAU) / m;
    return creaSfera(i + 1, Math.cos(a) * R_ANELLO_SFERE, Math.sin(a) * R_ANELLO_SFERE);
  });

  return { t: 0, n, giocatori, perId: new Map(giocatori.map((g) => [g.id, g])), sfere, rng, oroLanciata: false };
}

export function impostaJoystick(g, x, y) {
  g.jx = clamp(Number(x) || 0, -1, 1);
  g.jy = clamp(Number(y) || 0, -1, 1);
  const m = Math.hypot(g.jx, g.jy);
  if (m > ZONA_MORTA) {
    g.dirX = g.jx / m;
    g.dirY = g.jy / m;
  }
}

export const sferaDi = (mondo, g) => (g.sferaId === null ? null : mondo.sfere.find((s) => s.id === g.sferaId) || null);

// Riporta un oggetto di raggio dato dentro l'ottagono e fuori dalla torretta.
function vincola(o, raggio) {
  for (const [nx, ny] of NORMALI) {
    const fuori = o.x * nx + o.y * ny - (APOTEMA - raggio);
    if (fuori <= 0) continue;
    o.x -= nx * fuori;
    o.y -= ny * fuori;
    const v = o.vx * nx + o.vy * ny;
    if (v > 0) {
      o.vx -= nx * v;
      o.vy -= ny * v;
    }
  }
  const d = Math.hypot(o.x, o.y);
  const min = R_TORRETTA + raggio;
  if (d >= min) return;
  const nx = d > 1e-6 ? o.x / d : 1;
  const ny = d > 1e-6 ? o.y / d : 0;
  o.x = nx * min;
  o.y = ny * min;
  const v = o.vx * nx + o.vy * ny;
  if (v < 0) {
    o.vx -= nx * v;
    o.vy -= ny * v;
  }
}

// Rimbalzo speculare v' = v - 2(v·N)N. Restituisce le pareti toccate (indici 0..7).
function rimbalza(s, resa = 1) {
  const raggio = raggioSfera(s);
  const pareti = [];
  for (let k = 0; k < 8; k++) {
    const [nx, ny] = NORMALI[k];
    const fuori = s.x * nx + s.y * ny - (APOTEMA - raggio);
    if (fuori <= 0) continue;
    s.x -= 2 * nx * fuori;
    s.y -= 2 * ny * fuori;
    const v = s.vx * nx + s.vy * ny;
    if (v <= 0) continue;
    s.vx = (s.vx - 2 * v * nx) * resa;
    s.vy = (s.vy - 2 * v * ny) * resa;
    pareti.push(k);
  }
  const d = Math.hypot(s.x, s.y);
  const min = R_TORRETTA + raggio;
  if (d < min) {
    const nx = d > 1e-6 ? s.x / d : 1;
    const ny = d > 1e-6 ? s.y / d : 0;
    s.x = nx * min;
    s.y = ny * min;
    const v = s.vx * nx + s.vy * ny;
    if (v < 0) {
      s.vx = (s.vx - 2 * v * nx) * resa;
      s.vy = (s.vy - 2 * v * ny) * resa;
    }
  }
  return pareti;
}

// La sfera si raffredda e torna di nessuno.
function libera(s, ux, uy, velocita) {
  s.stato = 'libera';
  s.proprietario = null;
  s.parata = false;
  s.rimbalzi = 0;
  s.tVolo = 0;
  s.tMano = 0;
  s.vx = ux * velocita;
  s.vy = uy * velocita;
}

function spegni(s, velocita = VEL_SPENTA) {
  const v = Math.hypot(s.vx, s.vy) || 1;
  libera(s, s.vx / v, s.vy / v, velocita);
}

// La sfera parte davanti a g in direzione (ux, uy), accesa col suo colore.
function lancia(s, g, ux, uy, velocita) {
  s.stato = 'attiva';
  s.proprietario = g.id;
  s.rimbalzi = 0;
  s.tVolo = 0;
  s.tMano = 0;
  s.lancio++;
  s.x = g.x + ux * DIST_IN_MANO;
  s.y = g.y + uy * DIST_IN_MANO;
  s.vx = ux * velocita;
  s.vy = uy * velocita;
}

// L'unico pulsante: con la sfera in mano TIRA, a mani vuote PARA.
export function premiAzione(mondo, id) {
  const g = mondo.perId.get(id);
  if (!g || g.stordito > 0) return null;
  const s = sferaDi(mondo, g);
  if (s) {
    g.sferaId = null;
    s.parata = false;
    lancia(s, g, g.dirX, g.dirY, VEL_TIRO);
    return { tipo: 'tiro', id, sfera: s };
  }
  if (g.ricaricaParata > 0) return null;
  g.tParata = T_FINESTRA_PARATA;
  g.ricaricaParata = RICARICA_PARATA;
  return { tipo: 'scudo', id };
}

function muoviGiocatore(g, dt) {
  g.stordito = Math.max(0, g.stordito - dt);
  g.immuni = Math.max(0, g.immuni - dt);
  g.ricaricaParata = Math.max(0, g.ricaricaParata - dt);
  if (g.stordito > 0) {
    const attrito = Math.exp(-4.8 * dt);
    g.vx *= attrito;
    g.vy *= attrito;
  } else {
    const m = Math.hypot(g.jx, g.jy);
    const norma = m > 1 ? m : 1;
    const vel = VEL_CORSA * (g.sferaId === null ? 1 : FATTORE_PORTATORE);
    const k = 1 - Math.exp(-12 * dt);
    g.vx += ((g.jx / norma) * vel - g.vx) * k;
    g.vy += ((g.jy / norma) * vel - g.vy) * k;
  }
  g.x += g.vx * dt;
  g.y += g.vy * dt;
  vincola(g, R_GIOC);
}

function separaCorpi(giocatori) {
  const min = R_GIOC * 1.85;
  for (let i = 0; i < giocatori.length; i++) {
    const a = giocatori[i];
    for (let j = i + 1; j < giocatori.length; j++) {
      const b = giocatori[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : 1;
      const ny = d > 1e-4 ? dy / d : 0;
      const spinta = (min - d) * 0.5;
      a.x -= nx * spinta;
      a.y -= ny * spinta;
      b.x += nx * spinta;
      b.y += ny * spinta;
      vincola(a, R_GIOC);
      vincola(b, R_GIOC);
    }
  }
}

function lasciaCadere(mondo, g) {
  const s = sferaDi(mondo, g);
  g.sferaId = null;
  if (s) libera(s, g.dirX, g.dirY, VEL_SPENTA);
}

function contropara(mondo, s, v, eventi) {
  const ex = mondo.perId.get(s.proprietario);
  let ux = v.dirX;
  let uy = v.dirY;
  if (Math.hypot(v.jx, v.jy) <= ZONA_MORTA && ex) {
    const d = Math.hypot(ex.x - v.x, ex.y - v.y) || 1;
    ux = (ex.x - v.x) / d;
    uy = (ex.y - v.y) / d;
    v.dirX = ux;
    v.dirY = uy;
  }
  v.tParata = 0;
  v.ricaricaParata *= 0.5; // il tempismo è premiato
  s.parata = true;
  lancia(s, v, ux, uy, VEL_TURBO);
  eventi.push({ tipo: 'parata', id: v.id, ex: ex ? ex.id : null, sfera: s, x: v.x, y: v.y });
}

function colpisci(mondo, s, v, eventi) {
  const att = mondo.perId.get(s.proprietario);
  const sponda = s.rimbalzi >= 1;
  const speciale = sponda || s.parata;
  const punti = (speciale ? 3 : 2) * (s.oro ? 2 : 1);
  if (att) {
    att.punti += punti;
    if (speciale) att.colpiSpeciali++;
  }
  const vel = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / vel;
  const uy = s.vy / vel;
  lasciaCadere(mondo, v);
  v.punti = Math.max(0, v.punti - 1);
  v.vx = ux * SPINTA_COLPO;
  v.vy = uy * SPINTA_COLPO;
  v.stordito = T_STORDITO;
  v.immuni = T_IMMUNE_COLPO;
  v.tParata = 0;
  eventi.push({ tipo: 'colpo', att: att ? att.id : null, vittima: v.id, punti, speciale, sponda, parata: s.parata, oro: s.oro, x: v.x, y: v.y });
  libera(s, -ux, -uy, VEL_SPENTA); // rimbalzo morbido sul bersaglio
}

// Controlla una sfera accesa contro i giocatori. Vero se è stata parata o è andata a segno.
function urtaGiocatori(mondo, s, eventi) {
  const extra = raggioSfera(s) - R_SFERA;
  const bersagli = mondo.giocatori.filter((v) => v.id !== s.proprietario && v.immuni <= 0);
  // prima le parate: chi ha lo scudo alzato arriva più lontano
  for (const v of bersagli) {
    if (v.tParata > 0 && Math.hypot(v.x - s.x, v.y - s.y) <= R_PARATA + extra) {
      contropara(mondo, s, v, eventi);
      return true;
    }
  }
  for (const v of bersagli) {
    if (Math.hypot(v.x - s.x, v.y - s.y) <= R_COLPO + extra) {
      colpisci(mondo, s, v, eventi);
      return true;
    }
  }
  return false;
}

function avanzaAttiva(mondo, s, dt, eventi) {
  s.tVolo += dt;
  const passi = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / PASSO_SFERA));
  for (let i = 0; i < passi; i++) {
    s.x += (s.vx * dt) / passi;
    s.y += (s.vy * dt) / passi;
    for (const k of rimbalza(s)) {
      s.rimbalzi++;
      eventi.push({ tipo: 'sponda', k, x: s.x, y: s.y, sfera: s });
    }
    if (s.rimbalzi >= MAX_RIMBALZI) break;
    if (urtaGiocatori(mondo, s, eventi)) return;
  }
  if (s.rimbalzi >= MAX_RIMBALZI || s.tVolo >= T_VOLO_MAX) {
    spegni(s);
    eventi.push({ tipo: 'spenta', sfera: s });
  }
}

function lanciaMaxiCometa(mondo, eventi) {
  mondo.oroLanciata = true;
  const a = mondo.rng.range(0, TAU);
  const d = R_TORRETTA + R_SFERA_ORO;
  const s = creaSfera(mondo.sfere.length + 1, Math.cos(a) * d, Math.sin(a) * d, true);
  s.vx = Math.cos(a) * VEL_ORO;
  s.vy = Math.sin(a) * VEL_ORO;
  mondo.sfere.push(s);
  eventi.push({ tipo: 'oro', sfera: s });
}

function scotta(mondo, s, g, eventi) {
  g.sferaId = null;
  g.punti = Math.max(0, g.punti - 1);
  g.stordito = T_STORDITO;
  g.immuni = T_IMMUNE_SCOTTA;
  const a = mondo.rng.range(0, TAU);
  libera(s, Math.cos(a), Math.sin(a), VEL_SCHIZZO);
  eventi.push({ tipo: 'scotta', id: g.id, sfera: s, x: g.x, y: g.y });
}

// Avanza il mondo di dt secondi. Restituisce gli eventi per effetti, suoni e telefoni.
export function aggiornaMondo(mondo, dt) {
  const eventi = [];
  mondo.t += dt;
  if (!mondo.oroLanciata && mondo.t >= T_COMETA_ORO) lanciaMaxiCometa(mondo, eventi);

  for (const g of mondo.giocatori) muoviGiocatore(g, dt);
  separaCorpi(mondo.giocatori);

  for (const s of mondo.sfere) {
    if (s.stato === 'inMano') {
      const g = mondo.perId.get(s.proprietario);
      s.x = g.x + g.dirX * DIST_IN_MANO;
      s.y = g.y + g.dirY * DIST_IN_MANO;
      s.tMano += dt;
      if (s.tMano >= T_SCOTTA) scotta(mondo, s, g, eventi);
    } else if (s.stato === 'attiva') {
      avanzaAttiva(mondo, s, dt, eventi);
    } else {
      const attrito = Math.exp(-ATTRITO_SFERA * dt);
      s.vx *= attrito;
      s.vy *= attrito;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      rimbalza(s, 0.7);
      // la raccoglie il più vicino tra chi è libero di farlo
      let preso = null;
      let min = R_RACCOLTA;
      for (const g of mondo.giocatori) {
        if (g.sferaId !== null || g.stordito > 0) continue;
        const d = Math.hypot(g.x - s.x, g.y - s.y);
        if (d <= min) {
          min = d;
          preso = g;
        }
      }
      if (preso) {
        preso.sferaId = s.id;
        s.stato = 'inMano';
        s.proprietario = preso.id;
        s.tMano = 0;
        s.vx = 0;
        s.vy = 0;
        eventi.push({ tipo: 'raccolta', id: preso.id, sfera: s });
      }
    }
  }

  // la finestra di parata si chiude dopo le collisioni: dura davvero T_FINESTRA_PARATA
  for (const g of mondo.giocatori) g.tParata = Math.max(0, g.tParata - dt);
  return eventi;
}

// A parità di punti vince chi ha fatto più colpi di sponda o in parata.
export function calcolaRisultato(giocatori) {
  const punteggi = {};
  const dettagli = {};
  for (const g of giocatori) {
    punteggi[g.id] = g.punti + g.colpiSpeciali * 0.01;
    dettagli[g.id] = `${g.punti} pt${g.colpiSpeciali ? ` (${g.colpiSpeciali} ${g.colpiSpeciali === 1 ? 'speciale' : 'speciali'})` : ''}`;
  }
  return { gruppi: gruppiDaPunteggi(punteggi, true), punteggi, dettagli };
}
