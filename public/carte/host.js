// Ultimo Brindisi sullo schermo grande: il tavolo con i Calici, la classifica sempre in vista
// e, sopra il tavolo, la scena dei Brindisi e dell'Ultimo Calice.
// Qui si disegna SOLO a partire da vistaTv(stato): mai leggere le carte dallo stato.

import { canvasAvatar } from '../shared/avatar.js';
import { W, H } from '../host/stage.js';
import { sfx, musica } from '../host/audio.js';
import { creaCpu } from '../games/cpu.js';
import { creaPilota } from './bot.js';
import { calice, faccia, arte, moneta, monete, esc, elenco, ORO, VELENO } from './disegni.js';
import {
  CARTE,
  CALICI,
  RITMO,
  creaPartitaCarte,
  applicaMossa,
  applicaReazione,
  scegliMossa,
  scegliUltimo,
  passaTempo,
  avanti as avantiPartita,
  sincronizza,
  siPuoAvanzare,
  vistaTv,
  vistaTelefono,
} from './regole.js';

export function nuovaPartitaCarte({ giocatori, modalita, portate, tempoTurno, tutorial }) {
  const id = Date.now().toString(36);
  const seme = crypto.getRandomValues(new Uint32Array(1))[0];
  return creaPartitaCarte(giocatori.map((p) => p.id), { id, modalita, portate, tempoTurno, tutorial }, seme);
}

const ALTEZZA_RIGHE = 966;

// Le tre regole e il gettone, uguali per la presentazione e per la pausa.
const TRE_REGOLE = `
  <div class="ct-regole">
    <div><span>1</span><div class="ct-regola-fig">${arte('goccia_1')}</div><p><b>Versa una carta</b> in un Calice.<br><em>Scoperta</em>: +1 💎 e ne peschi un’altra.<br><em>Coperta</em>: nessuno sa che cos’è.</p></div>
    <div><span>2</span><div class="ct-regola-fig">${arte('brindisi')}</div><p>Oppure <b>alza un Calice e bevilo!</b><br>Gli altri hanno 7 secondi per unirsi, se hanno ancora il gettone.</p></div>
    <div><span>3</span><div class="ct-regola-fig">${arte('veleno')}</div><p>Se è <b>puro</b>, i 💎 sono di chi beve.<br>Se c’è il <b>Veleno</b>, chi beve perde 2 💎 e il tesoro va all’avvelenatore.</p></div>
  </div>
  <div class="ct-gettoni-regola">
    <h3>A che serve il gettone?</h3>
    <div>${moneta(true)}<p><b>Ne hai 1 per Portata</b><br>Serve per bere quando alza <b>un altro</b></p></div>
    <div><span class="ct-gratis">🍷</span><p><b>Alzi tu? È gratis</b><br>Il gettone non si tocca</p></div>
    <div>${moneta(false)}<p><b>Usato?</b> Non puoi più unirti:<br>ne arriva uno nuovo alla prossima Portata</p></div>
  </div>`;

