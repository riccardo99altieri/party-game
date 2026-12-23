// Regole del Librone, senza canvas né rete.
// La pagina è un rettangolo LARG x PROF: x va da sinistra a destra, y dalla costola del
// libro (in fondo, 0) verso chi guarda (PROF). Le figure ritagliate sono i buchi.

import { TAU, clamp } from '../../shared/util.js';

export const LARG = 10;
export const PROF = 5;
export const RAGGIO = 0.26; // ingombro di un personaggio
export const VEL = 4.2; // unità al secondo
export const PAGINE = 14;
export const VITE = 2;
export const PAUSA = 1.3; // tra una pagina caduta e la successiva
const QUANTI = [4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 1, 1];

// Ritmo della pagina i (0 = la prima): attesa in piedi, durata della caduta, buchi e raggio.
export function pagina(i) {
  return {
    attesa: Math.max(0.75, 2.8 - i * 0.18),
    caduta: Math.max(0.45, 0.9 - i * 0.038),
    buchi: QUANTI[Math.min(i, QUANTI.length - 1)],
    r: Math.max(0.5, 0.88 - i * 0.032),
  };
}

const poligono = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));

// Figure con "raggio" 1, come elenchi di vertici: disegno e regole usano le stesse.
export const FORME = {
  cerchio: poligono(28, (a) => [Math.cos(a), Math.sin(a)]),
  quadrato: [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]],
  rombo: [[0, -1.2], [1.2, 0], [0, 1.2], [-1.2, 0]],
  triangolo: [[0, -1.25], [1.3, 0.95], [-1.3, 0.95]],
  stella: poligono(10, (a, i) => {
    const r = i % 2 ? 0.72 : 1.35;
    return [Math.sin(a) * r, -Math.cos(a) * r];
  }),
  cuore: poligono(32, (a) => [
    1.15 * Math.sin(a) ** 3,
    -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 14,
  ]),
};

export function dentroForma(forma, dx, dy, r) {
  const v = FORME[forma];
  const x = dx / r;
  const y = dy / r;
  let dentro = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const [xi, yi] = v[i];
    const [xj, yj] = v[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// Un personaggio si salva se il suo centro è nel buco (con un filo di tolleranza).
export const salvo = (p, buchi) => buchi.some((b) => dentroForma(b.forma, p.x - b.x, p.y - b.y, b.r * 1.08));

// Quanta strada si può fare prima che la pagina arrivi a terra (tolto il tempo di reazione).
export const portata = (i) => Math.max(0, pagina(i).attesa + pagina(i).caduta - 0.6) * VEL;

// Buchi della pagina i: ognuno dei vivi deve averne almeno uno alla sua portata.
export function generaBuchi(i, vivi, casuale = Math.random) {
  const { buchi: n, r } = pagina(i);
  const nomi = Object.keys(FORME);
  const margine = r * 1.35 + 0.1;
  const raggio = portata(i);
  let migliore = null;
  for (let prova = 0; prova < 80; prova++) {
    const buchi = [];
    for (let k = 0; k < n; k++) {
      for (let q = 0; q < 20; q++) {
        const b = {
          forma: nomi[Math.floor(casuale() * nomi.length)],
          x: margine + casuale() * (LARG - 2 * margine),
          y: margine + casuale() * (PROF - 2 * margine),
          r,
        };
        if (buchi.every((o) => Math.hypot(o.x - b.x, o.y - b.y) > 2.72 * r)) {
          buchi.push(b);
          break;
        }
      }
    }
    let peggio = 0;
    for (const p of vivi) peggio = Math.max(peggio, Math.min(...buchi.map((b) => Math.hypot(b.x - p.x, b.y - p.y))));
    // prima il numero giusto di buchi, poi quelli più comodi da raggiungere
    const mancano = n - buchi.length;
    if (!migliore || mancano < migliore.mancano || (mancano === migliore.mancano && peggio < migliore.peggio)) migliore = { buchi, peggio, mancano };
    if (!migliore.mancano && migliore.peggio <= raggio) break;
  }
  return migliore.buchi;
}

// Muove un personaggio { x, y, vx, vy } secondo la levetta (jx, jy).
export function muovi(p, jx, jy, dt) {
  const m = Math.max(1, Math.hypot(jx, jy));
  const k = 1 - Math.exp(-12 * dt);
  p.vx += ((jx / m) * VEL - p.vx) * k;
  p.vy += ((jy / m) * VEL - p.vy) * k;
  p.x = clamp(p.x + p.vx * dt, RAGGIO, LARG - RAGGIO);
  p.y = clamp(p.y + p.vy * dt, RAGGIO, PROF - RAGGIO);
}

// Spintarelle: chi si sovrappone viene allontanato piano, così nella calca ci si sposta
// a vicenda ma nessuno resta bloccato.
export function separa(lista, dt) {
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      const a = lista[i];
      const b = lista[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= RAGGIO * 2) continue;
      if (d < 1e-4) {
        dx = 0.01 * (i % 2 ? 1 : -1);
        dy = 0.01;
        d = Math.hypot(dx, dy);
      }
      const s = (RAGGIO * 2 - d) * Math.min(0.5, dt * 5);
      a.x = clamp(a.x - (dx / d) * s, RAGGIO, LARG - RAGGIO);
      a.y = clamp(a.y - (dy / d) * s, RAGGIO, PROF - RAGGIO);
      b.x = clamp(b.x + (dx / d) * s, RAGGIO, LARG - RAGGIO);
      b.y = clamp(b.y + (dy / d) * s, RAGGIO, PROF - RAGGIO);
    }
  }
}

// Punteggio per la classifica: chi esce vale la pagina che l'ha schiacciato per l'ultima
// volta, chi arriva in fondo sta sopra a tutti e conta le vite rimaste.
export const punteggio = ({ vite, uscito }) => (vite > 0 ? 1000 + vite : uscito);
