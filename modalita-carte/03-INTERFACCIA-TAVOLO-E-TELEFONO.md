# 🖥️📱 Interfaccia Utente, Esperienza Tavolo + Telefono e Segretezza

Questo documento descrive come il gioco prende vita tra **lo schermo del computer/TV (il Tavolo Centrale condiviso)** e **i telefoni dei giocatori (la Mano Privata)**, rispettando rigorosamente i vincoli tecnici del progetto:
- **Rete locale HTTP senza sensori speciali**: zero giroscopio, zero microfono, zero fotocamera; tutto funziona con **Pointer Events / Touch / Drag-and-Drop** su qualsiasi browser mobile.
- **Compatibilità iPhone/iOS**: ogni chiamata a `api.vibra()` è sempre affiancata da un chiaro segnale visivo e sonoro.
- **Segretezza assoluta sulla TV**: nessuno stato segreto viene mai esposto nel DOM/Canvas della TV né trasmesso in broadcast agli altri telefoni.

---

## 1. Accesso dalla Lobby Principale (Modalità Autonoma)

Come richiesto, la modalità **`🃏 Carte`** è **completamente separata** sia dal Party Game (Torneo / Scelta libera) sia dal Quiz:

1. **Pulsante in Lobby (`public/host/app.js`)**:
   - Accanto a `🏆 Torneo`, `🎯 Scelta libera` e `🧠 Quiz`, compare il quarto grande pulsante indipendente: **`🃏 Carte`** (*"Ultimo Brindisi"*), attivo da `3` a `16` giocatori (umani e/o bot CPU).
2. **Modale di Avvio (`🍷 Nuovo Banchetto — Ultimo Brindisi`)**:
   - **Come si gioca** (impostazione `modalita`, vedi [01 §2.5](./01-REGOLAMENTO-COMPLETO.md)): due pulsanti grandi, con una riga di spiegazione sotto:
     - **`🕯️ A turno`** — *"Uno alla volta: si vede bene chi fa cosa"* (*predefinita*)
     - **`🎭 Tutti insieme`** — *"Tutti scelgono nello stesso momento: meno attesa quando siete in tanti"*
   - **Durata della partita** (la durata stimata cambia con giocatori e modalità, vedi [04 §1.3](./04-BILANCIAMENTO-BOT-ED-ESEMPIO-PARTITA.md)):
     - `⚡ Lampo` (**2 Portate**, da ~10 min in 4 a ~17 min in 16)
     - `🍷 Classica` (**3 Portate**, da ~15 min in 4 a ~27 min in 16 — *predefinita*)
     - `👑 Gran Banchetto` (**4 Portate**, da ~20 min in 4 a ~36 min in 16)
   - **Ritmo del turno**: `Rapido (15 s)` · `Normale (20 s, predefinito)` · `Tranquillo (35 s)`.
   - **Tutorial Rapido in 1 Schermata**: checkbox `📖 Mostra le 3 regole illustrate prima di iniziare` (attiva di default alla prima partita).
   - Tutte le scelte, **modalità compresa**, si ricordano in `localStorage` sotto `pg-carte`.
   - Pulsanti `Annulla` e `A Tavola! ▶` (avviabile anche direttamente dal telefono del **Capo `👑`** nella sua vista lobby, con le ultime impostazioni usate).
3. **Presentazione delle carte nuove**: all'inizio di ogni Portata che introduce carte mai viste (la 1ª, la 2ª e la 3ª), la TV le mostra in grande una alla volta con la loro riga di spiegazione (`~4 s` l'una, `Avanti ▶` per saltare). Nella 1ª Portata i quattro Tesori numerici si presentano insieme in un'unica schermata.

---

## 2. Lo Schermo del Computer / TV — *"Il Tavolo di Velluto"* (`1920×1080`)

Lo schermo centrale è una elegante tavola reale rivestita in velluto bordeaux/verde bosco con finiture dorate, progettata per essere **leggibile a 3 metri di distanza dal divano**.

