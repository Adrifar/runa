// Mesas na nuvem: com a conta de mestre logada, cada mesa também fica salva no servidor dos Mind Apps
// e pode ser aberta de qualquer aparelho. O salvamento neste aparelho continua igual (a nuvem é uma cópia a mais).
const Nuvem = (() => {
  const API = 'https://opus.mindspyre.com/api/mesas', APP = 'runa';
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const token = () => { const c = get('runa_conta'); return c && c.token ? c.token : null; };
  const ligada = () => !!token();
  let timer = null, enviando = false, pendente = null, estadoUI = 'ok';
  const ultimo = {}; // último texto enviado por mesa, para não reenviar o que não mudou

  function chamar(acao, corpo) {
    const tk = token(); if (!tk) return Promise.reject({ erro: 'sem sessão' });
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ app: APP, acao, ...corpo }) })
      .then((r) => r.json().catch(() => ({})).then((j) => { if (!r.ok) { j.status = r.status; throw j; } return j; }));
  }
  function marcar(s) { estadoUI = s; const b = document.getElementById('nuvemMarca'); if (!b) return; b.dataset.s = s; b.title = s === 'ok' ? 'Mesa salva na nuvem' : s === 'enviando' ? 'Salvando na nuvem…' : s === 'erro' ? 'Não foi possível salvar na nuvem agora. A mesa continua salva neste aparelho.' : 'Entre com o seu e-mail para salvar a mesa na nuvem'; }

  // reduz a imagem do mapa para WebP antes de subir (cai para JPEG se o navegador não fizer WebP)
  function comprimir(url) {
    return new Promise((ok) => { const im = new Image(); im.onload = () => { const mx = 2400, s = Math.min(1, mx / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); let d = c.toDataURL('image/webp', 0.8); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.78); ok(d); }; im.onerror = () => ok(null); im.src = url; });
  }
  const imgsEnviadas = () => get('runa_nuvem_img') || {};

  async function enviar(p) {
    const { estado, notas, img } = p; const cod = estado.codigo;
    const txt = JSON.stringify(estado) + '|' + (notas || '');
    if (ultimo[cod] !== txt) { await chamar('salvar', { codigo: cod, nome: estado.nome, estado, notas }); ultimo[cod] = txt; }
    const ver = estado.mapa && estado.mapa.imgVer;
    if (estado.mapa && estado.mapa.tipo === 'imagem' && img && imgsEnviadas()[cod] !== ver) {
      const dados = await comprimir(img);
      if (dados) { await chamar('imagem', { codigo: cod, ver, dados }); const e = imgsEnviadas(); e[cod] = ver; set('runa_nuvem_img', e); }
    }
  }
  async function fila() {
    if (enviando || !pendente) return; enviando = true;
    while (pendente) {
      const p = pendente; pendente = null; marcar('enviando');
      try { await enviar(p); marcar('ok'); } catch (e) { marcar(e && e.erro === 'sem sessão' ? 'fora' : 'erro'); if (e && e.status === 401) break; }
    }
    enviando = false;
  }
  // chamado a cada salvamento local do mestre; junta as mudanças e envia alguns segundos depois
  function salvar(estado, notas, img) {
    if (!ligada() || !estado || /^SOLO/.test(estado.codigo)) { marcar('fora'); return; }
    clearTimeout(timer);
    timer = setTimeout(() => { pendente = { estado: JSON.parse(JSON.stringify(estado)), notas, img }; fila(); }, 2500);
  }
  // envia na hora (ao sair da mesa ou fechar a aba)
  function agora(estado, notas, img) {
    if (!ligada() || !estado || /^SOLO/.test(estado.codigo)) return;
    clearTimeout(timer); pendente = { estado: JSON.parse(JSON.stringify(estado)), notas, img }; fila();
  }

  const listar = () => chamar('listar', {}).then((j) => j.mesas || []);
  const apagar = (codigo) => chamar('apagar', { codigo });
  // baixa a mesa e a imagem e grava neste aparelho, no mesmo formato do salvamento local
  async function baixar(codigo) {
    const j = await chamar('abrir', { codigo });
    const st = j.estado; set('runa_mesa_' + codigo, st);
    if (j.notas) set('runa_nm_' + codigo, j.notas);
    if (j.img && j.img.url) {
      try {
        const bl = await fetch(j.img.url).then((r) => { if (!r.ok) throw 0; return r.blob(); });
        const d = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(bl); });
        set('runa_img_' + codigo, { ver: j.img.ver, d });
        const e = imgsEnviadas(); e[codigo] = j.img.ver; set('runa_nuvem_img', e);
      } catch { toast('A imagem do mapa não baixou agora. Tente abrir a mesa de novo.'); }
    }
    ultimo[codigo] = JSON.stringify(st) + '|' + (j.notas || '');
    return st;
  }

  // primeira vez com a conta logada: sobe as mesas de mestre que estão só neste aparelho
  async function migrar() {
    if (!ligada()) return;
    const feito = get('runa_nuvem_migrado') || {}; const conta = (get('runa_conta') || {}).email || '';
    if (feito[conta]) return;
    let naNuvem; try { naNuvem = new Set((await listar()).map((m) => m.codigo)); } catch { return; }
    const locais = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('runa_mesa_')) locais.push(k.slice(10)); }
    for (const cod of locais) {
      if (/^SOLO/.test(cod) || naNuvem.has(cod)) continue;
      const st = get('runa_mesa_' + cod); if (!st || !st.mapa) continue;
      const im = get('runa_img_' + cod);
      try { await enviar({ estado: st, notas: get('runa_nm_' + cod) || '', img: im && im.ver === st.mapa.imgVer ? im.d : null }); } catch (e) { if (e && e.status === 401) return; }
    }
    feito[conta] = Date.now(); set('runa_nuvem_migrado', feito);
  }

  return { ligada, salvar, agora, listar, baixar, apagar, migrar, marcar, estado: () => estadoUI };
})();
