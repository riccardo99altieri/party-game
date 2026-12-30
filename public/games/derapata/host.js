// Tutto di Traverso: gara di kart vista dall'alto, 3 giri, due pedali e tante derapate.
// Le regole (pista, fisica, turbo, classifica) sono in regole.js, il pilota delle CPU in mente.js.
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

import { TAU, clamp, shade } from '../../shared/util.js';
import {
  GIRI_TOT, MEZZA_PISTA, T_FANTASMA, T_TESTACODA,
  nuovoMondo, passoMondo, puntoPista, ordine, classificaFinale, tempoRimasto,
} from './regole.js';
import { guidaBot } from './mente.js';

const BLU = '#38bdf8';
const ORO = '#facc15';
const MAX_SEGNI = 180;
const VITA_SEGNI = 5;
const PASSO = 1 / 60; // passo massimo della fisica

export default {
  id: 'derapata',
  nome: 'Tutto di Traverso',
  emoji: '🏎️',
  colore: '#ef4444',
  descrizione: 'Sterza coi due pollici, premi tutti e due insieme in curva per derapare e scatena il Mini-Turbo!',
  comeSiGioca: [
    'Il kart accelera da solo: tieni premuto a SINISTRA o a DESTRA sul telefono per curvare',
    'Mentre curvi, premi ANCHE l’altro pollice (tutti e due insieme!) per DERAPARE e caricare scintille blu e oro!',
    'Rilascia il pollice esterno per schizzare col Mini-Turbo: evita le macchie d’olio, vince chi finisce 3 giri!',
  ],
  controllo: 'pedali',
  crea,
};

// ---------------------------------------------------------------------------
// Lo stadio: si disegna una volta sola su un canvas a parte

function albero(g, x, y, r) {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.arc(x + 7, y + 9, r, 0, TAU);
  g.fill();
  for (const [k, c] of [[1, '#14532d'], [0.75, '#166534'], [0.42, '#22893f']]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x - r * (1 - k) * 0.35, y - r * (1 - k) * 0.35, r * k, 0, TAU);
    g.fill();
  }
}

function tribuna(g, x, y, w, h) {
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.fillRect(x + 8, y + 10, w, h);
  g.fillStyle = '#475569';
  g.fillRect(x, y, w, h);
  const colori = ['#ef4444', '#facc15', '#38bdf8', '#f8fafc', '#a855f7', '#fb923c', '#4ade80'];
  let i = 0;
  for (let yy = y + 14; yy < y + h - 6; yy += 19) {
    g.fillStyle = '#334155';
    g.fillRect(x + 4, yy + 7, w - 8, 3);
    for (let xx = x + 13; xx < x + w - 6; xx += 17) {
      i++;
      if ((i * 7) % 11 === 0) continue;
      g.fillStyle = colori[(i * 5 + (i >> 3)) % colori.length];
      g.beginPath();
      g.arc(xx, yy, 6, 0, TAU);
      g.fill();
    }
  }
  g.strokeStyle = '#1e293b';
  g.lineWidth = 5;
  g.strokeRect(x, y, w, h);
}

