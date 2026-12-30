# Prompt per AI — Nuovo Minigioco 13: ⛈️ Piove sul Bagnato (`nuvola`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **⛈️ Piove sul Bagnato** (`id: 'nuvola'`), una **patata bollente fisica in arena** per 3–16 giocatori. Una nuvola nera ha sempre una preda: la insegue, le piove addosso e poi la fulmina. Scappare a piedi non basta, perché la nuvola accelera. L'unica vera salvezza è **🔄 SCAMBIA!**: ti scambi di posto con chi stai mirando e adesso la nuvola ce l'ha lui! Vince chi arriva in fondo **più asciutto**. Controllo standard (joystick + un solo tasto, occhi 100% sulla TV), `60 secondi`, nessuna eliminazione.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/alveare/regole.js`, `host.js` e `phone.js`: è il modello più vicino (arena, `widgets.joystick` + `widgets.pulsante` con tendina `.cd`, regole pure che restituiscono una **lista di eventi** gestita con `switch (ev.tipo)`, CPU a **una sola difficoltà** che gioca passando da `this.input(id, {…})`);
   - `public/games/bottino/regole.js` (arena `44×22`, partenze simmetriche, stordimento e immunità);
   - `public/games/polpo/host.js` (preavviso visibile prima di un colpo, così si può schivare);
   - `test/alveare.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-nuvola`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi, commit) è **in italiano**, **senza dipendenze npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/nuvola/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'nuvola',
  nome: 'Piove sul Bagnato',
  emoji: '⛈️',
  colore: '#0369a1',
  descrizione: 'La nuvola nera ce l’ha con te: scambiati di posto con un amico prima del fulmine!',
  comeSiGioca: [
    'Una nuvola nera insegue sempre qualcuno: se ti raggiunge ti bagna, e dopo un po’ arriva pure il fulmine!',
    'Premi 🔄 SCAMBIA! per prendere il posto di chi stai mirando: adesso la nuvola ce l’ha lui!',
    'Asciugati nel raggio di sole, se ti ci lasciano stare. Ultimi 15 secondi: diluvio! Vince chi resta più asciutto',
  ],
  controllo: 'scambio',
  crea,
};
```

In `public/games/index.js` aggiungi `'nuvola'` a `ELENCO` e registra in `CONTROLLI`:
```js
scambio: { emoji: '⛈️', nome: 'Joystick e scambio' },
```

### Perché questo minigioco completa il catalogo Arcade
- Copre lo spazio aperto **"patata bollente fisica in arena"**: la patata di `bomba` si passa facendo gesti sul telefono, qui si passa **con il corpo**, correndo e scambiandosi di posto.
- **Lo scambio di posizione è una meccanica che non abbiamo**: è fuga e attacco insieme, e crea scene da urlo ("eri dall'altra parte del campo e adesso hai la mia nuvola!").
- **Nascondersi non serve**: dopo ogni fulmine la nuvola va a cercare **chi è più asciutto**. Chi è in testa diventa il bersaglio e chi è indietro respira: la rimonta è dentro le regole.
- **Il sole è una calamita**: asciuga, ma i litri tolti si dividono tra chi c'è sotto. Tutti lo vogliono, tutti si spingono lì, e la nuvola pure.

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/nuvola/regole.js`

Tutto qui dentro è puro: niente canvas, rete o `window`. Il caso arriva solo da `seeded(seme)`.

**Questo pezzo è già stato provato: copialo così com'è** e costruisci il resto attorno.

