// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

import { TAU, clamp, lerp, fmtNum } from '../../shared/util.js';
import {
  DURATA,
  T_DILUVIO,
  LARG,
  ALT,
  T_FULMINE,
  T_AVVISO,
  T_VOLO,
  R_SOLE,
  raggioNuvola,
  bersaglioScambio,
  scambia,
  creaMondo,
  passo,
  classifica,
} from './regole.js';

const SCALA = 39; // px per unità logica (44×22 -> 1716×858)
const CX = 960;
const CY = 604;
const P = (x, y) => [CX + x * SCALA, CY + y * SCALA];

const PIAZZA_W = LARG * SCALA;
const PIAZZA_H = ALT * SCALA;
const PIAZZA_X = CX - PIAZZA_W / 2;
const PIAZZA_Y = CY - PIAZZA_H / 2;

export default {
  id: 'nuvola',
  nome: 'Piove sul Bagnato',
  emoji: '⛈️',
  colore: '#0369a1',
  descrizione: 'La nuvola nera ce l’ha con te: scambiati di posto con un amico prima del fulmine!',
  comeSiGioca: [
    'Una nuvola nera insegue sempre qualcuno: se ti raggiunge ti bagna, e dopo un po’ arriva pure il fulmine!',
    'Premi 🔄 SCAMBIA! per prendere il posto di chi stai mirando: adesso la nuvola ce l’ha lui!',
    'Asciugati nel raggio di sole, se ti ci lasciano stare. Ultimi 15 secondi: diluvio! Vince chi resta più asciutto',
  ],
  controllo: 'scambio',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const ids = ctx.giocatori.map((p) => p.id);
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const hAv = n <= 6 ? 96 : n <= 11 ? 84 : 74;

  const seme = (Math.floor(Math.random() * 1_000_000) + n * 7919) >>> 0;
  const mondo = creaMondo(ids, seme);
  const perGioc = new Map(mondo.giocatori.map((g) => [g.id, g]));

  let iniziato = false;
  let finito = false;
  let tVis = 0;
  let diluvioVis = 0;
  let bannerTimer = 0;
  let bannerTesto = '';
  let tPozzanghera = 0;

  const pozzanghere = []; // { x, y, r, vita, max }
  const bruciature = []; // { x, y, r, vita, max }
  const saette = []; // { pts, vita, max }
  const scieScambio = []; // { daX, daY, aX, aY, colA, colB, vita, max }
  const smorfie = new Map(); // k -> timer
  const fulminatoVis = new Map(); // id -> timer
  const visteInviate = new Map(); // id -> { fase, preda }

  // Decorazioni statiche attorno alla piazza (aiuole e panchine fuori dal campo).
  const aiuole = [
    { x: 48, y: 310, w: 36, h: 150, fiori: ['#f472b6', '#facc15', '#fb923c'] },
    { x: 48, y: 540, w: 36, h: 180, fiori: ['#a78bfa', '#fef08a', '#f43f5e'] },
    { x: 48, y: 790, w: 36, h: 150, fiori: ['#38bdf8', '#f472b6', '#fde047'] },
    { x: W - 84, y: 310, w: 36, h: 150, fiori: ['#fde047', '#f472b6', '#4ade80'] },
    { x: W - 84, y: 540, w: 36, h: 180, fiori: ['#fb923c', '#38bdf8', '#e879f9'] },
    { x: W - 84, y: 790, w: 36, h: 150, fiori: ['#f43f5e', '#facc15', '#a78bfa'] },
    { x: 260, y: 122, w: 210, h: 32, fiori: ['#f472b6', '#fde047', '#fb923c'] },
    { x: W - 470, y: 122, w: 210, h: 32, fiori: ['#38bdf8', '#fde047', '#e879f9'] },
    { x: 260, y: H - 38, w: 230, h: 28, fiori: ['#fb923c', '#f472b6', '#fef08a'] },
    { x: W - 490, y: H - 38, w: 230, h: 28, fiori: ['#a78bfa', '#fde047', '#38bdf8'] },
  ];

  const panchine = [
    { x: 640, y: 128, w: 120, h: 22 },
    { x: 1160, y: 128, w: 120, h: 22 },
    { x: 760, y: H - 36, w: 140, h: 22 },
    { x: 1020, y: H - 36, w: 140, h: 22 },
  ];

  // Gocce del diluvio precalcolate (niente allocazioni per frame).
  const gocceDiluvio = Array.from({ length: 130 }, (_, i) => ({
    x: (i * 173.3) % (W + 240) - 120,
    y: (i * 97.1) % H,
    vel: 950 + (i % 7) * 95,
    lun: 18 + (i % 4) * 8,
  }));

  function ePreda(id) {
    return mondo.nuvole.some((c) => c.preda === id);
  }

  function aggiornaViste() {
    const fase = iniziato ? 'via' : 'attesa';
    for (const id of ids) {
      const preda = ePreda(id);
      const prev = visteInviate.get(id);
      if (!prev || prev.fase !== fase || prev.preda !== preda) {
        visteInviate.set(id, { fase, preda });
        ctx.vista(id, { fase, preda });
      }
    }
  }

  // Vista iniziale inviata subito dentro crea(ctx).
  aggiornaViste();

  function generaSaetta(px, py) {
    const yTop = Math.max(20, py - 128);
    const passi = 6;
    const pts = [[px + (Math.random() - 0.5) * 16, yTop]];
    for (let i = 1; i < passi; i++) {
      const u = i / passi;
      pts.push([px + (Math.random() - 0.5) * 52, lerp(yTop, py, u)]);
    }
    pts.push([px, py]);
    saette.push({ pts, vita: 0.38, max: 0.38 });
  }

  function eseguiScambio(id) {
    if (!iniziato || finito) return;
    const ev = scambia(mondo, id);
    if (!ev) return;

    const gDa = perGioc.get(ev.da);
    const gA = perGioc.get(ev.a);
    const pDa = perId.get(ev.da);
    const pA = perId.get(ev.a);
    const [daX, daY] = P(gDa.daX, gDa.daY);
    const [aX, aY] = P(gDa.aX, gDa.aY);

    sfx.whoosh();
    fx.anello(daX, daY, { r: 16, max: 110, colore: pDa.colore, vita: 0.42, lw: 7 });
    fx.anello(aX, aY, { r: 16, max: 110, colore: pA.colore, vita: 0.42, lw: 7 });
    scieScambio.push({
      daX,
      daY,
      aX,
      aY,
      colA: pDa.colore,
      colB: pA.colore,
      vita: 0.45,
      max: 0.45,
    });

    if (ev.passate.length > 0) {
      fx.testo(daX, daY - 90, 'TUA!', { colore: '#fde047', dim: 56 });
    }

    ctx.invia(ev.da, { scambio: pA.nome, liberato: ev.passate.length > 0 });
    if (ev.passate.length > 0) {
      ctx.invia(ev.a, { preda: 1, da: pDa.nome });
    } else {
      ctx.invia(ev.a, { spostato: pDa.nome });
    }
    ctx.invia(ev.a, { ricarica: gA.ricarica });
    aggiornaViste();
  }

  // ---------------------------------------------------------------------------
  // Disegno ambiente e piazza

  function disegnaSfondo(g) {
    // Prato attorno alla piazza (si scurisce quando arriva il diluvio).
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#14532d');
    grd.addColorStop(1, '#166534');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // Aiuole decorative fuori dal campo.
    for (const a of aiuole) {
      g.fillStyle = '#5c4033';
      g.strokeStyle = '#365314';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(a.x, a.y, a.w, a.h, 14);
      g.fill();
      g.stroke();

      // Cespuglio interno + fiorellini
      g.fillStyle = '#22c55e';
      g.beginPath();
      g.roundRect(a.x + 5, a.y + 5, a.w - 10, a.h - 10, 10);
      g.fill();

      const nFiori = a.w > a.h ? 6 : 5;
      for (let i = 0; i < nFiori; i++) {
        const u = (i + 0.5) / nFiori;
        const fx0 = a.w > a.h ? a.x + 14 + u * (a.w - 28) : a.x + a.w / 2 + Math.sin(i * 2.7) * 6;
        const fy0 = a.w > a.h ? a.y + a.h / 2 + Math.cos(i * 2.3) * 5 : a.y + 14 + u * (a.h - 28);
        g.fillStyle = a.fiori[i % a.fiori.length];
        g.beginPath();
        g.arc(fx0, fy0, 5.5, 0, TAU);
        g.fill();
        g.fillStyle = '#fef08a';
        g.beginPath();
        g.arc(fx0, fy0, 2, 0, TAU);
        g.fill();
      }
    }

    // Panchine fuori dal campo.
    for (const b of panchine) {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath();
      g.roundRect(b.x + 4, b.y + 5, b.w, b.h, 5);
      g.fill();
      g.fillStyle = '#b45309';
      g.strokeStyle = '#451a03';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(b.x, b.y, b.w, b.h, 5);
      g.fill();
      g.stroke();
      g.strokeStyle = '#92400e';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(b.x + 6, b.y + b.h * 0.5);
      g.lineTo(b.x + b.w - 6, b.y + b.h * 0.5);
      g.stroke();
    }

    // Ombra del bordo piazza.
    g.fillStyle = 'rgba(15, 23, 42, 0.38)';
    g.beginPath();
    g.roundRect(PIAZZA_X - 10, PIAZZA_Y - 6, PIAZZA_W + 24, PIAZZA_H + 22, 22);
    g.fill();

    // Cornice esterna in pietra scura ben visibile.
    g.fillStyle = '#475569';
    g.strokeStyle = '#1e293b';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(PIAZZA_X - 14, PIAZZA_Y - 14, PIAZZA_W + 28, PIAZZA_H + 28, 22);
    g.fill();
    g.stroke();

    // Pavimento di pietre chiare.
    const pav = g.createLinearGradient(PIAZZA_X, PIAZZA_Y, PIAZZA_X, PIAZZA_Y + PIAZZA_H);
    pav.addColorStop(0, '#e2e8f0');
    pav.addColorStop(0.5, '#cbd5e1');
    pav.addColorStop(1, '#d8e0ea');
    g.fillStyle = pav;
    g.beginPath();
    g.roundRect(PIAZZA_X, PIAZZA_Y, PIAZZA_W, PIAZZA_H, 12);
    g.fill();

    // Mattonelle regolari a scacchiera chiara.
    const cols = 16;
    const rows = 8;
    const cw = PIAZZA_W / cols;
    const ch = PIAZZA_H / rows;
    g.save();
    g.beginPath();
    g.roundRect(PIAZZA_X, PIAZZA_Y, PIAZZA_W, PIAZZA_H, 12);
    g.clip();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r + c) % 2 === 0) {
          g.fillStyle = 'rgba(255,255,255,0.28)';
          g.fillRect(PIAZZA_X + c * cw, PIAZZA_Y + r * ch, cw, ch);
        }
      }
    }
    g.strokeStyle = 'rgba(100, 116, 139, 0.24)';
    g.lineWidth = 2;
    for (let c = 1; c < cols; c++) {
      const x = PIAZZA_X + c * cw;
      g.beginPath();
      g.moveTo(x, PIAZZA_Y);
      g.lineTo(x, PIAZZA_Y + PIAZZA_H);
      g.stroke();
    }
    for (let r = 1; r < rows; r++) {
      const y = PIAZZA_Y + r * ch;
      g.beginPath();
      g.moveTo(PIAZZA_X, y);
      g.lineTo(PIAZZA_X + PIAZZA_W, y);
      g.stroke();
    }

    // Rosetta decorativa al centro della piazza.
    g.strokeStyle = 'rgba(71, 85, 105, 0.24)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(CX, CY, 112, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(241, 245, 249, 0.45)';
    g.beginPath();
    g.arc(CX, CY, 92, 0, TAU);
    g.fill();
    g.lineWidth = 3;
    g.beginPath();
    g.arc(CX, CY, 92, 0, TAU);
    g.stroke();
    g.restore();

    // Bordo interno ben leggibile.
    g.strokeStyle = '#334155';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(PIAZZA_X, PIAZZA_Y, PIAZZA_W, PIAZZA_H, 12);
    g.stroke();
  }

  function disegnaPozzanghereEBruciature(g) {
    for (const pz of pozzanghere) {
      const k = clamp(pz.vita / pz.max, 0, 1);
      g.save();
      g.globalAlpha = k * 0.36;
      g.fillStyle = '#0284c7';
      g.beginPath();
      g.ellipse(pz.x, pz.y, pz.r * (0.75 + 0.25 * k), pz.r * 0.72 * (0.75 + 0.25 * k), 0.15, 0, TAU);
      g.fill();
      g.fillStyle = '#bae6fd';
      g.beginPath();
      g.ellipse(pz.x - pz.r * 0.24, pz.y - pz.r * 0.14, pz.r * 0.24, pz.r * 0.1, -0.25, 0, TAU);
      g.fill();
      g.restore();
    }

    for (const b of bruciature) {
      const k = clamp(b.vita / b.max, 0, 1);
      g.save();
      g.globalAlpha = k * 0.48;
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.ellipse(b.x, b.y, b.r, b.r * 0.74, 0, 0, TAU);
      g.fill();
      g.strokeStyle = '#334155';
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + 0.3;
        g.beginPath();
        g.moveTo(b.x + Math.cos(a) * b.r * 0.55, b.y + Math.sin(a) * b.r * 0.4);
        g.lineTo(b.x + Math.cos(a) * b.r * 1.18, b.y + Math.sin(a) * b.r * 0.85);
        g.stroke();
      }
      g.restore();
    }
  }

  function disegnaSole(g) {
    const [sx, sy] = P(mondo.sole.x, mondo.sole.y);
    const R = R_SOLE * SCALA;

    g.save();
    g.translate(sx, sy);

    // Disco di luce calda grande esattamente come R_SOLE.
    const grd = g.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
    grd.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
    grd.addColorStop(0.65, 'rgba(250, 204, 21, 0.48)');
    grd.addColorStop(1, 'rgba(250, 204, 21, 0.12)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();

    g.strokeStyle = 'rgba(234, 179, 8, 0.85)';
    g.lineWidth = 4;
    g.setLineDash([12, 10]);
    g.beginPath();
    g.arc(0, 0, R, tVis * 0.5, tVis * 0.5 + TAU);
    g.stroke();
    g.setLineDash([]);

    // Raggi rotanti lenti.
    g.rotate(tVis * 0.55);
    g.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const r1 = R * 0.34;
      const r2 = R * (0.58 + (i % 2) * 0.1);
      g.beginPath();
      g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      g.stroke();
    }

    // Piccolo simbolo solare centrale.
    g.fillStyle = 'rgba(254, 249, 195, 0.72)';
    g.beginPath();
    g.arc(0, 0, R * 0.22, 0, TAU);
    g.fill();
    g.restore();

    // Puntini di vapore sopra chi si sta asciugando al sole.
    for (const q of mondo.giocatori) {
      if (q.volo > 0 || q.litri <= 0.05) continue;
      if (Math.hypot(q.x - mondo.sole.x, q.y - mondo.sole.y) > R_SOLE) continue;
      const [px, py] = P(q.x, q.y);
      for (let i = 0; i < 3; i++) {
        const u = (tVis * 1.6 + i * 0.33 + px * 0.01) % 1;
        g.save();
        g.globalAlpha = (1 - u) * 0.75;
        g.fillStyle = '#fef9c3';
        g.beginPath();
        g.arc(px + (i - 1) * 14 + Math.sin(tVis * 6 + i) * 4, py - 30 - u * 54, 4 + u * 4, 0, TAU);
        g.fill();
        g.restore();
      }
    }
  }

  function disegnaOmbreNuvoleEIndicatori(g) {
    const rPx = raggioNuvola(mondo) * SCALA;

    for (const c of mondo.nuvole) {
      const [nx, ny] = P(c.x, c.y);
      const fracCarica = clamp(c.carica / T_FULMINE, 0, 1);
      const inAvviso = c.carica >= T_FULMINE - T_AVVISO;
      const flash = inAvviso && Math.floor(tVis * 14) % 2 === 0;

      // Cerchio d'ombra grande esattamente come la zona di pioggia.
      g.save();
      g.fillStyle = flash ? 'rgba(250, 204, 21, 0.42)' : 'rgba(12, 74, 110, 0.34)';
      g.beginPath();
      g.arc(nx, ny, rPx, 0, TAU);
      g.fill();

      g.strokeStyle = flash ? '#facc15' : inAvviso ? '#fef08a' : 'rgba(7, 89, 133, 0.78)';
      g.lineWidth = inAvviso ? 7 : 4;
      g.beginPath();
      g.arc(nx, ny, rPx, 0, TAU);
      g.stroke();

      // Arco di carica del fulmine sul perimetro dell'ombra.
      g.strokeStyle = inAvviso ? '#fde047' : '#38bdf8';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(nx, ny, rPx - 4, -Math.PI / 2, -Math.PI / 2 + TAU * fracCarica);
      g.stroke();
      g.restore();

      // Indicatori per la preda (null durante il 3-2-1!).
      if (!c.preda) continue;
      const preda = perGioc.get(c.preda);
      const pPreda = perId.get(c.preda);
      if (!preda || !pPreda) continue;
      const [px, py] = P(preda.x, preda.y);

      // Tratteggio dalla nuvola alla preda nel colore del giocatore.
      g.save();
      g.setLineDash([12, 10]);
      g.lineDashOffset = -tVis * 70;
      g.strokeStyle = pPreda.colore;
      g.lineWidth = 5;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(nx, ny - 60);
      g.lineTo(px, py - 24);
      g.stroke();
      g.setLineDash([]);
      g.restore();

      // Cerchio pulsante ai piedi della preda.
      const polso = 1 + Math.sin(tVis * 11) * 0.12;
      g.save();
      g.strokeStyle = inAvviso ? '#fde047' : pPreda.colore;
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(px, py, 34 * polso, 16 * polso, 0, 0, TAU);
      g.stroke();
      g.restore();

      // Solo per le prede: anellino 🔄 attorno al bersaglio di scambio.
      const bersaglio = bersaglioScambio(mondo, preda.id);
      if (bersaglio) {
        const [bx, by] = P(bersaglio.x, bersaglio.y);
        const pronto = preda.ricarica <= 0 && preda.stordito <= 0 && preda.volo <= 0;
        g.save();
        g.globalAlpha = pronto ? 0.92 : 0.42;
        g.strokeStyle = pronto ? '#fde047' : '#94a3b8';
        g.lineWidth = pronto ? 5 : 3;
        g.setLineDash([9, 7]);
        g.lineDashOffset = tVis * 45;
        g.beginPath();
        g.ellipse(bx, by, 40, 22, 0, 0, TAU);
        g.stroke();
        g.setLineDash([]);
        ctx.testo(g, '🔄', bx, by - hAv - 22, { dim: pronto ? 32 : 24, bordo: 0 });
        g.restore();
      }
    }
  }

  function disegnaScieScambio(g) {
    for (const sc of scieScambio) {
      const k = clamp(sc.vita / sc.max, 0, 1);
      const mx = (sc.daX + sc.aX) / 2;
      const my = (sc.daY + sc.aY) / 2 - 125;
      g.save();
      g.globalAlpha = k * 0.85;
      g.lineCap = 'round';
      g.strokeStyle = sc.colA;
      g.lineWidth = 10 * k + 2;
      g.beginPath();
      g.moveTo(sc.daX, sc.daY - 30);
      g.quadraticCurveTo(mx, my, sc.aX, sc.aY - 30);
      g.stroke();
      g.setLineDash([14, 14]);
      g.strokeStyle = sc.colB;
      g.lineWidth = 6 * k + 1;
      g.stroke();
      g.restore();
    }
  }

  function disegnaGiocatori(g) {
    const ordinati = [...mondo.giocatori].sort((a, b) => a.y - b.y);
    let minLitri = Infinity;
    if (finito) {
      for (const q of mondo.giocatori) if (q.litri < minLitri) minLitri = q.litri;
    }

    for (const q of ordinati) {
      const p = perId.get(q.id);
      if (!p) continue;
      const preda = ePreda(q.id);
      const fulm = fulminatoVis.get(q.id) || 0;

      if (q.volo > 0) {
        const u = clamp(1 - q.volo / T_VOLO, 0, 1);
        const [dX, dY] = P(q.daX, q.daY);
        const [aX, aY] = P(q.aX, q.aY);
        const gx = lerp(dX, aX, u);
        const gy = lerp(dY, aY, u);
        const arco = Math.sin(u * Math.PI) * 90;

        // Scia del colore del giocatore durante il salto.
        g.save();
        g.strokeStyle = p.colore;
        g.lineWidth = 8;
        g.globalAlpha = 0.55;
        g.lineCap = 'round';
        g.beginPath();
        for (let s = 0; s <= 6; s++) {
          const su = Math.max(0, u - (6 - s) * 0.055);
          const sx = lerp(dX, aX, su);
          const sy = lerp(dY, aY, su) - Math.sin(su * Math.PI) * 90 - hAv * 0.4;
          if (s === 0) g.moveTo(sx, sy);
          else g.lineTo(sx, sy);
        }
        g.stroke();
        g.restore();

        // Ombra a terra.
        g.save();
        g.fillStyle = 'rgba(15, 23, 42, 0.28)';
        g.beginPath();
        g.ellipse(gx, gy, 24 * (1 - u * 0.15), 11 * (1 - u * 0.15), 0, 0, TAU);
        g.fill();
        g.restore();

        ctx.avatar(g, p.av, gx, gy - arco, hAv, {
          pose: 'jump',
          t: ctx.tempo,
          dir: aX >= dX ? 1 : -1,
          espr: preda ? 'sorpreso' : 'felice',
          ombra: false,
        });
        continue;
      }

      const [px0, py0] = P(q.x, q.y);
      const px = fulm > 0 ? px0 + Math.sin(tVis * 95) * 6 : px0;
      const py = fulm > 0 ? py0 + Math.cos(tVis * 85) * 3 : py0;

      // Alone immunità dopo lo scambio.
      if (q.immune > 0) {
        g.save();
        g.globalAlpha = 0.35 + Math.sin(tVis * 18) * 0.2;
        g.strokeStyle = '#67e8f9';
        g.lineWidth = 4;
        g.beginPath();
        g.ellipse(px0, py0, 31, 14, 0, 0, TAU);
        g.stroke();
        g.restore();
      }

      // Flash scuro di fulminazione (senza ctx.filter).
      if (fulm > 0) {
        g.save();
        g.globalAlpha = clamp(fulm / 0.3, 0, 1) * 0.55;
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.ellipse(px, py - hAv * 0.45, hAv * 0.44, hAv * 0.56, 0, 0, TAU);
        g.fill();
        g.restore();
      }

      const muove = Math.hypot(q.jx, q.jy) > 0.08;
      const pose = finito && Math.abs(q.litri - minLitri) < 0.05
        ? 'cheer'
        : q.stordito > 0
          ? 'hit'
          : muove
            ? 'run'
            : 'idle';
      const espr = q.stordito > 0 ? 'stordito' : preda ? 'sorpreso' : undefined;
      const dir = q.dx >= 0 ? 1 : -1;

      ctx.avatar(g, p.av, px, py, hAv, {
        pose,
        t: ctx.tempo,
        dir,
        espr,
      });

      if (fulm > 0) {
        ctx.testo(g, '⚡', px + 24, py - hAv * 0.8, { dim: 34, bordo: 0 });
      }
      if (preda) {
        ctx.testo(g, '⛈️', px, py - hAv - 22 + Math.sin(tVis * 10) * 4, { dim: 40, bordo: 0 });
      }

      const dimEt = n > 11 ? 15 : 17;
      ctx.etichetta(g, p.nome, px0, py0 + 18, p.colore, { dim: dimEt, maxW: 128 });
      if (mondo.t < DURATA - 10 || finito) {
        ctx.testo(g, `💧 ${fmtNum(q.litri, 1)}`, px0, py0 + 38, {
          dim: n > 11 ? 15 : 17,
          colore: '#e0f2fe',
          bordo: 4,
        });
      }
    }
  }

  function disegnaNuvoleESaette(g) {
    const rPx = raggioNuvola(mondo) * SCALA;

    for (const c of mondo.nuvole) {
      const [nx, ny] = P(c.x, c.y);
      const cy = ny - 122 + Math.sin(tVis * 3.1 + c.k * 2.1) * 5;
      const frac = clamp(c.carica / T_FULMINE, 0, 1);
      const inAvviso = c.carica >= T_FULMINE - T_AVVISO;
      const flash = inAvviso && Math.floor(tVis * 14) % 2 === 0;
      const sc = mondo.diluvio ? 1.18 : 1;

      // Gocce che cadono dalla nuvola all'ombra.
      const nGocce = mondo.diluvio ? 16 : 10;
      g.save();
      g.strokeStyle = flash ? '#fef08a' : '#38bdf8';
      g.lineWidth = mondo.diluvio ? 3.2 : 2.6;
      g.globalAlpha = 0.72;
      g.lineCap = 'round';
      for (let i = 0; i < nGocce; i++) {
        const u = (tVis * (2.6 + (i % 3) * 0.4) + i * 0.37 + c.k * 0.19) % 1;
        const gx = nx + Math.sin(i * 4.1 + c.k) * rPx * 0.72;
        const gy = lerp(cy + 20, ny, u);
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx - 3, gy + 15);
        g.stroke();
      }
      g.restore();

      // Corpo gonfio (5-6 cerchi con globalAlpha 0.85 per non nascondere chi c'è dietro).
      const colCorpo = flash
        ? '#facc15'
        : frac > 0.75
          ? '#0f172a'
          : frac > 0.45
            ? '#1e293b'
            : '#334155';
      const colBordo = flash ? '#fef9c3' : '#0f172a';
      const bolle = [
        [-48 * sc, 6 * sc, 34 * sc],
        [-22 * sc, -18 * sc, 42 * sc],
        [16 * sc, -22 * sc, 40 * sc],
        [46 * sc, 4 * sc, 35 * sc],
        [-10 * sc, 14 * sc, 38 * sc],
        [20 * sc, 14 * sc, 36 * sc],
      ];

      g.save();
      g.globalAlpha = 0.85;
      g.fillStyle = colBordo;
      for (const [bx, by, br] of bolle) {
        g.beginPath();
        g.arc(nx + bx, cy + by, br + 4, 0, TAU);
        g.fill();
      }
      g.fillStyle = colCorpo;
      for (const [bx, by, br] of bolle) {
        g.beginPath();
        g.arc(nx + bx, cy + by, br, 0, TAU);
        g.fill();
      }

      // Occhi arrabbiati che guardano verso la preda.
      let lookX = 0;
      let lookY = 0.4;
      if (c.preda) {
        const pr = perGioc.get(c.preda);
        if (pr) {
          const [px, py] = P(pr.x, pr.y);
          const dx = px - nx;
          const dy = py - cy;
          const d = Math.hypot(dx, dy) || 1;
          lookX = (dx / d) * 4;
          lookY = (dy / d) * 4;
        }
      }

      const smorfia = (smorfie.get(c.k) || 0) > 0;
      for (const sx of [-18, 18]) {
        const ex = nx + sx * sc;
        const ey = cy - 2 * sc;
        g.fillStyle = inAvviso ? '#fef08a' : '#f8fafc';
        g.beginPath();
        g.ellipse(ex, ey, 11 * sc, (smorfia ? 12 : 9) * sc, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.arc(ex + lookX, ey + lookY, 5 * sc, 0, TAU);
        g.fill();

        // Sopracciglio arrabbiato.
        g.strokeStyle = '#0f172a';
        g.lineWidth = 4.5 * sc;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ex - 11 * sc, ey - (sx < 0 ? 15 : 8) * sc);
        g.lineTo(ex + 11 * sc, ey - (sx < 0 ? 8 : 15) * sc);
        g.stroke();
      }

      // Bocca (smorfia più grande quando cambia preda).
      g.strokeStyle = inAvviso ? '#fde047' : '#0f172a';
      g.lineWidth = 4 * sc;
      g.beginPath();
      if (smorfia) {
        g.arc(nx, cy + 20 * sc, 10 * sc, 0, TAU);
      } else {
        g.moveTo(nx - 14 * sc, cy + 19 * sc);
        g.quadraticCurveTo(nx, cy + 11 * sc, nx + 14 * sc, cy + 19 * sc);
      }
      g.stroke();
      g.restore();
    }

    // Saette a zig-zag luminose.
    for (const st of saette) {
      const k = clamp(st.vita / st.max, 0, 1);
      g.save();
      g.globalAlpha = k;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = '#fde047';
      g.lineWidth = 18 * k + 4;
      g.beginPath();
      st.pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 7 * k + 2;
      g.stroke();
      g.restore();
    }
  }

  function disegnaDiluvio(g) {
    if (diluvioVis <= 0) return;
    g.save();
    // Velo scuro leggero sopra la scena.
    g.globalAlpha = diluvioVis * 0.24;
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, W, H);

    // Pioggia fitta diagonale a bassa opacità.
    g.globalAlpha = diluvioVis * 0.3;
    g.strokeStyle = '#bae6fd';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    for (const d of gocceDiluvio) {
      const y = (d.y + tVis * d.vel) % (H + 60) - 30;
      const x = ((d.x - tVis * d.vel * 0.22) % (W + 240) + W + 240) % (W + 240) - 120;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - d.lun * 0.25, y + d.lun);
      g.stroke();
    }
    g.restore();
  }

  function disegnaHud(g) {
    ctx.barraTempo(g, Math.max(0, DURATA - mondo.t), DURATA, { w: 560, x: 56, y: 34 });

    const segreto = mondo.t >= DURATA - 10 && !finito;
    if (segreto) {
      ctx.pannello(g, W - 490, 20, 444, 72, { r: 28, colore: 'rgba(15, 23, 42, 0.86)', bordo: '#fde047' });
      ctx.testo(g, '🤫 Chi è il più asciutto?', W - 268, 56, { dim: 30, colore: '#fef08a' });
    } else {
      const top3 = [...mondo.giocatori].sort((a, b) => a.litri - b.litri).slice(0, 3);
      ctx.pannello(g, W - 590, 18, 544, 76, { r: 28, colore: 'rgba(15, 23, 42, 0.82)', bordo: '#38bdf8' });
      const med = ['🥇', '🥈', '🥉'];
      top3.forEach((q, i) => {
        const p = perId.get(q.id);
        if (!p) return;
        const bx = W - 498 + i * 180;
        ctx.testo(g, med[i], bx - 64, 56, { dim: 26, bordo: 0 });
        ctx.testo(g, p.nome, bx + 4, 42, { dim: 20, colore: p.colore, maxW: 120, bordo: 4 });
        ctx.testo(g, `💧 ${fmtNum(q.litri, 1)}`, bx + 4, 70, { dim: 20, colore: '#e0f2fe', bordo: 4 });
      });
    }

    if (bannerTimer > 0 && bannerTesto) {
      g.save();
      g.globalAlpha = clamp(bannerTimer / 0.45, 0, 1);
      ctx.pannello(g, W / 2 - 430, 108, 860, 62, {
        r: 28,
        colore: 'rgba(3, 105, 161, 0.94)',
        bordo: '#fde047',
      });
      ctx.testo(g, bannerTesto, W / 2, 139, { dim: 30, colore: '#fef08a' });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita

  return {
    inizia() {
      iniziato = true;
      aggiornaViste();
    },

    aggiorna(dt) {
      tVis += dt;
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
      if (mondo.diluvio) diluvioVis = Math.min(1, diluvioVis + dt * 1.4);

      for (let i = pozzanghere.length - 1; i >= 0; i--) {
        pozzanghere[i].vita -= dt;
        if (pozzanghere[i].vita <= 0) pozzanghere.splice(i, 1);
      }
      for (let i = bruciature.length - 1; i >= 0; i--) {
        bruciature[i].vita -= dt;
        if (bruciature[i].vita <= 0) bruciature.splice(i, 1);
      }
      for (let i = saette.length - 1; i >= 0; i--) {
        saette[i].vita -= dt;
        if (saette[i].vita <= 0) saette.splice(i, 1);
      }
      for (let i = scieScambio.length - 1; i >= 0; i--) {
        scieScambio[i].vita -= dt;
        if (scieScambio[i].vita <= 0) scieScambio.splice(i, 1);
      }
      for (const [k, v] of smorfie) {
        if (v - dt <= 0) smorfie.delete(k);
        else smorfie.set(k, v - dt);
      }
      for (const [id, v] of fulminatoVis) {
        if (v - dt <= 0) fulminatoVis.delete(id);
        else fulminatoVis.set(id, v - dt);
      }

      if (!iniziato || finito) return;

      const eventi = passo(mondo, Math.min(dt, 0.05));
      let visteCambiate = false;

      for (const ev of eventi) {
        switch (ev.tipo) {
          case 'preda': {
            sfx.bip();
            smorfie.set(ev.nuvola, 0.55);
            ctx.invia(ev.id, { preda: 1, da: null });
            visteCambiate = true;
            break;
          }
          case 'fulmine': {
            const [lx, ly] = P(ev.x, ev.y);
            generaSaetta(lx, ly);
            bruciature.push({ x: lx, y: ly, r: mondo.diluvio ? 54 : 42, vita: 3.5, max: 3.5 });
            if (bruciature.length > 16) bruciature.shift();

            if (ev.ids.length > 0) {
              sfx.zap();
              sfx.boom();
              fx.lampo('#fff', 0.12);
              fx.scuoti(8);
              for (const cid of ev.ids) {
                fulminatoVis.set(cid, 0.3);
                const gC = perGioc.get(cid);
                if (gC) {
                  const [px, py] = P(gC.x, gC.y);
                  fx.testo(px, py - 80, '+4 💧', { colore: '#38bdf8', dim: 44 });
                }
                ctx.invia(cid, { fulmine: 1 });
              }
            } else {
              sfx.zap();
            }
            break;
          }
          case 'diluvio': {
            sfx.segnale();
            fx.lampo('#7dd3fc', 0.25);
            bannerTesto = '🌊 DILUVIO! LE NUVOLE SI SONO ARRABBIATE!';
            bannerTimer = 3.0;
            break;
          }
        }
      }

      if (visteCambiate) aggiornaViste();

      // Pozzanghere decorative lasciate dalle nuvole (max 40, durata 6 s).
      tPozzanghera += dt;
      if (tPozzanghera >= 0.35) {
        tPozzanghera = 0;
        for (const c of mondo.nuvole) {
          const [px, py] = P(c.x, c.y);
          pozzanghere.push({
            x: px + (Math.random() - 0.5) * 34,
            y: py + (Math.random() - 0.5) * 20,
            r: (mondo.diluvio ? 46 : 34) + Math.random() * 14,
            vita: 6,
            max: 6,
          });
          if (pozzanghere.length > 40) pozzanghere.shift();
        }
      }

      if (mondo.t >= DURATA) {
        finito = true;
        ctx.fine(classifica(mondo));
      }
    },

    disegna(g) {
      disegnaSfondo(g);
      disegnaPozzanghereEBruciature(g);
      disegnaSole(g);
      disegnaOmbreNuvoleEIndicatori(g);
      disegnaScieScambio(g);
      disegnaGiocatori(g);
      disegnaNuvoleESaette(g);
      disegnaDiluvio(g);
      disegnaHud(g);
    },

    input(id, d) {
      if (!iniziato || finito || !d) return;
      const g = perGioc.get(id);
      if (!g) return;
      if (Array.isArray(d.j)) {
        let jx = clamp(Number(d.j[0]) || 0, -1, 1);
        let jy = clamp(Number(d.j[1]) || 0, -1, 1);
        const m = Math.hypot(jx, jy);
        if (m > 1) {
          jx /= m;
          jy /= m;
        }
        g.jx = jx;
        g.jy = jy;
      }
      if (d.a) eseguiScambio(id);
    },

    // Cervello unico semplice e leggero (una sola difficoltà: niente livelli diversi).
    bot(id, dt) {
      if (!iniziato || finito) return;
      const g = perGioc.get(id);
      if (!g) return;

      const cpu = ctx.cpu(id);
      const mem = cpu.mem;
      mem.tPensa = (mem.tPensa ?? cpu.num(0.02, 0.16)) - dt;
      if (mem.tPensa > 0) return;
      mem.tPensa = cpu.num(0.12, 0.25);

      // 1. Nuvola più vicina e distanza d.
      let nuv = mondo.nuvole[0];
      let d = Infinity;
      for (const c of mondo.nuvole) {
        const dc = Math.hypot(g.x - c.x, g.y - c.y);
        if (dc < d) {
          d = dc;
          nuv = c;
        }
      }

      const preda = ePreda(id);
      let jx = 0;
      let jy = 0;

      // 2. d < 7.5: scappa nella direzione opposta (lungo il bordo se vicino a un muro).
      if (d < 7.5) {
        const fx = (g.x - nuv.x) / (d || 0.001);
        const fy = (g.y - nuv.y) / (d || 0.001);
        jx = fx;
        jy = fy;

        const limX = LARG / 2 - 3;
        const limY = ALT / 2 - 3;
        if (Math.abs(g.x) > limX && Math.sign(jx) === Math.sign(g.x)) {
          jx = -Math.sign(g.x) * 0.25;
          if (Math.abs(jy) < 0.35) jy = g.y > 0 ? -1 : 1;
        }
        if (Math.abs(g.y) > limY && Math.sign(jy) === Math.sign(g.y)) {
          jy = -Math.sign(g.y) * 0.25;
          if (Math.abs(jx) < 0.35) jx = g.x > 0 ? -1 : 1;
        }

        // 3. Se è la preda: somma metà direzione verso l'avversario più vicino; usa SCAMBIA se vicina.
        if (preda) {
          let avv = null;
          let dAvv = Infinity;
          for (const q of mondo.giocatori) {
            if (q === g) continue;
            const dq = Math.hypot(q.x - g.x, q.y - g.y);
            if (dq < dAvv) {
              dAvv = dq;
              avv = q;
            }
          }
          if (avv && dAvv > 0.01) {
            jx += ((avv.x - g.x) / dAvv) * 0.5;
            jy += ((avv.y - g.y) / dAvv) * 0.5;
          }
          if (d < 3 && g.ricarica <= 0 && bersaglioScambio(mondo, id) && cpu.prob(0.25)) {
            const m = Math.hypot(jx, jy) || 1;
            this.input(id, { j: [jx / m, jy / m], a: 1 });
            return;
          }
        }
      } else {
        // 4. Altrimenti: se bagnato va verso il sole; se asciutto passeggia piano.
        if (g.litri > 0.2) {
          const sx = mondo.sole.x - g.x;
          const sy = mondo.sole.y - g.y;
          const ds = Math.hypot(sx, sy);
          if (ds > 0.4) {
            jx = sx / ds;
            jy = sy / ds;
          }
        } else {
          mem.tPasso = (mem.tPasso ?? 0) - 0.18;
          if (mem.tPasso <= 0 || mem.ang == null) {
            mem.ang = cpu.num(0, TAU);
            mem.tPasso = cpu.num(1.1, 2.6);
          }
          jx = Math.cos(mem.ang) * 0.5;
          jy = Math.sin(mem.ang) * 0.5;
        }
      }

      const m = Math.hypot(jx, jy);
      if (m > 1) {
        jx /= m;
        jy /= m;
      }
      this.input(id, { j: [jx, jy] });
    },
  };
}
