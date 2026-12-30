// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

import { TAU, angDiff, clamp, lerp, seeded } from '../../shared/util.js';
import {
  DURATA,
  T_TRANSUMANZA,
  LARG,
  ALT,
  MEZZA_LARG,
  MEZZA_ALT,
  CORDA_MIN,
  creaMondo,
  passo,
  tira,
  classifica,
} from './regole.js';

export default {
  id: 'lazo',
  nome: 'Lazo al Volo',
  emoji: '🐑',
  colore: '#65a30d',
  descrizione: 'La tua corsa è la tua corda: gira attorno alle pecore e tira il lazo prima degli altri!',
  comeSiGioca: [
    'Corri: dietro di te si srotola la corda. Gira attorno alle pecore e premi 🪢 TIRA! per chiudere il cappio',
    'Più pecore in un colpo, più punti: 1, 3, 6, 10, 15… L’oro vale +3, ma se dentro c’è il caprone nero la corda si spezza!',
    'Anche gli amici si prendono al lazo: restano legati e perdono punti. Ultimi 15 secondi: transumanza, punti doppi!',
  ],
  controllo: 'lazo',
  crea,
};

const SCALA = 39;
const CX = 960;
const CY = 604;
const CAMPO_X = CX - MEZZA_LARG * SCALA; // 102
const CAMPO_Y = CY - MEZZA_ALT * SCALA; // 175
const CAMPO_W = LARG * SCALA; // 1716
const CAMPO_H = ALT * SCALA; // 858
const CANCELLO_LARG = 3.2 * SCALA; // apertura visibile a metà di ogni lato

