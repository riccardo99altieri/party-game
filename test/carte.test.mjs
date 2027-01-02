// Ultimo Brindisi (modalità 🃏 Carte): carte, risoluzione del Calice, le due modalità,
// segretezza delle viste, casi limite e partite intere tra CPU.

import test from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../public/shared/util.js';
import { creaPilota, stimaCalice, decidiMossa, decidiReazione, decidiUltimo } from '../public/carte/bot.js';
import {
  CARTE,
  TIPI,
  COMPOSIZIONE,
  CARTE_MANO,
  RITMO,
  creaMazzo,
  creaPartitaCarte,
  parametri,
  nomePortata,
  possibilita,
  controllaMossa,
  mossaAutomatica,
  applicaMossa,
  scegliMossa,
  scegliUltimo,
  applicaReazione,
  reazioniPossibili,
  risolviPila,
  risolviCalice,
  risolviUltimoCalice,
  secondiCarta,
  passaTempo,
  avanti,
  sincronizza,
  togliGiocatore,
  classificaCarte,
  diTurno,
  vistaTv,
  vistaTelefono,
  conoscenza,
  eIngrediente,
} from '../public/carte/regole.js';
import { creaPesca, ATTESA_PESCA, ATTESA_PESCA_MIO_TURNO, PASSO_PESCA_AUTOMATICA } from '../public/carte/pesca.js';

// ---------------------------------------------------------------------------
// Attrezzi

const NOMI = ['Luca', 'Sara', 'Marco', 'Giulia', 'Teo'];
const giocatori = (n) => Array.from({ length: n }, (_, i) => NOMI[i] || `G${i}`);
let uidProva = 100000;
const carta = (tipo) => ({ uid: ++uidProva, tipo });
const versata = (tipo, autore, coperta = tipo === 'veleno') => ({ ...carta(tipo), autore, coperta, visti: [] });

// Una partita ferma al primo turno, con i posti in ordine e senza presentazioni.
function tavolo(n = 5, opzioni = {}, seme = 7) {
  const stato = creaPartitaCarte(giocatori(n), opzioni, seme);
  stato.ordine = giocatori(n);
  while (stato.fase === 'pagine') avanti(stato);
  return stato;
}

function mano(stato, id, ...tipi) {
  stato.giocatori[id].mano = tipi.map(carta);
}

const punti = (stato, id) => stato.giocatori[id].punti;
const quante = (stato, id) => stato.giocatori[id].mano.length;
const uidDi = (stato, id, tipo) => stato.giocatori[id].mano.find((c) => c.tipo === tipo)?.uid;
const versa = (stato, id, tipo, calice, coperta) => applicaMossa(stato, id, { tipo: 'versa', uid: uidDi(stato, id, tipo), calice, coperta });
const okMossa = (r) => assert.deepEqual(r, { ok: true });
const passa = (stato, secondi, dt = 0.05) => {
  for (let t = 0; t < secondi - 1e-9; t += dt) passaTempo(stato, dt);
};
// Fa scorrere il tempo finché si è in una di queste fasi.
function finche(stato, ...fasi) {
  for (let i = 0; i < 20000 && fasi.includes(stato.fase); i++) passaTempo(stato, 0.05);
  assert.ok(!fasi.includes(stato.fase), `bloccato in ${stato.fase}`);
}
const unGiro = (stato) => {
  finche(stato, 'scelta');
  finche(stato, 'giro');
};
const finoAlVerdetto = (stato) => finche(stato, 'brindisi', 'rivelazione');
const oltreIlVerdetto = (stato) => {
  finoAlVerdetto(stato);
  finche(stato, 'verdetto');
};
const delta = (esito, id) => esito.premi.filter((p) => p.id === id).reduce((s, p) => s + p.delta, 0);

function cpuFinta(rnd, livello = 1) {
  return {
    livello,
    per: (...v) => v[livello],
    caso: rnd.next,
    prob: (p) => rnd.next() < p,
    scegli: (arr) => arr[Math.floor(rnd.next() * arr.length)],
    errore: (s) => (rnd.next() - 0.5) * 2 * s,
    pensa: (a, b) => a + rnd.next() * (b - a),
  };
}

// ---------------------------------------------------------------------------
// Mazzo e preparazione

test('mazzo: 60 carte per mazzo base in ogni Portata, con 6, 9 e 13 tipi', () => {
  assert.equal(TIPI.length, 13);
  assert.deepEqual(COMPOSIZIONE.map((c) => Object.keys(c).length), [6, 9, 13]);
  for (const [n, mazzi] of [[3, 1], [6, 1], [7, 2], [10, 2], [11, 3], [16, 3]]) {
    for (const [portata, tipi] of [[1, 6], [2, 9], [3, 13], [4, 13]]) {
      const m = creaMazzo(n, portata);
      assert.equal(m.length, 60 * mazzi);
      assert.equal(new Set(m).size, tipi);
      assert.equal(m.filter((t) => t === 'veleno').length, [12, 10, 9, 9][portata - 1] * mazzi);
    }
  }
});

test('preparazione: Calici, Riserva, 5 carte e 1 Gettone; le Portate hanno i loro nomi', () => {
  for (const [n, k, r] of [[3, 3, 3], [4, 3, 3], [5, 3, 4], [6, 3, 4], [7, 4, 4], [10, 4, 4], [11, 5, 5], [16, 5, 5]]) {
    const p = parametri(n);
    assert.deepEqual([p.calici, p.riserva], [k, r]);
    const s = tavolo(n);
    assert.equal(s.calici.length, k);
    assert.equal(s.riserva, r);
    for (const id of s.ordine) assert.deepEqual([quante(s, id), s.giocatori[id].gettoni, punti(s, id)], [5, 1, 0]);
  }
  assert.deepEqual([1, 2].map((p) => nomePortata(p, 2)), ['Antipasto', 'L’Ultimo Brindisi']);
  assert.deepEqual([1, 2, 3].map((p) => nomePortata(p, 3)), ['Antipasto', 'Portata Reale', 'L’Ultimo Brindisi']);
  assert.deepEqual([1, 2, 3, 4].map((p) => nomePortata(p, 4)), ['Antipasto', 'Primo', 'Portata Reale', 'L’Ultimo Brindisi']);
});

test('stesso seme, stessa partita; e il numero di una carta non dice che carta è', () => {
  assert.deepEqual(creaPartitaCarte(giocatori(5), {}, 42), creaPartitaCarte(giocatori(5), {}, 42));
  assert.notDeepEqual(creaPartitaCarte(giocatori(5), {}, 42).mazzo, creaPartitaCarte(giocatori(5), {}, 43).mazzo);
  const veleni = creaPartitaCarte(giocatori(5), {}, 42).mazzo.filter((c) => c.tipo === 'veleno').map((c) => c.uid);
  assert.ok(Math.max(...veleni) - Math.min(...veleni) > 15, 'i Veleni non hanno numeri vicini');
});

test('presentazione: prima Tesori, Veleno e Antidoto, poi solo le carte nuove di ogni Portata', () => {
  const s = creaPartitaCarte(giocatori(4), { portate: 4, tutorial: true }, 1);
  const pagine = () => s.pagine.map((p) => p.carta || p.tipo);
  assert.deepEqual(pagine(), ['regole', 'portata', 'tesori', 'veleno', 'antidoto']);
  passa(s, RITMO.regole + 0.1);
  assert.equal(s.pagina, 1); // si va avanti anche da soli
  s.fase = 'verdetto';
  const fine = (n) => {
    s.brindisi = { calice: 0, ultimo: true, brindatori: [], ex: [], esito: null };
    s.fase = 'verdetto';
    s.trascorso = 2;
    avanti(s);
    assert.equal(s.portata, n);
  };
  fine(2);
  assert.deepEqual(pagine(), ['portata', 'elisir_x2', 'lente', 'scippo']);
  fine(3);
  assert.deepEqual(pagine(), ['portata', 'specchio', 'mano_lesta', 'giullare', 'anello']);
  fine(4);
  assert.deepEqual(pagine(), ['portata']);
  assert.ok(s.calici[0].reale && !s.calici[1].reale);
});

test('rincorsa: nell’ultima Portata chi è in fondo riceve 2 Gettoni', () => {
  const gettoni = (valori) => {
    const s = tavolo(valori.length, { portate: 2 });
    s.ordine.forEach((id, i) => (s.giocatori[id].punti = valori[i]));
    s.brindisi = { calice: 0, ultimo: true, brindatori: [], ex: [], esito: null };
    s.fase = 'verdetto';
    s.trascorso = 2;
    avanti(s);
    return s.ordine.map((id) => s.giocatori[id].gettoni);
  };
  assert.deepEqual(gettoni([5, 3, 9]), [1, 2, 1]);
  assert.deepEqual(gettoni([3, 3, 9]), [2, 2, 1]);
  assert.deepEqual(gettoni([0, 0, 0]), [1, 1, 1]);
  assert.deepEqual(gettoni([5, 3, 9, 8, 7, 6, 4, 10]), [1, 2, 1, 1, 1, 1, 2, 1]);
});

// ---------------------------------------------------------------------------
// Il turno

test('versare: scoperta +1 e pesca, coperta niente; il Veleno mai scoperto', () => {
  const s = tavolo(3);
  mano(s, 'Luca', 'corona_4', 'veleno', 'goccia_1', 'goccia_1', 'antidoto');
  assert.equal(versa(s, 'Luca', 'veleno', 0, false).ok, false);
  assert.equal(quante(s, 'Luca'), 5);
  okMossa(versa(s, 'Luca', 'corona_4', 0, false));
  assert.deepEqual([punti(s, 'Luca'), quante(s, 'Luca'), diTurno(s)], [1, 5, 'Sara']);
  mano(s, 'Sara', 'veleno', 'goccia_1');
  okMossa(versa(s, 'Sara', 'veleno', 0, true));
  assert.deepEqual([punti(s, 'Sara'), quante(s, 'Sara'), diTurno(s)], [0, 1, 'Marco']);
  assert.deepEqual(vistaTv(s).calici[0].carte, [{ coperta: false, autoreId: 'Luca', carta: 'corona_4' }, { coperta: true, autoreId: 'Sara' }]);
  assert.equal(vistaTv(s).calici[0].visibili, 4);
});

