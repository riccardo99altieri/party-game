# Party Game — istruzioni per Claude

Party game in rete locale in stile Mario Party: il computer è lo schermo principale, i telefoni sono i controller (3–16 giocatori, con bot CPU). Tanti minigiochi, torneo con classifica. Tutto in italiano: nomi di file, variabili, commenti, testi del gioco. **Scrivi in italiano** (codice, commenti, commit, PR).

Per tutto il resto (come si gioca, API dei minigiochi, bot, test) leggi **`LEGGIMI.md`**, in particolare la sezione **"Per chi sviluppa"**. Non ripeterla qui: se cambi qualcosa che LEGGIMI.md descrive, aggiorna LEGGIMI.md.

## Comandi

```powershell
npm start        # avvia il server su http://localhost:3100  (schermo: /schermo, telefoni: /gioca)
npm run dev      # come sopra, e apre il browser
npm test         # tutti i test (~10 secondi). Deve passare PRIMA di ogni PR
```

- Serve solo Node.js 18+. **Nessuna dipendenza npm**: non aggiungerne (il WebSocket è scritto a mano in `server.js`). Moduli ES, JavaScript puro, niente build.
- Per provare un gioco senza telefoni: avvia il server, apri `/schermo`, usa **🤖 Aggiungi bot** nella lobby, scegli "Scelta libera" e il tuo minigioco. `.claude/launch.json` ha già la configurazione `party-game` (porta 3100).
- Il banco di prova delle CPU (`test/bench/*.mjs`) non fa parte di `npm test`: lancialo solo se tocchi i bot.

## Struttura

- `server.js` — file statici + WebSocket + ponte schermo ↔ telefoni + personaggi salvati
- `public/host/` — schermo principale · `public/phone/` — telefono · `public/shared/` — codice comune
- `public/games/<id>/` — un minigioco per cartella: `host.js` (schermo), `phone.js` (telefono), `regole.js` (logica pura, senza canvas né rete: è quella che si testa). Il registro è `ELENCO` in `public/games/index.js`.
- `ANALISI-MINIGIOCHI.md` — analisi tecnica e categorizzazione di tutti i minigiochi ufficiali + registro delle idee in `prompts-minigiochi/`. **Va aggiornato ogni volta che si aggiunge un minigioco ufficiale** (vedi istruzioni in cima a quel file).
- `test/` — `node --test`; ogni minigioco ha il suo `*.test.mjs` per le regole, e `giochi.test.mjs` fa giocare ogni gioco a 3, 8 e 16 bot.
- `dati/` — personaggi salvati sul PC di chi gioca. **Non è nel repo** (è in `.gitignore`), non committarlo.

## Come si lavora (gioco di gruppo con più persone, ognuna col suo Claude)

1. **Mai commit diretti su `main`.** Ogni lavoro sta in un branch `<nome>/<cosa>` (es. `luca/gioco-bocce-2`, `anna/fix-timer-bomba`) e arriva su `main` con una **pull request**. Prima di creare il branch: `git switch main; git pull`.
2. **Una PR = una cosa** (un gioco, un bug, un bilanciamento). PR piccole: si rivedono e si uniscono in fretta.
3. **Prima della PR**: `npm test` verde, e il gioco provato davvero (almeno con i bot, meglio con un telefono). Non dire "funziona" se non l'hai provato.
4. **Non unire tu la PR** (neanche la tua): la rivede e la unisce un'altra persona del gruppo. Solo se la persona che ti usa lo chiede esplicitamente.
5. **Tieni il branch aggiornato**: `git fetch; git rebase origin/main` (o merge) prima di aprire la PR e se `main` si muove.
6. **Mai** `git push --force` su `main`, mai riscrivere la storia di branch altrui, mai committare segreti o `dati/`.
7. Commit in italiano, descrittivi ("Aggiunto il gioco X", "Sistemato il timer di Detonazione").

### Conflitti: i punti caldi

Più persone aggiungono giochi insieme, quindi questi file entrano in conflitto spesso:
- `public/games/index.js` → la riga `ELENCO`: tieni **tutti** gli id (i tuoi e quelli nuovi di `main`).
- `LEGGIMI.md` → la tabella dei minigiochi e la lista dei test: tieni **entrambe** le righe.
- `ANALISI-MINIGIOCHI.md` → le schede dei minigiochi e le tabelle di categorizzazione: tieni **entrambe** le aggiunte.

Nel dubbio su un conflitto non banale, fermati e chiedi alla persona che ti sta usando.

## Regole del progetto da rispettare

- **Le CPU non barano**: sanno solo quello che saprebbe una persona (schermo grande + proprio telefono), con tempi di reazione umani. Specifica completa in `test/bench/SPECIFICA.md`. Ogni gioco nuovo deve avere un `bot(id, dt)` decente usando `ctx.cpu(id)` (`public/games/cpu.js`), anche provvisorio (poi si cala in "BOT DA CREARE / CALIBRARE" in LEGGIMI.md).
- **La TV non deve rivelare informazioni segrete** dei giochi a ruoli/nascondino: lo schermo è visibile a tutti.
- Il telefono è un controller: controlli grandi, pochi testi, feedback con `api.vibra()`.
- `bot()` gira 60 volte al secondo per 16 bot: niente calcoli pesanti a ogni fotogramma.
- Un gioco che dura più di 5 minuti simulati dichiara `durataMax` (vedi LEGGIMI.md).
- La logica va in `regole.js` ed è testata; `host.js` e `phone.js` restano il più sottili possibile.
- Windows è la piattaforma principale (`avvia.bat`), ma nulla deve rompersi su Mac/Linux: usa path relativi e `node:path`.
