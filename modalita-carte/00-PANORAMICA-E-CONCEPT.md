# 🍷 ULTIMO BRINDISI — *Calici, Bluff e Veleni*
## Cartella di Progettazione — Nuova Modalità Separata `🃏 Carte`

> **Ruolo di questa cartella (`modalita-carte/`)**: questo dossier contiene il game design completo, la matematica, il catalogo carte, l'esperienza d'uso (Telefono + Tavolo Centrale su PC/TV), il comportamento onesto dei bot CPU e i casi limite per implementare la nuova modalità autonoma **`🃏 Carte`** (esterna sia ai minigiochi del Party Game sia al Quiz).

---

## 🎯 Indice della Cartella di Gioco

1. **[00-PANORAMICA-E-CONCEPT.md](./00-PANORAMICA-E-CONCEPT.md)** *(questo documento)* — Identità del gioco, le "3 frasi" per spiegarlo, filosofia di design, perché è profondo e come sfrutta al 100% l'accoppiata Telefono + Tavolo PC.
2. **[01-REGOLAMENTO-COMPLETO.md](./01-REGOLAMENTO-COMPLETO.md)** — Regole ufficiali integrali, struttura delle Portate, azioni del turno, finestra `🥂 Cin-Cin!` e Reazioni, pipeline alchemica di risoluzione in 4 passi, Ultimo Calice, le due modalità (`🕯️ A turno` e `🎭 Tutti insieme`) e casi limite.
3. **[02-CATALOGO-CARTE-E-MAZZO.md](./02-CATALOGO-CARTE-E-MAZZO.md)** — Lista completa delle 13 carte (divise in 3 Famiglie), testi brevi per lo schermo del telefono, sinergie avanzate, carte che entrano a scaglioni di Portata in Portata e tabelle di composizione/scaling del mazzo (`60 / 120 / 180` carte).
4. **[03-INTERFACCIA-TAVOLO-E-TELEFONO.md](./03-INTERFACCIA-TAVOLO-E-TELEFONO.md)** — Layout visivo `1920×1080` del Tavolo Centrale, ergonomia touch del ventaglio carte sul telefono, animazioni di svelamento e regole ferree di segretezza anti-sbirciata sulla rete locale.
5. **[04-BILANCIAMENTO-BOT-ED-ESEMPIO-PARTITA.md](./04-BILANCIAMENTO-BOT-ED-ESEMPIO-PARTITA.md)** — Scaling matematico da `3` a `16` giocatori, intelligenza artificiale onesta dei Bot CPU e cronaca passo-passo di una manche d'esempio completa.

---

## 1. Il Gioco in 30 Secondi (La "Regola delle 3 Frasi")

Siamo tutti seduti attorno al banchetto reale: sullo schermo del PC troneggiano dei **Grandi Calici ingioiellati**, mentre sul telefono ognuno stringe in segreto la propria mano di carte.

1. **Al tuo turno fai UNA sola cosa**: o **versi una carta** in uno dei Calici sul tavolo (**scoperta** per incassare subito `+1 💎` e pescare una carta nuova, oppure **coperta** per bluffare senza pescare), oppure **alzi un Calice e lo bevi (`🍷 BRINDA!`)**.
2. **Quando qualcuno brinda, tutti gli altri hanno `7 secondi`** sul proprio telefono per imbucarsi al sorso col proprio gettone **`🥂 CIN-CIN!`** o lanciare un **Colpo di Scena `⚡`**.
3. **Poi il Calice si svela carta dopo carta sulla TV**: se è **✨ Puro**, chi ha brindato si prende tutti i Rubini `💎` dentro; se invece contiene un **`☠️ Veleno`** non neutralizzato da un **`🌿 Antidoto`**, chi ha bevuto tossisce perdendo `-2 💎` e **l'intero bottino del Calice se lo intasca chi aveva versato il Veleno!**

