# Prompt per AI — Nuovo Minigioco 12: 🧱 Che Sagoma! (`sagoma`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🧱 Che Sagoma!** (`id: 'sagoma'`), per 3–16 giocatori, con un **controller fantasioso: sul telefono sei una marionetta** con il tuo personaggio. Trascini mani e piedi (anche due o più insieme, è multi-touch) per metterti in posa, mentre sulla TV si avvicina un muro con un **buco a forma di posa**: quando arriva devi starci dentro, altrimenti… SPLAT! Dieci muri in circa `80 secondi`, nessuna eliminazione.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/pompieri/phone.js` e `public/games/pompieri/disegno.js`: due manici trascinati insieme con `pointerId` diversi, `api.widgets.canvasPieno`, `cattura` da `../../phone/widgets.js`, e soprattutto un **file di disegno condiviso tra TV e telefono**;
   - `public/games/twister/phone.js` (più dita insieme, `Map` da `pointerId` a posizione);
   - `public/games/alveare/host.js` (struttura di `host.js` e CPU a **una sola difficoltà**);
   - `public/shared/avatar.js` (palette `PELLE`, `VESTITI`, `PANTALONI`, `SCARPE` e funzione `disegnaTesta`);
   - `test/pompieri.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-sagoma`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi, commit) è **in italiano**, **senza dipendenze npm** e **senza mai usare `window`** in `regole.js`, `disegno.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/sagoma/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'sagoma',
  nome: 'Che Sagoma!',
  emoji: '🧱',
  colore: '#be123c',
  descrizione: 'Sei una marionetta: mettiti in posa col telefono e passa nel buco del muro!',
  comeSiGioca: [
    'Sul telefono trascina mani e piedi della tua marionetta, anche due alla volta: restano dove li lasci',
    'Sulla TV arriva un muro con un buco a forma di posa: quando ti raggiunge devi starci dentro!',
    'Più sei preciso più punti fai. Occhio ai muri fantasma, a testa in giù e al Muro d’Oro finale che vale doppio!',
  ],
  controllo: 'marionetta',
  crea,
};
```

In `public/games/index.js` aggiungi `'sagoma'` a `ELENCO` e registra in `CONTROLLI`:
```js
marionetta: { emoji: '🧵', nome: 'Marionetta' },
```

### Perché questo minigioco colma uno spazio unico del catalogo
- Abbiamo già il multi-touch da **tenere fermo** (`twister`), quello da **seguire** (`pollici`) e il telo a due pollici (`pompieri`). **Nessun gioco usa le dita per dare una posa a un corpo**: qui il telefono diventa la croce di legno di un burattinaio.
- **Si capisce in due secondi** e fa ridere da solo: sedici amici che diventano insieme una rana, una teiera o un fenicottero.
- **Occhi che rimbalzano tra TV e telefono**: il buco si vede **solo sulla TV**, il telefono mostra solo la tua marionetta. Nessun suggerimento sul telefono.
- **Nessuno resta fuori**: chi si schianta prende meno punti e riparte dal muro dopo.
- **Il finale tiene tutti svegli**: l'ultimo muro è d'oro, vale doppio e **cambia forma mentre arriva**.

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/sagoma/regole.js`

La marionetta vive in "unità corpo" (u): **bacino in `(0, 0)`, y verso il basso**. Una posa è un array di 8 numeri `[mano sinistra x, y, mano destra x, y, piede sinistro x, y, piede destro x, y]`, dove sinistra e destra sono quelle **che si vedono sullo schermo**. Gomiti e ginocchia li calcola il programma.

**Questo pezzo è già stato provato (tutte le 24 pose sono raggiungibili e si distinguono bene come sagome): copialo così com'è.**

```js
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
```

**I sei tipi di muro**
- `normale`: il buco si vede fino all'impatto.
- `fantasma` 👻: dopo `copre` secondi un sipario copre il buco. Bisogna ricordarselo.
- `capovolto` 🙃: sulla TV il buco **e tutte le marionette** sono appesi a testa in giù (ruotati di `180°`). **Sul telefono non cambia niente**: è la testa a doversi capovolgere. Nelle regole la posa resta quella diritta, cambia solo il disegno sulla TV.
- `cambio` 🔀: dopo `cambia` secondi il buco diventa `dopo`. Conta l'ultimo.
- `lampo` ⚡: posa facile ma solo `4 s`.
- `oro` 👑: l'ultimo, cambia forma a metà strada e i punti si moltiplicano per `valore`.

**Punteggio finale**: `punteggi[id] = somma dei punti + qualitaMedia * 0.01` (la qualità media, tra 0 e 1, decide i pari merito). Dettaglio: `"84 pt · 3 perfetti"`.

**Valori di riferimento** (simulati): con un errore tipico di `7` u per asse (una persona attenta ma di fretta) un muro vale in media `8` punti, con circa il `5%` di perfetti e il `6%` di SPLAT; con `9` u (molto di fretta) circa `6` punti e il `30%` di SPLAT; chi non tocca mai il telefono prende poco più di `1` punto a muro.

---

## 3. Disegno Condiviso — `public/games/sagoma/disegno.js`

Un solo file per TV e telefono, coordinate già in pixel. Importa le palette e `disegnaTesta` da `../../shared/avatar.js` e `scheletro`, `TESTA` da `./regole.js`.

- **`marionetta(g, av, p, x, y, s, { t, espr, giu, fili })`**: disegna la marionetta col bacino in `(x, y)`, `s` pixel per unità; con `giu` ruota tutto di `180°`. Ordine: fili (sottili, dalle punte e dalla testa verso l'alto), gambe, busto, braccia, mani e scarpe, testa.
  - Gli arti sono linee a gomito `radice → piega → punta` con `lineCap` e `lineJoin` tondi: braccia larghe `9` u, gambe `11` u, sempre con un contorno `#1b1030` più largo di `3` u sotto.
  - Il busto va da `(0, -26)` a `(0, -4)`, largo `20` u. Colori del personaggio: `VESTITI[av.coloreMaglia]` per busto e braccia, `PANTALONI[av.colorePantaloni]` per le gambe, `PELLE[av.pelle]` per le mani, `SCARPE[av.scarpe]` per i piedi. Aggiungi dei bottoncini tondi su gomiti e ginocchia: sembra legno snodato.
  - Testa: `disegnaTesta(g, av, x + TESTA.x * s, y + TESTA.y * s, TESTA.r * s, { t, espr })`.
