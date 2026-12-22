// Palloncino al Limite: si pompa col telefono e si annoda prima del botto. La TV mostra la
// gomma di tutti: è lì che si leggono i segnali e si spiano gli amici. Regole in regole.js.

import { TAU, clamp, lerp, shade } from '../../shared/util.js';
import {
  DURATA, STORDITO, PAUSA_NODO, ARIA_MIN_NODO, LIMITE_MAX,
  valorePalloncino, seriePalloncini, statoGomma, nuovoGonfiatore, specDi, pompaAria, annodaPalloncino, punteggio,
} from './regole.js';

// misure di una cella in coordinate locali (si scala tutta insieme)
const CW = 300;
const CH = 366;
const BECCO = { x: 186, y: 294 }; // dove si attacca il palloncino
const ULTIMI = 5; // secondi col promemoria "annoda!"

export default {
  id: 'palloncino',
  nome: 'Palloncino al Limite',
  emoji: '🎈',
  colore: '#db2777',
  descrizione: 'Gonfia più che puoi e annoda prima che ti scoppi in faccia!',
  comeSiGioca: [
    'Sul telefono tira su la maniglia della pompa e spingila giù: ogni spinta è aria nel palloncino. Spinte piccole, poca aria',
    `🪢 ANNODA per incassare: più è grosso, più vale (molto di più!). Se scoppia non prendi nulla, e dopo ${DURATA} secondi contano solo quelli annodati`,
    'Guarda la TV: la gomma si fa lucida, poi trema. E il palloncino #2 scoppia allo stesso punto per tutti: spia gli altri!',
  ],
  controllo: 'pompa',
  crea,
};

