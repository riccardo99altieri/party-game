# 📜 Regolamento Ufficiale Completo — *Ultimo Brindisi*

Questo documento definisce **tutte le regole, le fasi, la matematica dei punteggi e i casi limite** della modalità **`🃏 Carte` (*Ultimo Brindisi*)**, pronti per essere tradotti in logica pura e testabile (`regole.js`).

---

## 1. Obiettivo del Gioco

Accumulare più **Rubini (`💎`)** degli avversari al termine delle **Portate** previste (di default **`3` Portate**: *Antipasto*, *Portata Reale*, *L'Ultimo Brindisi*; con `2` sono *Antipasto* e *L'Ultimo Brindisi*, con `4` sono *Antipasto*, *Primo*, *Portata Reale* e *L'Ultimo Brindisi*).
- **Nessun giocatore viene mai eliminato**: chi beve un Calice avvelenato perde qualche Rubino e regala punti all'avvelenatore, ma resta sempre in gioco fino all'ultimo sorso della partita.
- Il punteggio totale di un giocatore **non può mai scendere sotto `0 💎`**.

---

## 2. Componenti e Preparazione

### 2.1 Parametri Scalabili in Base ai Giocatori (`N`, da `3` a `16`)

| Giocatori (`N`) | Calici Attivi sul Tavolo (`K`) | Calici di Riserva per Portata (`R`) | Totale Calici Bevuti per Portata (`K + R`) | Dimensione Mazzo (`60 × M`) |
|---|---|---|---|---|
| **3 – 4** | **`3`** *(🔴 Rubino, 🔵 Zaffiro, 🟢 Smeraldo)* | **`3`** | **`6`** Calici | **`60` carte** (`1×` mazzo base) |
| **5 – 6** | **`3`** *(🔴 Rubino, 🔵 Zaffiro, 🟢 Smeraldo)* | **`4`** | **`7`** Calici | **`60` carte** (`1×` mazzo base) |
| **7 – 10** | **`4`** *(+ 🟡 Ambra)* | **`4`** | **`8`** Calici | **`120` carte** (`2×` mazzo base) |
| **11 – 16** | **`5`** *(+ 🟡 Ambra, 🟣 Ametista)* | **`5`** | **`10`** Calici | **`180` carte** (`3×` mazzo base) |

> L'**ultimo** dei `K + R` Calici di ogni Portata è sempre l'**`🍾 Ultimo Calice`**, che ha regole sue (vedi §5). Il mazzo base ha sempre `60` carte, ma **quali** carte contiene dipende dalla Portata: le carte entrano in gioco **a scaglioni** (`6` tipi, poi `9`, poi tutti e `13`; tabelle in [02 §3](./02-CATALOGO-CARTE-E-MAZZO.md)).

### 2.2 Costanti Fisse di Gioco
- **`CARTE_MANO = 5`**: carte distribuite a ciascun giocatore all'inizio di ogni Portata. La mano **non supera mai `5` carte**: ogni pescata sostituisce una carta appena giocata, e dopo un Brindisi si torna al massimo a `5`.
- **`MIN_CARTE_BRINDISI = 2`**: un Calice può essere bevuto (`🍷 BRINDA!`) **solo se contiene almeno `2` carte**.
- **`MAX_CARTE_CALICE = 5`**: capienza massima di un Calice. A `5` carte il Calice diventa **Traboccante** e non accetta più nuovi versamenti.
- **`MAX_CARTE_CALICE_INSIEME = 10`**: solo nella modalità `🎭 Tutti insieme` (§6), limite assoluto di carte in un Calice quando più persone ci versano nello stesso giro.
- **`TIMER_TURNO = 20.0 s`** *(configurabile in modale: `15 s` Rapido / `20 s` Normale / `35 s` Tranquillo)*.
- **`TIMER_FINESTRA_BRINDISI = 7.0 s`**: finestra aperta a tutti gli altri giocatori quando qualcuno alza un Calice. Serve il tempo di leggere il telefono, guardare la TV e guardare in faccia gli altri.
- **`CARTE_ULTIMO_CALICE = 4`**, **`TIMER_ULTIMO_CALICE = 10.0 s`**, **`PREMIO_MAX_ULTIMO_CALICE = 10`**: vedi §5.

### 2.3 Setup all'Inizio di Ogni Portata
1. Si ritirano tutte le carte della Portata precedente e si prepara **il mazzo di questa Portata** (vedi [02 §3](./02-CATALOGO-CARTE-E-MAZZO.md)), mescolato con `shuffle` deterministico. Se entrano in gioco **carte nuove**, la TV le presenta una alla volta (nome, simbolo e una riga di spiegazione, `~4 s` l'una, saltabili con `Avanti ▶`): così si impara giocando, senza spiegare `13` carte all'inizio.
2. Si dispongono al centro del tavolo **`K` Calici vuoti** (`0` carte ciascuno) e si caricano **`R` Calici** nel **Vassoio di Riserva** visibile in alto sullo schermo.
3. Ogni giocatore riceve in segreto **`5` carte** sul proprio telefono e **`1` Gettone `🥂 Cin-Cin`** attivo (i gettoni non usati nella Portata precedente non si accumulano: si riparte da `1`).
4. **Regole Speciali dell'Ultima Portata (*"🍷 L'Ultimo Brindisi"*)**:
   - **Il `🏆 Calice Reale`**: il **`🔴 Calice Rubino`** è fin dall'inizio il **Calice Reale d'Oro** (è sempre lui, a qualsiasi numero di giocatori), e possiede **`+3 💎` nativi incastonati** (si sommano sempre al valore `V` del Calice, ma servono comunque almeno `2` carte versate dentro prima di poterlo bere!). Quando questo Calice viene bevuto, i rimpiazzi dalla riserva sono Calici normali. Se è proprio lui a diventare l'Ultimo Calice (§5), conserva i suoi `+3 💎`.
   - **Rincorsa del Fanalino di Coda**: chi inizia l'Ultima Portata in **ultima posizione** in classifica (o gli **ultimi 2** se `N >= 8`, inclusi eventuali pari merito all'ultimo posto, purché non siano tutti a pari merito a `0`) riceve **`2` Gettoni `🥂 Cin-Cin`** invece di `1` per l'Ultima Portata.
   - **Suspense Finale (`🤫`)**: quando nell'Ultima Portata comincia l'**Ultimo Calice** (§5), i punteggi numerici sulla TV e sui telefoni vengono mascherati con `🤫` finché quel Calice non è stato risolto!

### 2.4 Ordine di Turno Equo tra le Portate
- All'inizio della **Portata 1**, i giocatori sono disposti in ordine casuale attorno al tavolo (`giocatore[0 .. N-1]`) e inizia `giocatore[0]` (contrassegnato dalla **`🕯️ Candela del Sommelier`**).
- Nelle **Portate successive**, il primo turno (o la `🕯️ Candela`, in `🎭 Tutti insieme`) spetta **al giocatore immediatamente successivo a chi ha giocato l'ultimo turno della Portata precedente** (cioè a chi ha versato per ultimo nell'Ultimo Calice). In questo modo l'ordine circolare non riparte mai da capo favorendo i primi posti: sull'arco dell'intera partita tutti giocano lo stesso numero di turni (`±1` al massimo).

