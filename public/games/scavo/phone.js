// Scavo Faraonico sul telefono: maschera canvas 4:3 "Piccona e Spazzola".
// Predizione locale istantanea (zero latenza percepita sul dito) + conferma autorevole dall'host.

import { TAU, clamp } from '../../shared/util.js';
import { cattura, eventiFusi } from '../../phone/widgets.js';
import {
  COLS, RIGHE, TOT_CELLE,
  STRATO_PULITO, STRATO_SABBIA, STRATO_ROCCIA,
  SOGLIA_DINAMITE, T_BLOCCO_BOOM,
  indiceDaCoord, coordDaIndice, oggettoInCella, contaScoperte, generaLastra,
} from './regole.js';

export default {
  id: 'scavo',
  monta(el, api, statoIniziale) {
    el.innerHTML = `
      <div class="scv">
        <div class="scv-top">
          <div class="scv-info">
            <span class="scv-punti">🏺 <b class="scv-pt">0</b> pt</span>
            <span class="scv-lastra">Lastra #1</span>
          </div>
          <span class="scv-tempo"></span>
        </div>
        <div class="scv-legenda">⛏️ Tocca = Roccia · 🖌️ Strofina = Sabbia</div>
        <div class="scv-area">
          <div class="scv-cv"></div>
          <div class="scv-banner" hidden></div>
          <div class="scv-boom" hidden>
            <div class="scv-boom-emoji">💥</div>
            <div class="scv-boom-tit">BOOM! -2 pt</div>
            <div class="scv-boom-sub">Stordito per 1,5 s…</div>
          </div>
          <div class="scv-cambio" hidden></div>
        </div>
      </div>
      <style>
        .scv { position:absolute; inset:0; display:flex; flex-direction:column; background:#1c1208; color:#fef3c7; overflow:hidden; }
        .scv-top { flex:none; display:flex; justify-content:space-between; align-items:center; padding:8px 14px 2px; font-size:18px; font-weight:800; }
        .scv-info { display:flex; align-items:center; gap:10px; }
        .scv-pt { color:#fde047; font-size:22px; }
        .scv-lastra { font-size:14px; background:rgba(217,119,6,0.35); border:1.5px solid #f59e0b; padding:2px 8px; border-radius:99px; color:#fef08a; }
        .scv-tempo { font-size:18px; color:#fde68a; }
        .scv-legenda { flex:none; text-align:center; font-size:13px; font-weight:700; color:#fcd34d; opacity:.9; padding:2px 10px 6px; }
        .scv-area { position:relative; flex:1; min-height:0; padding:0 8px calc(8px + env(safe-area-inset-bottom)); display:flex; align-items:center; justify-content:center; touch-action:none; }
        .scv-cv { position:relative; width:100%; height:100%; touch-action:none; }
        .scv.allerta .scv-area { box-shadow:inset 0 0 0 5px #facc15; animation:scv-pulse .55s ease-in-out infinite alternate; }
        @keyframes scv-pulse { from { box-shadow:inset 0 0 0 4px rgba(250,204,21,0.55); } to { box-shadow:inset 0 0 0 8px rgba(239,68,68,0.9); } }
        .scv-banner {
          position:absolute; top:10px; left:50%; transform:translateX(-50%);
          background:rgba(28,18,8,0.92); border:2.5px solid #fde047; color:#fef08a;
          padding:6px 14px; border-radius:99px; font-size:16px; font-weight:800;
          white-space:nowrap; pointer-events:none; z-index:4; text-shadow:0 2px 4px #000;
        }
        .scv-banner.warn { border-color:#facc15; background:rgba(120,53,15,0.95); color:#fef08a; }
        .scv-banner.roccia { border-color:#94a3b8; background:rgba(30,41,59,0.92); color:#e2e8f0; }
        .scv-banner[hidden] { display:none; }
        .scv-boom {
          position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
          background:radial-gradient(circle, rgba(185,28,28,0.78), rgba(15,23,42,0.92));
          z-index:8; pointer-events:none; text-align:center;
        }
        .scv-boom[hidden] { display:none; }
        .scv-boom-emoji { font-size:68px; }
        .scv-boom-tit { font-size:34px; font-weight:900; color:#fecaca; }
        .scv-boom-sub { font-size:18px; color:#fde68a; margin-top:4px; }
        .scv-cambio {
          position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
          background:rgba(217,119,6,0.32); color:#fef08a; font-size:28px; font-weight:900;
          text-shadow:0 3px 8px #000; z-index:6; pointer-events:none;
        }
        .scv-cambio[hidden] { display:none; }
      </style>`;

    const root = el.querySelector('.scv');
    const ptEl = el.querySelector('.scv-pt');
    const lastraEl = el.querySelector('.scv-lastra');
    const tempoEl = el.querySelector('.scv-tempo');
    const zona = el.querySelector('.scv-cv');
    const bannerEl = el.querySelector('.scv-banner');
    const boomEl = el.querySelector('.scv-boom');
    const cambioEl = el.querySelector('.scv-cambio');

    let seme = 0;
    let indiceLastra = 0;
    let cameraFaraone = false;
    let lastra = null;
    let fase = 'attesa';
    let punti = 0;
    let resta = null;
    let bloccoFino = 0;
    let cambioFino = 0;
    let bannerFino = 0;
    let bannerClasse = '';
    let bannerTesto = '';
    let ultimoHintRoccia = 0;
    let allertaDin = false;

    // Particelle locali ed effetti sul canvas
    const particelle = [];
    const impatti = []; // { x, y, t }
    let codaSpazzola = new Set();

    // Stato del puntatore singolo
    let dito = null; // { id, x0, y0, t0, spazzola }

    const cv = api.widgets.canvasPieno(zona, () => disegna());

    // Calcola il rettangolo 4:3 centrato più grande possibile dentro il contenitore
    function geo() {
      const w = cv.w;
      const h = cv.h;
      const rapporto = COLS / RIGHE; // 4:3
      let bw = w;
      let bh = bw / rapporto;
      if (bh > h) {
        bh = h;
        bw = bh * rapporto;
      }
      const ox = (w - bw) / 2;
      const oy = (h - bh) / 2;
      return { ox, oy, bw, bh, cw: bw / COLS, ch: bh / RIGHE };
    }

    function caricaLastra(nuovoSeme, idx, cam) {
      seme = nuovoSeme;
      indiceLastra = idx;
      cameraFaraone = !!cam;
      lastra = generaLastra(seme, indiceLastra, cameraFaraone);
      codaSpazzola.clear();
      aggiornaAllerta();
      aggiornaHeader();
    }

    function mostraBanner(testo, ms = 1400, classe = '') {
      bannerTesto = testo;
      bannerClasse = classe;
      bannerFino = performance.now() + ms;
      bannerEl.textContent = testo;
      bannerEl.className = `scv-banner ${classe}`.trim();
      bannerEl.hidden = false;
    }

    function aggiornaHeader() {
      ptEl.textContent = punti;
      lastraEl.textContent = `Lastra #${indiceLastra + 1}${cameraFaraone ? ' 🌟' : ''}`;
      tempoEl.textContent = resta != null ? `⏱ ${resta}` : '';
    }

    function aggiornaAllerta() {
      if (!lastra) {
        allertaDin = false;
        root.classList.remove('allerta');
        return;
      }
      let pericolo = false;
      for (const obj of lastra.oggetti) {
        if (obj.tipo === 'dinamite' && !obj.esplosa) {
          const { scoperte } = contaScoperte(lastra, obj);
          if (scoperte >= 1 && scoperte < SOGLIA_DINAMITE) {
            pericolo = true;
            break;
          }
        }
      }
      const era = allertaDin;
      allertaDin = pericolo;
      root.classList.toggle('allerta', pericolo && fase === 'via');
      if (pericolo && !era && fase === 'via' && performance.now() >= bannerFino) {
        mostraBanner('⚠️ ATTENTO! Dinamite lì sotto!', 1400, 'warn');
      }
    }

    function applicaStato(d) {
      if (!d) return;
      if (d.fase) fase = d.fase;
      if (d.punti != null) punti = d.punti;
      if (d.resta != null) resta = d.resta;
      if (d.blocco > 0) bloccoFino = performance.now() + d.blocco * 1000;
      else if (d.blocco === 0) bloccoFino = 0;

      const nuovoSeme = d.seme != null ? d.seme : seme;
      const nuovaLastra = d.lastra != null ? d.lastra : indiceLastra;
      const nuovaCam = d.cameraFaraone != null ? !!d.cameraFaraone : cameraFaraone;

      if (nuovoSeme && (!lastra || nuovoSeme !== seme || nuovaLastra !== indiceLastra)) {
        caricaLastra(nuovoSeme, nuovaLastra, nuovaCam);
      } else {
        cameraFaraone = nuovaCam;
        if (Array.isArray(d.strato) && lastra && d.strato.length === TOT_CELLE) {
          // Merge conservativo: lo strato può solo scendere (2->1->0) sulla stessa lastra
          for (let i = 0; i < TOT_CELLE; i++) {
            lastra.strato[i] = Math.min(lastra.strato[i], d.strato[i]);
          }
        }
        if (Array.isArray(d.oggettiStato) && lastra) {
          for (let i = 0; i < Math.min(lastra.oggetti.length, d.oggettiStato.length); i++) {
            lastra.oggetti[i].estratto = !!d.oggettiStato[i][0];
            lastra.oggetti[i].esplosa = !!d.oggettiStato[i][1];
          }
        }
        aggiornaAllerta();
        aggiornaHeader();
      }
    }

    applicaStato(statoIniziale);

    // -------------------------------------------------------------------------
    // Particelle locali

    function spawnParticelle(px, py, n, colori, vel = 120) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = vel * (0.4 + Math.random() * 0.8);
        particelle.push({
          x: px,
          y: py,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 40,
          vita: 0.35 + Math.random() * 0.25,
          max: 0.6,
          r: 2.5 + Math.random() * 3.5,
          c: colori[i % colori.length],
        });
      }
    }

    // -------------------------------------------------------------------------
    // Input touch: Tap = Piccone, Drag = Spazzola

    function attivo() {
      const ora = performance.now();
      return fase === 'via' && lastra && ora >= bloccoFino && ora >= cambioFino;
    }

    function cellaDaPunto(px, py) {
      const { ox, oy, cw, ch } = geo();
      const cx = Math.floor((px - ox) / cw);
      const cy = Math.floor((py - oy) / ch);
      return [cx, cy, (px - ox) / cw, (py - oy) / ch];
    }

    function eseguiSpazzola(px, py) {
      const { ox, oy, cw, ch } = geo();
      const fx = (px - ox) / cw;
      const fy = (py - oy) / ch;
      if (fx < -0.5 || fx > COLS + 0.5 || fy < -0.5 || fy > RIGHE + 0.5) return;

      const raggio = 0.65;
      const cMin = Math.max(0, Math.floor(fx - raggio));
      const cMax = Math.min(COLS - 1, Math.floor(fx + raggio));
      const rMin = Math.max(0, Math.floor(fy - raggio));
      const rMax = Math.min(RIGHE - 1, Math.floor(fy + raggio));

      let toccataSabbia = false;
      let toccataRoccia = false;
      for (let cy = rMin; cy <= rMax; cy++) {
        for (let cx = cMin; cx <= cMax; cx++) {
          const d = Math.hypot(cx + 0.5 - fx, cy + 0.5 - fy);
          if (d > raggio + 0.35) continue;
          const idx = indiceDaCoord(cx, cy);
          if (idx < 0) continue;
          if (lastra.strato[idx] === STRATO_SABBIA) {
            lastra.strato[idx] = STRATO_PULITO;
            codaSpazzola.add(idx);
            toccataSabbia = true;
          } else if (lastra.strato[idx] === STRATO_ROCCIA) {
            toccataRoccia = true;
          }
        }
      }

      if (toccataSabbia) {
        spawnParticelle(px, py, 3, ['#facc15', '#eab308', '#fef08a'], 95);
        aggiornaAllerta();
      } else if (toccataRoccia && performance.now() - ultimoHintRoccia > 1100) {
        ultimoHintRoccia = performance.now();
        mostraBanner('🪨 Tocca per spaccare la roccia!', 950, 'roccia');
      }
    }

    function eseguiPicconata(px, py) {
      const [cx, cy] = cellaDaPunto(px, py);
      const centro = indiceDaCoord(cx, cy);
      if (centro < 0) return;

      const { ox, oy, cw, ch } = geo();
      const ix = ox + (cx + 0.5) * cw;
      const iy = oy + (cy + 0.5) * ch;
      const eraRoccia = lastra.strato[centro] === STRATO_ROCCIA;
      const eraSabbia = lastra.strato[centro] === STRATO_SABBIA;
      const objCentro = oggettoInCella(lastra, cx, cy);

      // Predizione locale immediata
      if (!(!eraRoccia && objCentro && objCentro.tipo === 'dinamite' && !objCentro.esplosa)) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ni = indiceDaCoord(cx + dx, cy + dy);
            if (ni >= 0 && lastra.strato[ni] === STRATO_ROCCIA) {
              lastra.strato[ni] = STRATO_SABBIA;
            }
          }
        }
        if (eraSabbia) lastra.strato[centro] = STRATO_PULITO;
        aggiornaAllerta();
      }

      impatti.push({ x: ix, y: iy, t: 0.25 });
      spawnParticelle(ix, iy, eraRoccia ? 10 : 5, eraRoccia ? ['#cbd5e1', '#64748b', '#94a3b8'] : ['#fde047', '#eab308'], 160);
      api.vibra(20);
      api.invia({ p: [cx, cy] });
    }

    zona.addEventListener('pointerdown', (e) => {
      if (dito || !attivo()) return;
      cattura(zona, e.pointerId);
      const [x, y] = cv.punto(e);
      dito = { id: e.pointerId, x0: x, y0: y, t0: performance.now(), spazzola: false };
    });

    zona.addEventListener('pointermove', (e) => {
      if (!dito || e.pointerId !== dito.id || !attivo()) return;
      for (const ev of eventiFusi(e)) {
        const [x, y] = cv.punto(ev);
        if (!dito.spazzola && Math.hypot(x - dito.x0, y - dito.y0) > 14) {
          dito.spazzola = true;
          eseguiSpazzola(dito.x0, dito.y0);
        }
        if (dito.spazzola) eseguiSpazzola(x, y);
      }
    });

    const rilascia = (e) => {
      if (!dito || e.pointerId !== dito.id) return;
      const d = dito;
      dito = null;
      if (!attivo()) return;
      if (!d.spazzola && performance.now() - d.t0 < 280) {
        const [x, y] = cv.punto(e);
        eseguiPicconata(x, y);
      }
    };
    zona.addEventListener('pointerup', rilascia);
    zona.addEventListener('pointercancel', rilascia);

    // Invio celle spazzolate ogni 50 ms
    const timerInvio = setInterval(() => {
      if (!codaSpazzola.size) return;
      const arr = Array.from(codaSpazzola);
      codaSpazzola.clear();
      if (attivo()) api.invia({ s: arr });
    }, 50);

    // -------------------------------------------------------------------------
    // Disegno canvas 4:3

    function disegnaOggetto(g, obj, ox, oy, cw, ch, tempoSec) {
      const rx = ox + obj.x * cw;
      const ry = oy + obj.y * ch;
      const rw = obj.w * cw;
      const rh = obj.h * ch;
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;
      const pad = Math.min(cw, ch) * 0.12;

      g.save();
      if (obj.estratto) g.globalAlpha = 0.28;

      if (obj.tipo === 'dinamite') {
        // Sfondo di pericolo rosso-giallo per riconoscimento istantaneo anche con 1–2 celle scoperte
        const pulse = obj.esplosa ? 0 : 0.12 * Math.sin(tempoSec * 14);
        g.fillStyle = obj.esplosa ? '#111827' : '#991b1b';
        g.beginPath();
        g.roundRect(rx + 2, ry + 2, rw - 4, rh - 4, 8);
        g.fill();

        if (!obj.esplosa) {
          // Strisce di pericolo gialle sugli angoli
          g.strokeStyle = '#facc15';
          g.lineWidth = Math.max(2, cw * 0.12);
          g.strokeRect(rx + pad, ry + pad, rw - pad * 2, rh - pad * 2);

          // Candelotti rossi
          const stickW = rw * 0.19;
          const stickH = rh * 0.56;
          for (const dx of [-stickW * 1.05, 0, stickW * 1.05]) {
            g.fillStyle = '#ef4444';
            g.strokeStyle = '#450a0a';
            g.lineWidth = 2;
            g.beginPath();
            g.roundRect(cx + dx - stickW / 2, cy - stickH / 2 + rh * 0.06, stickW, stickH, 4);
            g.fill();
            g.stroke();
          }
          // Fascia nera centrale
          g.fillStyle = '#1f2937';
          g.fillRect(cx - stickW * 1.65, cy - rh * 0.04, stickW * 3.3, rh * 0.16);

          // Scintilla animata sulla miccia
          g.fillStyle = '#fef08a';
          const sr = Math.min(cw, ch) * (0.28 + pulse);
          g.beginPath();
          g.arc(cx, ry + rh * 0.18, sr, 0, TAU);
          g.fill();
          g.fillStyle = '#f97316';
          g.beginPath();
          g.arc(cx, ry + rh * 0.18, sr * 0.55, 0, TAU);
          g.fill();
        } else {
          // Cratere annerito
          g.font = `${Math.round(Math.min(rw, rh) * 0.55)}px 'Segoe UI Emoji', sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('💥', cx, cy);
        }
      } else {
        // Alone prezioso distinto per ogni reperto
        const colBg = obj.tipo === 'scarabeo' ? '#065f46' : obj.tipo === 'maschera' ? '#1e3a8a' : '#7c2d12';
        const colBordo = obj.tipo === 'scarabeo' ? '#34d399' : obj.tipo === 'maschera' ? '#fde047' : '#fbbf24';
        g.fillStyle = colBg;
        g.strokeStyle = colBordo;
        g.lineWidth = Math.max(2, Math.min(cw, ch) * 0.1);
        g.beginPath();
        g.roundRect(rx + 2, ry + 2, rw - 4, rh - 4, 10);
        g.fill();
        g.stroke();

        // Cornice dorata interna visibile anche da un angolo scoperto
        g.strokeStyle = 'rgba(254,240,138,0.65)';
        g.lineWidth = 2;
        g.strokeRect(rx + pad, ry + pad, rw - pad * 2, rh - pad * 2);

        g.font = `${Math.round(Math.min(rw, rh) * 0.56)}px 'Segoe UI Emoji', sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(obj.emoji, cx, cy);

        // Etichetta valore discreta
        g.fillStyle = '#fde047';
        g.font = `900 ${Math.max(11, Math.round(Math.min(cw, ch) * 0.42))}px Fredoka, 'Segoe UI', sans-serif`;
        g.fillText(`+${obj.valore}`, rx + rw - cw * 0.55, ry + rh - ch * 0.35);
      }

      g.restore();
    }

    function disegna(dt = 0) {
      const { g, w, h } = cv;
      g.clearRect(0, 0, w, h);
      if (!lastra) return;

      const { ox, oy, bw, bh, cw, ch } = geo();
      const tempoSec = performance.now() / 1000;

      // Fondo in pietra geroglifica scura
      g.save();
      g.beginPath();
      g.roundRect(ox, oy, bw, bh, 12);
      g.clip();

      g.fillStyle = '#24170c';
      g.fillRect(ox, oy, bw, bh);

      // Griglia sottile di sfondo
      g.strokeStyle = 'rgba(254,243,199,0.06)';
      g.lineWidth = 1;
      for (let x = 1; x < COLS; x++) {
        g.beginPath();
        g.moveTo(ox + x * cw, oy);
        g.lineTo(ox + x * cw, oy + bh);
        g.stroke();
      }
      for (let y = 1; y < RIGHE; y++) {
        g.beginPath();
        g.moveTo(ox, oy + y * ch);
        g.lineTo(ox + bw, oy + y * ch);
        g.stroke();
      }

      // Oggetti sepolti sul fondo
      for (const obj of lastra.oggetti) {
        disegnaOggetto(g, obj, ox, oy, cw, ch, tempoSec);
      }

      // Strati di sabbia (1) e roccia (2)
      const strato = lastra.strato;
      for (let y = 0; y < RIGHE; y++) {
        for (let x = 0; x < COLS; x++) {
          const idx = y * COLS + x;
          const st = strato[idx];
          if (st === STRATO_PULITO) continue;
          const px = ox + x * cw;
          const py = oy + y * ch;

          if (st === STRATO_SABBIA) {
            const varCol = (x * 7 + y * 13) % 3;
            g.fillStyle = varCol === 0 ? '#eab308' : varCol === 1 ? '#ca8a04' : '#d97706';
            g.fillRect(px - 0.5, py - 0.5, cw + 1, ch + 1);
            // Granelli di sabbia
            g.fillStyle = 'rgba(254,249,195,0.35)';
            g.fillRect(px + cw * 0.22, py + ch * 0.3, Math.max(2, cw * 0.1), Math.max(2, ch * 0.1));
            g.fillStyle = 'rgba(120,53,15,0.28)';
            g.fillRect(px + cw * 0.65, py + ch * 0.68, Math.max(2, cw * 0.1), Math.max(2, ch * 0.1));
          } else {
            // Crosta di roccia grigia smussata con crepe
            g.fillStyle = '#475569';
            g.fillRect(px - 0.5, py - 0.5, cw + 1, ch + 1);
            g.fillStyle = '#64748b';
            g.fillRect(px + 1.5, py + 1.5, cw - 3, ch - 3);
            // Rilievo superiore
            g.fillStyle = 'rgba(226,232,240,0.22)';
            g.fillRect(px + 2, py + 2, cw - 4, Math.max(2, ch * 0.18));
            // Crepe scure
            g.strokeStyle = '#1e293b';
            g.lineWidth = Math.max(1.2, cw * 0.06);
            g.beginPath();
            if ((x + y) % 2 === 0) {
              g.moveTo(px + cw * 0.2, py + ch * 0.15);
              g.lineTo(px + cw * 0.55, py + ch * 0.55);
              g.lineTo(px + cw * 0.8, py + ch * 0.42);
            } else {
              g.moveTo(px + cw * 0.78, py + ch * 0.2);
              g.lineTo(px + cw * 0.42, py + ch * 0.58);
              g.lineTo(px + cw * 0.25, py + ch * 0.82);
            }
            g.stroke();
          }
        }
      }

      g.restore();

      // Cornice esterna della lastra
      g.strokeStyle = cameraFaraone ? '#fde047' : '#d97706';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(ox, oy, bw, bh, 12);
      g.stroke();

      // Stelle d'impatto delle picconate
      for (let i = impatti.length - 1; i >= 0; i--) {
        const im = impatti[i];
        im.t -= dt;
        if (im.t <= 0) {
          impatti.splice(i, 1);
          continue;
        }
        const k = im.t / 0.25;
        const r = (1 - k) * cw * 1.4 + cw * 0.35;
        g.save();
        g.translate(im.x, im.y);
        g.globalAlpha = k;
        g.strokeStyle = '#fff';
        g.lineWidth = 3;
        for (let s = 0; s < 6; s++) {
          const a = (s * TAU) / 6 + 0.3;
          g.beginPath();
          g.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          g.stroke();
        }
        g.restore();
      }

      // Particelle di sabbia/roccia
      for (let i = particelle.length - 1; i >= 0; i--) {
        const p = particelle[i];
        p.vita -= dt;
        if (p.vita <= 0) {
          particelle.splice(i, 1);
          continue;
        }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        g.globalAlpha = clamp(p.vita / p.max, 0, 1);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    let prima = performance.now();
    let raf = requestAnimationFrame(function loop(ora) {
      const dt = clamp((ora - prima) / 1000, 0, 0.05);
      prima = ora;
      const now = performance.now();
      boomEl.hidden = now >= bloccoFino;
      cambioEl.hidden = now >= cambioFino;
      if (bannerEl.hidden === false && now >= bannerFino) {
        if (allertaDin && fase === 'via') {
          bannerEl.textContent = '⚠️ ATTENTO! Dinamite lì sotto!';
          bannerEl.className = 'scv-banner warn';
        } else {
          bannerEl.hidden = true;
        }
      }
      disegna(dt);
      raf = requestAnimationFrame(loop);
    });

    return {
      aggiorna(nv) {
        applicaStato(nv);
      },
      messaggio(d) {
        if (!d) return;
        applicaStato(d);

        if (d.estratti && d.estratti.length) {
          const r = d.estratti[d.estratti.length - 1];
          api.vibra([25, 30, 50]);
          mostraBanner(`+${r.valore} ${r.emoji} ${r.nome}!`, 1350, '');
        }
        if (d.esplosioni && d.esplosioni.length) {
          bloccoFino = performance.now() + T_BLOCCO_BOOM * 1000;
          api.vibra([120, 40, 160]);
          mostraBanner('💥 BOOM! -2 pt', 1400, 'warn');
        }
        if (d.cambioLastra) {
          cambioFino = performance.now() + 450;
          cambioEl.textContent = d.scavoPulito ? '✨ Scavo Pulito! +1' : `Lastra #${indiceLastra + 1}!`;
          cambioEl.hidden = false;
        }
        if (d.cameraAnnuncio) {
          mostraBanner('🌟 CAMERA DEL FARAONE!', 1800, '');
          api.vibra([30, 30, 60]);
        }
      },
      smonta() {
        cancelAnimationFrame(raf);
        clearInterval(timerInvio);
        cv.distruggi();
      },
    };
  },
};
