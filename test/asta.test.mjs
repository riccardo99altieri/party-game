// Test unitari e di segretezza per 🔨 Chi Offre di Più? (public/games/asta/).

import test from 'node:test';
import assert from 'node:assert/strict';
import { seeded, coloreGiocatore, griglia } from '../public/shared/util.js';
import { casuale, prepara, disegnaAvatar, disegnaTesta } from '../public/shared/avatar.js';
import { testo, pannello, etichetta, barraTempo, testoSu } from '../public/host/stage.js';
import { creaCpu } from '../public/games/cpu.js';
import {
  LOTTI,
  DOBLONI,
  MANCIA_BLUFF,
  PREZZO_MAX,
  T_GRAZIA,
  CASSA,
  pezzi,
  prezzo,
  programma,
  vincitori,
  stelleFinali,
  creaStatoGiocatori,
  creaAsta,
  impostaPollice,
  passoAsta,
  applicaEsito,
  risultati,
} from '../public/games/asta/regole.js';
import astaDef from '../public/games/asta/host.js';

function finto2d() {
  const gradiente = { addColorStop() {} };
  return new Proxy(
    {},
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradiente;
        if (prop === 'measureText') return (s) => ({ width: String(s).length * 10 });
        if (prop === 'getContext') return () => finto2d();
        if (prop === 'toDataURL') return () => 'data:image/jpeg;base64,';
        return () => {};
      },
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
    },
  );
}

test('prezzo e pezzi: curva monotona, limiti e conteggio pezzi', () => {
  assert.equal(pezzi(3), 1);
  assert.equal(pezzi(8), 3);
  assert.equal(pezzi(16), 5);

  assert.equal(prezzo(0), 1);
  let prev = prezzo(0);
  for (let t = 0.05; t <= 20; t += 0.05) {
    const p = prezzo(t);
    assert.ok(p >= prev, `il prezzo è sceso a t=${t.toFixed(2)}: ${p} < ${prev}`);
    assert.ok(p <= PREZZO_MAX, `il prezzo supera PREZZO_MAX: ${p}`);
    prev = p;
  }
  assert.equal(prezzo(20), PREZZO_MAX);
  for (const [t, atteso] of [
    [1.7, 5],
    [3.2, 10],
    [5.4, 20],
    [7.1, 30],
    [9.3, 45],
  ]) {
    assert.ok(Math.abs(prezzo(t) - atteso) <= 1, `prezzo(${t})=${prezzo(t)} lontano da ${atteso}`);
  }
});

test('programma: indizi sempre veri, dentro la stima, una sola soffiata esatta mai sulla Cassa e determinismo', () => {
  for (let n = 3; n <= 16; n++) {
    const ids = Array.from({ length: n }, (_, i) => `g${i}`);
    for (let seme = 1; seme <= 20; seme++) {
      const p1 = programma(ids, seme * 97 + n);
      const p2 = programma(ids, seme * 97 + n);
      assert.deepEqual(p1, p2, 'stesso seme deve dare la stessa partita');
      assert.equal(p1.length, LOTTI);
      assert.equal(p1[LOTTI - 1].nome, CASSA.nome);

      const soffiate = new Map(ids.map((id) => [id, 0]));
      p1.forEach((lotto, lIdx) => {
        assert.ok(lotto.valore >= lotto.min && lotto.valore <= lotto.max);
        for (const id of ids) {
          const ind = lotto.indizi[id];
          assert.ok(ind, `manca indizio per ${id} nel lotto ${lIdx}`);
          assert.ok(ind.da >= lotto.min && ind.a <= lotto.max, 'indizio fuori dalla stima pubblica');
          assert.ok(ind.da <= lotto.valore && lotto.valore <= ind.a, 'indizio non contiene il valore vero');
          if (ind.tipo === 'esatto') {
            assert.equal(ind.da, lotto.valore);
            assert.equal(ind.a, lotto.valore);
            assert.notEqual(lIdx, LOTTI - 1, 'la soffiata non deve mai capitare sulla Cassa');
            soffiate.set(id, soffiate.get(id) + 1);
          }
        }
      });

      for (const id of ids) {
        assert.equal(soffiate.get(id), 1, `il giocatore ${id} (n=${n}) deve ricevere esattamente 1 soffiata`);
      }
    }
  }
});

