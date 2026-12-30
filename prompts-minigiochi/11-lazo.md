# Prompt per AI — Nuovo Minigioco 11: 🐑 Lazo al Volo (`lazo`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🐑 Lazo al Volo** (`id: 'lazo'`), una corsa al bestiame per 3–16 giocatori in cui **la tua corsa è la tua corda**. Corri su un prato e dietro di te si srotola un lazo; gira attorno alle pecore e premi **🪢 TIRA!** per chiudere il cappio e acchiappare **tutto quello che c'è dentro**: pecore, pecore d'oro… e anche gli amici! Controllo standard (joystick + un solo tasto, occhi 100% sulla TV), `60 secondi`, nessuna eliminazione.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/alveare/regole.js`, `host.js` e `phone.js`: è il modello più vicino (arena vista dall'alto, `widgets.joystick` + `widgets.pulsante` con tendina `.cd`, regole pure che restituiscono una **lista di eventi** gestita in `host.js` con `switch (ev.tipo)`, CPU a **una sola difficoltà** che gioca passando da `this.input(id, {…})`);
   - `public/games/bottino/regole.js` (arena `44×22`, partenze simmetriche attorno al centro, stordimento e immunità);
   - `public/games/bottino/phone.js` (fascia di stato colorata con avvisi lampo per iPhone);
   - `test/alveare.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-lazo`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi, commit) è **in italiano**, **senza dipendenze npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/lazo/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'lazo',
  nome: 'Lazo al Volo',
  emoji: '🐑',
  colore: '#65a30d',
  descrizione: 'La tua corsa è la tua corda: gira attorno alle pecore e tira il lazo prima degli altri!',
  comeSiGioca: [
    'Corri: dietro di te si srotola la corda. Gira attorno alle pecore e premi 🪢 TIRA! per chiudere il cappio',
    'Più pecore in un colpo, più punti: 1, 3, 6, 10, 15… L’oro vale +3, ma se dentro c’è il caprone nero la corda si spezza!',
    'Anche gli amici si prendono al lazo: restano legati e perdono punti. Ultimi 15 secondi: transumanza, punti doppi!',
  ],
  controllo: 'lazo',
  crea,
};
```

In `public/games/index.js` aggiungi `'lazo'` a `ELENCO` e registra in `CONTROLLI`:
```js
lazo: { emoji: '🪢', nome: 'Joystick e lazo' },
```

### Perché questo minigioco completa il catalogo Arcade
- Nei giochi con joystick che abbiamo si spinge (`sumo`, `bottino`), si schiva (`spazzatutto`, `librone`, `alveare`) o si colora passandoci sopra (`vernice`). **Manca la cattura per accerchiamento**: qui conta la **forma** del percorso, e sei tu a decidere quando chiuderlo.
- **Il dilemma è continuo**: tiro subito e mi prendo 2 pecore (`3 pt`), o allargo il giro per averne 5 (`15 pt`) rischiando che qualcuno mi anticipi, che entri il caprone nero o che leghino me?
- **Nessuno resta fuori**: chi viene legato torna a correre dopo meno di un secondo ed è immune per un po'.
- **Finale da ribaltone**: negli ultimi `15 s` entrano più pecore e i punti raddoppiano.

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/lazo/regole.js`

Tutto qui dentro è puro: niente canvas, rete o `window`. Il caso arriva solo da `seeded(seme)`.

**Questo pezzo è già stato provato: copialo così com'è** e costruisci il resto attorno.

