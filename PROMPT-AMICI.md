# Prompt da incollare nel proprio Claude

Chi vuole dare una mano al Party Game apre **Claude Code** (app desktop o terminale), in una cartella vuota qualsiasi, e incolla questo prompt tutto intero.

Prima, una volta sola: mandare il proprio nome utente GitHub a Riccardo, che lo aggiunge al repo come collaboratore (accettare l'invito arrivato per email). Senza invito il prompt funziona lo stesso, ma lavora tramite un *fork*.

---

````text
Voglio collaborare a un party game che sta facendo un mio amico. Il repo è https://github.com/riccardo99altieri/party-game (è un gioco in rete locale in stile Mario Party: il computer è lo schermo, i telefoni sono i controller, tanti minigiochi). Fai tu quasi tutto, io non so usare git: spiegami le cose in modo semplice e chiedimi qualcosa solo quando serve davvero. Rispondimi in italiano.

FASE 1 - Preparazione (fai tutto tu)
1. Controlla che ci siano `git`, `node` (versione 18 o più) e `gh` (GitHub CLI). Se manca qualcosa, installalo (su Windows: `winget install Git.Git`, `winget install OpenJS.NodeJS.LTS`, `winget install GitHub.cli`) e se serve riapri il terminale / aggiorna il PATH.
2. Controlla `gh auth status`. Se non sono collegato a GitHub, dimmi di eseguire io `gh auth login` (è interattivo, non puoi farlo tu) e aspetta che finisca.
3. Controlla `git config user.name` e `user.email`; se mancano, chiedimi nome ed email e impostali.
4. Clona il repo in una cartella nuova dentro la mia cartella Documenti (o dove preferisco, chiedimelo): `gh repo clone riccardo99altieri/party-game`. Entra nella cartella.
5. Controlla se ho i permessi di scrittura: `gh api repos/riccardo99altieri/party-game --jq .permissions.push`. Se è `false`, lavoreremo tramite fork: `gh repo fork --remote` (poi le PR si aprono verso riccardo99altieri/party-game). Se è `true`, lavoriamo direttamente con i branch nel repo.
6. Esegui `npm test` e dimmi se passa (deve passare tutto, ~10 secondi). Poi avvia il gioco (`npm start`, porta 3100), aprilo nel browser su http://localhost:3100/schermo, aggiungi qualche bot dal pulsante "Aggiungi bot" e controlla che parta una partita. Così so che l'ambiente funziona. Poi ferma il server.

FASE 2 - Capire il progetto
Leggi `CLAUDE.md` (le regole del progetto e il modo di lavorare in gruppo: SEGUILE) e la sezione "Per chi sviluppa" di `LEGGIMI.md` (come si fa un minigioco, i bot, i test). Poi riassumimi in 5-6 righe com'è fatto il progetto e quali minigiochi ci sono già.

FASE 3 - Cosa facciamo
Chiedimi cosa voglio fare. Se non lo so ancora, proponimi 3 idee concrete adatte a me (un minigioco nuovo, bilanciare i bot di un gioco esistente, sistemare un bug, migliorare grafica/suoni di un gioco). Se è un minigioco nuovo, fammi 2-3 domande sull'idea (regole, quanti giocatori, che controllo sul telefono) prima di scrivere codice.

FASE 4 - Lavoro (sempre così)
1. `git switch main`, `git pull`, poi un branch nuovo: `<mio-nome>/<cosa-facciamo>`. Mai lavorare direttamente su `main`.
2. Fai il lavoro seguendo `CLAUDE.md`. Fai commit piccoli e in italiano.
3. Prova DAVVERO quello che hai fatto: `npm test` verde e una partita col server acceso (bot + browser). Se puoi, fai uno screenshot dello schermo e mostramelo. Dimmi onestamente cosa hai provato e cosa no.
4. Quando sono contento: `git fetch` e `git rebase origin/main` (se ci sono conflitti, tieni il lavoro di tutti e due; sui file `public/games/index.js` e `LEGGIMI.md` tieni entrambe le righe), `npm test` di nuovo, `git push -u origin <branch>` e apri la PR con `gh pr create` (titolo e descrizione chiari in italiano, segui il modello in `.github/pull_request_template.md`). Dammi il link.
5. NON unire (merge) la PR da solo e non toccare `main`: la guarda e la unisce Riccardo. Se arrivano commenti, leggili con `gh pr view --comments` e sistema.

Regole d'oro: niente `git push --force`, niente dipendenze npm nuove, non committare la cartella `dati/`, non cambiare cose che non c'entrano col lavoro di oggi. Se sei bloccato o una cosa potrebbe rompere il lavoro degli altri, fermati e chiedimi.

Comincia dalla FASE 1.
````