### 2.5 Le Due Modalità di Gioco (si sceglie nelle impostazioni della partita)

| Impostazione `modalita` | Come si gioca | Quando conviene |
|---|---|---|
| **`🕯️ A turno`** (`'turno'`) — *predefinita* | Gioca una persona alla volta, come descritto in §3 e §4. | Si segue tutto: chi versa, dove, e che faccia fa. È la versione più chiara. |
| **`🎭 Tutti insieme`** (`'insieme'`) | A ogni giro tutti scelgono la propria mossa nello stesso momento, poi si risolve tutto sulla TV (§6). | Quando si è in tanti e l'attesa tra un turno e l'altro pesa. |

- Le carte, i punteggi, i Brindisi e l'Ultimo Calice sono **gli stessi** nelle due modalità: cambia **quando** si sceglie la mossa, più le poche regole elencate in §6.2 per quando due persone vogliono la stessa cosa.
- La modalità si sceglie nella finestra di avvio (vedi [03 §1](./03-INTERFACCIA-TAVOLO-E-TELEFONO.md)), vale per tutta la partita e resta ricordata per la volta dopo.
- È possibile scegliere entrambe le modalità con qualsiasi numero di giocatori: servono anche a **provarle dal vivo e decidere quale tenere**.

---

## 3. Svolgimento del Turno

*(Questa sezione descrive la modalità `🕯️ A turno`. In `🎭 Tutti insieme` le azioni sono le stesse, con le differenze di §6.)*

Quando è il tuo turno, esegui **UNA SOLA** delle seguenti azioni (entro `TIMER_TURNO`):

