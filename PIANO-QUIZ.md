# 🧠 Specifica Completa — Nuova Modalità "Quiz" (`PIANO-QUIZ.md`)

Documento di progettazione definitivo per implementare la nuova modalità **Quiz** nel Party Game.
La banca domande iniziale (**561 domande verificate**) si trova già nella root del progetto nel file **`domande-quiz.txt`**.

> **Vincoli obbligatori del progetto (`CLAUDE.md`)**:
> - **Zero dipendenze npm** (solo Node.js >= 18 standard in `server.js` e moduli ES puri nel browser).
> - **Tutto in italiano**: nomi di file, funzioni, variabili, commenti, test, interfaccia e commit.
> - **Logica pura separata e testata**: il parser delle domande, il pescaggio, il calcolo dei punti/bonus e lo stato di avanzamento devono vivere in un modulo puro (`public/quiz/regole.js`) senza DOM/`window`, coperto da test automatici `node --test` in `test/quiz.test.mjs`.
> - **3–16 giocatori** (`MIN_GIOCATORI = 3`, `MAX_GIOCATORI = 16` da `public/shared/util.js`), con supporto completo ai bot CPU (`public/games/cpu.js`) e alla riconnessione a partita in corso (`party.saved`).

---

## 1. Accesso dal Menù Principale (Lobby)

