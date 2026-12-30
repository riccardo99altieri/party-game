// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

import { TAU, clamp, lerp, rand } from '../../shared/util.js';
import {
  DURATA,
  T_GRAZIA,
  T_CROLLO_FINALE,
  T_SGRETOLA_BORDO,
  LATO_HEX,
  T_INCRINA,
  T_PREAVVISO_RICRESCITA,
  T_CADUTA_HEX,
  T_URTO_BALZO,
  VEL_CORSA,
  VEL_BALZO,
  DURATA_BALZO,
  creaPartita,
  aggiornaPartita,
  avviaBalzo,
  cellaA,
  classificaFinale,
} from './regole.js';

const SY = 0.76;
const SPESSORE_HEX = 16;

// Vertici di un esagono pointy-top (raggio unitario) precalcolati.
const VERTICI_HEX = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i - Math.PI / 6;
  return { x: Math.cos(a), y: Math.sin(a) };
});

// 12 direzioni candidate per i bot: verso i lati e verso gli spigoli degli esagoni.
const DIR_BOT = Array.from({ length: 12 }, (_, i) => {
  const a = (i * TAU) / 12;
  return { x: Math.cos(a), y: Math.sin(a) };
});
const PASSO_BOT = 0.55; // quanto inclina il joystick quando non ha fretta

// Quanta strada (in unità) si può fare in quella direzione prima di trovare il vuoto.
// `saltata` è il punto d'atterraggio di un balzo: lì intorno l'onda d'urto avrà già
// incrinato tutto.
function stradaLibera(mondo, x, y, dir, vel, saltata = null) {
  const partenza = cellaA(mondo, x, y);
  let d = 0.3;
  for (; d <= 4.5; d += 0.3) {
    const c = cellaA(mondo, x + dir.x * d, y + dir.y * d);
    if (!c || c.stato === 'caduto') break;
    if (c === partenza) continue;
    const quando = d / vel;
    if (c.stato === 'incrinato' && c.timer < quando + 0.12) break;
    if (saltata && c !== saltata && Math.hypot(c.x - saltata.x, c.y - saltata.y) < 2 && quando > T_URTO_BALZO + 0.05) break;
  }
  return d - 0.3;
}

// Un balzo vale solo se atterra su un esagono sano da cui si riesce poi a scappare.
function scegliBalzo(mondo, g) {
  const lungo = VEL_BALZO * DURATA_BALZO;
  let scelta = null;
  let punti = -Infinity;
  for (const dir of DIR_BOT) {
    const x = g.x + dir.x * lungo;
    const y = g.y + dir.y * lungo;
    const c = cellaA(mondo, x, y);
    if (!c || c.stato === 'caduto' || (c.stato === 'incrinato' && c.timer < DURATA_BALZO + 0.3)) continue;
    let fuga = null;
    let strada = 0;
    for (const f of DIR_BOT) {
      const s = stradaLibera(mondo, x, y, f, VEL_CORSA, c);
      if (s > strada) {
        strada = s;
        fuga = f;
      }
    }
    const p = strada - Math.hypot(x, y) * 0.15 + rand(-0.3, 0.3);
    if (fuga && strada >= 2.2 && p > punti) {
      punti = p;
      scelta = { dir, fuga };
    }
  }
  return scelta;
}

// Crepe precalcolate in coordinate normalizzate rispetto al centro esagono.
const CREPE_HEX = [
  [[0, 0], [0.22, -0.18], [0.46, -0.26], [0.68, -0.42]],
  [[0, 0], [-0.24, -0.12], [-0.42, -0.34], [-0.56, -0.62]],
  [[0, 0], [0.12, 0.28], [0.36, 0.44], [0.58, 0.52]],
  [[0, 0], [-0.18, 0.24], [-0.44, 0.36], [-0.66, 0.28]],
  [[0.22, -0.18], [0.48, 0.04], [0.72, 0.1]],
];

