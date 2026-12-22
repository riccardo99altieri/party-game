// Regole di Pompieri al Volo: telo, rimbalzi, bombe, bonus ×2, serie e programma dei lanci.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATA, LARG_MIN, LARG_MAX, DIFF_Y_MAX, ANGOLO_MAX, TELO_Y_MIN, TELO_Y_MAX, MAX_RIMBALZI, STORDITO,
  OGNI_BONUS, SERIE_MIN, DISTANZA_BOMBA, TIPI, TELO_APERTO, normalizzaTelo, inclinazione, creaProgramma,
  latoBonusA, puntiMassimi, nuovoMondo, passoMondo, tempoCaduta, punteggioFinale,
} from '../public/games/pompieri/regole.js';

const PASSO = 1 / 120;

// Un mondo senza lanci programmati, con un solo oggetto che scende dal centro.
function mondoCon(tipo, o = {}, seme = 1) {
  const m = nuovoMondo(seme);
  m.prossimo = m.programma.length;
  m.oggetti.push({ id: 0, tipo, x: 0, y: 0.3, vx: 0, vy: 0, rimbalzi: 0, ...o });
  return m;
}

// Fa girare il mondo con un telo fisso finché l'oggetto sparisce (o passa il tempo).
function gioca(m, telo, secondi = 6) {
  const eventi = [];
  for (let t = 0; t < secondi && m.oggetti.length; t += PASSO) eventi.push(...passoMondo(m, telo, PASSO));
  return eventi;
}

const fino = (m, telo, nome) => {
  for (let t = 0; t < 6; t += PASSO) {
    const e = passoMondo(m, telo, PASSO).find((x) => x.ev === nome);
    if (e) return e;
  }
  return null;
};

const telo = (yL, yR, x = 0, larg = 0.6) => normalizzaTelo({ x: x - larg / 2, y: yL }, { x: x + larg / 2, y: yR });
const pari = telo(0.8, 0.8);
const nomi = (eventi) => eventi.map((e) => e.ev);

test('con un pollice solo il telo è aperto e tutto passa attraverso', () => {
  for (const p of [[null, { x: 0.3, y: 0.8 }], [{ x: -0.3, y: 0.8 }, null], [null, null]]) {
    assert.equal(normalizzaTelo(...p).attivo, false);
  }
  for (const tipo of Object.keys(TIPI)) {
    const m = mondoCon(tipo);
    m.punti = 5;
    const eventi = gioca(m, TELO_APERTO);
    assert.ok(!nomi(eventi).includes('rimbalzo') && !nomi(eventi).includes('bomba'), tipo);
    assert.deepEqual(nomi(eventi), [tipo === 'bomba' ? 'schivata' : 'perso']);
    assert.equal(m.punti, 5);
    assert.equal(m.bruciato, 0);
  }
});

test('il telo resta nei limiti: larghezza, inclinazione, altezza e ordine dei pollici', () => {
  const stretto = normalizzaTelo({ x: 0, y: 0.8 }, { x: 0.01, y: 0.8 });
  assert.ok(Math.abs(stretto.xR - stretto.xL - LARG_MIN) < 1e-9);
  const largo = normalizzaTelo({ x: -1, y: 0.8 }, { x: 1, y: 0.8 });
  assert.ok(Math.abs(largo.xR - largo.xL - LARG_MAX) < 1e-9);
  for (const [a, b] of [[0, 1], [1, 0], [0.7, 0.7], [1, 1], [0, 0]]) {
    for (const larg of [0.1, 0.4, 0.85, 2]) {
      const t = telo(a, b, 0.9, larg);
      assert.ok(Math.abs(t.yR - t.yL) <= DIFF_Y_MAX + 1e-9);
      assert.ok(Math.abs(inclinazione(t)) <= ANGOLO_MAX + 1e-9);
      for (const y of [t.yL, t.yR]) assert.ok(y >= TELO_Y_MIN - 1e-9 && y <= TELO_Y_MAX + 1e-9, `y ${y}`);
      assert.ok(t.xL >= -1 && t.xR <= 1 && t.xL < t.xR);
    }
  }
  // pollici scambiati = stesso telo
  assert.deepEqual(normalizzaTelo({ x: 0.3, y: 0.85 }, { x: -0.3, y: 0.75 }), telo(0.75, 0.85));
});

