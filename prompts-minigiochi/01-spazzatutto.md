# Prompt per AI — Nuovo Minigioco 1: 🌀 Spazzatutto (`spazzatutto`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🌀 Spazzatutto** (`id: 'spazzatutto'`), un gioco d'arena di sopravvivenza 2.5D con **controllo classico arcade sul telefono (Joystick + pulsante SALTA)** e occhi fissi sulla TV.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md`, la sezione **"Per chi sviluppa"** di `LEGGIMI.md` e `test/bench/SPECIFICA.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/sumo/host.js` e `public/games/sumo/phone.js` (arena rotonda in prospettiva 2.5D, fisica d'urto e caduta in acqua, layout pad telefono joystick + bottone);
   - `public/games/librone/regole.js` e `public/games/librone/host.js` (separazione pulita della logica pura in `regole.js`, spintarelle morbide `separa`, testabilità);
   - `test/giochi.test.mjs` (come vengono simulati i giochi in Node.js con 3, 8 e 16 bot).
3. Se lavori con git in gruppo, segui il flusso di `CLAUDE.md`: aggiorna `main` e crea un branch dedicato (es. `<nome>/gioco-spazzatutto`), senza mai committare su `main`. Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano** e **senza alcuna dipendenza npm**.

---

## 1. Idea e Spirito del Gioco (Stile Mario Party / Total Wipeout)

Tutti i giocatori (da 3 a 16) si trovano su una grande **piattaforma rotonda imbottita sospesa sull'acqua**. Al centro della piattaforma c'è un grosso rotore meccanico da cui partono due bracci girevoli:
1. **🔴 Braccio Rosso (BASSO — rasoterra)**: gira fin dall'inizio. Spazza i piedi: per superarlo senza farsi colpire bisogna premere **🦘 SALTA!** col giusto tempismo!
2. **🔵 Braccio Blu (ALTO — ad altezza testa)**: si accende ed entra in rotazione dopo i primi `10 secondi`, girando **nel verso opposto** a quello rosso! Chi resta a terra ci passa sotto indenne, ma **chi è in salto mentre passa il braccio blu viene centrato in pieno in aria!**

### Perché serve combinare Joystick + Salto ("La Forbice")
Poiché il braccio rosso (basso) e quello blu (alto) ruotano in versi opposti, due volte a ogni giro si incrociano formando una **forbice mortale**: nel punto in cui passano contemporaneamente non ci si salva né restando a terra (ti prende il rosso) né saltando (ti prende il blu)! I giocatori devono quindi **guardare la TV, prevedere dove si chiuderà la forbice e spostarsi col joystick** verso una zona libera della pedana dove i due bracci passano separati.

### Fisica divertente e mai frustrante
- **Un colpo non uccide sul colpo al centro**: essere colpiti da un braccio imprime una forte **spinta fisica** (sia tangenziale nel verso del braccio sia radiale verso l'esterno) + `0.45 s` di stordimento (`pose: 'hit'`) e `0.55 s` di immunità ai bracci per evitare multi-hit nello stesso frame.
- **Compromesso Rischio/Spazio**:
  - Vicino al **centro** hai tanto spazio alle spalle prima di finire in acqua se vieni colpito, ma c'è un pilone centrale solido che non puoi attraversare, la circonferenza è corta (quindi l'ingombro angolare dei bracci lascia pochissimo margine dalla forbice) e c'è la calca degli altri giocatori (`separa` + urti elastici quando qualcuno vola via!).
  - Vicino al **bordo** hai molto più arco libero per correre lontano dagli incroci, ma un singolo colpo di braccio (o la carambola di un amico colpito!) ti spedisce dritto in acqua (`SPLASH!`).
- **Escalation fino a 75 secondi**:
  - `0–10 s`: solo il Braccio Rosso basso, velocità moderata (tutti imparano a saltare).
  - `10–35 s`: dal rotore esce con un effetto sonoro (`sfx.whoosh()`) anche il Braccio Blu alto in senso opposto; la velocità angolare cresce gradualmente.
  - `35–75 s`: ogni ~10–12 s il motore centrale fa **scintille gialle per `1.1 s` di preavviso** e poi esegue uno **"Scatto Turbo"** di `1.8 s` (o inverte il verso di uno dei bracci dopo una breve frenata leggibilissima!). Inoltre da `45 s` a `70 s` l'anello esterno della piattaforma sprofonda gradualmente in acqua riducendo il raggio sicuro fino al `62%` di quello iniziale.
