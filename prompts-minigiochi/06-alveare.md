# Prompt per AI — Nuovo Minigioco 6: 🐝 Alveare Cadente (`alveare`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🐝 Alveare Cadente** (`id: 'alveare'`), un'arena di sopravvivenza 2.5D ad altissima tensione da salotto con **controllo standard (Joystick + pulsante 🚀 BALZO! con occhi 100% sulla TV)**, in cui l'intero pavimento è un grande favo di esagoni di miele che si incrinano e precipitano nel vuoto appena qualcuno li calpesta!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/spazzatutto/regole.js`, `public/games/spazzatutto/host.js` e `public/games/spazzatutto/phone.js` (proiezione arena 2.5D con ombre separate dagli avatar, parabola di salto `z > 0`, classifica per ordine di caduta e controller `widgets.joystick` + `widgets.pulsante` con tendina `.cd` e feedback visivo per iOS);
   - `public/games/sumo/host.js` (partenze simmetriche in cerchio da 3 a 16 giocatori e spintarelle fisiche elastiche);
   - `public/games/capro/host.js` (esempio di `bot(id, dt)` a **una sola difficoltà**);
   - `test/spazzatutto.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-alveare`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano**, **senza alcuna dipendenza npm** e **senza mai usare `window`** in `regole.js` o `host.js` (i test `test/giochi.test.mjs` girano in Node.js).

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/alveare/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'alveare',
  nome: 'Alveare Cadente',
  emoji: '🐝',
  colore: '#f59e0b',
  descrizione: 'Ogni esagono che tocchi crolla nel miele: taglia la strada agli altri e salta oltre i buchi!',
  comeSiGioca: [
    'Corri sull’alveare: ogni esagono che calpesti si incrina e precipita nel miele dopo meno di un secondo!',
    'Premi 🚀 BALZO per saltare oltre i buchi fino a un’altra isola: all’atterraggio incrini anche gli esagoni vicini!',
    'Negli ultimi 25 secondi gli esagoni caduti non ricrescono più: vince l’ultimo che resta in piedi!',
  ],
  controllo: 'balzo',
  crea,
};
```

In `public/games/index.js` aggiungi `'alveare'` in `ELENCO` e registra in `CONTROLLI`:
```js
balzo: { emoji: '🐝', nome: 'Joystick e balzo' },
```

### Perché questo minigioco è puro Mario Party
- **Zero camping possibile**: anche restare fermi incrina l'esagono sotto i piedi in `0,85 s`, costringendo tutti a muoversi e a pianificare traiettorie per "tagliare i ponti" agli amici!
- **Il pulsante `🚀 BALZO!` offensivo e difensivo**: non è un semplice salto sul posto, ma un tuffo in avanti ad arco che permette sia di **scavalcare fino a 2 esagoni mancanti** per raggiungere un'isola intatta, sia di generare un'onda d'urto all'atterraggio che **incrina a metà tempo i 6 esagoni adiacenti**, facendo sprofondare chi ti stava inseguendo!
- **Escalation in 2 atti (`65 secondi` totali)**:
  - `0 – 40 s` (**Miele Vivo**): dopo `1,5 s` di grazia iniziale al `"VIA!"`, gli esagoni caduti **ricrescono dal miele dopo `7,2 s`** (con `0,7 s` di bolle dorate di preavviso). Così in 12–16 giocatori l'arena non si svuota dopo 5 secondi ma crea isole dinamiche e rimonte continue.
  - `40 – 65 s` (**`🚨 CROLLO FINALE! NIENTE RICRESCITA!`**): suona l'allarme, gli esagoni precipitati **non ricrescono più** e da `48 s` in poi anche l'anello più esterno inizia a sgretolarsi progressivamente verso il centro per forzare lo scontro finale!

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/alveare/regole.js`

Mantieni `regole.js` 100% puro (zero canvas, zero rete, zero `window`) ed esporta costanti e funzioni testabili:

