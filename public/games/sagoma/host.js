// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

// Che Sagoma! sullo schermo: il teatrino, il muro che si avvicina e tutte le marionette dal vivo.
// Pose, giudizio e scaletta dei muri stanno in regole.js; la marionetta si disegna in disegno.js.

import { TAU, clamp, lerp, ease } from '../../shared/util.js';
import { prepara } from '../../shared/avatar.js';
import { RIPOSO, T_ESITO, TIPI, E_BUONO, specchia, valuta, programmaMuri, leggiPosa, punteggioFinale } from './regole.js';
import { marionetta, impronta, segnaArto } from './disegno.js';

const ATTESA_RETE = 0.12; // dopo l'impatto si aspettano gli ultimi pacchetti dai telefoni
const CASCATA = 0.05; // da un riquadro all'altro
const T_CADUTA = 0.14; // quanto ci mette il muretto a scendere
const MURI_IN_CHIARO = 8; // poi la classifica si nasconde
const CENTRO = 14.5; // il bacino sta 14,5 u sotto il centro della figura

const MURO = { x: 960, y: 402, w: 760, h: 590, s: 4.5 }; // s: pixel per unità a grandezza piena
const MATTONI = ['#c2563f', '#b54a36', '#cc6248', '#ad4433'];
const MATTONI_ORO = ['#f4c430', '#eab308', '#fbd24e', '#dca50c'];

export default {
  id: 'sagoma',
  nome: 'Che Sagoma!',
  emoji: '🧱',
  colore: '#be123c',
  descrizione: 'Sei una marionetta: mettiti in posa col telefono e passa nel buco del muro!',
  comeSiGioca: [
    'Sul telefono trascina mani e piedi della tua marionetta, anche due alla volta: restano dove li lasci',
    'Sulla TV arriva un muro con un buco a forma di posa: quando ti raggiunge devi starci dentro!',
    'Più sei preciso più punti fai. Occhio ai muri fantasma, a testa in giù e al Muro d’Oro finale che vale doppio!',
  ],
  controllo: 'marionetta',
  crea,
};

