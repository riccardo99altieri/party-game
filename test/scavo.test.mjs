// Test unitari delle regole pure di Scavo Faraonico.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLS, RIGHE, TOT_CELLE,
  STRATO_PULITO, STRATO_SABBIA, STRATO_ROCCIA,
  T_BLOCCO_BOOM, T_CAMBIO_LASTRA, T_CAMERA_FARAONE,
  BONUS_SCAVO_PULITO, PENALITA_DINAMITE,
  MAX_SPAZZOLA_RAFFICA,
  indiceDaCoord, celleOggetto, generaLastra, nuovoScavatore, aggiornaScavatore,
  applicaPicconata, applicaSpazzolata, punteggioFinale, dettaglioFinale,
} from '../public/games/scavo/regole.js';

function verificaDistanze(lastra) {
  const objs = lastra.oggetti;
  for (let i = 0; i < objs.length; i++) {
    const a = objs[i];
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= COLS && a.y + a.h <= RIGHE, 'oggetto dentro la griglia');
    for (let j = i + 1; j < objs.length; j++) {
      const b = objs[j];
      const separati = (
        a.x + a.w + 1 <= b.x ||
        b.x + b.w + 1 <= a.x ||
        a.y + a.h + 1 <= b.y ||
        b.y + b.h + 1 <= a.y
      );
      assert.ok(separati, `oggetti ${i} (${a.tipo}) e ${j} (${b.tipo}) troppo vicini`);
    }
  }
}

test('generaLastra è deterministica, senza sovrapposizioni e con roccia 35–45%', () => {
  const a = generaLastra(4242, 0, false);
  const b = generaLastra(4242, 0, false);
  const c = generaLastra(4242, 1, false);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.oggetti, c.oggetti);

  for (let k = 0; k < 25; k++) {
    const l = generaLastra(1000 + k * 13, k, false);
    assert.equal(l.strato.length, TOT_CELLE);
    assert.equal(l.oggetti.filter((o) => o.tipo !== 'dinamite').length, 3);
    assert.equal(l.oggetti.filter((o) => o.tipo === 'dinamite').length, 2);
    verificaDistanze(l);
    const rocce = l.strato.filter((v) => v === STRATO_ROCCIA).length;
    const frac = rocce / TOT_CELLE;
    assert.ok(frac >= 0.34 && frac <= 0.46, `roccia fuori range: ${(frac * 100).toFixed(1)}%`);
  }

  // Camera del Faraone: +1 scarabeo extra (totale 4 reperti buoni, 2 scarabei)
  const f = generaLastra(777, 3, true);
  assert.equal(f.oggetti.filter((o) => o.tipo === 'scarabeo').length, 2);
  assert.equal(f.oggetti.filter((o) => o.tipo !== 'dinamite').length, 4);
  verificaDistanze(f);
});

test('spazzola pulisce solo la sabbia (1->0) e non la roccia (2); piccone spacca 3×3 roccia (2->1)', () => {
  const g = nuovoScavatore(99, 0, false);
  // Prepara un'area di test 3×3 controllata lontano dagli oggetti
  g.lastra.oggetti = [];
  g.lastra.strato.fill(STRATO_SABBIA);
  const cx = 5;
  const cy = 5;
  const idxRoccia = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const idx = indiceDaCoord(cx + dx, cy + dy);
      g.lastra.strato[idx] = STRATO_ROCCIA;
      idxRoccia.push(idx);
    }
  }

  // La spazzola non rompe la roccia
  const spRoccia = applicaSpazzolata(g, idxRoccia, 0);
  assert.equal(spRoccia.ok, false);
  assert.equal(spRoccia.bloccateRoccia, 9);
  for (const idx of idxRoccia) assert.equal(g.lastra.strato[idx], STRATO_ROCCIA);

  // La spazzola pulisce la sabbia normale
  const idxSabbia = indiceDaCoord(0, 0);
  const spSabbia = applicaSpazzolata(g, [idxSabbia], 0);
  assert.equal(spSabbia.ok, true);
  assert.equal(g.lastra.strato[idxSabbia], STRATO_PULITO);

  // La picconata spacca l'intero quadrato 3×3 da roccia (2) a sabbia (1)
  const pic = applicaPicconata(g, cx, cy, 0.2);
  assert.equal(pic.ok, true);
  assert.equal(pic.crepate.length, 9);
  for (const idx of idxRoccia) assert.equal(g.lastra.strato[idx], STRATO_SABBIA);

  // Una seconda picconata sulla sabbia centrale pulisce solo quella cella
  const pic2 = applicaPicconata(g, cx, cy, 0.4);
  assert.equal(pic2.ok, true);
  assert.equal(g.lastra.strato[indiceDaCoord(cx, cy)], STRATO_PULITO);
  assert.equal(g.lastra.strato[indiceDaCoord(cx - 1, cy)], STRATO_SABBIA);
});

test('token bucket limita le celle spazzolate in un solo pacchetto', () => {
  const g = nuovoScavatore(123, 0, false);
  g.lastra.oggetti = [];
  g.lastra.strato.fill(STRATO_SABBIA);
  const tutte = Array.from({ length: TOT_CELLE }, (_, i) => i);
  const res = applicaSpazzolata(g, tutte, 0);
  assert.equal(res.pulite.length, MAX_SPAZZOLA_RAFFICA);
  assert.equal(applicaSpazzolata(g, tutte, 0).ok, false);
});

