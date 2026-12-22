// Il Librone: siete in piedi su un libro gigante. Ogni pagina si alza dalla costola, resta
// un attimo dritta e poi cade: si salva solo chi sta dove c'è un buco. Regole in regole.js.

import { TAU, clamp, lerp, shade } from '../../shared/util.js';
import { LARG, PROF, VEL, PAGINE, VITE, PAUSA, FORME, pagina, salvo, generaBuchi, muovi, separa, punteggio } from './regole.js';

const COLORI = ['#fde68a', '#fecaca', '#bfdbfe', '#bbf7d0', '#ddd6fe', '#fed7aa', '#a5f3fc'];
const T_ALZATA = 0.35;

export default {
  id: 'librone',
  nome: 'Il Librone',
  emoji: '📖',
  colore: '#0f766e',
  descrizione: 'La pagina gigante sta per cadere: corri dove c\'è il buco!',
  comeSiGioca: [
    'Siete in piedi su un libro gigante: con la levetta corri dove vuoi',
    'La pagina si alza in fondo e poi cade verso di voi: mettiti dove cadrà un buco. Quello che è in alto sulla pagina finisce più vicino a voi!',
    `Hai ${VITE} vite. Le pagine sono sempre più veloci e i buchi sempre meno: vince chi resta in piedi`,
  ],
  controllo: 'joystick',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const H_AV = n > 8 ? 104 : 124;
  const Y0 = 545; // la costola del libro
  let t = 0;
  let partito = false;
  let finito = false;
  let num = 0; // pagina in corso
  let fase = 'attesa'; // attesa | caduta | pausa
  let tFase = 0;
  let fineTra = -1;
  let buchi = [];
  let colPavimento = '#fff7e0';
  let colPagina = COLORI[0];

  const gioc = ctx.giocatori.map((p, i) => {
    const a = (i / n) * TAU + 0.3;
    return {
      id: p.id, p,
      x: LARG / 2 + Math.cos(a) * 2.6,
      y: PROF / 2 + 0.3 + Math.sin(a) * 1.4,
      vx: 0, vy: 0, jx: 0, jy: 0, dir: 1,
      vite: VITE, uscito: 0, piatto: 0, esulta: 0,
    };
  });
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const vivi = () => gioc.filter((q) => q.vite > 0);
  const vista = (q) => ctx.vista(q.id, { vite: q.vite, schiacciato: q.piatto > 0, uscito: q.uscito });
  gioc.forEach(vista);

  // Punto della pagina (x, y dalla costola) con la pagina alzata di `ang` (0 = a terra).
  function proj(x, y, ang = 0) {
    const prof = y * Math.cos(ang);
    const alto = y * Math.sin(ang);
    const s = 0.84 + 0.16 * (prof / PROF);
    return [W / 2 + (x - LARG / 2) * 158 * s, Y0 + prof * 96 - alto * 88, s];
  }

  function nuovaPagina() {
    fase = 'attesa';
    tFase = 0;
    if (num) colPavimento = colPagina;
    colPagina = COLORI[num % COLORI.length];
    buchi = generaBuchi(num, vivi());
    if (partito) sfx.whoosh();
  }
  nuovaPagina();

  function schianto() {
    fase = 'pausa';
    tFase = 0;
    fx.scuoti(14);
    sfx.boom();
    for (const q of vivi()) {
      if (salvo(q, buchi)) {
        q.esulta = 0.7;
        ctx.invia(q.id, { salvo: 1 });
        continue;
      }
      q.vite--;
      q.piatto = PAUSA + 0.2;
      q.vx = q.vy = 0;
      const [x, y] = proj(q.x, q.y);
      fx.particelle(x, y, { n: 10, colori: ['#ffffff', colPagina, q.p.colore], forma: 'coriandolo', vel: 380 });
      if (q.vite <= 0) {
        q.uscito = num + 1;
        fx.testo(x, y - 60, 'Figurina! 📄', { colore: '#ff4d6d', dim: 40 });
      } else fx.testo(x, y - 60, 'SPLAT!', { colore: '#ffd23f', dim: 44 });
      ctx.invia(q.id, { schiacciato: 1 });
      vista(q);
    }
    if (vivi().length <= 1 || num + 1 >= PAGINE) fineTra = 1.3;
  }

  function termina() {
    finito = true;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = punteggio(q);
      dettagli[q.id] = q.vite > 0 ? `in piedi · ${'❤️'.repeat(q.vite)}` : `fuori a pagina ${q.uscito}`;
    }
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function traccia(g, punti, ang) {
    punti.forEach(([x, y], i) => {
      const [px, py] = proj(x, y, ang);
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    });
    g.closePath();
  }
  const RETT = [[0, 0], [LARG, 0], [LARG, PROF], [0, PROF]];
  const bordoBuco = (b) => FORME[b.forma].map(([x, y]) => [b.x + x * b.r, b.y + y * b.r]);

  function foglio(g, ang, alza = 1) {
    g.save();
    if (alza < 1) {
      g.beginPath();
      g.rect(0, 0, W, Y0);
      g.clip();
      g.translate(0, (1 - alza) * PROF * 88);
    }
    g.beginPath();
    traccia(g, RETT, ang);
    for (const b of buchi) traccia(g, bordoBuco(b), ang);
    g.fillStyle = shade(colPagina, ang > 0.05 ? -0.06 : 0);
    g.fill('evenodd');
    g.lineWidth = 6;
    g.strokeStyle = '#1b1030';
    g.stroke();
    g.restore();
  }

  function giocatore(g, q) {
    const [x, y, s] = proj(q.x, q.y);
    if (q.piatto > 0) {
      // schiacciato: una figurina di carta per terra
      g.save();
      g.translate(x, y + 8);
      g.scale(1.25, 0.28);
      ctx.avatar(g, q.p.av, 0, 0, H_AV * s, { pose: 'hit', t: 0, ombra: false });
      g.restore();
      return;
    }
    const v = Math.hypot(q.vx, q.vy);
    ctx.avatar(g, q.p.av, x, y, H_AV * s, { pose: q.esulta > 0 ? 'cheer' : v > 0.6 ? 'run' : 'idle', t, dir: q.dir, look: [q.dir * 0.4, fase === 'pausa' ? 0 : -0.6] });
    ctx.etichetta(g, q.p.nome, x, y + 15, q.p.colore, { dim: n > 8 ? 16 : 18, maxW: 130 });
    if (q.vite === 1 && VITE > 1) ctx.testo(g, '💔', x + 34 * s, y - H_AV * s, { dim: 24, bordo: 0 });
  }

  // ---------------------------------------------------------------------------
  // CPU: quando vede la pagina (dopo il suo tempo di reazione) sceglie un buco, immagina
  // dove cadrà con un errore di valutazione e ci va. Mentre la pagina cade corregge la mira.

  function pensaBot(q) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    if (m.pagina !== num) {
      m.pagina = num;
      m.tVede = cpu.reazione() + cpu.pensa(0.1, 0.45);
      m.corretto = false;
      m.meta = null;
      m.svista = cpu.prob(cpu.per(0.12, 0.06, 0.03)); // legge la pagina al contrario
    }
    if (fase === 'pausa') {
      q.jx = q.jy = 0;
      return;
    }
    const passato = fase === 'attesa' ? tFase : pagina(num).attesa + tFase;
    if (passato < m.tVede) {
      q.jx *= 0.8;
      q.jy *= 0.8;
      return;
    }
    if (!m.meta) {
      const err = cpu.per(0.5, 0.4, 0.31);
      let meglio = Infinity;
      for (const b of buchi) {
        const folla = gioc.filter((o) => o !== q && o.vite > 0 && Math.hypot(o.x - b.x, o.y - b.y) < b.r * 1.3).length;
        const costo = Math.hypot(b.x - q.x, b.y - q.y) + folla * cpu.per(0, 0.2, 0.4) + Math.abs(cpu.errore(0.5));
        if (costo >= meglio) continue;
        meglio = costo;
        m.buco = b;
        m.meta = [b.x + cpu.errore(err), (m.svista ? PROF - b.y : b.y) + cpu.errore(err)];
      }
    }
    // l'ombra sulla pagina sotto aiuta a mettersi meglio
    if (!m.corretto && fase === 'caduta' && tFase > cpu.per(0.45, 0.3, 0.18)) {
      m.corretto = true;
      const err = cpu.per(0.34, 0.27, 0.22);
      m.meta = [m.buco.x + cpu.errore(err), m.buco.y + cpu.errore(err)];
    }
    const dx = m.meta[0] - q.x;
    const dy = m.meta[1] - q.y;
    const d = Math.hypot(dx, dy);
    const forza = d < 0.08 ? 0 : Math.min(1, d / 0.5) * cpu.per(0.85, 0.94, 1);
    q.jx += ((dx / (d || 1)) * forza - q.jx) * 0.3;
    q.jy += ((dy / (d || 1)) * forza - q.jy) * 0.3;
  }

  return {
    inizia() {
      partito = true;
      tFase = 0;
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) q.esulta = Math.max(0, q.esulta - dt);
      if (!partito) return;
      if (!finito) {
        tFase += dt;
        const p = pagina(num);
        if (fase === 'attesa' && tFase >= p.attesa) {
          fase = 'caduta';
          tFase = 0;
          sfx.whoosh();
        } else if (fase === 'caduta' && tFase >= p.caduta) schianto();
        else if (fase === 'pausa' && tFase >= PAUSA && fineTra < 0) {
          num++;
          nuovaPagina();
        }
        if (fineTra >= 0) {
          fineTra -= dt;
          if (fineTra <= 0) return termina();
        }
      }
      const inGioco = vivi().filter((q) => q.piatto <= 0);
      for (const q of gioc) {
        if (q.piatto <= 0) continue;
        q.piatto -= dt;
        if (q.piatto <= 0) vista(q);
      }
      for (const q of inGioco) {
        muovi(q, finito ? 0 : q.jx, finito ? 0 : q.jy, dt);
        if (Math.abs(q.vx) > VEL * 0.1) q.dir = q.vx > 0 ? 1 : -1;
      }
      // con la pagina a terra chi è nel buco non viene spinto sulla carta
      if (fase !== 'pausa') separa(inGioco, dt);
    },

    disegna(g) {
      // stanza e tavolo
      const muro = g.createLinearGradient(0, 0, 0, Y0);
      muro.addColorStop(0, '#0b3b38');
      muro.addColorStop(1, '#14615a');
      g.fillStyle = muro;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#7c4a21';
      g.fillRect(0, Y0 - 30, W, H - Y0 + 30);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 6; i++) g.fillRect(0, Y0 + 20 + i * 95, W, 8);
      // blocco del libro
      const [ax, ay] = proj(0, PROF);
      const [bx] = proj(LARG, PROF);
      const [cx, cy] = proj(0, 0);
      const [dx] = proj(LARG, 0);
      g.fillStyle = '#b91c1c';
      g.beginPath();
      g.moveTo(cx - 24, cy - 12);
      g.lineTo(dx + 24, cy - 12);
      g.lineTo(bx + 30, ay + 44);
      g.lineTo(ax - 30, ay + 44);
      g.closePath();
      g.fill();
      g.fillStyle = '#f5ead0';
      g.fillRect(ax, ay, bx - ax, 28);
      g.fillStyle = 'rgba(120,90,40,0.35)';
      for (let i = 1; i < 4; i++) g.fillRect(ax, ay + i * 7, bx - ax, 2);
      g.beginPath();
      traccia(g, RETT, 0);
      g.fillStyle = colPavimento;
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = '#1b1030';
      g.stroke();
      // righe di "testo" stampate
      g.strokeStyle = 'rgba(27,16,48,0.10)';
      g.lineWidth = 9;
      g.beginPath();
      for (let r = 1; r < 10; r++) {
        const [x0, y0] = proj(0.5, r * 0.5);
        const [x1] = proj(r % 4 === 0 ? 6 : 9.5, r * 0.5);
        g.moveTo(x0, y0);
        g.lineTo(x1, y0);
      }
      g.stroke();

      const ordine = [...gioc].filter((q) => q.vite > 0 || q.piatto > 0).sort((a, b) => a.y - b.y);
      if (fase === 'attesa') {
        const p = pagina(num);
        const alza = partito ? clamp(tFase / T_ALZATA, 0, 1) : 1;
        const trema = partito && p.attesa - tFase < 0.4 ? Math.sin(t * 70) * 0.012 : 0;
        foglio(g, Math.PI / 2 - Math.abs(trema), alza);
        for (const q of ordine) giocatore(g, q);
      } else if (fase === 'caduta') {
        const k = clamp(tFase / pagina(num).caduta, 0, 1);
        // ombra a terra, sempre più netta
        g.globalAlpha = 0.1 + 0.3 * k;
        g.fillStyle = '#1b1030';
        g.beginPath();
        traccia(g, RETT, 0);
        for (const b of buchi) traccia(g, bordoBuco(b), 0);
        g.fill('evenodd');
        g.globalAlpha = 1;
        for (const q of ordine) giocatore(g, q);
        g.globalAlpha = lerp(0.9, 0.7, k);
        foglio(g, (Math.PI / 2) * (1 - k * k));
        g.globalAlpha = 1;
      } else {
        // la pagina è a terra: nei buchi si vede ancora quella di prima
        foglio(g, 0);
        for (const q of ordine) giocatore(g, q);
      }

      ctx.pannello(g, 30, 26, 330, 76, { r: 38 });
      ctx.testo(g, `📖 Pagina ${Math.min(num + 1, PAGINE)}/${PAGINE}`, 195, 65, { dim: 36 });
      ctx.pannello(g, W - 360, 26, 330, 76, { r: 38 });
      ctx.testo(g, `🧍 In piedi: ${vivi().length}`, W - 195, 65, { dim: 36 });
      // chi è già diventato una figurina
      const fuori = gioc.filter((q) => q.vite <= 0 && q.piatto <= 0);
      fuori.forEach((q, i) => ctx.testa(g, q.p.av, 70 + (i % 2) * 72, 170 + Math.floor(i / 2) * 72, 26, { t }));
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || !Array.isArray(d.j)) return;
      q.jx = clamp(Number(d.j[0]) || 0, -1, 1);
      q.jy = clamp(Number(d.j[1]) || 0, -1, 1);
    },

    bot(id) {
      const q = perId.get(id);
      if (partito && !finito && q.vite > 0) pensaBot(q);
    },
  };
}
