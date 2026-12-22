// Regole di Spazzatutto, senza canvas né rete.
// La pedana è un cerchio con il centro in (0, 0); le distanze sono in pixel "mondo" (quelli
// dello schermo prima di schiacciare la prospettiva), z è l'altezza da terra, gli angoli
// sono in radianti e il tempo t in secondi dal VIA!.
// Dal rotore al centro partono due bracci: il ROSSO rasoterra (si salta) e il BLU ad
// altezza testa (si passa sotto restando a terra), che gira nel verso opposto. Dove si
// incrociano non ci si salva in nessuno dei due modi: bisogna spostarsi prima.

import { TAU, clamp, lerp, angDiff, seeded, fmtNum } from '../../shared/util.js';

export const DURATA = 75;
export const R_PERNO = 68; // il pilone al centro, che non si attraversa
export const R_GIOC = 26; // ingombro di un giocatore
export const R_BRACCIO = 20; // mezzo spessore dei bracci
export const SPORGENZA = 25; // di quanto i bracci superano il bordo della pedana
export const PORTATA_BRACCIO = R_BRACCIO + R_GIOC * 0.5; // colpisce se il centro è più vicino di così
export const VEL = 310; // camminata, pixel al secondo

export const T_BLU = 10; // quando esce il braccio alto
export const T_USCITA = 1.2; // quanto ci mette ad allungarsi

export const INIZIO_STRINGE = 45;
export const FINE_STRINGE = 70;
export const FATTORE_MIN = 0.62;

export const V_SALTO = 560;
export const GRAVITA = 1750; // in aria circa 0,64 s, fino a circa 90 pixel
export const Z_SOPRA_ROSSO = 28; // da questa altezza in su il braccio basso passa sotto i piedi
export const Z_TOCCA_BLU = 24; // da questa altezza in su il braccio alto ti prende

export const STORDITO = 0.45;
export const IMMUNE = 0.55;
const VOLO = 0.55; // per quanto, dopo un colpo, chi vola trascina gli altri
const SPINTA_TANGENZIALE = 430;
const SPINTA_RADIALE = 400;

// Velocità di rotazione (rad/s): dal via alla fine.
export const W_ROSSO = [1.05, 1.85];
export const W_BLU = [0.95, 1.65]; // gira al contrario

export const AVVISO_TURBO = 1.1;
export const DURATA_TURBO = 1.8;
export const K_TURBO = 1.45;

const PASSO_TABELLA = 1 / 120;

export const raggioIniziale = (n) => Math.min(540, 420 + 8 * n);

export function raggioArena(r0, t) {
  const k = clamp((t - INIZIO_STRINGE) / (FINE_STRINGE - INIZIO_STRINGE), 0, 1);
  return r0 * (1 - (1 - FATTORE_MIN) * k);
}

// Gli scatti turbo del motore: quando comincia il preavviso, quando lo scatto e quando finisce.
export function creaProgrammaMotore(seme) {
  const caso = seeded(seme ^ 0x5eed);
  const eventi = [];
  for (let t = 35 + caso.range(0, 2); t < DURATA - AVVISO_TURBO; t += caso.range(10, 12)) {
    eventi.push({ avviso: t, inizio: t + AVVISO_TURBO, fine: t + AVVISO_TURBO + DURATA_TURBO });
  }
  return eventi;
}

// Il moltiplicatore della velocità al tempo t (lo scatto entra ed esce in un quarto di secondo).
export function moltiplicatore(programma, t) {
  for (const e of programma) {
    if (t <= e.inizio || t >= e.fine) continue;
    return 1 + (K_TURBO - 1) * Math.min(1, (t - e.inizio) / 0.25, (e.fine - t) / 0.25);
  }
  return 1;
}

// Velocità di base dei due bracci; all'avvio il motore parte piano.
const spuntoMotore = (t) => clamp(0.35 + (0.65 * t) / 3, 0, 1);
const velRosso = (p, t) => lerp(W_ROSSO[0], W_ROSSO[1], clamp(t / FINE_STRINGE, 0, 1)) * spuntoMotore(t) * moltiplicatore(p, t);
const velBlu = (p, t) => (t < T_BLU ? 0 : -lerp(W_BLU[0], W_BLU[1], clamp((t - T_BLU) / (FINE_STRINGE - T_BLU), 0, 1)) * moltiplicatore(p, t));

// Tutto quello che serve per una partita: è deterministico a parità di n e seme.
export function creaStatoArena(n, seme = 1) {
  const caso = seeded(seme);
  const programma = creaProgrammaMotore(seme);
  const rosso = [caso.range(0, TAU)];
  const blu = [caso.range(0, TAU)];
  for (let i = 1; i * PASSO_TABELLA <= DURATA + 6; i++) {
    const t = (i - 0.5) * PASSO_TABELLA;
    rosso.push(rosso[i - 1] + velRosso(programma, t) * PASSO_TABELLA);
    blu.push(blu[i - 1] + velBlu(programma, t) * PASSO_TABELLA);
  }
  return { n, seme, r0: raggioIniziale(n), programma, rosso, blu };
}

