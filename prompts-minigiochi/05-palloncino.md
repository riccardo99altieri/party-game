# Prompt per AI — Nuovo Minigioco 5: 🎈 Palloncino al Limite (`palloncino`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🎈 Palloncino al Limite** (`id: 'palloncino'`), un gioco *Push-Your-Luck* (rischia o metti in salvo!) ad altissima tensione da salotto, con un **controller fantasioso e mimetico sul telefono**: uno **stantuffo da pompa verticale (`⬆️⬇️`) a corsa analogica dosabile** abbinato al pulsante **🪢 ANNODA!**

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md`, la sezione **"Per chi sviluppa"** di `LEGGIMI.md` e `test/bench/SPECIFICA.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/mungi/regole.js`, `public/games/mungi/host.js` e `public/games/mungi/phone.js` (disposizione in celle `ctx.griglia` per 3–16 giocatori, gesto fisico sul telefono mentre gli occhi spiano la TV, gestione pulita di stordimento e punteggi);
   - `public/games/cameriere/host.js` (celle individuali leggibili con record/punteggio e corona `👑` sul leader);
   - `test/mungi.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-palloncino`, mai commit su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano** e **senza alcuna dipendenza npm**.

---

## 1. Idea e Spirito del Gioco (Sangue Freddo, Dosaggio del Dito e Sguardi in TV!)

Per `55 secondi` tutti i giocatori gonfiano palloncini giganti cercando di accumulare più punti possibile **annodandoli prima che scoppino in faccia!**

### Come funziona la Pompa Analogica sul Telefono (`phone.js`)
Lo schermo del telefono mostra una grande **Pompa a Stantuffo** col tubo collegato al colore del giocatore e, a lato o in basso, un pulsante ben separato e impossibile da premere per sbaglio: **🪢 ANNODA E INCASSA!**
1. **Ciclo fisico dello stantuffo (`⬆️ tira su → ⬇️ spingi giù`)**:
   - Afferri col dito la **maniglia a T** dello stantuffo e la **alzi verso l'alto** (`pos` da `1` in fondo verso `0` in cima): alzandola aspiri aria nuova nel cilindro (si vede la camera d'aria riempirsi!).
   - Poi **spingi la maniglia verso il basso**: tutta la corsa fatta **verso il basso** (`deltaGiu > 0`) inietta aria proporzionale nel palloncino!
   - **Perché questo controllo touch è geniale**:
     - Quando il palloncino è appena iniziato e piccolo, fai **grandi pompate su-e-giù a tutta corsa** per gonfiarlo velocemente!
     - Quando sulla TV il tuo palloncino è diventato mostruoso, teso e tremante, **usi la sensibilità analogica del dito per fare MICRO-POMPATE di pochi millimetri** (*psst… psst…*), spremendo altri 10–15 punti col cuore in gola prima di toccare **🪢 ANNODA!**
   - Sul telefono **NON c'è una barra che rivela il punto di scoppio**: sul telefono vedi i punti in cassaforte, il valore attuale del palloncino che stai gonfiando (`+X pt se annodi ora!`) e senti il cilindro diventare più "duro"/caldo, ma **i segnali di pericolo del palloncino si guardano sulla TV!**

### Il Punteggio Esponenziale e il Mind-Game Equo sulla TV
1. **Il coraggio paga davvero**:
   - Il valore di un palloncino cresce **più che linearmente** con l'aria immessa `aria` (es. `aria` da `0` a `100` unità: `valorePalloncino(aria) = Math.round(aria * 0.6 + (aria * aria) / 55)`, quindi un palloncino piccolo a `aria = 25` vale solo `~26 pt`, uno medio a `50` vale `~75 pt`, uno grande a `75` vale `~147 pt`, uno estremo a `95` vale `~221 pt`!). Fare tanti palloncini minuscoli e codardi rende pochissimo rispetto a spingersi vicino al limite!
2. **Soglie di Scoppio Eque + Spiare gli Amici sulla TV!**:
   - La serie dei palloncini della partita (`Palloncino #1, #2, #3, #4…`) è generata da `seeded(seme)` ed è **LA STESSA SEQUENZA per tutti i giocatori**! Ogni palloncino `k` della serie ha una propria soglia segreta di scoppio `limite[k]` pescata tra `52` e `98` unità d'aria (alcuni sono "fragili", altri sono "super elastici"!).
   - Sulla TV ogni giocatore ha sul proprio palloncino l'etichetta **`#1`**, **`#2`**, **`#3`**…: se vedi che il tuo amico più veloce di te sta gonfiando il palloncino **`#2`** e gli **SCOPPIA IN FACCIA** quando valeva `130 pt`, **tu che stai ancora gonfiando il tuo `#2` capisci subito che il `#2` scoppia a 130 e premi 🪢 ANNODA a 120 pt salvandoti!**
