// La pescata sul telefono: le carte arrivano già in mano dalle regole, ma restano "sul mazzo"
// finché il giocatore non le tira su col dito. Qui c'è solo la logica, senza DOM.
// Non ferma mai la partita: chi non pesca vede le carte arrivare da sole.

import { CARTE } from './regole.js';

// Dopo quanti secondi le carte arrivano da sole.
export const ATTESA_PESCA = 8;
export const ATTESA_PESCA_MIO_TURNO = 4;
export const PASSO_PESCA_AUTOMATICA = 0.35;

// Le fasi in cui Calici e mano sono coperti da una schermata piena: lì non si pesca.
const PIENE = ['brindisi', 'rivelazione', 'verdetto', 'sceltaUltimo'];

// memoria: { run, viste } può sopravvivere alla schermata (es. durante la pausa).
export function creaPesca(memoria = {}) {
  let scatta = Infinity; // quando (in secondi) la prossima carta arriva da sola
  let attese = new Set(); // le carte ancora sul mazzo all'ultimo aggiornamento
  let toccava = false;

  const daPescare = (v) => (v.dentro ? v.mano.filter((c) => !memoria.viste.has(c.uid)).map((c) => c.uid) : []);

  return {
    daPescare,

    // Da chiamare a ogni vista che arriva. adesso: secondi, da un orologio qualunque.
    aggiorna(v, adesso) {
      if (!memoria.viste || memoria.run !== v.run) {
        memoria.run = v.run;
        // Chi riapre il telefono a Portata iniziata ritrova la sua mano; all'inizio si pesca tutto.
        memoria.viste = new Set(v.fase === 'pagine' ? [] : v.mano.map((c) => c.uid));
      }
      // Una Reazione appena pescata serve subito: durante il Brindisi si prende da sola.
      if (v.fase === 'brindisi' || v.fase === 'sceltaUltimo') for (const c of v.mano) if (CARTE[c.tipo].famiglia === 'reazione') memoria.viste.add(c.uid);
      const ora = daPescare(v);
      const nuove = ora.some((uid) => !attese.has(uid));
      attese = new Set(ora);
      const tocca = !!v.tocca || v.fase === 'scelta';
      if (!ora.length || v.fase === 'pagine') scatta = Infinity;
      else {
        if (nuove || scatta === Infinity) scatta = adesso + ATTESA_PESCA;
        if (tocca && (nuove || !toccava)) scatta = Math.min(scatta, adesso + ATTESA_PESCA_MIO_TURNO);
      }
      toccava = tocca;
    },

    // Tira su la prossima carta. Restituisce il suo uid, o null se non ce ne sono.
    prendi(v, adesso, daSola = false) {
      const [uid] = daPescare(v);
      if (uid == null) return null;
      memoria.viste.add(uid);
      attese.delete(uid);
      if (scatta !== Infinity) scatta = adesso + (daSola ? PASSO_PESCA_AUTOMATICA : ATTESA_PESCA_MIO_TURNO);
      return uid;
    },

    // È ora che una carta arrivi da sola?
    scaduta(v, adesso) {
      if (PIENE.includes(v.fase)) {
        scatta = Math.max(scatta, adesso + ATTESA_PESCA_MIO_TURNO); // riparte quando si rivede la mano
        return false;
      }
      return adesso >= scatta && daPescare(v).length > 0;
    },
  };
}
