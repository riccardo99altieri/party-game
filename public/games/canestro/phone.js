// Canestro Pazzo sul telefono: punta il telefono verso lo schermo grande e lancia il tuo
// pallone (del tuo colore) col dito. Direzione del dito = verso dove va sullo schermo,
// velocità = quanto lontano arriva.

import { TAU, clamp } from '../../shared/util.js';
import { cattura, eventiFusi } from '../../phone/widgets.js';
import { gestoTiro, RICARICA } from './regole.js';

const COMMENTI = {
  dentro: ['🎯 Canestro!', '#4cd97b'],
  sponda: ['🏀 Di tabellone!', '#4cd97b'],
  ferro: ['😬 Sul ferro!', '#ffd23f'],
  corto: ['⬆️ Corto: più forte!', '#ff8a3d'],
  lungo: ['⬇️ Lungo: più piano!', '#ff8a3d'],
  sinistra: ['➡️ Troppo a sinistra!', '#ff8a3d'],
  destra: ['⬅️ Troppo a destra!', '#ff8a3d'],
};

export default {
  id: 'canestro',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="can">
        <div class="can-top"><span class="can-serie"></span><b class="can-esito">📱⬆️ Punta il telefono verso la TV</b><span class="can-punti"></span></div>
        <div class="can-campo"></div>
      </div>
      <style>
        .can { position:absolute; inset:0; display:flex; flex-direction:column; }
        .can-top { flex:none; display:flex; align-items:center; gap:8px; padding:12px 14px; font-weight:700; }
        .can-esito { flex:1; text-align:center; font-size:20px; }
        .can-punti, .can-serie { min-width:58px; font-size:22px; }
        .can-punti { text-align:right; color:var(--giallo); }
        .can-campo { position:relative; flex:1; min-height:0; touch-action:none; }
      </style>`;
    const esitoEl = el.querySelector('.can-esito');
    const puntiEl = el.querySelector('.can-punti');
    const serieEl = el.querySelector('.can-serie');
    const campo = el.querySelector('.can-campo');
    const cv = api.widgets.canvasPieno(campo, () => {});

    let v = s || {};
    let presa = null; // { id, punti: [{x, y, t}], dx, dy }
    let volo = null; // { ang, t0 }
    let prontaDa = 0;
    let ultimaForza = null;
    let coloreForza = '#ffffff';

    const casa = () => [cv.w / 2, cv.h * 0.74];
    const raggio = () => Math.min(cv.w * 0.2, cv.h * 0.15);
    const puo = (ora) => v.fase === 'via' && !presa && ora >= prontaDa;

    campo.addEventListener('pointerdown', (e) => {
      if (!puo(performance.now())) return;
      const [x, y] = cv.punto(e);
      cattura(campo, e.pointerId);
      presa = { id: e.pointerId, x0: x, y0: y, dx: 0, dy: 0, punti: [{ x, y, t: e.timeStamp }] };
    });
    function segui(e) {
      for (const ev of eventiFusi(e)) {
        const [x, y] = cv.punto(ev);
        presa.punti.push({ x, y, t: ev.timeStamp });
        presa.dx = x - presa.x0;
        presa.dy = y - presa.y0;
      }
      if (presa.punti.length > 60) presa.punti.splice(0, 30);
    }
    campo.addEventListener('pointermove', (e) => {
      if (presa && e.pointerId === presa.id) segui(e);
    });
    campo.addEventListener('pointerup', (e) => {
      if (!presa || e.pointerId !== presa.id) return;
      const [x, y] = cv.punto(e);
      presa.punti.push({ x, y, t: e.timeStamp });
      const tiro = gestoTiro(presa.punti);
      const { dx, dy } = presa;
      presa = null;
      if (!tiro) return;
      api.invia({ l: [tiro.forza, tiro.ang] });
      api.vibra(25);
      ultimaForza = tiro.forza;
      coloreForza = '#ffffff';
      const ora = performance.now();
      volo = { ang: tiro.ang, t0: ora, dx, dy };
      prontaDa = ora + RICARICA * 1000;
    });
    campo.addEventListener('pointercancel', (e) => {
      if (presa && e.pointerId === presa.id) presa = null;
    });

    function pallone(g, x, y, r, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fillStyle = api.io.colore;
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = '#1b1030';
      g.lineWidth = Math.max(3, r * 0.07);
      g.stroke();
      g.beginPath();
      g.moveTo(-r, 0);
      g.lineTo(r, 0);
      g.moveTo(0, -r);
      g.lineTo(0, r);
      g.moveTo(-r * 0.7, -r * 0.7);
      g.quadraticCurveTo(-r * 0.1, 0, -r * 0.7, r * 0.7);
      g.moveTo(r * 0.7, -r * 0.7);
      g.quadraticCurveTo(r * 0.1, 0, r * 0.7, r * 0.7);
      g.stroke();
      g.restore();
    }

    function disegna(ora) {
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      const [cx, cy] = casa();
      const r = raggio();
      // frecce verso la TV
      for (let i = 0; i < 3; i++) {
        const k = (ora / 1100 + i / 3) % 1;
        const y = cy - r * 1.5 - k * (cy - r * 2);
        g.strokeStyle = `rgba(255,255,255,${0.45 * Math.sin(k * Math.PI)})`;
        g.lineWidth = 10;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(cx - r * 0.5, y + r * 0.35);
        g.lineTo(cx, y);
        g.lineTo(cx + r * 0.5, y + r * 0.35);
        g.stroke();
      }
      // forza dell'ultimo tiro: aiuta a correggersi
      const bx = w - 30;
      const b0 = h * 0.92;
      const bh = h * 0.84;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.roundRect(bx - 9, b0 - bh, 18, bh, 9);
      g.fill();
      if (ultimaForza != null) {
        const hh = Math.max(18, bh * ultimaForza);
        g.fillStyle = coloreForza;
        g.beginPath();
        g.roundRect(bx - 9, b0 - hh, 18, hh, 9);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.font = `700 13px Fredoka, 'Segoe UI', sans-serif`;
      g.textAlign = 'center';
      g.fillText('FORZA', bx - 4, b0 + 18);

      if (volo) {
        const k = (ora - volo.t0) / 380;
        if (k < 1) {
          const L = k * h * 1.1;
          pallone(g, cx + volo.dx + Math.sin(volo.ang) * L, cy + volo.dy - Math.cos(volo.ang) * L, r * (1 - k * 0.6), k * 6);
        } else volo = null;
      }
      if (ora >= prontaDa) {
        const x = cx + (presa ? presa.dx : 0);
        const y = cy + (presa ? presa.dy : 0);
        pallone(g, x, y, r * (presa ? 1.08 : 1), presa ? clamp(presa.dx / 200, -1, 1) : 0);
        if (!presa && v.fase === 'via') {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = `700 19px Fredoka, 'Segoe UI', sans-serif`;
          g.fillText('Questo è il tuo pallone: lancialo!', cx, Math.min(h - 14, cy + r + 34));
        }
      }
    }
    let raf = requestAnimationFrame(function f(ora) {
      disegna(ora);
      raf = requestAnimationFrame(f);
    });

    function scrivi(punti, serie) {
      puntiEl.textContent = punti != null ? `${punti} pt` : '';
      serieEl.textContent = serie >= 2 ? `🔥${serie}` : '';
    }
    function aggiorna(nv) {
      v = nv || v;
      scrivi(v.punti, v.serie || 0);
      if (v.fase === 'fine') esitoEl.textContent = '⏱ Tempo scaduto!';
    }
    aggiorna(v);

    return {
      aggiorna,
      messaggio(d) {
        if (!d.esito) return;
        const [testo, colore] = COMMENTI[d.esito] || ['', '#fff'];
        esitoEl.textContent = d.piu ? `${testo} +${d.piu}` : testo;
        coloreForza = colore;
        scrivi(d.punti, d.serie);
        if (d.piu) api.vibra([40, 40, 70]);
      },
      smonta() {
        cancelAnimationFrame(raf);
        cv.distruggi();
      },
    };
  },
};
