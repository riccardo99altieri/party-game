// Il Polpo: uno (o due) contro tutti. I pesci attraversano il fondale da sinistra a
// destra; il Polpo, dalla sua tana in basso, mira un punto sullo schermo e lancia il
// Tentacolo. Il preavviso si vede sulla TV, quindi chi guarda in tempo può schivare.
// Regole pure (ruoli, bolle, fondale, punti) in regole.js.

import { TAU, clamp, lerp, shade, dir8, ease } from '../../shared/util.js';
import {
  DURATA,
  ARENA,
  LUNGHEZZA,
  TENTACOLO,
  EFFETTI,
  configPolpo,
  scegliRuoli,
  generaFondale,
  punteggi,
  suMappa,
  daMappa,
} from './regole.js';
import { creaPercorso } from './percorso.js';

// Velocità di nuoto (px/s) per numero di giocatori: la manopola dell'equilibrio
// (misure in test/bench/polpo.mjs).
const VELOCITA = [0, 82, 82, 82, 70, 82, 65, 62, 58, 56, 68, 66, 64, 62, 60, 59, 58];
export function velocita(n) {
  return VELOCITA[clamp(n, 1, 16)];
}

const ROCCIA = '#5b4b6b';
const TANA_Y = 962; // il Polpo sta sulla sabbia, sotto la zona dove nuotano i pesci

export default {
  id: 'polpo',
  nome: 'Il Polpo',
  emoji: '🐙',
  colore: '#8b5cf6',
  descrizione: 'Uno contro tutti: i pesci scappano, il Polpo li acchiappa!',
  comeSiGioca: [
    `🐟 Pesci: nuotate a destra col joystick entro ${DURATA} secondi, occhio al mirino!`,
    '🐙 Polpo: guarda la TV, mira sulla mappa e lancia il Tentacolo',
    '🫧 Ogni tentacolo ruba una bolla: senza bolle sei catturato',
    '🪸 Corallo = +1 punto, ma ti ferma 1 secondo!',
  ],
  controllo: 'ruoli',
  // Chi fa il Polpo (vedi regole.js): info = { punti, storico }.
  ruoli: (giocatori, info = {}) => scegliRuoli(giocatori, { punti: info.punti, volte: (info.storico || {}).polpo, escludi: info.escludi }),
  infoRuoli: {
    polpo: {
      speciale: true,
      emoji: '🐙',
      nome: 'Polpo',
      titolo: 'IL POLPO',
      regole: [
        'Guarda la TV: trascina il dito sulla mappa per muovere il mirino',
        'Premi TENTACOLO per colpire dove stai mirando (si ricarica ogni 2,4 secondi)',
        'Ogni tentacolo ruba una bolla e blocca i pesci presi: senza bolle sono catturati!',
        'Più pesci fermi (catturati o in ritardo), più sali in classifica!',
      ],
    },
    pesce: {
      emoji: '🐟',
      nome: 'Pesce',
      titolo: 'UN PESCE',
      regole: [
        `Nuota verso destra col joystick e arriva al traguardo entro ${DURATA} secondi`,
        'Guarda la TV: dove mira il Polpo arriva il tentacolo, schiva in tempo!',
        'Le bolle 🫧 sopra il tuo pesce: ogni colpo te ne ruba una, senza bolle sei catturato',
        'I coralli 🪸 valgono +1 punto ma ti fermano 1 secondo!',
      ],
    },
  },
  crea,
};

