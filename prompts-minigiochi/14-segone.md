# Prompt per AI — Nuovo Minigioco 14: 🪚 Tira e Molla (`segone`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🪚 Tira e Molla** (`id: 'segone'`), il primo gioco **cooperativo a coppie** del catalogo, per 3–16 giocatori. Alla sagra del paese ci sono salami, forme di formaggio e tronchi giganti da affettare con il **segone a due manici**: tu a un capo, un amico all'altro. **Controllo fantasioso**: trascini il pollice avanti e indietro sul telefono, ma la lama taglia solo se vi muovete **insieme**. Fuori tempo si piega e… TWANG! Si gioca in 3 manche da `16 secondi`, **ogni volta con un compagno diverso**, e la classifica è individuale. Durata circa `65 secondi`.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/palloncino/phone.js` e `host.js`: trascinamento avanti e indietro mandato come posizione `0..1`, pacchetti ogni `50 ms`, riquadri `ctx.griglia` sulla TV;
   - `public/games/capro/host.js` e `public/games/unico/host.js` (gioco a fasi e round con una vista diversa per ogni telefono);
   - `public/games/alveare/host.js` (CPU a **una sola difficoltà** che gioca passando da `this.input(id, {…})`);
   - `test/palloncino.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-segone`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi, commit) è **in italiano**, **senza dipendenze npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/segone/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'segone',
  nome: 'Tira e Molla',
  emoji: '🪚',
  colore: '#a16207',
  descrizione: 'In coppia ai due capi della stessa sega: andate a tempo o la lama si incastra!',
  comeSiGioca: [
    'A ogni manche hai un compagno diverso: siete ai due capi della stessa sega!',
    'Trascina il pollice avanti e indietro INSIEME a lui, a tempo con la banda: urlate TIRA! e MOLLA!',
    'Fuori tempo la lama si piega e… TWANG! Tre manche, si sommano le tue fette: l’ultima vale doppio',
  ],
  controllo: 'sega',
  crea,
};
```

In `public/games/index.js` aggiungi `'segone'` a `ELENCO` e registra in `CONTROLLI`:
```js
sega: { emoji: '🪚', nome: 'Sega a due' },
```

### Perché questo minigioco colma uno spazio unico del catalogo
- Copre lo spazio aperto **"giochi cooperativi a squadre temporanee"**: in tutti gli altri giochi si è soli contro tutti (o uno contro tutti). Qui per `16 secondi` il tuo rivale diventa il tuo migliore amico, poi si cambia.
- **Il gioco vero succede nella stanza**: le coppie si cercano con lo sguardo e urlano "tira! molla!". La **banda del paese** batte il tempo dalla TV, così anche chi non si è mai allenato trova il ritmo.
- **Resta un gioco individuale**, quindi va bene per il torneo: i compagni cambiano a ogni manche e si sommano le fette tagliate con ognuno. Chi sa adattarsi a tutti vince.
- **Diverso dagli altri trascinamenti**: `mungi` alterna due pollici della stessa persona, `palloncino` dosa una pompa. Qui conta la **sincronia tra due telefoni**.
- **Giusto anche in numero dispari**: chi resta senza compagno sega con il **Compare 🤠** (una CPU), e non capita mai due volte alla stessa persona.

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/segone/regole.js`

Tutto qui dentro è puro: niente canvas, rete o `window`.

**Questo pezzo è già stato provato: copialo così com'è** e costruisci il resto attorno.

