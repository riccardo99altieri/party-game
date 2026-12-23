// Regole del Librone: ritmo delle pagine, buchi sempre raggiungibili, chi si salva.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LARG, PROF, RAGGIO, VEL, PAGINE, FORME, pagina, portata, dentroForma, salvo, generaBuchi, muovi, separa, punteggio } from '../public/games/librone/regole.js';
import { gruppiDaPunteggi, seeded } from '../public/shared/util.js';

test('pagine sempre più veloci, con meno buchi e più piccoli', () => {
  for (let i = 1; i < PAGINE; i++) {
    const a = pagina(i - 1);
    const b = pagina(i);
    assert.ok(b.attesa <= a.attesa && b.caduta <= a.caduta && b.buchi <= a.buchi && b.r <= a.r);
    assert.ok(b.buchi >= 1);
  }
});

test('le figure: dentro al centro, fuori lontano', () => {
  for (const f of Object.keys(FORME)) {
    assert.ok(dentroForma(f, 0, 0, 1), f);
    assert.ok(!dentroForma(f, 1.5, 0, 1), f);
    assert.ok(!dentroForma(f, 0, -1.5, 1), f);
  }
  const buchi = [{ forma: 'cerchio', x: 3, y: 2, r: 0.6 }];
  assert.ok(salvo({ x: 3.5, y: 2 }, buchi));
  assert.ok(!salvo({ x: 3.8, y: 2 }, buchi));
});

test('i buchi stanno nella pagina, non si toccano e chiunque ne può raggiungere uno', () => {
  const r = seeded(7);
  for (let prova = 0; prova < 40; prova++) {
    // gruppetti di giocatori vicino ai buchi della pagina prima, come in partita
    let gente = Array.from({ length: 16 }, () => ({ x: r.range(1, LARG - 1), y: r.range(0.5, PROF - 0.5) }));
    for (let i = 0; i < PAGINE; i++) {
      const buchi = generaBuchi(i, gente, r.next);
      assert.equal(buchi.length, pagina(i).buchi, `pagina ${i}`);
      buchi.forEach((b, k) => {
        for (const [x, y] of FORME[b.forma]) {
          assert.ok(b.x + x * b.r > 0 && b.x + x * b.r < LARG && b.y + y * b.r > 0 && b.y + y * b.r < PROF);
        }
        for (const o of buchi.slice(k + 1)) assert.ok(Math.hypot(o.x - b.x, o.y - b.y) > 2.7 * b.r);
      });
      for (const p of gente) assert.ok(Math.min(...buchi.map((b) => Math.hypot(b.x - p.x, b.y - p.y))) <= portata(i) + pagina(i).r * 0.5, `pagina ${i}`);
      gente = gente.map((p) => {
        const b = buchi.reduce((m, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? o : m));
        return { x: b.x, y: b.y };
      });
    }
  }
});

test('movimento: velocità giusta, dentro al libro; la calca si allarga', () => {
  const p = { x: 1, y: 1, vx: 0, vy: 0 };
  for (let i = 0; i < 60; i++) muovi(p, 1, 0, 1 / 60);
  assert.ok(p.x - 1 > VEL * 0.85 && p.x - 1 <= VEL);
  for (let i = 0; i < 600; i++) muovi(p, 1, 1, 1 / 60);
  assert.deepEqual([p.x, p.y], [LARG - RAGGIO, PROF - RAGGIO]);
  const folla = Array.from({ length: 5 }, () => ({ x: 5, y: 2 }));
  for (let i = 0; i < 300; i++) separa(folla, 1 / 60);
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) assert.ok(Math.hypot(folla[i].x - folla[j].x, folla[i].y - folla[j].y) > RAGGIO);
});

test('classifica: prima chi è in piedi (e con più vite), poi chi è uscito più tardi', () => {
  const p = {
    a: punteggio({ vite: 2, uscito: 0 }),
    b: punteggio({ vite: 1, uscito: 0 }),
    c: punteggio({ vite: 0, uscito: 9 }),
    d: punteggio({ vite: 0, uscito: 4 }),
    e: punteggio({ vite: 0, uscito: 9 }),
  };
  assert.deepEqual(gruppiDaPunteggi(p), [['a'], ['b'], ['c', 'e'], ['d']]);
});