3. **I 3 Segnali Visivi sulla TV (Leggere la Gomma!)**:
   - Oltre a spiare gli altri, ogni palloncino mostra sulla TV il proprio **stress relativo `s = aria / limite`** in modo visivo ma non numerico (con una piccola soglia leggermente sfumata `inizioTremolio` per palloncino così non è un semaforo meccanico banale):
     - `s < 0.65`: gomma piena e opaca, avatar sorridente che pompa.
     - `0.65 <= s < 0.84`: **gomma lucida** (grande riflesso bianco teso), palloncino che ondeggia, avatar concentrato.
     - `s >= 0.84` (**Zona Rossa!**): il palloncino diventa leggermente **semitrasparente**, **vibra ad alta frequenza**, emette piccoli scricchiolii e **l'avatar strizza gli occhi con goccioline di sudore**! Può scoppiare da un momento all'altro (`s >= 1.0`)!
4. **Annodare vs Scoppiare**:
   - **🪢 ANNODA**: se premi Annoda (con almeno `aria >= 10` per evitare tocchi involontari a palloncino vuoto), il palloncino chiuso vola verso il soffitto della tua cella restando legato lì in alto come trofeo visibile!, incassi `valorePalloncino(aria)` nella tua cassaforte (`sfx.moneta()`) e dopo `0.55 s` hai già il palloncino `#(k+1)` pronto da gonfiare.
   - **💥 SCOPPIO (`aria >= limite`)**: *BOOM!* (`sfx.boom()`, coriandoli di gomma ovunque), perdi tutti i punti non annodati di *quel* palloncino (`0 pt`), l'avatar resta con la faccia annerita/stordita (`pose: 'hit'`, `espr: 'stordito'`) per `2.2 secondi`, poi passa al palloncino `#(k+1)`.
   - **Allo scadere dei `55 secondi`**: contano **solo i palloncini annodati**! (Chi non fa in tempo a premere **🪢 ANNODA!** prima dello `0` sul cronometro vede il palloncino non legato sgonfiarsi via con un fischio buffo — quindi negli ultimi 3 secondi tutti corrono ad annodare quello che hanno in mano!).

---

## 2. Struttura dei File da Creare / Aggiornare

1. `public/games/palloncino/regole.js` — logica pura: generazione deterministica della serie di palloncini `seriePalloncini(seme)` (`{ limite, inizioLucido, inizioCritico }`), formula quadratica `valorePalloncino(aria)`, livello di stress visivo `statoGomma(aria, spec)`, funzioni `pompaAria(gioc, deltaAria, t)` e `annodaPalloncino(gioc, t)`, limiti anti-cheat di portata massima d'aria al secondo, punteggio e spareggio (a parità di punti incassati vince il singolo palloncino più grosso annodato: `punti + migliorPalloncino * 0.001`).
2. `public/games/palloncino/host.js` — rendering 1920×1080 con `ctx.griglia(n, ...)`: in ogni cella l'avatar accanto alla pompa, il palloncino che cresce davvero fino a riempire quasi la cella (con riflesso lucido, trasparenza e tremolio nella zona critica, numero `#k` stampato sopra e valore potenziale `+X`), i palloncini già annodati che galleggiano in alto nella cella come trofei, esplosione con fumo/brandelli di gomma allo scoppio, e IA dei bot (`bot(id, dt)`).
3. `public/games/palloncino/phone.js` — canvas interattivo della **Pompa a Stantuffo** + pulsante **🪢 ANNODA!** + contatore punti sicuri vs valore attuale del palloncino.
4. `public/games/index.js` — aggiungi `'palloncino'` a `ELENCO` e aggiungi `pompa: { emoji: '🎈', nome: 'Pompa e annoda' }` in `CONTROLLI`.
5. `test/palloncino.test.mjs` — test unitari completi su `regole.js`.
6. `LEGGIMI.md` — aggiorna tabella dei minigiochi, sezione descrittiva e lista dei test.
7. `ANALISI-MINIGIOCHI.md` — aggiorna il documento vivo seguendo la regola in cima al file: aggiungi la scheda tecnica di `palloncino` nella Sezione 2, inseriscilo nella matrice della Sezione 3 e segna `05-palloncino.md` come `✅ Implementato` nella Sezione 4.

---

## 3. Specifica Tecnica Dettagliata

### A. Ergonomia Perfetta della Pompa sul Telefono (`phone.js`)
- Dividi chiaramente lo schermo del telefono in modo che **pompare veloce non tocchi mai per sbaglio ANNODA**:
  - Parte superiore: barra con `🔒 Sicuri: X pt` e cronometro `⏱`.
  - Zona principale (es. `72%` dell'altezza, o colonna sinistra larga): canvas della **Pompa a Stantuffo**:
    - Disegna il cilindro metallico graduato, il tubo flessibile del colore del giocatore e l'asta con la grande **maniglia a T** afferrabile ovunque nella zona della pompa (`cattura(zonaPompa, e.pointerId)`).
    - Tracciando `y` del dito normalizzata in `[0, 1]` (`0` = tutto su, `1` = tutto giù): quando il dito sale (`dy < 0`) l'asta sale ricaricando il cilindro; quando il dito scende (`dy > 0`) accumula `ariaDaMandare += dy * ARIA_PER_CORSA` (es. una pompata intera da cima a fondo = `~12` unità d'aria, quindi servono `~5–8` pompate piene per arrivare in zona critica, e una micro-spinta di `10%` della corsa manda solo `~1.2` unità d'aria!).
    - Invia i pacchetti d'aria `{ p: ariaAccumulata }` ogni `50 ms` (con vibrazione leggera `api.vibra(10)` a fine corsa in basso + sbuffo visivo d'aria nel tubo).
  - Fascia inferiore ben distinta: grande pulsante verde/oro **`🪢 ANNODA! (+X pt)`** (disabilitato/grigio se `aria < 10` o se stordito dallo scoppio, così nessuno spreca un click a vuoto; attivo e brillante appena il palloncino è annodabile!).
  - Allo scoppio (`{ scoppio: 1 }`): `api.vibra([160, 50, 200])` + effetto visivo `"💥 SCOPPIATO!"` sullo schermo del telefono per `2.2 s`.

