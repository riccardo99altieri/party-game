// Maestro del Ritmo sul telefono: console a 4 Tamburi Musicali Luminosi 2×2.
// Timestamp catturato con api.ora() sul pointerdown (zero latenza di rete).

import { STRUMENTI } from './regole.js';

export default {
  id: 'ritmo',
  monta(el, api, statoIniziale) {
    const padHtml = STRUMENTI.map((s) => `
      <button type="button" class="rt-pad rt-pad-${s.id}" data-pad="${s.id}" style="--c:${s.colore}">
        <span class="rt-simbolo">${s.simbolo}</span>
        <span class="rt-emoji">${s.emoji}</span>
        <span class="rt-nome">${s.nome}</span>
        <span class="rt-onda" aria-hidden="true"></span>
      </button>`).join('');

    el.innerHTML = `
      <div class="rt" style="--gioc:${api.io?.colore || '#ec4899'}">
        <div class="rt-top">
          <div class="rt-stats">🥁 Punti: <b class="rt-pt">0</b> · Round <b class="rt-round">1/5</b><span class="rt-bis" hidden>×1,5</span></div>
          <div class="rt-dots"></div>
        </div>
        <div class="rt-zona">
          <div class="rt-grid">${padHtml}</div>
          <div class="rt-badge">👀 Guarda e ascolta il Maestro sulla TV!</div>
        </div>
      </div>
      <style>
        .rt {
          position:absolute; inset:0; display:flex; flex-direction:column;
          background:#140826; color:#fff; user-select:none; -webkit-user-select:none;
          touch-action:none; overflow:hidden;
        }
        .rt-top {
          flex:none; display:flex; flex-direction:column; gap:8px; align-items:center;
          padding:10px 14px 8px;
          background:linear-gradient(180deg, rgba(255,255,255,0.08), rgba(0,0,0,0.22));
          border-bottom:4px solid var(--gioc);
        }
        .rt-stats { font-size:18px; font-weight:800; display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:center; }
        .rt-pt { color:#fde047; font-size:21px; }
        .rt-bis {
          background:#fde047; color:#1e1038; font-size:13px; font-weight:900;
          padding:2px 8px; border-radius:99px; margin-left:4px;
        }
        .rt-bis[hidden] { display:none; }
        .rt-dots { display:flex; gap:10px; min-height:18px; align-items:center; justify-content:center; }
        .rt-dot {
          width:16px; height:16px; border-radius:50%;
          border:2.5px solid rgba(255,255,255,0.45); background:transparent;
          transition:transform .1s ease, background .1s ease;
        }
        .rt-dot.pieno { background:#fef08a; border-color:#fff; transform:scale(1.15); box-shadow:0 0 10px rgba(254,240,138,0.8); }
        .rt-dot.extra { background:#fb7185; border-color:#fff; }
        .rt-zona {
          position:relative; flex:1; min-height:0;
          padding:12px 12px calc(16px + env(safe-area-inset-bottom));
          display:flex;
        }
        .rt-grid {
          flex:1; display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr;
          gap:12px; min-height:0;
        }
        .rt-pad {
          position:relative; overflow:hidden; border:4px solid rgba(255,255,255,0.28);
          border-radius:26px; background:var(--c); color:#fff;
          display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;
          box-shadow:0 8px 0 rgba(0,0,0,0.35), inset 0 6px 14px rgba(255,255,255,0.25);
          touch-action:none; cursor:pointer; -webkit-tap-highlight-color:transparent;
          transition:transform .08s ease, filter .12s ease, opacity .18s ease, box-shadow .08s ease;
        }
        .rt-pad .rt-simbolo { font-size:clamp(26px, 6vw, 40px); font-weight:900; line-height:1; opacity:.92; text-shadow:0 2px 6px rgba(0,0,0,0.45); }
        .rt-pad .rt-emoji { font-size:clamp(42px, 12vw, 68px); line-height:1; filter:drop-shadow(0 4px 6px rgba(0,0,0,0.35)); }
        .rt-pad .rt-nome { font-size:clamp(16px, 4.2vw, 22px); font-weight:900; text-shadow:0 2px 4px rgba(0,0,0,0.5); }
        .rt-pad .rt-onda {
          position:absolute; inset:0; border-radius:22px; pointer-events:none;
          background:radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.25) 55%, rgba(255,255,255,0) 72%);
          opacity:0; transform:scale(0.3);
        }
        .rt-pad.colpito {
          transform:scale(0.95);
          border-color:#fff;
          box-shadow:0 0 28px rgba(255,255,255,0.95), 0 0 50px var(--c), inset 0 0 28px rgba(255,255,255,0.65);
          filter:brightness(1.28);
        }
        .rt-pad.colpito .rt-onda {
          animation:rt-ripple .32s ease-out forwards;
        }
        @keyframes rt-ripple {
          0% { opacity:0.95; transform:scale(0.25); }
          100% { opacity:0; transform:scale(1.65); }
        }
        .rt.bloccato .rt-pad { opacity:0.36; filter:saturate(0.45); pointer-events:none; }
        .rt-badge {
          position:absolute; left:50%; top:50%; transform:translate(-50%, -50%);
          width:min(90%, 340px); padding:16px 20px; border-radius:22px;
          background:rgba(20,8,38,0.92); border:3px solid #ec4899;
          color:#fff; font-size:21px; font-weight:900; text-align:center;
          line-height:1.25; box-shadow:0 14px 34px rgba(0,0,0,0.65);
          pointer-events:none; z-index:4;
        }
        .rt-badge.assolo { border-color:#fde047; color:#fef08a; background:rgba(66,32,6,0.94); }
        .rt-badge.bene { border-color:#4ade80; color:#dcfce7; background:rgba(20,83,45,0.92); }
        .rt-badge.stecca { border-color:#fb7185; color:#ffe4e6; background:rgba(136,19,55,0.92); }
        .rt-badge[hidden] { display:none; }
      </style>`;

    const root = el.querySelector('.rt');
    const ptEl = el.querySelector('.rt-pt');
    const roundEl = el.querySelector('.rt-round');
    const bisEl = el.querySelector('.rt-bis');
    const dotsEl = el.querySelector('.rt-dots');
    const badgeEl = el.querySelector('.rt-badge');
    const pads = Array.from(el.querySelectorAll('.rt-pad'));

    let fase = 'ascolta';
    let round = 1;
    let totRound = 5;
    let numNote = 3;
    let punti = 0;
    let tocchiFatti = 0;
    let chiaveRound = '';
    let ultimoEsitoRound = 0;
    const timerPad = new Map();

    function disegnaPallini() {
      const html = [];
      for (let i = 0; i < numNote; i++) {
        html.push(`<span class="rt-dot ${i < tocchiFatti ? 'pieno' : ''}"></span>`);
      }
      for (let i = numNote; i < tocchiFatti; i++) {
        html.push('<span class="rt-dot extra"></span>');
      }
      dotsEl.innerHTML = html.join('');
    }

    function aggiornaBadgeEsito(d, r = round) {
      const vibraOra = r !== ultimoEsitoRound;
      ultimoEsitoRound = r;
      if (d.assolo) {
        if (vibraOra) api.vibra([30, 30, 70]);
        badgeEl.className = 'rt-badge assolo';
        badgeEl.textContent = `🔥 ASSOLO PERFETTO! +${d.puntiRound} pt`;
      } else if (d.puntiRound > 0) {
        if (vibraOra) api.vibra(25);
        badgeEl.className = 'rt-badge bene';
        badgeEl.textContent = `🎵 +${d.puntiRound} punti! (${d.perfetti} perfetti)`;
      } else {
        if (vibraOra) api.vibra([80, 40, 80]);
        badgeEl.className = 'rt-badge stecca';
        badgeEl.textContent = '💨 Stecca! Preparati al prossimo round';
      }
      badgeEl.hidden = false;
    }

    function applica(s) {
      if (!s) return;
      if (s.fase) fase = s.fase;
      if (s.round != null) round = s.round;
      if (s.totRound != null) totRound = s.totRound;
      if (s.numNote != null) numNote = s.numNote;
      if (s.punti != null) punti = s.punti;

      ptEl.textContent = punti;
      roundEl.textContent = `${round}/${totRound}`;
      bisEl.hidden = !s.bis;

      const nuovaChiave = `${round}-${fase}`;
      if (fase === 'suona' && nuovaChiave !== chiaveRound) {
        tocchiFatti = 0;
        chiaveRound = nuovaChiave;
      } else if (fase === 'ascolta' && nuovaChiave !== chiaveRound) {
        tocchiFatti = 0;
        chiaveRound = nuovaChiave;
      }

      disegnaPallini();

      if (fase === 'suona') {
        root.classList.remove('bloccato');
        badgeEl.hidden = true;
      } else if (fase === 'ascolta') {
        root.classList.add('bloccato');
        badgeEl.className = 'rt-badge';
        badgeEl.textContent = s.bis
          ? '🌟 GRAN FINALE ×1,5! Ascolta il Maestro sulla TV!'
          : '👀 Guarda e ascolta il Maestro sulla TV!';
        badgeEl.hidden = false;
      } else if (fase === 'esito') {
        root.classList.add('bloccato');
        if (s.puntiRound != null) aggiornaBadgeEsito(s);
      }
    }

    for (const padEl of pads) {
      padEl.addEventListener('pointerdown', (e) => {
        if (fase !== 'suona') return;
        e.preventDefault();
        if (tocchiFatti >= numNote + 2) return;

        const idx = Number(padEl.dataset.pad);
        const t = api.ora(); // Istante sincronizzato catturato subito al tocco!
        api.invia({ p: idx, t });
        api.vibra(16);

        tocchiFatti++;
        disegnaPallini();

        // Pulsazione neon + onda circolare bianca (feedback istantaneo iOS/iPhone)
        padEl.classList.remove('colpito');
        void padEl.offsetWidth;
        padEl.classList.add('colpito');
        clearTimeout(timerPad.get(idx));
        timerPad.set(idx, setTimeout(() => padEl.classList.remove('colpito'), 300));
      });
    }

    applica(statoIniziale);

    return {
      aggiorna: applica,
      messaggio(d) {
        if (!d) return;
        if (d.punti != null) {
          punti = d.punti;
          ptEl.textContent = punti;
        }
        if (d.fase === 'esito' || d.puntiRound != null) {
          fase = 'esito';
          root.classList.add('bloccato');
          aggiornaBadgeEsito(d, d.round != null ? d.round : round);
        }
      },
      smonta() {
        for (const tid of timerPad.values()) clearTimeout(tid);
      },
    };
  },
};