test('telo pari: si rimbalza dritto in alto, al massimo tre volte', () => {
  const m = mondoCon('gatto');
  assert.ok(fino(m, pari, 'rimbalzo'));
  assert.ok(m.oggetti[0].vy < 0);
  assert.equal(m.oggetti[0].vx, 0);
  const eventi = gioca(m, pari, 20);
  assert.equal(nomi(eventi).filter((e) => e === 'rimbalzo').length, MAX_RIMBALZI - 1);
  assert.equal(nomi(eventi).at(-1), 'perso');
});

test('pollice sinistro più in alto: si va a destra in salvo, e al contrario a sinistra', () => {
  for (const [yL, yR, lato] of [[0.75, 0.85, 1], [0.85, 0.75, 0]]) {
    for (const tipo of ['gatto', 'inquilino', 'forziere']) {
      const m = mondoCon(tipo);
      const t = telo(yL, yR);
      assert.ok(fino(m, t, 'rimbalzo'));
      assert.equal(Math.sign(m.oggetti[0].vx), lato ? 1 : -1);
      const salvo = fino(m, t, 'salvo');
      assert.ok(salvo, `${tipo} non salvato dal lato ${lato}`);
      assert.equal(salvo.lato, lato);
      assert.equal(m.salvati, 1);
    }
  }
});

test('tra 15 e 30 gradi il rimbalzo entra, con il telo basso o alto e da posizioni diverse', () => {
  for (const gradi of [15, 20, 25, 30]) {
    for (const x of [-0.25, 0, 0.3, 0.5]) {
      for (const y of [0.72, 0.8, 0.86]) {
        const dy = (Math.tan((gradi * Math.PI) / 180) * 0.6) / 3.2;
        const m = mondoCon('gatto', { x });
        const salvo = fino(m, telo(y - dy / 2, y + dy / 2, x), 'salvo');
        assert.ok(salvo && salvo.lato === 1, `${gradi}° da x=${x}, y=${y}`);
      }
    }
  }
});

test('una bomba sul telo teso toglie punti (mai sotto zero) e brucia il telo', () => {
  for (const [punti, dopo] of [[5, 3], [1, 0], [0, 0]]) {
    const m = mondoCon('bomba');
    m.punti = punti;
    m.serie = 3;
    const e = fino(m, pari, 'bomba');
    assert.ok(e);
    assert.equal(m.punti, dopo);
    assert.equal(e.delta, dopo - punti);
    assert.ok(m.bruciato > 0 && m.bruciato <= STORDITO);
    assert.equal(m.serie, 0);
    assert.equal(m.oggetti.length, 0);
  }
});

test('mentre il telo è bruciacchiato non rimbalza niente', () => {
  const m = mondoCon('gatto', { y: 0.7 });
  m.bruciato = STORDITO;
  assert.deepEqual(nomi(gioca(m, pari)), ['perso']);
});

test('alzare il telo di colpo prende chi ci stava appena sopra, non chi è già sotto', () => {
  const sopra = mondoCon('gatto', { y: 0.8, vy: 0.5 });
  passoMondo(sopra, telo(0.9, 0.9), PASSO);
  assert.ok(nomi(passoMondo(sopra, telo(0.7, 0.7), PASSO)).includes('rimbalzo'));
  const sotto = mondoCon('gatto', { y: 0.9, vy: 0.5 });
  assert.ok(!nomi(gioca(sotto, pari)).includes('rimbalzo'));
});

// porta l'oggetto in salvo dal lato scelto partendo da punti e serie dati
function salva(tipo, lato, t, serie = 0, seme = 7) {
  const m = mondoCon(tipo, { x: lato ? 0.9 : -0.9, y: 0.5, rimbalzi: 1 }, seme);
  m.t = t;
  m.serie = serie;
  return passoMondo(m, TELO_APERTO, PASSO).find((e) => e.ev === 'salvo');
}

test('il lato ×2 raddoppia i punti, l\'altro no', () => {
  for (let turno = 0; turno < 6; turno++) {
    const t = turno * OGNI_BONUS + 1;
    const lato = latoBonusA(7, t);
    for (const [tipo, punti] of [['gatto', 1], ['inquilino', 2], ['forziere', 3]]) {
      assert.equal(salva(tipo, lato, t).delta, punti * 2);
      assert.equal(salva(tipo, 1 - lato, t).delta, punti);
    }
  }
});

