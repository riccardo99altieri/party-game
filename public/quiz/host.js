// Quiz sullo schermo principale: domanda e risposte a sinistra, classifica sempre
// visibile a destra. Per ogni domanda: "domanda" (30 secondi dalla prima conferma) ->
// "rivelazione" (si va avanti solo a mano). Le regole stanno in regole.js.

import { canvasAvatar } from '../shared/avatar.js';
import { clamp } from '../shared/util.js';
import { sfondoFesta } from '../host/stage.js';
import { sfx, musica } from '../host/audio.js';
import { creaCpu } from '../games/cpu.js';
import {
  TEMPO_DOMANDA,
  LETTERE,
  infoCategoria,
  nuovoGiocatore,
  inSprint,
  domandeSprint,
  avanzaOrologi,
  tuttiConfermati,
  calcolaEsitoDomanda,
  classificaQuiz,
  pianificaBot,
} from './regole.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ALTEZZA_CLASSIFICA = 900;
const RITARDO_RETE_MAX = 0.5; // secondi di viaggio che si abbonano a chi conferma

// Lo stato di un quiz appena cominciato: è un oggetto semplice, così si salva sul server
// (party.saved) e si riprende se si ricarica lo schermo.
export function nuovoQuiz({ domande, sprint, giocatori }) {
  return {
    id: Date.now().toString(36),
    domande, // già mescolate da preparaDomanda
    sprint,
    indice: 0,
    fase: 'domanda', // domanda | rivelazione | podio
    trascorso: 0, // secondi del timer, fermo finché "primo" è null
    lettura: 0, // secondi da quando la domanda è sullo schermo
    primo: null, // id di chi ha confermato per primo
    stato: Object.fromEntries(giocatori.map((p) => [p.id, nuovoGiocatore()])),
    risposte: {}, // id -> { opzione, tempo, confermata }
    esito: null,
  };
}

