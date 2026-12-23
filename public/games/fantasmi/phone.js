// 👻 Raggi X sul telefono: Scanner Privato a Raggi X.
// Fuori dalla lente vedi solo la piantina fissa del salone (nessun tremolio: guarda la TV!).
// Dentro il cerchio verde fluorescente della lente sveli in segreto fantasmi, Re d'Oro e trappole!
// Si adatta sia in verticale sia in orizzontale (come Il Polpo).

import { clamp, TAU } from '../../shared/util.js';
import { DURATA, R_LENTE, R_CATTURA, CD_SPARO, T_CORTOCIRCUITO, MOBILI } from './regole.js';

export default {
  id: 'fantasmi',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="fnx">
        <div class="fnx-testa">
          <span class="fnx-titolo">👻 Raggi X</span>
          <span class="fnx-tempo">⏱ ${DURATA}</span>
          <span class="fnx-punti">⭐ 0</span>
        </div>
        <div class="fnx-mappa-wrap">
          <div class="fnx-mappa"></div>
        </div>
        <div class="fnx-lato">
          <div class="fnx-hint">Guarda i mobili che tremano sulla TV!</div>
          <div class="fnx-btn"></div>
        </div>
        <div class="tel-msg" hidden></div>
      </div>
      <style>
        .fnx { position:absolute; inset:0; display:flex; flex-direction:column; gap:8px; padding:10px 12px calc(14px + env(safe-area-inset-bottom)); transition:box-shadow .15s; }
        .fnx.corto { box-shadow:inset 0 0 0 6px #ef4444, inset 0 0 60px rgba(239,68,68,0.55); }
        .fnx.mezzanotte { box-shadow:inset 0 0 0 4px #10b981, inset 0 0 36px rgba(16,185,129,0.28); }
        .fnx-testa { display:flex; align-items:center; justify-content:space-between; font-size:19px; font-weight:700; flex:none; }
        .fnx-mappa-wrap { flex:1.15; min-height:0; display:flex; align-items:center; justify-content:center; width:100%; }
        .fnx-mappa { width:min(100%, calc(46vh * 16 / 9)); max-height:100%; aspect-ratio:16 / 9; border-radius:16px; overflow:hidden; border:3px solid rgba(52,211,153,0.45); touch-action:none; position:relative; background:#090d1a; box-shadow:0 6px 24px rgba(0,0,0,0.5); }
        .fnx-lato { flex:1; min-height:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
        .fnx-hint { text-align:center; font-size:15px; font-weight:700; min-height:22px; color:#d1fae5; transition:color .2s, transform .2s; }
        .fnx-hint.bene { color:#6ee7b7; transform:scale(1.06); }
        .fnx-hint.oro { color:#fde047; transform:scale(1.08); }
        .fnx-hint.male { color:#fca5a5; transform:scale(1.06); }
        .fnx-btn { flex:1; min-height:0; width:100%; display:flex; align-items:center; justify-content:center; }
        .fnx-btn .pad-btn { width:min(100%, 220px); height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:21px; line-height:1.15; position:relative; overflow:hidden; }
        .fnx-btn .pad-btn .cd { position:absolute; inset:0; background:rgba(10,15,30,0.72); transform-origin:bottom; transform:scaleY(0); }
        .fnx-btn .pad-btn .bl { position:absolute; inset:0; display:none; align-items:center; justify-content:center; flex-direction:column; background:rgba(153,27,27,0.88); font-size:17px; font-weight:800; color:#fef2f2; }
        .fnx-btn .pad-btn.bloccato .bl { display:flex; }
        .fnx-btn .pad-btn.no { filter:grayscale(0.6) brightness(0.75); }
        @media (orientation: landscape) {
          .fnx { display:grid; grid-template-columns: 1.7fr 1fr; grid-template-rows: auto 1fr; gap:10px; }
          .fnx-testa { grid-column: 1 / 3; }
          .fnx-mappa-wrap { grid-row: 2; height:100%; }
          .fnx-mappa { width:min(100%, calc(78vh * 16 / 9)); }
          .fnx-lato { grid-row: 2; }
          .fnx-btn .pad-btn { width:min(100%, 190px); }
        }
      </style>`;

    const radice = el.querySelector('.fnx');
    const tTempo = el.querySelector('.fnx-tempo');
    const tPunti = el.querySelector('.fnx-punti');
    const hint = el.querySelector('.fnx-hint');
    const zona = el.querySelector('.fnx-mappa');
    const msg = el.querySelector('.tel-msg');

    let v = s || {};
    let mobili = v.mobili || MOBILI;
    let rLente = v.rLente || R_LENTE;
    let rCattura = v.rCattura || R_CATTURA;
    let lente = v.lente ? v.lente.slice() : [0.5, 0.5];
    let visibili = []; // solo le entità dentro la lente, mandate dall'host!
    let punti = v.punti || 0;
    let resta = v.resta ?? DURATA;
    let tResta = performance.now();
    let cdFine = 0;
    let bloccoFine = 0;
    let avvisoFino = 0;
    let mezzanotte = !!v.mezzanotte;
    let flashColore = null;
    let flashFino = 0;

    let dito = null;
    let ultimoInvio = 0;
    let pend = false;

    const hintBase = () => (mezzanotte ? '🔔 MEZZANOTTE! Scansiona in fretta!' : 'Guarda i mobili che tremano sulla TV!');
    function avviso(testo, classe, durata = 1.2) {
      hint.textContent = testo;
      hint.className = `fnx-hint ${classe || ''}`;
      avvisoFino = performance.now() + durata * 1000;
    }

    const btn = api.widgets.pulsante(el.querySelector('.fnx-btn'), {
      testo: '<span style="font-size:46px">⚡</span><br>CATTURA!<div class="cd"></div><div class="bl"><span style="font-size:34px">💥</span>FRITTO!</div>',
      colore: '#10b981',
      onPremi: () => {
        if (v.finito) return;
        const now = performance.now();
        if (now < bloccoFine) {
          api.vibra([60, 30, 60]);
          avviso('⚡ Scanner in cortocircuito!', 'male', 0.9);
          return;
        }
        if (now < cdFine) {
          api.vibra(15);
          avviso('Raggio in ricarica…', '', 0.7);
          return;
        }
        api.invia({ c: 1, a: [lente[0], lente[1]] });
        api.vibra(25);
        // Ottimistica leggera (l'host conferma subito).
        cdFine = now + (v.cdMax || CD_SPARO) * 1000;
      },
    });
    const cdEl = btn.querySelector('.cd');

    // Mappa touch con lente mobile (la lente resta dove la lasci!)
    const cv = api.widgets.canvasPieno(zona, () => disegna(performance.now()));
    function puntoMappa(e) {
      const [x, y] = cv.punto(e);
      return [clamp(x / cv.w, 0, 1), clamp(y / cv.h, 0, 1)];
    }
    function mandaLente(forza) {
      const now = performance.now();
      if (!forza && now - ultimoInvio < 45) {
        pend = true;
        return;
      }
      ultimoInvio = now;
      pend = false;
      api.invia({ m: [Math.round(lente[0] * 1000) / 1000, Math.round(lente[1] * 1000) / 1000] });
    }

    zona.addEventListener('pointerdown', (e) => {
      if (dito !== null) return;
      dito = e.pointerId;
      try {
        zona.setPointerCapture(e.pointerId);
      } catch {}
      lente = puntoMappa(e);
      mandaLente(true);
    });
    zona.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dito) return;
      lente = puntoMappa(e);
      mandaLente(false);
    });
    const rilascia = (e) => {
      if (e.pointerId !== dito) return;
      dito = null;
      lente = puntoMappa(e);
      mandaLente(true);
    };
    zona.addEventListener('pointerup', rilascia);
    zona.addEventListener('pointercancel', rilascia);

    // -----------------------------------------------------------------------
    // Rendering piantina + lente circolare a raggi X

    function disegna(now) {
      const { g, w, h } = cv;
      if (w < 4 || h < 4) return;
      const t = now / 1000;
      const bloccato = now < bloccoFine;

      // 1. Sfondo piantina scura (fuori dalla lente NON ci sono fantasmi né tremolii!)
      g.fillStyle = '#0c1222';
      g.fillRect(0, 0, w, h);

      // Griglia sottile da planimetria
      g.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      g.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        g.beginPath();
        g.moveTo((w * i) / 8, 0);
        g.lineTo((w * i) / 8, h);
        g.stroke();
      }
      for (let i = 1; i < 5; i++) {
        g.beginPath();
        g.moveTo(0, (h * i) / 5);
        g.lineTo(w, (h * i) / 5);
        g.stroke();
      }

      // Tappeto centrale stilizzato (riferimento visivo immediato rispetto alla TV!)
      g.fillStyle = 'rgba(120, 24, 52, 0.34)';
      g.strokeStyle = 'rgba(212, 175, 55, 0.25)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(w * 0.24, h * 0.26, w * 0.52, h * 0.50, 6);
      g.fill();
      g.stroke();

      // Sagome fisse dei 12 arredi (zero tremolii sul telefono!)
      disegnaMobiliMappa(g, w, h, false);

      // 2. Cerchio della Lente a Raggi X
      const lx = lente[0] * w;
      const ly = lente[1] * h;
      const rPx = rLente * w;
      const rCapPx = rCattura * w;

      g.save();
      g.beginPath();
      g.arc(lx, ly, rPx, 0, TAU);
      g.clip();

      if (bloccato) {
        // Statica elettrica da cortocircuito!
        g.fillStyle = '#1f0b12';
        g.fillRect(lx - rPx, ly - rPx, rPx * 2, rPx * 2);
        for (let i = 0; i < 24; i++) {
          const sy = ly - rPx + ((i * 11 + t * 240) % (rPx * 2));
          const sx = lx - rPx + Math.sin(t * 47 + i * 3.1) * 20;
          g.fillStyle = i % 3 === 0 ? 'rgba(248,113,113,0.75)' : 'rgba(255,255,255,0.32)';
          g.fillRect(sx, sy, rPx * 1.9, 2 + (i % 3));
        }
        g.fillStyle = '#fecaca';
        g.font = '800 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('⚡ CORTO!', lx, ly);
      } else {
        // Visore notturno verde fluorescente a raggi X
        const grd = g.createRadialGradient(lx, ly, rPx * 0.1, lx, ly, rPx);
        grd.addColorStop(0, '#0f5c37');
        grd.addColorStop(0.8, '#063d24');
        grd.addColorStop(1, '#022315');
        g.fillStyle = grd;
        g.fillRect(lx - rPx, ly - rPx, rPx * 2, rPx * 2);

        // Mobili illuminati in verde dentro i raggi X
        disegnaMobiliMappa(g, w, h, true);

        // Scanline orizzontali CRT
        g.fillStyle = 'rgba(110, 231, 183, 0.08)';
        for (let sy = ly - rPx; sy < ly + rPx; sy += 5) {
          g.fillRect(lx - rPx, sy, rPx * 2, 1.5);
        }

        // Fascio radar rotante
        const aSweep = t * 2.8;
        g.fillStyle = 'rgba(52, 211, 153, 0.16)';
        g.beginPath();
        g.moveTo(lx, ly);
        g.arc(lx, ly, rPx, aSweep, aSweep + 0.55);
        g.closePath();
        g.fill();

        // Anello tratteggiato del raggio di cattura
        g.strokeStyle = 'rgba(167, 243, 208, 0.45)';
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.arc(lx, ly, rCapPx, 0, TAU);
        g.stroke();
        g.setLineDash([]);

        // Entità svelate SOLO dentro questa lente (clippate al bordo!)
        for (const [ex, ey, tipo, eid] of visibili) {
          disegnaEntitaLente(g, ex * w, ey * h, tipo, eid, t);
        }

        // Reticolo centrale discreto
        g.strokeStyle = 'rgba(167, 243, 208, 0.65)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(lx - 8, ly);
        g.lineTo(lx - 3, ly);
        g.moveTo(lx + 3, ly);
        g.lineTo(lx + 8, ly);
        g.moveTo(lx, ly - 8);
        g.lineTo(lx, ly - 3);
        g.moveTo(lx, ly + 3);
        g.lineTo(lx, ly + 8);
        g.stroke();
      }
      g.restore();

      // Flash esito cattura sul cerchio della lente
      if (flashColore && now < flashFino) {
        g.save();
        g.globalAlpha = clamp((flashFino - now) / 280, 0, 1) * 0.5;
        g.fillStyle = flashColore;
        g.beginPath();
        g.arc(lx, ly, rPx, 0, TAU);
        g.fill();
        g.restore();
      }

      // Bordo luminoso esterno della lente
      g.save();
      const rimCol = bloccato ? '#ef4444' : '#34d399';
      g.strokeStyle = rimCol;
      g.lineWidth = 3.5;
      g.shadowColor = rimCol;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(lx, ly, rPx, 0, TAU);
      g.stroke();
      g.restore();

      // Indicazione rapida fuori dalla lente quando non hai ancora toccato
      if (dito === null && !v.finito) {
        g.fillStyle = 'rgba(209, 250, 229, 0.55)';
        g.font = '600 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('Trascina qui la lente verde', w / 2, h - 8);
      }
    }

    function disegnaMobiliMappa(g, w, h, xray) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const m of mobili) {
        const px = m.x * w;
        const py = m.y * h;
        const mw = m.w * w;
        const mh = m.h * h;
        g.fillStyle = xray ? 'rgba(52, 211, 153, 0.14)' : 'rgba(71, 85, 105, 0.42)';
        g.strokeStyle = xray ? 'rgba(110, 231, 183, 0.48)' : 'rgba(148, 163, 184, 0.35)';
        g.lineWidth = 1.5;
        g.beginPath();
        if (m.id === 'tavolo' || m.id === 'tavolino' || m.id === 'lampadario') {
          g.ellipse(px, py, mw * 0.48, mh * 0.46, 0, 0, TAU);
        } else {
          g.roundRect(px - mw * 0.48, py - mh * 0.46, mw * 0.96, mh * 0.92, 4);
        }
        g.fill();
        g.stroke();

        // Micro etichetta o icona per orientarsi istantaneamente TV ↔ telefono
        g.fillStyle = xray ? 'rgba(167, 243, 208, 0.6)' : 'rgba(203, 213, 225, 0.5)';
        g.font = `700 ${Math.max(7, Math.min(10, Math.round(w * 0.022)))}px system-ui, sans-serif`;
        g.fillText(nomeCorto(m.id), px, py);
      }
    }

    function disegnaEntitaLente(g, x, y, tipo, eid, t) {
      const bob = Math.sin(t * 7 + eid * 1.7) * 2.5;
      g.save();
      g.translate(x, y + bob);
      const r = Math.max(10, cv.w * 0.036);

      if (tipo === 'fantasma') {
        g.fillStyle = '#67e8f9';
        g.strokeStyle = '#0e7490';
        g.lineWidth = 2;
        g.shadowColor = '#22d3ee';
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(0, -r * 0.2, r * 0.85, Math.PI, 0, false);
        g.lineTo(r * 0.85, r * 0.78);
        g.lineTo(r * 0.35, r * 0.45);
        g.lineTo(0, r * 0.82);
        g.lineTo(-r * 0.35, r * 0.45);
        g.lineTo(-r * 0.85, r * 0.78);
        g.closePath();
        g.fill();
        g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.arc(-r * 0.28, -r * 0.22, r * 0.16, 0, TAU);
        g.arc(r * 0.28, -r * 0.22, r * 0.16, 0, TAU);
        g.fill();
        g.fillStyle = '#fb7185';
        g.beginPath();
        g.arc(0, r * 0.18, r * 0.18, 0, Math.PI, false);
        g.fill();
      } else if (tipo === 're') {
        g.fillStyle = '#fde047';
        g.strokeStyle = '#b45309';
        g.lineWidth = 2;
        g.shadowColor = '#facc15';
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(0, -r * 0.2, r * 0.95, Math.PI, 0, false);
        g.lineTo(r * 0.95, r * 0.85);
        g.lineTo(r * 0.4, r * 0.5);
        g.lineTo(0, r * 0.9);
        g.lineTo(-r * 0.4, r * 0.5);
        g.lineTo(-r * 0.95, r * 0.85);
        g.closePath();
        g.fill();
        g.stroke();
        g.shadowBlur = 0;
        // Coroncina d'oro
        g.fillStyle = '#f59e0b';
        g.beginPath();
        g.moveTo(-r * 0.55, -r * 0.95);
        g.lineTo(-r * 0.4, -r * 1.48);
        g.lineTo(-r * 0.1, -r * 1.12);
        g.lineTo(0, -r * 1.6);
        g.lineTo(r * 0.1, -r * 1.12);
        g.lineTo(r * 0.4, -r * 1.48);
        g.lineTo(r * 0.55, -r * 0.95);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#451a03';
        g.beginPath();
        g.arc(-r * 0.3, -r * 0.2, r * 0.16, 0, TAU);
        g.arc(r * 0.3, -r * 0.2, r * 0.16, 0, TAU);
        g.fill();
      } else {
        // Poltergeist trappola (rosso/viola con dinamite e anello pericolo!)
        const pulse = 1 + Math.sin(t * 16) * 0.15;
        g.strokeStyle = 'rgba(248,113,113,0.9)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, r * 1.25 * pulse, 0, TAU);
        g.stroke();
        g.fillStyle = '#7e22ce';
        g.beginPath();
        g.moveTo(-r * 0.5, -r * 0.5);
        g.lineTo(-r * 0.95, -r * 1.25);
        g.lineTo(-r * 0.15, -r * 0.78);
        g.moveTo(r * 0.5, -r * 0.5);
        g.lineTo(r * 0.95, -r * 1.25);
        g.lineTo(r * 0.15, -r * 0.78);
        g.fill();
        g.fillStyle = '#ef4444';
        g.strokeStyle = '#450a0a';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, r * 0.85, 0, TAU);
        g.fill();
        g.stroke();
        g.fillStyle = '#fde047';
        g.font = `900 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('💣', 0, 1);
      }
      g.restore();
    }

    // -----------------------------------------------------------------------
    // Ciclo di aggiornamento

    let raf = requestAnimationFrame(function f(now) {
      const bloccato = now < bloccoFine;
      const cdMax = v.cdMax || CD_SPARO;
      const cdResta = Math.max(0, (cdFine - now) / 1000);
      btn.classList.toggle('bloccato', bloccato);
      btn.classList.toggle('no', !bloccato && cdResta > 0);
      cdEl.style.transform = `scaleY(${clamp(cdResta / cdMax, 0, 1)})`;
      radice.classList.toggle('corto', bloccato);
      radice.classList.toggle('mezzanotte', mezzanotte && !bloccato);

      if (avvisoFino && now > avvisoFino) {
        avvisoFino = 0;
        hint.textContent = hintBase();
        hint.className = 'fnx-hint';
      }
      const r = v.finito ? 0 : Math.max(0, resta - (now - tResta) / 1000);
      tTempo.textContent = `⏱ ${Math.ceil(r)}`;
      if (pend) mandaLente(false);
      disegna(now);
      raf = requestAnimationFrame(f);
    });

    function aggiorna(nv) {
      if (!nv) return;
      v = nv;
      if (v.mobili) mobili = v.mobili;
      if (v.rLente) rLente = v.rLente;
      if (v.rCattura) rCattura = v.rCattura;
      if (dito === null && v.lente) lente = v.lente.slice();
      if (v.punti != null) {
        punti = v.punti;
        tPunti.textContent = `⭐ ${punti}`;
      }
      if (v.resta != null) {
        resta = v.resta;
        tResta = performance.now();
      }
      const now = performance.now();
      if (v.cd > 0) cdFine = Math.max(cdFine, now + v.cd * 1000);
      if (v.blocco > 0) bloccoFine = Math.max(bloccoFine, now + v.blocco * 1000);
      if (v.mezzanotte) mezzanotte = true;
      if (v.finito) {
        msg.hidden = false;
        msg.innerHTML = `<div class="emoji-grande">👻</div><h1>Fine!</h1><p>Hai totalizzato <b>${punti} pt</b>!<br>Guarda la classifica sulla TV 👀</p>`;
      } else {
        msg.hidden = true;
      }
    }
    aggiorna(v);

    return {
      aggiorna,
      messaggio(d) {
        if (!d) return;
        const now = performance.now();
        if (Array.isArray(d.l)) visibili = d.l;
        if (d.s != null) {
          resta = d.s;
          tResta = now;
        }
        if (d.pt != null) {
          punti = d.pt;
          tPunti.textContent = `⭐ ${punti}`;
        }
        if (d.cd != null) cdFine = now + d.cd * 1000;
        if (d.bl != null && d.bl > 0) bloccoFine = now + d.bl * 1000;
        if (d.mz) mezzanotte = true;

        if (d.ev === 'preso') {
          flashColore = d.re ? '#fde047' : '#34d399';
          flashFino = now + 280;
          avviso(d.re ? `👑 RE CATTURATO! +${d.dp}` : `👻 Preso! +${d.dp}`, d.re ? 'oro' : 'bene', 1.2);
          api.vibra(d.re ? [40, 30, 60, 30, 90] : 35);
        } else if (d.ev === 'trappola') {
          flashColore = '#ef4444';
          flashFino = now + 380;
          bloccoFine = now + (d.bl || T_CORTOCIRCUITO) * 1000;
          visibili = [];
          avviso(`💣 TRAPPOLA! ${d.dp} pt · scanner fritto!`, 'male', d.bl || T_CORTOCIRCUITO);
          api.vibra([140, 60, 140, 60, 180]);
        } else if (d.ev === 'vuoto') {
          flashColore = '#94a3b8';
          flashFino = now + 200;
          avviso('💨 A vuoto! Ricarica 1,3 s', '', 1.0);
          api.vibra(15);
        } else if (d.ev === 'mezzanotte') {
          mezzanotte = true;
          avviso('🔔 MEZZANOTTE! ORDA ECTOPLASMICA!', 'oro', 2.6);
          api.vibra([60, 40, 60, 40, 120]);
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        cv.distruggi();
      },
    };
  },
};

function nomeCorto(id) {
  switch (id) {
    case 'libreria':
      return 'Libri';
    case 'orologio':
      return 'Orol.';
    case 'quadro':
      return 'Quadro';
    case 'armatura':
      return 'Arm.';
    case 'pianoforte':
      return 'Piano';
    case 'lampadario':
      return 'Luce';
    case 'tavolo':
      return 'Tavolo';
    case 'divano':
      return 'Divano';
    case 'baule':
      return 'Baule';
    case 'poltrona':
      return 'Poltr.';
    case 'tavolino':
      return 'Tavol.';
    case 'armadio':
      return 'Armad.';
    default:
      return id;
  }
}