// quanto è grande un palloncino: dipende solo dall'aria, non da quanto è vicino a scoppiare
const raggio = (aria) => 17 + 79 * Math.pow(clamp(aria / LIMITE_MAX, 0, 1), 0.75);
const centro = (aria) => ({ x: BECCO.x, y: BECCO.y - 8 - raggio(aria) * 1.16, rx: raggio(aria), ry: raggio(aria) * 1.16 });

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const serie = seriePalloncini(Math.floor(Math.random() * 1e9));
  const celle = ctx.griglia(n, 30, 134, W - 60, H - 150, { rapporto: CW / CH, spazio: 14 });
  const pubblico = []; // scoppi e nodi visti sulla TV: [{ id, k, valore, scoppio, t }]
  let t = 0;
  let partito = false;
  let finito = false;
  let secondi = DURATA;

  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id, p, c: celle[i],
    g: nuovoGonfiatore(serie),
    spinta: 0, // sta pompando
    pompa: 0, // posizione dello stantuffo sulla TV (0 su, 1 giù)
    botto: 0, // quanto manca alla fine dello stordimento
    scoppiato: null, // { k, valore }
    cric: 0,
    perso: 0, // aria rimasta nel palloncino non annodato a fine tempo
    fase: i * 2.1,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const tempo = () => (partito ? ctx.tempo : 0);

  const stato = (q) => ({
    aria: Math.floor(q.g.aria * 10) / 10, // per difetto: ANNODA non si accende in anticipo
    valore: valorePalloncino(q.g.aria),
    punti: q.g.punti,
    k: q.g.k,
    stordito: Math.round(Math.max(0, q.g.stordito - tempo()) * 10) / 10,
    resta: secondi,
  });
  const vista = (q) => ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', ...stato(q) });
  const manda = (q, extra) => {
    if (!q.p.bot) ctx.invia(q.id, { ...stato(q), ...extra });
  };
  gioc.forEach(vista);

  // dalle coordinate di una cella a quelle dello schermo
  const scala = (q) => q.c.w / CW;
  const suTv = (q, x, y) => [q.c.x + x * scala(q), q.c.y + y * scala(q)];

  function pompa(q, delta) {
    if (!partito || finito) return 'niente';
    const e = pompaAria(q.g, delta, tempo());
    if (e === 'niente') return e;
    q.spinta = 0.16;
    if (e === 'scoppio') esplodi(q);
    else manda(q);
    return e;
  }

  function esplodi(q) {
    const k = q.g.k - 1;
    const limite = serie[(k - 1) % serie.length].limite;
    const valore = valorePalloncino(limite);
    q.botto = STORDITO;
    q.scoppiato = { k, valore };
    pubblico.push({ id: q.id, k, valore, scoppio: true, t: tempo() });
    const c = centro(limite);
    const [x, y] = suTv(q, c.x, c.y);
    const s = scala(q);
    fx.particelle(x, y, { n: 26, colori: [q.p.colore, shade(q.p.colore, -0.3), shade(q.p.colore, 0.35)], forma: 'coriandolo', vel: 640 * s, dim: 20 * s, vita: 0.9 });
    // più in alto del cartello "scoppiato a…", che gli altri devono poter leggere subito
    fx.testo(...suTv(q, BECCO.x, 108), 'BOOM!', { colore: '#ff4d6d', dim: 34 * s + 14 });
    fx.scuoti(5);
    sfx.boom();
    manda(q, { scoppio: 1 });
    vista(q);
  }

  function annoda(q) {
    if (!partito || finito) return 0;
    const k = q.g.k;
    const valore = annodaPalloncino(q.g, tempo());
    if (!valore) return 0;
    pubblico.push({ id: q.id, k, valore, scoppio: false, t: tempo() });
    const [x, y] = suTv(q, BECCO.x, BECCO.y - 60);
    fx.testo(x, y, `+${valore}`, { colore: '#ffd23f', dim: 34 * scala(q) + 16 });
    sfx.moneta();
    manda(q, { nodo: valore });
    vista(q);
    return valore;
  }

  function termina() {
    finito = true;
    secondi = 0;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      q.perso = q.g.aria;
      if (q.perso >= ARIA_MIN_NODO) {
        const [x, y] = suTv(q, BECCO.x, BECCO.y - 40);
        fx.testo(x, y, 'Pffff…', { colore: '#cbd5e1', dim: 30 * scala(q) + 14 });
      }
      punteggi[q.id] = punteggio(q.g);
      dettagli[q.id] = `${q.g.punti} pt · 🎈 ${q.g.nodi.length}${q.g.scoppi ? ` · 💥 ${q.g.scoppi}` : ''}`;
    }
    if (gioc.some((q) => q.perso > 0)) sfx.whoosh();
    gioc.forEach(vista);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // CPU: pompa a colpi come un pollice vero. Sa solo quello che si vede: il valore e il
  // numero del proprio palloncino, l'aspetto della gomma (con il suo ritardo) e gli scoppi
  // e i nodi degli altri. Il limite non lo legge mai.

  function inizioCpu(cpu) {
    const m = cpu.mem;
    m.sanno = {}; // k -> { botto, nodo }: quello che ha visto succedere agli altri
    m.letti = 0;
    m.sguardo = cpu.per(1.1, 0.8, 0.5); // quanto ci mette a notare cosa è successo in TV
    m.finale = cpu.num(2.5, 3.5);
    m.ultimo = cpu.per(1.3, 1.1, 0.8) + cpu.num(0, 0.25);
    m.dimentica = cpu.prob(cpu.per(0.3, 0.07, 0));
    m.salvato = false;
    m.premi = null;
    // ognuno ha il suo ritmo di giornata
    m.passo = Math.exp(cpu.errore(cpu.per(0.2, 0.18, 0.12)));
    m.prossima = cpu.reazione();
  }

  function nuovoPalloncinoCpu(cpu, q) {
    const m = cpu.mem;
    m.k = q.g.k;
    m.vera = 'normale';
    m.visto = 'normale';
    m.tVede = 0;
    m.valoreCambio = 0;
    m.obiettivo = 0;
    m.colpo = null;
    m.premi = null;
    m.fifone = cpu.livello === 0 && cpu.prob(0.3 + 0.3 * cpu.tratti.prudenza);
    m.temerario = cpu.livello === 0 && cpu.prob(0.15 + 0.3 * cpu.tratti.aggressivita);
  }

  function osserva(cpu, q, tt) {
    const m = cpu.mem;
    while (m.letti < pubblico.length && tt - pubblico[m.letti].t >= m.sguardo) {
      const e = pubblico[m.letti++];
      if (e.id === q.id || e.k < q.g.k || !cpu.prob(cpu.per(0.06, 0.35, 0.92))) continue;
      const s = (m.sanno[e.k] ||= {});
      if (e.scoppio) s.botto = Math.min(s.botto ?? Infinity, e.valore);
      else s.nodo = Math.max(s.nodo ?? 0, e.valore);
    }
    // l'aspetto della propria gomma, visto dopo un tempo di reazione
    const ora = statoGomma(q.g.aria, specDi(q.g));
    if (ora !== m.vera) {
      m.vera = ora;
      m.tVede = tt + cpu.reazione();
      m.valoreCambio = valorePalloncino(q.g.aria);
    }
    if (tt >= m.tVede && m.visto !== m.vera) {
      m.visto = m.vera;
      if (m.visto === 'critico') sceltaRischio(cpu, q, tt);
    }
  }

  // Quando il palloncino comincia a tremare: fino a che valore insistere.
  function sceltaRischio(cpu, q, tt) {
    const m = cpu.mem;
    const { aggressivita, prudenza } = cpu.tratti;
    let k;
    if (cpu.livello === 0) k = m.temerario ? cpu.num(1.25, 1.65) : cpu.num(1, 1.22);
    else if (cpu.livello === 1) k = 1.14 + 0.12 * (aggressivita - 0.5) - 0.1 * (prudenza - 0.5) + cpu.errore(0.09);
    else {
      k = 1.18 + 0.04 * (aggressivita - 0.5) - 0.04 * (prudenza - 0.5) + cpu.errore(0.02);
      const altri = Math.max(0, ...gioc.filter((x) => x !== q).map((x) => x.g.punti));
      if (q.g.punti > altri && DURATA - tt < 15) k -= 0.05; // è primo: incassa sicuro
      else if (q.g.punti < altri && DURATA - tt < 15) k += 0.04; // insegue: osa un soffio
    }
    m.obiettivo = m.valoreCambio * k;
  }

  // Ha abbastanza per annodare?
  function basta(cpu, q) {
    const m = cpu.mem;
    if (q.g.aria < ARIA_MIN_NODO) return false;
    const valore = valorePalloncino(q.g.aria);
    const s = m.sanno[q.g.k];
    if (s?.botto) return valore >= s.botto * cpu.per(0.8, 0.86, 0.93);
    if (m.visto === 'critico') return valore >= Math.max(m.obiettivo, cpu.livello ? (s?.nodo ?? 0) * 0.97 : 0);
    return m.fifone && m.visto === 'lucido';
  }

  // Quanta aria spingere col prossimo colpo, e quanto aspettare dopo.
  function colpo(cpu, q) {
    const m = cpu.mem;
    const valore = valorePalloncino(q.g.aria);
    const botto = m.sanno[q.g.k]?.botto;
    let aria;
    if (botto) {
      // sa dove scoppia: a tutta forza finché è lontano, poi piano
      const manca = botto * cpu.per(0.8, 0.86, 0.93) - valore;
      aria = manca > 60 ? 12 : manca > 30 ? 7 : manca > 12 ? 3.5 : 1.6;
    } else if (m.visto === 'critico') aria = cpu.per(cpu.num(2.5, 6), cpu.num(1.8, 3), cpu.num(1.2, 1.8));
    else if (m.visto === 'lucido') aria = cpu.per(cpu.num(5, 11), cpu.num(4, 6), cpu.num(3, 4.5));
    else if (valore < cpu.per(60, 40, 34)) aria = cpu.per(cpu.num(6, 11), cpu.num(9, 11.5), cpu.num(11, 12));
    else aria = cpu.per(cpu.num(6, 11), cpu.num(7, 9), cpu.num(6, 7.5));
    aria *= Math.exp(cpu.errore(cpu.per(0.18, 0.12, 0.07)));
    const giu = Math.max(0.07, (aria / 12) * cpu.per(0.26, 0.26, 0.16));
    let su = (aria / 12) * cpu.per(0.34, 0.23, 0.19) * m.passo * Math.exp(cpu.errore(0.15));
    // con la gomma tesa si guarda la TV prima di spingere ancora
    if (m.visto !== 'normale' || botto) su += cpu.per(0.12, 0.25, 0.28) * m.passo;
    if (cpu.prob(cpu.per(0.06, 0.03, 0.005))) su += cpu.num(0.3, 0.9); // si distrae
    m.colpo = { resta: aria, vel: aria / giu, su, visto: m.visto };
  }

  function pensaBot(q, dt) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    const tt = tempo();
    if (m.sanno === undefined) inizioCpu(cpu);
    if (m.k !== q.g.k) nuovoPalloncinoCpu(cpu, q);
    if (tt < q.g.stordito || tt < q.g.pronto) {
      m.prossima = Math.max(q.g.stordito, q.g.pronto) + cpu.reazione() * cpu.per(0.8, 0.9, 0.5) * m.passo;
      return;
    }
    osserva(cpu, q, tt);
    // sta portando il pollice su ANNODA
    if (m.premi != null) {
      if (tt >= m.premi) {
        m.premi = null;
        annoda(q);
      }
      return;
    }
    const premi = () => {
      m.colpo = null;
      m.premi = tt + cpu.reazione() * 0.6;
    };
    // il tempo sta per scadere: si salva quello che ha in mano
    const resta = DURATA - tt;
    if (!m.dimentica) {
      if (!m.salvato && resta < m.finale) {
        m.salvato = true;
        if (q.g.aria >= ARIA_MIN_NODO) return premi();
      } else if (m.salvato && resta < m.ultimo && q.g.aria >= ARIA_MIN_NODO) return premi();
    }
    if (m.colpo) {
      // se a metà spinta vede che la gomma è cambiata, i più bravi si fermano
      if (cpu.livello > 0 && m.visto !== m.colpo.visto) {
        m.colpo = null;
        m.prossima = tt + 0.15;
        return;
      }
      const aria = Math.min(m.colpo.resta, m.colpo.vel * dt);
      m.colpo.resta -= aria;
      const su = m.colpo.su;
      if (m.colpo.resta <= 1e-6) {
        m.colpo = null;
        m.prossima = tt + su;
      }
      pompa(q, aria);
      return;
    }
    if (tt < m.prossima) return;
    if (basta(cpu, q)) return premi();
    colpo(cpu, q);
  }

  // ---------------------------------------------------------------------------
  // Disegno

  // La forma del palloncino centrata in (0, 0), con il beccuccio in basso.
  function sagoma(g, rx, ry) {
    g.beginPath();
    g.moveTo(0, ry);
    g.bezierCurveTo(rx * 0.55, ry * 0.88, rx, ry * 0.42, rx, -ry * 0.1);
    g.bezierCurveTo(rx, -ry * 0.66, rx * 0.56, -ry, 0, -ry);
    g.bezierCurveTo(-rx * 0.56, -ry, -rx, -ry * 0.66, -rx, -ry * 0.1);
    g.bezierCurveTo(-rx, ry * 0.42, -rx * 0.55, ry * 0.88, 0, ry);
    g.closePath();
  }

  function palloncino(g, x, y, rx, ry, colore, gomma = 'normale', rot = 0) {
    const tesa = gomma !== 'normale';
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineWidth = Math.max(1.5, Math.min(3.5, rx * 0.07));
    g.strokeStyle = '#1b1030';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, ry - 2);
    g.lineTo(-rx * 0.12, ry + rx * 0.14);
    g.lineTo(rx * 0.12, ry + rx * 0.14);
    g.closePath();
    g.fillStyle = shade(colore, -0.2);
    g.fill();
    g.stroke();
    g.save();
    if (gomma === 'critico') g.globalAlpha = 0.68;
    sagoma(g, rx, ry);
    const sfuma = g.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, ry * 1.15);
    sfuma.addColorStop(0, shade(colore, tesa ? 0.45 : 0.18));
    sfuma.addColorStop(0.55, colore);
    sfuma.addColorStop(1, shade(colore, -0.28));
    g.fillStyle = sfuma;
    g.fill();
    g.restore();
    sagoma(g, rx, ry);
    g.stroke();
    // riflesso: appena accennato se la gomma è piena, largo e bianco quando è tesa
    g.fillStyle = tesa ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.2)';
    g.beginPath();
    g.ellipse(-rx * 0.48, -ry * 0.46, rx * (tesa ? 0.2 : 0.13), ry * (tesa ? 0.33 : 0.18), 0.55, 0, TAU);
    g.fill();
    if (tesa) {
      g.beginPath();
      g.ellipse(-rx * 0.66, -ry * 0.04, rx * 0.07, ry * 0.08, 0.3, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  // Lo stantuffo col tubo che arriva al palloncino.
  function stantuffo(g, q) {
    const giu = q.pompa;
    g.lineCap = 'round';
    g.strokeStyle = '#1b1030';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(112, 326);
    g.bezierCurveTo(150, 348, 186, 336, BECCO.x, BECCO.y);
    g.stroke();
    g.strokeStyle = q.p.colore;
    g.lineWidth = 6;
    g.stroke();
    const yMano = 246 + giu * 28;
    g.strokeStyle = '#1b1030';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(108, yMano);
    g.lineTo(108, 290);
    g.moveTo(90, yMano);
    g.lineTo(126, yMano);
    g.stroke();
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 4;
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = '#1b1030';
    g.fillStyle = '#94a3b8';
    g.beginPath();
    g.roundRect(95, 280, 26, 52, 5);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(100, 285, 5, 42);
    g.fillStyle = '#475569';
    g.beginPath();
    g.roundRect(82, 330, 52, 8, 3);
    g.fill();
    g.stroke();
  }

  function gocce(g, x, y, fase) {
    g.fillStyle = '#7dd3fc';
    g.strokeStyle = '#1b1030';
    g.lineWidth = 1.5;
    for (const [dx, ritmo] of [[-32, 0], [33, 0.45], [26, 0.8]]) {
      const k = (t * 1.6 + ritmo + fase) % 1;
      const gx = x + dx;
      const gy = y + k * 26;
      g.beginPath();
      g.moveTo(gx, gy - 9);
      g.quadraticCurveTo(gx + 6, gy + 1, gx, gy + 3);
      g.quadraticCurveTo(gx - 6, gy + 1, gx, gy - 9);
      g.fill();
      g.stroke();
    }
  }

  // I palloncini annodati salgono al soffitto della cella e ci restano.
  function trofei(g, q) {
    const nodi = q.g.nodi;
    const passo = Math.min(34, 254 / Math.max(1, nodi.length - 1));
    nodi.forEach((nodo, i) => {
      const k = clamp((tempo() - nodo.t) / PAUSA_NODO, 0, 1);
      const e = 1 - (1 - k) ** 3;
      const c = centro(nodo.aria);
      const r = 8 + (nodo.aria / LIMITE_MAX) * 10;
      const x = lerp(c.x, 22 + i * passo, e);
      const y = lerp(c.y, 30 + (i % 2) * 8 + Math.sin(t * 1.6 + i + q.fase) * 2.5, e);
      const rx = lerp(c.rx, r, e);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y + rx * 1.16);
      g.quadraticCurveTo(x + 4, y + rx * 1.16 + 9, x - 1, y + rx * 1.16 + 18);
      g.stroke();
      palloncino(g, x, y, rx, rx * 1.16, q.p.colore, 'normale', Math.sin(t * 1.3 + i) * 0.08 * e);
    });
  }

  function cella(g, q, capo) {
    const { x, y, w, h } = q.c;
    ctx.pannello(g, x, y, w, h, { r: 22, colore: capo ? 'rgba(255,210,63,0.24)' : 'rgba(30,10,60,0.5)', bordo: q.p.colore, lw: capo ? 6 : 3 });
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 22);
    g.clip();
    g.translate(x, y);
    g.scale(scala(q), scala(q));

    const botto = q.botto > 0;
    const inMano = !botto && !finito && tempo() >= q.g.pronto;
    const gomma = inMano && q.g.aria > 0 ? statoGomma(q.g.aria, specDi(q.g)) : 'normale';
    const critico = gomma === 'critico';

    trofei(g, q);
    stantuffo(g, q);

    // l'avatar che pompa
    const ay = 338;
    const alto = 122;
    let posa = { pose: 'point', espr: gomma === 'normale' ? 'felice' : 'arrabbiato', look: [0.9, -0.4] };
    if (botto) posa = { pose: 'hit', espr: 'stordito' };
    else if (finito) posa = { pose: capo ? 'cheer' : 'idle' };
    else if (critico) posa = { pose: 'point', espr: 'triste', chiusi: true };
    ctx.avatar(g, q.p.av, 47, ay + (q.spinta > 0 ? 4 : 0), alto, { t, ...posa });
    if (botto) {
      // faccia annerita dal botto
      g.fillStyle = 'rgba(25,20,25,0.5)';
      g.beginPath();
      g.arc(47, ay - alto * 0.71, alto * 0.2, 0, TAU);
      g.fill();
    }
    if (critico) gocce(g, 47, ay - alto * 0.82, q.fase);

    if (botto) {
      // brandelli appesi al becco, fumo e il verdetto per chi sta spiando
      const passato = STORDITO - q.botto;
      g.fillStyle = q.p.colore;
      g.strokeStyle = '#1b1030';
      g.lineWidth = 2;
      for (const [dx, dy, a] of [[-12, -4, -0.7], [3, -12, 0.2], [13, -2, 0.9]]) {
        g.save();
        g.translate(BECCO.x + dx, BECCO.y + dy + Math.sin(t * 9 + dx) * 2);
        g.rotate(a);
        g.beginPath();
        g.moveTo(-5, 9);
        g.lineTo(-7, -10);
        g.lineTo(0, -3);
        g.lineTo(6, -12);
        g.lineTo(6, 9);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      g.fillStyle = 'rgba(203,213,225,0.35)';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(BECCO.x - 30 + i * 20, BECCO.y - 40 - passato * 26 - (i % 2) * 16, 15 + passato * 7, 0, TAU);
        g.fill();
      }
      ctx.testo(g, '💥', BECCO.x, 160, { dim: 66 });
      ctx.testo(g, `#${q.scoppiato.k} scoppiato`, BECCO.x, 214, { dim: 25, colore: '#ff8fa3' });
      ctx.testo(g, `a ${q.scoppiato.valore} pt`, BECCO.x, 247, { dim: 34, colore: '#ff8fa3' });
    } else if (inMano) {
      const c = centro(q.g.aria);
      const trema = critico ? 1 : 0;
      const dx = trema * Math.sin(t * 71 + q.fase) * 3.2;
      const dy = trema * Math.cos(t * 87 + q.fase) * 2.4;
      const rot = gomma === 'lucido' ? Math.sin(t * 3.4 + q.fase) * 0.085 : Math.sin(t * 1.8 + q.fase) * 0.02;
      // ruota attorno al becco
      const cx = c.x + Math.sin(rot) * c.ry + dx;
      palloncino(g, cx, c.y + dy, c.rx, c.ry, q.p.colore, gomma, rot);
      if (critico) {
        g.strokeStyle = 'rgba(255,255,255,0.75)';
        g.lineWidth = 3;
        const fuori = 9 + Math.sin(t * 30) * 2;
        for (const a of [-0.35, Math.PI + 0.35, -1.15, Math.PI + 1.15]) {
          g.beginPath();
          g.arc(c.x, c.y, c.rx + fuori, a - 0.16, a + 0.16);
          g.stroke();
        }
      }
      ctx.testo(g, `#${q.g.k}`, cx, c.y - c.ry * 0.2, { dim: Math.max(17, c.rx * 0.5) });
      ctx.testo(g, `+${valorePalloncino(q.g.aria)}`, cx, c.y + c.ry * 0.32, { dim: Math.max(16, c.rx * 0.38), colore: '#fff3b0' });
    } else if (finito && q.perso > 0) {
      // non annodato: se ne va sgonfiandosi
      const k = clamp((tempo() - DURATA) / 1.3, 0, 1);
      if (k < 1) {
        const c = centro(q.perso * (1 - k));
        palloncino(g, c.x + Math.sin(k * 23) * 80 * k, c.y - k * 120 + Math.cos(k * 19) * 34 * k, c.rx * (1 - k * 0.6), c.ry * (1 - k * 0.6), q.p.colore, 'normale', k * 17);
      }
    }

    ctx.testo(g, `${capo ? '👑 ' : ''}${q.g.punti}`, 12, 92, { dim: 40, allinea: 'left', colore: capo ? '#ffd23f' : '#fff' });
    g.restore();
    const s = scala(q);
    ctx.etichetta(g, q.p.nome, x + w * 0.73, y + h - 17 * s, q.p.colore, { dim: Math.max(16, 22 * s), maxW: w * 0.44 });
  }

  function sfondo(g) {
    const c = g.createLinearGradient(0, 0, 0, H);
    c.addColorStop(0, '#3b0764');
    c.addColorStop(0.6, '#9d174d');
    c.addColorStop(1, '#f472b6');
    g.fillStyle = c;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 16; i++) {
      const bx = (i * 263) % W;
      const by = H + 90 - ((t * (18 + (i % 5) * 7) + i * 191) % (H + 180));
      g.beginPath();
      g.ellipse(bx, by, 34 + (i % 3) * 12, 42 + (i % 3) * 14, 0, 0, TAU);
      g.fill();
    }
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach(vista);
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) {
        q.spinta = Math.max(0, q.spinta - dt);
        q.botto = Math.max(0, q.botto - dt);
        q.pompa += ((q.spinta > 0 ? 1 : 0) - q.pompa) * Math.min(1, dt * 14);
      }
      if (!partito || finito) return;
      for (const q of gioc) {
        if (q.g.aria <= 0 || statoGomma(q.g.aria, specDi(q.g)) !== 'critico') continue;
        q.cric -= dt;
        if (q.cric <= 0) {
          q.cric = 0.2 + Math.random() * 0.4;
          sfx.tic(); // scricchiolio
        }
      }
      const s = Math.max(0, Math.ceil(DURATA - tempo()));
      if (s !== secondi) {
        secondi = s;
        if (s > 0 && s <= ULTIMI) sfx.bip();
        gioc.forEach((q) => manda(q));
      }
      if (tempo() >= DURATA) termina();
    },

    disegna(g) {
      sfondo(g);
      const max = Math.max(...gioc.map((q) => q.g.punti));
      for (const q of gioc) cella(g, q, max > 0 && q.g.punti === max);
      const resta = DURATA - tempo();
      ctx.barraTempo(g, resta, DURATA, { y: 24 });
      if (partito && resta > 0 && resta <= ULTIMI) {
        const acceso = Math.floor(t * 4) % 2 === 0;
        ctx.testo(g, '⏰ ANNODA PRIMA DELLO ZERO!', W / 2, 98, { dim: 62, colore: acceso ? '#ffd23f' : '#ff4d6d' });
      } else ctx.testo(g, '🎈 Gonfia, spia gli altri e annoda!', W / 2, 98, { dim: 46 });
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d) return;
      if (d.n) annoda(q);
      else if (d.p != null) pompa(q, Number(d.p));
    },

    bot(id, dt) {
      if (partito && !finito) pensaBot(perId.get(id), dt);
    },
  };
}