1. **Geometria Esagonale Assiale `(q, r)` (*pointy-top*)**:
   - `DURATA = 65`, `T_GRAZIA = 1.5`, `T_CROLLO_FINALE = 40`, `T_SGRETOLA_BORDO = 48`.
   - `R_ANELLI` in base al numero di giocatori `n`: `raggioAlveare(n) = n <= 8 ? 5 : 6` (`91` celle per 3–8 giocatori, `127` celle per 9–16 giocatori).
   - `LATO_HEX = 1.0` (unità logica). Distanza assiale dal centro: `distHex(q, r) = (Math.abs(q) + Math.abs(q + r) + Math.abs(r)) / 2`. Appartengono all'alveare tutte le coppie intere `(q, r)` con `distHex(q, r) <= R`.
   - Conversioni pure:
     - `hexAPiano(q, r)` → `{ x: LATO_HEX * Math.sqrt(3) * (q + r / 2), y: LATO_HEX * 1.5 * r }`.
     - `pianoAHex(x, y)` → coordinate frazionarie `(qf, rf)` arrotondate con **arrotondamento cubico esatto** (`cubeRound(qf, rf)` che garantisce `q + r + s = 0`).
     - `viciniHex(q, r)` → i 6 vicini assiali `[(q+1,r), (q-1,r), (q,r+1), (q,r-1), (q+1,r-1), (q-1,r+1)]`.
2. **Equità Geometrica delle Partenze (3–16 giocatori)**:
   - `creaPartita(ids, seme)` distribuisce gli `n` giocatori su un **cerchio chiuso** di raggio `rSpawn = R * LATO_HEX * Math.sqrt(3) * 0.58`, assegnando ciascuno al centro dell'esagono distinto più vicino all'angolo `a_i = -Math.PI / 2 + (i * TAU) / n` (tutti alla stessa distanza dal centro e dal bordo, rivolti verso il centro, nessun posto avvantaggiato!).