function crea(ctx) {
  const { W, H, fx, sfx } = ctx;
  const n = ctx.giocatori.length;
  const cfg = configPolpo(n);
  const S = cfg.scala;
  const RP = 26 * S; // ingombro di un pesce
  const RC = 20 * S; // corallo
  const V = velocita(n);
  const ruoli = ctx.ruoli || scegliRuoli(ctx.giocatori);
  const fondale = generaFondale(Math.floor(Math.random() * 1e9), cfg.corsie);
  const { scogli, correnti } = fondale;
  const listaCorsie = fondale.corsie;

  let t = 0;
  let finito = false;
  let fineTra = -1;
  let esito = null;
  const attacchi = []; // preavvisi in corso
  const tentacoli = []; // tentacoli che si ritirano dopo un colpo a vuoto
  const bolle = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 40, r: 2 + Math.random() * 5 }));

  // ---------------------------------------------------------------------------
  // Giocatori

  const idPolpi = ctx.giocatori.filter((p) => ruoli[p.id] === 'polpo').map((p) => p.id);
  const pesciGiocatori = ctx.giocatori.filter((p) => ruoli[p.id] !== 'polpo');
  const perCorsia = listaCorsie.map(() => 0);
  const pesci = pesciGiocatori.map((p, i) => {
    const corsia = i % listaCorsie.length;
    perCorsia[corsia]++;
    return {
      id: p.id,
      p,
      corsia,
      posto: perCorsia[corsia] - 1,
      x: ARENA.partenza - 55,
      y: 0,
      vx: 0,
      vy: 0,
      jx: 0,
      jy: 0,
      dir: 1,
      presa: 0,
      presaDa: null,
      immune: 0,
      corallo: 0,
      coralli: 0,
      arrivato: false,
      catturato: null, // { o, t, x, y } quando il Polpo lo porta nella tana
      bolle: cfg.bolle,
      tArrivo: 0,
      parcheggio: null,
      lampo: 0,
      ia: null,
    };
  });
  for (const q of pesci) {
    const c = listaCorsie[q.corsia];
    const k = perCorsia[q.corsia];
    q.y = c.y0 + ((q.posto + 0.5) / k) * (c.y1 - c.y0);
  }
  const tane = idPolpi.length === 2 ? [700, 1220] : [960];
  const polpi = idPolpi.map((id, i) => ({
    id,
    p: ctx.giocatore(id),
    idx: i,
    tana: tane[i],
    mx: tane[i],
    my: (ARENA.y0 + ARENA.y1) / 2,
    cd: 0,
    piega: 0,
    braccio: 0,
    ia: null,
  }));
  const perId = new Map([...pesci, ...polpi].map((g) => [g.id, g]));
  const isPolpo = (id) => ruoli[id] === 'polpo';

  // ---------------------------------------------------------------------------
  // Coralli: ceil(pesci / 5) alla volta; quando uno viene preso rinasce altrove.

  const coralli = Array.from({ length: Math.max(1, Math.ceil(pesci.length / 5)) }, () => ({ x: 0, y: 0, corsia: 0, attivo: false, tra: 0 }));
  function libero(x, y, corsia, r) {
    return !scogli.some((s) => s.corsia === corsia && Math.hypot(s.x - x, s.y - y) < s.r + r + 20);
  }
  function piazzaCorallo(c) {
    for (let tent = 0; tent < 40; tent++) {
      const corsia = Math.floor(Math.random() * listaCorsie.length);
      const L = listaCorsie[corsia];
      const x = ARENA.partenza + 220 + Math.random() * (LUNGHEZZA - 400);
      const y = L.y0 + RC + 10 + Math.random() * (L.y1 - L.y0 - 2 * RC - 20);
      if (!libero(x, y, corsia, RC) || coralli.some((o) => o !== c && o.attivo && Math.hypot(o.x - x, o.y - y) < 200)) continue;
      Object.assign(c, { x, y, corsia, attivo: true, tra: 0 });
      return;
    }
    c.tra = 0.5;
  }
  coralli.forEach(piazzaCorallo);

  // ---------------------------------------------------------------------------
  // Telefoni

  const nomiPolpi = polpi.map((o) => o.p.nome);
  function vistaPesce(q) {
    ctx.vista(q.id, {
      ruolo: 'pesce',
      arrivato: q.arrivato,
      catturato: !!q.catturato,
      bolle: q.bolle,
      coralli: q.coralli,
      resta: Math.max(0, DURATA - t),
      polpi: nomiPolpi,
      finito,
    });
  }
  const mappaTelefono = {
    corsie: listaCorsie.map((c) => [suMappa(0, c.y0)[1], suMappa(0, c.y1)[1]]),
    scogli: scogli.map((s) => [...suMappa(s.x, s.y), s.r]),
    correnti: correnti.map((c) => [...suMappa(c.x0, c.y0), ...suMappa(c.x1, c.y1), c.vx, c.vy]),
    partenza: suMappa(ARENA.partenza, 0)[0],
    traguardo: suMappa(ARENA.traguardo, 0)[0],
  };
  function vistaPolpo(o) {
    const altro = polpi.find((x) => x !== o);
    ctx.vista(o.id, {
      ruolo: 'polpo',
      cd: o.cd,
      cdMax: TENTACOLO.cd,
      compagno: altro ? altro.p.nome : null,
      mappa: mappaTelefono,
      mira: suMappa(o.mx, o.my),
      resta: Math.max(0, DURATA - t),
      finito,
    });
  }
  const vistaTutti = () => {
    pesci.forEach(vistaPesce);
    polpi.forEach(vistaPolpo);
  };
  vistaTutti();
  const avvisa = (q, ev, extra = {}) => ctx.invia(q.id, { ev, ...extra });

  // ---------------------------------------------------------------------------
  // Tentacolo del Polpo

  const raggioColpo = () => TENTACOLO.raggio * S;

  function lancia(o, px, py) {
    if (finito || o.cd > 0) return false;
    o.cd = TENTACOLO.cd;
    o.braccio = 0.45;
    const x = clamp(px ?? o.mx, ARENA.partenza - 90, ARENA.traguardo + 60);
    const y = clamp(py ?? o.my, ARENA.y0, ARENA.y1);
    attacchi.push({ o, x, y, t: 0, tell: TENTACOLO.tell });
    sfx.tic();
    vistaPolpo(o);
    return true;
  }

  function vicini(a, raggio) {
    return pesci
      .filter((q) => inGioco(q) && Math.hypot(q.x - a.x, q.y - a.y) < raggio + RP * 0.35)
      .sort((p1, p2) => Math.hypot(p1.x - a.x, p1.y - a.y) - Math.hypot(p2.x - a.x, p2.y - a.y));
  }

  function risolvi(a) {
    const R = raggioColpo();
    const presi = vicini(a, R).filter((q) => q.immune <= 0 && q.presa <= 0);
    for (const q of presi) {
      q.bolle--;
      q.corallo = 0;
      q.vx = 0;
      q.vy = 0;
      q.lampo = 0.3;
      fx.particelle(q.x, q.y - 30 * S, { n: 10, colori: ['#e6f7ff', '#9fe0ff'], vel: 160, grav: -120, vita: 0.6, dim: 7 });
      if (q.bolle <= 0) {
        cattura(q, a.o);
        continue;
      }
      q.presa = EFFETTI.presa;
      q.presaDa = a.o;
      avvisa(q, 'presa', { dur: EFFETTI.presa, bolle: q.bolle });
      fx.testo(q.x, q.y - 40 * S, q.bolle === 1 ? 'Ultima bolla!' : 'Preso!', { colore: '#ff4d8d', dim: 38 });
      vistaPesce(q);
    }
    if (presi.length) {
      sfx.colpo(0.7);
      sfx.splash();
    } else {
      tentacoli.push({ o: a.o, x: a.x, y: a.y, t: 0 });
      fx.testo(a.x, a.y - 30, 'Mancato!', { colore: '#cfe8ff', dim: 30 });
    }
  }

  // ---------------------------------------------------------------------------
  // Movimento dei pesci

  function spingiFuoriDagliScogli(q) {
    for (const s of scogli) {
      if (s.corsia !== q.corsia) continue;
      const dx = q.x - s.x;
      const dy = q.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = s.r + RP * 0.85;
      if (d < min) {
        q.x = s.x + (dx / d) * min;
        q.y = s.y + (dy / d) * min;
      }
    }
    const c = listaCorsie[q.corsia];
    q.y = clamp(q.y, c.y0 + RP, c.y1 - RP);
    q.x = Math.max(q.x, ARENA.partenza - 100);
  }

  const inGioco = (q) => !q.arrivato && !q.catturato;

  function cattura(q, o) {
    q.catturato = { o, t: 0, x: q.x, y: q.y };
    q.presa = 0;
    q.presaDa = null;
    sfx.colpo(1);
    sfx.fallimento();
    fx.scuoti(8);
    fx.testo(q.x, q.y - 44 * S, 'Catturato! 🐙', { colore: '#ff4d8d', dim: 44 });
    avvisa(q, 'catturato');
    vistaPesce(q);
  }

  function arriva(q) {
    q.arrivato = true;
    q.tArrivo = t;
    q.presa = 0;
    const gia = pesci.filter((x) => x.arrivato).length;
    const c = listaCorsie[q.corsia];
    q.parcheggio = { x: ARENA.traguardo + 45 + (gia % 3) * 34 * S, y: clamp(q.y, c.y0 + RP, c.y1 - RP) };
    sfx.ding();
    sfx.punto(gia);
    fx.particelle(ARENA.traguardo, q.y, { n: 22, colori: ['#ffd23f', '#fff', q.p.colore], vel: 320, grav: 200, vita: 0.8 });
    fx.testo(q.x, q.y - 44 * S, 'Arrivato! 🏁', { colore: '#ffd23f', dim: 40 });
    avvisa(q, 'arrivato');
    vistaPesce(q);
  }

  function aggiornaPesce(q, dt) {
    q.lampo = Math.max(0, q.lampo - dt);
    if (q.catturato) {
      // il tentacolo lo porta nella tana
      const c = q.catturato;
      c.t += dt;
      const k = ease.inOutQuad(Math.min(1, c.t / 1.2));
      q.x = lerp(c.x, c.o.tana + c.o.piega, k);
      q.y = lerp(c.y, TANA_Y - 60, k);
      return;
    }
    if (q.arrivato) {
      q.x += (q.parcheggio.x - q.x) * Math.min(1, dt * 3);
      q.y += (q.parcheggio.y - q.y) * Math.min(1, dt * 3);
      q.dir = 1;
      return;
    }
    if (q.presa > 0) {
      q.presa -= dt;
      if (q.presa <= 0) {
        q.presa = 0;
        q.presaDa = null;
        q.immune = EFFETTI.immune;
      }
    } else q.immune = Math.max(0, q.immune - dt);
    if (q.corallo > 0) q.corallo = Math.max(0, q.corallo - dt);

    let dx = q.jx;
    let dy = q.jy;
    const m = Math.hypot(dx, dy);
    if (m) {
      dx /= m;
      dy /= m;
    }
    const fermo = q.presa > 0 || q.corallo > 0;
    const vel = fermo ? 0 : V;
    const k = Math.min(1, dt * 9);
    q.vx += (dx * vel - q.vx) * k;
    q.vy += (dy * vel - q.vy) * k;
    if (fermo) {
      q.vx = 0;
      q.vy = 0;
    }
    let cx = 0;
    let cy = 0;
    if (!fermo) {
      for (const c of correnti) {
        if (c.corsia === q.corsia && q.x > c.x0 && q.x < c.x1 && q.y > c.y0 && q.y < c.y1) {
          cx += c.vx;
          cy += c.vy;
        }
      }
    }
    q.x += (q.vx + cx) * dt;
    q.y += (q.vy + cy) * dt;
    if (Math.abs(q.vx) > 8) q.dir = q.vx > 0 ? 1 : -1;
    spingiFuoriDagliScogli(q);
    if (q.x >= ARENA.traguardo) return arriva(q);
    // coralli
    if (!fermo) {
      for (const c of coralli) {
        if (!c.attivo || c.corsia !== q.corsia || Math.hypot(c.x - q.x, c.y - q.y) > RP + RC) continue;
        c.attivo = false;
        c.tra = 3;
        q.coralli++;
        q.corallo = EFFETTI.corallo;
        q.vx = 0;
        q.vy = 0;
        sfx.moneta();
        fx.testo(q.x, q.y - 44 * S, '+1 🪸', { colore: '#ff9ecb', dim: 38 });
        fx.particelle(c.x, c.y, { n: 14, colori: ['#ff7aa8', '#ffd1e3', '#ffd23f'], vel: 220, grav: 60, vita: 0.6 });
        avvisa(q, 'corallo', { n: q.coralli });
        vistaPesce(q);
        break;
      }
    }
  }

  function separaPesci() {
    for (let i = 0; i < pesci.length; i++) {
      const a = pesci[i];
      if (!inGioco(a)) continue;
      for (let j = i + 1; j < pesci.length; j++) {
        const b = pesci[j];
        if (!inGioco(b) || b.corsia !== a.corsia) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = RP * 1.6;
        if (d >= min || d < 1e-6) continue;
        const s = (min - d) / 2;
        const af = a.presa > 0 || a.corallo > 0;
        const bf = b.presa > 0 || b.corallo > 0;
        const ka = af ? 0 : bf ? 2 : 1;
        const kb = bf ? 0 : af ? 2 : 1;
        a.x -= (dx / d) * s * ka;
        a.y -= (dy / d) * s * ka;
        b.x += (dx / d) * s * kb;
        b.y += (dy / d) * s * kb;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Fine del round

  function termina() {
    if (finito) return;
    finito = true;
    for (const q of pesci) {
      q.jx = 0;
      q.jy = 0;
    }
    esito = punteggi({ polpi: idPolpi, pesci: pesci.map((q) => ({ id: q.id, arrivato: q.arrivato, catturato: !!q.catturato, coralli: q.coralli })) });
    if (esito.fuga) {
      sfx.fanfara();
      fx.coriandoli(140);
    } else if (esito.schiaccia) {
      sfx.boom();
      fx.scuoti(14);
    } else sfx.rullo(0.8);
    fineTra = 2.6;
    vistaTutti();
  }

  // ---------------------------------------------------------------------------
  // CPU dei pesci: nuota verso il traguardo aggirando scogli, schiva i preavvisi
  // del tentacolo e il mirino, prende coralli secondo livello e carattere.
  // Vede solo la TV: posizioni, preavvisi, mirino e ricarica del Polpo.

  function nuovaIaPesce(q) {
    const cpu = ctx.cpu(q.id);
    return {
      cpu,
      passo: cpu.per(0.32, 0.22, 0.14),
      tDecidi: 0,
      rotta: [1, 0],
      fuga: null, // { dx, dy, fino }
      visti: new Map(), // attacco -> { vede, quando, fatto }
      zig: 1,
      tZig: 0,
      bersaglio: null, // corallo inseguito
      mirato: null, // il mirino del Polpo è addosso: { o, vede, quando }
      coralliValutati: new WeakSet(),
      attenzione: cpu.per(0.22, 0.72, 0.96),
      sbaglia: cpu.per(0.22, 0.03, 0),
      distrazione: cpu.per(0.18, 0.02, 0),
      distratto: 0,
    };
  }

  // Strade verso il traguardo (vedi percorso.js): base e furba (evita controcorrenti).
  const strade = {
    base: creaPercorso(fondale, { raggio: RP }),
    furba: creaPercorso(fondale, { raggio: RP, furbo: true }),
  };

  function minacciaVicina(q, a) {
    return Math.hypot(q.x - a.x, q.y - a.y) < raggioColpo() + RP + 18 * S;
  }

  function sceltaFuga(q, a, strada) {
    let ex = q.x - a.x;
    let ey = q.y - a.y;
    const d = Math.hypot(ex, ey);
    if (d < 6) {
      const L = listaCorsie[q.corsia];
      ex = 0.6;
      ey = q.y < (L.y0 + L.y1) / 2 ? 1 : -1;
    }
    const base = [ex / (d || 1) + 0.5, ey / (d || 1)];
    if (q.ia.cpu.livello < 2) return base;
    // Il Difficile sceglie la direzione libera che allontana di più dal colpo senza sbattere
    let best = base;
    let bestScore = -Infinity;
    for (const [ux, uy] of [[1, 0], [1, 1], [1, -1], [0, 1], [0, -1], [-1, 1], [-1, -1], [-1, 0]]) {
      const m = Math.hypot(ux, uy);
      const nx = q.x + (ux / m) * 52 * S;
      const ny = q.y + (uy / m) * 52 * S;
      if (!strada.dritto(q.x, q.y, nx, ny)) continue;
      const score = Math.hypot(nx - a.x, ny - a.y) + ux * 4 * S;
      if (score > bestScore) {
        bestScore = score;
        best = [ux, uy];
      }
    }
    return best;
  }

  function botPesce(q, dt) {
    if (!inGioco(q) || finito) return;
    const ia = q.ia || (q.ia = nuovaIaPesce(q));
    const { cpu } = ia;
    // preavvisi del tentacolo: ognuno viene notato (o no) dopo il tempo di reazione
    for (const a of attacchi) {
      if (!ia.visti.has(a)) ia.visti.set(a, { vede: cpu.prob(ia.attenzione), quando: t + cpu.reazione(cpu.per(1.15, 1, 0.8)) });
      const v = ia.visti.get(a);
      if (!v.vede || t < v.quando || v.fatto || !minacciaVicina(q, a)) continue;
      v.fatto = true;
      const [fx0, fy0] = sceltaFuga(q, a, strade.base);
      const resta = a.tell - a.t;
      ia.fuga = { dx: fx0, dy: fy0, fino: t + resta + 0.15 };
      ia.tDecidi = t;
      ia.bersaglio = null;
    }
    for (const a of ia.visti.keys()) if (!attacchi.includes(a)) ia.visti.delete(a);

    // mirino del Polpo: chi lo nota vicino fa zig-zag
    const mirino = polpi.find((o) => Math.hypot(o.mx - q.x, o.my - q.y) < cpu.per(110, 145, 220) * S);
    if (!mirino) ia.mirato = null;
    else if (!ia.mirato) {
      ia.mirato = { o: mirino, vede: cpu.prob(cpu.per(0.05, 0.45, 0.96)), quando: t + cpu.reazione(cpu.per(1.2, 1, 0.75)) };
    }

    if (t < ia.distratto) {
      if (q.jx || q.jy) input(q.id, { j: [0, 0] });
      return;
    }
    if (t >= ia.tDecidi) {
      ia.tDecidi = t + ia.passo * cpu.num(0.8, 1.25);
      if (!ia.fuga && cpu.prob(ia.distrazione * ia.passo)) {
        ia.distratto = t + cpu.num(0.4, 1);
        return;
      }
      let d;
      if (ia.fuga && t < ia.fuga.fino) d = [ia.fuga.dx, ia.fuga.dy];
      else {
        ia.fuga = null;
        // coralli: +1 punto, ma fermano 1 secondo
        for (const c of coralli) {
          if (!c.attivo || c.corsia !== q.corsia || ia.coralliValutati.has(c)) continue;
          const dc = Math.hypot(c.x - q.x, c.y - q.y);
          const avanti = c.x > q.x - 50;
          let voglia = 0;
          if (cpu.livello === 0 && dc < 260) voglia = 0.25;
          else if (cpu.livello === 1 && dc < 220 && avanti) voglia = 0.5;
          else if (cpu.livello === 2 && dc < 310 && avanti && q.bolle > 1) {
            const polpiOccupati = polpi.every((o) => o.cd > 0.45 || Math.hypot(o.mx - c.x, o.my - c.y) > 220 * S);
            const tempo = (ARENA.traguardo - q.x) / V + 4 < DURATA - t;
            voglia = tempo && polpiOccupati ? 0.95 : 0;
          }
          if (voglia === 0 && dc > 400) continue;
          ia.coralliValutati.add(c);
          if (cpu.prob(voglia)) ia.bersaglio = c;
        }
        if (ia.bersaglio && !ia.bersaglio.attivo) ia.bersaglio = null;
        if (ia.bersaglio && cpu.livello === 2 && polpi.some((o) => Math.hypot(o.mx - q.x, o.my - q.y) < 180 * S && o.cd < 1.2)) {
          ia.bersaglio = null;
        }
        const strada = cpu.livello === 2 ? strade.furba : strade.base;
        d = strada.direzione(q.x, q.y);
        if (ia.bersaglio) {
          const c = ia.bersaglio;
          if (strada.dritto(q.x, q.y, c.x, c.y)) d = [c.x - q.x, c.y - q.y];
          else ia.bersaglio = null;
        }
        // zig-zag se il mirino è addosso
        if (ia.mirato && ia.mirato.vede && t >= ia.mirato.quando && !ia.bersaglio) {
          if (t >= ia.tZig) {
            const o = ia.mirato.o;
            ia.zig = Math.abs(o.my - q.y) > 10 * S && cpu.prob(0.75) ? Math.sign(q.y - o.my) : -ia.zig;
            ia.tZig = t + cpu.per(0.6, cpu.num(0.4, 0.65), cpu.num(0.25, 0.42));
          }
          const zx = d[0] >= 0 ? 1 : -1;
          if (strade.base.dritto(q.x, q.y, q.x + zx * 28 * S, q.y + ia.zig * 28 * S)) d = [zx, ia.zig];
        }
        if (cpu.prob(ia.sbaglia)) d = [cpu.num(-1, 1), cpu.num(-1, 1)];
      }
      ia.rotta = dir8(d[0], d[1], 0.01);
    }
    const [ux, uy] = ia.rotta;
    if (ux !== q.jx || uy !== q.jy) input(q.id, { j: [ux, uy] });
  }

  // ---------------------------------------------------------------------------
  // CPU del Polpo: muove il mirino come un dito e lancia il Tentacolo appena
  // pronto, mirando davanti ai pesci in base al livello.

  function nuovaIaPolpo(o) {
    const cpu = ctx.cpu(o.id);
    return {
      cpu,
      passo: cpu.per(0.55, 0.42, 0.28),
      tDecidi: cpu.pensa(0.7, 1.3),
      piano: null, // { q, anticipo, ex, ey, scade, pronto }
      visti: new Map(), // id -> { x, y, t, vx, vy }
      occhio: cpu.per(22, 12, 6),
      anticipo: cpu.per(0.12, 0.45, 0.85),
      mira: cpu.per(40, 30, 16),
      vel: cpu.per(900, 1140, 1650),
      tolleranza: cpu.per(48, 34, 20),
      preMira: cpu.per(0.15, 0.52, 1.05),
      tInvio: 0,
      tUltimo: 0,
    };
  }

  function osserva(ia) {
    const { cpu } = ia;
    for (const q of pesci) {
      if (!inGioco(q)) {
        ia.visti.delete(q.id);
        continue;
      }
      const x = q.x + cpu.errore(ia.occhio);
      const y = q.y + cpu.errore(ia.occhio);
      const v = ia.visti.get(q.id);
      if (v && t - v.t > 0.05) {
        const k = Math.min(1, (t - v.t) / 0.4);
        v.vx = lerp(v.vx, (x - v.x) / (t - v.t), k);
        v.vy = lerp(v.vy, (y - v.y) / (t - v.t), k);
        v.x = x;
        v.y = y;
        v.t = t;
      } else if (!v) ia.visti.set(q.id, { x, y, t, vx: 0, vy: 0 });
    }
  }

  function progresso(q) {
    return (q.x - ARENA.partenza) / LUNGHEZZA;
  }

  function valore(o, ia, x) {
    const { cpu } = ia;
    const stima = (ARENA.traguardo - x.x) / V + cpu.errore(cpu.per(0, 5, 1.5));
    const margine = DURATA - t - stima;
    if (margine < -3) return -Infinity;
    const dist = Math.hypot(x.x - o.mx, x.y - o.my) / 1000;
    let v =
      1 / (1 + Math.max(0, margine) / 6) +
      progresso(x) * cpu.per(0, 0.25, 0.2) -
      dist * cpu.per(0.4, 0.35, 0.25) +
      cpu.num(0, 0.15);
    if (x.corallo > 0) v += cpu.per(0.1, 0.45, 0.85);
    v += (cfg.bolle - x.bolle) * cpu.per(0, 0.25, 0.65);
    return v;
  }

  function pianifica(o, ia) {
    const { cpu } = ia;
    const vivi = pesci.filter((q) => inGioco(q) && ia.visti.has(q.id));
    if (!vivi.length) return null;
    const afferrabili = vivi.filter((x) => x.immune <= 0 && x.presa <= 0);
    if (!afferrabili.length) return null;
    let q = null;
    if (cpu.livello === 0) {
      const vicino = afferrabili.filter((x) => Math.hypot(x.x - o.mx, x.y - o.my) < 480);
      q = vicino.length ? cpu.scegli(vicino) : cpu.scegli(afferrabili);
    } else {
      let best = -Infinity;
      for (const x of afferrabili) {
        const v = valore(o, ia, x);
        if (v > best) {
          best = v;
          q = x;
        }
      }
    }
    if (!q) return null;
    return { q, anticipo: q.corallo > 0 ? 0 : ia.anticipo };
  }

  function puntoDelPiano(ia) {
    const pl = ia.piano;
    const v = ia.visti.get(pl.q.id);
    if (!v) return null;
    const lead = pl.anticipo * (TENTACOLO.tell + 0.15);
    return [v.x + v.vx * lead + pl.ex, v.y + v.vy * lead + pl.ey];
  }

  function botPolpo(o, dt) {
    if (finito) return;
    const ia = o.ia || (o.ia = nuovaIaPolpo(o));
    const { cpu } = ia;
    osserva(ia);
    if (o.cd > ia.preMira) return;
    if (ia.piano && (t > ia.piano.scade || !inGioco(ia.piano.q) || !ia.visti.has(ia.piano.q.id))) ia.piano = null;
    if (!ia.piano && t >= ia.tDecidi) {
      ia.tDecidi = t + ia.passo * cpu.num(0.8, 1.3);
      const pl = pianifica(o, ia);
      if (pl) {
        pl.scade = t + 2.2;
        pl.ex = cpu.errore(ia.mira * S);
        pl.ey = cpu.errore(ia.mira * S);
        ia.piano = pl;
      }
    }
    const pl = ia.piano;
    if (!pl) return;
    const punto = puntoDelPiano(ia);
    if (!punto) return (ia.piano = null);
    const dx = punto[0] - o.mx;
    const dy = punto[1] - o.my;
    const d = Math.hypot(dx, dy);
    if (d > 1 && t >= ia.tInvio) {
      const passo = Math.min(d, ia.vel * Math.max(dt, t - ia.tUltimo));
      ia.tUltimo = t;
      ia.tInvio = t + 0.04;
      input(o.id, { m: suMappa(o.mx + (dx / d) * passo, o.my + (dy / d) * passo) });
    }
    if (d < ia.tolleranza * S && o.cd <= 0) {
      if (pl.pronto == null) pl.pronto = t + cpu.reazione(0.36);
      if (t >= pl.pronto) {
        input(o.id, { t: 1 });
        ia.piano = null;
        ia.tDecidi = t + ia.passo * cpu.num(0.4, 0.8);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Input (telefoni e CPU passano di qui)

  function input(id, d) {
    const g = perId.get(id);
    if (!g || !d || finito) return;
    if (isPolpo(id)) {
      if (Array.isArray(d.m)) {
        const u = Number(d.m[0]);
        const v = Number(d.m[1]);
        if (isFinite(u) && isFinite(v)) [g.mx, g.my] = daMappa(u, v);
      }
      if (d.t || d.p === 'tentacolo') {
        let x;
        let y;
        if (Array.isArray(d.a) && isFinite(Number(d.a[0])) && isFinite(Number(d.a[1]))) {
          [x, y] = daMappa(Number(d.a[0]), Number(d.a[1]));
          g.mx = x;
          g.my = y;
        }
        lancia(g, x, y);
      }
      return;
    }
    if (Array.isArray(d.j)) {
      const x = Number(d.j[0]);
      const y = Number(d.j[1]);
      if (isFinite(x) && isFinite(y)) [g.jx, g.jy] = dir8(x, y);
    }
  }

  // ---------------------------------------------------------------------------
  // Disegno

  function tentacolo(g, o, x, y, k, colore, spesso = 16) {
    const x0 = o.tana + o.piega;
    const y0 = TANA_Y - 50;
    const cx = lerp(x0, x, 0.5) + Math.sin(t * 3 + o.idx) * 40;
    const cy = lerp(y0, y, 0.2) + 60;
    const n = 18;
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (let i = 0; i <= n * k; i++) {
        const s = i / n;
        const px = (1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * cx + s * s * x;
        const py = (1 - s) * (1 - s) * y0 + 2 * (1 - s) * s * cy + s * s * y;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokeStyle = pass ? colore : 'rgba(20,10,45,0.8)';
      g.lineWidth = pass ? spesso * S : (spesso + 6) * S;
      g.stroke();
    }
  }

  function anello(g, x, y, r, colore, k) {
    g.save();
    g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 18);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = colore;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 5;
    g.setLineDash([14, 10]);
    g.strokeStyle = '#fff';
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k);
    g.lineWidth = 8;
    g.strokeStyle = '#ff4d6d';
    g.stroke();
    g.restore();
  }

  function disegnaSfondo(g) {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#2a8fd6');
    grd.addColorStop(0.55, '#135a9e');
    grd.addColorStop(1, '#0a2e5c');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // raggi di luce
    g.save();
    g.globalAlpha = 0.07;
    g.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 380 + t * 12) % (W + 400)) - 200;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 140, 0);
      g.lineTo(x - 60, H);
      g.lineTo(x - 260, H);
      g.fill();
    }
    g.restore();
    // bolle
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (const b of bolle) {
      g.beginPath();
      g.arc(b.x + Math.sin(t * 2 + b.y * 0.01) * 6, b.y, b.r, 0, TAU);
      g.fill();
    }
    // sabbia e alghe
    g.fillStyle = '#d9b77a';
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) g.lineTo(x, 862 + Math.sin(x * 0.012) * 10);
    g.lineTo(W, H);
    g.fill();
    g.fillStyle = '#c9a466';
    for (let x = 30; x < W; x += 97) {
      g.beginPath();
      g.ellipse(x, 900 + (x % 5) * 20, 22, 7, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#2f9e5b';
    g.lineWidth = 9;
    g.lineCap = 'round';
    for (let x = 60; x < W; x += 230) {
      g.beginPath();
      g.moveTo(x, 870);
      for (let k = 1; k <= 6; k++) g.lineTo(x + Math.sin(t * 1.5 + k + x) * 12, 870 - k * 22);
      g.stroke();
    }
  }

  function disegnaCampo(g) {
    // partenza e traguardo
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, ARENA.y0, ARENA.partenza, ARENA.y1 - ARENA.y0);
    g.save();
    g.setLineDash([18, 12]);
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.moveTo(ARENA.partenza, ARENA.y0);
    g.lineTo(ARENA.partenza, ARENA.y1);
    g.stroke();
    g.restore();
    for (let y = ARENA.y0, i = 0; y < ARENA.y1; y += 24, i++) {
      g.fillStyle = i % 2 ? '#1b1030' : '#fff';
      g.fillRect(ARENA.traguardo - 6, y, 12, 24);
    }
    g.fillStyle = 'rgba(255,210,63,0.12)';
    g.fillRect(ARENA.traguardo + 6, ARENA.y0, W - ARENA.traguardo, ARENA.y1 - ARENA.y0);
    ctx.testo(g, '🏁', ARENA.traguardo + 75, ARENA.y1 - 26, { dim: 44, bordo: 0 });
    // muri tra le corsie
    for (let i = 1; i < listaCorsie.length; i++) {
      const y0 = listaCorsie[i - 1].y1;
      const y1 = listaCorsie[i].y0;
      g.fillStyle = ROCCIA;
      g.beginPath();
      g.roundRect(ARENA.partenza - 120, y0, LUNGHEZZA + 240, y1 - y0, 12);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)';
      for (let x = ARENA.partenza - 100; x < ARENA.traguardo + 100; x += 60) g.fillRect(x, y0 + 4, 30, 4);
    }
    // correnti
    for (const c of correnti) {
      g.fillStyle = c.vx < 0 ? 'rgba(255,120,120,0.10)' : 'rgba(160,230,255,0.12)';
      g.fillRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
      g.strokeStyle = c.vx < 0 ? 'rgba(255,190,190,0.5)' : 'rgba(220,245,255,0.55)';
      g.lineWidth = 3;
      const vx = Math.sign(c.vx);
      const vy = Math.sign(c.vy);
      for (let i = 0; i < 7; i++) {
        const fase = (t * 0.6 + i / 7) % 1;
        const x = c.vx ? c.x1 - fase * (c.x1 - c.x0) : c.x0 + ((i + 0.5) / 7) * (c.x1 - c.x0);
        const y = c.vy ? (c.vy > 0 ? c.y0 + fase * (c.y1 - c.y0) : c.y1 - fase * (c.y1 - c.y0)) : c.y0 + ((i + 0.5) / 7) * (c.y1 - c.y0);
        g.beginPath();
        g.moveTo(x - vx * 22, y - vy * 22);
        g.lineTo(x + vx * 22, y + vy * 22);
        g.lineTo(x + vx * 10 - vy * 8, y + vy * 10 + vx * 8);
        g.stroke();
      }
    }
    // scogli
    for (const s of scogli) {
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath();
      g.ellipse(s.x + 8, s.y + s.r * 0.75, s.r, s.r * 0.35, 0, 0, TAU);
      g.fill();
      g.fillStyle = ROCCIA;
      g.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * TAU;
        const rr = s.r * (0.9 + 0.1 * Math.sin(i * 2.3 + s.x));
        if (i === 0) g.moveTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr);
        else g.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr);
      }
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#2e2440';
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.ellipse(s.x - s.r * 0.3, s.y - s.r * 0.35, s.r * 0.35, s.r * 0.2, -0.4, 0, TAU);
      g.fill();
    }
  }

  function disegnaCorallo(g, c) {
    const k = 1 + Math.sin(t * 4 + c.x) * 0.06;
    g.save();
    g.translate(c.x, c.y + RC * 0.8);
    g.scale(S * k, S * k);
    g.strokeStyle = '#ff7aa8';
    g.lineCap = 'round';
    g.lineWidth = 7;
    const rami = [[0, -34], [-14, -26], [14, -28], [-22, -12], [22, -14]];
    for (const [x, y] of rami) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(x * 0.3, y * 0.6, x, y);
      g.stroke();
    }
    g.fillStyle = '#ffd1e3';
    for (const [x, y] of rami) {
      g.beginPath();
      g.arc(x, y, 5, 0, TAU);
      g.fill();
    }
    g.restore();
    g.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(t * 6 + c.y)})`;
    g.beginPath();
    g.arc(c.x + 16 * S, c.y - 18 * S, 3, 0, TAU);
    g.fill();
  }

  function disegnaPesce(g, q) {
    if (q.catturato && q.catturato.t > 1.3) return;
    const bob = Math.sin(t * 5 + q.x * 0.01) * 3;
    const x = q.x;
    const y = q.y + bob;
    const r = RP;
    const d = q.dir;
    if (q.immune > 0 || q.corallo > 0) {
      g.beginPath();
      g.arc(x, y, r * 1.45, 0, TAU);
      g.fillStyle = q.corallo > 0 ? 'rgba(255,122,168,0.35)' : `rgba(255,255,255,${0.2 + 0.15 * Math.sin(t * 20)})`;
      g.fill();
    }
    g.save();
    g.translate(x, y);
    // coda
    g.fillStyle = shade(q.p.colore, -0.25);
    g.beginPath();
    const sv = Math.sin(t * 12) * 0.25;
    g.moveTo(-d * r * 0.8, 0);
    g.lineTo(-d * r * 1.55, -r * (0.6 + sv));
    g.lineTo(-d * r * 1.55, r * (0.6 - sv));
    g.closePath();
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#1b1030';
    g.stroke();
    // corpo
    g.beginPath();
    g.ellipse(0, 0, r * 1.05, r * 0.85, 0, 0, TAU);
    g.fillStyle = q.p.colore;
    g.fill();
    g.stroke();
    // pinna
    g.fillStyle = shade(q.p.colore, -0.15);
    g.beginPath();
    g.moveTo(-d * r * 0.2, -r * 0.75);
    g.lineTo(-d * r * 0.65, -r * 1.2);
    g.lineTo(d * r * 0.25, -r * 0.8);
    g.fill();
    g.restore();
    // la faccia del giocatore davanti
    ctx.testa(g, q.p.av, x + d * r * 0.25, y + r * 0.05, r * 0.66, { t, look: [d, 0] });
    if (q.lampo > 0) {
      g.fillStyle = `rgba(255,255,255,${q.lampo * 2})`;
      g.beginPath();
      g.arc(x, y, r * 1.1, 0, TAU);
      g.fill();
    }
    if (q.presa > 0) {
      g.strokeStyle = shade(q.presaDa ? q.presaDa.p.colore : '#8b5cf6', -0.1);
      g.lineWidth = 7 * S;
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        g.ellipse(x, y + (i - 0.5) * r * 0.6, r * 1.15, r * 0.35, 0.2, 0, TAU);
        g.stroke();
      }
    }
    const pilota = !q.p.bot && !ctx.connesso(q.id);
    ctx.etichetta(g, `${pilota ? '🤖 ' : ''}${q.p.nome}${q.coralli ? ` 🪸${q.coralli}` : ''}`, x, y - r * 1.75, q.p.colore, { dim: Math.round(15 * Math.max(0.85, S)), maxW: 150 });
    // bolle: quante prese di tentacolo può ancora subire
    if (!q.arrivato && !q.catturato) {
      for (let i = 0; i < cfg.bolle; i++) {
        const bx = x + (i - (cfg.bolle - 1) / 2) * 15 * Math.max(0.8, S);
        const by = y - r * 1.15;
        g.beginPath();
        g.arc(bx, by, 5.5 * Math.max(0.8, S), 0, TAU);
        g.fillStyle = i < q.bolle ? 'rgba(210,240,255,0.95)' : 'rgba(20,10,45,0.35)';
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = i < q.bolle ? '#3ec6ff' : 'rgba(255,255,255,0.35)';
        g.stroke();
      }
    }
  }

  function disegnaPolpo(g, o) {
    const tx = clamp((o.mx - o.tana) / 700, -1, 1);
    o.piega = lerp(o.piega, tx * 60, 0.08);
    const x = o.tana + o.piega;
    const y = TANA_Y;
    const col = o.p.colore;
    // tentacoli che ondeggiano
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 0.9 + Math.PI;
      const bx = x + Math.cos(a) * 60;
      const by = y + 40;
      g.strokeStyle = shade(col, -0.35);
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + Math.cos(a) * 60 + Math.sin(t * 3 + i) * 20, by + 40, bx + Math.cos(a) * 110 + Math.sin(t * 2 + i) * 25, by + 70);
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = 14;
      g.stroke();
    }
    // mantello (il "cappuccio" del polpo) e la faccia del giocatore
    g.fillStyle = col;
    g.strokeStyle = '#1b1030';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x, y - 40, 86, 96, tx * 0.15, Math.PI, 0);
    g.lineTo(x + 86, y + 20);
    g.quadraticCurveTo(x, y + 60, x - 86, y + 20);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = shade(col, 0.35);
    for (const [dx, dy, r] of [[-40, -90, 12], [30, -105, 9], [55, -60, 11], [-60, -45, 8]]) {
      g.beginPath();
      g.arc(x + dx, y + dy, r, 0, TAU);
      g.fill();
    }
    const ly = clamp((o.my - (y - 20)) / 400, -1, 1);
    ctx.testa(g, o.p.av, x, y - 10, 52, { t, look: [tx, ly] });
    const pilota = !o.p.bot && !ctx.connesso(o.id);
    ctx.etichetta(g, `${pilota ? '🤖 ' : '🐙 '}${o.p.nome}`, x, y + 58, col, { dim: 20, maxW: 220 });
    // barra di ricarica del Tentacolo
    const w = 148;
    const x0 = x - w / 2;
    const carica = 1 - clamp(o.cd / TENTACOLO.cd, 0, 1);
    g.beginPath();
    g.roundRect(x0, y + 84, w, 16, 8);
    g.fillStyle = 'rgba(20,10,45,0.6)';
    g.fill();
    if (carica > 0.02) {
      g.beginPath();
      g.roundRect(x0, y + 84, w * carica, 16, 8);
      g.fillStyle = o.cd <= 0 ? '#ffd23f' : 'rgba(255,210,63,0.55)';
      g.fill();
    }
    g.beginPath();
    g.roundRect(x0, y + 84, w, 16, 8);
    g.lineWidth = 2;
    g.strokeStyle = '#1b1030';
    g.stroke();
  }

  function disegnaMirino(g, o) {
    const x = o.mx;
    const y = o.my;
    const col = o.p.colore;
    g.save();
    g.globalAlpha = o.cd > 0 ? 0.5 : 1;
    // linea dello sguardo dal Polpo al mirino
    g.setLineDash([6, 12]);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(o.tana + o.piega, TANA_Y - 70);
    g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
    const r = 34 * S + Math.sin(t * 6) * 3;
    g.lineWidth = 5;
    g.strokeStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + t;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
      g.lineTo(x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12));
      g.stroke();
    }
    g.restore();
  }

  function disegnaAttacco(g, a) {
    const k = clamp(a.t / a.tell, 0, 1);
    const R = raggioColpo();
    const col = a.o.p.colore;
    anello(g, a.x, a.y, R, 'rgba(20,10,45,0.35)', k);
    tentacolo(g, a.o, a.x, a.y, k, shade(col, -0.1));
    ctx.testo(g, TENTACOLO.emoji, a.x, a.y, { dim: 34, bordo: 0 });
  }

  function disegnaFine(g) {
    // il cartello resta finché il gioco non passa la mano alla scritta "FINE!"
    if (!esito || fineTra <= 0) return;
    const titolo = esito.fuga ? 'FUGA PERFETTA! 🐟✨' : esito.schiaccia ? 'SCHIACCIAMENTO! 🐙💥' : `🏁 Arrivati ${esito.arrivati} su ${pesci.length}`;
    ctx.pannello(g, W / 2 - 520, 380, 1040, 180, { colore: 'rgba(25,12,60,0.88)', r: 40 });
    ctx.testo(g, titolo, W / 2, 440, { dim: 70, colore: esito.fuga ? '#4cd97b' : esito.schiaccia ? '#ff4d8d' : '#ffd23f' });
    const presi = pesci.filter((q) => q.catturato).length;
    ctx.testo(g, `🐙 ${esito.fermati} ${esito.fermati === 1 ? 'pesce fermato' : 'pesci fermati'}${presi ? ` (${presi} ${presi === 1 ? 'catturato' : 'catturati'})` : ''}`, W / 2, 515, { dim: 38 });
  }

  // ---------------------------------------------------------------------------

  return {
    aggiorna(dt) {
      t += dt;
      for (const b of bolle) {
        b.y -= b.v * dt;
        if (b.y < -10) {
          b.y = H + 10;
          b.x = Math.random() * W;
        }
      }
      for (const q of tentacoli) q.t += dt;
      while (tentacoli.length && tentacoli[0].t > 0.35) tentacoli.shift();
      if (finito) {
        for (const q of pesci) if (!inGioco(q)) aggiornaPesce(q, dt);
        if (fineTra > 0) {
          fineTra -= dt;
          if (fineTra <= 0) ctx.fine({ punteggi: esito.punti, alto: true, dettagli: esito.dettagli });
        }
        return;
      }
      // pilota automatico per chi ha il telefono spento
      for (const g of [...pesci, ...polpi]) {
        if (g.p.bot || ctx.connesso(g.id)) continue;
        if (isPolpo(g.id)) botPolpo(g, dt);
        else botPesce(g, dt);
      }
      for (const o of polpi) {
        o.cd = Math.max(0, o.cd - dt);
        o.braccio = Math.max(0, o.braccio - dt);
      }
      // preavvisi
      for (let i = attacchi.length - 1; i >= 0; i--) {
        const a = attacchi[i];
        a.t += dt;
        if (a.t >= a.tell) {
          attacchi.splice(i, 1);
          risolvi(a);
        }
      }
      for (const q of pesci) aggiornaPesce(q, dt);
      separaPesci();
      for (const c of coralli) {
        if (c.attivo) continue;
        c.tra -= dt;
        if (c.tra <= 0) piazzaCorallo(c);
      }
      if (Math.floor(t / 5) !== Math.floor((t - dt) / 5)) vistaTutti();
      if (t >= DURATA || !pesci.some(inGioco)) termina();
    },

    disegna(g) {
      disegnaSfondo(g);
      disegnaCampo(g);
      for (const c of coralli) if (c.attivo) disegnaCorallo(g, c);
      for (const q of pesci) if (q.presa > 0 && q.presaDa) tentacolo(g, q.presaDa, q.x, q.y, 1, shade(q.presaDa.p.colore, -0.1));
      for (const q of pesci) if (q.catturato && q.catturato.t < 1.3) tentacolo(g, q.catturato.o, q.x, q.y, 1, shade(q.catturato.o.p.colore, -0.1), 20);
      for (const r of tentacoli) tentacolo(g, r.o, r.x, r.y, 1 - r.t / 0.35, shade(r.o.p.colore, -0.1));
      for (const o of polpi) disegnaPolpo(g, o);
      for (const a of attacchi) disegnaAttacco(g, a);
      for (const q of [...pesci].sort((a, b) => a.y - b.y)) disegnaPesce(g, q);
      if (!finito) for (const o of polpi) disegnaMirino(g, o);
      // HUD
      if (!finito) ctx.barraTempo(g, DURATA - t, DURATA, { w: 760, x: W / 2 - 380, y: 30 });
      const arrivati = pesci.filter((q) => q.arrivato).length;
      const presi = pesci.filter((q) => q.catturato).length;
      ctx.pannello(g, 30, 20, 470, 72, { r: 36 });
      ctx.testo(g, `🏁 ${arrivati}/${pesci.length}   🐙 Catturati ${presi}`, 265, 56, { dim: 32 });
      disegnaFine(g);
    },

    input,

    bot(id, dt) {
      const g = perId.get(id);
      if (!g) return;
      if (isPolpo(id)) botPolpo(g, dt);
      else botPesce(g, dt);
    },

    rientrato(id) {
      const g = perId.get(id);
      if (!g) return;
      if (isPolpo(id)) vistaPolpo(g);
      else vistaPesce(g);
    },

    // Quello che chiunque vede sullo schermo grande (lo usano le persone simulate del banco).
    tv() {
      return {
        t,
        V,
        scala: S,
        raggio: RP,
        bolle: cfg.bolle,
        durata: DURATA,
        fondale,
        pesci: pesci.map((q) => ({
          id: q.id,
          x: q.x,
          y: q.y,
          corsia: q.corsia,
          inGioco: inGioco(q),
          bolle: q.bolle,
          presa: q.presa > 0,
          immune: q.immune > 0,
          corallo: q.corallo > 0,
        })),
        polpi: polpi.map((o) => ({ id: o.id, mx: o.mx, my: o.my, cd: o.cd, cdMax: TENTACOLO.cd })),
        attacchi: attacchi.map((a) => ({ x: a.x, y: a.y, resta: a.tell - a.t, raggio: raggioColpo() })),
        coralli: coralli.filter((c) => c.attivo).map((c) => ({ x: c.x, y: c.y, corsia: c.corsia })),
      };
    },
  };
}
