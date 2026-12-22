// Spazzatutto: arena circolare 2.5D sospesa sull'acqua con due bracci contrapposti.
// Braccio ROSSO (basso): saltalo!  Braccio BLU (alto, da 10 s): resta a terra!
// Quando si incrociano ("la forbice") devi spostarti col joystick verso una zona libera.

import { TAU, rand, pick, clamp, angDiff } from '../../shared/util.js';
import {
  DURATA,
  R_PERNO,
  R_GIOC,
  R_BRACCIO,
  T_BLU,
  INIZIO_STRINGE,
  FATTORE_MIN,
  V_SALTO,
  GRAVITA,
  creaStatoArena,
  raggioArena,
  statoBracci,
  lunghezzaBraccio,
  creaGiocatore,
  posizioneIniziale,
  salta,
  passoGiocatore,
  collisioniGiocatori,
  controllaBracci,
  arrivoBraccio,
  calcolaGruppi,
} from './regole.js';

const SY = 0.68; // schiacciamento prospettico dell'arena (così il salto z si vede benissimo)
const Z_BARRA_ROSSA = 16;  // quota visiva del braccio basso (rasoterra)
const Z_BARRA_BLU = 148;   // quota visiva del braccio alto (bordo inferiore ~126 px: sopra la testa di chi sta a terra, colpisce chi salta)
const PAROLE_COLPO = ['SBOING!', 'SBAM!', 'VOLO!', 'ZAC!', 'BUM!'];