// opzioni: { quiz, onSalva(), onMostrata(idDomanda), onPodio(), onLobby() }
export function creaScenaQuiz(app, { quiz, onSalva, onMostrata, onPodio, onLobby }) {
  const { ui, fx, giocatori } = app;
  let inPausa = false;
  let piani = {}; // id CPU -> { opzione, tempo } per la domanda corrente
  const cervelli = new Map();
  let timers = [];
  let ultimoSecondo = null;
  let ultimoSalvataggio = 0;

  const domanda = () => quiz.domande[quiz.indice];
  const totale = quiz.domande.length;
  const doppia = () => inSprint(quiz.indice, totale, quiz.sprint);
  const ultima = () => quiz.indice >= totale - 1;
  const chiaveDomanda = () => `${quiz.id}-${quiz.indice}`;
  const inGioco = () => Object.keys(quiz.stato).filter((id) => giocatori.has(id));
  const attivi = () => inGioco().filter((id) => giocatori.get(id).bot || giocatori.get(id).connesso);
  const $ = (sel) => ui.querySelector(sel);

  const dopo = (ms, fn) => timers.push(setTimeout(fn, ms));
  function fermaTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  // Chi entra a quiz iniziato parte da 0 punti; chi viene tolto dalla festa sparisce.
  function sincronizzaGiocatori() {
    for (const id of giocatori.keys()) if (!quiz.stato[id]) quiz.stato[id] = nuovoGiocatore();
    for (const id of Object.keys(quiz.stato)) {
      if (giocatori.has(id)) continue;
      delete quiz.stato[id];
      delete quiz.risposte[id];
      if (quiz.esito) delete quiz.esito.esiti[id];
    }
  }

  // -------------------------------------------------------------------------
  // Telefoni

  // La risposta giusta parte verso i telefoni solo alla rivelazione.
  function vistaPer(id) {
    if (inPausa) return { screen: 'attesa', emoji: '⏸', titolo: 'Quiz in pausa', testo: 'Si riprende tra un attimo…' };
    const d = domanda();
    const g = quiz.stato[id];
    const v = {
      screen: 'quiz',
      run: quiz.id,
      q: chiaveDomanda(),
      fase: quiz.fase,
      numero: quiz.indice + 1,
      totale,
      categoria: `${infoCategoria(d.categoria).emoji} ${d.categoria}`,
      doppia: doppia(),
      punti: g.punti,
      serie: g.serie,
      capo: app.capoId(),
    };
    if (quiz.fase === 'domanda') {
      const r = quiz.risposte[id];
      return { ...v, testo: d.testo, opzioni: d.opzioni, confermata: !!r?.confermata, selezione: r?.confermata ? null : (r?.opzione ?? null) };
    }
    return {
      ...v,
      esito: quiz.esito.esiti[id] || null, // null = è entrato adesso, gioca dalla prossima
      giusta: { lettera: LETTERE[d.corretta], testo: d.opzioni[d.corretta] },
      ultima: ultima(),
    };
  }

  function mandaVista(id) {
    const p = giocatori.get(id);
    if (p && !p.bot && quiz.stato[id]) app.net.send({ t: 'view', to: id, v: vistaPer(id) });
  }

  const mandaViste = () => inGioco().forEach(mandaVista);

  // -------------------------------------------------------------------------
  // Disegno della pagina

  function testa(p, lato, espr = null) {
    return canvasAvatar(p.av, lato, lato, { soloTesta: true, espr });
  }

  function renderScheletro() {
    ui.innerHTML = `
      <div class="quiz">
        <div class="qz-sx"></div>
        <aside class="qz-classifica"><h2>📊 Classifica</h2><div class="qz-righe"></div></aside>
      </div>`;
    $('.quiz').onclick = (e) => {
      const a = e.target.closest('[data-q]')?.dataset.q;
      if (a === 'avanti') avanti();
      else if (a === 'chiudi') pausa(true);
    };
  }

  function renderDomanda() {
    const d = domanda();
    const cat = infoCategoria(d.categoria);
    $('.qz-sx').innerHTML = `
      <div class="qz-dentro schermo-entra">
        <div class="qz-testa">
          <span class="qz-numero">Domanda <b>${quiz.indice + 1}</b> di ${totale}</span>
          <span class="qz-cat" style="--c:${cat.colore}">${cat.emoji} ${esc(d.categoria)}</span>
          ${doppia() ? '<span class="qz-doppi">⭐ PUNTI BASE DOPPI!</span>' : ''}
          <span class="qz-secondi"></span>
        </div>
        <div class="qz-barra"><div></div></div>
        <div class="qz-domanda"><p>${esc(d.testo)}</p><div class="qz-banner"></div></div>
        <div class="qz-opzioni">${d.opzioni
          .map((o, i) => `<div class="qz-opz" data-i="${i}"><span class="qz-lettera">${LETTERE[i]}</span><span class="qz-testo">${esc(o)}</span><div class="qz-teste"></div></div>`)
          .join('')}</div>
        <div class="qz-piede"></div>
      </div>`;
    adatta($('.qz-domanda p'), 60, 30);
    for (const el of ui.querySelectorAll('.qz-testo')) adatta(el, 40, 22);
    if (quiz.fase === 'domanda') renderPrimo();
    ultimoSecondo = null;
    aggiornaTimer();
  }

  // Sotto la domanda: finché nessuno conferma il timer è fermo, poi si vede chi l'ha fatto partire.
  function renderPrimo() {
    const box = $('.qz-banner');
    if (quiz.primo == null) {
      box.innerHTML = '<span>⏱️ Il timer parte alla prima conferma</span>';
      return;
    }
    box.innerHTML = '';
    const p = giocatori.get(quiz.primo);
    if (!p) return; // è stato tolto dalla festa: il timer va avanti lo stesso
    const el = document.createElement('div');
    el.className = 'qz-primo';
    el.style.setProperty('--c', p.colore);
    el.appendChild(testa(p, 92, 'felice'));
    el.insertAdjacentHTML('beforeend', `<p><b>${esc(p.nome)}</b> ha confermato: via al timer!</p>`);
    box.appendChild(el);
  }

  // Rimpicciolisce il carattere finché il testo sta nel suo spazio.
  function adatta(el, dim, minimo) {
    // qualche pixel di tolleranza: le lettere sporgono un po' dalla riga anche quando ci stanno
    do el.style.fontSize = `${dim}px`;
    while ((el.scrollHeight > el.clientHeight + dim * 0.2 || el.scrollWidth > el.clientWidth) && (dim -= 2) >= minimo);
  }

  function aggiornaTimer() {
    const resta = Math.max(0, TEMPO_DOMANDA - quiz.trascorso);
    const barra = $('.qz-barra div');
    if (!barra) return;
    barra.style.transform = `scaleX(${resta / TEMPO_DOMANDA})`;
    $('.qz-dentro').classList.toggle('fermo', quiz.fase === 'domanda' && quiz.primo == null);
    const sec = Math.ceil(resta);
    if (sec === ultimoSecondo) return;
    ultimoSecondo = sec;
    $('.qz-secondi').textContent = sec;
    const dentro = $('.qz-dentro');
    dentro.classList.toggle('poco', resta < 12 && resta >= 5);
    dentro.classList.toggle('pochissimo', resta < 5);
    if (quiz.fase === 'domanda' && resta < 5 && sec > 0) sfx.tic();
  }

  // Chi ha già confermato (mai che cosa!).
  function renderPresenze() {
    const piede = $('.qz-piede');
    piede.innerHTML = '<div class="qz-presenze"></div><button class="qz-chiudi" data-q="chiudi" title="Pausa (Esc)">✖</button>';
    for (const id of inGioco()) {
      const p = giocatori.get(id);
      const el = document.createElement('div');
      el.className = 'qz-gettone';
      el.dataset.id = id;
      el.style.setProperty('--c', p.colore);
      el.title = p.nome;
      el.appendChild(testa(p, 58));
      piede.firstChild.appendChild(el);
    }
    aggiornaPresenze();
  }

  function aggiornaPresenze() {
    for (const el of ui.querySelectorAll('.qz-gettone')) {
      const p = giocatori.get(el.dataset.id);
      el.classList.toggle('ok', !!quiz.risposte[el.dataset.id]?.confermata);
      el.classList.toggle('off', !!p && !p.bot && !p.connesso);
    }
  }

  // Righe della classifica nell'ordine dato; { id: elemento } serve per animare i sorpassi.
  function renderClassifica(stato) {
    const righe = classificaQuiz(stato).filter((r) => giocatori.has(r.id));
    const box = $('.qz-righe');
    box.innerHTML = '';
    const h = Math.min(84, Math.floor(ALTEZZA_CLASSIFICA / Math.max(1, righe.length)));
    const elementi = {};
    righe.forEach((r, i) => {
      const p = giocatori.get(r.id);
      const el = document.createElement('div');
      el.className = 'qz-riga';
      el.style.cssText = `--c:${p.colore};height:${h - 8}px;transform:translateY(${i * h}px)`;
      el.innerHTML = `<span class="qz-pos">${r.posizione}°</span>`;
      el.appendChild(testa(p, h - 14));
      el.insertAdjacentHTML(
        'beforeend',
        `<span class="qz-nome">${esc(p.nome)}</span><span class="qz-serie"></span><span class="qz-delta"></span><span class="qz-punti">${r.punti}</span>`,
      );
      mostraSerie(el, stato[r.id].serie);
      box.appendChild(el);
      elementi[r.id] = el;
    });
    return { righe, elementi, h };
  }

  function mostraDelta(el, totalePunti) {
    const delta = el.querySelector('.qz-delta');
    delta.textContent = `+${totalePunti}`;
    delta.classList.add('vis');
    delta.classList.toggle('zero', !totalePunti);
  }

  function mostraSerie(el, serie) {
    el.querySelector('.qz-serie').textContent = serie >= 3 ? `🔥${serie}` : '';
  }

  // -------------------------------------------------------------------------
  // Fase "domanda"

  function iniziaDomanda(ripresa = false) {
    fermaTimers();
    quiz.fase = 'domanda';
    if (!ripresa) {
      quiz.trascorso = 0;
      quiz.lettura = 0;
      quiz.primo = null;
      quiz.risposte = {};
      quiz.esito = null;
      sfx.whoosh();
      if (doppia() && quiz.indice === totale - domandeSprint(totale)) app.avviso('⭐ Sprint Finale: da adesso i punti base valgono doppio!');
    }
    sincronizzaGiocatori();
    piani = {};
    onMostrata(domanda().id);
    renderDomanda();
    renderPresenze();
    renderClassifica(quiz.stato);
    mandaViste();
    onSalva();
  }

  function piano(id) {
    if (!piani[id]) {
      if (!cervelli.has(id)) cervelli.set(id, creaCpu(giocatori.get(id)));
      piani[id] = pianificaBot(cervelli.get(id), domanda());
    }
    return piani[id];
  }

  function conferma(id, opzione, tempo) {
    quiz.risposte[id] = { opzione, tempo, confermata: true };
    if (quiz.primo == null) {
      quiz.primo = id; // da qui parte il timer
      renderPrimo();
    }
    sfx.pop();
    aggiornaPresenze();
    mandaVista(id);
    onSalva();
  }

  // -------------------------------------------------------------------------
  // Fase "rivelazione"

  function rivela() {
    const prima = quiz.stato;
    const esito = calcolaEsitoDomanda(prima, quiz.risposte, domanda().corretta, { puntiDoppi: doppia() });
    quiz.stato = esito.stato;
    quiz.esito = { esiti: esito.esiti, fulmini: esito.fulmini, genio: esito.genio };
    quiz.fase = 'rivelazione';
    onSalva();
    mandaViste();
    mostraRivelazione();
    animaClassifica(prima);
    if (Object.values(esito.esiti).some((e) => e.esatta)) {
      sfx.ding();
      const i = domanda().corretta;
      fx.particelle(i % 2 ? 990 : 350, i < 2 ? 580 : 800, { n: 60, colori: ['#4cd97b', '#ffd23f', '#fff'], vel: 900, grav: 500 });
    } else sfx.fallimento();
  }

  function mostraRivelazione() {
    const { esiti, fulmini, genio } = quiz.esito;
    const d = domanda();
    $('.qz-dentro').classList.add('svelata');
    ui.querySelectorAll('.qz-opz').forEach((el, i) => {
      el.classList.add(i === d.corretta ? 'giusta' : 'sbagliata');
      const chi = Object.keys(esiti).filter((id) => esiti[id].opzione === i && giocatori.has(id));
      const box = el.querySelector('.qz-teste');
      box.style.setProperty('--passo', `${Math.min(54, 500 / Math.max(1, chi.length))}px`);
      for (const id of chi) {
        const p = giocatori.get(id);
        const t = document.createElement('span');
        t.className = 'qz-testina';
        t.title = p.nome;
        t.style.setProperty('--c', p.colore);
        t.appendChild(testa(p, 48, i === d.corretta ? 'felice' : null));
        box.appendChild(t);
      }
    });

    const nomi = (ids) => ids.map((id) => giocatori.get(id)?.nome).filter(Boolean).map(esc).join(' e ');
    const banner = [];
    if (genio && giocatori.has(genio)) banner.push(`<span class="genio">🧠 Genio Solitario: ${nomi([genio])}! +25</span>`);
    if (nomi(fulmini)) banner.push(`<span>🥇 Fulmine: ${nomi(fulmini)}! +15</span>`);
    $('.qz-banner').innerHTML = banner.join('');

    const muti = Object.keys(esiti).filter((id) => esiti[id].opzione == null && giocatori.has(id));
    const serie = Object.keys(esiti).filter((id) => esiti[id].serie && giocatori.has(id));
    const quanti = Object.values(esiti).filter((e) => e.esatta).length;
    $('.qz-piede').innerHTML = `
      <div class="qz-note">
        <span>${quanti ? `✔ ${quanti} ${quanti === 1 ? 'risposta esatta' : 'risposte esatte'}` : '😱 Non ha indovinato nessuno!'}</span>
        ${serie.length ? `<span>🔥 In serie: ${nomi(serie)}</span>` : ''}
        ${muti.length ? `<span>⏱️ Nessuna risposta: ${nomi(muti)}</span>` : ''}
      </div>
      <button class="qz-chiudi" data-q="chiudi" title="Pausa (Esc)">✖</button>
      <button class="btn" data-q="avanti">${ultima() ? 'Vai al podio! 🏆' : 'Avanti ▶'}</button>`;
  }

  function animaClassifica(prima) {
    const { righe, elementi, h } = renderClassifica(prima);
    dopo(700, () => {
      righe.forEach(({ id }, i) => {
        const e = quiz.esito.esiti[id];
        if (!e) return;
        mostraDelta(elementi[id], e.totale);
        elementi[id].querySelector('.qz-punti').textContent = prima[id].punti + e.totale;
        if (quiz.stato[id]) mostraSerie(elementi[id], quiz.stato[id].serie);
        if (e.totale) dopo(i * 40, () => sfx.punto(i));
      });
    });
    dopo(1800, () => {
      let sorpassi = false;
      classificaQuiz(quiz.stato).forEach((r, i) => {
        const el = elementi[r.id];
        if (!el) return;
        const era = righe.findIndex((x) => x.id === r.id);
        el.style.transform = `translateY(${i * h}px)`;
        el.querySelector('.qz-pos').textContent = `${r.posizione}°`;
        el.classList.toggle('su', i < era);
        el.classList.toggle('giu', i > era);
        if (i !== era) sorpassi = true;
      });
      if (sorpassi) sfx.whoosh();
    });
  }

  function avanti() {
    if (quiz.fase !== 'rivelazione' || inPausa) return;
    sfx.click();
    if (ultima()) {
      quiz.fase = 'podio';
      onSalva();
      return onPodio();
    }
    quiz.indice++;
    iniziaDomanda();
  }

  // -------------------------------------------------------------------------
  // Pausa

  function pausa(on) {
    if (inPausa === on) return;
    inPausa = on;
    $('.pausa')?.remove();
    mandaViste();
    if (!on) return;
    const div = document.createElement('div');
    div.className = 'pausa qz-pausa schermo-entra';
    div.innerHTML = `
      <div class="pausa-card">
        <h1>⏸ Pausa</h1>
        <button class="btn" data-a="riprendi">▶ Riprendi</button>
        <button class="btn btn-3" data-a="lobby">🏠 Torna alla lobby</button>
      </div>`;
    div.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'riprendi') pausa(false);
      else if (a === 'lobby') onLobby();
    };
    ui.appendChild(div);
  }

  // Dopo un cambio di giocatori (entrato, uscito, avatar nuovo) si ridisegna tutto senza animazioni.
  function ridisegna() {
    const { elementi } = renderClassifica(quiz.stato);
    if (quiz.fase === 'domanda') {
      renderPresenze();
      renderPrimo();
    } else {
      for (const id of Object.keys(elementi)) if (quiz.esito.esiti[id]) mostraDelta(elementi[id], quiz.esito.esiti[id].totale);
      renderDomanda();
      $('.qz-dentro').classList.remove('schermo-entra');
      mostraRivelazione();
    }
  }

  // -------------------------------------------------------------------------
  // Scena

  return {
    entra() {
      musica(false);
      renderScheletro();
      if (quiz.fase === 'domanda') iniziaDomanda(quiz.lettura > 0 || quiz.primo != null);
      else {
        sincronizzaGiocatori();
        ridisegna();
        mandaViste();
      }
    },
    esci() {
      fermaTimers();
      ui.innerHTML = '';
    },
    // Lo schermo si è ricollegato al server.
    refresh() {
      sincronizzaGiocatori();
      fermaTimers();
      ridisegna();
      mandaViste();
      onSalva();
    },
    aggiorna(dt) {
      if (inPausa || quiz.fase !== 'domanda') return;
      avanzaOrologi(quiz, dt);
      for (const id of inGioco()) {
        if (!giocatori.get(id).bot || quiz.risposte[id]) continue;
        const { opzione, tempo } = piano(id);
        // le CPU ragionano da quando compare la domanda, anche a timer fermo
        if (quiz.lettura >= tempo) conferma(id, opzione, quiz.trascorso);
      }
      aggiornaTimer();
      if (quiz.trascorso >= TEMPO_DOMANDA || tuttiConfermati(attivi(), quiz.risposte)) return rivela();
      if (Math.abs(quiz.lettura - ultimoSalvataggio) >= 2) {
        ultimoSalvataggio = quiz.lettura;
        onSalva();
      }
    },
    disegna(g, t) {
      if (doppia()) sfondoFesta(g, t, '#4a1a10', '#b5179e');
      else sfondoFesta(g, t, '#12205c', '#5a189a');
    },
    input(id, msg) {
      const d = msg?.run === quiz.id ? msg.d : null;
      if (!d || inPausa || quiz.fase !== 'domanda' || d.q !== chiaveDomanda() || !quiz.stato[id]) return;
      if (!Number.isInteger(d.opzione) || d.opzione < 0 || d.opzione > 3 || quiz.risposte[id]?.confermata) return;
      if (d.tipo === 'conferma') {
        // Conta il momento del tocco, non quello in cui arriva il messaggio.
        const viaggio = clamp((app.net.now() - Number(d.ora)) / 1000 || 0, 0, RITARDO_RETE_MAX);
        conferma(id, d.opzione, Math.max(0, quiz.trascorso - viaggio));
      } else if (d.tipo === 'selezione') quiz.risposte[id] = { opzione: d.opzione, tempo: null, confermata: false };
    },
    sys(id, d, capo) {
      // "q" evita che un doppio tocco salti anche la domanda dopo
      if (capo && d.azione === 'avanti' && d.q === chiaveDomanda()) avanti();
    },
    tasto(e) {
      if (e.key === 'Escape') {
        pausa(!inPausa);
        return true;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.repeat) return true;
        if (inPausa) pausa(false);
        else avanti();
        return true;
      }
      return false;
    },
    giocatoreCambiato() {
      const prima = Object.keys(quiz.stato).length;
      sincronizzaGiocatori();
      if (Object.keys(quiz.stato).length !== prima) onSalva();
      fermaTimers();
      ridisegna();
      // Anche agli altri: il capo può essere cambiato, e chi rientra ritrova la sua schermata.
      mandaViste();
    },
  };
}
