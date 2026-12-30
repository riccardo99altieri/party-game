# Prompt per AI — Nuovo Minigioco 7: 🏎️ Tutto di Traverso (`derapata`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🏎️ Tutto di Traverso** (`id: 'derapata'`), una gara arcade top-down tipo *Micro Machines / Super Off-Road* da 3 a 16 kart sullo stesso schermo TV, con un **controller fantasioso a due pedali (`⬅️` / `➡️` a tutto schermo, zero bisogno di guardare il telefono)**: il kart accelera da solo, un pollice curva, e **premendo TUTTI E DUE i pollici insieme mentre sei in curva intraversi il kart in DERAPATA**, caricando le scintille blu e oro sotto le gomme per schizzare via col **Mini-Turbo**!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/filo/percorso.js` (costruzione deterministica di spline Catmull-Rom morbide);
   - `public/games/lumache/host.js` e `public/games/pollici/host.js` (chiusura gara: conto alla rovescia finale dopo il 1° classificato e ordinamento dei restanti per avanzamento);
   - `public/games/sumo/host.js` (urti fisici elastici divertenti e particelle/scintille);
   - `public/games/capro/host.js` (esempio di `bot(id, dt)` a **una sola difficoltà**);
   - `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-derapata`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano**, **senza alcuna dipendenza npm** e **senza mai usare `window`** in `regole.js` o `host.js` (né giroscopio/accelerometro sul telefono: siamo in HTTP locale senza HTTPS!).

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/derapata/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'derapata',
  nome: 'Tutto di Traverso',
  emoji: '🏎️',
  colore: '#ef4444',
  descrizione: 'Sterza coi due pollici, premi tutti e due insieme in curva per derapare e scatena il Mini-Turbo!',
  comeSiGioca: [
    'Il kart accelera da solo: tieni premuto a SINISTRA o a DESTRA sul telefono per curvare',
    'Mentre curvi, premi ANCHE l’altro pollice (tutti e due insieme!) per DERAPARE e caricare scintille blu e oro!',
    'Rilascia il pollice esterno per schizzare col Mini-Turbo: evita le macchie d’olio, vince chi finisce 3 giri!',
  ],
  controllo: 'pedali',
  crea,
};
```

In `public/games/index.js` aggiungi `'derapata'` in `ELENCO` e registra in `CONTROLLI`:
```js
pedali: { emoji: '🏎️', nome: 'Due pedali e derapata' },
```

### Perché questo controllo touch è geniale in salotto
- **Tatto cieco al 100%, occhi fissi sulla TV**: tutta la metà sinistra del telefono è il pedale `⬅️`, tutta la metà destra è il pedale `➡️` (funziona benissimo sia impugnato in orizzontale come un volante/console portatile sia in verticale!).
- **La Derapata alla Mario Kart con 2 pollici**:
  1. Imposti la curva tenendo premuto un pollice (es. `⬅️` per curvare a sinistra).
  2. Senza alzare `⬅️`, appoggi **anche `➡️`** (`sx && dx`): il retrotreno del kart parte di traverso lasciando due strisce nere sull'asfalto e stringendo la traiettoria!
  3. Dopo `0,50 s` di derapata scattano le **🔹 Scintille Blu** (Mini-Turbo); dopo `1,15 s` scattano le **🔸 Scintille Oro** (Super Mini-Turbo)!
  4. Appena alzi il secondo pollice all'uscita della curva, **FIAMMATA!** Il kart schizza in avanti con uno scatto di velocità (e se sperona qualcuno durante il Turbo Oro lo spinge via!).

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/derapata/regole.js`

Mantieni `regole.js` 100% puro (zero canvas, zero rete, zero `window`) ed esporta:

1. **Circuito Chiuso a "Biscotto / Chicane" in coordinate virtuali `1920×1080`**:
   - Definisci `8–10` punti di controllo chiusi dentro `[210..1710] × [190..950]` che formino un circuito spettacolare e larghissimo con **curve in entrambi i versi** (es. lungo rettilineo del traguardo in basso verso destra → ampia curva parabolica a sinistra in salita → curva a destra che scende nella chicane centrale a S → tornante ampio a sinistra che riporta sul rettilineo!).
   - Interpola con spline Catmull-Rom periodica chiusa e campionala in `N_CAMPIONI = 360` punti ad arco d'asfalto uniforme (`LUNGHEZZA_PISTA ≈ 3400–3800` unità/px, mezza larghezza carreggiata `MEZZA_PISTA = 96`, quindi pista larga ben `192 px`!).
   - Precalcola per ogni campione `{ x, y, tx, ty, nx, ny, s }` e fornisci `proiettaSuPista(pista, x, y)` che trova l'ascissa curvilinea `s in [0, L)`, la distanza laterale firmata `d` dalla linea centrale e la normale verso l'interno pista (ottimizzata cercando nell'intorno dell'ultimo indice noto del kart così costa `O(1)` a 60 fps × 16 kart!).