test('vincitori: priorità a chi resta su, poi ultima uscita, e nessuna preferenza posizionale a pari istante', () => {
  const r = seeded(12345);
  const res = vincitori(
    [
      { id: 'a', uscita: 2.0 },
      { id: 'b', uscita: null },
      { id: 'c', uscita: 4.5 },
      { id: 'd', uscita: null },
      { id: 'e', uscita: 3.1 },
    ],
    3,
    r,
  );
  assert.deepEqual(new Set(res), new Set(['b', 'd', 'c']));

  // 2000 prove con pari istante: nessun indice deve essere favorito.
  const conta = [0, 0, 0, 0];
  const ids = ['i0', 'i1', 'i2', 'i3'];
  for (let seme = 1; seme <= 2000; seme++) {
    const [w] = vincitori(
      ids.map((id) => ({ id, uscita: 3.0 })),
      1,
      seeded(seme),
    );
    conta[ids.indexOf(w)]++;
  }
  for (const c of conta) {
    assert.ok(c > 420 && c < 580, `distribuzione sospetta sui pari merito: ${JSON.stringify(conta)}`);
  }
});

test('lotto intero: prezzo ultima uscita, affare a 1, al verde, invenduto, grazia e mancia bluff', () => {
  const lottoBasso = { nome: 'Test', emoji: '🧪', min: 1, max: 30, valore: 4, indizi: {} };
  const lottoAlto = { nome: 'Tesoro', emoji: '💎', min: 1, max: 30, valore: 25, indizi: {} };

  // 1) Invenduto quando nessuno alza la paletta
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    const asta = creaAsta(lottoBasso, st, 3, 1);
    assert.equal(asta.chiusa, true);
    assert.equal(asta.esito.invenduto, true);
    assert.deepEqual(asta.esito.vincitori, []);
    applicaEsito(st, asta);
    assert.equal(st.get('a').soldi, DOBLONI);
    assert.equal(st.get('a').stelle, 0);
  }

  // 2) Affare d'oro a 1 doblone quando entrano <= K giocatori
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    st.get('a').su = true;
    const asta = creaAsta(lottoAlto, st, 3, 2);
    assert.equal(asta.chiusa, true);
    assert.equal(asta.esito.affareUno, true);
    assert.equal(asta.esito.prezzo, 1);
    assert.deepEqual(asta.esito.vincitori, ['a']);
    applicaEsito(st, asta);
    assert.equal(st.get('a').soldi, DOBLONI - 1);
    assert.equal(st.get('a').stelle, 25);
    assert.equal(st.get('a').pezzi, 1);
  }

  // 3) Grazia di 0,25 s: riappoggiare entro la grazia salva, rilasciare oltre fa uscire al momento del rilascio
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    for (const g of st.values()) g.su = true;
    const asta = creaAsta(lottoAlto, st, 3, 3);
    for (let i = 0; i < 10; i++) passoAsta(asta, 0.1); // t = 1.0
    impostaPollice(asta, 'a', false);
    passoAsta(asta, 0.15); // dentro grazia
    impostaPollice(asta, 'a', true);
    passoAsta(asta, 0.25);
    assert.equal(asta.gara.find((x) => x.id === 'a').uscita, null, 'a doveva restare in gara grazie alla grazia');

    // Ora 'b' rilascia a t = 2.0 e non torna più su
    while (asta.t < 2.0) passoAsta(asta, 0.05);
    const tRilascio = asta.t;
    impostaPollice(asta, 'b', false);
    let evUscita = null;
    for (let i = 0; i < 10; i++) {
      const evs = passoAsta(asta, 0.05);
      const u = evs.find((e) => e.tipo === 'uscita' && e.id === 'b');
      if (u) evUscita = u;
    }
    assert.ok(evUscita, 'b deve uscire dopo T_GRAZIA');
    assert.ok(Math.abs(evUscita.uscita - tRilascio) < 1e-9, 'uscita deve essere il momento del rilascio, non la fine grazia');
  }

  // 4) Prezzo finale = ultima uscita, mancia bluff SOLO se p > valore e SOLO a ritiro volontario
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    for (const g of st.values()) g.su = true;
    const asta = creaAsta(lottoBasso, st, 3, 4);
    while (asta.prezzoCorrente < 10) passoAsta(asta, 0.05);
    impostaPollice(asta, 'a', false);
    passoAsta(asta, T_GRAZIA + 0.05);
    assert.equal(asta.chiusa, false);
    impostaPollice(asta, 'b', false);
    const tUscitaB = asta.t;
    while (!asta.chiusa) passoAsta(asta, 0.05);
    const prezzoAtteso = prezzo(tUscitaB);
    assert.equal(asta.esito.prezzo, prezzoAtteso);
    assert.ok(prezzoAtteso > lottoBasso.valore);
    assert.deepEqual(asta.esito.vincitori, ['c']);
    assert.equal(asta.esito.bluffatore, 'b');
    assert.equal(asta.esito.mancia, MANCIA_BLUFF);
    applicaEsito(st, asta);
    assert.equal(st.get('c').soldi, DOBLONI - prezzoAtteso);
    assert.equal(st.get('b').soldi, DOBLONI + MANCIA_BLUFF);
  }

  // 5) Al verde: esce da solo, NESSUNA mancia bluff anche se p > valore
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    st.get('a').soldi = 6;
    st.get('b').soldi = 8;
    st.get('c').soldi = 40;
    for (const g of st.values()) g.su = true;
    const asta = creaAsta(lottoBasso, st, 3, 5);
    while (!asta.chiusa) passoAsta(asta, 0.05);
    assert.deepEqual(asta.esito.vincitori, ['c']);
    assert.equal(asta.esito.bluffatore, null, 'chi finisce al verde non prende la mancia del bluff');
    assert.equal(asta.gara.find((x) => x.id === 'b').motivo, 'alVerde');
  }

  // 6) Nessuna mancia bluff se p <= valore
  {
    const st = creaStatoGiocatori(['a', 'b', 'c']);
    for (const g of st.values()) g.su = true;
    const asta = creaAsta(lottoAlto, st, 3, 6);
    impostaPollice(asta, 'a', false);
    impostaPollice(asta, 'b', false);
    while (!asta.chiusa) passoAsta(asta, 0.05);
    assert.ok(asta.esito.prezzo <= lottoAlto.valore);
    assert.equal(asta.esito.bluffatore, null);
  }

  // 7) Uscite simultanee che lasciano meno di K: i posti vuoti vanno a chi è uscito per ultimo via vincitori
  {
    const st = creaStatoGiocatori(['a', 'b', 'c', 'd', 'e', 'f']); // K = 2
    for (const g of st.values()) g.su = true;
    const asta = creaAsta(lottoAlto, st, 6, 7);
    passoAsta(asta, 0.5);
    impostaPollice(asta, 'a', false);
    impostaPollice(asta, 'b', false);
    passoAsta(asta, T_GRAZIA + 0.05); // a, b escono presto
    assert.equal(asta.chiusa, false);
    passoAsta(asta, 0.5);
    // gli ultimi 4 escono insieme -> 2 posti vanno tra {c, d, e, f}
    impostaPollice(asta, 'c', false);
    impostaPollice(asta, 'd', false);
    impostaPollice(asta, 'e', false);
    impostaPollice(asta, 'f', false);
    while (!asta.chiusa) passoAsta(asta, 0.05);
    assert.equal(asta.esito.vincitori.length, 2);
    for (const w of asta.esito.vincitori) {
      assert.ok(['c', 'd', 'e', 'f'].includes(w), `vincitore inatteso: ${w}`);
    }
  }
});