```js
import { TAU, clamp, seeded } from '../../shared/util.js';

export const DURATA = 60;
export const T_TRANSUMANZA = 45; // da qui punti doppi e più pecore
export const LARG = 44; // prato, in unità logiche, centrato in (0, 0)
export const ALT = 22;
export const VEL = 9.5; // corsa, u/s
export const CORDA_MAX = 18; // la corda è lunga al massimo così: poi la coda ti segue
export const CORDA_MIN = 6; // sotto non si può tirare
export const PASSO_CORDA = 0.4; // un punto della corda ogni tanto spazio
export const RICARICA_TIRO = 0.7;
export const T_KO_CAPRONE = 1.1;
export const T_LEGATO = 0.9;
export const T_IMMUNE = 4; // dopo essere stato slegato
export const R_FUGA = 2.3; // le pecore scappano da chi arriva così vicino
export const VEL_FUGA = 4.6;

export const numPecore = (n) => Math.min(42, 12 + 2 * n);
export const numCaproni = (n) => (n <= 6 ? 1 : n <= 11 ? 2 : 3);
export const numGreggi = (n) => clamp(Math.round(n / 2) + 1, 3, 8);
// 1, 3, 6, 10, 15 e poi +3 per ogni pecora in più
export const puntiPecore = (k) => (k <= 5 ? (k * (k + 1)) / 2 : 15 + (k - 5) * 3);

// Tutti sullo stesso ovale, a passo uguale, girati verso il centro.
export function partenze(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / n;
    return { x: Math.cos(a) * LARG * 0.4, y: Math.sin(a) * ALT * 0.36, dx: -Math.cos(a), dy: -Math.sin(a) };
  });
}

// La corda ricorda dove è passato il giocatore: g.corda = [[x, y], …], g.lunga = lunghezza totale.
export function stendiCorda(g) {
  const u = g.corda[g.corda.length - 1];
  if (!u) {
    g.corda.push([g.x, g.y]);
    return;
  }
  const d = Math.hypot(g.x - u[0], g.y - u[1]);
  if (d < PASSO_CORDA) return;
  g.corda.push([g.x, g.y]);
  g.lunga += d;
  while (g.lunga > CORDA_MAX && g.corda.length > 2) {
    const [a, b] = g.corda;
    g.lunga -= Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.corda.shift();
  }
}

// Vero se (x, y) è dentro il cappio. Conta gli avvolgimenti, quindi va bene anche se la corda
// si incrocia da sola o gira in senso orario (è la stessa regola "nonzero" di g.fill()).
export function dentroPoligono(poli, x, y) {
  let giri = 0;
  for (let i = 0; i < poli.length; i++) {
    const [x1, y1] = poli[i];
    const [x2, y2] = poli[(i + 1) % poli.length];
    const lato = (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1);
    if (y1 <= y) {
      if (y2 > y && lato > 0) giri++;
    } else if (y2 <= y && lato < 0) giri--;
  }
  return giri !== 0;
}
```

Poi esporta:

1. **`creaMondo(ids, seme)`** → `{ t: 0, n, caso: seeded(seme), giocatori, pecore, greggi }`.
   - Giocatore: `{ id, x, y, dx, dy, jx: 0, jy: 0, corda: [], lunga: 0, ricarica: 0, ko: 0, legato: 0, immune: 0, punti: 0, migliore: 0 }`.
   - Pecora: `{ id, tipo: 'bianca' | 'oro' | 'caprone', x, y, vx, vy, gregge, tMeta, mx, my }`. All'inizio `numPecore(n)` pecore (l'`8%` d'oro) e `numCaproni(n)` caproni sparsi sul prato, **mai a meno di `3` u da una partenza**.
2. **`passo(mondo, dt)`** → lista di eventi. A ogni passo:
   - scala i timer (`ricarica`, `ko`, `legato`, `immune`); chi è `ko` o `legato` sta fermo e non stende corda;
   - muove gli altri a `VEL` (proporzionale alla levetta), dentro il recinto con `0.6` u di margine, poi chiama `stendiCorda(g)`. Da fermi la corda resta dov'è;
   - **pecore**: ogni `0.8–2.4 s` scelgono cosa fare: il `35%` bruca ferma, le altre camminano a `1.5` u/s in una direzione che è per il `60%` verso il centro del proprio gregge e per il `40%` a caso. I `numGreggi(n)` centri si spostano in un punto nuovo ogni `4–8 s`;
   - **fuga**: per ogni giocatore a distanza `d < R_FUGA` la pecora somma una spinta `(1 - d / R_FUGA) * 7` nella direzione opposta, con tetto `VEL_FUGA`. È quello che rende bello il gioco: girandole attorno le **spingi verso il centro del cappio**;
   - le pecore più vicine di `1` u si respingono; velocità lisciata con `v += (meta - v) * Math.min(1, dt * 6)`; restano dentro il recinto;
   - **caprone nero**: non scappa e non segue i greggi, passeggia a `2.2` u/s in direzioni casuali;
   - **rimpiazzi**: se le pecore non nere sono meno dell'obiettivo, ne entra una ogni `0.12 s` da uno dei 4 cancelli (metà di ogni lato). Obiettivo: `numPecore(n)`, più `Math.round(n * 0.75) + 6` da `T_TRANSUMANZA` in poi. Evento `{ tipo: 'transumanza' }` una volta sola.