### Azione 1 — VERSARE una Carta Ingrediente in un Calice
*(Disponibile se hai almeno `1` carta della Famiglia **🟡 Tesori** o **🟣 Alchimie & Inganni** in mano, e c'è almeno `1` Calice sul tavolo con meno di `5` carte).*

Scegli **quale carta** versare, **in quale Calice non pieno** (`< 5` carte) metterla, e **in che modo** versarla.

> **☠️ Il Veleno si versa SOLO coperto.** È l'unica carta senza scelta: niente `+1 💎` e niente pescata. Così una carta coperta fa sempre un po' paura, e una carta scoperta non è mai un veleno.

1. **👁️ VERSAMENTO SCOPERTO (Palese)**:
   - La carta si posa in cima alla pila del Calice **a faccia in su** (tutti sulla TV vedono che carta è e vedono il tuo bollino-avatar come autore).
   - **Ricompensa immediata ("Assaggio del Mescitore")**: guadagni subito **`+1 💎` sicuro dal Banco**!
   - **Pescata**: peschi subito **`1` carta** dal Mazzo (la mano resta com'era).
   - *Nota*: puoi versare **Scoperta** qualsiasi carta Ingrediente **tranne `☠️ Veleno Reale`**.

2. **🎭 VERSAMENTO COPERTO (Segreto)**:
   - La carta scivola in cima alla pila del Calice **a faccia in giù (`🎴 ?`)**: sulla TV tutti vedono che è stata aggiunta una carta segreta e vedono **il tuo bollino-avatar** sopra il dorso sigillato, ma nessuno conosce la carta.
   - **Nessun `+1 💎` immediato e NESSUNA pescata**: la tua mano si riduce di `1` carta.

Dopo il versamento, il turno passa subito al giocatore successivo.

---

### Azione 2 — GIOCARE un Colpo di Scena da Turno (o Vendere al Banco)
*(Disponibile se hai in mano una carta della Famiglia **⚡ Colpi di Scena**).*

- **`👁️ Lente dell'Alchimista`** *(richiede almeno `1` Calice sul tavolo con almeno `1` carta coperta; altrimenti si può solo vendere)*:
  - La carta va negli Scarti. Scegli un Calice sul tavolo: **solo sul tuo telefono** si apre per **`5,0 secondi`** un pannello privato che ti mostra nell'ordine esatto **tutte le carte** (scoperte e coperte, con i rispettivi autori) attualmente dentro quel Calice!
  - Sulla TV compare l'annuncio teatrale *"👁️ [Nome] sta scrutando il Calice [Colore]…"* senza mostrare alcuna carta segreta.
  - **Peschi `1` carta** dal Mazzo, poi il turno passa al giocatore successivo (mentre sul tuo telefono puoi finire di guardare l'anteprima dei `5 s`).

- **`🔀 Mano del Giullare`** *(richiede almeno `2` Calici sul tavolo, di cui almeno uno con `>= 1` carta; altrimenti si può solo vendere)*:
  - La carta va negli Scarti. Scegli un **Calice Origine** (con almeno `1` carta) e un **Calice Destinazione** diverso:
    - Se il Calice Destinazione ha **`< 5` carte**: prendi la **carta più in cima** del Calice Origine e la sposti **in cima** al Calice Destinazione *(se era coperta, **resta coperta** e mantiene il suo autore originale!)*.
    - Se il Calice Destinazione è già **Traboccante (`5` carte)**: **scambi tra loro** la carta in cima del Calice Origine e la carta in cima del Calice Destinazione (mantenendo lo stato scoperto/coperto e gli autori di ciascuna!).
  - **Peschi `1` carta** dal Mazzo, poi il turno passa al giocatore successivo.

- **💰 Vendita al Banco (vale per tutte e quattro le carte `⚡`)**:
  - **Al tuo turno** puoi scartare al Banco **una qualsiasi carta `⚡`** (`👁️ Lente`, `🔀 Giullare`, `🦅 Scippo` o `🛡️ Anello`) per ricevere subito **`+1 💎` sicuro** e **pescare `1` carta** nuova dal Mazzo. Così nessuna carta resta mai bloccata in mano.
  - Unica eccezione: **non si può vendere quando si è obbligati a brindare** (vedi l'Obbligo di Brindisi qui sotto).

---

### Azione 3 — DICHIARARE UN BRINDISI (`🍷 BRINDA!`)
*(Disponibile su qualsiasi Calice sul tavolo che contenga **almeno `2` carte** — `carte.length >= 2`).*

> **⚠️ Obbligo di Brindisi**:
> 1. Se inizi il tuo turno con **`0` carte in mano** (e c'è almeno un Calice con `>= 2` carte), **sei obbligato a fare `🍷 BRINDA!`**. *(Se invece hai `0` carte in mano ma nessun Calice sul tavolo ha ancora `2` carte, scatta il **Soccorso del Coppiere**: peschi gratis `3` carte e giochi normalmente!).*
> 2. Se **tutti** i Calici attualmente sul tavolo sono **Traboccanti (`5/5` carte)**, non si possono versare altre carte né vendere al Banco: chi è di turno deve scegliere un Calice e **fare `🍷 BRINDA!`**, a meno che non giochi una `👁️ Lente` o un `🔀 Giullare`.
> 3. L'Obbligo **non vale per l'Ultimo Calice**: lì nessuno è mai costretto a bere (§5).

Appena tocchi **`🍷 BRINDA!`** su un Calice valido, tu diventi il **Brindatore (`B`)** e si apre la **Sequenza del Brindisi** in 3 atti:

---

## 4. La Sequenza del Brindisi (I 3 Atti sulla TV e sui Telefoni)

### Atto 1 — La Finestra `"🥂 CHI BRINDA CON LUI?"` (`7 secondi`)
- Sulla TV l'avatar del Brindatore `B` solleva il Calice scelto al centro del palco con un rullo di tamburi e un conto alla rovescia di **`7 secondi`** (*la finestra dura SEMPRE `7 s` completi, così nessuno può dedurre dai tempi se qualcuno in stanza possiede carte Reazione!*).
- Durante questi `7 s`:
  1. **Tutti gli altri giocatori (`!= B`)** che possiedono ancora un **Gettone `🥂 Cin-Cin`** in questa Portata possono premere sul telefono **`🥂 MI UNISCO!`** (consumando `1` Gettone `🥂` per diventare **Imbucati** di questo brindisi).
     - *Segretezza anti-copia*: la TV **non mostra** chi si sta unendo finché il timer di `7 s` non arriva a `0`! Per questo, durante la finestra, sulla TV restano **congelati** anche l'icona del Gettone `🥂` e il contatore `🃏` di tutti: se si spegnessero o calassero subito, rivelerebbero chi si è unito o ha usato l'Anello. Si aggiornano tutti insieme alla fine della finestra.
  2. **Carte Reazione `⚡` giocabili nella finestra**:
     - **`🦅 Scippo al Volo`** *(giocabile da un avversario `S != B` che la tiene in mano)*: può scattare **al massimo uno Scippo per Brindisi** (vince il primo tocco che arriva allo schermo principale, che fa da arbitro). `S` scarta `🦅 Scippo al Volo`, **sostituisce `B` diventando il nuovo Brindatore ufficiale del Calice** (con suono *SWOOSH!* immediato sulla TV!), mentre all'ex-Brindatore `B` non succede nulla (se `B` aveva `0` carte in mano, a fine sequenza anche `B` ricaricherà la mano a `5` carte così non resta bloccato!). *Nota: se `S` aveva già premuto `🥂 Mi unisco` un istante prima dello scippo, il suo Gettone `🥂` gli torna, perché ora è lui il Brindatore.* L'ex-Brindatore **non può più unirsi** a questo Brindisi; se aveva già indossato l'Anello d'Argento, **la carta gli torna in mano**.
     - **`🛡️ Anello d'Argento`** *(giocabile dal Brindatore attuale oppure da un giocatore che si unisce al brindisi)*: scarta la carta dalla mano (se la usa un giocatore esterno al turno, vale anche come ingresso gratuito nel brindisi **senza consumare** il proprio Gettone `🥂`; se il Gettone era già stato speso per questo Brindisi, gli torna) e protegge **solo chi l'ha giocata** dal veleno per questo Calice.

### Atto 2 — La Cerimonia Alchemica di Rivelazione (Pipeline in 4 Passi)
Scaduti i `7 s`, la TV mostra tutti insieme gli avatar degli **Imbucati `🥂`** accanto al **Brindatore `B`**, poi gira e risolve le carte del Calice **una alla volta dal fondo (`indice 0`) fino alla cima (`indice k-1`)** secondo questa pipeline matematica esatta:

#### Passo 1: Risoluzione degli `🪞 Specchi` (dal fondo alla cima)
Scorrendo `i = 0 .. k-1`:
- Se `carta[0]` (la prima carta sul fondo) è `🪞 Specchio (autore X)`, si comporta come un Tesoro da **`+2 💎`** di `autore X`.
- Se `carta[i]` (`i > 0`) è `🪞 Specchio (autore X)`, assume **tipo, valore ed effetto** della carta già risolta in posizione `i - 1`, **ma mantiene `X` come proprio `autore`**! *(Funziona anche a catena: due Specchi consecutivi sopra una `👑 +4` valgono entrambi `+4`; uno Specchio sopra un `☠️ Veleno` di Marco diventa un `☠️ Veleno` nuovo di `X`!).*

#### Passo 2: Stato Alchemico Veleno / Antidoto (dal fondo alla cima)
Si inizializza lo stato del liquido: `stato = 'puro'`, `scudo = false`, `avvelenatore = null`.
Scorrendo le carte risolte dal fondo (`0`) alla cima (`k-1`):
- Se la carta è **`☠️ Veleno Reale (autore X)`**:
  - Se `scudo === true`: lo scudo neutralizza la dose! (`scudo = false`; il liquido resta `'puro'`).
  - Altrimenti: il liquido diventa tossico! (`stato = 'avvelenato'`, `avvelenatore = X` — se era già avvelenato da un altro giocatore precedente, la dose più recente in cima diventa il nuovo `avvelenatore` attivo).
- Se la carta è **`🌿 Foglia d'Antidoto`**:
  - Se `stato === 'avvelenato'`: purifica interamente il liquido! (`stato = 'puro'`, `avvelenatore = null`).
  - Se `stato === 'puro'`: lascia uno scudo protettivo nel liquido (`scudo = true`; più antidoti su liquido già puro mantengono `scudo = true`, ossia max `1` scudo attivo).

#### Passo 3: Calcolo del Valore Lordo `V` del Calice
1. Si sommano i valori base `💎` di tutte le carte risolte nel Calice:
   - `🍷 +1`, `🍷🍷 +2`, `💎 +3`, `👑 +4` → il rispettivo valore (`1..4`).
   - `🌿 Foglia d'Antidoto` → **`+1 💎`**.
   - `✨ Elisir Doppio` → **`+1 💎`** *(e incrementa `nDoppi` di `1`)*.
   - `🪞 Specchio` sul fondo (`i = 0`) → **`+2 💎`** *(altrimenti il valore della carta copiata)*.
   - `☠️ Veleno Reale` e `🦝 Mano Lesta` → `0 💎`.
   - Se il Calice è il **`🏆 Calice Reale`** dell'Ultima Portata → si aggiungono **`+3 💎`** nativi alla base.
2. Si applica il moltiplicatore degli **`✨ Elisir Doppi`**:
   - Se `nDoppi > 0`: **`V = V_base * (1 + nDoppi)`** *(1 Elisir = `×2`, 2 Elisir = `×3`, ecc.)*.

#### Passo 4: Assegnazione dei Rubini `💎`
- **CASO A — Il Calice finisce `✨ PURO` (`stato === 'puro'`)**:
  1. **Scrematura di `🦝 Mano Lesta`**: per ogni carta `🦝 Mano Lesta (autore L)` presente nel Calice (dal fondo alla cima):
     - Se `L !== B` (un avversario del Brindatore): sottrae `rubati = Math.min(2, V)` da `V` e assegna a `L` **`Math.max(1, rubati) 💎`** *(anche se il Calice era già quasi vuoto, la Mano Lesta rimedia sempre almeno `1 💎` dal Banco!)*.
     - Se `L === B` (il Brindatore stesso): non sottrae nulla, i Rubini restano nel suo Calice.
  2. **Premio del Brindatore `B`**: incassa **`V_finale = Math.max(1, V) 💎`** *(un Calice Puro garantisce sempre almeno `+1 💎` al Brindatore!)*.
  3. **Premio di ciascun Imbucato `🥂`** (incluso chi è entrato con `🛡️ Anello d'Argento`): incassa **`Math.min(6, Math.max(1, Math.ceil(V_finale / 2))) 💎`** dal Banco (senza togliere nulla al premio di `B`).

- **CASO B — Il Calice finisce `☠️ AVVELENATO` (`stato === 'avvelenato'`, con `avvelenatore = A`)**:
  1. Eventuali carte `🦝 Mano Lesta` non rubano nulla (`0 💎`).
  2. **Effetto sui Bevitori** (`B` + tutti gli Imbucati):
     - Chi **NON** è protetto (incluso `A` stesso se ha bevuto il proprio veleno!): perde **`-2 💎`** (`punti = Math.max(0, punti - 2)`).
     - Chi ha attivato **`🛡️ Anello d'Argento`**: è **salvo (`0` penalità)** e, se non è l'avvelenatore, guadagna **`+2 💎` ("Contro-mossa d'Argento")** sottratti al bottino di `A` *(se il bottino non basta, la differenza la mette il Banco)*.
     - Se l'Anello lo indossa **l'avvelenatore `A` stesso**, gli evita solo il `-2 💎`: nessun `+2`, perché non può derubare sé stesso.
     - Sia `W` il numero di **Imbucati non protetti diversi da `A`** rimasti avvelenati, e `S` il numero di **bevitori con l'Anello diversi da `A`**.
  3. **Bottino dell'Avvelenatore `A`**:
     - **Trappola Normale (`A !== B`)**: `A` incassa il valore del Calice (minimo `3 💎`) più la Taglia sugli Imbucati, meno quello che gli rubano gli Anelli, con un minimo garantito di `+1 💎`:
       `bottino = Math.max(1, Math.max(3, V) + Math.min(6, 2 * W) - 2 * S)`.
     - **Brindisi Kamikaze (`A === B`, l'Avvelenatore ha bevuto da solo il proprio Calice)**: `A` subisce prima il proprio `-2 💎` (a meno che non indossi l'Anello) e il tesoro `V` del Calice va versato a terra, ma `A` incassa la **Taglia Kamikaze** sugli Imbucati caduti nel tranello:
       `bottinoKamikaze = Math.max(0, Math.min(9, 3 * W) - 2 * S)` *(zero se nessuno si è imbucato!)*.

### Atto 3 — Pulizia, Rifornimento Mano e Avanzamento della Portata
1. Tutte le carte del Calice bevuto finiscono nella **Pila degli Scarti**.
2. **Rifornimento Mano**: il Brindatore `B` (e l'eventuale ex-Brindatore scippato da `🦅 Scippo al Volo`) pesca carte dal Mazzo fino a tornare ad avere **`5` carte in mano** (se ne aveva già `5` o più, non pesca). *Gli Imbucati `🥂` NON pescano carte.*
3. **Sostituzione o Restringimento dei Calici**:
   - Se nel **Vassoio di Riserva** restano Calici (`R > 0`): `R` diminuisce di `1` e un **nuovo Calice vuoto** scivola al posto di quello appena bevuto.
   - Se il **Vassoio di Riserva è vuoto (`R === 0`)**: il posto resta vuoto! Il numero di Calici sul tavolo scende (`K - 1`, poi `K - 2`…).
4. **Arrivo dell'Ultimo Calice**: appena sul tavolo resta **`1` solo Calice** e la Riserva è vuota, comincia l'**Ultimo Calice** (§5). Altrimenti il turno passa normalmente al giocatore successivo a chi era di turno.

---

## 5. L'Ultimo Calice (il Gran Finale di Ogni Portata)

Ogni Portata finisce sempre con la stessa cerimonia, uguale nelle due modalità. **Nessuno è mai costretto a bere**: è una scelta segreta di tutta la tavolata.

1. **Il Calice si svuota**: le carte eventualmente rimaste nell'ultimo Calice vanno negli Scarti **senza essere svelate**. Il Calice resta al centro, vuoto, con la scritta **`🍾 ULTIMO CALICE`** (se è il Calice Reale conserva i suoi `+3 💎`).
2. **Quattro versamenti**: a partire da chi sarebbe di turno (in `🎭 Tutti insieme`, da chi ha la `🕯️ Candela`), **`4` giocatori di fila versano una carta Ingrediente ciascuno**, uno alla volta, scoperta o coperta con le solite regole (scoperta: `+1 💎` e pesca `1`; il Veleno solo coperto). Qui si può **solo versare**: niente Brindisi, Lenti, Giullari o vendite.
   - Chi ha `0` carte in mano pesca prima `3` carte (Soccorso del Coppiere).
   - Chi non ha carte Ingrediente viene saltato e tocca al successivo. Se dopo due giri completi le carte versate sono meno di `4`, si va avanti con quelle che ci sono.
   - In `3` giocatori il primo versa due volte.
   - Se il tempo scade (`TIMER_TURNO`), si versa da sola la carta Ingrediente di valore più basso, scoperta; se in mano ci sono solo Veleni tra gli Ingredienti, uno di quelli, coperto.
3. **La scelta segreta (`10 secondi`)**: **tutti**, compresi i quattro che hanno versato, scelgono sul telefono **`🍷 BEVO`** oppure **`✋ PASSO`**. Non serve il Gettone `🥂`. Chi beve può indossare l'`🛡️ Anello d'Argento`; lo `🦅 Scippo` qui non si usa. La TV mostra **chi ha già scelto, mai che cosa**. Se scelgono tutti si va avanti subito; chi non sceglie in tempo passa.
4. **Rivelazione**: la TV mostra chi ha bevuto, poi svela le carte con la stessa pipeline di §4 (Passi 1, 2 e 3).
5. **Premi**:
   - **`✨ Puro`**: per prima cosa ogni `🦝 Mano Lesta` il cui autore **non** ha bevuto preleva fino a `2 💎` da `V` (minimo `+1 💎`, solo se almeno una persona ha bevuto). Poi **ognuno** di quelli che hanno bevuto incassa **`Math.min(10, Math.max(1, V)) 💎`**: il premio è intero per tutti, non si divide.
   - **`☠️ Avvelenato`**: ogni bevitore non protetto perde **`-2 💎`**; chi aveva l'Anello è salvo e prende `+2 💎`. L'avvelenatore `A` incassa **`Math.max(0, Math.min(9, 3 * W) - 2 * S) 💎`**, dove `W` sono i bevitori non protetti diversi da `A` e `S` quelli con l'Anello diversi da `A`. Se `A` ha bevuto il proprio veleno senza Anello, perde anche lui `-2 💎`. Il valore `V` va perso.
   - **Non beve nessuno**: le carte si svelano lo stesso, così tutti vedono che cosa si sono persi (o scampati), ma nessuno prende o perde punti.
6. **Fine della Portata**: si passa alla Portata successiva o al podio.

---

## 6. La Modalità `🎭 Tutti Insieme`

La partita procede a **giri** invece che a turni. Le azioni possibili sono le stesse di §3 (versare, giocare o vendere un Colpo di Scena, alzare un Calice), ma tutti scelgono contemporaneamente. La `🕯️ Candela del Sommelier` indica **chi viene per primo** quando conta l'ordine, e **a ogni giro passa al giocatore successivo**.

### 6.1 Le Fasi di un Giro
1. **Scelta segreta** (`TIMER_TURNO`): ognuno sceglie **una sola azione** sul telefono e la conferma; dopo la conferma non si cambia. La TV mostra chi ha confermato, mai che cosa. Il giro parte appena hanno confermato tutti i giocatori collegati.
2. **Risoluzione**, sempre in questo ordine e, dentro ogni gruppo, in ordine di Candela:
   1. le `👁️ Lenti` *(mostrano il Calice com'era all'inizio del giro)*;
   2. i `🔀 Giullari`;
   3. le vendite al Banco;
   4. i versamenti: le carte entrano nei Calici **una alla volta** (`~0,3 s` l'una), con la faccia di chi le ha versate.
3. **Brindisi**: i Calici alzati si risolvono **uno alla volta**, da sinistra a destra, con la sequenza completa di §4. Attenzione: nel Calice che hai alzato possono essere appena cadute carte nuove, e lo bevi lo stesso.
4. La Candela passa al giocatore successivo e comincia un nuovo giro.

### 6.2 Che Cosa Cambia Rispetto alla Modalità a Turno

| Situazione | Regola in `🎭 Tutti insieme` |
|---|---|
| **Che cosa si può scegliere** | Fa fede il tavolo all'inizio del giro: si versa solo nei Calici con meno di `5` carte e si alzano solo quelli con almeno `2`. |
| **Più carte nello stesso Calice** | Entrano tutte, anche oltre `5`, fino a un massimo di `10`. Quelle in più traboccano e vanno negli Scarti (chi l'aveva versata scoperta incassa comunque `+1 💎` e pesca). |
| **`🔀 Giullare` verso un Calice con `5` o più carte** | Scambia le due carte in cima, come nella modalità a turno. |
| **Mossa non più possibile quando tocca a lei** *(es. un altro Giullare ha già svuotato il Calice di origine)* | La carta si gioca lo stesso, senza effetto: va negli Scarti e se ne pesca `1`. |
| **Più persone alzano lo stesso Calice** | Bevono tutte e **si dividono il tesoro in parti uguali**: ognuna incassa `quota = Math.ceil(V_finale / numeroDiChiHaAlzato)`. Gli Imbucati prendono metà della quota, `Math.min(6, Math.max(1, Math.ceil(quota / 2)))`. |
| **…e il Calice è avvelenato** | Il primo in ordine di Candela è il Brindatore `B`; gli altri che lo avevano alzato contano come Imbucati (senza spendere il Gettone). Si applica il CASO B di §4 senza altre modifiche. |
| **`🦅 Scippo al Volo`** | Chi scippa prende il posto di **tutti** quelli che avevano alzato quel Calice. |
| **Chi può imbucarsi** | Tutti quelli che non avevano alzato **quel** Calice, anche se ne hanno alzato un altro. |
| **Ricarica della mano** | Tornano a `5` carte tutti quelli che avevano alzato il Calice, più l'eventuale scippatore. Gli Imbucati no. |
| **Mano vuota (`0` carte)** | Si può solo alzare un Calice; se nessuno ha ancora `2` carte, scatta il Soccorso del Coppiere (`3` carte). |
| **Tutti i Calici Traboccanti** | È obbligato ad alzarne uno **solo chi ha la Candela**. Gli altri possono alzare un Calice, giocare una `👁️ Lente` o un `🔀 Giullare`, oppure aspettare. |
| **Resta `1` Calice con la Riserva vuota** | Comincia subito l'Ultimo Calice (§5): eventuali altre alzate dello stesso giro ancora da risolvere si annullano. |

---

## 7. Casi Limite, Timer e Regole Salva-Partita

1. **Esaurimento del Mazzo di Pesca**: ogni volta che un giocatore deve pescare e il Mazzo di Pesca è vuoto (`0` carte), la **Pila degli Scarti** viene rimescolata istantaneamente per formare il nuovo Mazzo di Pesca. Se per caso estremo sia Mazzo sia Scarti sono vuoti, la pescata si interrompe senza errori.
2. **Scadenza dei `20,0 s` del Timer di Turno (Mossa Automatica Gentile)**:
   - Se il giocatore è obbligato a bere (`0` carte in mano con almeno un Calice `>= 2`, oppure tutti i Calici a `5/5`), brinda automaticamente a un Calice valido scelto a caso.
   - Altrimenti, se ha almeno una carta Ingrediente diversa dal Veleno e un Calice `< 5`, la gioca **Scoperta** (scegliendo la carta Tesoro di valore più basso che ha in mano, così incassa comunque `+1 💎`, pesca `1` carta e non brucia i suoi Veleni o Colpi di Scena!).
   - Se non ne ha ma ha una carta della Famiglia `⚡ Colpi di Scena`, esegue automaticamente la **Vendita al Banco** di una di esse (`+1 💎` e pesca `1` carta).
   - Se ha in mano **solo Veleni**, ne versa uno **Coperto** in un Calice non pieno scelto a caso.
3. **Giocatore con SOLE carte `⚡ Colpi di Scena` e Calici tutti vuoti**: grazie alla regola della **Vendita al Banco** (§3, Azione 2), **nessuna mano in nessuna situazione può mai risultare ingiocabile**!
4. **Giocatore scollegato**: se tocca a lui, la Mossa Automatica Gentile parte dopo `2 s` invece che allo scadere del timer, così la tavolata non resta ferma. In `🎭 Tutti insieme` e nell'Ultimo Calice non si aspettano i giocatori scollegati.
5. **Chi entra o esce a partita iniziata**: chi entra parte da `0 💎` e gioca dalla **Portata successiva**. Chi viene tolto dalla festa sparisce dalla classifica; le carte che aveva versato restano nei Calici, e un suo eventuale Veleno avvelena lo stesso ma il bottino non va a nessuno. Il numero di Calici si ricalcola solo all'inizio di una Portata.
6. **Fine Partita e Spareggio sul Podio**:
   - Conclusa l'Ultima Portata (*L'Ultimo Brindisi*), vince chi ha più **Rubini (`💎`)** totali.
   - **Criteri di Spareggio** (in caso di parità di `💎` sul 1°, 2° o 3° gradino del podio):
     1. Maggior numero di **Avvelenamenti Riusciti** (avversari intossicati coi propri veleni durante la partita, Ultimi Calici compresi);
     2. Maggior numero di **Brindisi Puri** effettuati in prima persona come Brindatore (gli Ultimi Calici non contano);
     3. Pari merito ex-aequo sul gradino del podio!
