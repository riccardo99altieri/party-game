// Registro dei minigiochi. Per aggiungerne uno: crea la cartella games/<id>/
// con host.js e phone.js (vedi LEGGIMI.md) e aggiungi l'id qui sotto.

export const ELENCO = ['sumo', 'lumache', 'bocce', 'filo', 'manoferma', 'galleria', 'colore', 'twister', 'fuoco', 'unico', 'ali', 'polpo', 'bomba', 'pollici', 'intruso', 'uomonero', 'fightclub', 'capro', 'canestro', 'librone', 'vernice', 'cameriere', 'mungi', 'spazzatutto', 'pompieri', 'palloncino', 'fantasmi', 'bottino', 'alveare', 'scavo', 'ritmo', 'derapata', 'rimbalzo', 'sagoma', 'lazo', 'nuvola', 'segone', 'asta'];

// Icone e nomi dei tipi di controllo (per le schede del catalogo).
export const CONTROLLI = {
  joystick: { emoji: '🕹️', nome: 'Joystick' },
  salto: { emoji: '🦘', nome: 'Joystick e salto' },
  spallata: { emoji: '💰', nome: 'Joystick e spallata' },
  balzo: { emoji: '🐝', nome: 'Joystick e balzo' },
  manovella: { emoji: '🔄', nome: 'Manovella' },
  fionda: { emoji: '🎯', nome: 'Fionda' },
  traccia: { emoji: '〰️', nome: 'Percorso' },
  precisione: { emoji: '✏️', nome: 'Precisione' },
  disegno: { emoji: '🎨', nome: 'Disegno' },
  colore: { emoji: '🌈', nome: 'Colori' },
  multitouch: { emoji: '🖐️', nome: 'Multi-touch' },
  pulsante: { emoji: '🔴', nome: 'Riflessi' },
  scelta: { emoji: '🔢', nome: 'Strategia' },
  raffica: { emoji: '👆', nome: 'Tocca a raffica' },
  ruoli: { emoji: '🐙', nome: 'Uno contro tutti' },
  gesti: { emoji: '🤏', nome: 'Gesti' },
  pollici: { emoji: '👍', nome: 'Due pollici' },
  stealth: { emoji: '🥷', nome: 'Nascondino' },
  buio: { emoji: '🔦', nome: 'Joystick al buio' },
  duello: { emoji: '🥊', nome: 'Scommesse e duelli' },
  lancio: { emoji: '🏀', nome: 'Lancio col dito' },
  equilibrio: { emoji: '🤹', nome: 'Equilibrio' },
  mungitura: { emoji: '🥛', nome: 'Due pollici in giù' },
  votazione: { emoji: '🗳️', nome: 'Voto in tempo reale' },
  telo: { emoji: '🚒', nome: 'Telo a due pollici' },
  pompa: { emoji: '🎈', nome: 'Pompa e annoda' },
  scanner: { emoji: '👻', nome: 'Lente a raggi X' },
  scavo: { emoji: '🏺', nome: 'Piccona e spazzola' },
  ritmo: { emoji: '🥁', nome: 'Quattro tamburi a tempo' },
  pedali: { emoji: '🏎️', nome: 'Due pedali e derapata' },
  parata: { emoji: '☄️', nome: 'Joystick, tiro e parata' },
  marionetta: { emoji: '🧵', nome: 'Marionetta' },
  lazo: { emoji: '🪢', nome: 'Joystick e lazo' },
  scambio: { emoji: '⛈️', nome: 'Joystick e scambio' },
  sega: { emoji: '🪚', nome: 'Sega a due' },
  paletta: { emoji: '🙋', nome: 'Paletta da asta' },
};

export async function caricaHost() {
  const moduli = await Promise.all(ELENCO.map((id) => import(`./${id}/host.js`)));
  return moduli.map((m) => m.default);
}

const cachePhone = {};
export async function caricaPhone(id) {
  if (!ELENCO.includes(id)) throw new Error(`Minigioco sconosciuto: ${id}`);
  if (!cachePhone[id]) cachePhone[id] = import(`./${id}/phone.js`).then((m) => m.default);
  return cachePhone[id];
}