test('estrazione reperto all’80%, dinamite sicura a 1–4 celle ed esplosione a >=5 o su picconata diretta', () => {
  const g = nuovoScavatore(55, 0, false);
  g.lastra.strato.fill(STRATO_SABBIA);
  const anfora = g.lastra.oggetti.find((o) => o.tipo === 'anfora');
  const din = g.lastra.oggetti.find((o) => o.tipo === 'dinamite');

  // Scopri 7 su 9 celle dell'anfora (77.7%) -> non ancora estratta
  const celleA = celleOggetto(anfora);
  applicaSpazzolata(g, celleA.slice(0, 7), 0);
  assert.equal(anfora.estratto, false);
  assert.equal(g.punti, 0);

  // Scopri l'8a cella (88.9% >= 80%) -> estratta (+2 pt) e la 9a cella ripulita
  const ex = applicaSpazzolata(g, [celleA[7]], 0.2);
  assert.equal(anfora.estratto, true);
  assert.equal(ex.estratti.length, 1);
  assert.equal(g.punti, 2);
  assert.equal(g.repertiEstratti, 1);
  assert.equal(g.lastra.strato[celleA[8]], STRATO_PULITO);

  // Scopri 4 celle della dinamite -> NON esplode ma segnala allerta
  const celleD = celleOggetto(din);
  const warn = applicaSpazzolata(g, celleD.slice(0, 4), 0.5);
  assert.equal(din.esplosa, false);
  assert.equal(warn.esplosioni.length, 0);
  assert.equal(warn.allertaDinamiti, 1);
  assert.equal(g.punti, 2);

  // Scopri la 5a cella -> ESPLODE (-2 pt, blocco 1.5 s, cratere pulito)
  const boom = applicaSpazzolata(g, [celleD[4]], 0.7);
  assert.equal(din.esplosa, true);
  assert.equal(boom.esplosioni.length, 1);
  assert.equal(g.punti, 2 - PENALITA_DINAMITE);
  assert.equal(g.blocco, T_BLOCCO_BOOM);
  for (const idx of celleD) assert.equal(g.lastra.strato[idx], STRATO_PULITO);

  // Mentre è stordito gli input vengono ignorati
  assert.equal(applicaPicconata(g, 0, 0, 1.0).ok, false);

  // Passa il blocco: verifica picconata diretta sulla seconda dinamite
  aggiornaScavatore(g, T_BLOCCO_BOOM + 0.1);
  assert.equal(g.blocco, 0);
  const din2 = g.lastra.oggetti.find((o) => o.tipo === 'dinamite' && !o.esplosa);
  const celleD2 = celleOggetto(din2);
  // Prima metti roccia sul centro: la picconata deve solo rompere la roccia senza farla esplodere!
  g.lastra.strato[celleD2[4]] = STRATO_ROCCIA;
  const crack = applicaPicconata(g, din2.x + 1, din2.y + 1, 2.5);
  assert.equal(din2.esplosa, false);
  assert.equal(crack.esplosioni.length, 0);
  assert.equal(g.lastra.strato[celleD2[4]], STRATO_SABBIA);

  // Seconda picconata diretta su sabbia sopra la dinamite -> esplosione istantanea, punti mai sotto 0!
  const boom2 = applicaPicconata(g, din2.x + 1, din2.y + 1, 2.7);
  assert.equal(din2.esplosa, true);
  assert.equal(boom2.esplosioni.length, 1);
  assert.equal(g.punti, 0);
});

test('cambio lastra automatico con bonus Scavo Pulito (+1) se zero esplosioni', () => {
  const g = nuovoScavatore(2025, 0, false);
  g.lastra.strato.fill(STRATO_SABBIA);
  const buoni = g.lastra.oggetti.filter((o) => o.tipo !== 'dinamite');
  const attesi = buoni.reduce((s, o) => s + o.valore, 0);

  let t = 0;
  let ultimo = null;
  for (const o of buoni) {
    t += 1;
    ultimo = applicaSpazzolata(g, celleOggetto(o), t);
  }
  assert.equal(ultimo.cambioLastra, true);
  assert.equal(ultimo.scavoPulito, true);
  assert.equal(g.indiceLastra, 1);
  assert.equal(g.punti, attesi + BONUS_SCAVO_PULITO);
  assert.equal(g.transizione, T_CAMBIO_LASTRA);

  // Dopo T_CAMERA_FARAONE la nuova lastra attiva Camera del Faraone
  aggiornaScavatore(g, T_CAMBIO_LASTRA + 0.05);
  g.lastra.strato.fill(STRATO_SABBIA);
  const buoni2 = g.lastra.oggetti.filter((o) => o.tipo !== 'dinamite');
  let ultimo2 = null;
  for (const o of buoni2) {
    t = T_CAMERA_FARAONE + 1;
    ultimo2 = applicaSpazzolata(g, celleOggetto(o), t);
    t += 0.5;
  }
  assert.equal(ultimo2.cambioLastra, true);
  assert.equal(g.lastra.cameraFaraone, true);
  assert.equal(g.lastra.oggetti.filter((o) => o.tipo === 'scarabeo').length, 2);

  assert.equal(punteggioFinale(g), g.punti + g.repertiEstratti * 0.01);
  assert.equal(dettaglioFinale(g), `${g.punti} pt (${g.repertiEstratti} reperti)`);
});
