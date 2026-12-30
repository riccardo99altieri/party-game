// Regole pure di 🔨 Chi Offre di Più?
// Nessun canvas, nessun DOM, nessuna rete e mai `window`.

import { clamp, seeded } from '../../shared/util.js';

export const LOTTI = 6;
export const DOBLONI = 40; // a testa, per tutta la partita
export const MANCIA_BLUFF = 4;
export const PREZZO_MAX = 60;
export const T_SBIRCIA = 3.6; // si legge l'indizio (il primo lotto dura 1,5 s in più)
export const T_MANI = 1.3; // "mani su!"
export const T_GRAZIA = 0.25; // un pollice che scivola non ti butta fuori
export const T_MARTELLO = 3.2;

// Quanti pezzi uguali si vendono per ogni lotto: circa uno ogni 3 giocatori.
export const pezzi = (n) => Math.max(1, Math.round(n / 3));

// Il prezzo dopo t secondi: 5 a 1,7 s, 10 a 3,2 s, 20 a 5,4 s, 30 a 7,1 s, 45 a 9,3 s.
export const prezzo = (t) => Math.min(PREZZO_MAX, 1 + Math.floor(1.8 * t + 0.32 * t * t));

// min e max = stima pubblica in stelle, quella che si vede sulla TV
export const CATALOGO = [
  { nome: 'La Teiera della Nonna', emoji: '🫖', min: 4, max: 24 },
  { nome: 'Il Quadro Storto', emoji: '🖼️', min: 5, max: 30 },
  { nome: 'La Papera di Marmo', emoji: '🦆', min: 2, max: 26 },
  { nome: 'La Corona Ammaccata', emoji: '👑', min: 8, max: 36 },
  { nome: 'Il Violino Senza Corde', emoji: '🎻', min: 4, max: 32 },
  { nome: 'Il Vaso Forse Cinese', emoji: '🏺', min: 6, max: 34 },
  { nome: 'La Lampada Strofinata', emoji: '🪔', min: 3, max: 33 },
  { nome: 'L’Orologio Fermo', emoji: '🕰️', min: 5, max: 28 },
];
export const CASSA = { nome: 'La Cassa Misteriosa', emoji: '🧰', min: 0, max: 45 };

function mescola(arr, r) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Un indizio è sempre VERO: da <= valore <= a.
export function indizio(tipo, { min, max }, valore, r) {
  const ampiezza = max - min;
  const largo = Math.round(ampiezza * 0.35);
  if (tipo === 'esatto') return { tipo, da: valore, a: valore };
  if (tipo === 'almeno') return { tipo, da: Math.max(min, valore - r.int(0, largo)), a: max };
  if (tipo === 'alpiu') return { tipo, da: min, a: Math.min(max, valore + r.int(0, largo)) };
  const w = Math.round(ampiezza * 0.4);
  const da = clamp(valore - r.int(0, w), min, max - w);
  return { tipo: 'tra', da, a: da + w };
}

// I 6 lotti con valore vero e indizi privati: [{ nome, emoji, min, max, valore, indizi: { id: indizio } }].
// Ognuno riceve UNA soffiata esatta, in uno dei primi 5 lotti, e gli altri indizi a rotazione:
// alla fine tutti hanno avuto la stessa quantità di informazioni.
export function programma(ids, seme) {
  const r = seeded(seme);
  const lotti = [...mescola(CATALOGO, r).slice(0, LOTTI - 1), CASSA];
  const soffiata = new Map(mescola(ids, r).map((id, i) => [id, i % (LOTTI - 1)]));
  return lotti.map((o, l) => {
    const valore = r.int(o.min, o.max);
    const indizi = {};
    ids.forEach((id, i) => {
      const tipo = soffiata.get(id) === l ? 'esatto' : ['almeno', 'alpiu', 'tra'][(l + i) % 3];
      indizi[id] = indizio(tipo, o, valore, r);
    });
    return { ...o, valore, indizi };
  });
}

// Chi compra. gara = [{ id, uscita }]: uscita è il momento in cui ha abbassato la paletta, null se è ancora su.
// Vincono i K che hanno resistito di più; a pari istante decide il caso, non l'ordine della lista.
export function vincitori(gara, K, r) {
  return gara
    .map((g) => ({ ...g, sorte: r.next() }))
    .sort((a, b) => (b.uscita ?? Infinity) - (a.uscita ?? Infinity) || a.sorte - b.sorte)
    .slice(0, K)
    .map((g) => g.id);
}

