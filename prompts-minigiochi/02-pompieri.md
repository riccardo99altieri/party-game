# Prompt per AI — Nuovo Minigioco 2: 🚒 Pompieri al Volo (`pompieri`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🚒 Pompieri al Volo** (`id: 'pompieri'`), un gioco arcade frenetico che usa il telefono in modo **fantasioso e tattile con il multi-touch a due pollici**: i tuoi due pollici sullo schermo del telefono sono i due capi di un **telo elastico dei pompieri**!

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md`, la sezione **"Per chi sviluppa"** di `LEGGIMI.md` e `test/bench/SPECIFICA.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/cameriere/regole.js`, `public/games/cameriere/host.js` e `public/games/cameriere/phone.js` (**modello fondamentale**: stessa fisica pura in `regole.js` eseguita a 120 Hz sul telefono per avere zero latenza sulle dita e inviata in streaming allo schermo grande che disegna tutti i giocatori con `ctx.griglia`, mentre sullo schermo la stessa fisica muove i bot CPU!);
   - `public/games/mungi/phone.js` e `public/games/pollici/phone.js` (gestione pulita del multi-touch a due pollici con `Pointer Events`, `Map` dei `pointerId` e `cattura`);
   - `test/cameriere.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-pompieri`, mai commit su `main`). Tutto (codice, variabili, commenti, testi UI, commit) deve essere **in italiano** e **senza alcuna dipendenza npm**. Ricorda che il gioco gira su HTTP locale: niente sensori giroscopio, solo multi-touch!

---

## 1. Idea e Spirito del Gioco (Game & Watch: Fire × Mario Party)

Dal tetto e dalle finestre di un buffo palazzo in fiamme si lanciano oggetti e personaggi da salvare… insieme a pericolose bombe!
Ai due lati di ogni facciata (a sinistra e a destra, a mezza altezza) ci sono due zone di salvataggio: l'**Ambulanza Sinistra 🚑** e l'**Autopompa Destra 🚒**.

### Come funziona il Controller-Telo Elastico a Due Pollici
Tenendo il telefono con due mani, appoggi il **pollice sinistro** nella metà sinistra e il **pollice destro** nella metà destra dello schermo:
1. **Telo teso tra i due pollici**: tra le due dita si disegna una fascia elastica rossa/gialla ben visibile (con due maniglie `🔴` e `🔵` sotto i pollici).
   - **Sposti entrambi i pollici a sinistra o a destra** → sposti il telo orizzontalmente per intercettare chi cade!
   - **Alzi un pollice e abbassi l'altro (`/` oppure `\`)** → **inclini il telo!** Un oggetto che cade sul telo inclinato rimbalza seguendo la normale del telo: inclinando a destra (`\`, pollice sinistro più alto del destro) lo spari in parabola verso la zona di salvataggio di **destra 🚒**; inclinando a sinistra (`/`, pollice destro più alto) lo spari verso **sinistra 🚑**! Se tieni i pollici pari (`—`), rimbalza quasi dritto in alto e ricade giù per un secondo rimbalzo di correzione.
   - **Avvicini o allontani un po' i pollici** → cambi larghezza/elasticità entro limiti comodi (telo più stretto e teso = rimbalzo un po' più energico; telo più largo = presa più comoda).
2. **Stacchi almeno un pollice (o non tocchi con due dita)** → **il telo si affloscia / si apre nel mezzo!**
   - Questo gesto è **essenziale e super intuitivo**: quando sopra di te precipita una **💣 Bomba** (o un'incudine), non serve scappare agli angoli dello schermo — basta **sollevare un pollice** un attimo prima dell'impatto! Il telo si apre, la bomba cade dritta nel tombino senza esplodere, e rimettendo giù il pollice tendi subito il telo per il prossimo gattino!

### Oggetti che cadono, Bonus ×2 e Punteggio (`55 secondi`)
- Tutta la sequenza di lanci dalla facciata è generata deterministicamente da `seeded(seme)` in `regole.js` (**identica per tutti i giocatori!**), con ritmo crescente:
  - **🐱 Gattino (`+1 pt`)**: velocità di caduta normale, leggero.
  - **🧑‍🚒 Inquilino in pigiama (`+2 pt`)**: velocità media.
  - **💎 Forziere d'oro (`+3 pt`)**: cade più veloce e rimbalza un filo più pesante (richiede una buona inclinazione decisa).
  - **💣 Bomba accesa (`-2 pt` + `1.5 s` di telo bruciacchiato/inutilizzabile se rimbalza sul telo teso!)**: lampeggia di rosso durante la caduta così si distingue subito a colpo d'occhio.
- **Sirena Bonus `⭐ ×2`**: ogni `9 secondi`, una delle due zone laterali (sinistra o destra, scelta dal `seme`) accende i lampeggianti dorati **`×2`**. Salvare qualcuno mandandolo dal lato col `×2` raddoppia i punti di quel salvataggio (così inclinare il telo nella direzione giusta premia l'abilità rispetto a chi rimbalza a caso!).
- **Serie (Combo)**: 4 salvataggi consecutivi senza far cadere buoni a terra né prendere bombe attivano `+1 🔥` extra per ogni salvataggio finché dura la serie!
- Vince chi ha più punti allo scadere dei `55 secondi` (a parità di punti, chi ha salvato più personaggi/forzieri in totale: codificalo come `punti + salvati * 0.001` in `punteggioFinale`, mostrando nei dettagli `${punti} pt · 🛟 ${salvati}`).

---

## 2. Struttura dei File da Creare / Aggiornare

1. `public/games/pompieri/regole.js` — logica pura condivisa tra telefono, TV, bot e test: coordinate normalizzate del campo (`x` in `[-1, 1]`, `y` da `0` tetto a `1` strada), generatore ondate dal `seme`, geometria del telo tra due punti `(xL, yL)` e `(xR, yR)`, fisica di caduta/rimbalzo su segmento inclinato, ingresso nelle bocche laterali `🚑`/`🚒`, bombe, bonus `×2` e punteggio.
2. `public/games/pompieri/host.js` — schermo TV 1920×1080 con `ctx.griglia(n, ...)` (una facciata/cella per ogni giocatore, fino a 16!), sincronizzazione dell'orologio di partita come in `cameriere`, animazioni avatar che regge il telo, fumo/fiamme decorative, corona `👑` sul primo, e simulazione dei bot CPU.
3. `public/games/pompieri/phone.js` — canvas reattivo a 60/120 Hz sul telefono: mostra la tua facciata, le due maniglie sotto i pollici, il telo elastico che flette al rimbalzo, gli oggetti in volo e le due zone di salvataggio ai bordi; invia stato compatto ed eventi a `host.js`.
4. `public/games/index.js` — aggiungi `'pompieri'` a `ELENCO` e aggiungi `telo: { emoji: '🚒', nome: 'Telo a due pollici' }` in `CONTROLLI`.
5. `test/pompieri.test.mjs` — test unitari completi su `regole.js`.
6. `LEGGIMI.md` — aggiorna tabella dei minigiochi, sezione descrittiva e lista dei test.
7. `ANALISI-MINIGIOCHI.md` — aggiorna il documento vivo seguendo la regola in cima al file: aggiungi la scheda tecnica di `pompieri` nella Sezione 2, inseriscilo nella matrice della Sezione 3 e segna `02-pompieri.md` come `✅ Implementato` nella Sezione 4.

---

## 3. Specifica Tecnica Dettagliata

### A. `public/games/pompieri/regole.js`
- Coordinate normalizzate indipendenti dalla risoluzione:
  - `x` in `[-1, 1]` (`-1` bordo sinistro, `0` centro facciata, `+1` bordo destro).
  - `y` in `[0, 1]` (`0.12` finestre da cui saltano, `~0.72–0.88` fascia in cui si muovono i pollici, `1.05` caduto a terra).
  - **Zone di Salvataggio laterali**: due canestri/ambulanze sui bordi `x <= -0.82` (sinistra) e `x >= +0.82` (destra), nella fascia d'altezza `y` tra `0.32` e `0.68` (abbastanza larghe e generose così un buon rimbalzo inclinato entra con grande soddisfazione!).
- **Geometria del Telo `normalizzaTelo(pL, pR)`**:
  - Se uno dei due pollici manca (`!pL || !pR`) o se lo giocatore è stordito dalla bomba (`bruciato > 0`), il telo è **aperto (`attivo: false`)**: nulla rimbalza!
  - Se entrambi i pollici sono giù, ordina `sx` e `dx` per `x`, vincola la larghezza orizzontale tra `[LARG_MIN, LARG_MAX]` (es. `0.28 .. 0.85`), limita la differenza verticale `|yR - yL| <= DIFF_Y_MAX` (inclinazione massima circa `±38°`, così non diventa un muro verticale) e limita `y` nella fascia bassa `[0.65, 0.92]`.
- **Fisica del Rimbalzo `passoMondo(mondo, telo, dt)`**:
  - Ogni oggetto attivo ha `{ id, tipo, x, y, vx, vy, rimbalzi }`.
  - Gravità costante `GRAV`: l'oggetto parte dalla finestra con un piccolo saltino iniziale (così si vede bene per `~1.3–1.6 s` prima che arrivi all'altezza del telo!).
  - **Intersezione col segmento del telo** (controlla l'attraversamento tra frame precedente e attuale così non "buca" mai il telo!):
    - Se `tipo === 'bomba'`: esplosione! `-2` punti (minimo `0`), `mondo.bruciato = 1.5`, serie azzerata, oggetto rimosso.
    - Se oggetto buono: riflette/orienta la velocità lungo la normale verso l'alto del segmento inclinato `(nx, ny)` con modulo di rimbalzo calibrato affinché un'inclinazione di `15°–30°` mandi la parabola proprio dentro la fascia `[0.32, 0.68]` sul bordo `±0.82`! Massimo `3` rimbalzi per oggetto (evita palleggi infiniti).
  - Se l'oggetto entra nella zona di salvataggio sinistra (`lato = 0`) o destra (`lato = 1`): salvato! Calcola i punti tenendo conto del `latoBonusA(seme, t)` (`×2` se corrisponde) e della `serie`.
  - Se un oggetto buono scende oltre `y > 1.05`: perso (serie azzerata, nessun punto tolto).
- **Generatore `creaProgramma(seme)`**:
  - Genera tutti i lanci per `DURATA = 55`: nei primi `12 s` un lancio alla volta lento (tutorial naturale), poi ritmo più serrato, qualche coppia sfalsata e circa il `22%` di bombe ben distanziate (mai una bomba impossibile nello stesso identico punto e istante in cui devi per forza tenere teso il telo per un oggetto buono!).

### B. Sincronizzazione Telefono ↔ TV (`phone.js` + `host.js`)
Segui lo stesso schema collaudatissimo di `public/games/cameriere/`:
- `host.js` genera `seme` e lo manda con `ctx.vista(q.id, { fase, seme, punti: q.punti })`; dopo `inizia()` manda periodicamente (`ogni 0.4 s`) `ctx.invia('*', { t: ctx.tempo })` per mantenere allineato l'orologio di partita del telefono (e fermare la fisica se la TV va in pausa!).
- **Sul telefono (`phone.js`)**:
  - Raccoglie i `pointerdown / pointermove / pointerup / pointercancel` multi-touch: un nuovo tocco con `x < w/2` aggancia il manico sinistro (se libero), con `x >= w/2` quello destro (o se un manico è già preso, il secondo dito prende comunque l'altro manico libero!).
  - Prima che entrambi i pollici siano appoggiati, mostra due grandi cerchi tratteggiati invitanti (`👍 SINISTRO` e `DESTRO 👍`) con la scritta `"Appoggia i due pollici per tendere il telo!"`.
  - Fa girare `passoMondo` a passi di `1/120 s`, vibra (`api.vibra(20)` al rimbalzo, `[40, 30, 60]` al salvataggio, `[140, 50, 140]` alla bomba) accompagnando sempre con flash/testi visivi (`+2!`, `×2!`, `💥 BOOM!`) per iOS.
  - Ogni `~80 ms` (e subito a ogni evento di salvataggio/bomba) invia a `host.js` lo stato sintetico del telo `{ l: [xL, yL], r: [xR, yR], a: attivo ? 1 : 0 }` più eventuali eventi `{ ev: 'salvo' | 'bomba' | 'perso', idOggetto, punti, salvati, serie }`, che `host.js` valida con sanità base (punteggio non superiore al massimo teorico del programma fino a quel tempo) per aggiornare il disegno della cella TV ed emettere i suoni `sfx.pop()`, `sfx.moneta()`, `sfx.boom()`.

### C. Resa Visiva sulla TV (`host.js`) e Bot CPU (`bot(id, dt)`)
- **TV (1920×1080)**:
  - Sfondo notturno cittadino con cielo stellato, barra del tempo in alto e indicatore centrale di quale lato ha attualmente il **`⭐ BONUS ×2 (⬅️ SINISTRA / DESTRA ➡️)`**.
  - `ctx.griglia(n, 36, 118, W - 72, H - 144, ...)` mostra la facciata in mattoni di ogni giocatore col suo colore, finestre illuminate, le due ambulanze/reti ai lati della cella, gli oggetti che cadono/rimbalzano, il telo teso (con la testina dell'avatar `ctx.testa` o `ctx.avatar` in basso e fumo nero se `bruciato > 0`), punteggio grande e corona `👑` su chi è in testa!
  - Non usare mai `window` in `host.js` o `regole.js`.
- **Bot CPU (`bot(id, dt)`)**:
  - Per i giocatori `q.p.bot`, `host.js` fa girare direttamente `passoMondo` guidando i due pollici virtuali tramite `ctx.cpu(id)`:
  - La CPU guarda l'oggetto più imminente con ritardo `cpu.per(0.26, 0.18, 0.11)`:
    - Se vede una **bomba**, alza un pollice per aprire il telo (`🔥 Difficile` quasi sempre in tempo; `🙂 Normale` ogni tanto reagisce tardi quando cade insieme ad altro; `🐣 Facile` a volte dimentica il telo teso e scoppia!).
    - Se vede un **oggetto buono**, sposta il centro dei pollici verso la `x` di caduta (con errore `cpu.errore(...)` e velocità massima della mano finita) e **inclina i pollici** verso il lato più comodo o verso il lato col **`×2`** (`🔥 Difficile` mira sistematicamente al lato `×2`, `🐣 Facile` tiene il telo quasi piatto o inclina poco).

---

## 4. Test e Verifica Finale Obbligatoria

1. Scrivi `test/pompieri.test.mjs` verificando:
   - con un solo pollice giù (`attivo: false`) sia gli oggetti buoni sia le bombe passano attraverso senza rimbalzare né esplodere;
   - con due pollici pari l'oggetto rimbalza verso l'alto; inclinando il pollice sinistro più in alto del destro (`yL < yR`) l'oggetto acquisisce `vx > 0` e raggiunge la zona di salvataggio destra (e viceversa a sinistra);
   - una bomba sul telo teso toglie punti (senza scendere sotto 0) e attiva `bruciato > 0`;
   - `creaProgramma(seme)` è deterministico e il lato `×2` raddoppia correttamente i punti.
2. Esegui `node --test test/pompieri.test.mjs`, `GIOCHI=pompieri node --test test/giochi.test.mjs` (3, 8, 16 bot) e `npm test` completo (tutto verde).
3. Avvia il server (`npm start`), apri `/schermo` nel browser, verifica una partita intera con i bot (3 e 12 giocatori) controllando la leggibilità delle celle e chiudi il server.
````
