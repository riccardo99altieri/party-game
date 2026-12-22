// Mungi Mungi sul telefono: due mammelle, un pollice ciascuna. Si tira verso il basso,
// una volta a sinistra e una a destra. Quando la mucca si gira lo dice solo la TV!

import { TAU, clamp, fmtNum } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';

export default {
  id: 'mungi',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="mun">
        <div class="mun-top"><b class="mun-stato"></b><span class="mun-litri"></span></div>
        <div class="mun-campo"></div>
      </div>
      <style>
        .mun { position:absolute; inset:0; display:flex; flex-direction:column; }
        .mun-top { flex:none; display:flex; align-items:center; gap:8px; padding:12px 14px; font-weight:700; }
        .mun-stato { flex:1; font-size:20px; }
        .mun-litri { font-size:25px; }
        .mun-campo { position:relative; flex:1; min-height:0; touch-action:none; }
      </style>`;
    const campo = el.querySelector('.mun-campo');
    const statoEl = el.querySelector('.mun-stato');
    const litriEl = el.querySelector('.mun-litri');
    const cv = api.widgets.canvasPieno(campo, () => {});

    let v = s || {};
    let atteso = null; // lato da tirare adesso (null = uno qualsiasi)
    let storditoFino = 0;
    let avvisoFino = 0;
    let prima = performance.now();
    const dita = new Map(); // pointerId -> { lato, y0, fatto }
    const tette = [0, 1].map(() => ({ giu: 0, meta: 0 }));
    const gocce = [];

    const soglia = () => Math.min(95, cv.h * 0.17);

    campo.addEventListener('pointerdown', (e) => {
      const [x, y] = cv.punto(e);
      const lato = x < cv.w / 2 ? 0 : 1;
      if ([...dita.values()].some((d) => d.lato === lato)) return;
      cattura(campo, e.pointerId);
      dita.set(e.pointerId, { lato, y0: y, fatto: false });
    });
    campo.addEventListener('pointermove', (e) => {
      const d = dita.get(e.pointerId);
      if (!d) return;
      const [, y] = cv.punto(e);
      const giu = clamp(y - d.y0, 0, soglia() * 1.25);
      tette[d.lato].meta = giu;
      if (d.fatto || giu < soglia()) return;
      d.fatto = true;
      if (v.fase !== 'via' || performance.now() < storditoFino) return;
      if (atteso != null && d.lato !== atteso) {
        avvisoFino = performance.now() + 700;
        return;
      }
      atteso = 1 - d.lato;
      api.invia({ m: d.lato });
      api.vibra(18);
      const [tx, ty] = punta(d.lato);
      for (let i = 0; i < 9; i++) gocce.push({ x: tx, y: ty, vx: (Math.random() - 0.5) * 70, vy: 380 + Math.random() * 340 });
    });
    const su = (e) => {
      const d = dita.get(e.pointerId);
      if (!d) return;
      tette[d.lato].meta = 0;
      dita.delete(e.pointerId);
    };
    campo.addEventListener('pointerup', su);
    campo.addEventListener('pointercancel', su);

    const punta = (lato) => [cv.w * (lato ? 0.72 : 0.28), cv.h * 0.44 + tette[lato].giu];

    function disegna(ora) {
      const dt = clamp((ora - prima) / 1000, 0, 0.05);
      prima = ora;
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      const stordito = ora < storditoFino;
      if (stordito) g.translate(Math.sin(ora / 25) * 6, 0);
      g.strokeStyle = '#1b1030';
      g.lineWidth = 6;
      tette.forEach((m, lato) => {
        m.giu += (m.meta - m.giu) * Math.min(1, dt * 30);
        const [x, y] = punta(lato);
        const r = Math.min(w * 0.12, 46) * (1 - (m.giu / soglia()) * 0.22);
        const tocca = v.fase === 'via' && !stordito && (atteso == null || atteso === lato);
        g.beginPath();
        g.moveTo(x - r * 1.35, h * 0.16);
        g.lineTo(x - r, y);
        g.arc(x, y, r, Math.PI, 0, true);
        g.lineTo(x + r * 1.35, h * 0.16);
        g.fillStyle = tocca ? '#ff9fbf' : '#d98aa3';
        g.fill();
        g.stroke();
        if (tocca) {
          const k = (ora / 600) % 1;
          g.fillStyle = `rgba(255,255,255,${1 - k})`;
          g.font = `700 ${Math.round(r)}px Fredoka, 'Segoe UI', sans-serif`;
          g.textAlign = 'center';
          g.fillText('⬇', x, y + r * 1.9 + k * 40);
        }
      });
      // la mammella sopra
      g.beginPath();
      g.ellipse(w / 2, 0, w * 0.52, h * 0.24, 0, 0, TAU);
      g.fillStyle = '#ffb6cd';
      g.fill();
      g.stroke();
      // secchio
      const lv = clamp((v.litri || 0) / 14, 0, 1);
      const y0 = h * 0.86;
      g.beginPath();
      g.moveTo(w * 0.1, y0);
      g.lineTo(w * 0.9, y0);
      g.lineTo(w * 0.82, h + 10);
      g.lineTo(w * 0.18, h + 10);
      g.closePath();
      g.fillStyle = '#94a3b8';
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(w / 2, y0, w * 0.4, 13, 0, 0, TAU);
      g.fillStyle = lv > 0 ? '#ffffff' : '#475569';
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      for (const c of gocce) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        g.beginPath();
        g.ellipse(c.x, c.y, 4, 10, 0, 0, TAU);
        g.fill();
      }
      for (let i = gocce.length - 1; i >= 0; i--) if (gocce[i].y > y0) gocce.splice(i, 1);
      if (stordito) {
        g.font = `${Math.round(w * 0.42)}px sans-serif`;
        g.textAlign = 'center';
        g.fillText('🐮💢', w / 2, h * 0.6);
      }
      g.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
      statoEl.textContent = stordito ? '💥 Calcio! Hai rovesciato il latte' : ora < avvisoFino ? '↔️ Una volta di qua, una di là!' : v.fase === 'via' ? '👀 Occhio alla mucca in TV!' : v.fase === 'fine' ? '⏱ Finito!' : 'Pronti a mungere…';
      litriEl.textContent = `🥛 ${fmtNum(v.litri || 0, 1)}`;
    }
    let raf = requestAnimationFrame(function f(ora) {
      disegna(ora);
      raf = requestAnimationFrame(f);
    });

    return {
      aggiorna(nv) {
        if (nv) v = nv;
      },
      messaggio(d) {
        if (d.l != null) v = { ...v, litri: d.l };
        if (d.ultimo !== undefined) atteso = d.ultimo == null ? null : 1 - d.ultimo; // corregge un tiro non contato
        if (d.calcio) {
          storditoFino = performance.now() + d.calcio * 1000;
          atteso = null;
          api.vibra([150, 60, 200]);
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        cv.distruggi();
      },
    };
  },
};
