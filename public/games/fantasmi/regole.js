// Regole pure di 👻 Raggi X: disposizione del salone, entità nascoste,
// vista pubblica per la TV (senza MAI rivelare il tipo!) e lente privata.
// Nessun canvas, nessun DOM, nessuna rete: si testa direttamente in Node.js.

import { clamp, TAU } from '../../shared/util.js';

export const DURATA = 60; // secondi totali
export const T_MEZZANOTTE = 45; // ultimi 15 s: ORDA ECTOPLASMICA!
export const ASPECT = 16 / 9; // proporzioni esatte dell'area del salone (TV e telefono)

// Area giocabile del salone sul canvas virtuale 1920x1080 (esattamente 16:9).
export const SALA = { x: 192, y: 108, w: 1536, h: 864 };

// Raggi in frazione della larghezza del salone (circolari grazie alla correzione ASPECT).
export const R_LENTE = 0.11;
export const R_CATTURA = 0.095;

export const CD_SPARO = 1.3; // ricarica del raggio protonico (anche a vuoto)
export const T_CORTOCIRCUITO = 2.0; // blocco scanner se colpisci un Poltergeist trappola

export const PUNTI = {
  fantasma: 1,
  re: 3,
  trappola: -2,
};

// I 12 arredi del salone in coordinate normalizzate [0,1]×[0,1].
// Ben distanziati (>= 0.16 in spazio corretto) così una lente inquadra un mobile alla volta.
export const MOBILI = [
  { id: 'libreria', nome: 'Libreria', x: 0.11, y: 0.17, w: 0.12, h: 0.14 },
  { id: 'orologio', nome: 'Orologio', x: 0.34, y: 0.15, w: 0.065, h: 0.15 },
  { id: 'quadro', nome: 'Quadro', x: 0.56, y: 0.14, w: 0.11, h: 0.12 },
  { id: 'armatura', nome: 'Armatura', x: 0.84, y: 0.17, w: 0.075, h: 0.16 },
  { id: 'pianoforte', nome: 'Pianoforte', x: 0.14, y: 0.50, w: 0.14, h: 0.18 },
  { id: 'lampadario', nome: 'Lampadario', x: 0.34, y: 0.46, w: 0.08, h: 0.12 },
  { id: 'tavolo', nome: 'Tavolo', x: 0.53, y: 0.48, w: 0.14, h: 0.15 },
  { id: 'divano', nome: 'Divano', x: 0.81, y: 0.46, w: 0.15, h: 0.13 },
  { id: 'baule', nome: 'Baule', x: 0.15, y: 0.82, w: 0.10, h: 0.12 },
  { id: 'poltrona', nome: 'Poltrona', x: 0.38, y: 0.80, w: 0.095, h: 0.13 },
  { id: 'tavolino', nome: 'Tavolino', x: 0.61, y: 0.80, w: 0.085, h: 0.11 },
  { id: 'armadio', nome: 'Armadio', x: 0.85, y: 0.80, w: 0.11, h: 0.16 },
];

export const MOBILE_PER_ID = new Map(MOBILI.map((m) => [m.id, m]));

// Distanza euclidea corretta per le proporzioni 16:9 (in unità di larghezza del salone).
// Così un cerchio di raggio R_LENTE è davvero rotondo sia sulla TV sia sul telefono.
export function distanzaSala(ax, ay, bx, by) {
  return Math.hypot(bx - ax, (by - ay) / ASPECT);
}

// Converte coordinate normalizzate [0,1]×[0,1] in pixel dentro SALA.
export function aPixel(u, v) {
  return [SALA.x + u * SALA.w, SALA.y + v * SALA.h];
}

// Quante entità devono essere presenti in sala per n giocatori.
export function quoteEntita(n, mezzanotte = false) {
  const fBase = Math.max(3, Math.ceil(n * 0.55));
  const tBase = n <= 5 ? 2 : n <= 10 ? 3 : 4;
  if (!mezzanotte) {
    return {
      fantasmi: Math.min(9, fBase),
      trappole: tBase,
      re: 1,
    };
  }
  return {
    fantasmi: Math.min(12, fBase * 2),
    trappole: Math.min(6, tBase + 2),
    re: 2,
  };
}

