// Regole pure di Scavo Faraonico: lastra stratificata, picconata, spazzolata,
// estrazione reperti, esplosione dinamiti e bonus Scavo Pulito.
// Zero canvas, zero rete, zero window: condiviso tra host.js, phone.js e test.

import { seeded } from '../../shared/util.js';

export const COLS = 16;
export const RIGHE = 12;
export const TOT_CELLE = COLS * RIGHE;

export const DURATA = 55;
export const T_CAMERA_FARAONE = 43; // ultimi 12 s (t >= 43)
export const T_BLOCCO_BOOM = 1.5;
export const T_CAMBIO_LASTRA = 0.4;

export const MAX_CELLE_SPAZZOLA_SEC = 110;
export const MAX_SPAZZOLA_RAFFICA = 30;

export const SOGLIA_REPERTO = 0.8; // >= 8 su 9, >= 10 su 12
export const SOGLIA_DINAMITE = 5; // >= 5 su 9 (>= 55%)
export const BONUS_SCAVO_PULITO = 1;
export const PENALITA_DINAMITE = 2;

export const STRATO_PULITO = 0;
export const STRATO_SABBIA = 1;
export const STRATO_ROCCIA = 2;

export const TIPI_OGGETTO = {
  anfora: { tipo: 'anfora', w: 3, h: 3, valore: 2, penalita: 0, emoji: '🏺', nome: 'Anfora' },
  maschera: { tipo: 'maschera', w: 3, h: 3, valore: 3, penalita: 0, emoji: '👑', nome: "Maschera d'Oro" },
  scarabeo: { tipo: 'scarabeo', w: 4, h: 3, valore: 5, penalita: 0, emoji: '🪲', nome: 'Scarabeo Reale' },
  dinamite: { tipo: 'dinamite', w: 3, h: 3, valore: 0, penalita: PENALITA_DINAMITE, emoji: '🧨', nome: 'Dinamite' },
};

export const indiceDaCoord = (cx, cy) => (cx >= 0 && cx < COLS && cy >= 0 && cy < RIGHE ? cy * COLS + cx : -1);
export const coordDaIndice = (idx) => [idx % COLS, Math.floor(idx / COLS)];

export function celleOggetto(obj) {
  const out = [];
  for (let dy = 0; dy < obj.h; dy++) {
    for (let dx = 0; dx < obj.w; dx++) {
      out.push((obj.y + dy) * COLS + (obj.x + dx));
    }
  }
  return out;
}

export function oggettoInCella(lastra, cx, cy) {
  for (const obj of lastra.oggetti) {
    if (cx >= obj.x && cx < obj.x + obj.w && cy >= obj.y && cy < obj.y + obj.h) return obj;
  }
  return null;
}

function siSovrapponeConMargine(a, b, margine = 1) {
  return !(
    a.x + a.w + margine <= b.x ||
    b.x + b.w + margine <= a.x ||
    a.y + a.h + margine <= b.y ||
    b.y + b.h + margine <= a.y
  );
}

// Posizioni deterministiche di ripiego se il piazzamento casuale non convergesse.
const RIP_STANDARD = [
  [1, 1], [6, 1], [11, 1], [2, 7], [11, 7],
];
const RIP_FARAONE = [
  [0, 1], [5, 1], [11, 1], [0, 7], [6, 7], [12, 7],
];