3. **Ciclo di Vita degli Esagoni**:
   - Ogni cella `chiaveHex(q, r) = "${q},${r}"` ha `{ q, r, anello, stato: 'intatto' | 'incrinato' | 'caduto', timer: 0, definitivo: false }`.
   - `T_INCRINA = 0.85` s (tempo tra il primo passo sopra e il crollo); `T_URTO_BALZO = 0.42` s (tempo ridotto per i 6 esagoni vicini all'atterraggio di un balzo); `T_RICRESCITA = 7.2` s.
   - `incrinaEsagono(cella, tempoInnesco = T_INCRINA)`: se `stato === 'intatto'` passa a `'incrinato'` con `timer = tempoInnesco`; se già `'incrinato'`, riduce `timer = Math.min(timer, tempoInnesco)`.
   - Quando `timer <= 0` in `'incrinato'`, passa a `'caduto'` (`evento: 'crollo'`). Se `mondo.t >= T_CROLLO_FINALE` (o `definitivo === true`), non ricresce più; altrimenti imposta `timer = T_RICRESCITA` e a `0` torna `'intatto'`.
   - Da `t >= T_SGRETOLA_BORDO`, usando `seeded(seme)` incrina gradualmente le celle superstiti dell'anello esterno (`anello === R`, poi `R - 1` dopo `57 s`) al ritmo di ~3 celle al secondo così nessuno resta isolato su un angolo irraggiungibile.
4. **Fisica Giocatori, Coyote Time e `🚀 BALZO!`**:
   - A terra (`z === 0`): velocità `VEL_CORSA = 4.6` u/s nella direzione del joystick `(jx, jy)` clampata a modulo `<= 1`. Collisione morbida spalla-a-spalla tra giocatori alla stessa quota (`R_GIOC = 0.42` u, spinta elastica leggera così nella calca ci si disturba senza incastrarsi).
   - Se `mondo.t >= T_GRAZIA` e il giocatore è a terra (`z === 0`):
     - Controlla l'esagono `(q, r) = pianoAHex(g.x, g.y)`: se esiste ed è `'intatto'` o `'incrinato'`, azzera `g.fuoriDa = 0` e chiama `incrinaEsagono(cella, T_INCRINA)`.
     - Se la cella non esiste o è `'caduto'`, incrementa `g.fuoriDa += dt`: solo se `g.fuoriDa >= 0.09` s (*coyote time* per perdonare chi sfiora uno spigolo tra due esagoni contigui!) il giocatore precipita nel miele (`g.vivo = false`, `g.ordineCaduta = ++mondo.caduti`, `g.tCaduta = mondo.t`).
   - **`avviaBalzo(mondo, id)`**:
     - Consentito se `g.vivo`, `g.z === 0` e `g.ricaricaBalzo <= 0`.
     - Imposta `g.tBalzo = 0`, `DURATA_BALZO = 0.42` s, `RICARICA_BALZO = 1.7` s, direzione fissata `(g.dirX, g.dirY)` (normalizzata dall'ultimo movimento, o verso il centro se fermo), velocità orizzontale costante durante il volo `VEL_BALZO = 7.8` u/s (percorre `~3.28` u, scavalcando fino a 2 celle vuote!) e quota `g.z = 4 * 1.35 * u * (1 - u)` con `u = g.tBalzo / DURATA_BALZO`.
     - Mentre `g.z > 0` il giocatore **non cade nei buchi** e **non incrina gli esagoni sorvolati**.
     - All'atterraggio (`g.tBalzo >= DURATA_BALZO`, `g.z = 0`): se atterra su un esagono valido lo incrina (`T_INCRINA`), incrina tutti i `viciniHex(q, r)` validi a `T_URTO_BALZO = 0.42` s e imprime una piccola spinta radiale (`impulso = 3.6` u/s entro raggio `1.25` u) agli avversari a terra lì accanto (`evento: 'atterraggio'`).
5. **Fine Partita e Classifica `classificaFinale(mondo)`**:
   - Finisce quando `vivi <= 1` (dopo `0.9 s` di respiro scenico) oppure a `mondo.t >= DURATA`.
   - Restituisce `{ gruppi, dettagli }` ordinando prima tutti i giocatori ancora `vivo === true` (1° posto a pari merito se più d'uno resiste fino a `65 s`!), poi i caduti in ordine decrescente di `tCaduta` (raggruppando a pari merito chi è caduto nello stesso frame `|tA - tB| < 1e-6`), con dettaglio `"🏆 Sopravvissuto!"` o `"🍯 Caduto a ${tCaduta.toFixed(1)} s"`.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/alveare/host.js`

1. **Proiezione 2.5D Leggibilissima**:
   - Disegna sullo sfondo un caldo calderone/lago di **miele ambrato ribollente** (gradiente `#451a03` → `#78350f` con lente onde dorate concentriche e bollicine animate).
   - Proietta il piano logico `(x, y)` sul canvas `1920×1080` centrato in `(CX = 960, CY = 575)` con schiacciamento prospettico `SY = 0.76` e scala `SCALA` adattata a `R_ANELLI` (es. `SCALA = R_ANELLI === 5 ? 54 : 46` px per unità logica) così tutto l'alveare riempie splendidamente lo schermo lasciando spazio all'HUD in alto.
   - **Disegno 3D degli Esagoni** (ordinati per `r` crescente / `y` crescente dal fondo verso chi guarda per un corretto *painter's algorithm*!):
     - Ogni esagono presente ha uno **spessore laterale 3D** (`16 px` sotto la faccia superiore, colore ambra scuro `#b45309`) e la faccia superiore esagonale smussata:
       - `'intatto'`: giallo-oro caldo (`#fbbf24`, bordo interno chiaro `#fde68a`).
       - `'incrinato'`: vira da arancio (`#f97316`) a rosso vivo (`#ef4444`) al calare di `timer`, **vibra** con piccolo jitter `(sin, cos)` e mostra **crepe scure ramificate** dal centro verso i lati!
       - `'caduto'` in fase di pre-ricrescita (`timer < 0.7 s` prima di tornare): disegna nel buco un anello dorato tratteggiato che sale con bollicine di miele.
       - Quando un esagono crolla, fallo scivolare giù rimpicciolendosi per `0.28 s` con `sfx.pop()`!
2. **Avatar, Ombre, Effetti e Suoni Reali**:
   - Disegna sempre l'**ombra scura sul piano `z = 0`** sotto la verticale `(px, py)` (più piccola quando `g.z > 0`, così durante il `🚀 BALZO` si legge chiaramente dove atterrerà!).
   - Disegna i giocatori vivi ordinati per `py` con `ctx.avatar(g, p.av, px, py - g.z * 52, hAvatar, { pose, t: ctx.tempo, dir, espr })` (`hAvatar` scalato tra `78` per 3–6 giocatori e `62` per 13–16) + `ctx.etichetta(g, p.nome, px, py + 20, p.colore)`:
     - `pose: 'jump'` durante il balzo (`g.z > 0`), `'run'` se corre, `'idle'` da fermo, `'cheer'` per il vincitore a fine partita;
     - all'atterraggio del balzo: `ctx.fx.anello(px, py, { r: 16, max: 95, colore: '#fde047', vita: 0.35 })`, `ctx.fx.particelle(...)` e `ctx.sfx.colpo(0.7)`;
     - quando un giocatore cade in un buco: animazione rapida di tuffo nel miele con `ctx.sfx.splash()`, `ctx.fx.particelle(px, py, { n: 22, colori: ['#fbbf24', '#f59e0b', '#fef3c7'] })`, `ctx.fx.testo(px, py - 30, 'SPLASH! 🍯', { colore: '#fde68a', dim: 40 })`, `ctx.vista(p.id, { fase: 'caduto' })`.
   - A `t = 40 s` (**Crollo Finale**): `ctx.sfx.segnale()`, `ctx.fx.scuoti(10)`, `ctx.fx.lampo('#f97316', 0.22)` e banner in alto **`🚨 CROLLO FINALE! GLI ESAGONI NON RICRESCONO PIÙ!`**.
   - **HUD in alto**: `ctx.barraTempo(g, Math.max(0, DURATA - mondo.t), DURATA)` + contatore compatto `🐝 In piedi: X / N`.
   - **Compatibilità con `test/giochi.test.mjs`**: manda `ctx.vista('*', { fase: 'attesa' })` già dentro `crea(ctx)` (e `{ fase: 'via' }` in `inizia()`), non rompere `disegna(g)` se chiamata prima di `inizia()` o nei 20 frame dopo `ctx.fine(...)`, e non usare mai `window`.

---

## 4. Ergonomia Touch e Feedback iOS — `public/games/alveare/phone.js`

Occhi 100% sulla TV (modellato su `public/games/spazzatutto/phone.js` e `public/games/bottino/phone.js`):
- Fascia di stato superiore col colore del giocatore `api.io.colore` (`"🐝 Non fermarti! Gli esagoni crollano!"`, oppure avvisi lampo ben visibili per iOS).
- Sotto, layout flex a due colonne con `padding-bottom: calc(16px + env(safe-area-inset-bottom))`:
  - Sinistra (`flex: 1.35`): `api.widgets.joystick(elJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Corri!' })`.
  - Destra (`flex: 1`): grande bottone rotondo `api.widgets.pulsante` **`🚀 BALZO!`** con overlay `.cd` (`transform: scaleY(...)` aggiornato in `requestAnimationFrame` su `RICARICA_BALZO = 1.7 s`).
- Protocollo messaggi & feedback iOS (`api.vibra` **sempre** abbinato a feedback visivo!):
  - Tocco su `🚀 BALZO!`: `api.invia({ b: 1 })`, `api.vibra(18)`.
  - `messaggio({ balzo: 1 })`: avvia la tendina di ricarica `1.7 s` e mostra `"🚀 BALZO!"` nella barra superiore.
  - `messaggio({ spinto: 1 })`: `api.vibra([40, 25, 40])` + lampo visivo `"💥 Onda d'urto!"`.
  - `aggiorna({ fase: 'caduto' })`: `api.vibra([90, 40, 140])` + schermata ambrata `"🍯 Sei finito nel miele! Guarda chi vince sulla TV"` disabilitando i controlli.
  - Pulisci `cancelAnimationFrame` e `joy.distruggi()` in `smonta()`.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Implementa in `bot(id, dt)` un **unico cervello semplice, onesto e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile (non usare `cpu.livello`, `cpu.per` o `cpu.tra`: usa `ctx.cpu(id).mem` solo come memoria locale del bot). Marca esplicitamente il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Logica consigliata (circa 25–30 righe, `O(1)` al frame):
- Se il bot non è vivo o è in volo (`g.z > 0`), esci subito.
- Ripianifica solo ogni `0.14–0.22 s` (`m.tPensa -= dt`):
  - Valuta `8` direzioni candidate attorno a `(g.x, g.y)` guardando i punti a distanza `1.1`, `2.2` e `3.2` unità: assegna punteggio alto agli esagoni `'intatto'`, medio agli `'incrinato'` con buon timer residuo, molto negativo ai buchi `'caduto'` o fuori bordo, con una leggera preferenza verso il centro quando `t > 45 s` e un piccolo rumore casuale `±0.25` così i 16 bot non marciano in fila indiana.
  - Se l'esagono sotto i piedi sta per crollare (`timer < 0.34 s`) oppure a `1.1` u nella direzione migliore c'è un buco `'caduto'`, controlla se a `~3.2` u in una delle 8 direzioni c'è un esagono `'intatto'` e `g.ricaricaBalzo <= 0`: in tal caso orienta il joystick in quella direzione e invia `{ b: 1 }` (`🚀 BALZO!`)!

---

## 6. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: aggiungi `'alveare'` a `ELENCO` e `'balzo'` a `CONTROLLI` (mantenendo tutti gli altri giochi presenti).
2. **`LEGGIMI.md`**:
   - Aggiungi `🐝 Alveare Cadente` nella riga **BOT DA CREARE / CALIBRARE** specificando esplicitamente **`una sola difficoltà`**;
   - Aggiungi la riga di `🐝 Alveare Cadente` nella tabella dei minigiochi, la sua sottosezione descrittiva (con il box `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`) e la voce di `test/alveare.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**:
   - Aggiungi la scheda tecnica completa di `🐝 Alveare Cadente (alveare)` in fondo alla **Sezione 2** marcandolo esplicitamente **`una sola difficoltà`**;
   - Inserisci `'alveare'` nella **Matrice della Sezione 3** (famiglia *Pad Arcade Standard*);
   - Nella tabella della **Sezione 4 ("Idee in Cantiere")**, aggiorna la riga di `prompts-minigiochi/06-alveare.md` da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test unitari `test/alveare.test.mjs`**:
   - Verifica conversione `hexAPiano` ↔ `pianoAHex`, conteggio esagoni (`91` per `R=5`, `127` per `R=6`) e partenze simmetriche equidistanti per 3, 8 e 16 giocatori;
   - Verifica che calpestare un esagono (dopo `T_GRAZIA`) lo incrini e lo faccia crollare dopo `0.85 s`, che prima di `40 s` ricresca e dopo `40 s` non ricresca più;
   - Verifica che durante `🚀 BALZO` (`z > 0`) si sorvolino i buchi senza cadere e che l'atterraggio incrini i 6 esagoni adiacenti;
   - Verifica `classificaFinale` con sopravvissuti a pari merito e ordine inverso di caduta.
5. **Verifica completa**:
   - Esegui `node --test test/alveare.test.mjs`, `GIOCHI=alveare node --test test/giochi.test.mjs` (3, 8 e 16 bot) e `npm test` completo (100% verde).
   - Avvia il server (`npm start`), apri `/schermo` nel browser, lancia una partita di *Alveare Cadente* con i bot per verificare resa 2.5D, crepe, balzi, tuffi nel miele e crollo finale, poi ferma il server.
````