// Crea lo stato iniziale del mondo di gioco.
export function creaMondo({ ids, rng = Math.random }) {
  const giocatori = new Map();
  for (const id of ids) {
    giocatori.set(id, {
      id,
      u: 0.5,
      v: 0.5,
      punti: 0,
      cd: 0,
      blocco: 0,
      ultimoColpo: null, // [tx, ty]
      catturati: 0,
      rePresi: 0,
      trappolePrese: 0,
    });
  }
  const mondo = {
    t: 0,
    n: ids.length,
    rng,
    nextId: 1,
    giocatori,
    entita: [], // SOLO su host! Mai esposte nella vista TV
    orme: [], // indizi pubblici sul tappeto (senza tipo!)
    polveri: [], // sbuffi pubblici per entità vaganti (senza tipo!)
    raggi: [], // raggi sparati (pubblici)
    rivelati: [], // fantasmi/trappole mostrati DOPO la cattura/esplosione
    prossimoRe: 3.5 + rng() * 2.5,
    mezzanotteAttivata: false,
    finito: false,
    eventi: [], // eventi del passo corrente per suoni/effetti/rete
  };
  riempiSala(mondo);
  return mondo;
}

// Sceglie un mobile libero (o il meno affollato se tutti sono occupati).
function scegliMobileLibero(mondo, evitaId = null) {
  const occupati = new Map();
  for (const m of MOBILI) occupati.set(m.id, 0);
  for (const e of mondo.entita) {
    if (e.mobileId && occupati.has(e.mobileId)) occupati.set(e.mobileId, occupati.get(e.mobileId) + 1);
    if (e.bersaglioMobileId && occupati.has(e.bersaglioMobileId)) occupati.set(e.bersaglioMobileId, occupati.get(e.bersaglioMobileId) + 1);
  }
  const candidati = MOBILI.filter((m) => m.id !== evitaId);
  let minOcc = Infinity;
  for (const m of candidati) minOcc = Math.min(minOcc, occupati.get(m.id));
  const migliori = candidati.filter((m) => occupati.get(m.id) === minOcc);
  return migliori[Math.floor(mondo.rng() * migliori.length)];
}

// Aggiunge un'entità vicino a un mobile.
export function aggiungiEntita(mondo, tipo, mobileForzato = null) {
  const rng = mondo.rng;
  const mobile = mobileForzato || scegliMobileLibero(mondo);
  // Piccolo scostamento attorno al centro del mobile, mantenuto dentro il salone.
  const jx = (rng() - 0.5) * mobile.w * 0.45;
  const jy = (rng() - 0.5) * mobile.h * 0.35;
  const x = clamp(mobile.x + jx, 0.05, 0.95);
  const y = clamp(mobile.y + jy, 0.08, 0.91);
  const e = {
    id: mondo.nextId++,
    tipo, // 'fantasma' | 're' | 'trappola'
    x,
    y,
    mobileId: mobile.id,
    bersaglioMobileId: null,
    nato: mondo.t,
    vita: tipo === 're' ? 14 + rng() * 5 : tipo === 'trappola' ? 11 + rng() * 6 : 9 + rng() * 3.5,
    stato: 'nascosto', // 'nascosto' | 'muove'
    tSosta: tipo === 're' ? 2.4 + rng() * 1.4 : 99,
    daX: x,
    daY: y,
    aX: x,
    aY: y,
    tViaggio: 0,
    durataViaggio: 0,
    tPasso: 0,
    seme: rng() * TAU,
  };
  mondo.entita.push(e);
  return e;
}

// Porta il numero di entità alle quote attuali.
export function riempiSala(mondo, forzaRe = false) {
  const mz = mondo.t >= T_MEZZANOTTE;
  const q = quoteEntita(mondo.n, mz);
  const conta = (tipo) => mondo.entita.filter((e) => e.tipo === tipo).length;
  while (conta('fantasma') < q.fantasmi) aggiungiEntita(mondo, 'fantasma');
  while (conta('trappola') < q.trappole) aggiungiEntita(mondo, 'trappola');
  if (forzaRe || mondo.t >= mondo.prossimoRe) {
    while (conta('re') < q.re) aggiungiEntita(mondo, 're');
    mondo.prossimoRe = mondo.t + (mz ? 4.5 + mondo.rng() * 2.5 : 9 + mondo.rng() * 3.5);
  }
}