- **`impronta(g, p, x, y, s, extra, colore, giu)`**: la stessa figura tutta di un colore solo e ingrossata di `extra` unità per lato. Serve per il buco nel muro (`extra = 4`, scuro) e per il suo bordo luminoso (`extra = 6`, disegnato prima).

---

## 4. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/sagoma/host.js`

1. **Teatrino delle marionette**: sipari rossi ai lati, assi di legno, fondale dipinto. In alto `ctx.barraTempo` con il tempo del muro in arrivo e `Muro 4/10`.
2. **Il muro** (zona centrale, `y` da `95` a `695`): mattoni disegnati a mano, `760×590` px a grandezza piena, centrato in `(960, 395)`. Si avvicina ingrandendosi da `0.5` a `1` con un'accelerata finale (`k = 0.5 + 0.5 * u * u`). Il buco è disegnato con `impronta` a `s = 5 * k` px per unità, bacino a `14.5` u sotto il centro del muro. Sopra, il **nome della posa** in grande (`IL FENICOTTERO!`) e l'emoji del tipo di muro con una riga che lo spiega (`👻 Muro fantasma: ricordatelo!`). Il muro d'oro è dorato e luccica.
3. **I giocatori** (zona bassa): `ctx.griglia(n, 40, 712, 1840, 356, { rapporto: 0.95, spazio: 10 })`. In ogni riquadro la marionetta **dal vivo**, con `s = Math.min(w / 108, h / 132)`, e il nome con `ctx.etichetta`. In 16 escono due file da 8 con marionette alte circa `140` px: si leggono.
   - Prima dell'impatto **non** disegnare nei riquadri nessun aiuto col contorno del buco: ognuno deve confrontare a occhio la sua marionetta col muro grande.
4. **Impatto**: arrivato a zero aspetta altri `0.12 s` (così entrano gli ultimi pacchetti dai telefoni), poi valuta tutti e lancia una **cascata**: un muretto scende su ogni riquadro, da sinistra a destra, a `0.05 s` l'uno dall'altro (con `ctx.dopo`). Solo ora nel riquadro compare il buco dietro la marionetta, con un cerchio rosso sugli arti oltre `E_BUONO`.

| Esito | Cosa si vede e si sente (nomi reali) |
|---|---|
| `perfetto` | luce dorata, `ctx.sfx.ding()`, `ctx.fx.particelle(x, y, { forma: 'stella', colori: ['#ffd23f', '#fff'], n: 18 })`, `ctx.fx.testo(x, y, 'PERFETTO! +12', { colore: '#ffd23f' })` |
| `passa` | `ctx.sfx.pop()`, `+8` verde, espressione `felice` |
| `striscio` | `ctx.sfx.colpo(0.5)`, `+5` giallo e `Ahi!`, espressione `sorpreso` |
| `splat` | `ctx.sfx.colpo(1)`, `ctx.fx.scuoti(5)`, la marionetta si appiattisce sul muro (`g.scale(1.15, 0.35)`) e scivola giù, espressione `stordito`, `SPLAT!` rosso |