test('le mosse dei telefoni si controllano: turno, carta, Calice, fase, doppioni', () => {
  const s = tavolo(3);
  mano(s, 'Luca', 'goccia_1', 'goccia_1', 'lente', 'scippo', 'giullare');
  mano(s, 'Sara', 'goccia_1');
  const uid = uidDi(s, 'Luca', 'goccia_1');
  const m = { tipo: 'versa', uid, calice: 0, coperta: false };
  const prima = JSON.stringify(s);
  for (const [id, mossa, q] of [
    ['Sara', { ...m, uid: uidDi(s, 'Sara', 'goccia_1') }], // non tocca a lei
    ['Luca', { ...m, uid: uidDi(s, 'Sara', 'goccia_1') }], // carta di un’altra
    ['Luca', { ...m, calice: 3 }],
    ['Luca', { ...m, calice: -1 }],
    ['Luca', { ...m, calice: '0' }],
    ['Luca', { ...m, coperta: 'forse' }],
    ['Luca', { ...m, uid: uidDi(s, 'Luca', 'lente') }], // la Lente non si versa
    ['Luca', { tipo: 'vendi', uid }], // un Tesoro non si vende
    ['Luca', { tipo: 'brinda', calice: 0 }], // vuoto
    ['Luca', { tipo: 'lente', uid: uidDi(s, 'Luca', 'lente'), calice: 0 }], // niente di coperto
    ['Luca', { tipo: 'giullare', uid: uidDi(s, 'Luca', 'giullare'), da: 0, a: 1 }],
    ['Luca', { tipo: 'aspetta' }],
    ['Luca', null],
    ['Luca', 'brinda'],
    ['Nessuno', m],
    ['Luca', m, s.q - 1], // mossa vecchia
  ]) {
    assert.equal(applicaMossa(s, id, mossa, q).ok, false, JSON.stringify(mossa));
  }
  assert.equal(JSON.stringify(s), prima);
  const q = s.q;
  okMossa(applicaMossa(s, 'Luca', m, q));
  assert.equal(applicaMossa(s, 'Luca', m, q).ok, false, 'il doppio tocco non conta');
});

test('Lente: vede solo chi la gioca, per 5 secondi, poi pesca 1', () => {
  const s = tavolo(3);
  s.calici[1].carte = [versata('rubino_3', 'Marco'), versata('veleno', 'Sara')];
  mano(s, 'Luca', 'lente', 'goccia_1');
  okMossa(applicaMossa(s, 'Luca', { tipo: 'lente', uid: uidDi(s, 'Luca', 'lente'), calice: 1 }));
  assert.equal(quante(s, 'Luca'), 2);
  assert.deepEqual(vistaTelefono(s, 'Luca').lente.carte, [
    { tipo: 'rubino_3', autore: 'Marco', coperta: false },
    { tipo: 'veleno', autore: 'Sara', coperta: true },
  ]);
  assert.equal(vistaTelefono(s, 'Marco').lente, null);
  assert.ok(!JSON.stringify(vistaTv(s)).includes('veleno'));
  // la CPU che ha guardato se lo ricorda, le altre no
  assert.equal(conoscenza(s, 'Luca').calici[1].carte[1].tipo, 'veleno');
  assert.equal(conoscenza(s, 'Marco').calici[1].carte[1].tipo, null);
  passa(s, 5.1);
  assert.equal(vistaTelefono(s, 'Luca').lente, null);
});

test('Giullare: sposta la cima, scambia se la destinazione è piena, coperte e autori restano', () => {
  const s = tavolo(3);
  s.calici[0].carte = [versata('goccia_1', 'Sara'), versata('veleno', 'Sara')];
  s.calici[1].carte = [versata('goccia_1', 'Marco')];
  mano(s, 'Luca', 'giullare');
  const g = (id, da, a) => applicaMossa(s, id, { tipo: 'giullare', uid: uidDi(s, id, 'giullare'), da, a });
  okMossa(g('Luca', 0, 1));
  assert.equal(quante(s, 'Luca'), 1);
  assert.deepEqual(s.calici.map((c) => c.carte.length), [1, 2, 0]);
  assert.deepEqual([s.calici[1].carte[1].tipo, s.calici[1].carte[1].autore, s.calici[1].carte[1].coperta], ['veleno', 'Sara', true]);
  s.calici[2].carte = [1, 2, 3, 4].map(() => versata('goccia_1', 'Luca')).concat(versata('corona_4', 'Luca', true));
  mano(s, 'Sara', 'giullare');
  assert.equal(g('Sara', 1, 1).ok, false);
  okMossa(g('Sara', 1, 2));
  assert.deepEqual(s.calici.map((c) => c.carte.length), [1, 2, 5]);
  assert.equal(s.calici[2].carte[4].tipo, 'veleno');
  assert.equal(s.calici[1].carte[1].tipo, 'corona_4');
});

test('vendita: +1 e pesca per tutte e quattro le carte ⚡, senza dire quale', () => {
  for (const tipo of ['lente', 'giullare', 'scippo', 'anello']) {
    const s = tavolo(3);
    mano(s, 'Luca', tipo, 'goccia_1');
    okMossa(applicaMossa(s, 'Luca', { tipo: 'vendi', uid: uidDi(s, 'Luca', tipo) }));
    assert.deepEqual([punti(s, 'Luca'), quante(s, 'Luca')], [1, 2]);
    assert.ok(!JSON.stringify(vistaTv(s).eventi).includes(tipo));
  }
});

test('obbligo di Brindisi: mano vuota o tutti i Calici pieni', () => {
  const s = tavolo(3);
  s.calici[0].carte = [versata('goccia_1', 'Sara'), versata('goccia_1', 'Sara')];
  mano(s, 'Luca');
  let p = possibilita(s, 'Luca');
  assert.deepEqual([p.obbligo, p.brindaIn, p.versaIn, p.vendi], ['mano', [0], [], false]);

  mano(s, 'Luca', 'goccia_1', 'scippo', 'lente', 'giullare');
  for (const c of s.calici) c.carte = [1, 2, 3, 4, 5].map(() => versata('goccia_1', 'Sara', true));
  p = possibilita(s, 'Luca');
  assert.deepEqual([p.obbligo, p.versaIn, p.vendi, p.brindaIn], ['pieni', [], false, [0, 1, 2]]);
  assert.equal(versa(s, 'Luca', 'goccia_1', 0, false).ok, false);
  assert.equal(applicaMossa(s, 'Luca', { tipo: 'vendi', uid: uidDi(s, 'Luca', 'scippo') }).ok, false);
  assert.equal(controllaMossa(s, 'Luca', { tipo: 'lente', uid: uidDi(s, 'Luca', 'lente'), calice: 0 }), null);
  assert.equal(controllaMossa(s, 'Luca', { tipo: 'giullare', uid: uidDi(s, 'Luca', 'giullare'), da: 0, a: 1 }), null);
  assert.equal(mossaAutomatica(s, 'Luca').tipo, 'brinda');
});

test('Soccorso del Coppiere: mano vuota e niente da bere, si pescano 3 carte', () => {
  const s = tavolo(3);
  mano(s, 'Sara');
  mano(s, 'Luca', 'goccia_1');
  okMossa(versa(s, 'Luca', 'goccia_1', 0, true));
  assert.deepEqual([diTurno(s), quante(s, 'Sara')], ['Sara', 3]);
  assert.ok(s.eventi.some((e) => e.tipo === 'soccorso' && e.chi === 'Sara'));
});

test('mossa automatica: Tesoro più piccolo scoperto, poi vendita, poi Veleno coperto', () => {
  const prova = (...tipi) => {
    const s = tavolo(3);
    mano(s, 'Luca', ...tipi);
    const m = mossaAutomatica(s, 'Luca');
    return [m.tipo, s.giocatori.Luca.mano.find((c) => c.uid === m.uid).tipo, m.coperta];
  };
  assert.deepEqual(prova('veleno', 'corona_4', 'antidoto', 'calice_2', 'scippo'), ['versa', 'calice_2', false]);
  assert.deepEqual(prova('veleno', 'antidoto', 'scippo'), ['versa', 'antidoto', false]);
  assert.deepEqual(prova('veleno', 'scippo', 'veleno'), ['vendi', 'scippo', undefined]);
  assert.deepEqual(prova('veleno', 'veleno'), ['versa', 'veleno', true]);
});

test('tempo scaduto: 20 secondi per chi c’è, 2 per chi è scollegato', () => {
  const s = tavolo(3);
  passa(s, 19.8);
  assert.equal(diTurno(s), 'Luca');
  passa(s, 0.4);
  assert.equal(diTurno(s), 'Sara');
  sincronizza(s, giocatori(3).map((id) => ({ id, collegato: id !== 'Sara' })));
  passa(s, 1.8);
  assert.equal(diTurno(s), 'Sara');
  passa(s, 0.5);
  assert.equal(diTurno(s), 'Marco');
});

test('mazzo finito: si rimescolano gli scarti; se è finito tutto non si pesca e basta', () => {
  const s = tavolo(3);
  s.scarti = s.mazzo.splice(0);
  const n = s.scarti.length;
  mano(s, 'Luca', 'goccia_1', 'goccia_1');
  okMossa(versa(s, 'Luca', 'goccia_1', 0, false));
  assert.deepEqual([quante(s, 'Luca'), s.mazzo.length, s.scarti.length], [2, n - 1, 0]);
  s.mazzo = [];
  mano(s, 'Sara', 'goccia_1', 'goccia_1');
  okMossa(versa(s, 'Sara', 'goccia_1', 0, false));
  assert.equal(quante(s, 'Sara'), 1);
});