function disegnaStadio(W, H, pista) {
  const tela = document.createElement('canvas');
  tela.width = W;
  tela.height = H;
  const g = tela.getContext('2d');
  // prato a strisce
  g.fillStyle = '#1f6b35';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = -H; x < W; x += 140) {
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + 70, H);
    g.lineTo(x + 70 + H * 0.5, 0);
    g.lineTo(x + H * 0.5, 0);
    g.fill();
  }
  tribuna(g, 1660, 690, 236, 170);
  tribuna(g, 1660, 890, 236, 170);
  for (const [x, y, r] of [[330, 60, 30], [385, 105, 22], [1590, 70, 32], [1640, 560, 30], [1680, 620, 22], [330, 900, 26], [350, 990, 32], [1590, 990, 26], [640, 480, 34], [690, 560, 24], [650, 650, 28], [1275, 480, 34], [1230, 560, 24], [1270, 650, 28], [960, 330, 14], [960, 420, 14], [960, 60, 24], [905, 90, 16], [1015, 90, 16]]) albero(g, x, y, r);

  const giro = () => {
    g.beginPath();
    pista.campioni.forEach((c, i) => (i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y)));
    g.closePath();
  };
  const riga = (colore, lw, tratti = []) => {
    giro();
    g.strokeStyle = colore;
    g.lineWidth = lw;
    g.setLineDash(tratti);
    g.stroke();
    g.setLineDash([]);
  };
  g.lineJoin = 'round';
  const dente = pista.L / 2 / Math.round(pista.L / 60);
  riga('rgba(0,0,0,0.25)', MEZZA_PISTA * 2 + 38);
  riga('#f8fafc', MEZZA_PISTA * 2 + 22);
  riga('#dc2626', MEZZA_PISTA * 2 + 22, [dente, dente]);
  riga('#27272a', MEZZA_PISTA * 2);
  riga('rgba(255,255,255,0.035)', MEZZA_PISTA * 1.1); // la traiettoria più gommata
  riga('rgba(255,255,255,0.32)', 4, [26, 28]);

  // traguardo a scacchi
  const p = puntoPista(pista, 0);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.atan2(p.ty, p.tx));
  const q = 16;
  for (let r = 0; r < (MEZZA_PISTA * 2) / q; r++) {
    for (let c = 0; c < 3; c++) {
      g.fillStyle = (r + c) % 2 ? '#0b0b0f' : '#ffffff';
      g.fillRect((c - 1.5) * q, -MEZZA_PISTA + r * q, q, q);
    }
  }
  g.restore();
  return tela;
}

