// Pompieri al Volo: ognuno ha la sua facciata in fiamme e un telo teso tra due pollici.
// Sullo schermo si vede quello che succede a tutti; la fisica delle persone gira sul loro
// telefono, quella delle CPU qui. Regole in regole.js.

import { TAU, clamp, shade, seeded } from '../../shared/util.js';
import {
  DURATA, ALTO, TIPI, STORDITO, OGNI_BONUS, SERIE_MIN, MAX_RIMBALZI, Y_TERRA, TELO_APERTO, TELO_Y_MIN, TELO_Y_MAX,
  ZONA_X, ZONA_Y0, ZONA_Y1, buono, normalizzaTelo, nuovoMondo, passoMondo, muovi, zonaDi, latoBonusA,
  puntiMassimi, punteggioFinale, quandoArriva, andraInSalvo,
} from './regole.js';
import * as disegno from './disegno.js';

const PASSO = 1 / 120;
const GRADI = Math.PI / 180;
const EVENTI = ['rimbalzo', 'salvo', 'bomba', 'perso'];

export default {
  id: 'pompieri',
  nome: 'Pompieri al Volo',
  emoji: '🚒',
  colore: '#c2410c',
  descrizione: 'I tuoi pollici sono il telo dei pompieri: salva tutti, schiva le bombe!',
  comeSiGioca: [
    'Appoggia i due pollici: tra le dita si tende il telo. Spostali per prendere chi salta e inclinali per spararlo nell\'ambulanza 🚑 o nell\'autopompa 🚒',
    `🐱 1 punto, 🧑‍🚒 2, 💎 3 · dal lato col ×2 valgono doppio · da ${SERIE_MIN} salvataggi di fila +1 🔥 ciascuno`,
    `💣 Bomba in arrivo? Alza un pollice e il telo si apre: se rimbalza perdi 2 punti e il telo brucia. Hai ${DURATA} secondi!`,
  ],
  controllo: 'telo',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const seme = Math.floor(Math.random() * 1e9);
  let t = 0;
  let partito = false;
  let finito = false;
  let tSync = 0;
  let latoPrima = null;
  let ultimoBoom = -1;

  const celle = ctx.griglia(n, 36, 118, W - 72, H - 144, { rapporto: n <= 4 ? 0.7 : 0.85, spazio: 14 });
  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id, p, c: celle[i],
    mondo: nuovoMondo(seme),
    telo: TELO_APERTO,
    botta: { x: 0, k: 0 },
    contento: 0, triste: 0,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const programma = gioc[0].mondo.programma;
  const tempo = () => (partito ? ctx.tempo : 0);
  const vista = (q) =>
    ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', seme, punti: q.mondo.punti, salvati: q.mondo.salvati, serie: q.mondo.serie });
  gioc.forEach(vista);

  // ---------------------------------------------------------------------------
  // Dal campo di un giocatore ai pixel della sua cella

  const campo = (q) => {
    const { x, y, w, h } = q.c;
    return { x0: x + 5, y0: y + 5, w: w - 10, h: h - 10 };
  };
  const px = (q, x) => campo(q).x0 + ((x + 1) / 2) * campo(q).w;
  const py = (q, y) => campo(q).y0 + y * campo(q).h;

  // Suoni ed effetti di quello che succede a un giocatore.
  function effetti(q, e) {
    const X = px(q, clamp(e.x ?? 0, -0.9, 0.9));
    const piccolo = n > 8;
    if (e.ev === 'rimbalzo') {
      q.botta = { x: e.x, k: 1 };
      sfx.pop();
    } else if (e.ev === 'salvo') {
      const X2 = px(q, e.lato ? 0.7 : -0.7);
      const Y = py(q, 0.45);
      fx.testo(X2, Y, `+${e.delta}`, { colore: e.doppio ? '#ffd23f' : '#4cd97b', dim: piccolo ? 34 : 48 });
      if (e.doppio) fx.particelle(X2, Y, { n: 10, colori: ['#ffd23f', '#ffffff'], forma: 'stella', vel: 300, dim: 14 });
      q.contento = 0.7;
      sfx.moneta();
    } else if (e.ev === 'bomba') {
      fx.particelle(X, py(q, 0.76), { n: 22, colori: ['#ff8a3d', '#ffd23f', '#ff4d6d', '#3b3b3b'], vel: 450, dim: 16 });
      fx.testo(X, py(q, 0.55), 'BOOM!', { colore: '#ff4d6d', dim: piccolo ? 36 : 52 });
      q.triste = 1.2;
      if (t - ultimoBoom > 0.2) {
        ultimoBoom = t;
        sfx.boom();
      }
    } else if (e.ev === 'perso') {
      fx.testo(X, py(q, 0.92), '💔', { dim: piccolo ? 28 : 40, vy: -40 });
      q.triste = 0.5;
    }
  }

  function termina() {
    finito = true;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = punteggioFinale(q.mondo);
      dettagli[q.id] = `${q.mondo.punti} pt · 🛟 ${q.mondo.salvati}`;
    }
    gioc.forEach(vista);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // Quello che manda il telefono di una persona

  const num = (v, a, b, se) => (Number.isFinite(Number(v)) ? clamp(Number(v), a, b) : se);

  function ricevi(q, d) {
    const m = q.mondo;
    const lanciati = programma.filter((l) => buono(l.tipo) && l.t <= tempo() + 0.6).length;
    const prima = `${m.punti} ${m.salvati} ${m.serie}`;
    // un telefono non può avere più punti di quelli finora possibili
    m.punti = Math.round(num(d.p, 0, puntiMassimi(programma, tempo() + 0.6), m.punti));
    m.salvati = Math.round(num(d.s, 0, lanciati, m.salvati));
    m.serie = Math.round(num(d.c, 0, lanciati, m.serie));
    m.bruciato = num(d.b, 0, STORDITO, 0);

    const l = Array.isArray(d.l) ? d.l : null;
    const r = Array.isArray(d.r) ? d.r : null;
    if (l && r && [l[0], l[1], r[0], r[1]].every((v) => Number.isFinite(Number(v)))) {
      q.telo = {
        intero: true,
        attivo: !!d.a,
        xL: num(l[0], -1, 1),
        yL: num(l[1], TELO_Y_MIN, TELO_Y_MAX),
        xR: num(r[0], -1, 1),
        yR: num(r[1], TELO_Y_MIN, TELO_Y_MAX),
      };
    } else q.telo = TELO_APERTO;

    if (Array.isArray(d.o)) {
      m.oggetti = d.o.slice(0, 8).flatMap((o) => {
        const lancio = Array.isArray(o) && programma[o[0]];
        if (!lancio) return [];
        return [{
          id: lancio.id,
          tipo: lancio.tipo,
          x: num(o[1], -1, 1, 0),
          y: num(o[2], -0.2, Y_TERRA, 0),
          vx: num(o[3], -2, 2, 0),
          vy: num(o[4], -3, 3, 0),
          rimbalzi: num(o[5], 0, MAX_RIMBALZI, 0),
        }];
      });
    }
    if (partito && !finito && Array.isArray(d.e)) {
      for (const e of d.e.slice(0, 6)) {
        if (!e || !EVENTI.includes(e.ev)) continue;
        effetti(q, { ev: e.ev, x: num(e.x, -1, 1, 0), lato: e.lato ? 1 : 0, doppio: !!e.doppio, delta: Math.round(num(e.delta, -2, 7, 0)) });
      }
    }
    // la vista resta aggiornata: chi ricarica la pagina ritrova i suoi punti
    if (partito && !finito && prima !== `${m.punti} ${m.salvati} ${m.serie}`) vista(q);
  }

  // ---------------------------------------------------------------------------
  // CPU: vede la sua facciata come chiunque, se ne accorge con un po' di ritardo,
  // muove due "pollici" alla velocità di una mano vera e ogni tanto sbaglia.

  function pensaBot(q, dt) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    const mondo = q.mondo;
    const ora = tempo();
    if (!m.visti) {
      m.visti = new Map();
      m.ritardo = cpu.per(0.26, 0.18, 0.11) * cpu.num(0.9, 1.1);
      m.cx = cpu.num(-0.15, 0.15);
      m.cy = cpu.num(0.77, 0.83);
      m.ang = 0;
      m.larg = cpu.num(0.52, 0.66);
      m.meta = { x: m.cx, ang: 0 };
      m.prossima = 0;
      m.alzato = 0;
    }

    // gli oggetti appena comparsi (o appena rimbalzati) si notano dopo un attimo
    for (const o of mondo.oggetti) {
      let v = m.visti.get(o.id);
      if (v && v.rimbalzi === o.rimbalzi) continue;
      // ogni tanto si sta guardando altrove
      const svista = cpu.prob(cpu.per(0.2, 0.11, 0.06)) ? cpu.num(0.5, 1.4) : 0;
      v = {
        rimbalzi: o.rimbalzi,
        da: ora + cpu.reazione(v ? 0.6 : 1) + svista,
        errX: cpu.errore(cpu.per(0.27, 0.2, 0.15)),
        errAng: cpu.errore(cpu.per(8, 6.5, 4.5)),
        // verso il ×2 oppure, se non ci pensa, dal lato più vicino
        furbo: cpu.prob(cpu.per(0.12, 0.45, 0.82)),
        inclina: cpu.per(cpu.num(2, 19), cpu.num(14, 25), cpu.num(19, 25)),
        scordata: o.tipo === 'bomba' && cpu.prob(cpu.per(0.38, 0.17, 0.07)),
        anticipo: cpu.per(cpu.num(0.1, 0.45), cpu.num(0.2, 0.42), cpu.num(0.25, 0.4)),
      };
      m.visti.set(o.id, v);
    }

    const notati = [];
    for (const o of mondo.oggetti) {
      const v = m.visti.get(o.id);
      if (ora < v.da || (buono(o.tipo) && (o.rimbalzi >= MAX_RIMBALZI || andraInSalvo(o)))) continue;
      const fra = quandoArriva(o, m.cy);
      if (fra == null) continue;
      notati.push({ o, v, fra, x: clamp(o.x + o.vx * fra, -0.95, 0.95) });
    }
    notati.sort((a, b) => a.fra - b.fra);
    const salvare = notati.find((x) => buono(x.o.tipo));

    // bomba sopra il telo: si alza un pollice un attimo prima
    for (const b of notati) {
      if (b.o.tipo !== 'bomba' || b.v.scordata) continue;
      if (b.v.impegnato == null) {
        // con qualcos'altro in arrivo ci si accorge più tardi
        const insieme = salvare && Math.abs(salvare.fra - b.fra) < 1.1;
        b.v.impegnato = insieme && cpu.prob(cpu.per(0.35, 0.16, 0.04)) ? cpu.num(0.2, 0.9) : 1;
      }
      if (b.fra < b.v.anticipo * b.v.impegnato && Math.abs(b.x - m.cx) < m.larg / 2 + 0.11) {
        m.alzato = Math.max(m.alzato, ora + b.fra + cpu.per(0.5, 0.28, 0.15));
      }
    }

    if (ora >= m.prossima) {
      m.prossima = ora + m.ritardo;
      if (salvare) {
        const lato = salvare.v.furbo ? latoBonusA(seme, ora) : salvare.x < 0 ? 0 : 1;
        const lontano = Math.abs((lato ? ZONA_X : -ZONA_X) - salvare.x);
        const gradi = salvare.v.inclina + (lontano > 1 ? cpu.per(0, 2, 5) : 0) + salvare.v.errAng;
        m.meta = { x: salvare.x + salvare.v.errX, ang: (lato ? 1 : -1) * gradi * GRADI };
      } else m.meta = { x: m.meta.x * 0.9, ang: 0 };
    }

    const passoX = cpu.per(0.75, 1.1, 1.7) * dt;
    const passoA = cpu.per(1, 1.7, 2.8) * dt;
    m.cx += clamp((m.meta.x - m.cx) * Math.min(1, dt * 14), -passoX, passoX);
    m.ang += clamp((m.meta.ang - m.ang) * Math.min(1, dt * 14), -passoA, passoA);
    const dy = (Math.tan(m.ang) * m.larg) / ALTO;
    const sx = { x: m.cx - m.larg / 2, y: m.cy - dy / 2 };
    const dx = { x: m.cx + m.larg / 2, y: m.cy + dy / 2 };
    q.telo = normalizzaTelo(ora < m.alzato ? null : sx, dx, mondo.bruciato);

    while (mondo.t + PASSO <= ora) {
      for (const e of passoMondo(mondo, q.telo, PASSO)) effetti(q, e);
      if (mondo.bruciato > 0 && q.telo.attivo) q.telo = { ...q.telo, attivo: false };
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno

  const stelle = (() => {
    const r = seeded(99);
    return Array.from({ length: 90 }, () => ({ x: r.range(0, W), y: r.range(0, H), r: r.range(1, 3), f: r.range(0, TAU) }));
  })();

  function cielo(g) {
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, '#0b1030');
    f.addColorStop(1, '#3b1d4a');
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    for (const s of stelle) {
      g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + s.f);
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function facciata(g, q, capo) {
    const { x, y, w, h } = q.c;
    const m = q.mondo;
    const c = campo(q);
    const u = Math.min(c.w, c.h * 0.8); // misura di riferimento della cella

    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 20);
    g.clip();
    // muro di mattoni col colore del giocatore
    g.fillStyle = shade(q.p.colore, -0.62);
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    const mattone = Math.max(14, u * 0.07);
    for (let j = 0; j * mattone < h; j++) {
      g.fillRect(x, y + j * mattone, w, 2);
      for (let i = j % 2 ? 0 : 0.5; i * mattone * 2.4 < w; i++) g.fillRect(x + i * mattone * 2.4, y + j * mattone, 2, mattone);
    }
    // finestre illuminate con le fiamme
    for (const f of [-0.45, 0, 0.45]) {
      g.fillStyle = '#ffb03a';
      g.fillRect(px(q, f) - c.w * 0.07, py(q, 0.04), c.w * 0.14, c.h * 0.085);
      disegno.emoji(g, '🔥', px(q, f) + Math.sin(t * 5 + f * 7) * 2, py(q, 0.045) + Math.sin(t * 8 + f * 11) * 3, u * 0.085);
    }
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.25 + i / 3 + q.p.idx * 0.17) % 1;
      g.globalAlpha = 0.25 * (1 - k);
      g.fillStyle = '#9ca3af';
      g.beginPath();
      g.arc(px(q, -0.45 + i * 0.45) + Math.sin(k * 6 + i) * 10, py(q, 0.04) - k * c.h * 0.1, u * (0.03 + k * 0.08), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    // strada
    g.fillStyle = '#23223a';
    g.fillRect(x, py(q, 0.965), w, h);

    const bonus = latoBonusA(seme, tempo());
    const largZona = px(q, -ZONA_X) - px(q, -1);
    for (const lato of [0, 1]) {
      disegno.zona(g, lato ? px(q, 1) - largZona : px(q, -1), py(q, ZONA_Y0), largZona, py(q, ZONA_Y1) - py(q, ZONA_Y0), lato, partito && !finito && lato === bonus, t);
    }

    // pompiere col telo
    const tl = q.telo;
    const spessore = Math.max(6, u * 0.038);
    const testa = Math.max(14, u * 0.075);
    const centro = tl.intero ? (tl.xL + tl.xR) / 2 : 0;
    const mezzo = tl.intero ? (tl.yL + tl.yR) / 2 : 0.8;
    const hx = px(q, centro);
    const hy = Math.min(py(q, mezzo) + testa * 1.7, y + h - testa * 2.3);
    const a = tl.intero ? { x: px(q, tl.xL), y: py(q, tl.yL) } : { x: px(q, centro - 0.3), y: py(q, mezzo) };
    const b = tl.intero ? { x: px(q, tl.xR), y: py(q, tl.yR) } : { x: px(q, centro + 0.3), y: py(q, mezzo) };
    g.strokeStyle = q.p.colore;
    g.lineCap = 'round';
    g.lineWidth = Math.max(5, testa * 0.34);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(hx, hy + testa * 0.9);
    g.lineTo(b.x, b.y);
    g.stroke();
    const espr = m.bruciato > 0 || q.triste > 0 ? 'triste' : q.contento > 0 || (finito && capo) ? 'felice' : null;
    ctx.testa(g, q.p.av, hx, hy, testa, { t, espr, look: [0, -0.8] });
    if (tl.attivo) disegno.telo(g, a, b, spessore, { botta: { x: px(q, q.botta.x), k: q.botta.k * spessore * 1.6 * Math.cos(q.botta.k * 18) } });
    else disegno.teloAperto(g, a, b, spessore, m.bruciato > 0);
    if (m.bruciato > 0) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.9 + i / 4) % 1;
        g.globalAlpha = 0.8 * (1 - k);
        g.fillStyle = '#1f1b24';
        g.beginPath();
        g.arc(hx + Math.sin(i * 5 + k * 4) * u * 0.1, py(q, mezzo) - k * c.h * 0.16, u * (0.03 + k * 0.06), 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    const dim = Math.max(20, u * 0.125);
    for (const o of m.oggetti) disegno.oggetto(g, o, px(q, o.x), py(q, o.y), dim, t, o.rimbalzi >= MAX_RIMBALZI);
    g.restore();

    ctx.pannello(g, x, y, w, h, { r: 20, colore: 'rgba(0,0,0,0)', bordo: capo ? '#ffd23f' : q.p.colore, lw: capo ? 7 : 4 });
    ctx.etichetta(g, q.p.nome, x + w / 2, y + h - 18, q.p.colore, { dim: n > 8 ? 18 : 22, maxW: w - 40 });
    const grande = clamp(u * 0.17, 30, 62);
    ctx.testo(g, String(m.punti), x + 14, y + 12 + grande / 2, { dim: grande, allinea: 'left' });
    ctx.testo(g, `🛟${m.salvati}`, x + w - 12, y + 12 + grande * 0.35, { dim: grande * 0.5, allinea: 'right' });
    if (m.serie >= SERIE_MIN) ctx.testo(g, `🔥${m.serie}`, x + w - 12, y + 14 + grande, { dim: grande * 0.55, allinea: 'right', colore: '#ff8a3d' });
    if (capo) ctx.testo(g, '👑', x + w / 2, y + 6, { dim: grande * 0.8 });
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach(vista);
      ctx.invia('*', { t: 0 });
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) {
        q.botta.k = Math.max(0, q.botta.k - dt * 3);
        q.contento -= dt;
        q.triste -= dt;
      }
      if (!partito || finito) return;
      const tt = tempo();
      tSync -= dt;
      if (tSync <= 0) {
        tSync = 0.4;
        ctx.invia('*', { t: tt });
      }
      const lato = latoBonusA(seme, tt);
      if (latoPrima != null && lato !== latoPrima) sfx.ding();
      latoPrima = lato;
      for (const q of gioc) {
        if (q.p.bot) continue;
        // tra un messaggio e l'altro del telefono gli oggetti continuano a volare
        for (const o of q.mondo.oggetti) muovi(o, dt);
        q.mondo.oggetti = q.mondo.oggetti.filter((o) => o.y <= Y_TERRA && zonaDi(o) < 0);
        q.mondo.bruciato = Math.max(0, q.mondo.bruciato - dt);
      }
      if (tt >= DURATA) termina();
    },

    disegna(g) {
      cielo(g);
      const max = Math.max(...gioc.map((q) => q.mondo.punti));
      for (const q of gioc) facciata(g, q, max > 0 && q.mondo.punti === max);
      ctx.barraTempo(g, DURATA - tempo(), DURATA);
      if (partito && !finito) {
        const lato = latoBonusA(seme, tempo());
        const cambia = OGNI_BONUS - (tempo() % OGNI_BONUS);
        const lampo = cambia > OGNI_BONUS - 1 && Math.sin(t * 20) > 0; // appena cambiato
        ctx.testo(g, lato ? 'BONUS ×2 · DESTRA ➡️ 🚒' : '🚑 ⬅️ SINISTRA · BONUS ×2', W / 2, 88, { dim: 44, colore: lampo ? '#ffffff' : '#ffd23f' });
      }
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || finito || q.p.bot) return;
      ricevi(q, d);
    },

    // durante il 3, 2, 1 si vede già chi ha i pollici sul telo
    inputPrima(id, d) {
      this.input(id, d);
    },

    bot(id, dt) {
      if (partito && !finito) pensaBot(perId.get(id), dt);
    },
  };
}