function angolo(tabella, t) {
  const x = clamp(t / PASSO_TABELLA, 0, tabella.length - 1.001);
  const i = Math.floor(x);
  return lerp(tabella[i], tabella[i + 1], x - i);
}

// I prossimi punti in cui i bracci si incroceranno, se continuano a girare come adesso:
// [{ a: angolo, tra: secondi }]. È il conto che si fa a occhio guardando la TV.
export function incroci(rosso, blu, quanti = 2) {
  const rel = rosso.w - blu.w;
  if (rel < 0.05) return [];
  const primo = ((((blu.a - rosso.a) % TAU) + TAU) % TAU) / rel;
  return Array.from({ length: quanti }, (_, k) => {
    const tra = primo + (k * TAU) / rel;
    return { a: (rosso.a + rosso.w * tra) % TAU, tra };
  });
}

// I bracci al tempo t: angoli, velocità, quanto è uscito il blu (k da 0 a 1), preavviso
// (da 0 a 1 mentre il motore fa scintille), turbo in corso e prossimi incroci.
export function statoBracci(stato, t) {
  const { programma } = stato;
  const k = clamp((t - T_BLU) / T_USCITA, 0, 1);
  const rosso = { a: angolo(stato.rosso, t), w: velRosso(programma, t) };
  const blu = { a: angolo(stato.blu, t), w: velBlu(programma, t), k };
  let avviso = 0;
  let turbo = false;
  for (const e of programma) {
    if (t >= e.avviso && t < e.inizio) avviso = (t - e.avviso) / AVVISO_TURBO || 0.001;
    if (t >= e.inizio && t < e.fine) turbo = true;
  }
  return { rosso, blu, bluAttivo: k > 0, avviso, turbo, incroci: k >= 1 ? incroci(rosso, blu) : [] };
}

// Distanza dal punto al braccio, un segmento che parte dal centro e arriva a distanza rMax.
export function distanzaDaBraccio(px, py, a, rMax) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const s = clamp(px * dx + py * dy, 0, rMax);
  return Math.hypot(px - dx * s, py - dy * s);
}

// Lunghezza di un braccio (k < 1 mentre sta uscendo dal pilone).
export const lunghezzaBraccio = (rAttuale, k = 1) => R_PERNO + (rAttuale + SPORGENZA - R_PERNO) * k;

export function creaGiocatore(id, x = 0, y = 0) {
  return { id, x, y, z: 0, vx: 0, vy: 0, vz: 0, jx: 0, jy: 0, stordito: 0, immune: 0, volo: 0, vivo: true, caduta: null };
}

// Posto di partenza del giocatore i: in cerchio, lasciando libero lo spicchio dove sta il
// braccio rosso, così nessuno viene spazzato appena parte il gioco.
export function posizioneIniziale(stato, i) {
  const libero = TAU * 0.25;
  const a = stato.rosso[0] + libero / 2 + ((i + 0.5) / stato.n) * (TAU - libero);
  return [Math.cos(a) * stato.r0 * 0.6, Math.sin(a) * stato.r0 * 0.6];
}

export function salta(q) {
  if (!q.vivo || q.z > 0 || q.vz > 0 || q.stordito > 0) return false;
  q.vz = V_SALTO;
  return true;
}

// Un passo di un giocatore. Restituisce true se in questo passo è finito in acqua
// (sta a chi chiama segnarlo eliminato).
export function passoGiocatore(q, dt, rAttuale) {
  if (!q.vivo) return false;
  // da storditi si scivola, in aria si controlla un po' meno
  if (q.stordito > 0) {
    const resta = Math.exp(-2.2 * dt);
    q.vx *= resta;
    q.vy *= resta;
  } else {
    const m = Math.max(1, Math.hypot(q.jx, q.jy));
    const k = 1 - Math.exp(-12 * (q.z > 0 ? 0.75 : 1) * dt);
    q.vx += ((q.jx / m) * VEL - q.vx) * k;
    q.vy += ((q.jy / m) * VEL - q.vy) * k;
  }
  q.x += q.vx * dt;
  q.y += q.vy * dt;
  if (q.z > 0 || q.vz > 0) {
    q.z += q.vz * dt - (GRAVITA * dt * dt) / 2;
    q.vz -= GRAVITA * dt;
    if (q.z <= 0) q.z = q.vz = 0;
  }
  q.stordito = Math.max(0, q.stordito - dt);
  q.immune = Math.max(0, q.immune - dt);
  q.volo = Math.max(0, q.volo - dt);
  fuoriDalPerno(q);
  return Math.hypot(q.x, q.y) > rAttuale + R_GIOC * 0.35 && q.z <= 4;
}

function fuoriDalPerno(q) {
  const min = R_PERNO + R_GIOC;
  const r = Math.hypot(q.x, q.y);
  if (r >= min) return;
  const nx = r > 1e-6 ? q.x / r : 1;
  const ny = r > 1e-6 ? q.y / r : 0;
  q.x = nx * min;
  q.y = ny * min;
  const dentro = q.vx * nx + q.vy * ny;
  if (dentro < 0) {
    q.vx -= nx * dentro * 1.3;
    q.vy -= ny * dentro * 1.3;
  }
}