// Genera la lastra #indiceLastra in modo 100% deterministico da `seme`.
// Tutti i giocatori vedono la stessa identica sequenza di lastre.
export function generaLastra(seme, indiceLastra = 0, cameraFaraone = false) {
  const r = seeded((Math.imul(seme | 0, 1) + indiceLastra * 7919) >>> 0);
  const listaTipi = cameraFaraone
    ? ['scarabeo', 'scarabeo', 'maschera', 'anfora', 'dinamite', 'dinamite']
    : ['scarabeo', 'maschera', 'anfora', 'dinamite', 'dinamite'];

  let oggetti = [];
  let piazzato = false;

  for (let tentativo = 0; tentativo < 20 && !piazzato; tentativo++) {
    oggetti = [];
    piazzato = true;
    for (let i = 0; i < listaTipi.length; i++) {
      const def = TIPI_OGGETTO[listaTipi[i]];
      let ok = false;
      for (let prova = 0; prova < 180; prova++) {
        const x = r.int(0, COLS - def.w);
        const y = r.int(0, RIGHE - def.h);
        const cand = { x, y, w: def.w, h: def.h };
        if (oggetti.every((altro) => !siSovrapponeConMargine(cand, altro, 1))) {
          oggetti.push({
            id: i,
            ...def,
            x,
            y,
            estratto: false,
            esplosa: false,
          });
          ok = true;
          break;
        }
      }
      if (!ok) {
        piazzato = false;
        break;
      }
    }
  }

  if (!piazzato) {
    // Disposizione di sicurezza con distanze >= 1 cella e tipi mescolati.
    const slot = (cameraFaraone ? RIP_FARAONE : RIP_STANDARD).map(([x, y]) => [x, y]);
    for (let i = slot.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [slot[i], slot[j]] = [slot[j], slot[i]];
    }
    oggetti = listaTipi.map((tipo, i) => {
      const def = TIPI_OGGETTO[tipo];
      const [sx, sy] = slot[i];
      const x = Math.min(sx, COLS - def.w);
      const y = Math.min(sy, RIGHE - def.h);
      return { id: i, ...def, x, y, estratto: false, esplosa: false };
    });
  }

  // Strato iniziale: sabbia ovunque (1), poi macchie organiche di roccia (2) tra il 35% e il 45%.
  const strato = new Array(TOT_CELLE).fill(STRATO_SABBIA);
  let rocce = 0;
  const target = r.int(Math.round(TOT_CELLE * 0.36), Math.round(TOT_CELLE * 0.44));

  const mettiRoccia = (cx, cy) => {
    const idx = indiceDaCoord(cx, cy);
    if (idx < 0 || strato[idx] === STRATO_ROCCIA) return;
    strato[idx] = STRATO_ROCCIA;
    rocce++;
  };

  // Favorisce la crosta di roccia sopra i reperti più ricchi (scarabei e maschera).
  for (const obj of oggetti) {
    if (obj.tipo === 'scarabeo' || obj.tipo === 'maschera') {
      const centroX = obj.x + r.int(0, obj.w - 1);
      const centroY = obj.y + r.int(0, obj.h - 1);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (rocce < target && r.next() < (dx === 0 && dy === 0 ? 0.95 : 0.65)) {
            mettiRoccia(centroX + dx, centroY + dy);
          }
        }
      }
    }
  }

  // Macchie organiche sparse fino al bersaglio 36–44%.
  let guardia = 0;
  while (rocce < target && guardia++ < 400) {
    const bx = r.int(0, COLS - 1);
    const by = r.int(0, RIGHE - 1);
    const raggio = r.int(1, 2);
    for (let dy = -raggio; dy <= raggio && rocce < target; dy++) {
      for (let dx = -raggio; dx <= raggio && rocce < target; dx++) {
        if (Math.hypot(dx, dy) <= raggio + 0.25 && r.next() < 0.72) {
          mettiRoccia(bx + dx, by + dy);
        }
      }
    }
  }

  return {
    indice: indiceLastra,
    cameraFaraone: !!cameraFaraone,
    cols: COLS,
    righe: RIGHE,
    strato,
    oggetti,
  };
}

export function nuovoScavatore(seme, indiceLastra = 0, cameraFaraone = false) {
  return {
    seme,
    indiceLastra,
    lastra: generaLastra(seme, indiceLastra, cameraFaraone),
    punti: 0,
    repertiEstratti: 0,
    repertiMuseo: [], // [{ tipo, emoji, valore }]
    esplosioniTotali: 0,
    esplosioniLastra: 0,
    blocco: 0, // stordimento residuo da dinamite (s)
    transizione: 0, // pausa breve al cambio lastra (s)
    gettoni: MAX_SPAZZOLA_RAFFICA,
    ultimoT: null,
  };
}

