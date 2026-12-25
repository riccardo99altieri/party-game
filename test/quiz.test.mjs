// Quiz: la banca domande vera (domande-quiz.txt), il parser, il pescaggio, i punti.
// Fa anche da controllo per chi aggiunge domande a mano: se una è scritta male, si vede qui.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { creaCpu } from '../public/games/cpu.js';
import { seeded } from '../public/shared/util.js';
import {
  analizzaDomandeQuiz,
  estraiDomandeQuiz,
  segnaUsata,
  preparaDomanda,
  calcolaEsitoDomanda,
  classificaQuiz,
  tuttiConfermati,
  avanzaOrologi,
  bonusRapidita,
  bonusSerie,
  domandeSprint,
  inSprint,
  nuovoGiocatore,
  pianificaBot,
  probabilitaBot,
  idDomanda,
  CATEGORIE_BASE,
  DIFFICOLTA,
} from '../public/quiz/regole.js';

const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FILE = path.join(radice, 'domande-quiz.txt');
const vere = analizzaDomandeQuiz(fs.readFileSync(FILE, 'utf8'));

// Il parser avvisa in console: nei test sui blocchi sbagliati non serve vederlo.
function analizzaZitto(testo) {
  const warn = console.warn;
  const avvisi = [];
  console.warn = (m) => avvisi.push(m);
  try {
    return { ...analizzaDomandeQuiz(testo), avvisi };
  } finally {
    console.warn = warn;
  }
}

const blocco = (testata, sbagliate = ['b', 'c', 'd']) => [testata, '* a', ...sbagliate.map((s) => `- ${s}`)].join('\n');

function banca(quante, categorie = CATEGORIE_BASE) {
  return categorie.flatMap((c) =>
    Array.from({ length: quante }, (_, i) => ({ id: idDomanda(`${c}${i}`), categoria: c, difficolta: DIFFICOLTA[i % 3], testo: `${c} ${i}?`, corretta: 'a', errate: ['b', 'c', 'd'] })),
  );
}

const conta = (arr, chiave) => arr.reduce((m, x) => ({ ...m, [x[chiave]]: (m[x[chiave]] || 0) + 1 }), {});

test('domande-quiz.txt: almeno 500 domande, nessun errore, 4 risposte diverse', () => {
  assert.deepEqual(vere.errori, []);
  assert.ok(vere.domande.length >= 500, `solo ${vere.domande.length} domande`);
  for (const d of vere.domande) {
    assert.equal(new Set([d.corretta, ...d.errate].map((s) => s.toLowerCase())).size, 4, d.testo);
    assert.ok(DIFFICOLTA.includes(d.difficolta));
  }
  assert.equal(new Set(vere.domande.map((d) => d.id)).size, vere.domande.length, 'impronte tutte diverse');
  for (const c of CATEGORIE_BASE) assert.ok(vere.categorie.find((x) => x.nome === c)?.n > 0, c);
});

test('parser: commenti, difficoltà, categorie, ordine delle risposte, a capo di Windows e BOM', () => {
  const r = analizzaZitto(
    `\uFEFF# commento\n${blocco('[cultura generale] Prima?')}\n\n  # altro commento\n[MUSICA | difficile] Seconda?\n- x\n- y\n* z\n- w\n\n${blocco('[giochi da tavolo|boh] Terza?')}\n\n${blocco('[Giochi Da Tavolo | Facile] Quarta?')}\n`.replace(/\n/g, '\r\n'),
  );
  assert.deepEqual(r.errori, []);
  assert.deepEqual(
    r.domande.map((d) => [d.categoria, d.difficolta, d.testo, d.corretta]),
    [
      ['Cultura Generale', 'Media', 'Prima?', 'a'],
      ['Musica', 'Difficile', 'Seconda?', 'z'],
      ['Giochi Da Tavolo', 'Media', 'Terza?', 'a'],
      ['Giochi Da Tavolo', 'Facile', 'Quarta?', 'a'],
    ],
  );
  assert.deepEqual(r.categorie, [{ nome: 'Cultura Generale', n: 1 }, { nome: 'Musica', n: 1 }, { nome: 'Giochi Da Tavolo', n: 2 }]);
});

