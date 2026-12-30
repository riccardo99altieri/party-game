// Le CPU di Ultimo Brindisi. Decidono solo da conoscenza(stato, id): tavolo pubblico, la loro
// mano, le carte versate da loro e quelle viste con la Lente. Mai le carte coperte altrui.
// Il ragionamento è quello di modalita-carte/04-BILANCIAMENTO-BOT-ED-ESEMPIO-PARTITA.md §2.

import {
  CARTE,
  BONUS_REALE,
  MAX_CARTE_CALICE,
  eIngrediente,
  eColpoDiScena,
  conoscenza,
  diTurno,
  reazioniPossibili,
  applicaMossa,
  applicaReazione,
  scegliMossa,
  scegliUltimo,
  mossaAutomatica,
} from './regole.js';

const VALORE_IGNOTA = 2.1; // rubini attesi da una carta coperta che non è un Veleno

// Stima un Calice dal fondo alla cima: quanto vale se è puro e quanto è probabile che sia avvelenato.
export function stimaCalice(io, calice) {
  let base = calice.reale ? BONUS_REALE : 0;
  let visibile = base;
  let doppi = 0;
  // probabilità dei quattro stati del liquido
  let st = { puro: 1, scudo: 0, mio: 0, altrui: 0 };
  let sotto = null; // la carta risolta qui sotto (null = ignota), per gli Specchi
  let ignote = 0;
  calice.carte.forEach((c, i) => {
    let tipo = c.tipo;
    if (tipo === 'specchio' && i > 0) tipo = sotto;
    sotto = tipo;
    const p = tipo === 'veleno' ? 1 : tipo ? 0 : visibile >= 4 ? 0.45 : 0.35;
    if (tipo) {
      base += CARTE[tipo].valore;
      if (!c.coperta) visibile += CARTE[tipo].valore;
      if (tipo === 'elisir_x2') doppi++;
    } else {
      ignote++;
      base += VALORE_IGNOTA;
    }
    if (tipo === 'antidoto') st = curato(st);
    else if (p > 0) {
      const colpito = st.puro + st.mio + st.altrui;
      const mio = c.autore === io;
      st = {
        puro: st.puro * (1 - p) + st.scudo * p,
        scudo: st.scudo * (1 - p),
        mio: st.mio * (1 - p) + (mio ? colpito * p : 0),
        altrui: st.altrui * (1 - p) + (mio ? 0 : colpito * p),
      };
    }
  });
  const probVeleno = st.mio + st.altrui;
  const valoreAtteso = base * (1 + doppi);
  return { valoreAtteso, probVeleno, mio: st.mio, ignote, guadagno: (1 - probVeleno) * valoreAtteso - 2 * probVeleno };
}

// Un Antidoto pulisce il Calice avvelenato (torna puro, senza scudo) o mette lo scudo se era puro.
const curato = (st) => ({ puro: st.mio + st.altrui, scudo: st.puro + st.scudo, mio: 0, altrui: 0 });

const migliore = (arr, voto) => arr.reduce((m, x) => (m == null || voto(x) > voto(m) ? x : m), null);

// Le stime con l'errore di chi ragiona a occhio: grande nel principiante, piccolo nel bravo.
function stime(v, cpu) {
  return v.calici.map((c) => {
    if (!c) return null;
    const s = stimaCalice(v.id, c);
    return { ...s, n: c.carte.length, voto: s.guadagno + cpu.errore(cpu.per(1.6, 0.6, 0.2)) };
  });
}

