# Prompt per AI — Nuovo Minigioco 8: 🏺 Scavo Faraonico (`scavo`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🏺 Scavo Faraonico** (`id: 'scavo'`), una corsa archeologica ad alta tensione con un **controllo touch fantasioso e mimetico su maschera canvas ("Piccona e Spazzola")**: sul proprio telefono ogni giocatore **tocca con colpetti secchi (`⛏️ Picconata`)** per crepare e rompere le croste di roccia dura e **strofina col dito (`🖌️ Spazzola`)** per spazzare via la sabbia dorata e riportare alla luce i reperti del Faraone… fermando subito il dito appena intravede la miccia rossa di una **🧨 Dinamite** sepolta!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` (inclusa la regola: **la TV pubblica non deve svelare segreti**) e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/palloncino/regole.js` e `public/games/palloncino/host.js` (sequenza deterministica da `seeded(seme)` identica per tutti i giocatori — `Lastra #1, #2, #3…` — e visualizzazione in celle `ctx.griglia` per 3–16 giocatori con trofei accumulati);
   - `public/phone/widgets.js` (`canvasPieno`, `eventiFusi`, `cattura` per un input touch burroso a zero latenza percepita sul telefono);
   - `public/games/capro/host.js` (esempio di `bot(id, dt)` a **una sola difficoltà**);
   - `test/palloncino.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-scavo`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano**, **senza alcuna dipendenza npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/scavo/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'scavo',
  nome: 'Scavo Faraonico',
  emoji: '🏺',
  colore: '#d97706',
  descrizione: 'Spacca la roccia a colpi di piccone e spazzola via la sabbia col dito, ma non dissotterrare la dinamite!',
  comeSiGioca: [
    'Sul telefono dai colpi secchi (⛏️) per spaccare le croste di roccia e strofina col dito (🖌️) per spazzolare via la sabbia',
    'Libera i reperti d’oro sepolti (+2, +3 e +5 punti) per passare subito alla parete successiva!',
    'Occhio! Se sotto la sabbia intravedi il rosso di una 🧨 Dinamite, fermati subito lì o esploderà (-2 punti)!',
  ],
  controllo: 'scavo',
  crea,
};
```

In `public/games/index.js` aggiungi `'scavo'` in `ELENCO` e registra in `CONTROLLI`:
```js
scavo: { emoji: '🏺', nome: 'Piccona e spazzola' },
```

### Perché questo gameplay tattile evita lo "sfregamento cieco"
Se bastasse grattare furiosamente tutto lo schermo, vincerebbe chi strofina senza pensare. Qui invece ci sono **due gesti fisici naturali con un solo dito** e una **decisione continua rischio/velocità**:
1. **Colpetto secco (`Tap` = `⛏️ Piccone`)**: spacca una chiazza `3×3` di **crosta di roccia grigia** trasformandola in sabbia spazzolabile. Ma se tiri una picconata dritta sopra una dinamite già priva di roccia, **esplode all'istante!**
2. **Strofinamento continuo (`Drag` = `🖌️ Spazzola`)**: spazza via solo la **sabbia morbida** (sulla roccia dura scivola senza romperla). Mentre spazzoli vedi emergere i colori di ciò che è sepolto sotto:
   - Se spunta l'oro/turchese di un **Reperto** (`🏺 Anfora +2`, `👑 Maschera +3`, `🪲 Scarabeo Reale +5`), insisti lì sopra finché è scoperto all'`80%` e schizza nella tua teca!
   - Se spunta un angolino rosso con scintilla di una **🧨 Dinamite** (scoperta a meno del `55%`), **alzi o devii subito il dito** lasciandola sepolta! Quando hai estratto tutti i reperti buoni della lastra, **passi subito alla lastra successiva** lasciando intatte le dinamiti (`+1 pt` bonus *"Scavo Pulito!"* se non ne hai fatta scoppiare nessuna su quella lastra!).

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/scavo/regole.js`

Mantieni `regole.js` 100% puro (condiviso tra `host.js`, `phone.js` e `test/scavo.test.mjs`!):

