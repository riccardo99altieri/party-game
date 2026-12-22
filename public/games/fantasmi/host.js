// 👻 Raggi X — schermo principale (TV 1920×1080) e bot CPU onesti.
// Sulla TV i fantasmi e le trappole sono INVISIBILI: si vedono solo i mobili
// che tremano in modo identico e lievi orme di passaggio sul tappeto.
// Le lenti private degli altri giocatori NON si vedono mai sulla TV!

import { TAU, clamp, ease } from '../../shared/util.js';
import {
  DURATA,
  T_MEZZANOTTE,
  SALA,
  MOBILI,
  MOBILE_PER_ID,
  R_LENTE,
  R_CATTURA,
  CD_SPARO,
  T_CORTOCIRCUITO,
  ASPECT,
  aPixel,
  distanzaSala,
  creaMondo,
  passoMondo,
  spostaLente,
  vistaPubblicaTv,
  dentroLente,
  cattura,
  risultati,
} from './regole.js';

export default {
  id: 'fantasmi',
  nome: 'Raggi X',
  emoji: '👻',
  colore: '#10b981',
  descrizione: 'Guarda sulla TV quali mobili tremano, controllali col tuo Scanner a Raggi X privato e cattura i fantasmi evitando le trappole!',
  comeSiGioca: [
    '👀 Sulla TV i fantasmi sono invisibili: guarda quali mobili tremano o lasciano orme',
    '📱 Muovi la lente verde a raggi X sul telefono per svelare cosa c’è davvero lì sotto',
    '⚡ Premi CATTURA!: 👻 Fantasma +1 · 👑 Re d’Oro +3 · 💣 Trappola −2 e scanner fritto 2 s',
    '🔔 Negli ultimi 15 secondi scatta Mezzanotte: raddoppiano i fantasmi e ci sono 2 Re d’Oro!',
  ],
  controllo: 'scanner',
  crea,
};

