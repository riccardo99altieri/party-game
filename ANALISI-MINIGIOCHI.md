# Analisi e Categorizzazione dei Minigiochi (Documento Vivo)

Questo file mappa **tutti i minigiochi ufficiali** del Party Game (funzionamento tecnico, meccaniche TV, utilizzo del telefono-controller, architettura di sincronizzazione e categorie) più le **idee già progettate** in `prompts-minigiochi/`.

Serve a due scopi:
1. Avere una fotografia sempre aggiornata del catalogo per bilanciare varietà di meccaniche e stili di controller.
2. Permettere a un'AI di **ideare nuovi minigiochi senza duplicare** meccaniche, controlli o concept già esistenti.

---

## 🔄 Regola di Auto-Aggiornamento (Obbligatoria a ogni nuovo minigioco)

- **Quando implementi ufficialmente un nuovo minigioco in `public/games/<id>/`** (prima di aprire la PR):
  1. Aggiungi la scheda tecnica del nuovo gioco in fondo alla **Sezione 2** (seguendo lo stesso formato: File, Obiettivo, Telefono, Meccanica TV & Architettura).
  2. Aggiungi l'`id` del gioco nel ramo giusto e nella **Matrice della Sezione 3**; se il nuovo gioco copre uno degli "Spazi Creativi Aperti" elencati a fine Sezione 3, aggiorna o rimuovi quel punto.
  3. Se il gioco era elencato nella **Sezione 4 ("Idee in Cantiere")**, cambia il suo stato da `📝 Prompt pronto` a `✅ Implementato`.
  4. In caso di rebase/merge con `main`, **mantieni le schede e le righe di tutti** (come per `LEGGIMI.md` e `public/games/index.js`).
- **Quando generi nuovi file prompt in `prompts-minigiochi/`** (senza ancora implementarli):
  - Registra le nuove idee nella tabella della **Sezione 4** con stato `📝 Prompt pronto`.

---

## 1. Vincoli Architetturali e di Game Design del Progetto

1. **Niente giroscopio, accelerometro, fotocamera o microfono**: il gioco gira su rete locale in HTTP (`http://192.168.x.x:3100/gioca`) senza HTTPS, quindi i browser mobile bloccano `DeviceOrientation` e `DeviceMotion`. Tutti i controlli (anche i più fantasiosi) devono basarsi su **Pointer Events (touch singolo o multi-touch), geometria dello schermo, postura/impugnatura del telefono e secondo schermo privato**.
2. **Feedback su iOS**: Safari su iPhone ignora `navigator.vibrate`, quindi ogni chiamata ad `api.vibra()` deve essere **sempre accompagnata da un feedback visivo/sonoro**.
3. **Equità da 3 a 16 giocatori**: nessun posto iniziale deve dare vantaggio geometrico (es. disposizione in cerchio chiuso in `bocce` e `vernice`; buchi sempre a portata in `librone`; rotazione equa in `fightclub`).
4. **Zero latenza percepita sul tocco**: nei giochi di tracciamento fine, equilibrio o tempismo al millisecondo, l'arbitraggio o la fisica gira sul telefono usando `seeded(seme)` e l'orologio sincronizzato (`ctx.ora()` ↔ `api.ora()`).
5. **TV pubblica vs Telefono privato**: nei giochi a ruoli nascosti, stealth o bluff, la TV non deve mai rivelare informazioni segrete.
6. **CPU oneste e leggere (`public/games/cpu.js`, `test/bench/SPECIFICA.md`)**: i bot leggono solo ciò che una persona vede su TV + proprio telefono, con ritardi umani (`cpu.reazione()`), errori credibili (`cpu.errore()`), personalità (`cpu.tratti`), ordine netto `🐣 Facile < 🙂 Normale < 🔥 Difficile` e calcoli leggeri a `60 fps × 16 bot`. Niente uso di `window` in `regole.js` o `host.js` (i test `test/giochi.test.mjs` girano in Node.js).

---

## 2. Analisi Uno ad Uno dei Minigiochi Ufficiali (`public/games/`)