test('il ×2 cambia solo ogni 9 secondi, dipende dal seme e passa da tutti e due i lati', () => {
  const sequenza = (seme) => Array.from({ length: 7 }, (_, i) => latoBonusA(seme, i * OGNI_BONUS));
  assert.equal(latoBonusA(3, 0), latoBonusA(3, OGNI_BONUS - 0.01));
  const viste = new Set();
  for (let seme = 1; seme < 60; seme++) {
    const s = sequenza(seme);
    assert.deepEqual(s, sequenza(seme));
    assert.doesNotMatch(s.join(''), /000|111/);
    assert.ok(s.includes(0) && s.includes(1));
    viste.add(s.join(''));
  }
  assert.ok(viste.size > 10);
});

test('dal quarto salvataggio di fila c\'è il +1 di serie, e un buono perso la azzera', () => {
  const t = 1;
  const altro = 1 - latoBonusA(7, t);
  assert.equal(salva('gatto', altro, t, SERIE_MIN - 2).delta, 1);
  assert.equal(salva('gatto', altro, t, SERIE_MIN - 1).delta, 2);
  const m = mondoCon('gatto');
  m.serie = 9;
  gioca(m, TELO_APERTO);
  assert.equal(m.serie, 0);
  const b = mondoCon('bomba');
  b.serie = 9;
  gioca(b, TELO_APERTO);
  assert.equal(b.serie, 9, 'schivare una bomba non rompe la serie');
});

test('stesso seme, stessi lanci: uno alla volta all\'inizio, poi più fitti, con un quinto di bombe', () => {
  assert.deepEqual(creaProgramma(42), creaProgramma(42));
  assert.notDeepEqual(creaProgramma(42), creaProgramma(43));
  let tutti = 0;
  let bombe = 0;
  for (let seme = 1; seme < 200; seme++) {
    const p = creaProgramma(seme);
    tutti += p.length;
    bombe += p.filter((l) => l.tipo === 'bomba').length;
    assert.ok(p.length >= 22 && p.length <= 40, `${p.length} lanci`);
    p.forEach((l, i) => {
      assert.equal(l.id, i);
      assert.ok(TIPI[l.tipo] && Math.abs(l.x) <= 0.5 && l.t >= 0 && l.t <= DURATA - 3.5);
      if (i) assert.ok(l.t >= p[i - 1].t);
      if (i && l.t < 12) assert.ok(l.t - p[i - 1].t >= 2.5, 'all\'inizio uno alla volta');
    });
    const primaMeta = p.filter((l) => l.t >= 12 && l.t < 32).length;
    assert.ok(p.filter((l) => l.t >= 32).length >= primaMeta - 1, 'il ritmo cresce');
    // una bomba non arriva mai insieme a un buono
    for (const b of p.filter((l) => l.tipo === 'bomba')) {
      for (const l of p.filter((x) => x !== b)) {
        const scarto = Math.abs(l.t + tempoCaduta(l.tipo) - b.t - tempoCaduta('bomba'));
        if (l.tipo !== 'bomba') assert.ok(scarto >= DISTANZA_BOMBA - 0.02, `seme ${seme}: ${scarto}`);
      }
    }
  }
  assert.ok(bombe / tutti > 0.17 && bombe / tutti < 0.27, `bombe ${bombe / tutti}`);
});

test('un lancio si vede cadere per circa un secondo e mezzo prima di arrivare al telo', () => {
  for (const tipo of Object.keys(TIPI)) {
    const t = tempoCaduta(tipo, 0.8);
    assert.ok(t >= 1.2 && t <= 1.6, `${tipo}: ${t}`);
  }
});

test('i lanci arrivano dal programma e chi rientra dopo non se li ritrova tutti addosso', () => {
  const m = nuovoMondo(5);
  const primi = passoMondo(m, TELO_APERTO, m.programma[0].t + 0.01);
  assert.equal(primi.filter((e) => e.ev === 'lancio').length, 1);
  const tardi = nuovoMondo(5);
  passoMondo(tardi, TELO_APERTO, 30);
  assert.equal(tardi.oggetti.length, 0);
});

test('classifica: punti, poi salvataggi; e un massimo teorico che cresce col tempo', () => {
  assert.ok(punteggioFinale({ punti: 10, salvati: 2 }) > punteggioFinale({ punti: 9, salvati: 20 }));
  assert.ok(punteggioFinale({ punti: 10, salvati: 6 }) > punteggioFinale({ punti: 10, salvati: 5 }));
  const p = creaProgramma(1);
  assert.equal(puntiMassimi(p, 0), 0);
  assert.ok(puntiMassimi(p, DURATA) > puntiMassimi(p, 20));
});
