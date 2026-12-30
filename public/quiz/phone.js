// Quiz sul telefono: in alto i propri punti, la domanda, le quattro risposte e CONFERMA,
// l'attesa (senza mostrare che cosa si è scelto) e l'esito con il dettaglio dei punti.

import { LETTERE } from './regole.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// api: { io: { id }, invia(d), sys(d), vibra(v), ora() }
// Le viste arrivano da public/quiz/host.js; la stessa vista può arrivare più volte.
export function montaQuiz(el, api) {
  let v = null;
  let selezione = null;
  let confermata = false;
  let esitoVibrato = null;

  const barra = () => `
    <div class="tq-barra"><span>I tuoi punti: <b>${v.punti}</b></span>${v.serie >= 2 ? `<span class="tq-serie">🔥 ×${v.serie}</span>` : ''}</div>`;

  function renderDomanda() {
    el.innerHTML = `
      <div class="tel-quiz scorre">
        ${barra()}
        <div class="tq-info">${v.numero}/${v.totale} · ${esc(v.categoria)}${v.doppia ? ' · <b>⭐ doppi</b>' : ''}</div>
        ${v.testo ? `<div class="tq-domanda">${esc(v.testo)}</div>` : ''}
        <div class="tq-opzioni">${v.opzioni
          .map((o, i) => `<button data-i="${i}"><span class="tq-lettera">${LETTERE[i]}</span><span class="tq-testo">${esc(o)}</span></button>`)
          .join('')}</div>
        <button class="btn-tel grande tq-conferma">CONFERMA ✔</button>
      </div>`;
    el.querySelector('.tq-opzioni').onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b || confermata) return;
      selezione = Number(b.dataset.i);
      api.vibra(15);
      // Lo schermo la tiene da parte: se il tempo finisce prima di CONFERMA vale questa.
      api.invia({ tipo: 'selezione', q: v.q, opzione: selezione });
      aggiornaSelezione();
    };
    el.querySelector('.tq-conferma').onclick = () => {
      if (selezione == null || confermata) return;
      confermata = true;
      api.vibra(40);
      api.invia({ tipo: 'conferma', q: v.q, opzione: selezione, ora: api.ora() });
      renderAttesa();
    };
    aggiornaSelezione();
  }

  function aggiornaSelezione() {
    for (const b of el.querySelectorAll('[data-i]')) b.classList.toggle('on', Number(b.dataset.i) === selezione);
    el.querySelector('.tq-conferma').disabled = selezione == null;
  }

  function renderAttesa() {
    el.innerHTML = `
      <div class="tel-quiz">
        ${barra()}
        <div class="centro"><div class="emoji-grande">🤐</div><h1>✔ Risposta confermata!</h1><p>Aspettiamo gli altri…</p></div>
      </div>`;
  }

  function renderEsito() {
    const e = v.esito;
    const capo = v.capo === api.io.id;
    const tipo = !e ? 'nuovo' : e.esatta ? 'esatto' : 'sbagliato';
    const titolo = !e ? '👋 Benvenuto nel Quiz!' : e.esatta ? '✔ ESATTO!' : e.opzione == null ? '⏱️ TEMPO SCADUTO!' : '✘ SBAGLIATO!';
    const voci = e?.esatta
      ? [
          [e.base, e.base > 100 ? '⭐ base doppia' : 'base'],
          [e.rapidita, '⚡ rapidità'],
          [e.fulmine, '🥇 Fulmine'],
          [e.serie, `🔥 serie ×${v.serie}`],
          [e.genio, '🧠 Genio Solitario'],
        ].filter(([n]) => n)
      : [];
    el.innerHTML = `
      <div class="tel-quiz scorre ${tipo}">
        ${barra()}
        <div class="tq-esito">
          <h1>${titolo}</h1>
          ${e ? '' : '<p>Giochi dalla prossima domanda.</p>'}
          ${
            e?.esatta
              ? `<ul>${voci.map(([n, nome]) => `<li><b>+${n}</b> ${nome}</li>`).join('')}</ul><div class="tq-totale">+${e.totale} pt</div>`
              : `<p>La risposta giusta era</p><div class="tq-giusta"><span class="tq-lettera">${v.giusta.lettera}</span>${esc(v.giusta.testo)}</div>`
          }
        </div>
        ${capo ? `<button class="btn-tel grande tq-avanti">${v.ultima ? 'Al podio! 🏆' : 'Avanti ▶'}</button>` : '<p class="tq-nota">Guarda lo schermo grande 👀</p>'}
      </div>`;
    const b = el.querySelector('.tq-avanti');
    if (b) b.onclick = () => api.sys({ azione: 'avanti', q: v.q });
    if (e && esitoVibrato !== v.q) {
      esitoVibrato = v.q;
      api.vibra(e.esatta ? [50, 50, 120] : 200);
    }
  }

  return {
    aggiorna(nuova) {
      const stessa = v && v.q === nuova.q && v.fase === nuova.fase;
      v = nuova;
      if (v.fase === 'rivelazione') return renderEsito();
      if (!stessa) {
        selezione = v.selezione;
        confermata = v.confermata;
      } else {
        // Vale quello che sa lo schermo: se la conferma si è persa per strada si può rifare.
        const invariata = confermata === v.confermata;
        confermata = v.confermata;
        selezione = v.selezione ?? selezione;
        if (invariata) return confermata ? undefined : aggiornaSelezione();
      }
      if (confermata) renderAttesa();
      else renderDomanda();
    },
    smonta() {
      el.innerHTML = '';
    },
  };
}