export function aggiornaScavatore(gioc, dt) {
  if (gioc.blocco > 0) gioc.blocco = Math.max(0, gioc.blocco - dt);
  if (gioc.transizione > 0) gioc.transizione = Math.max(0, gioc.transizione - dt);
  if (gioc.ultimoT === null) {
    gioc.gettoni = Math.min(MAX_SPAZZOLA_RAFFICA, gioc.gettoni + dt * MAX_CELLE_SPAZZOLA_SEC);
  }
}

export function progressoLastra(lastra) {
  let trovati = 0;
  let totali = 0;
  for (const obj of lastra.oggetti) {
    if (obj.tipo === 'dinamite') continue;
    totali++;
    if (obj.estratto) trovati++;
  }
  return { trovati, totali };
}

function ricaricaGettoni(gioc, t) {
  if (t == null || !Number.isFinite(t)) return;
  if (gioc.ultimoT == null) {
    gioc.ultimoT = t;
    return;
  }
  const dt = Math.max(0, t - gioc.ultimoT);
  gioc.ultimoT = Math.max(gioc.ultimoT, t);
  gioc.gettoni = Math.min(MAX_SPAZZOLA_RAFFICA, gioc.gettoni + dt * MAX_CELLE_SPAZZOLA_SEC);
}

function esplodiDinamite(gioc, obj) {
  obj.esplosa = true;
  gioc.punti = Math.max(0, gioc.punti - PENALITA_DINAMITE);
  gioc.esplosioniTotali++;
  gioc.esplosioniLastra++;
  gioc.blocco = T_BLOCCO_BOOM;
  for (const idx of celleOggetto(obj)) {
    gioc.lastra.strato[idx] = STRATO_PULITO;
  }
  return {
    id: obj.id,
    emoji: obj.emoji,
    nome: obj.nome,
    penalita: PENALITA_DINAMITE,
  };
}

export function contaScoperte(lastra, obj) {
  let scoperte = 0;
  const tot = obj.w * obj.h;
  for (let dy = 0; dy < obj.h; dy++) {
    for (let dx = 0; dx < obj.w; dx++) {
      if (lastra.strato[(obj.y + dy) * COLS + (obj.x + dx)] === STRATO_PULITO) scoperte++;
    }
  }
  return { scoperte, tot };
}

export function verificaOggetti(gioc, t = null) {
  const lastra = gioc.lastra;
  const estratti = [];
  const esplosioni = [];
  let allertaDinamiti = 0;

  for (const obj of lastra.oggetti) {
    if (obj.tipo === 'dinamite') {
      if (obj.esplosa) continue;
      const { scoperte } = contaScoperte(lastra, obj);
      if (scoperte >= SOGLIA_DINAMITE) {
        esplosioni.push(esplodiDinamite(gioc, obj));
      } else if (scoperte >= 1) {
        allertaDinamiti++;
      }
    } else {
      if (obj.estratto) continue;
      const { scoperte, tot } = contaScoperte(lastra, obj);
      if (scoperte / tot >= SOGLIA_REPERTO - 1e-9) {
        obj.estratto = true;
        gioc.punti += obj.valore;
        gioc.repertiEstratti++;
        gioc.repertiMuseo.push({ tipo: obj.tipo, emoji: obj.emoji, valore: obj.valore });
        for (const idx of celleOggetto(obj)) {
          lastra.strato[idx] = STRATO_PULITO;
        }
        estratti.push({
          id: obj.id,
          tipo: obj.tipo,
          emoji: obj.emoji,
          nome: obj.nome,
          valore: obj.valore,
        });
      }
    }
  }

  let cambioLastra = false;
  let scavoPulito = false;
  const prog = progressoLastra(lastra);
  if (prog.totali > 0 && prog.trovati === prog.totali) {
    cambioLastra = true;
    scavoPulito = gioc.esplosioniLastra === 0;
    if (scavoPulito) gioc.punti += BONUS_SCAVO_PULITO;
    gioc.indiceLastra++;
    gioc.esplosioniLastra = 0;
    gioc.transizione = T_CAMBIO_LASTRA;
    const cameraFaraone = t != null ? t >= T_CAMERA_FARAONE : lastra.cameraFaraone;
    gioc.lastra = generaLastra(gioc.seme, gioc.indiceLastra, cameraFaraone);
    allertaDinamiti = 0;
  }

  return { estratti, esplosioni, cambioLastra, scavoPulito, allertaDinamiti };
}

