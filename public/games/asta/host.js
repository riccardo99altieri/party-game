// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).
// 🔨 Chi Offre di Più? — schermo principale (TV 1920×1080) e bot CPU onesti.
// Nessun uso di `window`, `Path2D`, `getImageData` o `ctx.ora()` per fasi/prezzo.
// SEGRETEZZA: la TV non mostra mai gli indizi privati né chi ha la soffiata.
// Il valore vero si disegna soltanto dopo il colpo di martello.

import { TAU, clamp, ease, seeded } from '../../shared/util.js';
import { prepara } from '../../shared/avatar.js';
import {
  LOTTI,
  DOBLONI,
  MANCIA_BLUFF,
  PREZZO_MAX,
  T_MANI,
  T_MARTELLO,
  T_MARTELLO_COLPO,
  durataSbircia,
  pezzi,
  programma,
  creaAsta,
  impostaPollice,
  passoAsta,
  applicaEsito,
  risultati,
} from './regole.js';

export default {
  id: 'asta',
  nome: 'Chi Offre di Più?',
  emoji: '🔨',
  colore: '#6d28d9',
  descrizione: 'Tieni alta la paletta finché il prezzo sale: chi resiste compra… anche le fregature!',
  comeSiGioca: [
    'Il telefono ti dà in segreto un indizio VERO su quanto vale il pezzo: leggilo e nascondilo!',
    'Appoggia il pollice e alza il telefono come una paletta: il prezzo sale, staccalo quando per te è troppo',
    'Chi resiste compra e si prende le stelle del pezzo ⭐. Alla fine ogni 2 dobloni avanzati valgono 1 stella',
  ],
  controllo: 'paletta',
  crea,
};

const BANDITORE_AV = prepara({
  testa: 1,
  pelle: 1,
  occhi: 6,
  sopracciglia: 2,
  bocca: 6,
  capelli: 1,
  coloreCapelli: 6,
  barba: 2,
  occhiali: 1,
  cappello: 3,
  fisico: 1,
  maglia: 3,
  coloreMaglia: 10,
  pantaloni: 0,
  colorePantaloni: 3,
  scarpe: 1,
  colore: 9,
});