// Stelle finali. A pari stelle vince chi ha più dobloni in tasca, poi chi è rimasto più a lungo
// con la paletta alzata (coraggio = secondi in tutta la partita).
export function stelleFinali({ stelle, soldi, coraggio }) {
  return stelle + Math.floor(soldi / 2) + clamp(soldi, 0, 99) * 0.001 + clamp(coraggio, 0, 99) * 0.00001;
}

// ---------------------------------------------------------------------------
// Gestione pura del singolo lotto e della classifica

export const T_MARTELLO_COLPO = 1.0; // dopo 1,0 s di "E uno… e due…" scende il martello
export const durataSbircia = (indiceLotto) => (indiceLotto === 0 ? T_SBIRCIA + 1.5 : T_SBIRCIA);

export function testoIndizio(ind) {
  if (!ind) return '';
  if (ind.tipo === 'esatto') return `🤫 SOFFIATA! Vale ESATTAMENTE ${ind.da} ⭐`;
  if (ind.tipo === 'almeno') return `Vale ALMENO ${ind.da} ⭐`;
  if (ind.tipo === 'alpiu') return `Vale AL MASSIMO ${ind.a} ⭐`;
  return `Vale TRA ${ind.da} e ${ind.a} ⭐`;
}

export function creaStatoGiocatori(ids) {
  const mappa = new Map();
  for (const id of ids) {
    mappa.set(id, { id, soldi: DOBLONI, stelle: 0, pezzi: 0, coraggio: 0, su: false });
  }
  return mappa;
}

function listaDa(collezione) {
  return collezione instanceof Map ? [...collezione.values()] : collezione;
}

function trovaStato(collezione, id) {
  if (collezione instanceof Map) return collezione.get(id) || null;
  return collezione.find((g) => g.id === id) || null;
}

function chiudiAsta(asta) {
  const { gara, K, r, lotto } = asta;
  if (gara.length === 0) {
    return { invenduto: true, affareUno: false, vincitori: [], prezzo: 0, valore: lotto.valore, bluffatore: null, mancia: 0 };
  }
  const usciti = gara.filter((g) => g.uscita !== null);
  const winIds = vincitori(gara, K, r);
  const winSet = new Set(winIds);

  let p;
  let affareUno;
  if (usciti.length === 0) {
    affareUno = asta.t === 0;
    p = affareUno ? 1 : asta.prezzoCorrente;
  } else {
    const ultimaUscita = Math.max(...usciti.map((g) => g.uscita));
    p = prezzo(ultimaUscita);
    affareUno = false;
  }

  let bluffatore = null;
  if (winIds.length > 0 && p > lotto.valore) {
    const nonVincitori = usciti.filter((g) => !winSet.has(g.id));
    if (nonVincitori.length > 0) {
      const maxUscita = Math.max(...nonVincitori.map((g) => g.uscita));
      const candidati = nonVincitori.filter((g) => g.motivo === 'ritiro' && Math.abs(g.uscita - maxUscita) < 1e-9);
      if (candidati.length > 0) {
        bluffatore = candidati[Math.floor(r.next() * candidati.length)].id;
      }
    }
  }

  return {
    invenduto: false,
    affareUno,
    vincitori: winIds,
    prezzo: p,
    valore: lotto.valore,
    bluffatore,
    mancia: bluffatore ? MANCIA_BLUFF : 0,
  };
}

// Crea lo stato di un lotto d'asta a partire da chi ha il pollice giù alla fine di T_MANI.
export function creaAsta(lotto, giocatori, nTotale, semeORng = 1) {
  const lista = listaDa(giocatori);
  const n = nTotale ?? lista.length;
  const K = pezzi(n);
  const r = typeof semeORng === 'object' && semeORng && typeof semeORng.next === 'function' ? semeORng : seeded(semeORng);

  const gara = [];
  const alVerdeSubito = [];
  for (const g of lista) {
    if (!g.su) continue;
    if (g.soldi < 1) {
      alVerdeSubito.push(g.id);
      continue;
    }
    gara.push({
      id: g.id,
      soldi: g.soldi,
      su: true,
      staccatoA: null,
      uscita: null,
      motivo: null,
      prezzoUscita: null,
      coraggio: 0,
    });
  }

  const asta = {
    lotto,
    K,
    t: 0,
    prezzoCorrente: prezzo(0),
    gara,
    alVerdeSubito,
    r,
    chiusa: false,
    caldoEmesso: false,
    esito: null,
  };

  if (gara.length <= K) {
    asta.chiusa = true;
    asta.esito = chiudiAsta(asta);
  }
  return asta;
}