// Fa avanzare la simulazione di dt secondi.
export function passoMondo(mondo, dt) {
  mondo.eventi = [];
  if (mondo.finito) return mondo.eventi;
  mondo.t = Math.min(DURATA, mondo.t + dt);

  // Scatta la Mezzanotte negli ultimi 15 secondi!
  if (!mondo.mezzanotteAttivata && mondo.t >= T_MEZZANOTTE) {
    mondo.mezzanotteAttivata = true;
    mondo.eventi.push({ tipo: 'mezzanotte' });
    riempiSala(mondo, true);
  }

  // Timer giocatori
  for (const g of mondo.giocatori.values()) {
    if (g.cd > 0) g.cd = Math.max(0, g.cd - dt);
    if (g.blocco > 0) g.blocco = Math.max(0, g.blocco - dt);
  }

  // Aggiornamento entità
  const rng = mondo.rng;
  const daRimuovere = [];
  for (const e of mondo.entita) {
    e.vita -= dt;
    if (e.vita <= 0) {
      daRimuovere.push(e);
      continue;
    }
    if (e.tipo === 're') {
      if (e.stato === 'nascosto') {
        e.tSosta -= dt;
        if (e.tSosta <= 0) {
          const dest = scegliMobileLibero(mondo, e.mobileId);
          e.stato = 'muove';
          e.daX = e.x;
          e.daY = e.y;
          e.aX = clamp(dest.x + (rng() - 0.5) * dest.w * 0.3, 0.06, 0.94);
          e.aY = clamp(dest.y + (rng() - 0.5) * dest.h * 0.3, 0.08, 0.90);
          const d = distanzaSala(e.daX, e.daY, e.aX, e.aY);
          e.durataViaggio = clamp(d * 3.8, 1.4, 3.0);
          e.tViaggio = 0;
          e.mobileId = null;
          e.bersaglioMobileId = dest.id;
          e.tPasso = 0;
        }
      } else {
        e.tViaggio += dt;
        const k = clamp(e.tViaggio / e.durataViaggio, 0, 1);
        const s = k * k * (3 - 2 * k); // smoothstep
        e.x = e.daX + (e.aX - e.daX) * s;
        e.y = e.daY + (e.aY - e.daY) * s;
        e.tPasso -= dt;
        if (e.tPasso <= 0) {
          e.tPasso = 0.24;
          const ang = Math.atan2((e.aY - e.daY) / ASPECT, e.aX - e.daX);
          mondo.orme.push({
            x: e.x,
            y: e.y,
            a: ang,
            vita: 2.2,
            max: 2.2,
            lato: Math.round(e.tViaggio * 10) % 2 === 0 ? 1 : -1,
          });
        }
        if (k >= 1) {
          e.stato = 'nascosto';
          e.mobileId = e.bersaglioMobileId;
          e.bersaglioMobileId = null;
          e.tSosta = (mondo.t >= T_MEZZANOTTE ? 1.8 : 2.5) + rng() * 1.4;
        }
      }
    }
  }

  if (daRimuovere.length) {
    const rim = new Set(daRimuovere.map((e) => e.id));
    mondo.entita = mondo.entita.filter((e) => !rim.has(e.id));
    // Re scaduto? Lascia una breve pausa prima del prossimo.
    riempiSala(mondo, false);
  } else if (mondo.t >= mondo.prossimoRe) {
    riempiSala(mondo, false);
  }

  // Decadimento indizi pubblici ed effetti
  for (const o of mondo.orme) o.vita -= dt;
  mondo.orme = mondo.orme.filter((o) => o.vita > 0);
  if (mondo.orme.length > 36) mondo.orme.splice(0, mondo.orme.length - 36);

  for (const p of mondo.polveri) p.vita -= dt;
  mondo.polveri = mondo.polveri.filter((p) => p.vita > 0);

  for (const r of mondo.raggi) r.vita -= dt;
  mondo.raggi = mondo.raggi.filter((r) => r.vita > 0);

  for (const c of mondo.rivelati) c.vita -= dt;
  mondo.rivelati = mondo.rivelati.filter((c) => c.vita > 0);

  if (mondo.t >= DURATA) {
    mondo.finito = true;
    mondo.eventi.push({ tipo: 'fine' });
  }
  return mondo.eventi;
}

