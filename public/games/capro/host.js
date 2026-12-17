// Il Capro Espiatorio: 20 secondi di voto pubblico. Chi riceve più voti si prende
// il peso da una tonnellata in testa. Negli ultimi 5 secondi scende la nebbia:
// la TV smette di aggiornarsi, ma sui telefoni si può ancora cambiare idea.

import { TAU, clamp } from '../../shared/util.js';
import { DURATA, NEBBIA, P_CAPRO, P_BRANCO, P_FANTASMA, esitoRound } from './regole.js';

const T_ESITO = 9;
const CX = 960;
const CY = 680;
const RX = 760;
const RY = 270;

export default {
  id: 'capro',
  nome: 'Il Capro Espiatorio',
  emoji: '🐐',
  colore: '#c2410c',
  descrizione: 'Vota chi si prenderà il peso in testa… e spera che non sia tu!',
  comeSiGioca: [
    `Per ${DURATA} secondi tocca la faccia di chi vuoi votare: puoi cambiare voto quante volte vuoi. Sulla TV si vede in diretta chi vota chi`,
    `Negli ultimi ${NEBBIA} secondi scende la nebbia: la TV non si aggiorna più, ma sui telefoni puoi ancora cambiare idea`,
    `Il più votato (o i parimerito) prende il peso: ${P_CAPRO}. Chi ha votato il Capro: +${P_BRANCO} (Branco). Chi finisce con zero voti: +${P_FANTASMA} (Fantasma)`,
  ],
  controllo: 'votazione',
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const ids = ctx.giocatori.map((p) => p.id);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const perId = new Map(ctx.giocatori.map((p) => [p.id, p]));
  const r = n <= 4 ? 70 : n <= 8 ? 62 : n <= 12 ? 52 : 44;
  const pos = ids.map((_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) };
  });

  let fase = 'voto';
  let tFase = 0;
  let t = 0;
  let finito = false;
  let voti = {}; // votante -> bersaglio (stato vero)
  let visti = {}; // quello che mostra la TV (congelato quando scende la nebbia)
  let nebbia = false;
  let esito = null;
  let caduto = false;
  let fanfara = false;
  const fine = ctx.ora() + DURATA * 1000;

  const altriDi = (id) => ctx.giocatori.filter((p) => p.id !== id).map((p) => ({ id: p.id, nome: p.nome, av: p.av, colore: p.colore }));
  for (const p of ctx.giocatori) ctx.vista(p.id, { fase, fine, nebbia: fine - NEBBIA * 1000, altri: altriDi(p.id) });
  sfx.bip();

  const restano = () => Math.max(0, (fine - ctx.ora()) / 1000);

  function risolvi() {
    fase = 'esito';
    tFase = 0;
    visti = { ...voti };
    esito = esitoRound(voti, ids);
    for (const p of ctx.giocatori) {
      ctx.vista(p.id, { fase, voto: voti[p.id] ?? null, capro: esito.capri.includes(p.id), voti: esito.ricevuti[p.id], punti: esito.punti[p.id], capri: esito.capri.map((c) => perId.get(c).nome) });
    }
    sfx.boom();
  }

  function termina() {
    finito = true;
    ctx.fine({ punteggi: { ...esito.punti }, alto: true, fmt: (v) => `${v > 0 ? '+' : ''}${v} punti` });
  }

  // chi ha votato chi, secondo quello che la TV può mostrare
  const votantiDi = (id) => ids.filter((v) => visti[v] === id);

  // -------------------------------------------------------------------------
  // Disegno

  function corda(g, i, f, nVoti, anello, tagliata) {
    const { x } = pos[i];
    g.strokeStyle = '#c9a66b';
    g.lineWidth = 9 - 6 * f;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, anello);
    g.stroke();
    // fibre che si sfilacciano: una per ogni voto
    g.strokeStyle = '#e8d3a2';
    g.lineWidth = 2;
    for (let k = 0; k < Math.min(nVoti, 14); k++) {
      const yy = ((k * 0.618 + i * 0.37) % 1) * (anello - 40) + 20;
      const s = k % 2 ? 1 : -1;
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x + s * (8 + (k % 3) * 3), yy + 12);
      g.stroke();
    }
  }

  function peso(g, x, y, w, h, scala = 1) {
    g.save();
    g.translate(x, y);
    g.scale(scala, scala);
    g.beginPath();
    g.moveTo(-w * 0.32, -h / 2);
    g.lineTo(w * 0.32, -h / 2);
    g.lineTo(w / 2, h / 2);
    g.lineTo(-w / 2, h / 2);
    g.closePath();
    g.fillStyle = '#3a3f4a';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#161922';
    g.stroke();
    g.beginPath();
    g.arc(0, -h / 2 - 8, 9, 0, TAU);
    g.strokeStyle = '#9aa3b2';
    g.lineWidth = 5;
    g.stroke();
    ctx.testo(g, '1 TON', 0, 2, { dim: h * 0.42, colore: '#e5e7eb', bordo: 0 });
    g.restore();
  }

  function giocatore(g, i) {
    const p = ctx.giocatori[i];
    const { x, y } = pos[i];
    const chi = votantiDi(p.id);
    const f = clamp(chi.length / Math.max(2, (n - 1) * 0.6), 0, 1);
    const capro = esito && esito.capri.includes(p.id);
    const ww = r * 1.7;
    const wh = r * 0.95;
    const wy0 = y - r * 1.55 - 14 - 50 - 6 - wh / 2;
    const teste = y - r * 0.15; // il peso si ferma sulla testa
    let wy = wy0;
    let schiacciato = false;
    if (fase === 'esito' && capro) {
      const k = clamp((tFase - 1.6) / 0.45, 0, 1);
      wy = wy0 + (teste - r * 0.9 - wy0) * k * k;
      schiacciato = k >= 1;
    }
    const dondola = fase === 'voto' ? Math.sin(t * (6 + f * 12) + i) * f * 7 : 0;
    const spezzata = fase === 'esito' && capro && tFase > 1.6;
    corda(g, i, f, chi.length, spezzata ? wy0 - wh / 2 - 60 : wy - wh / 2 - 17, spezzata);
    peso(g, x + dondola, wy, ww, wh);
    // chi sta votando: pallini colorati con l'iniziale, sotto il peso
    const righe = 7;
    chi.slice(0, righe * 2).forEach((v, k) => {
      const q = perId.get(v);
      const riga = Math.floor(k / righe);
      const su = Math.min(righe, chi.length - riga * righe);
      const cx = x + ((k % righe) - (su - 1) / 2) * 24;
      const cy = y - r * 1.55 - 14 - riga * 25;
      g.beginPath();
      g.arc(cx, cy, 11, 0, TAU);
      g.fillStyle = q.colore;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#161922';
      g.stroke();
      ctx.testo(g, q.nome.slice(0, 1).toUpperCase(), cx, cy + 1, { dim: 14, bordo: 0, colore: ctx.testoSu(q.colore) });
    });
    if (chi.length > righe * 2) ctx.testo(g, `+${chi.length - righe * 2}`, x + 100, y - r * 1.55 - 24, { dim: 20 });
    // avatar
    g.save();
    if (schiacciato) {
      g.translate(x, y + r * 0.7);
      g.scale(1.15, 0.6);
      g.translate(-x, -(y + r * 0.7));
    }
    const fantasma = fase === 'esito' && tFase > 2.4 && esito.ricevuti[p.id] === 0;
    ctx.testa(g, p.av, x, y, r, { t, espr: schiacciato ? 'stordito' : fantasma ? 'felice' : null });
    g.restore();
    ctx.testo(g, p.nome, x, y + r * 1.35, { dim: Math.min(26, r * 0.55), maxW: 200 });
    if (fase === 'esito') {
      if (capro && schiacciato) ctx.testo(g, `${P_CAPRO}`, x, y - r * 0.2, { dim: 54, colore: '#ff4d6d' });
      if (fantasma) ctx.testo(g, `👻 +${P_FANTASMA}`, x, y - r * 1.9, { dim: 38, colore: '#a5f3fc' });
      if (tFase > 3 && voti[p.id] && esito.capri.includes(voti[p.id]) && voti[p.id] !== p.id) ctx.testo(g, `🐑 +${P_BRANCO}`, x, y + r * 1.35 + 28, { dim: 26, colore: '#fde68a' });
    }
  }

  function disegnaNebbia(g, quanta) {
    if (quanta <= 0) return;
    g.save();
    g.globalAlpha = 0.55 * quanta;
    g.fillStyle = '#9aa7b5';
    g.fillRect(0, 110, W, H - 110);
    for (let k = 0; k < 16; k++) {
      const bx = ((k * 331 + t * (18 + (k % 4) * 9)) % (W + 600)) - 300;
      const by = 200 + ((k * 197) % 800);
      const gr = g.createRadialGradient(bx, by, 10, bx, by, 330);
      gr.addColorStop(0, 'rgba(235,240,245,0.9)');
      gr.addColorStop(1, 'rgba(235,240,245,0)');
      g.globalAlpha = 0.8 * quanta;
      g.fillStyle = gr;
      g.beginPath();
      g.arc(bx, by, 330, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  return {
    aggiorna(dt) {
      t += dt;
      tFase += dt;
      if (finito) return;
      if (fase === 'voto') {
        const rim = restano();
        if (!nebbia && rim <= NEBBIA) {
          nebbia = true;
          visti = { ...voti };
          sfx.whoosh();
        }
        if (!nebbia) visti = voti;
        if (nebbia && Math.ceil(rim) !== Math.ceil(rim + dt)) sfx.tic();
        if (rim <= 0) risolvi();
      } else {
        if (!caduto && tFase > 2.05) {
          caduto = true;
          fx.scuoti(18);
          sfx.boom();
          for (const c of esito.capri) fx.particelle(pos[idx.get(c)].x, pos[idx.get(c)].y, { n: 36, colori: ['#9aa3b2', '#ffd23f', '#fff'], vel: 500, grav: 500, dim: 14 });
        }
        if (tFase > 3.2 && !fanfara) {
          fanfara = true;
          sfx.fanfara();
        }
        if (tFase >= T_ESITO) termina();
      }
    },

    disegna(g) {
      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, '#2a1a12');
      grd.addColorStop(1, '#4a2a18');
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      ctx.pannello(g, 40, 20, 330, 76, { r: 38 });
      ctx.testo(g, '🐐 Capro Espiatorio', 205, 58, { dim: 30 });
      for (let i = 0; i < n; i++) giocatore(g, i);
      if (fase === 'voto') {
        ctx.barraTempo(g, restano(), DURATA, { w: 700, x: W / 2 - 350, y: 40 });
        disegnaNebbia(g, clamp((NEBBIA - restano()) / 0.8, 0, 1));
        if (nebbia) {
          ctx.testo(g, `${Math.ceil(restano())}`, W / 2, CY, { dim: 260, colore: '#e5e7eb' });
          ctx.testo(g, '🌫️ NEBBIA! I voti sono nascosti: sui telefoni si vota ancora', W / 2, 150, { dim: 44, colore: '#fff' });
        } else {
          ctx.testo(g, 'Tocca sul telefono la faccia di chi vuoi infamare', W / 2, CY, { dim: 36, colore: '#fde68a' });
        }
      } else {
        disegnaNebbia(g, 1 - tFase / 1.2);
        const nomi = esito.capri.map((c) => perId.get(c).nome).join(' e ');
        if (tFase > 1.2) ctx.testo(g, esito.capri.length ? `🐐 Il Capro: ${nomi}!` : 'Nessun voto: nessun Capro!', W / 2, CY - 20, { dim: 66, colore: '#ffd23f' });
        if (tFase > 1.2 && esito.capri.length) ctx.testo(g, `${esito.ricevuti[esito.capri[0]]} voti`, W / 2, CY + 50, { dim: 40 });
      }
    },

    input(id, d) {
      if (fase !== 'voto' || finito || !perId.has(id) || !d || ctx.ora() >= fine) return;
      if (d.v === id || !perId.has(d.v)) return;
      if (voti[id] !== d.v) sfx.pop();
      voti[id] = d.v;
    },

    // Bot unico, uguale a tutti i livelli: vota uno a caso (spesso il più votato in TV) e ogni tanto cambia idea.
    bot(id, dt) {
      if (fase !== 'voto' || finito || !perId.has(id)) return;
      const m = ctx.cpu(id).mem;
      m.t = (m.t ?? Math.random() * 6 + 1) - dt;
      if (m.t > 0) return;
      m.t = Math.random() * 6 + 2;
      const altri = ids.filter((x) => x !== id);
      let scelto = altri[Math.floor(Math.random() * altri.length)];
      if (Math.random() < 0.5) {
        const conta = {};
        for (const b of Object.values(visti)) conta[b] = (conta[b] || 0) + 1;
        const top = altri.sort((a, b) => (conta[b] || 0) - (conta[a] || 0))[0];
        if (conta[top]) scelto = top;
      }
      this.input(id, { v: scelto });
    },
  };
}
