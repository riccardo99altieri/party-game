// Piove sul Bagnato sul telefono: joystick a sinistra e 🔄 SCAMBIA! a destra.
// Occhi 100% sulla TV; ogni vibrazione ha sempre un riscontro visivo per iOS.

import { RICARICA_SCAMBIO } from './regole.js';

export default {
  id: 'nuvola',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="nuv">
        <div class="nuv-pioggia" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span>
          <span></span><span></span><span></span><span></span><span></span><span></span>
        </div>
        <div class="nuv-lampo" aria-hidden="true"></div>
        <div class="nuv-stato">
          <div class="nuv-testo">☀️ Tutto tranquillo… per ora</div>
        </div>
        <div class="nuv-pad">
          <div class="nuv-joy"></div>
          <div class="nuv-btn"></div>
        </div>
      </div>
      <style>
        .nuv {
          position:absolute; inset:0; display:flex; flex-direction:column; overflow:hidden;
          transition:background-color .18s ease, box-shadow .18s ease;
        }
        .nuv.preda {
          background:#1e293b;
          animation:nuv-bordo .85s ease-in-out infinite alternate;
        }
        @keyframes nuv-bordo {
          from { box-shadow:inset 0 0 0 6px rgba(250,204,21,0.55); }
          to { box-shadow:inset 0 0 0 11px rgba(253,224,71,0.98); }
        }
        .nuv-pioggia {
          position:absolute; inset:0; pointer-events:none; opacity:0; transition:opacity .18s ease;
          z-index:0;
        }
        .nuv.preda .nuv-pioggia { opacity:1; }
        .nuv-pioggia span {
          position:absolute; top:-28px; width:3px; height:24px; border-radius:2px;
          background:rgba(125,211,252,0.55);
          animation:nuv-goccia 0.72s linear infinite;
        }
        .nuv-pioggia span:nth-child(1) { left:6%; animation-delay:0.0s; }
        .nuv-pioggia span:nth-child(2) { left:14%; animation-delay:0.28s; }
        .nuv-pioggia span:nth-child(3) { left:23%; animation-delay:0.51s; }
        .nuv-pioggia span:nth-child(4) { left:32%; animation-delay:0.15s; }
        .nuv-pioggia span:nth-child(5) { left:41%; animation-delay:0.42s; }
        .nuv-pioggia span:nth-child(6) { left:50%; animation-delay:0.08s; }
        .nuv-pioggia span:nth-child(7) { left:59%; animation-delay:0.61s; }
        .nuv-pioggia span:nth-child(8) { left:68%; animation-delay:0.24s; }
        .nuv-pioggia span:nth-child(9) { left:76%; animation-delay:0.47s; }
        .nuv-pioggia span:nth-child(10) { left:84%; animation-delay:0.12s; }
        .nuv-pioggia span:nth-child(11) { left:91%; animation-delay:0.35s; }
        .nuv-pioggia span:nth-child(12) { left:96%; animation-delay:0.58s; }
        @keyframes nuv-goccia {
          from { transform:translateY(0); }
          to { transform:translateY(110vh); }
        }
        .nuv-lampo {
          position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none;
          z-index:20; transition:opacity .08s ease;
        }
        .nuv-lampo.attivo { opacity:0.85; }
        .nuv-stato {
          position:relative; z-index:2;
          flex:none; margin:12px 12px 10px; padding:14px 14px; border-radius:20px; text-align:center;
          background:var(--c); color:#fff; border:3px solid var(--scuro); text-shadow:0 2px 3px #000a;
          transition:transform .14s, filter .14s, background-color .18s, border-color .18s;
        }
        .nuv.preda .nuv-stato {
          background:#0f172a; border-color:#facc15; color:#fde047;
        }
        .nuv-stato.flash { transform:scale(1.04); filter:brightness(1.22); }
        .nuv-testo { font-size:21px; font-weight:800; line-height:1.25; }
        .nuv.preda .nuv-testo { font-size:26px; letter-spacing:0.4px; }
        .nuv-pad {
          position:relative; z-index:2;
          flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0;
        }
        .nuv-joy {
          flex:1.35; border-radius:28px;
          background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.22);
        }
        .nuv-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .nuv-btn .pad-btn {
          width:100%; height:auto; aspect-ratio:1; max-height:100%;
          border-radius:50%; font-size:23px; line-height:1.15;
          position:relative; overflow:hidden;
        }
        .nuv-btn .pad-btn.pulsa {
          animation:nuv-pulsa .62s ease-in-out infinite alternate;
          box-shadow:0 0 24px rgba(250,204,21,0.75);
        }
        @keyframes nuv-pulsa {
          from { transform:scale(1); }
          to { transform:scale(1.06); }
        }
        .nuv-btn .cd {
          position:absolute; inset:0; background:rgba(15,23,42,0.68);
          transform-origin:bottom; transform:scaleY(0); pointer-events:none;
        }
      </style>`;

    const root = el.querySelector('.nuv');
    root.style.setProperty('--c', api.io.colore);
    const boxStato = el.querySelector('.nuv-stato');
    const testoEl = el.querySelector('.nuv-testo');
    const lampoEl = el.querySelector('.nuv-lampo');
    const zonaJoy = el.querySelector('.nuv-joy');
    zonaJoy.style.setProperty('--c', api.io.colore);

    const joy = api.widgets.joystick(zonaJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri e mira!' });

    let partito = false;
    let preda = false;
    let carica = 0; // performance.now() quando torna pronto
    let durataCd = RICARICA_SCAMBIO * 1000;
    let tAvviso = 0;
    let tLampo = 0;

    function testoBase() {
      if (!partito) return preda ? '⛈️ CE L\'HAI TU!' : '⛈️ Pronti in piazza!';
      return preda ? '⛈️ CE L\'HAI TU!' : '☀️ Tutto tranquillo… per ora';
    }

    function mostraAvviso(msg, ms = 1100) {
      testoEl.textContent = msg;
      boxStato.classList.add('flash');
      clearTimeout(tAvviso);
      tAvviso = setTimeout(() => {
        tAvviso = 0;
        boxStato.classList.remove('flash');
        testoEl.textContent = testoBase();
      }, ms);
    }

    function lampoBianco() {
      lampoEl.classList.add('attivo');
      clearTimeout(tLampo);
      tLampo = setTimeout(() => {
        tLampo = 0;
        lampoEl.classList.remove('attivo');
      }, 170);
    }

    const btn = api.widgets.pulsante(el.querySelector('.nuv-btn'), {
      testo: '<span style="font-size:48px">🔄</span><br>SCAMBIA!<div class="cd"></div>',
      colore: '#0284c7',
      onPremi: () => {
        if (!partito || performance.now() < carica) return;
        api.invia({ a: 1 });
      },
    });
    const cd = btn.querySelector('.cd');

    let raf = requestAnimationFrame(function aggiornaCd() {
      const rem = Math.max(0, carica - performance.now());
      const frac = durataCd > 0 ? Math.min(1, rem / durataCd) : 0;
      cd.style.transform = `scaleY(${frac})`;
      btn.classList.toggle('pulsa', preda && partito && rem <= 0);
      raf = requestAnimationFrame(aggiornaCd);
    });

    function aggiorna(v) {
      if (!v) return;
      partito = v.fase === 'via';
      preda = !!v.preda;
      root.classList.toggle('preda', preda);
      if (!tAvviso) testoEl.textContent = testoBase();
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d) return;
        if (d.preda) {
          api.vibra([60, 40, 60]);
          mostraAvviso(d.da ? `😱 ${d.da} ti ha passato la nuvola!` : '⛈️ Ti ha puntato!', 1300);
        } else if (d.scambio) {
          api.vibra(25);
          durataCd = RICARICA_SCAMBIO * 1000;
          carica = performance.now() + durataCd;
          mostraAvviso(d.liberato ? `😈 Adesso ce l'ha ${d.scambio}!` : `🔄 Scambio con ${d.scambio}`, 1200);
        } else if (d.spostato) {
          api.vibra(20);
          mostraAvviso(`🔄 ${d.spostato} ha preso il tuo posto!`, 1100);
        } else if (d.fulmine) {
          api.vibra([150, 60, 100]);
          lampoBianco();
          mostraAvviso('⚡ FULMINATO! +4 litri', 1300);
        }
        if (d.ricarica != null) {
          const ms = Math.max(0, Number(d.ricarica) * 1000);
          const nuovaScad = performance.now() + ms;
          if (nuovaScad > carica) {
            carica = nuovaScad;
            durataCd = Math.max(ms, 1000);
          }
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearTimeout(tAvviso);
        clearTimeout(tLampo);
        joy.distruggi();
      },
    };
  },
};