```js
import { TAU, clamp, lerp } from '../../shared/util.js';

export const MANCHE = 3;
export const VALORE = [1, 1, 2]; // l'ultima manche vale doppio
export const TEMPO_BANDA = [1.2, 1.5, 1.8]; // andate e ritorni al secondo consigliati dalla banda
export const T_COPPIE = 3.4; // "trova il tuo compagno!"
export const T_MANCHE = 16;
export const T_ESITO = 2.6;

export const TOLL = 0.18; // fino a questo scarto tra i due pollici la lama rende al 100%
export const LIMITE = 0.5; // da qui in poi non taglia più niente
export const SOGLIA_TENSIONE = 0.3; // oltre questo scarto la lama si piega
export const CRESCITA_TENSIONE = 7;
export const RILASSO_TENSIONE = 0.9;
export const T_INCASTRO = 0.9;
export const VEL_MAX = 4.2; // corse al secondo che la lama sfrutta davvero
export const CORSA_FETTA = 5; // corse utili per una fetta
export const T_FERMO = 2.5; // dopo tanto senza muoversi, subentra il Compare

// Le coppie di una manche (metodo del cerchio): in 3 manche nessuna coppia si ripete, da 3 a 16 giocatori.
// Con n dispari uno resta senza compagno (b = null): gioca con il Compare, e mai due volte la stessa persona.
export function coppie(ids, manche) {
  const q = [...ids];
  if (q.length % 2) q.push(null);
  const n = q.length;
  const altri = q.slice(1);
  const k = manche % (n - 1);
  const giro = [q[0], ...altri.slice(k), ...altri.slice(0, k)];
  const out = [];
  for (let i = 0; i < n / 2; i++) {
    const a = giro[i];
    const b = giro[n - 1 - i];
    out.push(a === null ? [b, null] : [a, b]);
  }
  return out;
}

export function nuovaSega() {
  return { a: 0.5, b: 0.5, lama: 0.5, fette: 0, corsa: 0, tensione: 0, incastro: 0, strappi: 0, scarto: 0, resa: 1 };
}

export const totale = (s) => s.fette + s.corsa / CORSA_FETTA;

// Un passo della sega. a e b sono le posizioni (0..1) dei due pollici, già lisciate.
// Taglia di quanto si muovono TUTTI E DUE nello stesso verso: comanda il più lento.
export function passoSega(s, a, b, dt) {
  const ev = [];
  const da = a - s.a;
  const db = b - s.b;
  s.a = a;
  s.b = b;
  s.scarto = Math.abs(a - b);
  s.lama = (a + b) / 2;
  if (s.incastro > 0) {
    s.incastro -= dt;
    s.resa = 0;
    if (s.incastro <= 0) {
      s.incastro = 0;
      s.tensione = 0;
      ev.push('libera');
    }
    return ev;
  }
  s.resa = clamp(1 - (s.scarto - TOLL) / (LIMITE - TOLL), 0, 1);
  const insieme = da * db > 0 ? Math.min(Math.abs(da), Math.abs(db), VEL_MAX * dt) : 0;
  s.corsa += insieme * s.resa;
  while (s.corsa >= CORSA_FETTA) {
    s.corsa -= CORSA_FETTA;
    s.fette++;
    ev.push('fetta');
  }
  const sforzo = s.scarto > SOGLIA_TENSIONE ? (s.scarto - SOGLIA_TENSIONE) * CRESCITA_TENSIONE : -RILASSO_TENSIONE;
  s.tensione = clamp(s.tensione + sforzo * dt, 0, 1);
  if (s.tensione >= 1) {
    s.incastro = T_INCASTRO;
    s.strappi++;
    ev.push('strappo');
  }
  return ev;
}

// --- Il segatore automatico: lo usano le CPU e il Compare -----------------------------------

export function nuovoSegatore(hz, ampiezza = 0.44) {
  return { hz, ampiezza, fase: 0, deriva: 0, dir: 0, prima: 0.5, tInversione: -9, x: 0.5 };
}

// Va A TEMPO, non insegue: tiene un suo ritmo e lo corregge ogni volta che vede il compagno invertire
// la corsa. posCompagno = posizione del compagno come si vede sulla TV, t = secondi dall'inizio della
// manche, gauss = funzione che dà numeri a campana. Restituisce la posizione 0..1 del suo pollice.
export function passoSegatore(b, posCompagno, t, dt, hzBanda, gauss) {
  const v = posCompagno - b.prima;
  b.prima = posCompagno;
  const dir = v > 0.004 ? 1 : v < -0.004 ? -1 : b.dir;
  if (b.dir && dir !== b.dir) {
    // il compagno ha invertito: a destra la fase giusta è 0,25, a sinistra 0,75
    const giusta = b.dir > 0 ? 0.25 : 0.75;
    const mezzoGiro = t - b.tInversione;
    if (mezzoGiro > 0.12 && mezzoGiro < 0.9) b.hz = lerp(b.hz, 0.5 / mezzoGiro, 0.35);
    b.tInversione = t;
    let errore = giusta - (b.fase % 1);
    errore -= Math.round(errore);
    b.fase += errore * 0.45;
  }
  b.dir = dir;
  if (t - b.tInversione > 1) b.hz = lerp(b.hz, hzBanda, Math.min(1, dt * 3)); // compagno fermo: segui la banda
  b.deriva += -b.deriva * 1.2 * dt + gauss() * 0.045 * Math.sqrt(2.4 * dt); // imprecisione umana
  b.fase += b.hz * dt;
  b.x = clamp(0.5 + b.ampiezza * Math.sin(TAU * (b.fase + b.deriva * b.hz)), 0, 1);
  return b.x;
}
```