// ---------------------------------------------------------------------------

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const mondo = nuovoMondo(ctx.giocatori.map((p) => p.id), Math.floor(Math.random() * 1e9));
  const kartDi = new Map(mondo.kart.map((k) => [k.id, k]));
  const stadio = disegnaStadio(W, H, mondo.pista);
  // cose solo da vedere, una per kart
  const scena = new Map(mondo.kart.map((k) => [k.id, { scintille: 0, dietro: null, pos: 0 }]));
  let segni = []; // gomma sull'asfalto
  let classifica = ordine(mondo);
  let tClassifica = 0;
  let t = 0;
  let risultato = null;
  let fineTra = 0;
  let finito = false;
  let ultimoTic = 99;

  const vista = (k) =>
    ctx.vista(k.id, { giri: GIRI_TOT, giro: k.giro, pos: k.pos || null, tot: n, arrivato: k.tArrivo != null ? k.pos : null, tempo: k.tArrivo });
  for (const k of mondo.kart) vista(k);

  const manda = (id, d) => {
    if (!perId.get(id).bot) ctx.invia(id, d);
  };

  // direzione della carrozzeria (il muso, non la direzione di marcia)
  const muso = (k) => k.ang + k.angDerapata + (k.tTestacoda > 0 ? (1 - k.tTestacoda / T_TESTACODA) * TAU : 0);
  // un punto del kart (avanti, a destra) in coordinate di schermo
  const punto = (k, a, lungo, largo) => [k.x + Math.cos(a) * lungo - Math.sin(a) * largo, k.y + Math.sin(a) * lungo + Math.cos(a) * largo];

  function evento(e) {
    const k = kartDi.get(e.id);
    const colore = perId.get(e.id).colore;
    if (e.tipo === 'carica') {
      manda(e.id, { carica: e.livello });
      fx.anello(k.x, k.y, { colore: e.livello === 2 ? ORO : BLU, max: 46, vita: 0.3, lw: 6 });
      sfx.tic();
    } else if (e.tipo === 'scarico') manda(e.id, { carica: 0 });
    else if (e.tipo === 'turbo' || e.tipo === 'stella') {
      const livello = e.tipo === 'stella' ? 2 : e.livello;
      manda(e.id, { turbo: livello });
      sfx.whoosh();
      fx.particelle(k.x, k.y, { n: livello === 2 ? 14 : 8, colori: livello === 2 ? [ORO, '#fff', '#fb923c'] : [BLU, '#fff'], vel: 260, grav: 0, vita: 0.45, dim: 8 });
      // in tanti le scritte si accavallano: solo per le persone
      if (livello === 2 && (n <= 8 || !perId.get(e.id).bot)) fx.testo(k.x, k.y - 50, e.tipo === 'stella' ? '⭐ SUPER!' : 'SUPER TURBO!', { colore: ORO, dim: 28, vita: 0.8 });
    } else if (e.tipo === 'pedana') {
      manda(e.id, { pedana: 1 });
      fx.particelle(k.x, k.y, { n: 6, colori: ['#22d3ee', '#fde047'], vel: 220, grav: 0, vita: 0.35, dim: 7 });
      if (!perId.get(e.id).bot) sfx.whoosh();
    } else if (e.tipo === 'olio') {
      manda(e.id, { olio: 1 });
      sfx.lancio();
      fx.particelle(k.x, k.y, { n: 10, colori: ['#3b0764', '#7e22ce', '#111827'], vel: 200, grav: 0, vita: 0.5, dim: 9 });
      fx.testo(k.x, k.y - 46, '🛢️', { dim: 34, vita: 0.8 });
    } else if (e.tipo === 'muro') {
      manda(e.id, { muro: 1, carica: 0 });
      sfx.colpo(0.4);
      fx.particelle(e.x, e.y, { n: 5, colori: ['#fde68a', '#fff', '#f87171'], vel: 200, grav: 0, vita: 0.3, dim: 6 });
    } else if (e.tipo === 'urto') {
      const forza = clamp(e.forza / 300, 0.3, 1);
      sfx.colpo(forza * 0.7);
      fx.particelle(e.x, e.y, { n: 4 + Math.round(forza * 6), colori: ['#fff', '#ffd23f', colore, perId.get(e.altro).colore], vel: 260, grav: 0, vita: 0.4, forma: 'stella', dim: 12 });
      manda(e.id, { urto: 1 });
      manda(e.altro, { urto: 1 });
    } else if (e.tipo === 'giro') {
      vista(k);
      if (!perId.get(e.id).bot) sfx.ding();
    } else if (e.tipo === 'ultimoGiro') {
      sfx.fanfara();
      fx.testo(W / 2, H / 2, '🔥 ULTIMO GIRO!', { colore: '#fb923c', dim: 110, vita: 1.8, vy: -40 });
    } else if (e.tipo === 'arrivo') {
      vista(k);
      fx.particelle(k.x, k.y, { n: 24, colori: [colore, '#fff', '#ffd23f'], vel: 380, grav: 200 });
      fx.testo(k.x, k.y - 60, `🏁 ${k.pos}°`, { dim: 46, colore: '#ffd23f', vita: 1.6 });
      if (e.primo) {
        sfx.fanfara();
        fx.coriandoli(70);
      } else sfx.ding();
    }
  }

  // Segni di gomma, fumo e scintille dei kart di traverso.
  function scie(dt) {
    for (const k of mondo.kart) {
      const sc = scena.get(k.id);
      const a = muso(k);
      const striscia = (k.inDerapata || k.tTestacoda > 0) && k.v > 60;
      if (striscia) {
        const ora = [...punto(k, a, -17, -12), ...punto(k, a, -17, 12)];
        if (!sc.dietro) sc.dietro = ora;
        else if (Math.hypot(ora[0] - sc.dietro[0], ora[1] - sc.dietro[1]) > 14) {
          segni.push({ da: sc.dietro, a: ora, t });
          sc.dietro = ora;
        }
      } else sc.dietro = null;
      sc.scintille -= dt;
      if (sc.scintille > 0) continue;
      if (k.inDerapata) {
        sc.scintille = 0.06;
        const indietro = a + Math.PI;
        const colori = k.livelloCarica === 2 ? [ORO, '#ffffff'] : k.livelloCarica === 1 ? [BLU, '#e0f2fe'] : ['rgba(255,255,255,0.55)'];
        for (const lato of [-12, 12]) {
          const [x, y] = punto(k, a, -20, lato);
          if (k.livelloCarica) fx.particelle(x, y, { n: k.livelloCarica, colori, angolo: indietro, apertura: 0.7, vel: 330, velMin: 120, grav: 0, vita: 0.32, dim: k.livelloCarica === 2 ? 11 : 7, forma: k.livelloCarica === 2 ? 'stella' : 'cerchio' });
          else fx.particelle(x, y, { n: 1, colori, vel: 50, velMin: 10, grav: -20, vita: 0.5, dim: 15 });
        }
      } else if (k.turbo.t > 0) {
        sc.scintille = 0.08;
        const [x, y] = punto(k, a, -30, 0);
        fx.particelle(x, y, { n: 1, colori: ['#fb923c', '#fde047', BLU], angolo: a + Math.PI, apertura: 0.3, vel: 160, grav: 0, vita: 0.3, dim: 9 });
      }
    }
    segni = segni.filter((s) => t - s.t < VITA_SEGNI).slice(-MAX_SEGNI);
  }

  // -------------------------------------------------------------------------
  // Disegno

  function disegnaElemento(g, e) {
    if (!e.attivo) return;
    g.save();
    g.translate(e.x, e.y);
    if (e.tipo === 'pedana') {
      g.rotate(e.ang);
      g.beginPath();
      g.roundRect(-36, -28, 72, 56, 10);
      g.fillStyle = '#0e7490';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#67e8f9';
      g.stroke();
      g.lineCap = 'round';
      g.lineWidth = 8;
      for (let i = 0; i < 3; i++) {
        const x = -22 + i * 18;
        const acceso = (Math.floor(t * 9) + 3 - i) % 3 === 0;
        g.strokeStyle = acceso ? '#fef08a' : '#22d3ee';
        g.beginPath();
        g.moveTo(x, -15);
        g.lineTo(x + 13, 0);
        g.lineTo(x, 15);
        g.stroke();
      }
    } else if (e.tipo === 'olio') {
      g.rotate(e.ang);
      const pozza = (k, c) => {
        g.beginPath();
        g.ellipse(0, 0, 36 * k, 27 * k, 0.3, 0, TAU);
        g.ellipse(17 * k, 12 * k, 17 * k, 13 * k, 0, 0, TAU);
        g.ellipse(-19 * k, -11 * k, 16 * k, 12 * k, 0, 0, TAU);
        g.fillStyle = c;
        g.fill();
      };
      pozza(1.06, '#7e22ce');
      pozza(0.95, '#12061f');
      g.lineWidth = 4;
      const tinte = ['rgba(232,121,249,0.6)', 'rgba(56,189,248,0.55)', 'rgba(74,222,128,0.45)'];
      tinte.forEach((c, i) => {
        g.strokeStyle = c;
        g.beginPath();
        g.arc(-4, -2, 7 + i * 6, t * 0.8 + i, t * 0.8 + i + 2.2);
        g.stroke();
      });
    } else {
      const s = 1 + Math.sin(t * 6) * 0.1;
      g.rotate(t * 1.5);
      g.scale(s, s);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 13 : 30;
        g.lineTo(Math.cos((i * Math.PI) / 5) * r, Math.sin((i * Math.PI) / 5) * r);
      }
      g.closePath();
      g.fillStyle = ORO;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#fff';
      g.stroke();
    }
    g.restore();
  }

  function fiamma(g, y, lungo, colore) {
    g.beginPath();
    g.moveTo(-26, y - 5);
    g.quadraticCurveTo(-26 - lungo * 0.6, y - 6, -26 - lungo, y);
    g.quadraticCurveTo(-26 - lungo * 0.6, y + 6, -26, y + 5);
    g.closePath();
    g.fillStyle = colore;
    g.fill();
  }

  function disegnaKart(g, k) {
    const p = perId.get(k.id);
    const a = muso(k);
    const fantasma = k.tArrivo != null || (mondo.t < T_FANTASMA && Math.floor(t * 8) % 2 === 0);
    g.save();
    g.globalAlpha = fantasma ? 0.6 : 1;
    // ombra
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(k.x + 4, k.y + 7, 29, 20, a, 0, TAU);
    g.fill();
    g.save();
    g.translate(k.x, k.y);
    g.rotate(a);
    if (k.turbo.t > 0 && k.tArrivo == null) {
      const oro = k.turbo.livello === 2;
      // scia di velocità
      g.lineWidth = 3;
      g.strokeStyle = oro ? 'rgba(250,204,21,0.6)' : 'rgba(186,230,253,0.55)';
      for (const y of [-17, 0, 17]) {
        g.beginPath();
        g.moveTo(-42, y);
        g.lineTo(-74 - Math.random() * 24, y);
        g.stroke();
      }
      for (const y of [-8, 8]) {
        fiamma(g, y, 26 + Math.random() * 14 + (oro ? 12 : 0), '#fb923c');
        fiamma(g, y, 13 + Math.random() * 8, oro ? '#fef9c3' : '#7dd3fc');
      }
    }
    // gomme (davanti sterzano)
    const sterza = k.inDerapata ? -k.versoDerapata * 0.5 : k.sx !== k.dx ? (k.sx ? -0.35 : 0.35) : 0;
    g.fillStyle = '#0b0b0f';
    for (const y of [-15, 15]) {
      g.beginPath();
      g.roundRect(-25, y - 5, 17, 10, 3);
      g.fill();
      g.save();
      g.translate(16, y);
      g.rotate(sterza);
      g.beginPath();
      g.roundRect(-7, -4, 14, 8, 3);
      g.fill();
      g.restore();
    }
    // carrozzeria col musetto
    g.lineWidth = 3;
    g.strokeStyle = '#14101f';
    g.beginPath();
    g.moveTo(-22, -11);
    g.lineTo(8, -11);
    g.quadraticCurveTo(31, -8, 32, 0);
    g.quadraticCurveTo(31, 8, 8, 11);
    g.lineTo(-22, 11);
    g.closePath();
    g.fillStyle = p.colore;
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(18, -2.5, 11, 5);
    // alettone
    g.beginPath();
    g.roundRect(-31, -17, 9, 34, 3);
    g.fillStyle = shade(p.colore, -0.35);
    g.fill();
    g.stroke();
    // archi di scintille dietro le ruote posteriori
    if (k.inDerapata && k.livelloCarica) {
      const oro = k.livelloCarica === 2;
      g.lineWidth = oro ? 6 : 4;
      for (const y of [-15, 15]) {
        for (let i = 0; i < 2; i++) {
          g.strokeStyle = i ? '#ffffff' : oro ? ORO : BLU;
          const r = (oro ? 17 : 12) + i * 5 + Math.random() * 4;
          g.beginPath();
          g.arc(-24, y, r, Math.PI * 0.72, Math.PI * 1.28);
          g.stroke();
        }
      }
    }
    g.restore();
    const espr = k.tTestacoda > 0 ? 'stordito' : k.tUrto > 0 ? 'arrabbiato' : k.turbo.t > 0 || k.tArrivo != null ? 'felice' : null;
    ctx.testa(g, p.av, k.x, k.y - 2, 16, { t, espr });
    g.restore();
  }

  function nomi(g) {
    const dim = n > 10 ? 14 : 17;
    for (const k of mondo.kart) {
      const p = perId.get(k.id);
      ctx.etichetta(g, p.nome, k.x, k.y - 36, p.colore, { dim, maxW: n > 10 ? 74 : 110 });
    }
  }

  function corona(g) {
    const primo = classifica[0];
    if (mondo.t > 3 && primo.tArrivo == null) ctx.testo(g, '👑', primo.x, primo.y - 60, { dim: 26, bordo: 0 });
  }

  // La trave a scacchi sopra il traguardo: i kart ci passano sotto.
  function arco(g) {
    const p = puntoPista(mondo.pista, 40);
    const mezzo = MEZZA_PISTA + 26;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(Math.atan2(p.ty, p.tx));
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(2, -mezzo + 10, 16, mezzo * 2);
    const q = (mezzo * 2) / 24;
    for (let r = 0; r < 24; r++) {
      for (let c = 0; c < 2; c++) {
        g.fillStyle = (r + c) % 2 ? '#0b0b0f' : '#fff';
        g.fillRect(-9 + c * 9, -mezzo + r * q, 9, q + 0.5);
      }
    }
    g.fillStyle = '#ef4444';
    g.strokeStyle = '#14101f';
    g.lineWidth = 4;
    for (const y of [-mezzo, mezzo]) {
      g.beginPath();
      g.arc(0, y, 15, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.restore();
  }

  function pannelloClassifica(g) {
    const h = Math.min(58, 960 / n);
    const y0 = 96;
    ctx.pannello(g, 12, 16, 272, 88 + h * n, { r: 22 });
    ctx.testo(g, '🏁 Classifica', 148, 56, { dim: 30, colore: '#ffd23f' });
    classifica.forEach((k, i) => {
      const p = perId.get(k.id);
      const y = y0 + h * (i + 0.5);
      if (i < 3) {
        g.fillStyle = ['rgba(250,204,21,0.25)', 'rgba(226,232,240,0.18)', 'rgba(217,119,6,0.22)'][i];
        g.beginPath();
        g.roundRect(20, y - h / 2 + 2, 256, h - 4, 12);
        g.fill();
      }
      const dim = Math.min(24, h * 0.44);
      ctx.testo(g, `${i + 1}`, 42, y, { dim });
      g.fillStyle = p.colore;
      g.beginPath();
      g.arc(82, y, h * 0.42, 0, TAU);
      g.fill();
      ctx.testa(g, p.av, 82, y, h * 0.32, { t });
      ctx.testo(g, p.nome, 110, y, { dim, allinea: 'left', maxW: 112 });
      ctx.testo(g, k.tArrivo != null && k.tArrivo !== Infinity ? '🏁' : `${k.giro}/${GIRI_TOT}`, 252, y, { dim: dim * 0.9, colore: '#cbd5e1' });
    });
  }

  function hud(g) {
    const { resta, totale, chiusura } = tempoRimasto(mondo);
    const lampeggia = chiusura && Math.floor(t * 5) % 2 === 0;
    ctx.barraTempo(g, resta, totale, { w: 700, x: 580, y: 24 });
    if (chiusura) {
      if (lampeggia) {
        g.beginPath();
        g.roundRect(576, 20, 708, 34, 17);
        g.lineWidth = 6;
        g.strokeStyle = '#ff4d6d';
        g.stroke();
      }
      ctx.testo(g, '🏁 ULTIMI 12 SECONDI!', W / 2 - 30, 84, { dim: 38, colore: lampeggia ? '#ff4d6d' : '#fff' });
    }
    pannelloClassifica(g);
    const x = 1772;
    ctx.pannello(g, 1650, 16, 244, 150, { r: 22 });
    ctx.testo(g, 'GIRO', x, 48, { dim: 28, colore: '#cbd5e1' });
    ctx.testo(g, `${Math.min(GIRI_TOT, classifica[0].giro)} / ${GIRI_TOT}`, x, 108, { dim: 72, colore: '#ffd23f' });
    if (mondo.ultimoGiro) {
      const s = 1 + Math.sin(t * 7) * 0.05;
      g.save();
      g.translate(x, 206);
      g.scale(s, s);
      ctx.pannello(g, -122, -28, 244, 56, { r: 28, colore: '#dc2626', bordo: '#fde047' });
      ctx.testo(g, '🔥 ULTIMO GIRO!', 0, 1, { dim: 26 });
      g.restore();
    }
    // legenda delle scintille
    ctx.pannello(g, 1650, 250, 244, 190, { r: 22 });
    ctx.testo(g, '⬅️ + ➡️ in curva', x, 284, { dim: 25 });
    const voci = [['#ffffff', 'Derapata'], [BLU, 'Mini-Turbo'], [ORO, 'Super Turbo']];
    voci.forEach(([c, nome], i) => {
      const y = 326 + i * 38;
      g.fillStyle = c;
      g.beginPath();
      g.arc(1682, y, 10 + Math.sin(t * 8 + i) * 2, 0, TAU);
      g.fill();
      ctx.testo(g, nome, 1706, y, { dim: 24, colore: c, allinea: 'left' });
    });
  }

  return {
    aggiorna(dt) {
      t += dt;
      // chi perde la connessione non resta col pedale incastrato
      for (const p of ctx.giocatori) {
        if (!p.bot && !ctx.connesso(p.id)) kartDi.get(p.id).sx = kartDi.get(p.id).dx = false;
      }
      const passi = Math.max(1, Math.ceil(dt / PASSO - 0.2));
      for (let i = 0; i < passi; i++) {
        const eventi = passoMondo(mondo, dt / passi);
        if (!risultato) eventi.forEach(evento);
        if (mondo.finita && !risultato) {
          risultato = classificaFinale(mondo);
          classifica = ordine(mondo);
          fineTra = 0.8;
          // la classifica è decisa: i ritardatari finiscono la passerella da soli
          for (const k of mondo.kart) k.tArrivo ??= Infinity;
        }
      }
      scie(dt);
      if (risultato) {
        fineTra -= dt;
        if (fineTra <= 0 && !finito) {
          finito = true;
          ctx.fine(risultato);
        }
        return;
      }
      tClassifica -= dt;
      if (tClassifica <= 0) {
        tClassifica = 0.25;
        classifica = ordine(mondo);
        for (const k of mondo.kart) {
          const sc = scena.get(k.id);
          if (sc.pos !== k.pos && k.tArrivo == null) {
            sc.pos = k.pos;
            manda(k.id, { giro: k.giro, pos: k.pos });
          }
        }
      }
      const { resta, chiusura } = tempoRimasto(mondo);
      if ((chiusura || resta < 10) && Math.ceil(resta) < ultimoTic) {
        ultimoTic = Math.ceil(resta);
        sfx.tic();
      }
    },

    disegna(g) {
      g.drawImage(stadio, 0, 0, W, H);
      g.lineCap = 'round';
      g.lineWidth = 7;
      for (const s of segni) {
        g.strokeStyle = `rgba(8,8,12,${0.6 * clamp(1 - (t - s.t) / VITA_SEGNI, 0, 1)})`;
        g.beginPath();
        g.moveTo(s.da[0], s.da[1]);
        g.lineTo(s.a[0], s.a[1]);
        g.moveTo(s.da[2], s.da[3]);
        g.lineTo(s.a[2], s.a[3]);
        g.stroke();
      }
      for (const e of mondo.elementi) disegnaElemento(g, e);
      const inOrdine = [...mondo.kart].sort((a, b) => a.y - b.y);
      nomi(g); // sotto i kart: nel mucchio si devono vedere le facce
      for (const k of inOrdine) disegnaKart(g, k);
      arco(g);
      corona(g);
      hud(g);
    },

    input(id, d) {
      const k = kartDi.get(id);
      if (!k || !d || k.tArrivo != null) return;
      k.sx = !!d.sx;
      k.dx = !!d.dx;
    },

    // Bot unico, uguale a tutti i livelli (vedi mente.js).
    bot(id, dt) {
      const k = kartDi.get(id);
      if (!k) return;
      const p = guidaBot(mondo.pista, k, ctx.cpu(id).mem, dt);
      k.sx = p.sx;
      k.dx = p.dx;
    },
  };
}
