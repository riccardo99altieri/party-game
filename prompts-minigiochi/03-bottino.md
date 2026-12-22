# Prompt per AI — Nuovo Minigioco 3: 💰 Bottino Pesante (`bottino`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **💰 Bottino Pesante** (`id: 'bottino'`), un gioco d'arena tutti-contro-tutti ad altissima interazione da divano con **controllo standard (Joystick + pulsante SPALLATA)**, basato sull'avidità, sul peso che rallenta chi porta troppi tesori e sul furto prima del deposito!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md`, la sezione **"Per chi sviluppa"** di `LEGGIMI.md` e `test/bench/SPECIFICA.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/vernice/regole.js`, `public/games/vernice/host.js` e `public/games/vernice/phone.js` (arena rettangolare vista dall'alto per 3–16 giocatori, posizioni di partenza simmetriche in cerchio, classifica nascosta negli ultimi 10 secondi per massima suspense, controller joystick + bottone con ricarica);
   - `public/games/sumo/host.js` (mira generosa a cono frontale e feedback succosi d'impatto);
   - `test/vernice.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-bottino`, mai commit su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano** e **senza alcuna dipendenza npm**.

---

## 1. Idea e Spirito del Gioco (Avidità, Rischio e Placcaggi!)

Tutti i giocatori (3–16) corrono nel cortile di un castello al centro del quale troneggia una **Fontana-Forziere Magica** che erutta tesori sparpagliandoli nell'arena:
- **🪙 Moneta di Bronzo** (`valore: 1`, peso `1`)
- **🥇 Lingotto d'Oro** (`valore: 3`, peso `2`)
- **💎 Diamante Gigante** (`valore: 5`, peso `3`)

### Il Dilemma alla Mario Party: Incassare Subito o Rischiare?
1. **La Pila sulla Testa**: i tesori raccolti **NON sono ancora punti sicuri**! Si impilano visibilmente in una **torre oscillante sopra la testa del tuo avatar** (fino a un massimo di `10` pezzi trasportabili).
2. **Più sei ricco, più sei lento!**: ogni unità di peso trasportata riduce gradualmente la tua velocità massima (da `100%` a mani vuote fino al `55%` col carico pieno!). Chi accumula un tesoro enorme cammina arrancando sotto gli occhi golosi di tutto il salotto!
3. **Le Botole-Cassaforte a Rotazione (Equità totale 3–16 giocatori)**:
   - Nei 4 quadranti dell'arena ci sono **4 grandi Botole-Cassaforte** equidistanti dal centro.
   - **Non sono sempre tutte aperte!** Ogni `11 secondi` si aprono solo **1 cassaforte** (fino a 7 giocatori) o **2 casseforti opposte** (da 8 a 16 giocatori), illuminate di verde brillante con frecce sul pavimento. `2.5 secondi` prima del cambio, la cassaforte aperta lampeggia in giallo (sta per chiudersi!) e la prossima lampeggia tratteggiata (sta per aprirsi!).
   - Appena tocchi una Cassaforte aperta, tutta la tua pila viene aspirata dentro (`sfx.moneta()`, pioggia di stelline `+X!`): **quei punti sono in cassaforte per sempre** e torni leggerissimo e veloce!
4. **Il Pulsante `💥 SPALLATA!`**:
   - Premendo **SPALLATA** esegui uno scatto deciso nella direzione in cui stai correndo/guardando (durata scatto `0.26 s`, ricarica `1.6 s`).
   - Se durante lo scatto urti uno o più avversari che trasportano bottino (e non sono immuni): **SBAM!** Gli fai **cadere a terra metà del loro bottino trasportato** (arrotondato per eccesso, dando priorità ai pezzi più preziosi, che schizzano a raggiera lì attorno e non possono essere ripresi dalla vittima per `0.9 s`!). La vittima resta stordita `0.55 s` e ha `1.4 s` di immunità ad altre spallate (niente bullismo infinito a catena!).
   - **Rischio dello scatto a vuoto**: se la tua spallata finisce senza aver colpito **nessuno**, perdi l'equilibrio e scivoli/rallenti per `0.65 s`! Così non conviene spammare il tasto a caso mentre si scappa.
5. **Gran Finale (`55 secondi` totali, ultimi `12 secondi` = Febbre del Diamante + Classifica Segreta!)**:
   - A `12 s` dalla fine suona l'allarme: la classifica in alto si copre col cartello **`🤫 Casseforti segrete! Pioggia di Diamanti!`** (come in *Vernice Fresca*) e la fontana centrale erutta un'ondata ricca di lingotti e diamanti per permettere rimonte clamorose all'ultimo secondo!
   - Allo scadere contano **solo i punti depositati in cassaforte** (a parità di punti in cassaforte, spareggia il valore ancora in spalla al fischio finale: `cassaforte + inSpalla * 0.01`, mostrando nei dettagli `${cassaforte} in cassa${inSpalla ? ` (+${inSpalla} in mano)` : ''}`).

---

## 2. Struttura dei File da Creare / Aggiornare

1. `public/games/bottino/regole.js` — logica pura: geometria dell'arena, partenze simmetriche in cerchio, calcolo velocità in base al peso, rotazione delle 4 casseforti, raccolta/deposito tesori, fisica dello scatto-spallata, perdita e rimbalzo a raggiera dei pezzi caduti, punteggio finale (niente canvas né `window`).
2. `public/games/bottino/host.js` — rendering 1920×1080 del cortile, fontana centrale, 4 botole animate, tesori luccicanti a terra e in volo parabolico, **torre oscillante di monete/lingotti/diamanti sopra la testa di ogni avatar**, scie delle spallate, HUD e IA dei bot (`bot(id, dt)`).
3. `public/games/bottino/phone.js` — controller "occhi sulla TV": barra superiore che mostra chiaramente `🔒 Cassa: X` e `🎒 In spalla: Y`, joystick fluttuante a sinistra e pulsante **💥 SPALLATA!** a destra con tendina di ricarica.
4. `public/games/index.js` — aggiungi `'bottino'` a `ELENCO` (puoi usare `controllo: 'joystick'` oppure aggiungere `spallata: { emoji: '💰', nome: 'Joystick e spallata' }` in `CONTROLLI`).
5. `test/bottino.test.mjs` — test unitari completi su `regole.js`.
6. `LEGGIMI.md` — aggiorna tabella dei minigiochi, sezione descrittiva e lista dei test.
7. `ANALISI-MINIGIOCHI.md` — aggiorna il documento vivo seguendo la regola in cima al file: aggiungi la scheda tecnica di `bottino` nella Sezione 2, inseriscilo nella matrice della Sezione 3 e segna `03-bottino.md` come `✅ Implementato` nella Sezione 4.

---

## 3. Specifica Tecnica Dettagliata

### A. `public/games/bottino/regole.js`
- **Arena in coordinate logiche** (es. `LARG = 44`, `ALT = 22` unità, simile alla scala pulita di `vernice/regole.js`, con il centro fontana in `(22, 11)` di raggio solido `R_FONTANA = 2.0`).
- **Posizioni delle 4 Botole-Cassaforte**: simmetriche nei 4 quadranti, p.es. `(7, 5)`, `(37, 5)`, `(37, 17)`, `(7, 17)`, raggio di deposito `R_CASSA = 2.1`.
- **Velocità con il carico `velocitaPerPeso(peso)`**:
  - `VEL_BASE = 10.5` unità/s; fattore `clamp(1 - peso * 0.032, 0.55, 1)` (es. con 1 moneta quasi non rallenti; con 2 diamanti + 2 lingotti = peso 10 vai al ~68%; col carico massimo al 55%).
- **Spallata**:
  - Velocità durante `T_SCATTO = 0.26 s`: `VEL_SCATTO = 18.5` unità/s (prescinde in buona parte dal peso, o cala pochissimo, così anche chi è mezzo carico può difendersi o colpire!).
  - Raggio d'urto generoso durante lo scatto; se alla fine di `T_SCATTO` `q.colpitiScatto === 0`, scatta `q.inciampo = 0.65` (velocità ridotta al 35%).
  - Funzione `rubaBottino(vittima, angoloUrto, rng)`: estrae metà dei pezzi (arrotondato per eccesso se ne ha almeno 1, partendo dai più pesanti/preziosi!) e li restituisce come nuovi tesori sul terreno lanciati a ventaglio attorno alla vittima con `bloccoChi: vittima.id, bloccoPer: 0.9`.

### B. `public/games/bottino/host.js` (Canvas 1920×1080)
- **Leggibilità immediata**:
  - Disegna il cortile lastricato con la fontana-forziere dorata al centro che pulsa prima di ogni eruzione (`sfx.pop()`).
  - Le 4 Botole-Cassaforte devono essere **chiarissime anche con la visione periferica**: chiuse = sportello metallico scuro col lucchetto `🔒`; in preapertura = anello giallo tratteggiato pulsante; **APERTE = alone verde brillante + sportello spalancato pieno d'oro + testo `⬇ DEPOSITA QUI!`**!
  - **La Pila sopra l'Avatar**: disegna davvero ogni pezzo raccolto impilato sopra la testa (`moneta` = dischetto bronzo/rame, `lingotto` = trapezio d'oro lucido, `diamante` = gemma azzurra brillante) con una leggera oscillazione sinusoidale che aumenta più la pila è alta e più il giocatore corre! Chi ha `>= 8` punti in spalla brilla leggermente così tutti in stanza vedono chi è "il portavalori da placcare"!
  - **HUD in alto**: `ctx.barraTempo` + classifica compatta dei primi / barra punteggi in cassaforte che negli ultimi `12 s` mostra `🤫 Casseforti segrete! Pioggia di Diamanti!`.
  - **Compatibilità Node test**: non usare `window`, manda `ctx.vista` già in `crea(ctx)` e gestisci `disegna(g)` prima di `inizia()` e dopo `ctx.fine(...)`.