export default {
  id: 'spazzatutto',
  nome: 'Spazzatutto',
  emoji: '🌀',
  colore: '#06b6d4',
  descrizione: 'Salta il braccio basso, passa sotto quello alto e scappa dagli incroci!',
  comeSiGioca: [
    'Muoviti sulla pedana con il joystick e premi SALTA! 🦘',
    '🔴 Braccio ROSSO (basso): saltalo al momento giusto',
    '🔵 Braccio BLU (alto, dopo 10 s): resta a terra per passarci sotto',
    'Quando si incrociano a forbice, scappa in una zona libera!',
  ],
  controllo: 'salto',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const CX = W / 2;
  const CY = 605;

  const seme = (Math.floor(Math.random() * 1_000_000) + n * 7919) >>> 0;
  const arena = creaStatoArena(n, seme);
  const R0 = arena.r0;
  let R = R0;
  let tVis = 0; // tempo visivo per animazioni continue anche prima del VIA
  let tGioco = 0;
  let iniziato = false;
  let finito = false;
  let fineTra = -1;
  let bluAnnunciato = false;
  let turboSuonato = false;
  let avvisoScintilla = 0;
  let restringeAnnunciato = false;

  const P = (x, y, z = 0) => [CX + x, CY + y * SY - z];

  // Boe decorative nell'acqua intorno all'arena
  const boe = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + 0.15;
    const dist = R0 + 115 + (i % 2) * 55;
    return {
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist,
      fase: i * 1.3,
      colore: i % 2 === 0 ? '#ff595e' : '#ffd23f',
    };
  });

  const gioc = ctx.giocatori.map((p, i) => {
    const [x, y] = posizioneIniziale(arena, i);
    return {
      ...creaGiocatore(p.id, x, y),
      p,
      dir: x > 0 ? -1 : 1,
      colpoVis: 0,
      tCaduto: -1, // timer animazione caduta in acqua (0..0.85 s)
      ia: null,
    };
  });
  const perId = new Map(gioc.map((g) => [g.id, g]));

  function mandaVista(g) {
    const rimasti = gioc.filter((x) => x.vivo).length;
    ctx.vista(g.id, { vivo: g.vivo, rimasti, blu: bluAnnunciato });
  }
  for (const g of gioc) mandaVista(g);

  function eseguiSalto(q) {
    if (!q || !q.vivo || finito) return;
    if (salta(q)) {
      sfx.lancio();
      const [sx, sy] = P(q.x, q.y, 0);
      fx.particelle(sx, sy, {
        n: 6,
        colori: ['#ffffff', '#e0f2fe'],
        vel: 140,
        grav: 240,
        vita: 0.28,
        dim: 8,
      });
    }
  }

  function gestisciCaduta(q) {
    q.vivo = false;
    q.caduta = ctx.tempo;
    q.tCaduto = 0;
    q.jx = q.jy = 0;
    sfx.splash();
    const [sx, sy] = P(q.x, q.y, 0);
    fx.particelle(sx, sy, { n: 32, colori: ['#ffffff', '#7dd3fc', '#0284c7'], vel: 440, grav: 900, vita: 0.85 });
    fx.anello(sx, sy, { colore: '#bae6fd', max: 125, vita: 0.55 });
    fx.testo(sx, sy - 110, 'SPLASH!', { colore: '#7dd3fc', dim: 48, vita: 0.9 });
    const rimasti = gioc.filter((x) => x.vivo).length;
    ctx.vista(q.id, { vivo: false, pos: rimasti + 1, tot: n });
    for (const x of gioc) if (x.vivo) mandaVista(x);
  }

  function termina() {
    if (finito) return;
    finito = true;
    const { gruppi, dettagli } = calcolaGruppi(gioc);
    ctx.fine({ gruppi, dettagli });
  }

  // ---------------------------------------------------------------------------
  // CPU onesta e leggera (specifica in test/bench/SPECIFICA.md).
  // Legge angoli e velocità dei bracci con un piccolo ritardo percettivo e rumore.
  // - Difficile: prevede la forbice in anticipo, sta a raggio medio (~54%), non
  //   salta dentro il braccio blu e gestisce bene lo scatto turbo.
  // - Normale: tempismo discreto, evita le forbici un po' tardi, raro errore sul blu.
  // - Facile: vaga di più, ignora spesso la forbice e a volte salta per paura del blu.

  function nuovaIa(q) {
    const cpu = ctx.cpu(q.id);
    const tr = cpu.tratti;
    return {
      cpu,
      ritardo: cpu.per(0.24, 0.16, 0.12), // ritardo percettivo nella lettura dei bracci
      errAng: cpu.per(0.22, 0.10, 0.06), // rumore angolare
      errTempo: cpu.per(0.14, 0.075, 0.05), // deviazione del tempismo di salto
      panicoBlu: clamp(cpu.per(0.18, 0.045, 0.015) * (0.7 + 0.6 * tr.prudenza), 0, 0.35),
      schivaForbice: cpu.per(0.22, 0.74, 0.92),
      rPref: cpu.per(0.68, 0.58, 0.54) + (tr.prudenza - 0.5) * cpu.per(0.22, 0.12, 0.06),
      pollice: cpu.per(0.14, 0.10, 0.07),
      passoPercep: cpu.per(0.22, 0.16, 0.10),
      tPercep: cpu.num(0.05, 0.2),
      tSaltoDec: -1,
      ultimoCicloRosso: -1,
      saltoPanico: -1,
      ultimoCicloBlu: -1,
      jx: 0,
      jy: 0,
      px: 0,
      py: 0,
      storditoPrec: false,
      derivaAng: cpu.num(-0.8, 0.8),
      tDeriva: cpu.num(0.8, 2.2),
      // Stato percepito (in ritardo) dei bracci
      br: statoBracci(arena, 0),
    };
  }

  function muoviBot(q, dt) {
    const ia = q.ia || (q.ia = nuovaIa(q));
    const { cpu } = ia;
    const ora = ctx.tempo;

    // Quando esce dallo stordimento reagisce con il suo tempo umano
    if (q.stordito > 0 && !ia.storditoPrec) {
      ia.tPercep = cpu.reazione(0.75);
      ia.tSaltoDec = -1;
      ia.saltoPanico = -1;
    }
    ia.storditoPrec = q.stordito > 0;

    // Aggiorna la percezione dei bracci con ritardo umano e piccolo errore angolare
    ia.tPercep -= dt;
    if (ia.tPercep <= 0) {
      ia.tPercep = ia.passoPercep * cpu.num(0.85, 1.15);
      const tVista = Math.max(0, ora - ia.ritardo);
      const bVero = statoBracci(arena, tVista);
      ia.br = {
        ...bVero,
        rosso: { a: bVero.rosso.a + cpu.errore(ia.errAng), w: bVero.rosso.w },
        blu: { a: bVero.blu.a + cpu.errore(ia.errAng), w: bVero.blu.w, k: bVero.blu.k },
      };
    }

    const br = ia.br;
    const rAttuale = raggioArena(R0, ora);
    const rMe = Math.hypot(q.x, q.y) || 1;
    const angMe = Math.atan2(q.y, q.x);

    // --- 1. POSIZIONAMENTO (JOYSTICK) ---
    let targetR = clamp(rAttuale * ia.rPref, R_PERNO + R_GIOC + 48, rAttuale - R_GIOC - 42);
    ia.tDeriva -= dt;
    if (ia.tDeriva <= 0) {
      ia.tDeriva = cpu.num(1.1, 2.8);
      ia.derivaAng = cpu.num(-0.9, 0.9);
      if (cpu.livello === 0 && cpu.prob(0.35)) {
        ia.rPref = cpu.num(0.38, 0.88);
      }
    }

    let spintaAng = 0; // tangenziale: + antiorario, - orario
    let urgenzaBordo = 0;

    const margineBordo = cpu.per(38, 70, 95);
    if (rMe > rAttuale - margineBordo) {
      targetR = Math.min(targetR, rAttuale * 0.52);
      urgenzaBordo = 1;
    }

    // Fuga dalla "forbice" (incrocio tra braccio rosso e blu)
    if (br.bluAttivo && br.incroci.length) {
      let minDistAng = Infinity;
      let incrocioVicino = null;
      for (const inc of br.incroci) {
        const d = Math.abs(angDiff(inc.a, angMe));
        if (d < minDistAng) {
          minDistAng = d;
          incrocioVicino = inc;
        }
      }
      const sogliaForbice = cpu.per(0.45, 0.78, 1.05);
      if (incrocioVicino && minDistAng < sogliaForbice && incrocioVicino.tra < cpu.per(1.3, 2.1, 2.9)) {
        const segno = angDiff(incrocioVicino.a, angMe) >= 0 ? 1 : -1;
        spintaAng = segno * ia.schivaForbice * (1.25 - minDistAng / sogliaForbice);
        if (cpu.livello === 2) targetR = Math.min(rAttuale - 90, targetR + 40);
      } else {
        spintaAng = ia.derivaAng * cpu.per(0.35, 0.2, 0.22);
      }
    } else {
      spintaAng = ia.derivaAng * cpu.per(0.3, 0.2, 0.15);
    }

    // Tempo stimato all'arrivo dei due bracci alla posizione angolare attuale
    const wR = Math.max(0.2, Math.abs(br.rosso.w));
    const wB = Math.abs(br.blu.w);
    const tRosso = arrivoBraccio(br.rosso, angMe) / wR;
    const tBlu = br.bluAttivo && wB > 0.1 ? arrivoBraccio(br.blu, angMe) / wB : Infinity;

    // Se la forbice sta arrivando proprio addosso, scappa di lato
    const forbiceAddosso = br.bluAttivo && tRosso < 0.85 && tBlu < 0.85 && Math.abs(tRosso - tBlu) < 0.55;
    if (forbiceAddosso && cpu.livello >= 1) {
      spintaAng = tRosso < tBlu ? 1.15 : -1.15;
    }

    const ux = q.x / rMe;
    const uy = q.y / rMe;
    const tx = -uy;
    const ty = ux;

    const kRad = clamp((targetR - rMe) / 90, -1, 1) * (urgenzaBordo ? 1.35 : 0.85);
    let gx = ux * kRad + tx * spintaAng;
    let gy = uy * kRad + ty * spintaAng;
    const gm = Math.hypot(gx, gy);
    if (gm > 1) {
      gx /= gm;
      gy /= gm;
    }
    ia.jx = gx;
    ia.jy = gy;

    // Pollice morbido sul joystick
    const kp = Math.min(1, dt / ia.pollice);
    ia.px += (ia.jx - ia.px) * kp;
    ia.py += (ia.jy - ia.py) * kp;
    const morto = Math.hypot(ia.px, ia.py) < 0.12;
    q.jx = morto ? 0 : ia.px;
    q.jy = morto ? 0 : ia.py;

    // --- 2. TEMPISMO DEL SALTO ---
    // Il salto dura ~0,64 s (picco a ~0,32 s).
    const tPicco = V_SALTO / GRAVITA;
    const cicloR = Math.floor(ora / (TAU / Math.max(0.5, wR)));

    if (tRosso > 0.08 && tRosso < 0.68 && ia.ultimoCicloRosso !== cicloR) {
      const bluPericoloso = br.bluAttivo && tBlu > 0.05 && tBlu < 0.68;
      if (bluPericoloso && cpu.livello === 2 && cpu.prob(0.84)) {
        ia.tSaltoDec = -1;
        ia.ultimoCicloRosso = cicloR;
      } else {
        const anticipo = clamp(tPicco - cpu.per(0.08, 0.05, 0.02) + cpu.errore(ia.errTempo), 0.12, 0.48);
        const distratto = cpu.livello === 0 && cpu.prob(0.24);
        if (!distratto) {
          ia.tSaltoDec = ora + (tRosso - anticipo);
        } else {
          ia.tSaltoDec = ora + tRosso + cpu.num(-0.08, 0.14);
        }
        ia.ultimoCicloRosso = cicloR;
      }
    }

    if (ia.tSaltoDec >= 0 && ora >= ia.tSaltoDec) {
      ia.tSaltoDec = -1;
      if (q.z === 0 && q.stordito <= 0 && tRosso < 0.72 && tRosso > 0.01) {
        eseguiSalto(q);
      }
    }

    // Errore tipico umano sul Braccio Blu: spaventarsi vedendo arrivare l'ombra alta e saltare!
    if (br.bluAttivo && br.blu.k >= 0.75) {
      const cicloB = Math.floor(ora / (TAU / Math.max(0.5, wB)));
      if (tBlu > 0.12 && tBlu < 0.48 && ia.ultimoCicloBlu !== cicloB) {
        ia.ultimoCicloBlu = cicloB;
        if (cpu.prob(ia.panicoBlu)) {
          ia.saltoPanico = ora + cpu.num(0.02, Math.max(0.05, tBlu - 0.04));
        }
      }
      if (ia.saltoPanico >= 0 && ora >= ia.saltoPanico) {
        ia.saltoPanico = -1;
        if (q.z === 0 && q.stordito <= 0) eseguiSalto(q);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Funzioni di disegno 2.5D

  function disegnaAcqua(g) {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#0ea5e9');
    grd.addColorStop(0.45, '#0369a1');
    grd.addColorStop(1, '#0c4a6e');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // Onde orizzontali leggere
    g.strokeStyle = 'rgba(224,242,254,0.16)';
    g.lineWidth = 4;
    for (let y = 50; y < H; y += 68) {
      g.beginPath();
      for (let x = 0; x <= W; x += 48) {
        const yy = y + Math.sin(x / 100 + tVis * 1.4 + y * 0.05) * 8;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }

    // Onde concentriche attorno alla pedana
    for (let i = 0; i < 3; i++) {
      const fase = (tVis * 0.35 + i / 3) % 1;
      const rr = R + 22 + fase * 95;
      g.save();
      g.globalAlpha = (1 - fase) * 0.3;
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(CX, CY + 26, rr, rr * SY, 0, 0, TAU);
      g.stroke();
      g.restore();
    }

    // Boe galleggianti
    for (const b of boe) {
      const bob = Math.sin(tVis * 2.4 + b.fase) * 5;
      const [bx, by] = P(b.x, b.y, 0);
      g.save();
      g.globalAlpha = 0.25;
      g.fillStyle = '#082f49';
      g.beginPath();
      g.ellipse(bx, by + 10, 20, 11, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = b.colore;
      g.strokeStyle = '#1e293b';
      g.lineWidth = 3.5;
      g.beginPath();
      g.ellipse(bx, by + bob, 16, 12, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(bx - 4, by + bob - 4, 6, 3.5, -0.3, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  function disegnaPiattaforma(g, br) {
    const restringe = tGioco >= INIZIO_STRINGE && R > R0 * FATTORE_MIN + 1;
    if (tGioco >= INIZIO_STRINGE - 2) {
      g.save();
      g.setLineDash([18, 16]);
      g.strokeStyle = 'rgba(255,255,255,0.24)';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(CX, CY, R0, R0 * SY, 0, 0, TAU);
      g.stroke();
      g.restore();
    }

    // Ombra della pedana sull'acqua
    g.fillStyle = 'rgba(2, 24, 48, 0.45)';
    g.beginPath();
    g.ellipse(CX, CY + 54, R + 8, (R + 8) * SY, 0, 0, TAU);
    g.fill();

    // Bordo/spessore laterale imbottito della pedana (cilindro 2.5D)
    const spess = 34;
    g.save();
    g.beginPath();
    g.ellipse(CX, CY + spess, R, R * SY, 0, 0, Math.PI);
    g.lineTo(CX - R, CY);
    g.ellipse(CX, CY, R, R * SY, 0, Math.PI, 0, true);
    g.closePath();
    const sideGrd = g.createLinearGradient(CX - R, CY, CX + R, CY);
    sideGrd.addColorStop(0, '#0f172a');
    sideGrd.addColorStop(0.5, '#334155');
    sideGrd.addColorStop(1, '#0f172a');
    g.fillStyle = sideGrd;
    g.fill();
    g.strokeStyle = '#0f172a';
    g.lineWidth = 4;
    g.stroke();
    g.restore();

    // Superficie circolare della pedana (spicchi stile game-show)
    g.save();
    g.beginPath();
    g.ellipse(CX, CY, R, R * SY, 0, 0, TAU);
    g.clip();

    const numSpicchi = 12;
    for (let i = 0; i < numSpicchi; i++) {
      const a0 = (i / numSpicchi) * TAU;
      const a1 = ((i + 1) / numSpicchi) * TAU;
      g.beginPath();
      g.moveTo(CX, CY);
      g.ellipse(CX, CY, R + 4, (R + 4) * SY, 0, a0, a1);
      g.closePath();
      g.fillStyle = i % 2 === 0 ? '#f8fafc' : '#cffafe';
      g.fill();
    }

    // Anello di riferimento intermedio
    g.strokeStyle = 'rgba(14,116,144,0.22)';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(CX, CY, R * 0.56, R * 0.56 * SY, 0, 0, TAU);
    g.stroke();

    // Zona rossa di allerta quando la pedana si sta restringendo
    const avvisoStringe = tGioco >= INIZIO_STRINGE - 3 && tGioco < INIZIO_STRINGE;
    if (restringe || avvisoStringe) {
      const pulso = 0.25 + Math.abs(Math.sin(tVis * 8)) * 0.35;
      g.strokeStyle = `rgba(239,68,68,${pulso})`;
      g.lineWidth = 28;
      g.beginPath();
      g.ellipse(CX, CY, R - 14, (R - 14) * SY, 0, 0, TAU);
      g.stroke();
    }

    // Indicatori discreti sul pavimento di dove si chiuderà la prossima "forbice"
    if (br.bluAttivo && br.incroci.length) {
      for (const inc of br.incroci) {
        if (inc.tra > 3.2) continue;
        const kVicino = clamp(1 - inc.tra / 3.2, 0, 1);
        const alpha = (0.14 + kVicino * 0.32) * (0.75 + 0.25 * Math.sin(tVis * 14));
        g.fillStyle = `rgba(245, 158, 11, ${alpha})`;
        g.beginPath();
        g.moveTo(CX, CY);
        g.ellipse(CX, CY, R, R * SY, 0, inc.a - 0.16, inc.a + 0.16);
        g.closePath();
        g.fill();

        if (kVicino > 0.35) {
          const [wx, wy] = P(Math.cos(inc.a) * R * 0.72, Math.sin(inc.a) * R * 0.72, 0);
          g.save();
          g.globalAlpha = clamp(kVicino * 0.9, 0, 0.9);
          ctx.testo(g, '✖', wx, wy, { dim: 34, colore: '#f59e0b', bordo: 5 });
          g.restore();
        }
      }
    }

    // Riflesso morbido dall'alto
    const glow = g.createRadialGradient(CX - R * 0.25, CY - R * 0.3, R * 0.08, CX, CY, R);
    glow.addColorStop(0, 'rgba(255,255,255,0.32)');
    glow.addColorStop(1, 'rgba(6,182,212,0.08)');
    g.fillStyle = glow;
    g.fillRect(CX - R, CY - R * SY, R * 2, R * 2 * SY);

    g.restore();

    // Bordo esterno imbottito
    g.lineWidth = 12;
    g.strokeStyle = restringe ? (Math.sin(tVis * 12) > 0 ? '#ef4444' : '#facc15') : '#0891b2';
    g.beginPath();
    g.ellipse(CX, CY, R, R * SY, 0, 0, TAU);
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = '#ffffff';
    g.beginPath();
    g.ellipse(CX, CY, R - 6, (R - 6) * SY, 0, 0, TAU);
    g.stroke();
  }

  function disegnaOmbraBraccio(g, angolo, rStart, rEnd, larghezza, alpha) {
    const [x0, y0] = P(Math.cos(angolo) * rStart, Math.sin(angolo) * rStart, 0);
    const [x1, y1] = P(Math.cos(angolo) * rEnd, Math.sin(angolo) * rEnd, 0);
    g.save();
    g.strokeStyle = `rgba(15, 23, 42, ${alpha})`;
    g.lineWidth = larghezza;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.restore();
  }

  // Crea i segmenti ordinabili per profondità (y) di un braccio rotante.
  function aggiungiSegmentiBraccio(lista, angolo, rStart, rEnd, zBar, tipo, turbo) {
    const numSeg = 7;
    const ux = Math.cos(angolo);
    const uy = Math.sin(angolo);
    for (let i = 0; i < numSeg; i++) {
      const ra = rStart + (rEnd - rStart) * (i / numSeg);
      const rb = rStart + (rEnd - rStart) * ((i + 1) / numSeg);
      const rm = (ra + rb) / 2;
      const yOrd = uy * rm + (tipo === 'blu' ? 4 : 0);
      lista.push({
        y: yOrd,
        disegna(g) {
          const [ax, ay] = P(ux * ra, uy * ra, zBar);
          const [bx, by] = P(ux * rb, uy * rb, zBar);
          const cBase = tipo === 'rosso' ? (i % 2 === 0 ? '#ef4444' : '#ffffff') : i % 2 === 0 ? '#2563eb' : '#bae6fd';
          const cBordo = tipo === 'rosso' ? '#7f1d1d' : '#1e3a8a';
          const lw = tipo === 'rosso' ? R_BRACCIO * 1.9 : R_BRACCIO * 1.75;

          g.save();
          g.lineCap = i === numSeg - 1 ? 'round' : 'butt';

          // Contorno scuro robusto
          g.strokeStyle = cBordo;
          g.lineWidth = lw + 8;
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(bx, by);
          g.stroke();

          // Corpo imbottito a strisce
          g.strokeStyle = turbo && i % 2 === 1 ? '#fde047' : cBase;
          g.lineWidth = lw;
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(bx, by);
          g.stroke();

          // Striscia lucida superiore per dare volume cilindrico
          g.strokeStyle = 'rgba(255,255,255,0.45)';
          g.lineWidth = lw * 0.25;
          g.beginPath();
          g.moveTo(ax, ay - lw * 0.2);
          g.lineTo(bx, by - lw * 0.2);
          g.stroke();

          // Tappo arrotondato sull'estremità esterna
          if (i === numSeg - 1) {
            g.fillStyle = turbo ? '#facc15' : tipo === 'rosso' ? '#fca5a5' : '#60a5fa';
            g.strokeStyle = cBordo;
            g.lineWidth = 4;
            g.beginPath();
            g.arc(bx, by, lw * 0.56, 0, TAU);
            g.fill();
            g.stroke();
          }

          g.restore();
        },
      });
    }
  }

  function disegnaPerno(g, br) {
    const inAvviso = br.avviso > 0;
    const scuoti = inAvviso ? Math.sin(tVis * 60) * 4 : br.turbo ? Math.sin(tVis * 45) * 2.5 : 0;
    const px = CX + scuoti;
    const py = CY;
    const rp = R_PERNO;
    const hPerno = 176;

    g.save();
    // Base scura
    g.fillStyle = '#1e293b';
    g.strokeStyle = '#0f172a';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(px, py, rp + 8, (rp + 8) * SY, 0, 0, TAU);
    g.fill();
    g.stroke();

    // Corpo cilindrico del pilone centrale
    const corpo = g.createLinearGradient(px - rp, py, px + rp, py);
    corpo.addColorStop(0, '#334155');
    corpo.addColorStop(0.35, '#94a3b8');
    corpo.addColorStop(0.7, '#475569');
    corpo.addColorStop(1, '#1e293b');
    g.beginPath();
    g.ellipse(px, py, rp, rp * SY, 0, 0, Math.PI);
    g.lineTo(px - rp, py - hPerno);
    g.ellipse(px, py - hPerno, rp, rp * SY, 0, Math.PI, 0, true);
    g.closePath();
    g.fillStyle = corpo;
    g.fill();
    g.stroke();

    // Collare inferiore rosso (quota braccio rosso)
    g.strokeStyle = '#ef4444';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(px, py - Z_BARRA_ROSSA, rp + 2, (rp + 2) * SY, 0, 0, Math.PI);
    g.stroke();

    // Collare superiore blu (quota braccio blu)
    g.strokeStyle = br.bluAttivo ? '#3b82f6' : '#64748b';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(px, py - Z_BARRA_BLU, rp + 2, (rp + 2) * SY, 0, 0, Math.PI);
    g.stroke();

    // Calotta superiore del rotore
    g.beginPath();
    g.ellipse(px, py - hPerno, rp, rp * SY, 0, 0, TAU);
    g.fillStyle = br.turbo ? '#facc15' : inAvviso ? (Math.sin(tVis * 28) > 0 ? '#fde047' : '#f97316') : '#0f172a';
    g.fill();
    g.strokeStyle = '#0f172a';
    g.lineWidth = 5;
    g.stroke();

    // Spia luminosa centrale
    const core = g.createRadialGradient(px - 8, py - hPerno - 8, 4, px, py - hPerno, rp * 0.62);
    if (br.turbo || inAvviso) {
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.5, '#fde047');
      core.addColorStop(1, '#ea580c');
    } else {
      core.addColorStop(0, '#a5f3fc');
      core.addColorStop(0.5, '#06b6d4');
      core.addColorStop(1, '#155e75');
    }
    g.beginPath();
    g.ellipse(px, py - hPerno, rp * 0.58, rp * 0.58 * SY, 0, 0, TAU);
    g.fillStyle = core;
    g.fill();
    g.strokeStyle = '#1e293b';
    g.lineWidth = 4;
    g.stroke();

    ctx.testo(g, br.turbo || inAvviso ? '⚡' : '🌀', px, py - hPerno - 2, { dim: 36, bordo: 0 });
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita del gioco

  return {
    inizia() {
      iniziato = true;
    },

    aggiorna(dt) {
      tVis += dt;
      if (iniziato) tGioco = ctx.tempo;
      R = raggioArena(R0, tGioco);
      const br = statoBracci(arena, tGioco);

      // Annuncio attivazione Braccio Blu
      if (!bluAnnunciato && tGioco >= T_BLU && !finito) {
        bluAnnunciato = true;
        sfx.whoosh();
        fx.scuoti(6);
        fx.testo(W / 2, 132, '🔵 BRACCIO BLU ALTO! RESTA A TERRA!', { colore: '#93c5fd', dim: 42, vita: 2.0, vy: -12 });
        for (const x of gioc) if (x.vivo) mandaVista(x);
      }

      // Annuncio restringimento pedana
      if (!restringeAnnunciato && tGioco >= INIZIO_STRINGE && !finito) {
        restringeAnnunciato = true;
        sfx.bip();
        fx.testo(W / 2, 132, '⚠️ LA PEDANA SI RESTRINGE!', { colore: '#fde047', dim: 44, vita: 2.0, vy: -12 });
      }

      // Scintille preavviso Turbo e suono di partenza dello scatto
      if (!finito && br.avviso > 0) {
        turboSuonato = false;
        avvisoScintilla -= dt;
        if (avvisoScintilla <= 0) {
          avvisoScintilla = 0.08;
          fx.particelle(CX + rand(-30, 30), CY - 174, {
            n: 4,
            colori: ['#fef08a', '#facc15', '#fb923c'],
            vel: 280,
            grav: 500,
            vita: 0.35,
            forma: 'stella',
            dim: 12,
          });
        }
      }
      if (!finito && br.turbo && !turboSuonato) {
        turboSuonato = true;
        sfx.zap();
        fx.scuoti(8);
        fx.testo(W / 2, 132, '⚡ SCATTO TURBO!', { colore: '#fde047', dim: 48, vita: 1.4, vy: -12 });
      }

      for (const q of gioc) {
        q.colpoVis = Math.max(0, q.colpoVis - dt);
        if (q.tCaduto >= 0) q.tCaduto += dt;
      }

      if (!finito && iniziato) {
        const sub = dt / 2;
        for (let s = 0; s < 2; s++) {
          for (const q of gioc) {
            if (passoGiocatore(q, sub, R)) gestisciCaduta(q);
          }
          const urti = collisioniGiocatori(gioc, sub);
          for (const u of urti) {
            if (u.forza > 0.35) {
              sfx.colpo(u.forza * 0.6);
              const [ux, uy] = P((u.a.x + u.b.x) / 2, (u.a.y + u.b.y) / 2, 18);
              fx.particelle(ux, uy, {
                n: 6,
                colori: ['#ffffff', '#bae6fd'],
                vel: 240,
                grav: 300,
                vita: 0.35,
              });
            }
          }
          const colpi = controllaBracci(gioc, br, R);
          for (const c of colpi) {
            const q = c.q;
            q.colpoVis = 0.55;
            sfx.colpo(0.95);
            fx.scuoti(7);
            const [cx, cy] = P(q.x, q.y, q.z + 45);
            fx.particelle(cx, cy, {
              n: 14,
              colori: c.colore === 'rosso' ? ['#ffffff', '#fca5a5', '#ef4444'] : ['#ffffff', '#bae6fd', '#3b82f6'],
              vel: 420,
              grav: 420,
              vita: 0.45,
              forma: 'stella',
              dim: 16,
            });
            fx.testo(cx, cy - 55, pick(PAROLE_COLPO), {
              colore: c.colore === 'rosso' ? '#fca5a5' : '#93c5fd',
              dim: 46,
              vita: 0.7,
            });
            ctx.invia(q.id, { colpo: 1, tipo: c.colore });
          }
        }

        const vivi = gioc.filter((x) => x.vivo).length;
        if (fineTra < 0 && (vivi <= 1 || ctx.tempo >= DURATA)) fineTra = vivi <= 1 ? 1.15 : 0;
        if (fineTra >= 0) {
          fineTra -= dt;
          if (fineTra <= 0) termina();
        }
      } else if (finito) {
        for (const q of gioc) {
          if (!q.vivo) continue;
          q.vx *= 0.9;
          q.vy *= 0.9;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        }
      }
    },

    disegna(g) {
      const br = statoBracci(arena, tGioco);
      const lRosso = lunghezzaBraccio(R);
      const lBlu = lunghezzaBraccio(R, br.blu.k);

      disegnaAcqua(g);
      disegnaPiattaforma(g, br);

      // 1. Ombre proiettate sul pavimento (z = 0)
      disegnaOmbraBraccio(g, br.rosso.a, R_PERNO, lRosso, R_BRACCIO * 1.9, 0.28);
      if (br.blu.k > 0.05) {
        disegnaOmbraBraccio(g, br.blu.a, R_PERNO, lBlu, R_BRACCIO * 1.65, 0.20 * br.blu.k);
      }

      // Ombre avatar a terra (fondamentali per capire dove atterri durante il salto!)
      for (const q of gioc) {
        if (q.tCaduto > 0.85) continue;
        const kCad = q.tCaduto >= 0 ? q.tCaduto / 0.85 : 0;
        const [sx, sy] = P(q.x, q.y, 0);
        const scalaOmbra = clamp(1 - q.z / 170, 0.42, 1) * (1 + (q.y / R0) * 0.1);
        g.save();
        g.globalAlpha = (1 - kCad) * clamp(0.42 - q.z / 300, 0.14, 0.42);
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.ellipse(sx, sy, (R_GIOC + 4) * scalaOmbra, (R_GIOC + 4) * SY * 0.55 * scalaOmbra, 0, 0, TAU);
        g.fill();
        g.restore();

        if (q.vivo) {
          g.save();
          g.globalAlpha = 0.72;
          g.strokeStyle = q.p.colore;
          g.lineWidth = 4;
          g.beginPath();
          g.ellipse(sx, sy, (R_GIOC + 2) * scalaOmbra, (R_GIOC + 2) * SY * 0.52 * scalaOmbra, 0, 0, TAU);
          g.stroke();
          g.restore();
        }
      }

      // 2. Lista ordinata per profondità (painter's algorithm su y)
      const elementi = [];
      elementi.push({ y: 0, disegna: (gg) => disegnaPerno(gg, br) });
      aggiungiSegmentiBraccio(elementi, br.rosso.a, R_PERNO - 4, lRosso, Z_BARRA_ROSSA, 'rosso', br.turbo);
      if (br.blu.k > 0.05) {
        aggiungiSegmentiBraccio(elementi, br.blu.a, R_PERNO - 4, lBlu, Z_BARRA_BLU, 'blu', br.turbo);
      }

      for (const q of gioc) {
        if (q.tCaduto > 0.85) continue;
        elementi.push({
          y: q.y,
          disegna(gg) {
            const kCad = q.tCaduto >= 0 ? q.tCaduto / 0.85 : 0;
            const [sx, sy] = P(q.x, q.y, q.z);
            const sc = 1 + (q.y / R0) * 0.1;
            const vel = Math.hypot(q.vx, q.vy);
            const pose = q.tCaduto >= 0 || q.stordito > 0 || q.colpoVis > 0 ? 'hit' : q.z > 2 ? 'jump' : vel > 40 ? 'run' : 'idle';
            const lampeggio = q.immune > 0 && Math.floor(tVis * 18) % 2 === 0;

            gg.save();
            gg.globalAlpha = (1 - kCad) * (lampeggio ? 0.65 : 1);
            ctx.avatar(gg, q.p.av, sx, sy + kCad * 52, 98 * sc * (1 - kCad * 0.45), {
              pose,
              t: tVis,
              dir: q.dir,
              look: [q.dir * 0.5, 0],
              ombra: false,
            });
            gg.restore();

            if (q.vivo) {
              ctx.etichetta(gg, q.p.nome, sx, sy + 24 * sc, q.p.colore, { dim: 17, maxW: 135 });
            }
          },
        });
      }

      elementi.sort((a, b) => a.y - b.y);
      for (const el of elementi) el.disegna(g);

      // 3. HUD
      const vivi = gioc.filter((q) => q.vivo).length;
      ctx.barraTempo(g, DURATA - tGioco, DURATA, { w: 560, x: 56, y: 36 });

      ctx.pannello(g, W - 360, 22, 310, 68, { r: 34 });
      ctx.testo(g, `🧍 In piedi: ${vivi}`, W - 205, 57, { dim: 34 });

      if (br.avviso > 0 || br.turbo) {
        ctx.pannello(g, W / 2 - 190, 22, 380, 64, {
          r: 32,
          colore: br.turbo ? 'rgba(234,88,12,0.88)' : 'rgba(202,138,4,0.82)',
          bordo: '#fde047',
        });
        ctx.testo(g, br.turbo ? '⚡ TURBO ATTIVO!' : '⚡ TURBO IN ARRIVO!', W / 2, 54, {
          dim: 30,
          colore: '#fef08a',
        });
      } else if (!br.bluAttivo) {
        const mancaBlu = Math.max(0, Math.ceil(T_BLU - tGioco));
        ctx.pannello(g, W / 2 - 235, 22, 470, 64, { r: 32 });
        ctx.testo(g, `🔴 Salta il rosso · 🔵 tra ${mancaBlu} s`, W / 2, 54, { dim: 27, colore: '#e0f2fe' });
      } else {
        ctx.pannello(g, W / 2 - 245, 22, 490, 64, { r: 32 });
        ctx.testo(g, '🔴 Salta · 🔵 Resta giù · ✖ Scappa', W / 2, 54, { dim: 27, colore: '#f8fafc' });
      }

      if (br.incroci.length && tGioco >= T_BLU && tGioco < T_BLU + 4) {
        ctx.testo(g, 'Attenzione alla forbice!', W / 2, 120, { dim: 34, colore: '#fde047' });
      }
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !q.vivo || finito) return;
      if (d && Array.isArray(d.j)) {
        const jx = clamp(Number(d.j[0]) || 0, -1, 1);
        const jy = clamp(Number(d.j[1]) || 0, -1, 1);
        const m = Math.hypot(jx, jy);
        q.jx = m > 1 ? jx / m : jx;
        q.jy = m > 1 ? jy / m : jy;
      }
      if (d && d.s) eseguiSalto(q);
    },

    bot(id, dt) {
      const q = perId.get(id);
      if (q && q.vivo && !finito) muoviBot(q, dt);
    },
  };
}
