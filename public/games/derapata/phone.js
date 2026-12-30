// Tutto di Traverso sul telefono: due pedali grandi quanto lo schermo. Un pollice curva,
// tutti e due insieme in curva derapano. La gara si guarda sulla TV.

import { fmtNum } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';

const SUGGERIMENTO = 'Premi ⬅️+➡️ in curva per il TURBO!';

export default {
  id: 'derapata',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="der">
        <div class="der-top"><b class="der-giro"></b><span class="der-spia"></span></div>
        <div class="der-campo">
          <div class="der-ped" data-lato="sx"><i>⬅️</i><b>STERZA SX</b></div>
          <div class="der-ped" data-lato="dx"><i>➡️</i><b>STERZA DX</b></div>
        </div>
        <div class="der-fine" hidden><div class="emoji-grande">🏁</div><h1></h1><p></p></div>
      </div>
      <style>
        .der { position:absolute; inset:0; display:flex; flex-direction:column; }
        .der-top { flex:none; display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:4px 12px; padding:6px 10px; border-bottom:4px solid var(--der); }
        .der-giro { font-size:19px; white-space:nowrap; }
        .der-spia { flex:1 1 270px; text-align:center; font-weight:700; font-size:17px; line-height:1.15; padding:6px 10px; border-radius:14px; background:rgba(255,255,255,.12); border:3px solid transparent; }
        .der-spia.c1 { background:#0284c7; border-color:#7dd3fc; animation:der-pulsa .3s infinite alternate; }
        .der-spia.c2 { background:#facc15; color:#1b1030; border-color:#fff; animation:der-pulsa .16s infinite alternate; }
        .der-spia.fuoco { background:#ea580c; border-color:#fde047; }
        .der-spia.male { background:#7e22ce; border-color:#e879f9; }
        @keyframes der-pulsa { from { transform:scale(1); } to { transform:scale(1.04); filter:brightness(1.25); } }
        .der-campo { position:relative; flex:1; min-height:0; display:flex; flex-direction:row; gap:8px; padding:8px 8px calc(8px + env(safe-area-inset-bottom)); touch-action:none; }
        .der-campo::after { content:''; position:absolute; inset:0; pointer-events:none; border:7px solid transparent; border-radius:18px; }
        .der-campo.tutti::after { border-color:#fff; box-shadow:inset 0 0 34px 8px #22d3ee, 0 0 14px #22d3ee; }
        .der-campo.c1::after { border-color:#38bdf8; box-shadow:inset 0 0 44px 14px #0ea5e9; }
        .der-campo.c2::after { border-color:#fff; box-shadow:inset 0 0 54px 20px #facc15; }
        .der-ped { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; border-radius:22px; border:4px solid var(--scuro); background:rgba(255,255,255,.13); pointer-events:none; }
        .der-ped i { font-style:normal; font-size:min(24vw, 30vh, 110px); line-height:1; }
        .der-ped b { font-size:min(5vw, 24px); }
        .der-ped.giu { background:var(--der); border-color:#fff; }
        .der-ped.giu i { transform:scale(1.12); }
        .der-fine { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:8px; background:rgba(27,16,48,.94); }
        .der-fine h1, .der-fine p { margin:0; }
        .der-fine p { font-size:20px; opacity:.9; }
        @media (max-height:460px) { .der-top { flex-wrap:nowrap; padding:3px 10px; } .der-spia { padding:3px 10px; } .der-fine .emoji-grande { font-size:54px; } }
      </style>`;
    const radice = el.querySelector('.der');
    radice.style.setProperty('--der', api.io.colore);
    const campo = el.querySelector('.der-campo');
    const giroEl = el.querySelector('.der-giro');
    const spiaEl = el.querySelector('.der-spia');
    const fineEl = el.querySelector('.der-fine');
    const pedaliEl = { sx: el.querySelector('[data-lato="sx"]'), dx: el.querySelector('[data-lato="dx"]') };

    let v = s || {};
    let carica = 0;
    let avviso = null; // scritta che copre la spia per un momento
    let timer = 0;
    const puntatoriAttivi = new Map(); // pointerId -> 'sx' | 'dx'
    let sx = false;
    let dx = false;

    // ---------------------------------------------------------------- pedali

    function cambia() {
      const lati = [...puntatoriAttivi.values()];
      const nsx = lati.includes('sx');
      const ndx = lati.includes('dx');
      if (nsx === sx && ndx === dx) return;
      sx = nsx;
      dx = ndx;
      api.invia({ sx: sx ? 1 : 0, dx: dx ? 1 : 0 });
      pedaliEl.sx.classList.toggle('giu', sx);
      pedaliEl.dx.classList.toggle('giu', dx);
      disegna();
    }
    const latoDi = (e) => {
      const r = campo.getBoundingClientRect();
      return e.clientX - r.left < r.width / 2 ? 'sx' : 'dx';
    };
    const lascia = (e) => {
      if (puntatoriAttivi.delete(e.pointerId)) cambia();
    };
    const lasciaTutto = () => {
      puntatoriAttivi.clear();
      cambia();
    };
    campo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cattura(campo, e.pointerId);
      puntatoriAttivi.set(e.pointerId, latoDi(e));
      cambia();
    });
    campo.addEventListener('pointermove', (e) => {
      if (!puntatoriAttivi.has(e.pointerId)) return;
      puntatoriAttivi.set(e.pointerId, latoDi(e));
      cambia();
    });
    campo.addEventListener('pointerup', lascia);
    campo.addEventListener('pointercancel', lascia);
    campo.addEventListener('contextmenu', (e) => e.preventDefault());
    // una telefonata o un cambio di app non devono lasciare il pedale giù
    window.addEventListener('blur', lasciaTutto);

    // ---------------------------------------------------------------- spia e scritte

    function disegna() {
      giroEl.textContent = `🏁 Giro ${v.giro || 1}/${v.giri || 3} · Pos: ${v.pos ? `${v.pos}°` : '–'}`;
      const testo = avviso ? avviso.testo : carica === 2 ? '🔸 SUPER TURBO! RILASCIA!' : carica === 1 ? '🔹 TURBO PRONTO! Rilascia!' : SUGGERIMENTO;
      if (spiaEl.textContent !== testo) spiaEl.textContent = testo;
      spiaEl.className = `der-spia ${avviso ? avviso.classe : carica ? `c${carica}` : ''}`;
      campo.className = `der-campo ${sx && dx ? 'tutti' : ''} ${carica ? `c${carica}` : ''}`;
      fineEl.hidden = !v.arrivato;
      if (v.arrivato) {
        fineEl.querySelector('h1').textContent = `🏁 ARRIVATO ${v.arrivato}°!`;
        fineEl.querySelector('p').textContent = v.tempo ? `${fmtNum(v.tempo, 1)} secondi. Ora goditi gli altri in TV!` : '';
      }
    }
    function mostra(testo, classe, ms) {
      clearTimeout(timer);
      avviso = { testo, classe };
      timer = setTimeout(() => {
        avviso = null;
        disegna();
      }, ms);
    }
    disegna();

    return {
      aggiorna(nv) {
        if (!nv) return;
        if (nv.arrivato && !v.arrivato) {
          api.vibra([60, 40, 120]);
          carica = 0;
          avviso = null;
        }
        v = nv;
        disegna();
      },
      messaggio(d) {
        if (d.giro) v = { ...v, giro: d.giro, pos: d.pos };
        if (d.carica != null) {
          carica = d.carica;
          if (d.carica === 1) {
            api.vibra(16);
            mostra('🔹 MINI-TURBO CARICO!', 'c1', 350);
          } else if (d.carica === 2) {
            api.vibra([20, 25, 35]);
            mostra('🔸 SUPER TURBO CARICO!', 'c2', 350);
          }
        }
        if (d.turbo) {
          carica = 0;
          api.vibra(30);
          mostra('🔥 TURBOOO!', 'fuoco', 800);
        } else if (d.pedana) {
          api.vibra(20);
          if (!carica) mostra('⚡ PEDANA TURBO!', 'fuoco', 600);
        } else if (d.olio) {
          carica = 0;
          api.vibra([70, 30, 70]);
          mostra('🛢️ TESTACODA!', 'male', 900);
        } else if (d.muro) {
          api.vibra(25);
          mostra('💥 Cordolo!', 'male', 450);
        } else if (d.urto) {
          api.vibra(25);
          if (!carica) mostra('💢 Sportellata!', 'male', 450);
        }
        disegna();
      },
      smonta() {
        clearTimeout(timer);
        window.removeEventListener('blur', lasciaTutto);
      },
    };
  },
};