const r3 = (v) => Math.round(v * 1000) / 1000;
const r1 = (v) => Math.round(v * 10) / 10;

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const ids = ctx.giocatori.map((p) => p.id);
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const mondo = creaMondo({ ids });

  let tVis = 0;
  let tStream = 0;
  let tPolvere = 0;
  let iniziato = false;
  let finito = false;
  let banner = null; // { testo, colore, t, dur }
  const ultimaLenteInviata = new Map(); // id -> [u, v]
  const animGioc = new Map(); // id -> { esito, t, pos }
  const postazioni = calcolaPostazioni(ctx.giocatori, W, H);
  const sfondo = disegnaSfondo(W, H);

  // Stato vista iniziale per i telefoni (subito in crea(), MAI con le entità della sala!).
  function vistaPer(id) {
    const g = mondo.giocatori.get(id);
    return {
      mobili: MOBILI,
      rLente: R_LENTE,
      rCattura: R_CATTURA,
      cdMax: CD_SPARO,
      bloccoMax: T_CORTOCIRCUITO,
      lente: [r3(g.u), r3(g.v)],
      punti: g.punti,
      cd: r1(g.cd),
      blocco: r1(g.blocco),
      resta: r1(Math.max(0, DURATA - mondo.t)),
      mezzanotte: mondo.mezzanotteAttivata,
      finito,
    };
  }

  for (const p of ctx.giocatori) {
    if (!p.bot) ctx.vista(p.id, vistaPer(p.id));
    else ctx.vista(p.id, { punti: 0, resta: DURATA, finito: false });
  }

  // Manda a un singolo telefono umano SOLO le entità attualmente dentro la sua lente.
  function inviaLente(id, forza = false) {
    const p = perId.get(id);
    if (!p || p.bot) return;
    const g = mondo.giocatori.get(id);
    if (!g) return;
    const prev = ultimaLenteInviata.get(id);
    if (!forza && prev && distanzaSala(prev[0], prev[1], g.u, g.v) < 0.01) return;
    ultimaLenteInviata.set(id, [g.u, g.v]);
    // In cortocircuito lo scanner frigge: non rivela nulla finché non si riprende!
    const visibili = g.blocco > 0 ? [] : dentroLente(mondo, g.u, g.v).map((e) => [r3(e.x), r3(e.y), e.tipo, e.id]);
    ctx.invia(id, {
      l: visibili,
      s: r1(Math.max(0, DURATA - mondo.t)),
      pt: g.punti,
      cd: Math.round(g.cd * 100) / 100,
      bl: Math.round(g.blocco * 100) / 100,
      mz: mondo.mezzanotteAttivata ? 1 : 0,
    });
  }

  function gestisciCattura(id, u, v) {
    if (!iniziato || finito) return;
    const ris = cattura(mondo, id, u, v);
    const p = perId.get(id);
    if (!p) return;
    const [tx, ty] = aPixel(ris.x ?? u, ris.y ?? v);

    if (ris.esito === 'preso') {
      const haRe = ris.presi.some((e) => e.tipo === 're');
      sfx.zap();
      sfx.moneta();
      if (haRe) {
        sfx.ding();
        fx.scuoti(7);
        fx.particelle(tx, ty, { n: 28, colori: ['#fde047', '#f59e0b', '#ffffff', '#fef08a'], vel: 360, grav: 120, vita: 0.75, forma: 'stella', dim: 14 });
        fx.testo(tx, ty - 42, `👑 +${ris.punti}`, { colore: '#fde047', dim: 50, vita: 1.0 });
      } else {
        fx.particelle(tx, ty, { n: 18, colori: ['#67e8f9', '#a5f3fc', '#34d399', '#ffffff'], vel: 260, grav: 80, vita: 0.55, forma: 'stella', dim: 11 });
        fx.testo(tx, ty - 38, `+${ris.punti}`, { colore: '#67e8f9', dim: 42, vita: 0.9 });
      }
      fx.anello(tx, ty, { colore: haRe ? '#fde047' : '#34d399', max: 110, vita: 0.45, lw: 7 });
      animGioc.set(id, { esito: 'preso', t: 0.9 });
    } else if (ris.esito === 'trappola') {
      sfx.boom();
      fx.scuoti(16);
      fx.lampo('rgba(239,68,68,0.45)', 0.22);
      fx.particelle(tx, ty, { n: 32, colori: ['#ef4444', '#a855f7', '#f97316', '#fde047'], vel: 440, grav: 240, vita: 0.8, forma: 'cerchio', dim: 15 });
      fx.anello(tx, ty, { colore: '#ef4444', max: 170, vita: 0.55, lw: 12 });
      fx.testo(tx, ty - 44, ris.punti < 0 ? `KABOOM! ${ris.punti}` : 'KABOOM!', { colore: '#ff6b6b', dim: 48, vita: 1.1 });
      animGioc.set(id, { esito: 'trappola', t: 1.2 });
    } else if (ris.esito === 'vuoto') {
      sfx.zap();
      fx.particelle(tx, ty, { n: 10, colori: ['#cbd5e1', p.colore, '#ffffff'], vel: 190, grav: 280, vita: 0.35, dim: 7 });
      fx.anello(tx, ty, { colore: 'rgba(255,255,255,0.65)', max: 55, vita: 0.28, lw: 4 });
      animGioc.set(id, { esito: 'vuoto', t: 0.4 });
    }

    if (!p.bot && ris.esito !== 'no' && ris.esito !== 'bloccato' && ris.esito !== 'ricarica') {
      ctx.invia(id, {
        ev: ris.esito,
        dp: ris.punti,
        pt: ris.totale,
        cd: r1(ris.cd),
        bl: r1(ris.blocco),
        re: ris.presi.some((e) => e.tipo === 're') ? 1 : 0,
      });
      inviaLente(id, true);
    }
  }

  function termina() {
    if (finito) return;
    finito = true;
    for (const p of ctx.giocatori) {
      if (!p.bot) ctx.vista(p.id, vistaPer(p.id));
    }
    ctx.fine(risultati(mondo));
  }

  // ---------------------------------------------------------------------------
  // Bot CPU onesti (regola d'oro: SOLO vistaPubblicaTv + dentroLente quando arriva!)

  function bot(id, dt) {
    if (!iniziato || finito) return;
    const g = mondo.giocatori.get(id);
    if (!g) return;
    const cpu = ctx.cpu(id);
    const mem = cpu.mem;

    if (!mem.init) {
      mem.init = true;
      mem.obiettivo = null; // { x, y, mobileId, daOrma }
      mem.attesaReazione = cpu.reazione(0.8);
      mem.tempoEsame = 0;
      mem.evita = new Map(); // mobileId -> scadenza (per evitare trappole o colpi altrui)
      mem.decisoImpulso = false;
      mem.tProssimoCambio = 0;
    }

    // Aggiorna memorie di evitamento.
    for (const [mid, fino] of mem.evita) {
      if (mondo.t >= fino) mem.evita.delete(mid);
    }

    // Se in cortocircuito, aspetta frustrato.
    if (g.blocco > 0) {
      mem.obiettivo = null;
      mem.tempoEsame = 0;
      return;
    }

    // Osserva gli indizi PUBBLICI sulla TV (zero accesso a mondo.entita!).
    const tv = vistaPubblicaTv(mondo);

    // Evita i mobili dove qualcun altro ha appena sparato un colpo (specie se trappola!).
    for (const r of tv.raggi) {
      if (r.idGiocatore === id) continue;
      const vic = trovaMobileVicino(r.tx, r.ty);
      if (vic) {
        const durataEvita = r.esito === 'trappola' ? cpu.per(2.0, 4.5, 7.5) : 1.5;
        if (!mem.evita.has(vic.id) || mem.evita.get(vic.id) < mondo.t + durataEvita) {
          mem.evita.set(vic.id, mondo.t + durataEvita);
        }
      }
    }

    // Velocità umana di scorrimento della lente sul telefono.
    const velLente = cpu.per(0.42, 0.72, 1.08);
    // Probabilità di sparare d'impulso appena arriva sul mobile prima di leggere bene la lente!
    const probImpulso = cpu.per(0.24, 0.09, 0.02);

    // Scegli un nuovo indizio dalla TV se non ne hai uno o se si è fermato.
    mem.attesaReazione -= dt;
    mem.tProssimoCambio -= dt;
    const scossiSet = new Set(tv.mobiliScossi.map((m) => m.id));

    const serveNuovo =
      !mem.obiettivo ||
      (!mem.obiettivo.daOrma && mem.obiettivo.mobileId && !scossiSet.has(mem.obiettivo.mobileId)) ||
      (mem.obiettivo.mobileId && mem.evita.has(mem.obiettivo.mobileId)) ||
      mem.tProssimoCambio <= 0;

    if (serveNuovo && mem.attesaReazione <= 0) {
      mem.obiettivo = scegliIndizioTv(tv, g, mem.evita, cpu);
      mem.tempoEsame = 0;
      mem.decisoImpulso = cpu.prob(probImpulso);
      mem.attesaReazione = cpu.reazione(cpu.per(0.95, 0.75, 0.55));
      mem.tProssimoCambio = cpu.num(2.6, 4.8);
    }

    if (!mem.obiettivo) return;

    // Muovi la lente in modo fluido verso l'indizio scelto sulla TV.
    const d = distanzaSala(g.u, g.v, mem.obiettivo.x, mem.obiettivo.y);
    if (d > 0.015) {
      const passo = Math.min(d, velLente * dt);
      const nx = g.u + ((mem.obiettivo.x - g.u) / d) * passo;
      const ny = g.v + ((mem.obiettivo.y - g.v) / d) * passo;
      spostaLente(mondo, id, nx, ny);
    }

    // Se la lente è arrivata sul posto, esamina ciò che la lente privata svela.
    const arrivato = d <= R_LENTE * 0.78;
    if (!arrivato) return;

    // Colpo impulsivo (tipico di Facile): spara appena vede tremare il mobile!
    if (mem.decisoImpulso && g.cd <= 0 && !mem.obiettivo.daOrma) {
      mem.decisoImpulso = false;
      const ex = g.u + cpu.errore(cpu.per(0.03, 0.015, 0.008));
      const ey = g.v + cpu.errore(cpu.per(0.03, 0.015, 0.008));
      gestisciCattura(id, ex, ey);
      mem.obiettivo = null;
      mem.attesaReazione = cpu.reazione(0.8);
      return;
    }

    // Tempo umano di riconoscimento visivo nella lente.
    if (mem.tempoEsame === 0) {
      mem.tempoEsame = cpu.pensa(0.18, 0.45);
    }
    mem.tempoEsame -= dt;
    if (mem.tempoEsame > 0) return;

    // ORA legge dentroLente (onesto: vede solo sotto la sua lente!).
    const visti = dentroLente(mondo, g.u, g.v);
    if (!visti.length) {
      // Nessuna entità qui sotto (o è scappata): cerca un altro mobile.
      if (mem.obiettivo.mobileId) mem.evita.set(mem.obiettivo.mobileId, mondo.t + 1.2);
      mem.obiettivo = null;
      mem.attesaReazione = cpu.reazione(0.5);
      return;
    }

    const trappola = visti.find((e) => e.tipo === 'trappola');
    if (trappola) {
      // I bot più bravi riconoscono subito la trappola e cambiano mobile!
      if (mem.obiettivo.mobileId) {
        mem.evita.set(mem.obiettivo.mobileId, mondo.t + cpu.per(2.8, 5.5, 8.5));
      }
      mem.obiettivo = null;
      mem.attesaReazione = cpu.reazione(0.55);
      return;
    }

    // C'è un fantasma o un Re d'Oro: centra e premi CATTURA!
    const bersaglio = visti.find((e) => e.tipo === 're') || visti[0];
    const distB = distanzaSala(g.u, g.v, bersaglio.x, bersaglio.y);
    if (distB > R_CATTURA * 0.55) {
      const passo = Math.min(distB, velLente * dt);
      spostaLente(mondo, id, g.u + ((bersaglio.x - g.u) / distB) * passo, g.v + ((bersaglio.y - g.v) / distB) * passo);
      return;
    }

    if (g.cd <= 0) {
      const ex = bersaglio.x + cpu.errore(cpu.per(0.032, 0.015, 0.006));
      const ey = bersaglio.y + cpu.errore(cpu.per(0.032, 0.015, 0.006));
      gestisciCattura(id, ex, ey);
      mem.obiettivo = null;
      mem.attesaReazione = cpu.reazione(cpu.per(0.95, 0.7, 0.45));
    }
  }

  function trovaMobileVicino(u, v) {
    let best = null;
    let bd = 0.14;
    for (const m of MOBILI) {
      const d = distanzaSala(u, v, m.x, m.y);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  }

  function scegliIndizioTv(tv, g, evita, cpu) {
    // 🔥 Difficile nota molto di più le scie di orme fresche sul tappeto (spesso il Re d'Oro!).
    if (tv.orme.length > 0 && cpu.prob(cpu.per(0.15, 0.45, 0.85))) {
      const fresca = tv.orme[tv.orme.length - 1];
      return {
        x: clamp(fresca.x + Math.cos(fresca.a) * 0.04, 0.06, 0.94),
        y: clamp(fresca.y + Math.sin(fresca.a) * 0.04 * ASPECT, 0.08, 0.90),
        mobileId: null,
        daOrma: true,
      };
    }

    // Altrimenti sceglie uno dei mobili che stanno tremando sulla TV.
    const candidati = tv.mobiliScossi
      .map((s) => MOBILE_PER_ID.get(s.id))
      .filter((m) => m && !evita.has(m.id));
    if (!candidati.length) {
      // Se tutti i mobili tremanti sono "evitati", sceglie comunque il più lontano dall'ultimo.
      const tutti = tv.mobiliScossi.map((s) => MOBILE_PER_ID.get(s.id)).filter(Boolean);
      if (!tutti.length) return null;
      const m = cpu.scegli(tutti);
      return { x: m.x, y: m.y, mobileId: m.id, daOrma: false };
    }

    // Preferisce mobili vicini alla propria lente, con un po' di varietà.
    candidati.sort((a, b) => distanzaSala(g.u, g.v, a.x, a.y) - distanzaSala(g.u, g.v, b.x, b.y));
    const pool = candidati.slice(0, Math.max(1, cpu.per(candidati.length, 3, 2)));
    const scelto = cpu.scegli(pool);
    return {
      x: scelto.x + cpu.errore(0.015),
      y: scelto.y + cpu.errore(0.015),
      mobileId: scelto.id,
      daOrma: false,
    };
  }

  // ---------------------------------------------------------------------------
  // Disegno sulla TV (1920×1080)

  function disegna(g) {
    tVis = Math.max(tVis, mondo.t);
    const tv = vistaPubblicaTv(mondo);
    const scossiSet = new Set(tv.mobiliScossi.map((m) => m.id));

    // 1. Sfondo fisso del salone della villa (parquet, tappeto bordeaux, finestre lunari)
    g.drawImage(sfondo, 0, 0);

    // 2. Atmosfera di Mezzanotte negli ultimi 15 s
    if (tv.mezzanotte) {
      const pulse = 0.08 + 0.05 * Math.sin(tVis * 6);
      g.fillStyle = `rgba(16, 185, 129, ${pulse})`;
      g.fillRect(SALA.x, SALA.y, SALA.w, SALA.h);
    }

    // 3. Orme ectoplasmatiche leggere sul tappeto/parquet (senza rivelare il tipo!)
    disegnaOrme(g, tv.orme);

    // 4. I 12 arredi del salone ordinati per profondità Y (con tremolio ambiguo identico per tutti!)
    const ordinati = [...MOBILI].sort((a, b) => a.y - b.y);
    for (let i = 0; i < ordinati.length; i++) {
      const m = ordinati[i];
      disegnaMobile(g, m, tVis, scossiSet.has(m.id), i);
    }

    // 5. Raggi protonici sparati dai giocatori (solo quando premono CATTURA!)
    disegnaRaggi(g, tv.raggi);

    // 6. Entità svelate DOPO la cattura o l'esplosione
    disegnaRivelati(g, tv.rivelati);

    // 7. Fila degli acchiappafantasmi in basso con zainetto protonico
    disegnaGiocatori(g);

    // 8. HUD in alto
    disegnaHud(g, tv);

    // 9. Banner Mezzanotte
    if (banner && tVis - banner.t < banner.dur) {
      const eta = tVis - banner.t;
      g.save();
      g.globalAlpha = clamp((banner.dur - eta) / 0.45, 0, 1);
      const s = ease.outBack(clamp(eta / 0.35, 0, 1));
      g.translate(W / 2, 230);
      g.scale(s, s);
      ctx.pannello(g, -540, -48, 1080, 96, { r: 48, colore: 'rgba(6, 40, 32, 0.90)', bordo: '#34d399', lw: 5 });
      ctx.testo(g, banner.testo, 0, 2, { dim: 44, colore: banner.colore, maxW: 1020 });
      g.restore();
    }
  }

  function disegnaOrme(g, orme) {
    for (const o of orme) {
      const [px, py] = aPixel(o.x, o.y);
      g.save();
      g.translate(px, py);
      g.rotate(o.a);
      g.globalAlpha = o.k * 0.55;
      // Orma eterea pallida e misteriosa (bianco-azzurrina neutra)
      g.fillStyle = '#dbeafe';
      g.shadowColor = '#93c5fd';
      g.shadowBlur = 10;
      g.beginPath();
      g.ellipse(0, o.lato * 8, 11, 5.5, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(10, o.lato * 8, 3.5, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  function disegnaRaggi(g, raggi) {
    for (const r of raggi) {
      const p = perId.get(r.idGiocatore);
      const post = postazioni.get(r.idGiocatore);
      if (!p || !post) continue;
      const [tx, ty] = aPixel(r.tx, r.ty);
      const sx = post.x;
      const sy = post.y - 38 * post.scala;
      const dx = tx - sx;
      const dy = ty - sy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const segs = 12;

      const punti = [[sx, sy]];
      for (let i = 1; i < segs; i++) {
        const k = i / segs;
        const jitter = Math.sin(tVis * 65 + i * 2.3 + r.k * 20) * (18 * r.k);
        punti.push([sx + dx * k + nx * jitter, sy + dy * k + ny * jitter]);
      }
      punti.push([tx, ty]);

      g.save();
      g.globalAlpha = clamp(r.k * 1.3, 0, 1);
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // Alone esterno col colore del giocatore
      g.strokeStyle = p.colore;
      g.lineWidth = 22 * r.k + 4;
      g.shadowColor = p.colore;
      g.shadowBlur = 24;
      g.beginPath();
      punti.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();

      // Nucleo elettrico brillante
      g.strokeStyle = r.esito === 'trappola' ? '#fca5a5' : r.esito === 're' ? '#fef08a' : '#e0f2fe';
      g.lineWidth = 8 * r.k + 2;
      g.shadowBlur = 10;
      g.beginPath();
      punti.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();

      // Cerchio d'impatto al bersaglio
      g.fillStyle = r.esito === 'trappola' ? 'rgba(239,68,68,0.45)' : 'rgba(52,211,153,0.35)';
      g.beginPath();
      g.arc(tx, ty, 34 * (1.2 - r.k * 0.4), 0, TAU);
      g.fill();
      g.restore();
    }
  }

  function disegnaRivelati(g, rivelati) {
    for (const c of rivelati) {
      const [bx, by] = aPixel(c.x, c.y);
      const post = postazioni.get(c.idGiocatore);
      const p = perId.get(c.idGiocatore);
      const progr = 1 - c.k;

      g.save();
      if (c.tipo === 'trappola') {
        // Esplosione del Poltergeist rosso/viola
        const s = ease.outBack(clamp(progr / 0.25, 0, 1)) * (1 - progr * 0.25);
        g.globalAlpha = clamp(c.k * 1.4, 0, 1);
        g.translate(bx, by - Math.sin(progr * Math.PI) * 28);
        g.scale(s * 1.35, s * 1.35);
        disegnaSagomaTrappola(g, tVis);
      } else {
        // Fantasma o Re d'Oro risucchiato verso il giocatore!
        const destX = post ? post.x : bx;
        const destY = post ? post.y - 40 : by;
        const tira = Math.pow(progr, 2.2);
        const x = bx + (destX - bx) * tira;
        const y = by + (destY - by) * tira - Math.sin(progr * Math.PI) * 55;
        const s = (1 - tira * 0.55) * ease.outBack(clamp(progr / 0.16, 0, 1));
        g.globalAlpha = clamp(c.k * 1.6, 0, 1);
        g.translate(x, y);
        g.rotate(progr * 5.2);
        g.scale(s * (c.tipo === 're' ? 1.45 : 1.15), s * (c.tipo === 're' ? 1.45 : 1.15));
        if (c.tipo === 're') disegnaSagomaRe(g, tVis);
        else disegnaSagomaFantasma(g, tVis);
      }
      g.restore();

      if (p && c.k > 0.45) {
        g.save();
        g.globalAlpha = clamp((c.k - 0.45) / 0.3, 0, 1);
        ctx.etichetta(g, p.nome, bx, by + 48, p.colore, { dim: 18, maxW: 150 });
        g.restore();
      }
    }
  }

  function disegnaGiocatori(g) {
    // Sfondo barra inferiore degli acchiappafantasmi
    g.fillStyle = 'rgba(13, 10, 28, 0.72)';
    g.fillRect(0, H - 108, W, 108);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, H - 108, W, 2);

    for (const p of ctx.giocatori) {
      const q = mondo.giocatori.get(p.id);
      const post = postazioni.get(p.id);
      const anim = animGioc.get(p.id);
      if (!q || !post) continue;

      let posa = 'idle';
      if (q.blocco > 0) posa = 'hit';
      else if (anim && anim.t > 0) {
        posa = anim.esito === 'preso' ? 'cheer' : anim.esito === 'trappola' ? 'hit' : 'point';
      }

      const x = post.x;
      const y = post.y;
      const s = post.scala;

      g.save();
      // Alone di selezione colore giocatore sotto i piedi
      g.fillStyle = p.colore;
      g.globalAlpha = 0.25;
      g.beginPath();
      g.ellipse(x, y - 4, 34 * s, 10 * s, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;

      // Zainetto protonico dietro l'avatar
      const bx = x - 18 * s;
      const by = y - 54 * s;
      g.fillStyle = '#334155';
      g.strokeStyle = '#0f172a';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(bx - 10 * s, by, 20 * s, 32 * s, 5 * s);
      g.fill();
      g.stroke();
      // Barra energia sullo zainetto (verde pronto, giallo ricarica, rosso cortocircuito)
      const ledCol = q.blocco > 0 ? (Math.floor(tVis * 14) % 2 ? '#ef4444' : '#a855f7') : q.cd > 0 ? '#facc15' : '#34d399';
      g.fillStyle = ledCol;
      g.fillRect(bx - 5 * s, by + 6 * s, 10 * s, 18 * s);

      // Bacchetta protonica che punta verso l'ultimo colpo
      let ang = -Math.PI / 2;
      if (q.ultimoColpo) {
        const [tx, ty] = aPixel(q.ultimoColpo[0], q.ultimoColpo[1]);
        ang = Math.atan2(ty - (y - 38 * s), tx - x);
      }
      g.save();
      g.translate(x + 14 * s, y - 38 * s);
      g.rotate(ang);
      g.fillStyle = '#1e293b';
      g.fillRect(0, -4 * s, 26 * s, 8 * s);
      g.fillStyle = p.colore;
      g.beginPath();
      g.arc(26 * s, 0, 4.5 * s, 0, TAU);
      g.fill();
      g.restore();

      // Avatar
      ctx.avatar(g, p.av, x, y, s * 78, { posa, t: tVis });

      // Scintille di cortocircuito se colpito da una trappola
      if (q.blocco > 0) {
        g.strokeStyle = Math.floor(tVis * 18) % 2 ? '#ef4444' : '#fde047';
        g.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const a = tVis * 9 + k * 2.1;
          const r = 28 * s;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * r * 0.6, y - 40 * s + Math.sin(a) * r * 0.6);
          g.lineTo(x + Math.cos(a + 0.3) * r * 1.25, y - 40 * s + Math.sin(a + 0.3) * r * 1.25);
          g.stroke();
        }
      }

      // Etichetta nome e punteggio live
      const labelDim = n > 12 ? 15 : n > 8 ? 17 : 20;
      const maxW = Math.max(70, Math.floor(1680 / n) - 10);
      ctx.etichetta(g, `${p.nome} · ${q.punti}`, x, H - 18, p.colore, { dim: labelDim, maxW });
      g.restore();
    }
  }

  function disegnaHud(g, tv) {
    ctx.pannello(g, 24, 18, 290, 68, { r: 34, colore: 'rgba(15, 23, 42, 0.80)' });
    ctx.testo(g, '👻 Raggi X', 169, 53, { dim: 34, colore: '#a7f3d0' });

    ctx.barraTempo(g, tv.resta, DURATA, { w: 720, x: W / 2 - 380, y: 39 });

    // Destra: leader attuale o badge Mezzanotte!
    if (tv.mezzanotte) {
      const pulse = Math.floor(tVis * 6) % 2 === 0;
      ctx.pannello(g, W - 380, 18, 356, 68, { r: 34, colore: pulse ? 'rgba(6, 95, 70, 0.9)' : 'rgba(15, 23, 42, 0.85)', bordo: '#34d399', lw: 3 });
      ctx.testo(g, '🔔 ORDA ECTOPLASMICA!', W - 202, 53, { dim: 26, colore: '#fde047', maxW: 325 });
    } else {
      let best = null;
      let maxP = -1;
      for (const p of ctx.giocatori) {
        const pt = mondo.giocatori.get(p.id).punti;
        if (pt > maxP) {
          maxP = pt;
          best = p;
        }
      }
      ctx.pannello(g, W - 380, 18, 356, 68, { r: 34, colore: 'rgba(15, 23, 42, 0.80)' });
      ctx.testo(g, best && maxP > 0 ? `👑 ${best.nome} · ${maxP} pt` : '🔍 Scansiona i mobili!', W - 202, 53, { dim: 27, colore: best && maxP > 0 ? '#fde047' : '#cbd5e1', maxW: 325 });
    }
  }

  // ---------------------------------------------------------------------------
  // Ciclo di vita

  return {
    mondo,
    inizia() {
      iniziato = true;
      tStream = 0;
      for (const p of ctx.giocatori) {
        if (!p.bot) inviaLente(p.id, true);
      }
    },
    aggiorna(dt) {
      tVis += dt;
      for (const [id, a] of animGioc) {
        a.t -= dt;
        if (a.t <= 0) animGioc.delete(id);
      }
      if (!iniziato || finito) return;

      const eventi = passoMondo(mondo, dt);
      for (const ev of eventi) {
        if (ev.tipo === 'mezzanotte') {
          sfx.ding();
          sfx.rullo(1.2);
          fx.scuoti(10);
          fx.lampo('rgba(16,185,129,0.28)', 0.35);
          banner = { testo: '🔔 MEZZANOTTE! ORDA ECTOPLASMICA!', colore: '#fde047', t: tVis, dur: 3.4 };
          ctx.invia('*', { ev: 'mezzanotte' });
          for (const p of ctx.giocatori) if (!p.bot) inviaLente(p.id, true);
        } else if (ev.tipo === 'fine') {
          termina();
          return;
        }
      }

      // Sbuffi di polvere ectoplasmatica sui mobili che tremano (identici per fantasmi e trappole!).
      tPolvere -= dt;
      if (tPolvere <= 0) {
        tPolvere = 0.22;
        const tv = vistaPubblicaTv(mondo);
        if (tv.mobiliScossi.length > 0) {
          const scelto = tv.mobiliScossi[Math.floor(Math.random() * tv.mobiliScossi.length)];
          const m = MOBILE_PER_ID.get(scelto.id);
          if (m) {
            const [px, py] = aPixel(m.x, m.y);
            fx.particelle(px + (Math.random() - 0.5) * m.w * SALA.w * 0.7, py + (Math.random() - 0.5) * 24, {
              n: 2,
              colori: ['rgba(241,245,249,0.75)', 'rgba(203,213,225,0.6)'],
              vel: 55,
              velMin: 20,
              grav: -35,
              vita: 0.7,
              dim: 9,
            });
          }
        }
      }

      // Invio periodico (~80 ms) dello stato privato della sola lente a ciascun telefono umano.
      tStream -= dt;
      if (tStream <= 0) {
        tStream = 0.08;
        for (const p of ctx.giocatori) {
          if (!p.bot) inviaLente(p.id, true);
        }
      }
    },
    input(id, dati) {
      if (!dati || !mondo.giocatori.has(id)) return;
      if (Array.isArray(dati.m) && dati.m.length === 2) {
        if (spostaLente(mondo, id, dati.m[0], dati.m[1])) {
          inviaLente(id, false);
        }
      }
      if (dati.c) {
        const g = mondo.giocatori.get(id);
        const u = Array.isArray(dati.a) && dati.a.length === 2 ? dati.a[0] : g.u;
        const v = Array.isArray(dati.a) && dati.a.length === 2 ? dati.a[1] : g.v;
        gestisciCattura(id, u, v);
      }
    },
    rientrato(id) {
      if (!mondo.giocatori.has(id)) return;
      ctx.vista(id, vistaPer(id));
      inviaLente(id, true);
    },
    bot,
    disegna,
  };
}

// ---------------------------------------------------------------------------
// Posizionamento avatar lungo il bordo inferiore

function calcolaPostazioni(giocatori, W, H) {
  const n = giocatori.length;
  const marg = 110;
  const span = W - marg * 2;
  const scala = n <= 5 ? 0.96 : n <= 9 ? 0.82 : n <= 12 ? 0.70 : 0.60;
  const map = new Map();
  giocatori.forEach((p, i) => {
    const x = n === 1 ? W / 2 : marg + (span * i) / (n - 1);
    map.set(p.id, { x, y: H - 40, scala });
  });
  return map;
}

// ---------------------------------------------------------------------------
// Sfondo del salone stregato (disegnato una volta su canvas offscreen)

function disegnaSfondo(W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // Pareti esterne della villa
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#120d24');
  wall.addColorStop(0.6, '#1f1638');
  wall.addColorStop(1, '#100b20');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);

  // Pannellatura lignea laterale
  g.fillStyle = 'rgba(42, 27, 58, 0.55)';
  g.fillRect(0, 108, SALA.x, SALA.h);
  g.fillRect(SALA.x + SALA.w, 108, W - (SALA.x + SALA.w), SALA.h);

  // Applique luminose sulle colonne laterali
  for (const sx of [96, W - 96]) {
    for (const sy of [260, 560, 820]) {
      const gl = g.createRadialGradient(sx, sy, 6, sx, sy, 120);
      gl.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
      gl.addColorStop(1, 'rgba(251, 191, 36, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(sx, sy, 120, 0, TAU);
      g.fill();
      g.fillStyle = '#475569';
      g.fillRect(sx - 10, sy + 4, 20, 22);
      g.fillStyle = '#fde68a';
      g.beginPath();
      g.arc(sx, sy, 9, 0, TAU);
      g.fill();
    }
  }

  // Pavimento in parquet scuro dentro SALA
  const fl = g.createLinearGradient(SALA.x, SALA.y, SALA.x, SALA.y + SALA.h);
  fl.addColorStop(0, '#2a1d28');
  fl.addColorStop(0.5, '#33222b');
  fl.addColorStop(1, '#22151f');
  g.fillStyle = fl;
  g.fillRect(SALA.x, SALA.y, SALA.w, SALA.h);

  // Assi del parquet
  g.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  g.lineWidth = 2;
  const rowH = 48;
  for (let y = SALA.y; y < SALA.y + SALA.h; y += rowH) {
    g.beginPath();
    g.moveTo(SALA.x, y);
    g.lineTo(SALA.x + SALA.w, y);
    g.stroke();
    const off = ((y - SALA.y) / rowH) % 2 === 0 ? 0 : 96;
    for (let x = SALA.x + off; x < SALA.x + SALA.w; x += 192) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, Math.min(SALA.y + SALA.h, y + rowH));
      g.stroke();
    }
  }

  // Fascia muro superiore del salone + 3 finestre gotiche con luce lunare
  g.fillStyle = '#1b1433';
  g.fillRect(SALA.x, SALA.y, SALA.w, 64);
  g.fillStyle = '#3b2b4a';
  g.fillRect(SALA.x, SALA.y + 60, SALA.w, 8);

  const finestreX = [SALA.x + SALA.w * 0.22, SALA.x + SALA.w * 0.50, SALA.x + SALA.w * 0.78];
  for (const fx of finestreX) {
    // Finestra gotica
    g.fillStyle = '#93c5fd';
    g.beginPath();
    g.roundRect(fx - 54, SALA.y + 4, 108, 52, [28, 28, 0, 0]);
    g.fill();
    g.strokeStyle = '#1e1b4b';
    g.lineWidth = 5;
    g.stroke();
    g.beginPath();
    g.moveTo(fx, SALA.y + 4);
    g.lineTo(fx, SALA.y + 56);
    g.moveTo(fx - 54, SALA.y + 30);
    g.lineTo(fx + 54, SALA.y + 30);
    g.stroke();

    // Fascio di luce lunare proiettato sul pavimento
    const beam = g.createLinearGradient(fx, SALA.y + 64, fx + 40, SALA.y + 470);
    beam.addColorStop(0, 'rgba(147, 197, 253, 0.16)');
    beam.addColorStop(1, 'rgba(147, 197, 253, 0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(fx - 54, SALA.y + 64);
    g.lineTo(fx + 54, SALA.y + 64);
    g.lineTo(fx + 165, SALA.y + 470);
    g.lineTo(fx - 110, SALA.y + 470);
    g.closePath();
    g.fill();
  }

  // Grande tappeto bordeaux al centro del salone
  const rx = SALA.x + SALA.w * 0.24;
  const ry = SALA.y + SALA.h * 0.26;
  const rw = SALA.w * 0.52;
  const rh = SALA.h * 0.50;
  g.fillStyle = '#5c1428';
  g.beginPath();
  g.roundRect(rx, ry, rw, rh, 14);
  g.fill();
  g.strokeStyle = '#d4af37';
  g.lineWidth = 6;
  g.stroke();
  g.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(rx + 18, ry + 18, rw - 36, rh - 36, 8);
  g.stroke();

  // Losanghe decorative sul tappeto
  g.fillStyle = 'rgba(120, 22, 48, 0.65)';
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  g.beginPath();
  g.moveTo(cx, cy - 95);
  g.lineTo(cx + 155, cy);
  g.lineTo(cx, cy + 95);
  g.lineTo(cx - 155, cy);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  g.lineWidth = 3;
  g.stroke();

  // Cornice esterna del salone
  g.strokeStyle = '#473659';
  g.lineWidth = 10;
  g.strokeRect(SALA.x - 5, SALA.y - 5, SALA.w + 10, SALA.h + 10);

  return c;
}

// ---------------------------------------------------------------------------
// Disegno dei 12 arredi (riconoscibili e identici come posizione alla piantina!)

function disegnaMobile(g, m, t, scosso, idx) {
  const [px, py] = aPixel(m.x, m.y);
  const w = m.w * SALA.w;
  const h = m.h * SALA.h;

  // Ombra a terra sotto il mobile
  g.fillStyle = 'rgba(0, 0, 0, 0.38)';
  g.beginPath();
  g.ellipse(px, py + h * 0.42, w * 0.56, h * 0.16, 0, 0, TAU);
  g.fill();

  // Bagliore lieve sotto il lampadario (indipendente dal tremolio)
  if (m.id === 'lampadario') {
    const gl = g.createRadialGradient(px, py, 8, px, py, w * 1.45);
    gl.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
    gl.addColorStop(1, 'rgba(253, 224, 71, 0)');
    g.fillStyle = gl;
    g.beginPath();
    g.arc(px, py, w * 1.45, 0, TAU);
    g.fill();
  }

  g.save();
  g.translate(px, py);

  // Tremolio IDENTICO sia per fantasmi buoni, sia per Re d'Oro, sia per Poltergeist trappola!
  if (scosso) {
    g.translate(Math.sin(t * 38 + idx * 1.7) * 6.5, Math.cos(t * 31 + idx) * 2.5);
    g.rotate(Math.sin(t * 34 + idx * 2.1) * 0.04);
  }

  switch (m.id) {
    case 'libreria': {
      g.fillStyle = '#4e2718';
      g.strokeStyle = '#1e0e08';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, 8);
      g.fill();
      g.stroke();
      const colori = ['#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#9333ea', '#0891b2'];
      for (let r = 0; r < 3; r++) {
        const sy = -h / 2 + 12 + r * ((h - 18) / 3);
        g.fillStyle = '#29120a';
        g.fillRect(-w / 2 + 10, sy, w - 20, (h - 32) / 3);
        for (let b = 0; b < 7; b++) {
          g.fillStyle = colori[(b + r * 2) % colori.length];
          const bw = (w - 28) / 7;
          g.fillRect(-w / 2 + 12 + b * bw, sy + 4 + ((b + r) % 2) * 3, bw - 2, (h - 42) / 3);
        }
      }
      break;
    }
    case 'orologio': {
      g.fillStyle = '#5c311b';
      g.strokeStyle = '#1e0f07';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, [w * 0.45, w * 0.45, 6, 6]);
      g.fill();
      g.stroke();
      // Quadrante
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(0, -h * 0.2, w * 0.34, 0, TAU);
      g.fill();
      g.strokeStyle = '#b45309';
      g.lineWidth = 3;
      g.stroke();
      g.strokeStyle = '#1e293b';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -h * 0.2);
      g.lineTo(Math.cos(t * 0.6) * w * 0.2, -h * 0.2 + Math.sin(t * 0.6) * w * 0.2);
      g.moveTo(0, -h * 0.2);
      g.lineTo(0, -h * 0.34);
      g.stroke();
      // Pendolo
      g.fillStyle = '#26140b';
      g.fillRect(-w * 0.26, h * 0.02, w * 0.52, h * 0.38);
      const pend = Math.sin(t * 3.4) * w * 0.14;
      g.strokeStyle = '#facc15';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, h * 0.05);
      g.lineTo(pend, h * 0.32);
      g.stroke();
      g.fillStyle = '#facc15';
      g.beginPath();
      g.arc(pend, h * 0.32, 7, 0, TAU);
      g.fill();
      break;
    }
    case 'quadro': {
      // Cornice barocca dorata
      g.fillStyle = '#ca8a04';
      g.strokeStyle = '#422006';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, 8);
      g.fill();
      g.stroke();
      g.fillStyle = '#1e1b4b';
      g.fillRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24);
      // Sagoma ritratto misterioso
      g.fillStyle = '#334155';
      g.beginPath();
      g.ellipse(0, h * 0.18, w * 0.2, h * 0.22, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(0, -h * 0.08, h * 0.17, 0, TAU);
      g.fill();
      // Occhi bianchi del ritratto
      g.fillStyle = '#fef9c3';
      g.beginPath();
      g.arc(-6, -h * 0.1, 3, 0, TAU);
      g.arc(6, -h * 0.1, 3, 0, TAU);
      g.fill();
      break;
    }
    case 'armatura': {
      // Piedistallo
      g.fillStyle = '#475569';
      g.strokeStyle = '#0f172a';
      g.lineWidth = 3;
      g.fillRect(-w * 0.38, h * 0.28, w * 0.76, h * 0.22);
      g.strokeRect(-w * 0.38, h * 0.28, w * 0.76, h * 0.22);
      // Corpo metallico
      g.fillStyle = '#94a3b8';
      g.beginPath();
      g.roundRect(-w * 0.28, -h * 0.14, w * 0.56, h * 0.44, 10);
      g.fill();
      g.stroke();
      // Elmo
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.arc(0, -h * 0.28, w * 0.26, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#0f172a';
      g.fillRect(-w * 0.14, -h * 0.30, w * 0.28, 7);
      // Piuma rossa
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.ellipse(0, -h * 0.46, 10, 16, -0.25, 0, TAU);
      g.fill();
      // Lancia
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(w * 0.34, h * 0.42);
      g.lineTo(w * 0.34, -h * 0.48);
      g.stroke();
      break;
    }
    case 'pianoforte': {
      g.fillStyle = '#111827';
      g.strokeStyle = '#030712';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-w * 0.48, -h * 0.42);
      g.lineTo(w * 0.18, -h * 0.42);
      g.quadraticCurveTo(w * 0.52, -h * 0.35, w * 0.48, h * 0.10);
      g.quadraticCurveTo(w * 0.35, h * 0.42, -w * 0.05, h * 0.42);
      g.lineTo(-w * 0.48, h * 0.42);
      g.closePath();
      g.fill();
      g.stroke();
      // Riflesso sul coperchio
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.beginPath();
      g.ellipse(-w * 0.05, -h * 0.08, w * 0.28, h * 0.18, -0.25, 0, TAU);
      g.fill();
      // Tastiera avorio
      g.fillStyle = '#f8fafc';
      g.fillRect(-w * 0.45, h * 0.22, w * 0.62, h * 0.18);
      g.fillStyle = '#0f172a';
      for (let k = 0; k < 7; k++) {
        if (k === 2 || k === 6) continue;
        g.fillRect(-w * 0.40 + k * (w * 0.08), h * 0.22, w * 0.045, h * 0.11);
      }
      break;
    }
    case 'lampadario': {
      // Catena dall'alto (subtle)
      g.strokeStyle = '#1e293b';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, -h * 0.72);
      g.lineTo(0, 0);
      g.stroke();
      // Bracci dorati
      g.strokeStyle = '#d97706';
      g.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const cx = Math.cos(a) * w * 0.42;
        const cy = Math.sin(a) * h * 0.34;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(cx, cy);
        g.stroke();
        // Fiammella tremolante
        g.fillStyle = '#fef3c7';
        g.beginPath();
        g.arc(cx, cy, 8, 0, TAU);
        g.fill();
        g.fillStyle = '#f59e0b';
        g.beginPath();
        g.arc(cx, cy - 2, 4 + Math.sin(t * 14 + i) * 1.2, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#b45309';
      g.beginPath();
      g.arc(0, 0, 14, 0, TAU);
      g.fill();
      break;
    }
    case 'tavolo': {
      // Tavolo ovale con tovaglia merletto e candeliere
      g.fillStyle = '#5c2d16';
      g.strokeStyle = '#1f0d06';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(0, 0, w * 0.49, h * 0.44, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.ellipse(0, -3, w * 0.34, h * 0.28, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#b45309';
      g.beginPath();
      g.arc(0, -3, 12, 0, TAU);
      g.fill();
      g.fillStyle = '#fef08a';
      g.beginPath();
      g.arc(0, -6, 6, 0, TAU);
      g.fill();
      break;
    }
    case 'divano': {
      g.fillStyle = '#581c87';
      g.strokeStyle = '#2e1065';
      g.lineWidth = 4;
      // Schienale
      g.beginPath();
      g.roundRect(-w * 0.48, -h * 0.42, w * 0.96, h * 0.48, 16);
      g.fill();
      g.stroke();
      // Seduta
      g.fillStyle = '#7e22ce';
      g.beginPath();
      g.roundRect(-w * 0.44, -h * 0.08, w * 0.88, h * 0.46, 12);
      g.fill();
      g.stroke();
      // Braccioli
      g.fillStyle = '#4c1d95';
      g.beginPath();
      g.roundRect(-w * 0.50, -h * 0.18, w * 0.14, h * 0.58, 10);
      g.roundRect(w * 0.36, -h * 0.18, w * 0.14, h * 0.58, 10);
      g.fill();
      g.stroke();
      // Cuscino dorato
      g.fillStyle = '#ca8a04';
      g.beginPath();
      g.roundRect(-w * 0.28, -h * 0.12, w * 0.16, h * 0.26, 6);
      g.fill();
      break;
    }
    case 'baule': {
      g.fillStyle = '#78350f';
      g.strokeStyle = '#271204';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w * 0.46, -h * 0.36, w * 0.92, h * 0.76, 12);
      g.fill();
      g.stroke();
      // Bande in ferro
      g.fillStyle = '#475569';
      g.fillRect(-w * 0.32, -h * 0.36, 12, h * 0.76);
      g.fillRect(w * 0.32 - 12, -h * 0.36, 12, h * 0.76);
      g.fillRect(-w * 0.46, -4, w * 0.92, 8);
      // Serratura ottone
      g.fillStyle = '#facc15';
      g.beginPath();
      g.roundRect(-12, -12, 24, 24, 5);
      g.fill();
      g.stroke();
      break;
    }
    case 'poltrona': {
      g.fillStyle = '#881337';
      g.strokeStyle = '#4c0519';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w * 0.46, -h * 0.44, w * 0.92, h * 0.88, 22);
      g.fill();
      g.stroke();
      g.fillStyle = '#be123c';
      g.beginPath();
      g.roundRect(-w * 0.32, -h * 0.14, w * 0.64, h * 0.48, 12);
      g.fill();
      g.stroke();
      break;
    }
    case 'tavolino': {
      g.fillStyle = '#6b3417';
      g.strokeStyle = '#271204';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, Math.min(w, h) * 0.48, 0, TAU);
      g.fill();
      g.stroke();
      // Teiera e libro
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.arc(-10, -4, 12, 0, TAU);
      g.fill();
      g.fillStyle = '#065f46';
      g.fillRect(6, -12, 22, 26);
      break;
    }
    case 'armadio': {
      g.fillStyle = '#3f2214';
      g.strokeStyle = '#140a05';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(-w * 0.46, -h * 0.48, w * 0.92, h * 0.96, 8);
      g.fill();
      g.stroke();
      // Due ante
      g.strokeStyle = '#6b3d24';
      g.lineWidth = 3;
      g.strokeRect(-w * 0.39, -h * 0.40, w * 0.36, h * 0.80);
      g.strokeRect(w * 0.03, -h * 0.40, w * 0.36, h * 0.80);
      // Pomelli ottone
      g.fillStyle = '#facc15';
      g.beginPath();
      g.arc(-w * 0.08, 0, 5.5, 0, TAU);
      g.arc(w * 0.08, 0, 5.5, 0, TAU);
      g.fill();
      break;
    }
  }

  // Linee di vibrazione ai lati quando il mobile trema (identiche per TUTTE le entità!)
  if (scosso) {
    g.strokeStyle = 'rgba(241, 245, 249, 0.82)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const dir of [-1, 1]) {
      const ox = dir * (w * 0.56 + 6);
      g.beginPath();
      g.arc(ox, -8, 12, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
      g.stroke();
      g.beginPath();
      g.arc(ox + dir * 10, -8, 16, dir === 1 ? -0.7 : Math.PI - 0.7, dir === 1 ? 0.7 : Math.PI + 0.7);
      g.stroke();
    }
  }

  g.restore();
}