function colorePrezzo(p) {
  if (p < 14) return '#f8fafc';
  if (p < 26) return '#fde047';
  if (p < 40) return '#fb923c';
  return '#ff4d6d';
}

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const ids = ctx.giocatori.map((p) => p.id);
  const K = pezzi(n);
  const seme = Math.floor(Math.random() * 1e9) || 1337;
  const lotti = programma(ids, seme);
  const rAsta = seeded((seme ^ 0x9e3779b9) >>> 0);

  const celle = ctx.griglia(n, 40, 640, 1840, 410, { rapporto: 0.8, spazio: 12 });

  const gioc = ctx.giocatori.map((p, idx) => ({
    id: p.id,
    p,
    idx,
    soldi: DOBLONI,
    stelle: 0,
    pezzi: 0,
    coraggio: 0,
    su: false,
    inGara: false,
    saltato: false,
    uscitaPrezzo: null,
    motivoUscita: null,
    palettaY: 0,
    vintoLotto: false,
    bluffLotto: false,
  }));
  const perId = new Map(gioc.map((g) => [g.id, g]));

  let fase = 'attesa'; // attesa | sbircia | mani | asta | martello | fine
  let lottoIdx = 0;
  let t = 0;
  let tFase = 0;
  let asta = null;
  let esitoCorrente = null;
  let martelloBattuto = false;
  let prezzoBattito = 0;
  let finito = false;

  const lottoCorrente = () => lotti[Math.min(lottoIdx, LOTTI - 1)];

  // Vista privata per un singolo telefono (MAI ctx.vista('*', ...)).
  function vistaPer(g) {
    const faseTel = fase === 'fine' ? 'martello' : fase;
    return {
      fase: faseTel,
      lotto: Math.min(lottoIdx + 1, LOTTI),
      tot: LOTTI,
      soldi: g.soldi,
      stelle: g.stelle,
      indizio: fase === 'sbircia' ? lottoCorrente().indizi[g.id] : null,
      inGara: fase === 'asta' ? g.inGara : false,
      esito:
        fase === 'martello' && martelloBattuto && esitoCorrente
          ? {
              comprato: esitoCorrente.vincitori.includes(g.id),
              prezzo: esitoCorrente.prezzo,
              valore: esitoCorrente.valore,
              bluff: esitoCorrente.bluffatore === g.id,
              invenduto: esitoCorrente.invenduto,
            }
          : null,
    };
  }

  function inviaViste() {
    for (const g of gioc) ctx.vista(g.id, vistaPer(g));
  }

  // Vista iniziale già in crea(ctx), senza indizi.
  inviaViste();

  // ---------------------------------------------------------------------------
  // Transizioni di fase (tutte misurate sommando dt)

  function iniziaSbircia(idx) {
    lottoIdx = idx;
    fase = 'sbircia';
    tFase = 0;
    asta = null;
    esitoCorrente = null;
    martelloBattuto = false;
    for (const g of gioc) {
      g.inGara = false;
      g.saltato = false;
      g.uscitaPrezzo = null;
      g.motivoUscita = null;
      g.vintoLotto = false;
      g.bluffLotto = false;
    }
    if (idx === LOTTI - 1) sfx.segnale();
    else sfx.bip();
    inviaViste();
  }

  function iniziaMani() {
    fase = 'mani';
    tFase = 0;
    sfx.pop();
    inviaViste();
  }

  function iniziaAsta() {
    for (const g of gioc) {
      if (!ctx.connesso(g.id)) g.su = false;
    }
    asta = creaAsta(lottoCorrente(), gioc, n, rAsta);
    fase = 'asta';
    tFase = 0;
    prezzoBattito = 0;

    const inGaraSet = new Set(asta.gara.map((x) => x.id));
    const alVerdeSet = new Set(asta.alVerdeSubito);

    for (const g of gioc) {
      g.inGara = inGaraSet.has(g.id);
      if (g.inGara) {
        ctx.invia(g.id, { parte: 1 });
      } else if (alVerdeSet.has(g.id)) {
        g.motivoUscita = 'alVerde';
        g.uscitaPrezzo = 1;
        const c = celle[g.idx];
        sfx.fallimento();
        fx.testo(c.x + c.w / 2, c.y + c.h * 0.35, 'AL VERDE!', { colore: '#ff4d6d', dim: 32 });
        ctx.invia(g.id, { fuori: 1, verde: true });
      } else {
        g.saltato = true;
      }
    }
    inviaViste();

    if (asta.chiusa) iniziaMartello(asta.esito);
  }

  function iniziaMartello(esito) {
    fase = 'martello';
    tFase = 0;
    esitoCorrente = esito;
    martelloBattuto = false;
    if (!esito.invenduto) sfx.rullo(1);
    inviaViste();
  }

  function battiMartello() {
    martelloBattuto = true;
    applicaEsito(perId, asta);
    sfx.colpo(1);
    fx.scuoti(6);

    const winSet = new Set(esitoCorrente.vincitori);
    for (const g of gioc) {
      g.vintoLotto = winSet.has(g.id);
      g.bluffLotto = esitoCorrente.bluffatore === g.id;
    }

    if (esitoCorrente.invenduto) {
      sfx.fallimento();
    } else {
      for (const id of esitoCorrente.vincitori) {
        ctx.invia(id, { comprato: 1 });
      }
      if (esitoCorrente.valore > esitoCorrente.prezzo) {
        sfx.fanfara();
        fx.particelle(960, 320, {
          n: 36,
          colori: ['#fde047', '#f59e0b', '#ffffff', '#fef08a'],
          forma: 'stella',
          vel: 420,
          grav: 240,
          dim: 16,
        });
      } else if (esitoCorrente.valore < esitoCorrente.prezzo) {
        sfx.fallimento();
      } else {
        sfx.ding();
      }
      if (esitoCorrente.bluffatore) {
        const b = perId.get(esitoCorrente.bluffatore);
        if (b) {
          const c = celle[b.idx];
          fx.testo(c.x + c.w / 2, c.y + c.h * 0.25, `😈 BLUFF! +${MANCIA_BLUFF} 💰`, {
            colore: '#fde047',
            dim: 42,
            vita: 2.0,
          });
          sfx.moneta();
        }
      }
    }
    inviaViste();
  }

  function termina() {
    if (finito) return;
    finito = true;
    fase = 'fine';
    ctx.fine(risultati(gioc));
  }

  // ---------------------------------------------------------------------------
  // Disegno sala d'aste 1920×1080

  function disegnaSala(g) {
    // Velluto viola scuro
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2e1065');
    bg.addColorStop(0.55, '#1e0b44');
    bg.addColorStop(1, '#12062b');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Tendaggi di velluto laterali
    for (const sx of [0, W - 150]) {
      const dr = g.createLinearGradient(sx, 0, sx + 150, 0);
      dr.addColorStop(0, '#4c1d95');
      dr.addColorStop(0.35, '#2e1065');
      dr.addColorStop(0.7, '#581c87');
      dr.addColorStop(1, '#1e0b44');
      g.fillStyle = dr;
      g.fillRect(sx, 0, 150, 622);
    }

    // Cornici dorate storte appese sulla parete
    const cornici = [
      { x: 460, y: 205, w: 120, h: 150, rot: -0.11 },
      { x: 1380, y: 185, w: 135, h: 105, rot: 0.09 },
      { x: 650, y: 145, w: 86, h: 106, rot: 0.06 },
      { x: 1200, y: 140, w: 96, h: 80, rot: -0.07 },
    ];
    for (const c of cornici) {
      g.save();
      g.translate(c.x, c.y);
      g.rotate(c.rot);
      g.fillStyle = '#3b1d6e';
      g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      g.strokeStyle = '#ca8a04';
      g.lineWidth = 9;
      g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
      g.fillStyle = 'rgba(253, 224, 71, 0.14)';
      g.fillRect(-c.w / 2 + 12, -c.h / 2 + 12, c.w - 24, c.h - 24);
      g.restore();
    }

    // Faretto morbido sul piedistallo centrale
    const spot = g.createRadialGradient(960, 320, 40, 960, 320, 460);
    spot.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
    spot.addColorStop(0.55, 'rgba(167, 139, 250, 0.09)');
    spot.addColorStop(1, 'rgba(167, 139, 250, 0)');
    g.fillStyle = spot;
    g.beginPath();
    g.arc(960, 320, 460, 0, TAU);
    g.fill();

    // Lampadario dondolante in alto al centro
    const sway = Math.sin(t * 0.9) * 0.03;
    g.save();
    g.translate(960, 0);
    g.rotate(sway);
    g.strokeStyle = '#eab308';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 56);
    g.stroke();
    g.strokeStyle = '#facc15';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 52, 68, 0.2, Math.PI - 0.2);
    g.stroke();
    const luci = [-64, -32, 0, 32, 64];
    for (const lx of luci) {
      const ly = lx === 0 ? 96 : Math.abs(lx) === 32 ? 84 : 68;
      const gl = g.createRadialGradient(lx, ly - 10, 2, lx, ly - 10, 36);
      gl.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
      gl.addColorStop(1, 'rgba(254, 240, 138, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(lx, ly - 10, 36, 0, TAU);
      g.fill();
      g.fillStyle = '#fef08a';
      g.beginPath();
      g.arc(lx, ly - 8, 6, 0, TAU);
      g.fill();
    }
    g.restore();

    // Palco e cornice dorata che separa la platea
    const palco = g.createLinearGradient(0, 560, 0, 622);
    palco.addColorStop(0, '#4c1d95');
    palco.addColorStop(1, '#2a0f55');
    g.fillStyle = palco;
    g.fillRect(0, 560, W, 62);
    g.fillStyle = '#d97706';
    g.fillRect(0, 616, W, 8);
    g.fillStyle = '#fde047';
    g.fillRect(0, 618, W, 3);
  }

  function disegnaBanditore(g) {
    const x = 240;
    const yBase = 580;
    let pose = 'idle';
    let espr = null;
    if (fase === 'mani') {
      pose = 'cheer';
      espr = 'felice';
    } else if (fase === 'asta') {
      pose = 'point';
      espr = 'sorpreso';
    } else if (fase === 'martello' && martelloBattuto) {
      pose = esitoCorrente?.invenduto ? 'sad' : 'cheer';
    }
    ctx.avatar(g, BANDITORE_AV, x, yBase - 14, 250, { pose, espr, t });

    // Leggio in legno con stemma dorato
    const lx = x - 86;
    const ly = yBase - 110;
    g.fillStyle = '#78350f';
    g.strokeStyle = '#451a03';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(lx, ly, 172, 118, 12);
    g.fill();
    g.stroke();
    g.fillStyle = '#92400e';
    g.fillRect(lx - 14, ly - 16, 200, 22);
    g.strokeRect(lx - 14, ly - 16, 200, 22);
    g.fillStyle = '#facc15';
    g.beginPath();
    g.arc(x, ly + 52, 20, 0, TAU);
    g.fill();
    ctx.testo(g, '🔨', x, ly + 53, { dim: 26, bordo: 0 });

    // Martelletto animato
    let angM = -0.3;
    if (fase === 'martello' && !martelloBattuto) {
      angM = -0.9 - Math.sin(tFase * 14) * 0.35;
    } else if (fase === 'martello' && martelloBattuto) {
      const k = clamp((tFase - T_MARTELLO_COLPO) / 0.16, 0, 1);
      angM = -0.9 + k * 1.45;
    }
    g.save();
    g.translate(x + 92, ly - 16);
    g.rotate(angM);
    g.fillStyle = '#b45309';
    g.fillRect(-5, -72, 10, 74);
    g.fillStyle = '#78350f';
    g.strokeStyle = '#fde047';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(-24, -92, 48, 28, 7);
    g.fill();
    g.stroke();
    g.restore();
  }

  function disegnaPiedistallo(g) {
    const cx = 960;
    const lotto = lottoCorrente();

    // Base girevole del piedistallo
    const py = 468;
    const gir = Math.sin(t * 1.4) * 28;
    g.fillStyle = '#3b0764';
    g.beginPath();
    g.ellipse(cx, py + 76, 175, 28, 0, 0, TAU);
    g.fill();
    const ped = g.createLinearGradient(cx - 125, py, cx + 125, py);
    ped.addColorStop(0, '#581c87');
    ped.addColorStop(0.5, '#9333ea');
    ped.addColorStop(1, '#4c1d95');
    g.fillStyle = ped;
    g.beginPath();
    g.roundRect(cx - 125, py - 4, 250, 80, 12);
    g.fill();
    g.strokeStyle = '#facc15';
    g.lineWidth = 4;
    g.stroke();

    // Luce sotto al pezzo
    const glow = g.createRadialGradient(cx, py - 10, 12, cx, py - 10, 180);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(cx, py - 8, 170, 48, 0, 0, TAU);
    g.fill();

    // Dettaglio girevole dorato sulla colonna
    g.fillStyle = 'rgba(253, 224, 71, 0.45)';
    g.fillRect(cx + gir - 8, py + 6, 16, 62);

    // Oggetto gigante (emoji 190 px) con leggera levitazione
    const bob = Math.sin(t * 2.8) * 10;
    const tilt = Math.sin(t * 1.4) * 0.06;
    g.save();
    g.translate(cx, 315 + bob);
    g.rotate(tilt);
    ctx.testo(g, lotto.emoji, 0, 0, { dim: 190, bordo: 0 });
    g.restore();

    // Nome e stima pubblica (mai il valore segreto prima del martello!)
    ctx.testo(g, lotto.nome, cx, 502, { dim: 42, colore: '#fde047', maxW: 720 });
    ctx.testo(g, `Stima: da ${lotto.min} a ${lotto.max} ⭐ · pezzi in vendita: ${K}`, cx, 548, {
      dim: 28,
      colore: '#e2e8f0',
      maxW: 760,
    });
  }

  function disegnaPrezzo(g) {
    const px = 1560;
    const py = 325;

    if (fase === 'attesa') {
      ctx.testo(g, 'SI COMINCIA!', px, py, { dim: 54, colore: '#fde047' });
      return;
    }

    if (fase === 'sbircia') {
      ctx.pannello(g, px - 250, py - 105, 500, 210, {
        r: 34,
        colore: 'rgba(15, 7, 36, 0.85)',
        bordo: '#a78bfa',
        lw: 5,
      });
      ctx.testo(g, '🤫', px, py - 38, { dim: 72, bordo: 0 });
      ctx.testo(g, 'Leggete il telefono…', px, py + 28, { dim: 38, colore: '#f8fafc' });
      ctx.testo(g, 'e nascondetelo!', px, py + 72, { dim: 36, colore: '#fde047' });
      return;
    }

    if (fase === 'mani') {
      const s = 1 + Math.sin(t * 18) * 0.06;
      g.save();
      g.translate(px, py);
      g.scale(s, s);
      ctx.testo(g, 'MANI SU! 🙋', 0, -10, { dim: 82, colore: '#fde047', bordo: 14 });
      ctx.testo(g, 'Appoggia il pollice!', 0, 62, { dim: 34, colore: '#f8fafc' });
      g.restore();
      return;
    }

    if (fase === 'asta' && asta) {
      const p = asta.prezzoCorrente;
      const frac = clamp(p / PREZZO_MAX, 0, 1);
      const dim = 150 + frac * 80;
      const scala = 1 + prezzoBattito * 0.14;
      ctx.testo(g, 'PREZZO', px, py - 125, { dim: 30, colore: '#cbd5e1' });
      g.save();
      g.translate(px, py);
      g.scale(scala, scala);
      ctx.testo(g, `${p}`, 0, 0, { dim, colore: colorePrezzo(p), bordo: 18 });
      g.restore();
      ctx.testo(g, '💰 dobloni', px, py + 115, { dim: 34, colore: '#fde047' });
      return;
    }

    if ((fase === 'martello' || fase === 'fine') && esitoCorrente) {
      if (!martelloBattuto) {
        const msg = tFase < 0.5 ? 'E uno…' : '…e due…';
        ctx.testo(g, msg, px, py - 24, { dim: 84, colore: '#fde047', bordo: 14 });
        if (!esitoCorrente.invenduto) {
          ctx.testo(g, `${esitoCorrente.prezzo} 💰`, px, py + 62, { dim: 54, colore: '#f8fafc' });
        }
        return;
      }

      if (esitoCorrente.invenduto) {
        ctx.testo(g, 'INVENDUTO!', px, py - 30, { dim: 66, colore: '#94a3b8', bordo: 12 });
        ctx.testo(g, `Valeva ${esitoCorrente.valore} ⭐`, px, py + 42, { dim: 42, colore: '#fde047' });
        return;
      }

      ctx.testo(g, `AGGIUDICATO A ${esitoCorrente.prezzo}!`, px, py - 88, {
        dim: 48,
        colore: '#f8fafc',
        maxW: 560,
      });
      if (esitoCorrente.valore > esitoCorrente.prezzo) {
        ctx.testo(g, `AFFARE! ${esitoCorrente.valore} ⭐`, px, py + 2, {
          dim: 62,
          colore: '#4cd97b',
          bordo: 14,
          maxW: 560,
        });
      } else if (esitoCorrente.valore < esitoCorrente.prezzo) {
        ctx.testo(g, `FREGATURA! Solo ${esitoCorrente.valore} ⭐`, px, py + 2, {
          dim: 50,
          colore: '#ff4d6d',
          bordo: 12,
          maxW: 580,
        });
      } else {
        ctx.testo(g, `PREZZO GIUSTO! ${esitoCorrente.valore} ⭐`, px, py + 2, {
          dim: 52,
          colore: '#fde047',
          bordo: 12,
          maxW: 580,
        });
      }
      if (esitoCorrente.affareUno) {
        ctx.testo(g, 'Affare d’oro a 1 doblone!', px, py + 76, { dim: 30, colore: '#fde047' });
      }
    }
  }

  function disegnaHud(g) {
    // Lotto X/6 in alto a sinistra
    ctx.pannello(g, 32, 20, 260, 68, { r: 34, colore: 'rgba(15, 7, 36, 0.85)', bordo: '#a78bfa', lw: 3 });
    ctx.testo(g, `Lotto ${Math.min(lottoIdx + 1, LOTTI)}/${LOTTI}`, 162, 54, { dim: 36, colore: '#fde047' });

    // Barra tempo / stato a destra
    if (fase === 'sbircia') {
      const dur = durataSbircia(lottoIdx);
      ctx.barraTempo(g, Math.max(0, dur - tFase), dur, { w: 420, x: W - 510, y: 41 });
    } else if (fase === 'mani') {
      ctx.barraTempo(g, Math.max(0, T_MANI - tFase), T_MANI, { w: 420, x: W - 510, y: 41 });
    } else if (fase === 'asta' && asta) {
      const inPiedi = asta.gara.filter((x) => x.uscita === null).length;
      ctx.pannello(g, W - 360, 20, 328, 68, { r: 34, colore: 'rgba(15, 7, 36, 0.85)', bordo: '#facc15', lw: 3 });
      ctx.testo(g, `🙋 ${inPiedi} in gara · Pezzi: ${K}`, W - 196, 54, { dim: 28, colore: '#f8fafc' });
    }

    // Banner speciale per l'ultimo lotto (La Cassa Misteriosa)
    if (lottoIdx === LOTTI - 1 && fase !== 'attesa') {
      ctx.pannello(g, 360, 18, 1020, 72, {
        r: 36,
        colore: 'rgba(120, 53, 15, 0.92)',
        bordo: '#fde047',
        lw: 4,
      });
      ctx.testo(g, '🧰 LA CASSA MISTERIOSA: PUÒ VALERE 45… O NIENTE!', 870, 54, {
        dim: 32,
        colore: '#fde047',
        maxW: 970,
      });
    }
  }

  function disegnaPubblico(g) {
    const nascondiStelle = lottoIdx === LOTTI - 1;
    for (let i = 0; i < gioc.length; i++) {
      const q = gioc[i];
      const c = celle[i];
      const cx = c.x + c.w / 2;

      const attivoInAsta = fase === 'asta' && q.inGara && q.uscitaPrezzo === null;
      const fuori =
        q.uscitaPrezzo !== null ||
        (fase === 'asta' && q.saltato) ||
        ((fase === 'martello' || fase === 'fine') && martelloBattuto && !q.vintoLotto && !q.bluffLotto);
      const fregatura =
        (fase === 'martello' || fase === 'fine') &&
        martelloBattuto &&
        q.vintoLotto &&
        esitoCorrente &&
        esitoCorrente.valore < esitoCorrente.prezzo;
      const affare =
        (fase === 'martello' || fase === 'fine') &&
        martelloBattuto &&
        q.vintoLotto &&
        esitoCorrente &&
        esitoCorrente.valore > esitoCorrente.prezzo;

      // Scheda giocatore
      ctx.pannello(g, c.x, c.y, c.w, c.h, {
        r: 18,
        colore: q.vintoLotto && martelloBattuto ? 'rgba(88, 28, 135, 0.92)' : 'rgba(20, 10, 48, 0.78)',
        bordo:
          q.bluffLotto && martelloBattuto
            ? '#fde047'
            : attivoInAsta
              ? q.p.colore
              : q.vintoLotto && martelloBattuto
                ? fregatura
                  ? '#ff4d6d'
                  : '#4cd97b'
                : 'rgba(255,255,255,0.16)',
        lw: attivoInAsta || (q.vintoLotto && martelloBattuto) ? 4 : 2,
      });

      g.save();
      if (fuori) g.globalAlpha = 0.52;

      // Paletta colorata sopra la testa (alzata in gara o durante mani con pollice giù)
      const pw = clamp(c.w * 0.28, 24, 52);
      const ph = pw * 0.92;
      const alzaPx = q.palettaY * (c.h * 0.34);
      const px = cx + c.w * 0.24;
      const py = c.y + c.h * 0.42 - alzaPx;
      g.strokeStyle = '#d6a46c';
      g.lineWidth = Math.max(4, pw * 0.16);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(px, py + ph * 0.3);
      g.lineTo(px, py + ph * 1.15);
      g.stroke();
      g.fillStyle = q.palettaY > 0.25 ? q.p.colore : '#64748b';
      g.strokeStyle = '#0f172a';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(px - pw / 2, py - ph / 2, pw, ph, pw * 0.24);
      g.fill();
      g.stroke();
      if (q.palettaY > 0.5) {
        ctx.testo(g, 'IO', px, py + 1, { dim: Math.max(11, pw * 0.38), colore: ctx.testoSu(q.p.colore), bordo: 0 });
      }

      // Avatar con posa/espressione coerente
      let pose = 'idle';
      let espr = null;
      if (attivoInAsta || (fase === 'mani' && q.su)) {
        pose = 'jump';
      } else if (affare) {
        pose = 'cheer';
        espr = 'felice';
      } else if (fregatura) {
        pose = 'sad';
        espr = 'triste';
      } else if (q.uscitaPrezzo !== null) {
        pose = 'sad';
      }
      const hAv = clamp(c.h * 0.52, 54, 130);
      ctx.avatar(g, q.p.av, cx - c.w * 0.04, c.y + c.h * 0.64, hAv, { pose, espr, t });

      g.restore();

      // Nome
      const dimNome = clamp(c.w * 0.13, 13, 22);
      ctx.etichetta(g, q.p.nome, cx, c.y + c.h * 0.72, q.p.colore, { dim: dimNome, maxW: c.w - 14 });

      // Portafoglio e stelle (nascoste nell'ultimo lotto!)
      const dimInfo = clamp(c.w * 0.11, 11, 19);
      const stelleTxt = nascondiStelle ? '?' : String(q.stelle);
      ctx.testo(g, `💰 ${q.soldi} · ⭐ ${stelleTxt}`, cx, c.y + c.h * 0.87, {
        dim: dimInfo,
        colore: '#f8fafc',
        maxW: c.w - 10,
      });

      // Stato uscita sotto la scheda
      if (q.uscitaPrezzo !== null) {
        const msg = q.motivoUscita === 'alVerde' ? 'AL VERDE!' : `fuori a ${q.uscitaPrezzo}`;
        ctx.testo(g, msg, cx, c.y + c.h * 0.97, {
          dim: Math.max(11, dimInfo * 0.9),
          colore: q.motivoUscita === 'alVerde' ? '#ff4d6d' : '#cbd5e1',
          maxW: c.w - 10,
        });
      } else if (q.saltato && fase === 'asta') {
        ctx.testo(g, 'salta', cx, c.y + c.h * 0.97, {
          dim: Math.max(11, dimInfo * 0.9),
          colore: '#94a3b8',
        });
      } else if (q.bluffLotto && martelloBattuto && (fase === 'martello' || fase === 'fine')) {
        ctx.testo(g, `😈 +${MANCIA_BLUFF} 💰`, cx, c.y + c.h * 0.97, {
          dim: Math.max(11, dimInfo * 0.95),
          colore: '#fde047',
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // API richiesta dal runner

  function input(id, d) {
    if (!d || !perId.has(id) || d.su === undefined) return;
    const g = perId.get(id);
    g.su = Boolean(d.su);
    if (fase === 'asta' && asta && !asta.chiusa) {
      impostaPollice(asta, id, g.su);
    }
  }

  return {
    inizia() {
      iniziaSbircia(0);
    },

    input,

    inputPrima(id, d) {
      input(id, d);
    },

    rientrato(id) {
      const g = perId.get(id);
      if (!g) return;
      g.su = false;
      if (fase === 'asta' && asta && !asta.chiusa) {
        impostaPollice(asta, id, false);
      }
      ctx.vista(id, vistaPer(g));
    },

    aggiorna(dt) {
      t += dt;
      prezzoBattito = Math.max(0, prezzoBattito - dt * 4.5);

      for (const g of gioc) {
        const palettaSu =
          (fase === 'mani' && g.su) ||
          (fase === 'asta' && g.inGara && g.uscitaPrezzo === null && g.su) ||
          ((fase === 'martello' || fase === 'fine') && martelloBattuto && g.vintoLotto);
        const target = palettaSu ? 1 : 0;
        g.palettaY += (target - g.palettaY) * Math.min(1, dt * 14);
      }

      if (finito || fase === 'attesa') return;
      tFase += dt;

      if (fase === 'sbircia') {
        if (tFase >= durataSbircia(lottoIdx)) iniziaMani();
      } else if (fase === 'mani') {
        if (tFase >= T_MANI) iniziaAsta();
      } else if (fase === 'asta' && asta) {
        for (const g of gioc) {
          if (!ctx.connesso(g.id)) {
            g.su = false;
            impostaPollice(asta, g.id, false);
          }
        }
        const eventi = passoAsta(asta, dt);
        for (const ev of eventi) {
          if (ev.tipo === 'prezzo') {
            sfx.tic();
            prezzoBattito = 1;
          } else if (ev.tipo === 'uscita') {
            const g = perId.get(ev.id);
            if (g) {
              g.uscitaPrezzo = ev.prezzo;
              g.motivoUscita = ev.motivo;
              const c = celle[g.idx];
              if (ev.motivo === 'alVerde') {
                sfx.fallimento();
                fx.testo(c.x + c.w / 2, c.y + c.h * 0.35, 'AL VERDE!', { colore: '#ff4d6d', dim: 32 });
              } else {
                sfx.lancio();
              }
              ctx.invia(ev.id, { fuori: ev.prezzo, verde: ev.motivo === 'alVerde' });
            }
          } else if (ev.tipo === 'caldo') {
            for (const id of ev.attivi) ctx.invia(id, { caldo: 1 });
          } else if (ev.tipo === 'chiusa') {
            iniziaMartello(ev.esito);
            break;
          }
        }
      } else if (fase === 'martello') {
        if (!martelloBattuto && tFase >= T_MARTELLO_COLPO) battiMartello();
        if (tFase >= T_MARTELLO) {
          if (lottoIdx + 1 >= LOTTI) termina();
          else iniziaSbircia(lottoIdx + 1);
        }
      }
    },

    disegna(g) {
      disegnaSala(g);
      disegnaHud(g);
      disegnaBanditore(g);
      disegnaPiedistallo(g);
      disegnaPrezzo(g);
      disegnaPubblico(g);
    },

    // Bot unico a una sola difficoltà: legge solo il proprio indizio e i dati pubblici.
    bot(id, dt) {
      if (finito || fase === 'attesa') return;
      const g = perId.get(id);
      if (!g) return;
      const cpu = ctx.cpu(id);
      const m = cpu.mem;

      if (fase === 'sbircia' && m.lotto !== lottoIdx) {
        if (g.su) input(id, { su: 0 });
        const lotto = lottoCorrente();
        const ind = lotto.indizi[id];
        const da = clamp(ind.da, lotto.min, lotto.max);
        const a = clamp(ind.a, lotto.min, lotto.max);
        const stima = (da + a) / 2;
        let limite =
          ind.tipo === 'esatto'
            ? stima + 1
            : stima * (0.8 + 0.3 * cpu.tratti.aggressivita) + cpu.gauss() * 1.8;
        const quota = g.soldi / (LOTTI - lottoIdx);
        if (quota > 14) limite *= 1.18;
        else if (quota < 6) limite *= 0.92;
        if (cpu.prob(0.15)) limite += cpu.num(2, 7);
        limite = Math.min(limite, g.soldi);

        m.lotto = lottoIdx;
        m.partecipa = limite >= 2;
        m.limite = limite;
        m.tAlza = cpu.num(0.08, T_MANI - 0.15);
        m.alzato = false;
        m.tAbbassa = null;
        m.abbassato = false;
      } else if (fase === 'mani' && m.lotto === lottoIdx) {
        if (m.partecipa && !m.alzato && tFase >= m.tAlza) {
          m.alzato = true;
          input(id, { su: 1 });
        }
      } else if (fase === 'asta' && m.lotto === lottoIdx) {
        if (m.partecipa && m.alzato && !m.abbassato && asta && !asta.chiusa && asta.prezzoCorrente >= m.limite) {
          if (m.tAbbassa === null) m.tAbbassa = cpu.num(0.1, 0.35);
          m.tAbbassa -= dt;
          if (m.tAbbassa <= 0) {
            m.abbassato = true;
            input(id, { su: 0 });
          }
        }
      }
    },
  };
}
