// Tira e Molla sul telefono: un manico di legno da trascinare avanti e indietro. Il telefono
// manda solo la posizione del pollice (0..1); la sega, le fette e la banda stanno sulla TV.

import { clamp, fmtNum } from '../../shared/util.js';
import { cattura, eventiFusi } from '../../phone/widgets.js';
import { COMPARE } from './regole.js';

const MARGINE = 0.12;
const OGNI = 40; // ms tra un pacchetto e l'altro
const PASSO_MIN = 0.01;

// sui colori chiari (un compagno bianco o giallo) si scrive scuro
function chiaro(hex) {
  const v = parseInt(hex.slice(1), 16);
  return ((v >> 16) & 255) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114 > 160;
}

export default {
  id: 'segone',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="seg">
        <div class="seg-top"><span class="seg-chi"></span><span class="seg-fette"></span></div>
        <div class="seg-msg"></div>
        <div class="seg-rotaia">
          <div class="seg-scritte"><span>⬅️ TIRA</span><span>MOLLA ➡️</span></div>
          <div class="seg-binario"></div>
          <div class="seg-manico"><i></i></div>
        </div>
        <div class="seg-carta"></div>
        <div class="seg-twang">TWANG!<small>Ripartite insieme!</small></div>
      </div>
      <style>
        .seg { position:absolute; inset:0; display:flex; flex-direction:column; overflow:hidden; }
        .seg::after { content:''; position:absolute; inset:0; border:12px solid transparent; pointer-events:none; z-index:3; transition:border-color .15s; }
        .seg.seg-b2::after { border-color:#4cd97b; }
        .seg.seg-b1::after { border-color:#ffd23f; }
        .seg.seg-b0::after { border-color:#ff4d6d; }
        .seg-top { flex:none; display:flex; justify-content:space-between; gap:10px; padding:18px 22px 4px; font-size:22px; font-weight:700; }
        .seg-chi { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
        .seg-fette { flex:none; color:#ffd23f; }
        .seg-msg { flex:none; min-height:64px; padding:0 22px; display:flex; align-items:center; justify-content:center; text-align:center; font-size:22px; font-weight:700; line-height:1.2; }
        .seg-msg.fetta { color:#4cd97b; font-size:34px; }
        .seg-msg.aiuto { color:#ffd23f; }
        .seg-rotaia { position:relative; flex:1; min-height:0; touch-action:none; margin-bottom:env(safe-area-inset-bottom); }
        .seg-scritte { position:absolute; top:6%; left:20px; right:20px; display:flex; justify-content:space-between; font-size:26px; font-weight:700; pointer-events:none; }
        .seg-binario { position:absolute; left:${MARGINE * 100}%; right:${MARGINE * 100}%; top:56%; height:22px; margin-top:-11px; border-radius:11px; background:linear-gradient(#94a3b8,#e2e8f0,#64748b); border:3px solid #1b1030; pointer-events:none; }
        .seg-manico { position:absolute; top:56%; width:112px; height:min(230px, 68%); transform:translate(-50%,-50%); border-radius:56px; background:linear-gradient(90deg,#713f12,#d69e4f 40%,#a16207 65%,#5b3a1a); border:5px solid #1b1030; box-shadow:0 10px 0 rgba(0,0,0,.3); pointer-events:none; }
        .seg-manico i { position:absolute; left:10px; right:10px; top:18%; bottom:18%; border-top:6px solid rgba(27,16,48,.45); border-bottom:6px solid rgba(27,16,48,.45); }
        .seg-manico i::after { content:''; position:absolute; left:0; right:0; top:50%; margin-top:-3px; height:6px; background:rgba(27,16,48,.45); }
        .seg-carta { position:absolute; inset:0; z-index:2; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; padding:24px; text-align:center; font-weight:700; text-shadow:0 2px 0 rgba(0,0,0,.55); background:#3b2412; }
        .seg-carta.via { display:none; }
        .seg-carta.chiara { color:#1b1030; text-shadow:none; }
        .seg-carta canvas { flex:none; max-height:34vh; max-width:34vh; }
        .seg-carta h2 { font-size:min(38px, 9vh); line-height:1.15; margin:0; overflow-wrap:anywhere; }
        .seg-carta p { font-size:min(24px, 6vh); line-height:1.3; margin:0; }
        .seg-twang { position:absolute; inset:0; z-index:4; display:none; flex-direction:column; align-items:center; justify-content:center; text-align:center; font-size:62px; font-weight:700; background:rgba(185,28,28,.9); pointer-events:none; }
        .seg-twang small { font-size:26px; }
        .seg-twang.su { display:flex; animation:seg-trema .09s linear infinite; }
        @keyframes seg-trema { 0% { transform:translate(-7px,2px); } 50% { transform:translate(7px,-3px); } 100% { transform:translate(-4px,-2px); } }
      </style>`;
    const radice = el.querySelector('.seg');
    const rotaia = el.querySelector('.seg-rotaia');
    const manico = el.querySelector('.seg-manico');
    const carta = el.querySelector('.seg-carta');
    const chiEl = el.querySelector('.seg-chi');
    const fetteEl = el.querySelector('.seg-fette');
    const msgEl = el.querySelector('.seg-msg');
    const twangEl = el.querySelector('.seg-twang');

    let v = {};
    let chiave = '';
    let pos = 0.5;
    let mandata = 0.5;
    let ultimo = 0;
    let dito = null;
    let fette = 0;
    let aiuto = null; // dov'era il manico quando è subentrato il Compare
    let tMsg = 0;
    let tTwang = 0;

    const sposta = () => {
      manico.style.left = `${(MARGINE + pos * (1 - 2 * MARGINE)) * 100}%`;
    };

    function manda() {
      if (v.fase !== 'sega') return;
      const ora = performance.now();
      if (ora - ultimo < OGNI || Math.abs(pos - mandata) < PASSO_MIN) return;
      ultimo = ora;
      mandata = Math.round(pos * 1000) / 1000;
      api.invia({ s: mandata });
    }
    const timer = setInterval(manda, OGNI);

    function messaggioFisso() {
      msgEl.className = aiuto == null ? 'seg-msg' : 'seg-msg aiuto';
      msgEl.textContent = aiuto == null ? 'A tempo con il tuo compagno!' : '🤠 Muovi il pollice per riprendere la sega!';
    }

    function segui(e) {
      const r = rotaia.getBoundingClientRect();
      const margine = r.width * MARGINE;
      pos = clamp((e.clientX - r.left - margine) / (r.width - 2 * margine), 0, 1);
      sposta();
      if (aiuto != null && Math.abs(pos - aiuto) >= 0.05) {
        aiuto = null;
        messaggioFisso();
      }
      manda();
    }
    const giu = (e) => {
      if (dito != null) return;
      dito = e.pointerId;
      cattura(rotaia, dito);
      segui(e);
    };
    const muovi = (e) => {
      if (e.pointerId !== dito) return;
      const eventi = eventiFusi(e);
      segui(eventi[eventi.length - 1]);
    };
    const su = (e) => {
      if (e.pointerId === dito) dito = null;
    };
    rotaia.addEventListener('pointerdown', giu);
    rotaia.addEventListener('pointermove', muovi);
    rotaia.addEventListener('pointerup', su);
    rotaia.addEventListener('pointercancel', su);

    function testa(chi, testo, sotto) {
      carta.textContent = '';
      if (chi) carta.appendChild(api.canvasAvatar(chi.av, 160, 160, { soloTesta: true }));
      const h = document.createElement('h2');
      h.textContent = testo;
      const p = document.createElement('p');
      p.textContent = sotto;
      carta.append(h, p);
    }

    function scriviTop() {
      chiEl.textContent = v.compagno ? `🪚 Con ${v.compagno.nome}` : '🪚 Col Compare 🤠';
      const intere = Math.floor(fette + 1e-6);
      fetteEl.textContent = `${intere} ${intere === 1 ? 'fetta' : 'fette'}`;
    }

    function nuovoStato(d) {
      if (!d) return;
      v = d;
      const nuova = `${v.fase}-${v.manche}`;
      const cambiata = nuova !== chiave;
      chiave = nuova;
      const chi = v.compagno || COMPARE;
      carta.classList.toggle('via', v.fase === 'sega');
      carta.style.background = v.fase === 'coppie' ? chi.colore : '#3b2412';
      carta.classList.toggle('chiara', v.fase === 'coppie' && chiaro(chi.colore));
      if (v.fase === 'attesa') testa(null, '🪚 Tira e Molla', 'Preparati: tra poco trovi il tuo compagno!');
      else if (v.fase === 'coppie') {
        if (v.compagno) testa(v.compagno, `Sei con ${v.compagno.nome.toUpperCase()}!`, 'Guardatevi: si parte!');
        else testa(COMPARE, 'Stavolta seghi col Compare 🤠', 'Tranquillo, è bravo');
        if (cambiata) api.vibra(40);
      } else if (v.fase === 'esito') {
        const insieme = v.compagno ? `con ${v.compagno.nome}` : 'col Compare';
        const sotto = v.totale == null ? '🤫 La classifica finale è segreta…' : `Totale: ${fmtNum(v.totale, 1)} fette`;
        testa(chi, `${fmtNum(v.fette, 1)} fette ${insieme}!`, sotto);
      } else if (cambiata) {
        pos = 0.5;
        mandata = 0.5;
        aiuto = null;
        sposta();
        messaggioFisso();
      }
      if (cambiata) {
        radice.classList.remove('seg-b0', 'seg-b1', 'seg-b2');
        clearTimeout(tMsg);
        clearTimeout(tTwang);
        twangEl.classList.remove('su');
      }
      fette = v.fette || 0;
      scriviTop();
    }
    sposta();
    messaggioFisso();
    nuovoStato(s || { fase: 'attesa', manche: 0 });

    return {
      aggiorna: nuovoStato,
      messaggio(d) {
        if (v.fase !== 'sega') return;
        if (d.resa != null) {
          radice.classList.remove('seg-b0', 'seg-b1', 'seg-b2');
          radice.classList.add(`seg-b${d.resa}`);
        }
        if (d.fetta) {
          api.vibra(30);
          fette = Math.floor(fette + 1e-6) + 1;
          scriviTop();
          msgEl.className = 'seg-msg fetta';
          msgEl.textContent = '+1 fetta!';
          clearTimeout(tMsg);
          tMsg = setTimeout(messaggioFisso, 900);
        }
        if (d.strappo) {
          api.vibra([120, 40, 120]);
          twangEl.classList.add('su');
          clearTimeout(tTwang);
          tTwang = setTimeout(() => twangEl.classList.remove('su'), 900);
        }
        if (d.aiuto) {
          api.vibra(60);
          aiuto = pos;
          clearTimeout(tMsg);
          messaggioFisso();
        }
      },
      smonta() {
        clearInterval(timer);
        clearTimeout(tMsg);
        clearTimeout(tTwang);
        rotaia.removeEventListener('pointerdown', giu);
        rotaia.removeEventListener('pointermove', muovi);
        rotaia.removeEventListener('pointerup', su);
        rotaia.removeEventListener('pointercancel', su);
      },
    };
  },
};
