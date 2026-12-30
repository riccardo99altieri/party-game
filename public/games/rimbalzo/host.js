// Rimbalzo Rovente: pinball-dodgeball in un'arena ottagonale vista dall'alto, con sfere
// cometa che rimbalzano sulle 8 sponde al neon, contro-parate e la Maxi-Cometa d'Oro finale.
// Logica pura in regole.js.
//
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

import { TAU, clamp, rand, shade } from '../../shared/util.js';
import {
  DURATA,
  T_COMETA_ORO,
  APOTEMA,
  R_TORRETTA,
  R_GIOC,
  R_PARATA,
  T_SCOTTA,
  T_AVVISO_SCOTTA,
  T_FINESTRA_PARATA,
  dentroOttagono,
  raggioSfera,
  sferaDi,
  creaMondo,
  impostaJoystick,
  premiAzione,
  aggiornaMondo,
  calcolaRisultato,
} from './regole.js';

const SCALA = 37; // pixel per unità logica (ottagono largo 23 unità -> 851 px)
const CX = 960;
const CY = 625;
const QUOTA = 20; // le sfere volano all'altezza del petto
const LUNGA_SCIA = 10;
const SEGRETO = 10; // ultimi secondi: classifica nascosta
const R_VERTICI = APOTEMA / Math.cos(Math.PI / 8);

// CPU: tempo di reazione umano a un tiro e quanto spesso tentano la parata.
const REAZIONE_BOT = 0.22;
const PROB_PARATA_BOT = 0.45;