// ---------------------------------------------------------------------------
// La risoluzione del Calice

const pila = (...tipi) => tipi.map((t) => (Array.isArray(t) ? versata(...t) : versata(t, 'X', true)));

test('valori: Tesori, Antidoto +1, Elisir raddoppia, triplica, quadruplica; Calice Reale +3', () => {
  const v = (carte, reale) => risolviPila(pila(...carte), reale).valore;
  assert.equal(v(['goccia_1', 'calice_2', 'rubino_3', 'corona_4']), 10);
  assert.equal(v(['antidoto', 'mano_lesta', 'veleno']), 1);
  assert.equal(v(['rubino_3', 'elisir_x2']), 8);
  assert.equal(v(['elisir_x2', 'rubino_3', 'elisir_x2']), 15);
  assert.equal(v(['elisir_x2', 'elisir_x2', 'elisir_x2']), 12);
  assert.equal(v(['goccia_1', 'goccia_1'], true), 5);
  assert.equal(v(['goccia_1', 'elisir_x2'], true), 10);
});

test('Specchio: sul fondo vale 2, sopra copia tipo ed effetto, anche a catena, a nome suo', () => {
  assert.equal(risolviPila(pila('specchio', 'goccia_1')).valore, 3);
  assert.equal(risolviPila(pila('specchio', 'specchio')).valore, 4);
  assert.equal(risolviPila(pila('corona_4', 'specchio', 'specchio')).valore, 12);
  assert.equal(risolviPila(pila('rubino_3', 'elisir_x2', 'specchio')).valore, 15);
  const r = risolviPila(pila(['veleno', 'Marco'], ['specchio', 'Sara', true]));
  assert.deepEqual([r.stato, r.avvelenatore], ['avvelenato', 'Sara']);
  assert.equal(risolviPila(pila(['veleno', 'Marco'], ['antidoto', 'Teo'], ['specchio', 'Sara'])).passi[2].scudo, true);
  assert.deepEqual(risolviPila(pila(['mano_lesta', 'Marco'], ['specchio', 'Sara'])).maniLeste, ['Marco', 'Sara']);
});

test('Antidoto: prima fa da scudo (uno solo), dopo cura; l’ultimo Veleno è quello che conta', () => {
  const r = (...t) => risolviPila(pila(...t));
  assert.equal(r('antidoto', 'veleno').stato, 'puro');
  assert.equal(r('antidoto', 'antidoto', 'veleno', 'veleno').stato, 'avvelenato');
  assert.equal(r('veleno', 'antidoto').stato, 'puro');
  assert.equal(r('veleno', 'antidoto', 'veleno').stato, 'avvelenato', 'chi cura non lascia uno scudo');
  assert.equal(r('veleno', 'veleno', 'antidoto').stato, 'puro');
  assert.equal(r(['veleno', 'A'], ['veleno', 'B']).avvelenatore, 'B');
  assert.deepEqual(r('antidoto', 'veleno', 'veleno', 'antidoto').passi.map((p) => p.effetto), ['scudo', 'parato', 'avvelena', 'cura']);
});

test('Calice puro: tutto al Brindatore, metà arrotondata in su agli Imbucati (da 1 a 6)', () => {
  const e = (carte, o) => risolviCalice(pila(...carte), { brindatori: ['B'], imbucati: ['I'], ...o });
  assert.deepEqual(['B', 'I'].map((id) => delta(e(['rubino_3', 'calice_2']), id)), [5, 3]);
  assert.deepEqual(['B', 'I'].map((id) => delta(e(['corona_4', 'corona_4', 'elisir_x2']), id)), [18, 6]);
  assert.deepEqual(['B', 'I'].map((id) => delta(e([['mano_lesta', 'B'], ['mano_lesta', 'B']]), id)), [1, 1]);
});

test('Mano Lesta: ruba fino a 2 e almeno 1; a chi beve il proprio Calice non succede nulla', () => {
  const e = (carte, o) => risolviCalice(pila(...carte), { brindatori: ['B'], ...o });
  let r = e(['rubino_3', 'calice_2', ['mano_lesta', 'L', true]]);
  assert.deepEqual([delta(r, 'B'), delta(r, 'L')], [3, 2]);
  r = e([['goccia_1', 'X'], ['mano_lesta', 'L']]);
  assert.deepEqual([delta(r, 'B'), delta(r, 'L')], [1, 1]);
  r = e([['goccia_1', 'X'], ['mano_lesta', 'L'], ['mano_lesta', 'M']]);
  assert.deepEqual([delta(r, 'B'), delta(r, 'L'), delta(r, 'M')], [1, 1, 1]);
  r = e(['rubino_3', ['mano_lesta', 'B']]);
  assert.equal(delta(r, 'B'), 3);
  r = e(['rubino_3', ['mano_lesta', 'L'], ['veleno', 'A']]);
  assert.equal(delta(r, 'L'), 0);
  // un Imbucato può rubare: non è lui il Brindatore
  r = e(['rubino_3', 'rubino_3', ['mano_lesta', 'I']], { imbucati: ['I'] });
  assert.deepEqual([delta(r, 'B'), delta(r, 'I')], [4, 2 + 2]);
});

test('Calice avvelenato: −2 a chi beve, bottino all’avvelenatore (minimo 3, +2 a Imbucato)', () => {
  const e = (carte, o) => risolviCalice(pila(...carte), { brindatori: ['B'], ...o });
  assert.deepEqual(['B', 'A'].map((id) => delta(e(['goccia_1', ['veleno', 'A']]), id)), [-2, 3]);
  let r = e(['corona_4', 'elisir_x2', ['veleno', 'A']], { imbucati: ['I', 'J', 'K', 'L'] });
  assert.deepEqual([delta(r, 'A'), delta(r, 'I')], [10 + 6, -2]);
  assert.deepEqual(r.intossicati, ['B', 'I', 'J', 'K', 'L']);
  // l’avvelenatore che si imbuca nel proprio Calice perde 2 ma incassa il bottino
  r = e(['corona_4', ['veleno', 'A']], { imbucati: ['A', 'I'] });
  assert.equal(delta(r, 'A'), 4 + 2 - 2);
});

test('Anello d’Argento: salva e ruba 2 al bottino; all’avvelenatore evita solo il −2', () => {
  const e = (carte, o) => risolviCalice(pila(...carte), { brindatori: ['B'], ...o });
  let r = e(['corona_4', ['veleno', 'A']], { anelli: ['B'] });
  assert.deepEqual([delta(r, 'B'), delta(r, 'A')], [2, 2]);
  r = e(['goccia_1', ['veleno', 'A']], { imbucati: ['I', 'J'], anelli: ['B', 'I', 'J'] });
  assert.deepEqual([delta(r, 'I'), delta(r, 'A')], [2, 1], 'all’avvelenatore resta almeno 1');
  r = e(['corona_4', ['veleno', 'A']], { imbucati: ['A'], anelli: ['A'] });
  assert.deepEqual([delta(r, 'A'), delta(r, 'B')], [4, -2]);
  r = e(['corona_4', 'corona_4'], { imbucati: ['I'], anelli: ['I'] });
  assert.equal(delta(r, 'I'), 4);
});

test('Brindisi Kamikaze: −2, tesoro perso, +3 per ogni Imbucato caduto (massimo 9)', () => {
  const k = (imbucati, anelli = []) => risolviCalice(pila('corona_4', ['veleno', 'B']), { brindatori: ['B'], imbucati, anelli });
  assert.equal(delta(k([]), 'B'), -2);
  assert.equal(delta(k(['I', 'J']), 'B'), 4);
  assert.equal(delta(k(['I', 'J', 'K', 'L']), 'B'), 7);
  assert.equal(delta(k(['I', 'J'], ['I']), 'B'), 3 - 2 - 2);
  assert.equal(delta(k(['I', 'J'], ['B']), 'B'), 6);
  assert.ok(k(['I']).kamikaze);
});

test('Ultimo Calice: premio intero a tutti (massimo 10), taglia all’avvelenatore, nessuno beve', () => {
  const u = (carte, bevitori, o) => risolviUltimoCalice(pila(...carte), { bevitori, ...o });
  let r = u(['rubino_3', 'calice_2'], ['P', 'Q', 'R']);
  assert.deepEqual(['P', 'Q', 'R'].map((id) => delta(r, id)), [5, 5, 5]);
  assert.equal(delta(u(['corona_4', 'corona_4', 'elisir_x2'], ['P']), 'P'), 10);
  r = u(['rubino_3', 'calice_2'], ['P'], { reale: true });
  assert.equal(delta(r, 'P'), 8, 'il Calice Reale conserva i suoi 3');
  r = u(['rubino_3', ['mano_lesta', 'L'], ['mano_lesta', 'P']], ['P']);
  assert.deepEqual([delta(r, 'P'), delta(r, 'L')], [1, 2]);
  r = u(['corona_4', ['veleno', 'A']], ['P', 'Q', 'R', 'S', 'A']);
  assert.deepEqual([delta(r, 'P'), delta(r, 'A')], [-2, 9 - 2]);
  r = u(['corona_4', ['veleno', 'A']], ['P', 'Q'], { anelli: ['Q'] });
  assert.deepEqual([delta(r, 'P'), delta(r, 'Q'), delta(r, 'A')], [-2, 2, 1]);
  for (const carte of [['rubino_3', ['mano_lesta', 'L']], ['rubino_3', ['veleno', 'A']]]) assert.deepEqual(u(carte, []).premi, []);
});