- **Vittoria e Classifica**: partita da massimo `75 secondi`. Quando un giocatore supera il bordo esterno della piattaforma (mentre è a terra o quando ricade oltre il raggio attuale) finisce in acqua ed è eliminato. Vince l'ultimo rimasto asciutto (o a pari merito tutti i sopravvissuti allo scadere dei 75 s); gli eliminati sono ordinati per tempo di sopravvivenza (chi cade più tardi sta più in alto), esattamente come in `sumo`.

---

## 2. Struttura dei File da Creare / Aggiornare

1. `public/games/spazzatutto/regole.js` — logica pura, matematica dell'arena, traiettoria del salto, rotazione dei bracci, collisioni segmento-cerchio + quota `z`, urti e classifica (nessun DOM, nessun `window`, nessun canvas).
2. `public/games/spazzatutto/host.js` — rendering 1920×1080 in prospettiva 2.5D, effetti, suoni, gestione viste/messaggi e IA dei bot (`bot(id, dt)`).
3. `public/games/spazzatutto/phone.js` — controller con joystick fluttuante a sinistra e pulsante **🦘 SALTA!** a destra.
4. `public/games/index.js` — aggiungi `'spazzatutto'` a `ELENCO` e aggiungi in `CONTROLLI` (oppure usa `joystick`, o meglio ancora aggiungi `salto: { emoji: '🦘', nome: 'Joystick e salto' }` in `CONTROLLI`).
5. `test/spazzatutto.test.mjs` — test unitari completi su `regole.js`.
6. `LEGGIMI.md` — aggiungi la riga nella tabella **"I minigiochi"**, una breve sottosezione descrittiva e cita `test/spazzatutto.test.mjs` nella sezione **"Test"**.
7. `ANALISI-MINIGIOCHI.md` — aggiorna il documento vivo seguendo la regola in cima al file: aggiungi la scheda tecnica di `spazzatutto` nella Sezione 2, inseriscilo nella matrice della Sezione 3 e segna `01-spazzatutto.md` come `✅ Implementato` nella Sezione 4.

---

## 3. Specifica Tecnica Dettagliata

### A. `public/games/spazzatutto/regole.js`
Progetta costanti e funzioni pure ben calibrate ed esportate:
- **Costanti**:
  - `DURATA = 75`
  - `R_INIZIO = 480` (o leggermente scalato `Math.min(540, 420 + 8 * n)` tramite funzione `raggioIniziale(n)`), `R_PERNO = 68` (pilone centrale invalicabile), `R_GIOC = 26`
  - `T_BLU = 10` (secondo in cui si attiva il braccio blu alto)
  - `INIZIO_STRINGE = 45`, `FINE_STRINGE = 70`, `FATTORE_MIN = 0.62`
  - **Fisica del Salto**: `V_SALTO = 560`, `GRAVITA = 1750` → durata in aria circa `0.64 s`, altezza massima `zMax ≈ 90`.
    - Soglia di salvataggio dal braccio basso: sei salvo dal braccio rosso se `z >= Z_SOPRA_ROSSO` (es. `28`, così la finestra utile di salto è generosa, ~0,44 s!).
    - Soglia di impatto col braccio alto: il braccio blu ti colpisce **solo se sei in aria** con `z >= Z_TOCCA_BLU` (es. `24`). Chi ha `z === 0` passa sempre sotto il braccio blu!
  - **Bracci**: spessore `R_BRACCIO = 20`; lunghezza dal bordo del perno fino a `raggioArena + 25`.
    - Velocità angolare base del rosso: parte da `1.05 rad/s` e sale fino a `1.85 rad/s`; il blu parte a `T_BLU` da `-0.95 rad/s` fino a `-1.65 rad/s` (velocità leggermente diverse così il punto di incrocio a forbice **si sposta ad ogni giro** e nessuno può restare fermo in un punto "sicuro" per tutta la partita!).
    - **Eventi motore (`creaProgrammaMotore(seme)`)**: con `seeded(seme)` genera scatti turbo prevedibili (`avviso` di `1.1 s`, `turbo` di `1.8 s` con moltiplicatore `1.45×`) da `35 s` in poi.