### B. Protezione Rete e Coerenza in `regole.js` / `host.js`
- Come in `lumache`, usa un piccolo *token bucket* in `regole.js` (`ARIA_MAX_SEC`, es. `~42` unità/s, pari a ~3,5 pompate piene al secondo) così pacchetti anomali non gonfiano un palloncino in 1 frame.
- Manda `ctx.vista` già in `crea(ctx)` e aggiorna i telefoni con `ctx.invia(q.id, { aria, valore, punti, k, stordito })` così il bottone **🪢 ANNODA! (+X pt)** mostra sempre il valore esatto che incasseresti premendolo ora.
- Negli ultimi `5 secondi` fai lampeggiare sulla TV un promemoria **`⏰ ANNODA PRIMA DELLO ZERO!`** così tutti capiscono che un palloncino rimasto aperto allo scadere non conta!
- Non usare mai `window` in `host.js` o `regole.js`.

### C. Bot CPU con Vera Psicologia da Salotto (`bot(id, dt)`)
Usa `const cpu = ctx.cpu(id)`:
- **Regola d'oro anti-cheat**: la CPU **NON legge MAI `limite[k]`**!
- Cosa vede davvero la CPU (proprio come una persona sul divano):
  1. Il proprio valore attuale, il numero `#k` del proprio palloncino e lo **stato visivo della gomma** (`normale`, `lucido`, `critico`) sulla TV, percepito dopo `cpu.reazione()`.
  2. **Gli scoppi (e i grandi annodamenti) già avvenuti sulla TV agli altri giocatori sul palloncino `#k`**! Se un altro giocatore è appena esploso sul palloncino `#k` a `145 pt`, `🔥 Difficile` (e a volte `🙂 Normale`) memorizza che `#k` scoppia intorno a `145` e si ferma con prudenza poco prima!
  3. Il cronometro generale: quando mancano meno di `2.5–3.5 s` alla fine dei `55 s`, un bot attento smette di rischiare e **annoda quello che ha in mano** per non restare col palloncino aperto allo scadere!
- **Differenza tra i 3 livelli**:
  - `🐣 Facile`: pompa a ritmo incostante; a volte è troppo fifone (annoda palloncini piccoli appena diventano lucidi), altre volte non si ferma nella zona critica o dimentica di annodare prima dello scadere del tempo, scoppiando spesso.
  - `🙂 Normale`: rallenta quando vede la zona critica, fa 1–2 piccole pompate extra in base a `cpu.tratti.aggressivita / prudenza` e poi annoda; a volte nota gli scoppi altrui sullo stesso `#k`.
  - `🔥 Difficile`: pompa rapido all'inizio, appena entra in zona critica passa alle **micro-pompate**, sfrutta sistematicamente le informazioni degli scoppi altrui visti in TV sullo stesso `#k`, calibra il rischio sulla classifica (osa un soffio in più se è dietro negli ultimi 15 s, incassa sicuro se è già primo!) e annoda sempre in tempo prima dello zero finale.

---

## 4. Test e Verifica Finale Obbligatoria

1. Scrivi `test/palloncino.test.mjs` verificando:
   - `valorePalloncino` è strettamente crescente e superlineare (es. `valorePalloncino(80) > 2.5 * valorePalloncino(40)`);
   - `seriePalloncini(seme)` è deterministica e genera la stessa identica sequenza per tutti i giocatori;
   - superare `limite` provoca lo scoppio (`0` punti aggiunti alla cassa, stordimento di `2.2 s` durante il quale pompare non ha effetto, passaggio al palloncino `#(k+1)`);
   - `annodaPalloncino` prima del limite somma correttamente i punti in cassa e avanza a `#(k+1)`, mentre un palloncino non annodato a fine tempo non somma punti.
2. Esegui `node --test test/palloncino.test.mjs`, `GIOCHI=palloncino node --test test/giochi.test.mjs` (3, 8, 16 bot) e `npm test` completo (tutto verde).
3. Avvia il server (`npm start`), apri `/schermo` nel browser, osserva una partita con i bot verificando i palloncini che si gonfiano, tremano, volano annodati sul soffitto della cella o esplodono, poi chiudi il server.
````
