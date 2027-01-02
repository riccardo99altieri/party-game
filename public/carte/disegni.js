// Pezzi di grafica condivisi tra lo schermo grande e i telefoni: Calici in SVG e carte.

import { CARTE, CALICI } from './regole.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const ORO = '#ffc93c';
export const VELENO = '#8b3dff';
export const LATO_ARTE = '/carte/arte/';

// Ogni Calice ha una gemma di forma diversa: si riconoscono anche senza distinguere i colori.
const GEMME = {
  rubino: '<path d="M100 82 L122 108 L100 134 L78 108 Z"/>',
  zaffiro: '<path d="M100 78 C112 98 122 106 122 117 A22 20 0 0 1 78 117 C78 106 88 98 100 78 Z"/>',
  smeraldo: '<path d="M90 84 H110 L124 98 V118 L110 132 H90 L76 118 V98 Z"/>',
  ambra: '<path d="M100 78 L107.600 97.500 L128.500 98.700 L112.400 112 L117.600 132.300 L100 121 L82.400 132.300 L87.600 112 L71.500 98.700 L92.400 97.500 Z"/>',
  ametista: '<path d="M110 80 A28 28 0 1 0 110 136 A34 34 0 0 1 110 80 Z"/>',
};

// Calice disegnato in un riquadro 200x230. livello: quanto è pieno (0..1); liquido: colore;
// uso: da cambiare se lo stesso Calice compare in due punti della pagina (serve agli id).
export function calice(i, { livello = 0, liquido = null, reale = false, classe = '', uso = 'tavolo' } = {}) {
  const c = CALICI[i];
  const id = `ctc-${uso}-${i}`;
  const metallo = reale ? ORO : c.colore;
  const alto = 146 - 122 * livello;
  return `<svg class="ct-coppa ${classe}" viewBox="0 0 200 230" style="--c:${c.colore}" aria-hidden="true">
    <defs>
      <clipPath id="${id}"><path d="M34 26 H166 C168 92 146 148 100 150 C54 148 32 92 34 26 Z"/></clipPath>
      <linearGradient id="${id}m" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
    </defs>
    <g stroke="#1b1030" stroke-width="7" stroke-linejoin="round">
      <path d="M90 146 H110 L114 186 H86 Z" fill="${metallo}"/>
      <ellipse cx="100" cy="166" rx="19" ry="10" fill="${metallo}"/>
      <path d="M52 214 C52 192 82 186 100 186 C118 186 148 192 148 214 Z" fill="${metallo}"/>
    </g>
    <path d="M34 26 H166 C168 92 146 148 100 150 C54 148 32 92 34 26 Z" fill="#2a1840"/>
    <g clip-path="url(#${id})">
      ${livello > 0 ? `<g class="ct-liquido"><rect x="20" y="${alto}" width="160" height="140" fill="${liquido || c.colore}"/><ellipse cx="100" cy="${alto}" rx="80" ry="9" fill="#fff" opacity=".35"/></g>` : ''}
      <path d="M20 70 H180 V160 H20 Z" fill="${metallo}" opacity=".5"/>
      <rect x="20" y="10" width="160" height="150" fill="url(#${id}m)"/>
    </g>
    <path d="M34 26 H166 C168 92 146 148 100 150 C54 148 32 92 34 26 Z" fill="none" stroke="#1b1030" stroke-width="7" stroke-linejoin="round"/>
    <rect x="26" y="16" width="148" height="18" rx="9" fill="${metallo}" stroke="#1b1030" stroke-width="6"/>
    <g fill="${c.colore}" stroke="#fff" stroke-width="5" stroke-linejoin="round">${GEMME[c.id]}</g>
    ${reale ? `<path d="M62 14 L56 -20 L80 -4 L100 -28 L120 -4 L144 -20 L138 14 Z" fill="${ORO}" stroke="#1b1030" stroke-width="6" stroke-linejoin="round"/>` : ''}
  </svg>`;
}

export const arte = (nome) => `<img class="ct-arte" src="${LATO_ARTE}${nome}.svg" alt="" draggable="false">`;

// Il gettone per unirsi ai Brindisi: d'oro se c'è, spento e sbarrato se è già stato usato.
export const moneta = (pronto, classe = '') => `<span class="ct-moneta ${pronto ? '' : 'speso'} ${classe}">🥂</span>`;
// Uno per ogni gettone rimasto; se non ne restano, uno solo sbarrato.
export const monete = (n, classe = '') => (n > 0 ? moneta(true, classe).repeat(n) : moneta(false, classe));

// La faccia di una carta: badge, figura, nome (e, se serve, il testo lampo).
export function faccia(tipo, { testo = false, nome = true } = {}) {
  const c = CARTE[tipo];
  return `<span class="ct-badge">${c.badge}</span><span class="ct-figura">${arte(tipo)}</span>${nome ? `<span class="ct-nomecarta${c.nome.length > 17 ? ' lungo' : ''}">${esc(c.nome).replace('dell’', 'dell’<wbr>')}</span>` : ''}${testo ? `<span class="ct-lampo">${esc(c.testo)}</span>` : ''}`;
}

// "Luca", "Luca e Sara", "Luca, Sara e Teo"
export function elenco(nomi) {
  if (nomi.length < 2) return nomi[0] || '';
  return `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}`;
}