1. **Modello della Lastra Stratificata (`COLS = 16`, `RIGHE = 12` = `192` celle)**:
   - `DURATA = 55` s; negli ultimi `12 s` (`t >= 43 s`, **`🌟 CAMERA DEL FARAONE!`**) ogni nuova lastra generata include uno `🪲 Scarabeo Reale` extra da `+5 pt`!
   - `generaLastra(seme, indiceLastra, cameraFaraone = false)` usa `seeded(seme + indiceLastra * 7919)` così la `Lastra #1, #2, #3…` ha **la stessa identica disposizione per tutti i 3–16 giocatori**:
     - Array `strato` di `192` interi:
       - `0` = cella pulita (svela il fondo)
       - `1` = **Sabbia dorata**
       - `2` = **Crosta di Roccia** (copre circa il `35–45%` della lastra a macchie organiche, specialmente sopra i reperti più ricchi!)
     - Oggetti sepolti piazzati in rettangoli di celle senza sovrapposizioni (con almeno `1` cella di distanza tra due oggetti per non far mai esplodere una dinamite mentre si pulisce il bordo di un reperto buono!):
       - `anfora` (`3×3` celle = `9` celle, `valore: 2`, emoji `'🏺'`)
       - `maschera` (`3×3` celle = `9` celle, `valore: 3`, emoji `'👑'`)
       - `scarabeo` (`4×3` celle = `12` celle, `valore: 5`, emoji `'🪲'`)
       - `dinamite` (`3×3` celle = `9` celle, `penalita: 2`, emoji `'🧨'`)
     - Ogni lastra standard contiene `3` reperti buoni (es. `1` anfora + `1` maschera + `1` scarabeo, `+1` scarabeo se `cameraFaraone`) e `2` dinamiti.
2. **Azioni Pure sulla Lastra e Limiti Anti-Cheat**:
   - Se il giocatore è stordito da un'esplosione (`g.blocco > 0`, durata `T_BLOCCO_BOOM = 1.5 s`) o in transizione cambio lastra (`0.40 s`), ignora gli input.
   - **`applicaPicconata(gioc, cx, cy)`**:
     - Se la cella centrale `(cx, cy)` ha già `strato <= 1` (niente roccia!) e sotto `(cx, cy)` c'è una `dinamite` attiva → **innesca subito l'esplosione** della dinamite!
     - Altrimenti, in tutte le celle nel quadrato `3×3` attorno a `(cx, cy)`: se `strato === 2` (roccia), scende a `strato = 1` (diventa sabbia crepata pronta da spazzolare!); se la cella centrale `(cx, cy)` era `1` (sabbia senza dinamite), pulisce quella singola cella a `0`.
   - **`applicaSpazzolata(gioc, listaIndici)`**:
     - Usa un piccolo *token bucket* (`MAX_CELLE_SPAZZOLA_SEC = 110` celle/s) così pacchetti anomali non grattano 192 celle in un istante.
     - Per ogni indice `idx` valido: **solo se `strato[idx] === 1` (sabbia)** lo porta a `0` (`strato === 2` roccia **non** viene rimosso dalla spazzola!).
   - **Verifica Oggetti dopo ogni modifica**:
     - Per ogni **reperto buono** non ancora raccolto: conta quante delle sue celle hanno `strato === 0`. Se `scoperte / totale >= 0.80` (es. `>= 8` su `9`, o `>= 10` su `12`), il reperto è **ESTRATTO**: `punti += obj.valore`, `repertiEstratti++`, azzera a `0` le sue eventuali celle residue.
     - Per ogni **`dinamite`** attiva: conta quante delle sue `9` celle hanno `strato === 0`. Se `scoperte >= 5` (`>= 55%`), **💥 ESPLODE**: `punti = Math.max(0, punti - 2)`, `dinamite.esplosa = true`, `gioc.esplosioniLastra++`, `gioc.blocco = 1.5`, pulisce a `0` le 9 celle della dinamite lasciando il cratere annerito.
     - Se **tutti i reperti buoni** della lastra sono estratti: se `gioc.esplosioniLastra === 0` assegna **`+1 pt` bonus `"✨ Scavo Pulito!"`** e avanza alla lastra successiva `indiceLastra + 1`!
3. **Punteggio e Spareggio Finale**:
   - Punteggio di classifica = `punti + repertiEstratti * 0.01` (a parità di punti vince chi ha riportato alla luce più reperti), `fmt` / dettaglio: `"${punti} pt (${repertiEstratti} reperti)"`.

---

## 3. Rendering TV 1920×1080 e Segretezza Anti-Sbirciata — `public/games/scavo/host.js`

1. **Regola di Segretezza sulla TV Pubblica**:
   - Poiché tutti scavano la stessa serie di lastre `#1, #2, #3…`, **la TV NON deve disegnare la griglia `16×12` con la posizione esatta delle dinamiti e dei reperti di ciascuno** (altrimenti chi è indietro spierebbe sulla TV dove stanno le trappole della `Lastra #2`!).
