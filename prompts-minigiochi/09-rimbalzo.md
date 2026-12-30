# Prompt per AI — Nuovo Minigioco 9: ☄️ Rimbalzo Rovente (`rimbalzo`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **☄️ Rimbalzo Rovente** (`id: 'rimbalzo'`), un esplosivo *Pinball-Dodgeball* d'arena per 3–16 giocatori senza eliminazioni anticipate (`60 secondi` tutti in campo fino all'ultimo istante!), con **controllo standard (Joystick + un unico pulsante contestuale `☄️ TIRA / 🛡️ PARATA` con occhi 100% sulla TV)**: raccogli le Sfere Cometa e scagliale di sponda sulle 8 pareti elastiche dell'ottagono, oppure — se sei a mani vuote — premi col giusto tempismo per **PARARE e rispedire indietro a velocità turbo** un tiro nemico!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/bottino/regole.js`, `public/games/bottino/host.js` e `public/games/bottino/phone.js` (arena tutti-contro-tutti a punti da 3 a 16 giocatori, partenze simmetriche in cerchio, controller `widgets.joystick` + `widgets.pulsante` con tendina `.cd` e feedback visivo per iOS);
   - `public/games/bocce/host.js` (equità perfetta della disposizione circolare attorno al centro);
   - `public/games/capro/host.js` (esempio di `bot(id, dt)` a **una sola difficoltà**);
   - `test/bottino.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-rimbalzo`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano**, **senza alcuna dipendenza npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/rimbalzo/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'rimbalzo',
  nome: 'Rimbalzo Rovente',
  emoji: '☄️',
  colore: '#8b5cf6',
  descrizione: 'Scaglia le sfere cometa di sponda contro gli amici o rispediscile al mittente con una Parata Turbo!',
  comeSiGioca: [
    'Raccogli una sfera spenta e premi ☄️ TIRA per scagliarla: rimbalza fino a 3 volte sulle pareti dell’ottagono!',
    'A mani vuote, premi 🛡️ PARATA proprio mentre una sfera nemica ti arriva addosso per rispedirla indietro a velocità turbo!',
    'Colpo diretto +2, di sponda o in parata +3, colpito -1: negli ultimi 15 secondi entra la Maxi-Cometa d’Oro che vale doppio!',
  ],
  controllo: 'parata',
  crea,
};
```

In `public/games/index.js` aggiungi `'rimbalzo'` in `ELENCO` e registra in `CONTROLLI`:
```js
parata: { emoji: '☄️', nome: 'Joystick, tiro e parata' },
```

### Perché questo minigioco completa il catalogo Arcade
Nel catalogo attuale ci sono spinte corpo-a-corpo (`sumo`, `bottino`) e schivate ambientali (`librone`, `spazzatutto`, `alveare`), ma **mancava completamente una battaglia di proiettili a rimbalzo e contro-riflessi**!
- **Nessuno guarda da fuori**: invece di eliminare chi viene colpito, è una rissa a punti di `60 secondi` in cui tutti e 3–16 i giocatori restano protagonisti fino al gong!
- **Geometria da Flipper + Contro-Parata**:
  - Tirare di **sponda** contro una delle 8 pareti al neon dell'ottagono sorprende chi ti dà le spalle e vale **`+3 pt`** invece di `+2 pt`!
  - Se non hai una sfera e vedi arrivare un bolide, hai il dilemma istantaneo: **scartare di lato col joystick** oppure **rischiare `🛡️ PARATA` (`0,28 s` di finestra)** per rubare il colpo, rispedirlo a **`1,4×` velocità** e prenderti **`+3 pt`**?!
  - Negli **ultimi `15 secondi`** il cannone centrale spara in campo anche la **🌟 Maxi-Cometa d'Oro** (più grossa, scia dorata, tutti i suoi punti valgono **doppio**: `+4` diretto, `+6` di sponda o parata!) per ribaltoni clamorosi sul filo di lana!

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/rimbalzo/regole.js`

Mantieni `regole.js` 100% puro (zero canvas, zero rete, zero `window`) ed esporta:

1. **Arena Ottagonale Regolare Simmetrica**:
   - `DURATA = 60`, `T_COMETA_ORO = 45` (ultimi `15 s`).
   - Centro in `(0, 0)`, apotema dell'ottagono regolare `APOTEMA = 11.5` unità logiche: le 8 pareti hanno normali uscenti `N_k = [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]` per `k = 0..7` (un punto `(x, y)` è dentro l'ottagono se per ogni `k`: `x * N_k[0] + y * N_k[1] <= APOTEMA - raggio`).
   - Torretta-generatore centrale solida in `(0, 0)` di raggio `R_TORRETTA = 1.15`.
   - **Equità 3–16 giocatori**: tutti gli `n` giocatori nascono su un **cerchio chiuso** a raggio `0.72 * APOTEMA` (`a_i = -Math.PI / 2 + (i * TAU) / n`), rivolti verso il centro, equidistanti dalle prime sfere!
   - Numero di sfere normali in campo: `numSfereBase(n) = n <= 5 ? 2 : n <= 10 ? 3 : 4` (più `+1` sfera `oro: true` a `t >= T_COMETA_ORO`). Le sfere iniziali nascono `'libera'` su un anello simmetrico attorno alla torretta (`r = 3.2`) sfasate rispetto agli angoli dei giocatori usando `seeded(seme)`.
2. **Stati e Fisica delle Sfere Cometa**:
   - **`'libera'` (spenta, bianco-azzurra o oro pallido)**: attrito dolce fino a fermarsi; il primo giocatore non stordito e a mani vuote (`g.sferaId === null`) entro `R_RACCOLTA = 1.15` la raccoglie automaticamente (`sfera.stato = 'inMano'`, `sfera.proprietario = g.id`, `sfera.tMano = 0`).
   - **`'inMano'` (regola anti-stallo "Scotta!")**:
     - Segue il giocatore davanti a lui; chi porta una sfera corre al `90%` di `VEL_CORSA = 8.6` u/s.
     - **`T_SCOTTA = 3.5 s`**: se il giocatore non la lancia entro `3,5 s` (negli ultimi `1,2 s` lampeggia di rosso!), la sfera gli **scoppia nei guanti** (`punti = Math.max(0, punti - 1)`, `g.stordito = 0.55`, `g.immuni = 1.1`), e la sfera schizza via `'libera'` in direzione casuale!
   - **`'attiva'` (accesa col colore del lanciatore!)**:
     - Lanciata con `VEL_TIRO = 17.5` u/s (o **`VEL_TURBO = 24.5` u/s** se `sfera.parata === true`!).
     - Rimbalzo elastico speculare sulle 8 pareti dell'ottagono (`v' = v - 2 * (v · N_k) * N_k`) e sulla torretta centrale: ogni rimbalzo su parete incrementa `sfera.rimbalzi++` (registrando quale parete `k` si è accesa per l'effetto neon!).
     - Al raggiungimento di **`MAX_RIMBALZI = 3`** (o dopo `T_VOLO_MAX = 2.6 s` senza colpire nessuno), la sfera si raffredda tornando `'libera'` a velocità ridotta (`3.5` u/s) così il campo non diventa mai illeggibile!
3. **Azione Unica Contestuale `premiAzione(mondo, id)` (`☄️ TIRA` / `🛡️ PARATA`)**:
   - Se `g.stordito > 0`, ignora.
   - **Caso A — `g.sferaId !== null` (`☄️ TIRA!`)**:
     - Sgancia la sfera a `0.85` u davanti a `(g.dirX, g.dirY)` in stato `'attiva'`, `proprietario = g.id`, `rimbalzi = 0`, `parata = false`, `tVolo = 0`, velocità `VEL_TIRO`.
   - **Caso B — `g.sferaId === null` (`🛡️ PARATA!`)**:
     - Se `g.ricaricaParata > 0`, ignora.
     - Attiva `g.tParata = 0.28` s (`T_FINESTRA_PARATA`) e imposta `g.ricaricaParata = 0.95` s (`RICARICA_PARATA`).
4. **Collisioni Sfera Attiva ↔ Giocatori**:
   - Una sfera `'attiva'` ignora `sfera.proprietario` (niente autogol frustranti di rimbalzo!).
   - Quando una sfera `'attiva'` interseca un altro giocatore `v` non immune (`v.immuni <= 0`):
     - **Se `v.tParata > 0` (entro `R_PARATA = 1.55` u)**: **⚡ CONTRO-PARATA RIUSCITA!**
       - `v` NON subisce danno, azzera `v.tParata = 0` e azzera anche metà della sua `ricaricaParata` (premiando il tempismo!);
       - La sfera cambia padrone (`sfera.proprietario = v.id`), diventa `sfera.parata = true`, azzera `sfera.rimbalzi = 0` e `sfera.tVolo = 0`, e schizza via a **`VEL_TURBO = 24.5` u/s** nella direzione in cui `v` sta mirando col joystick (o dritta verso l'ex-proprietario se `v` ha il joystick neutro!)!
     - **Altrimenti (entro `R_COLPO = 0.80` u)**: **💥 COLPITO!**
       - Punti all'attaccante `att`: base `speciale = (sfera.rimbalzi >= 1 || sfera.parata)` → `puntiColpo = (speciale ? 3 : 2) * (sfera.oro ? 2 : 1)`; incrementa `att.punti += puntiColpo` e se `speciale` `att.colpiSpeciali++`.
       - Vittima `v`: `v.punti = Math.max(0, v.punti - 1)`, spinta indietro lungo la direzione della sfera, `v.stordito = 0.55` s, `v.immuni = 1.25` s; se `v` teneva in mano un'altra sfera, la lascia cadere `'libera'`.
       - La sfera che ha colpito si spegne tornando `'libera'` con un rimbalzo morbido.
5. **Punteggio e Spareggio**:
   - Punteggio classifica = `punti + colpiSpeciali * 0.01` (a parità di punti vince chi ha fatto più colpi di sponda e parate!), `fmt` / dettaglio: `"${punti} pt${colpiSpeciali ? ` (${colpiSpeciali} speciali)` : ''}"`.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/rimbalzo/host.js`

