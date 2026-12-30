# Prompt per AI — Nuovo Minigioco 15: 🔨 Chi Offre di Più? (`asta`)

> **Come usare questo file**: copia e incolla tutto il blocco qui sotto in un agente di coding (es. Claude Code) aperto nella cartella del progetto `Party game`.

---

````text
Voglio aggiungere un nuovo minigioco al nostro Party Game in stile Mario Party: **🔨 Chi Offre di Più?** (`id: 'asta'`), un'**asta con soldi contati, segreti e bluff** per 3–16 giocatori. Un banditore mette all'incanto 6 cianfrusaglie di valore ignoto; ogni telefono riceve **in privato un indizio vero** sul valore del pezzo. Poi il **telefono diventa la tua paletta**: appoggi il pollice sullo schermo e lo **alzi in aria davanti a tutti**, mentre sulla TV il prezzo sale sempre più in fretta. Stacchi il pollice quando per te è troppo. Chi resiste compra… e magari si è preso una fregatura. Durata circa `80 secondi`, nessuna eliminazione.

Prima di scrivere qualsiasi riga di codice:
1. Leggi `CLAUDE.md` (soprattutto: **la TV non deve rivelare informazioni segrete**) e la sezione **"Per chi sviluppa"** di `LEGGIMI.md`.
2. Leggi come riferimento architetturale diretto:
   - `public/games/unico/host.js` e `phone.js` (round con scelta segreta sul telefono e rivelazione sulla TV);
   - `public/games/fantasmi/host.js` e `regole.js` (informazione privata diversa per ogni telefono e controllo che la vista della TV non la contenga mai);
   - `public/games/capro/host.js` (gioco a fasi con CPU a **una sola difficoltà**);
   - `public/games/twister/phone.js` (dita tenute ferme sullo schermo, `pointerId`, rilascio);
   - `test/fantasmi.test.mjs` e `test/giochi.test.mjs`.
3. Se lavori con git in gruppo, segui `CLAUDE.md` (branch `<nome>/gioco-asta`, mai commit diretti su `main`). Tutto (codice, variabili, commenti, testi, commit) è **in italiano**, **senza dipendenze npm** e **senza mai usare `window`** in `regole.js` o `host.js`.

---

## 1. Metadati dell'Export e Spirito del Gioco

Esporta da `public/games/asta/host.js`:

```js
// BOT CPU: una sola difficoltà (cervello unico semplice e leggero: Facile, Normale e Difficile giocano tutti uguali).

export default {
  id: 'asta',
  nome: 'Chi Offre di Più?',
  emoji: '🔨',
  colore: '#6d28d9',
  descrizione: 'Tieni alta la paletta finché il prezzo sale: chi resiste compra… anche le fregature!',
  comeSiGioca: [
    'Il telefono ti dà in segreto un indizio VERO su quanto vale il pezzo: leggilo e nascondilo!',
    'Appoggia il pollice e alza il telefono come una paletta: il prezzo sale, staccalo quando per te è troppo',
    'Chi resiste compra e si prende le stelle del pezzo ⭐. Alla fine ogni 2 dobloni avanzati valgono 1 stella',
  ],
  controllo: 'paletta',
  crea,
};
```

In `public/games/index.js` aggiungi `'asta'` a `ELENCO` e registra in `CONTROLLI`:
```js
paletta: { emoji: '🙋', nome: 'Paletta da asta' },
```

### Perché questo minigioco colma uno spazio unico del catalogo
- Copre lo spazio aperto **"asta / bluff a risorse limitate"**: è l'unico gioco in cui hai un **portafoglio** da gestire per tutta la partita. Spendere adesso o tenere i soldi per la Cassa Misteriosa finale?
- **Il segreto è vero ma incompleto**: "vale almeno 14", "non più di 20", "tra 9 e 17"… e **una sola volta a partita, per ognuno**, la soffiata col valore esatto. Se uno resta con la paletta alta e la faccia tranquilla, sa qualcosa o sta bluffando?
- **Il telefono si usa in un modo nuovo e tutto fisico**: sedici braccia alzate con sedici telefoni colorati, che si abbassano una dopo l'altra. Il gesto (pollice appoggiato, telefono in aria) funziona senza sensori.
- **Chi non partecipa perde**: i soldi non spesi valgono solo la metà.