5. **Fasi** (tutte misurate sommando `dt`): muro in arrivo (`dur`) → impatto → scenetta (`T_ESITO = 1.7 s`) → muro dopo. Al momento di `cambia`: `ctx.sfx.zap()`, `ctx.fx.lampo('#fff', 0.15)` e scritta `CAMBIO!`. All'inizio del Muro d'Oro: `ctx.sfx.segnale()` e banner `👑 MURO D'ORO! VALE DOPPIO!`. Nell'ultimo secondo e mezzo di ogni muro `ctx.sfx.tic()` sempre più fitto.
6. **Classifica**: punti sotto ogni nome fino all'ottavo muro, poi `🤫` fino alla fine.
7. Dopo il decimo muro chiama una sola volta `ctx.fine({ punteggi, dettagli })`. Durata totale circa `80 s`.

---

## 5. Ergonomia Touch e Feedback iOS — `public/games/sagoma/phone.js`

Telefono in verticale, tutto lo schermo è il palcoscenico (prefisso CSS `sag-`):
- In alto una riga sottile: `Muro 4/10` e il tipo (`🙃 A testa in giù!`). **Mai** il nome o la forma del buco: si guarda la TV.
- Sotto, `api.widgets.canvasPieno(zona, ridisegna)` con la marionetta al centro: scala `s = Math.min(w / 112, h / 126)` (circa `3.2` px per unità su un iPhone), bacino a `(w / 2, h / 2 + 14.5 * s)`.
- **Quattro maniglie**: cerchi di raggio `max(26, 8 * s)` px su mani (gialle) e piedi (azzurri), con un filo che sale verso l'alto. Quella presa si ingrandisce e si illumina.
- **Trascinamento relativo**: al `pointerdown` prendi la maniglia **libera più vicina entro `70` px**; da lì la maniglia si sposta di quanto si sposta il dito, senza saltare sotto il polpastrello (così la mano non copre quello che fai). Passa sempre da `limita(k, x, y)`. Tieni una `Map` `pointerId → { k, dx, dy }`: devono funzionare almeno 4 dita insieme. Usa `cattura` e gestisci `pointerup` **e** `pointercancel`.
- Le maniglie **restano dove le lasci**, anche tra un muro e l'altro.
- Un pulsantino `↺` in un angolo rimette la posa di `RIPOSO`.

**Protocollo**
- Telefono → TV: `api.invia({ p: [8 numeri interi] })`, al massimo uno ogni `60 ms` e solo se è cambiato qualcosa; al rilascio di un dito manda subito l'ultima posizione. L'host arrotonda e limita di nuovo tutto con `limita`: non fidarti dei dati in arrivo.
- TV → telefono: `ctx.vista(id, { fase: 'attesa' | 'muro' | 'esito' | 'fine', n, tot: 10, tipo, p })` a ogni cambio di fase; `p` è l'ultima posa conosciuta e il telefono la usa **solo in `monta`**, per chi rientra a partita iniziata.
- `ctx.invia(id, { esito, punti, errori })` dopo l'impatto: le 4 maniglie si colorano di verde, giallo o rosso (così capisci quale arto era fuori posto) e appare l'esito a tutto schermo per un secondo, insieme alla vibrazione:
  - `perfetto` → `api.vibra([30, 20, 30, 20, 60])` · `passa` → `api.vibra(25)` · `striscio` → `api.vibra([40, 30])` · `splat` → `api.vibra([140, 50, 90])` con scossone dello schermo.
- `ctx.invia('*', { cambio: 1 })` quando il buco cambia forma: lampo bianco e `🔀 GUARDA LA TV!` con `api.vibra([25, 25, 25])`.
- `smonta()` chiama `cv.distruggi()` e ferma timer e `requestAnimationFrame`.

---

