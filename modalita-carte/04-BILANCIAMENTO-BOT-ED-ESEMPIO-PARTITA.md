# ⚖️🤖 Bilanciamento Matematico, Bot CPU Onesti ed Esempio di Partita

Questo documento completa la cartella di progettazione di **Ultimo Brindisi** verificando l'assenza di strategie dominanti, specificando il ragionamento onesto dei Bot CPU (`🤖`) e fornendo una **traccia completa turno per turno** utile sia per comprendere le dinamiche emergenti sia per scrivere i test automatici (`node --test`).

---

## 1. Analisi Matematica e Anti-Strategia Dominante

### 1.1 Perché Nessuna Strategia Monotona Può Vincere

I numeri di questo capitolo vengono da un simulatore delle regole (migliaia di partite tra bot che si comportano come in §2). Dicono che i conti tornano, **non** quanto ci si diverte: quello lo dirà una partita vera.

Ogni riga mostra quante partite vince **un** giocatore "pigro" seduto a un tavolo di bot normali, in modalità `🕯️ A turno`:

| Strategia "Pigra" Tentata | Vittorie in 4 *(alla pari: 25%)* | Vittorie in 8 *(alla pari: 13%)* | Perché non funziona |
|---|---:|---:|---|
| **"Verso sempre Scoperto e bevo solo se obbligato"** | 0% | 0% | Guadagni solo `+1 💎` a turno e regali Rubini puliti agli avversari, che poi li bevono. |
| **"Verso sempre Coperto per bluffare all'infinito"** | 7% | 3% | Non pescando mai arrivi presto a **`🃏×0`**: la TV ti segnala con `🍷 DEVE BERE!` e al turno dopo sei costretto a bere. |
| **"Bevo subito appena un Calice arriva a `2` carte"** | 5% | 6% | La seconda carta è spesso un `☠️ Veleno` messo lì apposta per chi ha fretta. |
| **"Bevo solo se sono sicuro al 100%"** | 4% | 2% | I Calici sicuri li beve sempre qualcun altro prima di te. |

Resta valida la regola del Gettone `🥂`: ne hai **1 solo per Portata**, e bruciarlo su un Calice povero ti toglie quello ricco che arriva dopo.

> **Modalità `🎭 Tutti insieme`: da tarare.** Reggono gli stessi conti, tranne uno: con `8` o più giocatori la strategia "sempre coperto" rende più del dovuto contro i bot (circa `25%` di vittorie in `8`, alla pari sarebbe `13%`). È uno dei motivi per cui la modalità predefinita è quella a turno: conviene provarle entrambe dal vivo prima di ritoccare le regole.

### 1.2 Economia dei Numeri
- **Valore medio di un Tesoro numerico pescato** (mazzo completo): `(9×1 + 8×2 + 6×3 + 4×4) / 27 ≈ 2,19 💎`.
- **Quota di Veleni nel mazzo**: `12/60 = 20%` nella 1ª Portata, `10/60 ≈ 17%` nella 2ª, `9/60 = 15%` (più `3` `🪞 Specchi`) dalla 3ª in poi.
- **Quanto pesa il Veleno sul tavolo** *(simulatore, `🕯️ A turno`)*:
  - circa **1 carta coperta su 2** è un Veleno: la paura è giustificata, ma il bluff resta credibile;
  - circa **1 Calice su 4** tra quelli bevuti è avvelenato (`25–30%`);
  - un Calice puro bevuto vale in media **`~4 💎`** e contiene circa `3` carte.
- **Nell'Ultimo Calice**: è avvelenato circa **4 volte su 10**, bevono all'incirca **due giocatori su tre**, e solo una volta su `15` non beve nessuno.
- **Bevute obbligate**: dal `3%` in `4` giocatori al `15%` in `16`. Se provando il gioco sembrassero troppe, il primo valore da ritoccare è il numero di Calici.
- **In `🎭 Tutti insieme`** i Calici sono più pieni (`6–8` carte), quindi più ricchi e più pericolosi: quasi **1 su 2** è avvelenato, e i punteggi finali sono circa il doppio.