// ---------------------------------------------------------------------------
// La finestra del Brindisi

function brindisiPronto(...tipi) {
  const s = tavolo(5);
  s.calici[0].carte = tipi.map((t) => (Array.isArray(t) ? versata(...t) : versata(t, 'Sara', true)));
  return s;
}
const alza = (s, id = 'Luca', calice = 0) => okMossa(applicaMossa(s, id, { tipo: 'brinda', calice }));

test('finestra: sempre 7 secondi, Gettoni e carte congelati, poi si paga tutto insieme', () => {
  const s = brindisiPronto('rubino_3', 'calice_2');
  mano(s, 'Marco', 'anello', 'goccia_1');
  mano(s, 'Luca', 'goccia_1');
  alza(s);
  const tavola = () => vistaTv(s).giocatori.map((p) => [p.id, p.carte, p.gettoni]);
  const prima = JSON.stringify([tavola(), vistaTv(s).scarti, vistaTv(s).brindisi]);
  okMossa(applicaReazione(s, 'Sara', 'unisciti'));
  assert.equal(applicaReazione(s, 'Sara', 'unisciti').ok, false);
  okMossa(applicaReazione(s, 'Marco', 'unisciti'));
  okMossa(applicaReazione(s, 'Marco', 'anello')); // il Gettone gli torna
  assert.equal(applicaReazione(s, 'Luca', 'unisciti').ok, false, 'il Brindatore non si unisce a sé stesso');
  assert.equal(applicaReazione(s, 'Teo', 'scippo').ok, s.giocatori.Teo.mano.some((c) => c.tipo === 'scippo'));
  assert.equal(applicaReazione(s, 'Teo', 'volare').ok, false);
  assert.equal(JSON.stringify([tavola(), vistaTv(s).scarti, vistaTv(s).brindisi]), prima, 'sulla TV non deve muoversi niente');
  // ognuno però vede la propria scelta sul suo telefono, e solo la sua
  assert.deepEqual([vistaTelefono(s, 'Sara').gettoni, vistaTelefono(s, 'Sara').brindisi.ruolo], [0, 'imbucato']);
  assert.deepEqual([vistaTelefono(s, 'Marco').gettoni, vistaTelefono(s, 'Marco').mano.length], [1, 1]);
  const altri = JSON.stringify(vistaTelefono(s, 'Teo').brindisi);
  assert.ok(!altri.includes('Sara') && !altri.includes('Marco'));
  passa(s, 6.9);
  assert.equal(s.fase, 'brindisi');
  passa(s, 0.2);
  assert.equal(s.fase, 'rivelazione');
  const tv = vistaTv(s);
  assert.deepEqual([tv.brindisi.imbucati, tv.brindisi.anelli], [['Sara', 'Marco'], ['Marco']]);
  assert.deepEqual([s.giocatori.Sara.gettoni, s.giocatori.Marco.gettoni, quante(s, 'Marco')], [0, 1, 1]);
  oltreIlVerdetto(s);
  assert.deepEqual([punti(s, 'Luca'), punti(s, 'Sara'), punti(s, 'Marco')], [5, 3, 3]);
  assert.deepEqual([quante(s, 'Luca'), quante(s, 'Marco')], [5, 1], 'ricarica la mano solo chi ha brindato');
  assert.deepEqual([s.riserva, s.calici[0].carte.length, diTurno(s), s.giocatori.Luca.brindisiPuri], [3, 0, 'Sara', 1]);
});

test('Scippo: uno solo, prende il posto del Brindatore; Gettone e Anello tornano indietro', () => {
  const s = brindisiPronto('corona_4', 'corona_4');
  mano(s, 'Luca', 'anello');
  mano(s, 'Sara', 'scippo', 'goccia_1');
  mano(s, 'Marco', 'scippo');
  alza(s);
  okMossa(applicaReazione(s, 'Luca', 'anello'));
  okMossa(applicaReazione(s, 'Sara', 'unisciti'));
  okMossa(applicaReazione(s, 'Sara', 'scippo'));
  assert.equal(applicaReazione(s, 'Marco', 'scippo').ok, false, 'vince il primo');
  assert.deepEqual(reazioniPossibili(s, 'Luca'), { unisciti: false, scippo: false, anello: false });
  assert.deepEqual(vistaTv(s).brindisi.brindatori, ['Sara'], 'lo Scippo è pubblico subito');
  assert.equal(vistaTv(s).giocatori.find((p) => p.id === 'Sara').carte, 1);
  finoAlVerdetto(s);
  assert.deepEqual([punti(s, 'Sara'), punti(s, 'Luca'), s.giocatori.Sara.gettoni], [8, 0, 1]);
  assert.ok(uidDi(s, 'Luca', 'anello'), 'l’Anello è tornato in mano');
  oltreIlVerdetto(s);
  assert.deepEqual([quante(s, 'Luca'), quante(s, 'Sara'), quante(s, 'Marco')], [5, 5, 1]);
  assert.equal(diTurno(s), 'Sara', 'tocca a chi viene dopo Luca, non dopo Sara');
});

test('chi si imbuca con l’Anello e poi scippa resta protetto', () => {
  const s = brindisiPronto('corona_4', ['veleno', 'Teo']);
  mano(s, 'Sara', 'scippo', 'anello');
  alza(s);
  okMossa(applicaReazione(s, 'Sara', 'anello'));
  okMossa(applicaReazione(s, 'Sara', 'scippo'));
  finoAlVerdetto(s);
  assert.deepEqual([punti(s, 'Sara'), punti(s, 'Teo'), punti(s, 'Luca')], [2, 2, 0]);
});

test('mai sotto zero, e prima si perde poi si incassa', () => {
  const s = brindisiPronto('corona_4', ['veleno', 'Luca']);
  s.giocatori.Sara.punti = 1;
  alza(s);
  for (const id of ['Sara', 'Marco']) okMossa(applicaReazione(s, id, 'unisciti'));
  finoAlVerdetto(s);
  assert.deepEqual([punti(s, 'Luca'), punti(s, 'Sara'), punti(s, 'Marco')], [6, 0, 0]);
  assert.equal(s.giocatori.Luca.avvelenamenti, 2);
});

test('rivelazione: una carta alla volta dal fondo, mai più di 6 secondi', () => {
  const s = brindisiPronto('corona_4', ['veleno', 'Teo'], 'antidoto');
  alza(s);
  passa(s, 7.1);
  const viste = new Set();
  while (s.fase === 'rivelazione') {
    const b = vistaTv(s).brindisi;
    viste.add(b.svelate.map((p) => p.tipo).join());
    assert.equal(b.esito, null, 'il verdetto non si anticipa');
    if (!b.svelate.length) assert.ok(!JSON.stringify([vistaTv(s), vistaTelefono(s, 'Marco').brindisi]).includes('veleno'));
    passaTempo(s, 0.05);
  }
  assert.deepEqual([...viste], ['', 'corona_4', 'corona_4,veleno', 'corona_4,veleno,antidoto']);
  for (let n = 1; n <= 10; n++) assert.ok(n * secondiCarta(n) <= 6 + 1e-9);
});

// ---------------------------------------------------------------------------
// La cronaca di 04 §3, passo per passo

test('la Portata d’esempio dei documenti finisce con gli stessi punteggi', () => {
  const s = tavolo(5, { portate: 4 });
  s.portata = 3;
  const m = Object.fromEntries(NOMI.map((id) => [id, null]));
  m.Luca = ['rubino_3', 'goccia_1', 'calice_2', 'calice_2', 'calice_2'];
  m.Sara = ['veleno', 'elisir_x2', 'scippo', 'goccia_1', 'goccia_1'];
  m.Marco = ['lente', 'giullare', 'goccia_1', 'goccia_1', 'goccia_1'];
  m.Giulia = ['antidoto', 'corona_4', 'goccia_1', 'goccia_1', 'goccia_1'];
  m.Teo = ['corona_4', 'goccia_1', 'calice_2', 'calice_2', 'calice_2'];
  for (const id of NOMI) mano(s, id, ...m[id]);
  // dal mazzo si pescano solo Gocce: non cambiano la storia
  s.mazzo = Array.from({ length: 35 }, () => carta('goccia_1'));
  const [R, Z, V] = [0, 1, 2];
  const nelCalice = (i) => vistaTv(s).calici[i].carte.map((c) => `${c.carta || '?'}/${c.autoreId}`);

  okMossa(versa(s, 'Luca', 'rubino_3', R, false)); // 1
  assert.deepEqual([punti(s, 'Luca'), quante(s, 'Luca')], [1, 5]);
  assert.equal(vistaTv(s).calici[R].brindabile, false);
  okMossa(versa(s, 'Sara', 'veleno', R, true)); // 2
  assert.equal(quante(s, 'Sara'), 4);
  assert.equal(vistaTv(s).calici[R].brindabile, true);
  okMossa(applicaMossa(s, 'Marco', { tipo: 'lente', uid: uidDi(s, 'Marco', 'lente'), calice: R })); // 3
  assert.deepEqual(vistaTelefono(s, 'Marco').lente.carte.map((c) => c.tipo), ['rubino_3', 'veleno']);
  assert.equal(quante(s, 'Marco'), 5);
  okMossa(versa(s, 'Giulia', 'antidoto', R, true)); // 4
  assert.equal(quante(s, 'Giulia'), 4);
  assert.deepEqual(nelCalice(R), ['rubino_3/Luca', '?/Sara', '?/Giulia']);
  okMossa(versa(s, 'Teo', 'corona_4', Z, false)); // 5
  assert.deepEqual([punti(s, 'Teo'), quante(s, 'Teo')], [1, 5]);
  okMossa(versa(s, 'Luca', 'goccia_1', Z, true)); // 6
  assert.equal(quante(s, 'Luca'), 4);
  okMossa(versa(s, 'Sara', 'elisir_x2', R, true)); // 7
  assert.equal(quante(s, 'Sara'), 3);
  okMossa(applicaMossa(s, 'Marco', { tipo: 'giullare', uid: uidDi(s, 'Marco', 'giullare'), da: R, a: Z })); // 8
  assert.deepEqual(nelCalice(R), ['rubino_3/Luca', '?/Sara', '?/Giulia']);
  assert.deepEqual(nelCalice(Z), ['corona_4/Teo', '?/Luca', '?/Sara']);

  alza(s, 'Giulia', R); // 9
  okMossa(applicaReazione(s, 'Teo', 'unisciti'));
  finoAlVerdetto(s);
  const passi = vistaTv(s).brindisi.svelate;
  assert.deepEqual(passi.map((p) => [p.valore, p.stato]), [[3, 'puro'], [3, 'avvelenato'], [4, 'puro']]);
  assert.deepEqual([punti(s, 'Giulia'), punti(s, 'Teo')], [4, 3]);
  oltreIlVerdetto(s);
  assert.deepEqual([quante(s, 'Giulia'), s.giocatori.Teo.gettoni, s.riserva, s.calici[R].carte.length], [5, 0, 3, 0]);

  okMossa(versa(s, 'Teo', 'calice_2', V, true)); // 10
  alza(s, 'Luca', Z); // 11
  okMossa(applicaReazione(s, 'Sara', 'scippo'));
  okMossa(applicaReazione(s, 'Giulia', 'unisciti'));
  finoAlVerdetto(s);
  assert.deepEqual(vistaTv(s).brindisi.svelate.map((p) => p.valore), [4, 5, 12]);
  oltreIlVerdetto(s);
  assert.deepEqual(NOMI.map((id) => punti(s, id)), [1, 12, 0, 10, 3]);
  assert.deepEqual([quante(s, 'Sara'), quante(s, 'Luca')], [5, 5]);
});