test('parser: un blocco sbagliato si scarta da solo, quelli vicini restano', () => {
  const guasti = {
    'tre risposte': blocco('[Cinema] X?', ['b', 'c']),
    'cinque risposte': blocco('[Cinema] X?', ['b', 'c', 'd', 'e']),
    'due giuste': '[Cinema] X?\n* a\n* b\n- c\n- d',
    'nessuna giusta': '[Cinema] X?\n- a\n- b\n- c\n- d',
    'risposte uguali': blocco('[Cinema] X?', ['A', 'c', 'd']),
    'senza categoria': blocco('X?'),
    'parentesi aperta': blocco('[Cinema X?'),
    'senza testata': '* a\n- b\n- c\n- d',
    'risposta vuota': '[Cinema] X?\n* a\n- b\n-\n- d',
    'domanda doppia': blocco('[Cinema]  PRIMA? '),
  };
  for (const [nome, guasto] of Object.entries(guasti)) {
    const r = analizzaZitto(`${blocco('[Cinema] Prima?')}\n\n${guasto}\n\n${blocco('[Cinema] Dopo?')}`);
    assert.deepEqual(r.domande.map((d) => d.testo), ['Prima?', 'Dopo?'], nome);
    assert.equal(r.errori.length, 1, nome);
    assert.equal(r.errori[0].riga, 7, nome);
    assert.equal(r.avvisi.length, 1, nome);
  }
  for (const vuoto of ['', null, undefined, '# solo commenti']) assert.deepEqual(analizzaZitto(vuoto).domande, []);
});

test('pescaggio: categorie in parti uguali, nessuna domanda doppia, finale più difficile', () => {
  for (const n of [10, 15, 20, 30]) {
    const { scelte } = estraiDomandeQuiz(vere.domande, { n, rng: seeded(n).next });
    assert.equal(scelte.length, n);
    assert.equal(new Set(scelte.map((d) => d.id)).size, n);
    const per = Object.values(conta(scelte, 'categoria'));
    assert.equal(per.length, 4);
    assert.ok(Math.max(...per) - Math.min(...per) <= 1);
    for (let i = 1; i < n; i++) assert.notEqual(scelte[i].categoria, scelte[i - 1].categoria);
    const livello = (d) => DIFFICOLTA.indexOf(d.difficolta);
    const media = (a) => a.reduce((s, d) => s + livello(d), 0) / a.length;
    assert.ok(media(scelte.slice(0, n / 2)) <= media(scelte.slice(Math.ceil(n / 2))));
  }
  const { scelte } = estraiDomandeQuiz(vere.domande, { n: 10, categorie: ['Musica', 'Cinema'] });
  assert.deepEqual(conta(scelte, 'categoria'), { Musica: 5, Cinema: 5 });
});

test('pescaggio: niente ripetizioni finché una categoria non è finita, poi ricomincia', () => {
  const domande = banca(10); // 40 in tutto
  let usate = [];
  const uscite = new Set();
  for (let partita = 0; partita < 4; partita++) {
    const r = estraiDomandeQuiz(domande, { n: 10, categorie: null, usate });
    usate = r.usate;
    for (const d of r.scelte) usate = segnaUsata(usate, d.id);
    r.scelte.forEach((d) => uscite.add(d.id));
  }
  // 10 domande divise per 4 non sono sempre pari: qualche categoria può finire prima delle altre
  assert.ok(uscite.size >= 36, `solo ${uscite.size}`);

  const una = banca(12, ['Musica']);
  const prima = estraiDomandeQuiz(una, { n: 10, usate: [] });
  const memoria = prima.scelte.map((d) => d.id);
  const seconda = estraiDomandeQuiz(una, { n: 10, usate: [...memoria, 'altra'] });
  const nuove = una.filter((d) => !memoria.includes(d.id)).map((d) => d.id);
  assert.ok(nuove.every((id) => seconda.scelte.some((d) => d.id === id)), 'prima escono le due mai viste');
  assert.equal(new Set(seconda.scelte.map((d) => d.id)).size, 10);
  assert.deepEqual(seconda.usate, ['altra'], 'memoria azzerata solo per la categoria finita');

  assert.equal(estraiDomandeQuiz(una, { n: 30 }).scelte.length, 12, 'se non bastano, escono tutte');
  assert.equal(estraiDomandeQuiz([], { n: 10 }).scelte.length, 0);
});