test('soldi mai sotto 0, conversione dobloni in stelle e spareggi', () => {
  const st = creaStatoGiocatori(['a', 'b', 'c']);
  st.get('a').soldi = 5;
  st.get('a').su = true;
  const asta = {
    gara: [{ id: 'a', coraggio: 3.5 }],
    esito: { invenduto: false, vincitori: ['a'], prezzo: 20, valore: 10, bluffatore: null, mancia: 0 },
  };
  applicaEsito(st, asta);
  assert.equal(st.get('a').soldi, 0, 'i dobloni non devono mai scendere sotto 0');

  // Metà dobloni avanzati -> stelle
  assert.equal(Math.floor(stelleFinali({ stelle: 10, soldi: 9, coraggio: 0 })), 14);
  assert.equal(Math.floor(stelleFinali({ stelle: 10, soldi: 8, coraggio: 0 })), 14);

  // Spareggio 1: stessi punti interi, vince chi ha più dobloni
  assert.ok(stelleFinali({ stelle: 10, soldi: 9, coraggio: 1 }) > stelleFinali({ stelle: 10, soldi: 8, coraggio: 50 }));

  // Spareggio 2: stesse stelle e stessi dobloni, vince chi ha più coraggio
  assert.ok(stelleFinali({ stelle: 10, soldi: 8, coraggio: 20 }) > stelleFinali({ stelle: 10, soldi: 8, coraggio: 10 }));

  const ris = risultati(st);
  assert.ok(ris.dettagli.a.includes('⭐'));
  assert.ok(ris.dettagli.a.includes('💰'));
});