// ---------------------------------------------------------------------------
// L'Ultimo Calice

function allUltimo(n = 4, opzioni = {}) {
  const s = tavolo(n, opzioni);
  s.riserva = 0;
  s.calici = s.calici.map((c, i) => (i < 2 ? c : null));
  s.calici[0].carte = [versata('goccia_1', 'Sara'), versata('goccia_1', 'Sara')];
  s.calici[1].carte = [versata('veleno', 'Sara')];
  alza(s);
  oltreIlVerdetto(s);
  assert.equal(s.fase, 'introUltimo');
  return s;
}

test('Ultimo Calice: si svuota, versano in quattro a partire da chi è di turno, poi tutti scelgono', () => {
  const s = allUltimo(5);
  assert.deepEqual([s.ultimo.calice, s.calici[1].carte.length, s.calici[0]], [1, 0, null]);
  finche(s, 'introUltimo');
  const chi = [];
  for (let k = 0; k < 4; k++) {
    const id = diTurno(s);
    chi.push(id);
    mano(s, id, 'rubino_3', 'veleno', 'scippo');
    assert.equal(applicaMossa(s, id, { tipo: 'brinda', calice: 1 }).ok, false);
    assert.equal(applicaMossa(s, id, { tipo: 'vendi', uid: uidDi(s, id, 'scippo') }).ok, false);
    assert.equal(versa(s, id, 'veleno', 1, false).ok, false);
    okMossa(versa(s, id, 'rubino_3', 1, k % 2 === 0));
  }
  assert.deepEqual(chi, ['Sara', 'Marco', 'Giulia', 'Teo']);
  assert.equal(s.fase, 'sceltaUltimo');
  okMossa(scegliUltimo(s, 'Luca', { beve: true }));
  assert.equal(scegliUltimo(s, 'Luca', { beve: false }).ok, false, 'non si cambia idea');
  assert.equal(scegliUltimo(s, 'Sara', { beve: true, anello: true }).ok, false, 'senza Anello');
  const tv = vistaTv(s);
  assert.deepEqual(tv.haScelto, ['Luca']);
  assert.ok(!JSON.stringify(tv).includes('beve') && !JSON.stringify(vistaTelefono(s, 'Teo')).includes('beve'));
  okMossa(scegliUltimo(s, 'Teo', { beve: true }));
  okMossa(scegliUltimo(s, 'Marco', { beve: false }));
  passa(s, 9.5);
  assert.equal(s.fase, 'sceltaUltimo');
  passa(s, 0.6);
  assert.equal(s.fase, 'rivelazione', 'chi non sceglie in tempo passa');
  const prima = punti(s, 'Luca');
  finoAlVerdetto(s);
  assert.equal(punti(s, 'Luca') - prima, 10);
  assert.equal(s.giocatori.Luca.brindisiPuri, 1, 'gli Ultimi Calici non contano per lo spareggio');
  finche(s, 'verdetto');
  assert.deepEqual([s.portata, s.fase, diTurno(s)], [2, 'pagine', 'Luca'], 'comincia chi viene dopo l’ultimo che ha versato');
});

test('Ultimo Calice: in 3 il primo versa due volte; se scelgono tutti si va avanti subito', () => {
  const s = allUltimo(3);
  finche(s, 'introUltimo');
  const chi = [];
  while (s.fase === 'versaUltimo') {
    const id = diTurno(s);
    chi.push(id);
    mano(s, id, 'goccia_1');
    versa(s, id, 'goccia_1', 1, true);
  }
  assert.deepEqual(chi, ['Sara', 'Marco', 'Luca', 'Sara']);
  for (const id of s.ordine) okMossa(scegliUltimo(s, id, { beve: false }));
  passaTempo(s, 0.05);
  assert.equal(s.fase, 'rivelazione');
  finoAlVerdetto(s);
  assert.deepEqual(vistaTv(s).brindisi.esito.premi, []);
  assert.equal(vistaTv(s).brindisi.svelate.length, 4, 'le carte si svelano lo stesso');
});

test('Ultimo Calice: chi non ha Ingredienti è saltato, chi ha la mano vuota pesca 3', () => {
  const s = allUltimo(4);
  mano(s, 'Sara', 'scippo');
  mano(s, 'Marco');
  s.mazzo.push(carta('goccia_1'), carta('goccia_1'), carta('goccia_1'));
  finche(s, 'introUltimo');
  assert.deepEqual([diTurno(s), quante(s, 'Marco')], ['Marco', 3]);
  // nessuno ha più niente da versare: dopo due giri di tavola si va avanti lo stesso
  okMossa(versa(s, 'Marco', 'goccia_1', 1, true));
  for (const id of s.ordine) mano(s, id, 'scippo');
  s.giocatori.Giulia.mano = [carta('veleno'), carta('scippo')];
  okMossa(applicaMossa(s, 'Giulia', mossaAutomatica(s, 'Giulia')));
  assert.equal(s.fase, 'sceltaUltimo');
  assert.equal(s.ultimo.versati, 2);
  assert.equal(s.calici[1].carte[1].coperta, true);
});

test('Ultimo Calice: tempo scaduto, si versa l’Ingrediente più piccolo scoperto', () => {
  const s = allUltimo(4);
  finche(s, 'introUltimo');
  mano(s, 'Sara', 'corona_4', 'veleno', 'calice_2');
  passa(s, 20.1);
  assert.deepEqual([s.calici[1].carte[0].tipo, s.calici[1].carte[0].coperta, diTurno(s)], ['calice_2', false, 'Marco']);
});

test('gran finale: punti coperti da 🤫 dall’Ultimo Calice al verdetto, Calice Reale +3', () => {
  const s = tavolo(4, { portate: 2 });
  s.portata = 2;
  s.riserva = 0;
  s.calici = [{ reale: true, carte: [] }, { reale: false, carte: [versata('goccia_1', 'Sara'), versata('goccia_1', 'Sara')] }, null];
  alza(s, 'Luca', 1);
  finoAlVerdetto(s);
  assert.notEqual(vistaTv(s).giocatori[0].punti, null);
  oltreIlVerdetto(s);
  finche(s, 'introUltimo');
  while (s.fase === 'versaUltimo') {
    const id = diTurno(s);
    mano(s, id, 'goccia_1');
    versa(s, id, 'goccia_1', 0, false);
    assert.ok(vistaTv(s).giocatori.every((p) => p.punti === null));
    assert.equal(vistaTelefono(s, id).punti, null);
  }
  okMossa(scegliUltimo(s, 'Luca', { beve: true }));
  finche(s, 'sceltaUltimo');
  assert.ok(vistaTv(s).puntiCoperti);
  finoAlVerdetto(s);
  assert.equal(vistaTv(s).brindisi.esito.quota, 7);
  assert.equal(vistaTv(s).giocatori[0].punti, 2 + 1 + 7);
  finche(s, 'verdetto');
  assert.equal(s.fase, 'podio');
});

// ---------------------------------------------------------------------------
// Tutti insieme

