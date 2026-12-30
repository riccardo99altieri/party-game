# Prompt per AI — Nuovo Minigioco 10: 🥁 Maestro del Ritmo (`ritmo`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🥁 Maestro del Ritmo** (`id: 'ritmo'`), una sfida musicale *Call & Response* (ascolta e ripeti a tempo!) per 3–16 giocatori in un grande teatro al neon, con un **controller fantasioso a 4 Tamburi Musicali Luminosi sul telefono** sincronizzato al millisecondo con l'orologio di rete `ctx.ora()` ↔ `api.ora()` e con le note WebAudio `ctx.sfx.punto(i)`!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` (inclusa la regola: **la TV pubblica non deve rivelare le mosse segrete altrui mentre si gioca**) e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/fuoco/host.js` e `public/games/fuoco/phone.js` (uso dell'orologio sincronizzato `ctx.ora()` e `api.ora()` sul `pointerdown` del telefono per misurare i tempi al millisecondo annullando qualsiasi jitter del Wi-Fi!);
   - `public/host/audio.js` (`sfx.punto(i)` che suona le note cromatiche sopra il Do `523 Hz`, più `sfx.tic()`, `sfx.fanfara()`, `sfx.fallimento()`);
   - `public/games/capro/host.js` (esempio di `bot(id, dt)` a **una sola difficoltà**);
   - `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-ritmo`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano**, **senza alcuna dipendenza npm** e **senza mai usare `window`** in `regole.js` o `host.js` (né microfono!).

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/ritmo/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'ritmo',
  nome: 'Maestro del Ritmo',
  emoji: '🥁',
  colore: '#ec4899',
  descrizione: 'Ascolta e memorizza la frase musicale del Maestro sulla TV, poi suonala a tempo sui 4 tamburi del telefono!',
  comeSiGioca: [
    'Guarda e ascolta il Maestro sulla TV mentre suona una sequenza sui 4 strumenti colorati',
    'Al segnale "TOCCA A VOI!", ripeti la stessa sequenza e lo stesso ritmo sui 4 pad del tuo telefono!',
    'Nota giusta a tempo perfetto = +3 punti (+3 bonus Assolo Perfetto): 5 round con Gran Finale a punti ×1,5!',
  ],
  controllo: 'ritmo',
  crea,
};
```

In `public/games/index.js` aggiungi `'ritmo'` in `ELENCO` e registra in `CONTROLLI`:
```js
ritmo: { emoji: '🥁', nome: 'Quattro tamburi a tempo' },
```

### Perché questo minigioco colma uno spazio unico del catalogo
Non esiste ancora nessun gioco musicale/ritmico nel Party Game!
- **Accessibile anche a volume basso o per chi è daltonico**: ogni strumento dei 4 ha contemporaneamente **colore distinto + forma/emoji + posizione fissa `2×2` + nota dell'accordo maggiore di Do**:
  - Pad `0` (in alto a sinistra): **🔴 Rosso · `🥁` Tamburo · `▲`** → `sfx.punto(0)` (Do)
  - Pad `1` (in alto a destra): **🟡 Giallo · `🎺` Tromba · `●`** → `sfx.punto(4)` (Mi)
  - Pad `2` (in basso a sinistra): **🟢 Verde · `🎹` Synth · `■`** → `sfx.punto(7)` (Sol)
  - Pad `3` (in basso a destra): **🔵 Azzurro · `🔔` Campana · `★`** → `sfx.punto(12)` (Do alto)
  Qualsiasi frase generata da `seeded(seme)` su queste 4 note suona **sempre armoniosa e orecchiabile**!
- **Zero vantaggio/svantaggio di ping Wi-Fi**: come in *Mezzogiorno di Fuoco*, l'host comunica l'istante sincronizzato `tZero` di inizio battuta (`ctx.ora()`) e il telefono timbra ogni tocco con `api.ora()` nell'istante esatto del `pointerdown`!
- **Anti-copia in salotto**: mentre i giocatori suonano, sulla TV gli avatar battono a tempo con note bianche neutre `♪` **senza mai mostrare quale dei 4 colori hanno premuto**, svelando i giudizi (`🌟 ASSOLO PERFETTO!`, `👍 BUONO`, `💨 STECCA!`) solo a battuta conclusa!

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/ritmo/regole.js`