2. **Equità Totale da 3 a 16 Giocatori (Zero vantaggio di griglia!)**:
   - **Distanza identica al millimetro**: posiziona i `3..16` kart sul rettilineo di partenza attorno a `s = 0` (1 fila fino a 5 kart, 2–3 file compatte fino a 16 kart), salvando su ciascun kart il suo `sIniziale` esatto. L'avanzamento continuo `sAccumulato` si aggiorna sommando `deltaS` (gestendo il wrap-around `0 ↔ L` e impedendo i giri contromano!), e i giri percorsi sono **`giri = (sAccumulato - sIniziale) / L`**: ogni singolo giocatore deve percorrere **esattamente `GIRI_TOT = 3.000` giri effettivi** dal proprio punto di partenza!
   - **Partenza Fantasma (`T_FANTASMA = 2.0 s`)**: nei primi `2,0 s` dal `"VIA!"` i kart non collidono tra loro (semitrasparenti in partenza), così nessuno rimane imbottigliato allo scatto iniziale neanche in 16!
3. **Fisica del Kart, Derapata e Mini-Turbo**:
   - `VEL_BASE = 295` px/s, accelerazione fluida verso la velocità target.
   - Input del kart: `{ sx: boolean, dx: boolean }` più memoria dell'ordine di pressione:
     - Quando passa da nessun pedale a solo `sx`: `dirCurva = -1`; da nessun pedale a solo `dx`: `dirCurva = +1`.
     - **Sterzata normale** (solo `sx` oppure solo `dx`): `kart.ang += dir * STERZO_NORM * dt` (`STERZO_NORM = 2.45` rad/s). Se il kart era in `inDerapata === true`, **rilasciare uno dei due pedali termina la derapata e scatena il Mini-Turbo** corrispondente a `livelloCarica` (`1` → `VEL_BASE * 1.34` per `0.95 s`; `2` → `VEL_BASE * 1.54` per `1.45 s`)!
     - **Derapata (`sx && dx` premuti insieme)**:
       - Se `inDerapata` era `false` e il kart aveva una direzione di curva attiva `dirCurva !== 0` (o stava sterzando negli ultimi `0.18 s`), entra in `inDerapata = true` con `versoDerapata = dirCurva` e `tDerapata = 0`!
       - Durante `inDerapata`: il kart curva nella direzione `versoDerapata` a `STERZO_DRIFT = 2.85` rad/s (con l'angolo visivo della carrozzeria intraversato di `versoDerapata * 0.46` rad e un leggero vettore di scivolata laterale), velocità `0.94 * VEL_BASE`, e `tDerapata += dt`:
         - `tDerapata >= 0.50` → `livelloCarica = 1` (Scintille Blu 🔹)
         - `tDerapata >= 1.15` → `livelloCarica = 2` (Scintille Oro 🔸)
       - Se invece `sx && dx` sono premuti a ruote dritte (`dirCurva === 0`), il kart **frena** dolcemente (`0.55 * VEL_BASE`) senza derapare.
   - **Cordoli / Muri Esterni (Mai incastri!)**:
     - Se `|d| > MEZZA_PISTA - R_KART` (`R_KART = 19`): riporta il kart dentro il bordo pista, allinea dolcemente il vettore velocità verso la tangente della pista (`sfx.colpo(0.4)`), riduci la velocità al `58%` e azzera `inDerapata / tDerapata` (toccare il muro spegne la carica del drift, premiando chi derapa pulito!).
   - **Elementi in Pista da `seeded(seme)`**:
     - `4` **Pedane Turbo `⚡`** distribuite nei tratti veloci: passarci sopra dà un boost immediato (`1.42 * VEL_BASE` per `0.85 s`).
     - `4` **Macchie d'Olio `🛢️`** fuori dalla traiettoria ideale (ma pericolose per chi allarga troppo!): toccarne una infligge `tTestacoda = 0.70 s` (velocità al `45%`, carrozzeria che ruota di `TAU` con avatar `espr: 'stordito'`, carica drift persa — tranne chi è già in **Super Mini-Turbo Oro**, che ci sfreccia sopra immune!).
   - **Ultimo Giro & Fine Gara**:
     - `DURATA_MAX = 75` s. Quando il 1° kart inizia il 3° giro (`giri >= 2.0`), scatta **`🔥 ULTIMO GIRO!`** e compaiono `2` Stelle Turbo extra in pista!
     - Quando il 1° kart taglia `giri >= 3.0`, registra `tArrivo` e apre il conto alla rovescia finale **`T_CHIUSURA = 12.0 s`** (`"🏁 ULTIMI 12 SECONDI!"`).
     - `classificaFinale(mondo)`: ordina prima chi ha tagliato il traguardo per `tArrivo` crescente (`fmt: "🏁 44,2 s"`), poi chi non ha completato i 3 giri per `giri` decrescente (`fmt: "2,7 giri"`).

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/derapata/host.js`

1. **Stadio Motoristico Top-Down Spettacolare**:
   - Prato verde scuro da autodromo con tribune stilizzate agli angoli; disegna la pista campionata a strati (puoi pre-renderizzare il tracciato statico su un canvas offscreen creato con `document.createElement('canvas')` una volta sola per andare a 60 fps fissi!):
     - **Cordoli bianco-rossi** esterni ed interni (`lineWidth = MEZZA_PISTA * 2 + 22`),
     - **Asfalto grigio antracite** (`#27272a`) con linea tratteggiata centrale chiara e grande **Arco a Scacchi Bianco-Nero** sul traguardo `s = 0`!
   - Disegna un buffer leggero di **segni di gomma sull'asfalto** (ultimi ~180 segmenti lasciati dai kart in derapata o testacoda, che sfumano piano).
   - Disegna le **Pedane `⚡`** (frecce luminose ciano/gialle animate) e le **Macchie d'Olio `🛢️`** (pozza viola/nera iridescente).
2. **Kart + Teste Personalizzate degli Avatar**:
   - Ogni giocatore guida un **Go-Kart vettoriale** verniciato col suo `p.colore` (4 gomme nere, alettone posteriore, musetto arrotondato orientato secondo `ang + angDerapata`) con dentro la sua testa disegnata tramite **`ctx.testa(g, p.av, 0, -2, 16, { espr })`** (`'stordito'` in testacoda, `'felice'` in Mini-Turbo, `'arrabbiato'` nelle sportellate) e `ctx.etichetta` compatta o badge posizione sopra/sotto!
   - **Feedback visivo chiarissimo del Drift**:
     - In derapata senza carica: sbuffi di fumo bianco dalle gomme posteriori;
     - `livelloCarica === 1`: **archi di scintille BLU brillanti** (`#38bdf8`) dietro le ruote posteriori;
     - `livelloCarica === 2`: **scintille ORO giganti** (`#facc15` + `#ffffff`);
     - In Mini-Turbo attivo: doppia **fiammata arancio/azzurra** dagli scarichi (`ctx.sfx.whoosh()`) e scia di velocità!
   - **HUD in alto**: `ctx.barraTempo` (mostra il tempo totale o i `12 s` finali lampeggianti in rosso dopo il primo arrivo!) + classifica live dei primi posti / badge `🔥 ULTIMO GIRO!`.
   - Manda `ctx.vista` già in `crea(ctx)` e rispetta la compatibilità Node.js di `test/giochi.test.mjs` (zero `window`).

---

## 4. Ergonomia Touch a Due Pedali e Feedback iOS — `public/games/derapata/phone.js`

- **Intero schermo = 2 Pedali Giganti Impossibili da Mancare** (layout orizzontale `display: flex; flex-direction: row` che funziona alla grande sia tenendo il telefono in orizzontale a due mani, sia in verticale coi due pollici):
  - Barra superiore sottile col colore giocatore `api.io.colore`: mostra `🏁 Giro 1/3 · Pos: 3°` e al centro la **Spia della Derapata** (`"Premi ⬅️+➡️ in curva per il TURBO!"` → diventa blu pulsante `"🔹 TURBO PRONTO! Rilascia!"` → diventa oro fiammeggiante `"🔸 SUPER TURBO! RILASCIA!"`).
  - Sotto, un'unica area multi-touch (`touch-action: none`) divisa visivamente in due grandi pedali:
    - Metà sinistra: **`⬅️ STERZA SX`**
    - Metà destra: **`➡️ STERZA DX`**
  - **Gestione Multi-Touch Robusta**: tieni una `Map` `puntatoriAttivi` (`pointerId -> 'sx' | 'dx'`). Su `pointerdown`, `pointermove`, `pointerup`, `pointercancel` aggiorna la mappa in base a `x < rect.width / 2 ? 'sx' : 'dx'`. Calcola `sx = almenoUnPuntatoreSx`, `dx = almenoUnPuntatoreDx`; ogni volta che `(sx, dx)` cambia, invia subito `api.invia({ sx: sx ? 1 : 0, dx: dx ? 1 : 0 })` e illumina i pedali premuti (quando entrambi sono premuti, accendi un bordo neon intorno a tutto lo schermo!).
- **Feedback `messaggio(d)` compatibile iOS** (`api.vibra` sempre abbinato a lampo/testo visivo!):
  - `{ carica: 1 }` → `api.vibra(16)` + barra blu elettrica `"🔹 MINI-TURBO CARICO!"`;
  - `{ carica: 2 }` → `api.vibra([20, 25, 35])` + barra oro brillante `"🔸 SUPER TURBO CARICO!"`;
  - `{ turbo: 1 | 2 }` → `api.vibra(30)` + lampo `"🔥 TURBOOO!"`;
  - `{ olio: 1 }` → `api.vibra([70, 30, 70])` + avviso `"🛢️ TESTACODA!"`;
  - `{ giro, pos, arrivato }` → aggiorna giro, posizione o schermata `"🏁 ARRIVATO X°!"`.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Implementa in `bot(id, dt)` un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile (niente `cpu.livello`, `cpu.per` o `cpu.tra`). Marca esplicitamente il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

Logica consigliata (`O(1)` al frame, ~25 righe):
- Se il kart ha già tagliato il traguardo, rilascia i pedali.
- Ogni `0.08 s` guarda il punto della centerline a `sTarget = (kart.s + 135 + m.offsetCorsia) % L` (con un piccolo `offsetCorsia` casuale `[-35, +35]` cambiato ogni pochi secondi così i 16 bot non seguono tutti lo stesso binario al pixel!).
- Calcola `diff = angDiff(kart.ang, Math.atan2(pTarget.y - kart.y, pTarget.x - kart.x))`.
- Se sta già derapando (`kart.inDerapata`): mantiene `{ sx: 1, dx: 1 }` finché `|diff| > 0.20` e `kart.tDerapata < m.durataDriftTarget` (pescata tra `0.65` e `1.30 s`), poi rilascia il pedale opposto per far scattare il Mini-Turbo!
- Altrimenti: se `diff < -0.10` preme `sx = 1`; se `diff > 0.10` preme `dx = 1`; e se nel fotogramma successivo `|diff| > 0.36` (curva decisa!), aggiunge anche il secondo pedale per innescare la derapata!

---

## 6. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: aggiungi `'derapata'` a `ELENCO` e `'pedali'` a `CONTROLLI`.
2. **`LEGGIMI.md`**:
   - Aggiungi `🏎️ Tutto di Traverso` nella lista **BOT DA CREARE / CALIBRARE** marcandolo esplicitamente **`una sola difficoltà`**;
   - Aggiungi la riga nella tabella dei minigiochi, la sottosezione dedicata (con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`) e `test/derapata.test.mjs` nella lista dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**:
   - Aggiungi la scheda tecnica di `🏎️ Tutto di Traverso (derapata)` in fondo alla **Sezione 2** marcandolo **`una sola difficoltà`**;
   - Inserisci `'derapata'` nella **Matrice della Sezione 3** e aggiorna/rimuovi il punto corrispondente negli "Spazi Creativi Aperti" (*Guida / Derapata su circuito top-down*);
   - Nella **Sezione 4**, cambia lo stato di `prompts-minigiochi/07-derapata.md` da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test unitari `test/derapata.test.mjs`**:
   - Verifica che la pista sia un anello chiuso continuo e che per 3, 8 e 16 giocatori ogni kart debba percorrere la stessa identica distanza `3 * L` per finire i 3 giri;
   - Verifica sterzata `sx`/`dx`, innesco della derapata con `sx && dx` in curva, carica delle soglie `livelloCarica = 1` (`0.50 s`) e `2` (`1.15 s`) e attivazione del Mini-Turbo al rilascio del pedale esterno;
   - Verifica contenimento nei muri (nessun kart esce dalla pista), testacoda sull'olio, boost sulle pedane e ordinamento di `classificaFinale`.
5. **Verifica completa**:
   - Esegui `node --test test/derapata.test.mjs`, `GIOCHI=derapata node --test test/giochi.test.mjs` (3, 8 e 16 bot) e `npm test` completo (100% verde).
   - Avvia il server (`npm start`), apri `/schermo` nel browser, osserva una gara completa con i bot verificando derapate, scintille blu/oro, fiammate turbo e traguardo, poi ferma il server.
````