test('insieme: scelta segreta, bozza e conferma, il giro parte quando hanno confermato tutti', () => {
  const s = tavolo(3, { modalita: 'insieme' });
  for (const id of s.ordine) mano(s, id, 'goccia_1', 'corona_4', 'veleno');
  const m = (id, tipo, calice, coperta) => ({ tipo: 'versa', uid: uidDi(s, id, tipo), calice, coperta });
  okMossa(scegliMossa(s, 'Luca', m('Luca', 'goccia_1', 0, false)));
  assert.deepEqual(vistaTv(s).haScelto, [], 'una bozza non è una conferma');
  okMossa(scegliMossa(s, 'Luca', m('Luca', 'corona_4', 0, false), { conferma: true }));
  assert.equal(scegliMossa(s, 'Luca', m('Luca', 'goccia_1', 1, false), { conferma: true }).ok, false, 'dopo la conferma non si cambia');
  assert.equal(scegliMossa(s, 'Sara', m('Sara', 'veleno', 0, false)).ok, false);
  assert.equal(scegliMossa(s, 'Sara', m('Sara', 'goccia_1', 0, false), { q: s.q - 1 }).ok, false);
  const tv = JSON.stringify(vistaTv(s));
  assert.ok(!tv.includes('corona_4') && !tv.includes('versa'));
  okMossa(scegliMossa(s, 'Sara', m('Sara', 'veleno', 0, true), { conferma: true }));
  passaTempo(s, 0.05);
  assert.equal(s.fase, 'scelta');
  okMossa(scegliMossa(s, 'Marco', m('Marco', 'goccia_1', 1, true))); // solo bozza
  passa(s, 20);
  assert.equal(s.fase, 'giro');
  finche(s, 'giro');
  assert.deepEqual(s.calici[0].carte.map((c) => [c.tipo, c.autore]), [['corona_4', 'Luca'], ['veleno', 'Sara']]);
  assert.deepEqual(s.calici[1].carte.map((c) => [c.tipo, c.coperta]), [['goccia_1', true]], 'scaduto il tempo vale la bozza');
  assert.deepEqual([s.fase, diTurno(s)], ['scelta', 'Sara'], 'la Candela passa al prossimo');
});

test('insieme: prima Lenti, poi Giullari, vendite e versamenti, in ordine di Candela', () => {
  const s = tavolo(4, { modalita: 'insieme' });
  s.calici[0].carte = [versata('goccia_1', 'Teo'), versata('veleno', 'Sara')];
  mano(s, 'Luca', 'goccia_1');
  mano(s, 'Sara', 'scippo');
  mano(s, 'Marco', 'giullare');
  mano(s, 'Giulia', 'lente');
  const fai = (id, m) => okMossa(scegliMossa(s, id, m, { conferma: true }));
  fai('Luca', { tipo: 'versa', uid: uidDi(s, 'Luca', 'goccia_1'), calice: 1, coperta: false });
  fai('Sara', { tipo: 'vendi', uid: uidDi(s, 'Sara', 'scippo') });
  fai('Marco', { tipo: 'giullare', uid: uidDi(s, 'Marco', 'giullare'), da: 0, a: 1 });
  fai('Giulia', { tipo: 'lente', uid: uidDi(s, 'Giulia', 'lente'), calice: 0 });
  const da = s.nEvento;
  unGiro(s);
  assert.deepEqual(s.eventi.filter((e) => e.n > da && e.tipo !== 'pesca').map((e) => e.tipo), ['lente', 'giullare', 'vendi', 'versa']);
  assert.deepEqual(s.calici[1].carte.map((c) => c.tipo), ['veleno', 'goccia_1']);
});

test('insieme: un Giullare rimasto a mani vuote si scarta e pesca', () => {
  const s = tavolo(3, { modalita: 'insieme' });
  s.calici[0].carte = [versata('goccia_1', 'Sara')];
  for (const id of ['Luca', 'Sara']) mano(s, id, 'giullare');
  mano(s, 'Marco', 'goccia_1');
  for (const id of ['Luca', 'Sara']) okMossa(scegliMossa(s, id, { tipo: 'giullare', uid: uidDi(s, id, 'giullare'), da: 0, a: 1 }, { conferma: true }));
  okMossa(scegliMossa(s, 'Marco', { tipo: 'versa', uid: uidDi(s, 'Marco', 'goccia_1'), calice: 2, coperta: true }, { conferma: true }));
  unGiro(s);
  assert.deepEqual(s.calici.map((c) => c.carte.length), [0, 1, 1]);
  assert.deepEqual([quante(s, 'Luca'), quante(s, 'Sara')], [1, 1]);
  assert.ok(s.eventi.some((e) => e.tipo === 'giullare' && e.vuoto));
});

test('insieme: fino a 10 carte per Calice, il resto trabocca (ma lo scoperto paga lo stesso)', () => {
  const s = tavolo(16, { modalita: 'insieme' });
  s.calici[0].carte = [1, 2, 3, 4].map(() => versata('goccia_1', 'Luca'));
  const scarti = s.scarti.length;
  for (const id of s.ordine) {
    mano(s, id, 'goccia_1', 'goccia_1');
    okMossa(scegliMossa(s, id, { tipo: 'versa', uid: uidDi(s, id, 'goccia_1'), calice: 0, coperta: false }, { conferma: true }));
  }
  unGiro(s);
  assert.equal(s.calici[0].carte.length, 10);
  assert.equal(s.scarti.length, scarti + 10);
  assert.ok(s.ordine.every((id) => punti(s, id) === 1 && quante(s, id) === 2));
});

test('insieme: chi alza lo stesso Calice divide il tesoro; col Veleno il primo è il Brindatore', () => {
  const r = risolviCalice(pila('corona_4', 'rubino_3'), { brindatori: ['P', 'Q', 'R'], imbucati: ['I'] });
  assert.deepEqual(['P', 'Q', 'R', 'I'].map((id) => delta(r, id)), [3, 3, 3, 2]);
  const a = risolviCalice(pila('corona_4', ['veleno', 'A']), { brindatori: ['P', 'Q'], imbucati: ['I'] });
  assert.deepEqual(['P', 'Q', 'I', 'A'].map((id) => delta(a, id)), [-2, -2, -2, 8]);
  const k = risolviCalice(pila('corona_4', ['veleno', 'P']), { brindatori: ['P', 'Q'] });
  assert.equal(delta(k, 'P'), 1);

  const s = tavolo(4, { modalita: 'insieme' });
  s.posto = 2; // la Candela è di Marco
  s.calici[0].carte = [versata('corona_4', 'Sara'), versata('rubino_3', 'Sara')];
  s.calici[1].carte = [versata('goccia_1', 'Sara'), versata('goccia_1', 'Sara')];
  for (const id of s.ordine) mano(s, id, 'goccia_1', 'scippo');
  for (const [id, calice] of [['Luca', 0], ['Marco', 0], ['Sara', 1]]) okMossa(scegliMossa(s, id, { tipo: 'brinda', calice }, { conferma: true }));
  okMossa(scegliMossa(s, 'Giulia', { tipo: 'versa', uid: uidDi(s, 'Giulia', 'goccia_1'), calice: 0, coperta: true }, { conferma: true }));
  unGiro(s);
  assert.deepEqual([s.fase, s.brindisi.calice, s.brindisi.brindatori], ['brindisi', 0, ['Marco', 'Luca']]);
  assert.ok(reazioniPossibili(s, 'Sara').unisciti, 'chi ha alzato un altro Calice si può imbucare');
  okMossa(applicaReazione(s, 'Giulia', 'scippo'));
  assert.deepEqual(s.brindisi.ex, ['Marco', 'Luca'], 'lo Scippo leva il posto a tutti');
  oltreIlVerdetto(s);
  assert.deepEqual([punti(s, 'Giulia'), punti(s, 'Marco'), punti(s, 'Luca')], [8, 0, 0]);
  assert.deepEqual(['Luca', 'Marco', 'Giulia', 'Sara'].map((id) => quante(s, id)), [5, 5, 5, 2]);
  assert.deepEqual([s.fase, s.brindisi.calice, s.brindisi.brindatori], ['brindisi', 1, ['Sara']], 'poi l’altro Calice');
  oltreIlVerdetto(s);
  assert.deepEqual([s.fase, diTurno(s)], ['scelta', 'Giulia']);
});

test('insieme: con un solo Calice rimasto comincia l’Ultimo e le altre alzate si annullano', () => {
  const s = tavolo(4, { modalita: 'insieme' });
  s.riserva = 0;
  s.calici[2] = null;
  for (const c of [0, 1]) s.calici[c].carte = [versata('goccia_1', 'Sara'), versata('goccia_1', 'Sara')];
  s.ordine.forEach((id, i) => okMossa(scegliMossa(s, id, { tipo: 'brinda', calice: i % 2 }, { conferma: true })));
  finche(s, 'scelta', 'giro', 'brindisi', 'rivelazione', 'verdetto');
  assert.deepEqual([s.fase, s.ultimo.calice, s.calici[1].carte.length], ['introUltimo', 1, 0]);
  assert.deepEqual(s.ordine.map((id) => punti(s, id)), [1, 0, 1, 0]);
  finche(s, 'introUltimo');
  assert.equal(diTurno(s), 'Luca', 'versa per primo chi ha la Candela');
});

test('insieme: Calici tutti pieni, è obbligato solo chi ha la Candela; mano vuota, si può solo alzare', () => {
  const s = tavolo(3, { modalita: 'insieme' });
  for (const c of s.calici) c.carte = [1, 2, 3, 4, 5].map(() => versata('goccia_1', 'Sara'));
  for (const id of s.ordine) mano(s, id, 'goccia_1');
  assert.deepEqual([possibilita(s, 'Luca').obbligo, possibilita(s, 'Luca').aspetta], ['pieni', false]);
  assert.deepEqual([possibilita(s, 'Sara').obbligo, possibilita(s, 'Sara').aspetta], [null, true]);
  assert.deepEqual(mossaAutomatica(s, 'Sara'), { tipo: 'aspetta' });
  mano(s, 'Sara');
  assert.deepEqual([possibilita(s, 'Sara').obbligo, possibilita(s, 'Sara').aspetta], ['mano', false]);
});

test('insieme: gli scollegati non si aspettano', () => {
  const s = tavolo(3, { modalita: 'insieme' });
  sincronizza(s, giocatori(3).map((id) => ({ id, collegato: id === 'Luca' })));
  okMossa(scegliMossa(s, 'Luca', mossaAutomatica(s, 'Luca'), { conferma: true }));
  passa(s, 2.2);
  assert.equal(s.fase, 'giro');
});

// ---------------------------------------------------------------------------
// Chi entra, chi esce, chi rientra

