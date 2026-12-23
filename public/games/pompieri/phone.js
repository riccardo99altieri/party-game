// Pompieri al Volo sul telefono: i due pollici sono i capi del telo elastico.
// La fisica gira qui (così le dita rispondono subito) e allo schermo si manda com'è messa.

import { clamp, shade } from '../../shared/util.js';
import { cattura } from '../../phone/widgets.js';
import {
  DURATA, MAX_RIMBALZI, ZONA_X, ZONA_Y0, ZONA_Y1, TELO_Y_MIN, TELO_Y_MAX,
  normalizzaTelo, nuovoMondo, passoMondo, latoBonusA,
} from './regole.js';
import * as disegno from './disegno.js';

const PASSO = 1 / 120;
const INVIO = 80; // ms
const arr = (v) => Math.round(v * 1000) / 1000;

export default {
  id: 'pompieri',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="pom">
        <div class="pom-top"><span class="pom-tempo"></span><b class="pom-stato"></b><span class="pom-punti"></span></div>
        <div class="pom-campo"></div>
      </div>
      <style>
        .pom { position:absolute; inset:0; display:flex; flex-direction:column; }
        .pom-top { flex:none; display:flex; gap:8px; align-items:center; padding:10px 14px; font-weight:700; font-size:20px; }
        .pom-tempo { min-width:62px; }
        .pom-stato { flex:1; text-align:center; color:var(--giallo); }
        .pom-punti { min-width:62px; text-align:right; font-size:25px; }
        .pom-campo { position:relative; flex:1; min-height:0; touch-action:none; overflow:hidden; }
      </style>`;
    const campo = el.querySelector('.pom-campo');
    const statoEl = el.querySelector('.pom-stato');
    const tempoEl = el.querySelector('.pom-tempo');
    const puntiEl = el.querySelector('.pom-punti');
    const cv = api.widgets.canvasPieno(campo, () => {});

    let v = s || {};
    let mondo = nuovoMondo(v.seme || 1);
    // chi rientra a partita iniziata ritrova i suoi punti
    mondo.punti = v.punti || 0;
    mondo.salvati = v.salvati || 0;
    mondo.serie = v.serie || 0;
    let tGioco = null; // orologio della partita, corretto dallo schermo
    let ultimaSync = 0;
    let ultimoInvio = 0;
    let prima = performance.now();
    let tAnim = 0;
    let presoUnaVolta = false;
    let flash = 0;
    let botta = { x: 0, t: 9 }; // ultimo rimbalzo: dove e da quanto
    let testi = [];
    let daMandare = [];
    const manici = [null, null]; // { id, x, y } in coordinate di campo

    const dalDito = (e) => {
      const [px, py] = cv.punto(e);
      return { x: clamp((px / cv.w) * 2 - 1, -1, 1), y: clamp(py / cv.h, 0, 1) };
    };
    const X = (x) => ((x + 1) / 2) * cv.w;
    const Y = (y) => y * cv.h;

    campo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = dalDito(e);
      let lato = p.x < 0 ? 0 : 1;
      if (manici[lato]) lato = 1 - lato; // il secondo dito prende il manico libero
      if (manici[lato]) return;
      cattura(campo, e.pointerId);
      manici[lato] = { id: e.pointerId, ...p };
      if (manici[0] && manici[1]) {
        presoUnaVolta = true;
        api.vibra(12);
      }
    });
    campo.addEventListener('pointermove', (e) => {
      const m = manici.find((x) => x && x.id === e.pointerId);
      if (m) Object.assign(m, dalDito(e));
    });
    const lascia = (e) => {
      for (let i = 0; i < 2; i++) if (manici[i] && manici[i].id === e.pointerId) manici[i] = null;
    };
    campo.addEventListener('pointerup', lascia);
    campo.addEventListener('pointercancel', lascia);
    campo.addEventListener('contextmenu', (e) => e.preventDefault());

    const teloAdesso = () => normalizzaTelo(manici[0], manici[1], mondo.bruciato);
    const scritta = (x, y, str, colore, dim = 34) => testi.push({ x, y, str, colore, dim, t: 0 });

    function evento(e) {
      if (e.ev === 'rimbalzo') {
        botta = { x: e.x, t: 0 };
        api.vibra(20);
      } else if (e.ev === 'salvo') {
        const x = e.lato ? 0.62 : -0.62;
        scritta(x, e.y, `+${e.delta}${e.fuoco ? ' 🔥' : ''}`, '#4cd97b', 46);
        if (e.doppio) scritta(x, e.y - 0.08, '×2!', '#ffd23f', 40);
        api.vibra([40, 30, 60]);
      } else if (e.ev === 'bomba') {
        flash = 0.45;
        scritta(0, 0.5, '💥 BOOM!', '#ff4d6d', 54);
        if (e.delta) scritta(0, 0.58, String(e.delta), '#ff4d6d', 40);
        api.vibra([140, 50, 140]);
      } else if (e.ev === 'perso') {
        scritta(e.x, 0.96, '💔', '#fff', 34);
      }
      if (['rimbalzo', 'salvo', 'bomba', 'perso'].includes(e.ev)) {
        daMandare.push({ ev: e.ev, idOggetto: e.id, lato: e.lato, delta: e.delta, doppio: e.doppio, x: arr(e.x), punti: mondo.punti, salvati: mondo.salvati, serie: mondo.serie });
      }
    }

    function manda(ora, t) {
      ultimoInvio = ora;
      api.invia({
        l: t.intero ? [arr(t.xL), arr(t.yL)] : null,
        r: t.intero ? [arr(t.xR), arr(t.yR)] : null,
        a: t.attivo ? 1 : 0,
        o: mondo.oggetti.map((o) => [o.id, arr(o.x), arr(o.y), arr(o.vx), arr(o.vy), o.rimbalzi]),
        p: mondo.punti,
        s: mondo.salvati,
        c: mondo.serie,
        b: arr(mondo.bruciato),
        e: daMandare,
      });
      daMandare = [];
    }

    function cerchio(lato) {
      const x = X(lato ? 0.5 : -0.5);
      const y = Y(0.79);
      const r = Math.min(cv.w * 0.19, 66) * (1 + Math.sin(tAnim * 4 + lato) * 0.05);
      const g = cv.g;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fill();
      g.setLineDash([12, 10]);
      g.lineWidth = 4;
      g.strokeStyle = lato ? '#2f8cff' : '#ff3b4e';
      g.stroke();
      g.setLineDash([]);
      disegno.emoji(g, '👍', x, y - 8, r * 0.7);
      g.font = `700 14px Fredoka, 'Segoe UI', sans-serif`;
      g.fillStyle = '#fff';
      g.fillText(lato ? 'DESTRO' : 'SINISTRO', x, y + r * 0.55);
    }

    function disegna(dt) {
      const { g, w, h } = cv;
      tAnim += dt;
      // facciata di mattoni
      g.fillStyle = '#5b2f3a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 0, i = 0; y < h; y += 22, i++) {
        g.fillRect(0, y, w, 2);
        for (let x = i % 2 ? 0 : 26; x < w; x += 52) g.fillRect(x, y, 2, 22);
      }
      // finestre da cui saltano
      for (const fx of [-0.45, 0, 0.45]) {
        g.fillStyle = '#ffb03a';
        g.fillRect(X(fx) - w * 0.07, Y(0.035), w * 0.14, Y(0.09));
        disegno.emoji(g, '🔥', X(fx), Y(0.035) + Math.sin(tAnim * 7 + fx * 9) * 3, w * 0.09);
      }
      // strada
      g.fillStyle = '#2b2a3d';
      g.fillRect(0, Y(0.975), w, h);

      const bonus = latoBonusA(mondo.seme, tGioco || 0);
      const largZona = X(-ZONA_X) - X(-1);
      for (const lato of [0, 1]) {
        disegno.zona(g, lato ? w - largZona - 2 : 2, Y(ZONA_Y0), largZona, Y(ZONA_Y1 - ZONA_Y0), lato, v.fase === 'via' && lato === bonus, tAnim);
      }

      // telo
      const t = teloAdesso();
      // il telo vibra e si calma: calcolato dal tempo, così regge anche se il telefono rallenta
      botta.t += dt;
      const flette = botta.t < 0.6 ? 30 * Math.exp(-7 * botta.t) * Math.cos(22 * botta.t) : 0;
      const spessore = Math.min(17, w * 0.043);
      if (t.intero) {
        const a = { x: X(t.xL), y: Y(t.yL) };
        const b = { x: X(t.xR), y: Y(t.yR) };
        // un filo dal pollice al manico, quando il telo è più stretto delle dita
        const [sx, dx] = manici[0].x <= manici[1].x ? manici : [manici[1], manici[0]];
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(X(sx.x), Y(sx.y));
        g.lineTo(a.x, a.y);
        g.moveTo(X(dx.x), Y(dx.y));
        g.lineTo(b.x, b.y);
        g.stroke();
        if (t.attivo) disegno.telo(g, a, b, spessore, { botta: { x: X(botta.x), k: flette } });
        else disegno.teloAperto(g, a, b, spessore, true);
      } else {
        for (let i = 0; i < 2; i++) {
          const m = manici[i];
          if (!m) {
            cerchio(i);
            continue;
          }
          const p = { x: X(m.x), y: Y(clamp(m.y, TELO_Y_MIN, TELO_Y_MAX)) };
          disegno.lembo(g, p, i, w * 0.12, spessore, mondo.bruciato > 0);
        }
        g.font = `700 ${presoUnaVolta ? 20 : 19}px Fredoka, 'Segoe UI', sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#fff';
        if (!presoUnaVolta) {
          g.fillText('Appoggia i due pollici', w / 2, Y(0.6));
          g.fillText('per tendere il telo!', w / 2, Y(0.6) + 24);
        } else if (v.fase === 'via') g.fillText('Telo aperto!', w / 2, Y(0.62));
      }
      if (mondo.bruciato > 0) {
        for (let i = 0; i < 4; i++) {
          const k = (tAnim * 0.9 + i / 4) % 1;
          g.globalAlpha = 1 - k;
          disegno.emoji(g, '💨', w / 2 + Math.sin(i * 7) * w * 0.2, Y(0.82 - k * 0.2), 30 + k * 30);
        }
        g.globalAlpha = 1;
      }

      const dim = Math.min(46, w * 0.12);
      for (const o of mondo.oggetti) disegno.oggetto(g, o, X(o.x), Y(o.y), dim, tAnim, o.rimbalzi >= MAX_RIMBALZI);

      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const s of testi) {
        s.t += dt;
        g.globalAlpha = clamp((1.1 - s.t) * 3, 0, 1);
        g.font = `700 ${s.dim}px Fredoka, 'Segoe UI', sans-serif`;
        g.lineWidth = 7;
        g.lineJoin = 'round';
        g.strokeStyle = '#1b1030';
        const y = Y(s.y) - s.t * 50;
        g.strokeText(s.str, X(s.x), y);
        g.fillStyle = s.colore;
        g.fillText(s.str, X(s.x), y);
      }
      g.globalAlpha = 1;
      testi = testi.filter((s) => s.t < 1.1);
      if (flash > 0) {
        flash -= dt;
        g.fillStyle = `rgba(255,60,60,${clamp(flash * 1.6, 0, 0.7)})`;
        g.fillRect(0, 0, w, h);
      }
    }

    function scriviBarra() {
      tempoEl.textContent = tGioco == null ? '' : `⏱ ${Math.max(0, Math.ceil(DURATA - tGioco))}`;
      puntiEl.textContent = `${mondo.punti}${mondo.serie >= 4 ? ' 🔥' : ''}`;
      puntiEl.style.color = shade(api.io.colore, 0.35);
      statoEl.textContent =
        v.fase === 'fine' ? `⏱ Finito! 🛟 ${mondo.salvati}`
        : v.fase !== 'via' ? 'Preparati…'
        : mondo.bruciato > 0 ? '🔥 Telo bruciato!'
        : latoBonusA(mondo.seme, tGioco || 0) ? '×2 a destra ➡️' : '⬅️ ×2 a sinistra';
    }

    let raf = requestAnimationFrame(function f(ora) {
      raf = requestAnimationFrame(f);
      const dt = clamp((ora - prima) / 1000, 0, 0.1);
      prima = ora;
      // senza notizie dallo schermo (pausa, rete) ci si ferma
      const attivo = v.fase === 'via' && tGioco != null && performance.now() - ultimaSync < 900 && tGioco < DURATA;
      if (attivo) {
        tGioco += dt;
        if (Math.abs(tGioco - mondo.t) > 0.5) mondo.t = tGioco;
        const t = teloAdesso();
        let subito = false;
        while (mondo.t + PASSO <= tGioco) {
          const telo = mondo.bruciato > 0 ? { ...t, attivo: false } : t;
          for (const e of passoMondo(mondo, telo, PASSO)) {
            evento(e);
            if (e.ev !== 'lancio' && e.ev !== 'schivata') subito = true;
          }
        }
        if (subito || ora - ultimoInvio > INVIO) manda(ora, teloAdesso());
      } else if (v.fase !== 'fine' && ora - ultimoInvio > 200) {
        // prima del via lo schermo mostra già chi ha il telo in mano
        manda(ora, teloAdesso());
      }
      disegna(dt);
      scriviBarra();
    });

    return {
      aggiorna(nv) {
        if (!nv) return;
        if (nv.seme !== mondo.seme) mondo = nuovoMondo(nv.seme || 1);
        v = nv;
      },
      messaggio(d) {
        if (typeof d.t !== 'number') return;
        ultimaSync = performance.now();
        if (tGioco == null) mondo.t = Math.max(mondo.t, d.t - 0.1);
        if (tGioco == null || Math.abs(tGioco - d.t) > 0.15) tGioco = d.t;
      },
      smonta() {
        cancelAnimationFrame(raf);
        cv.distruggi();
      },
    };
  },
};
