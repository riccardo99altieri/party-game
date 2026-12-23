// Bottino Pesante: cortile del castello visto dall'alto con fontana-forziere centrale,
// 4 botole-cassaforte a rotazione, pile oscillanti sulla testa, peso che rallenta e
// spallate per far cadere il bottino altrui. Logica pura in regole.js.

import { TAU, clamp, rand, pick, shade } from '../../shared/util.js';
import {
  LARG,
  ALT,
  CENTRO_X,
  CENTRO_Y,
  R_FONTANA,
  DURATA,
  FEBBRE,
  CASSEFORTI,
  R_CASSA,
  R_TESORO,
  R_URTO_SCATTO,
  MAX_PEZZI,
  SOGLIA_RICCO,
  creaGiocatore,
  pesoPila,
  valorePila,
  velocitaPerPeso,
  partenze,
  statoCasseforti,
  generaTesoro,
  aggiornaTesoro,
  tesoroATerra,
  avviaSpallata,
  muoviGiocatore,
  risolviCollisioniCorpi,
  risolviUrtoSpallata,
  tentaRaccolta,
  tentaDeposito,
  calcolaRisultato,
} from './regole.js';

const SCALA = 38; // pixel per unità logica (44×22 -> 1672×836)
const X0 = (1920 - LARG * SCALA) / 2;
const Y0 = 200;
const PAROLE_COLPO = ['SBAM!', 'BUM!', 'ZAC!', 'CRASH!', 'PRESO!'];
const PAROLE_INCIAMPO = ['OPPS!', 'PLOF!', 'OPLA!'];

