// Il Polpo sul telefono: due interfacce, scelte dal ruolo.
// Pesce: solo joystick a 8 direzioni.
// Polpo: mappa-mirino (i pesci si guardano sulla TV) + pulsante TENTACOLO.

import { clamp, TAU } from '../../shared/util.js';
import { TENTACOLO, MAPPA, DURATA } from './regole.js';

export default {
  id: 'polpo',
  monta(el, api, s) {
    return s && s.ruolo === 'polpo' ? montaPolpo(el, api, s) : montaPesce(el, api, s);
  },
};

// Conto alla rovescia locale a partire dai secondi mandati dallo schermo.
function orologio() {
  let fine = 0;
  return {
    imposta: (resta) => (fine = performance.now() + resta * 1000),
    resta: () => Math.max(0, (fine - performance.now()) / 1000),
  };
}

// ---------------------------------------------------------------------------
// Pesce

function montaPesce(el, api, s) {
  el.innerHTML = `
    <div class="pls">
      <div class="pls-testa"><span class="pls-bolle">🫧🫧🫧</span><span class="pls-coralli">🪸 0</span><span class="pls-tempo">⏱ ${DURATA}</span></div>
      <div class="pls-stato">🐟 Nuota verso destra ➡️🏁</div>
      <div class="pls-pad">
        <div class="pls-joy"></div>
      </div>
      <div class="tel-msg" hidden></div>
    </div>
    <style>
      .pls { position:absolute; inset:0; display:flex; flex-direction:column; }
      .pls-testa { display:flex; justify-content:space-between; padding:10px 16px 0; font-size:20px; font-weight:700; }
      .pls-stato { flex:none; padding:8px 12px 12px; text-align:center; font-size:22px; font-weight:700; min-height:62px; display:flex; align-items:center; justify-content:center; transition:color .2s, transform .2s; }
      .pls-stato.male { color:#ff8fb3; transform:scale(1.06); }
      .pls-stato.bene { color:var(--verde); }
      .pls-pad { flex:1; display:flex; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
      .pls-joy { flex:1; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
    </style>`;
  const stato = el.querySelector('.pls-stato');
  const msg = el.querySelector('.tel-msg');
  const tCoralli = el.querySelector('.pls-coralli');
  const tBolle = el.querySelector('.pls-bolle');
  const bolle = (n) => (tBolle.textContent = n > 0 ? '🫧'.repeat(n) : '—');
  const tTempo = el.querySelector('.pls-tempo');
  const zona = el.querySelector('.pls-joy');
  zona.style.setProperty('--c', api.io.colore);
  const joy = api.widgets.joystick(zona, (x, y) => api.invia({ j: [x, y] }), { testo: 'Nuota qui (8 direzioni)', otto: true });
  const tempo = orologio();
  let v = s || {};
  let avvisoFino = 0;

  function base() {
    if (v.arrivato) return '🏁 Arrivato! Fai il tifo 🎉';
    const polpi = v.polpi || [];
    return polpi.length ? `🐟 Scappa da ${polpi.join(' e ')}! ➡️🏁` : '🐟 Nuota verso destra ➡️🏁';
  }
  function avviso(testo, classe, durata = 1.2) {
    stato.textContent = testo;
    stato.className = `pls-stato ${classe || ''}`;
    avvisoFino = performance.now() + durata * 1000;
  }

  let raf = requestAnimationFrame(function f() {
    const now = performance.now();
    if (avvisoFino && now > avvisoFino) {
      avvisoFino = 0;
      stato.textContent = base();
      stato.className = 'pls-stato';
    }
    tTempo.textContent = `⏱ ${Math.ceil(tempo.resta())}`;
    raf = requestAnimationFrame(f);
  });

  function aggiorna(nv) {
    if (!nv) return;
    v = nv;
    tempo.imposta(v.resta ?? DURATA);
    tCoralli.textContent = `🪸 ${v.coralli || 0}`;
    bolle(v.bolle ?? 2);
    const coralliTesto = v.coralli ? `Hai preso ${v.coralli} ${v.coralli === 1 ? 'corallo' : 'coralli'} 🪸<br>` : '';
    if (v.finito || v.arrivato || v.catturato) {
      msg.hidden = false;
      msg.innerHTML = v.arrivato
        ? `<div class="emoji-grande">🏁</div><h1>Arrivato!</h1><p>${coralliTesto}Guarda lo schermo e fai il tifo!</p>`
        : v.catturato
          ? `<div class="emoji-grande">🐙</div><h1>Catturato!</h1><p>Il Polpo ti ha preso.<br>${coralliTesto}Fai il tifo per gli altri pesci!</p>`
          : '<div class="emoji-grande">⏱</div><h1>Tempo scaduto!</h1><p>Guarda lo schermo 👀</p>';
    } else msg.hidden = true;
    if (!avvisoFino) stato.textContent = base();
  }
  aggiorna(v);

  return {
    aggiorna,
    messaggio(d) {
      if (!d || !d.ev) return;
      switch (d.ev) {
        case 'presa':
          if (d.bolle != null) bolle(d.bolle);
          avviso(d.bolle === 1 ? '🐙 Preso! Ti resta UNA bolla!' : '🐙 Preso dal tentacolo! Aspetta…', 'male', d.dur || 1.8);
          api.vibra([80, 40, 80]);
          break;
        case 'catturato':
          api.vibra([300, 100, 300]);
          break;
        case 'corallo':
          tCoralli.textContent = `🪸 ${d.n}`;
          avviso(`🪸 +1 punto! (${d.n})`, 'bene', 1);
          api.vibra(30);
          break;
        case 'arrivato':
          api.vibra([60, 60, 60, 60, 200]);
          break;
      }
    },
    smonta() {
      cancelAnimationFrame(raf);
      joy.distruggi();
    },
  };
}

