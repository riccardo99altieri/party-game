// Mungi Mungi: tutti a mungere, un pollice per mammella. Ma quando le mucche si girano a
// guardare bisogna fermarsi, o arriva un calcio al secchio. Regole in regole.js.

import { TAU, clamp, fmtNum, shade } from '../../shared/util.js';
import { DURATA, CALCIO_LITRI, STORDITO, TOLLERANZA, programma, faseA, nuovoMungitore, tira } from './regole.js';

export default {
  id: 'mungi',
  nome: 'Mungi Mungi',
  emoji: '🐄',
  colore: '#16a34a',
  descrizione: 'Mungi più latte di tutti… ma fermati se la mucca ti guarda!',
  comeSiGioca: [
    'Con i pollici tira giù le mammelle sul telefono, una volta a sinistra e una a destra: ogni tirata è latte nel secchio',
    'Guarda la TV: quando le mucche drizzano le orecchie stanno per girarsi (o fanno finta). Se si girano, FERMI!',
    `Chi munge mentre la mucca guarda si becca un calcio: −${fmtNum(CALCIO_LITRI, 1)} litri. Dopo ${DURATA} secondi vince chi ha più latte`,
  ],
  controllo: 'mungitura',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const fasi = programma(Math.floor(Math.random() * 1e9));
  const celle = ctx.griglia(n, 40, 150, W - 80, H - 180, { rapporto: 1.65, spazio: 16 });
  let t = 0;
  let partito = false;
  let finito = false;
  let tipo = 'calma';
  let gira = 0; // 0 = la mucca mangia, 1 = ti guarda

  const gioc = ctx.giocatori.map((p, i) => ({ id: p.id, p, c: celle[i], m: nuovoMungitore(), tirata: 0, calcio: 0, macchie: i * 1.7 }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const tempo = () => (partito ? ctx.tempo : 0);
  const vista = (q) => ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', litri: q.m.litri });
  gioc.forEach(vista);

  const scala = (q) => q.c.w / 520;

  function mungi(q, lato) {
    if (!partito || finito) return 'niente';
    const e = tira(q.m, lato, tempo(), fasi);
    const s = scala(q);
    if (e === 'ok') {
      q.tirata = 0.16;
      fx.particelle(q.c.x + q.c.w * 0.46, q.c.y + q.c.h * 0.68, { n: 2, colore: '#ffffff', angolo: Math.PI / 2, apertura: 0.2, vel: 160 * s, vita: 0.25, dim: 9 * s });
    } else if (e === 'calcio') {
      q.calcio = STORDITO;
      const x = q.c.x + q.c.w * 0.46;
      const y = q.c.y + q.c.h * 0.8;
      fx.particelle(x, y, { n: 24, colori: ['#ffffff', '#e0f2fe'], vel: 520 * s, dim: 15 * s, vita: 0.8 });
      fx.testo(x, y - 60 * s, `−${fmtNum(CALCIO_LITRI, 1)} L`, { colore: '#ff4d6d', dim: 60 * s + 14 });
      sfx.colpo(1);
      ctx.invia(q.id, { calcio: STORDITO });
    }
    ctx.invia(q.id, { l: q.m.litri, ultimo: q.m.ultimo });
    return e;
  }

  function termina() {
    finito = true;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = q.m.litri;
      dettagli[q.id] = `${fmtNum(q.m.litri, 1)} litri${q.m.calci ? ` · 🐮💢${q.m.calci}` : ''}`;
    }
    gioc.forEach(vista);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // CPU: munge al suo ritmo; quando vede le orecchie dritte decide se fermarsi subito o
  // rischiare, e quando la mucca si gira si ferma col suo tempo di reazione.

  function pensaBot(q) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    const tt = tempo();
    const f = faseA(fasi, tt);
    if (m.ritmo == null) {
      m.ritmo = cpu.per(2.9, 3.4, 4) * Math.exp(cpu.errore(0.12));
      m.prossimo = cpu.reazione();
      m.fermo = false;
    }
    if (m.fase !== f) {
      // quello che è appena cambiato lo vede dopo un attimo
      m.fase = f;
      m.tVisto = tt + cpu.reazione();
      const prudente = 0.25 * (cpu.tratti.prudenza - 0.5);
      if (f.tipo === 'avviso') m.siFerma = cpu.prob(cpu.per(0.62, 0.66, 0.72) + prudente);
      else m.siFerma = f.tipo === 'guarda';
    }
    if (tt >= m.tVisto && m.fermo !== m.siFerma) {
      m.fermo = m.siFerma;
      if (!m.fermo) m.prossimo = tt;
    }
    if (m.fermo || tt < m.prossimo) return;
    m.lato = 1 - (m.lato ?? 0);
    const e = mungi(q, m.lato);
    m.prossimo = tt + Math.exp(cpu.errore(cpu.per(0.2, 0.14, 0.09))) / m.ritmo;
    if (e === 'ok' && cpu.prob(cpu.per(0.05, 0.02, 0.008))) m.prossimo += cpu.num(0.2, 0.6); // si impiccia con le dita
    if (e === 'calcio') m.prossimo = tt + STORDITO + cpu.reazione();
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function mucca(g, q) {
    // coordinate locali: cella larga 520, alta 315
    const guarda = gira;
    const orecchie = tipo === 'avviso' ? 1 : guarda;
    const arrabbiata = tipo === 'guarda';
    const scuro = '#1b1030';
    g.lineWidth = 5;
    g.strokeStyle = scuro;
    g.lineJoin = 'round';
    // zampe
    const calcio = q.calcio > STORDITO - 0.5 ? Math.sin(((STORDITO - q.calcio) / 0.5) * Math.PI) : 0;
    for (const [x, k] of [[160, 1], [205, 0], [345, 0], [385, 0]]) {
      g.save();
      g.translate(x, 190);
      g.rotate(k ? -calcio * 1.1 : 0);
      g.fillStyle = '#f8fafc';
      g.fillRect(-13, 0, 26, 84);
      g.strokeRect(-13, 0, 26, 84);
      g.fillStyle = '#334155';
      g.fillRect(-14, 72, 28, 16);
      g.restore();
    }
    // coda
    g.beginPath();
    g.moveTo(132, 120);
    g.quadraticCurveTo(95 + Math.sin(t * 3 + q.macchie) * 18, 150, 108 + Math.sin(t * 3 + q.macchie) * 26, 200);
    g.stroke();
    // mammella
    g.beginPath();
    g.ellipse(242, 212, 42, 26, 0, 0, TAU);
    g.fillStyle = '#ffb6cd';
    g.fill();
    g.stroke();
    const giu = q.tirata > 0 ? 10 : 0;
    const sx = q.m.ultimo === 0;
    for (const [x, attiva] of [[228, sx], [256, !sx]]) {
      g.beginPath();
      g.roundRect(x - 7, 226, 14, 18 + (attiva ? giu : 0), 7);
      g.fill();
      g.stroke();
    }
    // corpo e macchie
    g.beginPath();
    g.ellipse(270, 140, 145, 74, 0, 0, TAU);
    g.fillStyle = '#ffffff';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#3f3a4d';
    for (const [x, y, r] of [[200, 100, 42], [300, 175, 36], [330, 90, 40], [165, 165, 26]]) {
      g.beginPath();
      g.ellipse(x + Math.sin(q.macchie) * 16, y, r, r * 0.7, q.macchie, 0, TAU);
      g.fill();
    }
    g.restore();
    g.beginPath();
    g.ellipse(270, 140, 145, 74, 0, 0, TAU);
    g.stroke();
    // testa: bassa sul fieno quando mangia, alta e girata quando guarda
    const hx = 432 - guarda * 24;
    const hy = 168 - Math.max(guarda, tipo === 'avviso' ? 0.45 : 0) * 92 + (guarda < 0.1 && tipo === 'calma' ? Math.sin(t * 7 + q.macchie) * 3 : 0);
    g.beginPath();
    g.moveTo(372, 92);
    g.lineTo(hx - 8, hy - 26);
    g.lineTo(hx - 8, hy + 26);
    g.lineTo(388, 176);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.fill();
    g.stroke();
    // orecchie e corna
    for (const l of [-1, 1]) {
      g.beginPath();
      g.ellipse(hx + l * 46, hy - 24 - orecchie * 16, 21, 11, l * (0.5 - orecchie * 1.4), 0, TAU);
      g.fillStyle = '#3f3a4d';
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(hx + l * 16, hy - 40);
      g.quadraticCurveTo(hx + l * 34, hy - 50, hx + l * 28, hy - 68);
      g.quadraticCurveTo(hx + l * 18, hy - 56, hx + l * 6, hy - 44);
      g.fillStyle = '#fde68a';
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.ellipse(hx, hy, 42, 46, 0, 0, TAU);
    g.fillStyle = arrabbiata ? '#ffd5d5' : '#ffffff';
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(hx, hy + 26, 34, 21, 0, 0, TAU);
    g.fillStyle = '#ffb6cd';
    g.fill();
    g.stroke();
    g.fillStyle = scuro;
    for (const l of [-1, 1]) {
      g.beginPath();
      g.arc(hx + l * 12, hy + 24, 4, 0, TAU);
      g.fill();
      if (guarda > 0.5 || tipo === 'avviso') {
        g.beginPath();
        g.arc(hx + l * 16, hy - 8, 10, 0, TAU);
        g.fillStyle = '#fff';
        g.fill();
        g.stroke();
        g.fillStyle = arrabbiata ? '#dc2626' : scuro;
        g.beginPath();
        g.arc(hx + l * 16 - (arrabbiata ? 3 : 0), hy - 6, 5, 0, TAU);
        g.fill();
      } else {
        g.beginPath();
        g.arc(hx + l * 16, hy - 8, 8, 0.1 * Math.PI, 0.9 * Math.PI);
        g.stroke();
      }
      if (arrabbiata) {
        g.beginPath();
        g.moveTo(hx + l * 30, hy - 28);
        g.lineTo(hx + l * 6, hy - 18);
        g.stroke();
      }
      g.fillStyle = scuro;
    }
  }

  function stalla(g, q, capo) {
    const { x, y, w, h } = q.c;
    ctx.pannello(g, x, y, w, h, { r: 22, colore: tipo === 'guarda' ? 'rgba(160,20,40,0.55)' : capo ? 'rgba(255,220,90,0.55)' : 'rgba(255,255,255,0.22)', bordo: q.p.colore, lw: 5 });
    const s = scala(q);
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 22);
    g.clip();
    g.translate(x, y + h - 312 * s);
    g.scale(s, s);
    // fieno
    g.fillStyle = '#e6b84a';
    g.beginPath();
    g.ellipse(452, 268, 62, 26, 0, 0, TAU);
    g.fill();
    mucca(g, q);
    // secchio (col calcio vola)
    const via = q.calcio > 0 ? clamp((STORDITO - q.calcio) / 0.5, 0, 1) : 0;
    g.save();
    g.translate(242 - via * 90, 256 - Math.sin(via * Math.PI) * 60);
    g.rotate(-via * 1.7);
    g.beginPath();
    g.moveTo(-34, 0);
    g.lineTo(34, 0);
    g.lineTo(26, 48);
    g.lineTo(-26, 48);
    g.closePath();
    g.fillStyle = '#94a3b8';
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0, 34, 8, 0, 0, TAU);
    g.fillStyle = q.m.litri > 0 && !via ? '#ffffff' : '#475569';
    g.fill();
    g.stroke();
    g.restore();
    // chi munge
    ctx.avatar(g, q.p.av, 72, 296 + (q.tirata > 0 ? 5 : 0), 165, { pose: q.calcio > 0 ? 'hit' : 'idle', t, dir: 1, look: [0.9, tipo === 'guarda' ? -0.5 : 0.5] });
    g.restore();
    ctx.testo(g, `${fmtNum(q.m.litri, 1)} L`, x + 18, y + 14 + 24 * s, { dim: 54 * s + 6, allinea: 'left', colore: capo ? '#ffd23f' : '#fff' });
    ctx.etichetta(g, q.p.nome, x + w * 0.8, y + h - 16 * s - 6, q.p.colore, { dim: Math.max(16, 26 * s), maxW: w * 0.32 });
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach(vista);
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) {
        q.tirata = Math.max(0, q.tirata - dt);
        q.calcio = Math.max(0, q.calcio - dt);
      }
      const nuovo = partito && !finito ? faseA(fasi, tempo()).tipo : 'calma';
      if (nuovo !== tipo) {
        tipo = nuovo;
        if (tipo === 'avviso') sfx.pop();
        if (tipo === 'guarda') {
          sfx.boom();
          fx.scuoti(6);
        }
      }
      // la testa finisce di girarsi ben prima che scada la tolleranza
      gira = clamp(gira + (tipo === 'guarda' ? dt : -dt) / (TOLLERANZA * 0.35), 0, 1);
      if (partito && !finito && tempo() >= DURATA) termina();
    },

    disegna(g) {
      const c = g.createLinearGradient(0, 0, 0, H);
      c.addColorStop(0, tipo === 'guarda' ? '#7f1d1d' : '#7dd3fc');
      c.addColorStop(0.45, tipo === 'guarda' ? '#b45309' : '#bbf7d0');
      c.addColorStop(1, '#4d9b45');
      g.fillStyle = c;
      g.fillRect(0, 0, W, H);
      // staccionata
      g.fillStyle = 'rgba(120,72,30,0.45)';
      for (let x = 20; x < W; x += 110) g.fillRect(x, 330, 24, 190);
      g.fillRect(0, 370, W, 22);
      g.fillRect(0, 450, W, 22);
      const max = Math.max(...gioc.map((q) => q.m.litri));
      for (const q of gioc) stalla(g, q, max > 0 && q.m.litri === max);
      ctx.barraTempo(g, DURATA - tempo(), DURATA, { y: 24 });
      const [frase, col] = tipo === 'guarda' ? ['🛑 FERMI! 🛑', '#ff4d6d'] : tipo === 'avviso' ? ['👂 Mu…?', '#ffd23f'] : ['🥛 Mungi! Mungi!', '#ffffff'];
      ctx.testo(g, frase, W / 2, 104, { dim: tipo === 'guarda' ? 70 : 50, colore: col });
    },

    input(id, d) {
      const q = perId.get(id);
      if (q && d && (d.m === 0 || d.m === 1)) mungi(q, d.m);
    },

    bot(id) {
      if (partito && !finito) pensaBot(perId.get(id));
    },
  };
}
