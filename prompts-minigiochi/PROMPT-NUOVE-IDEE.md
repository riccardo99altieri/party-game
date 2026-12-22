# Meta-Prompt — Ideare 5 Nuovi Minigiochi (Basato su `ANALISI-MINIGIOCHI.md`)

Incolla il blocco qui sotto in un'AI con accesso al progetto ogni volta che vuoi progettare una nuova sfornata di **5 minigiochi originali** e ottenere i relativi file prompt pronti per lo sviluppo.

---

````text
Voglio ideare 5 NUOVI minigiochi in stile Mario Party per questo progetto e preparare per ciascuno un file prompt completo per farlo generare a un'altra AI.

Segui esattamente queste fasi:

FASE 1 — Lettura dell'analisi viva e verifica di allineamento
1. Leggi `ANALISI-MINIGIOCHI.md` (che contiene i vincoli tecnici del progetto, l'analisi uno ad uno dei minigiochi ufficiali, la loro categorizzazione multi-asse e la tabella delle "Idee in Cantiere" già presenti in `prompts-minigiochi/`).
2. Controlla rapidamente `public/games/index.js` (`ELENCO`) e il contenuto della cartella `prompts-minigiochi/`: se per caso trovi in `ELENCO` qualche minigioco ufficiale recente non ancora schedato in `ANALISI-MINIGIOCHI.md`, leggi i suoi file in `public/games/<id>/` e aggiorna prima `ANALISI-MINIGIOCHI.md` così la fotografia è completa al 100%.
3. Leggi `CLAUDE.md`, la sezione "Per chi sviluppa" di `LEGGIMI.md`, `test/bench/SPECIFICA.md` e dà uno sguardo a `public/phone/widgets.js`, `public/host/stage.js`, `public/host/audio.js` e `public/games/cpu.js` per usare sempre i nomi reali delle API del progetto.

FASE 2 — Scelta degli spazi creativi liberi
Partendo dalla categorizzazione e dagli "Spazi Creativi Aperti" di `ANALISI-MINIGIOCHI.md`:
- Escludi rigorosamente qualsiasi meccanica/controllo già usato nei minigiochi ufficiali (Sezione 2) o già progettato nelle Idee in Cantiere (Sezione 4).
- Individua 5 concept completamente diversi tra loro, alternando deliberatamente:
  * controlli più standard/arcade (es. joystick + 1 tasto d'azione con occhi fissi sulla TV, ma con regole e dinamiche TV inedite);
  * controlli fantasiosi che sfruttano lo smartphone in modi originali (gesti fisici/mimetici, multi-touch creativo, postura speciale, dosaggio analogico o secondo schermo privato abbinato alla TV).

FASE 3 — Vincoli di progetto obbligatori per tutti e 5 i giochi
- Spirito Mario Party: regole immediate (3–4 righe), partite veloci (45–90 s), caos leggibile ed equo da 3 a 16 giocatori (nessun posto avvantaggiato), tensione o colpi di scena nel finale.
- NIENTE giroscopio, accelerometro, microfono o fotocamera (il server gira in HTTP locale senza HTTPS: solo Pointer Events / touch / multi-touch / geometria dello schermo / secondo schermo).
- `api.vibra()` sempre accompagnato da feedback visivo/sonoro (compatibilità iPhone/iOS).
- La TV è visibile a tutti: mai mostrare sulla TV segreti nei giochi di bluff, stealth o informazione privata.
- Zero dipendenze npm, tutto in italiano, niente `window` in `regole.js` o `host.js` (per compatibilità coi test Node.js `test/giochi.test.mjs`).
- Bot CPU onesti su 3 livelli (`🐣 Facile < 🙂 Normale < 🔥 Difficile`) con `ctx.cpu(id)`, nessun trucco e calcolo leggero a 60 fps × 16 bot.

FASE 4 — Creazione dei 5 file prompt e aggiornamento del registro
1. Descrivimi accuratamente come funzionano i 5 nuovi minigiochi e perché completano il catalogo attuale.
2. Crea nella cartella `prompts-minigiochi/` 5 nuovi file markdown autonomi (proseguendo la numerazione esistente, es. `06-<id>.md`, `07-<id>.md`…).
   Ogni file prompt deve essere "chiavi in mano" per un'altra AI e includere:
   - I giochi esistenti del repo più utili da leggere come modello architetturale;
   - Metadati completi dell'export (`id`, `nome`, `emoji`, `colore`, `descrizione`, `comeSiGioca`, `controllo`);
   - Specifica matematica e funzioni pure di `public/games/<id>/regole.js`;
   - Specifica grafica 1920×1080, pose avatar/effetti/suoni reali e ciclo di vita in `host.js`;
   - Specifica ergonomica touch, protocollo `vista`/`invia` e feedback in `phone.js`;
   - Comportamento dettagliato e onesto dei 3 livelli CPU in `bot(id, dt)`;
   - Checklist finale obbligatoria: registrazione in `public/games/index.js`, documentazione in `LEGGIMI.md`, **auto-aggiornamento di `ANALISI-MINIGIOCHI.md`** (spostando il gioco tra gli ufficiali e segnandolo `✅ Implementato`), test unitari `test/<id>.test.mjs`, `npm test` verde e prova reale nel browser su `/schermo`.
3. Aggiorna subito la Sezione 4 ("Idee in Cantiere") di `ANALISI-MINIGIOCHI.md` aggiungendo le 5 nuove righe con stato `📝 Prompt pronto`.
````
