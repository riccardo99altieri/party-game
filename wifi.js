'use strict';

// Il Wi-Fi del computer, per il QR che fa collegare i telefoni alla stessa rete.
// Su Windows nome e password si leggono con netsh; dove non si riesce si scrivono
// a mano dalla lobby.

const { execFile } = require('child_process');

// netsh risponde nella lingua di Windows: queste sono le etichette riconosciute.
const PROFILO = /^\s*(?:Profilo|Profile|Perfil|Profil)\s*:\s?(.*)$/im;
const CHIAVE = /^\s*(?:Contenuto chiave|Key Content|Contenido de la clave|Contenu de la clé|Schl.sselinhalt)\s*:\s?(.*)$/im;
const AUTENTICAZIONE = /^\s*(?:Autenticazione|Authentication|Autenticaci.n|Authentification|Authentifizierung)\s*:\s?(.*)$/im;
const APERTA = /open|aperta|abiert|ouvert|offen/i;

const campo = (testo, espressione) => (espressione.exec(testo) || [])[1]?.trim() || null;

// Da «netsh wlan show interfaces»: la rete a cui è collegato il computer, o null.
function leggiInterfacce(testo) {
  // Un blocco per scheda Wi-Fi, separati da righe vuote: vale il primo con una rete.
  for (const blocco of String(testo).split(/\r?\n\s*\r?\n/)) {
    const ssid = campo(blocco, /^\s*SSID\s*:\s?(.*)$/im);
    if (!ssid) continue;
    return {
      ssid,
      profilo: campo(blocco, PROFILO) || ssid,
      interfaccia: campo(blocco, /^\s*(?:Nome|Name|Nombre|Nom)\s*:\s?(.*)$/im),
    };
  }
  return null;
}

// Da «netsh wlan show profile name=… key=clear»: password e tipo di protezione.
// null = non si capisce (per esempio le reti aziendali con nome utente).
function leggiProfilo(testo) {
  const password = campo(String(testo), CHIAVE);
  const autenticazione = campo(String(testo), AUTENTICAZIONE) || '';
  if (password) return { password, sicurezza: /WEP/i.test(testo) && !/WPA/i.test(autenticazione) ? 'WEP' : 'WPA' };
  if (APERTA.test(autenticazione)) return { password: '', sicurezza: 'nopass' };
  return null;
}

// Il contenuto del QR che i telefoni riconoscono come «collegati a questa rete».
function testoQr({ nome, password, sicurezza }) {
  const protetto = (v) => String(v).replace(/([\\;,:"])/g, '\\$1');
  const chiave = sicurezza === 'nopass' ? '' : `P:${protetto(password)};`;
  return `WIFI:T:${sicurezza};S:${protetto(nome)};${chiave};`;
}

// Nome e password scritti a mano: { rete } se vanno bene, altrimenti { errore }.
function controllaManuale(dati) {
  const nome = typeof dati?.nome === 'string' ? dati.nome.trim() : '';
  const password = typeof dati?.password === 'string' ? dati.password : '';
  if (!nome) return { errore: 'Scrivi il nome della rete' };
  if (Buffer.byteLength(nome) > 32 || /[\u0000-\u001f]/.test(nome)) return { errore: 'Il nome della rete è troppo lungo' };
  if (password && (password.length < 8 || password.length > 64 || /[^\u0020-\u007e]/.test(password)))
    return { errore: 'La password del Wi-Fi ha da 8 a 63 caratteri' };
  return { rete: { nome, password, sicurezza: password ? 'WPA' : 'nopass' } };
}

// Quale rete mostrare. Quella scritta a mano vale finché il computer resta sulla
// rete su cui era quando è stata scritta (o quando Windows non ne vede nessuna):
// cambiando casa si torna alla lettura automatica.
function scegliRete(rilevata, manuale) {
  if (manuale && (!rilevata || rilevata.ssid === manuale.rete)) return { ...manuale, fonte: 'mano' };
  if (rilevata?.sicurezza) {
    return { nome: rilevata.ssid, password: rilevata.password, sicurezza: rilevata.sicurezza, fonte: 'windows' };
  }
  return null;
}

// Senza shell: il nome della rete è testo scelto da altri.
const netsh = (argomenti) =>
  new Promise((resolve) => {
    execFile('netsh', argomenti, { windowsHide: true, timeout: 5000 }, (err, uscita) => resolve(err ? '' : uscita));
  });

async function leggiDaWindows(esegui = netsh) {
  const rete = leggiInterfacce(await esegui(['wlan', 'show', 'interfaces']));
  // Lettere accentate o emoji arrivano rovinate: meglio far scrivere a mano.
  if (!rete || rete.ssid.includes('\uFFFD')) return null;
  const profilo = leggiProfilo(await esegui(['wlan', 'show', 'profile', `name=${rete.profilo}`, 'key=clear']));
  return { ssid: rete.ssid, interfaccia: rete.interfaccia, password: profilo?.password ?? null, sicurezza: profilo?.sicurezza ?? null };
}

module.exports = { leggiInterfacce, leggiProfilo, testoQr, controllaManuale, scegliRete, leggiDaWindows };
