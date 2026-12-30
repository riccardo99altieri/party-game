// Regole di Che Sagoma!: pose raggiungibili e diverse, gomiti e ginocchia, giudizio, scaletta dei muri.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OSSO, PORTATA, RIPOSO, POSE, SCALETTA, TIPI, limita, piega, scheletro, specchia, valuta, programmaMuri, leggiPosa, punteggioFinale,
} from '../public/games/sagoma/regole.js';

const vicino = (a, b, tol = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const arti = [0, 1, 2, 3];
const distanze = (a, b) => arti.map((k) => Math.hypot(a[k * 2] - b[k * 2], a[k * 2 + 1] - b[k * 2 + 1]));
const tutte = POSE.flatMap((q) => [{ nome: q.nome, p: q.p }, { nome: `${q.nome} (specchio)`, p: specchia(q.p) }]);
const radici = scheletro(RIPOSO).map((a) => a.radice);
const lati = [-1, 1, -1, 1];

test('ogni posa, anche specchiata, sta dentro la portata del filo', () => {
  assert.equal(POSE.length, 24);
  for (const { nome, p } of [...tutte, { nome: 'riposo', p: RIPOSO }]) {
    for (const k of arti) assert.ok(vicino(limita(k, p[k * 2], p[k * 2 + 1]), [p[k * 2], p[k * 2 + 1]]), `${nome}, arto ${k}`);
  }
});

test('due pose diverse hanno sempre almeno un arto distante 18 u o più', () => {
  for (let i = 0; i < POSE.length; i++) {
    for (let j = i + 1; j < POSE.length; j++) {
      for (const altra of [POSE[j].p, specchia(POSE[j].p)]) {
        const d = Math.max(...distanze(POSE[i].p, altra));
        assert.ok(d >= 18, `${POSE[i].nome} e ${POSE[j].nome}: ${d.toFixed(1)}`);
      }
    }
  }
});

test('limita riporta la punta sul bordo della portata, nella stessa direzione', () => {
  for (const k of arti) {
    const [rx, ry] = radici[k];
    const [x, y] = limita(k, rx + 300, ry - 400);
    assert.ok(Math.abs(Math.hypot(x - rx, y - ry) - PORTATA) < 1e-9);
    assert.ok(Math.abs((x - rx) / (ry - y) - 0.75) < 1e-9);
  }
});

test('gomiti e ginocchia: mai più lontani di un osso, più vicini solo con l’arto quasi orizzontale', () => {
  for (const k of arti) {
    const [rx, ry] = radici[k];
    for (let a = 0; a < 360; a += 3) {
      for (let d = 1; d <= PORTATA; d += 1.5) {
        const ux = Math.cos((a * Math.PI) / 180);
        const uy = Math.sin((a * Math.PI) / 180);
        const punta = [rx + ux * d, ry + uy * d];
        const g = piega(rx, ry, ...punta, lati[k]);
        const osso1 = Math.hypot(g[0] - rx, g[1] - ry);
        const osso2 = Math.hypot(g[0] - punta[0], g[1] - punta[1]);
        assert.ok(osso1 <= OSSO + 0.05 && osso2 <= OSSO + 0.05, `arto ${k}, ${a}°, ${d} u`);
        if (Math.abs(uy) > 0.26) assert.ok(osso1 >= OSSO - 0.05 && osso2 >= OSSO - 0.05, `arto ${k}, ${a}°, ${d} u: ${osso1}`);
      }
    }
  }
});

test('il gomito non scatta: 0,2 u di punta lo spostano al massimo di 2 u', () => {
  for (const k of arti) {
    const [rx, ry] = radici[k];
    for (let a = 0; a < 360; a += 1) {
      for (let d = 10; d <= PORTATA; d += 0.5) {
        const x = rx + Math.cos((a * Math.PI) / 180) * d;
        const y = ry + Math.sin((a * Math.PI) / 180) * d;
        const g = piega(rx, ry, x, y, lati[k]);
        for (const [dx, dy] of [[0.2, 0], [0, 0.2], [-0.2, 0], [0, -0.2]]) {
          if (Math.hypot(x + dx - rx, y + dy - ry) < 10) continue;
          const p = limita(k, x + dx, y + dy);
          const g2 = piega(rx, ry, p[0], p[1], lati[k]);
          const salto = Math.hypot(g2[0] - g[0], g2[1] - g[1]);
          assert.ok(salto <= 2, `arto ${k}, ${a}°, ${d} u: ${salto.toFixed(2)}`);
        }
      }
    }
  }
});

test('specchia: due volte ridà la posa di partenza e lo scheletro è lo specchio', () => {
  const altro = [1, 0, 3, 2];
  const gira = ([x, y]) => [-x, y];
  for (const { nome, p } of tutte) {
    assert.ok(vicino(specchia(specchia(p)), p), nome);
    const s = scheletro(p);
    const m = scheletro(specchia(p));
    for (const k of arti) {
      for (const parte of ['radice', 'piega', 'punta']) assert.ok(vicino(m[k][parte], gira(s[altro[k]][parte])), `${nome}, arto ${k}, ${parte}`);
    }
  }
});

test('valuta: perfetto, striscio, splat e punti mai negativi', () => {
  for (const { p } of tutte) {
    const v = valuta(p, p);
    assert.equal(v.esito, 'perfetto');
    assert.equal(v.punti, 12);
    assert.equal(v.qualita, 1);
    for (const k of arti) {
      const sposta = (d) => p.map((n, i) => (i === k * 2 ? n + d : n));
      assert.equal(valuta(sposta(10), p).esito, 'passa');
      assert.equal(valuta(sposta(16), p).esito, 'striscio');
      assert.equal(valuta(sposta(25), p).esito, 'splat');
      assert.equal(valuta(sposta(25), p).errori[k], 25);
    }
    for (const q of [...tutte.map((x) => x.p), RIPOSO, p.map(() => 500)]) {
      const w = valuta(q, p);
      assert.ok(w.punti >= 0 && w.punti <= 12 && w.qualita >= 0 && w.qualita <= 1);
    }
  }
});

test('la scaletta: 10 muri, uguali dallo stesso seme, senza pose ripetute, con il Muro d’Oro in fondo', () => {
  assert.deepEqual(programmaMuri(42), programmaMuri(42));
  assert.notDeepEqual(programmaMuri(42), programmaMuri(43));
  for (let seme = 1; seme < 200; seme++) {
    const muri = programmaMuri(seme);
    assert.equal(muri.length, 10);
    const nomi = muri.flatMap((m) => [m.posa.nome, ...(m.dopo ? [m.dopo.nome] : [])]);
    assert.equal(new Set(nomi).size, nomi.length, `seme ${seme}`);
    for (const m of muri) {
      assert.ok(TIPI[m.tipo]);
      assert.equal(!!m.dopo, !!m.cambia);
      if (m.cambia) assert.ok(m.cambia < m.dur - 3, 'dopo il cambio resta il tempo di rimettersi in posa');
      if (m.copre) assert.ok(m.copre < m.dur);
    }
    assert.equal(muri[9].valore, 2);
    assert.ok(muri[9].dopo);
    assert.ok(muri.slice(0, 9).every((m) => m.valore === 1));
  }
  const durata = SCALETTA.reduce((s, m) => s + m.dur, 0);
  assert.ok(durata > 55 && durata < 70);
});

test('le pose che arrivano dalla rete vengono controllate, arrotondate e limitate', () => {
  for (const storta of [null, undefined, 'ciao', {}, [], [1, 2, 3], [1, 2, 3, 4, 5, 6, 7, NaN], [1, 2, 3, 4, 5, 6, 7, '8'], [0, 0, 0, 0, 0, 0, 0, Infinity]]) {
    assert.equal(leggiPosa(storta), null);
  }
  assert.deepEqual(leggiPosa(RIPOSO.map((v) => v + 0.3)), RIPOSO);
  const lontana = leggiPosa([-900, 0, 900, 0, 0, 900, 0, 900]);
  for (const k of arti) assert.ok(Math.hypot(lontana[k * 2] - radici[k][0], lontana[k * 2 + 1] - radici[k][1]) <= PORTATA + 1e-9);
});

test('la qualità media decide solo i pari merito', () => {
  assert.ok(punteggioFinale(50, 0.9) > punteggioFinale(50, 0.8));
  assert.ok(punteggioFinale(51, 0) > punteggioFinale(50, 1));
});