// ---------------------------------------------------------------------------
// Polpo

function montaPolpo(el, api, s) {
  el.innerHTML = `
    <div class="plp">
      <div class="plp-testa">
        <span class="plp-ruolo">🐙 Polpo</span>
        <span class="plp-tempo">⏱ ${DURATA}</span>
      </div>
      <div class="plp-mappa"></div>
      <div class="plp-lato">
        <div class="plp-hint">Guarda la TV 📺 Mira sulla mappa e premi TENTACOLO</div>
        <div class="plp-btn"></div>
      </div>
      <div class="tel-msg" hidden></div>
    </div>
    <style>
      .plp { position:absolute; inset:0; display:flex; flex-direction:column; gap:8px; padding:10px 12px calc(14px + env(safe-area-inset-bottom)); }
      .plp-testa { display:flex; align-items:center; justify-content:space-between; font-size:20px; font-weight:700; }
      .plp-mappa { flex:1.25; min-height:0; width:100%; border-radius:18px; overflow:hidden; border:3px solid rgba(255,255,255,0.35); touch-action:none; position:relative; }
      .plp-lato { flex:1; min-height:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
      .plp-hint { text-align:center; font-size:15px; font-weight:600; min-height:20px; }
      .plp-btn { flex:1; min-height:0; width:100%; display:flex; align-items:center; justify-content:center; }
      .plp-btn .pad-btn { width:min(100%, 240px); height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:22px; line-height:1.15; position:relative; overflow:hidden; }
      .plp-btn .pad-btn .cd { position:absolute; inset:0; background:rgba(20,10,45,0.68); transform-origin:bottom; transform:scaleY(0); }
      .plp-btn .pad-btn.no { filter:grayscale(0.75) brightness(0.65); }
      @media (orientation: landscape) {
        .plp { display:grid; grid-template-columns: 1.7fr 1fr; grid-template-rows: auto 1fr; }
        .plp-testa { grid-column: 1 / 3; }
        .plp-mappa { grid-row: 2; width:auto; height:100%; }
        .plp-lato { grid-row: 2; }
      }
    </style>`;
  const tRuolo = el.querySelector('.plp-ruolo');
  const tTempo = el.querySelector('.plp-tempo');
  const hint = el.querySelector('.plp-hint');
  const zona = el.querySelector('.plp-mappa');
  const msg = el.querySelector('.tel-msg');
  const tempo = orologio();
  let v = s || {};
  let ricevuto = performance.now();
  let dito = null;
  let mira = (v.mira || [0.5, 0.5]).slice();
  let ultimoInvio = 0;
  let pend = false;

  const cdResta = () => Math.max(0, (v.cd || 0) - (performance.now() - ricevuto) / 1000);
  const btn = api.widgets.pulsante(el.querySelector('.plp-btn'), {
    testo: `<span style="font-size:46px">${TENTACOLO.emoji}</span><br>TENTACOLO<div class="cd"></div>`,
    colore: '#ff4d8d',
    onPremi: () => {
      if (v.finito) return;
      if (cdResta() > 0) {
        api.vibra(15);
        hint.textContent = 'Si sta ricaricando…';
        return;
      }
      api.invia({ t: 1, a: mira });
      api.vibra(25);
      hint.textContent = 'Guarda la TV 📺 Mira sulla mappa e premi TENTACOLO';
    },
  });
  const cdEl = btn.querySelector('.cd');

  // Mappa-mirino
  const cv = api.widgets.canvasPieno(zona, () => disegna());
  function puntoMappa(e) {
    const [x, y] = cv.punto(e);
    return [clamp(x / cv.w, 0, 1), clamp(y / cv.h, 0, 1)];
  }
  function mandaMira(forza) {
    const now = performance.now();
    if (!forza && now - ultimoInvio < 40) {
      pend = true;
      return;
    }
    ultimoInvio = now;
    pend = false;
    api.invia({ m: mira });
  }
  zona.addEventListener('pointerdown', (e) => {
    if (dito !== null) return;
    dito = e.pointerId;
    try {
      zona.setPointerCapture(e.pointerId);
    } catch {}
    mira = puntoMappa(e);
    mandaMira(true);
  });
  zona.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dito) return;
    mira = puntoMappa(e);
    mandaMira(false);
  });
  const su = (e) => {
    if (e.pointerId !== dito) return;
    dito = null;
    mira = puntoMappa(e);
    mandaMira(true);
  };
  zona.addEventListener('pointerup', su);
  zona.addEventListener('pointercancel', su);

  function disegna() {
    const { g, w, h } = cv;
    const m = v.mappa;
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2a8fd6');
    grd.addColorStop(1, '#0d3f7a');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    if (m) {
      // corsie: fuori dalle corsie c'è roccia
      g.fillStyle = '#5b4b6b';
      let prima = 0;
      for (const [a, b] of m.corsie) {
        if (a > prima) g.fillRect(0, prima * h, w, (a - prima) * h);
        prima = b;
      }
      if (prima < 1) g.fillRect(0, prima * h, w, (1 - prima) * h);
      for (const c of m.correnti) {
        g.fillStyle = c[4] < 0 ? 'rgba(255,120,120,0.2)' : 'rgba(200,240,255,0.2)';
        g.fillRect(c[0] * w, c[1] * h, (c[2] - c[0]) * w, (c[3] - c[1]) * h);
      }
      g.strokeStyle = 'rgba(255,255,255,0.6)';
      g.lineWidth = 2;
      g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(m.partenza * w, 0);
      g.lineTo(m.partenza * w, h);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#fff';
      g.fillRect(m.traguardo * w - 2, 0, 4, h);
      g.fillStyle = '#6f5c82';
      const kx = w / (MAPPA.x1 - MAPPA.x0);
      const ky = h / (MAPPA.y1 - MAPPA.y0);
      for (const [u, vv, r] of m.scogli) {
        g.beginPath();
        g.ellipse(u * w, vv * h, r * kx, r * ky, 0, 0, TAU);
        g.fill();
      }
    }
    // mirino
    const x = mira[0] * w;
    const y = mira[1] * h;
    g.strokeStyle = cdResta() <= 0 ? '#fff' : 'rgba(255,255,255,0.65)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 14, 0, TAU);
    g.moveTo(x - 22, y);
    g.lineTo(x - 8, y);
    g.moveTo(x + 8, y);
    g.lineTo(x + 22, y);
    g.moveTo(x, y - 22);
    g.lineTo(x, y - 8);
    g.moveTo(x, y + 8);
    g.lineTo(x, y + 22);
    g.stroke();
    if (dito === null) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.font = '600 14px sans-serif';
      g.textAlign = 'center';
      g.fillText('i pesci sono sulla TV 📺', w / 2, h - 10);
    }
  }

  let raf = requestAnimationFrame(function f() {
    const r = cdResta();
    const max = v.cdMax || TENTACOLO.cd;
    btn.classList.toggle('no', r > 0);
    cdEl.style.transform = `scaleY(${max ? clamp(r / max, 0, 1) : 0})`;
    tTempo.textContent = `⏱ ${Math.ceil(tempo.resta())}`;
    if (pend) mandaMira(false);
    disegna();
    raf = requestAnimationFrame(f);
  });

  function aggiorna(nv) {
    if (!nv) return;
    v = nv;
    ricevuto = performance.now();
    tempo.imposta(v.resta ?? DURATA);
    tRuolo.textContent = v.compagno ? `🐙 con ${v.compagno}` : '🐙 Polpo';
    if (dito === null && v.mira) mira = v.mira.slice();
    if (v.finito) {
      msg.hidden = false;
      msg.innerHTML = '<div class="emoji-grande">🐙</div><h1>Fine!</h1><p>Guarda lo schermo 👀</p>';
    } else msg.hidden = true;
  }
  aggiorna(v);

  return {
    aggiorna,
    smonta() {
      cancelAnimationFrame(raf);
      cv.distruggi();
    },
  };
}
