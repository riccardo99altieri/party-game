// Disegni di Che Sagoma! usati sia dallo schermo sia dal telefono (solo canvas, coordinate in pixel):
// la marionetta è identica dalle due parti perché lo scheletro è lo stesso.

import { TAU } from '../../shared/util.js';
import { PELLE, VESTITI, PANTALONI, SCARPE, disegnaTesta, prepara } from '../../shared/avatar.js';
import { scheletro, TESTA } from './regole.js';

const SCURO = '#1b1030';
const LARGO = [9, 9, 11, 11]; // braccia e gambe, in unità corpo
const BORDO = 3; // quanto il contorno è più largo del pezzo
const MANO = 5.5;
const PIEDE = [7, 5];
const BUSTO = [-26, -4, 20]; // da y, a y, larghezza

function arto(g, a, s) {
  g.beginPath();
  g.moveTo(a.radice[0] * s, a.radice[1] * s);
  g.lineTo(a.piega[0] * s, a.piega[1] * s);
  g.lineTo(a.punta[0] * s, a.punta[1] * s);
}

function busto(g, s) {
  g.beginPath();
  g.moveTo(0, BUSTO[0] * s);
  g.lineTo(0, BUSTO[1] * s);
}

function tondo(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
}

function piede(g, a, k, s, extra = 0) {
  g.beginPath();
  g.ellipse((a.punta[0] + (k === 2 ? -1.5 : 1.5)) * s, a.punta[1] * s, (PIEDE[0] + extra) * s, (PIEDE[1] + extra) * s, 0, 0, TAU);
}

// Un pezzo di legno: contorno scuro, colore e un bottoncino sullo snodo.
function legno(g, a, k, colore, s) {
  g.strokeStyle = SCURO;
  g.lineWidth = (LARGO[k] + BORDO) * s;
  arto(g, a, s);
  g.stroke();
  g.strokeStyle = colore;
  g.lineWidth = LARGO[k] * s;
  g.stroke();
  tondo(g, a.piega[0] * s, a.piega[1] * s, 2.6 * s);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fill();
  g.strokeStyle = SCURO;
  g.lineWidth = 0.9 * s;
  g.stroke();
}

// La marionetta col bacino in (x, y), s pixel per unità. giu: 1 (o true) = a testa in giù,
// i valori in mezzo servono a farla girare. fili: a che altezza (in pixel) arrivano i fili, null = niente.
export function marionetta(g, avRaw, p, x, y, s, { t = 0, espr = null, giu = 0, fili = null } = {}) {
  const av = avRaw && avRaw.__ok ? avRaw : prepara(avRaw || {});
  const ossa = scheletro(p);
  const giro = Math.PI * Number(giu);

  if (fili != null) {
    // si calcolano già girati: i fili vanno sempre verso l'alto
    const c = Math.cos(giro);
    const n = Math.sin(giro);
    const punti = [...ossa.map((a) => a.punta), giu > 0.5 ? [0, 0] : [TESTA.x, TESTA.y - TESTA.r]];
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = Math.max(1, 0.7 * s);
    g.beginPath();
    for (const [px, py] of punti) {
      const fx = x + (px * c - py * n) * s;
      const fy = y + (px * n + py * c) * s;
      if (fy <= fili) continue;
      g.moveTo(fx, fy);
      g.lineTo(x + (fx - x) * 0.8, fili);
    }
    g.stroke();
  }

  g.save();
  g.translate(x, y);
  if (giro) g.rotate(giro);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const maglia = VESTITI[av.coloreMaglia] || VESTITI[0];
  const pantaloni = PANTALONI[av.colorePantaloni] || PANTALONI[0];
  for (const k of [2, 3]) legno(g, ossa[k], k, pantaloni, s);

  busto(g, s);
  g.strokeStyle = SCURO;
  g.lineWidth = (BUSTO[2] + BORDO) * s;
  g.stroke();
  g.strokeStyle = maglia;
  g.lineWidth = BUSTO[2] * s;
  g.stroke();

  for (const k of [0, 1]) legno(g, ossa[k], k, maglia, s);

  g.strokeStyle = SCURO;
  g.lineWidth = 1.5 * s;
  for (const k of [2, 3]) {
    piede(g, ossa[k], k, s);
    g.fillStyle = SCARPE[av.scarpe] || SCARPE[0];
    g.fill();
    g.stroke();
  }
  for (const k of [0, 1]) {
    tondo(g, ossa[k].punta[0] * s, ossa[k].punta[1] * s, MANO * s);
    g.fillStyle = PELLE[av.pelle] || PELLE[0];
    g.fill();
    g.stroke();
  }
  disegnaTesta(g, av, TESTA.x * s, TESTA.y * s, TESTA.r * s, { t, espr });
  g.restore();
}

// La stessa figura tutta di un colore e ingrossata di `extra` unità per lato: è il buco nel muro.
export function impronta(g, p, x, y, s, extra, colore, giu = 0) {
  const ossa = scheletro(p);
  g.save();
  g.translate(x, y);
  if (giu) g.rotate(Math.PI * Number(giu));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = colore;
  g.fillStyle = colore;
  ossa.forEach((a, k) => {
    arto(g, a, s);
    g.lineWidth = (LARGO[k] + extra * 2) * s;
    g.stroke();
    if (k < 2) tondo(g, a.punta[0] * s, a.punta[1] * s, (MANO + extra) * s);
    else piede(g, a, k, s, extra);
    g.fill();
  });
  busto(g, s);
  g.lineWidth = (BUSTO[2] + extra * 2) * s;
  g.stroke();
  tondo(g, TESTA.x * s, TESTA.y * s, (TESTA.r + extra) * s);
  g.fill();
  g.restore();
}

// Cerchio attorno alla punta di un arto (rosso = era fuori posto).
export function segnaArto(g, p, k, x, y, s, giu = 0, colore = '#ff4d6d') {
  const [px, py] = scheletro(p)[k].punta;
  const v = giu ? -1 : 1;
  tondo(g, x + px * v * s, y + py * v * s, 10 * s);
  g.strokeStyle = SCURO;
  g.lineWidth = Math.max(4, 4.2 * s);
  g.stroke();
  g.strokeStyle = colore;
  g.lineWidth = Math.max(2.5, 2.6 * s);
  g.stroke();
}