### 1. 🧊 Sumo Glaciale (`sumo`)
- **File**: `public/games/sumo/host.js` · `public/games/sumo/phone.js`
- **Obiettivo**: Sopravvivere fino a 90 s su un disco di ghiaccio che tra 20 s e 70 s si restringe fino al 38% del raggio iniziale, buttando fuori gli avversari.
- **Telefono**: `widgets.joystick` analogico a sinistra + `widgets.pulsante` **🥊 PUGNO!** a destra (ricarica 1 s). Occhi 100% sulla TV.
- **Meccanica TV & Architettura**: Fisica su host in prospettiva schiacciata (`SY = 0.72`). Attrito basso, urti elastici a catena ("effetto biliardo"). Mira del pugno generosa (`170 px`) con leggero rinculo indietro invece di scatto in avanti per evitare autogol. Classifica per ordine di caduta.

### 2. 🐌 Corsa delle Lumache (`lumache`)
- **File**: `public/games/lumache/host.js` · `public/games/lumache/phone.js`
- **Obiettivo**: Completare 45 giri per tagliare il traguardo (max 90 s; 20 s concessi dopo il primo arrivo).
- **Telefono**: `widgets.manovella` a tutto schermo da ruotare col dito in senso orario; pacchetti inviati ogni 60 ms, tacca aptica ogni 5 giri.
- **Meccanica TV & Architettura**: Corsie orizzontali su host con *token bucket* (`VEL_MAX = 4.5` giri/s). Le CPU simulano fatica del polso, angolo morto e brevi stacchi del dito.

### 3. 🎳 Bocce Caotiche (`bocce`)
- **File**: `public/games/bocce/host.js` · `public/games/bocce/phone.js`
- **Obiettivo**: Fermare almeno una delle proprie 3 bocce il più vicino possibile al pallino centrale senza uscire dal campo di sabbia.
- **Telefono**: **Fionda** su canvas: trascina indietro la boccia e rilascia (`±60°` di angolo, linea guida e barra potenza).
- **Meccanica TV & Architettura**: Tutti i giocatori sono in **cerchio chiuso** alla stessa distanza dal centro; per ciascuno "tirare dritto in su" sul telefono punta esattamente al pallino dal proprio posto. 3 ondate simultanee da 12 s con urti fisici su host.

### 4. ⚡ Filo Scottante (`filo`)
- **File**: `public/games/filo/percorso.js` · `public/games/filo/host.js` · `public/games/filo/phone.js`
- **Obiettivo**: Finire per primi 3 livelli di filo elettrico sempre più stretto e curvo entro 100 s.
- **Telefono**: Tracciato `1000×1600` (spline Catmull-Rom da `seme` condiviso). Trascinamento continuo del dito con `eventiFusi` e 2 checkpoint per livello; uscire dal corridoio dà **⚡ ZAP!** (0,7 s di blocco e ritorno al checkpoint). Occhi sul telefono.
- **Meccanica TV & Architettura**: Arbitraggio sul telefono con `api.ora()`; la TV mostra la gara su corsie orizzontali e le scosse. CPU basate su legge dello steering di Accot-Zhai.

