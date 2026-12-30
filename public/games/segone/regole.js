// Regole di Tira e Molla: le coppie, la sega, il segatore automatico e la partita in tre manche.
// Tutto puro: niente canvas, rete o `window`.

import { TAU, clamp, lerp } from '../../shared/util.js';
import { seeded } from '../../shared/util.js';

export const MANCHE = 3;
export const VALORE = [1, 1, 2]; // l'ultima manche vale doppio
export const TEMPO_BANDA = [1.2, 1.5, 1.8]; // andate e ritorni al secondo consigliati dalla banda
export const T_COPPIE = 3.4; // "trova il tuo compagno!"
export const T_MANCHE = 16;
export const T_ESITO = 2.6;

export const TOLL = 0.18; // fino a questo scarto tra i due pollici la lama rende al 100%
export const LIMITE = 0.5; // da qui in poi non taglia più niente
export const SOGLIA_TENSIONE = 0.3; // oltre questo scarto la lama si piega
export const CRESCITA_TENSIONE = 7;
export const RILASSO_TENSIONE = 0.9;
export const T_INCASTRO = 0.9;
export const VEL_MAX = 4.2; // corse al secondo che la lama sfrutta davvero
export const CORSA_FETTA = 5; // corse utili per una fetta
export const T_FERMO = 2.5; // dopo tanto senza muoversi, subentra il Compare

// Le coppie di una manche (metodo del cerchio): in 3 manche nessuna coppia si ripete, da 3 a 16 giocatori.
// Con n dispari uno resta senza compagno (b = null): gioca con il Compare, e mai due volte la stessa persona.
export function coppie(ids, manche) {
  const q = [...ids];
  if (q.length % 2) q.push(null);
  const n = q.length;
  const altri = q.slice(1);
  const k = manche % (n - 1);
  const giro = [q[0], ...altri.slice(k), ...altri.slice(0, k)];
  const out = [];
  for (let i = 0; i < n / 2; i++) {
    const a = giro[i];
    const b = giro[n - 1 - i];
    out.push(a === null ? [b, null] : [a, b]);
  }
  return out;
}

export function nuovaSega() {
  return { a: 0.5, b: 0.5, lama: 0.5, fette: 0, corsa: 0, tensione: 0, incastro: 0, strappi: 0, scarto: 0, resa: 1 };
}

export const totale = (s) => s.fette + s.corsa / CORSA_FETTA;

// Un passo della sega. a e b sono le posizioni (0..1) dei due pollici, già lisciate.
// Taglia di quanto si muovono TUTTI E DUE nello stesso verso: comanda il più lento.
export function passoSega(s, a, b, dt) {
  const ev = [];
  const da = a - s.a;
  const db = b - s.b;
  s.a = a;
  s.b = b;
  s.scarto = Math.abs(a - b);
  s.lama = (a + b) / 2;
  if (s.incastro > 0) {
    s.incastro -= dt;
    s.resa = 0;
    if (s.incastro <= 0) {
      s.incastro = 0;
      s.tensione = 0;
      ev.push('libera');
    }
    return ev;
  }
  s.resa = clamp(1 - (s.scarto - TOLL) / (LIMITE - TOLL), 0, 1);
  const insieme = da * db > 0 ? Math.min(Math.abs(da), Math.abs(db), VEL_MAX * dt) : 0;
  s.corsa += insieme * s.resa;
  while (s.corsa >= CORSA_FETTA) {
    s.corsa -= CORSA_FETTA;
    s.fette++;
    ev.push('fetta');
  }
  const sforzo = s.scarto > SOGLIA_TENSIONE ? (s.scarto - SOGLIA_TENSIONE) * CRESCITA_TENSIONE : -RILASSO_TENSIONE;
  s.tensione = clamp(s.tensione + sforzo * dt, 0, 1);
  if (s.tensione >= 1) {
    s.incastro = T_INCASTRO;
    s.strappi++;
    ev.push('strappo');
  }
  return ev;
}

// --- Il segatore automatico: lo usano le CPU e il Compare -----------------------------------

export function nuovoSegatore(hz, ampiezza = 0.44) {
  return { hz, ampiezza, fase: 0, deriva: 0, dir: 0, prima: 0.5, tInversione: -9, x: 0.5 };
}

// Va A TEMPO, non insegue: tiene un suo ritmo e lo corregge ogni volta che vede il compagno invertire
// la corsa. posCompagno = posizione del compagno come si vede sulla TV, t = secondi dall'inizio della
// manche, gauss = funzione che dà numeri a campana. Restituisce la posizione 0..1 del suo pollice.
export function passoSegatore(b, posCompagno, t, dt, hzBanda, gauss) {
  const v = posCompagno - b.prima;
  b.prima = posCompagno;
  const dir = v > 0.004 ? 1 : v < -0.004 ? -1 : b.dir;
  if (b.dir && dir !== b.dir) {
    // il compagno ha invertito: a destra la fase giusta è 0,25, a sinistra 0,75
    const giusta = b.dir > 0 ? 0.25 : 0.75;
    const mezzoGiro = t - b.tInversione;
    if (mezzoGiro > 0.12 && mezzoGiro < 0.9) b.hz = lerp(b.hz, 0.5 / mezzoGiro, 0.35);
    b.tInversione = t;
    let errore = giusta - (b.fase % 1);
    errore -= Math.round(errore);
    b.fase += errore * 0.45;
  }
  b.dir = dir;
  if (t - b.tInversione > 1) b.hz = lerp(b.hz, hzBanda, Math.min(1, dt * 3)); // compagno fermo: segui la banda
  b.deriva += -b.deriva * 1.2 * dt + gauss() * 0.045 * Math.sqrt(2.4 * dt); // imprecisione umana
  b.fase += b.hz * dt;
  b.x = clamp(0.5 + b.ampiezza * Math.sin(TAU * (b.fase + b.deriva * b.hz)), 0, 1);
  return b.x;
}

