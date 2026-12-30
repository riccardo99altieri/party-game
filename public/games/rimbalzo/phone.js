// Rimbalzo Rovente sul telefono: punti in alto, joystick a sinistra e un solo pulsante
// a destra che diventa ☄️ TIRA (con la sfera in mano) o 🛡️ PARATA (a mani vuote).

import { RICARICA_PARATA } from './regole.js';

export default {
  id: 'rimbalzo',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="rim">
        <div class="rim-stato">
          <div class="rim-punti"></div>
          <div class="rim-avviso"></div>
        </div>
        <div class="rim-pad">
          <div class="rim-joy"></div>
          <div class="rim-btn"></div>
        </div>
      </div>
      <style>
        .rim { position:absolute; inset:0; display:flex; flex-direction:column; }
        .rim-stato {
          flex:none; margin:10px 12px; padding:10px 12px; border-radius:20px; text-align:center;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #000a;
          transition:transform .15s;
        }
        .rim-punti { font-size:24px; font-weight:800; line-height:1.2; }
        .rim-avviso { min-height:44px; display:flex; align-items:center; justify-content:center; font-size:17px; font-weight:700; line-height:1.25; margin-top:4px; }
        .rim-stato.lampo { transform:scale(1.04); filter:brightness(1.25); }
        .rim-stato.turbo { background:#0284c7; }
        .rim-stato.male { background:#b91c1c; }
        .rim-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .rim-joy { flex:1.35; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
        .rim-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .rim-btn .pad-btn { width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:24px; line-height:1.15; position:relative; overflow:hidden; }
        .rim-btn .cd { position:absolute; inset:0; background:rgba(20,10,45,0.62); transform-origin:bottom; transform:scaleY(0); pointer-events:none; }
      </style>`;

    const root = el.querySelector('.rim');
    root.style.setProperty('--c', api.io.colore);
    const boxStato = el.querySelector('.rim-stato');
    const puntiEl = el.querySelector('.rim-punti');
    const avvisoEl = el.querySelector('.rim-avviso');
    const joy = api.widgets.joystick(el.querySelector('.rim-joy'), (x, y) => api.invia({ j: [x, y] }), { testo: 'Muovi e mira!' });

    let partito = false;
    let punti = 0;
    let inMano = false;
    let oro = false;
    let carica = 0; // performance.now() in cui PARATA torna pronta
    let avviso = '';
    let tono = '';
    let tAvviso = 0;

    const btn = api.widgets.pulsante(el.querySelector('.rim-btn'), {
      testo: '<span class="rim-etichetta"></span><div class="cd"></div>',
      colore: '#0284c7',
      onPremi: () => {
        if (!partito) return;
        api.invia({ a: 1 });
      },
    });
    const etichetta = btn.querySelector('.rim-etichetta');
    const cd = btn.querySelector('.cd');

    function disegna() {
      puntiEl.textContent = `☄️ Punti: ${punti}`;
      avvisoEl.textContent =
        avviso || (!partito ? 'Pronti al VIA...' : inMano ? '🔥 Hai una Cometa! Lanciala prima che scotti!' : 'Raccogli una sfera o PARA i tiri!');
      boxStato.classList.toggle('lampo', !!avviso);
      boxStato.classList.toggle('turbo', !!avviso && tono === 'turbo');
      boxStato.classList.toggle('male', !!avviso && tono === 'male');
      etichetta.innerHTML = inMano
        ? `<span style="font-size:46px">${oro ? '🌟' : '☄️'}</span><br>TIRA!`
        : '<span style="font-size:46px">🛡️</span><br>PARATA!';
      btn.style.setProperty('--c', inMano ? (oro ? '#ca8a04' : '#f97316') : '#0284c7');
    }

    function mostra(testo, come = '', ms = 1100) {
      avviso = testo;
      tono = come;
      clearTimeout(tAvviso);
      tAvviso = setTimeout(() => {
        avviso = '';
        disegna();
      }, ms);
      disegna();
    }

    let raf = requestAnimationFrame(function aggiornaCd() {
      const resta = inMano ? 0 : Math.max(0, carica - performance.now()) / (RICARICA_PARATA * 1000);
      cd.style.transform = `scaleY(${Math.min(1, resta)})`;
      raf = requestAnimationFrame(aggiornaCd);
    });

    function aggiorna(v) {
      if (!v) return;
      if (v.fase) partito = v.fase === 'via';
      if (typeof v.punti === 'number') punti = v.punti;
      inMano = !!v.inMano;
      oro = !!v.oro;
      disegna();
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d) return;
        if (d.raccolta) {
          inMano = true;
          oro = !!d.oro;
          api.vibra(20);
          mostra(oro ? '🌟 Maxi-Cometa! Punti doppi!' : '☄️ Presa! Mira e tira!', '', 800);
        } else if (d.tirata) {
          inMano = false;
          api.vibra(15);
          mostra('💨 Lanciata!', '', 600);
        } else if (d.parataUsata) {
          carica = performance.now() + RICARICA_PARATA * 1000;
        } else if (d.parataOk) {
          carica = performance.now() + Math.max(0, carica - performance.now()) / 2;
          api.vibra([30, 20, 60]);
          mostra('⚡ PARATA TURBO!', 'turbo');
        } else if (d.segno) {
          api.vibra([25, 25, 45]);
          mostra(`🎯 +${d.segno} punti!`);
        } else if (d.colpito) {
          inMano = false;
          api.vibra([90, 35, 90]);
          mostra('😵 Colpito! (-1 pt)', 'male');
        } else if (d.scottato) {
          inMano = false;
          api.vibra([90, 35, 90]);
          mostra('🔥 La sfera scottava! (-1 pt)', 'male');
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
