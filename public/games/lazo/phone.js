// Lazo al Volo sul telefono: fascia stato in alto, joystick a sinistra e 🪢 TIRA! a destra.
// Occhi 100% sulla TV; ogni vibrazione è sempre abbinata a un feedback visivo per iOS.

import { RICARICA_TIRO } from './regole.js';

export default {
  id: 'lazo',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="laz">
        <div class="laz-stato">
          <div class="laz-testo">🐑 Gira attorno alle pecore!</div>
          <div class="laz-punti">0 pt</div>
        </div>
        <div class="laz-pad">
          <div class="laz-joy"></div>
          <div class="laz-btn"></div>
        </div>
        <div class="laz-rosso" hidden></div>
      </div>
      <style>
        .laz { position:absolute; inset:0; display:flex; flex-direction:column; }
        .laz-stato {
          flex:none; margin:10px 12px; padding:10px 14px; border-radius:20px; text-align:center;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #000a;
          transition:transform .14s, filter .14s, background .14s;
        }
        .laz-stato.flash { transform:scale(1.04); filter:brightness(1.22); }
        .laz-stato.oro {
          background:linear-gradient(135deg, #f59e0b, #facc15) !important;
          color:#1b1030; text-shadow:none;
          animation:lazOro .25s ease-in-out infinite alternate;
        }
        @keyframes lazOro { from { filter:brightness(1); transform:scale(1.02); } to { filter:brightness(1.2); transform:scale(1.06); } }
        .laz-testo { font-size:20px; font-weight:800; line-height:1.2; min-height:24px; }
        .laz-punti { font-size:15px; font-weight:700; opacity:0.92; margin-top:3px; }
        .laz-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .laz-joy { flex:1.35; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.22); }
        .laz-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .laz-btn .pad-btn {
          width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%;
          font-size:23px; line-height:1.15; position:relative; overflow:hidden;
          transition:background .15s, filter .15s, opacity .15s;
        }
        .laz-btn .pad-btn.spento {
          background:#64748b !important; color:#e2e8f0; filter:grayscale(0.35);
          animation:none;
        }
        .laz-btn .pad-btn.acceso {
          background:linear-gradient(180deg, #4ade80, #16a34a) !important; color:#fff;
          box-shadow:0 10px 0 var(--scuro), 0 0 24px rgba(74, 222, 128, 0.55);
          animation:lazBatti .72s ease-in-out infinite alternate;
        }
        .laz-btn .pad-btn.trema {
          animation:lazTrema .28s linear;
        }
        @keyframes lazBatti {
          from { transform:scale(1); }
          to { transform:scale(1.045); }
        }
        @keyframes lazTrema {
          0%, 100% { transform:translateX(0); }
          25% { transform:translateX(-8px); }
          50% { transform:translateX(8px); }
          75% { transform:translateX(-5px); }
        }
        .laz-sub { display:block; font-size:15px; font-weight:700; opacity:0.9; margin-top:2px; }
        .laz-btn .cd {
          position:absolute; inset:0; background:rgba(20,10,45,0.62);
          transform-origin:bottom; transform:scaleY(0); pointer-events:none;
        }
        .laz-rosso {
          position:absolute; inset:0; pointer-events:none; z-index:20;
          background:rgba(220, 38, 38, 0.42); border:8px solid #ef4444;
        }
        .laz-rosso[hidden] { display:none; }
      </style>`;

    const root = el.querySelector('.laz');
    root.style.setProperty('--c', api.io.colore);
    const boxStato = el.querySelector('.laz-stato');
    const testoEl = el.querySelector('.laz-testo');
    const puntiEl = el.querySelector('.laz-punti');
    const rossoEl = el.querySelector('.laz-rosso');
    const zonaJoy = el.querySelector('.laz-joy');
    zonaJoy.style.setProperty('--c', api.io.colore);

    const joy = api.widgets.joystick(zonaJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri!' });

    let partito = false;
    let pronta = false;
    let statoBlocco = null; // null | 'ko' | 'legato'
    let punti = 0;
    let carica = 0; // performance.now() in cui TIRA torna pronto
    let tAvviso = 0;
    let tRosso = 0;
    let tTrema = 0;

    function testoBase() {
      if (!partito) return '🐑 Pronti sul prato!';
      if (statoBlocco === 'ko') return '🐐 Stordito dal caprone!';
      if (statoBlocco === 'legato') return '🪢 Sei legato!';
      return '🐑 Gira attorno alle pecore!';
    }

    function aggiornaBottone() {
      const attivo = partito && pronta && !statoBlocco && performance.now() >= carica;
      btn.classList.toggle('acceso', attivo);
      btn.classList.toggle('spento', !attivo);
      if (statoBlocco === 'ko') {
        subEl.textContent = 'Stordito…';
      } else if (statoBlocco === 'legato') {
        subEl.textContent = 'Legato…';
      } else if (attivo) {
        subEl.textContent = 'Chiudi il cappio!';
      } else {
        subEl.textContent = 'Corda corta';
      }
    }

    function mostraLampo(msg, { ms = 950, oro = false } = {}) {
      testoEl.textContent = msg;
      boxStato.classList.add('flash');
      boxStato.classList.toggle('oro', oro);
      clearTimeout(tAvviso);
      tAvviso = setTimeout(() => {
        tAvviso = 0;
        boxStato.classList.remove('flash', 'oro');
        testoEl.textContent = testoBase();
      }, ms);
    }

    function mostraRosso(ms = 650) {
      rossoEl.hidden = false;
      clearTimeout(tRosso);
      tRosso = setTimeout(() => {
        tRosso = 0;
        rossoEl.hidden = true;
      }, ms);
    }

    function tremaPulsante() {
      btn.classList.remove('trema');
      // Forza riavvio animazione CSS se premuto ripetutamente
      void btn.offsetWidth;
      btn.classList.add('trema');
      clearTimeout(tTrema);
      tTrema = setTimeout(() => {
        tTrema = 0;
        btn.classList.remove('trema');
      }, 300);
    }

    const btn = api.widgets.pulsante(el.querySelector('.laz-btn'), {
      testo: '<span style="font-size:44px">🪢</span><br>TIRA!<span class="laz-sub">Corda corta</span><div class="cd"></div>',
      colore: '#64748b',
      onPremi: () => {
        if (!partito || !pronta || statoBlocco || performance.now() < carica) {
          tremaPulsante();
          api.vibra(10);
          mostraLampo('Corri ancora!', { ms: 650 });
          return;
        }
        api.invia({ a: 1 });
        api.vibra(15);
      },
    });
    const subEl = btn.querySelector('.laz-sub');
    const cd = btn.querySelector('.cd');

    let raf = requestAnimationFrame(function aggiornaCd() {
      const rem = Math.max(0, carica - performance.now());
      cd.style.transform = `scaleY(${Math.min(1, rem / (RICARICA_TIRO * 1000))})`;
      aggiornaBottone();
      raf = requestAnimationFrame(aggiornaCd);
    });

    function aggiorna(v) {
      if (!v) return;
      if (v.fase) partito = v.fase === 'via';
      if (typeof v.pronta === 'boolean') pronta = v.pronta;
      if ('stato' in v) statoBlocco = v.stato || null;
      if (typeof v.punti === 'number') {
        punti = v.punti;
        puntiEl.textContent = `${punti} pt`;
      }
      if (!tAvviso) testoEl.textContent = testoBase();
      aggiornaBottone();
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d) return;
        if (typeof d.presa === 'number') {
          carica = performance.now() + RICARICA_TIRO * 1000;
          api.vibra([20, 20, 40]);
          mostraLampo(`🐑×${d.presa} = +${d.punti}!`, { ms: d.presa >= 5 ? 1250 : 950, oro: d.presa >= 5 });
        } else if (d.vuoto) {
          carica = performance.now() + RICARICA_TIRO * 1000;
          api.vibra(15);
          mostraLampo('Vuoto!', { ms: 750 });
        } else if (d.caprone) {
          carica = performance.now() + RICARICA_TIRO * 1000;
          api.vibra([120, 50, 120]);
          mostraRosso(800);
          mostraLampo('🐐 CRAC! Il caprone!', { ms: 1150 });
        } else if (d.legato) {
          api.vibra([80, 40, 80]);
          mostraLampo(`🪢 Ti ha preso ${d.legato}!`, { ms: 1100 });
        } else if (d.preso) {
          carica = performance.now() + RICARICA_TIRO * 1000;
          api.vibra([30, 20, 30]);
          mostraLampo(`😈 Hai legato ${d.preso}!`, { ms: 1050 });
        }
        aggiornaBottone();
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearTimeout(tAvviso);
        clearTimeout(tRosso);
        clearTimeout(tTrema);
        joy.distruggi();
      },
    };
  },
};
