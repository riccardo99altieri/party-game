// Che Sagoma! sul telefono: la marionetta a tutto schermo. Si trascinano mani e piedi, anche
// tutti insieme; restano dove li lasci. Il buco si vede solo sulla TV: qui nessun suggerimento.

import { clamp } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';
import { RIPOSO, TIPI, E_PERFETTO, E_BUONO, limita, scheletro, leggiPosa } from './regole.js';
import { marionetta } from './disegno.js';

const INVIO = 60; // ms
const PRESA = 70; // px: da quanto lontano si prende una maniglia

const ESITI = {
  perfetto: { testo: 'PERFETTO!', colore: '#ffd23f', espr: 'felice', vibra: [30, 20, 30, 20, 60] },
  passa: { testo: 'DENTRO!', colore: '#4cd97b', espr: 'felice', vibra: 25 },
  striscio: { testo: 'AHI!', colore: '#ffb03a', espr: 'sorpreso', vibra: [40, 30] },
  splat: { testo: 'SPLAT!', colore: '#ff4d6d', espr: 'stordito', vibra: [140, 50, 90] },
};

export default {
  id: 'sagoma',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="sag">
        <div class="sag-top"><b class="sag-muro"></b><span class="sag-tipo"></span></div>
        <div class="sag-palco"></div>
        <button class="sag-riposo" aria-label="Rimetti dritta la marionetta">↺</button>
        <div class="sag-avviso" hidden></div>
      </div>
      <style>
        .sag { position:absolute; inset:0; display:flex; flex-direction:column; overflow:hidden; background:linear-gradient(#5b1230,#2a0d2e 70%,#1b0b22); }
        .sag-top { flex:none; display:flex; gap:10px; align-items:center; justify-content:space-between; padding:8px 14px; font-size:18px; font-weight:700; white-space:nowrap; }
        .sag-tipo { color:var(--giallo); }
        .sag-palco { position:relative; flex:1; min-height:0; touch-action:none; overflow:hidden; }
        .sag-riposo { position:absolute; right:10px; bottom:10px; width:52px; height:52px; padding:0; border:2px solid rgba(255,255,255,0.4); border-radius:50%; background:rgba(20,10,45,0.7); color:#fff; font-size:28px; line-height:1; touch-action:manipulation; }
        .sag-avviso { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; pointer-events:none; font-weight:700; font-size:min(17vw,76px); line-height:1.1; text-shadow:0 3px 0 #1b1030,0 0 18px #1b1030; animation:sag-entra .18s ease-out; }
        .sag-avviso[hidden] { display:none; }
        .sag-avviso small { font-size:.62em; }
        @keyframes sag-entra { from { transform:scale(.4); opacity:0; } }
      </style>`;
    const palco = el.querySelector('.sag-palco');
    const muroEl = el.querySelector('.sag-muro');
    const tipoEl = el.querySelector('.sag-tipo');
    const avviso = el.querySelector('.sag-avviso');

    let v = s || {};
    let posa = leggiPosa(v.p) || [...RIPOSO]; // per chi rientra a partita iniziata
    const dita = new Map(); // pointerId -> { k, dx, dy } (dalla punta del dito alla maniglia)
    let daMandare = false;
    let ultimoInvio = 0;
    let esito = null; // { esito, errori } dell'ultimo muro, finché non arriva il prossimo
    let scossone = 0;
    let lampo = 0;
    let tAnim = 0;
    let timerAvviso = 0;
    let prima = performance.now();
    const gonfia = [0, 0, 0, 0]; // maniglie prese: si ingrandiscono

    const cv = api.widgets.canvasPieno(palco, () => {});

    const misure = () => {
      const sc = Math.min(cv.w / 112, cv.h / 126);
      return { sc, x: cv.w / 2, y: cv.h / 2 + 14.5 * sc, r: Math.max(26, 8 * sc) };
    };

    function manda(ora = performance.now()) {
      daMandare = false;
      ultimoInvio = ora;
      api.invia({ p: posa.map(Math.round) });
    }

    palco.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const [px, py] = cv.punto(e);
      const m = misure();
      const prese = new Set([...dita.values()].map((d) => d.k));
      let meglio = null;
      for (let k = 0; k < 4; k++) {
        if (prese.has(k)) continue;
        const dx = m.x + posa[k * 2] * m.sc - px;
        const dy = m.y + posa[k * 2 + 1] * m.sc - py;
        const d = Math.hypot(dx, dy);
        if (d <= PRESA && (!meglio || d < meglio.d)) meglio = { k, dx, dy, d };
      }
      if (!meglio) return;
      cattura(palco, e.pointerId);
      dita.set(e.pointerId, meglio);
      api.vibra(10);
    });
    palco.addEventListener('pointermove', (e) => {
      const d = dita.get(e.pointerId);
      if (!d) return;
      const [px, py] = cv.punto(e);
      const m = misure();
      const [x, y] = limita(d.k, (px + d.dx - m.x) / m.sc, (py + d.dy - m.y) / m.sc);
      if (x === posa[d.k * 2] && y === posa[d.k * 2 + 1]) return;
      posa[d.k * 2] = x;
      posa[d.k * 2 + 1] = y;
      daMandare = true;
    });
    const lascia = (e) => {
      if (dita.delete(e.pointerId) && daMandare) manda();
    };
    palco.addEventListener('pointerup', lascia);
    palco.addEventListener('pointercancel', lascia);
    palco.addEventListener('contextmenu', (e) => e.preventDefault());

    el.querySelector('.sag-riposo').addEventListener('click', () => {
      dita.clear();
      posa = [...RIPOSO];
      api.vibra(12);
      manda();
    });

    function mostraAvviso(testo, colore, sotto = '') {
      clearTimeout(timerAvviso);
      avviso.hidden = true;
      void avviso.offsetWidth; // così l'animazione riparte ogni volta
      avviso.style.color = colore;
      avviso.textContent = testo;
      if (sotto) {
        const riga = document.createElement('small');
        riga.textContent = sotto;
        avviso.append(riga);
      }
      avviso.hidden = false;
      timerAvviso = setTimeout(() => (avviso.hidden = true), 1000);
    }

    function scrivi() {
      const tipo = TIPI[v.tipo];
      muroEl.textContent = v.fase === 'fine' ? 'Finito!' : v.n ? `Muro ${v.n}/${v.tot}` : 'Preparati…';
      tipoEl.textContent =
        v.fase === 'fine' ? '👏 Bravi tutti!'
        : v.fase === 'attesa' || !tipo ? '🧵 Trascina mani e piedi!'
        : v.tipo === 'normale' ? '📺 Guarda la TV!'
        : `${tipo.emoji} ${tipo.nome}`;
    }
    scrivi();

    function disegna(dt) {
      const { g, w, h } = cv;
      const m = misure();
      g.clearRect(0, 0, w, h);
      g.save();
      if (scossone > 0) g.translate((Math.random() - 0.5) * scossone * 50, (Math.random() - 0.5) * scossone * 50);

      // luce del palco
      const luce = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.55);
      luce.addColorStop(0, 'rgba(255,214,150,0.28)');
      luce.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = luce;
      g.fillRect(0, 0, w, h);

      marionetta(g, avatar, posa, m.x, m.y, m.sc, { t: tAnim, espr: esito ? ESITI[esito.esito].espr : null, fili: -20 });

      const ossa = scheletro(posa);
      const prese = new Set([...dita.values()].map((d) => d.k));
      for (let k = 0; k < 4; k++) {
        gonfia[k] += ((prese.has(k) ? 1 : 0) - gonfia[k]) * Math.min(1, dt * 18);
        const x = m.x + ossa[k].punta[0] * m.sc;
        const y = m.y + ossa[k].punta[1] * m.sc;
        const r = m.r * (1 + gonfia[k] * 0.28);
        const e = esito ? esito.errori[k] : null;
        const colore = e == null ? (k < 2 ? '#ffd23f' : '#3ec6ff') : e <= E_PERFETTO ? '#4cd97b' : e <= E_BUONO ? '#ffd23f' : '#ff4d6d';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.globalAlpha = (e == null ? 0.22 : 0.5) + gonfia[k] * 0.25;
        g.fillStyle = colore;
        g.fill();
        g.globalAlpha = 1;
        g.lineWidth = 7;
        g.strokeStyle = '#1b1030';
        g.stroke();
        g.lineWidth = 4 + gonfia[k] * 2;
        g.strokeStyle = gonfia[k] > 0.5 && e == null ? '#ffffff' : colore;
        g.stroke();
      }
      g.restore();
      if (lampo > 0) {
        g.fillStyle = `rgba(255,255,255,${clamp(lampo * 2.5, 0, 0.9)})`;
        g.fillRect(0, 0, w, h);
      }
    }

    const avatar = api.io.avatar;
    let raf = requestAnimationFrame(function f(ora) {
      raf = requestAnimationFrame(f);
      const dt = clamp((ora - prima) / 1000, 0, 0.1);
      prima = ora;
      tAnim += dt;
      scossone = Math.max(0, scossone - dt);
      lampo = Math.max(0, lampo - dt);
      const adesso = performance.now();
      if (daMandare && adesso - ultimoInvio >= INVIO) manda(adesso);
      disegna(dt);
    });

    return {
      aggiorna(nv) {
        if (!nv) return;
        if (nv.fase === 'muro') {
          esito = null;
          avviso.hidden = true;
          daMandare = true; // se un pacchetto si è perso (pausa, rete), la TV si rimette in pari
        }
        v = nv;
        scrivi();
      },
      messaggio(d) {
        if (!d) return;
        if (d.cambio) {
          lampo = 0.35;
          api.vibra([25, 25, 25]);
          mostraAvviso('🔀', '#fff', 'GUARDA LA TV!');
        } else if (ESITI[d.esito]) {
          const e = ESITI[d.esito];
          esito = { esito: d.esito, errori: d.errori || [] };
          if (d.esito === 'splat') scossone = 0.45;
          api.vibra(e.vibra);
          mostraAvviso(e.testo, e.colore, `+${d.punti}`);
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearTimeout(timerAvviso);
        cv.distruggi();
      },
    };
  },
};
