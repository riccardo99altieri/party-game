// Canestro Pazzo: 70 secondi di tiri a canestro, tutti insieme. Prima un canestro fermo,
// poi tre, poi tre che si muovono (con quello d'oro che cambia). Regole in regole.js.

import { TAU, clamp, lerp, rand, shade } from '../../shared/util.js';
import {
  DURATA, FASE_TRE, FASE_MOTO, DOPPIO, RICARICA, VOLO, H_FERRO, ANG_MAX, SERIE_FUOCO,
  canestri, numFase, distanzaDaForza, forzaPerDistanza, esitoTiro, puntiCanestro,
} from './regole.js';

const NOMI_FASE = ['Un canestro', 'Tre canestri!', 'Si muovono!'];
const PALLA = 0.2; // raggio del pallone (m)
const GRAV = 9;
const GRADI = Math.PI / 180;

export default {
  id: 'canestro',
  nome: 'Canestro Pazzo',
  emoji: '🏀',
  colore: '#ea580c',
  descrizione: 'Punta il telefono verso la TV e lancia il pallone col dito!',
  comeSiGioca: [
    'Tieni il telefono puntato verso lo schermo e lancia il pallone in avanti col dito: più il dito è veloce, più va lontano; la direzione del dito è la mira',
    'Prima un canestro fermo (2 punti), poi se ne aggiungono due ai lati (3 punti), poi si muovono tutti: mira dove saranno! Quello d\'oro vale 5',
    `Dal terzo canestro di fila +1 🔥. Negli ultimi ${DOPPIO} secondi vale tutto doppio!`,
  ],
  controllo: 'lancio',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const H_AV = n > 12 ? 125 : n > 8 ? 145 : 175;
  let t = 0;
  let partito = false;
  let finito = false;
  let faseVista = 0;
  let doppioDetto = false;
  let ultimoSuono = 0;
  const palloni = [];

  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id,
    p,
    sx: n > 1 ? lerp(110, W - 110, i / (n - 1)) : W / 2,
    punti: 0,
    tiri: 0,
    centri: 0,
    serie: 0,
    pronto: 0,
    gesto: 0,
    felice: 0,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const pubblico = Array.from({ length: 90 }, (_, i) => ({ x: (i % 45) * 44 + rand(-8, 8), y: 300 + Math.floor(i / 45) * 62 + rand(-6, 6), c: `hsl(${Math.round(rand(0, 360))}, 35%, ${Math.round(rand(24, 38))}%)`, f: rand(0, TAU) }));

  const tempo = () => (partito ? ctx.tempo : 0);
  // Telecamera dietro a chi tira: da metri a pixel (e scala px/m).
  function proj(x, y, z) {
    const s = 1000 / (z + 4);
    return [W / 2 + x * s, 620 - (y - 1.8) * s, s];
  }

  const vista = (q) => ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', punti: q.punti, serie: q.serie });
  gioc.forEach(vista);

  function lancia(q, forza, ang) {
    const tt = tempo();
    if (!partito || tt >= DURATA || tt < q.pronto || finito) return;
    q.pronto = tt + RICARICA * 0.85; // un po' di margine per i ritardi della rete
    q.tiri++;
    q.gesto = 0.35;
    const tiro = { forza: clamp(forza, 0, 1), ang: clamp(ang, -ANG_MAX, ANG_MAX) };
    palloni.push({ q, tiro, t0: tt, x0: (q.sx - W / 2) / 250, x: 0, y: 1.1, z: 0.2, stato: 'volo', rot: 0, vita: 0 });
    if (t - ultimoSuono > 0.12) {
      ultimoSuono = t;
      sfx.lancio();
    }
  }

  function arriva(b) {
    const tt = tempo();
    const { q } = b;
    const e = esitoTiro(b.tiro, tt);
    b.canestro = e.canestro.id;
    b.stato = e.segna ? (e.tipo === 'sponda' ? 'sponda' : 'dentro') : 'libero';
    b.vita = 0;
    let piu = 0;
    if (e.segna) {
      q.serie++;
      q.centri++;
      piu = puntiCanestro(e.canestro, q.serie, tt);
      q.punti += piu;
      q.felice = 0.9;
      b.vy = -2.5;
      const [x, y] = proj(e.canestro.x, H_FERRO, e.canestro.z);
      fx.testo(x + rand(-50, 50), y - 60 - rand(0, 40), `+${piu}`, { colore: q.p.colore, dim: e.canestro.oro ? 70 : 52 });
      fx.particelle(x, y + 30, { n: e.canestro.oro ? 24 : 10, colori: [q.p.colore, e.canestro.oro ? '#ffd23f' : '#ffffff'], vel: 300, vita: 0.6 });
      if (q.serie === SERIE_FUOCO) fx.testo(clamp(q.sx, 190, W - 190), H - H_AV - 150, 'IN FIAMME! 🔥', { colore: '#ff8a3d', dim: 34 });
      sfx.moneta();
    } else {
      q.serie = 0;
      const T = VOLO;
      if (e.tipo === 'ferro') {
        b.vx = rand(-2, 2);
        b.vy = rand(2, 3.4);
        b.vz = rand(-2.6, -1);
        sfx.colpo(0.4);
      } else {
        b.vx = (b.x - b.x0) / T;
        b.vy = -7;
        b.vz = b.z / T;
      }
    }
    ctx.invia(q.id, { esito: e.tipo, piu, punti: q.punti, serie: q.serie });
    vista(q);
  }

  function muoviPallone(b, dt) {
    b.rot += dt * 7;
    if (b.stato === 'volo') {
      const k = clamp((tempo() - b.t0) / VOLO, 0, 1);
      const d = distanzaDaForza(b.tiro.forza);
      b.x = lerp(b.x0, Math.sin(b.tiro.ang) * d, k);
      b.z = lerp(0.2, Math.cos(b.tiro.ang) * d, k);
      b.y = lerp(1.1, H_FERRO, k) + 4 * 2.6 * k * (1 - k);
      if (k >= 1) arriva(b);
      return;
    }
    b.vita += dt;
    if (b.stato === 'dentro' || b.stato === 'sponda') {
      const c = canestri(tempo()).find((o) => o.id === b.canestro);
      const attesa = b.stato === 'sponda' ? 0.16 : 0;
      if (b.y > H_FERRO - 1 && c) {
        const k = Math.min(1, dt * 14);
        b.x += (c.x - b.x) * k;
        b.z += (c.z - b.z) * k;
      }
      if (b.vita > attesa) {
        b.vy -= GRAV * dt;
        b.y += b.vy * dt;
      }
    } else {
      b.vy -= GRAV * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = Math.min(9.6, b.z + b.vz * dt);
    }
    if (b.y < PALLA) {
      b.y = PALLA;
      b.vy = Math.abs(b.vy) * 0.6;
    }
  }

  function termina() {
    finito = true;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = q.punti;
      dettagli[q.id] = `${q.punti} punti · ${q.centri}/${q.tiri}`;
    }
    gioc.forEach(vista);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function sfondo(g) {
    const muro = g.createLinearGradient(0, 0, 0, 750);
    muro.addColorStop(0, '#2b1a55');
    muro.addColorStop(1, '#6b3fa0');
    g.fillStyle = muro;
    g.fillRect(0, 0, W, 750);
    // pubblico sugli spalti
    for (const s of pubblico) {
      const y = s.y + Math.sin(t * 5 + s.f) * 5;
      g.fillStyle = s.c;
      g.beginPath();
      g.arc(s.x, y, 17, 0, TAU);
      g.fill();
      g.beginPath();
      g.roundRect(s.x - 20, y + 15, 40, 44, 14);
      g.fill();
    }
    g.fillStyle = '#20123f';
    g.fillRect(0, 432, W, 30);
    // parquet
    const leg = g.createLinearGradient(0, 748, 0, H);
    leg.addColorStop(0, '#b9752f');
    leg.addColorStop(1, '#e8a556');
    g.fillStyle = leg;
    g.fillRect(0, 748, W, H - 748);
    g.strokeStyle = 'rgba(90,45,10,0.25)';
    g.lineWidth = 3;
    for (let x = -14; x <= 14; x++) {
      const [x0, y0] = proj(x, 0, 10);
      const [x1, y1] = proj(x, 0, 0);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * Math.PI;
      const [x, y] = proj(Math.cos(a) * 3.2, 0, 6.6 - Math.sin(a) * 3.6);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }

  function tabellone(g, c) {
    const zb = c.z + c.r + 0.15;
    // un filo più in fuori, sulla linea di vista: così il ferro resta davanti al tabellone
    const xb = (c.x * (zb + 4)) / (c.z + 4);
    const [bx, by, s] = proj(xb, H_FERRO, zb);
    const [, terra] = proj(xb, 0, zb);
    // palo e base
    g.fillStyle = '#334155';
    g.fillRect(bx - s * 0.09, by, s * 0.18, terra - by);
    g.beginPath();
    g.ellipse(bx, terra, s * 0.6, s * 0.16, 0, 0, TAU);
    g.fill();
    // tabellone
    const bw = s * 1.9;
    const bh = s * 1.3;
    g.beginPath();
    g.roundRect(bx - bw / 2, by - bh, bw, bh + s * 0.1, 10);
    g.fillStyle = c.oro ? '#ffd23f' : '#f8fafc';
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = c.oro ? '#b45309' : '#1b1030';
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = c.oro ? '#b45309' : '#ef4444';
    g.strokeRect(bx - s * 0.36, by - s * 0.62, s * 0.72, s * 0.52);
    ctx.testo(g, tempo() >= DURATA - DOPPIO ? `${c.punti}×2` : String(c.punti), bx, by - bh + s * 0.32, { dim: s * 0.42, colore: '#fff' });
    // metà dietro del ferro
    ferro(g, c, true);
  }

  function ferro(g, c, dietro) {
    const [x, y, s] = proj(c.x, H_FERRO, c.z);
    const rx = c.r * s;
    const ry = rx * 0.3;
    if (!dietro) {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      const lung = s * 0.75;
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const k = (i / 6) * 2 - 1;
        g.moveTo(x + k * rx, y + ry * Math.sqrt(1 - k * k) * 0.9);
        g.lineTo(x + k * rx * 0.55, y + lung);
      }
      for (let j = 1; j <= 3; j++) {
        const k = 1 - 0.45 * (j / 3);
        g.moveTo(x - rx * k, y + (lung * j) / 3);
        g.quadraticCurveTo(x, y + (lung * j) / 3 + 8, x + rx * k, y + (lung * j) / 3);
      }
      g.stroke();
    }
    g.strokeStyle = '#ea3a0c';
    g.lineWidth = 11;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, dietro ? Math.PI : 0, dietro ? TAU : Math.PI);
    g.stroke();
  }

  function pallone(g, b) {
    const [x, y, s] = proj(b.x, b.y, b.z);
    const r = PALLA * s;
    const alfa = b.stato === 'volo' ? 1 : clamp((2 - b.vita) / 0.4, 0, 1);
    if (alfa <= 0) return;
    g.save();
    g.globalAlpha = alfa;
    g.translate(x, y);
    // alone col colore di chi ha tirato
    g.beginPath();
    g.arc(0, 0, r + 5, 0, TAU);
    g.fillStyle = b.q.p.colore;
    g.fill();
    g.rotate(b.rot);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fillStyle = '#f97316';
    g.fill();
    g.strokeStyle = '#1b1030';
    g.lineWidth = Math.max(2, r * 0.09);
    g.stroke();
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r, 0);
    g.moveTo(0, -r);
    g.lineTo(0, r);
    g.stroke();
    g.restore();
  }

  function giocatore(g, q) {
    const y = H - 58;
    const pose = q.gesto > 0 ? 'jump' : q.felice > 0 ? 'cheer' : 'idle';
    ctx.avatar(g, q.p.av, q.sx, y, H_AV, { pose, t, look: [clamp((W / 2 - q.sx) / 600, -1, 1), -0.8] });
    ctx.etichetta(g, q.p.nome, q.sx, H - 32, q.p.colore, { dim: n > 8 ? 17 : 21, maxW: Math.min(170, (W - 220) / Math.max(1, n - 1) - 24) });
    const yp = y - H_AV - 46;
    ctx.testo(g, `${q.serie >= SERIE_FUOCO ? '🔥' : ''}${q.punti}`, q.sx, yp, { dim: n > 8 ? 36 : 46, colore: q.punti > 0 && q.punti === capo ? '#ffd23f' : '#fff' });
  }

  let capo = 0;

  // ---------------------------------------------------------------------------
  // CPU: sceglie un canestro, tira con un errore di forza e di mira e si corregge tiro
  // dopo tiro. Dei canestri in movimento vede la posizione di un attimo fa e indovina
  // dove saranno.

  function pensaBot(q) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    const tt = tempo();
    if (m.prossimo == null) {
      m.prossimo = cpu.reazione() + cpu.num(0.2, 0.7);
      m.forma = Math.exp(cpu.errore(0.2)); // la giornata: buona o storta
      m.biasF = cpu.errore(cpu.per(0.11, 0.08, 0.05));
      m.biasA = cpu.errore(cpu.per(6, 4, 2.5)) * GRADI;
    }
    if (tt < m.prossimo) return;
    m.prossimo = tt + cpu.num(...cpu.per([1.5, 2.4], [1.35, 2.1], [1.2, 1.8]));
    const ritardo = cpu.per(0.35, 0.25, 0.18);
    const visti = canestri(Math.max(0, tt - ritardo));
    const prima = canestri(Math.max(0, tt - ritardo - 0.3));
    let c = visti[0];
    if (visti.length > 1 && cpu.prob(cpu.per(0.5, 0.65, 0.85))) {
      const oro = visti.find((o) => o.oro);
      c = oro && cpu.prob(cpu.per(0.4, 0.6, 0.85)) ? oro : cpu.scegli(visti.slice(1));
    }
    const p = prima.find((o) => o.id === c.id) || c;
    const anticipo = cpu.per(0.35, 0.7, 0.95);
    const x = c.x + ((c.x - p.x) / 0.3) * (VOLO + ritardo) * anticipo;
    const forza = forzaPerDistanza(Math.hypot(x, c.z) + 0.15) + m.biasF + cpu.errore(cpu.per(0.072, 0.056, 0.043) * m.forma);
    const ang = Math.atan2(x, c.z) + m.biasA + cpu.errore(cpu.per(5, 4, 3.1) * m.forma) * GRADI;
    m.biasF *= cpu.per(0.85, 0.7, 0.55);
    m.biasA *= cpu.per(0.85, 0.7, 0.55);
    lancia(q, forza, ang);
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach(vista);
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) {
        q.gesto = Math.max(0, q.gesto - dt);
        q.felice = Math.max(0, q.felice - dt);
      }
      for (const b of palloni) muoviPallone(b, dt);
      for (let i = palloni.length - 1; i >= 0; i--) if (palloni[i].stato !== 'volo' && palloni[i].vita > 2) palloni.splice(i, 1);
      capo = Math.max(...gioc.map((q) => q.punti));
      if (!partito || finito) return;
      const tt = tempo();
      const f = numFase(tt);
      if (f !== faseVista) {
        faseVista = f;
        fx.testo(W / 2, 250, NOMI_FASE[f], { colore: '#ffd23f', dim: 100, vita: 1.8, vy: -30 });
        sfx.ding();
      }
      if (!doppioDetto && tt >= DURATA - DOPPIO) {
        doppioDetto = true;
        fx.testo(W / 2, 250, 'PUNTI DOPPI!', { colore: '#ff4d6d', dim: 120, vita: 1.8, vy: -30 });
        sfx.via();
      }
      // i palloni già in volo allo scadere contano ancora
      if (tt >= DURATA && !palloni.some((b) => b.stato === 'volo')) termina();
    },

    disegna(g) {
      sfondo(g);
      const pezzi = [];
      for (const c of canestri(tempo())) {
        pezzi.push({ z: c.z + c.r + 0.15, f: () => tabellone(g, c) });
        pezzi.push({ z: c.z - c.r, f: () => ferro(g, c, false) });
      }
      for (const b of palloni) pezzi.push({ z: b.z, f: () => pallone(g, b) });
      pezzi.sort((a, b) => b.z - a.z);
      const davanti = pezzi.filter((p) => p.z <= 0.5);
      for (const p of pezzi) if (p.z > 0.5) p.f();
      for (const q of gioc) giocatore(g, q);
      for (const p of davanti) p.f();
      ctx.barraTempo(g, DURATA - tempo(), DURATA);
      const tt = tempo();
      const prossima = tt < FASE_TRE ? FASE_TRE : tt < FASE_MOTO ? FASE_MOTO : 0;
      if (partito && prossima && prossima - tt < 3) ctx.testo(g, tt < FASE_TRE ? 'Arrivano altri canestri…' : 'Stanno per muoversi…', W / 2, 96, { dim: 36, colore: shade('#ffd23f', 0.3) });
      else if (tt >= DURATA - DOPPIO && !finito) ctx.testo(g, '✖️2 PUNTI DOPPI', W / 2, 100, { dim: 44, colore: '#ff4d6d' });
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || !Array.isArray(d.l)) return;
      const forza = Number(d.l[0]);
      const ang = Number(d.l[1]);
      if (Number.isFinite(forza) && Number.isFinite(ang)) lancia(q, forza, ang);
    },

    bot(id) {
      if (partito && !finito) pensaBot(perId.get(id));
    },
  };
}