### 2.1 Fascia Superiore (~12% altezza) — Stato della Portata
- **Sinistra**: Badge `Portata X di N` (che nell'ultima manche diventa un banner dorato **`🍷 L'ULTIMO BRINDISI`**) + Mazzo di Pesca con contatore carte e Pila degli Scarti.
- **Centro**: **Il Vassoio dei Calici di Riserva** (`🏆 🏆 🏆 ○`). Mostra fisicamente quanti Calici nuovi entreranno ancora prima che il tavolo inizi a restringersi fino all'ultimo Calice!
- **Destra**: Banner del **Giocatore di Turno** (testa dell'avatar + nome + **`🕯️ Tocca a…`** + barra/anello del timer da `20 s`, che negli ultimi `5 s` pulsa in rosso con `sfx.tic()`).

### 2.2 Centro del Tavolo (~64% larghezza × ~78% altezza) — I Grandi Calici
Al centro sono allineati i **`3`, `4` o `5` Calici Attivi**, ciascuno identificato da **Nome, Gemma Colorata e Forma** distintiva per chiamarli a voce senza ambiguità (anche per chi è daltonico):
1. **🔴 Calice Rubino** *(rosso cremisi, gemma a rombo)*
2. **🔵 Calice Zaffiro** *(blu reale, gemma a goccia)*
3. **🟢 Calice Smeraldo** *(verde vivo, gemma ottagonale)*
4. **🟡 Calice Ambra** *(oro caldo, gemma a stella — da 7+ giocatori)*
5. **🟣 Calice Ametista** *(viola ametista, gemma a luna — da 11+ giocatori)*
*(Nell'Ultima Portata, il **`🔴 Calice Rubino`** sfoggia una corona d'oro e la gemma incastonata **`🏆 CALICE REALE (+3 💎)`**, a qualsiasi numero di giocatori).*

**Sotto/dentro ogni Calice si vede chiaramente**:
- **Indicatore di Capienza (`2/5 carte`)**:
  - `0/5` o `1/5`: etichetta discreta *"Versa almeno 2 carte per brindare"*.
  - `2/5 .. 4/5`: bagliore caldo **`🍷 PRONTO AL BRINDISI`** + somma provvisoria dei soli Rubini *visibili* (es. `Visibili: 5 💎 + 2 🎴?`).
  - `5/5`: bordo pulsante **`🌊 TRABOCCANTE! (Solo Brindisi)`**.
- **La Pila Verticale delle Carte Versate (`dal fondo [1] alla cima [5]`)**:
  - **Carta Scoperta**: miniatura nitida con simbolo, valore/effetto (`💎 +3`, `🌿 +1 Antidoto`, `✨ ×2`, `🪞`; mai il `☠️ Veleno`, che si versa solo coperto) e **mini-testa dell'avatar di chi l'ha versata**.
  - **Carta Coperta**: dorso blu/oro con sigillo di ceralacca **`🎴 ?`** e **mini-testa ben visibile dell'avatar di chi l'ha versata**! *(Così tutta la stanza sa sempre CHI ha messo quel misterioso ingrediente nel Calice Smeraldo!).*

### 2.3 Colonna Destra / Cornice Giocatori (~32% larghezza) — Classifica Viva & Indicatori Tattici
Come nella modalità Quiz, tutti i `3–16` giocatori sono sempre visibili in classifica ordinata (con animazione fluida dei sorpassi):
- Posizione + **Mini-testa dell'avatar** + Nome + indicatore **`🕯️`** sul giocatore attualmente di turno.
- **Contatore Carte in Mano (`🃏×4`)**:
  - Normale (`🃏×2 .. 🃏×5`): bianco/grigio.
  - **`🃏×1`**: ambra (*"Attenzione: quasi a secco!"*).
  - **`🃏×0`**: badge rosso lampeggiante **`🍷 DEVE BERE!`** (tutto il salotto vede che al suo prossimo turno sarà costretto a brindare!).
- **Indicatore Gettone `🥂 Cin-Cin`**: **moneta d'oro** con `🥂` se il giocatore può ancora imbucarsi in questa Portata (due monete per il fanalino di coda nell'Ultima Portata), **grigia, tratteggiata e sbarrata** se già usata.
- **⚠️ Durante la finestra di un Brindisi queste due indicazioni restano congelate** per tutti (contatore `🃏` e Gettone `🥂`): si aggiornano solo allo scadere del timer, altrimenti rivelerebbero in anticipo chi si è unito o chi ha usato l'Anello. Fa eccezione lo `🦅 Scippo`, che è pubblico appena viene giocato.
- **Totale Rubini (`💎`)**: grande e leggibile (mascherato con **`🤫`** durante l'Ultimo Calice dell'Ultima Portata!).

### 2.4 Regia Teatrale della Sequenza di Brindisi sulla TV
Quando qualcuno preme `🍷 BRINDA!`:
1. **Zoom sul Calice Alzato (`7 s`)**: lo sfondo si attenua leggermente, il Calice scelto si ingrandisce al centro con l'avatar del Brindatore che lo solleva e il banner **`🥂 [NOME] ALZA IL CALICE [COLORE]! CHI SI UNISCE? (7s)`**.
   - Se durante i `7 s` qualcuno lancia **`🦅 Scippo al Volo`**, un lampo cremisi attraversa lo schermo (*SWOOSH!*): l'avatar dello scippatore piomba in scena e strappa il Calice dalle mani del primo giocatore!
2. **Svelamento degli Imbucati (`t = 0.0 s`)**: allo scadere dei `7 s`, compaiono attorno al Calice con un *Cin-Cin!* cristallino tutte le mini-teste di chi ha premuto `🥂` (e l'eventuale aura argentata `🛡️` su chi ha usato l'*Anello d'Argento*).
3. **Alchimia Carta per Carta (~0,9 s a carta, dal fondo alla cima; con più di `6` carte il ritmo accelera, così la rivelazione non supera mai i `6 s`)**:
   - Ogni carta della pila si ingrandisce e si gira in sequenza con rullo crescente:
     - Sui **Tesori**: pioggia di scintille dorate e il contatore **`💎 Valore Calice`** sale con suono musicale ascendente (`sfx.punto(i)`).
     - Sul **`☠️ Veleno Reale`**: *FSHHH!* Il liquido dentro il grande Calice vira istantaneamente al **viola/verde tossico** con bolle e il teschio dell'autore! (Se invece c'era già uno Scudo `🛡️`, la bolla verde respinge il teschio in frantumi!).
     - Sulla **`🌿 Foglia d'Antidoto`**: *CHIME!* Un fascio di luce smeraldo purifica il liquido riportandolo **oro brillante** (o accende una bolla-scudo `🛡️` attorno al calice).
     - Sullo **`🪞 Specchio`**: bagliore argentato che si trasforma visivamente nella carta subito sotto, ma col volto del nuovo autore!
     - Sull'**`✨ Elisir Doppio`**: esplosione dorata **`×2!`** che raddoppia il numero sul contatore!
4. **Verdetto Finale (~2,5 s + eventuale pulsante `Avanti ▶` o passaggio morbido automatico dopo `3,5 s`)**:
   - **Se ✨ PURO**: fanfara festosa, gli avatar che hanno bevuto esultano e i `💎` volano nei loro punteggi (con eventuale passaggio furtivo di `🦝 Mano Lesta` prima dell'incasso).
   - **Se ☠️ AVVELENATO**: nuvola di fumo viola, gli avatar non protetti tossiscono (`-2 💎`), chi aveva `🛡️ Anello d'Argento` brilla illeso rubando `+2 💎`, e **l'avatar dell'Avvelenatore ride trionfante** mentre l'intero forziere di `💎` del Calice vola verso il suo nome in classifica!

### 2.5 L'Ultimo Calice sulla TV *(regole in [01 §5](./01-REGOLAMENTO-COMPLETO.md))*
1. Le luci si abbassano, il Calice rimasto si svuota (senza mostrare le carte) e va al centro, molto grande, con la scritta **`🍾 ULTIMO CALICE`**.
2. **Quattro versamenti**: sotto il Calice compaiono `4` posti vuoti e il banner *"Versa [Nome] (2 di 4)"*; le carte si posano una alla volta con la faccia dell'autore.
3. **La scelta**: banner **`CHI HA IL CORAGGIO DI BERE? (10s)`** e la fila di tutte le mini-teste. Accanto a chi ha scelto compare un **`✔`** uguale per tutti: **mai** che cosa ha scelto.
4. **Svelamento**: le teste di chi beve fanno un passo avanti verso il Calice, le altre si scansano. Poi la solita rivelazione carta per carta e il verdetto.
   - Se non beve nessuno: *"Nessuno si fida… vediamo cosa c'era!"*, e le carte si svelano lo stesso.

### 2.6 La Modalità `🎭 Tutti Insieme` sulla TV *(regole in [01 §6](./01-REGOLAMENTO-COMPLETO.md))*
La paura più grande di questa modalità è **non capire che cosa sta succedendo**: per questo si sceglie insieme, ma sulla TV gli eventi si vedono sempre **uno alla volta**.
- Al posto di "Tocca a…" c'è **`🎭 SCEGLIETE TUTTI! (18s)`**, con un `✔` accanto a chi ha confermato (mai che cosa) e la **`🕯️ Candela`** accanto al nome di chi viene per primo in questo giro.
- Dopo la scelta, una striscia in alto indica la fase in corso: **`1 Colpi di Scena → 2 Versamenti → 3 Brindisi`**.
- Le carte **non cadono mai tutte insieme**: entrano nei Calici una alla volta (`~0,3 s` l'una), ognuna partendo dalla faccia di chi l'ha versata, e il Calice che la riceve si illumina.
- I Calici alzati si accendono tutti con le teste di chi li ha alzati, poi si risolvono uno alla volta con la regia di §2.4. Se più persone hanno alzato lo stesso Calice, il banner dice **`[NOMI] SI DIVIDONO IL CALICE [COLORE]!`**.
- Le pile possono arrivare a `10` carte: oltre la quinta le miniature si sovrappongono di più, ma simbolo e testina restano sempre visibili.

---

## 3. Il Telefono — *"La Tua Mano Segreta"*

L'interfaccia mobile (`public/carte/phone.js`) è pensata per essere usata **con un solo pollice**, in verticale, con tasti generosi e zero tocchi involontari.

### 3.1 Barra Superiore Fissa del Telefono
- Colore personale del giocatore + **I tuoi Rubini: `💎 14`** (o `🤫` nel finale) + stato del tuo gettone: moneta d'oro **`Gettone`** oppure moneta sbarrata **`Gettone usato`** (toccandola si apre la scheda che spiega quando serve e quando no) + numero carte (`🃏 4/5`).
- **Mazzo di pesca**: le carte appena arrivate restano coperte sul mazzo finché non le si tira su, toccandolo o trascinando via la carta (che si gira in volo). Dopo `8 s` (`4 s` se tocca a te) arrivano da sole; nelle pagine di inizio Portata non c'è fretta. Durante un Brindisi si aspetta, tranne le Reazioni appena pescate, che si possono usare subito.
- Indicatore stato turno:
  - Quando tocca a un altro: *"🕯️ Turno di Marco — Puoi già guardare le tue carte"*.
  - Quando tocca a te: fascia luminosa pulsante + vibrazione leggera `api.vibra(50)` **`✨ TOCCA A TE! (18s)`**.

### 3.2 Zona Superiore-Centrale: Mini-Barra dei Calici sul Tavolo
Una fila compatta con le icone dei **`3..5` Calici attivi** (`🔴 3/5`, `🔵 1/5`, `🟢 5/5`):
- Toccando un Calice quando è il tuo turno (se ha `>= 2` carte) compare il bottone dorato ben protetto da doppio step **`🍷 BRINDA A QUESTO CALICE!`** (così non si beve mai per errore sfiorando lo schermo!).

### 3.3 Zona Inferiore: Il Ventaglio Tattile delle Carte (`1..5` carte)
- Le carte sono disposte su 1 riga a ventaglio largo (o griglia morbida `3+2` molto grande) con badge grandi. Non sono mai più di `5`.
- **Fuori turno**: toccare una carta la solleva leggermente mostrando la descrizione estesa di 1 frase, permettendoti di pianificare la mossa in anticipo.
- **Al tuo turno — Doppio Metodo di Gioco (Tap Guidato + Drag Rapido)**:
  1. **Per una Carta Ingrediente (🟡 Tesoro o 🟣 Alchimia)**:
     - Tocchi la carta → si solleva al centro e compaiono **due interruttori grandi e chiarissimi**:
       - **`👁️ SCOPERTA (+1 💎 e Peschi 1)`**
       - **`🎭 COPERTA (Segreta)`**
     - Se la carta è il **`☠️ Veleno`** c'è solo **`🎭 COPERTA`**: l'altro interruttore non compare.
     - Poi tocchi (o trascini la carta verso l'alto sopra) il **Calice colorato** scelto (`🔴 / 🔵 / 🟢…`)! Appena rilasci o confermi, la carta "vola" fuori dal bordo superiore del telefono ed entra un istante dopo sul tavolo della TV, con feedback `api.vibra(35)` + scia luminosa sullo schermo per iOS.
  2. **Per un'Azione Tavolo (`👁️ Lente` o `🔀 Giullare`)**:
     - Con `👁️ Lente`: tocchi il Calice da sbirciare, tra quelli con almeno una carta coperta (o *Vendi al Banco `+1 💎`*). Si apre per **`5,0 s`** la finestra privata **"👁️ DENTRO IL CALICE SMERALDO (dal fondo alla cima)"** con l'elenco nitido delle carte vere e chi le ha messe!
     - Con `🔀 Giullare`: tocchi `1° Calice (Da dove prendo la cima)` → `2° Calice (Dove la metto)` (o *Vendi al Banco `+1 💎`*).
  3. **Per una Reazione (`🦅 Scippo` o `🛡️ Anello`) durante il tuo turno normale**:
     - Mostra un'etichetta *"⚡ Si usa durante i Brindisi altrui"* + il pulsante opzionale **`💰 Vendi al Banco (+1 💎 e Pesca 1)`**.

### 3.4 Schermata Telefono Durante i `7 s` di Brindisi Altrui
Appena un giocatore qualsiasi dichiara `🍷 BRINDA AL CALICE [COLORE]!`, tutti i telefoni passano istantaneamente a una schermata dedicata ad altissima leggibilità con barra timer da `7 s` e flash cromatico + `api.vibra([40, 30, 40])`:
- Intestazione: **`🍷 MARCO BRINDA AL CALICE SMERALDO!`** *(mostra anche il riepilogo pubblico rapido: es. `"4 carte: 💎+3, 🎴?(Sara), 💎+2, 🎴?(Marco)"`)*.
- Pulsanti grandi disponibili solo in base a ciò che possiedi davvero:
  - **`🥂 MI UNISCO AL BRINDISI!`** *(se hai un Gettone `🥂` attivo; una volta premuto diventa verde `✔ TI SEI UNITO!`; se il Gettone è già stato usato, al posto del pulsante c'è scritto **`Non puoi unirti: gettone già usato`** e quando torna)*;
  - **`🦅 SCIPPA IL CALICE!`** *(se hai `🦅 Scippo al Volo` in mano)*;
  - **`🛡️ BEVI CON ANELLO D'ARGENTO!`** *(se hai `🛡️ Anello d'Argento` in mano)*.
  - *(Se sei tu il Brindatore attuale e hai `🛡️ Anello d'Argento` in mano, sul tuo telefono compare **`🛡️ INDOSSA L'ANELLO D'ARGENTO PER QUESTO SORSO!`**).*

### 3.5 Schermata Telefono dell'Ultimo Calice
- Se sei uno dei quattro che versano: la solita mano, ma si possono scegliere solo carte Ingrediente e il Calice è già selezionato.
- Poi, per tutti, due pulsanti enormi: **`🍷 BEVO`** e **`✋ PASSO`**, con sotto il promemoria *"Puro: prendi tutto il Calice · Avvelenato: −2 💎"*. Se hai l'Anello compare anche **`🛡️ BEVO CON L'ANELLO`**. Dopo la scelta: *"Fatto! Non dirlo a nessuno 🤫"* (senza ripetere che cosa hai scelto, così nessuno sbircia).

### 3.6 Il Telefono nella Modalità `🎭 Tutti Insieme`
- La mano e i comandi sono **identici** alla modalità a turno: cambia solo che si possono usare tutti nello stesso momento.
- In fondo c'è il pulsante **`✔ CONFERMA`**: prima di toccarlo si può cambiare idea, dopo no. Se il tempo scade con una mossa già scelta ma non confermata, vale quella; se non c'è, parte la Mossa Automatica Gentile.
- Dopo la conferma: *"Fatto! Guarda la TV 👀"*.
- Durante la risoluzione, una riga racconta solo quello che riguarda te (*"La tua carta è nel Calice Zaffiro"*, *"Hai diviso il Calice con Sara: +4 💎"*).

---

## 4. Architettura di Segretezza e Persistenza

1. **Separazione Rigorosa `vistaTv(stato)` vs `vistaTelefono(stato, idGiocatore)`**:
   - L'oggetto serializzato per lo schermo principale (`vistaTv`) contiene per ogni carta coperta nei Calici **esclusivamente** `{ coperta: true, autoreId }`, **MAI** `cartaId`, `famiglia` o `valore` finché non inizia l'Atto 2 della rivelazione di quel Calice.
   - Ogni telefono riceve **solo** il proprio array `mano` (`vistaTelefono(stato, id)`), mai le mani degli altri giocatori né il contenuto del mazzo di pesca.
   - Quando un giocatore usa `👁️ Lente dell'Alchimista`, l'elenco segreto delle carte di quel Calice viene inviato **unicamente al socket di `idGiocatore`** con scadenza `5,0 s`.
   - Nella modalità `🎭 Tutti insieme` e nell'Ultimo Calice, `vistaTv` contiene solo **chi** ha già scelto, mai **che cosa**, finché la scelta non è chiusa per tutti. Lo stesso vale per i Gettoni e l'Anello durante la finestra del Brindisi.
2. **Riconnessione e Pausa (`party.saved`)**:
   - Come previsto per il Quiz in `PIANO-QUIZ.md`, lo stato della partita Carte viene salvato ad ogni fine turno/brindisi così se a un giocatore si blocca il telefono o cade il Wi-Fi per qualche secondo, rientrando ritrova intatti la propria mano segreta, i propri `💎` e il proprio Gettone `🥂`.
   - Il tasto `Esc` sullo schermo principale apre il menù di pausa (`Riprendi`, `Regole rapide`, `Torna alla lobby`).