export default {
  id: 'alveare',
  nome: 'Alveare Cadente',
  emoji: '🐝',
  colore: '#f59e0b',
  descrizione: 'Ogni esagono che tocchi crolla nel miele: taglia la strada agli altri e salta oltre i buchi!',
  comeSiGioca: [
    'Corri sull’alveare: ogni esagono che calpesti si incrina e precipita nel miele poco dopo!',
    'Premi 🚀 BALZO per saltare oltre i buchi fino a un’altra isola: all’atterraggio incrini anche gli esagoni vicini!',
    'Negli ultimi 25 secondi gli esagoni caduti non ricrescono più: vince l’ultimo che resta in piedi!',
  ],
  controllo: 'balzo',
  crea,
};

function coloreHex(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r},${g},${b})`;
}

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const CX = W / 2;
  const CY = 575;
  const ids = ctx.giocatori.map((p) => p.id);
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const seme = (Math.floor(Math.random() * 1_000_000) + n * 4999) >>> 0;
  const mondo = creaPartita(ids, seme);
  const SCALA = mondo.R === 5 ? 54 : 46;
  const hAvatar = n <= 6 ? 78 : n <= 12 ? 70 : 62;

  let iniziato = false;
  let finito = false;
  let tVis = 0;
  let bannerTimer = 0;
  let bannerTesto = '';
  let bannerColore = '#fde68a';
  const tuffi = new Map(); // id -> tempo trascorso dal tuffo nel miele

  const P = (x, y) => [CX + x * SCALA, CY + y * SCALA * SY];

  // Bollicine decorative nel calderone di miele sottostante
  const bolle = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 197) % (W - 120)) + 60,
    y: ((i * 311) % (H - 120)) + 60,
    r: 10 + (i % 5) * 7,
    vel: 0.35 + (i % 4) * 0.14,
    fase: (i * 0.73) % 1,
  }));

  // Piccole api decorative attorno allo schermo
  const api = Array.from({ length: 4 }, (_, i) => ({
    fase: (i * TAU) / 4,
    rx: 740 + (i % 2) * 80,
    ry: 320 + (i % 2) * 45,
    vel: i % 2 === 0 ? 0.38 : -0.32,
  }));

  ctx.vista('*', { fase: 'attesa' });

  function mostraBanner(testo, durata = 3.2, colore = '#fde68a') {
    bannerTesto = testo;
    bannerTimer = durata;
    bannerColore = colore;
  }

  function termina() {
    if (finito) return;
    finito = true;
    const { gruppi, dettagli } = classificaFinale(mondo);
    ctx.fine({ gruppi, dettagli });
  }

  function eseguiBalzo(id) {
    if (!iniziato || finito) return;
    if (avviaBalzo(mondo, id)) {
      sfx.lancio();
      ctx.invia(id, { balzo: 1 });
      const g = mondo.perId.get(id);
      if (g) {
        const [px, py] = P(g.x, g.y);
        fx.particelle(px, py, {
          n: 7,
          colori: ['#fef3c7', '#fde047', '#ffffff'],
          vel: 150,
          grav: 240,
          vita: 0.28,
          dim: 7,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno sfondo miele ribollente

  function disegnaMiele(g) {
    const grd = g.createRadialGradient(CX, CY, 120, CX, CY, 1180);
    grd.addColorStop(0, '#92400e');
    grd.addColorStop(0.55, '#78350f');
    grd.addColorStop(1, '#451a03');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // Lente onde dorate concentriche
    for (let i = 0; i < 4; i++) {
      const k = (tVis * 0.14 + i / 4) % 1;
      const rx = 240 + k * 820;
      g.save();
      g.globalAlpha = (1 - k) * 0.18;
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(CX, CY, rx, rx * SY, 0, 0, TAU);
      g.stroke();
      g.restore();
    }

    // Bollicine di miele che si gonfiano e scoppiano
    for (const b of bolle) {
      const ciclo = (tVis * b.vel + b.fase) % 1;
      const r = b.r * (0.35 + ciclo * 0.95);
      const a = Math.sin(ciclo * Math.PI) * 0.26;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(b.x, b.y, r, 0, TAU);
      g.fill();
      g.strokeStyle = '#fde68a';
      g.lineWidth = 2.5;
      g.stroke();
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(b.x - r * 0.3, b.y - r * 0.3, r * 0.24, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno esagoni 3D

  function percorsoEsagono(g, cx, cy, rPx, sy = SY) {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const vx = cx + VERTICI_HEX[i].x * rPx;
      const vy = cy + VERTICI_HEX[i].y * rPx * sy;
      if (i === 0) g.moveTo(vx, vy);
      else g.lineTo(vx, vy);
    }
    g.closePath();
  }

  function disegnaCella(g, c) {
    const [cx0, cy0] = P(c.x, c.y);
    const rBase = LATO_HEX * SCALA * 0.945;

    if (c.stato === 'caduto') {
      const dtCad = c.tCrollo >= 0 ? mondo.t - c.tCrollo : 99;
      if (dtCad >= 0 && dtCad < T_CADUTA_HEX) {
        const k = dtCad / T_CADUTA_HEX;
        const sc = 1 - k * 0.55;
        const dy = k * k * 96;
        g.save();
        g.globalAlpha = 1 - k;
        disegnaPrismaEsagono(g, cx0, cy0 + dy, rBase * sc, SPESSORE_HEX * sc, '#ef4444', '#dc2626', '#7f1d1d', '#991b1b', '#fecaca', 1, false);
        g.restore();
        return;
      }

      // Preavviso di ricrescita (0,7 s prima che torni intatto)
      if (!c.definitivo && mondo.t < T_CROLLO_FINALE && c.timer > 0 && c.timer < T_PREAVVISO_RICRESCITA) {
        const k = clamp(1 - c.timer / T_PREAVVISO_RICRESCITA, 0, 1);
        const ySali = cy0 + (1 - k) * 18;
        g.save();
        g.globalAlpha = 0.25 + k * 0.68;
        g.setLineDash([8, 6]);
        g.strokeStyle = '#fde047';
        g.lineWidth = 3.5;
        percorsoEsagono(g, cx0, ySali, rBase * (0.45 + 0.5 * k));
        g.stroke();
        g.setLineDash([]);

        // Bollicine dorate che salgono dal miele
        for (let b = 0; b < 3; b++) {
          const ang = tVis * 4 + b * 2.1 + c.q;
          const bx = cx0 + Math.cos(ang) * rBase * 0.36;
          const by = ySali + Math.sin(ang) * rBase * 0.22 - k * 14;
          g.fillStyle = '#fef08a';
          g.beginPath();
          g.arc(bx, by, 3.5 + k * 2.5, 0, TAU);
          g.fill();
        }
        g.restore();
      } else if (c.definitivo) {
        // Buco vuoto discreto sul miele
        g.save();
        g.globalAlpha = 0.12;
        percorsoEsagono(g, cx0, cy0 + 8, rBase * 0.88);
        g.fillStyle = '#1c0a00';
        g.fill();
        g.restore();
      }
      return;
    }

    let cx = cx0;
    let cy = cy0;
    let colTop = c.anello === mondo.R ? '#f59e0b' : c.anello % 2 === 0 ? '#fbbf24' : '#f7b21b';
    let colBordoInt = '#fde68a';
    let colLatoDx = '#b45309';
    let colLatoSx = '#92400e';
    let colLatoVert = '#78350f';
    let uCrepa = 0;
    let crepato = false;

    if (c.stato === 'incrinato') {
      crepato = true;
      uCrepa = clamp(1 - c.timer / T_INCRINA, 0, 1);
      const amp = 1.6 + uCrepa * 4.5;
      cx += Math.sin(tVis * 58 + c.q * 7.3 + c.r * 5.1) * amp;
      cy += Math.cos(tVis * 63 + c.r * 8.1 - c.q * 3.7) * amp * 0.7;
      colTop = coloreHex([249, 115, 22], [239, 68, 68], uCrepa);
      colBordoInt = coloreHex([254, 215, 170], [254, 202, 202], uCrepa);
      colLatoDx = coloreHex([194, 65, 12], [185, 28, 28], uCrepa);
      colLatoSx = coloreHex([154, 52, 18], [153, 27, 27], uCrepa);
      colLatoVert = coloreHex([124, 45, 18], [127, 29, 29], uCrepa);
    }

    disegnaPrismaEsagono(g, cx, cy, rBase, SPESSORE_HEX, colTop, colLatoDx, colLatoSx, colLatoVert, colBordoInt, uCrepa, crepato);
  }

  function disegnaPrismaEsagono(g, cx, cy, rPx, spess, colTop, colDx, colSx, colVert, colBevel, uCrepa, crepato) {
    const pts = VERTICI_HEX.map((v) => [cx + v.x * rPx, cy + v.y * rPx * SY]);

    // Ombra morbida sotto l'esagono
    g.save();
    g.fillStyle = 'rgba(28, 10, 0, 0.34)';
    percorsoEsagono(g, cx, cy + spess + 5, rPx * 1.01);
    g.fill();
    g.restore();

    // Facce laterali 3D visibili (0->1, 1->2, 2->3)
    const facce = [
      { a: 0, b: 1, col: colVert },
      { a: 1, b: 2, col: colDx },
      { a: 2, b: 3, col: colSx },
    ];
    for (const f of facce) {
      const p1 = pts[f.a];
      const p2 = pts[f.b];
      g.beginPath();
      g.moveTo(p1[0], p1[1]);
      g.lineTo(p2[0], p2[1]);
      g.lineTo(p2[0], p2[1] + spess);
      g.lineTo(p1[0], p1[1] + spess);
      g.closePath();
      g.fillStyle = f.col;
      g.fill();
      g.strokeStyle = 'rgba(69, 26, 3, 0.72)';
      g.lineWidth = 1.6;
      g.stroke();
    }

    // Faccia superiore
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < 6; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = colTop;
    g.fill();
    g.strokeStyle = 'rgba(120, 53, 15, 0.75)';
    g.lineWidth = 2;
    g.stroke();

    // Bordo interno smussato chiaro
    g.beginPath();
    const rInt = rPx * 0.84;
    for (let i = 0; i < 6; i++) {
      const vx = cx + VERTICI_HEX[i].x * rInt;
      const vy = cy + VERTICI_HEX[i].y * rInt * SY;
      if (i === 0) g.moveTo(vx, vy);
      else g.lineTo(vx, vy);
    }
    g.closePath();
    g.strokeStyle = colBevel;
    g.lineWidth = 2.4;
    g.globalAlpha = crepato ? 0.55 : 0.7;
    g.stroke();
    g.globalAlpha = 1;

    // Crepe scure ramificate quando l'esagono sta cedendo
    if (crepato) {
      g.save();
      g.strokeStyle = uCrepa > 0.65 ? '#450a0a' : '#451a03';
      g.lineWidth = 2.2 + uCrepa * 2.2;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const nRami = Math.min(CREPE_HEX.length, 2 + Math.floor(uCrepa * 4));
      for (let i = 0; i < nRami; i++) {
        const ramo = CREPE_HEX[i];
        g.beginPath();
        ramo.forEach(([rx, ry], idx) => {
          const px = cx + rx * rPx;
          const py = cy + ry * rPx * SY;
          if (idx === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.stroke();
      }
      g.restore();
    }
  }

  function disegnaApi(g) {
    for (const a of api) {
      const ang = tVis * a.vel + a.fase;
      const bx = CX + Math.cos(ang) * a.rx;
      const by = CY + Math.sin(ang) * a.ry + Math.sin(tVis * 5 + a.fase) * 14;
      const dir = Math.sin(ang) * a.vel > 0 ? -1 : 1;
      g.save();
      g.translate(bx, by);
      g.scale(dir, 1);
      g.globalAlpha = 0.65;
      // ali
      const bat = Math.sin(tVis * 34 + a.fase) * 6;
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.ellipse(-3, -10 + bat * 0.3, 9, 5, -0.5, 0, TAU);
      g.ellipse(4, -9 - bat * 0.3, 8, 4.5, 0.4, 0, TAU);
      g.fill();
      // corpo
      g.fillStyle = '#facc15';
      g.strokeStyle = '#451a03';
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(0, 0, 12, 8.5, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#1c1917';
      g.fillRect(-5, -7, 3.5, 14);
      g.fillRect(2, -7, 3.5, 14);
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita

  return {
    inizia() {
      iniziato = true;
      ctx.vista('*', { fase: 'via' });
    },

    aggiorna(dt) {
      tVis += dt;
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

      for (const [id, tt] of tuffi) tuffi.set(id, tt + dt);

      if (!iniziato || finito) return;

      const eventi = aggiornaPartita(mondo, Math.min(dt, 0.05));
      for (const ev of eventi) {
        switch (ev.tipo) {
          case 'crollo': {
            sfx.pop();
            const [px, py] = P(ev.x, ev.y);
            fx.particelle(px, py, {
              n: 6,
              colori: ['#f59e0b', '#fbbf24', '#92400e'],
              vel: 160,
              grav: 420,
              vita: 0.4,
              dim: 8,
            });
            break;
          }
          case 'atterraggio': {
            const [px, py] = P(ev.x, ev.y);
            sfx.colpo(0.7);
            fx.anello(px, py, { r: 16, max: 95, colore: '#fde047', vita: 0.35, lw: 7 });
            fx.particelle(px, py, {
              n: 12,
              colori: ['#fde047', '#f59e0b', '#ffffff'],
              vel: 240,
              grav: 360,
              vita: 0.4,
              dim: 9,
            });
            break;
          }
          case 'spinto': {
            ctx.invia(ev.id, { spinto: 1 });
            break;
          }
          case 'caduta': {
            const p = perId.get(ev.id);
            const [px, py] = P(ev.x, ev.y);
            tuffi.set(ev.id, 0);
            sfx.splash();
            fx.particelle(px, py, {
              n: 22,
              colori: ['#fbbf24', '#f59e0b', '#fef3c7'],
              vel: 340,
              grav: 620,
              vita: 0.65,
              dim: 10,
            });
            fx.anello(px, py, { r: 12, max: 90, colore: '#fde68a', vita: 0.45 });
            fx.testo(px, py - 30, 'SPLASH! 🍯', { colore: '#fde68a', dim: 40, vita: 0.95 });
            if (p) ctx.vista(p.id, { fase: 'caduto' });
            break;
          }
          case 'crollo_finale': {
            sfx.segnale();
            fx.scuoti(10);
            fx.lampo('#f97316', 0.22);
            mostraBanner('🚨 CROLLO FINALE! GLI ESAGONI NON RICRESCONO PIÙ!', 4.2, '#fef08a');
            break;
          }
          case 'sgretola_bordo': {
            sfx.bip();
            mostraBanner('⚠️ IL BORDO SI SGRETOLA! CORRI AL CENTRO!', 3.2, '#fed7aa');
            break;
          }
          case 'fine': {
            termina();
            break;
          }
        }
      }
    },

    disegna(g) {
      disegnaMiele(g);

      // Esagoni ordinati dal fondo verso chi guarda (painter's algorithm)
      for (const c of mondo.listaCelle) disegnaCella(g, c);

      // Ombre sul piano z = 0 sotto ogni giocatore vivo (fondamentali durante il BALZO!)
      for (const q of mondo.giocatori) {
        if (!q.vivo) continue;
        const p = perId.get(q.id);
        const [px, py] = P(q.x, q.y);
        const scalaOmbra = clamp(1 - q.z * 0.4, 0.4, 1);
        g.save();
        g.globalAlpha = clamp(0.42 - q.z * 0.16, 0.16, 0.42);
        g.fillStyle = '#1c0a00';
        g.beginPath();
        g.ellipse(px, py, 24 * scalaOmbra, 12 * scalaOmbra, 0, 0, TAU);
        g.fill();
        g.restore();

        // Anello sottile col colore giocatore per leggibilità nella calca
        g.save();
        g.globalAlpha = q.inBalzo ? 0.55 : 0.78;
        g.strokeStyle = p.colore;
        g.lineWidth = 3.5;
        g.beginPath();
        g.ellipse(px, py, 23 * scalaOmbra, 11.5 * scalaOmbra, 0, 0, TAU);
        g.stroke();
        g.restore();
      }

      // Giocatori (vivi e in tuffo rapido nel miele) ordinati per y crescente
      const attori = mondo.giocatori.filter((q) => q.vivo || (tuffi.has(q.id) && tuffi.get(q.id) < 0.65));
      attori.sort((a, b) => a.y - b.y);

      for (const q of attori) {
        const p = perId.get(q.id);
        const [px, py] = P(q.x, q.y);
        if (!q.vivo) {
          const k = clamp(tuffi.get(q.id) / 0.65, 0, 1);
          g.save();
          g.globalAlpha = 1 - k;
          ctx.avatar(g, p.av, px, py + k * 42, hAvatar * (1 - k * 0.55), {
            pose: 'hit',
            t: ctx.tempo,
            dir: q.dirX >= 0 ? 1 : -1,
            espr: 'sorpreso',
            ombra: false,
          });
          g.restore();
          continue;
        }

        const vel = Math.hypot(q.vx, q.vy);
        const pose = finito ? 'cheer' : q.z > 0.02 ? 'jump' : vel > 0.4 ? 'run' : 'idle';
        const dir = q.dirX >= 0 ? 1 : -1;
        const espr = q.inBalzo ? 'felice' : undefined;

        ctx.avatar(g, p.av, px, py - q.z * 52, hAvatar, {
          pose,
          t: ctx.tempo,
          dir,
          espr,
          ombra: false,
        });
        ctx.etichetta(g, p.nome, px, py + 20, p.colore, { dim: 17, maxW: 132 });
      }

      disegnaApi(g);

      // HUD superiore
      const vivi = mondo.giocatori.filter((q) => q.vivo).length;
      ctx.barraTempo(g, Math.max(0, DURATA - mondo.t), DURATA, { w: 560, x: 56, y: 34 });

      ctx.pannello(g, W - 360, 20, 310, 68, { r: 34, colore: 'rgba(69, 26, 3, 0.78)', bordo: '#fbbf24' });
      ctx.testo(g, `🐝 In piedi: ${vivi} / ${n}`, W - 205, 55, { dim: 31, colore: '#fef3c7' });

      if (mondo.crolloFinale) {
        ctx.pannello(g, W / 2 - 235, 22, 470, 60, {
          r: 30,
          colore: 'rgba(185, 28, 28, 0.88)',
          bordo: '#fde047',
        });
        ctx.testo(g, '🚨 CROLLO FINALE! NO RICRESCITA', W / 2, 53, { dim: 26, colore: '#fef08a' });
      } else if (mondo.t < T_GRAZIA && iniziato) {
        ctx.pannello(g, W / 2 - 190, 22, 380, 60, { r: 30, colore: 'rgba(146, 64, 14, 0.82)', bordo: '#fde68a' });
        ctx.testo(g, '🍯 PARTENZA MORBIDA!', W / 2, 53, { dim: 28, colore: '#fef3c7' });
      } else {
        const mancaFinale = Math.max(0, Math.ceil(T_CROLLO_FINALE - mondo.t));
        ctx.pannello(g, W / 2 - 210, 22, 420, 60, { r: 30, colore: 'rgba(69, 26, 3, 0.78)', bordo: 'rgba(253,230,138,0.5)' });
        ctx.testo(g, `🍯 Miele Vivo · Finale tra ${mancaFinale} s`, W / 2, 53, { dim: 26, colore: '#fde68a' });
      }

      if (bannerTimer > 0 && bannerTesto) {
        g.save();
        g.globalAlpha = clamp(bannerTimer / 0.5, 0, 1);
        ctx.pannello(g, W / 2 - 440, 102, 880, 58, {
          r: 28,
          colore: 'rgba(124, 45, 18, 0.92)',
          bordo: '#fde047',
        });
        ctx.testo(g, bannerTesto, W / 2, 132, { dim: 29, colore: bannerColore });
        g.restore();
      }
    },

    input(id, d) {
      const g = mondo.perId.get(id);
      if (!g || !g.vivo || finito || !d) return;
      if (Array.isArray(d.j)) {
        const jx = clamp(Number(d.j[0]) || 0, -1, 1);
        const jy = clamp(Number(d.j[1]) || 0, -1, 1);
        const m = Math.hypot(jx, jy);
        g.jx = m > 1 ? jx / m : jx;
        g.jy = m > 1 ? jy / m : jy;
      }
      if (d.b) eseguiBalzo(id);
    },

    // Unico cervello semplice e leggero (una sola difficoltà: niente livelli diversi).
    // Cammina piano per non mangiarsi il favo e salta solo se la strada finisce.
    bot(id, dt) {
      const g = mondo.perId.get(id);
      if (!g || !g.vivo || g.inBalzo || !iniziato || finito) return;

      const m = ctx.cpu(id).mem;
      m.tPensa = (m.tPensa ?? rand(0.02, 0.16)) - dt;
      if (m.tPensa > 0) return;
      m.tPensa = rand(0.1, 0.16);

      const lx = m.lx ?? g.dirX;
      const ly = m.ly ?? g.dirY;
      let meglio = DIR_BOT[0];
      let meglioPunti = -Infinity;
      let meglioStrada = 0;
      for (const dir of DIR_BOT) {
        const strada = stradaLibera(mondo, g.x, g.y, dir, PASSO_BOT * VEL_CORSA);
        const punti =
          strada + (dir.x * lx + dir.y * ly) * 0.5 - Math.hypot(g.x + dir.x * 2, g.y + dir.y * 2) * 0.12 + rand(-0.3, 0.3);
        if (punti > meglioPunti) {
          meglioPunti = punti;
          meglio = dir;
          meglioStrada = strada;
        }
      }

      if (mondo.t >= T_GRAZIA && g.ricaricaBalzo <= 0 && meglioStrada < 1.6) {
        const salto = scegliBalzo(mondo, g);
        if (salto) {
          // In volo tiene già il dito verso l'uscita, come farebbe una persona.
          this.input(id, { j: [salto.dir.x, salto.dir.y], b: 1 });
          this.input(id, { j: [salto.fuga.x, salto.fuga.y] });
          m.lx = salto.fuga.x;
          m.ly = salto.fuga.y;
          m.tPensa = DURATA_BALZO + rand(0.08, 0.14);
          return;
        }
      }

      m.lx = meglio.x;
      m.ly = meglio.y;
      const sotto = cellaA(mondo, g.x, g.y);
      const fretta = meglioStrada < 2.2 || !sotto || (sotto.stato === 'incrinato' && sotto.timer < 0.45);
      const passo = fretta ? 1 : PASSO_BOT;
      this.input(id, { j: [meglio.x * passo, meglio.y * passo] });
    },
  };
}
