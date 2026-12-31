// Il QR del Wi-Fi: lettura delle risposte di netsh, testo del QR, scelta della
// rete e protezione della password sul server.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import wifi from '../wifi.js';

const { leggiInterfacce, leggiProfilo, testoQr, controllaManuale, scegliRete, leggiDaWindows } = wifi;

const INTERFACCE = `
Interfacce presenti nel sistema: 1:

    Nome                   : Wi-Fi
    Descrizione            : Scheda di prova
    Stato                  : connessa
    SSID                   : CasaDiProva
    BSSID                  : 00:11:22:33:44:55
    Autenticazione         : WPA2-Personal
    Profilo                : CasaDiProva 2
`;

const PROFILO = `
Impostazioni di sicurezza
-------------------------
    Autenticazione         : WPA2-Personal
    Chiave di sicurezza    : Presente
    Contenuto chiave       : parola di prova
`;

test('netsh in italiano: rete, profilo e password', async () => {
  assert.deepEqual(leggiInterfacce(INTERFACCE), { ssid: 'CasaDiProva', profilo: 'CasaDiProva 2', interfaccia: 'Wi-Fi' });
  assert.deepEqual(leggiProfilo(PROFILO), { password: 'parola di prova', sicurezza: 'WPA' });
  const chiesti = [];
  const rete = await leggiDaWindows(async (a) => {
    chiesti.push(a.join(' '));
    return a[1] === 'show' && a[2] === 'interfaces' ? INTERFACCE : PROFILO;
  });
  assert.equal(chiesti[1], 'wlan show profile name=CasaDiProva 2 key=clear');
  assert.deepEqual(rete, { ssid: 'CasaDiProva', interfaccia: 'Wi-Fi', password: 'parola di prova', sicurezza: 'WPA' });
});

test('netsh in inglese, rete aperta, niente Wi-Fi e nomi rovinati', async () => {
  const inglese = '    Name : Wi-Fi\r\n    SSID : Test Net\r\n    BSSID : aa\r\n    Profile : Test Net\r\n';
  assert.equal(leggiInterfacce(inglese).ssid, 'Test Net');
  assert.deepEqual(leggiProfilo('    Authentication : Open\r\n    Security key : Absent\r\n'), { password: '', sicurezza: 'nopass' });
  assert.equal(leggiProfilo('    Autenticazione : WPA2-Enterprise\n    Chiave di sicurezza : Assente\n'), null);
  assert.equal(leggiInterfacce('    Nome : Wi-Fi\n    Stato : disconnessa\n'), null);
  assert.equal(await leggiDaWindows(async () => ''), null);
  assert.equal(await leggiDaWindows(async () => '    SSID : Citt\uFFFD\n'), null);
});

test('testo del QR con i caratteri speciali protetti', () => {
  assert.equal(testoQr({ nome: 'Casa;1', password: 'a:b\\c"d,e', sicurezza: 'WPA' }), 'WIFI:T:WPA;S:Casa\\;1;P:a\\:b\\\\c\\"d\\,e;;');
  assert.equal(testoQr({ nome: 'Bar', password: '', sicurezza: 'nopass' }), 'WIFI:T:nopass;S:Bar;;');
});

test('rete scritta a mano: controlli e precedenza sulla lettura automatica', () => {
  assert.ok(controllaManuale({ nome: ' ' }).errore);
  assert.ok(controllaManuale({ nome: 'Casa', password: 'corta' }).errore);
  assert.equal(controllaManuale({ nome: 'Casa', password: '' }).rete.sicurezza, 'nopass');
  const mano = { nome: 'Ospiti', password: 'ospiti123', sicurezza: 'WPA', rete: 'CasaDiProva' };
  const casa = { ssid: 'CasaDiProva', password: 'parola di prova', sicurezza: 'WPA' };
  assert.equal(scegliRete(casa, mano).nome, 'Ospiti');
  assert.equal(scegliRete(null, mano).fonte, 'mano');
  // Il computer è andato altrove: quella scritta a mano non vale più.
  assert.equal(scegliRete({ ...casa, ssid: 'Altrove' }, mano).nome, 'Altrove');
  assert.equal(scegliRete({ ssid: 'Azienda', password: null, sicurezza: null }, null), null);
});

const PORTA = 3198;
const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function chiedi({ metodo = 'GET', intestazioni = {}, corpo } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORTA, path: '/api/wifi', method: metodo, headers: intestazioni }, (res) => {
      let testo = '';
      res.on('data', (d) => (testo += d));
      res.on('end', () => resolve({ stato: res.statusCode, testo }));
    });
    req.on('error', reject);
    req.end(corpo);
  });
}

test('server: salva la rete, la ridà solo al computer e la scorda', async () => {
  const dati = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-wifi-'));
  const server = spawn(process.execPath, ['server.js'], {
    cwd: radice,
    env: { ...process.env, PORT: String(PORTA), PG_DATI: dati, PG_WIFI: 'off' },
  });
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on('data', (d) => String(d).includes('pronto') && resolve());
      setTimeout(() => reject(new Error('il server non parte')), 8000).unref();
    });
    assert.equal(JSON.parse((await chiedi()).testo).qr, null);

    const json = { 'Content-Type': 'application/json' };
    const corpo = JSON.stringify({ nome: 'CasaDiProva', password: 'parola di prova' });
    assert.equal((await chiedi({ metodo: 'POST', intestazioni: json, corpo })).stato, 200);
    const salvata = JSON.parse((await chiedi()).testo);
    assert.equal(salvata.qr, 'WIFI:T:WPA;S:CasaDiProva;P:parola di prova;;');
    assert.equal(salvata.fonte, 'mano');

    // Un altro sito aperto nel browser non la legge e non la cambia.
    for (const intestazioni of [{ Origin: 'http://sito.example' }, { Host: 'sito.example' }]) {
      const r = await chiedi({ intestazioni });
      assert.equal(r.stato, 403);
      assert.ok(!r.testo.includes('parola'));
    }
    assert.equal((await chiedi({ metodo: 'POST', intestazioni: { 'Content-Type': 'text/plain' }, corpo })).stato, 405);

    await chiedi({ metodo: 'POST', intestazioni: json, corpo: '{"automatico":true}' });
    assert.equal(JSON.parse((await chiedi()).testo).qr, null);
  } finally {
    server.kill();
    await new Promise((r) => server.once('exit', r));
    fs.rmSync(dati, { recursive: true, force: true });
  }
});