---

## 2. Specifica Matematica e Funzioni Pure — `public/games/asta/regole.js`

Due unità diverse, mai confonderle: i **dobloni** 💰 si spendono, le **stelle** ⭐ fanno la classifica.

**Questo pezzo è già stato provato: copialo così com'è** e costruisci il resto attorno.

```js
import { clamp, seeded } from '../../shared/util.js';

export const LOTTI = 6;
export const DOBLONI = 40; // a testa, per tutta la partita
export const MANCIA_BLUFF = 4;
export const PREZZO_MAX = 60;
export const T_SBIRCIA = 3.6; // si legge l'indizio (il primo lotto dura 1,5 s in più)
export const T_MANI = 1.3; // "mani su!"
export const T_GRAZIA = 0.25; // un pollice che scivola non ti butta fuori
export const T_MARTELLO = 3.2;

// Quanti pezzi uguali si vendono per ogni lotto: circa uno ogni 3 giocatori.
export const pezzi = (n) => Math.max(1, Math.round(n / 3));

// Il prezzo dopo t secondi: 5 a 1,7 s, 10 a 3,2 s, 20 a 5,4 s, 30 a 7,1 s, 45 a 9,3 s.
export const prezzo = (t) => Math.min(PREZZO_MAX, 1 + Math.floor(1.8 * t + 0.32 * t * t));

// min e max = stima pubblica in stelle, quella che si vede sulla TV
export const CATALOGO = [
  { nome: 'La Teiera della Nonna', emoji: '🫖', min: 4, max: 24 },
  { nome: 'Il Quadro Storto', emoji: '🖼️', min: 5, max: 30 },
  { nome: 'La Papera di Marmo', emoji: '🦆', min: 2, max: 26 },
  { nome: 'La Corona Ammaccata', emoji: '👑', min: 8, max: 36 },
  { nome: 'Il Violino Senza Corde', emoji: '🎻', min: 4, max: 32 },
  { nome: 'Il Vaso Forse Cinese', emoji: '🏺', min: 6, max: 34 },
  { nome: 'La Lampada Strofinata', emoji: '🪔', min: 3, max: 33 },
  { nome: 'L’Orologio Fermo', emoji: '🕰️', min: 5, max: 28 },
];
export const CASSA = { nome: 'La Cassa Misteriosa', emoji: '🧰', min: 0, max: 45 };

function mescola(arr, r) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Un indizio è sempre VERO: da <= valore <= a.
export function indizio(tipo, { min, max }, valore, r) {
  const ampiezza = max - min;
  const largo = Math.round(ampiezza * 0.35);
  if (tipo === 'esatto') return { tipo, da: valore, a: valore };
  if (tipo === 'almeno') return { tipo, da: Math.max(min, valore - r.int(0, largo)), a: max };
  if (tipo === 'alpiu') return { tipo, da: min, a: Math.min(max, valore + r.int(0, largo)) };
  const w = Math.round(ampiezza * 0.4);
  const da = clamp(valore - r.int(0, w), min, max - w);
  return { tipo: 'tra', da, a: da + w };
}

// I 6 lotti con valore vero e indizi privati: [{ nome, emoji, min, max, valore, indizi: { id: indizio } }].
// Ognuno riceve UNA soffiata esatta, in uno dei primi 5 lotti, e gli altri indizi a rotazione:
// alla fine tutti hanno avuto la stessa quantità di informazioni.
export function programma(ids, seme) {
  const r = seeded(seme);
  const lotti = [...mescola(CATALOGO, r).slice(0, LOTTI - 1), CASSA];
  const soffiata = new Map(mescola(ids, r).map((id, i) => [id, i % (LOTTI - 1)]));
  return lotti.map((o, l) => {
    const valore = r.int(o.min, o.max);
    const indizi = {};
    ids.forEach((id, i) => {
      const tipo = soffiata.get(id) === l ? 'esatto' : ['almeno', 'alpiu', 'tra'][(l + i) % 3];
      indizi[id] = indizio(tipo, o, valore, r);
    });
    return { ...o, valore, indizi };
  });
}

// Chi compra. gara = [{ id, uscita }]: uscita è il momento in cui ha abbassato la paletta, null se è ancora su.
// Vincono i K che hanno resistito di più; a pari istante decide il caso, non l'ordine della lista.
export function vincitori(gara, K, r) {
  return gara
    .map((g) => ({ ...g, sorte: r.next() }))
    .sort((a, b) => (b.uscita ?? Infinity) - (a.uscita ?? Infinity) || a.sorte - b.sorte)
    .slice(0, K)
    .map((g) => g.id);
}

// Stelle finali. A pari stelle vince chi ha più dobloni in tasca, poi chi è rimasto più a lungo
// con la paletta alzata (coraggio = secondi in tutta la partita).
export function stelleFinali({ stelle, soldi, coraggio }) {
  return stelle + Math.floor(soldi / 2) + clamp(soldi, 0, 99) * 0.001 + clamp(coraggio, 0, 99) * 0.00001;
}
```

