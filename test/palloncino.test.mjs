// Regole di Palloncino al Limite: valore, serie uguale per tutti, scoppi, nodi, punteggio.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA, LIMITE_MIN, LIMITE_MAX, ARIA_MIN_NODO, ARIA_PER_CORSA, ARIA_MAX_SEC, ARIA_RAFFICA, STORDITO, PAUSA_NODO,
  valorePalloncino, seriePalloncini, statoGomma, nuovoGonfiatore, specDi, pompaAria, annodaPalloncino, punteggio,
} from '../public/games/palloncino/regole.js';

// palloncini con un limite noto, per provare i casi al millimetro
const serie = [60, 90, 52, 70].map((limite) => ({ limite, inizioLucido: 0.65, inizioCritico: 0.84 }));

// pompa a corse intere, con calma, fino ad avere `aria` unità nel palloncino
function gonfia(q, aria, t) {
  while (aria - q.aria > 1e-9) {
    t += 0.5;
    if (pompaAria(q, Math.min(ARIA_PER_CORSA, aria - q.aria), t) !== 'ok') break;
  }
  return t;
}

test('il valore cresce sempre, e più che in proporzione', () => {
  // sotto le 11 unità due valori vicini possono arrotondare allo stesso punto
  for (let a = 1; a <= LIMITE_MAX; a++) {
    const salita = valorePalloncino(a) - valorePalloncino(a - 1);
    assert.ok(a > 11 ? salita > 0 : salita >= 0, `a ${a}`);
  }
  assert.equal(valorePalloncino(0), 0);
  assert.equal(valorePalloncino(25), 26);
  assert.equal(valorePalloncino(50), 75);
  assert.equal(valorePalloncino(95), 221);
  assert.ok(valorePalloncino(80) > 2.5 * valorePalloncino(40));
});

test('la serie dipende solo dal seme ed è la stessa per tutti', () => {
  assert.deepEqual(seriePalloncini(7), seriePalloncini(7));
  assert.notDeepEqual(seriePalloncini(7), seriePalloncini(8));
  const s = seriePalloncini(1234);
  for (const p of s) {
    assert.ok(p.limite >= LIMITE_MIN && p.limite <= LIMITE_MAX);
    assert.ok(p.inizioLucido < p.inizioCritico && p.inizioCritico < 1);
  }
  assert.ok(s.some((p) => p.limite < 60) && s.some((p) => p.limite > 90), 'ce ne sono di fragili e di elastici');
  // due giocatori sullo stesso #k hanno lo stesso limite, anche se ci arrivano in momenti diversi
  const a = nuovoGonfiatore(s);
  const b = nuovoGonfiatore(s);
  gonfia(a, 20, 0);
  annodaPalloncino(a, 3);
  assert.equal(a.k, 2);
  gonfia(b, 30, 10);
  annodaPalloncino(b, 14);
  assert.equal(specDi(a), specDi(b));
});

test('la gomma diventa lucida e poi critica avvicinandosi al limite', () => {
  const p = serie[0];
  assert.equal(statoGomma(0, p), 'normale');
  assert.equal(statoGomma(38, p), 'normale');
  assert.equal(statoGomma(39.5, p), 'lucido');
  assert.equal(statoGomma(50, p), 'lucido');
  assert.equal(statoGomma(51, p), 'critico');
});

test('oltre il limite scoppia: niente punti, stordimento e palloncino nuovo', () => {
  const q = nuovoGonfiatore(serie);
  let t = gonfia(q, 55, 0);
  assert.equal(q.k, 1);
  assert.equal(pompaAria(q, 5, t + 0.5), 'scoppio');
  t += 0.5;
  assert.equal(q.punti, 0);
  assert.equal(q.scoppi, 1);
  assert.equal(q.k, 2);
  assert.equal(q.aria, 0);
  assert.equal(pompaAria(q, 5, t + STORDITO - 0.05), 'niente', 'da stordito pompare non serve');
  assert.equal(annodaPalloncino(q, t + 1), 0);
  assert.equal(q.aria, 0);
  assert.equal(pompaAria(q, 5, t + STORDITO + 0.01), 'ok');
});

test('annodare prima del limite mette i punti in cassa e passa al successivo', () => {
  const q = nuovoGonfiatore(serie);
  let t = gonfia(q, ARIA_MIN_NODO - 1, 0);
  assert.equal(annodaPalloncino(q, t), 0, 'palloncino quasi vuoto');
  t = gonfia(q, 50, t);
  assert.equal(annodaPalloncino(q, t), 75);
  assert.equal(q.punti, 75);
  assert.equal(q.migliore, 75);
  assert.equal(q.k, 2);
  assert.equal(q.aria, 0);
  assert.equal(pompaAria(q, 5, t + PAUSA_NODO - 0.05), 'niente', 'il palloncino nuovo non è ancora pronto');
  assert.equal(annodaPalloncino(q, t + 0.1), 0);
  t = gonfia(q, 25, t + PAUSA_NODO);
  assert.equal(annodaPalloncino(q, t), 26);
  assert.equal(q.punti, 101);
  assert.equal(q.migliore, 75);
});

test('allo scadere contano solo i palloncini annodati', () => {
  const q = nuovoGonfiatore(serie);
  let t = gonfia(q, 40, 0);
  const incassati = annodaPalloncino(q, t);
  gonfia(q, 45, t + 1);
  assert.ok(q.aria > 40);
  assert.equal(annodaPalloncino(q, DURATA), 0);
  assert.equal(annodaPalloncino(q, DURATA + 0.2), 0);
  assert.equal(pompaAria(q, 5, DURATA), 'niente');
  assert.equal(q.punti, incassati);
  assert.ok(Math.floor(punteggio(q)) === incassati);
});

test("l'aria che arriva tutta insieme è limitata", () => {
  const q = nuovoGonfiatore(serie);
  pompaAria(q, 1000, 1);
  assert.equal(q.aria, ARIA_RAFFICA, 'un pacchetto anomalo non gonfia il palloncino in un colpo');
  assert.equal(pompaAria(q, 1000, 1), 'niente');
  // martellando per un secondo passa al massimo ARIA_MAX_SEC
  for (let i = 1; i <= 100; i++) pompaAria(q, 50, 1 + i / 100);
  assert.ok(q.aria <= ARIA_RAFFICA + ARIA_MAX_SEC + 1e-6, `${q.aria}`);
  for (const cattivo of [-5, 0, NaN, Infinity]) assert.equal(pompaAria(q, cattivo, 9), 'niente');
});

test('a pari punti vince chi ha annodato il palloncino più grosso', () => {
  const a = { punti: 101, migliore: 75 };
  const b = { punti: 101, migliore: 101 };
  assert.ok(punteggio(b) > punteggio(a));
  assert.ok(punteggio({ punti: 102, migliore: 26 }) > punteggio(b));
});