### C. `public/games/bottino/phone.js`
- In alto una fascia di stato grande e leggibile col colore del giocatore: `🔒 Cassa: 0 pt  ·  🎒 In spalla: 0 pt` (quando hai `>= 8 pt` in spalla, la scritta lampeggia `"🏃 Corri alla cassaforte!"`).
- Sotto: `api.widgets.joystick` a sinistra + `api.widgets.pulsante` **💥 SPALLATA!** a destra con overlay `.cd` di ricarica.
- Feedback `messaggio(d)` + `api.vibra(...)` (sempre accompagnato da testo visivo rapido per iOS):
  - `{ depositato: n }` → `"💰 +N in cassaforte!"` + vibrazione festosa;
  - `{ derubato: n }` → `"😵 Placcato! Hai perso bottino!"` + vibrazione forte;
  - `{ colpito: n }` → `"💥 Spallata a segno!"`.

### D. Bot CPU Tattici e Credibili (`bot(id, dt)`)
Usa `const cpu = ctx.cpu(id)` ripianificando ogni `0.3–0.7 s` (mai calcoli pesanti ogni frame!):
- **Soglia di avidità personale**: dipende da `cpu.livello` e da `cpu.tratti.aggressivita / prudenza`!
  - `🐣 Facile`: o corre a depositare subito anche una singola moneta da 1 pt sprecando viaggi, oppure è troppo avido (accumula 12+ pt lentissimo senza accorgersi degli inseguitori), non anticipa la chiusura delle botole e tira spallate a vuoto inciampando spesso.
  - `🙂 Normale`: raccoglie `4–7 pt` prima di andare alla cassaforte aperta più vicina; se vede un avversario carico molto vicino tira la spallata.
  - `🔥 Difficile`: punta prioritariamente a diamanti e lingotti, decide se incassare valutando distanza dalla cassaforte aperta e tempo residuo prima che si chiuda (o prima della fine della partita: negli ultimi `5 s` corre **sempre** a incassare quello che ha in mano!), intercetta i portavalori carichi vicino alle casseforti con spallate precise e anticipa la prossima cassaforte in preapertura!

---

## 4. Test e Verifica Finale Obbligatoria

1. Scrivi `test/bottino.test.mjs` verificando:
   - la velocità cala monotonicamente all'aumentare del peso trasportato fino al minimo previsto;
   - toccare una cassaforte **chiusa** non deposita nulla, toccarne una **aperta** trasferisce tutto `inSpalla` dentro `cassaforte` svuotando il peso;
   - una spallata a segno fa cadere metà del bottino della vittima (che non può raccoglierlo subito) e attiva l'immunità temporanea; una spallata a vuoto attiva l'inciampo;
   - le partenze sono simmetriche e dentro l'arena per 3, 8 e 16 giocatori, e allo scadere contano i punti depositati (con spareggio sul trasportato).
2. Esegui `node --test test/bottino.test.mjs`, `GIOCHI=bottino node --test test/giochi.test.mjs` (3, 8, 16 bot) e `npm test` completo (tutto verde).
3. Avvia il server (`npm start`), apri `/schermo` nel browser, osserva una partita con i bot verificando che i furti, i depositi e la pioggia finale siano spettacolari e leggibili, poi ferma il server.
````