### 1.3 Tabella di Durata e Ritmo da `3` a `16` Giocatori *(Partita Classica da 3 Portate)*

Stime con circa `8 s` a turno (scegliere la carta, il modo e il Calice, più l'animazione), `7 s` di finestra e la rivelazione carta per carta. In `🎭 Tutti insieme`, circa `15 s` di scelta comune a giro.

**Modalità `🕯️ A turno`**

| Giocatori | Calici Attivi (`K`) + Riserva (`R`) | Calici Totali / Portata | Mazzo | Turni per Giocatore / Portata | Attesa tra due propri turni | Durata Media | Punteggio Vincente Tipico |
|---:|---|---:|---:|---:|---:|---:|---:|
| **3** | `3 + 3` | 6 | `60` | ~7 | ~40 s | ~14 min | `~55 💎` |
| **4** | `3 + 3` | 6 | `60` | ~6 | ~50 s | ~15 min | `~50 💎` |
| **5 – 6** | `3 + 4` | 7 | `60` | ~5 | ~70 s | ~18 min | `~50 💎` |
| **7 – 10** | `4 + 4` | 8 | `120` | ~4 | ~1 min 40 s | ~21 min | `~42 💎` |
| **11 – 16** | `5 + 5` | 10 | `180` | ~3 | 2–3 min | ~27 min | `~40 💎` |

**Modalità `🎭 Tutti insieme`**

| Giocatori | Giri / Portata | Attesa tra due proprie scelte | Durata Media | Punteggio Vincente Tipico |
|---:|---:|---:|---:|---:|
| **3 – 4** | ~13 | ~25 s | ~16 min | `~90 💎` |
| **5 – 10** | ~11 | ~30 s | ~16 min | `~90 💎` |
| **11 – 16** | ~11 | ~35 s | ~19 min | `~100 💎` |

Con turni veloci (`5 s`) la partita a turno in `12–16` scende a circa `19 min`; con turni lenti (`12 s`) sale a circa `37 min`. In tanti, a turno, conviene quindi la durata `⚡ Lampo`.

---

## 2. Specifica Onesta dei Bot CPU (`🤖`)

In conformità con `CLAUDE.md` (*"Le CPU non barano: sanno solo quello che saprebbe una persona"*), i Bot CPU per la modalità Carte **non leggono mai le carte coperte versate dagli altri giocatori né le mani altrui**.
Possono essere implementati con **un unico cervello pulito, onesto e leggero** (oppure con piccole variazioni di prudenza/bluff se si usa `cpu.livello`), basato su una semplice memoria privata `memoriaBot[botId]`:

### 2.1 Cosa Ricorda Onestamente un Bot
Ogni bot mantiene soltanto una mappa `carteNote` (`uidCarta → idCarta`) contenente:
1. Le carte che **il bot stesso** ha versato Coperte nei Calici;
2. Le carte scoperte pubblicamente sul tavolo;
3. Le carte dentro un Calice che **quel bot** ha eventualmente ispezionato giocando `👁️ Lente dell'Alchimista`!
*(Se `🔀 Mano del Giullare` sposta una carta in cima da un Calice all'altro, il bot aggiorna la posizione di quella carta se la conosceva già, esattamente come farebbe un umano attento guardando la TV).*

### 2.2 Come Valuta un Calice (`stimaCalice(botId, calice)`)
Per ogni Calice sul tavolo, il bot scorre le carte dal fondo alla cima:
- Per le carte in `carteNote` usa il valore vero;
- Per ogni carta **Coperta ignota** versata da un avversario, stima probabilisticamente:
  - Probabilità che sia `☠️ Veleno`: **`~35%`** (più alta se sotto c'erano già molti Rubini visibili: `45%` se `V_visibile >= 4`);
  - Valore atteso in Rubini se non è veleno: **`+2,1 💎`**.
- Da qui ricava due numeri semplicissimi: **`valoreAtteso`** e **`probVeleno`** (`0.0 .. 1.0`), e da questi il **guadagno atteso** di chi beve:
  `guadagno = (1 - probVeleno) * valoreAtteso - 2 * probVeleno`.

> **Perché non basta una soglia fissa sul veleno.** Bere un Calice avvelenato costa solo `2 💎`, mentre uno puro ne vale spesso `5` o più: rinunciare per un `30%` di rischio è un errore. Un bot che beve solo quando è quasi sicuro resta sempre indietro, e non cade mai in una trappola: contro di lui il Veleno e il bluff non servono a niente.

### 2.3 Decisione al Proprio Turno (con attesa umana `1,2 – 2,8 s`)
1. **Bere quando Conviene**: tra i Calici brindabili (`>= 2` carte) sceglie quello col `guadagno` più alto e fa **`🍷 BRINDA!`** se è `>= 2` (oppure `>= 1` se ha `<= 1` carte in mano). Se è obbligato, beve comunque quello col guadagno più alto.
2. **Piazzare una Trappola**: se ha `☠️ Veleno` in mano (e almeno `2` carte in mano così non sarà costretto a bere subito!) e vede un Calice con almeno `1` carta, meno di `5`, `valoreAtteso >= 2`, `probVeleno < 0.6` e non già avvelenato da lui, ci versa il Veleno (sempre **Coperto**).
3. **Purificare e Preparare il Colpo**: se ha `🌿 Antidoto` e vede un Calice ricco e sospetto (`valoreAtteso >= 5` e `probVeleno >= 0.4`, non avvelenato da lui stesso), versa **`🌿 Antidoto` Coperto** per poi berlo o unirsi col `🥂`.
4. **Bluff col Tesoro Basso o Costruzione**:
   - Con `goccia_1` / `calice_2`: `75%` li versa **Scoperti** (`+1 💎` + pesca `1`), `25%` li versa **Coperti** su un Calice ricco per fingere un veleno!
   - Con `corona_4` / `elisir_x2`: se la mano è ampia (`>= 4` carte), preferisce versarli **Coperti** su un Calice pulito che spera di bere; altrimenti `rubino_3` **Scoperto** come esca se possiede un `☠️ Veleno`.
5. **Uso di `👁️ Lente` / `🔀 Giullare`**: usa `👁️ Lente` sul Calice con più carte coperte ignote; usa `🔀 Giullare` per spostare una cima sospetta via da un Calice ricco (o spostare un proprio veleno su un Calice da `4/5` carte prossimo a essere bevuto).

### 2.4 Decisione Fuori Turno nei `7 s` di Brindisi (con reazione `1,5 – 5 s`)
- **`🦅 Scippo al Volo`**: se il bot ha `🦅` in mano e il `guadagno` stimato del Calice alzato da un rivale è `>= 5` (es. lo aveva preparato lui o sbirciato con `👁️ Lente`!), lo scippa!
- **`🛡️ Anello d'Argento`**: se il Calice vale `>= 6` (sia puro che sospetto), entra con `🛡️`! Se è lui il Brindatore, lo indossa quando `probVeleno > 0.2`.
- **`🥂 Cin-Cin!`**: se il bot ha ancora il Gettone `🥂` e unirsi conviene, cioè `(1 - probVeleno) * Math.min(6, valoreAtteso / 2) - 2 * probVeleno >= 1.5` (e **mai** se il bot sa di averlo avvelenato lui stesso!), si unisce al brindisi!

### 2.5 L'Ultimo Calice
- **Quando versa**: di solito mette un Tesoro (`60%` scoperto, `40%` coperto); se ha un Veleno e nel Calice c'è già qualcosa di valore, lo usa **circa la metà delle volte**. Se tutti avvelenassero sempre, nessuno berrebbe più.
- **Quando sceglie**: stima il Calice come al solito e beve se `(1 - probVeleno) * Math.min(10, valoreAtteso) - 2 * probVeleno` supera un numero a caso tra `0` e `1` (così bot diversi fanno scelte diverse). Non beve mai se sa che l'ultimo veleno attivo è il suo.

### 2.6 I Bot in `🎭 Tutti Insieme`
- Decidono **solo in base al tavolo di inizio giro**, come le persone: non sanno che cosa stanno scegliendo gli altri.
- Alzare un Calice è più rischioso, perché può cadere un Veleno all'ultimo momento e il tesoro si divide. Aumentano quindi il rischio, `p = probVeleno + (1 - probVeleno) * 0.15`, e considerano buoni solo i Calici con `(1 - p) * valoreAtteso / 2 - 2 * p >= 1.5`.
- Tra i Calici buoni ne scelgono uno **a caso** e lo alzano solo **circa 3 volte su 10**: se fossero tutti d'accordo sullo stesso Calice, se lo dividerebbero in briciole.
- Confermano la mossa dopo un tempo umano e diverso per ognuno (`3 – 9 s`).

---

## 3. Cronaca Completa di una Portata d'Esempio (5 Giocatori)

> *Questa traccia mostra le regole principali in azione (tranne l'Ultimo Calice) e può essere usata direttamente come scenario di riferimento per verificare l'implementazione di `regole.js`.*

> *Per mostrare più carte possibile è ambientata nella **3ª Portata di un `👑 Gran Banchetto`** (mazzo completo, nessun Calice Reale), in modalità `🕯️ A turno`. Per semplicità si riparte da `0 💎`.*

**Configurazione**: `5` giocatori (**Luca, Sara, Marco, Giulia, Teo**) → **`3` Calici sul tavolo** (`🔴 Rubino`, `🔵 Zaffiro`, `🟢 Smeraldo`) + **`4` Calici in Riserva**. Tutti partono a `0 💎`, `5` carte in mano e `1` Gettone `🥂`.

1. **Turno 1 — Luca**: versa `💎 Rubino Puro (+3)` **👁️ Scoperto** nel `🔴 Calice Rubino`.
   - *Effetto*: Luca incassa subito **`+1 💎`** dal Banco (*Assaggio del Mescitore*, sale a `1 💎`) e pesca `1` carta (resta a `🃏×5`).
   - *Tavolo*: `🔴 [💎+3(Luca)] (1/5 — non ancora brindabile)`.

2. **Turno 2 — Sara**: ha in mano un `☠️ Veleno Reale`! Vede il `+3` appena messo da Luca e infila `☠️ Veleno Reale` **🎭 Coperto** nel `🔴 Calice Rubino`.
   - *Effetto*: `0 💎` immediati, nessuna pescata (Sara scende a `🃏×4`).
   - *Tavolo*: `🔴 [💎+3(Luca), 🎴?(Sara)] (2/5 — 🍷 PRONTO AL BRINDISI!)`.

3. **Turno 3 — Marco**: guarda Sara sul divano, non si fida del `🔴 Rubino`, e gioca **`👁️ Lente dell'Alchimista`** sul `🔴 Calice Rubino`!
   - *Effetto*: Sul telefono di Marco compare per `5 s`: *"Fondo: 💎+3 (Luca) → Cima: ☠️ Veleno (Sara)"*! Marco pesca `1` carta (resta a `🃏×5`), sorride sornione e dice ad alta voce: *"Mmmh, ragazzi, che bel calice pieno d'oro ha preparato Sara…"*

4. **Turno 4 — Giulia**: ha in mano una `🌿 Foglia d'Antidoto (+1)` e una `👑 Corona Liquida (+4)`. Sospetta che nel `🔴 Rubino` ci sia davvero veleno, quindi infila **`🌿 Foglia d'Antidoto` 🎭 Coperta** nel `🔴 Calice Rubino`!
   - *Effetto*: Giulia scende a `🃏×4`.
   - *Tavolo*: `🔴 [💎+3(Luca), 🎴?(Sara), 🎴?(Giulia)] (3/5)`. *(Né Sara né Marco sanno che Giulia ha appena purificato il veleno di Sara!).*

5. **Turno 5 — Teo**: preferisce aprire un secondo fronte e versa `👑 Corona Liquida (+4)` **👁️ Scoperta** nel `🔵 Calice Zaffiro` (`+1 💎` subito a Teo → `1 💎`, pesca `1` carta → `🃏×5`).

6. **Turno 6 — Luca**: per spaventare tutti dal `🔵 Zaffiro` appena aperto da Teo, Luca ci infila una semplice **`🍷 Goccia Rubino (+1)` 🎭 Coperta**! (Luca scende a `🃏×4`).
   - *Tavolo*: `🔵 [👑+4(Teo), 🎴?(Luca)] (2/5 — 🍷 PRONTO AL BRINDISI!)`. Tutti sul divano pensano: *"Luca ha appena avvelenato il +4 di Teo!"*

7. **Turno 7 — Sara**: convinta che il `🔴 Rubino` sia ancora avvelenato col **suo** veleno, versa `✨ Elisir Doppio (+1 e ×2)` **🎭 Coperto** proprio nel `🔴 Calice Rubino` per raddoppiarsi il bottino della trappola! (Sara scende a `🃏×3`).
   - *Tavolo*: `🔴 [💎+3(Luca), 🎴?(Sara), 🎴?(Giulia), 🎴?(Sara)] (4/5)`.

8. **Turno 8 — Marco**: sa dalla Lente che la 2ª carta del `🔴 Rubino` era il Veleno di Sara, ma non sa cosa hanno messo Giulia e Sara sopra! Per non rischiare, gioca **`🔀 Mano del Giullare`**: prende la **carta in cima** del `🔴 Rubino` (che è l'`✨ Elisir Doppio` coperto di Sara!) e la sposta in cima al `🔵 Calice Zaffiro`, poi pesca `1` carta!
   - *Tavolo*:
     - `🔴 Rubino (3/5)`: `[💎+3(Luca), 🎴?(Sara:☠️), 🎴?(Giulia:🌿)]`
     - `🔵 Zaffiro (3/5)`: `[👑+4(Teo), 🎴?(Luca:+1), 🎴?(Sara:✨×2)]`

9. **Turno 9 — Giulia**: sa che in cima al `🔴 Rubino` adesso c'è proprio il **suo `🌿 Antidoto`**, quindi il `🔴 Rubino` è **100% PURO**! Giulia preme **`🍷 BRINDA AL CALICE RUBINO!`**
   - **Atto 1 (`7 s`)**: Sara (convinta che il Calice sia avvelenato da lei!) ovviamente non preme `🥂`. Marco (che aveva visto il `☠️` di Sara con la Lente!) ride sotto i baffi pensando che Giulia si stia suicidando e non preme `🥂`. Teo invece si fida di Giulia e preme **`🥂 MI UNISCO!`** (consuma il suo Gettone `🥂`).
   - **Atto 2 (Rivelazione sulla TV dal fondo alla cima)**:
     1. `💎 +3 (Luca)` → Liquido Oro (`3 💎`, Puro).
     2. `☠️ Veleno (Sara)` → *FSHHH!* Liquido Viola Tossico (`3 💎`, Avvelenato da Sara!). Marco esulta: *"Te l'avevo detto!"*
     3. `🌿 Antidoto +1 (Giulia)` → *CHIME!* Luce Smeraldo! Purifica il veleno di Sara e aggiunge `+1 💎` (`4 💎`, **✨ PURO!**). Sara e Marco restano a bocca aperta!
   - **Atto 3 (Premi e Rifornimento)**:
     - **Giulia** (Brindatore) incassa **`+4 💎`** e ricarica la mano da `4 → 5` carte!
     - **Teo** (Imbucato `🥂`) incassa `⌈4 / 2⌉ =` **`+2 💎`** (sale a `3 💎`)!
     - Dal Vassoio di Riserva (`4 → 3`) scivola sul tavolo un nuovo `🔴 Calice Rubino` vuoto!

10. **Turno 10 — Teo**: guarda il `🔵 Calice Zaffiro` (`[👑+4(Teo), 🎴?(Luca), 🎴?(Sara)]`). Ha paura delle due carte coperte, quindi versa una carta nel `🟢 Smeraldo`, ancora vuoto.
11. **Turno 11 — Luca**: Luca SA che la sua carta coperta nel `🔵 Zaffiro` era un finto veleno (`🍷 +1`), e sospetta che Sara nel `🔴` avesse messo un tesoro prima che il Giullare glielo spostasse sul `🔵`! Luca dichiara **`🍷 BRINDA AL CALICE ZAFFIRO!`**
    - **Atto 1 (`7 s`)**: **Sara** (che SA che la 3ª carta in cima allo Zaffiro è il suo `✨ Elisir Doppio ×2`, e vede Luca bere tranquillo la propria 2ª carta!) capisce al volo che il Calice Zaffiro vale una fortuna! Sara gioca dalla mano **`🦅 SCIPPO AL VOLO!`**!
    - *SWOOSH!* Sulla TV l'avatar di Sara strappa il `🔵 Calice Zaffiro` dalle mani di Luca! Nel frattempo Giulia preme **`🥂 MI UNISCO!`**.
    - **Atto 2 (Rivelazione)**:
      1. `👑 +4 (Teo)` → `4 💎`
      2. `🍷 +1 (Luca — il finto veleno!)` → `5 💎`
      3. `✨ Elisir Doppio (+1 e ×2 di Sara)` → `(5 + 1) × 2 =` **`12 💎`!!** (**✨ PURO!**)
    - **Atto 3**: **Sara** incassa un colpo leggendario da **`+12 💎`** (e ricarica la mano a `5` carte; anche Luca ricarica da `4 → 5` carte perché era stato scippato!). **Giulia** (Imbucata `🥂`) incassa `min(6, ⌈12/2⌉) =` **`+6 💎`** (vola a `10 💎`)!

…E in pochi minuti di partita l'intero salotto sta già ridendo, urlando e tramando la vendetta per il prossimo Calice!

---

## 4. Note Architetturali Rapide per l'AI che Implementerà il Codice

Quando un'altra AI verrà incaricata di implementare **Ultimo Brindisi** nel repository, la struttura consigliata (in perfetto parallelo con `public/quiz/` e `CLAUDE.md`, **zero dipendenze npm, tutto in italiano**) è:

- `public/carte/regole.js` — Modulo ES puro (senza DOM né `window`), contenente il catalogo delle `13` carte, `creaMazzo(nGiocatori, portata)` (composizione a scaglioni), `creaPartitaCarte(giocatori, opzioni, seme)` con `opzioni.modalita = 'turno' | 'insieme'`, `applicaMossaTurno(...)`, `applicaGiro(mosse, ...)` (per `🎭 Tutti insieme`), `applicaReazioneBrindisi(...)`, `risolviCalice(...)` (la pipeline esatta in 4 passi), `risolviUltimoCalice(...)`, `vistaPubblicaTv(stato)`, `vistaPrivataTelefono(stato, id)` e `scegliMossaBot(stato, botId, memoriaBot)`.
- `public/carte/host.js` + `public/carte/carte.css` — Tavolo di velluto `1920×1080`, animazione alchemica carta-per-carta, suoni WebAudio (`sfx`) ed effetti particellari (`fx`).
- `public/carte/phone.js` — Mano a ventaglio touch/drag, finestra reattiva dei `7 s`, scelta `🍷 BEVO` / `✋ PASSO` dell'Ultimo Calice e vista privata da `5 s` della `👁️ Lente dell'Alchimista`.
- `public/host/app.js` e `public/phone/app.js` — Quarto pulsante principale **`🃏 Carte`** nella lobby (accanto a `🏆 Torneo`, `🎯 Scelta libera` e `🧠 Quiz`) + salvataggio di riconnessione in `party.saved`.
- `test/carte.test.mjs` — Test unitari con `node --test` su tutta la pipeline alchemica (`Specchio`, `Antidoto` preventivo e curativo, `Elisir Doppio`, `Mano Lesta`, `Anello d'Argento`, `Scippo al Volo`, *Brindisi Kamikaze*, *Soccorso del Coppiere*, *Ultimo Calice*, divisione del tesoro in `🎭 Tutti insieme`, mazzo a scaglioni, Veleno mai scoperto, mano mai oltre `5` carte, verifica anti-leak di `vistaPubblicaTv` e simulazione completa di partite da `3`, `8` e `16` bot **in entrambe le modalità**).
- **Le due modalità condividono tutto** tranne il modo di raccogliere le mosse: stesso catalogo, stessa `risolviCalice`, stessa finestra di Brindisi, stesso Ultimo Calice. Non vanno scritte come due giochi separati.