Mantieni `regole.js` 100% puro (zero canvas, zero rete, zero `window`) ed esporta:

1. **Struttura dei 5 Round Progressivi (~62 secondi totali)**:
   - `STRUMENTI`: array dei 4 pad con `{ id: 0..3, nome, emoji, simbolo, colore, nota: [0, 4, 7, 12][i] }`.
   - `ROUNDS` (`5` round):
     - Round 1: `bpm = 110`, `numNote = 3`, pattern regolari in quarti (es. `[0, 1, 2]`), `molt = 1`
     - Round 2: `bpm = 114`, `numNote = 4`, pattern in quarti `[0, 1, 2, 3]`, `molt = 1`
     - Round 3: `bpm = 116`, `numNote = 4`, introduce **1 sincope in ottavi** (es. `[0, 1, 1.5, 2.5]` oppure `[0, 0.5, 1.5, 2.5]`), `molt = 1`
     - Round 4: `bpm = 120`, `numNote = 5`, pattern ritmico vivace (es. `[0, 1, 2, 2.5, 3.5]` o `[0, 0.5, 1.5, 2.5, 3.5]`), `molt = 1`
     - Round 5 (**`🌟 GRAN FINALE BIS!`**): `bpm = 124`, `numNote = 6`, pattern da gran concerto (es. `[0, 0.5, 1.5, 2.5, 3, 4]`), **`molt = 1.5`**!
   - `generaProgramma(seme)` costruisce deterministicamente le 5 frasi `{ bpm, msBeat: 60000 / bpm, durataBattutaBeats, molt, note: [{ pad: 0..3, beat }] }` evitando 4 note tutte uguali nello stesso round così ogni frase è varia e divertente.
2. **Valutazione Pura al Millisecondo `valutaEsecuzione(frase, tocchi, tZero)`**:
   - `tocchi` è la lista ordinata cronologicamente dei tap ricevuti dal giocatore durante la finestra di esecuzione (`{ pad, t }`, accettando al massimo `frase.note.length + 2` tocchi per round).
   - Finestre di tolleranza rispetto a `tAtteso = tZero + nota.beat * frase.msBeat`:
     - `FINESTRA_PERFETTO = 95` ms → **`'perfetto'` (`+3` pt base)**
     - `FINESTRA_BUONO = 220` ms → **`'buono'` (`+2` pt base)**
     - `FINESTRA_QUASI = 380` ms → **`'quasi'` (`+1` pt base)**
   - Algoritmo di matching ordinato e pulito:
     - Scorri le `K` note di `frase.note` in ordine: per la nota `i`, cerca il tocco non ancora assegnato più vicino a `tAtteso` con `|tocco.t - tAtteso| <= FINESTRA_QUASI`.
     - Se trovato: marca quel tocco come usato; se `tocco.pad === nota.pad` assegna `'perfetto' | 'buono' | 'quasi'` in base a `|dt|`, altrimenti `'errore'` (`0 pt`, colore sbagliato!). Se nessun tocco cade nella finestra, la nota è `'mancata'` (`0 pt`).
     - Eventuali tocchi extra rimasti non associati a nessuna nota (chi pesta tutti i tamburi a caso!) contano come `tocchiExtra` e tolgono `1 pt` ciascuno dal subtotale del round (il punteggio del singolo round non scende comunque mai sotto `0`!).
     - **Bonus `🔥 ASSOLO PERFETTO` (`+3 pt` prima del moltiplicatore)**: assegnato se **tutte e `K` le note** sono `'perfetto'` o `'buono'` E `tocchiExtra === 0`!
     - Punteggio finale del round = `Math.round(Math.max(0, subtotale + bonusAssolo) * frase.molt)`.
     - Restituisce `{ puntiRound, esitiNote, perfetti, assolo, tocchiExtra }`.
