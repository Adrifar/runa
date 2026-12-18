// Licença de mestre do Runa: quem cria mesas online paga R$ 39,90 por ano (Pix); jogadores entram de graça.
// Login por código no e-mail, no mesmo servidor dos Mind Apps (opus.mindspyre.com), com sessão própria do Runa.
const Licenca = (() => {
  const API = 'https://opus.mindspyre.com/api', APP = 'runa', PRECO = 39.9;
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const del = (k) => { try { localStorage.removeItem(k); } catch {} };
  const reais = (n) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
  const data = (t) => new Date(t).toLocaleDateString('pt-BR');
  let espera = null, relogio = null;

  function post(caminho, corpo, tk) {
    const h = { 'Content-Type': 'application/json' }; if (tk) h.Authorization = 'Bearer ' + tk;
    return fetch(`${API}/${caminho}`, { method: 'POST', headers: h, body: JSON.stringify(corpo) })
      .then((r) => r.json().catch(() => ({})).then((j) => { if (!r.ok) { j.status = r.status; throw j; } return j; }));
  }
  function api(caminho, corpo) {
    const c = get('runa_conta'); if (!c || !c.token) return Promise.reject('sem sessão');
    return post(caminho, corpo, c.token).catch((e) => { if (e && e.status === 401) { del('runa_conta'); del('runa_lic'); throw 'sem sessão'; } throw e; });
  }
  // pergunta ao servidor se a conta pode criar mesas; guarda a resposta para funcionar sem esperar a rede
  function conferir() {
    return api('app-entrar', { app: APP, instalado: matchMedia('(display-mode: standalone)').matches }).then((j) => {
      const lic = { ok: !!j.liberado, ate: j.valido_ate || null, vital: !!j.vitalicio && !!j.liberado, expirado: !!j.expirado, visto: Date.now() };
      set('runa_lic', lic); return lic;
    });
  }
  function valida() { const l = get('runa_lic'); return !!(l && l.ok && (l.vital || !l.ate || l.ate > Date.now()) && Date.now() - (l.visto || 0) < 7 * 864e5); }
  function estado() { return { conta: get('runa_conta'), lic: get('runa_lic') }; }

  // chamado antes de abrir uma mesa online como mestre
  function exigir(seguir) {
    if (valida()) { seguir(); conferir().catch(() => {}); return; }
    if (!navigator.onLine) return toast('Conecte-se à internet para abrir a mesa online. Sem internet, use "Jogar sozinho".');
    if (get('runa_conta')) { conferir().then((l) => (l.ok ? seguir() : abrir('comprar', seguir))).catch(() => abrir('email', seguir)); return; }
    abrir('email', seguir);
  }

  function abrir(passoInicial, seguir) {
    const c = get('runa_conta') || {}; const lic = get('runa_lic') || {};
    modal(`<div class="cab"><h3>Licença de mestre</h3><button class="btn peq" onclick="fecharModal()">✕</button></div>
      <div class="lic" id="licBox">
        <section data-p="email"><p>Para abrir mesas <b>online</b> como mestre, entre com o seu e-mail. Os jogadores que você convidar entram de graça, sem cadastro.</p>
          <form id="lEmailF" class="sec"><div><label>E-mail</label><input id="lEmail" type="email" autocomplete="email" required placeholder="voce@exemplo.com" value="${esc(c.email || '')}"></div><p class="erro" id="lErrE"></p><button class="btn p">Receber código</button></form>
          <p class="mut">Jogar sozinho neste aparelho continua livre.</p></section>
        <section data-p="codigo" hidden><p>Enviamos um código de 6 dígitos para <b id="lEmailV"></b>. Confira também o spam.</p>
          <form id="lCodF" class="sec"><div><label>Código</label><input id="lCod" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="letter-spacing:.3em;font-weight:800;text-align:center"></div><p class="erro" id="lErrC"></p><button class="btn p">Entrar</button></form>
          <div class="linha2"><button class="btn peq" id="lReenv">Reenviar código</button><button class="btn peq" id="lTroca">Trocar e-mail</button></div></section>
        <section data-p="comprar" hidden><div class="lic-preco"><b>${reais(PRECO)}</b><span>por ano</span></div>
          <ul class="lic-lista"><li>Mesas online ilimitadas, ao vivo com o seu grupo</li><li>Jogadores entram de graça pelo código da mesa</li><li>Mapas pintados e animados, grimório, bestiário e campanha</li><li>Pix na hora, sem renovação automática</li></ul>
          <p class="mut" id="lStatus">${lic.expirado ? 'Sua licença venceu. Renove para voltar a abrir mesas online.' : ''}</p>
          <p class="erro" id="lErrP"></p><button class="btn p" id="lPix">Gerar Pix de ${reais(PRECO)}</button><button class="btn peq" id="lJa">Já paguei</button>
          <p class="mut">Conta: <span class="lConta"></span> · <button class="lnk" id="lSair">sair</button></p></section>
        <section data-p="pix" hidden><p>Pague com o Pix abaixo. A licença libera sozinha assim que o pagamento cair.</p>
          <div class="lic-qr"><img id="lQr" alt="QR Code do Pix"></div><div><label>Pix copia e cola</label><textarea id="lCopia" readonly rows="3"></textarea></div>
          <button class="btn t" id="lCopiar">Copiar código Pix</button><p class="mut" id="lEsp">Aguardando o pagamento…</p><button class="btn peq" id="lVolta">Voltar</button></section>
        <section data-p="ok" hidden><div class="lic-ok">✓</div><p><b>Licença de mestre ativa</b><span id="lAte"></span></p><button class="btn p" id="lSeguir">Abrir a mesa</button></section>
      </div>`, (m) => {
      const passo = (n) => { $$('section[data-p]', m).forEach((s) => (s.hidden = s.dataset.p !== n)); $$('.lConta', m).forEach((x) => (x.textContent = (get('runa_conta') || {}).email || '')); };
      const okFinal = (l) => { parar(); $('#lAte', m).textContent = l && l.ate ? ` até ${data(l.ate)}.` : '.'; passo('ok'); };
      const contar = (s = 60) => { const b = $('#lReenv', m); clearInterval(relogio); b.disabled = true; let n = s; b.textContent = `Reenviar código (${n}s)`; relogio = setInterval(() => { n--; if (n <= 0) { clearInterval(relogio); b.disabled = false; b.textContent = 'Reenviar código'; } else b.textContent = `Reenviar código (${n}s)`; }, 1000); };
      $('#lEmailF', m).onsubmit = (e) => { e.preventDefault(); const email = $('#lEmail', m).value.trim().toLowerCase(); const b = e.target.querySelector('button'); $('#lErrE', m).textContent = ''; b.disabled = true;
        post('app-codigo', { app: APP, email }).then(() => { set('runa_email_pend', email); $('#lEmailV', m).textContent = email; passo('codigo'); contar(60); setTimeout(() => $('#lCod', m).focus(), 50); })
          .catch((er) => { if (er && er.espera && get('runa_email_pend') === email) { $('#lEmailV', m).textContent = email; passo('codigo'); contar(er.espera); return; } $('#lErrE', m).textContent = (er && er.erro) || 'Não foi possível enviar o código. Confira o e-mail e tente de novo.'; })
          .finally(() => (b.disabled = false)); };
      $('#lCodF', m).onsubmit = (e) => { e.preventDefault(); const b = e.target.querySelector('button'); $('#lErrC', m).textContent = ''; b.disabled = true;
        post('app-verificar', { app: APP, email: get('runa_email_pend'), codigo: $('#lCod', m).value.trim() })
          .then((j) => { set('runa_conta', { email: j.email, token: j.token }); if (typeof listarNuvem === 'function') listarNuvem(); return conferir().then((l) => (l.ok ? okFinal(l) : passo('comprar'))); })
          .catch((er) => { $('#lErrC', m).textContent = (er && er.erro) || 'Não foi possível conferir o código. Tente de novo.'; })
          .finally(() => (b.disabled = false)); };
      $('#lReenv', m).onclick = () => post('app-codigo', { app: APP, email: get('runa_email_pend') }).then(() => { $('#lErrC', m).textContent = 'Novo código enviado. Use o do e-mail mais recente.'; contar(60); }).catch((er) => { $('#lErrC', m).textContent = (er && er.erro) || 'Não foi possível reenviar agora.'; contar((er && er.espera) || 30); });
      $('#lTroca', m).onclick = () => passo('email');
      $('#lSair', m).onclick = () => { del('runa_conta'); del('runa_lic'); if (typeof listarNuvem === 'function') listarNuvem(); passo('email'); };
      $('#lPix', m).onclick = (e) => { const b = e.target; $('#lErrP', m).textContent = ''; b.disabled = true;
        api('colaborar', { app: APP, valor: PRECO }).then((j) => {
          if (j.ja_liberado) return conferir().then(okFinal);
          $('#lQr', m).src = 'data:image/png;base64,' + j.qr_base64; $('#lCopia', m).value = j.pix_copia_cola || ''; passo('pix'); parar(); const t0 = Date.now();
          espera = setInterval(() => {
            if (!document.body.contains(m)) return parar();
            if (Date.now() - t0 > 30 * 60e3) { parar(); $('#lEsp', m).textContent = 'O Pix expirou. Volte e gere outro.'; return; }
            fetch(`${API}/status-colaboracao?ref=${encodeURIComponent(j.referencia)}`).then((r) => r.json()).then((s) => { if (s.status === 'approved') conferir().then(okFinal); }).catch(() => {});
          }, 4000);
        }).catch((er) => { if (er === 'sem sessão') return passo('email'); $('#lErrP', m).textContent = (er && er.erro) || 'Não foi possível gerar o Pix agora.'; }).finally(() => (b.disabled = false)); };
      $('#lJa', m).onclick = () => conferir().then((l) => (l.ok ? okFinal(l) : ($('#lErrP', m).textContent = 'Ainda não encontramos pagamento para ' + ((get('runa_conta') || {}).email || 'esta conta') + '.'))).catch(() => ($('#lErrP', m).textContent = 'Sem conexão para conferir agora.'));
      $('#lVolta', m).onclick = () => { parar(); passo('comprar'); };
      $('#lCopiar', m).onclick = () => { const t = $('#lCopia', m); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.resolve(document.execCommand('copy'))).then(() => { $('#lCopiar', m).textContent = 'Código copiado!'; setTimeout(() => ($('#lCopiar', m).textContent = 'Copiar código Pix'), 2500); }); };
      $('#lSeguir', m).onclick = () => { fecharModal(); seguir && seguir(); };
      passo(passoInicial);
    });
  }
  function parar() { if (espera) { clearInterval(espera); espera = null; } }
  return { exigir, abrir, conferir, estado, valida, sair() { del('runa_conta'); del('runa_lic'); } };
})();
