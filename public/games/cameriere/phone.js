// Cameriere Acrobata sul telefono: il dito è la mano che regge l'asta con i piatti.
// La fisica gira qui (così il dito risponde subito) e allo schermo si manda com'è messa.

import { clamp, shade } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';
import { DURATA, LIMITE, RIPRESA, nuovaAsta, passo, piattiDopo, raffiche, ventoA } from './regole.js';

export default {
  id: 'cameriere',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="cam">
        <div class="cam-top"><span class="cam-tempo"></span><b class="cam-stato"></b><span class="cam-rec"></span></div>
        <div class="cam-campo"></div>
      </div>
      <style>
        .cam { position:absolute; inset:0; display:flex; flex-direction:column; }
        .cam-top { flex:none; display:flex; gap:8px; align-items:center; padding:12px 14px; font-weight:700; font-size:20px; }
        .cam-stato { flex:1; text-align:center; }
        .cam-tempo, .cam-rec { min-width:64px; }
        .cam-rec { text-align:right; color:var(--giallo); }
        .cam-campo { position:relative; flex:1; min-height:0; touch-action:none; }
      </style>`;
    const campo = el.querySelector('.cam-campo');
    const statoEl = el.querySelector('.cam-stato');
    const tempoEl = el.querySelector('.cam-tempo');
    const recEl = el.querySelector('.cam-rec');
    const cv = api.widgets.canvasPieno(campo, () => {});

    let v = s || {};
    let vento = raffiche(v.seme || 1);
    let asta = nuovaAsta();
    let mano = 0; // dove vuole andare il dito
    let presa = null; // { id, x }
    let tGioco = null; // orologio della partita, corretto dallo schermo
    let ultimaSync = 0;
    let iniziata = 0; // quando è ricominciata la pila, sull'orologio della partita
    let crollo = 0; // secondi alla ripresa
    let piatti = 0;
    let record = v.record || 0;
    let cocci = [];
    let ultimoInvio = 0;
    let prima = performance.now();

    const semi = () => cv.w * 0.46;
    campo.addEventListener('pointerdown', (e) => {
      if (presa) return;
      presa = { id: e.pointerId, x: e.clientX };
      cattura(campo, e.pointerId);
    });
    campo.addEventListener('pointermove', (e) => {
      if (!presa || e.pointerId !== presa.id) return;
      mano = clamp(mano + (e.clientX - presa.x) / semi(), -1, 1);
      presa.x = e.clientX;
    });
    const lascia = (e) => {
      if (presa && e.pointerId === presa.id) presa = null;
    };
    campo.addEventListener('pointerup', lascia);
    campo.addEventListener('pointercancel', lascia);

    function cade() {
      const cx = cv.w / 2 + asta.p * semi();
      for (let i = 0; i < Math.min(26, piatti + 3); i++) cocci.push({ x: cx, y: cv.h * 0.3, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380, r: Math.random() * 6 });
      api.vibra([90, 40, 140]);
      api.invia({ c: 1, n: piatti });
      crollo = RIPRESA;
    }

    function simula(dt) {
      tGioco += dt;
      if (crollo > 0) {
        crollo -= dt;
        if (crollo <= 0) {
          asta = nuovaAsta(mano, Math.random() < 0.5 ? -1 : 1);
          iniziata = tGioco;
          piatti = 0;
        }
        return;
      }
      const nuovi = piattiDopo(tGioco - iniziata);
      if (nuovi > piatti) {
        piatti = nuovi;
        record = Math.max(record, piatti);
        api.vibra(15);
      }
      if (passo(asta, mano, dt, piatti, ventoA(vento, tGioco).forza)) cade();
    }

    function disegna(dt) {
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      const v0 = tGioco == null ? { forza: 0, avviso: 0 } : ventoA(vento, tGioco);
      const verso = v0.avviso || Math.sign(v0.forza);
      if (verso) {
        g.fillStyle = v0.avviso ? 'rgba(255,210,63,0.9)' : 'rgba(255,255,255,0.8)';
        g.font = `700 24px Fredoka, 'Segoe UI', sans-serif`;
        g.textAlign = 'center';
        g.fillText(verso > 0 ? '💨 Vento ➡️➡️' : '⬅️⬅️ Vento 💨', w / 2, 30);
      }
      const yMano = h * 0.74;
      const yCima = h * 0.36;
      const xm = w / 2 + mano * semi();
      const xc = w / 2 + (crollo > 0 ? mano : asta.p) * semi();
      const rischio = crollo > 0 ? 0 : Math.abs(asta.p - asta.h) / LIMITE;
      // asta
      g.lineCap = 'round';
      g.strokeStyle = '#1b1030';
      g.lineWidth = 15;
      g.beginPath();
      g.moveTo(xm, yMano);
      g.lineTo(xc, yCima);
      g.stroke();
      g.strokeStyle = rischio > 0.6 ? '#ff4d6d' : rischio > 0.35 ? '#ffd23f' : '#4cd97b';
      g.lineWidth = 9;
      g.stroke();
      // vassoio e piatti
      if (crollo <= 0) {
        const ang = Math.atan2(xc - xm, yMano - yCima) * 0.6;
        g.save();
        g.translate(xc, yCima);
        g.rotate(ang);
        const L = Math.min(w * 0.36, 150);
        const passoY = Math.min(13, (yCima - 50) / Math.max(1, piatti + 1));
        const base = (y, larg, col) => {
          g.beginPath();
          g.ellipse(0, y, larg / 2, larg * 0.085, 0, 0, Math.PI * 2);
          g.fillStyle = col;
          g.fill();
          g.lineWidth = 2.5;
          g.strokeStyle = '#1b1030';
          g.stroke();
        };
        base(0, L, '#cbd5e1');
        for (let i = 0; i < piatti; i++) base(-(i + 1) * passoY, L * 0.72, i % 2 ? '#ffffff' : shade(api.io.colore, 0.35));
        g.restore();
      }
      // mano col guanto
      g.beginPath();
      g.arc(xm, yMano + 18, 30, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = '#1b1030';
      g.stroke();
      g.fillStyle = api.io.colore;
      g.beginPath();
      g.roundRect(xm - 24, yMano + 42, 48, h, 8);
      g.fill();
      g.stroke();
      if (!presa) {
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.font = `700 19px Fredoka, 'Segoe UI', sans-serif`;
        g.textAlign = 'center';
        g.fillText('👇 Tieni il dito qui e muovilo ⬅️➡️', w / 2, h * 0.93);
      }
      for (const c of cocci) {
        c.vy += 1300 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.r += dt * 6;
        g.save();
        g.translate(c.x, c.y);
        g.rotate(c.r);
        g.fillStyle = '#fff';
        g.fillRect(-13, -4, 26, 8);
        g.restore();
      }
      cocci = cocci.filter((c) => c.y < h + 30);
    }

    let raf = requestAnimationFrame(function f(ora) {
      raf = requestAnimationFrame(f);
      const dt = clamp((ora - prima) / 1000, 0, 0.1);
      prima = ora;
      // senza notizie dallo schermo (pausa, rete) ci si ferma
      const attivo = v.fase === 'via' && tGioco != null && performance.now() - ultimaSync < 1500 && tGioco < DURATA;
      if (attivo) {
        for (let resto = dt; resto > 0; resto -= 1 / 120) simula(Math.min(resto, 1 / 120));
        if (ora - ultimoInvio > 80) {
          ultimoInvio = ora;
          if (crollo <= 0) api.invia({ h: Math.round(asta.h * 1000) / 1000, d: Math.round((asta.p - asta.h) * 1000) / 1000, n: piatti });
        }
      } else asta = { ...asta, h: mano, p: v.fase === 'via' ? asta.p : mano };
      disegna(dt);
      tempoEl.textContent = tGioco == null ? '' : `⏱ ${Math.max(0, Math.ceil(DURATA - tGioco))}`;
      recEl.textContent = record ? `🏆 ${record}` : '';
      statoEl.textContent = v.fase === 'fine' ? '⏱ Finito!' : crollo > 0 ? '💥 Crash!' : v.fase === 'via' ? `🍽️ ${piatti}` : 'Preparati…';
    });

    function aggiorna(nv) {
      if (!nv) return;
      v = nv;
      vento = raffiche(v.seme || 1);
      record = Math.max(record, v.record || 0);
    }

    return {
      aggiorna,
      messaggio(d) {
        if (typeof d.t !== 'number') return;
        ultimaSync = performance.now();
        if (tGioco == null) iniziata = d.t;
        if (tGioco == null || Math.abs(tGioco - d.t) > 0.15) tGioco = d.t;
      },
      smonta() {
        cancelAnimationFrame(raf);
        cv.distruggi();
      },
    };
  },
};