- **Funzioni pure da esportare**:
  - `creaStatoArena(n, seme)`
  - `raggioArena(r0, t)` — raggio attuale della piattaforma al tempo `t`.
  - `statoBracci(stato, t)` — angoli, velocità angolari, se il blu è attivo (`kBlu` da 0 a 1 per l'estensione graduale tra `10 s` e `11.2 s`), se c'è preavviso turbo o turbo attivo, e gli **angoli dei prossimi incroci a forbice** (utilissimi sia per disegnare un sottile indicatore d'allerta sia per la logica tattica pulita).
  - `distanzaDaBraccio(px, py, angolo, rMax)` — distanza punto-segmento dal centro `(0,0)` a `(cos(a)*rMax, sin(a)*rMax)`.
  - `passoGiocatore(q, dt, rAttuale)` — movimento 2D con accelerazione morbida e attrito (controllo ridotto se `q.stordito > 0` o leggermente ridotto in aria `0.75`), integrazione verticale `z` e `vz`, spinta fuori dal pilone centrale `R_PERNO + R_GIOC`, controllo caduta in acqua (`Math.hypot(q.x, q.y) > rAttuale + R_GIOC * 0.35 && q.z <= 4`).
  - `salta(q)` — avvia il salto solo se `q.vivo && q.z === 0 && q.stordito <= 0`.
  - `collisioniGiocatori(giocatori, dt)` — separazione morbida quando camminano vicini + urto elastico (trasferimento d'impulso tipo `sumo`) se uno dei due è stato appena sbalzato da un braccio (`q.volo > 0`).
  - `controllaBracci(giocatori, bracci, rAttuale)` — verifica collisione con braccio rosso (`z < Z_SOPRA_ROSSO`) e braccio blu (se attivo e `z >= Z_TOCCA_BLU`), rispettando `q.immune <= 0`; applica l'impulso di spinta e restituisce la lista dei colpi avvenuti nel frame (per suoni, particelle e vibrazione sul telefono).
  - `calcolaGruppi(giocatori)` — restituisce `{ gruppi, dettagli }` per `ctx.fine(...)` (vivi al 1° posto a pari merito, eliminati ordinati per `caduta` decrescente con pareggio entro `0.05 s`).

### B. `public/games/spazzatutto/host.js` (Canvas 1920×1080)
- **Metadati export default**:
  - `id: 'spazzatutto'`, `nome: 'Spazzatutto'`, `emoji: '🌀'`, `colore: '#06b6d4'`
  - `descrizione: 'Salta il braccio basso, passa sotto quello alto e scappa dagli incroci!'`
  - `comeSiGioca`: 3–4 regole brevi e chiarissime.
  - `controllo: 'salto'` (o la chiave aggiunta in `CONTROLLI`).
- **Resa Visiva 2.5D Chiara e Leggibile**:
  - Usa una proiezione prospettica schiacciata (`SY = 0.68`, centro in `(960, 585)`), così l'altezza del salto `z` si vede benissimo in verticale (`screenY = CY + y * SY - z`) mentre **l'ombra scura dell'avatar resta disegnata sul pavimento** in `(CX + x, CY + y * SY)` rimpicciolendosi un filo con `z`! Questo è fondamentale per far capire a colpo d'occhio dove ci si trova sul piano mentre si salta!
  - **Acqua animata** attorno con onde concentriche, boe colorate e spruzzi (`sfx.splash()`, `fx.particelle(...)`) quando qualcuno cade.
  - **Piattaforma**: spicchi colorati alternati stile game-show TV, anello esterno tratteggiato che lampeggia prima di sprofondare dopo i 45 s.
  - **Ordine di disegno (pittore / depth-sorting per `y`)**:
    - Disegna correttamente in ordine di profondità gli avatar, il pilone centrale, il **Braccio Rosso** (basso, cilindrico con cuscinetti imbottiti rossi/bianchi e ombra netta a terra) e il **Braccio Blu** (alto, sollevato di `~65 px` sopra la propria ombra proiettata sul pavimento, così l'occhio distingue **immediatamente** quale braccio è rasoterra e quale è ad altezza testa!).
    - Usa `ctx.avatar(..., { pose: q.stordito > 0 ? 'hit' : q.z > 2 ? 'jump' : vel > 40 ? 'run' : 'idle', ombra: false })` (disegnando tu l'ombra a terra a quota `z = 0`!).
    - Quando il motore centrale sta per fare uno **Scatto Turbo**, fai tremare il perno, emetti scintille gialle e mostra un avviso chiaro (`⚡ TURBO!`).
  - **Attenzione ai test Node.js**:
    - Non usare mai `window` in `host.js` o `regole.js`.
    - Manda `ctx.vista(...)` già all'avvio in `crea(ctx)` (e aggiornala quando un giocatore cade in acqua).
    - Assicurati che `disegna(g)` funzioni sia prima di `inizia()` (durante il `3, 2, 1`) sia nei 20 fotogrammi dopo `ctx.fine(...)`.

### C. `public/games/spazzatutto/phone.js`
- Layout pulito da controller "occhi sulla TV" (ispira lo stile a `public/games/sumo/phone.js`):
  - Barra di stato in alto (`🌀 Salta il ROSSO · Passa sotto il BLU!`, numero di giocatori ancora in piedi).
  - A sinistra (`flex: 1.35`): `api.widgets.joystick(elJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Muoviti qui' })`.
  - A destra (`flex: 1`): grande pulsante rotondo `api.widgets.pulsante` con `🦘<br>SALTA!` che invia `api.invia({ s: 1 })` al `pointerdown` con `api.vibra(18)` e feedback visivo immediato.
  - Quando riceve un messaggio di colpo (`{ colpo: 1 }`), vibra (`api.vibra([70, 30, 70])`) e lampeggia un avviso visivo (`😵 Spazzato!`, così anche su iPhone dove `vibra` non ha effetto c'è feedback chiaro).
  - Quando il giocatore cade in acqua (`v.vivo === false`), mostra `.tel-msg` con `💦 SPLASH!`, posizione raggiunta e invito a fare il tifo.
  - Ricorda `joy.distruggi()` in `smonta()`.

### D. Bot CPU Onesti e Umani (`bot(id, dt)`)
Segui rigorosamente `test/bench/SPECIFICA.md` usando `const cpu = ctx.cpu(id)`:
- **Nessun trucco**: la CPU legge gli angoli e le velocità dei bracci con un piccolo ritardo percettivo (`ritardo = cpu.per(0.24, 0.16, 0.10)`) e rumore angolare.
- **Posizionamento (Joystick)**:
  - Individua dove i due bracci si incroceranno a forbice: `🔥 Difficile` si sposta con largo anticipo lontano dalla bisettrice d'incrocio tenendo un raggio medio ottimale (~55% del raggio, né incollato al perno né sull'orlo); `🙂 Normale` si accorge della forbice un po' più tardi; `🐣 Facile` vaga più distrattamente, ogni tanto resta vicino al bordo o ignora l'incrocio.
- **Tempismo del Salto**:
  - Calcola il tempo all'impatto del Braccio Rosso tenendo conto della durata del salto, aggiungendo un errore temporale `cpu.errore(cpu.per(0.14, 0.08, 0.035))`.
  - **Errore tipico umano sul Braccio Blu**: `🐣 Facile` ogni tanto (`prob ~0.18`) si spaventa vedendo arrivare l'ombra del Braccio Blu e **salta per sbaglio** facendosi colpire in aria! `🙂 Normale` ci casca raramente (`~0.05`), `🔥 Difficile` quasi mai (`~0.01`) e non salta il rosso se vede che in aria c'è già il blu sopra la sua testa (preferisce scappare di lato).
- Deve essere leggerissimo (niente loop pesanti a 60 fps × 16 bot).

---

## 4. Test e Verifica Finale Obbligatoria

1. Scrivi `test/spazzatutto.test.mjs` con `node:test` e `node:assert/strict` verificando:
   - parabola del salto (`salta` alza `z > Z_SOPRA_ROSSO` e poi riporta `z = 0` a terra);
   - chi è a terra (`z = 0`) viene colpito dal braccio rosso ma **mai** dal braccio blu;
   - chi è in salto (`z >= Z_SOPRA_ROSSO`) scavalca indenne il braccio rosso ma viene colpito se passa il braccio blu;
   - chi viene spinto oltre `raggioArena` cade in acqua e la classifica ordina correttamente sopravvissuti ed eliminati;
   - il restringimento della piattaforma e l'attivazione del braccio blu a `T_BLU` funzionano e sono deterministici a parità di `seme`.
2. Esegui `node --test test/spazzatutto.test.mjs` e `GIOCHI=spazzatutto node --test test/giochi.test.mjs` (deve finire sempre con classifica valida per 3, 8 e 16 bot ben sotto i 300 s, e con `🔥 Difficile` che batte nettamente `🙂 Normale` e `🐣 Facile`).
3. Esegui `npm test` completo e verifica che tutti i test del progetto siano verdi.
4. Avvia il server (`npm start`), apri `http://localhost:3100/schermo`, prova una partita vera con i bot verificando fluidità, profondità visiva delle ombre/bracci e assenza di errori in console, poi ferma il server.
````
