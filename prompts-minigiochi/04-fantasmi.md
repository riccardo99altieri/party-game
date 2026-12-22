# Prompt per AI — Nuovo Minigioco 4: 👻 Raggi X (`fantasmi`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **👻 Raggi X** (`id: 'fantasmi'`), un gioco di caccia ai fantasmi tutti-contro-tutti che sfrutta in modo **fantasioso il doppio schermo (TV pubblica + Telefono privato)**: la TV mostra il salone buio di una villa infestata dove i mobili tremano in modo ambiguo, mentre **il telefono di ogni giocatore è uno Scanner a Raggi X privato** con una lente mobile che svela cosa si nasconde davvero lì sotto!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` (in particolare la regola d'oro: **"La TV non deve rivelare informazioni segrete"**!), la sezione **"Per chi sviluppa"** di `LEGGIMI.md` e `test/bench/SPECIFICA.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/polpo/phone.js` (sezione `montaPolpo`: come trasformare una mappa touch `[0,1]×[0,1]` sul telefono in un mirino fluido abbinato a un pulsante d'azione con ricarica, adattandosi bene sia in verticale sia in orizzontale);
   - `public/games/intruso/host.js`, `public/games/intruso/phone.js` e `test/intruso.test.mjs` (separazione netta tra ciò che è visibile sulla TV pubblica — `tv()` — e ciò che sa il singolo telefono privato, così né le persone in salotto né le CPU possono barare!).
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-fantasmi`, mai commit su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano** e **senza alcuna dipendenza npm**.

---

## 1. Idea e Spirito del Gioco (Indizi sulla TV + Visore Privato sul Telefono!)

Tutti i giocatori (da 3 a 16) sono Acchiappafantasmi schierati sul bordo inferiore del grande salone di una villa stregata (con tappeto rosso, divani, armature, librerie, pianoforte, quadri, baule, lampadario — circa `10–12` arredi ben distribuiti nel salone).

### Il Gioco di Squadra tra Occhi (TV) e Dito (Telefono)
1. **Cosa mostra la TV (Pubblica per tutti)**:
   - Nel salone in penombra **i fantasmi sono INVISIBILI**!
   - Tuttavia le entità nascoste disturbano l'ambiente: quando un'entità è vicina a un mobile (o si muove sul tappeto), **quel mobile trema, scricchiola o emette piccoli sbuffi di polvere ectoplasmatica**!
   - **IL TRABOCCHETTO**: sulla TV il tremolio di un mobile è **identico** sia che dietro ci sia un fantasma vero da punti, sia che dietro ci sia un **💣 Poltergeist Esplosivo (trappola!)**! Inoltre **sulla TV non si vedono le lenti degli altri giocatori** mentre cercano (altrimenti chi non scansiona copierebbe la mira altrui!): sulla TV gli altri vedono il tuo colpo **solo quando premi CATTURA** e parte il raggio protonico colorato dal tuo avatar!
2. **Cosa mostra il Telefono (Lo Scanner Privato a Raggi X)**:
   - Sullo schermo del telefono hai la piantina stilizzata del salone (stesse proporzioni `16:9` dell'area di gioco della TV, con le sagome dei mobili per orientarsi all'istante!).
   - Trascinando il dito sulla mappa muovi la tua **Lente Circolare a Raggi X** (raggio circa `11%` della larghezza del salone): fuori dalla lente la piantina è scura e mostra solo le sagome fisse dei mobili (niente tremolii sul telefono: **per vedere dove tremano i mobili devi alzare gli occhi alla TV!**); **DENTRO il cerchio verde fluorescente della tua lente**, invece, vedi a raggi X qualsiasi entità si trovi lì sotto:
     - **👻 Fantasmino (`+1 pt`)**: azzurrino, fa le boccacce vicino a un mobile.
     - **👑 Re Fantasma d'Oro (`+3 pt`)**: dorato con coroncina! È furbo: non sta fermo a lungo su un solo mobile, ma scivola da un nascondiglio all'altro lasciando lievi orme sulla TV!
     - **💣 Poltergeist Trappola (`-2 pt` e `2.0 s` di scanner in cortocircuito!)**: diavoletto rosso/viola con dinamite che scuote i mobili apposta per far sparare alla cieca chi non controlla prima con la lente!
3. **Il Pulsante `⚡ CATTURA!`**:
   - Quando hai centrato un fantasma buono nella tua lente sul telefono, premi il grande pulsante **⚡ CATTURA!** (puoi premerlo con l'altro pollice mentre tieni la lente, oppure subito dopo aver posizionato la lente: la lente **resta dove l'hai lasciata** anche se alzi il dito!).
   - Sulla TV parte un **raggio protonico elettrico** del colore del tuo giocatore dal tuo avatar fino al punto mirato (`sfx.zap()` / `sfx.moneta()`):
     - Se nel raggio di cattura c'è uno o più fantasmi buoni: **CATTURATO!** Il fantasma diventa visibile a tutti sulla TV mentre viene risucchiato nel raggio con `+1` o `+3`! (**Gara di velocità**: se due giocatori inquadrano lo stesso Re Fantasma, lo prende il primo che preme CATTURA!).
     - Se c'è un **💣 Poltergeist Trappola**: *KABOOM!* (`sfx.boom()`), esplosione ectoplasmatica sulla TV, `-2 pt` (il punteggio non scende sotto `0`) e il tuo scanner frigge con statica elettrica per `2.0 s`!
     - Se spari a vuoto: il raggio fa una scintilla sul pavimento e va comunque in **ricarica di `1.3 s`** (così sparare a caso ovunque non funziona mai!).
4. **Escalation (`60 secondi` totali)**:
   - `0–45 s`: numero di entità simultanee calibrato sul numero di giocatori (es. `max(3, Math.ceil(n * 0.55))` fantasmi veri + `2–3` Poltergeist trappola + `1` Re Fantasma d'Oro ogni ~10 s); appena un fantasma viene catturato (o scade dopo ~9–12 s cambiando nascondiglio), ne compare un altro altrove.
   - **Ultimi `15 secondi` (`🔔 MEZZANOTTE! ORDA ECTOPLASMICA!`)**: rintocco spettacolare, raddoppiano i fantasmi in sala (inclusi **2 Re Fantasma d'Oro** contemporaneamente e più trappole!) per un finale caotico ed esaltante!

---

## 2. Struttura dei File da Creare / Aggiornare

1. `public/games/fantasmi/regole.js` — logica pura: disposizione dei mobili del salone, coordinate normalizzate `[0, 1] × [0, 1]`, generazione/movimento entità (`fantasma`, `re`, `trappola`), funzione **`vistaPubblicaTv(mondo)`** (restituisce SOLO gli indizi visibili sulla TV — quali mobili tremano e lievi passetti — senza MAI esporre il `tipo` dell'entità!), funzione **`dentroLente(mondo, lx, ly)`** (restituisce cosa vede un singolo giocatore dentro il raggio `R_LENTE` della sua lente!), risoluzione di `cattura(mondo, idGiocatore, lx, ly)` e calcolo punteggi.
2. `public/games/fantasmi/host.js` — rendering 1920×1080 del salone stregato, mobili che vibrano/dondolano, avatar schierati in basso con zainetto acchiappafantasmi che puntano nella direzione dell'ultimo colpo, raggi protonici animati, fantasmi risucchiati, classifica live e bot CPU onesti (`bot(id, dt)`).
3. `public/games/fantasmi/phone.js` — piantina interattiva del salone con effetto "visore notturno a raggi X" verde smeraldo dentro il cerchio della lente (con reticolo radar, sagome dei fantasmi/trappole visibili solo lì dentro, statica elettrica se in cortocircuito) + grande pulsante **⚡ CATTURA!** con ricarica.
4. `public/games/index.js` — aggiungi `'fantasmi'` a `ELENCO` e aggiungi `scanner: { emoji: '👻', nome: 'Lente a raggi X' }` in `CONTROLLI`.
5. `test/fantasmi.test.mjs` — test unitari completi su `regole.js` (incluso il test di segretezza della vista TV, come in `test/intruso.test.mjs`!).
6. `LEGGIMI.md` — aggiorna tabella dei minigiochi, sezione descrittiva e lista dei test.
7. `ANALISI-MINIGIOCHI.md` — aggiorna il documento vivo seguendo la regola in cima al file: aggiungi la scheda tecnica di `fantasmi` nella Sezione 2, inseriscilo nella matrice della Sezione 3 e segna `04-fantasmi.md` come `✅ Implementato` nella Sezione 4.

---

## 3. Specifica Tecnica Dettagliata

### A. Sicurezza dell'Informazione Privata & Protocollo di Rete
- **Non mandare MAI l'elenco completo delle entità della sala a tutti i telefoni** (né esporlo nella vista TV usata dai bot)!
- Quando un telefono sposta la lente (`api.invia({ m: [u, v] })`, throttled ogni `~45 ms`), `host.js` aggiorna la posizione `(u, v)` della lente di quel giocatore; inoltre `host.js` invia periodicamente (ogni `~80 ms`, e subito dopo uno spostamento significativo) a ciascun telefono humano **solo le entità attualmente intersecate da `dentroLente(mondo, q.u, q.v)`** (con le loro coordinate `[x, y, tipo]` così sul bordo della lente vengono clippate realisticamente col `ctx.clip()` circolare della lente sul canvas del telefono!).
- Quando il telefono preme **⚡ CATTURA!** (`api.invia({ c: 1, a: [u, v] })`), `host.js` esegue `cattura(mondo, id, u, v)` e risponde con l'esito (`preso`, `trappola`, `vuoto`) per suono, vibrazione e feedback visivo sul telefono.
- Supporta sia orientamento **verticale** (mappa sopra, pulsante CATTURA grande sotto) sia **orizzontale** (`@media (orientation: landscape)`: mappa a sinistra, pulsante a destra, esattamente come in `public/games/polpo/phone.js`!).

### B. Resa Visiva sulla TV (`host.js` — 1920×1080)
- **Salone della Villa**: pavimento a parquet scuro e grande tappeto bordeaux al centro, luce lunare bluastra dalle finestre sullo sfondo, e i `10–12` arredi disegnati con forme vettoriali pulite e riconoscibili (Poltrona, Divano, Pianoforte, Libreria, Armatura, Baule, Orologio a pendolo, Tavolo, Quadro, Lampadario…) che **corrispondono esattamente alle icone/sagome sulla piantina del telefono** così la mappa mentale TV ↔ Telefono è istantanea!
- Quando un mobile è scosso da un'entità (vera o trappola!), oscilla con `Math.sin(t * 38)` ed emette piccole stelline/polvere bianca — **stesso identico effetto per fantasmi e Poltergeist trappola!**
- In basso (`y ≈ 1010`) la fila degli avatar dei giocatori (scalati per 3–16 giocatori) con etichetta nome e punteggio; quando uno spara, parte un raggio a zig-zag luminoso col suo colore fino al punto `(u, v)` del salone, e se ha catturato qualcosa l'entità appare finalmente sulla TV in una spirale luminosa!
- Ricorda: niente `window` in `host.js` o `regole.js`; manda `ctx.vista` già in `crea(ctx)`.

### C. Bot CPU Onesti (`bot(id, dt)`)
I bot devono rispettare al 100% la regola anti-cheat (`test/bench/SPECIFICA.md`):
1. Il bot chiama **esclusivamente `vistaPubblicaTv(mondo)`** per osservare quali mobili/zone stanno tremando sulla TV (con ritardo `cpu.reazione()`), **senza sapere se sotto c'è un fantasma, un Re d'Oro o una trappola**!
2. Muove la propria lente `(u, v)` a velocità finita umana verso un indizio notato (evitando magari una zona dove ha appena visto sparare un altro giocatore sulla TV!).
3. **Solo quando la sua lente è arrivata sul posto**, legge `dentroLente(mondo, u, v)` e attende il tempo umano di riconoscimento visivo (`cpu.pensa(0.18, 0.45)`):
   - Se vede un **Poltergeist trappola**: `🔥 Difficile` si ferma e cambia mobile (sbaglia rarissimamente, `prob ~0.02`); `🙂 Normale` ogni tanto ha il dito troppo precipitoso (`prob ~0.09`); `🐣 Facile` spesso spara d'impulso appena vede tremare il mobile prima ancora di leggere bene la lente (`prob ~0.24`)!
   - Se vede un **Fantasma o Re d'Oro**: centra e preme CATTURA (con `🔥 Difficile` più rapido nel passare ai mobili dove vede muoversi una scia da Re Fantasma).

---

## 4. Test e Verifica Finale Obbligatoria

1. Scrivi `test/fantasmi.test.mjs` verificando:
   - **segretezza della TV**: `vistaPubblicaTv(mondo)` segnala gli indizi/mobili scossi ma non contiene mai il tipo (`fantasma`, `re`, `trappola`) né distingue una trappola da un fantasma vero;
   - **raggio della lente**: `dentroLente(mondo, u, v)` restituisce solo le entità entro `R_LENTE` e nessuna di quelle lontane;
   - **cattura, gara e trappola**: catturare un fantasma/Re assegna `+1`/`+3` e lo rimuove così un secondo colpo immediato nello stesso punto va a vuoto; colpire una trappola toglie `2` punti (senza scendere sotto `0`) e blocca lo scanner per `2.0 s`;
   - ricarica del raggio e fase finale di Mezzanotte funzionano correttamente.
2. Esegui `node --test test/fantasmi.test.mjs`, `GIOCHI=fantasmi node --test test/giochi.test.mjs` (3, 8, 16 bot) e `npm test` completo (tutto verde).
3. Avvia il server (`npm start`), apri `/schermo` nel browser, verifica una partita intera con i bot assicurandoti che il salone, gli indizi e i raggi protonici siano chiari e spettacolari, poi ferma il server.
````