test('risposte mescolate: la giusta resta giusta e finisce in tutte le posizioni', () => {
  const d = banca(1)[0];
  const posizioni = [0, 0, 0, 0];
  const rng = seeded(7).next;
  for (let i = 0; i < 4000; i++) {
    const p = preparaDomanda(d, rng);
    assert.equal(p.opzioni[p.corretta], d.corretta);
    assert.deepEqual([...p.opzioni].sort(), ['a', 'b', 'c', 'd']);
    posizioni[p.corretta]++;
  }
  for (const n of posizioni) assert.ok(n > 850 && n < 1150, posizioni.join());
});

const stato = (serie = {}) => Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { ...nuovoGiocatore(), punti: 50, serie: serie[id] || 0, serieMax: serie[id] || 0 }]));
const ok = (tempo) => ({ opzione: 1, tempo, confermata: true });
const no = (tempo) => ({ opzione: 0, tempo, confermata: true });

test('bonus rapidità e serie', () => {
  assert.deepEqual([-1, 0, 8, 15, 30, 40].map(bonusRapidita), [30, 30, 22, 15, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 12].map(bonusSerie), [0, 0, 0, 10, 20, 30, 30]);
});

test('esito: base, rapidità, Fulmine solo al primo giusto, errore che azzera la serie', () => {
  const r = calcolaEsitoDomanda(stato({ c: 4 }), { a: ok(8), b: ok(15), c: no(1) }, 1);
  assert.deepEqual(r.esiti.a, { esatta: true, opzione: 1, base: 100, rapidita: 22, fulmine: 15, serie: 0, genio: 0, totale: 137 });
  assert.equal(r.esiti.b.totale, 115);
  assert.deepEqual([r.esiti.c.totale, r.stato.c.serie, r.stato.c.serieMax, r.stato.c.punti], [0, 0, 4, 50]);
  assert.deepEqual(r.fulmini, ['a']);
  assert.equal(r.genio, null);
  assert.deepEqual(r.stato.a, { punti: 187, serie: 1, serieMax: 1, esatte: 1 });
  assert.deepEqual(r.classifica.map((x) => x.id), ['a', 'b', 'c']);
  // ex aequo al millesimo
  assert.deepEqual(calcolaEsitoDomanda(stato(), { a: ok(5), b: ok(5), c: ok(6) }, 1).fulmini, ['a', 'b']);
});

test('esito: Sprint Finale raddoppia solo la base; serie 3/4/5; mancata risposta', () => {
  const r = calcolaEsitoDomanda(stato({ a: 2, b: 3, c: 7 }), { a: ok(30), b: ok(30), c: ok(30) }, 1, { puntiDoppi: true });
  assert.deepEqual(['a', 'b', 'c'].map((id) => [r.esiti[id].base, r.esiti[id].serie]), [[200, 10], [200, 20], [200, 30]]);
  const vuoto = calcolaEsitoDomanda(stato({ a: 5 }), {}, 1);
  assert.deepEqual(vuoto.esiti.a, { esatta: false, opzione: null, base: 0, rapidita: 0, fulmine: 0, serie: 0, genio: 0, totale: 0 });
  assert.equal(vuoto.stato.a.serie, 0);
  assert.deepEqual([vuoto.fulmini, vuoto.genio], [[], null]);
});