// Aggiorna la posizione della lente privata di un giocatore.
export function spostaLente(mondo, idGiocatore, u, v) {
  const g = mondo.giocatori.get(idGiocatore);
  if (!g) return false;
  if (!Number.isFinite(u) || !Number.isFinite(v)) return false;
  g.u = clamp(u, 0, 1);
  g.v = clamp(v, 0, 1);
  return true;
}

// VISTA PUBBLICA DELLA TV:
// Restituisce ESCLUSIVAMENTE gli indizi ambigui (quali mobili tremano,
// lievi orme di passaggio sul tappeto, raggi sparati e catture già avvenute).
// REGOLA D'ORO: non espone MAI il tipo ('fantasma', 're', 'trappola') né l'id
// delle entità ancora nascoste! Una trappola è identica a un fantasma vero.
export function vistaPubblicaTv(mondo) {
  const scossiMap = new Map();
  for (const e of mondo.entita) {
    if (e.mobileId && MOBILE_PER_ID.has(e.mobileId)) {
      // Intensità fissa per mobile: identica sia per fantasma, sia per re, sia per trappola!
      scossiMap.set(e.mobileId, 1);
    }
  }
  const mobiliScossi = [];
  for (const id of [...scossiMap.keys()].sort()) {
    mobiliScossi.push({ id, intensita: scossiMap.get(id) });
  }
  return {
    t: mondo.t,
    resta: Math.max(0, DURATA - mondo.t),
    mezzanotte: mondo.mezzanotteAttivata,
    mobiliScossi,
    orme: mondo.orme.map((o) => ({
      x: o.x,
      y: o.y,
      a: o.a,
      k: clamp(o.vita / o.max, 0, 1),
      lato: o.lato,
    })),
    raggi: mondo.raggi.map((r) => ({
      idGiocatore: r.idGiocatore,
      tx: r.tx,
      ty: r.ty,
      k: clamp(r.vita / r.max, 0, 1),
      esito: r.esito,
    })),
    rivelati: mondo.rivelati.map((c) => ({
      x: c.x,
      y: c.y,
      tipo: c.tipo,
      idGiocatore: c.idGiocatore,
      punti: c.punti,
      k: clamp(c.vita / c.max, 0, 1),
    })),
  };
}

// VISTA PRIVATA DELLA LENTE A RAGGI X:
// Restituisce SOLO le entità attualmente entro R_LENTE dalla posizione (lx, ly).
export function dentroLente(mondo, lx, ly) {
  const out = [];
  for (const e of mondo.entita) {
    if (distanzaSala(e.x, e.y, lx, ly) <= R_LENTE) {
      out.push({ id: e.id, x: e.x, y: e.y, tipo: e.tipo, seme: e.seme });
    }
  }
  return out;
}

