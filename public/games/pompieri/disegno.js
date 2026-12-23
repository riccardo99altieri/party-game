// Disegni di Pompieri al Volo usati sia dallo schermo sia dal telefono (solo canvas).
// Qui le coordinate sono già pixel: la conversione dal campo la fa chi chiama.

import { TAU } from '../../shared/util.js';
import { TIPI } from './regole.js';

const SCURO = '#1b1030';

export function emoji(g, str, x, y, dim) {
  g.font = `${Math.round(dim)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(str, x, y);
}

export function oggetto(g, o, x, y, dim, t, stanco = false) {
  if (o.tipo === 'bomba') {
    // lampeggia di rosso, così si distingue al volo
    const su = Math.sin(t * 16 + o.id) > 0;
    g.beginPath();
    g.arc(x, y, dim * (su ? 0.82 : 0.66), 0, TAU);
    g.fillStyle = su ? 'rgba(255,45,70,0.75)' : 'rgba(255,45,70,0.3)';
    g.fill();
    g.lineWidth = Math.max(2, dim * 0.08);
    g.strokeStyle = su ? '#ffffff' : '#ff4d6d';
    g.stroke();
  }
  // dopo l'ultimo rimbalzo possibile l'oggetto sbiadisce: il telo non lo tiene più
  if (stanco) g.globalAlpha = 0.6;
  emoji(g, TIPI[o.tipo].emoji, x, y, dim);
  g.globalAlpha = 1;
}

// Telo tra i due manici a e b ({ x, y }). botta = { x, k }: dove flette e quanto (in pixel).
export function telo(g, a, b, spessore, { botta = null, bruciato = false } = {}) {
  let mx = (a.x + b.x) / 2;
  let my = (a.y + b.y) / 2 + spessore * 0.7;
  if (botta && botta.k) {
    mx = botta.x;
    my = a.y + ((botta.x - a.x) / (b.x - a.x || 1)) * (b.y - a.y) + botta.k * 2;
  }
  g.lineCap = 'round';
  const curva = () => {
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo(mx, my, b.x, b.y);
  };
  curva();
  g.strokeStyle = SCURO;
  g.lineWidth = spessore * 1.45;
  g.stroke();
  g.strokeStyle = bruciato ? '#4b4453' : '#e8283c';
  g.lineWidth = spessore;
  g.stroke();
  g.setLineDash([spessore * 1.1, spessore * 1.1]);
  g.lineCap = 'butt';
  g.strokeStyle = bruciato ? '#2b2533' : '#ffd23f';
  g.lineWidth = spessore * 0.5;
  g.stroke();
  g.setLineDash([]);
  manici(g, a, b, spessore);
}

// Un lembo che penzola dal manico p (verso: 1 = sta a sinistra, -1 = a destra).
function penzola(g, p, verso, lungo, spessore, bruciato) {
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(p.x, p.y);
  g.quadraticCurveTo(p.x + verso * lungo, p.y + spessore * 0.3, p.x + verso * lungo * 0.8, p.y + lungo * 0.9);
  g.strokeStyle = SCURO;
  g.lineWidth = spessore * 1.45;
  g.stroke();
  g.strokeStyle = bruciato ? '#4b4453' : '#a81d2c';
  g.lineWidth = spessore;
  g.stroke();
}

// Telo aperto nel mezzo: due lembi che penzolano.
export function teloAperto(g, a, b, spessore, bruciato = false) {
  const lungo = Math.abs(b.x - a.x) * 0.28;
  penzola(g, a, 1, lungo, spessore, bruciato);
  penzola(g, b, -1, lungo, spessore, bruciato);
  manici(g, a, b, spessore);
}

// Un solo pollice giù: il suo manico con il lembo che pende.
export function lembo(g, p, lato, lungo, spessore, bruciato = false) {
  penzola(g, p, lato ? -1 : 1, lungo, spessore, bruciato);
  manico(g, p, lato, spessore);
}

function manico(g, p, lato, spessore) {
  g.beginPath();
  g.arc(p.x, p.y, spessore * 0.95, 0, TAU);
  g.fillStyle = lato ? '#2f8cff' : '#ff3b4e';
  g.fill();
  g.lineWidth = Math.max(2, spessore * 0.28);
  g.strokeStyle = '#ffffff';
  g.stroke();
}

function manici(g, a, b, spessore) {
  manico(g, a, 0, spessore);
  manico(g, b, 1, spessore);
}

// Ambulanza (lato 0) o autopompa (lato 1): la zona dove salvare, con il ×2 acceso.
export function zona(g, x, y, w, h, lato, bonus, t) {
  const lampo = bonus && Math.sin(t * 9) > 0;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(w, h) * 0.22);
  g.fillStyle = bonus ? (lampo ? 'rgba(255,210,63,0.6)' : 'rgba(255,210,63,0.35)') : 'rgba(76,217,123,0.22)';
  g.fill();
  g.setLineDash(bonus ? [] : [9, 7]);
  g.lineWidth = bonus ? 5 : 3;
  g.strokeStyle = bonus ? '#ffd23f' : 'rgba(255,255,255,0.65)';
  g.stroke();
  g.setLineDash([]);
  // il mezzo sporge un po' dalla zona: si deve riconoscere anche nelle celle piccole
  const dim = Math.min(w * 1.15, h * 0.4);
  emoji(g, lato ? '🚒' : '🚑', x + w / 2, y + h / 2, dim);
  if (bonus) {
    for (const [i, col] of [[0, '#ff3b4e'], [1, '#2f8cff']]) {
      g.beginPath();
      g.arc(x + w * (0.3 + i * 0.4), y + h * 0.16, w * 0.11, 0, TAU);
      g.fillStyle = (Math.sin(t * 14) > 0) === !i ? col : '#ffd23f';
      g.fill();
    }
    g.font = `700 ${Math.round(Math.min(dim * 0.75, w * 0.8))}px Fredoka, 'Segoe UI', sans-serif`;
    g.lineJoin = 'round';
    g.lineWidth = dim * 0.18;
    g.strokeStyle = SCURO;
    g.strokeText('×2', x + w / 2, y + h * 0.82);
    g.fillStyle = '#ffd23f';
    g.fillText('×2', x + w / 2, y + h * 0.82);
  }
}