test('chi entra a partita iniziata parte da 0 e gioca dalla Portata dopo', () => {
  const s = tavolo(3);
  assert.equal(sincronizza(s, [...giocatori(3), 'Nuovo'].map((id) => ({ id, collegato: true }))), true);
  assert.equal(vistaTelefono(s, 'Nuovo').dentro, false);
  assert.equal(applicaMossa(s, 'Nuovo', { tipo: 'brinda', calice: 0 }).ok, false);
  assert.ok(vistaTv(s).giocatori.some((p) => p.id === 'Nuovo' && !p.dentro));
  s.brindisi = { calice: 0, ultimo: true, brindatori: [], ex: [], esito: null };
  s.fase = 'verdetto';
  s.trascorso = 2;
  avanti(s);
  assert.deepEqual([s.ordine.includes('Nuovo'), quante(s, 'Nuovo'), s.giocatori.Nuovo.gettoni], [true, 5, 1]);
});

test('chi viene tolto: il turno passa, le sue carte restano, il suo Veleno non paga nessuno', () => {
  let s = tavolo(4);
  togliGiocatore(s, 'Luca');
  assert.deepEqual([diTurno(s), s.fase], ['Sara', 'turno']);
  s = tavolo(4);
  s.calici[0].carte = [versata('corona_4', 'Luca'), versata('veleno', 'Sara')];
  alza(s, 'Luca');
  togliGiocatore(s, 'Sara');
  finoAlVerdetto(s);
  assert.deepEqual(s.ordine.map((id) => punti(s, id)), [0, 0, 0]);
  oltreIlVerdetto(s);
  assert.equal(diTurno(s), 'Marco');
  // se ne va chi stava brindando: il Calice torna sul tavolo e i Gettoni restano a chi li aveva
  s = tavolo(4);
  s.calici[0].carte = [versata('corona_4', 'Luca'), versata('goccia_1', 'Sara')];
  alza(s, 'Luca');
  applicaReazione(s, 'Marco', 'unisciti');
  togliGiocatore(s, 'Luca');
  assert.deepEqual([s.fase, diTurno(s), s.calici[0].carte.length, s.giocatori.Marco.gettoni], ['turno', 'Sara', 2, 1]);
  // l'ultimo della tavola se ne va durante il suo Brindisi scippato: tocca al primo
  s = tavolo(4);
  s.posto = 3;
  s.calici[0].carte = [versata('corona_4', 'Luca'), versata('goccia_1', 'Sara')];
  mano(s, 'Marco', 'scippo');
  alza(s, 'Giulia');
  okMossa(applicaReazione(s, 'Marco', 'scippo'));
  togliGiocatore(s, 'Giulia');
  oltreIlVerdetto(s);
  assert.equal(diTurno(s), 'Luca');
  for (const id of ['Luca', 'Sara', 'Marco']) togliGiocatore(s, id);
  assert.equal(s.fase, 'podio');
});

test('spareggi: rubini, poi avvelenati, poi Brindisi puri, poi pari merito', () => {
  const s = tavolo(5);
  const metti = (id, punti, avvelenamenti, brindisiPuri) => Object.assign(s.giocatori[id], { punti, avvelenamenti, brindisiPuri });
  metti('Luca', 10, 0, 5);
  metti('Sara', 10, 2, 0);
  metti('Marco', 12, 0, 0);
  metti('Giulia', 10, 0, 5);
  metti('Teo', 10, 0, 6);
  assert.deepEqual(classificaCarte(s).map((r) => [r.id, r.posizione]), [['Marco', 1], ['Sara', 2], ['Teo', 3], ['Luca', 4], ['Giulia', 4]]);
});

// ---------------------------------------------------------------------------
// CPU

test('CPU: stima il Calice solo con quello che sa', () => {
  const c = (...carte) => ({ reale: false, carte: carte.map(([tipo, autore = 'X']) => ({ tipo, autore, coperta: true })) });
  let r = stimaCalice('io', c(['corona_4'], [null]));
  assert.ok(Math.abs(r.valoreAtteso - 6.1) < 1e-9 && r.probVeleno > 0.3 && r.probVeleno < 0.5);
  assert.equal(stimaCalice('io', c(['corona_4'], ['veleno', 'io'])).mio, 1);
  assert.equal(stimaCalice('io', c([null], ['antidoto', 'io'])).probVeleno, 0);
  assert.equal(stimaCalice('io', c(['antidoto', 'io'], ['veleno'])).probVeleno, 0);
  assert.equal(stimaCalice('io', c(['veleno'], ['antidoto'], ['veleno'])).probVeleno, 1);
  r = stimaCalice('io', c(['rubino_3'], ['elisir_x2', 'io'], ['specchio', 'io']));
  assert.equal(r.valoreAtteso, 15);
});

test('CPU: cambiando le carte che non può conoscere, decide allo stesso modo', () => {
  for (let k = 1; k <= 60; k++) {
    const s = tavolo(5, { modalita: k % 2 ? 'turno' : 'insieme' }, k);
    const rnd = seeded(k);
    for (const c of s.calici) for (let i = 0; i < rnd.int(1, 4); i++) c.carte.push(versata(rnd.pick(['goccia_1', 'corona_4', 'antidoto']), rnd.pick(s.ordine), rnd.next() < 0.6));
    const altro = JSON.parse(JSON.stringify(s));
    for (const c of altro.calici) for (const x of c.carte) if (x.coperta && x.autore !== 'Luca') x.tipo = 'veleno';
    for (const id of altro.ordine) if (id !== 'Luca') for (const x of altro.giocatori[id].mano) x.tipo = 'scippo';
    altro.mazzo.reverse();
    assert.deepEqual(decidiMossa(conoscenza(s, 'Luca'), cpuFinta(seeded(k))), decidiMossa(conoscenza(altro, 'Luca'), cpuFinta(seeded(k))));
  }
});

test('CPU: non beve il proprio Veleno e scippa solo i Calici che valgono', () => {
  const s = tavolo(4);
  s.calici[0].carte = [versata('corona_4', 'Marco'), versata('veleno', 'Sara')];
  mano(s, 'Sara', 'scippo', 'anello');
  alza(s);
  for (let k = 1; k < 40; k++) assert.equal(decidiReazione(conoscenza(s, 'Sara'), cpuFinta(seeded(k))), null);
  s.calici[0].carte = [versata('corona_4', 'Marco'), versata('corona_4', 'Sara', true)];
  assert.equal(decidiReazione(conoscenza(s, 'Sara'), cpuFinta(seeded(1))), 'scippo');
  s.fase = 'sceltaUltimo';
  s.ultimo = { calice: 0, versati: 2, tentativi: 0, versatore: 'Sara' };
  s.calici[0].carte = [versata('corona_4', 'Marco'), versata('veleno', 'Sara')];
  assert.equal(decidiUltimo(conoscenza(s, 'Sara'), cpuFinta(seeded(3))).beve, false);
});

// ---------------------------------------------------------------------------
// Partite intere: finiscono tutte, e a ogni passo le regole di base restano vere

function controlla(s) {
  const carte = [...s.mazzo, ...s.scarti, ...Object.values(s.giocatori).flatMap((p) => p.mano), ...s.calici.flatMap((c) => c?.carte || [])];
  assert.equal(new Set(carte.map((c) => c.uid)).size, carte.length, 'carta doppia');
  assert.deepEqual(carte.map((c) => c.tipo).sort(), creaMazzo(s.ordine.length, s.portata).sort(), 'carte perse o cambiate');
  const massimo = s.modalita === 'insieme' ? 10 : 5;
  for (const c of s.calici) {
    if (!c) continue;
    assert.ok(c.carte.length <= massimo);
    assert.ok(c.carte.every((x) => x.tipo !== 'veleno' || x.coperta), 'Veleno scoperto');
  }
  for (const p of Object.values(s.giocatori)) {
    assert.ok(p.mano.length <= CARTE_MANO && p.punti >= 0 && p.gettoni >= 0 && Number.isInteger(p.punti));
  }
}

// Se si rinomina ogni carta segreta, la vista non deve cambiare di una virgola.
function senzaSegreti(s) {
  const finto = JSON.parse(JSON.stringify(s));
  const svela = s.fase === 'rivelazione' || s.fase === 'verdetto';
  const cambia = (c) => (c.tipo = 'SEGRETO');
  finto.mazzo.forEach(cambia);
  finto.scarti.forEach(cambia);
  // (le mani restano valide per calcolare che cosa si può fare: si scambiano solo i tipi)
  finto.calici.forEach((c) => c?.carte.filter((x) => x.coperta).forEach(cambia));
  if (svela) finto.brindisi.esito.passi.slice(finto.brindisi.passo).forEach((p) => Object.assign(p, { tipo: 'SEGRETO', vera: 'SEGRETO', valore: -99, avvelenatore: 'SEGRETO' }));
  finto.scelte = Object.fromEntries(Object.entries(finto.scelte).map(([id, x]) => [id, { confermata: x.confermata, mossa: 'SEGRETO', beve: 'SEGRETO', anello: 'SEGRETO' }]));
  if (s.fase === 'brindisi') {
    finto.brindisi.uniti = Object.fromEntries(s.ordine.map((id) => [id, true]));
    finto.brindisi.anelli = {};
  }
  finto.lenti = {};
  finto.note = {};
  const rimescola = (tranne) => {
    for (const id of finto.ordine) if (id !== tranne) finto.giocatori[id].mano.forEach((c) => (c.tipo = 'goccia_1'));
  };
  rimescola(null);
  assert.deepEqual(vistaTv(finto), vistaTv(s), 'la TV mostra un segreto');
  const id = s.ordine[s.q % s.ordine.length];
  finto.giocatori[id].mano = JSON.parse(JSON.stringify(s.giocatori[id].mano));
  finto.lenti = { [id]: s.lenti[id] };
  if (!s.lenti[id]) finto.lenti = {};
  if (s.note[id]) finto.note = { [id]: s.note[id] };
  if (s.fase === 'brindisi') {
    finto.brindisi.uniti = Object.fromEntries(s.ordine.map((x) => [x, x === id ? !!s.brindisi.uniti[id] : true]));
    if (s.brindisi.anelli[id]) finto.brindisi.anelli = { [id]: true };
  }
  assert.deepEqual(vistaTelefono(finto, id), vistaTelefono(s, id), `il telefono di ${id} mostra un segreto`);
}

