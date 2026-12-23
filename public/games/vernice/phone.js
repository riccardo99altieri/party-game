// Vernice Fresca sul telefono: levetta a sinistra, SPLAT a destra.

import { RICARICA } from './regole.js';

export default {
  id: 'vernice',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="ver">
        <div class="ver-stato"></div>
        <div class="ver-pad"><div class="ver-joy"></div><div class="ver-btn"></div></div>
      </div>
      <style>
        .ver { position:absolute; inset:0; display:flex; flex-direction:column; }
        .ver-stato { flex:none; margin:10px 12px; padding:10px; border-radius:18px; text-align:center; font-size:21px; font-weight:700;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #0009; }
        .ver-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .ver-joy { flex:1.4; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
        .ver-btn { flex:1; display:flex; align-items:center; }
        .ver-btn .pad-btn { width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:26px; line-height:1.15; position:relative; overflow:hidden; }
        .ver-btn .cd { position:absolute; inset:0; background:rgba(20,10,45,0.6); transform-origin:bottom; transform:scaleY(0); }
      </style>`;
    el.querySelector('.ver').style.setProperty('--c', api.io.colore);
    const stato = el.querySelector('.ver-stato');
    const joy = api.widgets.joystick(el.querySelector('.ver-joy'), (x, y) => api.invia({ j: [x, y] }), { testo: 'Dipingi!' });
    let carica = 0; // performance.now() in cui lo SPLAT torna pronto
    let partito = false;
    let tAvviso = 0;

    const riposo = () => (stato.textContent = '🖌️ Colora più pavimento che puoi!');
    function avviso(testo) {
      stato.textContent = testo;
      clearTimeout(tAvviso);
      tAvviso = setTimeout(riposo, 1200);
    }
    const btn = api.widgets.pulsante(el.querySelector('.ver-btn'), {
      testo: '<span style="font-size:48px">💥</span><br>SPLAT!<div class="cd"></div>',
      colore: api.io.colore,
      onPremi: () => {
        if (!partito || performance.now() < carica) return;
        api.invia({ s: 1 }); // la ricarica parte quando lo schermo conferma lo SPLAT
      },
    });
    const cd = btn.querySelector('.cd');
    let raf = requestAnimationFrame(function f() {
      cd.style.transform = `scaleY(${Math.min(1, Math.max(0, carica - performance.now()) / (RICARICA * 1000))})`;
      raf = requestAnimationFrame(f);
    });
    function aggiorna(v) {
      if (v) partito = v.fase === 'via';
      riposo();
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (d.splat) {
          carica = performance.now() + RICARICA * 1000;
          api.vibra(40);
          if (d.presi) avviso(`💥 ${d.presi === 1 ? 'Uno scivolato' : `${d.presi} scivolati`}!`);
        }
        if (d.scivola) {
          api.vibra([80, 40, 80]);
          avviso('🙃 Sei scivolato!');
        }
        if (d.secchio) {
          api.vibra([30, 30, 60]);
          avviso('🪣 Secchiata!');
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearTimeout(tAvviso);
        joy.distruggi();
      },
    };
  },
};
