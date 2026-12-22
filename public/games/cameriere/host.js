// Cameriere Acrobata: ognuno tiene in equilibrio un'asta con una pila di piatti che cresce.
// Se cade tutto si ricomincia da zero: conta la pila più alta. Regole in regole.js.

import { TAU, clamp, lerp, shade } from '../../shared/util.js';
import { DURATA, OGNI_PIATTO, RIPRESA, LIMITE, nuovaAsta, passo, piattiDopo, raffiche, ventoA, punteggio, instabilita } from './regole.js';

export default {
  id: 'cameriere',
  nome: 'Cameriere Acrobata',
  emoji: '🍽️',
  colore: '#4338ca',
  descrizione: 'Tieni in equilibrio la pila di piatti… che continua a crescere!',
  comeSiGioca: [
    'Il tuo dito è la mano che regge l\'asta: appoggialo sul telefono e muovilo a destra e a sinistra per non farla cadere',
    `Ogni ${OGNI_PIATTO} secondi arriva un piatto in più, e l'asta diventa più ballerina. Occhio alle raffiche di vento 💨`,
    `Se cade tutto ricominci da zero piatti. Dopo ${DURATA} secondi vince chi ha fatto la pila più alta!`,
  ],
  controllo: 'equilibrio',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const seme = Math.floor(Math.random() * 1e9);
  const vento = raffiche(seme);
  let t = 0;
  let partito = false;
  let finito = false;
  let tSync = 0;
  let soffio = false;

  const celle = ctx.griglia(n, 40, 120, W - 80, H - 150, { rapporto: n <= 4 ? 0.72 : 0.95, spazio: 14 });
  const gioc = ctx.giocatori.map((p, i) => ({
    id: p.id, p, c: celle[i],
    asta: nuovaAsta(), hVista: 0, dVista: 0,
    piatti: 0, record: 0, totale: 0,
    da: 0, // da quando la pila di adesso è in piedi
    crollo: 0, crolli: 0,
  }));
  const perId = new Map(gioc.map((q) => [q.id, q]));
  const tempo = () => (partito ? ctx.tempo : 0);
  const vista = (q) => ctx.vista(q.id, { fase: finito ? 'fine' : partito ? 'via' : 'pronti', seme, record: q.record });
  gioc.forEach(vista);

  // misure del disegno dentro la cella
  const geo = (q) => {
    const { x, y, w, h } = q.c;
    const hAv = h * 0.36;
    return { cx: x + w / 2, terra: y + h - 34, hAv, semi: w * 0.3, yMano: y + h - 34 - hAv * 1.02, yCima: y + h * 0.4 };
  };

  function piatti(q, k) {
    const nuovi = Math.min(k, piattiDopo(tempo() - q.da + 0.6)); // mai più di quelli possibili
    if (nuovi <= q.piatti) return;
    q.totale += nuovi - q.piatti;
    q.piatti = nuovi;
    if (nuovi > q.record) q.record = nuovi;
    sfx.tic();
  }

  function crolla(q) {
    if (q.crollo > 0 || finito) return;
    const { cx, semi, yCima } = geo(q);
    fx.particelle(cx + (q.hVista + q.dVista) * semi, yCima, { n: 8 + Math.min(18, q.piatti * 2), colori: ['#ffffff', shade(q.p.colore, 0.35)], forma: 'coriandolo', vel: 420, dim: 17 });
    if (q.piatti) fx.testo(cx, yCima - 20, 'CRASH!', { colore: '#ff4d6d', dim: 44 });
    if (q.piatti >= 3) sfx.zap();
    sfx.colpo(0.7);
    q.crollo = RIPRESA;
    q.crolli++;
    q.piatti = 0;
    q.da = tempo() + RIPRESA;
  }

  function termina() {
    finito = true;
    const punteggi = {};
    const dettagli = {};
    for (const q of gioc) {
      punteggi[q.id] = punteggio(q);
      dettagli[q.id] = `${q.record} ${q.record === 1 ? 'piatto' : 'piatti'}${q.crolli ? ` · 💥${q.crolli}` : ''}`;
    }
    gioc.forEach(vista);
    ctx.fine({ punteggi, alto: true, dettagli });
  }

  // ---------------------------------------------------------------------------
  // CPU: vede l'asta com'era un attimo fa (e con un po' di imprecisione) e sposta la
  // mano per raddrizzarla, con la velocità di una mano vera.

  function pensaBot(q, dt) {
    const cpu = ctx.cpu(q.id);
    const m = cpu.mem;
    if (!m.storia) {
      m.storia = [];
      m.ritardo = cpu.per(0.26, 0.215, 0.185) * cpu.num(0.93, 1.07);
      m.rumore = 0;
      m.mano = 0;
      m.distratto = 0;
    }
    if (q.crollo > 0) {
      m.storia.length = 0;
      return;
    }
    m.storia.push({ t: tempo(), p: q.asta.p, v: q.asta.v });
    while (m.storia.length > 1 && m.storia[1].t <= tempo() - m.ritardo) m.storia.shift();
    const visto = m.storia[0];
    m.rumore += (cpu.errore(cpu.per(0.07, 0.052, 0.041)) - m.rumore) * Math.min(1, dt * 6);
    m.distratto -= dt;
    if (cpu.prob(cpu.per(0.08, 0.04, 0.022) * dt)) m.distratto = cpu.num(0.25, 0.5);
    if (m.distratto <= 0) {
      const p = visto.p + visto.v * m.ritardo * cpu.per(0.6, 0.8, 1) + m.rumore;
      const K = instabilita(q.piatti);
      const meta = clamp(p + (1.4 * p + 2.6 * visto.v) / K, -1, 1);
      const max = cpu.per(2.2, 3, 3.8) * dt;
      m.mano += clamp((meta - m.mano) * Math.min(1, dt * 16), -max, max);
    }
    const f = ventoA(vento, tempo()).forza;
    piatti(q, piattiDopo(tempo() - q.da));
    if (passo(q.asta, m.mano, dt / 2, q.piatti, f) || passo(q.asta, m.mano, dt / 2, q.piatti, f)) {
      crolla(q);
    }
    q.hVista = q.asta.h;
    q.dVista = q.asta.p - q.asta.h;
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function cameriere(g, q, capo) {
    const { x, y, w, h } = q.c;
    ctx.pannello(g, x, y, w, h, { r: 22, colore: capo ? 'rgba(255,210,63,0.20)' : 'rgba(20,12,60,0.45)', bordo: q.p.colore, lw: capo ? 6 : 3 });
    const { cx, terra, hAv, semi, yMano, yCima } = geo(q);
    const xm = cx + q.hVista * semi;
    const giu = q.crollo > 0;
    ctx.avatar(g, q.p.av, xm, terra, hAv, { pose: giu ? 'sad' : 'idle', t, look: giu ? [0, 0.6] : [clamp(q.dVista * 2, -1, 1), -1] });
    if (!giu) {
      const xc = cx + (q.hVista + q.dVista) * semi;
      const rischio = Math.abs(q.dVista) / LIMITE;
      g.lineCap = 'round';
      g.strokeStyle = '#1b1030';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(xm, yMano);
      g.lineTo(xc, yCima);
      g.stroke();
      g.strokeStyle = rischio > 0.6 ? '#ff4d6d' : rischio > 0.35 ? '#ffd23f' : '#e2e8f0';
      g.lineWidth = 7;
      g.stroke();
      const L = Math.min(w * 0.3, 130);
      const passoY = Math.min(12, (yCima - y - 26) / Math.max(1, q.piatti + 1));
      g.save();
      g.translate(xc, yCima);
      g.rotate(Math.atan2(xc - xm, yMano - yCima) * 0.7);
      g.lineWidth = 2;
      g.strokeStyle = '#1b1030';
      for (let i = 0; i <= q.piatti; i++) {
        const larg = i ? L * 0.72 : L;
        g.beginPath();
        g.ellipse(0, -i * passoY, larg / 2, larg * 0.09, 0, 0, TAU);
        g.fillStyle = !i ? '#cbd5e1' : i % 2 ? shade(q.p.colore, 0.35) : '#ffffff';
        g.fill();
        g.stroke();
      }
      g.restore();
    }
    ctx.etichetta(g, q.p.nome, cx, y + h - 18, q.p.colore, { dim: n > 8 ? 18 : 22, maxW: w - 60 });
    const dim = n > 8 ? 30 : 40;
    ctx.testo(g, String(q.piatti), x + 16, y + 14 + dim / 2, { dim: dim * 1.2, allinea: 'left' });
    ctx.testo(g, `🏆${q.record}`, x + w - 14, y + 12 + dim / 2, { dim: dim * 0.8, allinea: 'right', colore: '#ffd23f' });
  }

  return {
    inizia() {
      partito = true;
      gioc.forEach(vista);
      ctx.invia('*', { t: 0 });
    },

    aggiorna(dt) {
      t += dt;
      if (!partito || finito) return;
      const tt = tempo();
      tSync -= dt;
      if (tSync <= 0) {
        tSync = 0.4;
        ctx.invia('*', { t: tt });
      }
      const v = ventoA(vento, tt);
      if (v.avviso && !soffio) sfx.whoosh();
      soffio = !!(v.avviso || v.forza);
      for (const q of gioc) {
        if (q.crollo > 0) {
          q.crollo -= dt;
          if (q.crollo <= 0) {
            q.dVista = 0;
            if (q.p.bot) q.asta = nuovaAsta(q.asta.h, Math.random() < 0.5 ? -1 : 1);
          }
        } else if (!q.p.bot) {
          // il telefono manda la posizione 12 volte al secondo: qui si ammorbidisce
          const k = Math.min(1, dt * 18);
          q.hVista = lerp(q.hVista, q.asta.h, k);
          q.dVista = lerp(q.dVista, q.asta.p - q.asta.h, k);
        }
      }
      if (tt >= DURATA) termina();
    },

    disegna(g) {
      const f = g.createLinearGradient(0, 0, 0, H);
      f.addColorStop(0, '#1e1b4b');
      f.addColorStop(1, '#4c3a9e');
      g.fillStyle = f;
      g.fillRect(0, 0, W, H);
      // tendone da circo
      g.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 12; i += 2) {
        g.beginPath();
        g.moveTo(W / 2, -200);
        g.lineTo((i * W) / 11 - 60, H);
        g.lineTo(((i + 1) * W) / 11 - 60, H);
        g.fill();
      }
      const v = ventoA(vento, tempo());
      const verso = partito && !finito ? v.avviso || Math.sign(v.forza) : 0;
      if (verso && !v.avviso) {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 5;
        g.beginPath();
        for (let i = 0; i < 26; i++) {
          const x = (((i * 317 + t * 1500 * verso) % (W + 300)) + W + 300) % (W + 300) - 150;
          const y = 130 + ((i * 191) % (H - 180));
          g.moveTo(x, y);
          g.lineTo(x - 120 * verso, y + 4);
        }
        g.stroke();
      }
      const max = Math.max(...gioc.map((q) => q.record));
      for (const q of gioc) cameriere(g, q, max > 0 && q.record === max);
      ctx.barraTempo(g, DURATA - tempo(), DURATA);
      if (verso) ctx.testo(g, verso > 0 ? '💨 VENTO ➡️' : '⬅️ VENTO 💨', W / 2, 92, { dim: 42, colore: v.avviso ? '#ffd23f' : '#fff' });
    },

    input(id, d) {
      const q = perId.get(id);
      if (!q || !d || finito) return;
      if (d.c) {
        if (Number.isFinite(Number(d.n))) piatti(q, Math.floor(Number(d.n)));
        crolla(q);
        return;
      }
      const h = Number(d.h);
      const dd = Number(d.d);
      if (!Number.isFinite(h) || !Number.isFinite(dd)) return;
      q.asta.h = clamp(h, -1, 1);
      q.asta.p = q.asta.h + clamp(dd, -LIMITE, LIMITE);
      if (q.crollo <= 0 && Number.isFinite(Number(d.n))) piatti(q, Math.floor(Number(d.n)));
    },

    bot(id, dt) {
      if (partito && !finito) pensaBot(perId.get(id), dt);
    },
  };
}