function miscelaColore(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r},${g},${b})`;
}

// Disegna il corpo della pecora o del caprone (guarda verso destra) su un canvas offscreen.
function creaSpriteAnimale(tipo) {
  const cw = 84;
  const ch = 68;
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext('2d');
  const cx = cw * 0.46;
  const cy = ch * 0.56;

  if (tipo === 'caprone') {
    const pelo = '#2b2438';
    const peloChiaro = '#3f3552';
    const bordo = '#120d1a';
    const bozze = [
      [-15, -3, 12],
      [-5, -10, 13],
      [7, -8, 12],
      [13, 0, 11],
      [-9, 6, 12],
      [4, 7, 12],
    ];
    // Contorno esterno
    g.fillStyle = bordo;
    for (const [ox, oy, r] of bozze) {
      g.beginPath();
      g.arc(cx + ox, cy + oy, r + 3, 0, TAU);
      g.fill();
    }
    // Interno scuro
    g.fillStyle = pelo;
    for (const [ox, oy, r] of bozze) {
      g.beginPath();
      g.arc(cx + ox, cy + oy, r, 0, TAU);
      g.fill();
    }
    // Riflesso leggero sul dorso
    g.fillStyle = peloChiaro;
    g.beginPath();
    g.ellipse(cx - 2, cy - 8, 11, 5.5, -0.1, 0, TAU);
    g.fill();

    // Corna chiare ricurve
    g.strokeStyle = '#d6d3d1';
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + 12, cy - 11);
    g.quadraticCurveTo(cx + 2, cy - 28, cx - 7, cy - 18);
    g.moveTo(cx + 17, cy - 9);
    g.quadraticCurveTo(cx + 26, cy - 26, cx + 14, cy - 24);
    g.stroke();

    // Muso
    g.fillStyle = '#1d1826';
    g.strokeStyle = bordo;
    g.lineWidth = 2.6;
    g.beginPath();
    g.ellipse(cx + 20, cy - 2, 10.5, 8.5, 0.25, 0, TAU);
    g.fill();
    g.stroke();

    // Pizzetto da caprone
    g.fillStyle = '#4c4161';
    g.beginPath();
    g.moveTo(cx + 22, cy + 5);
    g.lineTo(cx + 27, cy + 14);
    g.lineTo(cx + 18, cy + 7);
    g.closePath();
    g.fill();

    // Occhi rossi cattivi
    g.fillStyle = '#ff3b5c';
    g.beginPath();
    g.arc(cx + 21, cy - 4, 2.7, 0, TAU);
    g.arc(cx + 26.5, cy - 2.5, 2.3, 0, TAU);
    g.fill();
    g.strokeStyle = '#120d1a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx + 17, cy - 8.5);
    g.lineTo(cx + 24, cy - 6.2);
    g.moveTo(cx + 29, cy - 5.2);
    g.lineTo(cx + 25, cy - 6);
    g.stroke();
    return cv;
  }

  const oro = tipo === 'oro';
  const vello = oro ? '#ffd23f' : '#f8fafc';
  const ombraVello = oro ? '#f59e0b' : '#e2e8f0';
  const bordo = oro ? '#78350f' : '#2f273c';
  const bozze = [
    [-14, -2, 11.5],
    [-4, -9, 12.5],
    [7, -7, 11.5],
    [13, 1, 10.5],
    [-9, 6, 11],
    [3, 7, 11.5],
  ];

  // Contorno del vello
  g.fillStyle = bordo;
  for (const [ox, oy, r] of bozze) {
    g.beginPath();
    g.arc(cx + ox, cy + oy, r + 3, 0, TAU);
    g.fill();
  }
  // Ombra inferiore
  g.fillStyle = ombraVello;
  for (const [ox, oy, r] of bozze) {
    g.beginPath();
    g.arc(cx + ox, cy + oy, r, 0, TAU);
    g.fill();
  }
  // Vello luminoso
  g.fillStyle = vello;
  for (const [ox, oy, r] of bozze) {
    g.beginPath();
    g.arc(cx + ox - 1, cy + oy - 1.8, r * 0.86, 0, TAU);
    g.fill();
  }

  // Orecchio
  g.fillStyle = '#3b3247';
  g.beginPath();
  g.ellipse(cx + 12, cy - 4, 6.5, 3.6, -0.5, 0, TAU);
  g.fill();

  // Muso #3b3247
  g.fillStyle = '#3b3247';
  g.strokeStyle = '#1f1829';
  g.lineWidth = 2.4;
  g.beginPath();
  g.ellipse(cx + 19.5, cy - 1, 10, 8, 0.18, 0, TAU);
  g.fill();
  g.stroke();

  // Ciuffetto sulla testa
  g.fillStyle = vello;
  g.strokeStyle = bordo;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx + 17, cy - 8, 5.5, 0, TAU);
  g.fill();
  g.stroke();

  // Occhio
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx + 22, cy - 2.5, 2.4, 0, TAU);
  g.fill();
  g.fillStyle = '#1b1030';
  g.beginPath();
  g.arc(cx + 22.8, cy - 2.3, 1.3, 0, TAU);
  g.fill();

  return cv;
}

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const ids = ctx.giocatori.map((p) => p.id);
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const seme = (Math.floor(Math.random() * 1_000_000) + n * 7919) >>> 0;
  const mondo = creaMondo(ids, seme);
  const hAvatar = n <= 6 ? 96 : n <= 11 ? 84 : 74;

  const P = (x, y) => [CX + x * SCALA, CY + y * SCALA];

  // Sprite creati una sola volta dentro crea(ctx)
  const sprite = {
    bianca: creaSpriteAnimale('bianca'),
    oro: creaSpriteAnimale('oro'),
    caprone: creaSpriteAnimale('caprone'),
  };

  // Ciuffi d'erba e fiorellini decorativi fissi sul prato
  const casoDeco = seeded(seme + 7);
  const decorazioni = Array.from({ length: 85 }, (_, i) => {
    const x = casoDeco.range(-MEZZA_LARG + 1.2, MEZZA_LARG - 1.2);
    const y = casoDeco.range(-MEZZA_ALT + 1.2, MEZZA_ALT - 1.2);
    return {
      x,
      y,
      fiore: i % 4 === 0,
      colore: casoDeco.pick(['#fef08a', '#ffffff', '#fbcfe8', '#fde68a']),
      scala: casoDeco.range(0.8, 1.25),
    };
  });

  let iniziato = false;
  let finito = false;
  let tVis = 0;
  let bannerTimer = 0;
  let bannerTesto = '';
  const tiriVis = []; // animazioni di chiusura del lazo (0.35 s)
  const pezziCorda = []; // frammenti della corda spezzata dal caprone
  const vistePrec = new Map(); // id -> firma dell'ultima vista inviata

  function statoBlocco(q) {
    if (q.ko > 0) return 'ko';
    if (q.legato > 0) return 'legato';
    return null;
  }

  function sincronizzaVista(q, forza = false) {
    const fase = iniziato ? 'via' : 'attesa';
    const pronta = q.lunga >= CORDA_MIN && q.ricarica <= 0 && q.ko <= 0 && q.legato <= 0;
    const stato = statoBlocco(q);
    const firma = `${fase}|${pronta ? 1 : 0}|${stato || ''}|${q.punti}`;
    if (!forza && vistePrec.get(q.id) === firma) return;
    vistePrec.set(q.id, firma);
    ctx.vista(q.id, { fase, pronta, stato, punti: q.punti });
  }

  function sincronizzaTutteViste(forza = false) {
    for (const q of mondo.giocatori) sincronizzaVista(q, forza);
  }

  // Manda ctx.vista già dentro crea(ctx).
  sincronizzaTutteViste(true);

  function generaFrammentiCorda(poli, colore) {
    const passo = Math.max(1, Math.floor(poli.length / 10));
    for (let i = 0; i < poli.length - 1; i += passo) {
      const [x1, y1] = P(poli[i][0], poli[i][1]);
      const [x2, y2] = P(poli[Math.min(poli.length - 1, i + passo)][0], poli[Math.min(poli.length - 1, i + passo)][1]);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.max(14, Math.min(34, Math.hypot(x2 - x1, y2 - y1)));
      pezziCorda.push({
        x: mx,
        y: my,
        vx: (Math.random() - 0.5) * 320,
        vy: -120 - Math.random() * 200,
        ang,
        vAng: (Math.random() - 0.5) * 14,
        len,
        colore,
        vita: 0.65,
        max: 0.65,
      });
    }
  }

  function eseguiTiro(id) {
    if (!iniziato || finito) return;
    const ev = tira(mondo, id);
    if (!ev) return;

    const p = perId.get(id);
    const q = mondo.perId.get(id);
    const [px, py] = P(q.x, q.y);
    sfx.whoosh();

    switch (ev.tipo) {
      case 'caprone': {
        sfx.fallimento();
        fx.scuoti(9);
        generaFrammentiCorda(ev.poli, p.colore);
        fx.testo(px, py - 70, 'CRAC!', { colore: '#ff4d6d', dim: 50, vita: 1.0 });
        fx.particelle(px, py - 24, {
          n: 14,
          colori: [p.colore, '#ff4d6d', '#2b2438'],
          vel: 280,
          grav: 520,
          vita: 0.55,
          dim: 9,
        });
        ctx.invia(id, { caprone: 1 });
        break;
      }
      case 'presa': {
        const k = ev.k;
        tiriVis.push({
          poli: ev.poli,
          tx: q.x,
          ty: q.y,
          colore: p.colore,
          pecore: ev.pecore,
          t: 0,
          durata: 0.35,
          vuoto: k === 0 && ev.legati.length === 0,
        });

        if (k >= 1) {
          for (let i = 0; i < k; i++) {
            const nota = i * 2;
            if (i === 0) sfx.punto(nota);
            else ctx.dopo(i * 0.05, () => sfx.punto(nota));
          }
          const dim = 40 + k * 5;
          fx.testo(px, py - 70, `+${ev.punti}`, { colore: p.colore, dim, vita: 1.05 });
          fx.particelle(px, py - 20, {
            n: Math.min(28, 10 + k * 3),
            colori: ev.pecore.some((s) => s.tipo === 'oro') ? ['#ffffff', '#ffd23f', '#fef08a'] : ['#ffffff', '#e2e8f0'],
            vel: 260,
            grav: 360,
            vita: 0.55,
            dim: 10,
          });
          if (k >= 5) {
            fx.scuoti(7);
            fx.testo(px, py - 125, 'GREGGE!', { colore: '#ffd23f', dim: 58, vita: 1.25 });
          }
          ctx.invia(id, { presa: k, punti: ev.punti });
        } else if (ev.legati.length === 0) {
          fx.testo(px, py - 60, 'Vuoto!', { colore: '#d6d3d1', dim: 34, vita: 0.8 });
          ctx.invia(id, { vuoto: 1 });
        } else {
          fx.testo(px, py - 70, `+${ev.punti}`, { colore: p.colore, dim: 42, vita: 1.0 });
        }

        if (ev.legati.length > 0) {
          sfx.colpo(0.8);
          const nomiLegati = [];
          for (const vid of ev.legati) {
            const vp = perId.get(vid);
            const vq = mondo.perId.get(vid);
            if (vp && vq) {
              nomiLegati.push(vp.nome);
              const [vx, vy] = P(vq.x, vq.y);
              fx.testo(vx, vy - 72, 'LEGATO!', { colore: '#fbbf24', dim: 38, vita: 0.95 });
              fx.anello(vx, vy - 18, { r: 16, max: 72, colore: p.colore, vita: 0.35, lw: 6 });
              ctx.invia(vid, { legato: p.nome });
            }
          }
          if (nomiLegati.length > 0) {
            const etichettaNomi = nomiLegati.length === 1 ? nomiLegati[0] : `${nomiLegati[0]} +${nomiLegati.length - 1}`;
            if (k >= 1) ctx.dopo(0.9, () => ctx.invia(id, { preso: etichettaNomi }));
            else ctx.invia(id, { preso: etichettaNomi });
          }
        }
        break;
      }
    }

    sincronizzaTutteViste();
  }

  // ---------------------------------------------------------------------------
  // Disegno scenario

  function disegnaPrato(g, kTramonto) {
    // Sfondo esterno / cielo che vira al tramonto arancione negli ultimi 15 s
    const cielo = g.createLinearGradient(0, 0, 0, H);
    cielo.addColorStop(0, miscelaColore([56, 189, 248], [234, 88, 12], kTramonto));
    cielo.addColorStop(0.28, miscelaColore([132, 204, 22], [245, 158, 11], kTramonto));
    cielo.addColorStop(1, miscelaColore([77, 124, 15], [146, 64, 14], kTramonto));
    g.fillStyle = cielo;
    g.fillRect(0, 0, W, H);

    // Ombra del recinto sul prato esterno
    g.fillStyle = 'rgba(20, 40, 10, 0.25)';
    g.fillRect(CAMPO_X - 8, CAMPO_Y - 6, CAMPO_W + 16, CAMPO_H + 18);

    // Strisce alternate da prato tagliato
    const numStrisce = 14;
    const largStriscia = CAMPO_W / numStrisce;
    const verdeChiaro = miscelaColore([132, 204, 22], [184, 166, 36], kTramonto * 0.72);
    const verdeScuro = miscelaColore([101, 163, 13], [150, 128, 22], kTramonto * 0.72);
    for (let i = 0; i < numStrisce; i++) {
      g.fillStyle = i % 2 === 0 ? verdeChiaro : verdeScuro;
      g.fillRect(CAMPO_X + i * largStriscia, CAMPO_Y, largStriscia + 1, CAMPO_H);
    }

    // Sentieri sterrati in ingresso ai 4 cancelli
    g.fillStyle = miscelaColore([217, 179, 130], [202, 138, 72], kTramonto * 0.5);
    g.beginPath();
    g.ellipse(CX, CAMPO_Y + 6, CANCELLO_LARG * 0.52, 26, 0, 0, TAU);
    g.ellipse(CX, CAMPO_Y + CAMPO_H - 6, CANCELLO_LARG * 0.52, 26, 0, 0, TAU);
    g.ellipse(CAMPO_X + 6, CY, 26, CANCELLO_LARG * 0.52, 0, 0, TAU);
    g.ellipse(CAMPO_X + CAMPO_W - 6, CY, 26, CANCELLO_LARG * 0.52, 0, 0, TAU);
    g.fill();

    // Ciuffi d'erba e fiorellini fissi
    for (const d of decorazioni) {
      const [dx, dy] = P(d.x, d.y);
      if (d.fiore) {
        g.fillStyle = d.colore;
        for (let k = 0; k < 4; k++) {
          const a = (k * TAU) / 4 + 0.4;
          g.beginPath();
          g.arc(dx + Math.cos(a) * 4 * d.scala, dy + Math.sin(a) * 4 * d.scala, 3.2 * d.scala, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#f59e0b';
        g.beginPath();
        g.arc(dx, dy, 2.3 * d.scala, 0, TAU);
        g.fill();
      } else {
        g.strokeStyle = miscelaColore([63, 114, 10], [113, 84, 14], kTramonto * 0.7);
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(dx - 5 * d.scala, dy + 3 * d.scala);
        g.lineTo(dx - 8 * d.scala, dy - 6 * d.scala);
        g.moveTo(dx, dy + 4 * d.scala);
        g.lineTo(dx + 1 * d.scala, dy - 8 * d.scala);
        g.moveTo(dx + 5 * d.scala, dy + 3 * d.scala);
        g.lineTo(dx + 9 * d.scala, dy - 5 * d.scala);
        g.stroke();
      }
    }

    // Velatura dorata/arancione leggera del tramonto sul prato
    if (kTramonto > 0.01) {
      const luce = g.createLinearGradient(0, CAMPO_Y, 0, CAMPO_Y + CAMPO_H);
      luce.addColorStop(0, `rgba(255, 138, 43, ${(0.22 * kTramonto).toFixed(3)})`);
      luce.addColorStop(1, `rgba(194, 65, 12, ${(0.12 * kTramonto).toFixed(3)})`);
      g.fillStyle = luce;
      g.fillRect(CAMPO_X, CAMPO_Y, CAMPO_W, CAMPO_H);
    }
  }

  function disegnaSegmentoStaccionata(g, x1, y1, x2, y2, orizzontale) {
    const legno = '#92400e';
    const legnoChiaro = '#b45309';
    const bordo = '#451a03';
    const len = Math.hypot(x2 - x1, y2 - y1);
    const numPali = Math.max(2, Math.round(len / 95) + 1);

    // Traverse
    if (orizzontale) {
      g.fillStyle = legnoChiaro;
      g.strokeStyle = bordo;
      g.lineWidth = 2.5;
      g.fillRect(x1, y1 - 12, len, 7);
      g.strokeRect(x1, y1 - 12, len, 7);
      g.fillRect(x1, y1 - 2, len, 7);
      g.strokeRect(x1, y1 - 2, len, 7);
    } else {
      g.fillStyle = legnoChiaro;
      g.strokeStyle = bordo;
      g.lineWidth = 2.5;
      g.fillRect(x1 - 5, y1, 10, len);
      g.strokeRect(x1 - 5, y1, 10, len);
    }

    // Pali verticali
    for (let i = 0; i < numPali; i++) {
      const k = i / (numPali - 1);
      const px = lerp(x1, x2, k);
      const py = lerp(y1, y2, k);
      g.fillStyle = legno;
      g.strokeStyle = bordo;
      g.lineWidth = 2.5;
      g.fillRect(px - 7, py - 20, 14, 28);
      g.strokeRect(px - 7, py - 20, 14, 28);
    }
  }

  function disegnaStaccionata(g) {
    const x0 = CAMPO_X;
    const x1 = CAMPO_X + CAMPO_W;
    const y0 = CAMPO_Y;
    const y1 = CAMPO_Y + CAMPO_H;
    const metaG = CANCELLO_LARG / 2;

    // Lato nord (con cancello)
    disegnaSegmentoStaccionata(g, x0, y0, CX - metaG, y0, true);
    disegnaSegmentoStaccionata(g, CX + metaG, y0, x1, y0, true);
    // Lato sud (con cancello)
    disegnaSegmentoStaccionata(g, x0, y1, CX - metaG, y1, true);
    disegnaSegmentoStaccionata(g, CX + metaG, y1, x1, y1, true);
    // Lato ovest (con cancello)
    disegnaSegmentoStaccionata(g, x0, y0, x0, CY - metaG, false);
    disegnaSegmentoStaccionata(g, x0, CY + metaG, x0, y1, false);
    // Lato est (con cancello)
    disegnaSegmentoStaccionata(g, x1, y0, x1, CY - metaG, false);
    disegnaSegmentoStaccionata(g, x1, CY + metaG, x1, y1, false);
  }

  function disegnaCorde(g) {
    g.lineJoin = 'round';
    g.lineCap = 'round';

    for (const q of mondo.giocatori) {
      if (q.corda.length === 0) continue;
      const p = perId.get(q.id);
      const pts = [...q.corda, [q.x, q.y]].map(([x, y]) => P(x, y));
      if (pts.length < 2) continue;

      // Anteprima del cappio quando la corda raggiunge CORDA_MIN
      if (q.lunga >= CORDA_MIN) {
        g.save();
        g.globalAlpha = 0.13;
        g.fillStyle = p.colore;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.closePath();
        g.fill();
        g.restore();

        // Linea tratteggiata dal giocatore alla coda
        const ult = pts[pts.length - 1];
        const pri = pts[0];
        g.save();
        g.globalAlpha = 0.68;
        g.setLineDash([10, 8]);
        g.strokeStyle = p.colore;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(ult[0], ult[1]);
        g.lineTo(pri[0], pri[1]);
        g.stroke();
        g.setLineDash([]);
        g.restore();
      }

      // Contorno scuro da 10 px
      g.strokeStyle = 'rgba(20, 10, 45, 0.86)';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();

      // Linea colorata del giocatore da 6 px
      g.strokeStyle = p.colore;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();

      // Piccolo anello alla coda
      g.fillStyle = p.colore;
      g.strokeStyle = 'rgba(20, 10, 45, 0.9)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(pts[0][0], pts[0][1], 7, 0, TAU);
      g.fill();
      g.stroke();
    }
  }

  function disegnaAnimazioniTiro(g) {
    for (const tv of tiriVis) {
      const k = clamp(tv.t / tv.durata, 0, 1);
      const ease = 1 - Math.pow(1 - k, 2);
      const [tx, ty] = P(tv.tx, tv.ty);

      // Poligono che si stringe verso il giocatore
      g.save();
      g.globalAlpha = (1 - k) * (tv.vuoto ? 0.55 : 0.9);
      g.strokeStyle = tv.colore;
      g.lineWidth = 6 * (1 - k * 0.5);
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i < tv.poli.length; i++) {
        const [ox, oy] = P(tv.poli[i][0], tv.poli[i][1]);
        const x = lerp(ox, tx, ease);
        const y = lerp(oy, ty, ease);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = tv.colore;
      g.globalAlpha = (1 - k) * 0.18;
      g.fill();
      g.globalAlpha = (1 - k) * (tv.vuoto ? 0.55 : 0.9);
      g.stroke();
      g.restore();

      // Pecore catturate che scivolano verso il centro ruotando
      for (const s of tv.pecore) {
        const [sx, sy] = P(s.x, s.y);
        const x = lerp(sx, tx, ease);
        const y = lerp(sy, ty, ease) - Math.sin(k * Math.PI) * 28;
        const sc = 1 - k * 0.55;
        g.save();
        g.globalAlpha = 1 - k * 0.7;
        g.translate(x, y);
        g.rotate(k * 7);
        g.scale(sc, sc);
        const img = sprite[s.tipo] || sprite.bianca;
        g.drawImage(img, -img.width * 0.34, -img.height * 0.38, img.width * 0.68, img.height * 0.68);
        g.restore();
      }
    }

    // Frammenti di corda spezzata dal caprone
    for (const f of pezziCorda) {
      g.save();
      g.globalAlpha = clamp(f.vita / (f.max * 0.45), 0, 1);
      g.translate(f.x, f.y);
      g.rotate(f.ang);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(20, 10, 45, 0.85)';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(-f.len / 2, 0);
      g.lineTo(f.len / 2, 0);
      g.stroke();
      g.strokeStyle = f.colore;
      g.lineWidth = 6;
      g.stroke();
      g.restore();
    }
  }

  function disegnaAnimale(g, s) {
    const [px, py] = P(s.x, s.y);
    const vel = Math.hypot(s.vx, s.vy);
    const dir = (vel > 0.15 ? s.vx : s.mx) < -0.05 ? -1 : 1;
    const fase = vel > 0.25 ? tVis * (7 + vel * 2.1) + s.id : 0;
    const osc = vel > 0.25 ? Math.sin(fase) * 4.5 : 0;
    const saltello = vel > 0.25 ? Math.abs(Math.sin(fase)) * 3.5 : Math.sin(tVis * 2 + s.id) * 1.1;

    // Ombra a terra
    g.save();
    g.fillStyle = 'rgba(20, 35, 10, 0.28)';
    g.beginPath();
    g.ellipse(px, py + 4, 21, 8, 0, 0, TAU);
    g.fill();
    g.restore();

    // Zampette animate
    g.save();
    g.translate(px, py - saltello);
    g.scale(dir, 1);
    g.strokeStyle = s.tipo === 'caprone' ? '#171121' : '#3b3247';
    g.lineWidth = 4.6;
    g.lineCap = 'round';
    const zampe = [
      [-11, osc],
      [-4, -osc],
      [6, osc],
      [12, -osc],
    ];
    for (const [zx, off] of zampe) {
      g.beginPath();
      g.moveTo(zx, -10);
      g.lineTo(zx + off, 4);
      g.stroke();
    }

    const img = sprite[s.tipo] || sprite.bianca;
    const w = 64;
    const h = 52;
    g.drawImage(img, -w * 0.46, -h + 4, w, h);
    g.restore();

    // Scintille sulla pecora d'oro
    if (s.tipo === 'oro') {
      const sp = 0.55 + 0.45 * Math.sin(tVis * 7 + s.id * 1.7);
      const sx = px + Math.cos(tVis * 2.5 + s.id) * 20;
      const sy = py - 32 + Math.sin(tVis * 3.1 + s.id) * 10;
      g.save();
      g.globalAlpha = sp;
      g.fillStyle = '#fef9c3';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 8 : 3;
        const vx = sx + Math.cos(a) * r;
        const vy = sy + Math.sin(a) * r;
        if (i === 0) g.moveTo(vx, vy);
        else g.lineTo(vx, vy);
      }
      g.closePath();
      g.fill();
      g.restore();
    }

    // Sbuffi di fumo sopra il caprone nero
    if (s.tipo === 'caprone') {
      for (let i = 0; i < 2; i++) {
        const ciclo = (tVis * 1.2 + s.id * 0.37 + i * 0.5) % 1;
        g.save();
        g.globalAlpha = (1 - ciclo) * 0.42;
        g.fillStyle = '#6b7280';
        g.beginPath();
        g.arc(px + dir * 10 + Math.sin(ciclo * 5 + s.id) * 6, py - 32 - ciclo * 24, 5 + ciclo * 7, 0, TAU);
        g.fill();
        g.restore();
      }
    }
  }

  function disegnaGiocatore(g, q) {
    const p = perId.get(q.id);
    const [px, py] = P(q.x, q.y);
    const inMoto = q.ko <= 0 && q.legato <= 0 && Math.hypot(q.jx, q.jy) > 0.08 && iniziato;
    const pose = finito ? 'cheer' : q.ko > 0 ? 'hit' : inMoto ? 'run' : 'idle';
    const espr = q.ko > 0 ? 'stordito' : q.legato > 0 ? 'arrabbiato' : undefined;
    const dir = q.dx < -0.05 ? -1 : 1;

    g.save();
    // Chi è immune (e non più legato) lampeggia per leggibilità
    if (q.immune > 0 && q.legato <= 0 && Math.floor(tVis * 14) % 2 === 0) {
      g.globalAlpha = 0.45;
    }

    ctx.avatar(g, p.av, px, py, hAvatar, { pose, t: ctx.tempo, dir, espr });

    // Tre giri di corda attorno a chi è legato
    if (q.legato > 0) {
      const colCorda = (q.legatoDa && perId.get(q.legatoDa)?.colore) || '#ffd23f';
      g.strokeStyle = 'rgba(20, 10, 45, 0.9)';
      g.lineWidth = 8.5;
      g.lineCap = 'round';
      const wC = hAvatar * 0.25;
      for (const fy of [0.34, 0.45, 0.56]) {
        const y = py - hAvatar * fy;
        g.beginPath();
        g.ellipse(px, y, wC, 6, -0.08, 0, TAU);
        g.stroke();
      }
      g.strokeStyle = colCorda;
      g.lineWidth = 4.5;
      for (const fy of [0.34, 0.45, 0.56]) {
        const y = py - hAvatar * fy;
        g.beginPath();
        g.ellipse(px, y, wC, 6, -0.08, 0, TAU);
        g.stroke();
      }
    }
    g.restore();

    ctx.etichetta(g, p.nome, px, py + 18, p.colore, { dim: 18, maxW: 138 });
  }

  function disegnaHud(g) {
    ctx.barraTempo(g, Math.max(0, DURATA - mondo.t), DURATA, { w: 560, x: 56, y: 34 });

    const segreti = DURATA - mondo.t <= 10 && !finito;
    if (segreti) {
      ctx.pannello(g, W - 430, 20, 380, 68, { r: 28, colore: 'rgba(25, 12, 60, 0.84)', bordo: '#ffd23f' });
      ctx.testo(g, '🤫 Punteggi segreti!', W - 240, 54, { dim: 30, colore: '#fde68a' });
    } else {
      const top3 = [...mondo.giocatori].sort((a, b) => b.punti - a.punti || b.migliore - a.migliore).slice(0, 3);
      const medaglie = ['🥇', '🥈', '🥉'];
      const wBox = 540;
      const xBox = W - wBox - 46;
      ctx.pannello(g, xBox, 18, wBox, 78, { r: 24, colore: 'rgba(25, 12, 60, 0.78)', bordo: 'rgba(255,255,255,0.28)' });
      const wSlot = wBox / Math.max(1, top3.length);
      top3.forEach((q, idx) => {
        const p = perId.get(q.id);
        const cxSlot = xBox + idx * wSlot + wSlot / 2;
        ctx.testo(g, `${medaglie[idx]} ${p.nome}`, cxSlot, 40, { dim: 21, colore: p.colore, maxW: wSlot - 16 });
        ctx.testo(g, `${q.punti} pt`, cxSlot, 69, { dim: 24, colore: '#ffffff' });
      });
    }

    // Banner centrale transumanza
    if (bannerTimer > 0 && bannerTesto) {
      g.save();
      g.globalAlpha = clamp(bannerTimer / 0.5, 0, 1);
      ctx.pannello(g, W / 2 - 420, 100, 840, 60, {
        r: 28,
        colore: 'rgba(154, 52, 18, 0.92)',
        bordo: '#fde047',
      });
      ctx.testo(g, bannerTesto, W / 2, 131, { dim: 31, colore: '#fef08a' });
      g.restore();
    } else if (mondo.t >= T_TRANSUMANZA && !finito) {
      ctx.pannello(g, W / 2 - 190, 22, 380, 56, {
        r: 28,
        colore: 'rgba(154, 52, 18, 0.85)',
        bordo: '#fde047',
      });
      ctx.testo(g, '🌅 PUNTI DOPPI ×2', W / 2, 50, { dim: 26, colore: '#fef08a' });
    }
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita

  return {
    inizia() {
      iniziato = true;
      sincronizzaTutteViste(true);
    },

    rientrato(id) {
      const q = mondo.perId.get(id);
      if (q) sincronizzaVista(q, true);
    },

    aggiorna(dt) {
      const d = Math.min(dt, 0.05);
      tVis += d;
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - d);

      // Animazioni tiro
      for (let i = tiriVis.length - 1; i >= 0; i--) {
        tiriVis[i].t += d;
        if (tiriVis[i].t >= tiriVis[i].durata) tiriVis.splice(i, 1);
      }

      // Frammenti di corda spezzata
      for (let i = pezziCorda.length - 1; i >= 0; i--) {
        const f = pezziCorda[i];
        f.vy += 680 * d;
        f.x += f.vx * d;
        f.y += f.vy * d;
        f.ang += f.vAng * d;
        f.vita -= d;
        if (f.vita <= 0) pezziCorda.splice(i, 1);
      }

      if (!iniziato || finito) return;

      const eventi = passo(mondo, d);
      for (const ev of eventi) {
        switch (ev.tipo) {
          case 'transumanza': {
            sfx.segnale();
            fx.lampo('#ffb457', 0.25);
            bannerTesto = '🌅 TRANSUMANZA! PUNTI DOPPI!';
            bannerTimer = 3.0;
            break;
          }
        }
      }

      sincronizzaTutteViste();

      if (mondo.t >= DURATA) {
        finito = true;
        ctx.fine(classifica(mondo));
      }
    },

    disegna(g) {
      const kTramonto = mondo.t >= T_TRANSUMANZA ? clamp((mondo.t - T_TRANSUMANZA) / 2.5, 0, 1) : 0;
      disegnaPrato(g, kTramonto);
      disegnaCorde(g);
      disegnaAnimazioniTiro(g);

      // Pecore e giocatori ordinati insieme per y crescente
      const entita = [];
      for (const s of mondo.pecore) entita.push({ y: s.y, tipo: 'a', ref: s });
      for (const q of mondo.giocatori) entita.push({ y: q.y, tipo: 'g', ref: q });
      entita.sort((a, b) => a.y - b.y);
      for (const e of entita) {
        if (e.tipo === 'a') disegnaAnimale(g, e.ref);
        else disegnaGiocatore(g, e.ref);
      }

      disegnaStaccionata(g);
      disegnaHud(g);
    },

    input(id, d) {
      const q = mondo.perId.get(id);
      if (!q || finito || !d) return;
      if (Array.isArray(d.j)) {
        const jx = clamp(Number(d.j[0]) || 0, -1, 1);
        const jy = clamp(Number(d.j[1]) || 0, -1, 1);
        const m = Math.hypot(jx, jy);
        q.jx = m > 1 ? jx / m : jx;
        q.jy = m > 1 ? jy / m : jy;
      }
      if (d.a) eseguiTiro(id);
    },

    // Unico cervello semplice e leggero (una sola difficoltà: niente livelli diversi).
    bot(id, dt) {
      const g = mondo.perId.get(id);
      if (!g || !iniziato || finito) return;

      const cpu = ctx.cpu(id);
      const mem = cpu.mem;

      // 1. ko o legato: dimentica il piano
      if (g.ko > 0 || g.legato > 0) {
        mem.bersaglio = null;
        mem.fase = null;
        mem.tPensa = cpu.num(0.15, 0.35);
        this.input(id, { j: [0, 0] });
        return;
      }

      const limCx = MEZZA_LARG - 3;
      const limCy = MEZZA_ALT - 3;

      // 2. Senza bersaglio (ogni 0.2–0.5 s)
      if (!mem.bersaglio) {
        mem.tPensa = (mem.tPensa ?? 0) - dt;
        if (mem.tPensa > 0) {
          this.input(id, { j: [mem.jx || 0, mem.jy || 0] });
          return;
        }
        mem.tPensa = cpu.num(0.2, 0.5);

        const buone = mondo.pecore.filter((s) => s.tipo !== 'caprone');
        if (buone.length === 0) {
          this.input(id, { j: [0, 0] });
          return;
        }

        let migliore = null;
        let votoMax = -Infinity;
        for (let k = 0; k < 6; k++) {
          const cand = cpu.scegli(buone);
          let voto = -0.16 * Math.hypot(cand.x - g.x, cand.y - g.y);
          for (const s of mondo.pecore) {
            const d = Math.hypot(s.x - cand.x, s.y - cand.y);
            if (s.tipo === 'caprone') {
              if (d < 4) voto -= 6;
            } else if (d < 2.2) {
              voto += s.tipo === 'oro' ? 3 : 1;
            }
          }
          if (voto > votoMax) {
            votoMax = voto;
            migliore = cand;
          }
        }

        if (migliore) {
          mem.bersaglio = migliore;
          mem.fase = 'avvicina';
          mem.cx = clamp(migliore.x, -limCx, limCx);
          mem.cy = clamp(migliore.y, -limCy, limCy);
          mem.verso = cpu.prob(0.5) ? 1 : -1;
          mem.raggio = cpu.num(2.5, 3.0);
          mem.angObiettivo = cpu.num(5.2, 6.0);
          mem.angFatto = 0;
          mem.angPrec = null;
          mem.tFase = 0;
        }
        return;
      }

      mem.tFase += dt;

      // 3. Avvicinati al centro del giro
      if (mem.fase === 'avvicina') {
        const b = mem.bersaglio;
        if (mondo.pecore.includes(b)) {
          mem.cx = clamp(b.x, -limCx, limCx);
          mem.cy = clamp(b.y, -limCy, limCy);
        }
        const dx = mem.cx - g.x;
        const dy = mem.cy - g.y;
        const d = Math.hypot(dx, dy);
        if (d <= mem.raggio + 0.4) {
          mem.fase = 'gira';
          mem.tFase = 0;
          mem.angFatto = 0;
          mem.angPrec = Math.atan2(g.y - mem.cy, g.x - mem.cx);
        } else if (mem.tFase > 4) {
          mem.bersaglio = null;
          mem.fase = null;
          return;
        } else {
          const jx = d > 1e-4 ? dx / d : 0;
          const jy = d > 1e-4 ? dy / d : 0;
          mem.jx = jx;
          mem.jy = jy;
          this.input(id, { j: [jx, jy] });
          return;
        }
      }

      // 4. Gira attorno al centro scelto (sempre >= 3 u dal recinto)
      if (mem.fase === 'gira') {
        if (mem.tFase > 5) {
          mem.bersaglio = null;
          mem.fase = null;
          return;
        }
        mem.cx = clamp(mem.cx, -limCx, limCx);
        mem.cy = clamp(mem.cy, -limCy, limCy);
        const rx = g.x - mem.cx;
        const ry = g.y - mem.cy;
        const d = Math.hypot(rx, ry) || 0.001;
        const ux = rx / d;
        const uy = ry / d;
        const angOra = Math.atan2(ry, rx);
        if (mem.angPrec !== null) {
          const delta = angDiff(mem.angPrec, angOra) * mem.verso;
          if (delta > 0) mem.angFatto += delta;
        }
        mem.angPrec = angOra;

        // Tangente + correzione radiale verso il raggio scelto
        const tx = -uy * mem.verso;
        const ty = ux * mem.verso;
        const corr = clamp((mem.raggio - d) * 0.8, -0.8, 0.8);
        let jx = tx + ux * corr;
        let jy = ty + uy * corr;
        const mj = Math.hypot(jx, jy) || 1;
        jx /= mj;
        jy /= mj;
        mem.jx = jx;
        mem.jy = jy;
        this.input(id, { j: [jx, jy] });

        // 5. Dopo 5.2–6.0 radianti tira (75% si accorge di un caprone nel cerchio e rinuncia)
        if (mem.angFatto >= mem.angObiettivo && g.ricarica <= 0 && g.lunga >= CORDA_MIN) {
          let caproneDentro = false;
          for (const s of mondo.pecore) {
            if (s.tipo === 'caprone' && Math.hypot(s.x - mem.cx, s.y - mem.cy) < mem.raggio + 0.6) {
              caproneDentro = true;
              break;
            }
          }
          if (caproneDentro && cpu.prob(0.75)) {
            mem.bersaglio = null;
            mem.fase = null;
            mem.tPensa = cpu.num(0.15, 0.3);
            return;
          }
          this.input(id, { a: 1 });
          mem.bersaglio = null;
          mem.fase = null;
          mem.tPensa = cpu.num(0.15, 0.35);
        }
      }
    },
  };
}