3. **Classifica e Spareggio**:
   - Punteggio classifica = `puntiTotali + perfettiTotali * 0.01` (a parità di punti vince chi ha centrato più note **`PERFETTO`** al millisecondo!), dettaglio `fmt`: `"${puntiTotali} pt (${perfettiTotali} perfetti)"`.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/ritmo/host.js`

1. **Palcoscenico Teatrale al Neon**:
   - Sfondo da grande show musicale serale (`#140826` → `#2e104d`) con tendoni di velluto laterali, fasci di riflettori animati e pavimento lucido del palco.
   - Al centro del palco: il **Maestro Direttore** (un simpatico robot-direttore con cilindro e bacchetta luminosa che batte il tempo a ogni quarto!) circondato dai **4 Grandi Strumenti/Tamburi da Palco** (`🔴 🥁 ▲`, `🟡 🎺 ●`, `🟢 🎹 ■`, `🔵 🔔 ★`) disposti nella **stessa identica geometria `2×2`** che i giocatori hanno sul telefono, così la corrispondenza visiva TV ↔ Telefono è istantanea!
   - Sotto la ribalta, una **Barra-Spartito Ritmica Orizzontale** con pallina-metronomo rimbalzante:
     - Durante **`'ascolta'`**: dopo `2` battiti di conteggio (`"ASCOLTA IL MAESTRO!"`), mentre la pallina tocca ciascuna nota della frase il relativo tamburo sul palco esplode di luce, si ingrandisce con un anello colorato e suona **`ctx.sfx.punto(strumento.nota)`**! Sulla barra compaiono i dischetti colorati delle note appena suonate.
     - Durante il ponte **`'ponte'` (`2` battiti: `"PRONTI… TOCCA A VOI!"` con `ctx.sfx.tic()`)**: i colori sulla barra-spartito sfumano diventando **sagome grigie/bianche neutre `?`** (le posizioni ritmiche dei battiti restano visibili sulla barra per aiutare il senso del ritmo, ma **i colori da ricordare spariscono**!).
     - Durante **`'suona'`**: la pallina-metronomo percorre di nuovo la barra battendo discretamente i quarti (`ctx.sfx.tic()`). In platea/gradinata (disposta ad anfiteatro per `3..16` giocatori con `ctx.avatar` + `ctx.etichetta`), ogni volta che un giocatore tocca un pad sul telefono il suo avatar fa un saltello ritmico con una notina **bianca neutra `♪`** (MAI il colore premuto, zero sbirciate!).
     - Durante **`'esito'` (`2,2 s`)**: la barra-spartito riaccende la soluzione vera; chi ha fatto **🔥 Assolo Perfetto** brilla d'oro in `pose: 'cheer'` con `ctx.fx.particelle` e `ctx.sfx.fanfara()` / `ctx.sfx.moneta()`, chi ha fatto punti medi sorride (`+X`), chi ha fatto `0` va in `pose: 'hit'` con una nuvoletta stonata!
   - Nel **Round 5**: luci stroboscopiche dorate e banner **`🌟 ROUND 5: GRAN FINALE BIS! PUNTI ×1,5!`**.
   - **Sicurezza anti-cheat di rete**: non inviare MAI `frase.note` ai telefoni durante `'ascolta'` o `'suona'`! Ai telefoni manda solo `{ fase: 'suona', round, numNote, tZero, durataMs, bis }` via `ctx.vista`.
   - Manda `ctx.vista('*', { fase: 'ascolta', round: 1 })` già in `crea(ctx)` e non usare mai `window`.

---

## 4. Console a 4 Tamburi e Feedback iOS — `public/games/ritmo/phone.js`

- **Layout Strumento Musicale `2×2` a Tutto Schermo**:
  - Fascia superiore compatta col colore giocatore `api.io.colore`: mostra `🥁 Punti: X · Round Y/5` e gli indicatori dei tocchi del round corrente (`● ● ○ ○`).
  - Griglia `2×2` con gap generoso (`12px`) e `padding-bottom: calc(16px + env(safe-area-inset-bottom))` che contiene i **4 Pad Giganti**:
    - Alto-SX: **🔴 `🥁` `▲`** (`#ef4444`)
    - Alto-DX: **🟡 `🎺` `●`** (`#eab308`)
    - Basso-SX: **🟢 `🎹` `■`** (`#22c55e`)
    - Basso-DX: **🔵 `🔔` `★`** (`#0284c7`)
  - Durante `fase === 'ascolta'`: i 4 pad sono attenuati/bloccati con un badge centrale semitrasparente **`👀 Guarda e ascolta il Maestro sulla TV!`**.
  - Durante `fase === 'suona'`: i 4 pad si accendono pronti al tocco!
    - Su **`pointerdown`** (mai `click`, per avere zero ritardo!): cattura immediatamente `const t = api.ora()`, invia `api.invia({ p: idx, t })`, chiama `api.vibra(16)` e innesca subito una **pulsazione neon + onda circolare bianca** sul pad toccato (feedback visivo istantaneo su iOS/iPhone!) accendendo il pallino `●` successivo nella barra in alto.
  - Durante `fase === 'esito'` (o tramite `messaggio({ puntiRound, assolo, perfetti })`):
    - Se `assolo`: `api.vibra([30, 30, 70])` + banner brillante **`🔥 ASSOLO PERFETTO! +X pt`**;
    - Se `puntiRound > 0`: `api.vibra(25)` + **`🎵 +X punti!` (`Y perfetti`)**;
    - Se `puntiRound === 0`: `api.vibra([80, 40, 80])` + **`💨 Stecca! Preparati al prossimo round`**.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Implementa in `bot(id, dt)` un **unico cervello semplice, umano e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile (niente `cpu.livello`, `cpu.per` o `cpu.tra`). Marca esplicitamente il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Logica consigliata (leggerissima: pianifica una volta sola per round!):