2. **Scena Archeologica Spettacolare in `ctx.griglia`**:
   - Sfondo notturno/desertico della Valle dei Re (`#1c1208` → `#3b2110`) con piramidi stilizzate, `ctx.barraTempo` in alto e banner dorato **`🌟 CAMERA DEL FARAONE! SCARABEI D'ORO EXTRA!`** negli ultimi `12 s`.
   - Disponi le postazioni dei `3..16` giocatori con `ctx.griglia(n, 48, 96, W - 96, H - 124, { rapporto: 1.35, spazio: 16 })`.
   - Dentro ogni cella giocatore disegna:
     - Cornice col colore del giocatore, nome, badge **`Lastra #${k + 1}`**, corona `👑` sul leader attuale e punteggio grande in alto a destra;
     - **La Mensola del Museo** in alto nella cella: tutti i reperti già estratti (`🏺`, `👑`, `🪲`) allineati come trofei luccicanti!
     - **L'Avatar Esploratore** (`ctx.avatar`) davanti a un blocco di parete egizia con barra d'avanzamento della lastra corrente (`repertiTrovati / repertiTotaliLastra`):
       - Quando piccona: l'avatar dà il colpo (`pose: 'pugno'`), spuntano schegge di pietra e suona `ctx.sfx.tic()` / `ctx.sfx.colpo(0.4)`;
       - Quando spazzola: ondeggia concentrato in una nuvoletta di sabbia dorata;
       - Quando estrae un reperto: il gioiello salta fuori brillante sopra la parete (`pose: 'cheer'`, `ctx.sfx.moneta()`, stelline `ctx.fx.particelle` e scritta `+2` / `+3` / `+5`!);
       - Quando fa esplodere una dinamite: `ctx.sfx.boom()`, lampo rosso/nero nella sua cella, nuvola di fuliggine e avatar stordito (`pose: 'hit'`, `espr: 'stordito'`) per `1,5 s` con scritta `💥 -2`!
   - Manda `ctx.vista` già in `crea(ctx)` con `{ seme, fase: 'attesa' }` (e `{ seme, fase: 'via', cameraFaraone }` in `inizia()`), e rispetta la piena compatibilità con `test/giochi.test.mjs` (zero `window`).

---

## 4. Maschera Tattile a Zero Latenza e Feedback iOS — `public/games/scavo/phone.js`

1. **Predizione Locale Istantanea + Sincronizzazione Host**:
   - Ricevuto `{ seme }` da `vista`, `phone.js` genera localmente la propria lastra corrente con lo stesso `generaLastra(seme, k, cameraFaraone)` di `regole.js`! Così quando il dito strofina la sabbia, **i granelli spariscono istantaneamente a 60/120 fps sotto il polpastrello (latenza percepita = `0 ms`)**, mentre i pacchetti `{ p: [cx, cy] }` (picconata) e `{ s: [idx...] }` (celle spazzolate, inviate ogni `50 ms`) tengono sincronizzato l'host autorevole (che conferma estrazioni, esplosioni e cambi lastra con `messaggio(...)`).
2. **Distinzione Naturale con Un Solo Dito (`Tap` = Piccone vs `Drag` = Spazzola)**:
   - Barra superiore compatta: `🏺 Punti: X · Lastra #1` + legenda rapida `⛏️ Tocca = Roccia · 🖌️ Strofina = Sabbia`.
   - Area centrale con `api.widgets.canvasPieno` (`rapporto 4:3` centrato, grande il massimo possibile sia in verticale sia in orizzontale!):
     - **Fondo della lastra**: pietra geroglifica scura su cui sono disegnati nitidamente i reperti (`🏺` terracotta/oro, `👑` oro/zaffiro, `🪲` smeraldo/oro brillante) e le **`🧨 Dinamiti`** (candelotti rosso acceso con strisce gialle di pericolo e scintilla animata sulla miccia, così appena ne scopri anche solo **1 o 2 quadratini** sotto la sabbia riconosci subito il pericolo rosso!).
     - **Sopra il fondo, disegna le celle coperte**:
       - `strato === 1` (**Sabbia**): texture calda giallo-ocra (`#eab308` / `#ca8a04`) con puntini sabbiosi e bordino morbido attorno alle celle già scavate;
       - `strato === 2` (**Roccia**): blocchi grigio-pietra (`#64748b` / `#475569`) con crepe scure e rilievo smussato così si distinguono a colpo d'occhio dalla sabbia!
   - **Riconoscimento del Gesto**:
     - `pointerdown` in `(x0, y0)` a `t0`: registra il puntatore con `cattura`.
     - `pointermove` (usando `eventiFusi(e)`!): se `Math.hypot(x - x0, y - y0) > 14`, passa a modalità **🖌️ Spazzola** e pulisce tutte le celle `strato === 1` toccate dal polpastrello (raggio `~0.65` celle), generando granelli di sabbia animati sul canvas! Se passa su `strato === 2`, mostra un piccolo rimbalzo `"🪨 Tocca per spaccare la roccia!"`.
     - `pointerup`: se non era entrato in modalità Spazzola e `performance.now() - t0 < 280`, esegue una **⛏️ Picconata** sulla cella `(cx, cy)` con `api.vibra(20)` + effetto d'impatto a stella bianca sul punto toccato!
