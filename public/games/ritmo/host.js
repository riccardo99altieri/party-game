// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).
// Maestro del Ritmo: sfida musicale Call & Response in 5 round al neon.
// Zero window, zero microfono, segretezza dei colori premuti durante l'esecuzione.

import { TAU, clamp } from '../../shared/util.js';
import {
  STRUMENTI, ROUNDS, FINESTRA_QUASI,
  BATTITI_CONTEGGIO, BATTITI_PONTE, DURATA_ESITO,
  generaProgramma, maxTocchiRound, valutaEsecuzione,
  punteggioClassifica, dettaglioClassifica,
} from './regole.js';

export default {
  id: 'ritmo',
  nome: 'Maestro del Ritmo',
  emoji: '🥁',
  colore: '#ec4899',
  descrizione: 'Ascolta e memorizza la frase musicale del Maestro sulla TV, poi suonala a tempo sui 4 tamburi del telefono!',
  comeSiGioca: [
    'Guarda e ascolta il Maestro sulla TV mentre suona una sequenza sui 4 strumenti colorati',
    'Al segnale "TOCCA A VOI!", ripeti la stessa sequenza e lo stesso ritmo sui 4 pad del tuo telefono!',
    'Nota giusta a tempo perfetto = +3 punti (+3 bonus Assolo Perfetto): 5 round con Gran Finale a punti ×1,5!',
  ],
  controllo: 'ritmo',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const seme = Math.floor(Math.random() * 1e9) || 2026;
  const programma = generaProgramma(seme);

  let t = 0;
  let roundIdx = 0;
  let fase = 'attesa'; // attesa | ascolta | ponte | suona | esito | fine
  let tFase = 0;
  let tZero = 0;
  let durataSuonaMs = 0;
  let finito = false;
  let noteRiprodotte = new Set();
  let ultimoBeatSuonato = -1;
  let ultimoBeatPonte = -1;
  let oraUltimaVista = null;
  let tempoUltimoVisto = 0;

  // Stato visivo dei 4 tamburi e del Maestro.
  const flashPad = [0, 0, 0, 0];
  let maestroSalto = 0;
  let maestroBacchetta = 0;
  let metronomoBeat = 0; // posizione corrente sulla barra-spartito (in beat)
  let coloreDissolvenza = 0; // 0 = colori visibili, 1 = sagome neutre '?'
  let esitoRound = new Map(); // id -> { puntiRound, esitiNote, perfetti, assolo, tocchiExtra }

  // Disposizione ad anfiteatro per 3..16 giocatori.
  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id,
    p,
    punti: 0,
    perfetti: 0,
    tocchi: [], // tocchi ricevuti nel round corrente { pad, t }
    hop: 0, // saltello neutro quando preme un pad
    notina: 0, // timer notina bianca neutra '♪'
    x: 0,
    y: 0,
    h: 150,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));

  // Calcola i posti ad anfiteatro sotto la barra-spartito.
  const file = n > 8 ? 2 : 1;
  const perFila = Math.ceil(n / file);
  gioc.forEach((q, i) => {
    const fila = Math.floor(i / perFila);
    const inFila = fila === file - 1 ? n - fila * perFila : perFila;
    const k = i - fila * perFila;
    const frac = inFila === 1 ? 0 : (k / (inFila - 1)) * 2 - 1;
    const largh = file === 1 ? Math.min(1560, inFila * 210) : Math.min(1680, inFila * 195);
    q.x = W / 2 + frac * (largh / 2);
    const arco = (frac * frac) * 28;
    q.y = file === 1 ? 1008 - arco : (fila === 0 ? 892 : 1032) - arco * 0.65;
    q.h = file === 1 ? (n <= 5 ? 168 : 148) : 118;
  });

  // Posizioni dei 4 grandi tamburi 2×2 ai lati del Maestro Direttore.
  const PAD_POS = [
    { x: 520, y: 290 },  // 0: alto-SX (Rosso Tamburo ▲)
    { x: 1400, y: 290 }, // 1: alto-DX (Giallo Tromba ●)
    { x: 520, y: 495 },  // 2: basso-SX (Verde Synth ■)
    { x: 1400, y: 495 }, // 3: basso-DX (Azzurro Campana ★)
  ];

  const fraseCorrente = () => programma[Math.min(roundIdx, programma.length - 1)];

  // Manda lo stato iniziale ai telefoni già in crea(ctx) senza MAI includere frase.note.
  for (const q of gioc) {
    ctx.vista(q.id, {
      fase: 'ascolta',
      round: 1,
      totRound: ROUNDS.length,
      bpm: programma[0].bpm,
      numNote: programma[0].note.length,
      bis: programma[0].bis,
      punti: 0,
    });
  }

  function avviaRound(idx) {
    roundIdx = idx;
    const frase = fraseCorrente();
    fase = 'ascolta';
    tFase = 0;
    noteRiprodotte = new Set();
    ultimoBeatSuonato = -1;
    ultimoBeatPonte = -1;
    coloreDissolvenza = 0;
    esitoRound = new Map();
    for (const q of gioc) q.tocchi = [];

    if (frase.bis) {
      fx.lampo('#fde047', 0.3);
      sfx.fanfara();
    } else {
      sfx.bip();
    }

    // MAI inviare frase.note al telefono!
    for (const q of gioc) {
      ctx.vista(q.id, {
        fase: 'ascolta',
        round: frase.numero,
        totRound: ROUNDS.length,
        bpm: frase.bpm,
        numNote: frase.note.length,
        bis: frase.bis,
        punti: q.punti,
      });
    }
  }

  function avviaPonte() {
    fase = 'ponte';
    tFase = 0;
    ultimoBeatPonte = -1;
    sfx.tic();
  }

  function avviaSuona() {
    const frase = fraseCorrente();
    fase = 'suona';
    tFase = 0;
    tZero = ctx.ora();
    durataSuonaMs = frase.durataBattutaBeats * frase.msBeat + FINESTRA_QUASI;
    ultimoBeatSuonato = -1;
    coloreDissolvenza = 1;
    sfx.via();

    for (const q of gioc) {
      ctx.vista(q.id, {
        fase: 'suona',
        round: frase.numero,
        totRound: ROUNDS.length,
        bpm: frase.bpm,
        numNote: frase.note.length,
        tZero,
        durataMs: Math.round(durataSuonaMs),
        bis: frase.bis,
        punti: q.punti,
      });
    }
  }

  function chiudiSuona() {
    const frase = fraseCorrente();
    fase = 'esito';
    tFase = 0;
    coloreDissolvenza = 0;

    let qualcunoAssolo = false;
    let qualcunoPunti = false;

    for (const q of gioc) {
      const es = valutaEsecuzione(frase, q.tocchi, tZero);
      esitoRound.set(q.id, es);
      q.punti += es.puntiRound;
      q.perfetti += es.perfetti;

      if (es.assolo) {
        qualcunoAssolo = true;
        fx.particelle(q.x, q.y - q.h * 0.7, {
          n: 18,
          colori: ['#fde047', '#f472b6', '#ffffff'],
          forma: 'stella',
          vel: 260,
          grav: 240,
          vita: 0.9,
          dim: 14,
        });
      } else if (es.puntiRound > 0) {
        qualcunoPunti = true;
      }

      const payload = {
        fase: 'esito',
        round: frase.numero,
        totRound: ROUNDS.length,
        bis: frase.bis,
        punti: q.punti,
        puntiRound: es.puntiRound,
        assolo: es.assolo,
        perfetti: es.perfetti,
        tocchiExtra: es.tocchiExtra,
      };
      ctx.vista(q.id, payload);
      ctx.invia(q.id, payload);
    }

    if (qualcunoAssolo) {
      sfx.fanfara();
      sfx.moneta();
    } else if (qualcunoPunti) {
      sfx.moneta();
    } else {
      sfx.fallimento();
    }
  }

  function termina() {
    finito = true;
    fase = 'fine';
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = punteggioClassifica(q.punti, q.perfetti);
      dettagli[q.id] = dettaglioClassifica(q.punti, q.perfetti);
    }
    sfx.fanfara();
    fx.coriandoli(120);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  function registraTocco(q, pad, tTap) {
    if (fase !== 'suona' || finito) return;
    if (!Number.isInteger(pad) || pad < 0 || pad >= STRUMENTI.length) return;
    const frase = fraseCorrente();
    if (q.tocchi.length >= maxTocchiRound(frase)) return;
    const ora = Number(tTap);
    if (!Number.isFinite(ora)) return;
    // Ignora tocchi palesemente fuori dall'intervallo del round.
    if (ora < tZero - 600 || ora > tZero + durataSuonaMs + 600) return;

    q.tocchi.push({ pad, t: ora });
    // Feedback visivo NEUTRO in TV (MAI il colore premuto!).
    q.hop = 0.24;
    q.notina = 0.52;
  }

  // -------------------------------------------------------------------------
  // Disegno del Palcoscenico Teatrale al Neon (1920×1080)

  function disegnaSfondoTeatro(g, bis) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, bis ? '#2a1242' : '#140826');
    grad.addColorStop(0.55, bis ? '#421759' : '#2e104d');
    grad.addColorStop(1, '#120521');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Fasci di riflettori animati dall'alto
    const raggi = bis
      ? ['#fde047', '#ec4899', '#38bdf8', '#fde047']
      : ['#ec4899', '#38bdf8', '#a855f7', '#eab308'];
    for (let i = 0; i < 4; i++) {
      const bx = 360 + i * 400;
      const sway = Math.sin(t * (bis ? 2.4 : 1.1) + i * 1.4) * (bis ? 260 : 170);
      g.save();
      g.globalAlpha = bis ? 0.14 : 0.09;
      g.fillStyle = raggi[i];
      g.beginPath();
      g.moveTo(bx - 26, 0);
      g.lineTo(bx + 26, 0);
      g.lineTo(bx + sway + 220, H);
      g.lineTo(bx + sway - 220, H);
      g.closePath();
      g.fill();
      g.restore();
    }

    // Pavimento lucido del palco
    const floor = g.createLinearGradient(0, 560, 0, H);
    floor.addColorStop(0, '#36135c');
    floor.addColorStop(0.28, '#1e0b36');
    floor.addColorStop(1, '#0d041a');
    g.fillStyle = floor;
    g.fillRect(0, 560, W, H - 560);

    // Strisce neon sul bordo del palco
    g.fillStyle = bis ? '#fde047' : '#ec4899';
    g.fillRect(0, 560, W, 5);
    g.fillStyle = 'rgba(236,72,153,0.22)';
    g.fillRect(0, 565, W, 16);

    // Luci di ribalta
    for (let x = 140; x <= W - 140; x += 140) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 6 + x * 0.02);
      g.globalAlpha = pulse;
      g.fillStyle = bis ? '#fde047' : '#fef08a';
      g.beginPath();
      g.arc(x, 578, 7, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;

    // Tendoni laterali di velluto
    const tendone = (lx, dir) => {
      const tg = g.createLinearGradient(lx, 0, lx + dir * 180, 0);
      tg.addColorStop(0, '#4c0519');
      tg.addColorStop(0.55, '#881337');
      tg.addColorStop(1, '#4c0519');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(lx, 0);
      g.lineTo(lx + dir * 165, 0);
      g.quadraticCurveTo(lx + dir * 110, 320, lx + dir * 155, 620);
      g.quadraticCurveTo(lx + dir * 105, 860, lx + dir * 140, H);
      g.lineTo(lx, H);
      g.closePath();
      g.fill();

      // Pieghe verticali
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.lineWidth = 4;
      for (let k = 1; k <= 3; k++) {
        g.beginPath();
        g.moveTo(lx + dir * k * 34, 0);
        g.quadraticCurveTo(lx + dir * (k * 34 - 18), 520, lx + dir * k * 30, H);
        g.stroke();
      }

      // Cordone dorato
      g.strokeStyle = '#facc15';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(lx, 440);
      g.quadraticCurveTo(lx + dir * 90, 480, lx + dir * 136, 440);
      g.stroke();
    };
    tendone(0, 1);
    tendone(W, -1);
  }

  function disegnaMaestro(g, cx, cy, bis) {
    const bounce = Math.abs(Math.sin(maestroBacchetta * Math.PI)) * 14 + maestroSalto * 18;
    const y = cy - bounce;

    // Piedistallo rotondo neon
    g.fillStyle = bis ? '#713f12' : '#4a1d96';
    g.strokeStyle = bis ? '#fde047' : '#e879f9';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(cx, cy + 128, 128, 28, 0, 0, TAU);
    g.fill();
    g.stroke();

    // Giacca da direttore (frac)
    g.fillStyle = '#1e1b4b';
    g.strokeStyle = '#c084fc';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(cx - 58, y - 6, 116, 124, 28);
    g.fill();
    g.stroke();

    // Camicia bianca e papillon
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.moveTo(cx - 26, y - 4);
    g.lineTo(cx + 26, y - 4);
    g.lineTo(cx, y + 72);
    g.closePath();
    g.fill();

    g.fillStyle = bis ? '#facc15' : '#ec4899';
    g.beginPath();
    g.moveTo(cx - 24, y + 8);
    g.lineTo(cx, y + 20);
    g.lineTo(cx - 24, y + 32);
    g.closePath();
    g.moveTo(cx + 24, y + 8);
    g.lineTo(cx, y + 20);
    g.lineTo(cx + 24, y + 32);
    g.closePath();
    g.fill();

    // Testa robotica amichevole
    g.fillStyle = '#e2e8f0';
    g.strokeStyle = '#312e81';
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(cx - 56, y - 110, 112, 98, 28);
    g.fill();
    g.stroke();

    // Visore neon con occhi espressivi
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.roundRect(cx - 42, y - 86, 84, 46, 14);
    g.fill();
    const eyeCol = bis ? '#fde047' : fase === 'suona' ? '#4ade80' : '#38bdf8';
    g.fillStyle = eyeCol;
    const eyeH = fase === 'ascolta' ? 14 : 18;
    g.beginPath();
    g.roundRect(cx - 28, y - 70, 18, eyeH, 8);
    g.roundRect(cx + 10, y - 70, 18, eyeH, 8);
    g.fill();

    // Cilindro del Maestro
    g.fillStyle = '#0f172a';
    g.strokeStyle = bis ? '#fde047' : '#ec4899';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(cx - 72, y - 122, 144, 18, 8);
    g.fill();
    g.stroke();
    g.beginPath();
    g.roundRect(cx - 46, y - 186, 92, 68, 12);
    g.fill();
    g.stroke();
    g.fillStyle = bis ? '#fde047' : '#ec4899';
    g.fillRect(cx - 44, y - 138, 88, 12);

    // Braccio destro e bacchetta luminosa a tempo
    const ang = -0.6 + Math.sin(maestroBacchetta * Math.PI) * 0.95;
    g.save();
    g.translate(cx + 58, y + 18);
    g.rotate(ang);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(54, -22);
    g.stroke();
    // Bacchetta luminosa
    g.strokeStyle = '#fef08a';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(54, -22);
    g.lineTo(132, -62);
    g.stroke();
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(134, -64, 10 + maestroSalto * 8, 0, TAU);
    g.fill();
    g.restore();

    ctx.testo(g, 'MAESTRO', cx, cy + 128, { dim: 22, colore: '#fef08a', bordo: 4 });
  }

  function disegnaPadPalco(g) {
    for (let i = 0; i < STRUMENTI.length; i++) {
      const s = STRUMENTI[i];
      const pos = PAD_POS[i];
      const f = flashPad[i];
      const respiro = fase === 'suona' ? Math.max(0, Math.sin(metronomoBeat * TAU)) * 0.04 : 0;
      const sc = 1 + f * 0.24 + respiro;
      const w = 236;
      const h = 152;

      g.save();
      g.translate(pos.x, pos.y);
      g.scale(sc, sc);

      // Alone neon quando il Maestro colpisce il tamburo
      if (f > 0.02) {
        g.globalAlpha = f * 0.7;
        g.strokeStyle = s.colore;
        g.lineWidth = 12;
        g.beginPath();
        g.roundRect(-w / 2 - (1 - f) * 38, -h / 2 - (1 - f) * 28, w + (1 - f) * 76, h + (1 - f) * 56, 36);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Corpo del grande pad
      g.fillStyle = f > 0.15 ? s.colore : '#1e1038';
      g.strokeStyle = f > 0.05 ? '#ffffff' : s.colore;
      g.lineWidth = f > 0.05 ? 9 : 6;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, 28);
      g.fill();
      g.stroke();

      // Riflesso superiore
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.beginPath();
      g.roundRect(-w / 2 + 12, -h / 2 + 10, w - 24, 34, 14);
      g.fill();

      // Simbolo geometrico (accessibilità daltonici) + Emoji + Nome
      ctx.testo(g, s.simbolo, -76, -14, { dim: 46, colore: f > 0.15 ? '#fff' : s.colore, bordo: 5 });
      ctx.testo(g, s.emoji, 14, -14, { dim: 64, bordo: 0 });
      ctx.testo(g, s.nome, 0, 44, { dim: 28, colore: '#fff', bordo: 5 });

      g.restore();
    }
  }

  function disegnaBarraSpartito(g, frase) {
    const bx = 260;
    const by = 640;
    const bw = W - 520;
    const bh = 104;
    const tot = frase.durataBattutaBeats;

    ctx.pannello(g, bx, by, bw, bh, {
      r: 52,
      colore: 'rgba(15,6,34,0.86)',
      bordo: frase.bis ? '#fde047' : '#a855f7',
      lw: 5,
    });

    const sx = bx + 86;
    const sw = bw - 172;
    const cy = by + bh / 2;

    // Linea centrale dello spartito
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(sx, cy);
    g.lineTo(sx + sw, cy);
    g.stroke();

    // Tacche dei battiti interi (quarti) e ottavi
    for (let b = 0; b <= tot; b += 0.5) {
      const px = sx + (b / tot) * sw;
      const intero = Number.isInteger(b);
      g.strokeStyle = intero ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.18)';
      g.lineWidth = intero ? 4 : 2;
      g.beginPath();
      g.moveTo(px, cy - (intero ? 26 : 12));
      g.lineTo(px, cy + (intero ? 26 : 12));
      g.stroke();
    }

    // Dischetti delle note della frase (nascosti durante ponte/suona!)
    for (let i = 0; i < frase.note.length; i++) {
      const nota = frase.note[i];
      const str = STRUMENTI[nota.pad];
      const px = sx + (nota.beat / tot) * sw;

      // In 'ascolta' la nota compare colorata quando la pallina-metronomo la suona
      const visibileAscolta = fase === 'ascolta' && noteRiprodotte.has(i);
      const mostraColore = visibileAscolta || fase === 'esito' || fase === 'fine';

      if (mostraColore) {
        g.fillStyle = str.colore;
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(px, cy, 32, 0, TAU);
        g.fill();
        g.stroke();
        ctx.testo(g, str.simbolo, px, cy + 1, { dim: 30, colore: '#fff', bordo: 4 });
      } else if (fase === 'ponte') {
        // Sfumatura progressiva dal colore alla sagoma grigia/bianca neutra '?'
        const aCol = clamp(1 - coloreDissolvenza, 0, 1);
        g.fillStyle = '#475569';
        g.strokeStyle = '#cbd5e1';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, cy, 29, 0, TAU);
        g.fill();
        g.stroke();
        if (aCol > 0.02) {
          g.save();
          g.globalAlpha = aCol;
          g.fillStyle = str.colore;
          g.strokeStyle = '#fff';
          g.lineWidth = 4;
          g.beginPath();
          g.arc(px, cy, 32, 0, TAU);
          g.fill();
          g.stroke();
          ctx.testo(g, str.simbolo, px, cy + 1, { dim: 30, colore: '#fff', bordo: 4 });
          g.restore();
        }
        if (coloreDissolvenza > 0.35) {
          g.save();
          g.globalAlpha = clamp((coloreDissolvenza - 0.35) / 0.65, 0, 1);
          ctx.testo(g, '?', px, cy + 2, { dim: 30, colore: '#f8fafc', bordo: 0 });
          g.restore();
        }
      } else if (fase === 'suona') {
        // Posizione ritmica visibile, ma colori nascosti
        g.fillStyle = '#475569';
        g.strokeStyle = '#cbd5e1';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, cy, 28, 0, TAU);
        g.fill();
        g.stroke();
        ctx.testo(g, '?', px, cy + 2, { dim: 30, colore: '#f8fafc', bordo: 0 });
      } else {
        // Segnaposto vuoto in attesa del Maestro
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.strokeStyle = 'rgba(255,255,255,0.3)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(px, cy, 14, 0, TAU);
        g.fill();
        g.stroke();
      }
    }

    // Pallina-metronomo rimbalzante
    if ((fase === 'ascolta' || fase === 'suona') && metronomoBeat >= 0 && metronomoBeat <= tot) {
      const mx = sx + (clamp(metronomoBeat, 0, tot) / tot) * sw;
      const frac = metronomoBeat - Math.floor(metronomoBeat);
      const arco = Math.sin(frac * Math.PI) * 34;
      const my = cy - 42 - arco;

      g.fillStyle = '#fef08a';
      g.strokeStyle = '#140826';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(mx, my, 16, 0, TAU);
      g.fill();
      g.stroke();
    }

    // Etichetta rapida a sinistra della barra
    const badge = fase === 'ascolta' ? '👂' : fase === 'ponte' ? '⏳' : fase === 'suona' ? '🥁' : '✨';
    ctx.testo(g, badge, bx + 44, cy + 2, { dim: 42, bordo: 0 });
  }

  function disegnaPlatea(g) {
    for (const q of gioc) {
      const es = fase === 'esito' ? esitoRound.get(q.id) : null;
      const hopY = q.hop > 0 ? Math.sin((q.hop / 0.24) * Math.PI) * 26 : 0;
      let pose = 'idle';
      let espr = null;

      if (es) {
        if (es.assolo) {
          pose = 'cheer';
          espr = 'felice';
        } else if (es.puntiRound > 0) {
          pose = 'cheer';
          espr = 'felice';
        } else {
          pose = 'hit';
          espr = 'stordito';
        }
      } else if (q.hop > 0) {
        pose = 'jump';
        espr = 'felice';
      }

      // Alone dorato attorno a chi ha fatto Assolo Perfetto!
      if (es && es.assolo) {
        g.save();
        g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 10);
        g.fillStyle = '#fde047';
        g.beginPath();
        g.ellipse(q.x, q.y - q.h * 0.45, q.h * 0.55, q.h * 0.62, 0, 0, TAU);
        g.fill();
        g.restore();
      }

      ctx.avatar(g, q.p.av, q.x, q.y - hopY, q.h, { pose, espr, t });

      // Notina BIANCA NEUTRA '♪' durante l'esecuzione (anti-copia in salotto!)
      if (fase === 'suona' && q.notina > 0) {
        const k = 1 - q.notina / 0.52;
        g.save();
        g.globalAlpha = clamp(1 - k, 0, 1);
        ctx.testo(g, '♪', q.x + 28, q.y - q.h - 10 - k * 42, { dim: 44, colore: '#ffffff', bordo: 4 });
        g.restore();
      }

      // Giudizio del round solo a battuta conclusa
      if (es) {
        const topY = q.y - q.h - 24;
        if (es.assolo) {
          ctx.testo(g, `🌟 +${es.puntiRound}`, q.x, topY, { dim: 32, colore: '#fde047' });
        } else if (es.puntiRound > 0) {
          ctx.testo(g, `+${es.puntiRound} pt`, q.x, topY, { dim: 28, colore: '#4ade80' });
        } else {
          ctx.testo(g, '💨 Stecca!', q.x, topY, { dim: 26, colore: '#fb7185' });
        }
      }

      // Nome e punteggio totale
      ctx.etichetta(g, `${q.p.nome} · ${q.punti}`, q.x, q.y + 18, q.p.colore, {
        dim: file === 1 ? 20 : 17,
        maxW: file === 1 ? 185 : 165,
      });
    }
  }

  function disegnaBannerAlto(g, frase) {
    // Pillola Round a sinistra
    ctx.pannello(g, 36, 22, 260, 72, { r: 36, bordo: frase.bis ? '#fde047' : 'rgba(255,255,255,0.28)' });
    ctx.testo(g, `Round ${frase.numero}/${ROUNDS.length}${frase.bis ? ' · ×1,5' : ''}`, 166, 58, {
      dim: 30,
      colore: frase.bis ? '#fde047' : '#fff',
    });

    // Pillola BPM a destra
    ctx.pannello(g, W - 266, 22, 230, 72, { r: 36, bordo: '#ec4899' });
    ctx.testo(g, `♪ ${frase.bpm} BPM`, W - 151, 58, { dim: 30, colore: '#fbcfe8' });

    // Titolo fase centrale
    let msg = 'Preparati…';
    let col = '#f8fafc';
    if (fase === 'ascolta') {
      const beat = tFase * 1000 / frase.msBeat;
      if (frase.bis && beat < 1.2) {
        msg = '🌟 ROUND 5: GRAN FINALE BIS! PUNTI ×1,5!';
        col = '#fde047';
      } else if (beat < BATTITI_CONTEGGIO) {
        msg = `👂 ASCOLTA IL MAESTRO! (${Math.max(1, Math.ceil(BATTITI_CONTEGGIO - beat))})`;
        col = '#fef08a';
      } else {
        msg = '👂 ASCOLTA IL MAESTRO!';
        col = '#fbcfe8';
      }
    } else if (fase === 'ponte') {
      msg = 'PRONTI… TOCCA A VOI!';
      col = '#fde047';
    } else if (fase === 'suona') {
      msg = '🥁 SUONA A TEMPO SUL TELEFONO!';
      col = '#4ade80';
    } else if (fase === 'esito') {
      msg = frase.bis ? '🎉 GRAN FINALE CONCLUSO!' : '✨ ESITO DEL ROUND!';
      col = '#fde047';
    }

    ctx.testo(g, msg, W / 2, 58, { dim: 42, colore: col, maxW: 1180 });
  }

  return {
    inizia() {
      avviaRound(0);
    },

    aggiorna(dt) {
      t += dt;
      tFase += dt;

      // Protezione pausa: se ctx.ora() salta in avanti rispetto a ctx.tempo, slitta tZero.
      const ora = ctx.ora();
      const saltoMs = oraUltimaVista == null ? 0 : ora - oraUltimaVista - (ctx.tempo - tempoUltimoVisto) * 1000;
      if (saltoMs > 250 && fase === 'suona') {
        tZero += saltoMs;
      }
      oraUltimaVista = ora;
      tempoUltimoVisto = ctx.tempo;

      for (let i = 0; i < flashPad.length; i++) flashPad[i] = Math.max(0, flashPad[i] - dt * 3.8);
      maestroSalto = Math.max(0, maestroSalto - dt * 3.4);
      for (const q of gioc) {
        q.hop = Math.max(0, q.hop - dt);
        q.notina = Math.max(0, q.notina - dt);
      }

      if (finito || fase === 'attesa') return;

      const frase = fraseCorrente();
      const beatMs = frase.msBeat;

      if (fase === 'ascolta') {
        const beatTot = (tFase * 1000) / beatMs;
        maestroBacchetta = beatTot;
        metronomoBeat = beatTot - BATTITI_CONTEGGIO;

        if (beatTot < BATTITI_CONTEGGIO) {
          const bInt = Math.floor(beatTot);
          if (bInt > ultimoBeatPonte) {
            ultimoBeatPonte = bInt;
            sfx.tic();
          }
        } else {
          const bFrase = beatTot - BATTITI_CONTEGGIO;
          for (let i = 0; i < frase.note.length; i++) {
            if (!noteRiprodotte.has(i) && bFrase >= frase.note[i].beat) {
              noteRiprodotte.add(i);
              const pad = frase.note[i].pad;
              const str = STRUMENTI[pad];
              flashPad[pad] = 1;
              maestroSalto = 0.85;
              sfx.punto(str.nota);
              const pos = PAD_POS[pad];
              fx.particelle(pos.x, pos.y, {
                n: 12,
                colori: [str.colore, '#fff'],
                vel: 240,
                grav: 160,
                vita: 0.48,
                dim: 12,
              });
            }
          }
          if (bFrase >= frase.durataBattutaBeats) {
            avviaPonte();
          }
        }
      } else if (fase === 'ponte') {
        const beatPonte = (tFase * 1000) / beatMs;
        maestroBacchetta = beatPonte;
        coloreDissolvenza = clamp(beatPonte / 0.65, 0, 1);
        const bInt = Math.floor(beatPonte);
        if (bInt > ultimoBeatPonte && bInt < BATTITI_PONTE) {
          ultimoBeatPonte = bInt;
          sfx.tic();
        }
        if (beatPonte >= BATTITI_PONTE) {
          avviaSuona();
        }
      } else if (fase === 'suona') {
        const elapsedMs = ora - tZero;
        const beatNow = elapsedMs / beatMs;
        maestroBacchetta = Math.max(0, beatNow);
        metronomoBeat = beatNow;

        const bInt = Math.floor(beatNow);
        if (bInt >= 0 && bInt < frase.durataBattutaBeats && bInt > ultimoBeatSuonato) {
          ultimoBeatSuonato = bInt;
          sfx.tic();
        }

        if (elapsedMs >= durataSuonaMs) {
          chiudiSuona();
        }
      } else if (fase === 'esito') {
        if (tFase >= DURATA_ESITO) {
          if (roundIdx + 1 >= ROUNDS.length) termina();
          else avviaRound(roundIdx + 1);
        }
      }
    },

    disegna(g) {
      const frase = fraseCorrente();
      disegnaSfondoTeatro(g, frase.bis);
      disegnaBannerAlto(g, frase);
      disegnaPadPalco(g);
      disegnaMaestro(g, W / 2, 392, frase.bis);
      disegnaBarraSpartito(g, frase);
      disegnaPlatea(g);
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || d.p == null || d.t == null) return;
      registraTocco(q, Number(d.p), Number(d.t));
    },

    // BOT CPU: una sola difficoltà (cervello unico semplice e leggero, uguale per tutti i livelli).
    bot(id, dt) {
      const q = perId.get(id);
      if (!q || finito || fase !== 'suona') return;
      const cpu = ctx.cpu(id);
      const m = cpu.mem;

      if (m.roundPianificato !== roundIdx) {
        m.roundPianificato = roundIdx;
        m.coda = [];
        m.oraBotVista = ctx.ora();
        m.tempoBotVisto = ctx.tempo;
        const frase = fraseCorrente();
        for (let i = 0; i < frase.note.length; i++) {
          // 5% di salto nota per realismo umano.
          if (Math.random() < 0.05) continue;
          const nota = frase.note[i];
          const pGiusto = Math.max(0.75, 0.86 - i * 0.015);
          const pad = Math.random() < pGiusto
            ? nota.pad
            : (nota.pad + 1 + Math.floor(Math.random() * (STRUMENTI.length - 1))) % STRUMENTI.length;
          const tTap = tZero + nota.beat * frase.msBeat + cpu.gauss() * 110;
          m.coda.push({ pad, tTap });
        }
        m.coda.sort((a, b) => a.tTap - b.tTap);
      }

      const ora = ctx.ora();
      const saltoMs = m.oraBotVista == null ? 0 : ora - m.oraBotVista - (ctx.tempo - m.tempoBotVisto) * 1000;
      if (saltoMs > 250) {
        for (const item of m.coda) item.tTap += saltoMs;
      }
      m.oraBotVista = ora;
      m.tempoBotVisto = ctx.tempo;

      while (m.coda.length > 0 && m.coda[0].tTap <= ora) {
        const item = m.coda.shift();
        this.input(id, { p: item.pad, t: item.tTap });
      }
    },
  };
}