- All'inizio della fase `'suona'` del round `r` (quando `m.roundPianificato !== r`):
  - Salva `m.roundPianificato = r` e costruisce la coda `m.coda = []` scorrendo le `K` note della frase appena mostrata sulla TV:
    - Con probabilità `~83%` ricorda il `pad` giusto, altrimenti (`17%`, leggermente più probabile sulle ultime note) sceglie un pad sbagliato a caso (o nel `5%` dei casi salta la nota);
    - Calcola il timestamp del tocco `tTap = tZero + nota.beat * frase.msBeat + cpu.gauss() * 110` (dispersione umana credibile a cavallo tra *Perfetto* e *Buono*, con qualche *Quasi*!).
- Durante `'suona'`, a ogni frame controlla se il primo elemento di `m.coda` ha `tTap <= ctx.ora()`: se sì, lo estrae e chiama `this.input(id, { p: item.pad, t: item.tTap })`!

---

## 6. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: aggiungi `'ritmo'` a `ELENCO` e `'ritmo'` a `CONTROLLI`.
2. **`LEGGIMI.md`**:
   - Aggiungi `🥁 Maestro del Ritmo` nella lista **BOT DA CREARE / CALIBRARE** marcandolo esplicitamente **`una sola difficoltà`**;
   - Aggiungi la riga nella tabella dei minigiochi, la sottosezione descrittiva (con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`) e `test/ritmo.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**:
   - Aggiungi la scheda tecnica di `🥁 Maestro del Ritmo (ritmo)` in fondo alla **Sezione 2** marcandolo **`una sola difficoltà`**;
   - Inserisci `'ritmo'` nella **Matrice della Sezione 3** e aggiorna/rimuovi il punto corrispondente negli "Spazi Creativi Aperti" (*Ritmo musicale / Imitazione a tempo*);
   - Nella **Sezione 4**, cambia lo stato di `prompts-minigiochi/10-ritmo.md` da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test unitari `test/ritmo.test.mjs`**:
   - Verifica determinismo di `generaProgramma(seme)` sui 5 round crescenti (`3, 4, 4, 5, 6` note, moltiplicatore `1.5` al 5° round e pad sempre in `0..3`);
   - Verifica `valutaEsecuzione`: tocchi esatti entro `±95 ms` danno `+3` per nota + `+3` di bonus *Assolo Perfetto*; tocchi entro `±220 ms` danno `+2`; tocchi entro `±380 ms` danno `+1`; pad errato o fuori finestra dà `0` e annulla l'Assolo; spam di tocchi extra penalizza senza mai scendere sotto `0`;
   - Verifica il moltiplicatore `×1.5` del Gran Finale e lo spareggio basato sul numero di note *Perfetto*.
5. **Verifica completa**:
   - Esegui `node --test test/ritmo.test.mjs`, `GIOCHI=ritmo node --test test/giochi.test.mjs` (3, 8 e 16 bot) e `npm test` completo (100% verde).
   - Avvia il server (`npm start`), apri `/schermo` nel browser, ascolta e osserva una partita intera con i bot verificando il Maestro, le note `sfx.punto`, la barra-spartito e la segretezza dei colori durante l'esecuzione, poi ferma il server.
````