export function applicaPicconata(gioc, cx, cy, t = null) {
  const x = Math.floor(Number(cx));
  const y = Math.floor(Number(cy));
  const centro = indiceDaCoord(x, y);
  if (centro < 0 || gioc.blocco > 0 || gioc.transizione > 0) {
    return { ok: false, crepate: [], pulite: [], estratti: [], esplosioni: [], cambioLastra: false, scavoPulito: false, allertaDinamiti: 0 };
  }

  const lastra = gioc.lastra;
  const eraRoccia = lastra.strato[centro] === STRATO_ROCCIA;
  const eraSabbia = lastra.strato[centro] === STRATO_SABBIA;
  const objCentro = oggettoInCella(lastra, x, y);

  // Picconata diretta sopra una dinamite senza crosta di roccia -> esplosione istantanea!
  if (!eraRoccia && objCentro && objCentro.tipo === 'dinamite' && !objCentro.esplosa) {
    const boom = esplodiDinamite(gioc, objCentro);
    return {
      ok: true,
      cx: x,
      cy: y,
      crepate: [],
      pulite: celleOggetto(objCentro),
      estratti: [],
      esplosioni: [boom],
      cambioLastra: false,
      scavoPulito: false,
      allertaDinamiti: 0,
    };
  }

  const crepate = [];
  const pulite = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const idx = indiceDaCoord(x + dx, y + dy);
      if (idx < 0) continue;
      if (lastra.strato[idx] === STRATO_ROCCIA) {
        lastra.strato[idx] = STRATO_SABBIA;
        crepate.push(idx);
      }
    }
  }
  if (eraSabbia) {
    lastra.strato[centro] = STRATO_PULITO;
    pulite.push(centro);
  }

  const ver = verificaOggetti(gioc, t);
  return {
    ok: true,
    cx: x,
    cy: y,
    crepate,
    pulite,
    ...ver,
  };
}

export function applicaSpazzolata(gioc, listaIndici, t = null) {
  if (!Array.isArray(listaIndici) || !listaIndici.length || gioc.blocco > 0 || gioc.transizione > 0) {
    return { ok: false, pulite: [], bloccateRoccia: 0, estratti: [], esplosioni: [], cambioLastra: false, scavoPulito: false, allertaDinamiti: 0 };
  }

  ricaricaGettoni(gioc, t);
  const lastra = gioc.lastra;
  const visti = new Set();
  const pulite = [];
  let bloccateRoccia = 0;

  for (const raw of listaIndici) {
    const idx = Math.floor(Number(raw));
    if (!Number.isFinite(idx) || idx < 0 || idx >= TOT_CELLE || visti.has(idx)) continue;
    visti.add(idx);
    if (lastra.strato[idx] === STRATO_ROCCIA) {
      bloccateRoccia++;
      continue;
    }
    if (lastra.strato[idx] === STRATO_SABBIA) {
      if (gioc.gettoni < 1) break;
      gioc.gettoni -= 1;
      lastra.strato[idx] = STRATO_PULITO;
      pulite.push(idx);
    }
  }

  if (!pulite.length) {
    return { ok: false, pulite, bloccateRoccia, estratti: [], esplosioni: [], cambioLastra: false, scavoPulito: false, allertaDinamiti: 0 };
  }

  const ver = verificaOggetti(gioc, t);
  return {
    ok: true,
    pulite,
    bloccateRoccia,
    ...ver,
  };
}

// Spareggio finale: a parità di punti vince chi ha estratto più reperti.
export const punteggioFinale = (gioc) => gioc.punti + gioc.repertiEstratti * 0.01;
export const dettaglioFinale = (gioc) => `${gioc.punti} pt (${gioc.repertiEstratti} reperti)`;