Tutto qui. La prima Portata usa **solo `6` tipi di carta** (quattro Tesori, il Veleno e l'Antidoto): si impara giocando, e le carte più furbe arrivano nelle Portate successive, presentate una alla volta dalla TV.

**Due modi di giocare**, da scegliere nelle impostazioni della partita: **`🕯️ A turno`** (uno alla volta, predefinito) oppure **`🎭 Tutti insieme`** (tutti scelgono nello stesso momento, per aspettare meno quando si è in tanti).

---

## 2. Perché Funziona: i 5 Pilastri di Profondità Psicologica

Molti giochi di carte semplici si esauriscono dopo due partite perché le scelte diventano automatiche. **Ultimo Brindisi** è progettato intorno a cinque tensioni intrecciate dove **nessuna carta ha un uso banale**:

### A. Il Dilemma del Versamento: Palese (`+1 💎` + Pesca) vs Segreto (Bluff, ma la mano si accorcia)
Non esiste una tassa artificiale in monete per giocare coperto: **il prezzo del segreto è la tua mano**.
- Se versi **Scoperto**, incassi subito **`+1 💎` sicuro** ("Assaggio del Mescitore") e **peschi `1` carta**, mantenendo la mano ricca di opzioni.
- Se versi **Coperto**, nascondi la verità al tavolo ma **non peschi**: la tua mano scende da `5 → 4 → 3 → 2 → 1 → 0`.
- **La ghigliottina naturale**: chi inizia il proprio turno con **`0` carte in mano è OBBLIGATO a bere uno dei Calici sul tavolo** (e bere ricarica subito la mano a `5` carte!). Tutti vedono sulla TV quante carte restano in mano a ciascuno (`🃏×1`, `🃏×0`): chi abusa del gioco coperto finisce presto con le spalle al muro davanti ai Calici che lui stesso ha reso pericolosi!

### B. Anche la Carta più Piccola (`+1 💎`) è un'Arma da Bluff Mortale
In mano hai una semplice **`🍷 Goccia Rubino (+1)`**?
- Puoi giocarla **Scoperta** per ciclare la mano e metterti in tasca `+1 💎` garantito.
- Oppure puoi infilarla **Coperta** dentro un Calice ricchissimo da `+7 💎`: sulla TV scivola una carta sigillata col tuo volto sopra, **identica in tutto e per tutto a un `☠️ Veleno Reale`**! Gli avversari si spaventano e lasciano stare quel Calice finché il turno non torna a te… che te lo bevi sapendo che era solo un innocuo `+1`!
- Il bluff regge perché il **`☠️ Veleno Reale` si può versare SOLO coperto**: una carta scoperta è sempre sicura, una coperta potrebbe sempre essere la fine. E se la carta coperta che spaventa tutti è davvero un veleno, puoi stringere in segreto una **`🌿 Foglia d'Antidoto`** per purificare il Calice e bertelo più tardi!

### C. Tutti Coinvolti anche Fuori Turno (`🥂 Cin-Cin!` & `⚡ Reazioni`)
Nei giochi di carte tradizionali a turni, in 10 o 14 amici si aspetta un'eternità tra un turno e l'altro. Qui:
1. Ogni turno richiede **un solo gesto** sul telefono (puoi già ispezionare e pre-selezionare la carta mentre tocca agli altri).
2. Ogni 4–5 turni qualcuno alza un Calice (`🍷 BRINDA!`), facendo vibrare **tutti i telefoni della stanza** per `7 secondi`: ognuno deve decidere dal vivo, guardando negli occhi chi sta bevendo e chi ha versato carte coperte in quel Calice, se spendere il proprio prezioso gettone **`🥂 CIN-CIN!`** (1 per Portata) per condividere la fortuna… o rischiare di finire avvelenato in gruppo!
3. In tanti, a turno, l'attesa resta comunque lunga (circa `2–3` minuti tra un proprio turno e l'altro in `12–16` giocatori): chi preferisce aspettare meno sceglie la modalità **`🎭 Tutti insieme`**, dove si fa una scelta ogni `30–35` secondi.

### D. I "Tell" Umani e il Leggendario *Brindisi Kamikaze*
Durante i `7 secondi` del Brindisi, la TV **non mostra chi ha premuto `🥂 CIN-CIN!`** finché il conto alla rovescia non arriva a zero: per decidere non puoi copiare lo schermo, devi leggere la faccia dei tuoi amici sul divano!
E se un giocatore alza e beve **un Calice in cui LUI STESSO aveva messo una carta coperta**?
- Tutti pensano: *"Se se lo beve da solo, quella carta coperta era di sicuro una `👑 +4 Corona`! Mi unisco subito col mio `🥂 Cin-Cin`!"*
- …Finché non scoprono la regola del **Brindisi Kamikaze**: se bevi volontariamente il **tuo stesso veleno**, tu perdi `-2 💎` e sprechi il tesoro del Calice, ma **incassi `+3 💎` di Taglia per OGNI amico avido che si è unito al tuo brindisi suicida!** Una giocata ad altissimo rischio che paga solo se riesci a ingannare due o più persone contemporaneamente.