export default {
  id: 'bottino',
  nome: 'Bottino Pesante',
  emoji: '💰',
  colore: '#d97706',
  descrizione: 'Accumula tesori, deposita nelle casseforti aperte e placa gli avidi!',
  comeSiGioca: [
    'Raccogli monete 🪙, lingotti 🥇 e diamanti 💎 dalla fontana centrale',
    'I tesori si impilano sulla testa e ti RALLENTANO: portali in una botola-cassaforte APERTA (verde) per metterli al sicuro!',
    `Premi 💥 SPALLATA per far cadere metà bottino a chi urti (ma se vai a vuoto inciampi!)`,
    `Negli ultimi ${FEBBRE} s parte la Febbre del Diamante e la classifica diventa segreta!`,
  ],
  controllo: 'spallata',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const H_AV = n > 10 ? 74 : n > 6 ? 84 : 92;

  let t = 0; // tempo visivo continuo
  let partito = false;
  let finito = false;
  let febbreAnnunciata = false;
  let ultimoCiclo = 0;
  let tProssimaOndata = 2.6;
  let polsoFontana = 0; // 0..1 preavviso eruzione
  let tesori = [];
  let scie = []; // scie luminose delle spallate

  // Mattonelle decorative del cortile (pre-generate una volta sola)
  const pietre = [];
  for (let i = 0; i < 42; i++) {
    pietre.push({
      x: rand(1.2, LARG - 1.2),
      y: rand(1.2, ALT - 1.2),
      w: rand(0.9, 1.8),
      h: rand(0.55, 1.1),
      a: rand(0.04, 0.1),
    });
  }

  const posti = partenze(n);
  const gioc = ctx.giocatori.map((p, i) => ({
    ...creaGiocatore(p.id, posti[i].x, posti[i].y),
    p,
    i,
    colpoVis: 0,
    feliceVis: 0,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));

  const px = (x) => X0 + x * SCALA;
  const py = (y) => Y0 + y * SCALA;
  const tempo = () => (partito ? ctx.tempo : 0);

  function mandaVista(q) {
    const inSpalla = valorePila(q);
    ctx.vista(q.id, {
      fase: partito ? 'via' : 'pronti',
      cassa: q.cassaforte,
      spalla: inSpalla,
      pezzi: q.pila.length,
    });
  }
  for (const q of gioc) mandaVista(q);

  function scegliTipoTesoro(inFebbre) {
    const r = Math.random();
    if (inFebbre) {
      if (r < 0.42) return 'diamante';
      if (r < 0.85) return 'lingotto';
      return 'moneta';
    }
    if (r < 0.16) return 'diamante';
    if (r < 0.48) return 'lingotto';
    return 'moneta';
  }

  function eruttaOndata(quanti, inFebbre = false) {
    const cap = Math.round(18 + n * 1.5 + (inFebbre ? 10 : 0));
    const spazio = Math.max(0, cap - tesori.length);
    const daCreare = Math.min(quanti, spazio);
    if (daCreare <= 0) return;

    const baseAng = rand(0, TAU);
    for (let i = 0; i < daCreare; i++) {
      const tipo = scegliTipoTesoro(inFebbre);
      const ang = baseAng + (i / daCreare) * TAU + rand(-0.28, 0.28);
      const dist = rand(3.5, Math.min(LARG * 0.42, 16.5));
      tesori.push(generaTesoro(tipo, ang, dist));
    }
    sfx.pop();
    fx.anello(px(CENTRO_X), py(CENTRO_Y), {
      max: R_FONTANA * SCALA * 2.1,
      colore: inFebbre ? '#38bdf8' : '#ffd23f',
      lw: 10,
      vita: 0.45,
    });
    fx.particelle(px(CENTRO_X), py(CENTRO_Y) - 24, {
      n: inFebbre ? 26 : 12,
      colori: inFebbre ? ['#22d3ee', '#e0f2fe', '#facc15'] : ['#fde047', '#f59e0b', '#ffffff'],
      vel: 340,
      grav: 420,
      vita: 0.55,
      forma: 'stella',
      dim: 13,
    });
  }

  function lanciaSpallata(q) {
    if (!partito || finito || !q) return;
    if (!avviaSpallata(q, q.jx, q.jy)) return;
    sfx.whoosh();
    ctx.invia(q.id, { spallata: 1 });
  }

  function termina() {
    if (finito) return;
    finito = true;
    sfx.fanfara();
    fx.coriandoli(130);
    const res = calcolaRisultato(gioc);
    ctx.fine({ gruppi: res.gruppi, dettagli: res.dettagli });
  }

  // ---------------------------------------------------------------------------
  // Disegno pezzi, fontana, casseforti e pile oscillanti

  function disegnaGemma(g, tipo, x, y, scala = 1, rot = 0) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(scala, scala);
    g.lineJoin = 'round';
    if (tipo === 'moneta') {
      g.beginPath();
      g.ellipse(0, 0, 15, 11, 0, 0, TAU);
      g.fillStyle = '#d97706';
      g.fill();
      g.lineWidth = 3.2;
      g.strokeStyle = '#451a03';
      g.stroke();
      g.beginPath();
      g.ellipse(0, -1.5, 10.5, 7, 0, 0, TAU);
      g.fillStyle = '#fbbf24';
      g.fill();
      g.beginPath();
      g.ellipse(-3, -3, 4.5, 2.2, -0.35, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.fill();
    } else if (tipo === 'lingotto') {
      g.beginPath();
      g.moveTo(-18, 9);
      g.lineTo(-12, -8);
      g.lineTo(12, -8);
      g.lineTo(18, 9);
      g.closePath();
      const gr = g.createLinearGradient(0, -9, 0, 9);
      gr.addColorStop(0, '#fef08a');
      gr.addColorStop(0.55, '#f59e0b');
      gr.addColorStop(1, '#b45309');
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = 3.4;
      g.strokeStyle = '#451a03';
      g.stroke();
      g.beginPath();
      g.moveTo(-10, -5);
      g.lineTo(10, -5);
      g.lineTo(7, -1);
      g.lineTo(-7, -1);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fill();
    } else {
      // diamante gigante
      g.beginPath();
      g.moveTo(0, -17);
      g.lineTo(16, -4);
      g.lineTo(11, 14);
      g.lineTo(-11, 14);
      g.lineTo(-16, -4);
      g.closePath();
      const gr = g.createLinearGradient(-12, -16, 12, 14);
      gr.addColorStop(0, '#cffafe');
      gr.addColorStop(0.45, '#22d3ee');
      gr.addColorStop(1, '#0284c7');
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = 3.4;
      g.strokeStyle = '#083344';
      g.stroke();
      // sfaccettature
      g.beginPath();
      g.moveTo(-7, -6);
      g.lineTo(0, -14);
      g.lineTo(7, -6);
      g.lineTo(0, 8);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fill();
    }
    g.restore();
  }

  function disegnaCassaforte(g, idx, statoC) {
    const c = CASSEFORTI[idx];
    const sx = px(c.x);
    const sy = py(c.y);
    const R = R_CASSA * SCALA;
    const aperta = statoC.aperte.includes(idx);
    const prossima = statoC.prossime.includes(idx);
    const avviso = statoC.avviso;

    g.save();
    if (aperta) {
      const staChiudendo = avviso > 0;
      const lamp = staChiudendo && Math.sin(t * 20) > 0;
      // Alone luminoso ben visibile con la visione periferica
      const alone = g.createRadialGradient(sx, sy, R * 0.4, sx, sy, R * 1.65);
      if (lamp) {
        alone.addColorStop(0, 'rgba(250,204,21,0.7)');
        alone.addColorStop(1, 'rgba(250,204,21,0)');
      } else {
        alone.addColorStop(0, 'rgba(34,197,94,0.7)');
        alone.addColorStop(1, 'rgba(34,197,94,0)');
      }
      g.fillStyle = alone;
      g.beginPath();
      g.arc(sx, sy, R * 1.65, 0, TAU);
      g.fill();

      // Anello esterno pulsante
      const puls = 1 + Math.sin(t * 8) * 0.05;
      g.strokeStyle = lamp ? '#fde047' : '#4ade80';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(sx, sy, R * puls, 0, TAU);
      g.stroke();

      // Voragine piena d'oro
      const pozzo = g.createRadialGradient(sx, sy, 8, sx, sy, R * 0.88);
      pozzo.addColorStop(0, '#fef08a');
      pozzo.addColorStop(0.55, '#d97706');
      pozzo.addColorStop(1, '#451a03');
      g.fillStyle = pozzo;
      g.beginPath();
      g.arc(sx, sy, R * 0.88, 0, TAU);
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = '#1b1030';
      g.stroke();

      // Scintille/monete dentro la botola
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + t * 0.8;
        disegnaGemma(g, i % 3 === 0 ? 'diamante' : i % 2 === 0 ? 'lingotto' : 'moneta', sx + Math.cos(a) * R * 0.44, sy + Math.sin(a) * R * 0.36, 0.72, a * 0.2);
      }

      // Sportelli laterali spalancati
      g.fillStyle = '#64748b';
      g.strokeStyle = '#1e293b';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(sx - R - 18, sy - R * 0.5, 22, R, 8);
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(sx + R - 4, sy - R * 0.5, 22, R, 8);
      g.fill();
      g.stroke();

      // Etichetta ad alto contrasto (sotto la botola così non copre le pile sopra la testa!)
      const dy = Math.sin(t * 7) * 4;
      ctx.testo(g, staChiudendo ? '⚠ CHIUDE!' : '⬇ DEPOSITA QUI!', sx, sy + R + 26 + dy, {
        dim: 23,
        colore: lamp ? '#fde047' : '#86efac',
        bordo: 6,
      });
    } else {
      // Sportello metallico chiuso
      g.fillStyle = '#334155';
      g.beginPath();
      g.arc(sx, sy, R * 0.9, 0, TAU);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = '#1e293b';
      g.stroke();

      // Crociatura in ferro
      g.strokeStyle = '#475569';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(sx - R * 0.78, sy);
      g.lineTo(sx + R * 0.78, sy);
      g.moveTo(sx, sy - R * 0.78);
      g.lineTo(sx, sy + R * 0.78);
      g.stroke();

      // Bulloni
      g.fillStyle = '#94a3b8';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        g.beginPath();
        g.arc(sx + Math.cos(a) * R * 0.72, sy + Math.sin(a) * R * 0.72, 4.5, 0, TAU);
        g.fill();
      }
      ctx.testo(g, '🔒', sx, sy + 2, { dim: 42, bordo: 0 });

      // Preapertura: anello giallo tratteggiato pulsante
      if (prossima && avviso > 0) {
        g.save();
        g.setLineDash([16, 12]);
        g.lineDashOffset = -t * 70;
        g.strokeStyle = `rgba(250,204,21,${0.55 + Math.sin(t * 16) * 0.35})`;
        g.lineWidth = 7;
        g.beginPath();
        g.arc(sx, sy, R * (1.06 + Math.sin(t * 12) * 0.04), 0, TAU);
        g.stroke();
        g.restore();
        ctx.testo(g, 'APRE TRA POCO', sx, sy + R + 26, { dim: 19, colore: '#fde047', bordo: 6 });
      }
    }
    g.restore();
  }

  function disegnaFrecceVersoAperte(g, statoC) {
    for (const idx of statoC.aperte) {
      const c = CASSEFORTI[idx];
      const dx = c.x - CENTRO_X;
      const dy = c.y - CENTRO_Y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      const ang = Math.atan2(uy, ux);
      const col = statoC.avviso > 0 && Math.sin(t * 20) > 0 ? '#fde047' : '#4ade80';
      for (let k = 0; k < 3; k++) {
        const dist = 4.2 + ((k * 3.0 + t * 4.0) % 9.0);
        const ax = px(CENTRO_X + ux * dist);
        const ay = py(CENTRO_Y + uy * dist);
        const alpha = 0.72 * (1 - Math.abs(dist - 8.5) / 5.5);
        g.save();
        g.translate(ax, ay);
        g.rotate(ang);
        g.globalAlpha = clamp(alpha, 0.14, 0.72);
        g.strokeStyle = col;
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(-14, -18);
        g.lineTo(10, 0);
        g.lineTo(-14, 18);
        g.stroke();
        g.restore();
      }
    }
  }

  function disegnaFontana(g, inFebbre) {
    const cx = px(CENTRO_X);
    const cy = py(CENTRO_Y);
    const R = R_FONTANA * SCALA;
    const sc = 1 + polsoFontana * 0.14 + (inFebbre ? Math.sin(t * 14) * 0.04 : 0);

    g.save();
    // Ombra a terra
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(cx, cy + 16, R * 1.12, R * 0.92, 0, 0, TAU);
    g.fill();

    g.translate(cx, cy);
    g.scale(sc, sc);

    // Vasca in pietra chiara
    g.fillStyle = '#cbd5e1';
    g.strokeStyle = '#334155';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();
    g.stroke();

    // Acqua/oro magico interno
    const bg = g.createRadialGradient(-10, -10, 8, 0, 0, R * 0.8);
    if (inFebbre) {
      bg.addColorStop(0, '#cffafe');
      bg.addColorStop(0.55, '#06b6d4');
      bg.addColorStop(1, '#1e3a8a');
    } else {
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(0.55, '#f59e0b');
      bg.addColorStop(1, '#78350f');
    }
    g.fillStyle = bg;
    g.beginPath();
    g.arc(0, 0, R * 0.78, 0, TAU);
    g.fill();

    // Forziere centrale dorato
    g.fillStyle = '#92400e';
    g.strokeStyle = '#291506';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-34, -22, 68, 44, 10);
    g.fill();
    g.stroke();
    // Coperchio semiaperto luminoso
    g.fillStyle = '#fbbf24';
    g.fillRect(-32, -5, 64, 9);
    g.fillStyle = inFebbre ? '#a5f3fc' : '#fef08a';
    g.beginPath();
    g.roundRect(-24, -18, 48, 12, 5);
    g.fill();
    // Serratura
    g.fillStyle = '#fde047';
    g.strokeStyle = '#451a03';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(-8, -8, 16, 18, 4);
    g.fill();
    g.stroke();

    // Corona di gemme sulla fontana
    disegnaGemma(g, inFebbre ? 'diamante' : 'lingotto', 0, -34 - polsoFontana * 8, 0.85, Math.sin(t * 4) * 0.15);
    g.restore();
  }

  function disegnaPila(g, q, x, y) {
    if (!q.pila.length) return;
    const vel = Math.hypot(q.vx, q.vy);
    const val = valorePila(q);
    const ricco = val >= SOGLIA_RICCO;
    const baseY = y - H_AV * 1.03;
    const passoH = q.pila.length > 6 ? 12 : 14;
    const freqOsc = 4.5 + vel * 0.55;
    const ampOsc = 1.6 + vel * 0.45;

    let curY = baseY;
    let curX = x;
    q.pila.forEach((p, idx) => {
      const f = idx / Math.max(1, q.pila.length);
      const sway = Math.sin(t * freqOsc + q.i * 1.3 - idx * 0.45) * ampOsc * (0.25 + f * 1.15);
      const lean = -q.vx * 0.55 * (idx + 1) * 0.35;
      curX = x + sway + lean;
      const sc = p.tipo === 'diamante' ? 0.92 : p.tipo === 'lingotto' ? 0.86 : 0.8;
      disegnaGemma(g, p.tipo, curX, curY, sc, (sway + lean) * 0.012);
      curY -= passoH;
    });

    // Etichetta valore sopra la torre (molto leggibile dalla TV)
    const tagCol = ricco ? '#fde047' : '#ffffff';
    ctx.testo(g, `${val}`, curX, curY - 12, { dim: ricco ? 26 : 21, colore: tagCol, bordo: 5 });
  }

  // ---------------------------------------------------------------------------
  // CPU tattiche (si ripianifica ogni 0.3-0.7 s, mai calcoli pesanti ogni frame)

  function direzioneAggiraFontana(qx, qy, gx, gy) {
    const dx = gx - qx;
    const dy = gy - qy;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return [0, 0];
    const ux = dx / d;
    const uy = dy / d;
    const fx = CENTRO_X - qx;
    const fy = CENTRO_Y - qy;
    const proj = clamp(fx * ux + fy * uy, 0, d);
    const pxMin = qx + ux * proj;
    const pyMin = qy + uy * proj;
    const dFont = Math.hypot(pxMin - CENTRO_X, pyMin - CENTRO_Y);
    if (dFont < R_FONTANA + 1.15) {
      // scegli il lato tangente più comodo
      const side = (CENTRO_X - qx) * uy - (CENTRO_Y - qy) * ux >= 0 ? 1 : -1;
      const tx = -uy * side;
      const ty = ux * side;
      const bx = ux * 0.45 + tx * 0.9;
      const by = uy * 0.45 + ty * 0.9;
      const bm = Math.hypot(bx, by) || 1;
      return [bx / bm, by / bm];
    }
    return [ux, uy];
  }

  function cassaPiuVicina(qx, qy, listaIdx) {
    let best = listaIdx[0];
    let bd = Infinity;
    for (const idx of listaIdx) {
      const c = CASSEFORTI[idx];
      const d = Math.hypot(c.x - qx, c.y - qy);
      if (d < bd) {
        bd = d;
        best = idx;
      }
    }
    return { idx: best, cassa: CASSEFORTI[best], dist: bd };
  }

  function pensaBot(q, dt) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    if (m.init == null) {
      m.init = true;
      // Soglia di avidità personale coerente col livello e col carattere
      if (cpu.livello === 0) {
        // Facile: o troppo timido (1-2 pt) o troppo avido (12-16 pt)
        m.avido = cpu.tratti.prudenza > 0.5 ? cpu.num(1, 2.2) : cpu.num(12, 16);
      } else if (cpu.livello === 1) {
        // Normale: 4-7 pt
        m.avido = 4 + (1 - cpu.tratti.prudenza) * 2.2 + cpu.tratti.aggressivita * 0.8;
      } else {
        // Difficile: gestisce il rischio in base a prudenza/aggressività
        m.avido = 6 + (1 - cpu.tratti.prudenza) * 3.5;
      }
      m.tPian = cpu.reazione(0.7);
      m.meta = [CENTRO_X, CENTRO_Y + 5];
      m.spalla = false;
      m.angSpalla = 0;
    }

    m.tPian -= dt;
    if (m.tPian <= 0) {
      m.tPian = cpu.per(0.68, 0.48, 0.3) * cpu.num(0.85, 1.15);
      m.spalla = false;

      const tNow = tempo();
      const mancante = DURATA - tNow;
      const statoC = statoCasseforti(tNow, n);
      const inSpalla = valorePila(q);
      const peso = pesoPila(q);
      const vel = velocitaPerPeso(peso);
      const cassaAperta = cassaPiuVicina(q.x, q.y, statoC.aperte);
      const tempoVersoCassa = cassaAperta.dist / Math.max(1, vel);

      // Cerca l'avversario più goloso a portata di spallata
      let preda = null;
      let dp = Infinity;
      const raggioCaccia = cpu.per(3.2, 5.0, 7.6);
      for (const o of gioc) {
        if (o === q || o.immune > 0) continue;
        const valO = valorePila(o);
        if (valO < (cpu.livello === 0 ? 1 : 3)) continue;
        const d = Math.hypot(o.x - q.x, o.y - q.y);
        if (d < raggioCaccia && d < dp) {
          dp = d;
          preda = o;
        }
      }

      // 1) Decide se correre a depositare
      let vaiADepositare = false;
      if (q.pila.length > 0) {
        if (q.pila.length >= MAX_PEZZI) vaiADepositare = true;
        else if (cpu.livello === 2 && mancante <= 5.5) vaiADepositare = true;
        else if (cpu.livello === 1 && mancante <= 4.0) vaiADepositare = true;
        else if (inSpalla >= m.avido) vaiADepositare = true;
        else if (cpu.livello === 2 && statoC.avviso > 0 && inSpalla >= 4 && tempoVersoCassa + 0.5 < statoC.tempoAlCambio) {
          vaiADepositare = true; // incassa prima che chiuda!
        } else if (cpu.livello === 2 && cassaAperta.dist < 6.0 && inSpalla >= 3) {
          vaiADepositare = true; // di passaggio, incasso facile!
        }
      }

      // 2) Decide se cacciare un portavalori vicino
      const vuoleAttaccare =
        q.cd <= 0 &&
        q.inciampo <= 0 &&
        q.stordito <= 0 &&
        preda &&
        !vaiADepositare &&
        (cpu.livello === 2
          ? valorePila(preda) >= 4 || Math.hypot(preda.x - cassaAperta.cassa.x, preda.y - cassaAperta.cassa.y) < 8
          : cpu.livello === 1
            ? dp < 4.5 && cpu.prob(0.65)
            : cpu.prob(0.45));

      if (vuoleAttaccare) {
        const anticipo = cpu.per(0, 0.08, 0.16);
        const tx = preda.x + preda.vx * anticipo;
        const ty = preda.y + preda.vy * anticipo;
        m.meta = [tx, ty];
        if (dp < R_URTO_SCATTO + cpu.per(2.8, 1.9, 1.5)) {
          m.spalla = true;
          m.angSpalla = Math.atan2(ty - q.y, tx - q.x) + cpu.errore(cpu.per(0.48, 0.14, 0.04));
        }
      } else if (vaiADepositare) {
        // Difficile: se la botola aperta sta per chiudersi e non ci arriva in tempo, anticipa la prossima!
        if (cpu.livello === 2 && statoC.avviso > 0 && tempoVersoCassa > statoC.tempoAlCambio + 0.2) {
          const prox = cassaPiuVicina(q.x, q.y, statoC.prossime);
          m.meta = [prox.cassa.x, prox.cassa.y];
        } else {
          m.meta = [cassaAperta.cassa.x, cassaAperta.cassa.y];
        }
      } else if (cpu.livello === 2 && statoC.avviso > 0.35 && inSpalla >= 2 && tempoVersoCassa > statoC.tempoAlCambio) {
        // Pre-posizionamento sulla prossima botola
        const prox = cassaPiuVicina(q.x, q.y, statoC.prossime);
        m.meta = [prox.cassa.x, prox.cassa.y];
      } else {
        // 3) Cerca il miglior tesoro raccoglibile
        let bestTs = null;
        let bestScore = -Infinity;
        for (const ts of tesori) {
          if (ts.bloccoPer > 0 && ts.bloccoChi === q.id) continue;
          const d = Math.hypot(ts.tx - q.x, ts.ty - q.y);
          let sc;
          if (cpu.livello === 0) {
            sc = -d + cpu.errore(2.5); // si butta sul più vicino senza guardare il valore
          } else if (cpu.livello === 1) {
            sc = ts.valore / (d * 0.4 + 2.0) + cpu.errore(0.2);
          } else {
            // Difficile dà molto peso a diamanti e lingotti e premia tesori vicini alla cassa aperta
            const dC = Math.hypot(ts.tx - cassaAperta.cassa.x, ts.ty - cassaAperta.cassa.y);
            sc = (ts.valore * 1.4) / (d * 0.45 + 1.8) - dC * 0.03;
          }
          if (sc > bestScore) {
            bestScore = sc;
            bestTs = ts;
          }
        }
        if (bestTs) {
          m.meta = [bestTs.tx, bestTs.ty];
        } else {
          // Attesa nei pressi della fontana o della cassaforte
          const a = cpu.num(0, TAU);
          m.meta = [CENTRO_X + Math.cos(a) * 5, CENTRO_Y + Math.sin(a) * 5];
        }
      }

      // Il Facile tira anche qualche spallata a vuoto inciampando spesso!
      if (!m.spalla && cpu.livello === 0 && q.cd <= 0 && q.inciampo <= 0 && cpu.prob(0.14)) {
        m.spalla = true;
        m.angSpalla = cpu.num(0, TAU);
      }
    }

    // Movimento fluido verso la meta aggirando la fontana
    const dMeta = Math.hypot(m.meta[0] - q.x, m.meta[1] - q.y);
    let tx = 0;
    let ty = 0;
    if (dMeta > 0.35) {
      const [ux, uy] = direzioneAggiraFontana(q.x, q.y, m.meta[0], m.meta[1]);
      const forza = cpu.per(0.86, 0.96, 1.0);
      tx = ux * forza;
      ty = uy * forza;
    }
    const k = Math.min(1, dt * 10);
    q.jx += (tx - q.jx) * k;
    q.jy += (ty - q.jy) * k;

    if (m.spalla) {
      m.spalla = false;
      q.jx = Math.cos(m.angSpalla);
      q.jy = Math.sin(m.angSpalla);
      lanciaSpallata(q);
    }
  }

  // ---------------------------------------------------------------------------
  // Loop principale

  return {
    inizia() {
      partito = true;
      for (const q of gioc) mandaVista(q);
      // Prima ondata immediata così c'è subito bottino in giro!
      eruttaOndata(Math.min(18, 6 + n), false);
    },

    aggiorna(dt) {
      t += dt;
      if (!partito || finito) {
        // aggiorna animazioni minime (scie)
        for (const s of scie) s.vita -= dt;
        scie = scie.filter((s) => s.vita > 0);
        return;
      }

      const tNow = tempo();
      const inFebbre = tNow >= DURATA - FEBBRE;

      // Annuncio Febbre del Diamante
      if (inFebbre && !febbreAnnunciata) {
        febbreAnnunciata = true;
        sfx.ding();
        fx.lampo('#38bdf8', 0.25);
        fx.scuoti(8);
        fx.testo(W / 2, H * 0.46, '💎 FEBBRE DEL DIAMANTE!', { dim: 76, colore: '#7dd3fc', vita: 1.8 });
        eruttaOndata(Math.min(12, 6 + Math.floor(n * 0.5)), true);
        tProssimaOndata = 1.6;
      }

      // Cambio ciclo botole-cassaforte
      const statoC = statoCasseforti(tNow, n);
      if (statoC.ciclo !== ultimoCiclo) {
        ultimoCiclo = statoC.ciclo;
        sfx.click();
        for (const idx of statoC.aperte) {
          const c = CASSEFORTI[idx];
          fx.anello(px(c.x), py(c.y), { max: R_CASSA * SCALA * 1.65, colore: '#4ade80', lw: 10, vita: 0.5 });
        }
      }

      // Eruzioni periodiche della fontana
      tProssimaOndata -= dt;
      polsoFontana = tProssimaOndata < 0.65 ? clamp(1 - tProssimaOndata / 0.65, 0, 1) : 0;
      if (tProssimaOndata <= 0) {
        const base = inFebbre ? 1.8 : Math.max(2.3, 3.2 - n * 0.04);
        tProssimaOndata = base * rand(0.85, 1.15);
        const quanti = inFebbre ? Math.min(8, 4 + Math.floor(n / 4)) : Math.min(7, 3 + Math.floor(n / 4));
        eruttaOndata(quanti, inFebbre);
      }

      // Aggiorna tesori in volo / blocco
      for (const ts of tesori) aggiornaTesoro(ts, dt);

      // Movimento giocatori
      for (const q of gioc) {
        q.colpoVis = Math.max(0, q.colpoVis - dt);
        q.feliceVis = Math.max(0, q.feliceVis - dt);
        const primaScatto = q.scatto;
        const { inciampato } = muoviGiocatore(q, dt);
        if (primaScatto > 0) {
          scie.push({ x: px(q.x), y: py(q.y) - H_AV * 0.35, r: 22, colore: q.p.colore, vita: 0.22, max: 0.22 });
        }
        if (inciampato) {
          sfx.lancio();
          fx.testo(px(q.x), py(q.y) - H_AV - 16, pick(PAROLE_INCIAMPO), { colore: '#fda4af', dim: 34, vita: 0.65 });
          ctx.invia(q.id, { inciampo: 1 });
        }
      }

      // Separazione morbida tra corpi
      risolviCollisioniCorpi(gioc);

      // Urti delle spallate attive
      for (const q of gioc) {
        if (q.scatto <= 0) continue;
        const hits = risolviUrtoSpallata(q, gioc);
        for (const h of hits) {
          const v = h.vittima;
          v.colpoVis = 0.6;
          if (h.rubati.length > 0) {
            tesori.push(...h.rubati);
            const valRubato = h.rubati.reduce((s, x) => s + x.valore, 0);
            ctx.invia(v.id, { derubato: valRubato });
            ctx.invia(q.id, { colpito: valRubato });
            mandaVista(v);
            fx.testo(px(v.x) + rand(-24, 24), py(v.y) - H_AV - 36 + rand(-18, 12), `${pick(PAROLE_COLPO)} -${valRubato}!`, { colore: '#ffd23f', dim: 40, vita: 0.85 });
          } else {
            ctx.invia(v.id, { derubato: 0 });
            ctx.invia(q.id, { colpito: 0 });
            fx.testo(px(v.x) + rand(-24, 24), py(v.y) - H_AV - 32 + rand(-14, 12), pick(PAROLE_COLPO), { colore: '#fde68a', dim: 34, vita: 0.6 });
          }
          sfx.colpo(1);
          fx.scuoti(7);
          fx.particelle(px(v.x), py(v.y) - H_AV * 0.45, {
            n: 14,
            colori: ['#ffffff', '#fde047', '#22d3ee', v.p.colore],
            vel: 360,
            grav: 420,
            vita: 0.5,
            forma: 'stella',
            dim: 15,
          });
        }
      }

      // Raccolta tesori
      const rimasti = [];
      for (const ts of tesori) {
        let preso = false;
        if (tesoroATerra(ts)) {
          // Ordina candidati più vicini per equità
          const candidati = gioc
            .filter((q) => q.pila.length < MAX_PEZZI && q.stordito <= 0 && Math.hypot(q.x - ts.x, q.y - ts.y) <= R_TESORO)
            .sort((a, b) => Math.hypot(a.x - ts.x, a.y - ts.y) - Math.hypot(b.x - ts.x, b.y - ts.y));
          for (const q of candidati) {
            if (tentaRaccolta(q, ts)) {
              preso = true;
              sfx.moneta();
              mandaVista(q);
              fx.particelle(px(ts.x), py(ts.y) - 10, {
                n: ts.tipo === 'diamante' ? 12 : 6,
                colori: ts.tipo === 'diamante' ? ['#a5f3fc', '#22d3ee', '#fff'] : ts.tipo === 'lingotto' ? ['#fef08a', '#f59e0b'] : ['#fbbf24', '#fff'],
                vel: 190,
                grav: 260,
                vita: 0.35,
                dim: 9,
              });
              break;
            }
          }
        }
        if (!preso) rimasti.push(ts);
      }
      tesori = rimasti;

      // Deposito nelle casseforti APERTE
      for (const q of gioc) {
        const dep = tentaDeposito(q, statoC.aperte);
        if (!dep) continue;
        q.feliceVis = 0.7;
        sfx.moneta();
        if (dep.valore >= 8) sfx.ding();
        mandaVista(q);
        const c = CASSEFORTI[dep.cassaIdx];
        ctx.invia(q.id, { depositato: dep.valore });
        fx.anello(px(c.x), py(c.y), { max: R_CASSA * SCALA * 1.4, colore: '#fde047', lw: 10, vita: 0.42 });
        fx.particelle(px(c.x), py(c.y), {
          n: 18,
          colori: ['#fde047', '#4ade80', '#ffffff', q.p.colore],
          vel: 390,
          grav: 300,
          vita: 0.65,
          forma: 'stella',
          dim: 16,
        });
        fx.testo(px(c.x) + rand(-18, 18), py(c.y) - 18, `+${dep.valore}!`, { colore: '#86efac', dim: 52, vita: 0.95 });
      }

      // Scie delle spallate
      for (const s of scie) s.vita -= dt;
      scie = scie.filter((s) => s.vita > 0);

      if (tNow >= DURATA) termina();
    },

    disegna(g) {
      const tNow = tempo();
      const inFebbre = tNow >= DURATA - FEBBRE;
      const statoC = statoCasseforti(tNow, n);

      // Sfondo mura scure del castello
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, inFebbre ? '#1e1b4b' : '#2d241c');
      bg.addColorStop(1, inFebbre ? '#0f172a' : '#1b1612');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      const lw = LARG * SCALA;
      const lh = ALT * SCALA;

      // Bordo in pietra merlato
      g.fillStyle = '#475569';
      g.beginPath();
      g.roundRect(X0 - 18, Y0 - 18, lw + 36, lh + 36, 30);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = '#1e293b';
      g.stroke();

      // Cortile lastricato
      g.save();
      g.beginPath();
      g.roundRect(X0, Y0, lw, lh, 18);
      g.clip();
      g.fillStyle = inFebbre ? '#d7e3f4' : '#e5d8c1';
      g.fillRect(X0, Y0, lw, lh);

      // Scacchiera morbida di lastre
      const step = 2;
      g.fillStyle = inFebbre ? 'rgba(59,130,246,0.09)' : 'rgba(100,72,42,0.09)';
      for (let y = 0; y < ALT; y += step) {
        for (let x = ((y / step) % 2) * step; x < LARG; x += step * 2) {
          g.fillRect(px(x), py(y), SCALA * step, SCALA * step);
        }
      }
      // Pietre variegate
      for (const p of pietre) {
        g.fillStyle = `rgba(80,60,40,${p.a})`;
        g.beginPath();
        g.roundRect(px(p.x), py(p.y), p.w * SCALA, p.h * SCALA, 8);
        g.fill();
      }

      // Linee decorative concentriche dal centro
      g.strokeStyle = inFebbre ? 'rgba(14,165,233,0.22)' : 'rgba(120,80,40,0.16)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(px(CENTRO_X), py(CENTRO_Y), 6.2 * SCALA, 0, TAU);
      g.stroke();

      // Frecce dinamiche verso le casseforti aperte
      disegnaFrecceVersoAperte(g, statoC);
      g.restore();

      // 4 Botole-Cassaforte
      for (let i = 0; i < 4; i++) disegnaCassaforte(g, i, statoC);

      // Scie luminose delle spallate
      for (const s of scie) {
        const k = s.vita / s.max;
        g.save();
        g.globalAlpha = k * 0.45;
        g.fillStyle = s.colore;
        g.beginPath();
        g.arc(s.x, s.y, s.r * (0.4 + k * 0.6), 0, TAU);
        g.fill();
        g.restore();
      }

      // Tesori a terra (prima di quelli alti in volo)
      for (const ts of tesori) {
        const k = ts.durVolo > 0 ? clamp(ts.tVolo / ts.durVolo, 0, 1) : 1;
        const arc = k < 1 ? Math.sin(k * Math.PI) * 95 : 0;
        const bob = k >= 1 ? Math.sin(t * 5 + ts.id) * 4 : 0;
        const sx = px(ts.x);
        const sy = py(ts.y);
        // Ombra a terra
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.ellipse(sx, sy + 11, (ts.tipo === 'diamante' ? 16 : 14) * (1 - arc * 0.004), 6, 0, 0, TAU);
        g.fill();
        // Scintillio per diamanti/lingotti
        if (k >= 1 && ts.tipo !== 'moneta' && Math.sin(t * 9 + ts.id * 2.1) > 0.7) {
          g.fillStyle = ts.tipo === 'diamante' ? 'rgba(165,243,252,0.75)' : 'rgba(254,240,138,0.75)';
          g.beginPath();
          g.arc(sx, sy - 6 + bob, 20, 0, TAU);
          g.fill();
        }
        // Leggera trasparenza se bloccato temporaneamente dopo un furto
        g.save();
        if (ts.bloccoPer > 0 && Math.floor(t * 14) % 2 === 0) g.globalAlpha = 0.65;
        disegnaGemma(g, ts.tipo, sx, sy - arc + bob, k < 1 ? 0.95 + arc * 0.003 : 1.0, k < 1 ? t * 8 + ts.id : 0);
        g.restore();
      }

      // Depth-sort: fontana + avatar per coordinata y
      const drawList = [{ y: CENTRO_Y, tipo: 'fontana' }, ...gioc.map((q) => ({ y: q.y, tipo: 'gioc', q }))];
      drawList.sort((a, b) => a.y - b.y);

      for (const item of drawList) {
        if (item.tipo === 'fontana') {
          disegnaFontana(g, inFebbre);
          continue;
        }
        const q = item.q;
        const x = px(q.x);
        const y = py(q.y) + 12;
        const val = valorePila(q);
        const ricco = val >= SOGLIA_RICCO;
        const v = Math.hypot(q.vx, q.vy);

        // Alone d'oro attorno al portavalori (>= 8 pt)
        if (ricco) {
          g.save();
          const pr = 36 + Math.sin(t * 9 + q.i) * 6;
          g.strokeStyle = 'rgba(250,204,21,0.9)';
          g.lineWidth = 5;
          g.beginPath();
          g.ellipse(x, y - 4, pr, pr * 0.45, 0, 0, TAU);
          g.stroke();
          g.restore();
        }

        // Anello bianco discreto quando la spallata è pronta
        if (q.cd <= 0 && q.inciampo <= 0 && q.stordito <= 0 && partito) {
          g.strokeStyle = 'rgba(255,255,255,0.55)';
          g.lineWidth = 3;
          g.beginPath();
          g.ellipse(x, y - 2, 26, 12, 0, 0, TAU);
          g.stroke();
        }

        // Avatar con lampeggio se immune
        const pose =
          q.stordito > 0 || q.inciampo > 0
            ? 'hit'
            : q.scatto > 0
              ? 'pugno'
              : q.feliceVis > 0
                ? 'cheer'
                : v > 0.8
                  ? 'run'
                  : 'idle';
        g.save();
        if (q.immune > 0 && Math.floor(t * 16) % 2 === 0) g.globalAlpha = 0.65;
        ctx.avatar(g, q.p.av, x, y, H_AV, {
          pose,
          t,
          dir: q.dir,
          look: [q.dir * 0.6, 0],
        });
        g.restore();

        // Pila oscillante di tesori sopra la testa
        disegnaPila(g, q, x, y);

        // Stelline se stordito / inciampato
        if (q.stordito > 0 || q.inciampo > 0) {
          ctx.testo(g, q.inciampo > 0 ? '💦' : '💫', x, y - H_AV - (q.pila.length ? 45 + q.pila.length * 12 : 12), { dim: 32, bordo: 0 });
        }

        // Etichetta nome
        ctx.etichetta(g, q.p.nome, x, y + 16, q.p.colore, { dim: n > 8 ? 15 : 17, maxW: 118 });
      }

      // Barra tempo in alto
      ctx.barraTempo(g, DURATA - tNow, DURATA, { y: 22 });

      // Classifica compatta in alto / nascosta negli ultimi 12 s
      const bw = 1660;
      const bx = (W - bw) / 2;
      const by = 80;
      const bh = 68;
      ctx.pannello(g, bx, by, bw, bh, { r: 22, colore: inFebbre ? 'rgba(14,42,80,0.88)' : 'rgba(30,18,12,0.82)' });

      if (inFebbre && !finito) {
        const pulse = 1 + Math.sin(t * 10) * 0.025;
        g.save();
        g.translate(W / 2, by + bh / 2);
        g.scale(pulse, pulse);
        ctx.testo(g, '🤫 Casseforti segrete! Pioggia di Diamanti!', 0, 0, {
          dim: 36,
          colore: '#fde047',
          bordo: 7,
        });
        g.restore();
      } else {
        const ordinati = [...gioc].sort((a, b) => b.cassaforte - a.cassaforte || valorePila(b) - valorePila(a));
        const visibili = ordinati.slice(0, Math.min(n, 8));
        const cw = (bw - 28) / visibili.length;
        visibili.forEach((q, idx) => {
          const rx = bx + 14 + idx * cw;
          const ry = by + bh / 2;
          g.fillStyle = shade(q.p.colore, -0.35);
          g.beginPath();
          g.roundRect(rx + 4, by + 8, cw - 8, bh - 16, 14);
          g.fill();
          ctx.testa(g, q.p.av, rx + 34, ry, 20, { t });
          const testoPt = `🔒${q.cassaforte}${idx === 0 && q.cassaforte > 0 ? ' 👑' : ''}`;
          ctx.testo(g, testoPt, rx + Math.min(cw - 44, cw * 0.62), ry, { dim: visibili.length > 6 ? 24 : 28, colore: '#fff', bordo: 6 });
        });
      }
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d) return;
      if (Array.isArray(d.j)) {
        q.jx = clamp(Number(d.j[0]) || 0, -1, 1);
        q.jy = clamp(Number(d.j[1]) || 0, -1, 1);
      }
      if (d.s) lanciaSpallata(q);
    },

    bot(id, dt) {
      if (!partito || finito) return;
      const q = perId.get(id);
      if (q) pensaBot(q, dt);
    },
  };
}
