// Spazzatutto sul telefono: joystick a sinistra, SALTA a destra. Gli occhi restano sulla TV.

export default {
  id: 'spazzatutto',
  monta(el, api, s) {
    el.innerHTML = `
      <div class="spz">
        <div class="spz-stato">
          <div>🌀 Salta il <b class="spz-rosso">ROSSO</b> · Passa sotto il <b class="spz-blu">BLU</b>!</div>
          <div class="spz-conta"></div>
        </div>
        <div class="spz-pad">
          <div class="spz-joy"></div>
          <div class="spz-btn"></div>
        </div>
        <div class="spz-colpo">😵 Spazzato!</div>
        <div class="tel-msg" hidden></div>
      </div>
      <style>
        .spz { position:absolute; inset:0; display:flex; flex-direction:column; }
        .spz-stato { flex:none; padding:12px; text-align:center; font-size:19px; font-weight:700; }
        .spz-rosso { color:#ff6b6b; }
        .spz-blu { color:#7cc4ff; }
        .spz-conta { min-height:24px; font-size:16px; opacity:.8; margin-top:4px; }
        .spz-pad { flex:1; display:flex; gap:10px; padding:0 12px calc(16px + env(safe-area-inset-bottom)); min-height:0; }
        .spz-joy { flex:1.35; border-radius:28px; background:rgba(255,255,255,0.06); border:3px dashed rgba(255,255,255,0.2); }
        .spz-btn { flex:1; display:flex; align-items:center; touch-action:none; }
        .spz-btn .pad-btn { width:100%; height:auto; aspect-ratio:1; max-height:100%; border-radius:50%; font-size:26px; line-height:1.15; }
        .spz-colpo { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:44px; font-weight:700; background:rgba(220,38,38,0.6); opacity:0; pointer-events:none; transition:opacity .25s; }
        .spz-colpo.su { opacity:1; transition:none; }
      </style>`;
    const conta = el.querySelector('.spz-conta');
    const msg = el.querySelector('.tel-msg');
    const lampo = el.querySelector('.spz-colpo');
    const zonaJoy = el.querySelector('.spz-joy');
    const joy = api.widgets.joystick(zonaJoy, (x, y) => api.invia({ j: [x, y] }), { testo: 'Muoviti qui' });
    zonaJoy.style.setProperty('--c', api.io.colore);
    api.widgets.pulsante(el.querySelector('.spz-btn'), {
      testo: '<span style="font-size:52px">🦘</span><br>SALTA!',
      colore: '#06b6d4',
      onPremi: () => {
        api.invia({ s: 1 });
        api.vibra(18);
      },
    });
    let tLampo = 0;

    function aggiorna(v) {
      if (!v) return;
      if (v.vivo === false) {
        lampo.classList.remove('su');
        msg.hidden = false;
        msg.innerHTML = `<div class="emoji-grande">💦</div><h1>SPLASH!</h1><p>Sei finito in acqua${v.pos ? ` · ${v.pos}° posto su ${v.tot}` : ''}.<br>Guarda lo schermo e fai il tifo!</p>`;
      } else {
        msg.hidden = true;
        conta.textContent = v.rimasti ? `In piedi: ${v.rimasti}` : '';
      }
    }
    aggiorna(s);

    return {
      aggiorna,
      messaggio(d) {
        if (!d.colpo) return;
        api.vibra([70, 30, 70]);
        lampo.classList.add('su');
        clearTimeout(tLampo);
        tLampo = setTimeout(() => lampo.classList.remove('su'), 450);
      },
      smonta() {
        clearTimeout(tLampo);
        joy.distruggi();
      },
    };
  },
};