### E. L'Imbuto Drammatico di Fine Portata e l'Ultimo Calice
Ogni Portata ha un vassoio limitato di **Calici di Riserva** visibile in cima allo schermo. All'inizio ci sono `3–5` Calici sul tavolo; quando la riserva si esaurisce, i Calici bevuti non vengono più rimpiazzati (`3 → 2 → 1`). Quando ne resta uno solo comincia l'**`🍾 Ultimo Calice`**: si svuota, quattro giocatori ci versano una carta a testa davanti a tutti, e poi **tutta la tavolata sceglie in segreto e nello stesso momento se bere o passare**. Se è puro, chi ha avuto coraggio prende tutto il premio; se è avvelenato, l'avvelenatore incassa una taglia per ogni vittima. Nessuno è obbligato: ogni Portata finisce con una scelta, non con chi ha la sfortuna di essere di turno.

---

## 3. Sinergia Nativa: Telefono Privato + Tavolo Centrale (PC/TV)

Questo gioco non è la trasposizione forzata di un mazzo fisico, ma nasce cucito sull'architettura del progetto (**TV pubblica condivisa + smartphone personali in HTTP locale**):

| Elemento | Sul Telefono (Privato) | Sullo Schermo PC/TV (Tavolo Pubblico) | Vantaggio Rispetto alle Carte Fisiche |
|---|---|---|---|
| **Mano del giocatore** | Ventaglio grande, icone giganti, 4–5 parole chiare per carta. | Mostra solo il **contatore `🃏×N`** accanto all'avatar (con allerta rossa a `🃏×0`). | Nessuno può sbirciare di sbieco sul divano; zero confusione su quante carte ha chi è dall'altra parte della stanza. |
| **Carte nei Calici** | Scegli con un tocco/swipe se versare **Scoperta** o **Coperta** e in quale Calice colorato. | Ogni carta nel Calice (anche coperta `🎴 ?`) conserva il **bollino-avatar di chi l'ha versata**! | Con carte vere dopo 5 turni tutti chiedono *"Chi aveva messo quella sotto?"*. Qui la storia del Calice è sempre leggibile a colpo d'occhio. |
| **`👁️ Lente dell'Alchimista`** | Apre per `5 s` una vista raggi-X privata col contenuto segreto del Calice scelto. | Mostra l'animazione *"👁️ Marco annusa il Calice Smeraldo…"* senza rivelare nulla agli altri. | Impossibile da fare fisicamente in 10 persone senza rovesciare la pila o farsi vedere dai vicini! |
| **Cerimonia di Rivelazione** | Feedback tattile/visivo personale (`+💎` vinti o nube tossica `☠️ -2 💎`). | Le carte del Calice si girano **una alla volta dal basso verso l'alto**, facendo cambiare colore al liquido nel calice in tempo reale (Oro → Verde Veleno → Luce Antidoto → Viola!). | Massima teatralità televisiva: ogni carta girata è un colpo di scena seguito da tutto il salotto insieme. |
| **Scalabilità Istantanea** | Interfaccia identica da 3 a 16 giocatori e nelle due modalità. | Numero di Calici (`3..5`), Riserva e dimensione del Mazzo (`60..180`) si adattano automaticamente. | Zero tempi di setup e mescolamento perfetto. Una partita Classica dura circa 15 minuti in 4 e 27 in 16 (a turno), o 15–20 minuti con `🎭 Tutti insieme`. |

---

## 4. Differenziazione Totale dal Resto del Progetto

- **Non ha nulla in comune coi classici citati come puro metro di semplicità**: non si scartano carte per colore/numero per svuotare la mano, non si pesca da un mazzo sperando di evitare una bomba a eliminazione, non si danno indizi astratti su illustrazioni da votare.
- **Non si sovrappone a nessun minigioco di `ANALISI-MINIGIOCHI.md` né a `PIANO-QUIZ.md`**: non è un'asta a rilancio col portafoglio (`asta`), non è una scelta numerica simultanea (`unico`), non è un voto a dito puntato (`capro`), né un push-your-luck solitario (`palloncino`). È un vero **gioco di carte moderno da tavolo** con gestione della mano su più turni, costruzione condivisa dei calici, memoria, deduzione sociale e colpi di scena.