```js
import { TAU, clamp } from '../../shared/util.js';

export const DURATA = 60;
export const T_DILUVIO = 45;
export const LARG = 44; // piazza, in unità logiche, centrata in (0, 0)
export const ALT = 22;
export const VEL = 9.5; // corsa, u/s
export const R_NUVOLA = 2.6; // raggio della pioggia
export const VEL_NUVOLA = 8.2; // all'inizio dell'inseguimento è più lenta di te…
export const ACC_NUVOLA = 1.1; // …ma accelera (u/s ogni secondo) finché insegue la stessa preda
export const VEL_NUVOLA_MAX = 12.5;
export const PIOGGIA = 2; // litri al secondo
export const T_FULMINE = 5; // ogni nuvola scarica a questo ritmo
export const T_AVVISO = 0.9; // prima lampeggia
export const LITRI_FULMINE = 4;
export const T_STORDITO = 0.7;
export const T_IMMUNE = 1.2; // dopo aver usato lo scambio
export const R_NASO = 2; // chi passa così vicino a una nuvola lontana dalla sua preda se la prende
export const RAGGIO_SCAMBIO = 16;
export const CONO_SCAMBIO = 0.75; // radianti per lato
export const RICARICA_SCAMBIO = 5;
export const T_VOLO = 0.28; // durata del salto di scambio
export const R_SOLE = 2.6;
export const ASCIUGA = 1.6; // litri al secondo, divisi tra chi è al sole

export const numNuvole = (n) => (n <= 3 ? 1 : n <= 7 ? 2 : n <= 11 ? 3 : 4);

// Tutti sullo stesso ovale, a passo uguale, girati verso il centro.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: Math.cos(a) * LARG * 0.36, y: Math.sin(a) * ALT * 0.36, dx: -Math.cos(a), dy: -Math.sin(a) };
  });
}

// La prossima preda: il più asciutto non già inseguito da un'altra nuvola
// (a pari litri il più lontano), mai due volte di fila lo stesso.
export function piuAsciutto(m, nuvola) {
  let scelto = null;
  let voto = Infinity;
  for (const g of m.giocatori) {
    if (m.nuvole.some((q) => q !== nuvola && q.preda === g.id)) continue;
    if (g.id === nuvola.preda) continue;
    const v = g.litri * 100 - Math.hypot(g.x - nuvola.x, g.y - nuvola.y);
    if (v < voto) {
      voto = v;
      scelto = g;
    }
  }
  return scelto || m.giocatori[0];
}

// Con chi ci si scambierebbe adesso: il più in mira dentro al cono, altrimenti il più vicino a portata.
export function bersaglioScambio(m, id) {
  const g = m.giocatori.find((q) => q.id === id);
  let inMira = null;
  let voto = Infinity;
  let vicino = null;
  let dVicino = Infinity;
  for (const q of m.giocatori) {
    if (q === g || q.volo > 0) continue;
    const dx = q.x - g.x;
    const dy = q.y - g.y;
    const d = Math.hypot(dx, dy) || 0.001;
    if (d > RAGGIO_SCAMBIO) continue;
    if (d < dVicino) {
      dVicino = d;
      vicino = q;
    }
    const ang = Math.acos(clamp((dx * g.dx + dy * g.dy) / d, -1, 1));
    if (ang > CONO_SCAMBIO) continue;
    if (d + ang * 8 < voto) {
      voto = d + ang * 8;
      inMira = q;
    }
  }
  return inMira || vicino;
}

// Scambio di posto: chi lo usa si libera della nuvola e la lascia all'altro.
export function scambia(m, id) {
  const g = m.giocatori.find((q) => q.id === id);
  if (!g || g.ricarica > 0 || g.stordito > 0 || g.volo > 0) return null;
  const v = bersaglioScambio(m, id);
  if (!v) return null;
  for (const [a, b] of [[g, v], [v, g]]) {
    a.daX = a.x; // punto di partenza del salto, serve solo al disegno
    a.daY = a.y;
    a.aX = b.x;
    a.aY = b.y;
  }
  for (const q of [g, v]) {
    q.x = q.aX;
    q.y = q.aY;
    q.volo = T_VOLO;
  }
  g.immune = T_IMMUNE;
  g.ricarica = RICARICA_SCAMBIO;
  g.scambi++;
  v.ricarica = Math.max(v.ricarica, 1); // non può restituirla al volo
  const passate = [];
  for (const c of m.nuvole) {
    if (c.preda !== id || m.nuvole.some((q) => q !== c && q.preda === v.id)) continue;
    c.preda = v.id;
    c.vel = VEL_NUVOLA;
    passate.push(c.k);
  }
  return { tipo: 'scambio', da: id, a: v.id, passate };
}
```

Poi esporta:

1. **`creaMondo(ids, seme)`** → `{ t: 0, n, caso: seeded(seme), giocatori, nuvole, sole }` (importa anche `seeded`).
   - Giocatore: `{ id, x, y, dx, dy, jx: 0, jy: 0, litri: 0, ricarica: 0, stordito: 0, immune: 0, volo: 0, fulmini: 0, scambi: 0 }`.
   - Nuvola: `{ k, x, y, vx: 0, vy: 0, preda: null, vel: VEL_NUVOLA, carica }`. Partono vicino al centro, in cerchio; `carica` iniziale sfasata di `k * T_FULMINE / numNuvole(n)`, così i fulmini non cadono tutti insieme.
   - Sole: `{ x, y, mx, my, t }`, in un punto casuale lontano dai bordi.
