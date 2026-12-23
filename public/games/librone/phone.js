// Il Librone sul telefono: solo la levetta, a tutto schermo.

import { VITE } from './regole.js';

export default {
  id: 'librone',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="lib">
        <div class="lib-top"><span class="lib-vite"></span><span class="lib-stato"></span></div>
        <div class="lib-joy"></div>
        <div class="tel-msg" hidden></div>
      </div>
      <style>
        .lib { position:absolute; inset:0; display:flex; flex-direction:column; }
        .lib-top { flex:none; display:flex; align-items:center; gap:10px; padding:14px; font-weight:700; font-size:21px; }
        .lib-vite { font-size:24px; }
        .lib-stato { flex:1; text-align:center; }
        .lib-joy { flex:1; min-height:0; margin:0 12px calc(16px + env(safe-area-inset-bottom)); border-radius:28px;
          background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
      </style>`;
    const viteEl = el.querySelector('.lib-vite');
    const statoEl = el.querySelector('.lib-stato');
    const msg = el.querySelector('.tel-msg');
    const zona = el.querySelector('.lib-joy');
    zona.style.setProperty('--c', api.io.colore);
    const joy = api.widgets.joystick(zona, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri in un buco della pagina!' });

    function aggiorna(v) {
      if (!v) return;
      viteEl.textContent = '❤️'.repeat(v.vite) + '🖤'.repeat(Math.max(0, VITE - v.vite));
      statoEl.textContent = v.schiacciato ? '📄 Schiacciato!' : 'Guarda la TV 👀';
      msg.hidden = v.vite > 0;
      if (v.vite <= 0) msg.innerHTML = `<div class="emoji-grande">📄</div><h1>Sei una figurina!</h1><p>Fuori a pagina ${v.uscito}.<br>Guarda lo schermo e fai il tifo!</p>`;
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (d.salvo) api.vibra(30);
        if (d.schiacciato) api.vibra([120, 50, 120]);
      },
      smonta() {
        joy.distruggi();
      },
    };
  },
};
