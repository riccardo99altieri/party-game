# Party Game — la festa dei minigiochi

Un party game da giocare in casa, stile Mario Party: **il computer è lo schermo principale** (meglio se collegato alla TV) e **ognuno usa il proprio telefono** come controller e secondo schermo. Si entra inquadrando un QR code, si sceglie il nome e si crea il proprio avatar. Da 3 a 16 giocatori.

## Avvio

Serve [Node.js](https://nodejs.org) 18 o più recente. Non ci sono dipendenze da installare e non serve internet.

- **Windows:** doppio clic su `avvia.bat`. Il browser si apre da solo sullo schermo principale.
- **Da terminale:** `npm start` (oppure `node server.js --open` per aprire anche il browser).

Il terminale mostra due indirizzi: quello per lo schermo (`http://localhost:3100/schermo`) e quello per i telefoni (per esempio `http://192.168.1.20:3100/gioca`). Per chiudere: `Ctrl+C`.

> La prima volta Windows chiede se consentire a Node.js l'accesso alla rete: scegli **Consenti** (almeno sulle reti private), altrimenti i telefoni non riescono a collegarsi.

## Come si gioca

1. Sul computer si apre lo **schermo**: ci sono due QR code, **1 · Wi-Fi** e **2 · Gioco**.
   - Il primo collega il telefono alla stessa Wi-Fi del computer senza scrivere la password; chi è già su quella rete lo salta. Un solo QR non può fare tutte e due le cose.
   - Su Windows nome e password della rete si leggono da soli. Se non si riesce (o su Mac e Linux) si scrivono una volta con **📶 Aggiungi il QR del Wi-Fi**; **Cambia Wi-Fi** serve a correggerli. Senza una rete nota resta solo il QR del gioco.
   - Il QR del Wi-Fi contiene la password: chiunque lo inquadri (anche da una foto dello schermo) entra in quella rete.
2. Ognuno inquadra il QR del gioco col telefono, scrive il nome e crea il suo **avatar**: volto (forma, carnagione, occhi, sopracciglia, bocca, capelli, barba, occhiali, cappello), corpo (corporatura, maglia, pantaloni, scarpe) e il suo **colore**. C'è anche il dado 🎲 per un avatar a caso.
   - **I personaggi restano salvati sul computer** (nel file `dati/personaggi.json`). La volta dopo, all'ingresso compare la galleria **"Chi sei?"**: si tocca il proprio personaggio e si entra, senza rifarlo da zero. Funziona anche da un altro telefono.
   - Dalla scheda del personaggio lo si può modificare, crearne uno nuovo o eliminarlo.
   - Se il telefono di qualcuno si spegne a partita in corso, può riprendere il suo personaggio da qualsiasi telefono: rientra al suo posto, con i suoi punti.
   - **Si gestiscono anche dal computer**: vedi [Personaggi salvati dal computer](#personaggi-salvati-dal-computer).
3. Il primo che entra è il **capo 👑**: dal telefono sceglie come giocare. Si può comandare anche dal computer con il mouse.
4. Prima di ogni minigioco lo schermo spiega le regole e ognuno preme **PRONTO!** sul telefono.

### Quattro modalità

- **🏆 Torneo** (la principale): si sceglie quanti minigiochi (5, 10, 15 o 20). Vengono pescati a caso, senza ripetizioni finché non finiscono. Dopo ogni minigioco si vede la classifica generale, alla fine c'è il podio. Si possono escludere dei minigiochi e far valere doppio l'ultimo.
- **🎯 Scelta libera**: si sceglie il minigioco da un catalogo. I punti vanno nella "classifica della serata".
- **🧠 Quiz**: domande a risposta multipla, con classifica sempre in vista. Vedi sotto.
- **🃏 Carte**: "Ultimo Brindisi", un gioco di carte e di bluff con mano segreta sul telefono. Vedi sotto.

### Punti

In ogni minigioco prendi **1 punto per ogni avversario che batti**, più **2 punti bonus se vinci**. I pari merito prendono gli stessi punti. Esempio con 6 giocatori: 1° = 7 punti, 2° = 4, 3° = 3, 4° = 2, 5° = 1, 6° = 0.

### 🧠 Quiz

Da 3 a 16 giocatori, bot compresi. Dalla lobby si preme **🧠 Quiz** e si scelgono il numero di domande (10, 15, 20 o 30), le categorie e lo **Sprint Finale ⭐** (punti base doppi nelle ultime 3 domande, 2 se il quiz è da 10). Il capo 👑 può avviarlo anche dal telefono, con le ultime scelte fatte sullo schermo.

- **Domanda**: compare sullo schermo grande con quattro risposte. Sul telefono rileggi la domanda e tocchi A, B, C o D (puoi cambiare idea) e poi **CONFERMA ✔**. I 30 secondi partono solo quando il primo conferma (lo schermo mostra chi è, con faccia e nome): fino ad allora si legge con calma. Quando hanno confermato tutti si passa subito alla soluzione. Se il tempo scade e avevi solo toccato una risposta, vale quella, ma senza bonus rapidità.
- **Soluzione**: lo schermo mostra la risposta giusta, chi ha scelto cosa e i sorpassi in classifica. Si va avanti **solo a mano**: pulsante **Avanti ▶**, Invio o Spazio sul computer, oppure il capo 👑 dal telefono.
- Sul telefono si vedono solo i propri punti; la classifica è sullo schermo grande.
- **Esc** mette in pausa (e copre la domanda). Se si ricarica lo schermo il quiz riprende da dov'era; chi entra a quiz iniziato parte da 0 punti.

| Punti | Quanto | Quando |
|---|---|---|
| Base | +100 (+200 nello Sprint Finale) | Risposta esatta |
| ⚡ Rapidità | da 0 a +30 | Più secondi restano quando confermi, più vale (chi fa partire il timer prende il massimo) |
| 🥇 Fulmine | +15 | Il primo a confermare la risposta esatta |
| 🔥 Serie | +10 / +20 / +30 | 3, 4, 5 o più risposte esatte di fila |
| 🧠 Genio Solitario | +25 | Sei l'unico ad averla indovinata |

**Aggiungere domande**: stanno tutte in `domande-quiz.txt`, che si apre anche col Blocco Note. In fondo al file, lascia una riga vuota e scrivi:

```text
[Cinema | Facile] Chi ha diretto il film "Titanic" del 1997?
* James Cameron
- Steven Spielberg
- Christopher Nolan
- Ridley Scott
```

- `*` è la risposta giusta, `-` le tre sbagliate: il gioco le mescola ogni volta. La difficoltà (Facile, Media, Difficile) si può omettere: vale Media.
- Una categoria nuova, per esempio `[Sport]`, compare da sola tra quelle da scegliere.
- Per farle scrivere a un'AI c'è un **prompt già pronto** all'inizio del file: incollalo, controlla le risposte e copia il risultato in fondo.
- Salva in UTF-8: le domande nuove entrano già nel quiz successivo, senza riavviare il server. Una domanda scritta male viene saltata (la finestra 🧠 Nuovo Quiz dice a che riga); `npm test` controlla tutto il file.
- Le domande già uscite non si ripetono finché la loro categoria non è finita (lo ricorda il browser dello schermo).

### 🃏 Carte: Ultimo Brindisi

Da 3 a 16 giocatori, bot compresi. Ognuno ha sul telefono fino a 5 carte segrete; sulla TV ci sono da 3 a 5 **Calici** in cui tutti versano. Vince chi alla fine ha più rubini 💎.

- **Versi una carta** in un Calice: **scoperta** (tutti la vedono, +1 💎 e ne peschi un'altra) oppure **coperta** (si vede solo che l'hai messa tu). Il ☠️ Veleno si versa solo coperto. Un Calice tiene 5 carte.
- **Oppure lo bevi**: se ha almeno 2 carte puoi alzarlo. Gli altri hanno **7 secondi** per unirsi, se hanno ancora il gettone 🥂, o per usare Scippo e Anello. Poi la TV scopre le carte dal fondo alla cima.
- **Il gettone 🥂** serve solo per bere dal Calice alzato da **un altro**: ne hai uno per Portata, e quando lo usi non puoi più unirti fino alla Portata dopo. Se il Calice lo alzi tu è gratis, e all'Ultimo Calice non serve. Moneta d'oro = ce l'hai, grigia e sbarrata = già usato (sulla TV si vede per tutti, in classifica). Toccandola sul telefono si legge la spiegazione.
- **Si pesca col dito**: le carte nuove aspettano sul mazzo, sul telefono. Si tocca il mazzo o si trascina via la carta, che si gira e va in mano. Chi non lo fa le riceve da sole dopo qualche secondo, quindi la partita non si ferma; sulla TV si vede la carta volare dal mazzo a chi pesca.
- **Puro**: i 💎 del Calice sono di chi l'ha alzato, e chi si è unito ne prende una parte. **Avvelenato**: chi ha bevuto perde 2 💎 e il tesoro va all'avvelenatore.
- I Calici bevuti si rimpiazzano finché c'è riserva. Quando ne resta uno arriva l'**🍾 Ultimo Calice**: versano in quattro, poi tutti scelgono in segreto se bere o passare. Finita l'ultima Portata, podio.
- Le carte sono 13 e arrivano un po' alla volta: la TV presenta quelle nuove all'inizio di ogni Portata. Toccando una carta sul telefono se ne legge la spiegazione.

Quando si preme **🃏 Carte** si sceglie (e lo schermo se lo ricorda per la volta dopo):

| Scelta | Opzioni |
|---|---|
| Come si gioca | **🕯️ A turno**: uno alla volta, si vede bene chi fa cosa · **🎭 Tutti insieme**: tutti scelgono nello stesso momento e la TV mostra gli eventi uno alla volta. Meno attesa quando si è in tanti |
| Durata | ⚡ Lampo (2 Portate) · 🍷 Classica (3) · 👑 Gran Banchetto (4). La finestra dice quanti minuti ci vogliono, in base a quanti siete |
| Ritmo del turno | Rapido (15 s) · Normale (20 s) · Tranquillo (35 s) |
| 📖 Le 3 regole illustrate | Accese la prima volta |

Il capo 👑 può avviarla dal telefono con le ultime scelte fatte. **Esc** mette in pausa (da lì anche le regole rapide con tutte le carte). Se si ricarica lo schermo la partita riprende da dov'era; chi ricarica il telefono ritrova mano, 💎 e gettone; se qualcuno si scollega il gioco va avanti per lui con mosse prudenti; chi arriva a partita iniziata gioca dalla Portata dopo. Il regolamento completo è in `modalita-carte/01-REGOLAMENTO-COMPLETO.md`.

### Personaggi salvati dal computer

Nella lobby, sullo schermo, c'è il pulsante **👥 Personaggi**: apre l'elenco dei personaggi salvati (in ordine alfabetico), con il mouse.

- **➕ Nuovo personaggio**: si sceglie il nome e si crea l'avatar con lo stesso editor del telefono (Volto, Corpo, Colore e il dado 🎲). Utile per preparare i personaggi prima della festa: chi arriva lo trova già pronto nella galleria "Chi sei?".
- **✏️ Modifica**: cambia nome e avatar. Se il personaggio è nella festa, il cambio si vede subito, anche sul suo telefono.
- **🗑️ Elimina**: chiede conferma. Non si può eliminare chi è nella festa (prima lo si toglie con la ✕ accanto al suo nome). Il telefono che lo usava non lo propone più: mostra la galleria.
- Due personaggi non possono avere lo stesso nome. Al massimo se ne salvano 80.
- Il colore è quello preferito: se quando il personaggio entra è già preso da un altro, gliene tocca uno libero.
- Mentre il pannello è aperto i telefoni mostrano "Un attimo…" (così nessuno fa partire un torneo o modifica lo stesso personaggio). **Esc** chiude l'editor o il pannello.

### Scorciatoie sullo schermo

| Tasto | Cosa fa |
|---|---|
| Invio / Spazio | Avanti (o "Via!" nella scheda del minigioco) |
| Esc | Pausa durante un minigioco (riprendi, ricomincia, esci senza punti), durante il Quiz o le Carte |
| M | Audio sì/no |
| F | Schermo intero |

### Le CPU (bot)

Nella lobby c'è **🤖 Aggiungi bot**: utile se siete in pochi o per provare il gioco da soli. Ogni bot ha la sua **potenza**:

| Potenza | Come gioca |
|---|---|
| 🐣 Facile | Un principiante: lento, distratto, sbaglia spesso. Una persona media lo batte circa 3 volte su 4 |
| 🙂 Normale | Come una persona alla prima partita: vince più o meno metà delle volte |
| 🔥 Difficile | Un giocatore molto bravo: veloce e furbo, vince circa 3 volte su 4, ma chi è esperto lo batte |

- Sotto "🤖 Potenza dei bot" si cambia la potenza di **tutti** i bot con un clic (e vale anche per quelli che aggiungi dopo).
- Per cambiarne **uno solo**, clicca l'icona 🐣 / 🙂 / 🔥 accanto al suo nome, in basso a sinistra: gira tra le tre potenze.
- Le CPU giocano pulito: sanno solo quello che saprebbe una persona (lo schermo grande e il proprio telefono), reagiscono con tempi umani e hanno ognuna un carattere un po' diverso (più aggressiva, più prudente, più costante…).
- **BOT DA CREARE / CALIBRARE** — in questi giochi le CPU sono provvisorie (un cervello unico, le tre potenze giocano uguali): 🔦 L'Uomo Nero, 🥊 Fight Club, 🐐 Il Capro Espiatorio; in **🐝 Alveare Cadente**, **🏺 Scavo Faraonico**, **🥁 Maestro del Ritmo**, **🏎️ Tutto di Traverso**, **☄️ Rimbalzo Rovente**, **🧱 Che Sagoma!**, **🐑 Lazo al Volo**, **⛈️ Piove sul Bagnato**, **🪚 Tira e Molla** e **🔨 Chi Offre di Più?** è scelta progettuale esplicita (**una sola difficoltà**). In questi le tre potenze sono già diverse, ma vanno ancora calibrate sulle persone vere: 🏀 Canestro Pazzo, 📖 Il Librone, 🖌️ Vernice Fresca, 🍽️ Cameriere Acrobata, 🐄 Mungi Mungi.

## I minigiochi

| Gioco | Telefono | In breve |
|---|---|---|
| 🧊 Sumo Glaciale | joystick + PUGNO 🥊 | A suon di pugni (guantone a molla) butta gli altri giù dall'arena di ghiaccio, che col tempo si restringe |
| 🐌 Corsa delle Lumache | manovella | Fai girare il dito in cerchio: ogni giro la lumaca avanza |
| 🎳 Bocce Caotiche | fionda | Tutti in cerchio attorno al pallino, alla stessa distanza (nessun posto è avvantaggiato): 3 tiri insieme, le bocce si scontrano |
| ⚡ Filo Scottante | percorso | Segui il filo col dito senza uscire, 3 livelli |
| ✍️ Mano Ferma | precisione | Cerchio perfetto, taglio a metà, punti a memoria |
| 🎨 Galleria d'Arte | disegno | Disegna il tema buffo, poi si vota il più bello |
| 🌈 Colore Perfetto | selettore colore | Ricrea il colore mostrato (anche a memoria) |
| 🖐️ Twister delle Dita | multi-touch | Un dito su ogni cerchio, senza staccarlo: telefono sul tavolo e **una mano sola** (l'altra dietro la schiena) |
| 🤠 Mezzogiorno di Fuoco | pulsante | Spara al "FUOCO!" sullo schermo, attento alle finte: parole come FUNGO! o FUMO! fanno lo stesso botto, lampo e scossa del vero segnale, quindi conta solo la parola sul cartello |
| 🔢 Il Più Alto Unico | numeri | Scegli un numero alto che nessun altro ha scelto |
| 🪶 Batti le Ali! | tocca a raffica | Salto dalla scogliera con le ali sulle braccia: ogni tocco è un colpo d'ali. Dopo 12 secondi si plana: vince chi arriva più lontano |
| 🐙 Il Polpo | uno contro tutti | Uno (o due) fa il Polpo, gli altri sono pesci che devono attraversare il fondale in 45 secondi. Vedi sotto |
| 💣 Detonazione | gesti | Passa la bomba prima che esploda: con la bomba in mano fai 4 gesti giusti e vola da un altro. Vedi sotto |
| 🤞 Mani Incrociate | due pollici | Twister per pollici: tieni i due pollici sui binari che scorrono, si incrociano e si allargano. Corsa a ostacoli sulla TV. Vedi sotto |
| 🎭 Trova l'Intruso | D-pad a 8 direzioni + PUGNO 👊 | Tutti contro tutti, di nascosto: sei un personaggio identico a decine di passanti, solo il tuo telefono sa qual è. Mimetizzati e stendi gli altri. 2 round nel torneo, 3 in scelta libera. Vedi sotto |
| 🔦 L'Uomo Nero | joystick (Uomo Nero: + AFFERRA) | Uno contro tutti al buio: i sopravvissuti caricano le batterie e scappano, l'Uomo Nero (invisibile, solo la luce lo svela) li afferra. **BOT DA CREARE / CALIBRARE**. Vedi sotto |
| 🥊 Fight Club | scommessa, cursore, tifo a raffica | Duelli 1 contro 1 di tempismo: il pubblico scommette su chi vince e tappa a raffica per rendergli il duello più facile. **BOT DA CREARE / CALIBRARE**. Vedi sotto |
| 🐐 Il Capro Espiatorio | griglia di facce (tocca per votare) | 20 secondi di voto pubblico: chi è più votato si prende il peso da una tonnellata in testa. Negli ultimi 5 secondi la nebbia nasconde i voti sulla TV. **BOT DA CREARE / CALIBRARE**. Vedi sotto |
| 🏀 Canestro Pazzo | lancio col dito | Tutti tirano dal basso al centro col pallone del proprio colore: inclinazione dello swipe = direzione, velocità = distanza. Canestri con le ali che volano: prima uno, poi tre, poi quello d'oro. Vedi sotto |
| 📖 Il Librone | joystick | Siete su un libro gigante: la pagina cade e si salva solo chi sta dove c'è un buco. 2 vite. Vedi sotto |
| 🖌️ Vernice Fresca | joystick + SPLAT 💥 | Dipingi il pavimento del tuo colore, anche sopra agli altri. Vince chi ne ha di più dopo 45 secondi. Vedi sotto |
| 🍽️ Cameriere Acrobata | dito in equilibrio | Il dito è la mano che regge un'asta con una pila di piatti che cresce. Conta la pila più alta. Vedi sotto |
| 🐄 Mungi Mungi | due pollici in giù | Tira le mammelle una volta a sinistra e una a destra, ma fermati quando la mucca si gira. Vedi sotto |
| 🌀 Spazzatutto | joystick + SALTA 🦘 | Arena circolare sull'acqua con due bracci rotanti contrapposti: salta il rosso (basso), passa sotto il blu (alto, dopo 10 s) e scappa dagli incroci a forbice |
| 🚒 Pompieri al Volo | due pollici = telo elastico | I due pollici sono i capi di un telo dei pompieri: rimbalza chi salta dal palazzo in fiamme dentro ambulanza o autopompa, e alza un pollice per far passare le bombe. Vedi sotto |
| 🎈 Palloncino al Limite | pompa a stantuffo + ANNODA 🪢 | Pompa e annoda prima del botto: più è grosso più vale, se scoppia non vale niente. Vedi sotto |
| 👻 Raggi X | lente a raggi X + CATTURA! ⚡ | Doppio schermo nella villa infestata: guarda sulla TV quali mobili tremano, controllali con lo Scanner privato sul telefono ed evita i Poltergeist trappola! Vedi sotto |
| 💰 Bottino Pesante | joystick + SPALLATA 💥 | Raccogli tesori dalla fontana centrale, sopporta il peso della pila sulla testa, deposita nelle botole-cassaforte aperte a rotazione e placa gli altri per rubare metà bottino |
| 🐝 Alveare Cadente | joystick + BALZO 🚀 | Arena 2.5D di esagoni di miele che si incrinano e crollano sotto i piedi: salta oltre i buchi generando un'onda d'urto. **Una sola difficoltà CPU**. Vedi sotto |
| 🏺 Scavo Faraonico | piccona e spazzola | Tocca per spaccare la roccia e strofina col dito per spazzolare la sabbia: estrai i reperti d'oro evitando la dinamite! **Una sola difficoltà CPU**. Vedi sotto |
| 🥁 Maestro del Ritmo | quattro tamburi a tempo | Ascolta la sequenza musicale del Maestro sulla TV e ripetila a tempo sui 4 pad `2×2` del telefono! 5 round con Gran Finale ×1,5. **Una sola difficoltà CPU**. Vedi sotto |
| 🏎️ Tutto di Traverso | due pedali ⬅️ ➡️ | Gara di kart vista dall'alto, 3 giri: un pollice curva, tutti e due insieme in curva fanno derapare e caricano il Mini-Turbo. **BOT CPU: una sola difficoltà**. Vedi sotto |
| ☄️ Rimbalzo Rovente | joystick + TIRA ☄️ / PARATA 🛡️ | Pinball-dodgeball in un'arena ottagonale: scaglia le sfere cometa di sponda o para al volo i tiri altrui e rispediscili a velocità turbo. Vedi sotto |
| 🧱 Che Sagoma! | marionetta: trascini mani e piedi | Sei una marionetta: mettiti nella posa del buco che si avvicina sulla TV, altrimenti… SPLAT! Dieci muri, l'ultimo d'oro vale doppio. **BOT CPU: una sola difficoltà**. Vedi sotto |
| 🐑 Lazo al Volo | joystick + TIRA! 🪢 | La tua corsa è la tua corda: gira attorno alle pecore (e agli amici!) per chiudere il cappio evitando il caprone nero; ultimi 15 s transumanza ×2. **Una sola difficoltà CPU**. Vedi sotto |
| ⛈️ Piove sul Bagnato | joystick + SCAMBIA 🔄 | Patata bollente fisica in arena: la nuvola nera insegue la sua preda, le piove addosso e la fulmina; premi SCAMBIA! per passarla a chi stai mirando. **Una sola difficoltà CPU**. Vedi sotto |
| 🪚 Tira e Molla | sega a due (trascina avanti e indietro) | Cooperativo a coppie: ai due capi dello stesso segone si taglia solo muovendosi insieme, un compagno diverso a ogni manche. **Una sola difficoltà CPU**. Vedi sotto |
| 🔨 Chi Offre di Più? | paletta da asta | Asta al rialzo in 6 lotti con dobloni contati, indizi privati e bluff: appoggia il pollice, alza il telefono e molla quando il prezzo sale troppo! **Una sola difficoltà CPU**. Vedi sotto |

### 🐙 Il Polpo (uno contro tutti)

- **Chi fa il Polpo**: nel torneo chi è più indietro in classifica; in scelta libera chi l'ha fatto meno volte nella serata. Sulla scheda iniziale c'è **🔄 Cambia Polpo** per decidere voi. Da 10 giocatori in su ci sono **2 Polpi** e **3 corsie**.
- **Pesci** (solo joystick a 8 direzioni): nuotano verso destra per arrivare al traguardo entro **45 secondi**. Sopra ogni pesce ci sono le **bolle** 🫧 (3 con 3–4 giocatori, 2 da 5 in su): ogni colpo ne ruba una, senza bolle sei **catturato**.
- **Coralli** 🪸: toccarne uno vale +1 punto sicuro, ma ti ferma **1 secondo**.
- **Polpo**: guarda la TV, trascina il dito sulla mappa del telefono per muovere il **mirino** e preme **🐙 TENTACOLO**. Il colpo ha un preavviso visibile sulla TV di **0,72 s** (così i pesci possono schivare) e una ricarica fissa di **2,4 s**; blocca per **1,5 s** e ruba una bolla a tutti i pesci nel cerchio.
- **Punti**: pesce +1 se arriva, +1 per corallo, +2 a tutti se arrivano tutti (**Fuga perfetta**). Il Polpo vale la parte di pesci fermati, +2 se non arriva nessuno (**Schiacciamento**), −1 se arrivano tutti: nel torneo prende circa un punto per ogni pesce fermato.
- Se il telefono di qualcuno si spegne, una CPU gioca al suo posto finché non rientra (🤖 sul suo nome).

### 💣 Detonazione (passa la bomba)

- Sulla TV ci sono le bombe al centro, con un **timer che accelera** (il numero scende sempre più in fretta), e tutti i giocatori in cerchio. Un cavo collega ogni bomba a chi ce l'ha in mano.
- **Chi ha la bomba** vede sul telefono **4 gesti** in fila: swipe (su, giù, sinistra, destra), doppio tap, tieni premuto, pizzica (due dita che si avvicinano). Telefono in una mano, gesti con l'altra. Se li fai tutti giusti la bomba vola da un avversario a caso; se sbagli un gesto si ricomincia da capo.
- **Niente attese tattiche**: hai **3 secondi** per iniziare (fare il primo gesto giusto), poi dal primo gesto giusto compare sul telefono la barra **"Non fermarti!"** (e una barretta discreta sotto il personaggio sulla TV): ogni gesto giusto successivo deve arrivare entro **2 secondi** dal precedente. Un errore fa ricominciare la sequenza **senza azzerare il tempo**; se scadono i 3 s iniziali o i 2 s tra un gesto e l'altro, la bomba esplode subito in mano (−1 vita). La regola vale per tutti, bot compresi (tranne chi ha il telefono scollegato ed è guidato dal bot sostitutivo).
- Il bersaglio si decide appena arriva la bomba: sulla TV una **freccia** va da chi ha la bomba a chi la riceverà e si riempie a ogni gesto giusto. Chi è nel mirino lo vede anche sul suo telefono.
- **Gli altri** hanno lo schermo rosso d'attesa (più acceso quando il timer è basso).
- Quando il timer arriva a zero, chi ha la bomba perde una vita; dopo 2,5 secondi arriva una bomba nuova. Vince l'ultimo che resta in piedi.

  | Giocatori | Vite | Bombe insieme |
  |---|---|---|
  | 3 | 3 | 1 |
  | 4–5 | 2 | 1 |
  | 6 | 1 | 1 |
  | 7–11 | 1 | 2 |
  | 12–16 | 1 | 3 |

  Le bombe calano man mano che i giocatori escono (da 11 in gioco si passa a 2, da 6 a 1). Una partita dura circa 1,5–2,5 minuti.
- Se il telefono di qualcuno si spegne, una CPU gioca al suo posto finché non rientra (🤖 sul suo nome).

### 🤞 Mani Incrociate (Twister per pollici)

- **Telefono in verticale, tenuto con due mani: si gioca solo con i pollici.** Sul telefono scorrono verso il basso due binari: il pollice sinistro sta sul **rosso**, il destro sul **blu**, e non si staccano mai.
- Prima del via si appoggiano i pollici sui due cerchi (SINISTRO e DESTRO): al via si parte subito.
- I binari fanno delle figure, e il nome di ognuna scorre sul telefono prima che arrivi: 🦋 specchio, ↔ allarga, →← stringi, 〰 onda (tutti e due dalla stessa parte), ⚡ zig-zag (uno solo), ✖ incrocio (il pollice sinistro va a destra e viceversa), 🤞 super incrocio (incrociati e larghi), 🌀 caos (ognuno a un ritmo diverso). Il percorso diventa più stretto e più veloce verso la fine e l'ultima figura, sempre cattiva, finisce proprio sul traguardo.
- **Trucco per gli incroci**: alza un pollice e abbassa l'altro, così passano uno sopra l'altro senza toccarsi.
- **Errore** (pollice staccato o fuori dal binario): lo schermo lampeggia di rosso, si resta fermi 1,5 secondi, poi i binari tornano nella posizione comoda e si riparte rimettendo i pollici sui cerchi (se sono già lì si riparte da soli).
- **Serie**: più si resiste senza errori più si corre, fino a ×1,5 dopo 12,5 secondi puliti (🔥 sul telefono e sulla TV). Un errore la azzera.
- **Sulla TV** è una corsa a ostacoli: gli ostacoli nelle corsie sono le figure del percorso (tutti hanno lo stesso), gli avatar le saltano e chi sbaglia inciampa e resta lungo disteso. A destra di ogni corsia ci sono gli errori.
- Vince chi arriva primo; dopo il primo arrivo restano 15 secondi, poi conta la strada fatta. Una gara dura circa 1 minuto e 10 (un giocatore perfetto ci mette 48 secondi).

### 🎭 Trova l'Intruso (nascondino tra la folla)

- **Sulla TV** c'è una piazza in festa (fontana, mercato, giostra, vicolo cieco, palco) piena di **passanti tutti uguali**: mantello grigio e maschera bianca. **I giocatori sono identici ai passanti**: stesso aspetto, stessa velocità, nessun nome. Nemmeno il tuo personaggio è segnato.
- **Sul telefono** c'è una mini-mappa privata dove ci sei **solo tu** (pallino verde "TU"), più monete e acqua alta: si guarda il telefono, ci si ritrova sulla TV e si cammina **come un passante**. Tienilo nascosto: chi sbircia ti trova!
- **Comandi**: joystick a 8 direzioni (come un D-pad: i passanti si muovono nelle stesse 8 direzioni e alla stessa velocità, quindi si possono imitare alla perfezione) e **PUGNO 👊**, che colpisce chi ti sta accanto (preferendo chi hai davanti). Senza nessuno vicino non succede niente.
  - Colpisci un **giocatore**: è fuori, +3. Il pugno però si vede: chi guardava sa dov'eri.
  - Colpisci un **passante**: −1, resti **fermo e rosso per 2 secondi** e in alto compare "*Nome* ha colpito un passante!". Tutti sanno chi sei e dove sei.
- **I passanti** passeggiano, girano intorno alla fontana (nei due versi), fanno la coda alla giostra (tutti nello stesso verso), si fermano ai banchi del mercato, entrano nel vicolo e tornano indietro, guardano il palco. Non si fermano mai più di 2,6 secondi e non attaccano mai: se li urti si spostano e basta. Dopo un pugno lì vicino a volte scappano per un attimo.
- **Mai fermi più di 3 secondi** (vale dopo i primi 5 secondi del round): i passanti vicini si incuriosiscono e ti girano intorno guardandoti, con un "?" sopra la testa. Chi è attento lo nota subito.
- **Monete 🪙**: compaiono ogni tanto e restano 5 secondi; le raccolgono solo i giocatori (i passanti ci passano sopra). +1, ma la moneta che sparisce sotto i tuoi piedi ti tradisce.
- **Acqua alta 🌊**: a 55 secondi compare il cerchio sicuro (tratteggiato); da 60 secondi l'acqua sale tre volte (a 60, 70 e 80 s) fino a un cerchio grande un quarto della piazza. Chi resta nell'acqua per 3 secondi viene portato via. Molti passanti curiosi vanno a vedere l'acqua e ci restano: la folla si dirada e alla fine si resta in pochi (resa dei conti).
- **In alto a destra** compaiono solo gli eliminati e gli errori, **mai chi ha colpito**. Chi viene eliminato vede sul telefono chi l'ha steso.
- **Fine del round** (90 secondi, oppure quando resta un solo giocatore): giù le maschere, la TV mostra chi era chi e la tabella dei punti del round. Nel **torneo** si giocano **2 round** (circa 3 minuti e mezzo in tutto), in **scelta libera** **3 round** (circa 5 minuti); vince chi fa più punti sommando i round. Il gioco lo sa da `ctx.modo` (`'torneo'` o `'libera'`) e i round sono `roundPer(modo)` in `regole.js`.

  | Azione | Punti |
  |---|---|
  | ogni 10 secondi in vita | +1 |
  | moneta | +1 |
  | eliminare un giocatore | +3 |
  | vivo allo scadere del tempo | +2 |
  | ultimo rimasto | +5 |
  | tra gli ultimi 3 in vita (da 6 giocatori in su) | +2 |
  | pugno a un passante | −1 |

  | Giocatori | Passanti | Monete |
  |---|---|---|
  | 3–6 | 40 | 2 ogni 8 s |
  | 7–11 | 60 | 3 ogni 8 s |
  | 12–16 | 80 | 4 ogni 6 s |

- Le CPU giocano pulito: vedono solo la TV, si accorgono dei pugni e delle monete prese (più facilmente se sono vicini), notano chi sta fermo troppo, chi si muove a scatti o chi gli viene dritto addosso, e nella folla possono perdere di vista o scambiare chi stavano seguendo (così a volte colpiscono un passante). Il 🐣 Facile si fa notare (pause lunghe, scatti, pugni a caso), il 🔥 Difficile si mimetizza alla perfezione e colpisce solo quando è abbastanza sicuro. Se il telefono di qualcuno si spegne, una CPU cammina al suo posto finché non rientra.

### 🔦 L'Uomo Nero (uno contro tutti al buio)

> ⚠️ **BOT DA CREARE / CALIBRARE** — le CPU di questo gioco sono un cervello unico e semplice, fatto solo per poterlo giocare anche in pochi. **Le tre potenze (🐣 🙂 🔥) per ora giocano tutte uguali.** Da rifare con il banco di prova come negli altri giochi.

- **La TV mostra solo quello che vedono i sopravvissuti.** Il labirinto è al buio: si vedono i coni di luce delle torce sempre accese (che svelano muri e batterie), l'uscita e il **ricordo** dei muri già illuminati (appena visibile, così la mappa si disegna man mano).
- **L'Uomo Nero è invisibile**: sulla TV appare solo quando una torcia lo colpisce (il cono diventa **bianco** e la sagoma resta 1 secondo). Da 10 giocatori in su girano anche alcuni **Echi**: sagome uguali ma innocue, che si dissolvono al contatto. Il battito sul telefono lo dà solo l'Uomo Nero vero.
- **Chi fa l'Uomo Nero**: nel torneo chi è più indietro in classifica, in scelta libera chi l'ha fatto meno volte nella serata. Sulla scheda iniziale c'è **🔄 Cambia Uomo Nero**.
- **Sopravvissuti** (telefono: mappa privata + **solo joystick**):
  - **Joystick**: muoviti nei corridoi; la torcia è sempre accesa e guarda verso dove cammini (da fermo resta dov'era).
  - **🔋 Batterie**: basta starci sopra **2 secondi** per caricarla. Brillano piano anche al buio, così si sa dove andare.
  - **🚪 Uscita**: la porta sul lato destro, si apre quando **tutte** le batterie sono cariche.
  - **💓 Battito**: se l'Uomo Nero è entro 3 caselle il telefono vibra e il bordo pulsa di rosso, più veloce quando è più vicino. Non dice dove.
  - La mappa del telefono mostra i muri già illuminati da qualcuno e quelli che hai toccato passando, le batterie e l'uscita.
- **Uomo Nero** (telefono: sonar + joystick + **✊ AFFERRA**). Va **1,05 volte** più veloce dei sopravvissuti (2,95 contro 2,8 caselle/s). Sul telefono vede i **muri entro 2,5 caselle** (con il ricordo di quelli già visti) e tutti i sopravvissuti in gioco con i loro coni di torcia.
  - **✊ AFFERRA**: presa a corto raggio davanti a te (1,35 caselle, senza muri in mezzo). Se colpisci togli 1 vita (3 s di rallentamento al 35% e la vittima ha 3 s di immunità); se manchi, **AFFERRA** si ricarica in **3 secondi**.
- **Fine**: quando tutti sono scappati o presi, oppure allo scadere del tempo (chi resta dentro conta come fermato). Alla fine si accende la luce e si vede tutto.

  | Giocatori | Labirinto | Batterie | Echi | Tempo | Vite |
  |---|---|---|---|---|---|
  | 3 | 19×11 | 3 | 0 | 90 s | 3 |
  | 4–6 | 19×11 | 4–6 | 0 | 90 s | 2 |
  | 7–10 | 25×14 | 6–7 | 0–1 | 120 s | 1 |
  | 11–16 | 31×17 | 8–10 | 2–5 | 150 s | 1 |

- **Punti**: sopravvissuto +4 se scappa, +1 per ogni batteria caricata. Uomo Nero: 5 × la parte di sopravvissuti fermati (presi o rimasti dentro), +2 se non scappa nessuno (**Notte eterna**). Così sta sopra chi ha preso e sotto chi è scappato.
- Se il telefono di qualcuno si spegne, una CPU gioca al suo posto finché non rientra.

### 🥊 Fight Club (scommesse e duelli)

> ⚠️ **BOT DA CREARE / CALIBRARE** — le CPU di questo gioco sono un cervello unico e semplice, fatto solo per poterlo giocare anche in pochi. **Le tre potenze (🐣 🙂 🔥) per ora giocano tutte uguali.** Da rifare con il banco di prova come negli altri giochi.

- **L'arena (TV)**: a ogni duello due giocatori sono i **Gladiatori**: compaiono giganti ai lati, ognuno con la sua barra del **TIFO** 🔥. Al centro c'è il duello (bersagli, tavolo del braccio di ferro o tronchi) e sotto i due cursori, così tutti vedono quello che succede sui telefoni dei gladiatori. Le teste del pubblico si mettono sotto il gladiatore su cui hanno puntato; in fondo c'è la classifica della partita.
- **Chi combatte**: tutti scendono nell'arena lo stesso numero di volte, le coppie cambiano il più possibile e nessuno combatte tre duelli di fila.
- **1. Scommessa (4 s)**: tutti gli altri (il **Pubblico**) toccano sul telefono il gladiatore su cui puntano (si può cambiare fino allo scadere). I due gladiatori vedono solo **PREPARATI!**, contro chi combattono e la regola del duello.
- **2. Duello e tifo (6–8 s)**:
  - **Gladiatori**: sul telefono un cursore va avanti e indietro su una barra; si tocca ovunque sullo schermo.
  - **Pubblico**: un pulsante gigante **FAI IL TIFO PER …!** da tempestare di tocchi. Chi non ha puntato può fare il tifo per chi vuole (ma non vince punti).
  - **Il tifo** riempie la barra del suo gladiatore e conta il **ritmo** degli ultimi istanti: se smetti di toccare, la barra scende. È piena quando il pubblico è diviso a metà e tutti toccano circa 6 volte al secondo (con un solo spettatore basta lui). Si contano al massimo 14 tocchi al secondo a testa.

  | Duello | Durata | Il gladiatore | Il tifo |
  |---|---|---|---|
  | 🎯 Colpo Secco | 6 s | un colpo solo: vince chi ferma il mirino più vicino al centro (chi non spara perde) | il mirino rallenta (fino al 40%) |
  | 💪 Braccio di Ferro | 8 s | ogni tocco nel verde spinge il braccio; fuori dal verde si resta bloccati 0,6 s; il verde si sposta a ogni colpo. Vince chi schiaccia la mano dell'altro sul tavolo, o chi è in vantaggio allo scadere | il verde si allarga (fino al 35%) e i colpi sono più forti (+10%) |
  | 🪓 Taglio della Legna | 8 s | ogni tocco nel verde è un colpo d'ascia, più profondo se è al centro del verde. Vince chi spacca per primo il tronco, o chi è più avanti allo scadere | come nel Braccio di Ferro |

  I tre duelli si danno il cambio in ordine. I due gladiatori hanno lo stesso cursore e le stesse zone verdi: è una sfida alla pari, cambia solo il tifo.
- **3. Punti**:

  | Chi | Punti |
  |---|---|
  | Gladiatore che vince | +4 |
  | Gladiatore sconfitto | −1 |
  | **Miracolo**: chi vince aveva ricevuto meno tifo (meno tocchi) dell'avversario | +2 in più |
  | Pubblico che ha puntato sul vincitore | +2 |
  | … se sul vincitore avevano puntato meno persone che sull'altro (**quota alta**) | +3 invece di +2 |
  | Pubblico che ha puntato sul perdente, o non ha puntato | 0 |
  | Pareggio (nessuno spara, o parità perfetta: rarissimo) | 0 a tutti |

  Vince chi ha più punti alla fine (a pari punti si è pari merito).
- **Quanti duelli**: circa 8, scelti in modo che tutti combattano lo stesso numero di volte: 9 duelli in 3 (6 a testa), 8 in 4 (4 a testa), 10 in 5, 9 in 6, 6 in 12, 8 in 16 (1 a testa). Solo con 13 e 15 giocatori qualcuno combatte una volta in più. Ogni duello dura circa 15 secondi: una partita dura da 1,5 a 2,5 minuti.
- **Cose cambiate rispetto all'idea iniziale** (per renderlo più divertente):
  - **4 secondi per scommettere** invece di 3: servono per leggere i nomi e scegliere. Si può cambiare idea fino allo scadere e sulla TV si vede chi punta su chi (sfottò garantiti).
  - **Tre duelli diversi** con lo stesso comando (fermare il cursore): niente da imparare di nuovo, ma non è sempre uguale.
  - Nel **Braccio di Ferro** e nella **Legna** il tifo non rallenta il cursore (lì un cursore lento farebbe solo perdere tempo): allarga il verde e rende i colpi più forti.
  - **Quota alta**: chi punta sul gladiatore meno scelto rischia di più (ha anche meno tifo dalla sua), quindi se vince prende +3.
  - **Numero di duelli variabile** (circa 8): con 8 fissi, in 3, 5 o 6 giocatori qualcuno avrebbe combattuto più degli altri.
  - **Il tifo pesa, ma non decide da solo**: in una prova bot contro bot (stessa bravura) chi ha più tifo vince 6 volte su 10, fino a 3 su 4 in 3 giocatori. Con il tifo più forte, in 3 giocatori l'unico spettatore avrebbe deciso il duello quasi sempre e il Miracolo non sarebbe mai capitato.
  - **Pareggio**: niente punti a nessuno.
- Se il telefono di un gladiatore si spegne, una CPU combatte al suo posto finché non rientra; chi è nel pubblico e si scollega semplicemente non punta.

### 🐐 Il Capro Espiatorio (voto pubblico)

> ⚠️ **BOT DA CREARE / CALIBRARE** — c'è un solo bot minimale (vota a caso, spesso il più votato in TV, ogni tanto cambia idea), uguale per tutte le potenze: serve solo per poter provare il gioco in pochi.

- Un solo round da **20 secondi**. Sul telefono c'è la griglia con le facce di tutti gli altri: tocca per votare, puoi cambiare voto quante volte vuoi.
- Sulla TV gli avatar sono in cerchio, ognuno con un peso da 1 tonnellata appeso a una corda: a ogni voto la corda si sfilaccia e sotto al peso compaiono i pallini colorati (con l'iniziale) di chi lo sta votando.
- **Nebbia**: a 5 secondi dalla fine la TV smette di aggiornarsi, ma sui telefoni si può ancora cambiare voto.
- **Punti**: il Capro (il più votato; se sono pari, tutti i parimerito) **-3**; chi ha il voto sul Capro allo scadere **+1** (Branco); chi finisce con zero voti **+2** (Fantasma).

### 🏀 Canestro Pazzo (lancio col dito)

- **Tutti tirano insieme per 70 secondi**, e **tutti dallo stesso punto, in basso al centro dello schermo** (i giocatori stanno a guardare ai due lati). Ognuno ha il pallone del **proprio colore** (sia sul telefono sia sulla TV).
- Si lancia col dito: l'**inclinazione** dello swipe è la direzione in cui il pallone va sullo schermo, la **velocità** del dito è quanto lontano arriva. Conta solo l'ultimo tratto del gesto (0,09 s): se il dito si ferma prima di staccarsi, il pallone non parte.
- Il pallone fa una **parabola**: sale sopra il punto mirato e ci arriva **scendendo**, circa un secondo dopo il lancio. Si segna solo in discesa, quando attraversa il ferro dall'alto (in salita ci passa davanti e non conta); un tiro un po' troppo forte che ricade nel canestro vale. Un filo lungo entra di tabellone, un filo corto prende il ferro.
- I canestri hanno le **ali** e volano fin dall'inizio: bisogna mirare dove saranno.
- Dopo ogni tiro il telefono dice cosa correggere (corto, lungo, a destra, a sinistra) e la barra FORZA mostra quanto era forte.

  | Quando | Canestri | Punti |
  |---|---|---|
  | 0–20 s | uno al centro | 2 |
  | 20–43 s | tre | 2 al centro, 3 ai lati |
  | 43–70 s | tre; a turno (ogni 6 s) uno è d'oro | quello d'oro 5 |

- Volano sempre un po' più veloci col passare del tempo. Dal terzo canestro di fila **+1** 🔥. Negli **ultimi 10 secondi** vale tutto doppio. I palloni già in volo allo scadere contano.
- L'inclinazione vera del telefono non si usa: i sensori di movimento funzionano solo in HTTPS (vedi "Cose da sapere").

### 📖 Il Librone (corri nel buco)

- La pagina si alza in fondo al libro, resta dritta un attimo e poi cade verso chi guarda: quello che è **in alto** sulla pagina finisce **più vicino**. Mentre cade, l'ombra a terra fa vedere dove finiranno i buchi.
- Chi non è in un buco viene schiacciato e perde una delle **2 vite**. Finite le vite è fuori.
- Al massimo **14 pagine** (circa 45 secondi): da 4 buchi grandi a 1 piccolo, sempre più in fretta. Nella calca ci si spinge un po'.
- Classifica: prima chi è rimasto in piedi (con più vite), poi chi è uscito più tardi.

### 🖌️ Vernice Fresca (conquista il pavimento)

- Si dipinge camminando, anche sopra ai colori degli altri. **💥 SPLAT** fa una macchia grande e fa scivolare chi è lì vicino per 0,9 secondi; si ricarica in 5 secondi. I **secchi** 🪣 fanno una macchia enorme a chi li tocca per primo.
- In alto c'è la barra con le fette di pavimento di ognuno. Negli **ultimi 10 secondi sparisce**: si scopre chi ha vinto solo alla fine.

### 🍽️ Cameriere Acrobata (equilibrio)

- Si appoggia il dito ovunque sul telefono e lo si sposta a destra e a sinistra: la mano segue il dito. Se l'asta pende troppo cade tutto.
- **Un piatto in più ogni 2 secondi**, e con più piatti l'asta scappa più in fretta. Le **raffiche di vento** 💨 sono uguali per tutti e annunciate 1,1 secondi prima.
- Se cade tutto si ricomincia da zero dopo 1,4 secondi. Dopo 50 secondi vince la **pila più alta** mai fatta; a parità, chi ha messo su più piatti in tutto.
- La fisica gira sul telefono, così il dito risponde subito; con lo schermo in pausa si ferma anche lei.

### 🐄 Mungi Mungi (un, due, tre… mucca!)

- Ogni tirata verso il basso vale 0,1 litri, ma bisogna **alternare** sinistra e destra.
- Le mucche fanno tutte la stessa cosa: mangiano, **drizzano le orecchie** (0,5–1,1 s; ogni tanto è una finta) e poi **si girano**. Lo dice solo la TV, non il telefono.
- Chi munge con la mucca girata (dopo 0,45 secondi di tolleranza) si prende un **calcio**: −1,5 litri e fermo per 1,6 secondi. Dura 45 secondi.

### 🌀 Spazzatutto (arena a bracci rotanti)

- Tutti i giocatori (3–16) partono su una grande piattaforma circolare sospesa sull'acqua. Sul telefono si gioca guardando la TV: **joystick** a sinistra e pulsante **🦘 SALTA!** a destra.
- **🔴 Braccio Rosso (basso)**: gira fin dal via e spazza i piedi — si supera saltando al momento giusto.
- **🔵 Braccio Blu (alto)**: entra in azione dopo **10 secondi** girando nel verso opposto — chi resta a terra ci passa sotto indenne, chi salta viene centrato in aria!
- **La forbice**: quando i due bracci si incrociano non ci si salva né saltando né restando a terra; bisogna prevedere il punto d'incrocio sulla TV e spostarsi col joystick in una zona libera.
- **Escalation fino a 75 secondi**: da **35 s** il motore centrale fa scintille gialle per **1,1 s** e lancia uno **Scatto Turbo** di **1,8 s** (1,45×); da **45 s** a **70 s** la pedana si restringe fino al **62%** del raggio iniziale.
- Un colpo non elimina sul colpo al centro (imprime spinta tangenziale + radiale, stordimento di 0,45 s e immunità di 0,55 s), ma vicino al bordo — o nella carambola di un amico sbalzato — finisci in acqua (**SPLASH!**). Vince l'ultimo rimasto asciutto (o a pari merito tutti i sopravvissuti allo scadere).

### 🚒 Pompieri al Volo (il telo a due pollici)

- **Il controller**: si tiene il telefono a due mani, un pollice a sinistra e uno a destra: tra le due dita si tende il telo. Spostando i pollici si sposta il telo, inclinandoli (`\` manda a destra, `/` a sinistra) si decide dove vola chi rimbalza, avvicinandoli il telo diventa più stretto e un filo più energico. **Alzando un pollice il telo si apre** e tutto passa.
- **Chi salta**: 🐱 gattino **1 punto**, 🧑‍🚒 inquilino in pigiama **2**, 💎 forziere **3** (cade più in fretta e vuole un'inclinazione più decisa). Si salva mandandoli nell'🚑 a sinistra o nell'🚒 a destra; ogni oggetto regge al massimo 3 rimbalzi.
- **💣 Bombe** (circa un lancio su cinque, lampeggiano di rosso): se rimbalzano sul telo teso **-2 punti** (mai sotto zero) e telo bruciato per **1,5 s**. Non arrivano mai insieme a qualcuno da salvare.
- **Bonus**: ogni 9 secondi una delle due parti si accende col **×2**. Da **4 salvataggi di fila** (senza buoni a terra né bombe) ogni salvataggio vale **+1 🔥**.
- Dura **55 secondi**; i lanci sono gli stessi per tutti (stesso seme). A parità di punti vince chi ha salvato più persone e forzieri.
- Le **CPU** sono tarate solo tra loro (Facile < Normale < Difficile), non ancora confrontate con persone vere.

### 🎈 Palloncino al Limite (rischia o metti in salvo)

- **55 secondi** per incassare più punti possibile. Sul telefono c'è la **pompa a stantuffo**: tira su la maniglia a T e spingila giù. Conta solo la corsa verso il basso: pompate intere per gonfiare in fretta, spintarelle di pochi millimetri quando il palloncino è al limite.
- **🪢 ANNODA!** (sotto la pompa, ben staccato) mette in cassa il palloncino, che vola in cima alla tua casella. Il valore cresce molto più dell'aria: un quarto di palloncino vale circa 26 punti, metà 75, tre quarti 147, quasi pieno 221. Sotto le 10 unità d'aria non si annoda.
- **💥 Scoppio**: quel palloncino vale 0 e resti stordito **2,2 secondi**.
- **Spiare conviene**: ogni palloncino ha un punto di scoppio segreto, ma **il #1, il #2, il #3… sono gli stessi per tutti**. Se al tuo vicino il #2 scoppia a 130 punti, sai dove scoppia il tuo #2.
- **I segnali sulla TV** (sul telefono non ci sono): gomma opaca e avatar sorridente; poi **lucida** e ondeggiante; infine **semitrasparente**, che **trema**, scricchiola e fa sudare l'avatar: può scoppiare da un momento all'altro.
- Allo scadere **contano solo i palloncini annodati**: negli ultimi 5 secondi la TV lo ricorda. A pari punti vince chi ha annodato il palloncino più grosso.

### 👻 Raggi X (doppio schermo TV + scanner privato)

- **Sulla TV** c'è il salone in penombra di una villa infestata con 12 arredi (libreria, orologio a pendolo, quadro, armatura, pianoforte, lampadario, tavolo, divano, baule, poltrona, tavolino, armadio). I fantasmi sono **invisibili**, ma fanno tremare e sbuffare polvere dai mobili vicini — **allo stesso identico modo** sia che siano buoni, sia che siano trappole! Le lenti degli altri giocatori non si vedono mai sulla TV.
- **Sul telefono** hai una piantina fissa del salone (`16:9`, niente tremolii: devi alzare gli occhi alla TV!) con una **Lente Circolare a Raggi X** verde fluorescente che trascini col dito (e resta dove la lasci). Solo dentro la lente vedi cosa si nasconde davvero:
  - **👻 Fantasmino (`+1 pt`)**: azzurrino, fa le boccacce vicino a un mobile.
  - **👑 Re Fantasma d'Oro (`+3 pt`)**: scivola da un mobile all'altro lasciando lievi orme sulla TV!
  - **💣 Poltergeist Trappola (`−2 pt` e `2,0 s` di scanner in cortocircuito)**: fa tremare i mobili apposta per punire chi spara alla cieca (il punteggio non scende sotto `0`).
- **⚡ CATTURA!**: spara un raggio protonico dal tuo avatar sulla TV (ricarica **1,3 s**, anche a vuoto). Se due giocatori inquadrano lo stesso Re Fantasma, lo prende il primo che preme CATTURA!
- **60 secondi totali**: negli ultimi **15 secondi** scatta **🔔 MEZZANOTTE! ORDA ECTOPLASMICA!** con il doppio dei fantasmi, **2 Re Fantasma d'Oro** contemporaneamente e più trappole.

### 💰 Bottino Pesante (avidità, peso e furto in arena)

- Tutti i giocatori (3–16) corrono nel cortile del castello attorno alla **Fontana-Forziere Magica** che erutta **monete di bronzo** (`+1`, peso `1`), **lingotti d'oro** (`+3`, peso `2`) e **diamanti giganti** (`+5`, peso `3`).
- **Pila sulla testa e peso**: i tesori raccolti si impilano visibilmente sopra l'avatar (fino a **10 pezzi**) e **non sono ancora al sicuro**. Ogni unità di peso rallenta la corsa (da `100%` fino al `55%` col carico pieno). Da `8 pt` in spalla brilli d'oro così tutti vedono il "portavalori"!
- **Botole-Cassaforte a rotazione**: 4 botole equidistanti nei quadranti. Ogni **11 s** se ne apre **1** (fino a 7 giocatori) oppure **2 opposte** (8–16 giocatori), con `2,5 s` di preavviso prima del cambio. Toccarne una aperta mette al sicuro tutta la pila per sempre.
- **💥 SPALLATA!**: scatto di `0,26 s` (ricarica `1,6 s`). Se urti un avversario non immune, gli fai cadere a terra **metà del bottino** (priorità ai pezzi più preziosi, bloccati per la vittima `0,9 s`), lo stordisci `0,55 s` e gli dai `1,4 s` di immunità. Se vai a vuoto, **inciampi** per `0,65 s`!
- **Gran Finale (55 s totali)**: negli ultimi **12 s** scatta la **Febbre del Diamante** con pioggia di gemme e classifica segreta sulla TV. Contano solo i punti in cassaforte (a parità spareggia il valore ancora in mano).

### 🐝 Alveare Cadente (sopravvivenza su favo esagonale)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **Zero camping**: tutti i giocatori (3–16) partono in cerchio simmetrico su un grande favo 2.5D di esagoni di miele (`91` celle per 3–8 giocatori, `127` per 9–16). Dopo `1,5 s` di grazia iniziale, ogni esagono calpestato si incrina e precipita nel miele in **`1,4 s`**.
- **🚀 BALZO!**: tuffo in avanti ad arco (ricarica `1,7 s`) che permette di scavalcare fino a **2 esagoni mancanti** senza cadere e genera all'atterraggio un'onda d'urto che **incrina i 6 esagoni adiacenti, che cedono prima (`0,75 s`)**, spingendo leggermente via gli avversari vicini.
- **Escalation in 2 atti (`65 s` totali)**:
  - **0–40 s (Miele Vivo)**: gli esagoni caduti ricrescono dal miele dopo `2,5 s` (con `0,7 s` di bolle dorate di preavviso).
  - **40–65 s (Crollo Finale)**: gli esagoni precipitati **non ricrescono più**; da **`48 s`** l'anello esterno si sgretola progressivamente verso il centro (poi il secondo anello da `57 s`).
- Vince l'ultimo rimasto in piedi (o tutti i sopravvissuti a pari merito allo scadere); i caduti sono ordinati dal più resistente al primo caduto.

### 🏺 Scavo Faraonico (maschera tattile "Piccona e Spazzola")

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **Un solo dito, due gesti naturali** sulla lastra `16×12`: **colpetto secco (`⛏️ Piccone`)** per crepare una chiazza `3×3` di crosta di roccia dura trasformandola in sabbia; **strofinamento continuo (`🖌️ Spazzola`)** per spazzare via la sabbia dorata (sulla roccia dura scivola senza romperla).
- **Rischio/velocità**: estrai i reperti sepolti (**🏺 Anfora +2**, **👑 Maschera +3**, **🪲 Scarabeo Reale +5**, all'`80%` di scoperta) per passare subito alla lastra successiva (`#1, #2, #3…`, identica per tutti). Se scopri il rosso di una **🧨 Dinamite**, fermati subito lì: a `5` celle scoperte (o con una picconata diretta senza roccia sopra) esplode (**−2 pt** e `1,5 s` di stordimento). Se liberi tutti i reperti senza esplosioni: **`+1 pt` bonus *"Scavo Pulito!"***.
- **TV anti-sbirciata**: la TV mostra solo la mensola del museo con i reperti accumulati, l'esploratore e l'avanzamento della lastra corrente — mai la mappa nascosta di reperti e dinamiti. Negli ultimi **`12 s`** (`55 s` totali) scatta **`🌟 CAMERA DEL FARAONE!`** con uno Scarabeo Reale extra da `+5 pt` su ogni nuova lastra.

### 🥁 Maestro del Ritmo (Call & Response musicale)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **Quattro strumenti armoniosi e accessibili (`2×2`)** identici su TV e telefono (colore + emoji + forma + nota dell'accordo maggiore di Do): **🔴 `🥁` `▲` Tamburo** (`Do`), **🟡 `🎺` `●` Tromba** (`Mi`), **🟢 `🎹` `■` Synth** (`Sol`), **🔵 `🔔` `★` Campana** (`Do alto`).
- **5 round progressivi**: `3` note in quarti (`110 BPM`), `4` note (`114 BPM`), `4` note con `1` sincope (`116 BPM`), `5` note (`120 BPM`) e **`🌟 GRAN FINALE BIS!`** da `6` note (`124 BPM`, **punti `×1,5`**).
- **Zero latenza e anti-copia**: i tocchi vengono timbrati sul `pointerdown` con l'orologio sincronizzato `api.ora()` rispetto a `tZero`. Sulla TV durante l'esecuzione gli avatar battono a tempo con note bianche neutre `♪` senza mai mostrare il colore premuto; la barra-spartito riaccende la soluzione solo a battuta conclusa.
- **Punti**: *Perfetto* (`±95 ms`) = `+3`, *Buono* (`±220 ms`) = `+2`, *Quasi* (`±380 ms`) = `+1`, errore/mancata = `0`, tocco extra = `-1` (mai sotto `0` nel round). **Bonus `🔥 ASSOLO PERFETTO` (`+3` prima del moltiplicatore)** se tutte le note sono *Perfetto* o *Buono* senza tocchi extra. A parità di punti spareggia il numero totale di note *Perfetto*.

### 🏎️ Tutto di Traverso (kart, derapate e Mini-Turbo)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **Due pedali, occhi sulla TV**: il kart accelera da solo. Tutta la metà sinistra del telefono è `⬅️`, tutta la destra è `➡️` (va bene tenerlo in orizzontale o in verticale).
- **Derapata**: mentre curvi con un pollice, appoggia **anche l'altro**. Il kart si intraversa e gira più stretto. Dopo **0,50 s** arrivano le scintille **blu** 🔹, dopo **1,15 s** quelle **oro** 🔸. Alza un pollice e parte il **Mini-Turbo** (blu +34% per 0,95 s, oro +54% per 1,45 s). Se premi i due pedali andando dritto, invece, freni.
- L'oro chiede una curva a U intera (circa 190°): i tre tornanti della pista sono fatti apposta, ma bisogna entrarci larghi. Toccare il **cordolo** rallenta e fa perdere la carica.
- **In pista**: 4 pedane **⚡** (spinta di 0,85 s) e 4 macchie d'**olio 🛢️** all'esterno delle curve (testacoda di 0,7 s). Col Turbo Oro sull'olio si passa indenni e chi viene speronato vola via. Le posizioni cambiano a ogni gara.
- **Partenza equa**: ognuno deve percorrere esattamente 3 giri **dal proprio posto in griglia**, quindi partire dietro non è uno svantaggio di distanza (chi parte dietro taglia il traguardo un attimo prima della linea disegnata). I posti sono a sorte e nei primi 2 secondi i kart si attraversano.
- **🔥 Ultimo giro**: quando il primo lo comincia compaiono 2 **stelle ⭐** che danno subito il Super Turbo (tornano dopo 5 secondi).
- **Fine**: dal primo arrivo restano **12 secondi** (e comunque non si superano i 75). In classifica prima chi è arrivato, per tempo, poi gli altri per strada percorsa.

### ☄️ Rimbalzo Rovente (pinball-dodgeball)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- Tutti i giocatori (3–16) in un'**arena ottagonale** con 8 sponde elastiche e una torretta al centro, **60 secondi senza eliminazioni**. Telefono: **joystick** (muove e mira) e **un solo pulsante** che cambia da solo.
- **Raccolta**: passando su una sfera spenta a mani vuote la prendi (2 sfere fino a 5 giocatori, 3 fino a 10, poi 4). Con la sfera corri al 90% e hai **3,5 secondi** per tirarla: altrimenti **scotta** e ti scoppia nei guanti (−1). Negli ultimi 1,2 s lampeggia di rosso sulla TV.
- **☄️ TIRA**: la sfera prende il tuo colore, rimbalza sulle pareti e sulla torretta e si spegne al **terzo rimbalzo** sulle pareti (o dopo 2,6 s). Le tue sfere non ti colpiscono mai.
- **🛡️ PARATA** (a mani vuote): scudo per **0,28 secondi**, ricarica 0,95 s (dimezzata se va a segno). La sfera parata diventa tua e riparte a velocità turbo dove punta il joystick, o dritta a chi l'ha tirata se il joystick è fermo.
- **Punti**: colpo diretto **+2**, di sponda o dopo una parata **+3**, chi è colpito **−1** (mai sotto zero), resta stordito un attimo, poi per poco è immune e lampeggia. A parità vince chi ha fatto più colpi di sponda o in parata.
- **🌟 Maxi-Cometa d'Oro**: a **45 secondi** la spara la torretta; è più grossa e tutti i suoi colpi valgono **doppio** (+4, +6).
- Negli **ultimi 10 secondi** la TV nasconde la classifica.

### 🧱 Che Sagoma! (la marionetta e il buco nel muro)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **Telefono**: la tua marionetta a tutto schermo, con quattro maniglie (mani gialle, piedi azzurri). Si trascinano anche tutte insieme e **restano dove le lasci**, da un muro all'altro. Il dito non copre la maniglia: conta di quanto lo sposti. `↺` rimette la marionetta dritta.
- **Occhi sulla TV**: il buco e il nome della posa si vedono solo lì; il telefono non suggerisce niente. Nei riquadri in basso ci sono le marionette di tutti, dal vivo, ma il buco ci compare solo dopo l'impatto.
- **Dieci muri in circa 80 secondi**, nessuna eliminazione: normali 🧱, **fantasma** 👻 (dopo 2 secondi un sipario copre il buco), **a testa in giù** 🙃 (si capovolge tutto sulla TV, sul telefono no), **ballerino** 🔀 (a metà strada cambia forma: conta l'ultima), **lampo** ⚡ (4 secondi) e il **Muro d'Oro** 👑 finale, che cambia forma e vale doppio.
- **Punti** (si guarda quanto è lontano ogni arto da dove dovrebbe stare): **Perfetto** 12, altrimenti da 0 a 10 secondo la precisione; se un arto è proprio fuori è **SPLAT!** (0–3 punti). Dopo l'impatto le maniglie sul telefono diventano verdi, gialle o rosse: così vedi quale arto era fuori posto.
- Negli ultimi due muri la TV nasconde i punti 🤫. A parità di punti vince chi è stato in media più preciso.

### 🐑 Lazo al Volo (cattura per accerchiamento)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **La tua corsa è la tua corda**: tutti i giocatori (`3–16`) partono sullo stesso ovale su un prato `44×22`. Correndo si srotola il lazo dietro di te (lunghezza massima `18` u, minima `6` u per tirare); da fermo la corda resta dov'è. Quando superi la lunghezza minima compare l'anteprima del cappio con la linea tratteggiata verso la coda.
- **Cattura e rischio**: premendo **🪢 TIRA!** chiudi il cappio e acchiappi tutto quello che è dentro (regola *nonzero*, funziona anche se la corda si incrocia da sola). Più pecore in un colpo, più punti: `1, 3, 6, 10, 15…` (poi `+3` per ogni pecora extra), con **pecore d'oro `+3`**. Se dentro c'è il **caprone nero**, la corda si spezza (`CRAC!`, `0` punti e `1,1 s` di stordimento).
- **Lazo agli amici**: gli altri giocatori non immuni nel cappio restano legati per `0,9 s` (poi `4 s` di immunità), perdono fino a `2` punti (mai sotto `0`) e chi tira guadagna `max(1, punti persi)` (mai raddoppiato).
- **Transumanza (`60 s` totali)**: negli ultimi **`15 s`** il cielo e il prato virano al tramonto arancione, entrano più pecore dai 4 cancelli e i punti delle pecore raddoppiano (`×2`). Negli ultimi `10 s` i punteggi sulla TV sono nascosti (`🤫`). A parità di punti vince chi ha fatto la presa migliore.

### ⛈️ Piove sul Bagnato (patata bollente fisica in arena)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **La nuvola ce l'ha con te**: nella piazza (`44×22`, 3–16 giocatori) girano da `1` a `4` nuvole nere (`1` per 3 giocatori, `2` per 4–7, `3` per 8–11, `4` per 12–16). Ogni nuvola insegue sempre una preda accelerando progressivamente (`8,2 → 12,5 u/s`), bagna chiunque passi sotto (`2 L/s`) e ogni `5 s` scaglia un fulmine (`+4 L` e `0,7 s` di stordimento, con `0,9 s` di lampeggio di preavviso).
- **Rimonta automatica**: dopo ogni fulmine la nuvola punta il giocatore più asciutto non già inseguito (mai due volte di fila lo stesso). Chi passa "sotto il naso" a una nuvola lontana dalla sua preda se la prende.
- **🔄 SCAMBIA!**: ti scambi di posto con chi stai mirando (ricarica `5 s`, immunità `1,2 s`) e gli passi la tua nuvola (lui non può restituirla per `1 s`). Sul telefono lo sfondo diventa temporale con bordo giallo pulsante quando sei la preda.
- **Sole e Diluvio (`60 s` totali)**: il raggio di sole vagante asciuga `1,6 L/s` divisi tra chi c'è sotto. Negli ultimi `15 s` scatta il **Diluvio** (nuvole più larghe `×1,25`, pioggia `×1,4`, velocità `×1,1`); negli ultimi `10 s` i litri spariscono dalla TV (`🤫 Chi è il più asciutto?`). Vince chi resta **più asciutto** (meno litri).

### 🪚 Tira e Molla (cooperativo a coppie)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **A coppie ai due capi della stessa sega**: tre manche da `16 s` (circa `65 s` in tutto), ogni volta con un compagno diverso. Sul telefono si trascina il manico avanti e indietro; la lama taglia solo di quanto **si muovono tutti e due nello stesso verso**, quindi comanda il più lento.
- **La banda del paese** sulla TV batte il tempo (`⬅️ TIRA!` / `MOLLA! ➡️`), più svelta a ogni manche. È un consiglio: due che si intendono possono andare più veloci.
- **Fuori tempo la lama si piega**, e se si insiste **TWANG!**: incastrata per `0,9 s`. Il bordo del telefono (verde, giallo, rosso) dice come si sta andando.
- **Punti**: le fette della coppia contano per tutti e due; **l’ultima manche vale doppio**. La classifica si vede dopo le prime due manche, poi resta segreta fino ai risultati.
- **Il Compare 🤠**: in numero dispari chi resta senza compagno sega con lui (mai due volte la stessa persona). Subentra anche se un pollice resta fermo per `2,5 s` o il telefono si scollega: le fette di quel tempo contano solo per chi c’è.

### 🔨 Chi Offre di Più? (asta con indizi segreti e bluff)

> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.

- **6 lotti all'incanto** (`5` oggetti buffi + **🧰 La Cassa Misteriosa** finale da `0` a `45 ⭐`): ogni giocatore parte con **`40` dobloni 💰** per tutta la partita e si vendono circa `n / 3` pezzi uguali per lotto (`1` con 3 giocatori, `3` con 8, `5` con 16).
- **Informazioni segrete e bluff**: in ogni lotto ciascun telefono riceve **in privato** un indizio vero sul valore (`almeno`, `al massimo`, `tra`) e **una sola volta a partita** (mai sulla Cassa) la **🤫 soffiata esatta**. La TV non mostra mai gli indizi né il valore vero prima del colpo di martello.
- **Il telefono è la tua paletta**: appoggia il pollice e alza il telefono in aria davanti a tutti mentre il prezzo sale (`1 → 60` dobloni). Staccare il pollice per più di `0,25 s` ti fa ritirare (se resti senza soldi esci da solo **`AL VERDE!`**). Se il prezzo finale supera il valore vero del pezzo, l'ultimo giocatore ritiratosi volontariamente incassa **`+4` dobloni di mancia bluff 😈**.
- **Punti finali**: ogni pezzo aggiudicato vale le sue stelle `⭐`; a fine partita **ogni `2` dobloni avanzati valgono `1` stella**. A pari stelle decidono prima i dobloni rimasti, poi il tempo totale con la paletta alzata (*coraggio*). Nell'ultimo lotto la TV nasconde le stelle (`⭐ ?`).

## Cose da sapere

- Se un telefono si spegne o perde la connessione, basta riaprire la pagina: si rientra al proprio posto con la propria schermata.
- Se si ricarica la pagina dello schermo, giocatori e torneo in corso vengono ripresi (il minigioco in corso ricomincia dalla classifica).
- Alcune reti (ospiti, aziendali, hotspot pubblici) non lasciano parlare i dispositivi tra loro: in quel caso i telefoni non si collegano. Usa la Wi-Fi di casa o l'hotspot del telefono.
- Se il computer ha più reti, sotto il QR c'è un menu per scegliere l'indirizzo giusto.
- I sensori di movimento del telefono (inclinazione, scossa) per ora non si usano: il browser li permette solo in HTTPS. Arriveranno come modalità facoltativa.

## Per chi sviluppa

> **Si lavora in gruppo?** Le regole (branch, pull request, test) sono in `CLAUDE.md`; in `PROMPT-AMICI.md` c'è il prompt da incollare nel proprio Claude per mettersi al lavoro in pochi minuti.

### File

| File | Cosa fa |
|---|---|
| `server.js` | File statici, WebSocket (scritto a mano, senza librerie), elenco giocatori, personaggi salvati, ponte schermo ↔ telefoni |
| `dati/personaggi.json` | I personaggi salvati (si crea da solo; cancellalo per ripartire da zero) |
| `wifi.js`, `public/host/wifi.js` | QR del Wi-Fi: lettura della rete con `netsh`, testo del QR, finestra per scriverla a mano. La rete scritta a mano sta in `dati/wifi.json` (password in chiaro) e `GET /api/wifi` risponde solo al computer stesso. `PG_WIFI=off` salta la lettura da Windows |
| `public/schermo.html`, `public/host/` | Schermo principale: lobby, torneo, classifiche, podio (`app.js`), ciclo dei minigiochi (`runner.js`), canvas ed effetti (`stage.js`), suoni (`audio.js`) |
| `public/gioca.html`, `public/phone/` | Telefono: ingresso e schermate (`app.js`), controlli riutilizzabili (`widgets.js`) |
| `public/shared/` | Codice comune: rete con orologio sincronizzato (`net.js`), avatar (`avatar.js`), editor dell'avatar usato da telefono e schermo (`editor.js`), utilità (`util.js`), QR code (`qr.js`) |
| `public/quiz/` | La modalità Quiz: regole pure (`regole.js`: lettura delle domande, pescaggio, punti, CPU), scena dello schermo (`host.js`), telefono (`phone.js`) |
| `domande-quiz.txt` | Le domande del Quiz; il server lo rilegge a ogni quiz (`GET /api/quiz-domande`) |
| `public/carte/` | La modalità Carte (Ultimo Brindisi): regole pure (`regole.js`), CPU (`bot.js`), scena dello schermo (`host.js`), telefono (`phone.js`, con la pescata in `pesca.js`), Calici e carte disegnati (`disegni.js`, `arte/`), tutti gli stili (`carte.css`) |
| `modalita-carte/` | I documenti di progetto delle Carte: regolamento, catalogo, interfaccia, bilanciamento |
| `public/games/` | Un minigioco per cartella + il registro `index.js` |
| `ANALISI-MINIGIOCHI.md` | Analisi uno ad uno, categorizzazione dei minigiochi e registro dei prompt in `prompts-minigiochi/` |
| `test/` | Test automatici (`npm test`) |

Nelle Carte lo stato contiene segreti: lo schermo deve disegnare solo da `vistaTv(stato)`, ogni telefono riceve solo `vistaTelefono(stato, id)` e le CPU decidono solo da `conoscenza(stato, id)`.

### Come aggiungere un minigioco

1. Crea la cartella `public/games/<id>/` con due file.
2. `host.js` (gira sullo schermo) esporta:

   ```js
   export default {
     id: 'mioGioco',
     nome: 'Il mio gioco',
     emoji: '🎲',
     colore: '#ff8a3d',          // colore della scheda
     descrizione: 'Una riga che spiega lo scopo',
     comeSiGioca: ['Regola 1', 'Regola 2', 'Regola 3'],
     controllo: 'pulsante',      // una delle chiavi di CONTROLLI in games/index.js
     crea(ctx) {
       // ctx.giocatori: [{ id, nome, av, colore, bot }]
       // ctx.vista(id | '*' | [id...], stato)  -> schermata persistente del telefono
       // ctx.invia(id | '*', dati)             -> messaggio al volo
       // ctx.fine({ punteggi, alto, fmt }) oppure ctx.fine({ gruppi, dettagli })
       // ctx.ora() orologio sincronizzato, ctx.tempo secondi di gioco
       // ctx.fx (particelle, coriandoli, testo, scuoti, lampo), ctx.sfx (suoni)
       // ctx.ruoli: { id: ruolo } nei giochi a ruoli (vedi sotto)
       // ctx.avatar / ctx.testa (disegna gli avatar), ctx.testo, ctx.pannello,
       // ctx.etichetta, ctx.barraTempo, ctx.griglia
       // pose dell'avatar: idle, walk, run, cheer, sad, hit, jump, point,
       // pugno (con dir), vola (con battito -1..1); { ali: true } aggiunge le ali
       return {
         inizia() {},            // facoltativo: al "VIA!"
         aggiorna(dt) {},        // ogni fotogramma
         disegna(g) {},          // canvas 1920x1080
         input(id, dati) {},     // dati mandati dal telefono
         bot(id, dt) {},         // comportamento dei bot
       };
     },
   };
   ```

3. `phone.js` (gira sul telefono) esporta:

   ```js
   export default {
     id: 'mioGioco',
     monta(el, api, stato) {
       // api.invia(dati), api.vibra(ms), api.ora(), api.io (nome, colore, avatar)
       // api.widgets: joystick, pulsante, manovella, lavagna, selettoreColore,
       //              grigliaNumeri, canvasPieno
       return { aggiorna(stato) {}, messaggio(dati) {}, smonta() {} };
     },
   };
   ```

4. Aggiungi l'id in `ELENCO` dentro `public/games/index.js`, documenta il gioco in `LEGGIMI.md` e aggiorna `ANALISI-MINIGIOCHI.md` (seguendo la regola di auto-aggiornamento in cima a quel file).
5. Le CPU: dentro `bot(id, dt)` usa `const cpu = ctx.cpu(id)` (vedi `public/games/cpu.js`): `cpu.livello`, `cpu.per(facile, normale, difficile)`, `cpu.reazione()` (tempi di reazione umani), `cpu.errore(sigma)`, `cpu.tratti` (carattere), `cpu.mem` (memoria del bot). Le regole da rispettare e gli obiettivi di bilanciamento sono in `test/bench/SPECIFICA.md`.
6. `npm test` fa giocare automaticamente ogni minigioco a 3, 8 e 16 bot (di tutte e tre le potenze) e controlla che finisca con una classifica valida.
 Il test vuole che una partita stia sotto i 5 minuti simulati; un gioco più lungo (come Trova l'Intruso, con 3 round in scelta libera) lo dichiara con `durataMax: secondi` nel suo `host.js`. Se la durata dipende dalla modalità (`ctx.modo`: `'torneo'` o `'libera'`, passata dal runner e dal banco) il gioco dichiara anche `durataMaxPer(modo)` (e, se cambiano le regole mostrate, `comeSiGiocaPer(modo)`): il test lo prova in tutte e due le modalità.
7. Giochi a ruoli (come Il Polpo): aggiungi a `host.js` `ruoli(giocatori, { punti, storico, escludi })`, che restituisce `{ id: 'nomeRuolo' }`, e `infoRuoli: { nomeRuolo: { emoji, nome, titolo, regole, speciale, badge } }` (`badge`: un'emoji sul gettone della scheda iniziale anche per i ruoli normali). La scheda iniziale mostra il ruolo speciale e il pulsante "Cambia", ogni telefono legge le regole del suo ruolo e il gioco trova i ruoli in `ctx.ruoli`. `punti` è la classifica del torneo (o `null`), `storico` quante volte ognuno ha avuto un ruolo speciale nella serata.

### Test

`npm test` esegue:
- le regole (punti, pari merito, cerchio perfetto, taglio a metà, colori, numero unico, percorsi, ruoli e punti del Polpo, fondale sempre attraversabile, bombe/vite/gesti/timer di Detonazione, binari di Mani Incrociate);
- le regole dell'Uomo Nero (`test/uomonero.test.mjs`): batterie/Echi/tempo/vite per numero di giocatori, labirinto tutto raggiungibile e uguale dallo stesso seme, movimento nei corridoi, luce che non passa i muri, presa AFFERRA, ruoli e punti;
- le regole di Fight Club (`test/fightclub.test.mjs`): numero di duelli e calendario (tutti combattono lo stesso numero di volte, coppie varie), cursore e zone, punti (Miracolo, quota alta, pareggio);
- le regole del Capro Espiatorio (`test/capro.test.mjs`): Capro, parimerito, Branco, Fantasma, voti a se stessi ignorati;
- le regole di Spazzatutto (`test/spazzatutto.test.mjs`): parabola del salto, collisioni separate tra braccio rosso (basso) e blu (alto), spinta e caduta oltre il raggio, restringimento della pedana, attivazione blu e determinismo per seme, classifica finale;
- le regole di Pompieri al Volo (`test/pompieri.test.mjs`): telo aperto con un pollice solo, limiti di larghezza e inclinazione, rimbalzo verso il lato giusto, bombe, lato ×2, serie, lanci uguali dallo stesso seme e bombe mai insieme ai buoni;
- le regole di Palloncino al Limite (`test/palloncino.test.mjs`): valore più che proporzionale, serie uguale per tutti dallo stesso seme, segnali della gomma, scoppio e stordimento, nodo e punti in cassa, palloncino aperto allo scadere che non vale, limite all'aria al secondo, spareggio;
- le regole di Raggi X (`test/fantasmi.test.mjs`): segretezza della vista TV (nessun `tipo` esposto e trappole indistinguibili dai fantasmi), raggio circolare della lente privata, cattura `+1`/`+3`, rimozione anti-doppio colpo, trappola `−2` (mai sotto `0`) con cortocircuito `2,0 s`, ricarica `1,3 s` e fase finale di Mezzanotte;
- le regole di Bottino Pesante (`test/bottino.test.mjs`): velocità decrescente col peso fino al 55%, deposito solo su botole aperte e rotazione 1/2 casseforti, spallata a segno con caduta di metà bottino (priorità ai più preziosi), blocco raccolta vittima, immunità e inciampo a vuoto, partenze simmetriche per 3/8/16 giocatori e punteggio finale con spareggio;
- le regole di Alveare Cadente (`test/alveare.test.mjs`): conversione `hexAPiano` ↔ `pianoAHex`, conteggio celle (`91` per `R=5`, `127` per `R=6`), partenze simmetriche equidistanti per 3/8/16 giocatori, incrinatura e crollo dopo `1,4 s`, ricrescita prima di `40 s` e stop ricrescita dopo `40 s`, sorvolo dei buchi durante `🚀 BALZO`, onda d'urto sui 6 esagoni adiacenti e classifica finale;
- le regole di Scavo Faraonico (`test/scavo.test.mjs`): determinismo di `generaLastra(seme, k)` e assenza di sovrapposizioni con margine >= 1 cella, roccia 35–45%, `spazzola` solo su sabbia (`1 → 0`) vs `piccone` `3×3` su roccia (`2 → 1`), limite *token bucket*, estrazione all'`80%`, dinamite sicura a `1–4` celle ed esplosione a `>= 5` o su picconata diretta (`-2 pt`, mai sotto `0`, blocco `1,5 s`), cambio lastra automatico con bonus *Scavo Pulito* e *Camera del Faraone*;
- le regole di Maestro del Ritmo (`test/ritmo.test.mjs`): determinismo di `generaProgramma(seme)` sui 5 round crescenti (`3, 4, 4, 5, 6` note, `×1,5` al 5° round, pad sempre in `0..3`), `valutaEsecuzione` per finestre *Perfetto/Buono/Quasi*, bonus *Assolo Perfetto*, penalità tocchi extra senza mai scendere sotto `0`, moltiplicatore del Gran Finale e spareggio sul numero di note *Perfetto*;
- le regole di Tutto di Traverso (`test/derapata.test.mjs`): pista ad anello chiuso senza tratti che si toccano, stessa distanza per 3/8/16 kart, sterzata e derapata, soglie blu e oro, Mini-Turbo al rilascio, cordoli (nessuno esce o si incastra), olio, pedane, sportellate, ultimo giro, 12 secondi finali e classifica;
- le regole di Rimbalzo Rovente (`test/rimbalzo.test.mjs`): partenze in cerchio nell'ottagono, raccolta, sfera che scotta, rimbalzo speculare e spegnimento al terzo, colpo diretto/di sponda/in contro-parata, penalità mai sotto zero e Maxi-Cometa d'Oro doppia;
- le regole di Che Sagoma! (`test/sagoma.test.mjs`): 24 pose (anche specchiate) tutte raggiungibili e ben diverse tra loro, gomiti e ginocchia lunghi giusti e senza scatti, specchio, giudizio e punti mai negativi, 10 muri uguali dallo stesso seme senza pose ripetute con il Muro d'Oro in fondo, pose dalla rete controllate e limitate;
- le regole di Lazo al Volo (`test/lazo.test.mjs`): `dentroPoligono` (orario, antiorario, concavo, corda incrociata), `stendiCorda` (tetto `CORDA_MAX` e fermo), `tira` (punti `1/3/6/10/15/18`, oro `+3`, doppio da `45 s`, rifiuti per corda corta/ricarica/ko/legato), caprone (`0` punti, `1,1 s` ko, corda azzerata), giocatore legato (perdita max `2`, mai sotto `0`, immunità), partenze simmetriche per 3/8/16 giocatori, rimpiazzi e determinismo per seme;
- le regole di Piove sul Bagnato (`test/nuvola.test.mjs`): `scambia` (inversione posizioni, passaggio nuvola, immunità `1,2 s`, ricarica `5 s` / `1 s`, blocchi da stordito/volo/ricarica/fuori portata), `bersaglioScambio` (priorità al cono di mira e fallback al più vicino), `piuAsciutto` (mai la preda di prima né quella di un'altra nuvola), pioggia, fulmine, raggio di sole condiviso mai sotto `0`, diluvio unico, invariante nessuna preda doppia per 3–16 giocatori, partenze simmetriche e determinismo da seme;
- le regole di Tira e Molla (`test/segone.test.mjs`): coppie senza ripetizioni da 3 a 16 (e il Compare mai due volte alla stessa persona), taglio solo nello stesso verso, resa e velocità utile, strappo e ripartenza dopo `0,9 s`, segatore automatico a tempo con un altro o con una persona, Compare dopo `2,5 s` fermi con le fette solo al compagno, ultima manche doppia;
- le regole di Chi Offre di Più? (`test/asta.test.mjs`): curva `prezzo` monotona in `[1, PREZZO_MAX]`, `pezzi` per 3/8/16 giocatori, `programma` deterministico con indizi veri e una sola soffiata esatta mai sulla Cassa, equità di `vincitori` a pari istante, lotto intero (prezzo dell'ultima uscita, affare a `1`, al verde, invenduto, grazia `0,25 s`, mancia bluff solo se `p > valore` e ritiro volontario), conversione dobloni→stelle con spareggio e verifica di segretezza sulle viste della partita simulata;
- le regole di Trova l'Intruso (`test/intruso.test.mjs`): passanti solo a 8 direzioni e mai fermi più di 3 s, pugni (giocatore, passante, a vuoto, a chi si guarda), monete, acqua alta, curiosi, punti e bonus, fine round, round successivi, 2 round nel torneo e 3 in scelta libera (partita intera, con punti finali = somma dei round), e che la TV non dica mai chi è un giocatore;
- le regole di Canestro Pazzo (`test/canestro.test.mjs`): fasi dei canestri, gesto del dito, parabola, esito dei tiri (si segna solo in discesa), punti, volo dei canestri; del Librone (`test/librone.test.mjs`): ritmo, buchi raggiungibili, chi si salva; di Vernice Fresca (`test/vernice.test.mjs`): pittura e conteggio; di Cameriere Acrobata (`test/cameriere.test.mjs`): fisica dell'asta, vento, classifica; di Mungi Mungi (`test/mungi.test.mjs`): programma delle mucche, tirate alternate, calci;
- il Quiz (`test/quiz.test.mjs`): tutte le domande vere di `domande-quiz.txt` (formato, 4 risposte diverse, nessuna doppia), blocchi scritti male scartati da soli, pescaggio in parti uguali senza ripetizioni, punti e bonus, pari merito, CPU, rotta del server;
- il QR del Wi-Fi (`test/wifi.test.mjs`): risposte di `netsh` in italiano e inglese, testo del QR con i caratteri speciali, precedenza della rete scritta a mano, password negata a telefoni e altri siti;
- le Carte (`test/carte.test.mjs`): mazzo e Portate, versamenti, Brindisi, Scippo, Anello, Mano Lesta, Specchio ed Elisir, Ultimo Calice, modalità Tutti insieme, scollegati e rientri, segretezza di quello che ricevono TV, telefoni e CPU, pescata sul telefono, partite intere di soli bot a 3, 8, 12 e 16 in entrambe le modalità;
- una partita simulata di ogni minigioco con bot;
- una simulazione di rete con il server vero, uno schermo e 16 telefoni finti (ingresso, riconnessione, festa piena);
- i personaggi salvati (galleria, ripresa del posto da un altro telefono, modifica, eliminazione, riavvio del server) e la loro gestione dallo schermo (nuovo, modifica anche di chi è nella festa, niente eliminazione di chi è dentro). I test usano una cartella temporanea, quindi non toccano i tuoi personaggi.

La pagina `/dev/avatar.html` mostra tanti avatar a caso con tutte le pose: utile per provare modifiche all'avatar.

### Banco di prova delle CPU

Non fa parte di `npm test` (ci mette qualche minuto): si lancia a mano da `test/bench/`.
- `node test/bench/base.mjs 40` — fotografia veloce: in ogni minigioco una CPU per potenza, 40 partite.
- `node test/bench/azione.mjs`, `precisione.mjs`, `mente.mjs` — misure complete per gruppo di giochi, con le tabelle di riferimento "umane" e delle persone simulate.
- `node test/bench/polpo.mjs` — Il Polpo: equilibrio per numero di giocatori (quanti pesci arrivano, quanti punti prende il Polpo), pesci e Polpi CPU contro le persone simulate.
- `node test/bench/bomba.mjs` — Detonazione: tempo per passare la bomba, ordine dei livelli, CPU contro persone simulate (media ed esperta), durata per numero di giocatori.
- `node test/bench/pollici.mjs` — Mani Incrociate: ordine dei livelli, CPU contro persone simulate (media ed esperta), errori e tempi per livello, durata per numero di giocatori. Le mani simulate (CPU e persone) sono in `public/games/pollici/mani.js`.
- `node test/bench/intruso.mjs` — Trova l'Intruso: ordine dei livelli, CPU contro persone simulate (4 e 8 giocatori), durata dei round, quanti passanti restano alla fine, eliminazioni ed errori per round. Gioca come in scelta libera (3 round, circa 5 minuti a partita); con `torneo` come ultimo argomento gioca 2 round come nel torneo (circa 3 minuti e mezzo). Si può lanciare una parte sola: `node test/bench/intruso.mjs 100 persone4` (oppure `ordine`, `persone8`, `durata`), per esempio `node test/bench/intruso.mjs 60 durata torneo`. La mente dei bot è in `public/games/intruso/mente.js`, i passanti in `folla.js`, la simulazione in `mondo.js`.
- `test/bench/SPECIFICA.md` — le regole delle CPU; `test/bench/RAPPORTO.md` — l'ultima revisione.
