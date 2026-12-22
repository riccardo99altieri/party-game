// Vernice Fresca: ognuno ha un rullo del suo colore e dipinge dove cammina, anche sopra
// ai colori degli altri. Vince chi ha più pavimento allo scadere. Regole in regole.js.

import { TAU, clamp, fmtPct, rand, shade } from '../../shared/util.js';
import {
  COL, RIG, DURATA, NASCOSTA, VEL, R_RULLO, R_SPLAT, R_SECCHIO, RICARICA, SCIVOLATA, OGNI_SECCHIO,
  creaCampo, dipingi, conta, partenze, muovi,
} from './regole.js';

const CELLA = 34;
const X0 = (1920 - COL * CELLA) / 2;
const Y0 = 196;

export default {
  id: 'vernice',
  nome: 'Vernice Fresca',
  emoji: '🖌️',
  colore: '#db2777',
  descrizione: 'Dipingi il pavimento del tuo colore, anche sopra agli altri!',
  comeSiGioca: [
    'Con la levetta corri: il rullo dipinge del tuo colore dove passi, anche sopra ai colori degli altri',
    `💥 SPLAT fa una macchia grande e fa scivolare chi ti è vicino (si ricarica in ${RICARICA} secondi). I secchi 🪣 fanno una macchia enorme`,
    `Dopo ${DURATA} secondi vince chi ha più pavimento. Negli ultimi ${NASCOSTA} secondi la classifica sparisce!`,
  ],
  controllo: 'joystick',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const H_AV = n > 8 ? 78 : 94;
  let t = 0;
  let partito = false;
  let finito = false;
  let tSecchio = OGNI_SECCHIO * 0.7;
  let tConta = 0;
  let quote = new Array(n).fill(0);
  let secchi = [];
  const campo = creaCampo();

  // La vernice si disegna una volta sola, su un canvas a parte.
  const tela = document.createElement('canvas');
  tela.width = COL * CELLA;
  tela.height = RIG * CELLA;
  const gt = tela.getContext('2d');

  const posti = partenze(n);
  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id, p, i,
    x: posti[i].x, y: posti[i].y, vx: 0, vy: 0, jx: 0, jy: 0, dir: posti[i].x > COL / 2 ? -1 : 1,
    cd: 0, terra: 0, splat: 0,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  ctx.vista('*', { fase: 'pronti' });

  const px = (x) => X0 + x * CELLA;
  const py = (y) => Y0 + y * CELLA;
  const tempo = () => (partito ? ctx.tempo : 0);

  function colora(q, r) {
    gt.fillStyle = q.p.colore;
    dipingi(campo, q.x, q.y, r, q.i, (i) => {
      const cx = ((i % COL) + 0.5) * CELLA;
      const cy = (Math.floor(i / COL) + 0.5) * CELLA;
      gt.beginPath();
      gt.roundRect(cx - CELLA * 0.63, cy - CELLA * 0.63, CELLA * 1.26, CELLA * 1.26, CELLA * 0.4);
      gt.fill();
    });
  }

  function macchia(q, r) {
    colora(q, r);
    fx.anello(px(q.x), py(q.y), { max: r * CELLA, colore: q.p.colore, lw: 14, vita: 0.4 });
    fx.particelle(px(q.x), py(q.y), { n: 16, colori: [q.p.colore, shade(q.p.colore, 0.4)], vel: 480, vita: 0.6, dim: 14 });
  }

  function splat(q) {
    if (!partito || finito || q.cd > 0 || q.terra > 0) return;
    q.cd = RICARICA;
    q.splat = 0.4;
    macchia(q, R_SPLAT);
    let presi = 0;
    for (const o of gioc) {
      if (o === q || o.terra > 0 || Math.hypot(o.x - q.x, o.y - q.y) > R_SPLAT) continue;
      o.terra = SCIVOLATA;
      presi++;
      ctx.invia(o.id, { scivola: 1 });
    }
    sfx.splash();
    ctx.invia(q.id, { splat: 1, presi });
  }

  function termina() {
    finito = true;
    const c = conta(campo, n);
    const punteggi = {};
    for (const q of gioc) punteggi[q.id] = c[q.i];
    quote = c;
    ctx.fine({ punteggi, alto: true, fmt: (v) => fmtPct((v / campo.length) * 100) });
  }

  // ---------------------------------------------------------------------------
  // CPU: ogni tanto guarda qualche punto del pavimento e va dove c'è più da dipingere
  // (preferendo il colore di chi è in testa), usa lo SPLAT quando qualcuno è a tiro
  // o c'è tanto da coprire, corre ai secchi vicini.

  function valore(q, x, y, capo) {
    let v = 0;
    for (let k = 0; k < 9; k++) {
      const cx = Math.floor(clamp(x + ((k % 3) - 1) * 1.6, 0, COL - 1));
      const cy = Math.floor(clamp(y + (Math.floor(k / 3) - 1) * 1.6, 0, RIG - 1));
      const c = campo[cy * COL + cx];
      if (c === q.i) continue;
      v += c === capo ? 1.5 : c < 0 ? 1 : 1.2;
    }
    return v;
  }

  function pensaBot(q, dt) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    m.t = (m.t ?? cpu.reazione()) - dt;
    if (m.t <= 0) {
      m.t = cpu.per(1.3, 0.85, 0.5) * cpu.num(0.7, 1.3);
      const capo = tempo() < DURATA - NASCOSTA ? quote.indexOf(Math.max(...quote)) : -1;
      let meglio = -Infinity;
      const prove = cpu.per(2, 5, 12);
      for (let k = 0; k < prove; k++) {
        const a = rand(0, TAU);
        const d = rand(4, 13);
        const x = clamp(q.x + Math.cos(a) * d, 1, COL - 1);
        const y = clamp(q.y + Math.sin(a) * d, 1, RIG - 1);
        // conta quello che si dipinge per strada
        const v = valore(q, x, y, capo) + valore(q, (x + q.x) / 2, (y + q.y) / 2, capo) - d * 0.12;
        if (v > meglio) {
          meglio = v;
          m.meta = [x, y];
        }
      }
      for (const s of secchi) if (s.eta > 0.4 && Math.hypot(s.x - q.x, s.y - q.y) < cpu.per(5, 10, 15)) m.meta = [s.x, s.y];
      const vicini = gioc.filter((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < R_SPLAT * 0.9).length;
      if (q.cd <= 0 && (vicini ? cpu.prob(cpu.per(0.35, 0.65, 0.9)) : valore(q, q.x + q.vx * 0.2, q.y + q.vy * 0.2, capo) > 4 && cpu.prob(cpu.per(0.2, 0.4, 0.7)))) splat(q);
    }
    if (!m.meta) return;
    const dx = m.meta[0] - q.x;
    const dy = m.meta[1] - q.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.7) {
      m.t = Math.min(m.t, cpu.per(0.35, 0.18, 0.08));
      if (cpu.livello === 0) {
        q.jx *= 0.85;
        q.jy *= 0.85;
      }
      return;
    }
    const f = cpu.per(0.88, 0.96, 1);
    q.jx += ((dx / d) * f - q.jx) * 0.2;
    q.jy += ((dy / d) * f - q.jy) * 0.2;
  }

  return {
    inizia() {
      partito = true;
      ctx.vista('*', { fase: 'via' });
    },

    aggiorna(dt) {
      t += dt;
      if (!partito || finito) return;
      for (const q of gioc) {
        q.cd = Math.max(0, q.cd - dt);
        q.splat = Math.max(0, q.splat - dt);
        q.terra = Math.max(0, q.terra - dt);
        const fermo = q.terra > 0;
        muovi(q, fermo ? 0 : q.jx, fermo ? 0 : q.jy, dt);
        if (Math.abs(q.vx) > VEL * 0.1) q.dir = q.vx > 0 ? 1 : -1;
        if (!fermo) colora(q, R_RULLO);
      }
      // secchi
      tSecchio -= dt;
      if (tSecchio <= 0 && secchi.length < 3) {
        tSecchio = OGNI_SECCHIO * (n > 8 ? 0.6 : 1);
        secchi.push({ x: rand(4, COL - 4), y: rand(4, RIG - 3), eta: 0 });
        sfx.pop();
      }
      for (const s of secchi) {
        s.eta += dt;
        const q = gioc.filter((o) => o.terra <= 0 && Math.hypot(o.x - s.x, o.y - s.y) < 1.6).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
        if (!q) continue;
        s.preso = true;
        macchia(q, R_SECCHIO);
        fx.scuoti(6);
        sfx.splash();
        ctx.invia(q.id, { secchio: 1 });
      }
      secchi = secchi.filter((s) => !s.preso);
      tConta -= dt;
      if (tConta <= 0) {
        tConta = 0.25;
        quote = conta(campo, n);
      }
      if (tempo() >= DURATA) termina();
    },

    disegna(g) {
      g.fillStyle = '#2a1436';
      g.fillRect(0, 0, W, H);
      const lw = COL * CELLA;
      const lh = RIG * CELLA;
      g.fillStyle = '#1b1030';
      g.beginPath();
      g.roundRect(X0 - 14, Y0 - 14, lw + 28, lh + 28, 26);
      g.fill();
      g.fillStyle = '#f3ead9';
      g.fillRect(X0, Y0, lw, lh);
      g.fillStyle = 'rgba(120,90,60,0.08)';
      for (let y = 0; y < RIG / 2; y++) for (let x = y % 2; x < COL / 2; x += 2) g.fillRect(X0 + x * CELLA * 2, Y0 + y * CELLA * 2, CELLA * 2, CELLA * 2);
      g.save();
      g.beginPath();
      g.rect(X0, Y0, lw, lh);
      g.clip();
      g.drawImage(tela, X0, Y0);
      g.restore();

      for (const s of secchi) {
        const b = Math.sin(t * 5 + s.x) * 5;
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.ellipse(px(s.x), py(s.y) + 26, 28, 9, 0, 0, TAU);
        g.fill();
        ctx.testo(g, '🪣', px(s.x), py(s.y) + b, { dim: 58 * clamp(s.eta / 0.25, 0.2, 1), bordo: 0 });
      }

      for (const q of [...gioc].sort((a, b) => a.y - b.y)) {
        const x = px(q.x);
        const y = py(q.y) + 14;
        const v = Math.hypot(q.vx, q.vy);
        if (q.terra <= 0) {
          // rullo davanti ai piedi
          const rx = x + q.dir * H_AV * 0.42;
          g.strokeStyle = '#1b1030';
          g.lineWidth = 7;
          g.beginPath();
          g.moveTo(x + q.dir * H_AV * 0.15, y - H_AV * 0.35);
          g.lineTo(rx, y - 6);
          g.stroke();
          g.beginPath();
          g.roundRect(rx - 10, y - 20, 20, 30, 7);
          g.fillStyle = shade(q.p.colore, 0.25);
          g.fill();
          g.lineWidth = 4;
          g.stroke();
        }
        ctx.avatar(g, q.p.av, x, y, H_AV, { pose: q.terra > 0 ? 'hit' : q.splat > 0 ? 'jump' : v > 1.5 ? 'run' : 'idle', t, dir: q.dir, look: [q.dir * 0.6, 0] });
        ctx.etichetta(g, q.p.nome, x, y + 15, q.p.colore, { dim: n > 8 ? 15 : 17, maxW: 120 });
      }

      // tempo e fette di pavimento
      ctx.barraTempo(g, DURATA - tempo(), DURATA, { y: 22 });
      const segreta = tempo() > DURATA - NASCOSTA && !finito;
      const bw = 1500;
      const bx = (W - bw) / 2;
      const by = 76;
      const bh = 50;
      ctx.pannello(g, bx - 6, by - 6, bw + 12, bh + 12, { r: 18 });
      if (segreta) ctx.testo(g, '🤫 Chi sta vincendo? Classifica segreta!', W / 2, by + bh / 2, { dim: 34, colore: '#ffd23f' });
      else {
        const tot = quote.reduce((a, b) => a + b, 0) || 1;
        const max = Math.max(...quote);
        let x = bx;
        for (const q of [...gioc].sort((a, b) => quote[b.i] - quote[a.i])) {
          const w = (quote[q.i] / tot) * bw;
          if (w < 1) continue;
          g.fillStyle = q.p.colore;
          g.fillRect(x, by, w, bh);
          if (w > 46) ctx.testa(g, q.p.av, x + w / 2, by + bh / 2, 19, { t });
          if (quote[q.i] === max && w > 90) ctx.testo(g, '👑', x + w / 2 - 38, by + bh / 2, { dim: 28, bordo: 0 });
          x += w;
        }
      }
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d) return;
      if (Array.isArray(d.j)) {
        q.jx = clamp(Number(d.j[0]) || 0, -1, 1);
        q.jy = clamp(Number(d.j[1]) || 0, -1, 1);
      }
      if (d.s) splat(q);
    },

    bot(id, dt) {
      if (partito && !finito) pensaBot(perId.get(id), dt);
    },
  };
}