### 5. ✍️ Mano Ferma (`manoferma`)
- **File**: `public/games/manoferma/logica.js` · `public/games/manoferma/host.js` · `public/games/manoferma/phone.js`
- **Obiettivo**: Somma punti più alta (0–100% per prova) su 3 prove da 15 s: **⭕ Cerchio perfetto** (fit algebrico di Kåsa), **🔪 Taglia a metà** (divisione 50/50 dell'area di un poligono casuale), **🧠 Punti a memoria** (5 punti mostrati per 2,5 s).
- **Telefono**: Foglio quadrato `1000×1000` per tracciare, tagliare o toccare. Occhi sul telefono.
- **Meccanica TV & Architettura**: Geometria valutata su host in `logica.js` e svelata in griglia (`ctx.griglia`) a fine di ogni prova.

### 6. 🎨 Galleria d'Arte (`galleria`)
- **File**: `public/games/galleria/host.js` · `public/games/galleria/phone.js`
- **Obiettivo**: Disegnare in 75 s un tema buffo estratto a caso e prendere più voti dagli avversari (25 s di voto).
- **Telefono**: `widgets.lavagna` (14 colori, 3 spessori, streaming tratti ogni 120 ms), poi griglia di miniature anonime per votare.
- **Meccanica TV & Architettura**: Mostra le tele che si compongono in diretta e poi la cerimonia di svelamento autori/voti. Le CPU disegnano composizioni vettoriali "a mano" basate sulle parole del tema.

### 7. 🌈 Colore Perfetto (`colore`)
- **File**: `public/games/colore/host.js` · `public/games/colore/phone.js`
- **Obiettivo**: Ricreare il colore mostrato sulla TV in 3 round da 14 s (1° round sempre visibile, 2° visibile 3 s, 3° visibile 1,5 s).
- **Telefono**: `widgets.selettoreColore` (anello tinta H + quadrato S/V) + pulsante **Conferma ✔**.
- **Meccanica TV & Architettura**: Sfondo grigio neutro; punteggio calcolato su host tramite distanza percettiva **CIEDE2000** in spazio CIELab.

### 8. 🖐️ Twister delle Dita (`twister`)
- **File**: `public/games/twister/regole.js` · `public/games/twister/host.js` · `public/games/twister/phone.js`
- **Obiettivo**: Resistere 60 s appoggiando fino a 5 dita sui cerchi del telefono **con una mano sola** (telefono sul tavolo, l'altra mano dietro la schiena).
- **Telefono**: Multi-touch puro: un nuovo cerchio ogni 3,2 s (3 s per metterci un dito senza alzare gli altri); dopo ~18 s i 5 cerchi iniziano a muoversi sempre più veloci.
- **Meccanica TV & Architettura**: Posizioni deterministiche da `seme` in `regole.js`, verificate sul telefono (con controllo di sicurezza su host per disconnessioni).

### 9. 🤠 Mezzogiorno di Fuoco (`fuoco`)
- **File**: `public/games/fuoco/host.js` · `public/games/fuoco/phone.js`
- **Obiettivo**: Media tempi di reazione più bassa su 5 round western.
- **Telefono**: Unico pulsante gigante **🔫 BANG!** che invia il timestamp sincronizzato `api.ora()`. Occhi 100% sulla TV.
- **Meccanica TV & Architettura**: Dal 3° round compaiono **finte** (*FUNGO!*, *FUMO!*, *FOCA!*) con **stesso identico botto audio, lampo e scossone** del vero *FUOCO!*. Sparo anticipato o su finta = `1000 ms` di penalità.

### 10. 🔢 Il Più Alto Unico (`unico`)
- **File**: `public/games/unico/logica.js` · `public/games/unico/host.js` · `public/games/unico/phone.js`
- **Obiettivo**: Scegliere in segreto in 5 round un numero da `1` a `M` alto ma che nessun altro sceglie (`+5` bonus al più alto unico, `0` ai doppioni).
- **Telefono**: `widgets.grigliaNumeri` segreta (12 s per round).
- **Meccanica TV & Architettura**: Rivelazione ad alta tensione dal numero massimo `M` fino a `1`. CPU Difficile con modellazione bayesiana degli avversari ed equilibrio logit.

### 11. 🪶 Batti le Ali! (`ali`)
- **File**: `public/games/ali/host.js` · `public/games/ali/phone.js`
- **Obiettivo**: Tuffarsi dalla scogliera e planare più lontano possibile in metri.
- **Telefono**: Tapping a raffica a tutto schermo (anche a due dita, max 18 tap/s, invio a pacchetti ogni 60 ms) per 12 secondi.
- **Meccanica TV & Architettura**: Fisica di volo e planata su host con telecamera dinamica che insegue e scala sul gruppo.

### 12. 🐙 Il Polpo (`polpo`)
- **File**: `public/games/polpo/regole.js` · `public/games/polpo/percorso.js` · `public/games/polpo/host.js` · `public/games/polpo/phone.js`
- **Obiettivo**: Asimmetrico **1 contro tutti** (2 Polpi e 3 corsie da 10+ giocatori; ruolo speciale assegnato a chi è indietro in classifica). I Pesci nuotano a destra entro 45 s; il Polpo li ferma.
- **Telefono**: *Pesce*: joystick a 8 direzioni. *Polpo*: mappa-mirino touch (senza pesci disegnati: guarda la TV!) + pulsante **🐙 TENTACOLO** (ricarica 2,4 s).
- **Meccanica TV & Architettura**: Preavviso del tentacolo di `0,72 s` sulla TV per permettere la schivata; sistema di bolle-vita (`🫧`) e coralli bonus (`🪸 +1 pt`, fermo 1 s).

### 13. 💣 Detonazione (`bomba`)
- **File**: `public/games/bomba/regole.js` · `public/games/bomba/host.js` · `public/games/bomba/phone.js`
- **Obiettivo**: Passare la bomba prima che il timer accelerato esploda (1–3 bombe simultanee in base ai giocatori vivi).
- **Telefono**: Chi ha la bomba esegue **4 gesti** in fila riconosciuti sul telefono (*swipe 4 direzioni, doppio tap, tieni premuto, pizzica a due dita*). Regola anti-stallo *"Non fermarti!"* (3 s per iniziare, max 2 s tra due gesti giusti o esplode subito).
- **Meccanica TV & Architettura**: Giocatori in ellisse attorno alle bombe centrali con cavi e freccia verso il prossimo bersaglio designato.

### 14. 🤞 Mani Incrociate (`pollici`)
- **File**: `public/games/pollici/pista.js` · `public/games/pollici/mani.js` · `public/games/pollici/host.js` · `public/games/pollici/phone.js`
- **Obiettivo**: Corsa a ostacoli: arrivare primi tenendo i **due pollici** sopra due binari (rosso e blu) che scorrono, ondeggiano e si incrociano sul telefono.
- **Telefono**: Telefono verticale a due mani; 9 figure geometriche annunciate, moltiplicatore velocità fino a `×1,5 🔥` senza errori, stop di `1,5 s` se si stacca o si esce.
- **Meccanica TV & Architettura**: Pista generata da `seme` in `pista.js` e arbitrata sul telefono; sulla TV gli avatar saltano gli ostacoli o cadono lunghi distesi.

### 15. 🎭 Trova l'Intruso (`intruso`)
- **File**: `public/games/intruso/regole.js` · `public/games/intruso/mondo.js` · `public/games/intruso/folla.js` · `public/games/intruso/mente.js` · `public/games/intruso/host.js` · `public/games/intruso/phone.js`
- **Obiettivo**: Stealth tutti-contro-tutti (2 round in torneo, 3 in libera da 90 s): mimetizzarsi tra 40–80 passanti identici e stendere gli altri giocatori.
- **Telefono**: **Mini-mappa privata** (mostra solo il proprio pallino `"TU"`, monete e acqua alta) + D-pad a 8 direzioni + **👊 PUGNO**.
- **Meccanica TV & Architettura**: Simulazione su host (`mondo.js`). Colpire un giocatore = `+3`; colpire un passante = `-1` e rivelazione pubblica per 2 s; stare fermi > 3 s attira passanti curiosi (`?`); da 60 s sale l'acqua alta restringendo il cerchio sicuro.

### 16. 🔦 L'Uomo Nero (`uomonero`)
- **File**: `public/games/uomonero/regole.js` · `public/games/uomonero/host.js` · `public/games/uomonero/phone.js`
- **Obiettivo**: Asimmetrico **1 contro tutti** al buio in un labirinto a treccia. I Sopravvissuti caricano le batterie (2 s sopra) e aprono l'uscita; l'Uomo Nero (invisibile sulla TV finché non è illuminato) li afferra.
- **Telefono**: *Sopravvissuto*: mappa memoria muri visti + joystick 8 direzioni + battito cardiaco (vibrazione + bordo rosso pulsante entro 3 caselle dal Boss). *Uomo Nero*: **mappa Sonar** con muri vicini e posizione di tutti i sopravvissuti + joystick + **✊ AFFERRA**.
- **Meccanica TV & Architettura**: La TV mostra esclusivamente i coni di luce delle torce dei sopravvissuti e il ricordo fioco dei muri illuminati. *(Nota: CPU provvisorie da calibrare).*

### 17. 🥊 Fight Club (`fightclub`)
- **File**: `public/games/fightclub/regole.js` · `public/games/fightclub/host.js` · `public/games/fightclub/phone.js`
- **Obiettivo**: ~8 duelli 1v1 a rotazione equa in 3 discipline di tempismo col cursore (*Colpo Secco*, *Braccio di Ferro*, *Taglio della Legna*).
- **Telefono**: I 2 **Gladiatori** fermano il cursore nella zona verde (arbitrato sul telefono); il **Pubblico** scommette per 4 s (bonus *Quota Alta* sulla minoranza) e poi tappa a raffica **🔥 FAI IL TIFO!** per rallentare il mirino o allargare il verde del proprio gladiatore (bonus *Miracolo* a chi vince con meno tifo). *(Nota: CPU provvisorie da calibrare).*

### 18. 🐐 Il Capro Espiatorio (`capro`)
- **File**: `public/games/capro/regole.js` · `public/games/capro/host.js` · `public/games/capro/phone.js`
- **Obiettivo**: 20 secondi di voto pubblico in tempo reale: il più votato prende un peso da 1 tonnellata (`-3 pt`), chi lo vota prende `+1` (*Branco*), chi chiude a zero voti prende `+2` (*Fantasma*).
- **Telefono**: Griglia con le facce degli altri giocatori; voto cambiabile all'infinito.
- **Meccanica TV & Architettura**: Corde che si sfilacciano mostrando chi vota chi; **negli ultimi 5 s scende la Nebbia 🌫️** che congela la TV lasciando segreti i tradimenti finali sui telefoni. *(Nota: CPU provvisorie da calibrare).*

### 19. 🏀 Canestro Pazzo (`canestro`)
- **File**: `public/games/canestro/regole.js` · `public/games/canestro/host.js` · `public/games/canestro/phone.js`
- **Obiettivo**: Fare più punti in 70 s di tiri a canestro tutti insieme.
- **Telefono**: Puntando il telefono verso la TV, **lancio in avanti col dito (*flick*)**: velocità degli ultimi 90 ms = forza (scala logaritmica), direzione = mira, con consigli correttivi dopo ogni tiro.
- **Meccanica TV & Architettura**: 1 canestro fermo → 3 fermi → 3 in movimento con canestro d'oro da 5 pt, serie `🔥 +1` e punti doppi negli ultimi 10 s.

### 20. 📖 Il Librone (`librone`)
- **File**: `public/games/librone/regole.js` · `public/games/librone/host.js` · `public/games/librone/phone.js`
- **Obiettivo**: Sopravvivere fino a 14 pagine giganti che cadono (2 vite), posizionandosi dove atterreranno i buchi ritagliati.
- **Telefono**: **Solo joystick analogico** a tutto schermo. Occhi 100% sulla TV.
- **Meccanica TV & Architettura**: Proiezione spaziale (ciò che è in alto sulla pagina dritta cade più vicino a chi guarda), ombra progressiva, da 4 buchi grandi a 1 piccolo con spintarelle nella calca.

### 21. 🖌️ Vernice Fresca (`vernice`)
- **File**: `public/games/vernice/regole.js` · `public/games/vernice/host.js` · `public/games/vernice/phone.js`
- **Obiettivo**: Colorare più pavimento (`50×25` caselle) degli altri in 45 s.
- **Telefono**: Joystick analogico + pulsante **💥 SPLAT!** (ricarica 5 s, macchia grande + fa scivolare i vicini per 0,9 s). Occhi 100% sulla TV.
- **Meccanica TV & Architettura**: Griglia su host + canvas offscreen per la pittura, secchi bonus `🪣`, e **barra delle percentuali nascosta negli ultimi 10 secondi** (`🤫`).

### 22. 🍽️ Cameriere Acrobata (`cameriere`)
- **File**: `public/games/cameriere/regole.js` · `public/games/cameriere/host.js` · `public/games/cameriere/phone.js`
- **Obiettivo**: Fare il record di pila più alta di piatti in equilibrio su un'asta in 50 s (se cade tutto si riparte da zero).
- **Telefono**: Trascinamento orizzontale diretto del dito (la mano segue il dito); fisica del pendolo inverso eseguita a `120 Hz` sul telefono per risposta istantanea.
- **Meccanica TV & Architettura**: Un piatto in più ogni 2 s (instabilità crescente) + raffiche di vento `💨` uguali per tutti da `seme`; la TV mostra tutte le celle in `ctx.griglia`.

### 23. 🐄 Mungi Mungi (`mungi`)
- **File**: `public/games/mungi/regole.js` · `public/games/mungi/host.js` · `public/games/mungi/phone.js`
- **Obiettivo**: Mungere più litri di latte in 45 s senza farsi sorprendere quando la mucca si gira.
- **Telefono**: Due mammelle da tirare verso il basso **alternando pollice sinistro e destro** (`0,1 L` a tirata). Il telefono non avvisa quando la mucca guarda!
- **Meccanica TV & Architettura**: Programma da `seme` su host: le mucche mangiano, drizzano le orecchie (30% finta) e si girano (`🛑 FERMI!`). Chi munge oltre `0,45 s` di tolleranza prende un calcio (`-1,5 L` e `1,6 s` di blocco).

### 24. 🌀 Spazzatutto (`spazzatutto`)
- **File**: `public/games/spazzatutto/regole.js` · `public/games/spazzatutto/host.js` · `public/games/spazzatutto/phone.js`
- **Obiettivo**: Sopravvivere fino a 75 s su una pedana circolare sospesa sull'acqua (si restringe dal 45° al 70° s fino al 62% del raggio) evitando due bracci rotanti contrapposti: il rosso basso (da saltare) e il blu alto (entra dopo 10 s, da passarci sotto).
- **Telefono**: `widgets.joystick` fluttuante a sinistra + `widgets.pulsante` **🦘 SALTA!** a destra. Occhi 100% sulla TV; vibrazione e avviso visivo (`😵 Spazzato!` / `😵 Preso dal BLU!`) sui colpi.
- **Meccanica TV & Architettura**: Arena 2.5D (`SY = 0.68`, `CY = 605`) con ombre a terra separate dagli avatar e depth-sorting a segmenti dei bracci. Braccio rosso basso (`Z_BARRA_ROSSA = 16`, salvo se `z >= 28`), braccio blu alto (`Z_BARRA_BLU = 148`, `hPerno = 176`, colpisce solo se `z >= 24`, così passa chiaramente sopra la testa di chi è a terra). Indicatori d'allerta `✖` sulla forbice, **Scatto Turbo** con scintille da 35 s (`1,45×`), spinta fisica + stordimento `0,45 s` + immunità `0,55 s` + carambola elastica. CPU calibrate con ritardo percettivo e panico umano sul braccio blu.

### 25. 🎈 Palloncino al Limite (`palloncino`)
- **File**: `public/games/palloncino/regole.js` · `public/games/palloncino/host.js` · `public/games/palloncino/phone.js`
- **Obiettivo**: *Push-your-luck*: incassare più punti in 55 s gonfiando palloncini e annodandoli prima dello scoppio (valore `round(aria·0,6 + aria²/55)`).
- **Telefono**: **Pompa a stantuffo** su canvas (trascinamento verticale relativo: conta solo la corsa in giù, 12 unità a corsa intera, pacchetti ogni 50 ms) + pulsante **🪢 ANNODA!** separato in basso col valore che si incasserebbe. Il punto di scoppio e i segnali di pericolo non ci sono: si guarda la TV.
- **Meccanica TV & Architettura**: Serie di limiti segreti (52–98) da `seed`, **la stessa per tutti**, con etichetta `#k` per spiare gli scoppi altrui. Gomma opaca → lucida → semitrasparente e tremante; palloncini annodati come trofei in cima a ogni cella (`ctx.griglia`). *Token bucket* sull'aria (42 unità/s). CPU: non leggono il limite, vedono lo stato della gomma con tempo di reazione e ricordano scoppi e nodi visti sugli altri.

### 26. 🚒 Pompieri al Volo (`pompieri`)
- **File**: `public/games/pompieri/regole.js` · `public/games/pompieri/disegno.js` · `public/games/pompieri/host.js` · `public/games/pompieri/phone.js`
- **Obiettivo**: In 55 s salvare più gente possibile da un palazzo in fiamme facendola rimbalzare nell'ambulanza o nell'autopompa (🐱 1, 🧑‍🚒 2, 💎 3; lato `×2` che cambia ogni 9 s; `+1 🔥` da 4 salvataggi di fila; bombe `-2`).
- **Telefono**: I **due pollici sono i capi di un telo elastico**: si sposta, si inclina (decide da che parte va il rimbalzo), si stringe/allarga, e **alzando un pollice si apre** per far passare le bombe.
- **Meccanica TV & Architettura**: Fisica pura in `regole.js` a `120 Hz` sul telefono; lo stato (telo, oggetti, punti) va alla TV ogni 80 ms, che lo ammorbidisce, ne controlla il punteggio massimo possibile e disegna tutte le facciate in `ctx.griglia`. Lanci e bonus da `seme`. *(Nota: CPU da calibrare sulle persone).*

### 27. 👻 Raggi X (`fantasmi`)
- **File**: `public/games/fantasmi/regole.js` · `public/games/fantasmi/host.js` · `public/games/fantasmi/phone.js`
- **Obiettivo**: Caccia ai fantasmi tutti-contro-tutti di 60 s in una villa infestata: osservare sulla TV i mobili che tremano, controllarli privatamente col proprio Scanner a Raggi X sul telefono e catturare fantasmi (`+1 pt`) e Re Fantasma d'Oro (`+3 pt`) evitando i Poltergeist trappola (`−2 pt`, scanner fritto `2,0 s`).
- **Telefono**: Piantina fissa `16:9` del salone (zero tremolii sul telefono, verticale e orizzontale) con **Lente Circolare a Raggi X** verde fluorescente (`R_LENTE = 0,11`, `ctx.clip()` con scanlines e radar) che resta dove viene lasciata + pulsante **⚡ CATTURA!** (ricarica `1,3 s`).
- **Meccanica TV & Architettura**: Separazione netta `vistaPubblicaTv(mondo)` vs `dentroLente(mondo, u, v)` — sulla TV le entità sono invisibili, i tremolii dei 12 arredi sono identici per fantasmi e trappole, e le lenti altrui non compaiono mai. L'host invia a ciascun telefono umano ogni `~80 ms` solo le entità attualmente dentro la sua lente (`[]` durante il cortocircuito). Raggi protonici colorati allo sparo, orme pallide per i Re in movimento, ed escalation **🔔 MEZZANOTTE! ORDA ECTOPLASMICA!** negli ultimi 15 s (2 Re d'Oro simultanei e più fantasmi/trappole). Bot CPU onesti che leggono solo `vistaPubblicaTv` e controllano `dentroLente` solo dopo aver spostato la lente sul posto.

### 28. 💰 Bottino Pesante (`bottino`)
- **File**: `public/games/bottino/regole.js` · `public/games/bottino/host.js` · `public/games/bottino/phone.js`
- **Obiettivo**: Depositare più punti possibili in 55 s raccogliendo tesori dalla fontana centrale (`moneta` +1/peso 1, `lingotto` +3/peso 2, `diamante` +5/peso 3), portandoli nelle botole-cassaforte aperte a rotazione e rubando metà bottino agli avversari con la spallata.
- **Telefono**: Barra superiore col colore giocatore (`🔒 Cassa: X pt · 🎒 In spalla: Y pt`, lampeggiante `"🏃 Corri alla cassaforte!"` da `8 pt`), `widgets.joystick` fluttuante a sinistra + `widgets.pulsante` **💥 SPALLATA!** a destra con tendina di ricarica (`1,6 s`), vibrazione e avvisi visivi per iOS.
- **Meccanica TV & Architettura**: Arena logica `44×22` unità (`SCALA = 38`), fontana solida al centro (`R_FONTANA = 2.0`) e 4 casseforti equidistanti nei quadranti (`R_CASSA = 2.1`) con rotazione ogni `11 s` (1 aperta per 3–7 giocatori, 2 opposte per 8–16, `2,5 s` di preavviso). Pila visiva oscillante fino a `10` pezzi sopra ogni avatar (velocità da `100%` al `55%` col peso, alone dorato da `8 pt`). Spallata da `0,26 s` (`18,5 u/s`): a segno fa cadere metà bottino con priorità ai pezzi preziosi (`0,9 s` blocco per la vittima, `0,55 s` stordimento, `1,4 s` immunità); a vuoto fa inciampare `0,65 s`. Ultimi `12 s`: **Febbre del Diamante** e classifica nascosta sulla TV (`🤫`). Spareggio finale sul valore ancora in spalla (`cassaforte + inSpalla * 0.01`). CPU tattiche differenziate per livello (avidità personale, priorità gemme, anticipo chiusura casseforti e spallate mirate).

---

## 3. Categorizzazione Multi-Asse e Spazi Creativi Aperti

### Matrice Controller / Focus Visivo / Archetipo

| Famiglia di Controller | Focus Visivo | Minigiochi Ufficiali Attuali | Autorità Fisica / Rete |
|---|---|---|---|
| **Pad Arcade Standard** (Joystick ± 1 bottone) | **100% TV** | `sumo` (Joy+Pugno), `librone` (Solo Joy), `vernice` (Joy+Splat), `spazzatutto` (Joy+Salta), `bottino` (Joy+Spallata) | Host (`host.js`) |
| **Azione Singola / Raffica / Manovella** | **100% TV** | `fuoco` (1 bottone), `ali` (Tap raffica), `lumache` (Manovella) | Host + Clock sync `ora()` |
| **Gesto Balistico verso la TV** | **Telefono → TV** | `bocce` (Fionda), `canestro` (Flick in avanti) | Gesto su Telefono → Fisica su Host |
| **Gesto Mimetico + Segnale solo su TV** | **80% TV / Tatto cieco** | `mungi` (2 pollici in giù alternati) | Host (`regole.js`) |
| **Multi-Touch / Postura Speciale** | **90% Telefono** | `twister` (5 dita 1 mano sul tavolo), `pollici` (2 pollici su binari), `bomba` (4 gesti), `pompieri` (2 pollici = telo elastico) | Telefono + Seme / Host timer |
| **Dosaggio Analogico del Gesto (*Push-Your-Luck*)** | **Tatto + occhi sulla TV** | `palloncino` (Pompa a stantuffo + Annoda) | Host (`regole.js`) |
| **Strumento di Precisione / Equilibrio / Creatività** | **95% Telefono** | `filo` (Tracciato), `cameriere` (Equilibrio 1D), `manoferma`, `colore`, `galleria` | Telefono (`120 Hz`) o Valutazione Host |
| **Secondo Schermo Privato / Ruoli / Psicologia** | **50% TV + 50% Telefono** | `intruso`, `uomonero`, `polpo`, `fantasmi`, `fightclub`, `unico`, `capro` | Host |

### Spazi Creativi Aperti nel Catalogo Ufficiale
- **Ritmo musicale / Imitazione a tempo (Call & Response / Orchestra / Pose da ballo)** sincronizzato con `ora()` e note `sfx.punto(i)`.
- **Giochi cooperativi a squadre temporanee o 2v2 / Staffetta / Patata bollente fisica in arena**.
- **Guida / Derapata su circuito top-down** (es. telefono tenuto in orizzontale con due pedali `⬅️ / ➡️` o cursore sterzo).
- **Sfregamento / Cancellazione ("Gratta / Pulisci / Scava")** su maschera canvas.
- **Asta / Bluff a risorse limitate o Quiz visivo d'osservazione caotica sulla TV** (es. *"Quanti pinguini col cappello rosso sono appena passati?"*).

---

## 4. Idee in Cantiere (`prompts-minigiochi/`)

| File Prompt | ID Proposto | Nome | Stile Controller | Archetipo | Stato |
|---|---|---|---|---|---|
| `prompts-minigiochi/01-spazzatutto.md` | `spazzatutto` | 🌀 Spazzatutto | **Standard**: Joystick + `🦘 SALTA!` | Arena 2.5D con braccio basso da saltare, braccio alto opposto e forbici da schivare | ✅ Implementato |
| `prompts-minigiochi/02-pompieri.md` | `pompieri` | 🚒 Pompieri al Volo | **Fantasioso**: 2 pollici = capi di un telo elastico inclinabile/apribile | Rimbalzo fisico sincronizzato verso ambulanze laterali `×2` evitando le bombe | ✅ Implementato |
| `prompts-minigiochi/03-bottino.md` | `bottino` | 💰 Bottino Pesante | **Standard**: Joystick + `💥 SPALLATA!` | Raccolta tesori con pila che rallenta, furto a spallate e casseforti a rotazione | ✅ Implementato |
| `prompts-minigiochi/04-fantasmi.md` | `fantasmi` | 👻 Raggi X | **Fantasioso**: Lente scanner privata a raggi X + `⚡ CATTURA!` | Doppio schermo: mobili che tremano in TV + verità privata (fantasmi vs trappole) nella lente | ✅ Implementato |
| `prompts-minigiochi/05-palloncino.md` | `palloncino` | 🎈 Palloncino al Limite | **Fantasioso**: Pompa a stantuffo (`⬆️⬇️`) dosabile + `🪢 ANNODA!` | *Push-Your-Luck* quadratico con stessa serie di limiti per spiare gli scoppi altrui in TV | ✅ Implementato |