1. **Stadio Ottagonale Cyber-Flipper**:
   - Sfondo arena spaziale/neon (`#0f0a26` → `#1e1348`), pavimento ottagonale con linee geometriche da campo di dodgeball e **8 sponde luminose** lungo i lati dell'ottagono: quando una sfera rimbalza sul lato `k`, quella sponda s'illumina di bianco/viola vibrante per `0.25 s` con `ctx.sfx.pop()` e scintille!
   - Al centro la **Torretta Lanciacomete** metallica (che pulsa d'oro a `t = 43..45 s` prima di sparare fuori la **🌟 Maxi-Cometa d'Oro** con `ctx.sfx.segnale()` e banner **`🌟 MAXI-COMETA D'ORO! PUNTI DOPPI!`**).
2. **Sfere, Scie, Scudi di Parata e Avatar**:
   - Ogni sfera `'attiva'` lascia una **scia cometa sfumata** di 8–10 posizioni precedenti nel colore del giocatore proprietario (con corona di fiamme dorate se `oro === true`, e fulmini azzurri intorno se `parata === true`!).
   - Quando un giocatore ha una sfera `'inMano'`, disegnala davanti al suo avatar (`pose: 'point'`); negli ultimi `1.2 s` prima di `T_SCOTTA` falla pulsare di rosso con fumo!
   - Quando un giocatore attiva **`🛡️ PARATA`** (`g.tParata > 0`), disegna attorno a lui un **arco/cupola magnetica azzurra brillante** (`#38bdf8`):
     - Se intercetta una sfera: `ctx.sfx.zap()`, `ctx.fx.anello(px, py, { r: 20, max: 115, colore: '#38bdf8', vita: 0.35 })`, `ctx.fx.scuoti(8)` e scritta flottante **`⚡ PARATA TURBO!`**!
   - Sul colpo a segno: `ctx.sfx.colpo(1)` (o `ctx.sfx.boom()` sulla Maxi-Cometa d'Oro), `ctx.fx.particelle`, scritta **`+2`** / **`🎯 +3 SPONDA!`** / **`⚡ +3 PARATA!`** / **`🌟 +6!`** sull'attaccante e avatar vittima in `pose: 'hit'`, `espr: 'stordito'`.
   - **HUD in alto**: `ctx.barraTempo` + classifica compatta dei punteggi (che puoi oscurare negli ultimi `10 s` col messaggio **`🤫 Finale rovente! Punteggi segreti!`** per tenere tutti col fiato sospeso fino ai risultati!).
   - Manda `ctx.vista` già in `crea(ctx)` e non usare mai `window`.

---

## 4. Ergonomia Touch Contestuale e Feedback iOS — `public/games/rimbalzo/phone.js`

Occhi 100% sulla TV, con pulsante intelligente che riflette lo stato del giocatore:
- Fascia superiore col colore `api.io.colore`: mostra `☄️ Punti: X` e un sottotitolo chiaro (`"Raccogli una sfera o PARA i tiri!"` a mani vuote; `"🔥 Hai una Cometa! Lanciala prima che scotti!"` con palla in mano; più gli avvisi lampo per iOS).
- Sotto:
  - Sinistra (`flex: 1.35`): `api.widgets.joystick(elJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Muovi e mira!' })`.
  - Destra (`flex: 1`): grande pulsante rotondo `api.widgets.pulsante` (`api.invia({ a: 1 })` al `pointerdown`):
    - Quando `inMano === true`: colore arancio fuoco (`#f97316`), etichetta **`☄️ TIRA!`** (nessuna tendina di ricarica);
    - Quando `inMano === false`: colore ciano elettrico (`#0284c7`), etichetta **`🛡️ PARATA!`** con tendina `.cd` su `RICARICA_PARATA = 0.95 s`.
- Feedback `messaggio(d)` compatibile iOS (`api.vibra` sempre accompagnato da avviso visivo!):
  - `{ raccolta: 1, oro }` → `api.vibra(20)` + passa bottone a **`☄️ TIRA!`** (dorato se `oro`);
  - `{ tirata: 1 }` → `api.vibra(15)` + torna bottone a **`🛡️ PARATA!`**;
  - `{ parataUsata: 1 }` → avvia la tendina `.cd` di `0.95 s`;
  - `{ parataOk: 1 }` → `api.vibra([30, 20, 60])` + lampo azzurro `"⚡ PARATA TURBO!"`;
  - `{ segno: pts, speciale }` → `api.vibra([25, 25, 45])` + `"🎯 +${pts} punti!"`;
  - `{ colpito: 1 }` o `{ scottato: 1 }` → `api.vibra([90, 35, 90])` + `"😵 Colpito! (-1 pt)"` / `"🔥 La sfera scottava! (-1 pt)"`.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Implementa in `bot(id, dt)` un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile (niente `cpu.livello`, `cpu.per` o `cpu.tra`). Marca esplicitamente il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Logica consigliata (`O(1)` sui pochi oggetti in campo):
- Se `g.stordito > 0`, esci.
- **Se il bot ha una sfera in mano (`g.sferaId !== null`)**:
  - Punta il joystick verso un avversario non immune (aggiungendo ogni tanto un piccolo angolo `±0.35 rad` così fa anche tiri di sponda!) e dopo `0.35–0.95 s` di mira (`m.tMira -= dt`) invia `{ a: 1 }` (`☄️ TIRA!`), sempre ben prima dei `3,5 s` di surriscaldamento.
- **Se il bot è a mani vuote**:
  - Controlla se c'è una sfera `'attiva'` nemica entro `3.2` u che si sta avvicinando verso di lui (`prodottoScalare < 0`): se `g.ricaricaParata <= 0` e non ha ancora deciso per quella sfera, con probabilità `~45%` invia `{ a: 1 }` (`🛡️ PARATA!`) quando arriva entro `2.1` u; altrimenti scarta perpendicolarmente alla traiettoria della sfera!
  - Se nessuna sfera attiva lo minaccia da vicino, muove il joystick verso la sfera `'libera'` più vicina (o passeggia ad arco attorno al centro se tutte le sfere sono in mano altrui).

---

## 6. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: aggiungi `'rimbalzo'` a `ELENCO` e `'parata'` a `CONTROLLI`.
2. **`LEGGIMI.md`**:
   - Aggiungi `☄️ Rimbalzo Rovente` nella lista **BOT DA CREARE / CALIBRARE** marcandolo esplicitamente **`una sola difficoltà`**;
   - Aggiungi la riga nella tabella dei minigiochi, la sottosezione dedicata (con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`) e `test/rimbalzo.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**:
   - Aggiungi la scheda tecnica di `☄️ Rimbalzo Rovente (rimbalzo)` in fondo alla **Sezione 2** marcandolo **`una sola difficoltà`**;
   - Inserisci `'rimbalzo'` nella **Matrice della Sezione 3** (famiglia *Pad Arcade Standard*);
   - Nella **Sezione 4**, cambia lo stato di `prompts-minigiochi/09-rimbalzo.md` da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test unitari `test/rimbalzo.test.mjs`**:
   - Verifica partenze in cerchio simmetrico dentro l'ottagono per 3, 8 e 16 giocatori;
   - Verifica raccolta di una sfera `'libera'`, surriscaldamento dopo `3.5 s` se non lanciata, lancio `'attiva'`, rimbalzo speculare sulle pareti dell'ottagono con incremento di `rimbalzi` e spegnimento dopo `3` rimbalzi;
   - Verifica punteggi: colpo diretto (`+2`), colpo dopo sponda (`+3`), contro-parata dentro la finestra `0.28 s` (cambio proprietario, velocità turbo `24.5` e `+3` al bersaglio successivo), penalità vittima (`-1` mai sotto `0`) e raddoppio punti con la Maxi-Cometa d'Oro a `t >= 45 s`.
5. **Verifica completa**:
   - Esegui `node --test test/rimbalzo.test.mjs`, `GIOCHI=rimbalzo node --test test/giochi.test.mjs` (3, 8 e 16 bot) e `npm test` completo (100% verde).
   - Avvia il server (`npm start`), apri `/schermo` nel browser, osserva una partita completa con i bot verificando rimbalzi neon sulle 8 sponde, parate elettriche e Maxi-Cometa d'Oro finale, poi ferma il server.
````