// opzioni: { partita, onSalva(), onPodio(), onLobby() }
export function creaScenaCarte(app, { partita: stato, onSalva, onPodio, onLobby }) {
  const { ui, fx, giocatori } = app;
  let v = null; // l'ultima vistaTv disegnata
  let inPausa = false;
  let finita = false;
  let ultimoEvento = stato.nEvento;
  let impronta = '';
  let ultimoSecondo = null;
  let ultimoSalvataggio = 0;
  let suoniPasso = 0;
  let diario = null; // l'ultima cosa successa, scritta in basso
  const cervelli = new Map();
  const spedite = new Map(); // id -> ultima vista mandata al telefono
  const righe = new Map(); // id -> riga della classifica
  const teste = new Map(); // immagini delle facce, già pronte
  const pilota = creaPilota((id) => {
    const p = giocatori.get(id);
    if (!p?.bot) return null;
    const c = cervelli.get(id);
    if (!c || c.livello !== p.livello) cervelli.set(id, creaCpu(p));
    return cervelli.get(id);
  });

  const $ = (sel) => ui.querySelector(sel);
  const nome = (id) => giocatori.get(id)?.nome ?? 'qualcuno che è andato via';
  const colore = (id) => giocatori.get(id)?.colore ?? '#888';
  const persona = (id) => `<b style="--c:${colore(id)}">${esc(nome(id))}</b>`;
  const persone = (ids) => elenco(ids.map(persona));
  const tinta = (i) => `<b class="ct-tinta" style="--c:${CALICI[i].colore}">Calice ${v?.calici[i]?.reale ? 'Reale' : CALICI[i].nome}</b>`;

  // Un nome lungo si scrive più piccolo invece di tagliarlo: quanto è grande il testo per starci?
  const corpo = (id, largo, max) => `font-size:${Math.min(max, Math.floor(largo / (nome(id).length * 0.58)))}px`;

  // Cambia l'HTML solo se è diverso: le animazioni in corso non ripartono.
  function metti(el, html) {
    if (!el || el._html === html) return false;
    el._html = html;
    el.innerHTML = html;
    return true;
  }

  // -------------------------------------------------------------------------
  // Facce: disegnate una volta sola e poi riusate come immagini

  function figuraAvatar(id, w, h, o) {
    const p = giocatori.get(id);
    if (!p) return '';
    const chiave = `${id}|${w}x${h}|${o.espr || ''}|${o.pose || ''}`;
    let t = teste.get(chiave);
    if (!t || t.av !== p.av) {
      if (t) URL.revokeObjectURL(t.url);
      const dati = atob(canvasAvatar(p.av, w, h, o).toDataURL('image/png').split(',')[1]);
      t = { av: p.av, url: URL.createObjectURL(new Blob([Uint8Array.from(dati, (c) => c.charCodeAt(0))], { type: 'image/png' })) };
      teste.set(chiave, t);
    }
    return t.url;
  }

  const testa = (id, espr = null, classe = '') =>
    giocatori.has(id) ? `<img class="ct-testa ${classe}" style="--c:${colore(id)}" src="${figuraAvatar(id, 128, 128, { soloTesta: true, espr })}" alt="">` : `<span class="ct-testa ct-assente ${classe}">👻</span>`;

  // -------------------------------------------------------------------------
  // Telefoni

  function vistaPer(id) {
    if (inPausa) return { screen: 'attesa', emoji: '⏸', titolo: 'Banchetto in pausa', testo: 'Si riprende tra un attimo…' };
    return {
      screen: 'carte',
      run: stato.id,
      ...vistaTelefono(stato, id),
      nomi: Object.fromEntries([...giocatori.values()].map((p) => [p.id, { nome: p.nome, colore: p.colore }])),
      capo: app.capoId(),
      avanti: siPuoAvanzare(stato) || stato.fase === 'verdetto',
    };
  }

  // Si rimanda solo quello che è cambiato. "scade" è nell'ora del server, uguale per tutti.
  function mandaVista(id, forza = false) {
    const p = giocatori.get(id);
    if (!p || p.bot || !stato.giocatori[id]) return;
    const vista = vistaPer(id);
    const testo = JSON.stringify(vista);
    if (!forza && spedite.get(id) === testo) return;
    spedite.set(id, testo);
    if (vista.screen === 'carte') {
      const ora = app.net.now();
      vista.scade = ora + (stato.durata - stato.trascorso) * 1000;
      if (vista.lente) vista.lente.scade = ora + vista.lente.resta * 1000;
    }
    app.net.send({ t: 'view', to: id, v: vista });
  }

  const mandaViste = (forza) => Object.keys(stato.giocatori).forEach((id) => mandaVista(id, forza));

  // -------------------------------------------------------------------------
  // Il tavolo

  function renderScheletro() {
    ui.innerHTML = `
      <div class="ct ct-${stato.modalita}">
        <header class="ct-cima"><div class="ct-portata"></div><div class="ct-centro"></div><div class="ct-tocca"></div></header>
        <div class="ct-tavolo"></div>
        <div class="ct-diario"></div>
        <aside class="ct-classifica"><h2>💎 Classifica</h2><div class="ct-righe"></div></aside>
        <div class="ct-scena" hidden></div>
        <div class="ct-pagina" hidden></div>
        <button class="ct-chiudi" data-c="chiudi" title="Pausa (Esc)">✖</button>
      </div>`;
    righe.clear();
    $('.ct').onclick = (e) => {
      const a = e.target.closest('[data-c]')?.dataset.c;
      if (a === 'avanti') avanti();
      else if (a === 'chiudi') pausa(true);
    };
  }

  const NOMI_FASI = [['lente giullare vendi', '⚡ Colpi di Scena'], ['versa', '🫗 Versamenti'], ['brindisi', '🍷 Brindisi']];

  function renderCima() {
    metti(
      $('.ct-portata'),
      `<div class="${v.ultimaPortata ? 'ct-gran' : ''}"><small>Portata ${v.portata} di ${v.portate}</small><b>${v.ultimaPortata ? '🍷 ' : ''}${esc(v.nomePortata)}</b></div>
      <div class="ct-pile"><span title="Mazzo">${arte('dorso')}${v.mazzo}</span></div>`,
    );
    const riserva = Array.from({ length: v.riservaIniziale }, (_, i) => `<i class="${i < v.riserva ? '' : 'via'}">🏆</i>`).join('');
    const inGiro = v.giro && v.fase === 'giro';
    metti(
      $('.ct-centro'),
      inGiro
        ? `<div class="ct-passi">${NOMI_FASI.map(([tipi, testo], i) => `<span class="${tipi.split(' ').includes(v.giro.gruppo) ? 'on' : ''}">${i + 1} ${testo}</span>`).join('<i>➜</i>')}</div>`
        : `<small>${v.riserva ? `Calici di riserva: ${v.riserva}` : 'Riserva finita: il tavolo si restringe!'}</small><div class="ct-riserva">${riserva}</div>`,
    );
    const box = $('.ct-tocca');
    if (v.fase === 'turno') metti(box, `${testa(v.diTurno)}<div><small>🕯️ ${v.obbligo ? 'Deve bere!' : 'Tocca a'}</small><b style="${corpo(v.diTurno, 200, 36)}">${esc(nome(v.diTurno))}</b></div><span class="ct-sec"></span><i class="ct-barra"><i></i></i>`);
    else if (v.fase === 'scelta') metti(box, `<div><small>🕯️ Candela: ${esc(nome(v.diTurno))}</small><b>🎭 Scegliete tutti!</b></div><span class="ct-sec"></span><i class="ct-barra"><i></i></i>`);
    else if (v.fase === 'giro') metti(box, '<div><small>Le scelte sono fatte</small><b>👀 Guardate!</b></div>');
    else metti(box, '');
    box.classList.toggle('obbligo', !!v.obbligo);
  }

  // Una carta nella pila di un Calice: la faccia di chi l'ha versata si vede sempre.
  function cartaPila(c) {
    if (c.coperta) return `<div class="ct-mini coperta">${arte('dorso')}<span class="ct-ignota">?</span>${testa(c.autoreId)}</div>`;
    const k = CARTE[c.carta];
    return `<div class="ct-mini" style="--k:${k.colore}">${arte(c.carta)}<span class="ct-mbadge">${k.badge}</span>${testa(c.autoreId)}</div>`;
  }

  function statoCalice(c) {
    if (c.pieno) return ['pieno', '🌊 Traboccante!', 'Solo Brindisi'];
    if (c.brindabile) return ['pronto', '🍷 Pronto!', visibili(c)];
    return ['presto', c.n ? visibili(c) : 'Vuoto', 'Servono 2 carte'];
  }
  const visibili = (c) => `${c.visibili} 💎${c.coperte ? ` + ${c.coperte} 🎴` : ''}`;

  function renderCalici() {
    const tavolo = $('.ct-tavolo');
    const firma = `${v.id}-${v.portata}-${v.calici.length}`;
    if (tavolo.dataset.firma !== firma) {
      tavolo.dataset.firma = firma;
      tavolo.style.setProperty('--n', v.calici.length);
      tavolo.innerHTML = v.calici.map((_, i) => `<div class="ct-posto" data-i="${i}" style="--c:${CALICI[i].colore}"></div>`).join('');
    }
    v.calici.forEach((c, i) => {
      const el = tavolo.children[i];
      if (!c) {
        el.className = 'ct-posto tolto';
        metti(el, '<span>Calice<br>bevuto</span>');
        return;
      }
      const [classe, riga1, riga2] = statoCalice(c);
      const alzato = v.giro?.alzate.find((x) => x.calice === i);
      el.className = `ct-posto ${classe}${c.reale ? ' reale' : ''}${alzato ? ' alzato' : ''}`;
      const h = Math.min(86, Math.floor((alzato ? 380 : 470) / Math.max(1, c.n)) - 5);
      metti(
        el,
        `${alzato ? `<div class="ct-alzano">${alzato.chi.map((id) => testa(id)).join('')}<b>ALZA${alzato.chi.length > 1 ? 'NO' : ''}!</b></div>` : ''}
        <div class="ct-pila" style="--h:${h}px">${c.carte.map(cartaPila).join('')}</div>
        ${calice(i, { livello: Math.min(1, c.n / 5) * 0.9, reale: c.reale })}
        <div class="ct-nome">${c.reale ? 'Reale <em>+3</em>' : CALICI[i].nome}<span>${c.n}/5</span></div>
        <div class="ct-stato"><b>${riga1}</b><small>${riga2}</small></div>`,
      );
    });
  }

  function renderDiario() {
    metti($('.ct-diario'), diario || '<p>🍷 Buon appetito… e occhio ai calici!</p>');
  }

  // -------------------------------------------------------------------------
  // Classifica: le righe restano le stesse e si spostano (così si vedono i sorpassi)

  function renderClassifica() {
    const box = $('.ct-righe');
    const h = Math.min(74, Math.floor(ALTEZZA_RIGHE / Math.max(1, v.giocatori.length)));
    const visti = new Set();
    const attesa = v.fase === 'scelta' || v.fase === 'sceltaUltimo';
    v.giocatori.forEach((p, i) => {
      if (!giocatori.has(p.id)) return;
      visti.add(p.id);
      let el = righe.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'ct-riga';
        box.appendChild(el);
        righe.set(p.id, el);
      }
      el.style.cssText = `--c:${colore(p.id)};height:${h - 6}px;transform:translateY(${i * h}px)`;
      const suo = p.id === v.diTurno && ['turno', 'versaUltimo', 'scelta', 'giro'].includes(v.fase);
      el.classList.toggle('turno', suo && v.fase !== 'giro');
      el.classList.toggle('off', !p.dentro || !p.collegato);
      const carte = !p.dentro
        ? '<span class="ct-dopo">dalla prossima Portata</span>'
        : `${p.carte === 0 && !v.ultimo ? '<span class="ct-carte zero">🍷 DEVE BERE!</span>' : `<span class="ct-carte ${p.carte <= 1 ? 'una' : ''}">🃏${p.carte}</span>`}<span class="ct-gettone">${monete(p.gettoni)}</span>`;
      metti(
        el,
        `<span class="ct-pos">${attesa && v.haScelto.includes(p.id) ? '<i>✔</i>' : `${p.posizione}°`}</span>${testa(p.id)}<span class="ct-chi" style="${corpo(p.id, 235, 28)}">${suo ? '🕯️ ' : ''}${esc(nome(p.id))}</span>${p.collegato ? '' : '<span>📡</span>'}${carte}<span class="ct-punti">${p.punti ?? '🤫'}</span>`,
      );
    });
    for (const [id, el] of righe) {
      if (visti.has(id)) continue;
      el.remove();
      righe.delete(id);
    }
  }

  // -------------------------------------------------------------------------
  // La scena sopra il tavolo: Brindisi, rivelazione, verdetto e Ultimo Calice

  const FASI_SCENA = ['brindisi', 'rivelazione', 'verdetto', 'introUltimo', 'versaUltimo', 'sceltaUltimo'];

  function renderScena() {
    const box = $('.ct-scena');
    const aperta = FASI_SCENA.includes(v.fase);
    if (box.hidden === aperta) {
      box.hidden = !aperta;
      box._html = null;
      box.innerHTML = aperta
        ? '<div class="ct-banner"></div><div class="ct-mezzo"><div class="ct-sin"></div><div class="ct-grande"></div><div class="ct-des"></div></div><div class="ct-fila"></div><div class="ct-fondo"></div>'
        : '';
    }
    if (!aperta) return;
    const i = v.brindisi?.calice ?? v.ultimo.calice;
    box.style.setProperty('--c', CALICI[i].colore);
    const parti = v.fase === 'brindisi' ? scenaFinestra(i) : v.brindisi ? scenaRivelazione(i) : scenaUltimo(i);
    metti($('.ct-banner'), parti.banner);
    metti($('.ct-sin'), parti.sin);
    metti($('.ct-grande'), calice(i, { livello: parti.livello, liquido: parti.liquido, reale: v.calici[i].reale, classe: parti.classe || '', uso: 'grande' }));
    metti($('.ct-des'), parti.des);
    metti($('.ct-fila'), parti.fila);
    metti($('.ct-fondo'), parti.fondo);
    box.className = `ct-scena ${parti.scena || ''}`;
  }

  const cronometro = '<div class="ct-crono"><span class="ct-sec"></span><small>secondi</small></div>';

  // Le carte grandi, affiancate dal fondo alla cima. Quelle coperte mostrano solo il dorso.
  function filaCarte(carte, svelate = [], posti = 0) {
    const n = Math.max(carte.length, posti);
    const w = Math.min(168, Math.floor(1190 / Math.max(1, n)) - 12);
    const pezzi = [];
    for (let k = 0; k < n; k++) {
      const c = carte[k];
      const s = svelate[k];
      if (!c) pezzi.push(`<div class="ct-carta posto"><span>${k + 1}</span></div>`);
      else if (s) {
        const copia = s.tipo === 'specchio' && s.vera !== 'specchio';
        pezzi.push(
          `<div class="ct-carta svelata ${s.effetto || ''} ${k === svelate.length - 1 ? 'adesso' : ''}" style="--k:${CARTE[s.vera].colore}">${faccia(s.vera)}${copia ? '<span class="ct-copia">🪞</span>' : ''}${s.effetto === 'parato' ? '<span class="ct-parato">🛡️</span>' : ''}${testa(s.autore)}</div>`,
        );
      } else if (c.coperta) pezzi.push(`<div class="ct-carta coperta">${arte('dorso')}<span class="ct-ignota">?</span>${testa(c.autoreId)}</div>`);
      else pezzi.push(`<div class="ct-carta" style="--k:${CARTE[c.carta].colore}">${faccia(c.carta)}${testa(c.autoreId)}</div>`);
    }
    return `<div class="ct-carte-fila" style="--w:${w}px">${pezzi.join('')}</div><div class="ct-verso" style="--largo:${n * (w + 12)}px"><span>⬅ fondo</span><span>cima ➡</span></div>`;
  }

  // Chi beve: facce grandi se sono pochi, più piccole se sono tanti.
  function bevitori(principali, imbucati = [], anelli = [], espr = null) {
    const n = principali.length + imbucati.length;
    const [lato, faccia] = n <= 1 ? [300, 220] : n <= 2 ? [210, 170] : n <= 4 ? [200, 134] : n <= 9 ? [140, 92] : [106, 66];
    const uno = (id, segno) => `<div class="ct-beve ${anelli.includes(id) ? 'protetto' : ''}" style="--c:${colore(id)}">${testa(id, espr?.(id))}<em>${anelli.includes(id) ? '🛡️' : segno}</em><span style="${corpo(id, lato, n <= 4 ? 32 : 22)}">${esc(nome(id))}</span></div>`;
    return `<div class="ct-bevitori" style="--lato:${lato}px;--faccia:${faccia}px">${principali.map((id) => uno(id, '🍷')).join('')}${imbucati.map((id) => uno(id, '🥂')).join('')}</div>`;
  }

  function scenaFinestra(i) {
    const b = v.brindisi;
    const banner = b.scippo
      ? `🦅 ${persona(b.scippo)} SCIPPA il ${tinta(i)} a ${persone(b.ex)}!`
      : b.brindatori.length > 1
        ? `${persone(b.brindatori)} si dividono il ${tinta(i)}!`
        : `${persona(b.brindatori[0])} alza il ${tinta(i)}!`;
    return {
      banner: `<h1>${banner}</h1><h2>${moneta(true)} Chi ha ancora il gettone può unirsi: guardate il telefono!</h2>`,
      sin: bevitori(b.brindatori),
      livello: 0.9,
      des: cronometro,
      fila: filaCarte(v.calici[i].carte),
      fondo: `<p class="ct-invito">${visibili(v.calici[i])}${v.calici[i].coperte ? ' … di chi vi fidate?' : ' … tutto alla luce del sole!'}</p>`,
      scena: b.scippo ? 'scippata' : '',
    };
  }

  function scenaRivelazione(i) {
    const b = v.brindisi;
    const passo = b.svelate[b.svelate.length - 1];
    const avvelenato = passo?.stato === 'avvelenato';
    const carte = v.calici[i].carte;
    const principali = b.brindatori;
    const nessuno = !principali.length;
    const e = b.esito;
    const espr = e ? (id) => (e.puro || b.anelli.includes(id) ? 'felice' : 'triste') : null;
    const valore = passo ? passo.valore : v.calici[i].reale ? 3 : 0;
    return {
      banner: e ? bannerVerdetto(i) : nessuno ? '<h1>Nessuno si fida…</h1><h2>Vediamo che cosa c’era!</h2>' : `<h1>${b.ultimo ? `Bevono in ${principali.length}!` : b.imbucati.length ? `🥂 Cin-Cin! Si ${b.imbucati.length > 1 ? 'uniscono' : 'unisce'} ${persone(b.imbucati)}` : 'Nessun altro si unisce…'}</h1><h2>${b.svelate.length ? 'Dal fondo alla cima…' : 'Vediamo che cosa c’è dentro!'}</h2>`,
      sin: nessuno ? '<div class="ct-nessuno">🙅</div>' : bevitori(principali, b.imbucati, b.anelli, espr),
      livello: 0.35 + 0.6 * (b.totale ? b.svelate.length / b.totale : 1),
      liquido: avvelenato ? VELENO : ORO,
      classe: avvelenato ? 'tossico' : passo ? 'oro' : '',
      des: `<div class="ct-valore ${avvelenato ? 'veleno' : ''}"><b>${valore}</b><span>💎</span></div><div class="ct-liquore ${avvelenato ? 'veleno' : ''}">${avvelenato ? '☠️ Avvelenato!' : passo?.scudo ? '🛡️ Protetto' : passo ? '✨ Puro' : '…'}</div>`,
      fila: filaCarte(carte, b.svelate),
      fondo: e ? premiVerdetto() : '',
      scena: avvelenato ? 'avvelenata' : e ? 'pura' : '',
    };
  }

  function bannerVerdetto(i) {
    const { brindatori, ultimo, esito: e } = v.brindisi;
    const chi = brindatori;
    if (!chi.length) return `<h1>${e.puro ? '✨ Era puro! Che occasione persa…' : '☠️ Era avvelenato! Avete fatto bene.'}</h1>`;
    if (e.puro) {
      if (ultimo) return `<h1>✨ PURO! ${e.quota} 💎 ${chi.length > 1 ? 'a testa' : `a ${persona(chi[0])}`}</h1>`;
      return `<h1>✨ PURO! ${chi.length > 1 ? `${e.quota} 💎 a testa per ${persone(chi)}` : `${persona(chi[0])} incassa ${e.quota} 💎`}</h1>`;
    }
    const A = e.avvelenatore;
    if (e.kamikaze) return `<h1>💥 BRINDISI KAMIKAZE!</h1><h2>${persona(A)} ha bevuto il proprio Veleno!</h2>`;
    return `<h1>☠️ AVVELENATO da ${persona(A)}!</h1><h2>${giocatori.has(A) ? '' : 'Il bottino non va a nessuno'}</h2>`;
  }

  const SEGNI = { brindisi: '🍷', diviso: '🍷', imbucato: '🥂', manoLesta: '🦝', avvelenato: '☠️', anello: '🛡️', anelloProprio: '🛡️', bottino: '😈', kamikaze: '💥', taglia: '😈' };

  function premiVerdetto() {
    const totali = new Map();
    for (const { id, delta, motivo } of v.brindisi.esito.premi) {
      if (!giocatori.has(id)) continue;
      const t = totali.get(id) || { delta: 0, segni: '' };
      t.delta += delta;
      if (delta || motivo === 'anelloProprio') t.segni += SEGNI[motivo];
      totali.set(id, t);
    }
    const lista = [...totali].sort((a, b) => b[1].delta - a[1].delta);
    return `<div class="ct-premi ${lista.length > 10 ? 'tanti' : lista.length > 5 ? 'diversi' : ''}">${lista
      .map(([id, t]) => `<div class="ct-premio ${t.delta < 0 ? 'male' : t.delta > 0 ? 'bene' : ''}" style="--c:${colore(id)}">${testa(id, t.delta < 0 ? 'triste' : 'felice')}<span>${esc(nome(id))}</span><i>${t.segni}</i><b>${t.delta > 0 ? '+' : t.delta < 0 ? '−' : ''}${Math.abs(t.delta)}</b></div>`)
      .join('')}</div><button class="btn ct-avanti" data-c="avanti">Avanti ▶</button>`;
  }

  function scenaUltimo(i) {
    const u = v.ultimo;
    const reale = v.calici[i].reale ? '<h2>È il Calice Reale: +3 💎!</h2>' : '';
    const base = { livello: (u.versati / u.totale) * 0.9, fila: filaCarte(v.calici[i].carte, [], u.totale), scena: 'ultimo' };
    if (v.fase === 'introUltimo')
      return { ...base, banner: `<h1>🍾 ULTIMO CALICE</h1>${reale}`, sin: '', des: '', fondo: '<p class="ct-invito">Si svuota. Versano in quattro, poi tutti scelgono in segreto: <b>bere o passare?</b></p>' };
    if (v.fase === 'versaUltimo')
      return {
        ...base,
        banner: `<h1>🍾 Versa ${persona(v.diTurno)}</h1><h2>${Math.min(u.versati + 1, u.totale)} di ${u.totale}</h2>`,
        sin: bevitori([v.diTurno]).replace('🍷', '🫗'),
        des: cronometro,
        fondo: '<p class="ct-invito">Tra poco deciderete tutti: bere o passare?</p>',
      };
    return {
      ...base,
      banner: '<h1>CHI HA IL CORAGGIO DI BERE?</h1><h2>Scegliete sul telefono: nessuno vedrà che cosa</h2>',
      sin: `<div class="ct-promemoria"><p>✨ <b>Puro</b>: tutto il Calice a <b>ognuno</b> di chi beve</p><p>☠️ <b>Avvelenato</b>: −2 💎</p></div>`,
      des: cronometro,
      fondo: `<div class="ct-presenze">${v.giocatori.filter((p) => p.dentro).map((p) => `<div class="${v.haScelto.includes(p.id) ? 'ok' : ''}">${testa(p.id)}</div>`).join('')}</div>`,
    };
  }

  // -------------------------------------------------------------------------
  // Pagine tra una Portata e l'altra: titolo, regole, carte nuove

  function renderPagina() {
    const box = $('.ct-pagina');
    const p = v.pagina;
    box.hidden = !p;
    if (!p) return metti(box, '');
    const cartona = (tipo) => `<div class="ct-carta enorme" style="--k:${CARTE[tipo].colore}">${faccia(tipo)}</div>`;
    let corpo;
    if (p.tipo === 'regole') corpo = `<h1>🍷 Ultimo Brindisi</h1>${TRE_REGOLE}`;
    else if (p.tipo === 'portata')
      corpo = `<div class="ct-titolo ${v.ultimaPortata ? 'gran' : ''}"><small>Portata ${v.portata} di ${v.portate}</small><h1>${v.ultimaPortata ? '🍷 ' : ''}${esc(v.nomePortata)}</h1>
        ${v.ultimaPortata ? '<p>🏆 Il Calice Rubino è il <b>Calice Reale</b>: vale già 3 💎 in più!</p>' : ''}
        <p>${moneta(true)} ${v.portata > 1 ? 'Gettone nuovo per tutti' : 'Un gettone a testa'}: serve per unirsi al Brindisi di un altro</p>
        ${p.rincorsa.length ? `<p>${monete(2)} Rincorsa: due gettoni per ${persone(p.rincorsa)}</p>` : ''}</div>`;
    else if (p.tipo === 'tesori')
      corpo = `<h2>I Tesori: riempiono i Calici di rubini</h2><div class="ct-quattro">${p.carte.map(cartona).join('')}</div><p>Scoperti: <b>+1 💎 subito e peschi</b>. Coperti: <b>nessuno sa che cosa sono</b>.</p>`;
    else corpo = `<h2>🆕 Carta nuova!</h2><div class="ct-nuova">${cartona(p.carta)}<div><h1>${esc(CARTE[p.carta].nome)}</h1><p>${esc(CARTE[p.carta].spiega)}</p></div></div>`;
    if (metti(box, `<div class="ct-foglio schermo-entra">${corpo}</div><button class="btn ct-avanti" data-c="avanti">Avanti ▶</button>`)) sfx.whoosh();
  }

  // -------------------------------------------------------------------------
  // Fatti pubblici: scritta in basso, suoni e carte che volano

  const posto = (el) => {
    const r = el.getBoundingClientRect();
    const s = $('.ct').getBoundingClientRect();
    const k = s.width / W;
    return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
  };

  function vola(el, da, ms = 650) {
    if (!el || !da) return;
    const a = posto(el);
    const b = posto(da);
    el.animate(
      [
        { transform: `translate(${b.x + b.w / 2 - a.x - a.w / 2}px, ${b.y + b.h / 2 - a.y - a.h / 2}px) scale(0.6)`, opacity: 0.4 },
        { transform: `translate(${(b.x - a.x) * 0.4}px, ${(b.y - a.y) * 0.4 - 90}px) scale(1.25)`, opacity: 1, offset: 0.55 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: ms, easing: 'ease-out' },
    );
  }

  // Le carte pescate volano dal mazzo alla riga di chi pesca, coperte.
  function volaPescata(id, quante, attesa = 0) {
    const riga = righe.get(id);
    const mazzo = $('.ct-pile .ct-arte');
    if (!riga || !mazzo) return;
    const a = posto(mazzo);
    const b = posto(riga.querySelector('.ct-carte') || riga);
    for (let k = 0; k < quante; k++) {
      const el = document.createElement('div');
      el.className = 'ct-pescata';
      el.innerHTML = arte('dorso');
      el.style.cssText = `left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px`;
      $('.ct').appendChild(el);
      const dx = b.x + b.w / 2 - a.x - a.w / 2;
      const dy = b.y + b.h / 2 - a.y - a.h / 2;
      el.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + 60}px) scale(1.9) rotate(200deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.5) rotate(360deg)`, opacity: 0.6 },
        ],
        { duration: 800, delay: attesa + k * 140, easing: 'ease-in-out', fill: 'backwards' },
      ).onfinish = () => el.remove();
    }
    setTimeout(() => sfx.lancio(), attesa);
  }

  function piuUno(id) {
    const el = righe.get(id);
    if (!el) return;
    const s = document.createElement('span');
    s.className = 'ct-piu';
    s.textContent = '+1 💎';
    el.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }

  function racconta(e) {
    const chi = e.chi != null && !Array.isArray(e.chi) ? e.chi : null;
    const riga = (testo) => (diario = `<div class="ct-fatto">${chi ? testa(chi) : ''}<p>${testo}</p></div>`);
    const ultimaCarta = (i) => $('.ct-scena:not([hidden])') ? $(`.ct-fila .ct-carta:nth-child(${v.calici[i]?.n || 1})`) : $(`.ct-posto[data-i="${i}"] .ct-mini:last-child`);
    const T = (i) => tinta(i);
    switch (e.tipo) {
      case 'versa':
        riga(`${persona(chi)} versa ${e.coperta ? '<b>🎴 una carta coperta</b>' : `<b>${CARTE[e.carta].simbolo} ${esc(CARTE[e.carta].nome)}</b>`} nel ${T(e.calice)}${e.trabocca ? ' … ma trabocca!' : ''}${e.coperta ? '' : ' <em>+1 💎</em>'}`);
        if (!e.trabocca) vola(ultimaCarta(e.calice), righe.get(chi), stato.modalita === 'insieme' ? 480 : 700);
        if (e.coperta) sfx.lancio();
        else {
          sfx.moneta();
          piuUno(chi);
        }
        break;
      case 'lente':
        riga(`👁️ ${persona(chi)} sta scrutando il ${T(e.calice)}…`);
        $(`.ct-posto[data-i="${e.calice}"]`)?.animate([{ filter: 'none' }, { filter: 'brightness(1.8) drop-shadow(0 0 30px #7fdcff)' }, { filter: 'none' }], { duration: 1500 });
        sfx.ding();
        break;
      case 'giullare':
        riga(e.vuoto ? `🔀 Il Giullare di ${persona(chi)} non trova più niente da spostare` : `🔀 ${persona(chi)} ${e.scambio ? 'scambia le carte in cima di' : 'sposta la carta in cima da'} ${T(e.da)} ${e.scambio ? 'e' : 'a'} ${T(e.a)}`);
        if (!e.vuoto) {
          vola(ultimaCarta(e.a), $(`.ct-posto[data-i="${e.da}"] .ct-coppa`), 900);
          if (e.scambio) vola(ultimaCarta(e.da), $(`.ct-posto[data-i="${e.a}"] .ct-coppa`), 900);
        }
        sfx.whoosh();
        break;
      case 'vendi':
        riga(`💰 ${persona(chi)} vende un Colpo di Scena <em>+1 💎</em>`);
        piuUno(chi);
        sfx.moneta();
        break;
      case 'pesca':
        volaPescata(chi, e.quante, stato.modalita === 'insieme' ? 0 : 450);
        break;
      case 'soccorso':
        riga(`🍽️ Soccorso del Coppiere: ${persona(chi)} era senza carte e ne pesca 3`);
        break;
      case 'saltato':
        riga(`${persona(chi)} non ha niente da versare: si passa oltre`);
        break;
      case 'alzate':
        diario = `<div class="ct-fatto"><p>🍷 ${e.alzate.length > 1 ? `${e.alzate.length} Calici alzati: si bevono uno alla volta` : 'Un Calice alzato!'}</p></div>`;
        sfx.bip();
        break;
      case 'brinda':
        diario = `<div class="ct-fatto"><p>🍷 ${persone(e.chi)} ${e.chi.length > 1 ? 'alzano' : 'alza'} il ${T(e.calice)}</p></div>`;
        sfx.via();
        fx.scuoti(6);
        break;
      case 'scippo':
        sfx.zap();
        sfx.whoosh();
        fx.lampo('#e11d48', 0.5);
        fx.scuoti(18);
        break;
      case 'svela':
        if (e.bevitori.length) sfx.ding();
        sfx.rullo(RITMO.chiBeve);
        break;
      case 'caliceNuovo':
        diario = `<div class="ct-fatto"><p>🏆 Dalla riserva arriva un nuovo ${T(e.calice)}</p></div>`;
        $(`.ct-posto[data-i="${e.calice}"]`)?.animate([{ transform: 'translateY(-300px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.2,1.4,.4,1)' });
        break;
      case 'caliceTolto':
        diario = '<div class="ct-fatto"><p>La riserva è vuota: un Calice in meno sul tavolo!</p></div>';
        break;
      case 'ultimoCalice':
        sfx.rullo(1.5);
        break;
      case 'brindisiAnnullato':
        diario = '<div class="ct-fatto"><p>Il Brindisi è annullato</p></div>';
        break;
    }
  }

  // Il suono di ogni carta che si gira, e lo scoppio del verdetto.
  function suonaPasso() {
    const b = v.brindisi;
    if (!b || (v.fase !== 'rivelazione' && v.fase !== 'verdetto')) return void (suoniPasso = 0);
    if (v.fase === 'rivelazione' && b.svelate.length > suoniPasso) {
      suoniPasso = b.svelate.length;
      const s = b.svelate[suoniPasso - 1];
      const [x, y] = [640, 380];
      if (s.effetto === 'avvelena') {
        sfx.splash();
        fx.scuoti(10);
        fx.particelle(x, y, { n: 40, colori: ['#8b3dff', '#7dff5c', '#4c1d95'], grav: -200, vel: 420, dim: 20 });
      } else if (s.effetto === 'cura' || s.effetto === 'scudo') {
        sfx.ding();
        fx.anello(x, y, { colore: '#34f5a5', max: 340, vita: 0.7, lw: 16 });
      } else if (s.effetto === 'parato') {
        sfx.colpo();
        sfx.ding();
        fx.anello(x, y, { colore: '#34f5a5', max: 260, vita: 0.5, lw: 20 });
      } else if (s.effetto === 'raddoppia') {
        sfx.moneta();
        sfx.via();
        fx.particelle(x, y, { n: 70, colori: ['#ffd23f', '#fff', '#ffb71b'], vel: 800, forma: 'stella', dim: 22 });
      } else {
        sfx.punto(suoniPasso * 2);
        fx.particelle(x, y, { n: 18, colori: ['#ffd23f', '#ffefb0'], vel: 480 });
      }
    }
  }

  function suonaVerdetto() {
    const b = v.brindisi;
    if (!b?.esito || !b.brindatori.length) return void sfx.punto(2);
    if (b.esito.puro) {
      sfx.fanfara();
      fx.particelle(640, 420, { n: 90, colori: ['#ffd23f', '#ff4d6d', '#fff'], vel: 1000, forma: 'coriandolo', dim: 18 });
    } else {
      sfx.boom();
      sfx.fallimento();
      fx.scuoti(20);
      fx.particelle(640, 420, { n: 80, colori: ['#8b3dff', '#4c1d95', '#7dff5c'], grav: -120, vel: 600, dim: 34, vita: 1.6 });
    }
  }

  // -------------------------------------------------------------------------
  // Aggiornamento: si ridisegna solo quando è cambiato qualcosa di visibile

  function mostra() {
    const fasePrima = v?.fase;
    v = vistaTv(stato);
    renderCima();
    renderCalici();
    renderClassifica();
    renderPagina();
    renderScena();
    for (const e of v.eventi) if (e.n > ultimoEvento) racconta(e);
    ultimoEvento = stato.nEvento;
    renderDiario();
    suonaPasso();
    if (fasePrima === 'rivelazione' && v.fase === 'verdetto') suonaVerdetto();
    ultimoSecondo = null;
    aggiornaTempo();
  }

  function controllaCambi() {
    const nuova = [stato.q, stato.fase, stato.nEvento, stato.brindisi?.passo, stato.brindisi?.scippo, Object.keys(stato.scelte).length, Object.values(stato.scelte).filter((x) => x.confermata).length, Object.keys(stato.lenti).length].join('|');
    if (nuova === impronta) return;
    impronta = nuova;
    if (stato.fase === 'podio') {
      if (finita) return;
      finita = true;
      onSalva();
      return onPodio();
    }
    mostra();
    mandaViste();
    onSalva();
  }

  const CON_TEMPO = ['turno', 'scelta', 'brindisi', 'versaUltimo', 'sceltaUltimo'];

  function aggiornaTempo() {
    if (!CON_TEMPO.includes(stato.fase)) return;
    const resta = Math.max(0, stato.durata - stato.trascorso);
    const barra = $('.ct-barra i');
    if (barra) barra.style.transform = `scaleX(${resta / stato.durata})`;
    const sec = Math.ceil(resta);
    if (sec === ultimoSecondo) return;
    const primo = ultimoSecondo == null;
    ultimoSecondo = sec;
    const poco = resta <= 5;
    for (const el of ui.querySelectorAll('.ct-sec')) el.textContent = sec;
    $('.ct').classList.toggle('poco', poco && stato.fase !== 'brindisi');
    if (!primo && sec > 0 && (poco || stato.fase === 'brindisi')) sfx.tic();
  }

  // -------------------------------------------------------------------------
  // Comandi

  function avanti(q) {
    if (inPausa || !avantiPartita(stato, q)) return;
    sfx.click();
    controllaCambi();
  }

  function pausa(on, regole = false) {
    if (inPausa === on && !regole) return;
    inPausa = on;
    $('.pausa')?.remove();
    if (on) {
      const div = document.createElement('div');
      div.className = 'pausa ct-pausa schermo-entra';
      div.innerHTML = regole
        ? `<div class="pausa-card ct-ripasso"><h1>📖 Regole rapide</h1>${TRE_REGOLE}
            <div class="ct-elenco">${Object.keys(CARTE).map((t) => `<div style="--k:${CARTE[t].colore}">${arte(t)}<p><b>${esc(CARTE[t].nome)}</b>${esc(CARTE[t].testo)}</p></div>`).join('')}</div>
            <button class="btn" data-a="riprendi">▶ Riprendi</button></div>`
        : `<div class="pausa-card"><h1>⏸ Pausa</h1>
            <button class="btn" data-a="riprendi">▶ Riprendi</button>
            <button class="btn btn-3" data-a="regole">📖 Regole rapide</button>
            <button class="btn btn-3" data-a="lobby">🏠 Torna alla lobby</button></div>`;
      div.onclick = (e) => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'riprendi') pausa(false);
        else if (a === 'regole') pausa(true, true);
        else if (a === 'lobby') onLobby();
      };
      ui.appendChild(div);
    }
    mandaViste(true); // anche alla ripresa: i conti alla rovescia dei telefoni vanno rifatti
  }

  function sincronizzaGiocatori() {
    sincronizza(stato, [...giocatori.values()].map((p) => ({ id: p.id, collegato: p.bot || p.connesso })));
  }

  function rifaiTutto() {
    sincronizzaGiocatori();
    impronta = '';
    controllaCambi();
    if (!finita) mandaViste(true);
  }

  // -------------------------------------------------------------------------
  // Scena

  return {
    entra() {
      musica(false);
      renderScheletro();
      rifaiTutto();
    },
    esci() {
      for (const t of teste.values()) URL.revokeObjectURL(t.url);
      teste.clear();
      ui.innerHTML = '';
    },
    refresh: rifaiTutto,
    giocatoreCambiato: rifaiTutto,
    aggiorna(dt) {
      if (inPausa || finita) return;
      pilota(stato);
      passaTempo(stato, dt);
      controllaCambi();
      if (finita) return;
      aggiornaTempo();
      // il tempo che passa si salva ogni tanto, i cambi veri subito
      if (Math.abs(stato.trascorso - ultimoSalvataggio) >= 2) {
        ultimoSalvataggio = stato.trascorso;
        onSalva();
      }
    },
    disegna(g, t) {
      sfondoVelluto(g, t, stato.portata >= stato.portate);
    },
    input(id, msg) {
      const d = msg?.run === stato.id ? msg.d : null;
      if (!d || typeof d !== 'object' || inPausa || finita || !stato.giocatori[id]) return;
      if (d.tipo === 'mossa') applicaMossa(stato, id, d.mossa, d.q);
      else if (d.tipo === 'scelta') scegliMossa(stato, id, d.mossa, { conferma: !!d.conferma, q: d.q });
      else if (d.tipo === 'reazione') applicaReazione(stato, id, d.reazione, d.q);
      else if (d.tipo === 'ultimo') scegliUltimo(stato, id, { beve: !!d.beve, anello: !!d.anello }, d.q);
      else return;
      controllaCambi();
      mandaVista(id, true); // chi ha toccato riceve sempre la risposta, anche se la mossa non valeva
    },
    sys(id, d, capo) {
      if (capo && d.azione === 'avanti' && Number.isInteger(d.q)) avanti(d.q);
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
  };
}

// Il tavolo: velluto bordeaux (più dorato nell'ultima Portata) e luce di candela che trema.
export function sfondoVelluto(g, t, gran = false) {
  const luce = 1 + Math.sin(t * 2.1) * 0.02 + Math.sin(t * 5.3) * 0.012;
  const grd = g.createRadialGradient(640, 470, 60, 700, 540, 1250 * luce);
  grd.addColorStop(0, gran ? '#8a3a1e' : '#7d1f3d');
  grd.addColorStop(0.55, gran ? '#4f1522' : '#4a1029');
  grd.addColorStop(1, '#1c0613');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
}