// La mossa al proprio turno (o nella scelta comune di "Tutti insieme").
export function decidiMossa(v, cpu) {
  if (v.ultimo) return versaNellUltimo(v, cpu);
  const { puoi, mano } = v;
  const s = stime(v, cpu);
  const bere = migliore(puoi.brindaIn, (i) => s[i].voto);
  const brinda = (calice) => ({ tipo: 'brinda', calice });
  if (puoi.obbligo === 'mano') return brinda(bere);

  const carte = (tipo) => mano.filter((c) => c.tipo === tipo);
  const una = (...tipi) => mano.find((c) => tipi.includes(c.tipo));
  const giullare = una('giullare') && mossaGiullare(v, s, una('giullare'), cpu);
  if (puoi.obbligo === 'pieni') return s[bere].voto < 0 && giullare ? giullare : brinda(bere);

  // 1. Bere quando conviene
  if (v.modalita === 'insieme') {
    // all'ultimo momento può cadere un Veleno, e il tesoro si divide
    const buoni = puoi.brindaIn.filter((i) => {
      const p = s[i].probVeleno + (1 - s[i].probVeleno) * 0.15;
      return ((1 - p) * s[i].valoreAtteso) / 2 - 2 * p + (s[i].voto - s[i].guadagno) / 2 >= 1.5;
    });
    if (buoni.length && cpu.prob(0.3)) return brinda(cpu.scegli(buoni));
    if (puoi.aspetta) return giullare || { tipo: 'aspetta' };
  } else if (bere != null && s[bere].voto >= (mano.length <= 1 ? 1 : 2)) return brinda(bere);

  const versa = (carta, calice, coperta) => ({ tipo: 'versa', uid: carta.uid, calice, coperta: coperta || carta.tipo === 'veleno' });

  // 2. Piazzare una trappola
  const veleno = una('veleno');
  if (veleno && mano.length >= 2) {
    const prede = puoi.versaIn.filter((i) => s[i].n >= 1 && s[i].valoreAtteso >= 2 && s[i].probVeleno < 0.6 && s[i].mio < 0.5);
    if (prede.length && cpu.prob(cpu.per(0.5, 0.65, 0.8))) return versa(veleno, migliore(prede, (i) => s[i].valoreAtteso), true);
  }

  // 3. Purificare un Calice ricco e sospetto, per berselo dopo
  const antidoto = una('antidoto');
  if (antidoto) {
    const sospetti = puoi.versaIn.filter((i) => s[i].valoreAtteso >= 5 && s[i].probVeleno >= 0.4 && s[i].mio < 0.5);
    if (sospetti.length) return versa(antidoto, migliore(sospetti, (i) => s[i].valoreAtteso), true);
  }

  // 5. Lente e Giullare
  const lente = una('lente');
  if (lente && puoi.lenteIn.length) {
    const i = migliore(puoi.lenteIn, (x) => s[x].ignote);
    if (s[i].ignote >= 2 || (s[i].ignote && cpu.prob(0.4))) return { tipo: 'lente', uid: lente.uid, calice: i };
  }
  if (giullare) return giullare;

  // 4. Bluff col Tesoro piccolo, o costruzione
  if (puoi.versaIn.length) {
    const ricco = migliore(puoi.versaIn, (i) => s[i].valoreAtteso);
    const pulito = migliore(puoi.versaIn, (i) => s[i].valoreAtteso * (1 - s[i].probVeleno) - 6 * s[i].probVeleno);
    const grossa = una('corona_4', 'elisir_x2');
    if (grossa && mano.length >= 4 && cpu.prob(0.5)) return versa(grossa, pulito, cpu.prob(0.6));
    if (veleno && una('rubino_3')) return versa(una('rubino_3'), cpu.scegli(puoi.versaIn), false);
    const piccola = una('goccia_1', 'calice_2');
    if (piccola) {
      const bluff = mano.length >= 3 && cpu.prob(0.25);
      return versa(piccola, bluff ? ricco : cpu.scegli(puoi.versaIn), bluff);
    }
    const furba = una('mano_lesta', 'specchio');
    if (furba) return versa(furba, ricco, mano.length >= 4 && cpu.prob(0.5));
    const altra = mano.find((c) => eIngrediente(c.tipo) && c.tipo !== 'veleno');
    if (altra) return versa(altra, pulito, false);
  }
  const scena = mano.find((c) => eColpoDiScena(c.tipo));
  if (puoi.vendi && scena) return { tipo: 'vendi', uid: scena.uid };
  if (veleno && puoi.versaIn.length) return versa(carte('veleno')[0], cpu.scegli(puoi.versaIn), true);
  return bere != null ? brinda(bere) : null;
}

// Sposta un sospetto lontano da un Calice ricco, o il proprio Veleno su uno che sta per essere bevuto.
function mossaGiullare(v, s, carta, cpu) {
  const attivi = v.calici.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
  const cima = (i) => v.calici[i].carte[v.calici[i].carte.length - 1];
  for (const da of v.puoi.giullareDa) {
    const c = cima(da);
    if (c.autore === v.id && c.tipo === 'veleno') {
      const quasi = attivi.filter((i) => i !== da && s[i].n === MAX_CARTE_CALICE - 1 && s[i].valoreAtteso > s[da].valoreAtteso);
      if (quasi.length) return { tipo: 'giullare', uid: carta.uid, da, a: cpu.scegli(quasi) };
    }
  }
  const sospetti = v.puoi.giullareDa.filter((i) => s[i].n >= 3 && s[i].valoreAtteso >= 5 && cima(i).tipo === null && s[i].probVeleno >= 0.35);
  if (!sospetti.length || !cpu.prob(0.6)) return null;
  const da = migliore(sospetti, (i) => s[i].valoreAtteso);
  const a = migliore(attivi.filter((i) => i !== da), (i) => -s[i].valoreAtteso);
  return { tipo: 'giullare', uid: carta.uid, da, a };
}

