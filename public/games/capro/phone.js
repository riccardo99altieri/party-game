// Il Capro Espiatorio sul telefono: griglia con le facce di tutti gli altri, tocca per votare.
// Il voto si può cambiare finché scorre il tempo, anche durante la nebbia sulla TV.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default {
  id: 'capro',
  monta(el, api, s) {
    let v = s || {};
    let chiave = null;
    let scelto = null;
    let timer = 0;

    function voto() {
      const colonne = v.altri.length <= 4 ? 2 : v.altri.length <= 9 ? 3 : 4;
      el.innerHTML = `
        <div class="cp">
          <div class="cp-testa"><span>🐐 Chi è il Capro?</span><span class="cp-tempo"></span></div>
          <div class="cp-nota"></div>
          <div class="cp-griglia" style="grid-template-columns:repeat(${colonne}, 1fr)">
            ${v.altri.map((a) => `<button class="cp-btn" data-id="${esc(a.id)}" style="--c:${a.colore}"><i></i><span>${esc(a.nome)}</span></button>`).join('')}
          </div>
        </div>
        <style>
          .cp { position:absolute; inset:0; display:flex; flex-direction:column; }
          .cp-testa { flex:none; display:flex; justify-content:space-between; padding:10px 14px 0; font-size:20px; font-weight:700; }
          .cp-tempo { color:#ffd23f; }
          .cp-nota { flex:none; text-align:center; font-size:16px; padding:6px 10px; min-height:24px; }
          .cp-griglia { flex:1; min-height:0; display:grid; grid-auto-rows:1fr; gap:8px; padding:4px 12px calc(14px + env(safe-area-inset-bottom)); }
          .cp-btn { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; min-height:0; padding:4px;
            border-radius:20px; border:4px solid var(--scuro); box-shadow:0 5px 0 var(--scuro); background:var(--c); color:#fff;
            font:700 16px var(--font); text-shadow:0 2px 0 rgba(0,0,0,.4); touch-action:manipulation; }
          .cp-btn span { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
          .cp-btn.no { filter:grayscale(.7) brightness(.6); }
          .cp-btn.si { outline:6px solid var(--giallo); outline-offset:-2px; }
        </style>`;
      const nota = el.querySelector('.cp-nota');
      const bottoni = [...el.querySelectorAll('.cp-btn')];
      const vista = () => {
        for (const b of bottoni) {
          b.classList.toggle('si', b.dataset.id === scelto);
          b.classList.toggle('no', scelto != null && b.dataset.id !== scelto);
        }
      };
      bottoni.forEach((b, k) => {
        b.querySelector('i').replaceWith(api.canvasAvatar(v.altri[k].av, 84, 84, { soloTesta: true }));
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (api.ora() >= v.fine) return;
          scelto = b.dataset.id;
          api.invia({ v: scelto });
          api.vibra(25);
          vista();
        });
      });
      vista();
      const tempo = el.querySelector('.cp-tempo');
      clearInterval(timer);
      const giro = () => {
        const ora = api.ora();
        tempo.textContent = `⏱ ${Math.max(0, Math.ceil((v.fine - ora) / 1000))}`;
        nota.textContent = ora >= v.nebbia ? '🌫️ NEBBIA! La TV non vede più nulla: puoi ancora cambiare idea' : 'Tocca la faccia di chi vuoi infamare (puoi cambiare)';
      };
      giro();
      timer = setInterval(giro, 200);
    }

    function esito() {
      clearInterval(timer);
      const punti = v.punti > 0 ? `+${v.punti}` : String(v.punti);
      const titolo = v.capro ? '🪨 Sei il Capro!' : v.voti === 0 ? '👻 Fantasma: nessun voto!' : 'Il peso è caduto…';
      const chi = v.capri.length ? `Il Capro: ${v.capri.map(esc).join(' e ')}` : 'Nessun Capro';
      el.innerHTML = `<div class="tel-msg" style="background:none"><div class="emoji-grande">${v.capro ? '🪨' : v.voti === 0 ? '👻' : '🐐'}</div>
        <h1>${titolo}</h1><p>${chi} · tu: ${v.voti} voti</p>
        <p style="font-size:26px;font-weight:700;color:${v.punti < 0 ? '#ff4d6d' : '#4cd97b'}">${punti} punti</p></div>`;
      api.vibra(v.capro ? [200, 60, 200] : [40, 40, 40]);
    }

    function aggiorna(nv) {
      if (!nv) return;
      v = nv;
      if (v.fase === chiave) return;
      chiave = v.fase;
      if (v.fase === 'voto') voto();
      else esito();
    }
    aggiorna(s);

    return {
      aggiorna,
      smonta() {
        clearInterval(timer);
      },
    };
  },
};