3. **Feedback iOS**:
   - Reperto estratto: `api.vibra([25, 30, 50])` + banner dorato `"+3 👑 Maschera d'Oro!"`;
   - Dinamite scoperta parzialmente (`1..4` celle): bordo giallo d'allerta `"⚠️ ATTENTO! Dinamite lì sotto!"`;
   - Esplosione: `api.vibra([120, 40, 160])` + overlay fumoso `"💥 BOOM! -2 pt (1,5 s)"` durante lo stordimento.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Implementa in `bot(id, dt)` un **unico cervello semplice, onesto e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile (niente `cpu.livello`, `cpu.per` o `cpu.tra`). Marca esplicitamente il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Logica consigliata (onesta: il bot guarda solo `strato` e ciò che è già scoperto in `strato === 0`, mai gli oggetti ancora coperti!):
- Se `g.blocco > 0`, attende. Agisce a piccoli passi ogni `0.13–0.20 s` (`m.t -= dt`):
  1. Se vede almeno una cella già scoperta (`strato === 0`) che appartiene a un **reperto buono** non ancora estratto, cerca una cella adiacente ancora coperta (`strato > 0`) per continuare a liberarlo!
  2. Altrimenti sceglie una cella coperta casuale della lastra che **non** sia adiacente a una cella già scoperta contenente `dinamite` (con un `15%` di probabilità di disattenzione umana in cui ignora la prudenza, così ogni tanto anche i bot saltano per aria!).
  3. Se la cella scelta ha `strato === 2` (roccia), invia una picconata `{ p: [c, r] }`; se ha `strato === 1` (sabbia), invia una spazzolata `{ s: [...] }` di `2–4` celle di sabbia contigue!

---

## 6. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: aggiungi `'scavo'` a `ELENCO` e `'scavo'` a `CONTROLLI`.
2. **`LEGGIMI.md`**:
   - Aggiungi `🏺 Scavo Faraonico` nella lista **BOT DA CREARE / CALIBRARE** marcandolo esplicitamente **`una sola difficoltà`**;
   - Aggiungi la riga nella tabella dei minigiochi, la sottosezione descrittiva (con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`) e `test/scavo.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**:
   - Aggiungi la scheda tecnica di `🏺 Scavo Faraonico (scavo)` in fondo alla **Sezione 2** marcandolo **`una sola difficoltà`**;
   - Inserisci `'scavo'` nella **Matrice della Sezione 3** e aggiorna/rimuovi il punto corrispondente negli "Spazi Creativi Aperti" (*Sfregamento / Cancellazione "Gratta / Pulisci / Scava" su maschera canvas*);
   - Nella **Sezione 4**, cambia lo stato di `prompts-minigiochi/08-scavo.md` da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test unitari `test/scavo.test.mjs`**:
   - Verifica determinismo di `generaLastra(seme, k)` (stessa identica lastra per tutti) e assenza di sovrapposizioni tra reperti e dinamiti;
   - Verifica che `applicaSpazzolata` pulisca la sabbia (`1 → 0`) ma **non** la roccia (`2`), mentre `applicaPicconata` rompa la roccia (`2 → 1`);
   - Verifica estrazione automatica del reperto all'`80%` di scoperta, mancata esplosione di una dinamite scoperta solo in `1–4` celle, esplosione (`-2 pt`, mai sotto `0`, blocco `1.5 s`) a `>= 5` celle o su picconata diretta, e passaggio automatico alla lastra `#(k+1)` con bonus *Scavo Pulito*.
5. **Verifica completa**:
   - Esegui `node --test test/scavo.test.mjs`, `GIOCHI=scavo node --test test/giochi.test.mjs` (3, 8 e 16 bot) e `npm test` completo (100% verde).
   - Avvia il server (`npm start`), apri `/schermo` nel browser, osserva una partita con i bot verificando postazioni, reperti estratti sulla mensola, esplosioni e finale *Camera del Faraone*, poi ferma il server.
````