**Come va un lotto** (in una funzione pura `passoAsta(asta, dt)` o in `host.js`):
1. **In gara** entrano quelli col pollice appoggiato quando finisce `T_MANI`. Chi non c'è salta il lotto.
2. Il tempo `t` parte da zero e il prezzo è `prezzo(t)`. Un giocatore **esce** quando:
   - stacca il pollice per più di `T_GRAZIA` secondi (la sua `uscita` è il momento in cui l'ha **staccato**, non quando scade la grazia);
   - il prezzo supera i suoi dobloni: esce da solo, **al verde**.
3. L'asta si chiude appena restano in gara `K = pezzi(n)` persone **o meno**. Se erano già così poche all'inizio, comprano tutte a `1` doblone (affare d'oro!). Se non c'era nessuno il pezzo resta invenduto.
4. Se nello stesso istante escono in troppi e restano meno di `K`, i posti vuoti vanno a chi è uscito per ultimo (`vincitori`).
5. **Prezzo finale** `p` = il prezzo nel momento dell'ultima uscita. Lo pagano tutti i vincitori, uguale: `soldi -= Math.min(p, soldi)`, `stelle += valore`. Intanto, a ogni passo dell'asta, `coraggio += dt` per chi è ancora in gara.
6. **Bluff riuscito** 😈: se `p > valore`, l'ultimo che si è ritirato **di sua volontà** (non chi è finito al verde) riceve `MANCIA_BLUFF` dobloni dal banditore: li ha fatti pagare troppo.

**Classifica**: `punteggi[id] = stelleFinali(g)`, dettaglio `"41 ⭐ · 2 pezzi · 💰 7"` (i dobloni si vedono perché decidono i pari merito).

**Perché i numeri sono così** (provato in simulazione, non tornare indietro): se i soldi avanzati valgono per intero, la scelta migliore è non comprare mai. Con queste regole, su 500 partite per ogni numero di giocatori: chi non partecipa arriva **ultimo**, chi resta sempre su fino all'ultimo doblone e chi si ferma troppo presto finiscono sotto la media, chi ragiona sull'indizio fa meglio di tutti e tre. Prezzo medio tra `14` e `19`, circa `2` pezzi a testa, quasi nessuno a mani vuote, e in circa metà dei lotti chi compra ha pagato troppo (è lì che scatta il bluff). Lo spareggio serve: chi compra gli stessi pezzi ha le stesse stelle, e in 16 senza spareggio il primo posto finirebbe spesso in parità.

---

## 3. Rendering TV 1920×1080 e Ciclo di Vita — `public/games/asta/host.js`

1. **Sala d'aste**: velluto viola, lampadario, cornici storte. A sinistra il **banditore** (`ctx.avatar` con un personaggio fisso, parrucca o cilindro) al suo leggio col martelletto; al centro il pezzo su un piedistallo che gira piano, disegnato grande (emoji a `190` px con luce sotto), col nome e `Stima: da 4 a 24 ⭐ · pezzi in vendita: 3`.
2. **Il prezzo** è il protagonista: enorme (`dim` da `150` a `230` man mano che sale), con un battito a ogni scatto, da bianco a oro a rosso. In alto `Lotto 3/6`.
3. **Il pubblico**: `ctx.griglia(n, 40, 640, 1840, 410, { rapporto: 0.8, spazio: 12 })`. In ogni riquadro l'avatar, il nome (`ctx.etichetta`), `💰 23` e `⭐ 31`. Sopra chi è in gara una **paletta** del suo colore alzata bene in alto, con `pose: 'jump'`; chi esce la abbassa con `pose: 'sad'`, si ingrigisce e sotto compare `fuori a 14`.
4. **Fasi** (misurate sommando `dt`): **sbircia** (`3.6 s`, il primo lotto `5.1`: `🤫 Leggete il telefono… e nascondetelo!`) → **mani** (`1.3 s`: `MANI SU!`) → **asta** (di solito `4–6 s`, quasi mai più di `9`) → **martello** (`3.2 s`): `E uno… e due…` con `ctx.sfx.rullo(1)`, poi il colpo e il valore vero che appare.

| Momento | Effetti e suoni (nomi reali) |
|---|---|
| il prezzo scatta | `ctx.sfx.tic()` |
| qualcuno esce | `ctx.sfx.lancio()` e la sua paletta cade |
| qualcuno finisce i soldi | `ctx.sfx.fallimento()` e `AL VERDE!` |
| aggiudicato | `ctx.sfx.colpo(1)`, `ctx.fx.scuoti(6)`, `AGGIUDICATO A 17!` |
| valore maggiore del prezzo | `ctx.sfx.fanfara()`, `ctx.fx.particelle` dorate a `stella`, `AFFARE! 23 ⭐` |
| valore minore del prezzo | `ctx.sfx.fallimento()`, `FREGATURA! Solo 9 ⭐`, vincitori con `espr: 'triste'` |
| bluff riuscito | `ctx.fx.testo(x, y, '😈 BLUFF! +4 💰', { colore: '#fde047' })` su chi si è ritirato per ultimo |
| ultimo lotto | `ctx.sfx.segnale()` e banner `🧰 LA CASSA MISTERIOSA: PUÒ VALERE 45… O NIENTE!` |

5. **SEGRETI — regola tassativa**: la TV non mostra **mai** gli indizi, né chi ha la soffiata, né prima né dopo. Il `valore` si disegna solo dopo il colpo di martello. Gli indizi viaggiano solo con `ctx.vista(id, …)` verso il loro proprietario, **mai** con `ctx.vista('*', …)`. Pubblici invece: chi ha la paletta alzata, i dobloni e le stelle di tutti (in sala si vedrebbero).
6. Nell'ultimo lotto nascondi le stelle (`⭐ ?`). Dopo il sesto lotto chiama una sola volta `ctx.fine({ punteggi, dettagli })`.

---

## 4. Ergonomia Touch, Postura e Feedback iOS — `public/games/asta/phone.js`

Telefono in verticale, prefisso CSS `ast-`. Lo schermo cambia completamente con la fase:
1. **Sbircia** 🤫: carta privata su fondo scuro, testo enorme: `Vale ALMENO 14 ⭐`, `Vale AL MASSIMO 20 ⭐`, `Vale TRA 9 e 17 ⭐`, oppure la soffiata, dorata: `🤫 SOFFIATA! Vale ESATTAMENTE 18 ⭐`. Sotto, piccolo: `Tienilo stretto al petto!`. In un angolo i tuoi dobloni.
2. **Mani su / asta** 🙋: **l'indizio sparisce** (il telefono sta per essere alzato davanti a tutti: chi se l'è dimenticato, peggio per lui). Tutto lo schermo diventa una paletta nel colore `api.io.colore`, col tuo personaggio e la scritta `APPOGGIA IL POLLICE E ALZA IL TELEFONO!`. Col pollice giù: colore pieno, bordo luminoso, `IO! 🙋`. Staccato: grigio, `FUORI a 14`. Chi è uscito non può rientrare in quel lotto.
3. **Martello**: `Hai comprato a 17! Vale 23 ⭐: affare!`, `Fregatura!`, `😈 Bluff riuscito: +4 dobloni` o `Risparmiato!`, con dobloni e stelle aggiornati.

**Il pollice**: tutta l'area di gioco è sensibile. Tieni un `Set` di `pointerId`: la paletta è su finché c'è **almeno un dito**, così chi cambia presa non cade fuori. Al `pointerdown` usa `cattura(el, e.pointerId)` (da `../../phone/widgets.js`) e `e.preventDefault()`; gestisci `pointerup` **e** `pointercancel` (l'iPhone può annullare il tocco da solo: la grazia di `0,25 s` serve anche a questo).

**Protocollo**
- Telefono → TV: `api.invia({ su: 1 })` e `api.invia({ su: 0 })`, solo quando cambia. Funziona già nella fase `mani` e anche se uno appoggia il pollice in anticipo.
- TV → telefono: `ctx.vista(id, { fase: 'attesa' | 'sbircia' | 'mani' | 'asta' | 'martello', lotto, tot: 6, soldi, stelle, indizio, inGara, esito })`. `indizio` è valorizzato **solo** in `sbircia` e solo per il suo proprietario. `esito` solo in `martello`: `{ comprato, prezzo, valore, bluff }`.
- `ctx.invia(id, …)` per i lampi, ognuno con vibrazione **e** segnale visivo:
  - `{ parte: 1 }` a chi è in gara → `api.vibra(30)`;
  - `{ caldo: 1 }` quando manca un solo ritiro alla fine → `api.vibra([20, 20, 20])` e bordo che pulsa `Manca uno!`;
  - `{ fuori: prezzo, verde: true | false }` → `api.vibra(60)`;
  - `{ comprato: 1 }` → `api.vibra([40, 30, 90])` e coriandoli sul telefono.
- In `host.js` implementa `rientrato(id)`: chi ricarica la pagina non ha più il pollice giù, quindi `su = false`. Anche un telefono scollegato (`!ctx.connesso(id)`) vale come paletta abbassata.
- `smonta()` ferma i timer e toglie i listener.

---

## 5. Bot CPU Semplici a Una Sola Difficoltà — `bot(id, dt)`

> **REGOLA OBBLIGATORIA**: **NON progettare né calibrare 3 livelli diversi**. Un **unico cervello semplice e leggerissimo** (`60 fps × 16 bot`), uguale per Facile, Normale e Difficile: niente `cpu.livello`, `cpu.per`, `cpu.tra`, e neanche `cpu.reazione()` o `cpu.pensa()` (cambiano con il livello). Usa `cpu.num`, `cpu.prob`, `cpu.gauss`, `cpu.tratti` e `cpu.mem`. Marca il gioco come **`una sola difficoltà`** nel commento in cima a `host.js`, in `LEGGIMI.md` e in `ANALISI-MINIGIOCHI.md`.

**Onestà**: il bot legge **solo il proprio indizio** e quello che c'è sulla TV. Mai `lotto.valore`, mai gli indizi degli altri. Decide **una volta sola per lotto** (nella fase `sbircia`) fin dove arrivare:
1. `stima` = metà tra gli estremi del suo indizio, che non esce mai dalla stima pubblica.
2. Con la soffiata `limite = stima + 1`; altrimenti `limite = stima * (0.8 + 0.3 * cpu.tratti.aggressivita) + cpu.gauss() * 1.8`.
3. `quota = soldi / lotti rimasti (questo compreso)`: sopra `14` moltiplica il limite per `1.18` (ha soldi da spendere), sotto `6` per `0.92`.
4. Nel `15%` dei casi bluffa: `limite += cpu.num(2, 7)`. Mai oltre i suoi soldi.
5. Alza la paletta con `this.input(id, { su: 1 })` a un momento casuale della fase `mani`; quando il prezzo raggiunge il limite la abbassa con `this.input(id, { su: 0 })` dopo `cpu.num(0.1, 0.35)` secondi. Se il limite è sotto `2` non partecipa.

---

## 6. Trappole già Note del Progetto

- **Nomi esatti di effetti e suoni**: nei test `ctx.fx` e `ctx.sfx` sono finti e accettano qualsiasi nome, nel browser un nome sbagliato blocca la partita. Esistono solo `fx`: `particelle, coriandoli, testo, anello, scuoti, lampo`; `sfx`: `click, bip, via, pop, entra, colpo(forza), splash, zap, sparo, moneta, ding, whoosh, lancio, tic, fallimento, fanfara, rullo(durata), boom, segnale, punto(i)`.
- `disegna(g)` viene chiamata già nel 3-2-1, **prima** di `inizia()`; dopo `ctx.fine` il gioco va avanti ancora `1,8 s`. In entrambi i casi non deve rompersi niente. Manda almeno una `ctx.vista` già dentro `crea(ctx)` (senza indizi).
- La pausa ferma `aggiorna` e `ctx.tempo`, **non** `ctx.ora()`: prezzo e fasi si misurano sommando `dt`, non con l'orologio.
- In `host.js` come riempimenti usa solo colori, `createLinearGradient` e `createRadialGradient`; niente `Path2D` o `getImageData` (nei test il canvas è finto).
- Safari su iPhone ignora `navigator.vibrate`: ogni `api.vibra()` va sempre con un segnale visivo.

---

## 7. Checklist Finale Obbligatoria

1. **`public/games/index.js`**: `'asta'` in `ELENCO` e `'paletta'` in `CONTROLLI`.
2. **`LEGGIMI.md`**: aggiungi `🔨 Chi Offre di Più?` nella voce **BOT DA CREARE / CALIBRARE** marcandolo **`una sola difficoltà`**; la riga nella tabella dei minigiochi; la sottosezione dedicata con `> ⚠️ **BOT CPU: una sola difficoltà** — Facile, Normale e Difficile giocano tutti uguali.`; `test/asta.test.mjs` nell'elenco dei test.
3. **Auto-aggiornamento di `ANALISI-MINIGIOCHI.md`**: scheda tecnica di `🔨 Chi Offre di Più? (asta)` in fondo alla **Sezione 2**, marcata **`una sola difficoltà`**; `asta` nella **Matrice della Sezione 3** (famiglia *Secondo Schermo Privato / Ruoli / Psicologia*) e togli *"Asta / Bluff a risorse limitate"* dagli Spazi Creativi Aperti (il quiz visivo d'osservazione resta libero); nella **Sezione 4** lo stato di `prompts-minigiochi/15-asta.md` passa da `📝 Prompt pronto` a `✅ Implementato`.
4. **Test `test/asta.test.mjs`**:
   - `prezzo`: parte da `1`, non scende mai, non supera `PREZZO_MAX`; `pezzi`: `1` con 3 giocatori, `3` con 8, `5` con 16;
   - `programma`, per 3–16 giocatori e molti semi: ogni indizio contiene il valore vero e sta dentro la stima pubblica; ognuno riceve **esattamente una** soffiata e mai sulla Cassa; stesso seme = stessa partita;
   - `vincitori`: prima chi è ancora su, poi chi è uscito per ultimo; a pari istante, su molte prove, nessun posto della lista è favorito;
   - un lotto intero: chi resta paga il prezzo dell'ultima uscita; affare a `1` quando sono già in pochi; al verde; invenduto; grazia di `0,25 s`; mancia del bluff solo se `p > valore` e solo a chi si è ritirato da sé;
   - i soldi non vanno mai sotto `0`; metà dei dobloni avanzati diventa stelle; a pari stelle decidono prima i dobloni, poi il coraggio;
   - **segretezza**: in una partita simulata nessuna vista mandata a `'*'` contiene `indizio` o `valore`, e ogni telefono riceve solo il proprio indizio.
5. **Verifica completa**: `node --test test/asta.test.mjs`, poi solo questo gioco nella prova con 3, 8 e 16 bot (PowerShell: `$env:GIOCHI='asta'; node --test test/giochi.test.mjs; Remove-Item Env:GIOCHI`; bash: `GIOCHI=asta node --test test/giochi.test.mjs`), poi `npm test` completo e verde. Infine avvia il server (`npm start`), apri `/schermo`, gioca una partita vera con i bot e, se puoi, da un telefono: il pollice deve reggere tutta l'asta anche col telefono in aria, e sulla TV non deve mai comparire un indizio. Alla fine ferma il server che hai avviato.
````
