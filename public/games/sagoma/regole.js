// Regole di Che Sagoma!: pose, corpo della marionetta, giudizio e scaletta dei muri.
// Solo logica: niente canvas e niente rete (è il pezzo che si prova nei test).

import { clamp, seeded } from '../../shared/util.js';

export const SPALLA = { x: 9, y: -30 };
export const ANCA = { x: 6, y: 0 };
export const TESTA = { x: 0, y: -47, r: 14 };
export const OSSO = 20; // braccio, avambraccio, coscia e stinco sono tutti uguali
export const PORTATA = 39.5; // il filo non arriva oltre
export const RIPOSO = [-20, -4, 20, -4, -9, 38, 9, 38];
export const T_ESITO = 1.7; // quanto dura la scenetta dopo l'impatto

// radice di ogni arto e lato verso cui si piega (-1 sinistra, 1 destra)
const RADICI = [
  [-SPALLA.x, SPALLA.y, -1],
  [SPALLA.x, SPALLA.y, 1],
  [-ANCA.x, ANCA.y, -1],
  [ANCA.x, ANCA.y, 1],
];

export const POSE = [
  { nome: 'Lo Spaventapasseri', liv: 1, p: [-47, -31, 47, -31, -6, 39, 6, 39] },
  { nome: 'La Stella', liv: 1, p: [-36, -56, 36, -56, -27, 32, 27, 32] },
  { nome: 'Il Missile', liv: 1, p: [-5, -68, 5, -68, -4, 39, 4, 39] },
  { nome: 'Il Pinguino', liv: 1, p: [-34, -2, 34, -2, -16, 37, 16, 37] },
  { nome: 'Il Cactus', liv: 1, p: [-29, -52, 29, -52, -4, 39, 4, 39] },
  { nome: 'Il Supereroe', liv: 1, p: [-14, -6, 15, -68, -20, 35, 20, 35] },
  { nome: 'Il Vigile', liv: 1, p: [-48, -31, 13, -68, -5, 39, 5, 39] },
  { nome: 'La Rana', liv: 2, p: [-36, -8, 36, -8, -26, 16, 26, 16] },
  { nome: 'La Teiera', liv: 2, p: [-14, -6, 42, -48, -5, 39, 5, 39] },
  { nome: 'La Discoteca', liv: 2, p: [-14, -6, 36, -58, -26, 32, 12, 38] },
  { nome: 'L’Arciere', liv: 2, p: [-48, -33, 18, -36, -22, 34, 22, 34] },
  { nome: 'Il Fenicottero', liv: 2, p: [-44, -18, 44, -18, -5, 39, 8, 16] },
  { nome: 'La Ballerina', liv: 2, p: [-8, -68, 8, -68, -5, 39, -2, 21] },
  { nome: 'L’Egizio', liv: 2, p: [-30, -52, 34, -6, -24, 32, 24, 32] },
  { nome: 'Il Calciatore', liv: 2, p: [-42, -40, 34, -8, -8, 39, 42, 14] },
  { nome: 'La Spaccata', liv: 2, p: [-32, -61, 32, -61, -44, 9, 44, 9] },
  { nome: 'Il Granchio', liv: 3, p: [-33, -46, 33, -46, -24, 10, 24, 10] },
  { nome: 'La Cavalletta', liv: 3, p: [-18, -67, 18, -67, -20, 12, 20, 12] },
  { nome: 'Il Ninja', liv: 3, p: [-20, -10, 24, -58, -8, 39, 45, -4] },
  { nome: 'La Sforbiciata', liv: 3, p: [-30, -60, 44, -14, -44, -3, 24, 33] },
  { nome: 'Il Surfista', liv: 3, p: [-46, -42, 40, -10, -32, 20, 28, 26] },
  { nome: 'Il Karateka', liv: 3, p: [-42, -50, 42, -50, -6, 39, 14, 14] },
  { nome: 'Il Pattinatore', liv: 3, p: [-46, -22, 46, -38, -3, 39, 43, 10] },
  { nome: 'Lo Schermidore', liv: 3, p: [-34, -56, 48, -30, -32, 28, 30, 24] },
];

// Riporta la punta dell'arto k (0 mano sx, 1 mano dx, 2 piede sx, 3 piede dx) dentro la portata del filo.
export function limita(k, x, y) {
  const [rx, ry] = RADICI[k];
  const d = Math.hypot(x - rx, y - ry);
  if (d <= PORTATA) return [x, y];
  return [rx + ((x - rx) / d) * PORTATA, ry + ((y - ry) / d) * PORTATA];
}

// Gomito o ginocchio. Si piega sempre verso l'ESTERNO; quando l'arto è quasi orizzontale passa
// gradualmente da una parte all'altra (come se ruotasse verso chi guarda), così non scatta mai.
// TV e telefono usano questa stessa funzione: la marionetta è identica.
export function piega(rx, ry, px, py, lato) {
  const lungo = Math.hypot(px - rx, py - ry);
  if (lungo < 0.01) return [rx + lato * OSSO, ry]; // punta proprio sulla radice: arto ripiegato di lato
  const d = Math.min(lungo, OSSO * 2);
  const ux = (px - rx) / lungo;
  const uy = (py - ry) / lungo;
  const h = Math.sqrt(OSSO * OSSO - (d / 2) ** 2) * clamp(-uy * lato * 4, -1, 1);
  return [rx + (ux * d) / 2 - uy * h, ry + (uy * d) / 2 + ux * h];
}