**⚠️ Non far inseguire la posizione del compagno a CPU e Compare.** Sembra la cosa più semplice, ma con i ritardi in gioco (circa `0,2 s` in tutto) finiscono in **controfase**: provato, non si taglia praticamente niente e la lama si incastra 5–7 volte a manche. Una persona fa come `passoSegatore`: va a tempo e si corregge.

**Partita e punti** (in `host.js` o in una funzione pura `creaPartita(ids, seme)`):
- mescola gli `ids` una volta con `seeded(seme)` (Fisher–Yates), poi `coppie(ids, manche)` per ogni manche;
- a ogni passo, quanto è cresciuto `totale(sega)` si somma a **tutti e due** i compagni, moltiplicato per `VALORE[manche]`;
- **compagno assente**: se una persona non muove il pollice per `T_FERMO` secondi, o il suo telefono è scollegato (`!ctx.connesso(id)`), il Compare prende il suo manico finché non torna. Le fette tagliate in quel tempo contano **solo per il compagno**: così chi è da solo non viene punito e chi non gioca non guadagna;
- **classifica**: `punteggi[id] = Math.round(somma * 100) / 100`, dettaglio `"14,2 fette"` (usa `fmtNum(v, 1)`).

**Valori di riferimento** (fette in una manche da `16 s`, simulate con `30–70 ms` di ritardo di rete): due persone ben a tempo `4–5`, un po' imprecise `3`, scoordinate `2` con 1–2 incastri; persona + CPU `3–4`, anche se la persona va più veloce o più lenta della banda; due CPU circa `3`; uno solo che sega mentre l'altro sta fermo `0`.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/segone/host.js`

1. **Sagra del paese**: festone di lampadine, bancarelle e colline sullo sfondo, luce calda che diventa sera all'ultima manche. In alto `ctx.barraTempo`, `Manche 2/3` e, al centro, la **banda**: un grande metronomo orizzontale con una pallina che va avanti e indietro (`0.5 + 0.44 * sin(TAU * fase)`) e le scritte `⬅️ TIRA!` e `MOLLA! ➡️` che si accendono agli estremi. A ogni estremo suona `ctx.sfx.punto(0)` da una parte e `ctx.sfx.punto(7)` dall'altra: un-pà, un-pà. È un consiglio, non un obbligo: due che si intendono possono andare più veloci.
2. **Riquadri delle coppie**: `ctx.griglia(quante, 30, 150, 1860, 900, { rapporto: 1.3, spazio: 18 })` (al massimo 8: quattro per fila). In ognuno:
   - al centro il pezzo da affettare visto di fronte, disegnato a mano: **manche 1** salame gigante rosso a pallini bianchi, **manche 2** forma di formaggio coi buchi, **manche 3** tronco con gli anelli (e bordo dorato: vale doppio);
   - il **segone** orizzontale con i denti: si sposta a destra e sinistra con `lama` e **scende** man mano che la fetta si completa (`corsa / CORSA_FETTA`). Con la `tensione` alta la lama si incurva e trema: si vede che sta per saltare;
   - i due compagni ai lati: `ctx.avatar(g, p.av, x, yPiedi, h, { pose: 'pugno', dir, t: ctx.tempo, espr })` con `dir: 1` per chi sta a sinistra e `-1` per chi sta a destra (il braccio va verso il manico), spostati di qualche pixel avanti e indietro con il proprio pollice; `ctx.etichetta` col nome. Il Compare è un cappello di paglia 🤠 su un avatar fisso;
   - un alone attorno alla sega: verde se `resa > 0.8`, giallo se `> 0.4`, rosso sotto; il numero delle fette ben grande e le fette tagliate che si impilano davanti.

| Evento | Effetti e suoni (nomi reali) |
|---|---|
| taglio a tempo | segatura con `ctx.fx.particelle(x, y, { n: 2, colori, vel: 160, vita: 0.35 })` ogni `0.12 s`, `ctx.sfx.lancio()` molto di rado (con 8 coppie i suoni si sommano) |
| `fetta` | `ctx.sfx.pop()`, la fetta cade e si impila, `ctx.fx.testo(x, y, '+1 fetta!', { colore: '#4cd97b', dim: 40 })` |
| `strappo` | `ctx.sfx.zap()`, `ctx.fx.testo(x, y, 'TWANG!', { colore: '#ff4d6d', dim: 60 })`, `ctx.fx.scuoti(4)`, lama che vibra e avatar `hit` per tutto l'incastro |
| inizio manche | `ctx.sfx.via()` |
| ultima manche | `ctx.sfx.segnale()` e banner `🪵 IL TRONCO DELLA SAGRA! VALE DOPPIO!` |

3. **Fasi** (misurate sommando `dt`, 3 manche): **coppie** (`3.4 s`: i due compagni si corrono incontro, `Trova il tuo compagno!`) → **sega** (`16 s`) → **esito** (`2.6 s`: fette di ogni coppia e una corona alla migliore).
4. Le posizioni che arrivano dai telefoni vanno lisciate prima di darle a `passoSega`: `v += (arrivata - v) * (1 - Math.exp(-18 * dt))`. A inizio manche tutto riparte da `0.5`.
5. La classifica totale si vede solo nell'esito delle prime due manche; nell'ultima `🤫` fino ai risultati. Alla fine chiama una sola volta `ctx.fine({ punteggi, fmt })`.

---

## 4. Ergonomia Touch e Feedback iOS — `public/games/segone/phone.js`

Telefono in verticale o in orizzontale, prefisso CSS `seg-`.
- **Fase coppie**: schermo nel colore **del compagno**, la sua testa in grande (`api.canvasAvatar(av, 160, 160, { soloTesta: true })`) e `Sei con MARCO! Guardatevi: si parte!`. Con il Compare: `Stavolta seghi col Compare 🤠: tranquillo, è bravo`. `api.vibra(40)`.
- **Fase sega**: tutta la parte bassa è una **rotaia orizzontale** con un manico di legno enorme (almeno `96` px). Si trascina ovunque nella zona, non serve prendere il manico: la posizione è `clamp((x - margine) / (larghezza - 2 * margine), 0, 1)` con margine del `12%`. Sopra, `⬅️ TIRA` e `MOLLA ➡️`. **Destra e sinistra sono le stesse della TV per tutti e due i compagni.** Usa `eventiFusi` e `cattura` da `../../phone/widgets.js`; se il dito si stacca il manico resta dov'è.
- **Bordo dello schermo** verde, giallo o rosso secondo la resa: si coglie con la coda dell'occhio mentre si guarda la TV.
- **Fase esito**: `3,4 fette con Marco!` e il totale (non nell'ultima manche).

**Protocollo**
- Telefono → TV: `api.invia({ s: 0.734 })`, tre decimali, al massimo uno ogni `40 ms` e solo se è cambiato di almeno `0.01`.
- TV → telefono: `ctx.vista(id, { fase: 'attesa' | 'coppie' | 'sega' | 'esito', manche, compagno: { nome, av, colore } | null, fette, totale })` a ogni cambio di fase (la `vista` viene rimandata da sola a chi rientra).
- `ctx.invia(id, …)`:
  - `{ resa: 2 | 1 | 0 }` **solo quando cambia fascia** e al massimo ogni `0.25 s`: colora il bordo;
  - `{ fetta: 1 }` → `api.vibra(30)` e `+1 fetta!`;
  - `{ strappo: 1 }` a tutti e due → `api.vibra([120, 40, 120])`, schermo rosso che trema `TWANG! Ripartite insieme!` per `0,9 s`;
  - `{ aiuto: 1 }` se il Compare ha preso il tuo manico → `Muovi il pollice per riprendere la sega!`.
- `smonta()` ferma timer e `requestAnimationFrame` e toglie i listener.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile: niente `cpu.livello`, `cpu.per`, `cpu.tra`, e neanche `cpu.reazione()` o `cpu.pensa()` (cambiano con il livello). Usa `cpu.num`, `cpu.gauss` e `cpu.mem`. Marca il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

1. A inizio manche: `mem.sega = nuovoSegatore(TEMPO_BANDA[manche], cpu.num(0.42, 0.47))`.
2. A ogni chiamata durante la fase sega: `x = passoSegatore(mem.sega, posizione del compagno mostrata sulla TV, t, dt, TEMPO_BANDA[manche], cpu.gauss)` e poi `this.input(id, { s: x })`.
3. Il **Compare** usa la stessa identica funzione, con una memoria sua dentro alla coppia e `gauss` importato da `../cpu.js`. Va mosso in `aggiorna(dt)`, perché `bot()` viene chiamato solo per i giocatori CPU, **non** per chi ha perso la connessione.

---

## 6. Trappole già Note del Progetto

- **Nomi esatti di effetti e suoni**: nei test `ctx.fx` e `ctx.sfx` sono finti e accettano qualsiasi nome, nel browser un nome sbagliato blocca la partita. Esistono solo `fx`: `particelle, coriandoli, testo, anello, scuoti, lampo`; `sfx`: `click, bip, via, pop, entra, colpo(forza), splash, zap, sparo, moneta, ding, whoosh, lancio, tic, fallimento, fanfara, rullo(durata), boom, segnale, punto(i)`.
- La musichetta di sottofondo è **già spenta** durante i minigiochi: la banda non si sovrappone a niente.
- `disegna(g)` viene chiamata già nel 3-2-1, **prima** di `inizia()`; dopo `ctx.fine` il gioco va avanti ancora `1,8 s`. In entrambi i casi non deve rompersi niente. Manda almeno una `ctx.vista` già dentro `crea(ctx)`.
- La pausa ferma `aggiorna` e `ctx.tempo`, **non** `ctx.ora()`: banda e timer si misurano sommando `dt`.
- In `host.js` come riempimenti usa solo colori, `createLinearGradient` e `createRadialGradient`; niente `Path2D` o `getImageData` (nei test il canvas è finto).
- Safari su iPhone ignora `navigator.vibrate`: ogni `api.vibra()` va sempre con un segnale visivo.

---

## 7. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: `'segone'` in `ELENCO` e `'sega'` in `CONTROLLI`.
2. **`LEGGIMI.md`**: aggiungi `🪚 Tira e Molla` nella voce **BOT DA CREARE / CALIBRARE** marcandolo **`una sola difficoltà`**; la riga nella tabella dei minigiochi; la sottosezione dedicata con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`; `test/segone.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**: scheda tecnica di `🪚 Tira e Molla (segone)` in fondo alla **Sezione 2**, marcata **`una sola difficoltà`**; nella **Matrice della Sezione 3** una riga nuova *"Cooperativo a Coppie / Sincronia tra Telefoni"* con `segone`, e togli *"Giochi cooperativi a squadre temporanee"* dagli Spazi Creativi Aperti; nella **Sezione 4** lo stato di `prompts-minigiochi/14-segone.md` passa da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test `test/segone.test.mjs`**:
   - `coppie`: per ogni `n` da 3 a 16 e per ogni manche ogni giocatore compare una volta sola; nessuna coppia si ripete nelle 3 manche; con `n` dispari il Compare non capita mai due volte alla stessa persona;
   - `passoSega`: due pollici identici tagliano; uno fermo = `0`; in controfase = `strappo` e poi `libera` dopo `0,9 s`; la resa è piena fino a `TOLL` e zero da `LIMITE`; la velocità utile è limitata da `VEL_MAX`;
   - `passoSegatore`: due segatori automatici tagliano almeno `1.5` fette di media in `16 s`; con una persona simulata a `1`, `1.5` e `2` andate al secondo si mettono a tempo e superano le `2` fette di media;
   - compagno fermo per `2,5 s`: subentra il Compare e le fette contano solo per l'altro;
   - l'ultima manche vale doppio.
5. **Verifica completa**: `node --test test/segone.test.mjs`, poi solo questo gioco nella prova con 3, 8 e 16 bot (PowerShell: `$env:GIOCHI='segone'; node --test test/giochi.test.mjs; Remove-Item Env:GIOCHI`; bash: `GIOCHI=segone node --test test/giochi.test.mjs`), poi `npm test` completo e verde. Infine avvia il server (`npm start`), apri `/schermo`, gioca una partita vera con i bot (prova anche in 3 e in 5, per vedere il Compare) e, se puoi, sega davvero dal telefono con una CPU: deve venirti dietro. Alla fine ferma il server che hai avviato.
````