3. **`tira(mondo, id)`** → un evento oppure `null` se il giocatore è `ko`, `legato`, in `ricarica` o ha `lunga < CORDA_MIN`:
   - `poli = [...g.corda, [g.x, g.y]]`; la corda riparte da zero **in ogni caso** e parte `RICARICA_TIRO`;
   - se nel cappio c'è un caprone: `g.ko = T_KO_CAPRONE`, non si prende niente e l'evento è `{ tipo: 'caprone', id, poli, x, y }`;
   - altrimenti `k` = pecore dentro, punti `(puntiPecore(k) + 3 * oro) * (t >= T_TRANSUMANZA ? 2 : 1)`; `migliore = max(migliore, k)`; le pecore spariscono dal prato;
   - gli **altri giocatori** nel cappio con `immune <= 0` e `legato <= 0` restano legati: `legato = T_LEGATO`, `immune = T_LEGATO + T_IMMUNE`, corda azzerata; perdono `min(2, punti)` e chi tira guadagna `max(1, quanto hanno perso)` per ciascuno (mai raddoppiato);
   - evento `{ tipo: 'presa', id, poli, pecore: [{ x, y, tipo }], legati: [id…], k, punti }` (con `k = 0` e nessun legato è un tiro a vuoto).
4. **Classifica**: `punteggi[id] = punti + Math.min(migliore, 99) * 0.01` (a pari punti vince chi ha fatto la presa più grossa). Dettaglio: `"124 pt · presa migliore 7 🐑"`.

**Valori di riferimento** (simulazione con queste regole e una CPU semplice, 60 partite per taglia: usali per capire se la tua versione si comporta uguale): prese a testa circa `14` con 3 giocatori, `9` con 8, `6` con 16; punti mediani circa `137 / 124 / 94`; ognuno finisce legato `2–5` volte; più di metà delle partite cambia capolista negli ultimi `15 s`; chi corre e tira a caso arriva ultimo.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/lazo/host.js`

1. **Prato**: `SCALA = 39` px per unità, centro `(960, 604)`, `P(x, y) = [960 + x * SCALA, 604 + y * SCALA]` (campo da `y = 175` a `1033`, sopra c'è posto per l'HUD). Verde a strisce chiare e scure da prato tagliato, ciuffi d'erba e fiori fissi, staccionata tutto attorno con i **4 cancelli** aperti a metà dei lati. Dagli ultimi `15 s` il cielo e il prato virano al **tramonto** arancione: si capisce che è il finale anche senza leggere.
2. **Corde** (sotto agli avatar): linea del colore del giocatore larga `6` px con contorno scuro da `10`, `lineJoin` e `lineCap` tondi, un piccolo anello alla coda. Quando `lunga >= CORDA_MIN` mostra l'**anteprima del cappio**: riempimento del colore del giocatore con `globalAlpha = 0.13` e un tratteggio dal giocatore alla coda. È la mira del gioco: deve vedersi ma non coprire le pecore.
3. **Pecore** disegnate a mano: corpo di 5–6 cerchi bianchi con contorno scuro, muso `#3b3247`, zampette che si alternano quando corre; quella d'oro ha il vello `#ffd23f` e scintilla; il **caprone** è `#2b2438` con corna chiare, occhi rossi e sbuffi di fumo. Larghe circa `46` px. Se vuoi risparmiare lavoro a ogni fotogramma disegnale una volta su canvas creati con `document.createElement('canvas')` **dentro `crea(ctx)`**.
4. **Avatar**: `ctx.avatar(g, p.av, px, py, h, { pose, t: ctx.tempo, dir, espr })` con `h = 96` fino a 6 giocatori, `84` fino a 11, `74` oltre. Pose: `run` se si muove, `idle` da fermo, `hit` con `espr: 'stordito'` se è `ko`; chi è `legato` ha due o tre giri di corda del colore di chi l'ha preso e `espr: 'arrabbiato'`; chi è `immune` lampeggia. Nome con `ctx.etichetta` sotto i piedi. Ordina avatar e pecore per `y` crescente.
5. **Tiro del lazo**: all'evento `presa` fai partire un'animazione da `0.35 s` in cui il poligono si stringe verso il giocatore e le pecore scivolano dentro ruotando.

