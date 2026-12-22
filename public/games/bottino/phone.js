// Bottino Pesante sul telefono: barra stato cassa/spalla, joystick a sinistra, 💥 SPALLATA a destra.

import { RICARICA_SPALLATA, SOGLIA_RICCO } from './regole.js';

export default {
  id: 'bottino',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="bot">
        <div class="bot-stato">
          <div class="bot-punti"></div>
          <div class="bot-avviso"></div>
        </div>
        <div class="bot-pad">
          <div class="bot-joy"></div>
          <div class="bot-btn"></div>
        </div>
      </div>
      <style>
        .bot { position:absolute; inset:0; display:flex; flex-direction:column; }
        .bot-stato {
          flex:none; margin:10px 12px; padding:10px 12px; border-radius:20px; text-align:center;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #000a;
          transition:transform .15s;
        }
        .bot-punti { font-size:22px; font-weight:800; line-height:1.2; }
        .bot-avviso { min-height:24px; font-size:18px; font-weight:700; margin-top:4px; }
        .bot-stato.ricco .bot-avviso { color:#fef08a; animation:botLampo .55s infinite alternate; }
        .bot-stato.urto { transform:scale(1.04); filter:brightness(1.2); }
        @keyframes botLampo { from { opacity:1; transform:scale(1); } to { opacity:.45; transform:scale(1.04); } }
        .bot-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .bot-joy { flex:1.4; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
        .bot-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .bot-btn .pad-btn { width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:24px; line-height:1.15; position:relative; overflow:hidden; }
        .bot-btn .cd { position:absolute; inset:0; background:rgba(20,10,45,0.62); transform-origin:bottom; transform:scaleY(0); pointer-events:none; }
      </style>`;

    const root = el.querySelector('.bot');
    root.style.setProperty('--c', api.io.colore);
    const boxStato = el.querySelector('.bot-stato');
    const puntiEl = el.querySelector('.bot-punti');
    const avvisoEl = el.querySelector('.bot-avviso');
    const joy = api.widgets.joystick(el.querySelector('.bot-joy'), (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri!' });

    let partito = false;
    let carica = 0; // performance.now() in cui SPALLATA torna pronta
    let cassa = 0;
    let spalla = 0;
    let testoTemp = '';
    let tTemp = 0;

    function disegnaStato() {
      puntiEl.textContent = `🔒 Cassa: ${cassa} pt  ·  🎒 In spalla: ${spalla} pt`;
      if (testoTemp) {
        avvisoEl.textContent = testoTemp;
        boxStato.classList.remove('ricco');
      } else if (spalla >= SOGLIA_RICCO) {
        avvisoEl.textContent = '🏃 Corri alla cassaforte!';
        boxStato.classList.add('ricco');
      } else {
        avvisoEl.textContent = partito ? 'Placca chi porta troppo oro!' : 'Pronti al VIA...';
        boxStato.classList.remove('ricco');
      }
    }

    function mostraAvviso(testo, ms = 1200) {
      testoTemp = testo;
      boxStato.classList.add('urto');
      disegnaStato();
      clearTimeout(tTemp);
      tTemp = setTimeout(() => {
        testoTemp = '';
        boxStato.classList.remove('urto');
        disegnaStato();
      }, ms);
    }

    const btn = api.widgets.pulsante(el.querySelector('.bot-btn'), {
      testo: '<span style="font-size:46px">💥</span><br>SPALLATA!<div class="cd"></div>',
      colore: '#d97706',
      onPremi: () => {
        if (!partito || performance.now() < carica) return;
        api.invia({ s: 1 });
        api.vibra(16);
      },
    });
    const cd = btn.querySelector('.cd');
    let raf = requestAnimationFrame(function aggiornaCd() {
      cd.style.transform = `scaleY(${Math.min(1, Math.max(0, carica - performance.now()) / (RICARICA_SPALLATA * 1000))})`;
      raf = requestAnimationFrame(aggiornaCd);
    });

    function aggiorna(v) {
      if (!v) return;
      if (v.fase) partito = v.fase === 'via';
      if (typeof v.cassa === 'number') cassa = v.cassa;
      if (typeof v.spalla === 'number') spalla = v.spalla;
      disegnaStato();
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d) return;
        if (d.spallata) {
          carica = performance.now() + RICARICA_SPALLATA * 1000;
        }
        if (typeof d.depositato === 'number') {
          api.vibra([30, 35, 65]);
          mostraAvviso(`💰 +${d.depositato} in cassaforte!`, 1350);
        } else if (typeof d.derubato === 'number') {
          api.vibra([90, 40, 90]);
          mostraAvviso(d.derubato > 0 ? '😵 Placcato! Hai perso bottino!' : '😵 Placcato!', 1200);
        } else if (typeof d.colpito === 'number') {
          api.vibra([45, 25, 45]);
          mostraAvviso(d.colpito > 0 ? `💥 Spallata a segno! (-${d.colpito} al nemico)` : '💥 Spallata a segno!', 1100);
        } else if (d.inciampo) {
          api.vibra(45);
          mostraAvviso('💦 A vuoto! Hai inciampato!', 850);
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearTimeout(tTemp);
        joy.distruggi();
      },
    };
  },
};