// ---------------------------------------------------------------------------
// Sagome mostrate sulla TV SOLO dopo la cattura o l'esplosione

function disegnaSagomaFantasma(g, t) {
  g.fillStyle = '#67e8f9';
  g.strokeStyle = '#0e7490';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, -10, 22, Math.PI, 0, false);
  g.lineTo(22, 18);
  g.lineTo(12, 10);
  g.lineTo(0, 20 + Math.sin(t * 14) * 3);
  g.lineTo(-12, 10);
  g.lineTo(-22, 18);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.arc(-7, -10, 3.8, 0, TAU);
  g.arc(7, -10, 3.8, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(0, 1, 5, 4, 0, 0, TAU);
  g.fill();
}

function disegnaSagomaRe(g, t) {
  g.fillStyle = '#fde047';
  g.strokeStyle = '#b45309';
  g.lineWidth = 3;
  g.shadowColor = '#facc15';
  g.shadowBlur = 16;
  g.beginPath();
  g.arc(0, -10, 24, Math.PI, 0, false);
  g.lineTo(24, 20);
  g.lineTo(12, 11);
  g.lineTo(0, 23 + Math.sin(t * 14) * 3);
  g.lineTo(-12, 11);
  g.lineTo(-24, 20);
  g.closePath();
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  // Coroncina d'oro
  g.fillStyle = '#f59e0b';
  g.beginPath();
  g.moveTo(-14, -28);
  g.lineTo(-10, -42);
  g.lineTo(-2, -33);
  g.lineTo(0, -46);
  g.lineTo(2, -33);
  g.lineTo(10, -42);
  g.lineTo(14, -28);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#451a03';
  g.beginPath();
  g.arc(-8, -10, 4, 0, TAU);
  g.arc(8, -10, 4, 0, TAU);
  g.fill();
}

function disegnaSagomaTrappola(g, t) {
  g.fillStyle = '#ef4444';
  g.strokeStyle = '#450a0a';
  g.lineWidth = 3;
  // Corna viola
  g.fillStyle = '#7e22ce';
  g.beginPath();
  g.moveTo(-14, -18);
  g.lineTo(-24, -36);
  g.lineTo(-5, -26);
  g.moveTo(14, -18);
  g.lineTo(24, -36);
  g.lineTo(5, -26);
  g.fill();
  // Corpo
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.arc(0, -4, 22, 0, TAU);
  g.fill();
  g.stroke();
  // Occhi arrabbiati gialli
  g.fillStyle = '#fde047';
  g.beginPath();
  g.moveTo(-14, -12);
  g.lineTo(-4, -6);
  g.lineTo(-12, -2);
  g.closePath();
  g.moveTo(14, -12);
  g.lineTo(4, -6);
  g.lineTo(12, -2);
  g.closePath();
  g.fill();
  // Dinamite
  g.fillStyle = '#991b1b';
  g.fillRect(14, -2, 10, 22);
  g.strokeStyle = '#facc15';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(19, -2);
  g.lineTo(24, -12 + Math.sin(t * 25) * 2);
  g.stroke();
}