1. **Schermo principale (`public/host/app.js` — `scenaLobby`)**:
   - Nella sezione `.lobby-bottoni` (accanto a `🏆 Torneo` e `🎯 Scelta libera`) aggiungere il terzo pulsante grande: **`🧠 Quiz`** (`data-a="quiz"`).
   - Come gli altri due pulsanti, è disabilitato se ci sono meno di `MIN_GIOCATORI` (`3`) giocatori nella festa.
   - Cliccando `🧠 Quiz` si apre una finestra modale **`.modale`** (`🧠 Nuovo Quiz`), analoga a quella di `🏆 Nuovo torneo`:
     - **Quante domande?**: pulsanti `10`, `15`, `20`, `30` (default `15`, salvato in `localStorage` sotto `pg-quiz`).
     - **Opzione Sprint Finale**: checkbox `⭐ Le ultime 3 domande valgono punti base doppi` (default attiva; se il quiz è da `10` domande vale per le ultime `2`, da `15+` per le ultime `3`).
     - **Categorie in gioco**: checkbox (tutte attive di default) generate dinamicamente dalle categorie presenti in `domande-quiz.txt` (di base: 🌍 `Cultura Generale`, 🎵 `Musica`, 🎬 `Cinema`, 🔬 `Scienza`, più qualsiasi nuova `[Categoria]` aggiunta in futuro dall'utente nel file!). Mostra accanto o in tooltip quante domande contiene ciascuna categoria. Non permettere l'avvio se tutte le categorie sono deselezionate.
     - Pulsanti `Annulla` e `Inizia! ▶`.
     - Mentre la modale è aperta sullo schermo, i telefoni mostrano la vista d'attesa (`screen: 'attesa', emoji: '🧠', titolo: 'Si prepara il Quiz', testo: 'Lo schermo sta scegliendo categorie e domande…'`).

2. **Telefono del Capo 👑 (`public/phone/app.js` — `vistaLobby`)**:
   - Nel riquadro `.capo-box` del giocatore Capo 👑 (sotto `🏆 Torneo da 5/10/15/20` e `🎯 Scelta libera`), aggiungere la sezione rapida **`🧠 Quiz da`** con i pulsanti `10`, `15`, `20`, `30` che inviano `inviaSys({ azione: 'quiz', n })`, avviando subito il quiz con le preferenze (`prefsQuiz`: categorie attive e sprint finale) correnti dello schermo!

---

## 2. Formato e Caricamento di `domande-quiz.txt`

### Rotta HTTP in `server.js`
Aggiungere in `server.js`:
- Nella mappa `MIME`: `'.txt': 'text/plain; charset=utf-8'`.
- Una rotta dedicata `GET /api/quiz-domande` che legge `path.join(__dirname, 'domande-quiz.txt')` dal disco a ogni richiesta con `Content-Type: text/plain; charset=utf-8` e `Cache-Control: no-cache`.
  *(In questo modo chi apre `domande-quiz.txt` col Blocco Note, incolla nuove domande e salva, le vede già caricate alla partita successiva senza riavviare `server.js`!)*

### Regole del Parser (`analizzaDomandeQuiz(testo)` in `public/quiz/regole.js`)
Il file `domande-quiz.txt` contiene commenti `#` e blocchi di 5 righe separati da righe vuote:

```text
[Categoria | Difficoltà] Testo della domanda?
* Risposta esatta
- Risposta sbagliata 1
- Risposta sbagliata 2
- Risposta sbagliata 3
```

- Ignorare righe vuote e righe il cui `trim()` inizia con `#`.
- L'intestazione accetta sia `[Categoria] Domanda?` sia `[Categoria | Difficoltà] Domanda?` (regex `/^\[([^\]|]+)(?:\|\s*([^\]]+))?\]\s+(.+)$/`).
  - Se `Difficoltà` manca o non è riconosciuta, usare `'Media'`. Valori riconosciuti (case-insensitive): `'Facile'`, `'Media'`, `'Difficile'`.
  - Normalizzare il nome della categoria preservando le maiuscole eleganti (es. `'cultura generale'` -> `'Cultura Generale'`, `'musica'` -> `'Musica'`, `'cinema'` -> `'Cinema'`, `'scienza'` -> `'Scienza'`, o Title Case per eventuali categorie nuove inventate dall'utente).
- Le 4 righe successive del blocco devono contenere **esattamente 1** riga che inizia con `* ` (risposta corretta) e **3** righe che iniziano con `- ` (risposte errate), in qualunque ordine.
- **Tolleranza agli errori manuali**: se l'utente incollando a mano sbaglia il formato di una singola domanda (es. 3 opzioni invece di 4 o due asterischi), il parser **scarta solo quel blocco** registrando un `console.warn` con il numero di riga, senza mai far crashare il gioco.
- **ID stabile e Anti-ripetizione**: calcolare per ogni domanda un piccolo hash stabile del testo normalizzato (es. FNV-1a a 32 bit in esadecimale). Lo schermo memorizza in `localStorage` (`pg-quiz-usate`) gli hash delle domande già uscite nelle partite precedenti:
  - Quando si pescano `N` domande tra le categorie selezionate, dare priorità alle domande **non ancora usate**, bilanciando in modo equo le categorie attive (round-robin mescolato tra le categorie scelte) e alternando piacevolmente le difficoltà (o con leggera progressione da `Facile`/`Media` verso `Difficile` nel finale).
  - Se le domande non ancora usate di una categoria finiscono, azzerare la memoria per quella categoria e ripescare dal mazzo completo.
- **Rimescolamento opzioni**: per ogni domanda estratta, mescolare casualmente (`shuffle`) le 4 opzioni assegnandole alle lettere `A`, `B`, `C`, `D` (indici `0, 1, 2, 3`) e salvando `indiceCorretto`.

---

## 3. Regole di Gioco, Timer, Conferma e Sistema di Punteggio + Bonus

### Ciclo di ogni domanda
1. **Fase `domanda` (durata massima `30,0` secondi)**:
   - Sullo **schermo principale** compaiono la domanda, la categoria, il numero (`Domanda X di N`), un eventuale badge `⭐ PUNTI BASE DOPPI!` (se è nello Sprint Finale), il **timer da 30 secondi** e i **4 riquadri `A`, `B`, `C`, `D`** con il testo delle opzioni.
   - Sul **telefono** ogni giocatore vede:
     - **In alto (fisso)**: **solo i propri punti personali** (es. `I tuoi punti: 345` ed eventuale serie `🔥 ×3`), **mai** la classifica completa degli avversari.
     - **Al centro**: le **4 opzioni a crocetta `A`, `B`, `C`, `D`** (con lettera + testo dell'opzione). Toccare un'opzione la **seleziona** (evidenziandola; il giocatore può cambiare selezione toccandone un'altra).
     - **In basso**: il pulsante grande **`CONFERMA ✔`** (disabilitato finché non ha selezionato almeno un'opzione).
     - Quando il giocatore preme **`CONFERMA ✔`**: vibrazione (`api.vibra(40)`), invio al server/host della risposta definitiva con il timestamp/tempo impiegato, e il telefono passa subito allo stato bloccato *"✔ Risposta confermata! Aspettiamo gli altri…"* (nascondendo o attenuando quale lettera aveva scelto così i vicini di divano non possono sbirciare!).
   - **Caso limite salva-amicizie allo scadere dei 30 s**: se un giocatore umano aveva già toccato/selezionato una crocetta (`A/B/C/D`) sul telefono ma allo scadere esatto dei `30,0 s` non ha fatto in tempo a premere `CONFERMA ✔`, il telefono (o l'host, ricevendo anche la pre-selezione `{ tipo: 'selezione', opzione }` senza chiudere il turno) può registrare comunque quella selezione all'istante `30,0 s` (quindi con `0` bonus rapidità).
   - **Chiusura anticipata**: non appena **tutti** i giocatori attivi (umani connessi + bot CPU) hanno **confermato** la risposta (`tipo: 'conferma'`), il timer si ferma subito senza aspettare i restanti secondi e si passa immediatamente alla fase `rivelazione`!

2. **Sistema di Punteggio e Piccoli Bonus Vari** (calcolato in `public/quiz/regole.js`):
   Chi sbaglia o non risponde prende **`0 punti`** e la sua serie (`streak`) di risposte esatte consecutive torna a `0`.
   Chi risponde **esatto** incrementa di `1` la propria serie consecutiva e guadagna:
   - **Punti Base**: **`+100 punti`** (oppure **`+200 punti`** se la domanda fa parte dello **Sprint Finale ⭐**!).
   - **⚡ Bonus Rapidità (`+0` .. `+30 punti`)**: `Math.round(30 * clamp(secondiRimasti / 30, 0, 1))`, calcolato sul momento della conferma.
   - **🥇 Bonus Fulmine (`+15 punti`)**: assegnato **solo al primo giocatore** (o ex-aequo al millisecondo/frame) che ha confermato la risposta **esatta** in quella domanda.
   - **🔥 Bonus Serie (`+10`, `+20` o `+30 punti`)**: a partire dalla **3ª risposta esatta consecutiva**:
     - `3` di fila -> `+10 pt`
     - `4` di fila -> `+20 pt`
     - `5` o più di fila -> `+30 pt`
   - **🧠 Bonus Genio Solitario (`+25 punti`)**: se (con almeno 3 giocatori in partita) **un solo giocatore** in tutta la stanza ha indovinato la risposta esatta, riceve `+25 pt` extra con menzione speciale sulla TV!

   *(Ogni giocatore che indovina riceve il dettaglio chiaro dei propri bonus, es. `+100 base +22 ⚡ +15 🥇 = +137 pt`, visibile sul proprio telefono e sintetizzato tramite badge/icone sulla TV!)*

3. **Fase `rivelazione` e Passaggio Manuale (`Avanti ▶`)**:
   - **Sullo schermo principale (TV)**:
     - Effetto sonoro (`sfx.ding()` se almeno uno ha indovinato, `sfx.fallimento()` se non ha indovinato nessuno; `fx.particelle` sul riquadro giusto).
     - Le 3 opzioni errate si scuriscono; l'opzione corretta si illumina di verde/oro con una grande spunta `✔`.
     - Sopra/dentro ciascuno dei 4 riquadri `A`, `B`, `C`, `D` compaiono le **mini-teste degli avatar** (`canvasAvatar(..., { soloTesta: true })`) di tutti coloro che hanno scelto quella risposta (e una piccola riga "⏱️ Nessuna risposta" se qualcuno non ha risposto).
     - Se scatta un evento speciale (**🥇 Fulmine** di *Nome* o **🧠 Genio Solitario** di *Nome*!), compare un banner festoso sotto la domanda.
     - La **classifica laterale sempre visibile sullo schermo principale** si aggiorna animando i `+punti` ottenuti da ciascuno (`sfx.punto(i)`) e facendo scorrere le righe per mostrare i sorpassi (`sfx.whoosh()`).
     - **Passaggio MANUALE**: non c'è avanzamento automatico a tempo. In basso compare il pulsante **`Avanti ▶`** (o **`Vai al podio! 🏆`** dopo l'ultima domanda), azionabile:
       1. col mouse sullo schermo principale,
       2. con `Invio` o `Spazio` sulla tastiera del computer,
       3. dal telefono del **Capo 👑**, dove nella schermata di esito compare il pulsante grande **`Avanti ▶`** (`inviaSys({ azione: 'avanti' })`).
   - **Sul telefono**:
     - Schermata verde **`✔ ESATTO!`** (con vibrazione `api.vibra([50, 50, 120])`, dettaglio dei punti guadagnati inclusi i piccoli bonus e **nuovo totale dei propri punti**) oppure rossa **`✘ SBAGLIATO!`** / **`⏱️ TEMPO SCADUTO!`** (con indicazione della risposta esatta e il proprio totale punti invariato).
     - Solo sul telefono del **Capo 👑** compare in fondo il pulsante **`Avanti ▶`** (o **`Al podio! 🏆`**).

4. **Fine del Quiz — Podio Finale**:
   - Dopo l'ultima domanda, premendo `Vai al podio! 🏆` si mostra la scena del **Podio** (riutilizzando o adattando `scenaPodio` in `public/host/app.js`, con avatar sul 1°, 2° e 3° gradino, `sfx.rullo`, `sfx.fanfara`, `fx.coriandoli`, eventuale menzione `🎯 Più risposte esatte: ...` o `🔥 Serie più lunga: ...`, e pulsanti `🏠 Lobby` e `🔁 Un altro Quiz`, comandabili anche dal Capo 👑).

---

## 4. Layout Visivo dello Schermo Principale (1920×1080)

La modalità Quiz può usare lo sfondo animato `sfondoFesta(g, t, ...)` sul `<canvas>` e un layout HTML/CSS pulitissimo dentro `#ui` (come fanno già `scenaClassifica`, `scenaLobby` e `scenaCatalogo` in `public/host/app.js` e `public/host/host.css`), così testi lunghi, wrapping su più righe, avatar in miniatura e transizioni CSS di sorpasso in classifica risultano nitidissimi a qualsiasi risoluzione:

- **Colonna Sinistra / Centrale (~68% della larghezza)**:
  - Barra superiore: `Domanda X / N`, pillola colorata della **Categoria** (🌍 azzurro / 🎵 fucsia / 🎬 ambra / 🔬 verde smeraldo), eventuale badge `⭐ PUNTI DOPPI`, barra e numero del **Timer 30s** (verde -> giallo sotto 12s -> rosso pulsante sotto 5s con `sfx.tic()` a ogni secondo).
  - Card grande della **Domanda** (font `Fredoka`, dimensione generosa auto-adattiva).
  - Griglia `2×2` delle **4 Opzioni `A`, `B`, `C`, `D`**, ciascuna con un badge lettera ben contrastato (`A`, `B`, `C`, `D`), testo leggibile e spazio per ospitare le mini-teste degli avatar al momento della rivelazione.
  - Barra di stato inferiore: durante la domanda mostra i gettoni/faccine di chi deve ancora rispondere vs chi ha già confermato (`✔`, senza svelare la scelta!); durante la rivelazione mostra i badge dei bonus speciali della domanda e il pulsante **`Avanti ▶`** (+ pulsante discreto `✖ Chiudi quiz` o menu `Esc` di pausa per tornare alla lobby).
- **Colonna Destra (~30% della larghezza) — Classifica Sempre Visibile**:
  - Pannello fisso `📊 Classifica` con tutte le righe dei giocatori (da 3 fino a 16, adattando l'altezza riga come in `scenaClassifica`): posizione `1°..N°`, testa dell'avatar (`canvasAvatar`), nome, eventuale icona serie `🔥`, delta `+punti` dell'ultima domanda e punteggio totale, con animazione `translateY(...)` sui sorpassi!

---

## 5. Comportamento Onesto dei Bot CPU (`🤖`)

Usare `creaCpu({ livello: p.livello })` da `public/games/cpu.js`:
- **Probabilità di conoscere la risposta corretta** in base a `cpu.livello` (`0 = 🐣 Facile`, `1 = 🙂 Normale`, `2 = 🔥 Difficile`) e alla difficoltà della domanda (`Facile`, `Media`, `Difficile`):
  - Domanda `Facile`: 🐣 `55%`, 🙂 `75%`, 🔥 `92%`
  - Domanda `Media`: 🐣 `38%`, 🙂 `60%`, 🔥 `80%`
  - Domanda `Difficile`: 🐣 `26%` (quasi a caso), 🙂 `45%`, 🔥 `68%`
  *(Se il bot non conosce la risposta, sceglie a caso una delle 3 opzioni sbagliate).*
- **Tempo umano di lettura e conferma**:
  - All'inizio di ogni domanda il bot calcola un tempo di risposta umano (es. `3.5 + lunghezzaDomanda * 0.035 + cpu.pensa(1.5, 9.5)` secondi, limitato a `4.0 .. 24.0 s`), più rapido se conosce con sicurezza la risposta e più lento/esitante sulle domande `Difficile`.
  - Dato che la domanda si chiude solo quando **tutti** (inclusi tutti i giocatori umani connessi) hanno premuto `CONFERMA ✔`, i bot non taglieranno mai il tempo agli umani; e in una partita di soli bot (come nei test automatici o per provarlo da soli) tutti i bot confermano entro i 30s facendo avanzare regolarmente lo stato fino a `rivelazione`.

---

## 6. Riconnessione, Persistenza e Pausa

- Salvare lo stato della partita Quiz in `party.saved` (`net.send({ t: 'save', s: { torneo, serata, quiz } })`), così:
  - Se un giocatore perde la connessione Wi-Fi o gli si blocca lo schermo del telefono a metà quiz e rientra, riceve subito la `vista` corrente con **i suoi punti accumulati** e, se la domanda è ancora aperta e non aveva confermato, può rispondere!
  - Se si ricarica per errore la scheda `/schermo`, il quiz in corso viene ripreso dalla domanda corrente (o dall'ultima rivelazione) senza perdere la classifica.
- Premendo `Esc` durante il Quiz sullo schermo principale, aprire una piccola finestra di pausa (`Riprendi`, `Torna alla lobby`) analoga a quella di `public/host/runner.js`.

---

## 7. Struttura dei File Consigliata e Test Obbligatori

1. `domande-quiz.txt` *(già presente nella root con 561 domande — NON cancellare né ridurre le domande esistenti!)*.
2. `server.js` — aggiungere `'.txt'` in `MIME` e la rotta `GET /api/quiz-domande`.
3. `public/quiz/regole.js` — modulo ES puro (senza `window`/`document`):
   - `analizzaDomandeQuiz(testo)`
   - `estraiDomandeQuiz(domande, { n, categorie, usate, rng })`
   - `preparaDomanda(domanda, rng)` (mescola le 4 opzioni e restituisce `{ opzioni, corretta }`)
   - `calcolaEsitoDomanda(statoGiocatori, risposte, indiceCorretto, { puntiDoppi })` (calcola punti base, ⚡ rapidità, 🥇 fulmine, 🔥 serie, 🧠 genio solitario e nuova classifica ordinata con gestione pari merito)
4. `public/quiz/host.js` — scena dello schermo principale (`creaScenaQuiz(app, opzioni)`), bot CPU, layout TV + classifica laterale sempre visibile + rivelazione + passaggio a `scenaPodio`.
5. `public/quiz/phone.js` — rendering della schermata Quiz sul telefono (barra punti personali, selezione tra 4 crocette + pulsante `CONFERMA ✔`, attesa, esito risposta e pulsante `Avanti ▶` per il Capo 👑).
6. `public/host/app.js`, `public/host/host.css`, `public/phone/app.js`, `public/phone/phone.css` — integrazione del pulsante `🧠 Quiz` in lobby, modale di avvio, stili responsivi e ripresa stato.
7. `test/quiz.test.mjs` — suite `node:test`:
   - Legge il vero file `domande-quiz.txt` dal disco e verifica che ci siano **>= 500 domande valide**, **0 blocchi malformati**, 4 opzioni distinte per ogni domanda e tutte e 4 le categorie principali popolate *(così `npm test` farà anche da validatore automatico ogni volta che qualcuno aggiungerà nuove domande a mano in `domande-quiz.txt`!)*.
   - Testa il parser con commenti `#`, difficoltà omessa (default `Media`), categorie personalizzate e blocchi malformati (scartati senza crash).
   - Testa l'estrazione bilanciata e l'anti-ripetizione.
   - Testa tutti i calcoli di punteggio e tutti i bonus (base `100`, doppio `200`, ⚡ rapidità `0..30`, 🥇 fulmine `+15`, 🔥 serie `+10/+20/+30`, 🧠 genio solitario `+25`, azzeramento serie su errore o mancata risposta).
8. `LEGGIMI.md` — aggiornare la documentazione descrivendo la nuova modalità **🧠 Quiz** e spiegando come chiunque può aggiungere domande in `domande-quiz.txt`.