export default {
  id: 'rimbalzo',
  nome: 'Rimbalzo Rovente',
  emoji: '☄️',
  colore: '#8b5cf6',
  descrizione: 'Scaglia le sfere cometa di sponda contro gli amici o rispediscile al mittente con una Parata Turbo!',
  comeSiGioca: [
    'Raccogli una sfera spenta e premi ☄️ TIRA per scagliarla: rimbalza fino a 3 volte sulle pareti dell’ottagono!',
    'A mani vuote, premi 🛡️ PARATA proprio mentre una sfera nemica ti arriva addosso per rispedirla indietro a velocità turbo!',
    'Colpo diretto +2, di sponda o in parata +3, colpito -1: negli ultimi 15 secondi entra la Maxi-Cometa d’Oro che vale doppio!',
  ],
  controllo: 'parata',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const H_AV = n > 10 ? 70 : n > 6 ? 78 : 88;

  const mondo = creaMondo(
    ctx.giocatori.map((p) => p.id),
    Math.floor(Math.random() * 1e9),
  );
  // tutto quello che serve solo a disegnare
  const vis = new Map(ctx.giocatori.map((p, i) => [p.id, { p, i, felice: 0, colpito: 0 }]));
  const scie = new Map(); // id sfera -> ultime posizioni
  const lampi = new Array(8).fill(0); // sponde appena colpite
  const stelle = Array.from({ length: 70 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(1, 3.2), f: rand(0, TAU) }));

  let t = 0; // tempo visivo continuo
  let partito = false;
  let finito = false;

  const px = (x) => CX + x * SCALA;
  const py = (y) => CY + y * SCALA;
  const colore = (id) => vis.get(id)?.p.colore || '#fff';

  function mandaVista(q) {
    const s = sferaDi(mondo, q);
    ctx.vista(q.id, { fase: partito ? 'via' : 'pronti', punti: q.punti, inMano: !!s, oro: !!s?.oro });
  }
  for (const q of mondo.giocatori) mandaVista(q);

  function premi(id) {
    if (!partito || finito) return;
    const e = premiAzione(mondo, id);
    if (!e) return;
    if (e.tipo === 'tiro') {
      sfx.whoosh();
      scie.set(e.sfera.id, []);
      ctx.invia(id, { tirata: 1 });
      mandaVista(mondo.perId.get(id));
    } else {
      sfx.tic();
      ctx.invia(id, { parataUsata: 1 });
    }
  }

  function scritta(q, testo, col, dim = 44) {
    fx.testo(px(q.x) + rand(-14, 14), py(q.y) - H_AV - 6, testo, { colore: col, dim, vita: 0.9 });
  }

  function reagisci(e) {
    if (e.tipo === 'raccolta') {
      sfx.pop();
      ctx.invia(e.id, { raccolta: 1, oro: e.sfera.oro });
      mandaVista(mondo.perId.get(e.id));
    } else if (e.tipo === 'sponda') {
      lampi[e.k] = 0.25;
      sfx.pop();
      fx.particelle(px(e.x), py(e.y) - QUOTA, { n: 9, colori: ['#ffffff', '#c4b5fd', colore(e.sfera.proprietario)], vel: 260, grav: 120, vita: 0.4, dim: 9 });
    } else if (e.tipo === 'spenta') {
      fx.anello(px(e.sfera.x), py(e.sfera.y) - QUOTA, { max: 44, colore: '#bae6fd', lw: 4, vita: 0.3 });
    } else if (e.tipo === 'parata') {
      const q = mondo.perId.get(e.id);
      scie.set(e.sfera.id, []);
      sfx.zap();
      fx.anello(px(e.x), py(e.y) - QUOTA, { r: 20, max: 115, colore: '#38bdf8', vita: 0.35 });
      fx.scuoti(8);
      scritta(q, '⚡ PARATA TURBO!', '#7dd3fc', 40);
      ctx.invia(e.id, { parataOk: 1 });
    } else if (e.tipo === 'colpo') {
      const v = mondo.perId.get(e.vittima);
      const att = e.att ? mondo.perId.get(e.att) : null;
      vis.get(e.vittima).colpito = 0.6;
      if (e.oro) sfx.boom();
      else sfx.colpo(1);
      fx.scuoti(e.oro ? 14 : 7);
      fx.particelle(px(e.x), py(e.y) - QUOTA, {
        n: e.oro ? 34 : 16,
        colori: e.oro ? ['#fde047', '#f59e0b', '#ffffff'] : ['#ffffff', '#fb923c', colore(e.vittima)],
        vel: 380,
        grav: 420,
        vita: 0.55,
        forma: 'stella',
        dim: 15,
      });
      scritta(v, '-1', '#fda4af', 32);
      if (att) {
        vis.get(e.att).felice = 0.7;
        const testo = e.oro ? `🌟 +${e.punti}!` : e.parata ? `⚡ +${e.punti} PARATA!` : e.sponda ? `🎯 +${e.punti} SPONDA!` : `+${e.punti}`;
        scritta(att, testo, e.oro ? '#fde047' : e.speciale ? '#86efac' : '#ffffff', e.oro ? 56 : 44);
        ctx.invia(e.att, { segno: e.punti, speciale: e.speciale });
        mandaVista(att);
      }
      ctx.invia(e.vittima, { colpito: 1 });
      mandaVista(v);
    } else if (e.tipo === 'scotta') {
      const q = mondo.perId.get(e.id);
      vis.get(e.id).colpito = 0.6;
      sfx.colpo(1);
      fx.particelle(px(e.x), py(e.y) - QUOTA, { n: 20, colori: ['#ef4444', '#fb923c', '#fde047'], vel: 300, grav: 200, vita: 0.55, dim: 13 });
      scritta(q, '🔥 SCOTTA!', '#fb7185', 38);
      ctx.invia(e.id, { scottato: 1 });
      mandaVista(q);
    } else if (e.tipo === 'oro') {
      sfx.segnale();
      fx.lampo('#fde047', 0.3);
      fx.scuoti(14);
      fx.anello(CX, CY, { max: 260, colore: '#fde047', lw: 14, vita: 0.6 });
      fx.testo(W / 2, H * 0.42, '🌟 MAXI-COMETA D’ORO! PUNTI DOPPI!', { dim: 68, colore: '#fde047', vita: 2 });
    }
  }

  function termina() {
    if (finito) return;
    finito = true;
    sfx.fanfara();
    fx.coriandoli(130);
    const r = calcolaRisultato(mondo.giocatori);
    ctx.fine({ gruppi: r.gruppi, dettagli: r.dettagli });
  }

  // ---------------------------------------------------------------------------
  // CPU: un cervello solo, che guarda quello che si vede sulla TV.

  // Direzione verso un punto, girando attorno alla torretta se sta in mezzo.
  function verso(q, x, y) {
    let dx = x - q.x;
    let dy = y - q.y;
    const l2 = dx * dx + dy * dy;
    if (l2 < 0.04) return [0, 0];
    const k = -(q.x * dx + q.y * dy) / l2;
    if (k > 0 && k < 1 && Math.hypot(q.x + dx * k, q.y + dy * k) < R_TORRETTA + R_GIOC + 0.2) {
      const giro = q.x * y - q.y * x >= 0 ? 1 : -1;
      dx = -q.y * giro;
      dy = q.x * giro;
    }
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }

  // Tra due avversari a caso non immuni, il più vicino.
  function scegliBersaglio(q, cpu) {
    const altri = mondo.giocatori.filter((o) => o !== q);
    const liberi = altri.filter((o) => o.immuni <= 0);
    const lista = liberi.length ? liberi : altri;
    if (!lista.length) return null;
    const a = cpu.scegli(lista);
    const b = cpu.scegli(lista);
    return Math.hypot(a.x - q.x, a.y - q.y) <= Math.hypot(b.x - q.x, b.y - q.y) ? a : b;
  }

  function pensaBot(q, dt) {
    if (q.stordito > 0) return;
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;

    if (q.sferaId !== null) {
      if (!m.tiro) {
        // a volte storce la mira: escono anche i tiri di sponda
        const storto = cpu.prob(0.35) ? cpu.num(-0.35, 0.35) : cpu.num(-0.15, 0.15);
        m.tiro = { bersaglio: scegliBersaglio(q, cpu), t: cpu.num(0.35, 0.95), storto };
      }
      const b = m.tiro.bersaglio;
      const addosso = mondo.giocatori.find((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 3);
      if (addosso && m.tiro.t > 0.25) {
        // prima si smarca da chi ha troppo vicino
        impostaJoystick(q, ...verso(q, 2 * q.x - addosso.x, 2 * q.y - addosso.y));
      } else if (b) {
        // mira quasi da fermo
        const a = Math.atan2(b.y - q.y, b.x - q.x) + m.tiro.storto;
        impostaJoystick(q, Math.cos(a) * 0.25, Math.sin(a) * 0.25);
      }
      m.tiro.t -= dt;
      if (m.tiro.t <= 0) {
        m.tiro = null;
        premi(q.id);
      }
      return;
    }
    m.tiro = null;

    // tiri nemici: li nota quando partono, reagisce dopo un attimo
    m.viste ??= new Map();
    let minaccia = null;
    let vicina = 3.2;
    for (const s of mondo.sfere) {
      if (s.stato !== 'attiva' || s.proprietario === q.id) continue;
      let v = m.viste.get(s.id);
      if (!v || v.lancio !== s.lancio) {
        v = { lancio: s.lancio, t: mondo.t, scelta: null };
        m.viste.set(s.id, v);
      }
      if (mondo.t - v.t < REAZIONE_BOT) continue;
      const dx = q.x - s.x;
      const dy = q.y - s.y;
      const d = Math.hypot(dx, dy);
      const vel = Math.hypot(s.vx, s.vy) || 1;
      const avanti = (dx * s.vx + dy * s.vy) / vel;
      const lato = Math.abs(dx * s.vy - dy * s.vx) / vel;
      if (d < vicina && avanti > 0 && lato < 1.8) {
        vicina = d;
        minaccia = { s, v, d };
      }
    }

    if (minaccia && q.immuni <= 0) {
      const { s, v, d } = minaccia;
      if (!v.scelta) v.scelta = q.ricaricaParata <= 0 && cpu.prob(PROB_PARATA_BOT) ? 'para' : 'scarta';
      if (v.scelta === 'para') {
        impostaJoystick(q, 0, 0); // fermo: la palla torna al mittente
        if (d <= 2.1) premi(q.id);
      } else {
        const vel = Math.hypot(s.vx, s.vy) || 1;
        let nx = -s.vy / vel;
        let ny = s.vx / vel;
        if ((q.x - s.x) * nx + (q.y - s.y) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        if (!dentroOttagono(q.x + nx * 1.5, q.y + ny * 1.5, R_GIOC)) {
          nx = -nx;
          ny = -ny;
        }
        impostaJoystick(q, nx, ny);
      }
      return;
    }

    let meta = null;
    let min = Infinity;
    for (const s of mondo.sfere) {
      if (s.stato !== 'libera') continue;
      const d = Math.hypot(s.x - q.x, s.y - q.y);
      if (d >= min) continue;
      // se un altro a mani vuote è chiaramente più vicino, lascia perdere
      const battuto = mondo.giocatori.some(
        (o) => o !== q && o.sferaId === null && o.stordito <= 0 && Math.hypot(s.x - o.x, s.y - o.y) < d - 0.4,
      );
      if (!battuto) {
        min = d;
        meta = s;
      }
    }
    if (meta) {
      impostaJoystick(q, ...verso(q, meta.x, meta.y));
    } else {
      // nessuna sfera alla portata: gira largo, ognuno nel suo spicchio
      m.giro ??= cpu.prob(0.5) ? 0.25 : -0.25;
      const a = -Math.PI / 2 + (vis.get(q.id).i * TAU) / n + mondo.t * m.giro;
      impostaJoystick(q, ...verso(q, Math.cos(a) * 7.5, Math.sin(a) * 7.5));
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function ottagono(g, raggio) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      const x = CX + Math.cos(a) * raggio * SCALA;
      const y = CY + Math.sin(a) * raggio * SCALA;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  }

  function disegnaArena(g) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f0a26');
    bg.addColorStop(1, '#1e1348');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    for (const s of stelle) {
      g.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + s.f);
      g.fillStyle = '#e9d5ff';
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;

    const pavimento = g.createRadialGradient(CX, CY, 40, CX, CY, R_VERTICI * SCALA);
    pavimento.addColorStop(0, '#2e1f6b');
    pavimento.addColorStop(1, '#171040');
    ottagono(g, R_VERTICI);
    g.fillStyle = pavimento;
    g.fill();

    // linee da campo di dodgeball
    g.strokeStyle = 'rgba(167,139,250,0.22)';
    g.lineWidth = 4;
    for (const r of [R_VERTICI * 0.72, R_VERTICI * 0.4]) {
      ottagono(g, r);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(px(-APOTEMA), CY);
    g.lineTo(px(APOTEMA), CY);
    g.moveTo(CX, py(-APOTEMA));
    g.lineTo(CX, py(APOTEMA));
    g.stroke();
    g.beginPath();
    g.arc(CX, CY, 3.2 * SCALA, 0, TAU);
    g.stroke();

    // le 8 sponde: la parete k va dal vertice k-0,5 al vertice k+0,5
    g.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = ((k - 0.5) * TAU) / 8;
      const b = ((k + 0.5) * TAU) / 8;
      const r = R_VERTICI * SCALA + 6;
      const accesa = lampi[k] / 0.25;
      g.beginPath();
      g.moveTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r);
      g.lineTo(CX + Math.cos(b) * r, CY + Math.sin(b) * r);
      g.strokeStyle = accesa > 0 ? 'rgba(233,213,255,0.55)' : 'rgba(139,92,246,0.3)';
      g.lineWidth = accesa > 0 ? 24 + accesa * 14 : 22;
      g.stroke();
      g.strokeStyle = accesa > 0 ? '#ffffff' : '#a78bfa';
      g.lineWidth = accesa > 0 ? 12 : 8;
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      g.fillStyle = '#4c1d95';
      g.strokeStyle = '#ddd6fe';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(CX + Math.cos(a) * (R_VERTICI * SCALA + 6), CY + Math.sin(a) * (R_VERTICI * SCALA + 6), 11, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.lineCap = 'butt';
  }

  function disegnaTorretta(g) {
    const r = R_TORRETTA * SCALA;
    const inArrivo = partito && mondo.t >= T_COMETA_ORO - 2 && !mondo.oroLanciata;
    const polso = inArrivo ? 0.5 + 0.5 * Math.sin(t * 14) : 0;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(CX, CY + 12, r * 1.15, r * 0.8, 0, 0, TAU);
    g.fill();
    if (inArrivo) {
      const alone = g.createRadialGradient(CX, CY, r * 0.5, CX, CY, r * (2 + polso));
      alone.addColorStop(0, 'rgba(253,224,71,0.85)');
      alone.addColorStop(1, 'rgba(253,224,71,0)');
      g.fillStyle = alone;
      g.beginPath();
      g.arc(CX, CY, r * (2 + polso), 0, TAU);
      g.fill();
    }
    g.fillStyle = '#64748b';
    g.strokeStyle = '#1e293b';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(CX, CY, r, 0, TAU);
    g.fill();
    g.stroke();
    // cannoncino rotante
    g.save();
    g.translate(CX, CY - 6);
    g.rotate(t * (inArrivo ? 7 : 0.9));
    g.fillStyle = '#94a3b8';
    g.beginPath();
    g.roundRect(0, -10, r * 1.05, 20, 8);
    g.fill();
    g.stroke();
    g.restore();
    g.fillStyle = inArrivo ? '#fde047' : '#c4b5fd';
    g.beginPath();
    g.arc(CX, CY - 6, r * (0.42 + polso * 0.12), 0, TAU);
    g.fill();
    g.stroke();
  }

  function disegnaSfera(g, s, scotta = 0) {
    const x = px(s.x);
    const y = py(s.y) - QUOTA;
    const r = raggioSfera(s) * SCALA * 1.25;
    const accesa = s.stato !== 'libera';
    let tinta = accesa ? colore(s.proprietario) : s.oro ? '#fde68a' : '#7dd3fc';
    if (scotta > 0 && Math.sin(t * 24) > 0) tinta = '#ef4444';

    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(x, py(s.y) + 8, r * 0.85, r * 0.35, 0, 0, TAU);
    g.fill();

    const rAlone = r * (accesa ? 2.1 : 1.7) * (scotta > 0 ? 1 + 0.25 * Math.sin(t * 24) : 1);
    const alone = g.createRadialGradient(x, y, r * 0.3, x, y, rAlone);
    alone.addColorStop(0, s.oro ? 'rgba(253,224,71,0.85)' : accesa ? 'rgba(255,255,255,0.65)' : 'rgba(186,230,253,0.55)');
    alone.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = alone;
    g.beginPath();
    g.arc(x, y, rAlone, 0, TAU);
    g.fill();

    if (s.oro) {
      // corona di fiamme dorate
      g.fillStyle = '#f59e0b';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + t * 5;
        const punta = r * (1.55 + 0.25 * Math.sin(t * 17 + i * 2));
        g.beginPath();
        g.moveTo(x + Math.cos(a - 0.3) * r, y + Math.sin(a - 0.3) * r);
        g.lineTo(x + Math.cos(a) * punta, y + Math.sin(a) * punta);
        g.lineTo(x + Math.cos(a + 0.3) * r, y + Math.sin(a + 0.3) * r);
        g.fill();
      }
    }

    g.fillStyle = tinta;
    g.strokeStyle = s.oro ? '#b45309' : '#1b1030';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = s.oro ? '#fef9c3' : 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(x - r * 0.2, y - r * 0.22, r * 0.45, 0, TAU);
    g.fill();

    if (s.parata) {
      // fulmini azzurri della parata turbo
      g.strokeStyle = '#7dd3fc';
      g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + t * 11;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.lineTo(x + Math.cos(a + 0.35) * r * 1.6, y + Math.sin(a + 0.35) * r * 1.6);
        g.lineTo(x + Math.cos(a + 0.1) * r * 2.1, y + Math.sin(a + 0.1) * r * 2.1);
        g.stroke();
      }
    }

    if (scotta > 0) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 1.8 + i / 3) % 1;
        g.fillStyle = `rgba(203,213,225,${(1 - k) * 0.6})`;
        g.beginPath();
        g.arc(x + Math.sin(i * 4 + t * 6) * 8, y - r - k * 40, 6 + k * 10, 0, TAU);
        g.fill();
      }
    }
  }

  function disegnaScia(g, s) {
    const punti = scie.get(s.id);
    if (!punti || !punti.length) return;
    const r = raggioSfera(s) * SCALA * 1.15;
    g.fillStyle = s.proprietario ? colore(s.proprietario) : '#bae6fd';
    punti.forEach((p, i) => {
      const k = (i + 1) / (punti.length + 1);
      g.globalAlpha = k * 0.6;
      g.beginPath();
      g.arc(px(p.x), py(p.y) - QUOTA, r * k, 0, TAU);
      g.fill();
    });
    g.globalAlpha = 1;
  }

  function disegnaGiocatore(g, q) {
    const v = vis.get(q.id);
    const x = px(q.x);
    const y = py(q.y) + 12;
    const inMano = sferaDi(mondo, q);

    g.strokeStyle = v.p.colore;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x, y - 2, 27, 12, 0, 0, TAU);
    g.stroke();

    const male = q.stordito > 0 || v.colpito > 0;
    const corre = Math.hypot(q.vx, q.vy) > 0.8;
    const pose = male ? 'hit' : inMano ? 'point' : v.felice > 0 ? 'cheer' : corre ? 'run' : 'idle';
    g.save();
    if (q.immuni > 0 && Math.floor(t * 16) % 2 === 0) g.globalAlpha = 0.6;
    ctx.avatar(g, v.p.av, x, y, H_AV, {
      pose,
      t,
      dir: q.dirX >= 0 ? 1 : -1,
      look: [q.dirX * 0.7, q.dirY * 0.5],
      espr: male ? 'stordito' : undefined,
    });
    g.restore();

    if (inMano) disegnaSfera(g, inMano, inMano.tMano > T_SCOTTA - T_AVVISO_SCOTTA ? inMano.tMano : 0);

    if (q.tParata > 0) {
      const k = q.tParata / T_FINESTRA_PARATA;
      const r = R_PARATA * SCALA;
      g.save();
      g.globalAlpha = 0.35 + 0.65 * k;
      g.fillStyle = 'rgba(56,189,248,0.25)';
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(x, py(q.y) - QUOTA, r, 0, TAU);
      g.fill();
      g.stroke();
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, py(q.y) - QUOTA, r * 0.78, -2.6, -0.9);
      g.stroke();
      g.restore();
    }

    ctx.etichetta(g, v.p.nome, x, y + 16, v.p.colore, { dim: n > 8 ? 15 : 17, maxW: 112 });
  }

  function disegnaClassifica(g) {
    const righe = n > 8 ? 2 : 1;
    const bw = 1660;
    const bx = (W - bw) / 2;
    const by = righe === 2 ? 60 : 68;
    const bh = righe === 2 ? 84 : 68;
    ctx.pannello(g, bx, by, bw, bh, { r: 22, colore: 'rgba(25,12,60,0.85)' });

    if (partito && mondo.t >= DURATA - SEGRETO && !finito) {
      const polso = 1 + Math.sin(t * 10) * 0.025;
      g.save();
      g.translate(W / 2, by + bh / 2);
      g.scale(polso, polso);
      ctx.testo(g, '🤫 Finale rovente! Punteggi segreti!', 0, 0, { dim: 38, colore: '#fde047', bordo: 7 });
      g.restore();
      return;
    }

    const ordinati = [...mondo.giocatori].sort((a, b) => b.punti - a.punti || b.colpiSpeciali - a.colpiSpeciali);
    const perRiga = Math.ceil(n / righe);
    const cw = Math.min(280, (bw - 24) / perRiga);
    const x0 = W / 2 - (perRiga * cw) / 2;
    const ch = (bh - 12) / righe;
    ordinati.forEach((q, i) => {
      const v = vis.get(q.id);
      const x = x0 + (i % perRiga) * cw;
      const y = by + 6 + Math.floor(i / perRiga) * ch;
      g.fillStyle = shade(v.p.colore, -0.35);
      g.beginPath();
      g.roundRect(x + 4, y + 2, cw - 8, ch - 4, 14);
      g.fill();
      ctx.testa(g, v.p.av, x + 32, y + ch / 2, Math.min(20, ch * 0.4), { t });
      ctx.testo(g, `${q.punti}${i === 0 && q.punti > 0 ? ' 👑' : ''}`, x + cw * 0.6, y + ch / 2, { dim: righe === 2 ? 26 : 32, bordo: 6 });
    });
  }

  return {
    inizia() {
      partito = true;
      for (const q of mondo.giocatori) mandaVista(q);
    },

    aggiorna(dt) {
      t += dt;
      for (let k = 0; k < 8; k++) lampi[k] = Math.max(0, lampi[k] - dt);
      if (!partito || finito) return;

      for (const v of vis.values()) {
        v.felice = Math.max(0, v.felice - dt);
        v.colpito = Math.max(0, v.colpito - dt);
      }
      for (const e of aggiornaMondo(mondo, dt)) reagisci(e);

      // scie: si allungano in volo e si ritirano quando la sfera si ferma
      for (const s of mondo.sfere) {
        let punti = scie.get(s.id);
        if (!punti) scie.set(s.id, (punti = []));
        if (s.stato === 'attiva') punti.push({ x: s.x, y: s.y });
        if (punti.length > LUNGA_SCIA || (s.stato !== 'attiva' && punti.length)) punti.shift();
      }

      if (mondo.t >= DURATA) termina();
    },

    disegna(g) {
      disegnaArena(g);
      for (const s of mondo.sfere) if (s.stato === 'libera') disegnaSfera(g, s);

      // dall'alto verso il basso, torretta compresa
      const lista = [{ y: 0 }, ...mondo.giocatori.map((q) => ({ y: q.y, q }))].sort((a, b) => a.y - b.y);
      for (const o of lista) {
        if (o.q) disegnaGiocatore(g, o.q);
        else disegnaTorretta(g);
      }

      for (const s of mondo.sfere) {
        disegnaScia(g, s);
        if (s.stato === 'attiva') disegnaSfera(g, s);
      }

      ctx.barraTempo(g, clamp(DURATA - mondo.t, 0, DURATA), DURATA, { y: 22 });
      disegnaClassifica(g);
    },

    input(id, d) {
      const q = mondo.perId.get(id);
      if (!q || !d) return;
      if (Array.isArray(d.j)) impostaJoystick(q, d.j[0], d.j[1]);
      if (d.a) premi(id);
    },

    bot(id, dt) {
      if (!partito || finito) return;
      const q = mondo.perId.get(id);
      if (q) pensaBot(q, dt);
    },
  };
}