| Evento | Effetti e suoni (nomi reali) |
|---|---|
| tiro (sempre) | `ctx.sfx.whoosh()` |
| `presa`, `k >= 1` | una nota per pecora con `ctx.sfx.punto(i * 2)` a distanza di `0.05 s` (`ctx.dopo`), `ctx.fx.testo(px, py - 70, '+10', { colore, dim: 40 + k * 5 })`, `ctx.fx.particelle` bianche; con `k >= 5` anche `ctx.fx.scuoti(7)` e la scritta `GREGGE!` |
| `presa` a vuoto | `ctx.fx.testo(px, py - 60, 'Vuoto!', { colore: '#d6d3d1', dim: 34 })` |
| `legati` | `ctx.sfx.colpo(0.8)`, `ctx.fx.testo` con `LEGATO!` sulla vittima |
| `caprone` | `ctx.sfx.fallimento()`, `ctx.fx.scuoti(9)`, la corda si spezza in pezzetti, `ctx.fx.testo(px, py - 70, 'CRAC!', { colore: '#ff4d6d' })` |
| `transumanza` | `ctx.sfx.segnale()`, `ctx.fx.lampo('#ffb457', 0.25)`, banner `🌅 TRANSUMANZA! PUNTI DOPPI!` per 3 s |

6. **HUD**: `ctx.barraTempo(g, DURATA - t, DURATA, { w: 560, x: 56, y: 34 })` e in alto a destra i primi 3. Negli ultimi `10 s` al posto dei punti scrivi `🤫 Punteggi segreti!`.
7. **Ciclo**: manda `ctx.vista` già dentro `crea(ctx)`; il gioco parte con `inizia()`; in `aggiorna(dt)` usa `passo(mondo, Math.min(dt, 0.05))`; a `t >= DURATA` chiama una sola volta `ctx.fine({ punteggi, dettagli })`.

---

## 4. Ergonomia Touch e Feedback iOS — `public/games/lazo/phone.js`

Occhi sulla TV, telefono in verticale, stessa disposizione di `alveare/phone.js` (prefisso CSS `laz-`):
- **Fascia in alto** con sfondo `api.io.colore`: testo base `🐑 Gira attorno alle pecore!` e avvisi lampo.
- **Sinistra** (`flex: 1.35`): `api.widgets.joystick(zona, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri!' })`.
- **Destra** (`flex: 1`): `api.widgets.pulsante` rotondo **🪢 TIRA!** che al tocco manda `api.invia({ a: 1 })`. Ha due aspetti: **spento** (grigio, `Corda corta`) finché la corda non basta, **acceso** (verde brillante con un leggero battito) quando si può tirare. Se lo premi da spento trema e scrive `Corri ancora!`, senza mandare niente.