2. **`passo(mondo, dt)`** → lista di eventi:
   - scala i timer; chi è `stordito` o in `volo` non si muove; gli altri corrono a `VEL` dentro i bordi (`0.6` u di margine) e aggiornano `dx, dy`;
   - **preda dichiarata**: ogni nuvola ne ha una sola, e la cambia **solo** in tre casi, ogni volta con `vel = VEL_NUVOLA` ed evento `{ tipo: 'preda', nuvola, id }`:
     1. dopo il fulmine (o all'inizio): `piuAsciutto(mondo, nuvola)`;
     2. con uno scambio (fa tutto `scambia`);
     3. **"sotto il naso"**: se la preda è a più di `2 * R_NASO`, un altro giocatore non immune, non in volo e non già inseguito che passa a meno di `R_NASO` dal centro della nuvola se la prende lui;
   - **inseguimento**: `vel = min(VEL_NUVOLA_MAX, vel + ACC_NUVOLA * dt)`; velocità desiderata verso la preda `min(vel, distanza * 5)`, raggiunta con `v += (meta - v) * Math.min(1, dt * 3.2)`: la nuvola ha inerzia e **si può scartare con una finta**. Le nuvole si respingono se si sovrappongono;
   - **pioggia**: chi è entro `R_NUVOLA` (preda o no!) e non è in volo prende `PIOGGIA * dt` litri;
   - **fulmine**: `carica += dt`; arrivata a `T_FULMINE` torna a zero e tutti quelli sotto, se non immuni, prendono `LITRI_FULMINE` e restano fermi `T_STORDITO`. Evento `{ tipo: 'fulmine', nuvola, ids }`. Negli ultimi `T_AVVISO` secondi la nuvola lampeggia: chi è attento esce o scambia in tempo;
   - **sole**: ogni `3–5 s` sceglie una meta nuova e ci va a `2.6` u/s; chi è entro `R_SOLE` perde `ASCIUGA / quanti sono` litri al secondo, mai sotto `0`;
   - **diluvio** da `T_DILUVIO`: raggio delle nuvole `×1.25`, pioggia `×1.4`, velocità `×1.1`. Evento `{ tipo: 'diluvio' }` una volta sola.
3. **Classifica**: vince chi ha **meno litri**. Arrotonda a un decimale: `punteggi[id] = Math.round(litri * 10) / 10`, con `alto: false`. Dettaglio: `"12,4 litri · 2 fulmini"` (usa `fmtNum(v, 1)`).

**Perché le regole sono così** (provato in simulazione, non tornare indietro): se la nuvola insegue semplicemente il più vicino, chi sta in un angolo resta a `0` litri e vince senza giocare, con metà delle partite in parità. Con la caccia al più asciutto e il numero di nuvole qui sopra i litri mediani sono circa `20` con 3 giocatori, `38` con 8 e `33` con 16; ognuno fa `3–5` scambi; chi sta fermo arriva **sempre** ultimo; chi non usa mai lo scambio finisce nella parte bassa; in metà delle partite o più il capolista cambia negli ultimi `15 s`.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/nuvola/host.js`

1. **Piazza**: `SCALA = 39` px per unità, centro `(960, 604)`, `P(x, y) = [960 + x * SCALA, 604 + y * SCALA]`. Pavimento di pietre chiare, aiuole e panchine **fuori** dal campo, bordo ben visibile. Dove passano le nuvole restano **pozzanghere** che si asciugano in `6 s` (solo decorazione, massimo 40). Dal diluvio il cielo si scurisce e la pioggia diventa fitta su tutto lo schermo, leggera (`globalAlpha` basso).
2. **Nuvola**: sul pavimento un cerchio d'ombra azzurro scuro **grande esattamente come la zona di pioggia** (è quello che conta per schivare), gocce che cadono, e circa `120` px più su il corpo gonfio (5–6 cerchi `#334155`, `globalAlpha = 0.85` per non nascondere chi c'è dietro) con due occhi arrabbiati che **guardano la preda**. Più è carica più è scura; negli ultimi `0,9 s` lampeggia di giallo.
3. **Chi ce l'ha**: tratteggio dalla nuvola alla preda nel colore del giocatore, `⛈️` sopra la sua testa e un cerchio pulsante ai piedi. **Solo per le prede** disegna anche un anellino `🔄` attorno a `bersaglioScambio(mondo, id)`: vedono con chi si scambierebbero (sono al massimo 4 alla volta, resta leggibile).
4. **Sole**: disco di luce calda grande come `R_SOLE`, raggi che ruotano piano, puntini di vapore su chi si asciuga.
5. **Avatar**: `ctx.avatar(g, p.av, px, py, h, { pose, t: ctx.tempo, dir, espr })`, con `h = 96` fino a 6 giocatori, `84` fino a 11, `74` oltre. `run` / `idle`; `hit` con `espr: 'stordito'` se fulminato (per `0,3 s` annerito e tremolante); `espr: 'sorpreso'` se è preda. Durante `volo` disegnalo su un arco tra `(daX, daY)` e `(aX, aY)`, alto `90` px a metà, con `pose: 'jump'` e una scia del suo colore. Sotto i piedi `ctx.etichetta` col nome e `💧 12,4`.

| Evento | Effetti e suoni (nomi reali) |
|---|---|
| `scambio` | `ctx.sfx.whoosh()`, due `ctx.fx.anello` nei due posti; se `passate` non è vuoto anche `ctx.fx.testo(px, py - 90, 'TUA!', { colore: '#fde047', dim: 56 })` su chi la riceve |
| `preda` (non da scambio) | `ctx.sfx.bip()` e la nuvola fa una smorfia verso di lui |
| `fulmine` con colpiti | `ctx.sfx.zap()`, `ctx.sfx.boom()`, `ctx.fx.lampo('#fff', 0.12)`, `ctx.fx.scuoti(8)`, saetta a zig-zag, `+4 💧` su ogni colpito |
| `fulmine` a vuoto | `ctx.sfx.zap()` e bruciatura per terra |
| `diluvio` | `ctx.sfx.segnale()`, `ctx.fx.lampo('#7dd3fc', 0.25)`, banner `🌊 DILUVIO! LE NUVOLE SI SONO ARRABBIATE!` per 3 s |

6. **HUD**: `ctx.barraTempo(g, DURATA - t, DURATA, { w: 560, x: 56, y: 34 })` e in alto a destra i 3 più asciutti. Negli ultimi `10 s` nascondi tutti i litri e scrivi `🤫 Chi è il più asciutto?`.
7. **Ciclo**: manda `ctx.vista` già dentro `crea(ctx)`; il gioco parte con `inizia()`; in `aggiorna(dt)` usa `passo(mondo, Math.min(dt, 0.05))`; a `t >= DURATA` chiama una sola volta `ctx.fine({ punteggi, alto: false, dettagli })`.

---

## 4. Ergonomia Touch e Feedback iOS — `public/games/nuvola/phone.js`

Occhi sulla TV, telefono in verticale, stessa disposizione di `alveare/phone.js` (prefisso CSS `nuv-`):
- **Fascia in alto**: normalmente nel colore `api.io.colore` con `☀️ Tutto tranquillo… per ora`. Quando sei la preda **tutto lo sfondo del telefono diventa temporale** (`#1e293b`, gocce che scendono, bordo giallo che pulsa) con scritto grande `⛈️ CE L'HAI TU!`. È il segnale più importante del gioco: si deve notare con la coda dell'occhio.
- **Sinistra** (`flex: 1.35`): `api.widgets.joystick(zona, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri e mira!' })`.
- **Destra** (`flex: 1`): `api.widgets.pulsante` rotondo **🔄 SCAMBIA!** che al tocco manda `api.invia({ a: 1 })`, con tendina `.cd` su `RICARICA_SCAMBIO`. Quando sei la preda ed è carico, pulsa.

**Protocollo**
- `ctx.vista(id, { fase: 'attesa' | 'via', preda: true | false })`: **solo quando cambia qualcosa**, non a ogni fotogramma.
- `ctx.invia(id, …)` per i lampi, ognuno con vibrazione **e** avviso visivo:
  - `{ preda: 1, da: 'Nome' | null }` → `api.vibra([60, 40, 60])` e `😱 Nome ti ha passato la nuvola!` (oppure `⛈️ Ti ha puntato!`);
  - `{ scambio: 'Nome', liberato: true | false }` → `api.vibra(25)`, parte la tendina, `😈 Adesso ce l'ha Nome!` se ti sei liberato, altrimenti `🔄 Scambio con Nome`;
  - `{ spostato: 'Nome' }` a chi viene scambiato senza ricevere nuvole → `api.vibra(20)` e `🔄 Nome ha preso il tuo posto!`;
  - `{ fulmine: 1 }` → `api.vibra([150, 60, 100])` e lampo bianco `⚡ FULMINATO! +4 litri`;
  - `{ ricarica: secondi }` quando il tasto si blocca per altri motivi, così la tendina resta sincera.
- `smonta()` chiama `joy.distruggi()` e ferma timer e `requestAnimationFrame`.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile: niente `cpu.livello`, `cpu.per`, `cpu.tra`, e neanche `cpu.reazione()` o `cpu.pensa()` (cambiano con il livello). Usa `cpu.num`, `cpu.prob`, `cpu.tratti` e `cpu.mem`. Marca il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Cervello già provato in simulazione. Ripensa ogni `0.12–0.25 s` (in `mem.tPensa`) e comanda sempre con `this.input(id, { j: [x, y] })` e `this.input(id, { a: 1 })`:
1. Trova la nuvola più vicina e la distanza `d`.
2. **`d < 7.5`: scappa** nella direzione opposta. Vicino a un bordo (meno di `3` u) scivola lungo il bordo invece di spingerci contro.
3. **Se è la preda**, alla fuga somma metà della direzione verso l'avversario più vicino (gliela porta sotto il naso) e, quando `d < 3` e lo scambio è carico, a ogni ripensamento lo usa con probabilità `25%`.
4. **Altrimenti**: se è bagnato va verso il sole; se è asciutto passeggia piano (levetta a metà) cambiando direzione ogni tanto.

---

## 6. Trappole già Note del Progetto

- **Nomi esatti di effetti e suoni**: nei test `ctx.fx` e `ctx.sfx` sono finti e accettano qualsiasi nome, nel browser un nome sbagliato blocca la partita. Esistono solo `fx`: `particelle, coriandoli, testo, anello, scuoti, lampo`; `sfx`: `click, bip, via, pop, entra, colpo(forza), splash, zap, sparo, moneta, ding, whoosh, lancio, tic, fallimento, fanfara, rullo(durata), boom, segnale, punto(i)`.
- `disegna(g)` viene chiamata già nel 3-2-1, **prima** di `inizia()` (le nuvole non hanno ancora una preda!); dopo `ctx.fine` il gioco va avanti ancora `1,8 s`. In entrambi i casi non deve rompersi niente.
- La pausa ferma `aggiorna` e `ctx.tempo`, **non** `ctx.ora()`: misura il tempo sommando `dt`.
- In `host.js` come riempimenti usa solo colori, `createLinearGradient` e `createRadialGradient`; niente `Path2D` o `getImageData` (nei test il canvas è finto).
- Safari su iPhone ignora `navigator.vibrate`: ogni `api.vibra()` va sempre con un segnale visivo.

---

## 7. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: `'nuvola'` in `ELENCO` e `'scambio'` in `CONTROLLI`.
2. **`LEGGIMI.md`**: aggiungi `⛈️ Piove sul Bagnato` nella voce **BOT DA CREARE / CALIBRARE** marcandolo **`una sola difficoltà`**; la riga nella tabella dei minigiochi; la sottosezione dedicata con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`; `test/nuvola.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**: scheda tecnica di `⛈️ Piove sul Bagnato (nuvola)` in fondo alla **Sezione 2**, marcata **`una sola difficoltà`**; `nuvola` nella **Matrice della Sezione 3** (famiglia *Pad Arcade Standard*) e togli *"Patata bollente fisica in arena"* dagli Spazi Creativi Aperti; nella **Sezione 4** lo stato di `prompts-minigiochi/13-nuvola.md` passa da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test `test/nuvola.test.mjs`**:
   - `scambia`: le due posizioni si invertono, la nuvola passa all'altro, chi scambia è immune per `1,2 s` e in ricarica per `5 s`, l'altro non può ricambiare per `1 s`; niente scambio da stordito, in volo, in ricarica o senza nessuno a portata;
   - `bersaglioScambio`: preferisce chi è in mira a chi è più vicino ma alle spalle; senza nessuno nel cono prende il più vicino;
   - `piuAsciutto`: mai la preda di prima, mai quella di un'altra nuvola;
   - pioggia, fulmine (litri, stordimento, nessun effetto su chi è immune) e nuova preda dopo il fulmine; il sole divide tra chi c'è sotto e non scende mai sotto `0`;
   - mai due nuvole con la stessa preda, per 3–16 giocatori, in partite intere simulate; partenze simmetriche; stessa partita con lo stesso seme.
5. **Verifica completa**: `node --test test/nuvola.test.mjs`, poi solo questo gioco nella prova con 3, 8 e 16 bot (PowerShell: `$env:GIOCHI='nuvola'; node --test test/giochi.test.mjs; Remove-Item Env:GIOCHI`; bash: `GIOCHI=nuvola node --test test/giochi.test.mjs`), poi `npm test` completo e verde. Infine avvia il server (`npm start`), apri `/schermo`, gioca una partita vera con i bot e guarda che si capisca sempre chi ha la nuvola, che lo scambio si segua con gli occhi anche in 16 e che il diluvio si senta. Alla fine ferma il server che hai avviato.
````