function giocaPartita(n, opzioni, seme, { ogniFase = () => {}, dt = 0.1 } = {}) {
  const rnd = seeded(seme);
  let s = creaPartitaCarte(giocatori(n), opzioni, seme);
  const cervelli = Object.fromEntries(s.ordine.map((id, i) => [id, cpuFinta(rnd, i % 3)]));
  const pilota = creaPilota((id) => cervelli[id]);
  let q = -1;
  let t = 0;
  for (; s.fase !== 'podio' && t < 3 * 3600; t += dt) {
    const fatto = pilota(s);
    passaTempo(s, dt);
    if (s.q !== q || fatto) {
      q = s.q;
      controlla(s);
      s = ogniFase(s) || s;
    }
  }
  assert.equal(s.fase, 'podio', `partita non finita: ${n} giocatori, ${JSON.stringify(opzioni)}`);
  return { stato: s, minuti: t / 60 };
}

for (const modalita of ['turno', 'insieme']) {
  test(`partite intere (${modalita}): 3, 8, 12 e 16 CPU, con 2, 3 e 4 Portate`, () => {
    for (const n of [3, 8, 12, 16]) {
      for (const portate of [2, 3, 4]) {
        for (let k = 0; k < 3; k++) {
          const { stato, minuti } = giocaPartita(n, { modalita, portate }, 1000 * n + 10 * portate + k, { ogniFase: senzaSegreti });
          assert.equal(stato.portata, portate);
          assert.ok(minuti < 60, `${minuti} minuti`);
          assert.ok(classificaCarte(stato)[0].punti > 0);
        }
      }
    }
  });

  test(`salvare e riprendere (${modalita}): lo stato resta identico e la partita prosegue uguale`, () => {
    const o = { modalita, portate: 2 };
    const intera = giocaPartita(5, o, 77).stato;
    const ripresa = giocaPartita(5, o, 77, {
      ogniFase(s) {
        const copia = JSON.parse(JSON.stringify(s));
        assert.deepEqual(copia, s);
        return copia;
      },
    }).stato;
    assert.deepEqual(ripresa, intera);
  });

  test(`senza nessuna mossa (${modalita}): i tempi scadono e la partita finisce lo stesso`, () => {
    for (const collegato of [true, false]) {
      const s = creaPartitaCarte(giocatori(4), { modalita, portate: 2 }, 5);
      sincronizza(s, giocatori(4).map((id) => ({ id, collegato })));
      for (let i = 0; i < 100000 && s.fase !== 'podio'; i++) {
        passaTempo(s, 0.25);
        if (i % 20 === 0) controlla(s);
      }
      assert.equal(s.fase, 'podio');
    }
  });

  test(`gente che entra ed esce di continuo (${modalita}): la partita non si blocca`, () => {
    for (let seme = 1; seme <= 25; seme++) {
      const rnd = seeded(seme);
      const cpu = cpuFinta(rnd);
      const s = creaPartitaCarte(giocatori(6), { modalita, portate: 2 }, seme);
      const pilota = creaPilota(() => cpu);
      let presenti = giocatori(6);
      let nuovi = 0;
      for (let i = 0; i < 60000 && s.fase !== 'podio'; i++) {
        pilota(s);
        passaTempo(s, 0.1);
        if (rnd.next() < 0.004) {
          if (presenti.length > 2 && rnd.next() < 0.5) presenti = presenti.filter((id) => id !== rnd.pick(presenti));
          else if (presenti.length < 16) presenti = [...presenti, `N${++nuovi}`];
          sincronizza(s, presenti.map((id) => ({ id, collegato: rnd.next() < 0.9 })));
          assert.deepEqual(Object.keys(s.giocatori).sort(), [...presenti].sort());
          vistaTv(s);
          for (const id of presenti) vistaTelefono(s, id);
        }
        assert.ok(s.posto < s.ordine.length || s.fase === 'podio');
      }
      assert.equal(s.fase, 'podio');
    }
  });
}

test('ordine dei turni: tutti giocano lo stesso numero di turni, uno in più o in meno per Portata', () => {
  const s = tavolo(4);
  const turni = {};
  let q = -1;
  for (let i = 0; i < 40000 && s.portata === 1; i++) {
    if (s.q !== q && ['turno', 'versaUltimo'].includes(s.fase)) turni[diTurno(s)] = (turni[diTurno(s)] || 0) + 1;
    q = s.q;
    passaTempo(s, 0.5);
  }
  const n = Object.values(turni);
  assert.ok(Math.max(...n) - Math.min(...n) <= 1, JSON.stringify(turni));
});

test('ogni carta ha nome, simbolo, colore e un testo corto per il telefono', () => {
  for (const [tipo, c] of Object.entries(CARTE)) {
    for (const campo of ['nome', 'simbolo', 'badge', 'colore', 'testo', 'spiega']) assert.ok(c[campo], `${tipo}.${campo}`);
    assert.ok(c.testo.length <= 36, tipo);
    assert.equal(eIngrediente(tipo), ['tesoro', 'alchimia'].includes(c.famiglia));
  }
});

// ---------------------------------------------------------------------------
// La pescata sul telefono

const vistaPesca = (uids, altro = {}) => ({ run: 'r', fase: 'turno', dentro: true, tocca: false, mano: uids.map((uid) => (typeof uid === 'number' ? { uid, tipo: 'goccia_1' } : uid)), ...altro });

test('pescata: a inizio Portata si pescano tutte, poi solo le carte nuove', () => {
  const p = creaPesca({});
  const inizio = vistaPesca([1, 2, 3], { fase: 'pagine' });
  p.aggiorna(inizio, 0);
  assert.deepEqual(p.daPescare(inizio), [1, 2, 3]);
  assert.equal(p.scaduta(inizio, 1000), false, 'durante le pagine non c’è fretta');
  assert.deepEqual([p.prendi(inizio, 1), p.prendi(inizio, 1), p.prendi(inizio, 1), p.prendi(inizio, 1)], [1, 2, 3, null]);
  const dopo = vistaPesca([1, 3, 4]);
  p.aggiorna(dopo, 10);
  assert.deepEqual(p.daPescare(dopo), [4]);
});

test('pescata: chi non tocca il mazzo riceve le carte da solo, prima se è il suo turno', () => {
  const p = creaPesca({});
  p.aggiorna(vistaPesca([1]), 0);
  const v = vistaPesca([1, 2, 3]);
  p.aggiorna(v, 10);
  assert.equal(p.scaduta(v, 10 + ATTESA_PESCA - 0.1), false);
  const mio = { ...v, tocca: true };
  p.aggiorna(mio, 11);
  assert.equal(p.scaduta(mio, 11 + ATTESA_PESCA_MIO_TURNO - 0.1), false);
  const ora = 11 + ATTESA_PESCA_MIO_TURNO;
  assert.equal(p.scaduta(mio, ora), true);
  p.prendi(mio, ora, true);
  assert.equal(p.scaduta(mio, ora + PASSO_PESCA_AUTOMATICA), true);
  p.prendi(mio, ora + PASSO_PESCA_AUTOMATICA, true);
  assert.equal(p.scaduta(mio, ora + 100), false);
});

test('pescata: nel Brindisi si aspetta, ma una Reazione appena pescata si vede subito', () => {
  const p = creaPesca({});
  p.aggiorna(vistaPesca([1]), 0);
  const v = vistaPesca([1, 2, { uid: 3, tipo: 'scippo' }], { fase: 'brindisi' });
  p.aggiorna(v, 1);
  assert.deepEqual(p.daPescare(v), [2]);
  assert.equal(p.scaduta(v, 50), false);
  const turno = { ...v, fase: 'turno' };
  p.aggiorna(turno, 51);
  assert.equal(p.scaduta(turno, 51), false, 'quando torna la mano c’è ancora tempo per pescare');
  assert.equal(p.scaduta(turno, 51 + ATTESA_PESCA), true);
});

test('pescata: riaprire il telefono non fa ripescare la mano, la pausa nemmeno', () => {
  const memoria = {};
  const v = vistaPesca([1, 2]);
  const p = creaPesca(memoria);
  p.aggiorna(v, 0);
  assert.deepEqual(p.daPescare(v), []);
  const pagine = vistaPesca([7, 8], { fase: 'pagine' });
  p.aggiorna(pagine, 1);
  p.prendi(pagine, 1);
  const dopoLaPausa = creaPesca(memoria);
  dopoLaPausa.aggiorna(pagine, 2);
  assert.deepEqual(dopoLaPausa.daPescare(pagine), [8]);
});

test('pescata: lo schermo sa quante carte prende ognuno, non quali; la distribuzione iniziale è muta', () => {
  const s = tavolo(3);
  assert.ok(!s.eventi.some((e) => e.tipo === 'pesca'));
  mano(s, 'Luca', 'goccia_1', 'veleno');
  okMossa(applicaMossa(s, 'Luca', { tipo: 'versa', uid: uidDi(s, 'Luca', 'goccia_1'), calice: 0, coperta: false }));
  const e = s.eventi.find((x) => x.tipo === 'pesca');
  assert.deepEqual(Object.keys(e).sort(), ['chi', 'n', 'quante', 'tipo']);
  assert.deepEqual([e.chi, e.quante], ['Luca', 1]);
});
