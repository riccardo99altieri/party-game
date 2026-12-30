// 🔨 Chi Offre di Più? sul telefono: carta segreta → paletta da alzare col pollice → esito.
// Prefisso CSS: ast-. Contenitore persistente così il pollice non si perde nel passaggio mani → asta.

import { cattura } from '../../phone/widgets.js';
import { MANCIA_BLUFF, testoIndizio } from './regole.js';

function testoContrasto(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return '#ffffff';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 > 155 ? '#1b1030' : '#ffffff';
}

export default {
  id: 'asta',
  monta(el, api, statoIniziale) {
    const colGioc = api.io?.colore || '#7c3aed';
    const colTesto = testoContrasto(colGioc);

    el.innerHTML = `
      <div class="ast" style="--gioc:${colGioc}; --gioc-txt:${colTesto}">
        <div class="ast-top">
          <span class="ast-lotto">Lotto 1/6</span>
          <span class="ast-soldi">💰 40</span>
        </div>
        <div class="ast-corpo"></div>
        <div class="ast-caldo-badge" hidden>🔥 Manca uno!</div>
        <div class="ast-coriandoli" hidden></div>
      </div>
      <style>
        .ast {
          position:absolute; inset:0; display:flex; flex-direction:column;
          background:#120826; color:#fff; overflow:hidden;
          touch-action:none; user-select:none; -webkit-user-select:none;
          -webkit-touch-callout:none; border:6px solid transparent;
          transition:background .12s ease, border-color .12s ease, filter .12s ease;
        }
        .ast-top {
          flex:none; display:flex; justify-content:space-between; align-items:center;
          padding:10px 16px; font-size:20px; font-weight:800;
          background:rgba(0,0,0,0.38); border-bottom:2px solid rgba(255,255,255,0.12);
          pointer-events:none; z-index:2;
        }
        .ast-soldi { color:#fde047; }
        .ast-corpo {
          flex:1; min-height:0; display:flex; flex-direction:column;
          align-items:center; justify-content:center; text-align:center;
          padding:20px 20px calc(24px + env(safe-area-inset-bottom));
          gap:14px; pointer-events:none; z-index:2;
        }
        .ast-emoji { font-size:74px; line-height:1.05; }
        .ast-titolo { margin:0; font-size:32px; font-weight:900; line-height:1.12; }
        .ast-sub { margin:0; font-size:19px; font-weight:600; opacity:0.9; line-height:1.3; }

        /* Carta segreta: fondo scurissimo per non farsi sbirciare */
        .ast.ast-sbircia { background:#0b0618; }
        .ast-carta {
          width:100%; max-width:360px; padding:28px 20px; border-radius:26px;
          background:#180e2f; border:4px solid #7c3aed;
          box-shadow:0 16px 36px rgba(0,0,0,0.65);
          display:flex; flex-direction:column; gap:14px; align-items:center;
        }
        .ast-carta.ast-soffiata {
          background:linear-gradient(160deg, #422006, #1c1006);
          border-color:#fde047;
          box-shadow:0 0 32px rgba(253,224,71,0.35), 0 16px 36px rgba(0,0,0,0.65);
        }
        .ast-indizio { font-size:clamp(28px, 7.5vw, 40px); font-weight:900; line-height:1.18; color:#fff; }
        .ast-soffiata .ast-indizio { color:#fde047; }

        /* Paletta (mani su / asta) */
        .ast.ast-paletta { background:#271a45; color:#fff; }
        .ast.ast-paletta.ast-su {
          background:var(--gioc); color:var(--gioc-txt);
          border-color:#ffffff;
          box-shadow:inset 0 0 42px rgba(255,255,255,0.45);
        }
        .ast.ast-paletta.ast-fuori {
          background:#334155; color:#e2e8f0; border-color:#475569;
        }
        .ast-avatar {
          width:150px; height:150px; border-radius:50%;
          background:rgba(255,255,255,0.22); border:5px solid rgba(255,255,255,0.55);
          display:flex; align-items:center; justify-content:center; overflow:hidden;
          box-shadow:0 10px 24px rgba(0,0,0,0.32);
        }
        .ast-paletta.ast-fuori .ast-avatar { filter:grayscale(0.9) opacity(0.65); }
        .ast-io { font-size:clamp(54px, 16vw, 84px); font-weight:900; line-height:1; letter-spacing:1px; }
        .ast-avviso { font-size:clamp(22px, 6vw, 30px); font-weight:900; line-height:1.2; max-width:340px; }

        /* Lampo di avvio */
        .ast.ast-lampo { filter:brightness(1.38); }

        /* Ultimo ritiro: bordo che pulsa */
        .ast.ast-caldo { animation:ast-pulsa .45s ease-in-out infinite alternate; }
        @keyframes ast-pulsa {
          from { border-color:#fde047; box-shadow:inset 0 0 24px rgba(253,224,71,0.35); }
          to { border-color:#ff4d6d; box-shadow:inset 0 0 58px rgba(255,77,109,0.65); }
        }
        .ast-caldo-badge {
          position:absolute; left:50%; top:64px; transform:translateX(-50%);
          background:#ff4d6d; color:#fff; border:3px solid #fde047;
          border-radius:999px; padding:6px 18px; font-size:20px; font-weight:900;
          box-shadow:0 6px 18px rgba(0,0,0,0.45); pointer-events:none; z-index:4;
        }

        /* Scossa quando esci */
        .ast.ast-scossa { animation:ast-shake .3s linear; }
        @keyframes ast-shake {
          0%, 100% { transform:translateX(0); }
          20% { transform:translateX(-10px); }
          40% { transform:translateX(10px); }
          60% { transform:translateX(-7px); }
          80% { transform:translateX(7px); }
        }

        /* Esito martello */
        .ast.ast-martello { background:#1a0d38; }
        .ast-esito-card {
          width:100%; max-width:360px; padding:24px 20px; border-radius:26px;
          background:rgba(255,255,255,0.09); border:4px solid #a78bfa;
          display:flex; flex-direction:column; gap:10px; align-items:center;
        }
        .ast-esito-card.affare { border-color:#4cd97b; background:rgba(20,83,45,0.45); }
        .ast-esito-card.fregatura { border-color:#ff4d6d; background:rgba(136,19,55,0.45); }
        .ast-esito-card.bluff { border-color:#fde047; background:rgba(113,63,18,0.52); }
        .ast-punti { font-size:22px; font-weight:800; color:#fde047; margin-top:6px; }

        /* Coriandoli CSS per acquisto */
        .ast-coriandoli {
          position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:5;
        }
        .ast-cor {
          position:absolute; top:-20px; width:10px; height:14px; border-radius:2px;
          animation:ast-caduta 1.5s ease-in forwards;
        }
        @keyframes ast-caduta {
          0% { transform:translateY(0) rotate(0deg); opacity:1; }
          100% { transform:translateY(110vh) rotate(520deg); opacity:0; }
        }
      </style>`;

    const root = el.querySelector('.ast');
    const lottoEl = el.querySelector('.ast-lotto');
    const soldiEl = el.querySelector('.ast-soldi');
    const corpo = el.querySelector('.ast-corpo');
    const caldoBadge = el.querySelector('.ast-caldo-badge');
    const coriandoliEl = el.querySelector('.ast-coriandoli');

    const dita = new Set();
    let ultimoSu = 0;
    let v = null;
    let chiaveLotto = -1;
    let chiaveRender = '';
    let fuoriInfo = null; // { prezzo, verde }
    let caldo = false;
    let timerLampo = 0;
    let timerScossa = 0;
    let timerCoriandoli = 0;
    const avCanvas = api.canvasAvatar ? api.canvasAvatar(api.io?.avatar, 140, 140) : null;

    function inviaSuSeCambiato() {
      const nuovo = dita.size > 0 ? 1 : 0;
      if (nuovo !== ultimoSu) {
        ultimoSu = nuovo;
        api.invia({ su: nuovo });
      }
      // Aggiorna la paletta dal vivo senza ricostruire l'intero DOM
      if (v && (v.fase === 'mani' || v.fase === 'asta')) {
        disegna(true);
      }
    }

    function avviaCoriandoli() {
      clearTimeout(timerCoriandoli);
      const colori = ['#fde047', '#4cd97b', '#3ec6ff', '#ff4d8d', '#ffffff'];
      const pezziHtml = [];
      for (let i = 0; i < 28; i++) {
        const left = Math.round((i * 37) % 100);
        const delay = ((i % 7) * 0.06).toFixed(2);
        const col = colori[i % colori.length];
        pezziHtml.push(`<i class="ast-cor" style="left:${left}%; background:${col}; animation-delay:${delay}s"></i>`);
      }
      coriandoliEl.innerHTML = pezziHtml.join('');
      coriandoliEl.hidden = false;
      timerCoriandoli = setTimeout(() => {
        coriandoliEl.hidden = true;
        coriandoliEl.innerHTML = '';
      }, 2100);
    }

    function disegna(forza = false) {
      if (!v) return;
      const lotto = v.lotto || 1;
      const tot = v.tot || 6;
      lottoEl.textContent = `Lotto ${lotto}/${tot}`;
      soldiEl.textContent = `💰 ${v.soldi ?? 0}`;

      const polliceGiu = dita.size > 0;
      const esitoKey = v.esito ? `${v.esito.comprato}-${v.esito.prezzo}-${v.esito.valore}-${v.esito.bluff}-${v.esito.invenduto}` : 'no';
      const indKey = v.fase === 'sbircia' && v.indizio ? `${v.indizio.tipo}-${v.indizio.da}-${v.indizio.a}` : 'none';
      const fuoriKey = fuoriInfo ? `${fuoriInfo.prezzo}-${fuoriInfo.verde}` : 'in';
      const nuovaChiave = `${v.fase}|${lotto}|${v.soldi}|${v.stelle}|${v.inGara}|${polliceGiu}|${esitoKey}|${indKey}|${fuoriKey}|${caldo}`;
      if (!forza && nuovaChiave === chiaveRender) return;
      chiaveRender = nuovaChiave;

      const keepLampo = root.classList.contains('ast-lampo');
      const keepScossa = root.classList.contains('ast-scossa');
      root.className = 'ast';
      if (keepLampo) root.classList.add('ast-lampo');
      if (keepScossa) root.classList.add('ast-scossa');
      caldoBadge.hidden = true;

      if (v.fase === 'attesa') {
        corpo.innerHTML = `
          <div class="ast-emoji">🔨</div>
          <h1 class="ast-titolo">Chi Offre di Più?</h1>
          <p class="ast-sub">Preparati al primo lotto…</p>`;
        return;
      }

      if (v.fase === 'sbircia') {
        root.classList.add('ast-sbircia');
        const soffiata = v.indizio && v.indizio.tipo === 'esatto';
        const txt = v.indizio ? testoIndizio(v.indizio) : 'Attendi…';
        corpo.innerHTML = `
          <div class="ast-carta ${soffiata ? 'ast-soffiata' : ''}">
            <div class="ast-emoji">${soffiata ? '🤫' : '🔍'}</div>
            <div class="ast-indizio">${txt}</div>
            <p class="ast-sub">Tienilo stretto al petto!</p>
          </div>`;
        return;
      }

      if (v.fase === 'mani' || v.fase === 'asta') {
        root.classList.add('ast-paletta');
        const alVerde = (v.soldi ?? 0) < 1;
        const fuori = !!fuoriInfo || alVerde || (v.fase === 'asta' && !v.inGara);
        const avSlot = `<div class="ast-avatar" id="ast-av-slot"></div>`;

        if (fuori) {
          root.classList.add('ast-fuori');
          let msg = 'SALTI QUESTO LOTTO';
          if (fuoriInfo) msg = fuoriInfo.verde ? '💸 AL VERDE!' : `FUORI a ${fuoriInfo.prezzo}`;
          else if (alVerde) msg = '💸 AL VERDE!';
          corpo.innerHTML = `${avSlot}<div class="ast-avviso">${msg}</div><p class="ast-sub">Aspetta il colpo di martello</p>`;
        } else if (polliceGiu) {
          root.classList.add('ast-su');
          if (caldo) {
            root.classList.add('ast-caldo');
            caldoBadge.hidden = false;
          }
          corpo.innerHTML = `${avSlot}<div class="ast-io">IO! 🙋</div><p class="ast-sub">Stacca quando per te è troppo!</p>`;
        } else {
          if (caldo) {
            root.classList.add('ast-caldo');
            caldoBadge.hidden = false;
          }
          const avv =
            v.fase === 'asta'
              ? 'Tieni premuto…'
              : 'APPOGGIA IL POLLICE E ALZA IL TELEFONO!';
          corpo.innerHTML = `${avSlot}<div class="ast-avviso">${avv}</div>`;
        }
        const slot = corpo.querySelector('#ast-av-slot');
        if (slot && avCanvas) slot.appendChild(avCanvas);
        return;
      }

      if (v.fase === 'martello') {
        root.classList.add('ast-martello');
        if (!v.esito) {
          corpo.innerHTML = `
            <div class="ast-emoji">🔨</div>
            <h1 class="ast-titolo">E uno… e due…</h1>
            <p class="ast-sub">Sta per scendere il martello!</p>`;
          return;
        }
        const e = v.esito;
        let cls = 'ast-esito-card';
        let emoji = '🙂';
        let titolo = 'Risparmiato!';
        let sub = `Aggiudicato a ${e.prezzo} · Valeva ${e.valore} ⭐`;

        if (e.invenduto) {
          emoji = '🤷';
          titolo = 'Invenduto!';
          sub = `Nessuno ha offerto. Valeva ${e.valore} ⭐`;
        } else if (e.comprato) {
          if (e.valore > e.prezzo) {
            cls += ' affare';
            emoji = '🎉';
            titolo = `Hai comprato a ${e.prezzo}! Vale ${e.valore} ⭐: affare!`;
            sub = 'Ottimo colpo!';
          } else if (e.valore < e.prezzo) {
            cls += ' fregatura';
            emoji = '😭';
            titolo = 'Fregatura!';
            sub = `Pagato ${e.prezzo}, vale solo ${e.valore} ⭐`;
          } else {
            cls += ' affare';
            emoji = '👌';
            titolo = `Hai comprato a ${e.prezzo}!`;
            sub = `Prezzo giusto: vale esattamente ${e.valore} ⭐`;
          }
        } else if (e.bluff) {
          cls += ' bluff';
          emoji = '😈';
          titolo = `Bluff riuscito: +${MANCIA_BLUFF} dobloni`;
          sub = `Li hai fatti pagare ${e.prezzo} per un pezzo da ${e.valore} ⭐!`;
        }

        corpo.innerHTML = `
          <div class="${cls}">
            <div class="ast-emoji">${emoji}</div>
            <h1 class="ast-titolo">${titolo}</h1>
            <p class="ast-sub">${sub}</p>
            <div class="ast-punti">💰 ${v.soldi} · ⭐ ${v.stelle}</div>
          </div>`;
      }
    }

    function aggiorna(nv) {
      if (!nv) return;
      if (nv.lotto !== chiaveLotto || nv.fase === 'sbircia') {
        if (nv.lotto !== chiaveLotto || nv.fase !== v?.fase) {
          fuoriInfo = null;
          caldo = false;
        }
        chiaveLotto = nv.lotto;
      }
      if (nv.fase === 'martello') caldo = false;
      v = nv;
      disegna();
    }

    function messaggio(d) {
      if (!d) return;
      if (d.parte) {
        api.vibra(30);
        root.classList.add('ast-lampo');
        clearTimeout(timerLampo);
        timerLampo = setTimeout(() => root.classList.remove('ast-lampo'), 220);
      }
      if (d.caldo) {
        api.vibra([20, 20, 20]);
        caldo = true;
        disegna(true);
      }
      if (d.fuori != null) {
        api.vibra(60);
        fuoriInfo = { prezzo: d.fuori, verde: !!d.verde };
        root.classList.remove('ast-scossa');
        void root.offsetWidth;
        root.classList.add('ast-scossa');
        clearTimeout(timerScossa);
        timerScossa = setTimeout(() => root.classList.remove('ast-scossa'), 320);
        disegna(true);
      }
      if (d.comprato) {
        api.vibra([40, 30, 90]);
        avviaCoriandoli();
      }
    }

    const onDown = (e) => {
      e.preventDefault();
      cattura(root, e.pointerId);
      dita.add(e.pointerId);
      inviaSuSeCambiato();
    };
    const onUp = (e) => {
      if (!dita.has(e.pointerId)) return;
      dita.delete(e.pointerId);
      inviaSuSeCambiato();
    };
    const onBlur = () => {
      if (dita.size === 0) return;
      dita.clear();
      inviaSuSeCambiato();
    };
    const onVis = () => {
      if (document.hidden && dita.size > 0) {
        dita.clear();
        inviaSuSeCambiato();
      }
    };

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    aggiorna(statoIniziale);

    return {
      aggiorna,
      messaggio,
      smonta() {
        clearTimeout(timerLampo);
        clearTimeout(timerScossa);
        clearTimeout(timerCoriandoli);
        root.removeEventListener('pointerdown', onDown);
        root.removeEventListener('pointerup', onUp);
        root.removeEventListener('pointercancel', onUp);
        window.removeEventListener('blur', onBlur);
        document.removeEventListener('visibilitychange', onVis);
      },
    };
  },
};