// --- La partita: tre manche, ogni volta con un compagno diverso ------------------------------

export const LISCIA = 18; // quanto in fretta la lama raggiunge il pollice
export const SPOSTAMENTO_MIN = 0.03; // un pollice che trema non conta come "sto segando"

// Il compagno di chi resta senza: un avatar fisso col cappello da cowboy.
export const COMPARE = {
  nome: 'Compare',
  colore: '#a16207',
  av: { testa: 2, pelle: 3, occhi: 0, sopracciglia: 1, bocca: 1, capelli: 2, coloreCapelli: 1, barba: 2, occhiali: 0, cappello: 5, fisico: 2, maglia: 1, coloreMaglia: 1, pantaloni: 0, colorePantaloni: 0, scarpe: 0, colore: 2 },
};

// Un capo della sega. id = null per il Compare.
function nuovoCapo(id) {
  return { id, x: 0.5, arrivata: 0.5, rif: 0.5, fermo: 0, aiuto: id === null, segatore: null, fette: 0 };
}

export function iniziaManche(p, manche) {
  p.manche = manche;
  p.t = 0;
  p.coppie = coppie(p.ordine, manche).map(([a, b]) => ({ capi: [nuovoCapo(a), nuovoCapo(b)], sega: nuovaSega() }));
}

export function creaPartita(ids, seme) {
  const rnd = seeded(seme);
  const ordine = [...ids];
  for (let i = ordine.length - 1; i > 0; i--) {
    const j = rnd.int(0, i);
    [ordine[i], ordine[j]] = [ordine[j], ordine[i]];
  }
  const p = { ordine, somma: Object.fromEntries(ids.map((id) => [id, 0])), manche: 0, t: 0, coppie: [] };
  iniziaManche(p, 0);
  return p;
}

// La coppia di una persona: { coppia, i (numero della coppia), capo, altro, lato: 0 sinistra, 1 destra }.
export function capoDi(p, id) {
  for (let i = 0; i < p.coppie.length; i++) {
    const coppia = p.coppie[i];
    const lato = coppia.capi.findIndex((c) => c.id === id);
    if (lato >= 0) return { coppia, i, lato, capo: coppia.capi[lato], altro: coppia.capi[1 - lato] };
  }
  return null;
}

// È arrivata la posizione del pollice.
export function muovi(p, id, s) {
  const q = capoDi(p, id);
  if (q && Number.isFinite(s)) q.capo.arrivata = clamp(s, 0, 1);
}

// Un passo della manche. connesso(id) dice se il telefono c'è; gauss serve al Compare.
// Restituisce gli eventi: { i: numero della coppia, tipo: 'fetta' | 'strappo' | 'libera' | 'aiuto', lato? }.
export function passoPartita(p, dt, { connesso = () => true, gauss }) {
  const eventi = [];
  const hz = TEMPO_BANDA[p.manche];
  p.coppie.forEach((coppia, i) => {
    // chi non muove il pollice (o non c'è) lascia il manico al Compare
    coppia.capi.forEach((c, lato) => {
      if (c.id === null) return;
      if (!connesso(c.id)) {
        c.fermo = T_FERMO;
        c.rif = c.arrivata;
      } else if (Math.abs(c.arrivata - c.rif) >= SPOSTAMENTO_MIN) {
        c.rif = c.arrivata;
        c.fermo = 0;
      } else c.fermo += dt;
      const aiuto = c.fermo >= T_FERMO;
      if (aiuto && !c.aiuto) {
        c.segatore = null;
        eventi.push({ i, lato, tipo: 'aiuto' });
      }
      c.aiuto = aiuto;
    });
    // il Compare guarda dov'era il compagno un istante fa, come si vede sulla TV
    const mete = coppia.capi.map((c, lato) => {
      if (!c.aiuto) return c.arrivata;
      c.segatore ||= nuovoSegatore(hz);
      return passoSegatore(c.segatore, coppia.capi[1 - lato].x, p.t, dt, hz, gauss);
    });
    const k = 1 - Math.exp(-LISCIA * dt);
    coppia.capi.forEach((c, lato) => {
      c.x += (mete[lato] - c.x) * k;
    });
    const prima = totale(coppia.sega);
    for (const tipo of passoSega(coppia.sega, coppia.capi[0].x, coppia.capi[1].x, dt)) eventi.push({ i, tipo });
    const cresciuto = totale(coppia.sega) - prima;
    // le fette contano solo per chi sta segando davvero
    for (const c of coppia.capi) {
      if (c.id === null || c.aiuto) continue;
      c.fette += cresciuto;
      p.somma[c.id] += cresciuto * VALORE[p.manche];
    }
  });
  p.t += dt;
  return eventi;
}

// Il colore del bordo sul telefono: 2 a tempo, 1 così così, 0 fuori tempo o incastrati.
export const fascia = (s) => (s.incastro > 0 ? 0 : s.resa > 0.8 ? 2 : s.resa > 0.4 ? 1 : 0);

export const arrotonda = (v) => Math.round(v * 100) / 100;

export const punteggi = (p) => Object.fromEntries(Object.entries(p.somma).map(([id, v]) => [id, arrotonda(v)]));
