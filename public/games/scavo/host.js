// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).
// Scavo Faraonico sulla TV: scena archeologica in celle ctx.griglia.
// REGOLA DI SEGRETEZZA: la TV NON mostra mai la griglia 16×12 né la posizione di reperti o dinamiti.

import { TAU, clamp } from '../../shared/util.js';
import {
  COLS, RIGHE, TOT_CELLE, DURATA, T_CAMERA_FARAONE, T_BLOCCO_BOOM,
  STRATO_PULITO, STRATO_SABBIA, STRATO_ROCCIA,
  coordDaIndice, indiceDaCoord, oggettoInCella,
  nuovoScavatore, aggiornaScavatore, progressoLastra,
  applicaPicconata, applicaSpazzolata, punteggioFinale, dettaglioFinale,
} from './regole.js';

export default {
  id: 'scavo',
  nome: 'Scavo Faraonico',
  emoji: '🏺',
  colore: '#d97706',
  descrizione: 'Spacca la roccia a colpi di piccone e spazzola via la sabbia col dito, ma non dissotterrare la dinamite!',
  comeSiGioca: [
    'Sul telefono dai colpi secchi (⛏️) per spaccare le croste di roccia e strofina col dito (🖌️) per spazzolare via la sabbia',
    'Libera i reperti d’oro sepolti (+2, +3 e +5 punti) per passare subito alla parete successiva!',
    'Occhio! Se sotto la sabbia intravedi il rosso di una 🧨 Dinamite, fermati subito lì o esploderà (-2 punti)!',
  ],
  controllo: 'scavo',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const seme = Math.floor(Math.random() * 1e9) || 1337;
  const celle = ctx.griglia(n, 48, 96, W - 96, H - 124, { rapporto: 1.35, spazio: 16 });

  let t = 0;
  let partito = false;
  let finito = false;
  let secondi = DURATA;
  let cameraAnnunciata = false;
  let ultimoTicAudio = 0;
  let ultimoSabbiaAudio = 0;

  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id,
    p,
    c: celle[i],
    s: nuovoScavatore(seme, 0, false),
    tPiccone: 0,
    tSpazzola: 0,
    tGioia: 0,
    tLampoBoom: 0,
    tPulito: 0,
    ultimoReperto: null, // { emoji, valore, t }
    fase: i * 1.7,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));

  const tempo = () => (partito ? ctx.tempo : 0);
  const cameraAttiva = () => tempo() >= T_CAMERA_FARAONE;

  const statoVista = (q) => ({
    seme,
    fase: finito ? 'fine' : partito ? 'via' : 'attesa',
    punti: q.s.punti,
    lastra: q.s.indiceLastra,
    reperti: q.s.repertiEstratti,
    cameraFaraone: q.s.lastra.cameraFaraone,
    blocco: Math.round(q.s.blocco * 10) / 10,
    resta: secondi,
  });

  // Invia vista iniziale già in crea(ctx) con { seme, fase: 'attesa' }.
  gioc.forEach((q) => ctx.vista(q.id, statoVista(q)));

  function inviaTel(q, extra = {}) {
    if (q.p.bot) return;
    ctx.invia(q.id, {
      punti: q.s.punti,
      lastra: q.s.indiceLastra,
      reperti: q.s.repertiEstratti,
      cameraFaraone: q.s.lastra.cameraFaraone,
      blocco: Math.round(q.s.blocco * 10) / 10,
      resta: secondi,
      ...extra,
    });
  }

  function centroParete(q) {
    return [q.c.x + q.c.w * 0.62, q.c.y + q.c.h * 0.66];
  }

  function gestisciEsito(q, esito) {
    if (!esito.ok) return;
    const [px, py] = centroParete(q);
    const sc = clamp(q.c.w / 420, 0.48, 1.15);

    if (esito.estratti.length) {
      q.tGioia = 0.9;
      let i = 0;
      for (const rep of esito.estratti) {
        q.ultimoReperto = { emoji: rep.emoji, valore: rep.valore, t };
        fx.particelle(px, py - 24 * sc, {
          n: 18,
          colori: ['#fde047', '#f59e0b', '#fef3c7', '#2dd4bf'],
          forma: 'stella',
          vel: 300 * sc,
          dim: 15 * sc,
          vita: 0.75,
        });
        fx.testo(px, py - (52 + i * 34) * sc, `+${rep.valore} ${rep.emoji}`, {
          colore: '#fde047',
          dim: Math.max(22, 34 * sc),
        });
        i++;
      }
      sfx.moneta();
    }

    if (esito.esplosioni.length) {
      q.tLampoBoom = T_BLOCCO_BOOM;
      fx.particelle(px, py, {
        n: 26,
        colori: ['#ef4444', '#f97316', '#334155', '#111827'],
        vel: 360 * sc,
        dim: 18 * sc,
        vita: 0.85,
      });
      fx.testo(px, py - 58 * sc, '💥 -2', {
        colore: '#ff4d6d',
        dim: Math.max(24, 38 * sc),
      });
      fx.scuoti(7);
      sfx.boom();
    }

    if (esito.cambioLastra) {
      q.tPulito = esito.scavoPulito ? 1.1 : 0.6;
      if (esito.scavoPulito) {
        fx.testo(q.c.x + q.c.w * 0.5, q.c.y + q.c.h * 0.44, '✨ Scavo Pulito! +1', {
          colore: '#fef08a',
          dim: Math.max(18, 26 * sc),
        });
        fx.particelle(px, py - 10 * sc, {
          n: 16,
          colori: ['#fde047', '#fff', '#f59e0b'],
          forma: 'stella',
          vel: 240 * sc,
          dim: 12 * sc,
          vita: 0.7,
        });
      }
      sfx.punto(Math.min(q.s.indiceLastra, 6));
    }

    inviaTel(q, {
      estratti: esito.estratti,
      esplosioni: esito.esplosioni,
      cambioLastra: esito.cambioLastra,
      scavoPulito: esito.scavoPulito,
      allertaDinamiti: esito.allertaDinamiti,
      strato: esito.cambioLastra ? undefined : esito.esplosioni.length || esito.estratti.length ? q.s.lastra.strato : undefined,
      oggettiStato: esito.cambioLastra ? undefined : q.s.lastra.oggetti.map((o) => [o.estratto ? 1 : 0, o.esplosa ? 1 : 0]),
    });
  }

  function faiPicconata(q, cx, cy) {
    if (!partito || finito) return;
    const esito = applicaPicconata(q.s, cx, cy, tempo());
    if (!esito.ok) return;
    q.tPiccone = 0.24;
    const [px, py] = centroParete(q);
    const sc = clamp(q.c.w / 420, 0.48, 1.15);
    if (esito.crepate.length) {
      fx.particelle(px + (Math.random() - 0.5) * 40 * sc, py, {
        n: 6,
        colori: ['#94a3b8', '#64748b', '#cbd5e1'],
        vel: 180 * sc,
        dim: 9 * sc,
        vita: 0.42,
      });
    }
    if (!esito.esplosioni.length && t - ultimoTicAudio > 0.08) {
      ultimoTicAudio = t;
      if (esito.crepate.length) sfx.colpo(0.35);
      else sfx.tic();
    }
    gestisciEsito(q, esito);
  }

  function faiSpazzolata(q, lista) {
    if (!partito || finito) return;
    const esito = applicaSpazzolata(q.s, lista, tempo());
    if (!esito.ok) return;
    q.tSpazzola = 0.22;
    const [px, py] = centroParete(q);
    const sc = clamp(q.c.w / 420, 0.48, 1.15);
    if (esito.pulite.length && Math.random() < 0.7) {
      fx.particelle(px + (Math.random() - 0.5) * 50 * sc, py + (Math.random() - 0.5) * 20 * sc, {
        n: 4,
        colori: ['#facc15', '#eab308', '#fef08a'],
        vel: 110 * sc,
        dim: 7 * sc,
        vita: 0.35,
        grav: 60,
      });
    }
    if (t - ultimoSabbiaAudio > 0.14 && !esito.estratti.length && !esito.esplosioni.length) {
      ultimoSabbiaAudio = t;
      sfx.tic();
    }
    gestisciEsito(q, esito);
  }

  function termina() {
    finito = true;
    secondi = 0;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = punteggioFinale(q.s);
      dettagli[q.id] = dettaglioFinale(q.s);
      ctx.vista(q.id, statoVista(q));
    }
    sfx.fanfara();
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // -------------------------------------------------------------------------
  // BOT CPU: una sola difficoltà, onesto (guarda solo strato e celle già scoperte === 0).

  function pensaBot(q, dt) {
    if (!partito || finito || q.s.blocco > 0 || q.s.transizione > 0) return;
    const m = ctx.cpu(q.id).mem;
    if (m.t == null) m.t = Math.random() * 0.15 + 0.05;
    m.t -= dt;
    if (m.t > 0) return;
    m.t = 0.13 + Math.random() * 0.07;

    const lastra = q.s.lastra;
    const strato = lastra.strato;
    const distratto = Math.random() < 0.15;

    // 1. Segna celle già scoperte che contengono reperti buoni (da continuare) o dinamiti (da evitare).
    const viciniReperto = [];
    const evitare = new Set();

    for (let y = 0; y < RIGHE; y++) {
      for (let x = 0; x < COLS; x++) {
        const idx = y * COLS + x;
        if (strato[idx] !== STRATO_PULITO) continue;
        const obj = oggettoInCella(lastra, x, y);
        if (!obj) continue;
        if (obj.tipo === 'dinamite' && !obj.esplosa) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const ni = indiceDaCoord(x + dx, y + dy);
              if (ni >= 0) evitare.add(ni);
            }
          }
        } else if (obj.tipo !== 'dinamite' && !obj.estratto) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ni = indiceDaCoord(x + dx, y + dy);
            if (ni >= 0 && strato[ni] > STRATO_PULITO) viciniReperto.push(ni);
          }
        }
      }
    }

    let scelto = -1;
    if (viciniReperto.length) {
      const sicuri = distratto ? viciniReperto : viciniReperto.filter((i) => !evitare.has(i));
      const pool = sicuri.length ? sicuri : viciniReperto;
      scelto = pool[Math.floor(Math.random() * pool.length)];
    } else {
      const coperti = [];
      for (let i = 0; i < TOT_CELLE; i++) {
        if (strato[i] > STRATO_PULITO && (distratto || !evitare.has(i))) coperti.push(i);
      }
      if (!coperti.length) {
        for (let i = 0; i < TOT_CELLE; i++) if (strato[i] > STRATO_PULITO) coperti.push(i);
      }
      if (coperti.length) scelto = coperti[Math.floor(Math.random() * coperti.length)];
    }

    if (scelto < 0) return;
    const [cx, cy] = coordDaIndice(scelto);

    if (strato[scelto] === STRATO_ROCCIA) {
      faiPicconata(q, cx, cy);
    } else {
      // Spazzolata di 2–4 celle di sabbia contigue.
      const quante = 2 + Math.floor(Math.random() * 3);
      const gruppo = [scelto];
      let cur = scelto;
      for (let k = 1; k < quante; k++) {
        const [x, y] = coordDaIndice(cur);
        const passi = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const cand = [];
        for (const [dx, dy] of passi) {
          const ni = indiceDaCoord(x + dx, y + dy);
          if (ni >= 0 && strato[ni] === STRATO_SABBIA && !gruppo.includes(ni) && (distratto || !evitare.has(ni))) {
            cand.push(ni);
          }
        }
        if (!cand.length) break;
        cur = cand[Math.floor(Math.random() * cand.length)];
        gruppo.push(cur);
      }
      faiSpazzolata(q, gruppo);
    }
  }

  // -------------------------------------------------------------------------
  // Disegno TV (1920×1080) — nessuna mappa segreta visibile!

  function disegnaSfondo(g) {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1c1208');
    sky.addColorStop(0.58, '#2d190c');
    sky.addColorStop(1, '#3b2110');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // Stelline e luna del deserto
    g.fillStyle = 'rgba(254,243,199,0.55)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 197 + 41) % W;
      const sy = (i * 89 + 23) % 360;
      const r = 1.2 + ((i * 7) % 3) * 0.8;
      g.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
      g.beginPath();
      g.arc(sx, sy, r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;

    // Piramidi stilizzate in silhouette
    const piramide = (cx, baseY, baseW, h, c1, c2) => {
      g.fillStyle = c1;
      g.beginPath();
      g.moveTo(cx, baseY - h);
      g.lineTo(cx - baseW / 2, baseY);
      g.lineTo(cx + baseW * 0.08, baseY);
      g.closePath();
      g.fill();
      g.fillStyle = c2;
      g.beginPath();
      g.moveTo(cx, baseY - h);
      g.lineTo(cx + baseW * 0.08, baseY);
      g.lineTo(cx + baseW / 2, baseY);
      g.closePath();
      g.fill();
    };
    piramide(310, H - 120, 420, 230, '#45240e', '#241206');
    piramide(1570, H - 110, 490, 270, '#4d2810', '#241206');
    piramide(980, H - 135, 360, 195, '#3b1e0c', '#1c0e05');

    // Dune sabbiose basse
    g.fillStyle = '#5c3114';
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, H - 110);
    g.quadraticCurveTo(480, H - 170, 980, H - 105);
    g.quadraticCurveTo(1460, H - 55, W, H - 120);
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    // Bagliore caldo quando è attiva la Camera del Faraone
    if (cameraAttiva()) {
      const pulse = 0.08 + 0.05 * Math.sin(t * 5);
      g.fillStyle = `rgba(250,204,21,${pulse})`;
      g.fillRect(0, 0, W, H);
    }
  }

  function disegnaCella(g, q, leader) {
    const { x, y, w, h } = q.c;
    const sc = clamp(w / 420, 0.45, 1.15);
    const r = Math.max(12, 22 * sc);
    const boom = q.tLampoBoom > 0;

    // Cornice pannello
    const sfondo = boom
      ? `rgba(185,28,28,${0.45 + 0.25 * Math.sin(t * 36)})`
      : leader
        ? 'rgba(217,119,6,0.28)'
        : 'rgba(28,18,8,0.72)';
    ctx.pannello(g, x, y, w, h, {
      r,
      colore: sfondo,
      bordo: boom ? '#ff4d6d' : leader ? '#fde047' : q.p.colore,
      lw: leader || boom ? 5 : 3,
    });

    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.clip();

    // Intestazione: Nome, badge Lastra #k, Punteggio
    const pad = Math.max(8, 14 * sc);
    const topY = y + pad + 14 * sc;
    ctx.testo(g, `${leader ? '👑 ' : ''}${q.p.nome}`, x + pad, topY, {
      dim: Math.max(15, 23 * sc),
      allinea: 'left',
      colore: '#fef3c7',
      maxW: w * 0.46,
    });

    // Badge Lastra
    const badgeTxt = `Lastra #${q.s.indiceLastra + 1}${q.s.lastra.cameraFaraone ? ' 🌟' : ''}`;
    const bx = x + w * 0.56;
    ctx.testo(g, badgeTxt, bx, topY, {
      dim: Math.max(12, 16 * sc),
      colore: q.s.lastra.cameraFaraone ? '#fde047' : '#fcd34d',
      bordo: 2,
    });

    // Punteggio grande in alto a destra
    ctx.testo(g, `${q.s.punti}`, x + w - pad, topY + 2 * sc, {
      dim: Math.max(20, 36 * sc),
      allinea: 'right',
      colore: leader ? '#fde047' : '#ffffff',
    });

    // La Mensola del Museo (trofei estratti accumulati)
    const shelfY = y + 48 * sc;
    const shelfH = Math.max(24, 34 * sc);
    g.fillStyle = 'rgba(120,53,15,0.55)';
    g.strokeStyle = 'rgba(253,224,71,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(x + pad, shelfY, w - pad * 2, shelfH, 8 * sc);
    g.fill();
    g.stroke();

    const museo = q.s.repertiMuseo;
    if (museo.length === 0) {
      ctx.testo(g, 'Mensola del Museo', x + w / 2, shelfY + shelfH / 2 + 1, {
        dim: Math.max(10, 13 * sc),
        colore: 'rgba(254,243,199,0.45)',
        bordo: 0,
      });
    } else {
      const maxIcone = Math.max(4, Math.floor((w - pad * 3) / (24 * sc)));
      const mostra = museo.slice(-maxIcone);
      const passo = Math.min(28 * sc, (w - pad * 3) / Math.max(1, mostra.length));
      const startX = x + pad * 1.4 + passo * 0.5;
      for (let i = 0; i < mostra.length; i++) {
        ctx.testo(g, mostra[i].emoji, startX + i * passo, shelfY + shelfH / 2 + 1, {
          dim: Math.max(14, 22 * sc),
          bordo: 0,
        });
      }
      if (museo.length > maxIcone) {
        ctx.testo(g, `+${museo.length - maxIcone}`, x + w - pad * 1.5, shelfY + shelfH / 2 + 1, {
          dim: Math.max(10, 13 * sc),
          allinea: 'right',
          colore: '#fde047',
          bordo: 1,
        });
      }
    }

    // Blocco di parete egizia decorativa (nessuna posizione segreta!)
    const muroX = x + w * 0.36;
    const muroY = shelfY + shelfH + 14 * sc;
    const muroW = w * 0.64 - pad;
    const muroH = Math.max(46, h - (muroY - y) - 34 * sc);

    const wallGrad = g.createLinearGradient(muroX, muroY, muroX, muroY + muroH);
    wallGrad.addColorStop(0, '#92400e');
    wallGrad.addColorStop(0.5, '#78350f');
    wallGrad.addColorStop(1, '#451a03');
    g.fillStyle = wallGrad;
    g.strokeStyle = boom ? '#ef4444' : '#d97706';
    g.lineWidth = Math.max(2, 3 * sc);
    g.beginPath();
    g.roundRect(muroX, muroY, muroW, muroH, 12 * sc);
    g.fill();
    g.stroke();

    // Motivo decorativo astratto di mattoni egizi (solo scena, nessuna info segreta)
    g.strokeStyle = 'rgba(254,243,199,0.12)';
    g.lineWidth = 1.5;
    for (let ry = 1; ry < 4; ry++) {
      const ly = muroY + (muroH * ry) / 4;
      g.beginPath();
      g.moveTo(muroX + 6 * sc, ly);
      g.lineTo(muroX + muroW - 6 * sc, ly);
      g.stroke();
    }

    // Nuvoletta di sabbia quando spazzola
    if (q.tSpazzola > 0) {
      g.fillStyle = 'rgba(250,204,21,0.28)';
      for (let i = 0; i < 4; i++) {
        const px = muroX + muroW * (0.25 + 0.5 * ((i * 0.31 + t * 2) % 1));
        const py = muroY + muroH * (0.35 + 0.35 * Math.sin(t * 9 + i));
        g.beginPath();
        g.arc(px, py, (10 + i * 3) * sc, 0, TAU);
        g.fill();
      }
    }

    // Reperto appena estratto che brilla sopra la parete
    if (q.ultimoReperto && t - q.ultimoReperto.t < 1.1) {
      const k = (t - q.ultimoReperto.t) / 1.1;
      ctx.testo(g, q.ultimoReperto.emoji, muroX + muroW / 2, muroY + muroH * (0.45 - k * 0.25), {
        dim: Math.max(24, 48 * sc),
        bordo: 0,
      });
    } else if (boom) {
      // Fuliggine / cratere fumoso sulla parete
      g.fillStyle = 'rgba(15,23,42,0.55)';
      g.beginPath();
      g.arc(muroX + muroW / 2, muroY + muroH / 2, Math.min(muroW, muroH) * 0.32, 0, TAU);
      g.fill();
      ctx.testo(g, '💥', muroX + muroW / 2, muroY + muroH / 2, {
        dim: Math.max(22, 46 * sc),
        bordo: 0,
      });
    } else {
      const prog = progressoLastra(q.s.lastra);
      ctx.testo(g, `🔎 ${prog.trovati}/${prog.totali}`, muroX + muroW / 2, muroY + muroH / 2, {
        dim: Math.max(16, 26 * sc),
        colore: '#fef3c7',
      });
    }

    // Barra di avanzamento della lastra corrente
    const prog = progressoLastra(q.s.lastra);
    const barY = muroY + muroH + 10 * sc;
    const barH = Math.max(8, 12 * sc);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.roundRect(muroX, barY, muroW, barH, barH / 2);
    g.fill();
    const frac = prog.totali ? prog.trovati / prog.totali : 0;
    if (frac > 0) {
      g.fillStyle = q.tPulito > 0 ? '#fde047' : '#f59e0b';
      g.beginPath();
      g.roundRect(muroX, barY, muroW * frac, barH, barH / 2);
      g.fill();
    }

    // Avatar esploratore a sinistra della parete
    const ax = x + w * 0.19;
    const ay = y + h - 10 * sc;
    const alto = Math.min(h * 0.56, w * 0.35);
    const ondeggia = q.tSpazzola > 0 ? Math.sin(t * 24 + q.fase) * 4 * sc : 0;
    let posa = { pose: 'idle', espr: 'felice', look: [0.8, 0] };
    if (boom) posa = { pose: 'hit', espr: 'stordito' };
    else if (finito) posa = { pose: leader ? 'cheer' : 'idle', espr: leader ? 'felice' : null };
    else if (q.tGioia > 0) posa = { pose: 'cheer', espr: 'felice' };
    else if (q.tPiccone > 0) posa = { pose: 'pugno', dir: 0, espr: 'arrabbiato' };
    else if (q.tSpazzola > 0) posa = { pose: 'point', espr: 'felice', look: [0.9, 0.2] };

    ctx.avatar(g, q.p.av, ax + ondeggia, ay, alto, { t, ...posa });

    if (boom) {
      g.fillStyle = 'rgba(20,15,20,0.48)';
      g.beginPath();
      g.arc(ax, ay - alto * 0.71, alto * 0.2, 0, TAU);
      g.fill();
    }

    g.restore();
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach((q) => ctx.vista(q.id, statoVista(q)));
    },

    aggiorna(dt) {
      t += dt;
      for (const q of gioc) {
        q.tPiccone = Math.max(0, q.tPiccone - dt);
        q.tSpazzola = Math.max(0, q.tSpazzola - dt);
        q.tGioia = Math.max(0, q.tGioia - dt);
        q.tLampoBoom = Math.max(0, q.tLampoBoom - dt);
        q.tPulito = Math.max(0, q.tPulito - dt);
        if (partito && !finito) aggiornaScavatore(q.s, dt);
      }
      if (!partito || finito) return;

      const tt = tempo();
      if (!cameraAnnunciata && tt >= T_CAMERA_FARAONE) {
        cameraAnnunciata = true;
        sfx.fanfara();
        fx.lampo('#fde047', 0.28);
        gioc.forEach((q) => inviaTel(q, { cameraAnnuncio: 1 }));
      }

      const s = Math.max(0, Math.ceil(DURATA - tt));
      if (s !== secondi) {
        secondi = s;
        if (s > 0 && s <= 5) sfx.bip();
        gioc.forEach((q) => inviaTel(q));
      }

      if (tt >= DURATA) termina();
    },

    disegna(g) {
      disegnaSfondo(g);
      const maxPunti = Math.max(...gioc.map((q) => q.s.punti));
      for (const q of gioc) disegnaCella(g, q, maxPunti > 0 && q.s.punti === maxPunti);

      const resta = DURATA - tempo();
      ctx.barraTempo(g, resta, DURATA, { y: 20 });
      if (partito && cameraAttiva()) {
        const acceso = Math.floor(t * 4) % 2 === 0;
        ctx.testo(g, '🌟 CAMERA DEL FARAONE! SCARABEI D’ORO EXTRA!', W / 2, 68, {
          dim: 38,
          colore: acceso ? '#fde047' : '#fef3c7',
        });
      } else {
        ctx.testo(g, '🏺 Piccona la roccia, spazzola la sabbia, evita la dinamite!', W / 2, 68, {
          dim: 34,
          colore: '#fef3c7',
        });
      }
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || !partito || finito) return;
      if (Array.isArray(d.p) && d.p.length >= 2) faiPicconata(q, d.p[0], d.p[1]);
      else if (Array.isArray(d.s)) faiSpazzolata(q, d.s);
    },

    bot(id, dt) {
      const q = perId.get(id);
      if (q) pensaBot(q, dt);
    },
  };
}
