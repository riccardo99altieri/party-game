// Il Wi-Fi nella lobby: lo si chiede al server (che risponde solo al computer
// stesso) e, se serve, lo si scrive a mano.

export async function leggiWifi() {
  try {
    const r = await fetch('/api/wifi');
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function salvaWifi(dati) {
  const r = await fetch('/api/wifi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dati) });
  const risposta = await r.json();
  if (!r.ok) throw new Error(risposta.errore);
  return risposta;
}

// La finestra per scrivere nome e password. salvato(wifi) riceve la rete nuova.
export function finestraWifi(wifi, { salvato, annulla }) {
  const el = document.createElement('div');
  el.className = 'modale schermo-entra';
  el.innerHTML = `
    <form class="modale-card wifi-card">
      <h1>📶 Wi-Fi per i telefoni</h1>
      <div class="wifi-testo">Il QR contiene la password: chi lo inquadra entra nella tua rete.</div>
      <label>Nome della rete<input name="nome" maxlength="32" autocomplete="off" spellcheck="false"></label>
      <label>Password<input name="password" type="password" maxlength="64" autocomplete="new-password"></label>
      <div class="suggerimento">Lascia vuota la password solo se la rete è senza password.</div>
      <div class="qr-avviso"></div>
      <div class="wifi-bottoni">
        <button class="btn" type="submit">Salva</button>
        <button class="btn btn-3" type="button" data-a="annulla">Annulla</button>
        ${wifi.fonte === 'mano' ? '<button class="btn btn-3" type="button" data-a="automatico">Leggi dal computer</button>' : ''}
      </div>
    </form>`;
  const modulo = el.querySelector('form');
  modulo.elements.nome.value = wifi.nome || wifi.rilevata || '';

  const manda = async (dati) => {
    try {
      salvato(await salvaWifi(dati));
    } catch (err) {
      el.querySelector('.qr-avviso').textContent = err.message;
    }
  };
  el.conferma = () => manda({ nome: modulo.elements.nome.value, password: modulo.elements.password.value });
  modulo.onsubmit = (e) => {
    e.preventDefault();
    el.conferma();
  };
  el.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'annulla') annulla();
    else if (a === 'automatico') manda({ automatico: true });
  };
  return el;
}