// Risolve un tentativo di cattura (pulsante ⚡ CATTURA!) nel punto (lx, ly).
export function cattura(mondo, idGiocatore, lx, ly) {
  const g = mondo.giocatori.get(idGiocatore);
  if (!g || mondo.finito) return { esito: 'no', punti: 0, presi: [] };
  if (g.blocco > 0) return { esito: 'bloccato', punti: 0, presi: [], blocco: g.blocco };
  if (g.cd > 0) return { esito: 'ricarica', punti: 0, presi: [], cd: g.cd };

  const u = clamp(Number.isFinite(lx) ? lx : g.u, 0, 1);
  const v = clamp(Number.isFinite(ly) ? ly : g.v, 0, 1);
  g.u = u;
  g.v = v;
  g.ultimoColpo = [u, v];
  g.cd = CD_SPARO;

  // Trova tutte le entità nel raggio di cattura.
  const colpite = mondo.entita.filter((e) => distanzaSala(e.x, e.y, u, v) <= R_CATTURA);
  const trappola = colpite.find((e) => e.tipo === 'trappola');

  if (trappola) {
    // KABOOM! Il Poltergeist esplode, toglie 2 pt (mai sotto 0) e frigge lo scanner per 2.0 s.
    const prima = g.punti;
    g.punti = Math.max(0, g.punti + PUNTI.trappola);
    const delta = g.punti - prima;
    g.blocco = T_CORTOCIRCUITO;
    g.cd = Math.max(g.cd, T_CORTOCIRCUITO);
    g.trappolePrese++;
    mondo.entita = mondo.entita.filter((e) => e.id !== trappola.id);
    mondo.raggi.push({ idGiocatore, tx: u, ty: v, vita: 0.55, max: 0.55, esito: 'trappola' });
    mondo.rivelati.push({ x: trappola.x, y: trappola.y, tipo: 'trappola', idGiocatore, punti: delta, vita: 1.35, max: 1.35 });
    riempiSala(mondo, false);
    const ris = {
      esito: 'trappola',
      punti: delta,
      totale: g.punti,
      presi: [{ id: trappola.id, tipo: 'trappola', x: trappola.x, y: trappola.y }],
      x: u,
      y: v,
      cd: g.cd,
      blocco: g.blocco,
    };
    mondo.eventi.push({ tipo: 'cattura', idGiocatore, ...ris });
    return ris;
  }

  const buoni = colpite.filter((e) => e.tipo === 'fantasma' || e.tipo === 're');
  if (buoni.length > 0) {
    let delta = 0;
    const rimossi = new Set();
    const presi = [];
    for (const e of buoni) {
      const pt = PUNTI[e.tipo];
      delta += pt;
      rimossi.add(e.id);
      presi.push({ id: e.id, tipo: e.tipo, x: e.x, y: e.y, punti: pt });
      g.catturati++;
      if (e.tipo === 're') g.rePresi++;
      mondo.rivelati.push({ x: e.x, y: e.y, tipo: e.tipo, idGiocatore, punti: pt, vita: 1.15, max: 1.15 });
    }
    g.punti += delta;
    mondo.entita = mondo.entita.filter((e) => !rimossi.has(e.id));
    mondo.raggi.push({ idGiocatore, tx: u, ty: v, vita: 0.45, max: 0.45, esito: buoni.some((e) => e.tipo === 're') ? 're' : 'preso' });
    riempiSala(mondo, false);
    const ris = {
      esito: 'preso',
      punti: delta,
      totale: g.punti,
      presi,
      x: u,
      y: v,
      cd: g.cd,
      blocco: 0,
    };
    mondo.eventi.push({ tipo: 'cattura', idGiocatore, ...ris });
    return ris;
  }

  // Colpo a vuoto: fa comunque una scintilla e ricarica di 1.3 s.
  mondo.raggi.push({ idGiocatore, tx: u, ty: v, vita: 0.35, max: 0.35, esito: 'vuoto' });
  const ris = {
    esito: 'vuoto',
    punti: 0,
    totale: g.punti,
    presi: [],
    x: u,
    y: v,
    cd: g.cd,
    blocco: 0,
  };
  mondo.eventi.push({ tipo: 'cattura', idGiocatore, ...ris });
  return ris;
}

// Restituisce la mappa punteggi e i dettagli per la schermata finale.
export function risultati(mondo) {
  const punteggi = {};
  const dettagli = {};
  for (const [id, g] of mondo.giocatori) {
    punteggi[id] = g.punti;
    const parti = [`${g.punti} pt`, `👻 ${g.catturati}`];
    if (g.rePresi > 0) parti.push(`👑 ${g.rePresi}`);
    if (g.trappolePrese > 0) parti.push(`💣 ${g.trappolePrese}`);
    dettagli[id] = parti.join(' · ');
  }
  return { punteggi, alto: true, dettagli };
}