// I 4 arti pronti da disegnare: [{ radice, piega, punta }]
export function scheletro(p) {
  return RADICI.map(([rx, ry, lato], k) => {
    const [px, py] = limita(k, p[k * 2], p[k * 2 + 1]);
    return { radice: [rx, ry], piega: piega(rx, ry, px, py, lato), punta: [px, py] };
  });
}

export const specchia = (p) => [-p[2], p[3], -p[0], p[1], -p[6], p[7], -p[4], p[5]];

export const E_PERFETTO = 8;
export const E_BUONO = 14;
export const E_FUORI = 20;

// Quanto la posa p combacia col buco: errori per arto (in u), esito e punti del muro.
export function valuta(p, buco) {
  const errori = [0, 1, 2, 3].map((k) => Math.hypot(p[k * 2] - buco[k * 2], p[k * 2 + 1] - buco[k * 2 + 1]));
  const qualita = errori.reduce((s, e) => s + clamp((E_FUORI - e) / (E_FUORI - E_PERFETTO), 0, 1), 0) / 4;
  const peggio = Math.max(...errori);
  const esito = peggio <= E_PERFETTO ? 'perfetto' : peggio <= E_BUONO ? 'passa' : peggio <= E_FUORI ? 'striscio' : 'splat';
  const punti = esito === 'perfetto' ? 12 : esito === 'splat' ? Math.floor(qualita * 5) : Math.round(qualita * 10);
  return { errori, qualita, esito, punti };
}

// dur = secondi dall'apparizione all'impatto; copre = quando il muro fantasma nasconde il buco;
// cambia = quando il buco cambia forma
export const SCALETTA = [
  { tipo: 'normale', liv: 1, dur: 7 },
  { tipo: 'normale', liv: 1, dur: 6.5 },
  { tipo: 'normale', liv: 2, dur: 6 },
  { tipo: 'fantasma', liv: 1, dur: 6, copre: 2 },
  { tipo: 'normale', liv: 2, dur: 5.5 },
  { tipo: 'capovolto', liv: 1, dur: 7 },
  { tipo: 'cambio', liv: 2, dur: 7.5, cambia: 3.2 },
  { tipo: 'lampo', liv: 1, dur: 4 },
  { tipo: 'fantasma', liv: 3, dur: 6, copre: 2.2 },
  { tipo: 'oro', liv: 3, dur: 8, cambia: 3.5, valore: 2 },
];

// I 10 muri della partita: pose senza ripetizioni, metà delle volte specchiate.
export function programmaMuri(seme) {
  const r = seeded(seme);
  const mazzi = [1, 2, 3].map((liv) => {
    const m = POSE.filter((q) => q.liv === liv);
    for (let i = m.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [m[i], m[j]] = [m[j], m[i]];
    }
    return m;
  });
  const pesca = (liv) => {
    const q = mazzi[liv - 1].pop();
    return { nome: q.nome, p: r.next() < 0.5 ? specchia(q.p) : q.p };
  };
  return SCALETTA.map((s) => ({ ...s, valore: s.valore || 1, posa: pesca(s.liv), dopo: s.cambia ? pesca(s.liv) : null }));
}

// Come si presenta ogni tipo di muro (uguale su TV e telefono: non svela mai la posa).
export const TIPI = {
  normale: { emoji: '🧱', nome: 'Mettiti in posa!', riga: 'Mettiti in posa!' },
  fantasma: { emoji: '👻', nome: 'Muro fantasma!', riga: 'Muro fantasma: ricordatelo!' },
  capovolto: { emoji: '🙃', nome: 'A testa in giù!', riga: 'A testa in giù! Sul telefono resti dritto' },
  cambio: { emoji: '🔀', nome: 'Muro ballerino!', riga: 'Muro ballerino: a metà strada cambia forma!' },
  lampo: { emoji: '⚡', nome: 'Muro lampo!', riga: 'Muro lampo: sbrigati!' },
  oro: { emoji: '👑', nome: 'Muro d’Oro!', riga: 'Muro d’Oro: cambia forma e vale doppio!' },
};

// Legge una posa arrivata dalla rete: 8 numeri interi, riportati dentro la portata. null se non è valida.
export function leggiPosa(p) {
  if (!Array.isArray(p) || p.length !== 8 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return [0, 1, 2, 3].flatMap((k) => limita(k, Math.round(p[k * 2]), Math.round(p[k * 2 + 1])));
}

// Il punteggio di classifica: i punti contano, la qualità media (0-1) decide solo i pari merito.
export const punteggioFinale = (punti, qualitaMedia) => punti + clamp(qualitaMedia, 0, 1) * 0.01;