// Uno dei quattro versamenti dell'Ultimo Calice.
function versaNellUltimo(v, cpu) {
  const { calice } = v.ultimo;
  const s = stimaCalice(v.id, v.calici[calice]);
  const veleno = v.mano.find((c) => c.tipo === 'veleno');
  if (veleno && s.valoreAtteso >= 2 && s.mio < 0.5 && cpu.prob(0.5)) return { tipo: 'versa', uid: veleno.uid, calice, coperta: true };
  const tesori = v.mano.filter((c) => CARTE[c.tipo].famiglia === 'tesoro');
  const altre = v.mano.filter((c) => eIngrediente(c.tipo) && c.tipo !== 'veleno');
  const carta = cpu.scegli(tesori.length ? tesori : altre.length ? altre : [veleno]);
  return { tipo: 'versa', uid: carta.uid, calice, coperta: carta.tipo === 'veleno' || cpu.prob(0.4) };
}

// Durante i 7 secondi: 'scippo', 'anello', 'unisciti' oppure null.
export function decidiReazione(v, cpu) {
  const c = v.calici[v.brindisi.calice];
  const s = stimaCalice(v.id, c);
  const sbaglio = cpu.errore(cpu.per(1.2, 0.5, 0.2));
  const beve = v.brindisi.brindatori.includes(v.id);
  if (beve) return v.reazioni.anello && s.probVeleno > 0.2 ? 'anello' : null;
  const quanti = v.brindisi.brindatori.length;
  if (v.reazioni.scippo && s.guadagno + sbaglio >= 5) return 'scippo';
  if (s.mio > 0.5) return null; // sa di averlo avvelenato
  if (v.reazioni.anello && s.valoreAtteso / quanti >= 6) return 'anello';
  const unirsi = (1 - s.probVeleno) * Math.min(6, s.valoreAtteso / quanti / 2) - 2 * s.probVeleno;
  return v.reazioni.unisciti && unirsi + sbaglio >= 1.5 ? 'unisciti' : null;
}

// Bere o passare l'Ultimo Calice.
export function decidiUltimo(v, cpu) {
  const s = stimaCalice(v.id, v.calici[v.ultimo.calice]);
  const anello = v.mano.some((c) => c.tipo === 'anello');
  if (s.mio > 0.5) return { beve: false };
  if (anello && s.probVeleno > 0.2) return { beve: true, anello: true };
  const conviene = (1 - s.probVeleno) * Math.min(10, s.valoreAtteso) - 2 * s.probVeleno;
  return { beve: conviene + cpu.errore(cpu.per(1, 0.4, 0.1)) > cpu.caso() };
}

// ---------------------------------------------------------------------------
// Il pilota: a ogni fase dà a ogni CPU un tempo umano e, quando arriva, la fa giocare.
// cervello(id) restituisce la cpu di quel giocatore (creaCpu) oppure null se è una persona.
// Si può chiamare a ogni fotogramma: la decisione vera si calcola una volta sola.

export function creaPilota(cervello) {
  let q = null;
  let piani = new Map();

  function pianifica(stato) {
    q = stato.q;
    piani = new Map();
    const metti = (id, min, max) => {
      const cpu = cervello(id);
      if (cpu) piani.set(id, cpu.pensa(min, max));
    };
    if (stato.fase === 'turno' || stato.fase === 'versaUltimo') metti(diTurno(stato), 2, 3.6); // 0,8 s se ne vanno per la carta che vola
    else if (stato.fase === 'scelta') stato.ordine.forEach((id) => metti(id, 3, 9));
    else if (stato.fase === 'brindisi') stato.ordine.forEach((id) => metti(id, 1.5, 5));
    else if (stato.fase === 'sceltaUltimo') stato.ordine.forEach((id) => metti(id, 2, 7));
  }

  function gioca(stato, id) {
    const cpu = cervello(id);
    if (!cpu || !stato.giocatori[id]?.dentro) return false;
    if (stato.fase === 'brindisi') {
      const r = reazioniPossibili(stato, id);
      if (!r.unisciti && !r.anello && !r.scippo) return false;
      const scelta = decidiReazione(conoscenza(stato, id), cpu);
      return !!scelta && applicaReazione(stato, id, scelta).ok;
    }
    const v = conoscenza(stato, id);
    if (stato.fase === 'sceltaUltimo') return scegliUltimo(stato, id, decidiUltimo(v, cpu)).ok;
    const mossa = decidiMossa(v, cpu);
    const prova = (m) => (stato.fase === 'scelta' ? scegliMossa(stato, id, m, { conferma: true }) : applicaMossa(stato, id, m)).ok;
    return prova(mossa) || prova(mossaAutomatica(stato, id));
  }

  // Restituisce true se almeno una CPU ha fatto qualcosa.
  return function passo(stato) {
    if (stato.q !== q) pianifica(stato);
    let fatto = false;
    const { trascorso } = stato;
    for (const [id, quando] of piani) {
      if (trascorso < quando) continue;
      piani.delete(id);
      fatto = gioca(stato, id) || fatto;
      if (stato.q !== q) break; // la fase è cambiata: i piani vecchi non valgono più
    }
    return fatto;
  };
}
