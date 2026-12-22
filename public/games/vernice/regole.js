// Regole di Vernice Fresca, senza canvas né rete. Il pavimento è una griglia di caselle:
// campo[i] = indice del giocatore che l'ha dipinta per ultimo, -1 se è pulita.
// Le posizioni sono in caselle (x da 0 a COL, y da 0 a RIG).

import { TAU, clamp } from '../../shared/util.js';

export const COL = 50;
export const RIG = 25;
export const DURATA = 45;
export const NASCOSTA = 10; // negli ultimi secondi la classifica sparisce
export const VEL = 9.5; // caselle al secondo
export const R_RULLO = 1.15;
export const R_SPLAT = 3.6;
export const R_SECCHIO = 5.5;
export const RICARICA = 5; // secondi tra uno SPLAT e l'altro
export const SCIVOLATA = 0.9; // chi viene preso da uno SPLAT resta a terra
export const OGNI_SECCHIO = 6;

export const creaCampo = () => new Int8Array(COL * RIG).fill(-1);

// Dipinge un cerchio; suCambio(i) viene chiamata per ogni casella che cambia colore.
export function dipingi(campo, x, y, r, chi, suCambio) {
  let nuove = 0;
  const x0 = Math.max(0, Math.floor(x - r));
  const x1 = Math.min(COL - 1, Math.floor(x + r));
  const y0 = Math.max(0, Math.floor(y - r));
  const y1 = Math.min(RIG - 1, Math.floor(y + r));
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > r) continue;
      const i = cy * COL + cx;
      if (campo[i] === chi) continue;
      campo[i] = chi;
      nuove++;
      if (suCambio) suCambio(i);
    }
  }
  return nuove;
}

// Caselle di ognuno degli n giocatori.
export function conta(campo, n) {
  const c = new Array(n).fill(0);
  for (const v of campo) if (v >= 0) c[v]++;
  return c;
}

// Posti di partenza: in cerchio, tutti alla stessa distanza dai vicini.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU - Math.PI / 2;
    return { x: COL / 2 + Math.cos(a) * COL * 0.36, y: RIG / 2 + Math.sin(a) * RIG * 0.34 };
  });
}

export function muovi(p, jx, jy, dt) {
  const m = Math.max(1, Math.hypot(jx, jy));
  const k = 1 - Math.exp(-10 * dt);
  p.vx += ((jx / m) * VEL - p.vx) * k;
  p.vy += ((jy / m) * VEL - p.vy) * k;
  p.x = clamp(p.x + p.vx * dt, 0.6, COL - 0.6);
  p.y = clamp(p.y + p.vy * dt, 0.6, RIG - 0.6);
}
