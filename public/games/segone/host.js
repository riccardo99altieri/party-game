// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

// Tira e Molla: coppie ai due capi dello stesso segone, alla sagra del paese. Regole in regole.js.

import { TAU, clamp, ease, fmtNum } from '../../shared/util.js';
import { gauss } from '../cpu.js';
import {
  MANCHE, TEMPO_BANDA, T_COPPIE, T_MANCHE, T_ESITO, CORSA_FETTA, COMPARE,
  totale, nuovoSegatore, passoSegatore,
  creaPartita, iniziaManche, capoDi, muovi, passoPartita, fascia, arrotonda, punteggi,
} from './regole.js';

// misure di un riquadro in coordinate locali (si scala tutto insieme)
const CW = 520;
const CH = 400;
const CENTRO = CW / 2;
const Y_PEZZO = 258;
const R_PEZZO = 80;
const CORSA_PX = 80; // quanto si sposta un manico da un estremo all'altro
const PIEDI = 352;

// i tre pezzi da affettare: salame, forma di formaggio, tronco
const PEZZI = [
  { segatura: ['#fecaca', '#ef4444', '#fff'], fetta: '#b91c1c', bordo: '#7f1d1d' },
  { segatura: ['#fef3c7', '#fbbf24', '#fff'], fetta: '#fbbf24', bordo: '#d97706' },
  { segatura: ['#fde68a', '#d6a15e', '#a86f36'], fetta: '#d6a15e', bordo: '#5b3a1a' },
];

// il cielo della sagra: pomeriggio, tramonto, sera
const CIELI = [
  { alto: '#38bdf8', basso: '#fde68a', colline: ['#4d7c0f', '#3f6212'], luce: 0.55 },
  { alto: '#c2410c', basso: '#fcd34d', colline: ['#66590f', '#4a4310'], luce: 0.75 },
  { alto: '#1e1b4b', basso: '#9d174d', colline: ['#14321f', '#0d2417'], luce: 1 },
];