// Chi cammina si sposta a vicenda con delicatezza; chi è stato appena sbalzato da un braccio
// (volo > 0) urta gli altri come nel biliardo. Restituisce gli urti forti, per gli effetti.
export function collisioniGiocatori(giocatori, dt) {
  const urti = [];
  const min = R_GIOC * 2;
  for (let i = 0; i < giocatori.length; i++) {
    const a = giocatori[i];
    if (!a.vivo) continue;
    for (let j = i + 1; j < giocatori.length; j++) {
      const b = giocatori[j];
      if (!b.vivo || Math.abs(a.z - b.z) > 55) continue; // ci si scavalca
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-4) {
        dx = i % 2 ? 0.01 : -0.01;
        dy = 0.01;
        d = Math.hypot(dx, dy);
      }
      const nx = dx / d;
      const ny = dy / d;
      const inVolo = a.volo > 0 || b.volo > 0;
      const s = (min - d) * (inVolo ? 0.5 : Math.min(0.5, dt * 5));
      a.x -= nx * s;
      a.y -= ny * s;
      b.x += nx * s;
      b.y += ny * s;
      if (!inVolo) continue;
      const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vrel <= 0) continue;
      const imp = 0.8 * vrel;
      a.vx -= imp * nx;
      a.vy -= imp * ny;
      b.vx += imp * nx;
      b.vy += imp * ny;
      a.volo = Math.max(a.volo, 0.3);
      b.volo = Math.max(b.volo, 0.3);
      if (vrel > 180) urti.push({ a, b, forza: clamp(vrel / 700, 0.25, 1) });
    }
  }
  return urti;
}

function colpisci(q, braccio) {
  const r = Math.hypot(q.x, q.y) || 1;
  const rx = q.x / r;
  const ry = q.y / r;
  const verso = braccio.w < 0 ? -1 : 1;
  // più il motore gira forte, più forte è la botta
  const f = clamp(0.8 + 0.18 * Math.abs(braccio.w), 0.95, 1.25);
  q.vx = (-Math.sin(braccio.a) * verso * SPINTA_TANGENZIALE + rx * SPINTA_RADIALE) * f;
  q.vy = (Math.cos(braccio.a) * verso * SPINTA_TANGENZIALE + ry * SPINTA_RADIALE) * f;
  q.vz = q.z > 0 ? 120 : 230; // un saltello di sorpresa
  q.stordito = STORDITO;
  q.immune = IMMUNE;
  q.volo = VOLO;
}

// Controlla i due bracci (bracci = statoBracci(...)) e applica le botte.
// Restituisce i colpi di questo passo: [{ q, colore: 'rosso' | 'blu' }].
export function controllaBracci(giocatori, bracci, rAttuale) {
  const colpi = [];
  const lRosso = lunghezzaBraccio(rAttuale);
  const lBlu = lunghezzaBraccio(rAttuale, bracci.blu.k);
  for (const q of giocatori) {
    if (!q.vivo || q.immune > 0) continue;
    let colore = null;
    if (q.z < Z_SOPRA_ROSSO && distanzaDaBraccio(q.x, q.y, bracci.rosso.a, lRosso) < PORTATA_BRACCIO) colore = 'rosso';
    else if (bracci.bluAttivo && q.z >= Z_TOCCA_BLU && distanzaDaBraccio(q.x, q.y, bracci.blu.a, lBlu) < PORTATA_BRACCIO) colore = 'blu';
    if (!colore) continue;
    colpisci(q, bracci[colore]);
    colpi.push({ q, colore });
  }
  return colpi;
}

// Quanto manca (rad, da 0 a 2π) perché il braccio arrivi all'angolo phi.
export function arrivoBraccio(braccio, phi) {
  const d = angDiff(braccio.a, phi) * (braccio.w < 0 ? -1 : 1);
  return d < 0 ? d + TAU : d;
}

// Classifica: i rimasti asciutti primi a pari merito, poi chi è caduto più tardi.
export function calcolaGruppi(giocatori) {
  const vivi = giocatori.filter((q) => q.vivo).map((q) => q.id);
  const caduti = giocatori.filter((q) => !q.vivo).sort((a, b) => b.caduta - a.caduta);
  const gruppi = vivi.length ? [vivi] : [];
  let ultimo = null;
  for (const q of caduti) {
    if (ultimo && Math.abs(ultimo.caduta - q.caduta) < 0.05) gruppi[gruppi.length - 1].push(q.id);
    else gruppi.push([q.id]);
    ultimo = q;
  }
  const dettagli = {};
  for (const q of giocatori) dettagli[q.id] = q.vivo ? 'Asciutto fino alla fine! 💪' : `In acqua dopo ${fmtNum(q.caduta, 1)} s`;
  return { gruppi, dettagli };
}
