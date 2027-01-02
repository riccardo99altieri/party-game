// Ultimo Brindisi sul telefono: la mano segreta, i Calici in piccolo e i pulsanti del momento.
// Riceve solo la propria vista (vistaTelefono in regole.js) e manda indietro le mosse.

import { CARTE, CALICI, eIngrediente } from './regole.js';
import { calice, faccia, arte, moneta, monete, esc, elenco } from './disegni.js';
import { creaPesca } from './pesca.js';

// Le carte già pescate: restano in memoria anche se la schermata si chiude per la pausa.
const giaPescate = {};

// api: { io: { id }, invia(d), sys(d), vibra(v), ora() }
// La stessa vista può arrivare più volte: si ridisegna solo quello che cambia.
export function montaCarte(el, api) {
  let v = null;
  let sel = nuova(); // la mossa che si sta componendo
  let inviata = null; // fase (q) in cui abbiamo già mandato una mossa: evita i doppi tocchi
  let vibrato = '';
  let lenteChiusa = null;
  let timer = null;
  let trascina = null;
  let tira = null; // la carta che il dito sta tirando su dal mazzo
  let spiegone = false; // la scheda che spiega il gettone è aperta?
  let ultimaPescata = 0;
  const inVolo = new Set(); // carte pescate che stanno ancora volando verso la mano
  const pesca = creaPesca(giaPescate);
  const adesso = () => performance.now() / 1000;

  function nuova() {
    return { uid: null, coperta: null, calice: null, da: null, a: null, vendi: false, brinda: null, sicuro: false };
  }

  const io = api.io.id;
  const nome = (id) => v.nomi[id]?.nome ?? 'qualcuno';
  const persona = (id) => `<b style="color:${v.nomi[id]?.colore ?? '#fff'}">${id === io ? 'tu' : esc(nome(id))}</b>`;
  const persone = (ids) => elenco(ids.map(persona));
  const nomeCalice = (i) => (v.calici[i]?.reale ? 'Reale' : CALICI[i].nome);
  const tinta = (i) => `<b style="color:${CALICI[i].colore}">${nomeCalice(i)}</b>`;
  const carta = () => v.mano.find((c) => c.uid === sel.uid) || null;
  const insieme = () => v.modalita === 'insieme';
  // Posso comporre e mandare una mossa adesso?
  const tocca = () => v.dentro && inviata !== v.q && (v.tocca || (v.fase === 'scelta' && !v.scelta.confermata));

  el.innerHTML = `
    <div class="tel-carte">
      <div class="tc-barra"></div>
      <div class="tc-stato"></div>
      <div class="tc-corpo"></div>
      <div class="tc-azione"></div>
      <div class="tc-mano"></div>
      <div class="tc-lente" hidden></div>
      <div class="tc-spiegone" hidden></div>
    </div>`;
  const radice = el.firstElementChild;
  const $ = (s) => radice.querySelector(s);

  function metti(box, html) {
    if (box._html === html) return;
    box._html = html;
    box.innerHTML = html;
  }

  // -------------------------------------------------------------------------
  // Pezzi

  function renderBarra() {
    metti(
      $('.tc-barra'),
      `<span class="tc-punti">💎 <b>${v.punti ?? '🤫'}</b></span>
       ${v.dentro ? `<button class="tc-gettone ${v.gettoni ? '' : 'speso'}" data-az="gettone">${monete(v.gettoni)}<b>${v.gettoni > 1 ? `${v.gettoni} gettoni` : v.gettoni ? 'Gettone' : 'Gettone usato'}</b><i>?</i></button>` : ''}
       <span>🃏 ${v.mano.length - pesca.daPescare(v).length}/5</span>`,
    );
  }

  // -------------------------------------------------------------------------
  // Il gettone: serve solo per bere dal Calice alzato da un altro

  const quandoTorna = () => (v.ultimaPortata ? 'È l’ultima Portata: non ne arrivano altri' : 'Ne avrai uno nuovo alla prossima Portata');

  function renderSpiegone() {
    const box = $('.tc-spiegone');
    box.hidden = !spiegone;
    if (!spiegone) return metti(box, '');
    const c = v.gettoni > 0;
    metti(
      box,
      `<div class="tc-scheda">
        <div class="tc-scheda-monete">${monete(v.gettoni, 'grande')}</div>
        <h2>${c ? (v.gettoni > 1 ? `Hai ${v.gettoni} gettoni` : 'Hai il gettone') : 'Gettone già usato'}</h2>
        <p>${c ? `Puoi unirti a <b>${v.gettoni > 1 ? `${v.gettoni} Brindisi` : 'un Brindisi'}</b> in questa Portata` : quandoTorna()}</p>
        <ul>
          <li><em>🥂</em><span><b>Alza un altro</b>Hai 7 secondi per unirti</span><strong class="costa">1 gettone</strong></li>
          <li><em>🍷</em><span><b>Alzi tu</b>Quando tocca a te, da 2 carte in su</span><strong>gratis</strong></li>
          ${v.mano.some((x) => x.tipo === 'anello') ? '<li><em>🛡️</em><span><b>Usi l’Anello</b>Ti unisci senza gettone</span><strong>gratis</strong></li>' : ''}
          <li><em>🍾</em><span><b>Ultimo Calice</b>Ognuno sceglie se bere</span><strong>gratis</strong></li>
        </ul>
        <p class="tc-chiudi">Tocca per chiudere</p></div>`,
    );
  }

  // All'inizio di ogni Portata, e sotto i pulsanti del Brindisi: a che punto è il mio gettone.
  const avviso = (pronto, titolo, testo) => `<div class="tc-avviso ${pronto ? '' : 'speso'}">${moneta(pronto)}<p><b>${titolo}</b>${testo}</p></div>`;

  // -------------------------------------------------------------------------
  // Il mazzo: le carte nuove si tirano su col dito

  function mazzo() {
    const n = pesca.daPescare(v).length;
    return `<div class="tc-pesca"><div class="tc-mazzo" data-mazzo style="--s:${Math.min(n, 5)}"><i>${arte('dorso')}</i><i>${arte('dorso')}</i><i class="cima">${arte('dorso')}</i>${n > 1 ? `<b>${n}</b>` : ''}</div><p><b>PESCA${n > 1 ? ` ${n} CARTE` : ''}!</b>👆 Tocca il mazzo<br>o trascina giù la carta</p></div>`;
  }

  // da: il rettangolo da cui parte la carta (il dito, o la cima del mazzo)
  function pescaUna(da = null, daSola = false) {
    const quante = pesca.daPescare(v).length;
    const partenza = da || ($('.tc-mazzo .cima') || $('.tc-carta.dietro'))?.getBoundingClientRect();
    const uid = pesca.prendi(v, adesso(), daSola);
    if (uid == null) return;
    // Una carta sola si guarda con calma; se sono tante si va spediti.
    const conCalma = quante === 1 && adesso() - ultimaPescata > 1.5;
    ultimaPescata = adesso();
    if (!daSola) api.vibra(25);
    if (partenza) inVolo.add(uid);
    render();
    if (inVolo.has(uid)) vola(uid, partenza, conCalma);
  }

  function vola(uid, da, conCalma) {
    const c = v.mano.find((x) => x.uid === uid);
    const posto = $(`.tc-carta[data-uid="${uid}"]`);
    const fine = () => {
      if (!inVolo.delete(uid) || !v) return;
      $(`.tc-carta[data-uid="${uid}"]`)?.classList.remove('vola');
      renderManoSePuoi();
    };
    if (!c || !posto) return fine();
    // offset*: la misura vera, senza la rotazione del ventaglio
    const r = posto.getBoundingClientRect();
    const [w, h] = [posto.offsetWidth, posto.offsetHeight];
    const [x, y] = [r.left + r.width / 2 - w / 2, r.top + r.height / 2 - h / 2];
    const el = document.createElement('div');
    el.className = 'tc-volo';
    el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    el.innerHTML = `<div class="dorso">${arte('dorso')}</div><div class="tc-carta" style="--k:${CARTE[c.tipo].colore};--r:0deg">${faccia(c.tipo)}</div>`;
    radice.appendChild(el);
    const dx = da.left + da.width / 2 - (x + w / 2);
    const dy = da.top + da.height / 2 - (y + h / 2);
    const su = { x: innerWidth / 2 - (x + w / 2), y: innerHeight * 0.46 - (y + h / 2) };
    const P = 'perspective(900px)';
    const passi = conCalma
      ? [
          { transform: `${P} translate(${dx}px, ${dy}px) scale(1) rotateY(180deg)` },
          { transform: `${P} translate(${su.x}px, ${su.y}px) scale(2) rotateY(0deg)`, offset: 0.35, easing: 'linear' },
          { transform: `${P} translate(${su.x}px, ${su.y}px) scale(2.06) rotateY(0deg)`, offset: 0.75, easing: 'ease-in' },
          { transform: `${P} translate(0, 0) scale(1) rotateY(0deg)` },
        ]
      : [
          { transform: `${P} translate(${dx}px, ${dy}px) scale(1) rotateY(180deg)` },
          { transform: `${P} translate(${dx * 0.4}px, ${dy * 0.5 - 20}px) scale(1.35) rotateY(60deg)`, offset: 0.55 },
          { transform: `${P} translate(0, 0) scale(1) rotateY(0deg)` },
        ];
    const a = el.animate(passi, { duration: conCalma ? 1350 : 420, easing: 'ease-out', fill: 'both' });
    const arrivata = () => {
      el.remove();
      fine();
    };
    a.onfinish = arrivata;
    setTimeout(arrivata, (conCalma ? 1350 : 420) + 500); // se il telefono blocca le animazioni, la carta non resta invisibile
  }

  const piena = () => radice.classList.contains('piena');
  const renderManoSePuoi = () => !piena() && renderMano();

  // Che cosa sta succedendo, in una riga. Il conto alla rovescia lo aggiorna il timer.
  function testoStato() {
    const chi = v.diTurno;
    const sec = '<i class="tc-sec"></i>';
    switch (v.fase) {
      case 'turno':
        if (v.tocca) return ['mio', v.puoi.obbligo ? `🍷 Devi alzare un Calice! ${sec}` : `✨ TOCCA A TE! ${sec}`];
        return ['', `🕯️ Turno di ${persona(chi)}: guarda pure le tue carte`];
      case 'scelta':
        if (v.scelta?.confermata) return ['', 'Fatto! Guarda la TV 👀'];
        return ['mio', v.puoi.obbligo ? `🍷 Devi alzare un Calice! ${sec}` : `🎭 Scegli la tua mossa! ${sec}`];
      case 'versaUltimo':
        return v.tocca ? ['mio', `🍾 Versa nell’Ultimo Calice! ${sec}`] : ['', `🍾 Ultimo Calice: versa ${persona(chi)}`];
      case 'giro':
        return ['', nota() || 'Guarda la TV 👀'];
      case 'pagine':
        return ['', '👀 Guarda la TV: si apparecchia la tavola'];
      default:
        return ['', 'Guarda la TV 👀'];
    }
  }

  // Solo quello che riguarda me, durante la risoluzione di "Tutti insieme".
  function nota() {
    const n = v.nota;
    if (!n) return null;
    if (n.tipo === 'versata') return `La tua carta è nel Calice ${tinta(n.calice)}`;
    if (n.tipo === 'trabocca') return `Il Calice ${tinta(n.calice)} trabocca: la tua carta è andata persa`;
    if (n.tipo === 'giullare') return 'Il tuo Giullare ha colpito 🔀';
    if (n.tipo === 'giullareVuoto') return 'Il tuo Giullare non ha trovato niente da spostare';
    if (n.tipo === 'vendita') return '💰 Venduta: +1 💎';
    if (n.tipo === 'lente') return `👁️ Hai sbirciato il Calice ${tinta(n.calice)}`;
    return null;
  }

  // In quali Calici ha senso toccare, con quello che ho scelto finora.
  function caliciAdatti() {
    const c = carta();
    if (!c) return { ok: v.puoi.brindaIn, perche: 'brinda' };
    if (sel.vendi) return { ok: [], perche: '' };
    if (eIngrediente(c.tipo)) return { ok: v.puoi.versaIn, perche: 'versa' };
    if (c.tipo === 'lente') return { ok: v.puoi.lenteIn, perche: 'lente' };
    if (c.tipo === 'giullare') return sel.da == null ? { ok: v.puoi.giullareDa, perche: 'da' } : { ok: v.calici.map((x, i) => (x ? i : -1)).filter((i) => i >= 0 && i !== sel.da), perche: 'a' };
    return { ok: [], perche: '' };
  }

  function renderCalici() {
    const { ok, perche } = caliciAdatti();
    const attivo = tocca();
    metti(
      $('.tc-corpo'),
      `<div class="tc-calici" style="--n:${v.calici.filter(Boolean).length}">${v.calici
        .map((c, i) => {
          if (!c) return '';
          const scelto = [sel.calice, sel.brinda, sel.da, sel.a].includes(i);
          const buono = attivo && ok.includes(i) && (carta() || c.brindabile);
          return `<button class="tc-calice ${scelto ? 'on' : ''} ${buono && perche !== 'brinda' ? 'buono' : ''} ${attivo && carta() && !buono && !scelto ? 'no' : ''}" data-calice="${i}" style="--c:${c.colore}">
            ${calice(i, { livello: Math.min(1, c.n / 5) * 0.9, reale: c.reale, uso: 'tel' })}
            <b>${c.reale ? 'Reale' : c.nome}</b>
            <span>${c.pieno ? '🌊 pieno' : `${c.n}/5`}</span>
            <small>${c.visibili}💎${c.coperte ? ` +${c.coperte}🎴` : ''}</small>
          </button>`;
        })
        .join('')}</div>${sel.brinda != null && v.calici[sel.brinda] ? dentro(sel.brinda) : ''}`,
    );
  }

  // Le carte pubbliche di un Calice, dal fondo alla cima.
  function dentro(i) {
    const c = v.calici[i];
    if (!c.n) return '<div class="tc-dentro"><em>Questo Calice è ancora vuoto</em></div>';
    return `<div class="tc-dentro">${c.carte
      .map((x) => `<span class="${x.coperta ? 'coperta' : ''}" style="--c:${v.nomi[x.autoreId]?.colore ?? '#888'}">${x.coperta ? arte('dorso') : arte(x.carta)}<b>${x.coperta ? '?' : CARTE[x.carta].badge}</b><small>${esc(nome(x.autoreId))}</small></span>`)
      .join('')}</div>`;
  }

  const bottone = (azione, testo, classe = '') => `<button class="btn-tel ${classe}" data-az="${azione}">${testo}</button>`;

  function renderAzione() {
    const box = $('.tc-azione');
    const c = carta();
    const mio = tocca();
    const conferma = insieme() && v.fase === 'scelta';
    if (!v.dentro) return metti(box, '<p class="tc-guida">👋 Benvenuto al banchetto!<br><b>Giochi dalla prossima Portata.</b></p>');
    const avanti = v.capo === io && v.avanti && v.fase === 'pagine' ? bottone('avanti', 'Avanti ▶', 'secondario piccolo') : '';
    if (!c && sel.brinda == null && pesca.daPescare(v).length) return metti(box, mazzo() + avanti);
    if (v.fase === 'pagine' && !c && sel.brinda == null)
      return metti(box, avviso(true, v.gettoni > 1 ? `Hai ${v.gettoni} gettoni!` : 'Hai un gettone!', `Serve per bere quando <b>un altro</b> alza un Calice. ${v.gettoni > 1 ? 'Valgono' : 'Vale'} solo per questa Portata.`) + avanti);
    if (v.fase === 'scelta' && v.scelta.confermata) return metti(box, '<p class="tc-guida">✔ Mossa confermata.<br>Aspettiamo gli altri…</p>');
    if (sel.brinda != null && !c) {
      const i = sel.brinda;
      const si = mio && v.puoi.brindaIn.includes(i);
      if (!si) return metti(box, `<p class="tc-guida">${v.calici[i]?.brindabile ? 'Potrai alzarlo quando tocca a te' : 'Per brindare servono almeno 2 carte'}</p>${v.calici[i]?.brindabile ? (v.gettoni ? avviso(true, 'Se lo alza un altro', 'puoi unirti col tuo gettone') : avviso(false, 'Se lo alza un altro non puoi unirti', 'Hai già usato il gettone')) : ''}`);
      if (conferma) return metti(box, bottone('conferma', '✔ CONFERMA: 🍷 BRINDO!<small>gratis: non serve il gettone</small>', 'grande tc-brinda'));
      return metti(box, sel.sicuro ? `<div class="tc-due">${bottone('no', 'No, aspetta', 'secondario')}${bottone('brinda', '🍷 SÌ, BEVO!', 'tc-brinda')}</div>` : bottone('sicuro', '🍷 BRINDA A QUESTO CALICE!<small>gratis: non serve il gettone</small>', 'grande tc-brinda'));
    }
    if (!c) {
      if (mio && v.puoi.aspetta) return metti(box, `<p class="tc-guida">Calici tutti pieni: alzane uno, oppure</p>${bottone('aspetta', '✋ Aspetto')}`);
      return metti(box, `<p class="tc-guida">${mio ? (v.puoi.obbligo ? '👆 Tocca il Calice che vuoi bere' : v.fase === 'versaUltimo' ? '👇 Scegli una carta da versare' : '👇 Tocca una carta da giocare<br>👆 oppure un Calice da bere') : '👇 Tocca una carta per leggerla'}</p>`);
    }
    const k = CARTE[c.tipo];
    const spiega = `<p class="tc-spiega"><b>${esc(k.nome)}</b> ${esc(k.spiega)}</p>`;
    if (eIngrediente(c.tipo)) {
      const modi =
        c.tipo === 'veleno'
          ? '<div class="tc-modi uno"><button class="on" data-modo="coperta">🎭 <b>COPERTA</b><small>segreta</small></button></div>'
          : `<div class="tc-modi"><button class="${sel.coperta === false ? 'on' : ''}" data-modo="scoperta">👁️ <b>SCOPERTA</b><small>+1 💎 e peschi 1</small></button><button class="${sel.coperta ? 'on' : ''}" data-modo="coperta">🎭 <b>COPERTA</b><small>segreta</small></button></div>`;
      if (!mio) return metti(box, spiega + modi);
      if (!v.puoi.versaIn.length) return metti(box, `${spiega}<p class="tc-guida">${v.puoi.obbligo ? 'Adesso devi bere: tocca un Calice 👆' : 'I Calici sono tutti pieni'}</p>`);
      const pronta = sel.coperta != null && sel.calice != null;
      if (conferma && pronta) return metti(box, modi + bottone('conferma', `✔ CONFERMA: nel ${nomeCalice(sel.calice)}`, 'grande'));
      return metti(box, `${spiega}${modi}<p class="tc-guida">${sel.coperta == null ? 'Come la versi?' : '👆 Tocca il Calice dove versarla'}</p>`);
    }
    // Colpi di Scena
    const vendi = mio && v.puoi.vendi ? bottone(conferma && sel.vendi ? 'conferma' : 'vendi', conferma && sel.vendi ? '✔ CONFERMA: vendo' : '💰 Vendi (+1 💎 e pesca 1)', sel.vendi ? 'grande' : 'secondario piccolo') : '';
    if (k.famiglia === 'reazione') return metti(box, `${spiega}<p class="tc-guida">⚡ Si usa durante i Brindisi</p>${vendi}`);
    let guida = '';
    if (mio && !sel.vendi) {
      if (c.tipo === 'lente') guida = v.puoi.lenteIn.length ? '👆 Tocca il Calice da sbirciare' : 'Non ci sono carte coperte da sbirciare';
      else if (!v.puoi.giullareDa.length) guida = 'Non c’è niente da spostare';
      else guida = sel.da == null ? '👆 Da quale Calice prendo la cima?' : `Prendo dal ${tinta(sel.da)}. 👆 E dove la metto?`;
      if (conferma && sel.calice != null) return metti(box, bottone('conferma', `✔ CONFERMA: sbircio il ${nomeCalice(sel.calice)}`, 'grande') + vendi);
      if (conferma && sel.a != null) return metti(box, bottone('conferma', `✔ CONFERMA: ${nomeCalice(sel.da)} ➜ ${nomeCalice(sel.a)}`, 'grande') + vendi);
    }
    metti(box, `${spiega}${guida ? `<p class="tc-guida">${guida}</p>` : ''}${vendi}`);
  }

  function renderMano() {
    const soloVersare = v.fase === 'versaUltimo' && v.tocca;
    const sulMazzo = new Set(pesca.daPescare(v));
    metti(
      $('.tc-mano'),
      v.mano.length
        ? v.mano
            .map(
              (c, i) =>
                sulMazzo.has(c.uid)
                  ? `<button class="tc-carta dietro" data-pesca style="--r:${(i - (v.mano.length - 1) / 2) * 3}deg">👆</button>`
                  : `<button class="tc-carta ${inVolo.has(c.uid) ? 'vola' : ''} ${c.uid === sel.uid ? 'su' : ''} ${c.nuova ? 'nuova' : ''} ${soloVersare && !eIngrediente(c.tipo) ? 'no' : ''}" data-uid="${c.uid}" style="--k:${CARTE[c.tipo].colore};--r:${(i - (v.mano.length - 1) / 2) * 3}deg">${faccia(c.tipo)}</button>`,
            )
            .join('')
        : v.dentro
          ? '<p class="tc-guida">Non hai carte in mano</p>'
          : '',
    );
  }

  // -------------------------------------------------------------------------
  // Schermate a tutto telefono: Brindisi, Ultimo Calice, verdetto

  function renderBrindisi() {
    const b = v.brindisi;
    const { puoi } = b;
    const n = b.brindatori.length;
    const titolo =
      b.ruolo === 'brindatore'
        ? b.scippo === io
          ? '🦅 L’HAI SCIPPATO!'
          : '🍷 STAI BRINDANDO!'
        : b.ruolo === 'scippato'
          ? '🦅 TI HANNO SCIPPATO!'
          : `🍷 ${n > 3 ? `${b.brindatori.slice(0, 2).map(persona).join(', ')} e altri ${n - 2}` : persone(b.brindatori)} ${n > 1 ? 'BRINDANO' : 'BRINDA'}!`;
    let azioni = '';
    if (b.ruolo === 'scippato') azioni = `<p class="tc-guida">Il Calice adesso è di ${persone(b.brindatori)}. Speriamo sia avvelenato 😈</p>`;
    else {
      if (b.ruolo === 'imbucato') azioni += `<div class="tc-fatto">✔ ${b.anello ? 'TI SEI UNITO CON L’ANELLO!<small>Il gettone non si usa</small>' : `TI SEI UNITO!<small>Hai usato ${v.gettoni ? 'un gettone: te ne resta un altro' : `il gettone. ${quandoTorna()}`}</small>`}</div>`;
      else if (b.anello) azioni += '<div class="tc-fatto">🛡️ ANELLO INDOSSATO!</div>';
      if (puoi.unisciti) azioni += bottone('unisciti', `🥂 MI UNISCO AL BRINDISI!<small>${v.gettoni > 1 ? `usi 1 dei tuoi ${v.gettoni} gettoni` : v.ultimaPortata ? 'usi il tuo ultimo gettone' : 'usi il tuo gettone di questa Portata'}</small>`, 'grande tc-unisciti');
      if (b.ruolo === 'fuori' && !puoi.unisciti) azioni += avviso(false, 'Non puoi unirti: gettone già usato', quandoTorna());
      if (puoi.scippo) azioni += bottone('scippo', '🦅 SCIPPA IL CALICE!', 'grande tc-rosso');
      if (puoi.anello) azioni += bottone('anello', b.ruolo === 'brindatore' ? '🛡️ INDOSSA L’ANELLO PER QUESTO SORSO' : '🛡️ BEVI CON L’ANELLO!', 'grande tc-argento');
      if (b.ruolo === 'brindatore') azioni += '<p class="tc-guida">Vediamo chi si fida di te… 😏<br><small>Chi alza il Calice non usa il gettone</small></p>';
    }
    schermata(
      `<div class="tc-evento" style="--c:${CALICI[b.calice].colore}">
        <div class="tc-conto"><i class="tc-sec"></i></div>
        <h1>${titolo}</h1>
        <h2>Calice ${tinta(b.calice)} · ${v.calici[b.calice].visibili} 💎${v.calici[b.calice].coperte ? ` + ${v.calici[b.calice].coperte} copert${v.calici[b.calice].coperte > 1 ? 'e' : 'a'}` : ''}</h2>
        ${dentro(b.calice)}
        <div class="tc-pulsanti">${azioni}</div>
      </div>`,
    );
  }

  function renderSceltaUltimo() {
    const i = v.ultimo.calice;
    schermata(
      v.scelta?.confermata
        ? '<div class="tc-evento"><div class="tc-emoji">🤫</div><h1>Fatto!</h1><h2>Non dirlo a nessuno</h2></div>'
        : `<div class="tc-evento" style="--c:${CALICI[i].colore}">
            <div class="tc-conto"><i class="tc-sec"></i></div>
            <h1>🍾 Bevi l’Ultimo Calice?</h1>
            ${dentro(i)}
            <div class="tc-pulsanti">
              ${v.dentro ? `${bottone('bevo', '🍷 BEVO', 'grande tc-brinda')}${bottone('passo', '✋ PASSO', 'grande secondario')}${v.scelta?.anello ? bottone('bevoAnello', '🛡️ BEVO CON L’ANELLO', 'tc-argento') : ''}` : '<p class="tc-guida">Giochi dalla prossima Portata</p>'}
            </div>
            <p class="tc-guida">Puro: prendi tutto il Calice<br>Avvelenato: −2 💎</p>
          </div>`,
    );
  }

  const MOTIVI = {
    brindisi: 'Calice puro: tutto tuo!',
    imbucato: 'Ti sei imbucato bene 🥂',
    manoLesta: 'La tua Mano Lesta ha colpito 🦝',
    avvelenato: 'Eri tra i bevitori ☠️',
    anello: 'L’Anello ti ha salvato 🛡️',
    anelloProprio: 'L’Anello ti ha salvato 🛡️',
    bottino: 'Il tuo Veleno ha funzionato 😈',
    taglia: 'Il tuo Veleno ha funzionato 😈',
    kamikaze: 'Brindisi Kamikaze 💥',
  };

  function renderVerdetto() {
    const e = v.brindisi.esito;
    const mio = e.motivi.length > 0;
    const tipo = !mio ? '' : e.delta > 0 ? 'bene' : e.delta < 0 ? 'male' : '';
    const righe = e.motivi.map((m) => (m === 'diviso' ? `Hai diviso il Calice con ${persone(e.conChi)}` : MOTIVI[m]));
    const capo = v.capo === io && v.avanti;
    schermata(
      `<div class="tc-evento ${tipo}">
        <div class="tc-emoji">${e.puro ? '✨' : '☠️'}</div>
        <h1>${e.puro ? 'Era PURO!' : 'Era AVVELENATO!'}</h1>
        ${mio ? `<div class="tc-delta">${e.delta > 0 ? '+' : e.delta < 0 ? '−' : ''}${Math.abs(e.delta)} 💎</div>${righe.map((r) => `<p class="tc-guida">${r}</p>`).join('')}` : '<h2>Tu ne sei rimasto fuori</h2>'}
        ${capo ? bottone('avanti', 'Avanti ▶', 'secondario') : ''}
      </div>`,
    );
    if (mio && vibrato !== `v${v.q}`) {
      vibrato = `v${v.q}`;
      api.vibra(e.delta > 0 ? [50, 50, 120] : 250);
    }
  }

  function renderRivelazione() {
    const b = v.brindisi;
    const bevo = b.ruolo === 'brindatore' || b.ruolo === 'imbucato';
    schermata(`<div class="tc-evento" style="--c:${CALICI[b.calice].colore}"><div class="tc-emoji ${bevo ? 'trema' : ''}">${bevo ? '😬' : '👀'}</div><h1>${bevo ? 'Hai bevuto…' : 'Guarda la TV!'}</h1><h2>${bevo ? 'incrocia le dita!' : 'Si scopre che cosa c’era dentro'}</h2></div>`);
  }

  // Le schermate piene stanno al posto di Calici e mano.
  function schermata(html) {
    lasciaMazzo();
    radice.classList.add('piena');
    metti($('.tc-corpo'), html);
  }

  // -------------------------------------------------------------------------
  // La Lente: 5 secondi solo per i miei occhi

  function renderLente() {
    const box = $('.tc-lente');
    const l = v.lente;
    const aperta = !!l && lenteChiusa !== l.scade && api.ora() < l.scade;
    box.hidden = !aperta;
    if (!aperta) return metti(box, '');
    metti(
      box,
      `<div class="tc-lente-card"><h2>👁️ DENTRO IL CALICE ${esc(nomeCalice(l.calice)).toUpperCase()} <i class="tc-lsec"></i></h2>
        <ol>${[...l.carte].map((c, i) => `<li style="--k:${CARTE[c.tipo].colore}">${arte(c.tipo)}<b>${CARTE[c.tipo].badge} ${esc(CARTE[c.tipo].nome)}</b><small>${i === 0 ? 'fondo · ' : i === l.carte.length - 1 ? 'cima · ' : ''}${esc(nome(c.autore))}</small></li>`).reverse().join('')}</ol>
        <p>Tocca per chiudere</p></div>`,
    );
  }

  // -------------------------------------------------------------------------
  // Disegno generale e tempo

  function render() {
    radice.classList.remove('piena');
    renderBarra();
    const [classe, testo] = testoStato();
    $('.tc-stato').className = `tc-stato ${classe}`;
    metti($('.tc-stato'), `<div>${testo}</div>`);
    renderLente();
    renderSpiegone();
    if (v.fase === 'brindisi' && v.dentro) renderBrindisi();
    else if (v.fase === 'rivelazione') renderRivelazione();
    else if (v.fase === 'verdetto') renderVerdetto();
    else if (v.fase === 'sceltaUltimo') renderSceltaUltimo();
    else {
      renderCalici();
      renderAzione();
      renderMano();
    }
    aggiornaTempo();
  }

  function aggiornaTempo() {
    if (!v) return;
    if (!tira && pesca.scaduta(v, adesso())) pescaUna(null, true);
    const sec = Math.max(0, Math.ceil((v.scade - api.ora()) / 1000));
    for (const x of radice.querySelectorAll('.tc-sec')) if (x.textContent !== String(sec)) x.textContent = sec;
    radice.classList.toggle('poco', sec <= 5 && (tocca() || v.fase === 'sceltaUltimo'));
    if (v.lente) {
      const l = $('.tc-lsec');
      if (l) l.textContent = Math.max(0, Math.ceil((v.lente.scade - api.ora()) / 1000));
      if (!$('.tc-lente').hidden && api.ora() >= v.lente.scade) renderLente();
    }
  }

  // -------------------------------------------------------------------------
  // Comporre e mandare la mossa

  function mossa() {
    const c = carta();
    if (sel.brinda != null && !c) return { tipo: 'brinda', calice: sel.brinda };
    if (!c) return null;
    if (sel.vendi) return { tipo: 'vendi', uid: c.uid };
    if (eIngrediente(c.tipo)) {
      const dove = v.fase === 'versaUltimo' ? v.ultimo.calice : sel.calice; // nell'Ultimo Calice non c'è da scegliere
      return sel.coperta != null && dove != null ? { tipo: 'versa', uid: c.uid, calice: dove, coperta: sel.coperta } : null;
    }
    if (c.tipo === 'lente' && sel.calice != null) return { tipo: 'lente', uid: c.uid, calice: sel.calice };
    if (c.tipo === 'giullare' && sel.a != null) return { tipo: 'giullare', uid: c.uid, da: sel.da, a: sel.a };
    return null;
  }

  function manda(m) {
    if (!m || !tocca()) return;
    inviata = v.q;
    const scelta = v.fase === 'scelta';
    api.vibra(35);
    radice.classList.remove('scia');
    void radice.offsetWidth; // fa ripartire l'animazione
    radice.classList.add('scia');
    api.invia(scelta ? { tipo: 'scelta', q: v.q, mossa: m, conferma: true } : { tipo: 'mossa', q: v.q, mossa: m });
    sel = nuova();
    if (scelta) v.scelta.confermata = true;
    render();
  }

  // A turno la mossa completa parte subito; in "Tutti insieme" resta in bozza fino a CONFERMA.
  function completa() {
    const m = mossa();
    if (v.fase === 'scelta') {
      if (tocca()) api.invia({ tipo: 'scelta', q: v.q, mossa: m, conferma: false });
    } else if (m && m.tipo !== 'brinda') return manda(m);
    render();
  }

  function toccaCarta(uid) {
    const c = v.mano.find((x) => x.uid === uid);
    if (!c) return;
    api.vibra(10);
    const stessa = sel.uid === uid;
    sel = nuova();
    if (!stessa) {
      sel.uid = uid;
      if (c.tipo === 'veleno') sel.coperta = true;
    }
    completa();
  }

  function toccaCalice(i) {
    const c = carta();
    api.vibra(10);
    if (!c) {
      sel = { ...nuova(), brinda: sel.brinda === i ? null : i };
      return completa();
    }
    if (!tocca()) {
      sel = { ...nuova(), brinda: i };
      return render();
    }
    const { ok, perche } = caliciAdatti();
    if (sel.vendi || !ok.includes(i)) {
      // Calice dove quella carta non va: si passa a guardarlo (e magari a berlo)
      if (perche === 'a' && i === sel.da) sel.da = null;
      else sel = { ...nuova(), brinda: i };
      return completa();
    }
    if (perche === 'da') sel.da = i;
    else if (perche === 'a') sel.a = i;
    else sel.calice = i;
    completa();
  }

  function azione(a) {
    switch (a) {
      case 'gettone':
        spiegone = true;
        api.vibra(10);
        return renderSpiegone();
      case 'sicuro':
        sel.sicuro = true;
        api.vibra(20);
        return render();
      case 'no':
        sel = nuova();
        return render();
      case 'brinda':
      case 'conferma':
        return manda(mossa());
      case 'aspetta':
        return manda({ tipo: 'aspetta' });
      case 'vendi':
        sel = { ...nuova(), uid: sel.uid, vendi: true };
        return completa();
      case 'unisciti':
      case 'scippo':
      case 'anello':
        api.vibra(40);
        return api.invia({ tipo: 'reazione', q: v.q, reazione: a });
      case 'bevo':
      case 'bevoAnello':
      case 'passo':
        if (v.scelta?.confermata) return;
        api.vibra(40);
        api.invia({ tipo: 'ultimo', q: v.q, beve: a !== 'passo', anello: a === 'bevoAnello' });
        v.scelta = { confermata: true };
        return render();
      case 'avanti':
        return api.sys({ azione: 'avanti', q: v.q });
    }
  }

  radice.addEventListener('click', (e) => {
    if (!v) return;
    if (e.target.closest('.tc-lente')) {
      lenteChiusa = v.lente?.scade;
      return renderLente();
    }
    if (e.target.closest('.tc-spiegone')) {
      spiegone = false;
      return renderSpiegone();
    }
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.pesca != null) return pescaUna();
    if (b.dataset.az) azione(b.dataset.az);
    else if (b.dataset.modo) {
      sel.coperta = b.dataset.modo === 'coperta';
      api.vibra(10);
      completa();
    } else if (b.dataset.calice != null) toccaCalice(Number(b.dataset.calice));
    else if (b.dataset.uid && !trascina?.mosso) toccaCarta(Number(b.dataset.uid));
  });

  // Scorciatoia: si trascina la carta verso l'alto, sopra un Calice.
  radice.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-mazzo]')) return afferraMazzo(e);
    const b = e.target.closest('.tc-carta[data-uid]');
    trascina = b && tocca() ? { uid: Number(b.dataset.uid), id: e.pointerId, x: e.clientX, y: e.clientY, mosso: false, b, ombra: null, sopra: null } : null;
  });

  // Tirare su una carta: segue il dito coperta, e si gira quando la si lascia.
  function afferraMazzo(e) {
    if (tira || !pesca.daPescare(v).length) return;
    const r = $('.tc-mazzo .cima').getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'tc-tirata';
    el.innerHTML = arte('dorso');
    el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    radice.appendChild(el);
    $('.tc-mazzo').classList.add('preso');
    tira = { id: e.pointerId, x: e.clientX, y: e.clientY, el, lontano: 0 };
    api.vibra(10);
  }

  function muoviMazzo(e) {
    const dx = e.clientX - tira.x;
    const dy = e.clientY - tira.y;
    tira.lontano = Math.hypot(dx, dy);
    tira.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-18, Math.min(18, dx / 7))}deg) scale(${1 + Math.min(0.15, tira.lontano / 600)})`;
  }

  function lasciaMazzo(e = null) {
    const t = tira;
    if (!t) return;
    tira = null;
    const r = t.el.getBoundingClientRect();
    $('.tc-mazzo')?.classList.remove('preso');
    // Un tocco, o la carta portata via dal mazzo: pescata. Via di mezzo: torna al suo posto.
    if (e?.type === 'pointerup' && (t.lontano < 12 || t.lontano > 45)) {
      t.el.remove();
      return pescaUna(r);
    }
    t.el.animate([{ transform: t.el.style.transform || 'none' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }).onfinish = () => t.el.remove();
  }

  const caliceSotto = (e) => {
    const i = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-calice]')?.dataset.calice;
    return i == null ? null : Number(i);
  };

  function muovi(e) {
    if (tira?.id === e.pointerId) return muoviMazzo(e);
    const t = trascina;
    if (!t || e.pointerId !== t.id) return;
    if (!t.mosso) {
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 14) return;
      t.mosso = true;
      const r = t.b.getBoundingClientRect();
      t.ombra = t.b.cloneNode(true);
      t.ombra.className = 'tc-carta tc-ombra';
      t.ombra.style.cssText += `;width:${r.width}px;height:${r.height}px`;
      radice.appendChild(t.ombra);
      if (sel.uid !== t.uid) toccaCarta(t.uid);
    }
    t.ombra.style.left = `${e.clientX}px`;
    t.ombra.style.top = `${e.clientY}px`;
    const i = caliceSotto(e);
    if (i !== t.sopra) {
      t.sopra = i;
      for (const x of radice.querySelectorAll('[data-calice]')) x.classList.toggle('sotto', Number(x.dataset.calice) === i);
    }
  }

  function lascia(e) {
    if (tira?.id === e.pointerId) return lasciaMazzo(e);
    const t = trascina;
    if (!t || e.pointerId !== t.id) return;
    t.ombra?.remove();
    if (t.mosso) {
      const i = e.type === 'pointerup' ? caliceSotto(e) : null;
      if (i != null && carta()) toccaCalice(i);
      // il "click" che segue il trascinamento non deve deselezionare la carta
      setTimeout(() => (trascina = trascina === t ? null : trascina), 60);
    } else trascina = null;
  }

  window.addEventListener('pointermove', muovi);
  window.addEventListener('pointerup', lascia);
  window.addEventListener('pointercancel', lascia);
  timer = setInterval(aggiornaTempo, 200);

  return {
    aggiorna(nuovaVista) {
      const prima = v;
      v = nuovaVista;
      const cambiata = !prima || prima.q !== v.q;
      pesca.aggiorna(v, adesso());
      // La spiegazione non deve coprire il momento di scegliere.
      if (cambiata && (v.tocca || ['scelta', 'brindisi', 'sceltaUltimo'].includes(v.fase))) spiegone = false;
      // La carta scelta in anticipo resta scelta, se ce l'ho ancora; il resto si ricontrolla.
      if (sel.uid != null && !carta()) sel = nuova();
      if (cambiata) sel = { ...nuova(), uid: sel.uid, coperta: sel.coperta };
      else if (inviata === v.q && (v.tocca || (v.fase === 'scelta' && !v.scelta?.confermata))) inviata = null; // la mossa non è passata: si può rifare
      if (cambiata && v.dentro) {
        const mio = v.tocca || v.fase === 'scelta';
        if (mio) api.vibra(50);
        else if (v.fase === 'brindisi') api.vibra([40, 30, 40]);
        else if (v.fase === 'sceltaUltimo') api.vibra([60, 40, 60]);
      }
      render();
    },
    smonta() {
      clearInterval(timer);
      window.removeEventListener('pointermove', muovi);
      window.removeEventListener('pointerup', lascia);
      window.removeEventListener('pointercancel', lascia);
      el.innerHTML = '';
    },
  };
}