export default {
  id: 'segone',
  nome: 'Tira e Molla',
  emoji: '🪚',
  colore: '#a16207',
  descrizione: 'In coppia ai due capi della stessa sega: andate a tempo o la lama si incastra!',
  comeSiGioca: [
    'A ogni manche hai un compagno diverso: siete ai due capi della stessa sega!',
    'Trascina il pollice avanti e indietro INSIEME a lui, a tempo con la banda: urlate TIRA! e MOLLA!',
    'Fuori tempo la lama si piega e… TWANG! Tre manche, si sommano le tue fette: l’ultima vale doppio',
  ],
  controllo: 'sega',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const ids = ctx.giocatori.map((p) => p.id);
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const partita = creaPartita(ids, Math.floor(Math.random() * 1e9));
  const celle = ctx.griglia(Math.ceil(ids.length / 2), 30, 150, W - 60, 900, { rapporto: CW / CH, spazio: 18 });
  let riquadri = [];
  let fase = 'attesa'; // attesa | coppie | sega | esito
  let tFase = 0;
  let t = 0;
  let finito = false;
  let banda = 0; // giri di metronomo
  let battuta = -1;
  let tira = 0; // quanto restano accese le scritte della banda
  let molla = 0;
  let suono = 0; // il rumore della sega, ogni tanto
  const bordi = new Map(); // id -> { v: ultima fascia mandata, t: quando }

  const umano = (id) => id !== null && !perId.get(id).bot;
  const scriviA = (id, d) => {
    if (umano(id)) ctx.invia(id, d);
  };

  function vistaDi(id) {
    const q = capoDi(partita, id);
    const p = q.altro.id === null ? null : perId.get(q.altro.id);
    return {
      fase,
      manche: partita.manche,
      compagno: p ? { nome: p.nome, av: p.av, colore: p.colore } : null,
      fette: arrotonda(q.capo.fette),
      // nell'ultima manche il totale resta segreto fino ai risultati
      totale: partita.manche < MANCHE - 1 ? arrotonda(partita.somma[id]) : null,
    };
  }
  const mandaViste = () => ids.forEach((id) => ctx.vista(id, vistaDi(id)));

  function nuoviRiquadri() {
    riquadri = partita.coppie.map(() => ({ polvere: 0, cadute: [], scossa: 0 }));
  }
  nuoviRiquadri();

  function entra(nuova) {
    fase = nuova;
    tFase = 0;
    if (fase === 'coppie') {
      if (partita.manche === MANCHE - 1) sfx.segnale();
    } else if (fase === 'sega') {
      banda = 0;
      battuta = -1;
      bordi.clear();
      sfx.via();
    }
    mandaViste();
  }

  function termina() {
    if (finito) return;
    finito = true;
    ctx.fine({ punteggi: punteggi(partita), fmt: (v) => `${fmtNum(v, 1)} fette` });
  }

  // il punto dello schermo che corrisponde a (x, y) del riquadro i
  const suTv = (i, x, y) => {
    const c = celle[i];
    return [c.x + (x * c.w) / CW, c.y + (y * c.w) / CW];
  };
  const altezzaSega = (sega) => 228 + (sega.corsa / CORSA_FETTA) * 94;

  function passo(dt) {
    const prima = partita.coppie.map((c) => totale(c.sega));
    const eventi = passoPartita(partita, dt, { connesso: ctx.connesso, gauss });
    for (const e of eventi) {
      const coppia = partita.coppie[e.i];
      const r = riquadri[e.i];
      if (e.tipo === 'fetta') {
        sfx.pop();
        const [x, y] = suTv(e.i, CENTRO, 150);
        fx.testo(x, y, '+1 fetta!', { colore: '#4cd97b', dim: 40 });
        r.cadute.push(0);
        coppia.capi.forEach((c) => scriviA(c.id, { fetta: 1 }));
      } else if (e.tipo === 'strappo') {
        sfx.zap();
        const [x, y] = suTv(e.i, CENTRO, 150);
        fx.testo(x, y, 'TWANG!', { colore: '#ff4d6d', dim: 60 });
        fx.scuoti(4);
        coppia.capi.forEach((c) => scriviA(c.id, { strappo: 1 }));
      } else if (e.tipo === 'aiuto') scriviA(coppia.capi[e.lato].id, { aiuto: 1 });
    }
    suono -= dt;
    partita.coppie.forEach((coppia, i) => {
      const r = riquadri[i];
      const { sega } = coppia;
      // segatura dove la lama lavora
      r.polvere -= dt;
      if (totale(sega) - prima[i] > 0.0005) {
        if (r.polvere <= 0) {
          r.polvere = 0.12;
          const [x, y] = suTv(i, CENTRO + (sega.lama - 0.5) * 40, altezzaSega(sega) + 14);
          fx.particelle(x, y, { n: 2, colori: PEZZI[partita.manche].segatura, vel: 160, vita: 0.35 });
        }
        if (suono <= 0) {
          suono = 1.1;
          sfx.lancio();
        }
      }
      // il bordo colorato sul telefono: solo quando cambia
      const v = fascia(sega);
      for (const c of coppia.capi) {
        if (!umano(c.id)) continue;
        const b = bordi.get(c.id);
        if (b && (b.v === v || partita.t - b.t < 0.25)) continue;
        bordi.set(c.id, { v, t: partita.t });
        ctx.invia(c.id, { resa: v });
      }
    });
    // la banda del paese: un-pà, un-pà
    banda += TEMPO_BANDA[partita.manche] * dt;
    const k = Math.floor(banda * 2 - 0.5);
    if (k !== battuta) {
      battuta = k;
      if (k >= 0) {
        const aDestra = k % 2 === 0;
        if (aDestra) molla = 0.2;
        else tira = 0.2;
        sfx.punto(aDestra ? 7 : 0);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function sfondo(g) {
    const cielo = CIELI[fase === 'attesa' ? 0 : partita.manche];
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, cielo.alto);
    grd.addColorStop(1, cielo.basso);
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // colline
    cielo.colline.forEach((colore, i) => {
      const base = 850 + i * 90;
      g.fillStyle = colore;
      g.beginPath();
      g.moveTo(0, base);
      for (let x = 0; x < W; x += 480) g.quadraticCurveTo(x + 240, base - 190 + ((x / 480 + i) % 2) * 80, x + 480, base);
      g.lineTo(W, H);
      g.lineTo(0, H);
      g.closePath();
      g.fill();
    });
    // bancarelle con la tenda a righe
    for (let i = 0; i < 7; i++) {
      const x = 40 + i * 275;
      g.fillStyle = '#5b3a1a';
      g.fillRect(x + 10, 1000, 14, 80);
      g.fillRect(x + 176, 1000, 14, 80);
      g.fillRect(x, 1040, 200, 40);
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? '#fff7ed' : i % 2 ? '#2563eb' : '#dc2626';
        g.beginPath();
        g.moveTo(x + k * 25, 970);
        g.lineTo(x + (k + 1) * 25, 970);
        g.lineTo(x + (k + 1) * 25, 1004);
        g.arc(x + k * 25 + 12.5, 1004, 12.5, 0, Math.PI);
        g.closePath();
        g.fill();
      }
    }
    // festoni di lampadine
    const colori = ['#fde047', '#fb7185', '#67e8f9', '#86efac'];
    for (let f = 0; f < 4; f++) {
      const x0 = f * 480;
      g.strokeStyle = 'rgba(27,16,48,0.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x0, 118);
      g.quadraticCurveTo(x0 + 240, 200, x0 + 480, 118);
      g.stroke();
      for (let i = 1; i < 8; i++) {
        const k = i / 8;
        const x = x0 + 480 * k;
        const y = 118 + 164 * k * (1 - k) + 9;
        const acceso = 0.75 + 0.25 * Math.sin(t * 3 + i + f * 2);
        g.globalAlpha = 0.25 * cielo.luce * acceso;
        g.fillStyle = colori[i % 4];
        g.beginPath();
        g.arc(x, y, 24, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
        g.beginPath();
        g.arc(x, y, 8, 0, TAU);
        g.fill();
      }
    }
  }

  function pezzo(g, manche) {
    const cavalletto = () => {
      g.strokeStyle = '#3f2a14';
      g.lineWidth = 13;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(CENTRO - 58, 312);
      g.lineTo(CENTRO - 86, 358);
      g.moveTo(CENTRO + 58, 312);
      g.lineTo(CENTRO + 86, 358);
      g.stroke();
    };
    const tondo = (r, colore) => {
      g.beginPath();
      g.arc(CENTRO, Y_PEZZO, r, 0, TAU);
      g.fillStyle = colore;
      g.fill();
    };
    cavalletto();
    tondo(R_PEZZO, PEZZI[manche].bordo);
    if (manche === 0) {
      tondo(R_PEZZO - 8, '#c2313b');
      g.fillStyle = '#fff1f2';
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4;
        const d = Math.sqrt((i + 0.5) / 22) * (R_PEZZO - 20);
        g.beginPath();
        g.arc(CENTRO + Math.cos(a) * d, Y_PEZZO + Math.sin(a) * d, 4 + (i % 3) * 2, 0, TAU);
        g.fill();
      }
    } else if (manche === 1) {
      tondo(R_PEZZO - 9, '#fcd34d');
      g.fillStyle = '#d99a1b';
      for (const [dx, dy, r] of [[-32, -28, 15], [28, -36, 9], [36, 10, 17], [-8, 16, 11], [-44, 24, 8], [8, 48, 13], [4, -6, 6]]) {
        g.beginPath();
        g.arc(CENTRO + dx, Y_PEZZO + dy, r, 0, TAU);
        g.fill();
      }
    } else {
      tondo(R_PEZZO - 10, '#d6a15e');
      g.strokeStyle = '#a86f36';
      g.lineWidth = 3;
      for (let r = 12; r < R_PEZZO - 14; r += 13) {
        g.beginPath();
        g.ellipse(CENTRO + r * 0.08, Y_PEZZO, r * 1.04, r, 0.2, 0, TAU);
        g.stroke();
      }
    }
    g.beginPath();
    g.arc(CENTRO, Y_PEZZO, R_PEZZO, 0, TAU);
    g.lineWidth = manche === 2 ? 8 : 4;
    g.strokeStyle = manche === 2 ? '#ffd23f' : '#1b1030';
    g.stroke();
  }

  // la parte di pezzo già passata dalla lama resta in ombra
  function taglio(g, y) {
    g.save();
    g.beginPath();
    g.arc(CENTRO, Y_PEZZO, R_PEZZO - 3, 0, TAU);
    g.clip();
    g.fillStyle = 'rgba(20,10,30,0.28)';
    g.fillRect(CENTRO - R_PEZZO, Y_PEZZO - R_PEZZO, R_PEZZO * 2, y - (Y_PEZZO - R_PEZZO));
    g.restore();
  }

  function alone(g, x, y, sega) {
    const colore = sega.incastro > 0 || sega.resa <= 0.4 ? '255,77,109' : sega.resa > 0.8 ? '76,217,123' : '255,210,63';
    g.save();
    g.translate(x, y);
    g.scale(1, 0.5);
    const grd = g.createRadialGradient(0, 0, 60, 0, 0, 230);
    grd.addColorStop(0, `rgba(${colore},0.85)`);
    grd.addColorStop(1, `rgba(${colore},0)`);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, 230, 0, TAU);
    g.fill();
    g.restore();
  }

  // Il segone, con un manico verticale a ogni capo.
  function segone(g, xa, xb, y, piega) {
    const mx = (xa + xb) / 2;
    g.beginPath();
    g.moveTo(xa, y - 9);
    g.quadraticCurveTo(mx, y - 9 + piega, xb, y - 9);
    g.lineTo(xb, y + 11);
    g.quadraticCurveTo(mx, y + 11 + piega, xa, y + 11);
    g.closePath();
    g.fillStyle = '#dbe4ee';
    g.fill();
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeStyle = '#334155';
    g.stroke();
    // i denti
    g.fillStyle = '#94a3b8';
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const punto = (k) => [(1 - k) ** 2 * xa + 2 * (1 - k) * k * mx + k * k * xb, y + 11 + 2 * (1 - k) * k * piega];
      const [x1, y1] = punto(i / 20);
      const [x2, y2] = punto((i + 1) / 20);
      g.moveTo(x1, y1);
      g.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 11);
      g.lineTo(x2, y2);
    }
    g.fill();
    g.stroke();
    for (const x of [xa, xb]) {
      g.beginPath();
      g.roundRect(x - 10, y - 50, 20, 100, 10);
      g.fillStyle = '#a16207';
      g.fill();
      g.strokeStyle = '#1b1030';
      g.stroke();
    }
  }

  function fettina(g, x, y, manche) {
    g.beginPath();
    g.ellipse(x, y, 19, 13, 0, 0, TAU);
    g.fillStyle = PEZZI[manche].fetta;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = PEZZI[manche].bordo;
    g.stroke();
  }

  // Un lato della sega: chi la tiene (o il Compare al suo posto).
  function segatore(g, capo, lato, sega) {
    const dir = lato === 0 ? 1 : -1;
    const casa = lato === 0 ? 72 : CW - 72;
    const persona = capo.aiuto ? COMPARE : perId.get(capo.id);
    let x = casa + (capo.x - 0.5) * CORSA_PX;
    let posa = { pose: 'pugno', dir, espr: sega.tensione > 0.35 ? 'arrabbiato' : 'felice', look: [dir, 0] };
    if (fase === 'coppie' || fase === 'attesa') {
      const k = fase === 'attesa' ? 0 : ease.outCubic(clamp(tFase / 1.6, 0, 1));
      x = casa - dir * (1 - k) * 150;
      posa = k < 1 ? { pose: 'run', dir } : { pose: 'cheer' };
    } else if (fase === 'sega' && sega.incastro > 0) posa = { pose: 'hit' };
    else if (fase === 'esito') posa = { pose: 'cheer' };
    ctx.avatar(g, persona.av, x, PIEDI, 170, { t: t + lato * 0.7, ...posa });
  }

  function riquadro(g, i, capolista) {
    const c = celle[i];
    const coppia = partita.coppie[i];
    const r = riquadri[i];
    const { sega, capi } = coppia;
    const manche = partita.manche;
    ctx.pannello(g, c.x, c.y, c.w, c.h, {
      r: 24,
      colore: capolista ? 'rgba(120,80,5,0.82)' : 'rgba(45,25,12,0.66)',
      bordo: capolista || manche === MANCHE - 1 ? '#ffd23f' : 'rgba(255,237,213,0.45)',
      lw: capolista ? 8 : 4,
    });
    g.save();
    g.beginPath();
    g.roundRect(c.x, c.y, c.w, c.h, 24);
    g.clip();
    g.translate(c.x, c.y);
    g.scale(c.w / CW, c.w / CW);

    const inSega = fase === 'sega' || fase === 'esito';
    const xa = 120 + (capi[0].x - 0.5) * CORSA_PX;
    const xb = CW - 120 + (capi[1].x - 0.5) * CORSA_PX;
    let y = altezzaSega(sega);
    let piega = sega.tensione * 34;
    if (sega.incastro > 0 && fase === 'sega') piega = Math.sin(t * 55) * 30;
    else if (sega.tensione > 0.45) y += Math.sin(t * 48) * sega.tensione * 4;

    if (fase === 'sega') alone(g, (xa + xb) / 2, y, sega);
    capi.forEach((capo, lato) => segatore(g, capo, lato, sega));
    pezzo(g, manche);
    if (inSega) {
      taglio(g, y);
      segone(g, xa, xb, y, piega);
    } else segone(g, 150, CW - 150, 164, 0);

    // le fette tagliate si impilano davanti
    const quante = Math.min(sega.fette - r.cadute.length, 9);
    for (let k = 0; k < quante; k++) fettina(g, CENTRO + (k - (quante - 1) / 2) * 12, 374, manche);
    for (const eta of r.cadute) {
      const k = clamp(eta / 0.45, 0, 1);
      fettina(g, CENTRO - 70 * Math.sin(k * Math.PI), 260 + 114 * k * k, manche);
    }

    if (fase === 'sega') {
      ctx.testo(g, sega.fette, CENTRO, 62, { dim: 96, colore: '#fff' });
      ctx.testo(g, sega.fette === 1 ? 'fetta' : 'fette', CENTRO, 122, { dim: 30, colore: '#fde68a' });
    } else if (fase === 'esito') {
      if (capolista) ctx.testo(g, '👑', CENTRO, 40, { dim: 56 });
      ctx.testo(g, `${fmtNum(totale(sega), 1)} fette`, CENTRO, capolista ? 108 : 80, { dim: 62, colore: capolista ? '#ffd23f' : '#fff' });
    } else ctx.testo(g, '🤝', CENTRO, 80, { dim: 80 });

    capi.forEach((capo, lato) => {
      const x = lato === 0 ? 100 : CW - 100;
      const p = capo.id === null ? null : perId.get(capo.id);
      const nome = !p ? 'Compare 🤠' : capo.aiuto ? `🤠 ${p.nome}` : p.nome;
      ctx.etichetta(g, nome, x, 379, p ? p.colore : COMPARE.colore, { dim: 25, maxW: 165 });
    });
    g.restore();
  }

  // In alto: la banda, "trovatevi" o la classifica.
  function testata(g) {
    const manche = partita.manche;
    ctx.barraTempo(g, fase === 'sega' ? T_MANCHE - partita.t : fase === 'esito' ? 0 : T_MANCHE, T_MANCHE, { y: 14, h: 22 });
    ctx.pannello(g, 30, 16, 260, 68, { r: 34 });
    ctx.testo(g, `Manche ${manche + 1}/${MANCHE}`, 160, 51, { dim: 38 });
    if (manche === MANCHE - 1) {
      ctx.pannello(g, W - 330, 16, 300, 68, { r: 34, colore: 'rgba(161,98,7,0.9)', bordo: '#ffd23f' });
      ctx.testo(g, '⭐ VALE DOPPIO', W - 180, 51, { dim: 32, colore: '#fff3b0' });
    }
    if (fase === 'sega') {
      ctx.pannello(g, W / 2 - 350, 74, 700, 56, { r: 28, colore: 'rgba(40,20,10,0.8)', bordo: '#fde68a' });
      const x = W / 2 - 350 + 700 * (0.5 + 0.44 * Math.sin(TAU * banda));
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.arc(x, 102, 22, 0, TAU);
      g.fill();
      ctx.testo(g, '⬅️ TIRA!', W / 2 - 475, 102, { dim: tira > 0 ? 54 : 40, colore: tira > 0 ? '#ffd23f' : 'rgba(255,255,255,0.6)' });
      ctx.testo(g, 'MOLLA! ➡️', W / 2 + 485, 102, { dim: molla > 0 ? 54 : 40, colore: molla > 0 ? '#ffd23f' : 'rgba(255,255,255,0.6)' });
    } else if (fase === 'esito') {
      if (manche === MANCHE - 1) ctx.testo(g, '🤫 Chi avrà vinto la sagra?', W / 2, 98, { dim: 50, colore: '#ffd23f' });
      else {
        const primi = [...ids].sort((a, b) => partita.somma[b] - partita.somma[a]).slice(0, 5);
        const riga = primi.map((id, i) => `${i + 1}. ${perId.get(id).nome} ${fmtNum(partita.somma[id], 1)}`).join('   ');
        ctx.testo(g, `🏆 ${riga}`, W / 2, 98, { dim: 36, maxW: W - 80 });
      }
    } else if (manche === MANCHE - 1) {
      ctx.testo(g, '🪵 IL TRONCO DELLA SAGRA! VALE DOPPIO!', W / 2, 98, { dim: 54, colore: '#ffd23f' });
    } else ctx.testo(g, '🤝 Trova il tuo compagno!', W / 2, 98, { dim: 54 });
  }

  mandaViste();

  return {
    inizia() {
      entra('coppie');
    },

    aggiorna(dt) {
      t += dt;
      tira = Math.max(0, tira - dt);
      molla = Math.max(0, molla - dt);
      for (const r of riquadri) r.cadute = r.cadute.map((eta) => eta + dt).filter((eta) => eta < 0.45);
      if (finito || fase === 'attesa') return;
      tFase += dt;
      if (fase === 'coppie') {
        if (tFase >= T_COPPIE) entra('sega');
      } else if (fase === 'sega') {
        passo(dt);
        if (partita.t >= T_MANCHE) entra('esito');
      } else if (tFase >= T_ESITO) {
        if (partita.manche < MANCHE - 1) {
          iniziaManche(partita, partita.manche + 1);
          nuoviRiquadri();
          entra('coppie');
        } else termina();
      }
    },

    disegna(g) {
      sfondo(g);
      const migliore = Math.max(...partita.coppie.map((c) => totale(c.sega)));
      for (let i = 0; i < partita.coppie.length; i++) {
        riquadro(g, i, fase === 'esito' && migliore > 0 && totale(partita.coppie[i].sega) > migliore - 0.05);
      }
      testata(g);
    },

    input(id, d) {
      if (fase !== 'sega' || finito || typeof d?.s !== 'number') return;
      muovi(partita, id, d.s);
    },

    // Una sola difficoltà: va a tempo e si corregge guardando il compagno sulla TV.
    bot(id, dt) {
      if (fase !== 'sega' || finito) return;
      const q = capoDi(partita, id);
      if (!q) return;
      const cpu = ctx.cpu(id);
      const m = cpu.mem;
      const hz = TEMPO_BANDA[partita.manche];
      if (m.manche !== partita.manche) {
        m.manche = partita.manche;
        m.sega = nuovoSegatore(hz, cpu.num(0.42, 0.47));
      }
      this.input(id, { s: passoSegatore(m.sega, q.altro.x, partita.t, dt, hz, cpu.gauss) });
    },
  };
}