// Aggiorna la pressione del pollice per un giocatore già in gara.
export function impostaPollice(asta, id, su) {
  if (!asta || asta.chiusa) return;
  const g = asta.gara.find((x) => x.id === id);
  if (!g || g.uscita !== null) return;
  const nuovo = Boolean(su);
  if (nuovo === g.su) return;
  g.su = nuovo;
  if (!nuovo) g.staccatoA = asta.t;
  else g.staccatoA = null;
}

// Avanza l'asta di dt secondi e restituisce gli eventi avvenuti.
export function passoAsta(asta, dt) {
  if (!asta || asta.chiusa) return [];
  const eventi = [];
  asta.t += dt;

  const pNuovo = prezzo(asta.t);
  if (pNuovo > asta.prezzoCorrente) {
    asta.prezzoCorrente = pNuovo;
    eventi.push({ tipo: 'prezzo', prezzo: pNuovo });
  }

  for (const g of asta.gara) {
    if (g.uscita === null && g.staccatoA === null) {
      g.coraggio += dt;
    }
  }

  for (const g of asta.gara) {
    if (g.uscita !== null) continue;
    if (g.staccatoA !== null && asta.t - g.staccatoA > T_GRAZIA) {
      g.uscita = g.staccatoA;
      g.motivo = 'ritiro';
      g.prezzoUscita = prezzo(g.uscita);
      eventi.push({ tipo: 'uscita', id: g.id, motivo: 'ritiro', prezzo: g.prezzoUscita, uscita: g.uscita });
    } else if (asta.prezzoCorrente > g.soldi) {
      g.uscita = asta.t;
      g.motivo = 'alVerde';
      g.prezzoUscita = asta.prezzoCorrente;
      eventi.push({ tipo: 'uscita', id: g.id, motivo: 'alVerde', prezzo: g.prezzoUscita, uscita: g.uscita });
    }
  }

  const attivi = asta.gara.filter((g) => g.uscita === null);
  if (attivi.length <= asta.K || asta.t >= 13) {
    asta.chiusa = true;
    asta.esito = chiudiAsta(asta);
    eventi.push({ tipo: 'chiusa', esito: asta.esito });
  } else if (!asta.caldoEmesso && attivi.length === asta.K + 1) {
    asta.caldoEmesso = true;
    eventi.push({ tipo: 'caldo', attivi: attivi.map((g) => g.id) });
  }
  return eventi;
}

// Applica l'esito del lotto concluso ai portafogli e alle stelle dei giocatori.
export function applicaEsito(statoGiocatori, asta) {
  if (!asta) return;
  for (const p of asta.gara) {
    const g = trovaStato(statoGiocatori, p.id);
    if (g) g.coraggio += p.coraggio;
  }
  if (!asta.esito || asta.esito.invenduto) return;
  for (const id of asta.esito.vincitori) {
    const g = trovaStato(statoGiocatori, id);
    if (!g) continue;
    g.soldi -= Math.min(asta.esito.prezzo, g.soldi);
    g.stelle += asta.esito.valore;
    g.pezzi += 1;
  }
  if (asta.esito.bluffatore) {
    const b = trovaStato(statoGiocatori, asta.esito.bluffatore);
    if (b) b.soldi += asta.esito.mancia;
  }
}

// Costruisce la classifica finale nel formato atteso da ctx.fine.
export function risultati(statoGiocatori) {
  const punteggi = {};
  const dettagli = {};
  for (const g of listaDa(statoGiocatori)) {
    punteggi[g.id] = stelleFinali(g);
    const totStelle = g.stelle + Math.floor(g.soldi / 2);
    const pStr = g.pezzi === 1 ? '1 pezzo' : `${g.pezzi} pezzi`;
    dettagli[g.id] = `${totStelle} ⭐ · ${pStr} · 💰 ${g.soldi}`;
  }
  return { punteggi, alto: true, dettagli };
}