**Protocollo**
- `ctx.vista(id, { fase: 'attesa' | 'via', pronta: true | false, stato: null | 'ko' | 'legato', punti })`: mandala **solo quando cambia qualcosa**, non a ogni fotogramma.
- `ctx.invia(id, …)` per i lampi, ognuno con vibrazione **e** avviso visivo:
  - `{ presa: k, punti }` → `api.vibra([20, 20, 40])` e `🐑×4 = +10!` (con `k >= 5` tutta la fascia lampeggia d'oro);
  - `{ vuoto: 1 }` → `api.vibra(15)` e `Vuoto!`;
  - `{ caprone: 1 }` → `api.vibra([120, 50, 120])` e schermo rosso `🐐 CRAC! Il caprone!`;
  - `{ legato: 'Nome' }` → `api.vibra([80, 40, 80])` e `🪢 Ti ha preso Nome!`;
  - `{ preso: 'Nome' }` a chi ha legato qualcuno → `api.vibra([30, 20, 30])` e `😈 Hai legato Nome!`.
- `smonta()` chiama `joy.distruggi()` e ferma timer e `requestAnimationFrame`.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile: niente `cpu.livello`, `cpu.per`, `cpu.tra`, e neanche `cpu.reazione()` o `cpu.pensa()` (cambiano con il livello). Usa `cpu.num`, `cpu.prob`, `cpu.gauss`, `cpu.scegli`, `cpu.tratti` e `cpu.mem`. Marca il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Cervello già provato in simulazione (stato in `ctx.cpu(id).mem`, comandi sempre con `this.input(id, { j: [x, y] })` e `this.input(id, { a: 1 })`):
1. `ko` o `legato`: dimentica il piano.
2. **Senza bersaglio** (ogni `0.2–0.5 s`): pesca 6 pecore a caso e dà a ognuna un voto: `+1` per pecora entro `2.2` u (`+3` se d'oro), `-6` se c'è un caprone entro `4` u, `-0.16` per unità di distanza. Tiene la migliore, sceglie il verso (orario o antiorario) e un raggio `2.5–3.0` u.
3. **Avvicinati** finché è a `raggio + 0.4` dalla pecora (rinuncia dopo `4 s`).
4. **Gira**: direzione tangente al cerchio più una correzione verso il raggio giusto, `clamp((raggio - d) * 0.8, -0.8, 0.8)`. Tieni il centro ad almeno `3` u dal recinto. Somma l'angolo percorso.
5. Dopo `5.2–6.0` radianti **tira**. Prima guarda se nel cerchio è entrato un caprone: se ne accorge il `75%` delle volte e allora lascia perdere, altrimenti tira lo stesso e paga pegno.

---

## 6. Trappole già Note del Progetto

- **Nomi esatti di effetti e suoni**: nei test `ctx.fx` e `ctx.sfx` sono finti e accettano qualsiasi nome, nel browser un nome sbagliato blocca la partita. Esistono solo `fx`: `particelle, coriandoli, testo, anello, scuoti, lampo`; `sfx`: `click, bip, via, pop, entra, colpo(forza), splash, zap, sparo, moneta, ding, whoosh, lancio, tic, fallimento, fanfara, rullo(durata), boom, segnale, punto(i)`.
- `disegna(g)` viene chiamata già nel 3-2-1, **prima** di `inizia()`; dopo `ctx.fine` il gioco va avanti ancora `1,8 s`. In entrambi i casi non deve rompersi niente.
- La pausa ferma `aggiorna` e `ctx.tempo`, **non** `ctx.ora()`: misura il tempo sommando `dt`.
- In `host.js` come riempimenti usa solo colori, `createLinearGradient` e `createRadialGradient`; niente `Path2D` o `getImageData` (nei test il canvas è finto).
- Safari su iPhone ignora `navigator.vibrate`: ogni `api.vibra()` va sempre con un segnale visivo.

---

## 7. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: `'lazo'` in `ELENCO` e in `CONTROLLI`.
2. **`LEGGIMI.md`**: aggiungi `🐑 Lazo al Volo` nella voce **BOT DA CREARE / CALIBRARE** marcandolo **`una sola difficoltà`**; la riga nella tabella dei minigiochi; la sottosezione dedicata con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`; `test/lazo.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**: scheda tecnica di `🐑 Lazo al Volo (lazo)` in fondo alla **Sezione 2**, marcata **`una sola difficoltà`**; `lazo` nella **Matrice della Sezione 3** (famiglia *Pad Arcade Standard*); nella **Sezione 4** lo stato di `prompts-minigiochi/11-lazo.md` passa da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test `test/lazo.test.mjs`**:
   - `dentroPoligono`: quadrato in senso orario e antiorario, forma concava, corda che si incrocia;
   - `stendiCorda`: la lunghezza non supera mai `CORDA_MAX`, da fermi non cresce;
   - `tira`: prende tutte e sole le pecore dentro; punti `1/3/6/10/15/18`; pecora d'oro `+3`; doppio da `45 s`; rifiuta con corda corta, in ricarica, da `ko` o da `legato`;
   - caprone nel cappio: niente punti, `1,1 s` fermo, corda azzerata;
   - giocatore nel cappio: legato, perde al massimo `2` punti e mai sotto `0`, poi è immune;
   - partenze simmetriche per 3, 8 e 16 giocatori; numero di pecore sempre vicino all'obiettivo; stessa partita con lo stesso seme.
5. **Verifica completa**: `node --test test/lazo.test.mjs`, poi solo questo gioco nella prova con 3, 8 e 16 bot (PowerShell: `$env:GIOCHI='lazo'; node --test test/giochi.test.mjs; Remove-Item Env:GIOCHI`; bash: `GIOCHI=lazo node --test test/giochi.test.mjs`), poi `npm test` completo e verde. Infine avvia il server (`npm start`), apri `/schermo`, gioca una partita vera con i bot e guarda che le corde si leggano bene anche in 16, che le pecore vengano spinte nel cappio e che la transumanza cambi il finale. Alla fine ferma il server che hai avviato.
````