test('esito: Genio Solitario solo se indovina uno solo e si è almeno in tre', () => {
  const r = calcolaEsitoDomanda(stato(), { a: ok(10), b: no(3) }, 1);
  assert.equal(r.genio, 'a');
  assert.equal(r.esiti.a.totale, 100 + 20 + 15 + 25);
  const inDue = { a: nuovoGiocatore(), b: nuovoGiocatore() };
  assert.equal(calcolaEsitoDomanda(inDue, { a: ok(10), b: no(3) }, 1).genio, null);
});

test('esito: risposta toccata ma non confermata vale, senza rapidità né Fulmine', () => {
  const r = calcolaEsitoDomanda(stato(), { a: { opzione: 1, tempo: null, confermata: false }, b: ok(29) }, 1);
  assert.equal(r.esiti.a.totale, 100);
  assert.deepEqual(r.fulmini, ['b']);
});

test('classifica con pari merito e chiusura anticipata', () => {
  const g = (punti, esatte = 0) => ({ ...nuovoGiocatore(), punti, esatte });
  assert.deepEqual(
    classificaQuiz({ a: g(100), b: g(300), c: g(100, 2), d: g(50) }).map((r) => [r.id, r.posizione]),
    [['b', 1], ['c', 2], ['a', 2], ['d', 4]],
  );
  assert.equal(tuttiConfermati(['a', 'b'], { a: ok(1), b: { opzione: 1, confermata: false } }), false);
  assert.equal(tuttiConfermati(['a', 'b'], { a: ok(1), b: no(1) }), true);
  assert.equal(tuttiConfermati([], {}), false, 'se si scollegano tutti si aspetta il tempo');
});

test('timer: resta fermo finché nessuno conferma, poi scende fino a 30', () => {
  const q = { trascorso: 0, lettura: 0, primo: null };
  avanzaOrologi(q, 100);
  assert.deepEqual([q.lettura, q.trascorso], [100, 0]);
  q.primo = 'a';
  avanzaOrologi(q, 12);
  assert.deepEqual([q.lettura, q.trascorso], [112, 12]);
  avanzaOrologi(q, 40);
  assert.equal(q.trascorso, 30);
});

test('Sprint Finale: ultime 2 domande con 10, ultime 3 da 15 in su', () => {
  assert.deepEqual([10, 15, 20, 30].map(domandeSprint), [2, 3, 3, 3]);
  assert.deepEqual([7, 8, 9].map((i) => inSprint(i, 10, true)), [false, true, true]);
  assert.equal(inSprint(9, 10, false), false);
});

test('CPU: indovinano quanto previsto e con tempi umani', () => {
  for (const difficolta of DIFFICOLTA) {
    for (const livello of [0, 1, 2]) {
      const cpu = creaCpu({ livello });
      const domanda = { testo: 'x'.repeat(120), difficolta, corretta: 2 };
      let giuste = 0;
      for (let i = 0; i < 4000; i++) {
        const { opzione, tempo } = pianificaBot(cpu, domanda);
        assert.ok(opzione >= 0 && opzione <= 3 && tempo >= 4 && tempo <= 24);
        if (opzione === 2) giuste++;
      }
      assert.ok(Math.abs(giuste / 4000 - probabilitaBot(livello, difficolta)) < 0.05, `${difficolta} ${livello}: ${giuste / 4000}`);
    }
  }
});

test('server: /api/quiz-domande manda il file vero, senza cache', async () => {
  const dati = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-quiz-'));
  const proc = spawn(process.execPath, ['server.js'], { cwd: radice, env: { ...process.env, PORT: '3198', PG_DATI: dati } });
  try {
    await new Promise((resolve, reject) => {
      proc.stdout.on('data', (d) => String(d).includes('pronto') && resolve());
      proc.on('error', reject);
      proc.on('exit', () => reject(new Error('il server non parte')));
    });
    const r = await fetch('http://127.0.0.1:3198/api/quiz-domande');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.equal(r.headers.get('cache-control'), 'no-cache');
    assert.equal(await r.text(), fs.readFileSync(FILE, 'utf8'));
  } finally {
    proc.kill();
    fs.rmSync(dati, { recursive: true, force: true });
  }
});