## 6. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile: niente `cpu.livello`, `cpu.per`, `cpu.tra`, e neanche `cpu.reazione()` o `cpu.pensa()` (cambiano con il livello). Usa `cpu.num`, `cpu.prob`, `cpu.gauss` e `cpu.mem`. Marca il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Il bot **vede solo il buco disegnato in quel momento**: per un muro `fantasma` coperto usa quello che ha visto prima, per un `cambio` non può sapere in anticipo la forma nuova.
1. A ogni buco nuovo (muro nuovo o cambio) decide **una volta sola** dove vuole mettere i 4 arti: posizione giusta più `cpu.gauss() * 5.5` u per asse; `12%` di probabilità di sbagliare un arto di altri `12–18` u.
2. Moltiplica l'errore per `1.35` nei muri `fantasma` e per `1.5` in quelli a `testa in giù`, dove nel `15%` dei casi scambia destra e sinistra.
3. Aspetta `cpu.num(0.7, 1.3)` secondi, poi sposta gli arti **due alla volta** (`0.5–0.9 s` per coppia, con movimento morbido).
4. Comanda sempre con `this.input(id, { p })`, circa 10 volte al secondo e solo mentre si muove.

---

## 7. Trappole già Note del Progetto

- **Nomi esatti di effetti e suoni**: nei test `ctx.fx` e `ctx.sfx` sono finti e accettano qualsiasi nome, nel browser un nome sbagliato blocca la partita. Esistono solo `fx`: `particelle, coriandoli, testo, anello, scuoti, lampo`; `sfx`: `click, bip, via, pop, entra, colpo(forza), splash, zap, sparo, moneta, ding, whoosh, lancio, tic, fallimento, fanfara, rullo(durata), boom, segnale, punto(i)`.
- `disegna(g)` viene chiamata già nel 3-2-1, **prima** di `inizia()`; dopo `ctx.fine` il gioco va avanti ancora `1,8 s`. In entrambi i casi non deve rompersi niente. Manda almeno una `ctx.vista` già dentro `crea(ctx)`.
- La pausa ferma `aggiorna` e `ctx.tempo`, **non** `ctx.ora()`: misura il tempo sommando `dt`.
- In `host.js` e `disegno.js` usa solo colori, `createLinearGradient` e `createRadialGradient`; niente `Path2D` o `getImageData` (nei test il canvas è finto).
- `ctx.avatar` **non** permette di scegliere gli angoli di braccia e gambe: per questo la marionetta si disegna a mano e solo la testa arriva da `disegnaTesta`.
- Safari su iPhone ignora `navigator.vibrate`: ogni `api.vibra()` va sempre con un segnale visivo.

---

## 8. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: `'sagoma'` in `ELENCO` e `'marionetta'` in `CONTROLLI`.
2. **`LEGGIMI.md`**: aggiungi `🧱 Che Sagoma!` nella voce **BOT DA CREARE / CALIBRARE** marcandolo **`una sola difficoltà`**; la riga nella tabella dei minigiochi; la sottosezione dedicata con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`; `test/sagoma.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**: scheda tecnica di `🧱 Che Sagoma! (sagoma)` in fondo alla **Sezione 2**, marcata **`una sola difficoltà`**; `sagoma` nella **Matrice della Sezione 3** (famiglia *Multi-Touch / Postura Speciale*, con focus visivo diviso tra TV e telefono); nella **Sezione 4** lo stato di `prompts-minigiochi/12-sagoma.md` passa da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test `test/sagoma.test.mjs`**:
   - ogni posa di `POSE`, anche specchiata, è già dentro la portata (`limita` non la cambia) e due pose diverse hanno sempre almeno un arto distante `18` u o più;
   - `piega`: gomito e ginocchio stanno a distanza `OSSO` dalla radice e dalla punta (tolleranza `0.05`), mai di più, e solo con l'arto quasi orizzontale possono stare più vicini; spostando la punta di `0.2` u (ad almeno `10` u dalla radice) il gomito non si sposta mai di più di `2` u; lo scheletro di `specchia(p)` è lo specchio dello scheletro di `p`;
   - `specchia` applicata due volte ridà la posa di partenza;
   - `valuta`: posa identica = `perfetto` e `12`; un solo arto a `16` u = `striscio`; a `25` u = `splat`; punti mai negativi;
   - `programmaMuri`: 10 muri, stessi muri con lo stesso seme, nessuna posa ripetuta, l'ultimo vale `2` e ha una forma `dopo`.
5. **Verifica completa**: `node --test test/sagoma.test.mjs`, poi solo questo gioco nella prova con 3, 8 e 16 bot (PowerShell: `$env:GIOCHI='sagoma'; node --test test/giochi.test.mjs; Remove-Item Env:GIOCHI`; bash: `GIOCHI=sagoma node --test test/giochi.test.mjs`), poi `npm test` completo e verde. Infine avvia il server (`npm start`), apri `/schermo`, gioca una partita vera con i bot e guarda che le sagome si riconoscano da lontano anche in 16; prova anche `/gioca` trascinando due maniglie insieme, su un telefono vero se puoi. Alla fine ferma il server che hai avviato.
````
