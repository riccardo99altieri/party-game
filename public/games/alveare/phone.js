// Alveare Cadente sul telefono: joystick a sinistra e 🚀 BALZO! a destra.
// Occhi 100% sulla TV; ogni vibrazione è sempre abbinata a un feedback visivo per iOS.

import { RICARICA_BALZO } from './regole.js';

export default {
  id: 'alveare',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="alv">
        <div class="alv-stato">
          <div class="alv-testo">🐝 Non fermarti! Gli esagoni crollano!</div>
        </div>
        <div class="alv-pad">
          <div class="alv-joy"></div>
          <div class="alv-btn"></div>
        </div>
        <div class="alv-caduto" hidden>
          <div class="alv-caduto-emoji">🍯</div>
          <h1>SPLASH!</h1>
          <p>Sei finito nel miele!<br>Guarda chi vince sulla TV</p>
        </div>
      </div>
      <style>
        .alv { position:absolute; inset:0; display:flex; flex-direction:column; }
        .alv-stato {
          flex:none; margin:10px 12px; padding:12px 14px; border-radius:20px; text-align:center;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #000a;
          transition:transform .14s, filter .14s;
        }
        .alv-stato.flash { transform:scale(1.04); filter:brightness(1.25); }
        .alv-testo { font-size:20px; font-weight:800; line-height:1.25; }
        .alv-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .alv-joy { flex:1.35; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.22); }
        .alv-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .alv-btn .pad-btn { width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:24px; line-height:1.15; position:relative; overflow:hidden; }
        .alv-btn .cd { position:absolute; inset:0; background:rgba(20,10,45,0.62); transform-origin:bottom; transform:scaleY(0); pointer-events:none; }
        .alv-caduto {
          position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
          text-align:center; padding:24px;
          background:radial-gradient(circle at center, #b45309, #451a03);
          color:#fef3c7; z-index:10;
        }
        .alv-caduto[hidden] { display:none; }
        .alv-caduto-emoji { font-size:78px; margin-bottom:8px; }
        .alv-caduto h1 { font-size:44px; margin:0 0 10px; color:#fde047; }
        .alv-caduto p { font-size:22px; line-height:1.35; margin:0; }
      </style>`;

    const root = el.querySelector('.alv');
    root.style.setProperty('--c', api.io.colore);
    const boxStato = el.querySelector('.alv-stato');
    const testoEl = el.querySelector('.alv-testo');
    const padEl = el.querySelector('.alv-pad');
    const cadutoEl = el.querySelector('.alv-caduto');
    const zonaJoy = el.querySelector('.alv-joy');
    zonaJoy.style.setProperty('--c', api.io.colore);

    const joy = api.widgets.joystick(zonaJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri!' });

    let partito = false;
    let vivo = true;
    let carica = 0; // performance.now() in cui BALZO torna pronto
    let tAvviso = 0;

    function testoBase() {
      return partito ? '🐝 Non fermarti! Gli esagoni crollano!' : '🐝 Pronti sull’alveare!';
    }

    function mostraLampo(msg, ms = 900) {
      testoEl.textContent = msg;
      boxStato.classList.add('flash');
      clearTimeout(tAvviso);
      tAvviso = setTimeout(() => {
        boxStato.classList.remove('flash');
        if (vivo) testoEl.textContent = testoBase();
      }, ms);
    }

    const btn = api.widgets.pulsante(el.querySelector('.alv-btn'), {
      testo: '<span style="font-size:48px">🚀</span><br>BALZO!<div class="cd"></div>',
      colore: '#f59e0b',
      onPremi: () => {
        if (!vivo || !partito || performance.now() < carica) return;
        api.invia({ b: 1 });
        api.vibra(18);
      },
    });
    const cd = btn.querySelector('.cd');
    let raf = requestAnimationFrame(function aggiornaCd() {
      cd.style.transform = `scaleY(${Math.min(1, Math.max(0, carica - performance.now()) / (RICARICA_BALZO * 1000))})`;
      raf = requestAnimationFrame(aggiornaCd);
    });

    function aggiorna(v) {
      if (!v) return;
      if (v.fase === 'caduto') {
        const eraVivo = vivo;
        vivo = false;
        cadutoEl.hidden = false;
        padEl.style.pointerEvents = 'none';
        padEl.style.opacity = '0.25';
        clearTimeout(tAvviso);
        if (eraVivo) api.vibra([90, 40, 140]);
      } else {
        vivo = true;
        partito = v.fase === 'via';
        cadutoEl.hidden = true;
        padEl.style.pointerEvents = '';
        padEl.style.opacity = '';
        if (!tAvviso) testoEl.textContent = testoBase();
      }
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d || !vivo) return;
        if (d.balzo) {
          carica = performance.now() + RICARICA_BALZO * 1000;
          mostraLampo('🚀 BALZO!', 700);
        } else if (d.spinto) {
          api.vibra([40, 25, 40]);
          mostraLampo("💥 Onda d'urto!", 850);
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
