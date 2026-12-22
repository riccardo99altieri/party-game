// Palloncino al Limite sul telefono: una pompa a stantuffo da tirare su e spingere giù, e
// sotto, ben staccato, ANNODA. Il punto di scoppio qui non si vede: si guarda la TV!

import { TAU, clamp, lerp, shade } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';
import { ARIA_MIN_NODO, ARIA_PER_CORSA, LIMITE_MAX } from './regole.js';

export default {
  id: 'palloncino',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="pal">
        <div class="pal-top"><span>🔒 Sicuri: <b class="pal-punti">0</b> pt</span><span class="pal-tempo"></span></div>
        <div class="pal-stato"></div>
        <div class="pal-pompa"></div>
        <div class="pal-nodo"></div>
        <div class="pal-botto">💥<br>SCOPPIATO!</div>
      </div>
      <style>
        .pal { position:absolute; inset:0; display:flex; flex-direction:column; }
        .pal-top { flex:none; display:flex; justify-content:space-between; padding:12px 16px 2px; font-size:21px; font-weight:700; }
        .pal-punti { color:#ffd23f; font-size:26px; }
        .pal-stato { flex:none; min-height:24px; text-align:center; font-size:16px; font-weight:700; opacity:.85; }
        .pal-stato.urgente { color:#ffd23f; font-size:19px; opacity:1; animation:pal-lampo .5s steps(2) infinite; }
        @keyframes pal-lampo { 50% { color:#ff4d6d; } }
        .pal-pompa { position:relative; flex:74; min-height:0; touch-action:none; }
        .pal-nodo { flex:26; min-height:0; padding:18px 14px calc(16px + env(safe-area-inset-bottom)); border-top:3px dashed rgba(255,255,255,0.25); touch-action:none; }
        .pal-nodo .pad-btn { line-height:1.2; font-size:30px; }
        .pal-nodo small { display:block; font-size:19px; font-weight:700; }
        .pal-botto { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; font-size:52px; font-weight:700; line-height:1.2; background:rgba(153,27,27,0.88); opacity:0; pointer-events:none; }
        .pal-botto.su { opacity:1; }
      </style>`;
    const zona = el.querySelector('.pal-pompa');
    const puntiEl = el.querySelector('.pal-punti');
    const tempoEl = el.querySelector('.pal-tempo');
    const statoEl = el.querySelector('.pal-stato');
    const bottoEl = el.querySelector('.pal-botto');
    const cv = api.widgets.canvasPieno(zona, () => {});

    let v = {};
    let storditoFino = 0;
    let nodoFino = 0;
    let ultimoNodo = 0;
    let pos = 1; // lo stantuffo: 0 tutto su, 1 tutto giù
    let dito = null; // { id, y }
    let daMandare = 0;
    let spinta = 0; // corsa in giù dall'ultima volta che si è arrivati in fondo
    let perSbuffo = 0;
    let secondo = null;
    let testoBottone = '';
    const sbuffi = []; // k: a che punto del tubo sono (0..1)

    const bottone = api.widgets.pulsante(el.querySelector('.pal-nodo'), {
      testo: '🪢 ANNODA!',
      colore: '#16a34a',
      onPremi: () => {
        if (!annodabile()) return;
        daMandare = 0; // si incassa quello che si vede, non l'aria ancora per strada
        api.invia({ n: 1 });
        api.vibra([20, 30, 40]);
        v = { ...v, aria: 0, valore: 0 };
      },
    });

    const stordito = () => performance.now() < storditoFino;
    const annodabile = () => v.fase === 'via' && !stordito() && v.aria >= ARIA_MIN_NODO;

    function nuovoStato(d) {
      v = { ...v, ...d };
      if (d.stordito > 0) storditoFino = performance.now() + d.stordito * 1000;
      else if (d.stordito === 0) storditoFino = 0;
      if (d.resta != null && d.resta !== secondo) {
        secondo = d.resta;
        if (v.fase === 'via' && secondo > 0 && secondo <= 5) api.vibra(35);
      }
    }
    nuovoStato(s || {});

    // ---- il dito sulla pompa: conta solo quanto si muove, da dovunque lo si prenda ----
    const corsa = () => cv.h * 0.38;
    zona.addEventListener('pointerdown', (e) => {
      if (dito) return;
      cattura(zona, e.pointerId);
      dito = { id: e.pointerId, y: e.clientY };
    });
    zona.addEventListener('pointermove', (e) => {
      if (!dito || e.pointerId !== dito.id) return;
      const nuova = clamp(pos + (e.clientY - dito.y) / corsa(), 0, 1);
      dito.y = e.clientY;
      const giu = nuova - pos;
      pos = nuova;
      if (giu <= 0 || v.fase !== 'via' || stordito()) return;
      daMandare += giu * ARIA_PER_CORSA;
      spinta += giu;
      perSbuffo += giu;
      if (perSbuffo > 0.08) {
        perSbuffo = 0;
        sbuffi.push({ k: 0 });
      }
      if (pos >= 0.98 && spinta > 0.15) {
        spinta = 0;
        api.vibra(10);
        for (let i = 0; i < 3; i++) sbuffi.push({ k: -i * 0.07 });
      }
    });
    const su = (e) => {
      if (dito && e.pointerId === dito.id) dito = null;
    };
    zona.addEventListener('pointerup', su);
    zona.addEventListener('pointercancel', su);

    const timer = setInterval(() => {
      if (daMandare < 0.05) return;
      api.invia({ p: Math.round(daMandare * 100) / 100 });
      daMandare = 0;
    }, 50);

    // ---- disegno ----
    function disegna(dt) {
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      const cx = w * 0.46;
      const largo = Math.min(w * 0.34, 130);
      const yAlto = h * 0.06;
      const c = corsa();
      const yMano = yAlto + pos * c;
      const cima = yAlto + c + 22;
      const fondo = cima + c + 30;
      const stantuffo = cima + 5 + pos * c;
      const caldo = clamp((v.aria || 0) / LIMITE_MAX, 0, 1); // più è pieno, più si scalda
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // il tubo, fino al palloncino sulla TV
      const P = [[cx + largo / 2, fondo - 18], [w * 0.99, fondo + 6], [w * 0.72, h * 0.34], [w * 0.91, -16]];
      const sulTubo = (k) => {
        const m = 1 - k;
        return [0, 1].map((i) => m * m * m * P[0][i] + 3 * m * m * k * P[1][i] + 3 * m * k * k * P[2][i] + k * k * k * P[3][i]);
      };
      g.beginPath();
      g.moveTo(...P[0]);
      g.bezierCurveTo(...P[1], ...P[2], ...P[3]);
      g.strokeStyle = '#1b1030';
      g.lineWidth = 25;
      g.stroke();
      g.strokeStyle = api.io.colore;
      g.lineWidth = 16;
      g.stroke();
      for (const b of sbuffi) {
        b.k += dt * 2.6;
        if (b.k < 0 || b.k > 1) continue;
        const [x, y] = sulTubo(b.k);
        g.beginPath();
        g.arc(x, y, 9, 0, TAU);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.fill();
      }
      for (let i = sbuffi.length - 1; i >= 0; i--) if (sbuffi[i].k > 1) sbuffi.splice(i, 1);

      // il cilindro: metallo che si scalda
      const metallo = g.createLinearGradient(cx - largo / 2, 0, cx + largo / 2, 0);
      const base = `rgb(${Math.round(lerp(148, 248, caldo))},${Math.round(lerp(163, 130, caldo))},${Math.round(lerp(184, 100, caldo))})`;
      metallo.addColorStop(0, '#64748b');
      metallo.addColorStop(0.3, '#f1f5f9');
      metallo.addColorStop(0.55, base);
      metallo.addColorStop(1, '#475569');
      g.beginPath();
      g.roundRect(cx - largo / 2, cima, largo, fondo - cima, 16);
      g.fillStyle = metallo;
      g.fill();
      // la camera d'aria, sotto lo stantuffo: si riempie tirando su
      g.fillStyle = 'rgba(56,189,248,0.6)';
      g.beginPath();
      g.roundRect(cx - largo / 2 + 9, stantuffo + 14, largo - 18, Math.max(0, fondo - 8 - stantuffo - 14), 8);
      g.fill();
      g.strokeStyle = 'rgba(27,16,48,0.55)';
      g.lineWidth = 3;
      for (let i = 1; i < 10; i++) {
        const y = cima + ((fondo - cima) * i) / 10;
        g.beginPath();
        g.moveTo(cx - largo / 2 + 12, y);
        g.lineTo(cx - largo / 2 + (i % 5 ? 26 : 38), y);
        g.stroke();
      }
      // asta, stantuffo e maniglia a T
      g.strokeStyle = '#1b1030';
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(cx, yMano);
      g.lineTo(cx, stantuffo);
      g.stroke();
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 12;
      g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = '#1b1030';
      g.fillStyle = '#334155';
      g.beginPath();
      g.roundRect(cx - largo / 2 + 7, stantuffo, largo - 14, 15, 6);
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(cx - largo / 2 - 7, cima - 9, largo + 14, 18, 8);
      g.fillStyle = '#475569';
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(cx - largo / 2 - 14, fondo - 8, largo + 28, 20, 8);
      g.fill();
      g.stroke();
      const mano = Math.min(w * 0.64, 250);
      g.beginPath();
      g.roundRect(cx - mano / 2, yMano - 19, mano, 38, 19);
      g.fillStyle = api.io.colore;
      g.fill();
      g.stroke();
      g.strokeStyle = shade(api.io.colore, 0.5);
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx - mano / 2 + 18, yMano - 8);
      g.lineTo(cx + mano / 2 - 18, yMano - 8);
      g.stroke();
      // cosa fare adesso: tira su o spingi giù
      if (v.fase === 'via' && !stordito()) {
        g.font = `700 ${Math.round(Math.min(w * 0.1, 40))}px Fredoka, 'Segoe UI', sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.globalAlpha = dito ? 0.25 : 0.9;
        g.fillText(pos > 0.5 ? '⬆️' : '⬇️', w * 0.07, yAlto + c / 2);
        g.globalAlpha = 1;
      }
    }

    function testi(ora) {
      const botto = ora < storditoFino;
      bottoEl.classList.toggle('su', botto);
      puntiEl.textContent = v.punti || 0;
      tempoEl.textContent = v.resta != null ? `⏱ ${v.resta}` : '';
      const urgente = v.fase === 'via' && v.resta <= 5 && v.resta > 0;
      statoEl.classList.toggle('urgente', urgente);
      statoEl.textContent =
        v.fase === 'fine' ? '⏱ Finito! Contano solo quelli annodati'
        : v.fase !== 'via' ? 'Pronti a pompare…'
        : urgente ? '⏰ ANNODA PRIMA DELLO ZERO!'
        : ora < nodoFino ? `🔒 +${ultimoNodo} pt al sicuro!`
        : `🎈 Palloncino #${v.k || 1} · 👀 guarda la TV!`;
      const ok = annodabile();
      const piccolo = ok ? `+${v.valore} pt` : v.fase === 'via' && !botto ? 'gonfia ancora un po\'' : '';
      const nuovo = `🪢 ANNODA!${piccolo ? `<small>${piccolo}</small>` : ''}`;
      if (nuovo !== testoBottone) {
        testoBottone = nuovo;
        bottone.innerHTML = nuovo;
      }
      if (bottone.disabled === ok) {
        bottone.disabled = !ok;
        if (!ok) bottone.classList.remove('premuto');
      }
    }

    let prima = performance.now();
    let raf = requestAnimationFrame(function f(ora) {
      const dt = clamp((ora - prima) / 1000, 0, 0.05);
      prima = ora;
      disegna(dt);
      testi(performance.now());
      raf = requestAnimationFrame(f);
    });
    testi(performance.now());

    return {
      aggiorna(nv) {
        if (!nv) return;
        nuovoStato(nv);
        testi(performance.now());
      },
      messaggio(d) {
        nuovoStato(d);
        if (d.scoppio) api.vibra([160, 50, 200]);
        if (d.nodo) {
          ultimoNodo = d.nodo;
          nodoFino = performance.now() + 1100;
        }
        // il bottone mostra subito il valore nuovo, senza aspettare il prossimo disegno
        testi(performance.now());
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearInterval(timer);
        cv.distruggi();
      },
    };
  },
};