// Un muro di mattoni che riempie il rettangolo (angolo in alto a sinistra x, y).
function mattoni(g, x, y, w, h, file, oro) {
  const colori = oro ? MATTONI_ORO : MATTONI;
  const alto = h / file;
  const largo = alto * 2.1;
  const fuga = Math.max(1, alto * 0.09);
  g.fillStyle = oro ? '#8a5a06' : '#5e241d';
  g.fillRect(x, y, w, h);
  for (let r = 0; r < file; r++) {
    for (let c = 0, bx = r % 2 ? -largo / 2 : 0; bx < w; c++, bx += largo) {
      const x0 = Math.max(0, bx + fuga / 2);
      const x1 = Math.min(w, bx + largo - fuga / 2);
      if (x1 <= x0) continue;
      g.fillStyle = colori[(r * 7 + c * 5 + ((r * c) % 3)) % 4];
      g.fillRect(x + x0, y + r * alto + fuga / 2, x1 - x0, alto - fuga);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(x + x0, y + r * alto + fuga / 2, x1 - x0, alto * 0.13);
    }
  }
}

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const muri = programmaMuri(Math.floor(Math.random() * 1e9));
  const celle = ctx.griglia(n, 40, 712, 1840, 356, { rapporto: 0.95, spazio: 10 });

  const attori = ctx.giocatori.map((p, i) => {
    const c = celle[i];
    const s = Math.min(c.w / 108, c.h / 132);
    return {
      p,
      av: prepara(p.av),
      cella: c,
      s,
      cx: c.x + c.w / 2,
      cy: c.y + c.h / 2 - 5 * s, // un filo più su: sotto c'è il nome
      posa: [...RIPOSO],
      punti: 0,
      puntiVisti: 0, // cresce solo quando il muretto è sceso
      qualita: 0,
      perfetti: 0,
      esito: null, // giudizio dell'ultimo muro, con la posa di quel momento
      tVisto: -1, // da quanto è sceso il muretto (-1 = non ancora)
    };
  });
  const perId = new Map(attori.map((a) => [a.p.id, a]));

  let fase = 'attesa'; // attesa | muro | impatto | esito | fine
  let t = 0; // secondi nella fase
  let indice = -1;
  let cambiato = false;
  let prossimoTic = 0;
  let giro = 0; // 0 = dritti, 1 = a testa in giù (in mezzo: stanno girando)
  let tVis = 0;
  let banner = null;

  const muro = () => muri[indice] || null;
  // la posa del buco che si vede adesso
  const buco = () => (cambiato ? muro().dopo : muro().posa);

  function vista(a) {
    ctx.vista(a.p.id, { fase, n: indice + 1, tot: muri.length, tipo: muro() ? muro().tipo : null, p: a.posa.map(Math.round) });
  }

  function entra(nuova) {
    fase = nuova;
    t = 0;
    attori.forEach(vista);
  }
  attori.forEach(vista);

  function nuovoMuro() {
    indice++;
    cambiato = false;
    prossimoTic = 1.5;
    for (const a of attori) {
      a.esito = null;
      a.tVisto = -1;
    }
    entra('muro');
    if (muro().tipo === 'oro') {
      sfx.segnale();
      banner = { testo: '👑 MURO D’ORO! VALE DOPPIO!', t: 0, durata: 2.2 };
    } else sfx.whoosh();
  }

  function giudica() {
    const m = muro();
    const giusta = buco().p;
    attori.forEach((a, i) => {
      const v = valuta(a.posa, giusta);
      a.esito = { ...v, punti: v.punti * m.valore, posa: [...a.posa] };
      a.punti += a.esito.punti;
      a.qualita += v.qualita;
      if (v.esito === 'perfetto') a.perfetti++;
      ctx.dopo(i * CASCATA, () => (a.tVisto = 0));
      ctx.dopo(i * CASCATA + T_CADUTA, () => botta(a));
    });
    sfx.colpo(0.6);
    entra('esito');
  }

  // Il muretto ha raggiunto la marionetta: suoni, scritte e telefono, tutto insieme.
  function botta(a) {
    const { esito, punti, errori } = a.esito;
    const { cx, cy, s } = a;
    const dim = clamp(26 * s, 28, 52);
    a.puntiVisti = a.punti;
    ctx.invia(a.p.id, { esito, punti, errori: errori.map(Math.round) });
    if (esito === 'perfetto') {
      sfx.ding();
      fx.particelle(cx, cy, { forma: 'stella', colori: ['#ffd23f', '#fff'], n: 18 });
      // su due righe: in 16 i riquadri sono stretti
      fx.testo(cx, cy, 'PERFETTO!', { colore: '#ffd23f', dim: dim * 0.75 });
      fx.testo(cx, cy + dim * 0.9, `+${punti}`, { colore: '#ffd23f', dim });
    } else if (esito === 'passa') {
      sfx.pop();
      fx.testo(cx, cy, `+${punti}`, { colore: '#4cd97b', dim });
    } else if (esito === 'striscio') {
      sfx.colpo(0.5);
      fx.testo(cx, cy, `Ahi! +${punti}`, { colore: '#ffd23f', dim });
    } else {
      sfx.colpo(1);
      fx.scuoti(5);
      fx.particelle(cx, cy, { colori: MATTONI, n: 10, vel: 260, dim: 8 });
      fx.testo(cx, cy, punti ? `SPLAT! +${punti}` : 'SPLAT!', { colore: '#ff4d6d', dim });
    }
  }

  function termina() {
    entra('fine');
    const punteggi = {};
    const dettagli = {};
    for (const a of attori) {
      punteggi[a.p.id] = punteggioFinale(a.punti, a.qualita / muri.length);
      dettagli[a.p.id] = `${a.punti} pt · ${a.perfetti} ${a.perfetti === 1 ? 'perfetto' : 'perfetti'}`;
    }
    ctx.fine({ punteggi, dettagli });
  }

  // ---------------------------------------------------------------------------
  // Teatrino

  function tenda(g, x, w, verso) {
    const pieghe = 5;
    for (let i = 0; i < pieghe; i++) {
      const px = x + (i * w) / pieghe;
      const grd = g.createLinearGradient(px, 0, px + w / pieghe, 0);
      grd.addColorStop(0, '#7f1026');
      grd.addColorStop(0.45, '#d21f43');
      grd.addColorStop(1, '#6b0c20');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px + w / pieghe + 1, 0);
      const onda = Math.sin(tVis * 0.9 + i + verso) * 5;
      g.lineTo(px + w / pieghe + 1 + onda, 700);
      g.lineTo(px + onda, 700);
      g.fill();
    }
  }

  function teatro(g) {
    // fondale dipinto: cielo, sole e colline di cartone
    const cielo = g.createLinearGradient(0, 0, 0, 700);
    cielo.addColorStop(0, '#2b2a6b');
    cielo.addColorStop(1, '#8a5a9e');
    g.fillStyle = cielo;
    g.fillRect(0, 0, W, 700);
    g.fillStyle = 'rgba(255,214,120,0.35)';
    g.beginPath();
    g.arc(1560, 270, 95, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.13)';
    for (const [x, y, r] of [[330, 230, 46], [390, 210, 60], [455, 235, 44], [1420, 170, 36], [1470, 155, 48], [1525, 172, 34]]) {
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    for (const [x, y, rx, ry, col] of [[420, 720, 520, 250, '#3f3a72'], [1500, 730, 560, 280, '#3a356a'], [960, 760, 800, 190, '#322c5c']]) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, TAU);
      g.fill();
    }
    // assi del palco
    const legno = g.createLinearGradient(0, 690, 0, H);
    legno.addColorStop(0, '#4a2b1c');
    legno.addColorStop(1, '#6d4128');
    g.fillStyle = legno;
    g.fillRect(0, 690, W, H - 690);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 1; i < 6; i++) g.fillRect(0, 690 + i * 65, W, 3);
    for (let i = 0; i < 24; i++) g.fillRect(((i * 397) % W) + 20, 690 + (i % 6) * 65, 3, 65);
    g.fillStyle = '#2c170e';
    g.fillRect(0, 686, W, 8);
    tenda(g, -10, 170, 0);
    tenda(g, W - 160, 170, 2);
  }

  // ---------------------------------------------------------------------------
  // Muro grande

  function muroGrande(g) {
    const m = muro();
    if (!m || fase === 'fine' || fase === 'attesa') return;
    const u = fase === 'muro' ? clamp(t / m.dur, 0, 1) : 1;
    // sbuca dal fondo in un attimo, poi si avvicina sempre più in fretta
    const sbuca = fase === 'muro' ? ease.outCubic(clamp(t / 0.25, 0.02, 1)) : 1;
    const k = (0.5 + 0.5 * u * u) * sbuca;
    // a scenetta finita il muro se ne va in su
    const via = fase === 'esito' ? clamp((t - T_ESITO + 0.35) / 0.35, 0, 1) : 0;
    const trema = fase === 'esito' ? Math.max(0, 0.25 - t) * 40 * Math.sin(t * 90) : 0;
    const w = MURO.w * k;
    const h = MURO.h * k;
    const s = MURO.s * k;
    const x = MURO.x + trema;
    const y = MURO.y - via * via * 760;
    const oro = m.tipo === 'oro';

    g.save();
    g.fillStyle = 'rgba(10,5,30,0.4)';
    g.fillRect(x - w / 2 + 14 * k, y - h / 2 + 18 * k, w, h);
    mattoni(g, x - w / 2, y - h / 2, w, h, 14, oro);
    g.lineWidth = 8 * k;
    g.strokeStyle = oro ? '#fff3b0' : '#3b1512';
    g.strokeRect(x - w / 2, y - h / 2, w, h);

    const giu = m.tipo === 'capovolto' ? 1 : 0;
    const by = y + (giu ? -CENTRO : CENTRO) * s;
    const p = buco().p;
    impronta(g, p, x, by, s, 6, oro ? '#ffffff' : '#ffd23f', giu);
    impronta(g, p, x, by, s, 4, '#150a2b', giu);

    if (oro) {
      // luccichii sui mattoni
      for (let i = 0; i < 12; i++) {
        const luce = Math.sin(tVis * 3 + i * 2.4);
        if (luce <= 0.2) continue;
        const lx = x + (((i * 0.381) % 1) - 0.5) * w * 0.94;
        const ly = y + (((i * i * 0.173 + 0.1) % 1) - 0.5) * h * 0.94;
        const r = luce * 16 * k;
        g.fillStyle = '#fffbe0';
        g.beginPath();
        for (let j = 0; j < 8; j++) {
          const q = j % 2 ? r * 0.25 : r;
          g.lineTo(lx + Math.cos((j * TAU) / 8) * q, ly + Math.sin((j * TAU) / 8) * q);
        }
        g.fill();
      }
    }

    if (m.tipo === 'fantasma') {
      // il sipario si chiude in un attimo e si riapre all'impatto
      const chiuso = fase === 'esito' ? 1 - clamp(t / 0.3, 0, 1) : clamp((t - m.copre) / 0.2, 0, 1);
      const coperto = fase === 'impatto' ? 1 : chiuso;
      if (coperto > 0) {
        const meta = (w / 2) * ease.outCubic(coperto);
        for (const lato of [-1, 1]) {
          const x0 = lato < 0 ? x - w / 2 : x + w / 2 - meta;
          const grd = g.createLinearGradient(x0, 0, x0 + meta, 0);
          for (let i = 0; i <= 6; i++) grd.addColorStop(i / 6, i % 2 ? '#7c6fd6' : '#43379b');
          g.fillStyle = grd;
          g.fillRect(x0, y - h / 2, meta, h);
        }
        if (coperto === 1) ctx.testo(g, '👻', x, y + Math.sin(tVis * 3) * 14 * k, { dim: 210 * k, bordo: 0 });
      }
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Riquadri dei giocatori

  function riquadro(g, a) {
    const { cella: c, s, cx, cy, p } = a;
    const e = a.tVisto >= 0 ? a.esito : null;
    g.save();
    g.beginPath();
    g.roundRect(c.x, c.y, c.w, c.h, 14);
    g.fillStyle = '#34205c';
    g.fill();
    g.clip();
    const luce = g.createRadialGradient(cx, cy, 5, cx, cy, c.h * 0.65);
    luce.addColorStop(0, e && e.esito === 'perfetto' ? 'rgba(255,210,63,0.95)' : 'rgba(180,150,255,0.45)');
    luce.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = luce;
    g.fillRect(c.x, c.y, c.w, c.h);

    const by = cy + CENTRO * s * Math.cos(Math.PI * giro);
    if (e) {
      const giu = muro().tipo === 'capovolto' ? 1 : 0;
      const sceso = clamp(a.tVisto / T_CADUTA, 0, 1);
      const dy = (sceso * sceso - 1) * c.h;
      const giusta = buco().p;
      mattoni(g, c.x, c.y + dy, c.w, c.h, 9, muro().tipo === 'oro');
      if (e.esito === 'perfetto') {
        g.fillStyle = 'rgba(255,210,63,0.45)';
        g.fillRect(c.x, c.y + dy, c.w, c.h);
      }
      impronta(g, giusta, cx, by + dy, s, 6, '#ffd23f', giu);
      impronta(g, giusta, cx, by + dy, s, 4, '#150a2b', giu);

      const tBotta = a.tVisto - T_CADUTA;
      if (e.esito === 'splat' && tBotta > 0) {
        // spiaccicata sul muro, poi scivola giù
        const k = ease.outCubic(clamp(tBotta / 0.12, 0, 1));
        g.save();
        g.translate(cx, cy + Math.max(0, tBotta - 0.45) ** 2 * 45 * s);
        g.scale(lerp(1, 1.15, k), lerp(1, 0.35, k));
        marionetta(g, a.av, e.posa, 0, (giu ? -CENTRO : CENTRO) * s, s, { t: ctx.tempo, espr: 'stordito', giu });
        g.restore();
      } else {
        const espr = tBotta < 0 ? null : e.esito === 'striscio' ? 'sorpreso' : 'felice';
        const salto = tBotta > 0 && e.esito === 'perfetto' ? Math.abs(Math.sin(tBotta * 9)) * -4 * s : 0;
        marionetta(g, a.av, e.posa, cx, by + salto, s, { t: ctx.tempo, espr, giu, fili: c.y - 5 });
      }
      if (tBotta > 0) {
        const dove = e.esito === 'splat' ? giusta : e.posa;
        e.errori.forEach((err, k) => {
          if (err > E_BUONO) segnaArto(g, dove, k, cx, by, s, giu);
        });
      }
    } else {
      marionetta(g, a.av, a.posa, cx, by, s, { t: ctx.tempo, giu: giro, fili: c.y - 5 });
    }
    g.restore();

    g.beginPath();
    g.roundRect(c.x, c.y, c.w, c.h, 14);
    g.lineWidth = 4;
    g.strokeStyle = p.colore;
    g.stroke();

    // nome e punti sulla stessa riga: in 16 lo spazio è poco
    const dim = clamp(11.5 * s, 15, 26);
    const yNome = c.y + c.h - dim * 0.75;
    const spazio = dim * 2.6;
    ctx.etichetta(g, p.nome, cx - spazio / 2, yNome, p.colore, { dim, maxW: c.w - spazio - dim * 1.8 });
    const segreto = indice >= MURI_IN_CHIARO;
    ctx.testo(g, segreto ? '🤫' : String(a.puntiVisti), c.x + c.w - dim * 0.45, yNome, { dim: dim * 1.25, colore: '#ffd23f', allinea: 'right' });
  }

  function intestazione(g) {
    const m = muro();
    if (!m || fase === 'attesa' || fase === 'fine') return;
    ctx.barraTempo(g, fase === 'muro' ? m.dur - t : 0, m.dur, { x: 190, y: 34, w: 230 });
    ctx.testo(g, `Muro ${indice + 1}/${muri.length}`, W - 310, 48, { dim: 44 });
    ctx.testo(g, `${buco().nome.toUpperCase()}!`, W / 2, 38, { dim: 60, colore: m.tipo === 'oro' ? '#ffd23f' : '#fff', maxW: 900 });
    const tipo = TIPI[m.tipo];
    ctx.testo(g, `${tipo.emoji} ${tipo.riga}`, W / 2, 86, { dim: 28, colore: m.tipo === 'normale' ? '#e9ddff' : '#ffd23f' });
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita

  return {
    inizia() {
      nuovoMuro();
    },

    aggiorna(dt) {
      tVis += dt;
      if (banner && (banner.t += dt) > banner.durata) banner = null;
      const verso = muro() && muro().tipo === 'capovolto' && fase !== 'fine' ? 1 : 0;
      giro = verso > giro ? Math.min(verso, giro + dt * 2.5) : Math.max(verso, giro - dt * 2.5);
      for (const a of attori) if (a.tVisto >= 0) a.tVisto += dt;
      if (fase === 'attesa' || fase === 'fine') return;

      t += dt;
      const m = muro();
      if (fase === 'muro') {
        if (m.dopo && !cambiato && t >= m.cambia) {
          cambiato = true;
          sfx.zap();
          fx.lampo('#fff', 0.15);
          fx.testo(MURO.x, 640, '🔀 CAMBIO!', { colore: '#ffd23f', dim: 80 });
          ctx.invia('*', { cambio: 1 });
        }
        const manca = m.dur - t;
        if (manca <= prossimoTic && manca > 0) {
          sfx.tic();
          prossimoTic = manca - (0.07 + manca * 0.16); // sempre più fitto
        }
        if (manca <= 0) {
          fase = 'impatto';
          t = 0;
        }
      } else if (fase === 'impatto') {
        if (t >= ATTESA_RETE) giudica();
      } else if (t >= T_ESITO) {
        if (indice + 1 < muri.length) nuovoMuro();
        else termina();
      }
    },

    disegna(g) {
      teatro(g);
      muroGrande(g);
      for (const a of attori) riquadro(g, a);
      intestazione(g);
      if (fase === 'attesa') {
        ctx.testo(g, '🧵 Prova a trascinare mani e piedi!', W / 2, 640, { dim: 44, colore: '#ffd23f' });
      }
      if (banner) {
        const k = clamp(banner.t / 0.25, 0, 1);
        g.save();
        g.globalAlpha = clamp((banner.durata - banner.t) / 0.3, 0, 1);
        g.translate(W / 2, 625);
        g.scale(ease.outBack(k), ease.outBack(k));
        ctx.testo(g, banner.testo, 0, 0, { dim: 76, colore: '#ffd23f' });
        g.restore();
      }
    },

    input(id, d) {
      const a = perId.get(id);
      const p = a && d && leggiPosa(d.p);
      if (p) a.posa = p;
    },

    // Durante il 3-2-1 ci si può già sgranchire.
    inputPrima(id, d) {
      this.input(id, d);
    },

    // Unico cervello semplice e leggero (una sola difficoltà: niente livelli diversi).
    // Guarda il buco che si vede in quel momento, decide una volta sola e muove due arti alla volta.
    bot(id, dt) {
      if (fase !== 'muro') return;
      const cpu = ctx.cpu(id);
      const mem = cpu.mem;
      const chiave = indice * 2 + (cambiato ? 1 : 0);
      if (mem.chiave !== chiave) {
        mem.chiave = chiave;
        const tipo = muro().tipo;
        const errore = tipo === 'fantasma' ? 1.35 : tipo === 'capovolto' ? 1.5 : 1;
        const visto = tipo === 'capovolto' && cpu.prob(0.15) ? specchia(buco().p) : buco().p;
        mem.meta = visto.map((v) => v + cpu.gauss() * 5.5 * errore);
        if (cpu.prob(0.12)) {
          const k = cpu.intero(0, 3);
          const a = cpu.num(0, TAU);
          const r = cpu.num(12, 18) * errore;
          mem.meta[k * 2] += Math.cos(a) * r;
          mem.meta[k * 2 + 1] += Math.sin(a) * r;
        }
        mem.posa = [...perId.get(id).posa];
        mem.coppie = cpu.prob(0.5) ? [[0, 1], [2, 3]] : [[2, 3], [0, 1]];
        mem.attesa = cpu.num(0.7, 1.3);
        mem.mossa = null;
        mem.tInvio = 0;
      }
      if (mem.attesa > 0) {
        mem.attesa -= dt;
        return;
      }
      if (!mem.mossa) {
        const arti = mem.coppie.shift();
        if (!arti) return; // è in posa: aspetta il muro
        mem.mossa = { arti, da: [...mem.posa], t: 0, durata: cpu.num(0.5, 0.9) };
      }
      const mossa = mem.mossa;
      mossa.t += dt;
      mem.tInvio -= dt;
      const k = clamp(mossa.t / mossa.durata, 0, 1);
      if (mem.tInvio > 0 && k < 1) return;
      mem.tInvio = 0.1;
      const liscio = ease.inOutQuad(k);
      for (const arto of mossa.arti) {
        for (const i of [arto * 2, arto * 2 + 1]) mem.posa[i] = lerp(mossa.da[i], mem.meta[i], liscio);
      }
      if (k === 1) mem.mossa = null;
      this.input(id, { p: mem.posa });
    },
  };
}
