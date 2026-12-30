// Canestro Pazzo: 70 secondi di tiri a canestri volanti, tutti insieme e tutti dallo stesso
// punto, in basso al centro, ognuno col pallone del proprio colore. Prima un canestro, poi tre, poi
// compare quello d'oro che cambia. Regole in regole.js.

import { TAU, clamp, lerp, rand, shade } from '../../shared/util.js';
import {
  DURATA, FASE_TRE, FASE_ORO, DOPPIO, RICARICA, GRAV, ORIGINE, ANG_MAX, SERIE_FUOCO, SPONDA,
  canestri, numFase, volo, posizione, tiroVerso, esitoTiro, puntiCanestro,
} from './regole.js';

const NOMI_FASE = ['Canestro volante!', 'Tre canestri!', "C'è quello d'oro!"];
const PALLA = 50; // raggio del pallone alla partenza (px); volando si rimpicciolisce
const PALLA_LONTANA = 30;
const GRADI = Math.PI / 180;

export default {
  id: 'canestro',
  nome: 'Canestro Pazzo',
  emoji: '🏀',
  colore: '#ea580c',
  descrizione: 'Lancia il tuo pallone col dito e centra i canestri volanti!',
  comeSiGioca: [
    'Tutti i palloni partono dal basso, al centro dello schermo: il tuo è del tuo colore. Lancialo col dito: l\'inclinazione dello swipe decide verso dove va, la velocità quanto lontano arriva. Si segna quando il pallone ricade nel canestro dall\'alto',
    'I canestri hanno le ali: mira dove saranno! Prima uno (2 punti), poi altri due ai lati (3 punti). Quello d\'oro vale 5',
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

  // Chi gioca sta a guardare in basso, metà per parte: il centro resta libero per i lanci.
  const aSinistra = Math.ceil(n / 2);
  const LATO = 790; // larghezza di ognuno dei due gruppi
  function posto(i) {
    const sin = i < aSinistra;
    const quanti = sin ? aSinistra : n - aSinistra;
    const j = sin ? i : i - aSinistra;
    return (sin ? 40 : W - 40 - LATO) + ((j + 0.5) * LATO) / quanti;
  }

  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id,
    p,
    sx: posto(i),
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

  const vista = (q) => ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', punti: q.punti, serie: q.serie });
  gioc.forEach(vista);

  function lancia(q, forza, ang) {
    const tt = tempo();
    if (!partito || tt >= DURATA || tt < q.pronto || finito) return;
    q.pronto = tt + RICARICA * 0.85; // un po' di margine per i ritardi della rete
    q.tiri++;
    q.gesto = 0.35;
    const tiro = { forza: clamp(forza, 0, 1), ang: clamp(ang, -ANG_MAX, ANG_MAX) };
    palloni.push({ q, volo: volo(tiro), esito: esitoTiro(tiro, tt), t0: tt, x: ORIGINE.x, y: ORIGINE.y, r: PALLA, stato: 'volo', rot: 0, vita: 0, scia: [] });
    if (t - ultimoSuono > 0.12) {
      ultimoSuono = t;
      sfx.lancio();
    }
  }

  function arriva(b) {
    const tt = tempo();
    const { q, esito: e } = b;
    b.canestro = e.canestro.id;
    b.stato = e.segna ? 'dentro' : e.tipo === 'ferro' ? 'libero' : 'perso';
    b.vita = 0;
    if (b.stato !== 'perso') b.scia.length = 0;
    let piu = 0;
    if (e.segna) {
      q.serie++;
      q.centri++;
      piu = puntiCanestro(e.canestro, q.serie, tt);
      q.punti += piu;
      q.felice = 0.9;
      b.attesa = e.tipo === 'sponda' ? 0.16 : 0;
      b.vy = 350; // la retina lo frena
      const { x, y } = e.canestro;
      fx.testo(x + rand(-50, 50), y - 60 - rand(0, 40), `+${piu}`, { colore: q.p.colore, dim: e.canestro.oro ? 70 : 52 });
      fx.particelle(x, y + 30, { n: e.canestro.oro ? 24 : 10, colori: [q.p.colore, e.canestro.oro ? '#ffd23f' : '#ffffff'], vel: 300, vita: 0.6 });
      if (q.serie === SERIE_FUOCO) fx.testo(clamp(q.sx, 190, W - 190), H - H_AV - 150, 'IN FIAMME! 🔥', { colore: '#ff8a3d', dim: 34 });
      sfx.moneta();
    } else {
      q.serie = 0;
      if (e.tipo === 'ferro') {
        // rimbalza via dal ferro
        b.vx = (b.x < e.canestro.x ? -1 : 1) * rand(160, 380);
        b.vy = rand(-900, -600);
        sfx.colpo(0.4);
      }
    }
    ctx.invia(q.id, { esito: e.tipo, piu, punti: q.punti, serie: q.serie });
    vista(q);
  }

  function muoviPallone(b, dt) {
    b.rot += dt * 7;
    if (b.stato === 'volo' || b.stato === 'perso') {
      const s = tempo() - b.t0;
      const arrivato = b.stato === 'volo' && s >= b.esito.dopo;
      Object.assign(b, posizione(b.volo, arrivato ? b.esito.dopo : s));
      b.r = lerp(PALLA, PALLA_LONTANA, clamp(s / b.volo.durata, 0, 1));
      b.scia.push([b.x, b.y]);
      if (b.scia.length > 10) b.scia.shift();
      if (b.stato === 'perso') b.vita += dt; // tira dritto e cade
      if (arrivato) arriva(b);
      return;
    }
    b.vita += dt;
    if (b.stato === 'dentro') {
      const c = canestri(tempo()).find((o) => o.id === b.canestro);
      // finché è nella retina segue il canestro che vola
      if (c && b.y < c.y + c.r) {
        const k = Math.min(1, dt * 14);
        b.x += (c.x - b.x) * k;
        if (b.vita <= b.attesa) b.y += (c.y - b.y) * k;
      }
      if (b.vita > b.attesa) {
        b.vy += GRAV * dt;
        b.y += b.vy * dt;
      }
    } else {
      b.vy += GRAV * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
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
    const cielo = g.createLinearGradient(0, 0, 0, 760);
    cielo.addColorStop(0, '#1d1145');
    cielo.addColorStop(1, '#6b3fa0');
    g.fillStyle = cielo;
    g.fillRect(0, 0, W, 760);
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
    g.fillRect(0, 752, W, 24);
    // parquet
    const leg = g.createLinearGradient(0, 776, 0, H);
    leg.addColorStop(0, '#b9752f');
    leg.addColorStop(1, '#e8a556');
    g.fillStyle = leg;
    g.fillRect(0, 776, W, H - 776);
    g.strokeStyle = 'rgba(90,45,10,0.25)';
    g.lineWidth = 3;
    for (let x = -12; x <= 12; x++) {
      g.beginPath();
      g.moveTo(W / 2 + x * 85, 776);
      g.lineTo(W / 2 + x * 170, H);
      g.stroke();
    }
    // la pedana da cui partono tutti i palloni
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(ORIGINE.x, ORIGINE.y, PALLA + 12 + Math.sin(t * 4) * 3, 0, TAU);
    g.stroke();
  }

  // Un'ala piumata attaccata in (x, y): verso = -1 a sinistra, 1 a destra.
  function ala(g, x, y, verso, r, battito, oro) {
    g.save();
    g.translate(x, y);
    g.scale(verso, 1);
    g.rotate(battito);
    g.fillStyle = oro ? '#fde68a' : '#f8fafc';
    g.strokeStyle = oro ? '#b45309' : '#64748b';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, -r * 0.15);
    g.quadraticCurveTo(r * 0.5, -r * 0.95, r * 1.1, -r * 0.7);
    g.quadraticCurveTo(r * 1.15, -r * 0.35, r * 0.85, -r * 0.3);
    g.quadraticCurveTo(r, -r * 0.05, r * 0.6, 0);
    g.quadraticCurveTo(r * 0.7, r * 0.25, r * 0.3, r * 0.2);
    g.quadraticCurveTo(r * 0.1, r * 0.35, 0, r * 0.25);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  // Ali, tabellone e metà dietro del ferro: tutto quello che sta dietro al pallone.
  function tabellone(g, c) {
    const { x, y, r } = c;
    const bw = r * 2.1;
    const bh = r * SPONDA;
    const battito = Math.sin(t * 9 + c.fase) * 0.45;
    ala(g, x - bw / 2 + 4, y - bh * 0.55, -1, r, battito, c.oro);
    ala(g, x + bw / 2 - 4, y - bh * 0.55, 1, r, battito, c.oro);
    g.beginPath();
    g.roundRect(x - bw / 2, y - bh, bw, bh + r * 0.1, 10);
    g.fillStyle = c.oro ? '#ffd23f' : '#f8fafc';
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = c.oro ? '#b45309' : '#1b1030';
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = c.oro ? '#b45309' : '#ef4444';
    g.strokeRect(x - r * 0.45, y - r * 0.8, r * 0.9, r * 0.65);
    ctx.testo(g, tempo() >= DURATA - DOPPIO ? `${c.punti}×2` : String(c.punti), x, y - bh + r * 0.35, { dim: r * 0.5, colore: '#fff' });
    ferro(g, c, true);
  }

  function ferro(g, c, dietro) {
    const { x, y, r } = c;
    const ry = r * 0.3;
    if (!dietro) {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      const lung = r * 1.05;
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const k = (i / 6) * 2 - 1;
        g.moveTo(x + k * r, y + ry * Math.sqrt(1 - k * k) * 0.9);
        g.lineTo(x + k * r * 0.55, y + lung);
      }
      for (let j = 1; j <= 3; j++) {
        const k = 1 - 0.45 * (j / 3);
        g.moveTo(x - r * k, y + (lung * j) / 3);
        g.quadraticCurveTo(x, y + (lung * j) / 3 + 8, x + r * k, y + (lung * j) / 3);
      }
      g.stroke();
    }
    g.strokeStyle = '#ea3a0c';
    g.lineWidth = 11;
    g.beginPath();
    g.ellipse(x, y, r, ry, 0, dietro ? Math.PI : 0, dietro ? TAU : Math.PI);
    g.stroke();
  }

  // Il pallone è del colore di chi l'ha tirato.
  function pallone(g, b) {
    const alfa = b.stato === 'volo' ? 1 : clamp((1.4 - b.vita) / 0.4, 0, 1);
    if (alfa <= 0) return;
    const r = b.r;
    g.save();
    g.globalAlpha = alfa * 0.35;
    g.fillStyle = b.q.p.colore;
    b.scia.forEach(([x, y], i) => {
      g.beginPath();
      g.arc(x, y, r * (0.25 + (0.6 * i) / b.scia.length), 0, TAU);
      g.fill();
    });
    g.globalAlpha = alfa;
    g.translate(b.x, b.y);
    g.rotate(b.rot);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = '#1b1030';
    g.lineWidth = Math.max(2, r * 0.09);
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
    ctx.etichetta(g, q.p.nome, q.sx, H - 32, q.p.colore, { dim: n > 8 ? 17 : 21, maxW: Math.min(170, LATO / aSinistra - 8) });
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
      m.biasF = cpu.errore(cpu.per(0.13, 0.095, 0.06));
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
    const durata = volo(tiroVerso(c.x, c.y)).durata;
    const avanti = ((durata + ritardo) / 0.3) * cpu.per(0.35, 0.7, 0.95);
    const meta = tiroVerso(c.x + (c.x - p.x) * avanti, c.y + (c.y - p.y) * avanti);
    const forza = meta.forza + m.biasF + cpu.errore(cpu.per(0.16, 0.12, 0.09) * m.forma);
    const ang = meta.ang + m.biasA + cpu.errore(cpu.per(10, 7, 5.2) * m.forma) * GRADI;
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
      for (let i = palloni.length - 1; i >= 0; i--) if (palloni[i].stato !== 'volo' && palloni[i].vita > 1.4) palloni.splice(i, 1);
      capo = Math.max(...gioc.map((q) => q.punti));
      if (!partito || finito) return;
      const tt = tempo();
      const f = numFase(tt);
      if (f !== faseVista) {
        faseVista = f;
        fx.testo(W / 2, 640, NOMI_FASE[f], { colore: '#ffd23f', dim: 100, vita: 1.8, vy: -30 });
        sfx.ding();
      }
      if (!doppioDetto && tt >= DURATA - DOPPIO) {
        doppioDetto = true;
        fx.testo(W / 2, 640, 'PUNTI DOPPI!', { colore: '#ff4d6d', dim: 120, vita: 1.8, vy: -30 });
        sfx.via();
      }
      // i palloni già in volo allo scadere contano ancora
      if (tt >= DURATA && !palloni.some((b) => b.stato === 'volo')) termina();
    },

    disegna(g) {
      sfondo(g);
      const lista = canestri(tempo());
      for (const c of lista) tabellone(g, c);
      // i palloni che entrano scendono tra il ferro dietro e la retina davanti
      const entra = (b) => b.stato === 'dentro' || (b.stato === 'volo' && b.esito.segna && tempo() - b.t0 >= b.volo.cima);
      for (const b of palloni) if (entra(b)) pallone(g, b);
      for (const c of lista) ferro(g, c, false);
      for (const q of gioc) giocatore(g, q);
      for (const b of palloni) if (!entra(b)) pallone(g, b);
      ctx.barraTempo(g, DURATA - tempo(), DURATA);
      const tt = tempo();
      const prossima = tt < FASE_TRE ? FASE_TRE : tt < FASE_ORO ? FASE_ORO : 0;
      if (partito && prossima && prossima - tt < 3) ctx.testo(g, tt < FASE_TRE ? 'Arrivano altri canestri…' : 'Arriva quello d\'oro…', W / 2, 96, { dim: 36, colore: shade('#ffd23f', 0.3) });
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