test('segretezza in una partita simulata di host.js', () => {
  const prevDoc = globalThis.document;
  globalThis.document = { createElement: () => finto2d() };
  try {
    const n = 8;
    const lista = Array.from({ length: n }, (_, i) => ({
      id: `p${i}`,
      nome: `Bot ${i + 1}`,
      av: prepara(casuale(i)),
      idx: i,
      colore: coloreGiocatore(i),
      bot: true,
      livello: i % 3,
      connesso: true,
    }));
    const viste = [];
    const cervelli = new Map();
    const efx = new Proxy({}, { get: () => () => {} });
    let risultato = null;
    let tempoMs = 1_000_000;

    const ctx = {
      run: 'test-segretezza',
      modo: 'libera',
      giocatori: lista,
      W: 1920,
      H: 1080,
      tempo: 0,
      fx: efx,
      sfx: efx,
      vista: (chi, s) => viste.push({ chi, s: structuredClone(s) }),
      invia: () => {},
      fine: (r) => {
        if (!risultato) risultato = r;
      },
      dopo: () => {},
      ora: () => tempoMs,
      giocatore: (id) => lista.find((p) => p.id === id),
      cpu: (id) => {
        if (!cervelli.has(id)) cervelli.set(id, creaCpu(lista.find((p) => p.id === id)));
        return cervelli.get(id);
      },
      connesso: () => true,
      avatar: disegnaAvatar,
      testa: disegnaTesta,
      testo,
      pannello,
      etichetta,
      barraTempo,
      griglia,
      testoSu,
    };

    const g = finto2d();
    const gioco = astaDef.crea(ctx);
    gioco.disegna(g);
    gioco.inizia();
    const dt = 1 / 30;
    for (let passo = 0; passo < 300 * 30 && !risultato; passo++) {
      tempoMs += dt * 1000;
      ctx.tempo += dt;
      for (const p of lista) gioco.bot(p.id, dt);
      gioco.aggiorna(dt);
      if (passo % 15 === 0) gioco.disegna(g);
    }

    assert.ok(risultato, 'la partita simulata deve concludersi');
    assert.ok(viste.length > 0, 'devono esserci viste inviate ai telefoni');

    const soffiateViste = new Map(lista.map((p) => [p.id, new Set()]));
    for (const { chi, s } of viste) {
      if (chi === '*') {
        assert.equal('indizio' in s, false, 'broadcast * non deve contenere indizio');
        assert.equal('valore' in s, false, 'broadcast * non deve contenere valore');
        continue;
      }
      if (s.fase !== 'sbircia') {
        assert.equal(s.indizio, null, `indizio esposto fuori da sbircia (fase=${s.fase})`);
      } else {
        assert.ok(s.indizio, `indizio mancante in sbircia per ${chi}`);
        if (s.indizio.tipo === 'esatto') {
          assert.notEqual(s.lotto, LOTTI, 'soffiata non permessa sulla Cassa');
          soffiateViste.get(chi).add(s.lotto);
        }
      }
      if (s.fase !== 'martello' && s.esito !== null) {
        assert.fail(`esito con valore esposto fuori da martello (fase=${s.fase})`);
      }
    }

    for (const p of lista) {
      assert.equal(soffiateViste.get(p.id).size, 1, `${p.id} deve vedere esattamente 1 soffiata`);
    }
  } finally {
    globalThis.document = prevDoc;
  }
});
