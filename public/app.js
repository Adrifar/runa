'use strict';
/* ===================== utilidades ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (v) => Math.floor(((+v || 10) - 10) / 2);
// modificador da ficha: o calculado pela regra, ou o valor que o jogador escreveu por cima
// valor de um atributo; Fé, Arcano e Mente que ainda não existem na ficha herdam de SAB, INT e da média das duas
const ATR_HERDA = { fe: (a) => a.sab, arc: (a) => a.int, men: (a) => Math.floor(((+a.int || 10) + (+a.sab || 10)) / 2) };
const atrV = (f, k) => { const a = (f && f.atr) || {}; const v = a[k]; if (v !== undefined && v !== null && v !== '' && !isNaN(+v)) return +v; const h_ = ATR_HERDA[k] && ATR_HERDA[k](a); return h_ !== undefined && h_ !== null && !isNaN(+h_) ? +h_ : 10; };
const modA = (f, k) => { const o = f && f.modM && f.modM[k]; return o !== undefined && o !== null && o !== '' && !isNaN(+o) ? +o : mod(atrV(f, k)); };
const sinal = (n) => (n >= 0 ? '+' + n : '' + n);
function rngSeed(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function modal(html, onOpen) {
  const m = $('#modal'); m.innerHTML = `<div class="mx">${html}</div>`; m.classList.remove('oculto');
  m.onclick = (e) => { if (e.target === m) fecharModal(); };
  if (onOpen) onOpen(m.firstElementChild);
}
function confirmar(msg, acao, rotulo = 'Confirmar') { modal(`<h3>Confirme</h3><p class="mut" style="font-size:15px;color:var(--suave)">${esc(msg)}</p><div class="linha2"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn p" id="cfOk">${esc(rotulo)}</button></div>`, (m) => { $('#cfOk', m).onclick = () => { fecharModal(); acao(); }; }); }
function fecharModal() { $('#modal').classList.add('oculto'); $('#modal').innerHTML = ''; }
function gerarCodigo() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }

/* ===================== estado ===================== */
const CS = 50; // pixels por célula (5 pés)
const eu = ls.get('runa_eu', null) || { id: uid(), nome: '' };
ls.set('runa_eu', eu);
function idPara(codigo, papel) { const k = `runa_id_${codigo}_${papel === 'mestre' ? 'm' : 'j'}`; let v = ls.get(k, null); if (!v) { v = papel === 'mestre' ? eu.id : uid(); ls.set(k, v); } return v; }
let MESA = null; // { codigo, papel: 'mestre'|'jogador', solo }
let S = null; // estado compartilhado
let notasMestre = '';
function estadoVazio(nome, codigo) {
  return {
    v: 1, nome, codigo, mestre: eu.id, criado: new Date().toISOString(),
    mapa: { tipo: 'vazio', cols: 30, rows: 20, seed: 0, tam: 'm', imgVer: 0, imgEscala: 70 },
    nevoa: { ativa: false, rev: {} },
    tokens: [], areas: [], fichas: {},
    ini: { lista: [], vez: 0, rodada: 1, ativa: false },
    notas: '', log: [], jogadores: {}, portas: {}, clima: { noite: false, chuva: false, neblina: false },
  };
}
const ehMestre = () => MESA && MESA.papel === 'mestre';
let imgMapa = null; // HTMLImageElement (ou vídeo) do mapa
const largMapa = (im) => im.naturalWidth || im.videoWidth || im.width;
const altMapa = (im) => im.naturalHeight || im.videoHeight || im.height;
let imgDataURL = null;

/* ===================== mapa ===================== */
let MAS = null; // masmorra atual {W,H,g,salas}
let camadaMapa = null; // canvas offscreen
function prepararMapa() {
  const m = S.mapa; MAS = null; camadaMapa = null;
  if (m.tipo === 'masmorra') { MAS = gerarMapa(m.tema || 'cripta', m.seed, m.tam); m.cols = MAS.W; m.rows = MAS.H; camadaMapa = pintarMapa(MAS, m.seed); }
  else if (m.tipo === 'imagem') {
    if (m.pronto && (!imgMapa || imgMapa._pronto !== m.pronto)) { if (imgMapa && imgMapa.tagName === 'VIDEO') imgMapa.pause(); const c_id = m.pronto; const c = pronto(c_id, () => { if (S.mapa.pronto === c_id) { prepararMapa(); setTimeout(centralizar, 30); } }); imgMapa = c ? c.img : null; imgDataURL = null; }
    else if (!m.pronto && imgMapa && imgMapa._pronto) imgMapa = null;
  }
  if (m.tipo === 'imagem' && imgMapa) {
    const [lw_, lh_] = dimsImg(m); m.cols = Math.max(1, Math.ceil(lw_ / CS - 0.001)); m.rows = Math.max(1, Math.ceil(lh_ / CS - 0.001)); if (imgMapa.tagName === 'VIDEO' && imgMapa.paused) imgMapa.play().catch(() => {});
  }
  pedirDesenho();
}
// tamanho da imagem do mapa na grade: célula da imagem e o esticar do mestre (largura e altura)
function dimsImg(m) { const e = CS / (m.imgEscala || 70); return [largMapa(imgMapa) * e * (m.esX || 1), altMapa(imgMapa) * e * (m.esY || 1)]; }
function pontoInicial() {
  if (MAS && MAS.salas[0]) { const s = MAS.salas[0]; return [s.x + 1, s.y + 1]; }
  return [Math.floor(S.mapa.cols / 2), Math.floor(S.mapa.rows / 2)];
}
function celulaLivre(x0, y0) {
  const ocup = new Set(S.tokens.map((t) => t.x + ',' + t.y));
  for (let raio = 0; raio < 8; raio++) for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
    const x = x0 + dx, y = y0 + dy; if (ocup.has(x + ',' + y)) continue;
    if (MAS && (x < 0 || y < 0 || x >= MAS.W || y >= MAS.H || !andavel(MAS.g[y * MAS.W + x]))) continue;
    return [x, y];
  }
  return [x0, y0];
}

/* ===================== operações ===================== */
function permitido(op, de) {
  if (!S) return false;
  if (de === S.mestre) return true;
  switch (op.k) {
    case 'tokMove': { const t = S.tokens.find((x) => x.id === op.id); return t && t.dono === de && !S.trava && !t.trava; }
    case 'tokTam': { const t = S.tokens.find((x) => x.id === op.id); return t && t.dono === de && !S.trava && !t.trava; }
    case 'ficha': { const f = S.fichas[op.f.id]; return op.f.dono === de && (!f || f.dono === de); }
    case 'fichaDel': { const f = S.fichas[op.id]; return f && f.dono === de; }
    case 'roll': return op.e && op.e.quemId === de;
    case 'areaAdd': return op.a && op.a.dono === de;
    case 'areaDel': { const a = S.areas.find((x) => x.id === op.id); return a && a.dono === de; }
    case 'jogador': return op.id === de;
    case 'pv': return autoDanoLigado() && S.tokens.some((x) => x.id === op.id) && op.pv >= 0;
    case 'darItem': { const a = S.fichas[op.de]; return !!(a && a.dono === de && S.fichas[op.para]); }
    case 'porta': { const [x, y] = op.c.split(',').map(Number); return !S.nevoa.ativa || !!S.nevoa.rev[op.c] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => S.nevoa.rev[(x + dx) + ',' + (y + dy)]); }
    default: return false;
  }
}
function aplicar(op) {
  const m = S;
  switch (op.k) {
    case 'tokMove': { const t = m.tokens.find((x) => x.id === op.id); if (t) { t.x = op.x; t.y = op.y; if (t.pj) autoRevelar(t); } break; }
    case 'mapaAjuste': { const es = (op.m.esX !== undefined && op.m.esX !== m.mapa.esX) || (op.m.esY !== undefined && op.m.esY !== m.mapa.esY); m.mapa = { ...m.mapa, ...op.m }; if (es) { prepararMapa(); reposicionarTokens(); } break; }
    case 'trava': m.trava = !!op.v; break;
    case 'tokTam': { const t = m.tokens.find((x) => x.id === op.id); if (t) { t.tam = clamp(+op.tam || 1, 0.3, 8); if (op.x !== undefined) { t.x = op.x; t.y = op.y; } } break; }
    case 'tokSet': { const i = m.tokens.findIndex((x) => x.id === op.t.id); if (i >= 0) { const ant = m.tokens[i].pv; m.tokens[i] = { ...m.tokens[i], ...op.t }; reagirPV(m.tokens[i], ant); } else { m.tokens.push(op.t); somEntrada(op.t); } break; }
    case 'tokDel': m.tokens = m.tokens.filter((x) => x.id !== op.id); m.ini.lista = m.ini.lista.filter((x) => x.tokId !== op.id); break;
    case 'ficha': {
      const f = op.f; m.fichas[f.id] = f; let t = m.tokens.find((x) => x.fichaId === f.id);
      if (!t) { const [x, y] = celulaLivre(...pontoInicial()); t = { id: 't_' + f.id, fichaId: f.id, dono: f.dono, x, y, tam: 1 }; m.tokens.push(t); }
      const pvAnt = t.pv; const novoTok = !t.pj; Object.assign(t, { nome: f.nome || 'Personagem', cor: f.cor, classe: f.classe, img: f.img || null, pv: +f.pv, pvMax: +f.pvMax, ca: +f.ca, conds: f.conds || [], pj: true }); if (novoTok) autoRevelar(t); else reagirPV(t, pvAnt);
      break;
    }
    case 'fichaDel': delete m.fichas[op.id]; m.tokens = m.tokens.filter((x) => x.fichaId !== op.id); break;
    case 'nevoa': { op.cells.forEach((c) => { if (op.on) m.nevoa.rev[c] = 1; else delete m.nevoa.rev[c]; }); break; }
    case 'nevoaTudo': m.nevoa.rev = {}; if (op.on) for (let y = 0; y < m.mapa.rows; y++) for (let x = 0; x < m.mapa.cols; x++) m.nevoa.rev[x + ',' + y] = 1; break;
    case 'nevoaAtiva': m.nevoa.ativa = op.v; if (op.v) m.tokens.forEach((t) => t.pj && autoRevelar(t)); break;
    case 'nevoaAuto': m.nevoa.auto = op.v; break;
    case 'vivoAdd': m.mapa.vivo = (m.mapa.vivo || []).concat(op.s || []).slice(-4000); break;
    case 'vivoLimpar': m.mapa.vivo = []; break;
    case 'mapa': { const novo = (op.m.tema && op.m.tema !== m.mapa.tema) || (op.m.tipo && op.m.tipo !== m.mapa.tipo) || (op.m.seed && op.m.seed !== m.mapa.seed) || (op.m.imgVer && op.m.imgVer !== m.mapa.imgVer) || op.m.tam !== undefined; m.mapa = { ...m.mapa, ...op.m }; if (novo) { m.mapa.giro = 0; m.mapa.esX = 1; m.mapa.esY = 1; m.nevoa.rev = {}; m.areas = []; if (!op.m.vivo) m.mapa.vivo = []; } if (op.m.tipo !== 'imagem') { imgMapa = null; imgDataURL = null; } prepararMapa(); reposicionarTokens(); break; }
    case 'areaAdd': m.areas.push(op.a); Efeitos.registrar({ tipo: 'explosao', x: op.a.x, y: op.a.y, r: Math.max(CS, (op.a.pes / 5) * CS), cor: op.a.cor || '#FF8A3D', dur: 900 }); Som.magia(); break;
    case 'areaDel': m.areas = m.areas.filter((x) => x.id !== op.id); break;
    case 'areasLimpar': m.areas = []; break;
    case 'ini': m.ini = op.ini; break;
    case 'notas': m.notas = op.v; break;
    case 'roll': if (!m.log.some((x) => x.id === op.e.id)) { m.log.unshift(op.e); m.log = m.log.slice(0, 60); } break;
    case 'jogador': m.jogadores[op.id] = { nome: op.nome, visto: Date.now() }; break;
    case 'nome': m.nome = op.v; break;
    case 'porta': m.portas = m.portas || {}; if (op.v) m.portas[op.c] = 1; else delete m.portas[op.c]; Som.porta(op.v); break;
    case 'clima': m.clima = { ...(m.clima || {}), ...op.c }; break;
    case 'regras': m.regras = { ...(m.regras || {}), ...op.r }; break;
    case 'pv': { const t = m.tokens.find((x) => x.id === op.id); if (!t) break; const ant = t.pv; if (t.fichaId && m.fichas[t.fichaId]) m.fichas[t.fichaId].pv = op.pv; t.pv = op.pv; reagirPV(t, ant); break; }
    case 'darItem': { if (m.fichas[op.de]) m.fichas[op.de].sacola = op.sa; if (m.fichas[op.para]) m.fichas[op.para].sacola = op.sb; break; }
  }
}
function tipoSom(t) { return t.pj ? 'humanoide' : t.tipo || 'humanoide'; }
let somT = 0;
function somEntrada(t) { if (!MESA || t.pj || Date.now() - somT < 400) return; if (!ehMestre() && (t.oculto || !revelado(t.x, t.y))) return; somT = Date.now(); Som.criatura(tipoSom(t), 'entra'); }
function reagirPV(t, ant) {
  if (ant == null || t.pv === ant || !MESA) return; const tam = t.tam || 1; const cx = (t.x + tam / 2) * CS, cy = (t.y + tam / 2) * CS; const d = t.pv - ant;
  if (!ehMestre() && !tokenVisivel(t)) return;
  if (d < 0) { Efeitos.registrar({ tipo: 'tremor', id: t.id, dur: 450, cor: '#FF4D6D' }); Efeitos.registrar({ tipo: 'numero', x: cx, y: cy - CS * tam * 0.4, txt: String(d), cor: '#FF6B85', dur: 1300 }); Som.criatura(tipoSom(t), t.pv <= 0 ? 'cai' : 'dor'); }
  else { Efeitos.registrar({ tipo: 'numero', x: cx, y: cy - CS * tam * 0.4, txt: '+' + d, cor: '#3FD8A8', dur: 1300 }); }
}
function autoRevelar(t) {
  if (!S.nevoa.ativa || S.nevoa.auto === false || !MAS) return;
  const tm_ = t.tam || 1, tx = Math.floor(t.x + tm_ / 2), ty = Math.floor(t.y + tm_ / 2); const sala = MAS.salas.find((s) => tx >= s.x && tx < s.x + s.w && ty >= s.y && ty < s.y + s.h);
  if (sala) { for (let y = sala.y - 1; y <= sala.y + sala.h; y++) for (let x = sala.x - 1; x <= sala.x + sala.w; x++) S.nevoa.rev[x + ',' + y] = 1; return; }
  const R_ = MAS.tema === 'cripta' || MAS.tema === 'templo' ? 2 : 4; for (let y = ty - R_; y <= ty + R_; y++) for (let x = tx - R_; x <= tx + R_; x++) if (x >= 0 && y >= 0 && x < MAS.W && y < MAS.H) S.nevoa.rev[x + ',' + y] = 1;
}
function reposicionarTokens() {
  if (!MAS) return;
  S.tokens.forEach((t) => { const tx = Math.round(t.x), ty = Math.round(t.y); const ok = tx >= 0 && ty >= 0 && tx < MAS.W && ty < MAS.H && andavel(MAS.g[ty * MAS.W + tx]); if (!ok) { const [x, y] = celulaLivre(...pontoInicial()); t.x = x; t.y = y; } if (t.pj) autoRevelar(t); });
}
// executa uma operação local e propaga
function fazer(op) {
  if (!S) return;
  if (ehMestre()) { aplicar(op); salvar(); rede.enviar({ t: 'op', op, de: eu.id }); }
  else { if (!permitido(op, eu.id)) return toast('Só o mestre pode fazer isso.'); aplicar(op); rede.enviar({ t: 'req', op, de: eu.id }); }
  atualizarTudo(op.k);
}
let salvarT;
function salvar() {
  if (!ehMestre()) return; clearTimeout(salvarT);
  salvarT = setTimeout(() => {
    const ok = ls.set('runa_mesa_' + S.codigo, S);
    if (imgDataURL) { if (!ls.set('runa_img_' + S.codigo, { ver: S.mapa.imgVer, d: imgDataURL })) toast('A imagem do mapa é grande demais para ficar salva neste aparelho.'); }
    ls.set('runa_nm_' + S.codigo, notasMestre);
    if (!ok) toast('Não consegui salvar a mesa neste aparelho.');
    if (!MESA.solo) Nuvem.salvar(S, notasMestre, imgDataURL);
  }, 600);
}

/* ===================== rede ===================== */
const rede = {
  modo: 'local', canal: null, bc: null, ok: false, ultimoMestre: 0, imgPartes: {},
  async iniciar(codigo) {
    this.parar(); this.desde = Date.now(); if (MESA.solo) { this.modo = 'solo'; this.ok = true; marcarConexao(); return; }
    let cfg = window.RUNA_CFG || null;
    if (!cfg && !window.RUNA_PREVIA) { try { const r = await fetch('/api/config', { cache: 'no-store' }); if (r.ok) cfg = await r.json(); } catch {} }
    if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      try {
        await carregarScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
        const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
        this.canal = sb.channel('runa-' + codigo, { config: { broadcast: { self: false, ack: false } } });
        this.canal.on('broadcast', { event: 'm' }, ({ payload }) => receber(payload));
        this.canal.subscribe((st) => { this.ok = st === 'SUBSCRIBED'; marcarConexao(); if (this.ok) aoConectar(); });
        this.modo = 'online'; return;
      } catch (e) { console.warn('Supabase indisponível, usando modo local', e); }
    }
    try { this.bc = new BroadcastChannel('runa-' + codigo); this.bc.onmessage = (e) => receber(e.data); this.modo = 'local'; this.ok = true; } catch { this.modo = 'solo'; this.ok = true; }
    marcarConexao(); aoConectar();
  },
  enviar(msg) {
    if (this.modo === 'solo') return;
    if (this.canal && this.modo === 'online') this.canal.send({ type: 'broadcast', event: 'm', payload: msg });
    else if (this.bc) this.bc.postMessage(msg);
  },
  parar() { try { this.canal && this.canal.unsubscribe(); } catch {} try { this.bc && this.bc.close(); } catch {} this.canal = null; this.bc = null; this.ok = false; },
};
function carregarScript(src) { return new Promise((ok, erro) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); }); }
let helloT, hbT;
function aoConectar() {
  clearInterval(helloT); clearInterval(hbT);
  if (ehMestre()) { rede.enviar({ t: 'snap', s: snapshot() }); enviarImagem(); hbT = setInterval(() => rede.enviar({ t: 'hb', de: eu.id }), 8000); }
  else { const ola = () => rede.enviar({ t: 'hello', de: eu.id, nome: eu.nome }); ola(); helloT = setInterval(() => { if (!sincronizado) ola(); }, 2500); }
}
let sincronizado = false;
function snapshot() { const c = JSON.parse(JSON.stringify(S)); return c; }
function enviarImagem(para) {
  if (!imgDataURL) return; const N = 60000; const total = Math.ceil(imgDataURL.length / N);
  for (let i = 0; i < total; i++) rede.enviar({ t: 'img', ver: S.mapa.imgVer, i, n: total, d: imgDataURL.slice(i * N, (i + 1) * N), para });
}
function receber(msg) {
  if (!msg || msg.de === eu.id) { if (msg && msg.t !== 'img') return; }
  if (!MESA) return;
  switch (msg.t) {
    case 'hello':
      if (ehMestre()) { aplicar({ k: 'jogador', id: msg.de, nome: msg.nome }); salvar(); rede.enviar({ t: 'snap', s: snapshot(), para: msg.de }); enviarImagem(msg.de); atualizarTudo('jogador'); toast(`${msg.nome || 'Um jogador'} entrou na mesa.`); }
      break;
    case 'snap':
      if (ehMestre()) break; if (msg.para && msg.para !== eu.id) break;
      { const verAntes = S && S.mapa ? S.mapa.imgVer : -1; S = msg.s; sincronizado = true; rede.ultimoMestre = Date.now();
        if (S.mapa.tipo !== 'imagem') { imgMapa = null; imgDataURL = null; } else if (verAntes !== S.mapa.imgVer) { imgMapa = null; }
        prepararMapa(); atualizarTudo('snap'); if (!cam.ajustada) centralizar(); marcarConexao(); }
      break;
    case 'img': {
      if (ehMestre()) break; if (msg.para && msg.para !== eu.id) break;
      const p = rede.imgPartes[msg.ver] || (rede.imgPartes[msg.ver] = { n: msg.n, d: [] }); p.d[msg.i] = msg.d;
      if (p.d.filter(Boolean).length === p.n) { const url = p.d.join(''); delete rede.imgPartes[msg.ver]; carregarImagemMapa(url, false); }
      break;
    }
    case 'op': if (ehMestre()) break; rede.ultimoMestre = Date.now(); if (!S) break; aplicarRemoto(msg.op, msg.de); break;
    case 'req':
      if (!ehMestre()) break;
      if (permitido(msg.op, msg.de)) { aplicar(msg.op); salvar(); rede.enviar({ t: 'op', op: msg.op, de: msg.de }); avisarOp(msg.op, msg.de); atualizarTudo(msg.op.k); }
      else rede.enviar({ t: 'snap', s: snapshot(), para: msg.de });
      break;
    case 'eph': if (msg.e && msg.e.tipo === 'som') Som.criatura(msg.e.t, msg.e.a); else if (msg.e && msg.e.tipo === 'fx') tocarFx(msg.e.a, msg.e.b, msg.e.fx); else if (msg.e && msg.e.tipo === 'cena') { if (S && msg.de === S.mestre) tocarCena(msg.e); } else efemero(msg.e, msg.de); break;
    case 'hb': if (!ehMestre()) { rede.ultimoMestre = Date.now(); marcarConexao(); } break;
  }
}
function aplicarRemoto(op, de) { aplicar(op); avisarOp(op, de); atualizarTudo(op.k); }
function avisarOp(op, de) {
  if (op.k === 'ficha' && op.novoItem && de !== eu.id && op.f.dono === eu.id) toast(`${op.novoItem} entrou no inventário de ${op.f.nome}.`);
  if (op.k === 'darItem' && de !== eu.id && S.fichas[op.para] && S.fichas[op.para].dono === eu.id) toast(`${op.nome} entrou no inventário de ${S.fichas[op.para].nome}.`);
  if (op.k === 'roll' && de !== eu.id) { const e = op.e; toast(`${e.quem}: ${e.rotulo ? e.rotulo + ' · ' : ''}${e.total}`); }
}
function marcarConexao() {
  const el = $('#conexao'); if (!el) return;
  let txt = 'Solo'; let off = false;
  if (rede.modo === 'online') { txt = rede.ok ? 'Ao vivo' : 'Conectando…'; off = !rede.ok; }
  else if (rede.modo === 'local') txt = 'Modo local';
  if (!ehMestre() && rede.modo !== 'solo') { if (!sincronizado) { txt = 'Aguardando o mestre…'; off = true; const a = $('#vzAguarda'); if (a && rede.ok && Date.now() - (rede.desde || Date.now()) > 15000) a.innerHTML = `Nenhum mestre respondeu na mesa <b>${esc(MESA.codigo)}</b>. Confira se o código está certo e se o mestre está com essa mesa aberta. Assim que ele abrir, o mapa aparece aqui sozinho.`; } else if (Date.now() - rede.ultimoMestre > 25000) { txt = 'Mestre ausente'; off = true; } }
  el.classList.toggle('off', off); el.querySelector('span').textContent = txt;
}
setInterval(marcarConexao, 5000);

/* ===================== efêmeros (régua, ping) ===================== */
const efs = []; // {tipo, ..., ate}
function efemero(e, de) { e.ate = Date.now() + (e.tipo === 'ping' ? 1600 : 2500); e.de = de; const i = efs.findIndex((x) => x.tipo === e.tipo && x.de === de && e.tipo === 'regua'); if (i >= 0) efs.splice(i, 1); efs.push(e); pedirDesenho(); }
// Cena de capítulo: vídeo em tela cheia para toda a mesa (o mestre dispara; cada aparelho escolhe o vídeo em pé ou deitado)
function tocarCena(e) {
  const cp = CAMPANHAS.find((x) => x.id === e.camp); const k = cp && cp.caps.find((x) => x.n === +e.cap); if (!k || !k.cena) return;
  const velha = $('#cena'); if (velha) velha.remove();
  const emPe = innerHeight > innerWidth; const src = emPe ? (k.cena.v || k.cena.h) : (k.cena.h || k.cena.v);
  const el = document.createElement('div'); el.id = 'cena';
  el.innerHTML = `<video playsinline preload="auto"></video><div class="cena-tit"><small>Capítulo ${k.n}</small><b>${esc(k.titulo)}</b></div><div class="cena-pausa" aria-hidden="true"></div><p class="cena-frase">${esc(k.cena.frase || '')}</p>
    <div class="cena-bts"><button class="cena-som" hidden>Ativar som</button><button class="cena-pular">Pular ›</button></div>`;
  document.body.appendChild(el);
  const v = el.querySelector('video'); v.src = src; v.muted = !!Som.mudo;
  let fim = false; const fechar = () => { if (fim) return; fim = true; el.classList.add('saindo'); setTimeout(() => { v.pause(); el.remove(); }, 700); };
  el.querySelector('.cena-pular').onclick = fechar;
  // toque ou clique no vídeo pausa; o mesmo gesto continua
  v.addEventListener('click', () => { if (fim) return; if (v.paused) { v.play().catch(() => {}); el.classList.remove('pausado'); } else { v.pause(); el.classList.add('pausado'); } });
  const bSom = el.querySelector('.cena-som'); bSom.onclick = () => { v.muted = false; bSom.hidden = true; };
  v.addEventListener('ended', fechar); v.addEventListener('error', fechar);
  v.addEventListener('timeupdate', () => { const d = v.duration || 8; el.classList.toggle('com-tit', v.currentTime < Math.min(3.5, d * 0.4)); el.classList.toggle('com-frase', v.currentTime > d - 4); });
  const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); if (!Som.mudo) bSom.hidden = false; });
  requestAnimationFrame(() => el.classList.add('on'));
}
function mandarEfemero(e) { efemero({ ...e }, eu.id); rede.enviar({ t: 'eph', e, de: eu.id }); }

/* ===================== câmera e desenho ===================== */
const cam = { x: 0, y: 0, z: 1, r: 0, ajustada: false };
let cv, ctx, W = 0, H = 0, dpr = 1, precisaDesenhar = true;
function pedirDesenho() { precisaDesenhar = true; }
function redimensionar() { if (!cv) return; const r = cv.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); pedirDesenho(); }
function centralizar() {
  if (!S || !W) return; const mw = S.mapa.cols * CS, mh = S.mapa.rows * CS;
  cam.z = clamp(Math.min(W / (mw + 80), H / (mh + 80)), 0.2, 1.6); cam.x = mw / 2 - W / 2 / cam.z; cam.y = mh / 2 - H / 2 / cam.z; cam.ajustada = true; pedirDesenho();
}
const centroCam = () => [cam.x + W / 2 / cam.z, cam.y + H / 2 / cam.z];
const tela = (wx, wy) => { const [cx, cy] = centroCam(), c = Math.cos(cam.r), s = Math.sin(cam.r); const dx = (wx - cx) * cam.z, dy = (wy - cy) * cam.z; return [W / 2 + dx * c - dy * s, H / 2 + dx * s + dy * c]; };
const mundo = (sx, sy) => { const [cx, cy] = centroCam(), c = Math.cos(cam.r), s = Math.sin(cam.r); const ux = sx - W / 2, uy = sy - H / 2; return [cx + (ux * c + uy * s) / cam.z, cy + (-ux * s + uy * c) / cam.z]; };
// deixa o ponto do mundo (wx, wy) embaixo do ponto da tela (sx, sy), com o zoom e a rotação atuais
function fixarCam(wx, wy, sx, sy) { const c = Math.cos(cam.r), s = Math.sin(cam.r); const ux = sx - W / 2, uy = sy - H / 2; const cx = wx - (ux * c + uy * s) / cam.z, cy = wy - (-ux * s + uy * c) / cam.z; cam.x = cx - W / 2 / cam.z; cam.y = cy - H / 2 / cam.z; }
function girar(graus) { if (!ehMestre()) return; if (S.trava) return toast('A mesa está travada. Destrave no cadeado para girar o mapa.'); const [cx, cy] = centroCam(); definirGiro(graus === 0 ? 0 : cam.r + graus * Math.PI / 180); cam.x = cx - W / 2 / cam.z; cam.y = cy - H / 2 / cam.z; enviarGiro(); pedirDesenho(); }
// o giro do mestre vale para a mesa inteira
function enviarGiro() { if (ehMestre() && S && Math.abs((S.mapa.giro || 0) - cam.r) > 1e-4) fazer({ k: 'mapaAjuste', m: { giro: cam.r } }); }
function aplicarGiroMesa() { if (!S) return; const [cx, cy] = centroCam(); definirGiro(S.mapa.giro || 0); cam.x = cx - W / 2 / cam.z; cam.y = cy - H / 2 / cam.z; }
// giro livre (360°): guarda o ângulo normalizado e atualiza o rótulo
function definirGiro(r) { cam.r = Math.atan2(Math.sin(r), Math.cos(r)); if (Math.abs(cam.r) < 1e-6) cam.r = 0; const b = $('#zGiro0'); if (b) b.textContent = grausGiro() + '°'; const bs = $('#zMapa svg'); if (bs) bs.style.transform = `rotate(${cam.r}rad)`; pedirDesenho(); }
const grausGiro = () => ((Math.round(cam.r * 180 / Math.PI) % 360) + 360) % 360;
let modoGiro = false, giroArr = null;
// alças de giro: um pouco para fora de cada canto do mapa, na tela
function alcasGiro() {
  if (!S || !S.mapa) return []; const mw = S.mapa.cols * CS, mh = S.mapa.rows * CS; const [ox, oy] = tela(mw / 2, mh / 2);
  return [[0, 0], [mw, 0], [mw, mh], [0, mh]].map(([x, y]) => { const [sx, sy] = tela(x, y); const d = Math.hypot(sx - ox, sy - oy) || 1; const l = ehCelular() ? 72 : 96, t = ehCelular() ? 110 : 34, r = W - (ehCelular() ? 80 : 30), bt = H - (ehCelular() ? 100 : 120); // fora do mapa visível, a alça fica presa dentro da tela, longe das ferramentas
    return [clamp(sx + (sx - ox) / d * 24, l, Math.max(l, r)), clamp(sy + (sy - oy) / d * 24, t, Math.max(t, bt)), sx, sy]; });
}
const alcaEm = (x, y) => alcasGiro().findIndex(([ax, ay]) => Math.hypot(ax - x, ay - y) < 26);
// mapa novo, capítulo montado ou mesa aberta: começa sempre na posição original
function endireitarCam() { if (modoGiro) alternarModoGiro(false); definirGiro(0); }
function alternarModoGiro(on) {
  on = on === undefined ? !modoGiro : on; if (on && (!ehMestre() || S.trava)) { if (S.trava) toast('A mesa está travada. Destrave no cadeado para girar o mapa.'); return; }
  if (on) alternarModoEsticar(false); modoGiro = on; giroArr = null; const b = $('#zGiro0'); if (b) b.classList.toggle('on', modoGiro);
  const g = $('#giroBar'); if (g) g.classList.toggle('oculto', !modoGiro); if (cv) cv.style.cursor = ''; pedirDesenho();
}
// esticar a imagem do mapa sobre a grade: canto mantém a proporção, laterais esticam só largura ou altura
let modoEsticar = false, esArr = null;
function alternarModoEsticar(on) {
  on = on === undefined ? !modoEsticar : on;
  if (on) { if (!ehMestre()) return; if (S.trava) return toast('A mesa está travada. Destrave no cadeado para esticar o mapa.'); if (S.mapa.tipo !== 'imagem' || !imgMapa) return toast('Só mapas de imagem (pintados ou enviados) podem ser esticados; os gerados já seguem a grade.'); alternarModoGiro(false); }
  modoEsticar = on; esArr = null; const b = $('#zEsticar'); if (b) b.classList.toggle('on', modoEsticar); const g = $('#esticarBar'); if (g) g.classList.toggle('oculto', !modoEsticar); infoEsticar(); if (cv) cv.style.cursor = ''; pedirDesenho();
}
function infoEsticar() { const i = $('#esInfo'); if (i && S) i.textContent = `${S.mapa.cols} × ${S.mapa.rows} quadrados · ${Math.round((S.mapa.esX || 1) * 100)}% × ${Math.round((S.mapa.esY || 1) * 100)}%`; }
function alcasEsticar() {
  if (!S || S.mapa.tipo !== 'imagem' || !imgMapa) return []; const [lw, lh] = dimsImg(S.mapa);
  const l = ehCelular() ? 72 : 96, t = ehCelular() ? 110 : 34, r = W - (ehCelular() ? 80 : 30), bt = H - (ehCelular() ? 100 : 130); // presas dentro da tela, longe das barras
  return [['xy', lw, lh], ['x', lw, lh / 2], ['y', lw / 2, lh]].map(([k, x, y]) => { const [sx, sy] = tela(x, y); return { k, sx: clamp(sx, l, Math.max(l, r)), sy: clamp(sy, t, Math.max(t, bt)) }; });
}
function desenharAlcasEsticar() {
  if (!S || S.mapa.tipo !== 'imagem' || !imgMapa) return; const [lw, lh] = dimsImg(S.mapa); const cs = [[0, 0], [lw, 0], [lw, lh], [0, lh]].map(([x, y]) => tela(x, y));
  ctx.save(); ctx.strokeStyle = 'rgba(255,200,87,.95)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 5]); ctx.beginPath(); cs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  alcasEsticar().forEach((a) => { const at = esArr && esArr.k === a.k; const s = a.k === 'xy' ? 11 : 8; ctx.fillStyle = at ? '#FFC857' : 'rgba(8,28,34,.95)'; ctx.strokeStyle = '#FFC857'; ctx.lineWidth = 2; ctx.fillRect(a.sx - s, a.sy - s, s * 2, s * 2); ctx.strokeRect(a.sx - s, a.sy - s, s * 2, s * 2);
    ctx.strokeStyle = at ? '#3a2600' : '#FFC857'; ctx.lineWidth = 1.6; ctx.beginPath(); if (a.k === 'xy') { ctx.moveTo(a.sx - 5, a.sy + 5); ctx.lineTo(a.sx + 5, a.sy - 5); ctx.moveTo(a.sx + 5, a.sy - 5); ctx.lineTo(a.sx + 5, a.sy - 1); ctx.moveTo(a.sx + 5, a.sy - 5); ctx.lineTo(a.sx + 1, a.sy - 5); } else if (a.k === 'x') { ctx.moveTo(a.sx - 4, a.sy); ctx.lineTo(a.sx + 4, a.sy); } else { ctx.moveTo(a.sx, a.sy - 4); ctx.lineTo(a.sx, a.sy + 4); } ctx.stroke(); });
  ctx.restore();
}
function desenharAlcasGiro() {
  if (!S || S.mapa.tipo === 'vazio') return;
  const al = alcasGiro(); if (!al.length) return; ctx.save();
  ctx.strokeStyle = 'rgba(63,214,198,.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 5]); ctx.beginPath(); al.forEach(([, , x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  al.forEach(([x, y], i) => {
    const ativo = giroArr && giroArr.i === i; ctx.fillStyle = ativo ? '#3FD6C6' : 'rgba(8,28,34,.92)'; ctx.strokeStyle = '#3FD6C6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ativo ? '#06221F' : '#3FD6C6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 8, -2.6, 1.2); ctx.stroke();
    const ex = x + 8 * Math.cos(1.2), ey = y + 8 * Math.sin(1.2); ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.moveTo(ex + 4, ey - 1); ctx.lineTo(ex - 3.5, ey + 3.5); ctx.lineTo(ex - 1.5, ey - 4); ctx.closePath(); ctx.fill();
  });
  ctx.restore();
}
function revelado(x, y) { return !S.nevoa.ativa || !!S.nevoa.rev[Math.round(x) + ',' + Math.round(y)]; }
function tokenVisivel(t) {
  if (ehMestre()) return true; if (t.oculto) return false; if (t.dono === eu.id) return true;
  return revelado(t.x, t.y);
}
let pincelVivo = null, verComoJogador = false;
function alternarVisaoJogador(v) {
  verComoJogador = v === undefined ? !verComoJogador : v; let el = $('#verJog');
  if (!el) { $('#palco').insertAdjacentHTML('beforeend', '<button id="verJog" class="oculto" title="Voltar à visão do mestre">Vendo como jogador · <b>voltar</b></button>'); el = $('#verJog'); el.onclick = () => alternarVisaoJogador(false); }
  el.classList.toggle('oculto', !verComoJogador); if ($('#oVerJog')) $('#oVerJog').classList.toggle('t', verComoJogador); pedirDesenho();
}
let tokSel = null, arrasto = null, regua = null, pincel = null, areaTmp = null;
let ultimoQuadro = 0; const efeitosLigados = () => { try { return !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return true; } };
function desenhar(tq) {
  requestAnimationFrame(desenhar);
  if (efs.length) { const agora = Date.now(); for (let i = efs.length - 1; i >= 0; i--) if (efs[i].ate < agora) efs.splice(i, 1); precisaDesenhar = true; }
  const vivo = MESA && S && S.mapa.tipo !== 'vazio' && efeitosLigados();
  if (vivo && tq - ultimoQuadro > 30) precisaDesenhar = true;
  if (!precisaDesenhar || !ctx || !S) return; precisaDesenhar = false; ultimoQuadro = tq || 0; const T_ = performance.now();
  const vm = ehMestre() && !verComoJogador; // visão do mestre (o botão "Ver como jogador" desliga)
  const visivel = vm ? () => true : (x, y) => revelado(x, y);
  S.portas = S.portas || {}; S.clima = S.clima || {};
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.save(); { const [ccx, ccy] = centroCam(); ctx.translate(W / 2, H / 2); ctx.rotate(cam.r); ctx.scale(cam.z, cam.z); ctx.translate(-ccx, -ccy); }
  const m = S.mapa, mw = m.cols * CS, mh = m.rows * CS;
  // quadriculado em toda a área visível, acompanhando o movimento do mapa
  if (m.tipo !== 'vazio') { const cs = [mundo(0, 0), mundo(W, 0), mundo(0, H), mundo(W, H)]; const x0 = Math.floor(Math.min(...cs.map((q) => q[0])) / CS), x1 = Math.ceil(Math.max(...cs.map((q) => q[0])) / CS), y0 = Math.floor(Math.min(...cs.map((q) => q[1])) / CS), y1 = Math.ceil(Math.max(...cs.map((q) => q[1])) / CS);
    if ((x1 - x0) * (y1 - y0) < 90000) { ctx.strokeStyle = 'rgba(201,214,223,.08)'; ctx.lineWidth = 1 / cam.z; ctx.beginPath(); for (let x = x0; x <= x1; x++) { ctx.moveTo(x * CS, y0 * CS); ctx.lineTo(x * CS, y1 * CS); } for (let y = y0; y <= y1; y++) { ctx.moveTo(x0 * CS, y * CS); ctx.lineTo(x1 * CS, y * CS); } ctx.stroke(); } }
  // mapa
  if (m.tipo === 'masmorra' && camadaMapa) ctx.drawImage(camadaMapa, 0, 0);
  else if (m.tipo === 'imagem' && imgMapa) { const [lw, lh] = dimsImg(m); ctx.drawImage(imgMapa, 0, 0, lw, lh); const pc = imgMapa._pronto && pronto(imgMapa._pronto); if (pc && pc.recorte) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(pc.recorte, 0, 0, lw, lh); ctx.restore(); } if (imgMapa.tagName === 'VIDEO') precisaDesenhar = true; }
  else if (m.tipo === 'imagem') { ctx.fillStyle = '#0A1A1F'; ctx.fillRect(0, 0, mw, mh); }
  else if (m.tipo === 'branco') { ctx.fillStyle = '#0E2228'; ctx.fillRect(0, 0, mw, mh); }
  if (vivo && m.tipo === 'masmorra') Efeitos.fundo(ctx, MAS, T_, visivel);
  const prC = m.tipo === 'imagem' && m.pronto && imgMapa && imgMapa._pronto === m.pronto ? pronto(m.pronto) : null;
  Vivo.preparar(m.vivo, mw, mh, prC);
  if (vivo && Vivo.desenhar(ctx, T_, m.tipo === 'masmorra' ? camadaMapa : m.tipo === 'imagem' ? imgMapa : null, mw, mh, (x, y) => visivel(Math.floor(x / CS), Math.floor(y / CS)))) precisaDesenhar = true;
  if (pincelVivo) { ctx.save(); pincelVivo.pts.forEach((q) => { ctx.fillStyle = hexA(Vivo.COR[q.k] || '#fff', q.k === 'apagar' ? 0.25 : 0.35); ctx.beginPath(); ctx.arc(q.u * mw, q.v * mh, q.r * mw, 0, 7); ctx.fill(); }); ctx.restore(); }
  if (m.tipo === 'masmorra') Efeitos.portas(ctx, MAS, S.portas, () => true);
  if (m.tipo !== 'vazio') {
    // grade
    ctx.strokeStyle = m.tipo === 'masmorra' ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.14)'; ctx.lineWidth = 1 / cam.z;
    ctx.beginPath(); for (let x = 0; x <= m.cols; x++) { ctx.moveTo(x * CS, 0); ctx.lineTo(x * CS, mh); } for (let y = 0; y <= m.rows; y++) { ctx.moveTo(0, y * CS); ctx.lineTo(mw, y * CS); } ctx.stroke();
    if (m.tipo === 'imagem' && imgMapa && imgMapa._pronto) { const pc = pronto(imgMapa._pronto); if (pc && pc.recorte) { const [lw, lh] = dimsImg(m); ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(pc.recorte, 0, 0, lw, lh); ctx.restore(); } }
    // números das salas para o mestre
    if (vm && MAS) { ctx.font = '700 18px Urbanist, Arial'; ctx.fillStyle = 'rgba(23,233,213,.55)'; MAS.salas.forEach((s, i) => ctx.fillText(String(i + 1), s.x * CS + 8, s.y * CS + 22)); }
  }
  // áreas
  S.areas.forEach((a) => { ctx.save(); ctx.globalAlpha = vivo ? 0.75 + 0.25 * Math.sin(T_ / 350 + a.x) : 1; desenharArea(a, false); ctx.restore(); }); if (areaTmp) desenharArea(areaTmp, true);
  // tokens (abaixo da névoa para o mestre ver; para jogadores, ocultos)
  const vez = S.ini.ativa && S.ini.lista[S.ini.vez] ? S.ini.lista[S.ini.vez].tokId : null;
  S.tokens.forEach((t) => { if (vm ? true : ehMestre() ? !t.oculto && revelado(t.x, t.y) : tokenVisivel(t)) desenharToken(t, t.id === vez); });
  if (selMulti.size) { ctx.save(); ctx.strokeStyle = '#FFC857'; ctx.lineWidth = 2.5 / cam.z; ctx.setLineDash([8 / cam.z, 6 / cam.z]); ctx.lineDashOffset = -T_ / 40; selMulti.forEach((id) => { const t = S.tokens.find((x) => x.id === id); if (!t) { selMulti.delete(id); return; } const [cx, cy] = centroTok(t); ctx.beginPath(); ctx.arc(cx, cy, CS * (t.tam || 1) * 0.55, 0, 7); ctx.stroke(); }); ctx.restore(); precisaDesenhar = true; }
  if (vivo && m.tipo === 'masmorra') Efeitos.particulas(ctx, MAS, T_, visivel, S.clima);
  if (m.tipo !== 'vazio') Efeitos.clima(ctx, MAS, T_, vivo ? S.clima : { noite: S.clima.noite }, mw, mh);
  // névoa
  if (S.nevoa.ativa && m.tipo !== 'vazio') {
    ctx.fillStyle = vm ? 'rgba(2,8,10,.62)' : '#020809'; ctx.beginPath();
    for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) if (!S.nevoa.rev[x + ',' + y]) ctx.rect(x * CS, y * CS, CS, CS);
    ctx.fill(); if (vivo) Efeitos.nevoaFumaca(ctx, T_, vm ? 0.15 : 0.45);
    
    if (!ehMestre()) S.tokens.forEach((t) => { if (t.dono === eu.id && !revelado(t.x, t.y)) desenharToken(t, t.id === vez); });
  }
  // pincel de névoa
  if (pincel && pincel.cells.size) { ctx.fillStyle = pincel.on ? 'rgba(23,233,213,.25)' : 'rgba(255,92,138,.25)'; pincel.cells.forEach((c) => { const [x, y] = c.split(',').map(Number); ctx.fillRect(x * CS, y * CS, CS, CS); }); }
  // token sendo arrastado
  if (arrasto && arrasto.tok && arrasto.moveu && podeArrastar(arrasto.tok)) { ctx.globalAlpha = 0.75;
    if (arrasto.grupo) { const dx = (arrasto.wx - arrasto.x0) / CS, dy = (arrasto.wy - arrasto.y0) / CS; selMulti.forEach((id) => { const t = S.tokens.find((x) => x.id === id); if (t && podeArrastar(t)) { const [x, y] = posGrupo(t, dx, dy); desenharToken({ ...t, x, y }, false, true); } }); }
    else { const t = arrasto.tok; const [x, y] = posSolta(t, arrasto.wx, arrasto.wy); desenharToken({ ...t, x, y }, false, true); }
    ctx.globalAlpha = 1; }
  // efêmeros
  efs.forEach((e) => {
    if (e.tipo === 'regua') desenharRegua(e.a, e.b, e.cor || '#FFC857');
    if (e.tipo === 'ping') { const k = 1 - (e.ate - Date.now()) / 1600; ctx.strokeStyle = e.cor || '#17E9D5'; ctx.lineWidth = 4 / cam.z; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(e.x, e.y, 10 + k * 60, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  });
  if (regua) desenharRegua(regua.a, regua.b, '#FFC857');
  if (alvoModo) { const a = S.tokens.find((x) => x.id === alvoModo.de); if (a) { const [ax, ay] = centroTok(a); const ag = performance.now(); ctx.save(); ctx.strokeStyle = 'rgba(255,106,61,.9)'; ctx.lineWidth = 3 / cam.z; ctx.setLineDash([12 / cam.z, 8 / cam.z]); ctx.lineDashOffset = -ag / 30; if (miraPos) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(miraPos[0], miraPos[1]); ctx.stroke(); } ctx.setLineDash([]); const R = CS * 0.55 * (a.tam || 1) + 4 * Math.sin(ag / 150); ctx.beginPath(); ctx.arc(ax, ay, R, 0, 7); ctx.stroke(); if (miraPos) { ctx.beginPath(); ctx.arc(miraPos[0], miraPos[1], 14, 0, 7); ctx.moveTo(miraPos[0] - 22, miraPos[1]); ctx.lineTo(miraPos[0] + 22, miraPos[1]); ctx.moveTo(miraPos[0], miraPos[1] - 22); ctx.lineTo(miraPos[0], miraPos[1] + 22); ctx.stroke(); } ctx.restore(); precisaDesenhar = true; } }
  Efeitos.eventosQuadro(ctx, T_); if (Efeitos.temAlgo()) precisaDesenhar = true;
  ctx.restore();
  if (caixaSel) { const [ax, ay] = caixaSel.a, [bx, by] = caixaSel.b; ctx.save(); ctx.fillStyle = 'rgba(255,200,87,.12)'; ctx.strokeStyle = '#FFC857'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); ctx.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); ctx.restore(); }
  if (modoGiro) desenharAlcasGiro();
  if (modoEsticar) desenharAlcasEsticar();
  if (!modoGiro && !modoEsticar) desenharPuxador();
}
function desenharToken(t, vez, livre) {
  const agora = performance.now(); const fase = (t.id.charCodeAt(t.id.length - 1) || 0) * 0.7; const caido = t.pvMax > 0 && t.pv <= 0;
  const est = livre ? null : Efeitos.estadoToken(t.id); const resp = livre || caido ? 1 : 1 + (t.pj ? 0.015 : 0.035) * Math.sin(agora / (t.pj ? 900 : 520) + fase);
  const tam = redim && redim.t.id === t.id ? redim.tam : t.tam || 1, r = CS * tam * 0.43 * resp, cx = (t.x + tam / 2) * CS + (est ? est.dx : 0), cy = (t.y + tam / 2) * CS; const cor = t.cor || corDe(t);
  if (!t.pj && !caido && !livre) { const a = 0.18 + 0.14 * Math.sin(agora / 520 + fase); const g = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r + 14); g.addColorStop(0, hexA(cor.length === 7 ? cor : '#FF4D6D', a)); g.addColorStop(1, hexA(cor.length === 7 ? cor : '#FF4D6D', 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r + 14, 0, 7); ctx.fill(); }
  if (vez) { const pul = 0.4 + 0.3 * Math.sin(agora / 260); const g = ctx.createRadialGradient(cx, cy, r, cx, cy, r + 24); g.addColorStop(0, `rgba(255,200,87,${pul})`); g.addColorStop(1, 'rgba(255,200,87,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r + 22, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(cx + 3, cy + 5, r, r * 0.92, 0, 0, 7); ctx.fill();
  const im = imagem(retratoDe(t));
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  if (caido) ctx.filter = 'grayscale(1) brightness(.55)';
  if (im) ctx.drawImage(im, cx - r, cy - r, r * 2, r * 2); else { ctx.fillStyle = cor; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  ctx.filter = 'none';
  if (est && est.flash > 0) { ctx.fillStyle = `rgba(255,60,80,${0.55 * est.flash})`; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  ctx.restore();
  if (caido) { ctx.strokeStyle = 'rgba(255,77,109,.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy - r * 0.5); ctx.lineTo(cx + r * 0.5, cy + r * 0.5); ctx.moveTo(cx + r * 0.5, cy - r * 0.5); ctx.lineTo(cx - r * 0.5, cy + r * 0.5); ctx.stroke(); ctx.lineCap = 'butt'; }
  aroMetal(cx, cy, r, cor, tokSel === t.id, t.oculto, t.pj);
  if (t.trava || (S.trava && t.pj)) desenharCadeado(cx + r * 0.72, cy - r * 0.72, Math.max(7, r * 0.26));
  const verPV = t.pvMax > 0 && (ehMestre() || t.dono === eu.id || t.pj);
  if (verPV && !livre) { const f = clamp(t.pv / t.pvMax, 0, 1); const R = r + 4; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); ctx.strokeStyle = f > 0.5 ? '#34D399' : f > 0.25 ? '#FFC857' : '#FF5C8A'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke(); ctx.lineCap = 'butt'; }
  if (t.conds && t.conds.length && !livre) { ctx.fillStyle = '#FF5C8A'; ctx.strokeStyle = '#12062B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + r * 0.75, cy - r * 0.75, 8, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '800 10px Urbanist, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(t.conds.length), cx + r * 0.75, cy - r * 0.75 + 0.5); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'; }
  if (!livre && cam.z > 0.5) { const k = 1 / Math.max(cam.z, 1); ctx.font = `800 ${12 * k}px Nunito Sans, Arial`; ctx.textAlign = 'center'; const nm = (t.nome || '').slice(0, 18); const tw = ctx.measureText(nm).width; const by = cy + r + (verPV ? 9 : 4); ctx.fillStyle = 'rgba(4,16,20,.88)'; rr(ctx, cx - tw / 2 - 7 * k, by, tw + 14 * k, 18 * k, 9 * k); ctx.fill(); ctx.strokeStyle = hexA(cor.length === 7 ? cor : '#17E9D5', 0.7); ctx.lineWidth = 1.2 * k; ctx.stroke(); ctx.fillStyle = '#F7F5FD'; ctx.fillText(nm, cx, by + 13 * k); ctx.textAlign = 'start'; }
}
// aro de metal com bisel, filete na cor do token e brilho quando selecionado
function aroMetal(cx, cy, r, cor, sel, oculto, pj) {
  const w = Math.max(4, r * 0.15); const cc = cor.length === 7 ? cor : '#17E9D5';
  if (sel) { const g = ctx.createRadialGradient(cx, cy, r, cx, cy, r + 16); g.addColorStop(0, 'rgba(23,233,213,.75)'); g.addColorStop(1, 'rgba(23,233,213,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r + 16, 0, 7); ctx.fill(); }
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (pj) { g.addColorStop(0, '#F7FAFB'); g.addColorStop(0.35, '#A9B6BD'); g.addColorStop(0.55, '#3E4A51'); g.addColorStop(0.8, '#8E9CA4'); g.addColorStop(1, '#DCE4E8'); }
  else { g.addColorStop(0, '#F2E2C4'); g.addColorStop(0.35, '#A88A5C'); g.addColorStop(0.55, '#3F3020'); g.addColorStop(0.8, '#8A6F48'); g.addColorStop(1, '#D9C29A'); }
  ctx.lineWidth = w; ctx.strokeStyle = g; if (oculto) ctx.setLineDash([w * 1.4, w]); ctx.beginPath(); ctx.arc(cx, cy, r - w / 2 + 1, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r - w, 0, 7); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = sel ? '#17E9D5' : cc; ctx.beginPath(); ctx.arc(cx, cy, r - w - 1.5, 0, 7); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(cx, cy, r - w / 2 + 1, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();
  // rebites
  if (r > 18) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = cx + Math.cos(a) * (r - w / 2 + 1), y = cy + Math.sin(a) * (r - w / 2 + 1); const rg = ctx.createRadialGradient(x - 1, y - 1, 0, x, y, w * 0.35); rg.addColorStop(0, '#fff'); rg.addColorStop(1, pj ? '#56636A' : '#5A4630'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, w * 0.3, 0, 7); ctx.fill(); }
}
function luminancia(hex) { const h = (hex || '#888').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
function distPes(a, b) { const dx = Math.abs(Math.floor(b[0] / CS) - Math.floor(a[0] / CS)), dy = Math.abs(Math.floor(b[1] / CS) - Math.floor(a[1] / CS)); return Math.max(dx, dy) * 5; }
function desenharRegua(a, b, cor) {
  ctx.strokeStyle = cor; ctx.lineWidth = 3 / cam.z; ctx.setLineDash([10 / cam.z, 6 / cam.z]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
  const txt = distPes(a, b) + ' pés'; ctx.font = `800 ${16 / cam.z}px Urbanist, Arial`; const tw = ctx.measureText(txt).width;
  ctx.fillStyle = 'rgba(7,2,15,.85)'; ctx.fillRect(b[0] + 10 / cam.z, b[1] - 24 / cam.z, tw + 14 / cam.z, 24 / cam.z); ctx.fillStyle = cor; ctx.fillText(txt, b[0] + 17 / cam.z, b[1] - 7 / cam.z);
}
function desenharArea(a, tmp) {
  const cor = a.cor || '#FF8A3D'; ctx.fillStyle = hexA(cor, tmp ? 0.22 : 0.3); ctx.strokeStyle = cor; ctx.lineWidth = 2 / cam.z;
  const R = (a.pes / 5) * CS; ctx.beginPath();
  if (a.tipo === 'circulo') ctx.arc(a.x, a.y, R, 0, 7);
  else if (a.tipo === 'cone') { const ang = Math.atan2(a.dy, a.dx); const half = Math.atan(0.5); ctx.moveTo(a.x, a.y); ctx.arc(a.x, a.y, R, ang - half, ang + half); ctx.closePath(); }
  else if (a.tipo === 'linha') { const ang = Math.atan2(a.dy, a.dx), w = CS / 2; const c = Math.cos(ang), s = Math.sin(ang); ctx.moveTo(a.x - s * w, a.y + c * w); ctx.lineTo(a.x - s * w + c * R, a.y + c * w + s * R); ctx.lineTo(a.x + s * w + c * R, a.y - c * w + s * R); ctx.lineTo(a.x + s * w, a.y - c * w); ctx.closePath(); }
  else if (a.tipo === 'cubo') { const lado = R; ctx.rect(a.x - lado / 2, a.y - lado / 2, lado, lado); }
  ctx.fill(); ctx.stroke();
}
function hexA(hex, a) { const h = hex.replace('#', ''); const n = parseInt(h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

/* ===================== interação no mapa ===================== */
let ferramenta = 'mover';
const opc = { vivoK: 'agua', vivoTam: 2, nevoaOn: true, nevoaTam: 1, areaTipo: 'circulo', areaPes: 20, areaCor: '#FF8A3D', ima: ls.get('runa_ima', true) !== false };
const selMulti = new Set(); let caixaSel = null; // seleção de vários tokens
// onde o token cai ao soltar: preso à grade (ímã ligado) ou livre, centralizado no ponteiro
function posSolta(t, wx, wy) {
  const tam = t.tam || 1; let x = wx / CS - tam / 2, y = wy / CS - tam / 2;
  if (opc.ima) { x = Math.round(x); y = Math.round(y); } else { x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; }
  return [clamp(x, 0, S.mapa.cols - tam), clamp(y, 0, S.mapa.rows - tam)];
}
function posGrupo(t, dx, dy) { const tam = t.tam || 1; let x = t.x + dx, y = t.y + dy; if (opc.ima) { x = Math.round(x); y = Math.round(y); } else { x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; } return [clamp(x, 0, S.mapa.cols - tam), clamp(y, 0, S.mapa.rows - tam)]; }
function limparSelecao() { if (!selMulti.size) return; selMulti.clear(); pedirDesenho(); }
const ponteiros = new Map(); let pinch = null, ultimoToque = 0;
function tokenEm(wx, wy) {
  for (let i = S.tokens.length - 1; i >= 0; i--) {
    const t = S.tokens[i]; if (!tokenVisivel(t)) continue; const tam = t.tam || 1;
    if (wx >= t.x * CS && wx < (t.x + tam) * CS && wy >= t.y * CS && wy < (t.y + tam) * CS) return t;
  }
  return null;
}
function passa(x, y) { if (!MAS) return true; const v = MAS.g[y * MAS.W + x]; if (v === 2) return !!(S.portas || {})[x + ',' + y]; return andavel(v); }
// todas as casas que um token ocupa (um token grande não atravessa parede pela quina)
function casasTok(x, y, tam) { tam = tam || 1; if (tam < 1) return [[Math.floor(x + tam / 2), Math.floor(y + tam / 2)]]; const r = []; for (let j = Math.floor(y + 0.01); j < Math.ceil(y + tam - 0.01); j++) for (let i = Math.floor(x + 0.01); i < Math.ceil(x + tam - 0.01); i++) r.push([i, j]); return r; }
function passaTok(x, y, tam) { return casasTok(x, y, tam).every(([i, j]) => i >= 0 && j >= 0 && (!MAS || (i < MAS.W && j < MAS.H)) && passa(i, j)); }
// tamanhos com nome (em quadrados); o puxador permite tamanhos livres
const TAM_TOK = [[0.5, 'Miúdo'], [1, 'Médio'], [2, 'Grande'], [3, 'Enorme'], [4, 'Imenso']];
const nomeTam = (v) => { const a = TAM_TOK.find((x) => Math.abs(x[0] - v) < 0.01); return a ? a[1] : String(Math.round(v * 10) / 10).replace('.', ',') + ' quadrados'; };
function mudarTam(t, tam) {
  tam = clamp(Math.round(tam * 100) / 100, 0.3, 8); if (Math.abs(tam - (t.tam || 1)) < 0.001) return;
  const cx = t.x + (t.tam || 1) / 2, cy = t.y + (t.tam || 1) / 2; // cresce a partir do canto de cima, mas sem sair do mapa
  let x = clamp(t.x, 0, Math.max(0, S.mapa.cols - tam)), y = clamp(t.y, 0, Math.max(0, S.mapa.rows - tam)); void cx; void cy;
  fazer({ k: 'tokTam', id: t.id, tam, x, y });
}
let redim = null; // puxador de tamanho em uso
function puxadorTok() { const t = tokSel && S.tokens.find((x) => x.id === tokSel); if (!t || !podeArrastar(t) || !tokenVisivel(t)) return null; const tam = redim && redim.t.id === t.id ? redim.tam : t.tam || 1; const [sx, sy] = tela((t.x + tam) * CS, (t.y + tam) * CS); return { t, sx, sy }; }
function desenharPuxador() {
  const p = puxadorTok(); if (!p) return; const { sx, sy } = p; ctx.save(); const r = ehCelular() ? 13 : 10;
  ctx.fillStyle = redim ? '#FFC857' : 'rgba(8,28,34,.92)'; ctx.strokeStyle = '#FFC857'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = redim ? '#3a2600' : '#FFC857'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(sx - 4, sy + 4); ctx.lineTo(sx + 4, sy - 4); ctx.moveTo(sx + 4, sy - 4); ctx.lineTo(sx + 4, sy); ctx.moveTo(sx + 4, sy - 4); ctx.lineTo(sx, sy - 4); ctx.moveTo(sx - 4, sy + 4); ctx.lineTo(sx - 4, sy); ctx.moveTo(sx - 4, sy + 4); ctx.lineTo(sx, sy + 4); ctx.stroke();
  if (redim) { ctx.font = '600 12px system-ui, sans-serif'; const txt = nomeTam(redim.tam); const w = ctx.measureText(txt).width + 14; ctx.fillStyle = 'rgba(8,28,34,.92)'; ctx.fillRect(sx + 14, sy - 11, w, 22); ctx.fillStyle = '#FFC857'; ctx.fillText(txt, sx + 21, sy + 4); }
  ctx.restore();
}
function desenharCadeado(x, y, s) {
  ctx.save(); ctx.fillStyle = 'rgba(8,28,34,.95)'; ctx.strokeStyle = '#FFC857'; ctx.lineWidth = Math.max(1.2, s * 0.16); ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFC857'; ctx.fillRect(x - s * 0.45, y - s * 0.05, s * 0.9, s * 0.62); ctx.beginPath(); ctx.arc(x, y - s * 0.08, s * 0.3, Math.PI, 0); ctx.stroke(); ctx.restore();
}
function podeMover(t) { return ehMestre() || t.dono === eu.id; }
// mover e redimensionar: o mestre sempre; o jogador só o próprio token, se a mesa e o token não estiverem travados
function podeArrastar(t) { return ehMestre() || (t.dono === eu.id && !S.trava && !t.trava); }
const avisoTrava = (t) => toast(S.trava ? 'O mestre travou a mesa: os tokens não podem ser movidos agora.' : `O mestre travou ${t.nome || 'este token'}.`);
function addVivo(wx, wy) {
  const mw = S.mapa.cols * CS, mh = S.mapa.rows * CS; const r = opc.vivoTam * CS * 0.5; const ult = pincelVivo.pts[pincelVivo.pts.length - 1];
  if (ult && Math.hypot(ult.u * mw - wx, ult.v * mh - wy) < r * 0.35) return;
  pincelVivo.pts.push({ k: opc.vivoK, u: +(wx / mw).toFixed(4), v: +(wy / mh).toFixed(4), r: +(r / mw).toFixed(4) }); pedirDesenho();
}
function celulasPincel(wx, wy) {
  const cx = Math.floor(wx / CS), cy = Math.floor(wy / CS), r = Math.floor((opc.nevoaTam - 1) / 2); const out = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < S.mapa.cols && y < S.mapa.rows) out.push(x + ',' + y);
  return out;
}
function ligarMapa() {
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); ponteiros.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z, c: mundo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), r: cam.r }; giroArr = null; arrasto = null; regua = null; pincel = null; areaTmp = null; caixaSel = null; return; }
    if (!S || S.mapa.tipo === 'vazio') return;
    if (modoEsticar) { const a = alcasEsticar().find((q) => Math.hypot(e.offsetX - q.sx, e.offsetY - q.sy) < (ehCelular() ? 24 : 18)); if (a) { const [lw, lh] = dimsImg(S.mapa); esArr = { k: a.k, x0: S.mapa.esX || 1, y0: S.mapa.esY || 1, lw, lh, p0: mundo(e.offsetX, e.offsetY) }; cv.style.cursor = a.k === 'x' ? 'ew-resize' : a.k === 'y' ? 'ns-resize' : 'nwse-resize'; pedirDesenho(); return; } }
    if (!modoGiro && !modoEsticar && S.mapa.tipo !== 'vazio') { const p = puxadorTok(); if (p && Math.hypot(e.offsetX - p.sx, e.offsetY - p.sy) < (ehCelular() ? 22 : 15)) { redim = { t: p.t, tam: p.t.tam || 1 }; cv.style.cursor = 'nwse-resize'; pedirDesenho(); return; } }
    if (modoGiro && S.mapa.tipo !== 'vazio') { const i = alcaEm(e.offsetX, e.offsetY); if (i >= 0) { const mw = S.mapa.cols * CS, mh = S.mapa.rows * CS; const ps = tela(mw / 2, mh / 2); giroArr = { i, piv: [mw / 2, mh / 2], ps, a0: Math.atan2(e.offsetY - ps[1], e.offsetX - ps[0]), r0: cam.r }; cv.style.cursor = 'grabbing'; pedirDesenho(); return; } }
    if (ehCelular() && ['regua', 'area', 'nevoa', 'vivo'].includes(ferramenta) && !opcRecolhida) { opcRecolhida = true; $('#opcFerr').classList.add('recolhida'); }
    const [wx, wy] = mundo(e.offsetX, e.offsetY);
    const agora = Date.now(); if (agora - ultimoToque < 320) { mandarEfemero({ tipo: 'ping', x: wx, y: wy, cor: corMinha() }); ultimoToque = 0; return; } ultimoToque = agora;
    if (alvoModo) { const alvo = tokenEm(wx, wy); const m = alvoModo; cancelarAlvo(); if (alvo && alvo.id !== m.de) { dispararFx(m.de, alvo.id, m.fx); if (m.aoAcertar) m.aoAcertar(alvo); } else toast('Ataque cancelado.'); return; }
    if (ferramenta === 'regua') { regua = { a: [wx, wy], b: [wx, wy] }; return; }
    if (ferramenta === 'vivo' && ehMestre()) { pincelVivo = { pts: [] }; addVivo(wx, wy); return; }
    if (ferramenta === 'nevoa' && ehMestre()) {
      if (opc.nevoaTam === 'sala') { const sala = MAS && MAS.salas.find((s) => wx >= s.x * CS && wx < (s.x + s.w) * CS && wy >= s.y * CS && wy < (s.y + s.h) * CS); if (sala) { const cells = []; for (let y = sala.y - 1; y <= sala.y + sala.h; y++) for (let x = sala.x - 1; x <= sala.x + sala.w; x++) cells.push(x + ',' + y); fazer({ k: 'nevoa', cells, on: opc.nevoaOn }); } else toast('Toque dentro de uma sala.'); return; }
      pincel = { on: opc.nevoaOn, cells: new Set(celulasPincel(wx, wy)) }; pedirDesenho(); return;
    }
    if (ferramenta === 'area') { areaTmp = { id: uid(), tipo: opc.areaTipo, pes: opc.areaPes, cor: opc.areaCor, x: wx, y: wy, dx: 1, dy: 0, dono: eu.id }; if (opc.ima && (opc.areaTipo === 'circulo' || opc.areaTipo === 'cubo')) { const c = [Math.round(wx / CS) * CS, Math.round(wy / CS) * CS]; areaTmp.x = c[0]; areaTmp.y = c[1]; } pedirDesenho(); return; }
    if (ferramenta === 'selecao') {
      const ts = tokenEm(wx, wy);
      if (ts && podeArrastar(ts)) { const novo = !selMulti.has(ts.id); selMulti.add(ts.id); arrasto = { tok: ts, grupo: true, sel: true, novo, wx, wy, x0: wx, y0: wy, moveu: false }; pedirDesenho(); return; }
      if (!e.shiftKey) selMulti.clear(); caixaSel = { a: [e.offsetX, e.offsetY], b: [e.offsetX, e.offsetY] }; pedirDesenho(); return;
    }
    const t = tokenEm(wx, wy);
    if (t && e.shiftKey && podeArrastar(t)) { selMulti.has(t.id) ? selMulti.delete(t.id) : selMulti.add(t.id); pedirDesenho(); return; }
    if (t && selMulti.size > 1 && selMulti.has(t.id)) { arrasto = { tok: t, grupo: true, wx, wy, x0: wx, y0: wy, moveu: false }; return; }
    if (!t || !selMulti.has(t.id)) limparSelecao();
    if (!t && MAS && (ferramenta === 'mover' || ferramenta === 'criatura')) { const px = Math.floor(wx / CS), py = Math.floor(wy / CS); if (px >= 0 && py >= 0 && px < MAS.W && py < MAS.H && MAS.g[py * MAS.W + px] === 2 && (ehMestre() || revelado(px, py))) { const c = px + ',' + py; fazer({ k: 'porta', c, v: !(S.portas || {})[c] }); return; } }
    if (t) { if (podeMover(t)) { arrasto = { tok: t, wx, wy, x0: wx, y0: wy, moveu: false }; return; } selecionarToken(t.id); }
    else selecionarToken(null);
    arrasto = { pan: true, w0: mundo(e.offsetX, e.offsetY) };
  });
  cv.addEventListener('pointermove', (e) => { if (alvoModo) { miraPos = mundo(e.offsetX, e.offsetY); pedirDesenho(); } });
  cv.addEventListener('pointermove', (e) => {
    if (!ponteiros.has(e.pointerId)) return; ponteiros.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && ponteiros.size === 2) { const [a, b] = [...ponteiros.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.z = clamp(pinch.z * d / pinch.d, 0.2, 3); if (modoGiro) definirGiro(pinch.r + Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.ang); const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; fixarCam(pinch.c[0], pinch.c[1], mx, my); pedirDesenho(); return; }
    if (esArr) { // esticar: o canto de cima à esquerda fica parado
      const a = esArr; const [mx_, my_] = mundo(e.offsetX, e.offsetY); const wx_ = a.lw + mx_ - a.p0[0], wy_ = a.lh + my_ - a.p0[1]; let fx = 1, fy = 1; // relativo ao ponto onde a alça foi pega
      if (a.k === 'xy') { const s = (wx_ * a.lw + wy_ * a.lh) / (a.lw * a.lw + a.lh * a.lh); fx = fy = s; } else if (a.k === 'x') fx = wx_ / a.lw; else fy = wy_ / a.lh;
      if (opc.ima) { if (a.k !== 'y') { const c = Math.max(1, Math.round(a.lw * fx / CS)); const nf = c * CS / a.lw; if (a.k === 'xy') fy = nf; fx = nf; } else { const c = Math.max(1, Math.round(a.lh * fy / CS)); fy = c * CS / a.lh; } }
      S.mapa.esX = clamp(Math.round(a.x0 * fx * 1000) / 1000, 0.2, 5); S.mapa.esY = clamp(Math.round(a.y0 * fy * 1000) / 1000, 0.2, 5); prepararMapa(); infoEsticar(); return;
    }
    if (modoEsticar && !e.buttons) { const a = alcasEsticar().find((q) => Math.hypot(e.offsetX - q.sx, e.offsetY - q.sy) < 18); cv.style.cursor = a ? (a.k === 'x' ? 'ew-resize' : a.k === 'y' ? 'ns-resize' : 'nwse-resize') : ''; }
    if (redim) { // puxador: o tamanho segue o ponteiro, preso ao canto de cima do token
      const [wx_, wy_] = mundo(e.offsetX, e.offsetY); const t = redim.t; let v = Math.max(wx_ / CS - t.x, wy_ / CS - t.y);
      if (opc.ima) v = v < 0.75 ? 0.5 : Math.round(v); else v = Math.round(v * 10) / 10;
      redim.tam = clamp(v, opc.ima ? 0.5 : 0.3, Math.min(8, S.mapa.cols - t.x, S.mapa.rows - t.y)); pedirDesenho(); return;
    }
    if (!modoGiro && !modoEsticar && !e.buttons) { const p = puxadorTok(); const sob = p && Math.hypot(e.offsetX - p.sx, e.offsetY - p.sy) < 15; if (sob) cv.style.cursor = 'nwse-resize'; else if (cv.style.cursor === 'nwse-resize') cv.style.cursor = ''; }
    if (giroArr) { // gira em volta do centro do mapa; Shift encaixa de 15 em 15°, e perto de 0/90/180/270° ele gruda
      let r = giroArr.r0 + Math.atan2(e.offsetY - giroArr.ps[1], e.offsetX - giroArr.ps[0]) - giroArr.a0; const q = Math.PI / 12, q4 = Math.PI / 2;
      if (e.shiftKey) r = Math.round(r / q) * q; else if (Math.abs(r - Math.round(r / q4) * q4) < 0.05) r = Math.round(r / q4) * q4;
      definirGiro(r); fixarCam(giroArr.piv[0], giroArr.piv[1], giroArr.ps[0], giroArr.ps[1]); return;
    }
    if (modoGiro && !e.buttons) { cv.style.cursor = alcaEm(e.offsetX, e.offsetY) >= 0 ? 'grab' : ''; }
    const [wx, wy] = mundo(e.offsetX, e.offsetY);
    if (regua) { regua.b = [wx, wy]; pedirDesenho(); return; }
    if (caixaSel) { caixaSel.b = [e.offsetX, e.offsetY]; pedirDesenho(); return; }
    if (pincel) { celulasPincel(wx, wy).forEach((c) => pincel.cells.add(c)); pedirDesenho(); return; }
    if (pincelVivo) { addVivo(wx, wy); return; }
    if (areaTmp) { areaTmp.dx = wx - areaTmp.x; areaTmp.dy = wy - areaTmp.y; if (Math.hypot(areaTmp.dx, areaTmp.dy) < 1) { areaTmp.dx = 1; areaTmp.dy = 0; } pedirDesenho(); return; }
    if (!arrasto) return;
    if (arrasto.pan) { fixarCam(arrasto.w0[0], arrasto.w0[1], e.offsetX, e.offsetY); pedirDesenho(); return; }
    if (arrasto.tok) { arrasto.wx = wx; arrasto.wy = wy; if (!arrasto.moveu && Math.hypot(wx - arrasto.x0, wy - arrasto.y0) * cam.z > 8) arrasto.moveu = true; if (arrasto.moveu) pedirDesenho(); }
  });
  const fim = (e) => {
    ponteiros.delete(e.pointerId); if (pinch) { if (ponteiros.size < 2) { pinch = null; if (modoGiro) enviarGiro(); } return; }
    if (giroArr) { giroArr = null; cv.style.cursor = 'grab'; enviarGiro(); pedirDesenho(); return; }
    if (esArr) { esArr = null; cv.style.cursor = ''; fazer({ k: 'mapaAjuste', m: { esX: S.mapa.esX || 1, esY: S.mapa.esY || 1 } }); pedirDesenho(); return; }
    if (redim) { const { t, tam } = redim; redim = null; cv.style.cursor = ''; mudarTam(t, tam); pedirDesenho(); return; }
    if (regua) { if (distPes(regua.a, regua.b) > 0) mandarEfemero({ tipo: 'regua', a: regua.a, b: regua.b, cor: corMinha() }); regua = null; pedirDesenho(); return; }
    if (pincelVivo) { const s_ = pincelVivo.pts; pincelVivo = null; if (s_.length) fazer({ k: 'vivoAdd', s: s_ }); pedirDesenho(); return; }
    if (pincel) { const cells = [...pincel.cells]; const on = pincel.on; pincel = null; if (cells.length) fazer({ k: 'nevoa', cells, on }); return; }
    if (areaTmp) { const a = areaTmp; areaTmp = null; fazer({ k: 'areaAdd', a }); if (opc.magia) { const mg = opc.magia; opc.magia = null; setTimeout(() => mg.resolver(a), 350); ferramenta = 'mover'; montarFerramentas(); } return; }
    if (caixaSel) { // seleção em caixa: tokens cujo centro cai dentro do retângulo da tela
      const [ax, ay] = caixaSel.a, [bx, by] = caixaSel.b; caixaSel = null; const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
      if (x1 - x0 > 4 || y1 - y0 > 4) S.tokens.forEach((t) => { if (!podeArrastar(t) || !tokenVisivel(t)) return; const [sx, sy] = tela(...centroTok(t)); if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) selMulti.add(t.id); });
      if (selMulti.size) toast(`${selMulti.size} ${selMulti.size === 1 ? 'token selecionado' : 'tokens selecionados'}. Arraste um deles para mover todos.`);
      pedirDesenho(); return;
    }
    if (arrasto && arrasto.grupo) {
      if (arrasto.moveu) {
        recolherTokInfo(); const dx = (arrasto.wx - arrasto.x0) / CS, dy = (arrasto.wy - arrasto.y0) / CS; let bloq = 0;
        [...selMulti].forEach((id) => { const t = S.tokens.find((x) => x.id === id); if (!t || !podeArrastar(t)) return; const [x, y] = posGrupo(t, dx, dy);
          if (MAS && !ehMestre() && !passaTok(x, y, t.tam)) { bloq++; return; } if (x !== t.x || y !== t.y) fazer({ k: 'tokMove', id, x, y }); });
        if (bloq) toast(bloq === 1 ? 'Um token não passou: o espaço está bloqueado.' : `${bloq} tokens não passaram: o espaço está bloqueado.`);
      } else if (arrasto.sel) { if (!arrasto.novo) selMulti.delete(arrasto.tok.id); } // toque na seleção: tira o token dela
      else selecionarToken(arrasto.tok.id);
      arrasto = null; pedirDesenho(); return;
    }
    if (arrasto && arrasto.tok && arrasto.moveu) {
      recolherTokInfo();
      const t = arrasto.tok; const [x, y] = posSolta(t, arrasto.wx, arrasto.wy);
      if (!podeArrastar(t)) avisoTrava(t);
      else if (MAS && !ehMestre() && !passaTok(x, y, t.tam)) toast(casasTok(x, y, t.tam).some(([i, j]) => MAS.g[j * MAS.W + i] === 2 && !(S.portas || {})[i + ',' + j]) ? 'A porta está fechada. Toque nela para abrir.' : 'Esse espaço está bloqueado.');
      else fazer({ k: 'tokMove', id: t.id, x, y });
    } else if (arrasto && arrasto.tok) selecionarToken(arrasto.tok.id); // toque rápido: abre o quadro
    arrasto = null; pedirDesenho();
  };
  cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const [wx, wy] = mundo(e.offsetX, e.offsetY); cam.z = clamp(cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 0.2, 3); fixarCam(wx, wy, e.offsetX, e.offsetY); pedirDesenho(); }, { passive: false });
  new ResizeObserver(redimensionar).observe($('#palco'));
}
function zoom(f) { const cx = W / 2, cy = H / 2; const [wx, wy] = mundo(cx, cy); cam.z = clamp(cam.z * f, 0.2, 3); fixarCam(wx, wy, cx, cy); pedirDesenho(); }
function corMinha() { const f = Object.values(S.fichas).find((x) => x.dono === eu.id); return ehMestre() ? '#FFB547' : (f && f.cor) || '#17E9D5'; }

/* ===================== UI da mesa ===================== */
const ICON = {
  vivo: '<path d="M2 8c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5 0"/><path d="M2 13c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5 0"/><path d="M12 22c-3 0-5-2-5-4.5 0-2 1.5-3 2.5-4.5.5 1.5 1.5 2 2.5 2 0-1.5.5-3 2-4 .5 2 3 3.5 3 6.5 0 2.5-2 4.5-5 4.5z"/>',
  mover: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
  regua: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  nevoa: '<path d="M4 15h13a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 4 15z"/><path d="M5 19h12"/>',
  area: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
  monstro: '<path d="M12 3c4 0 7 3 7 7v6l-2 2-2-2-2 2-2-2-2 2-2-2v-6c0-4 3-7 7-7z"/><circle cx="9.5" cy="10" r="1"/><circle cx="14.5" cy="10" r="1"/>',
  centro: '<path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/>',
  selecao: '<path d="M4 4h3M10 4h4M17 4h3v3M20 10v4M20 17v3h-3M14 20h-4M7 20H4v-3M4 14v-4M4 7V4"/><path d="M10 10l7 3-3 1-1 3z"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  cadeadoA: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  ima: '<path d="M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3z"/><path d="M6 7h4M14 7h4"/>',
  mapa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  fichas: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  combate: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
  dados: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M3 7l9 5 9-5"/>',
  mais: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  notas: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 11h8M8 15h8M8 19h5"/>',
  magias: '<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M19 15l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  mesa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24">${ICON[n]}</svg>`;
let aba = 'mesa';
const ICO_SOM = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>', ICO_MUDO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function montarMesa() {
  $('#entrada').classList.add('oculto'); const el = $('#mesa'); el.classList.remove('oculto');
  el.innerHTML = `
  <header id="topo">
    <div class="marca"><svg viewBox="0 0 813 807"><use href="#simb"/></svg></div>
    <div class="nome-mesa" id="nomeMesa"></div>
    ${MESA.solo ? '' : `<button class="cod" id="btCod" title="Copiar convite">${esc(MESA.codigo)}</button>`}
    <div class="on" id="conexao"><i></i><span></span></div>
    ${ehMestre() && !MESA.solo ? `<span class="nuvem-marca" id="nuvemMarca" data-s="${Nuvem.ligada() ? Nuvem.estado() : 'fora'}" role="img" aria-label="Situação da mesa na nuvem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.5 4.25 4.25 0 0 0 7 18z"/></svg></span>` : ''}
    <button class="nova-versao ${versaoNova ? '' : 'oculto'}" id="btVersao" title="Há uma versão nova do Runa"><span class="nv-t">Nova versão · </span><b>Atualizar</b></button>
    <div class="esp"></div>
    <span class="papel ${ehMestre() ? '' : 'j'}">${MESA.solo ? 'Solo' : ehMestre() ? 'Mestre' : 'Jogador'}</span>
    <a class="btn peq" id="btAjuda" href="/manual.html" target="_blank" rel="noopener" title="Manual do Runa" aria-label="Ajuda">?</a>
    <button class="btn peq" id="btSom" title="Ligar ou desligar o som" aria-label="Som">${Som.mudo ? ICO_MUDO : ICO_SOM}</button>
    <button class="btn peq" id="btSair">Sair</button>
  </header>
  <main id="palco">
    <canvas id="cv"></canvas>
    <div id="ferr"></div>
    <div id="opcFerr" class="oculto"></div>
    <div id="vez" class="oculto"></div>
    <div id="tokInfo" class="oculto"></div>
    <div id="vazioMapa" class="oculto"></div>
    <div id="barraTok"></div>
    <div id="esticarBar" class="oculto"><span>Arraste as alças: o canto mantém a proporção, as laterais esticam só a largura ou a altura. <b id="esInfo"></b></span><button class="btn peq" id="eOriginal">Original</button><button class="btn peq p" id="ePronto">Pronto</button></div>
    <div id="giroBar" class="oculto"><span>Arraste as alças dos cantos para girar<span class="so-pc"> · Shift gira de 15 em 15°</span><span class="so-cel"> · ou gire com dois dedos</span></span><button class="btn peq" id="gEndireitar">Endireitar</button><button class="btn peq p" id="gPronto">Pronto</button></div>
    <div id="zoomBox"><button class="btn peq" id="zGiroE" title="Girar o mapa para a esquerda" aria-label="Girar o mapa para a esquerda">⟲</button><button class="btn peq" id="zGiro0" title="Girar livre: arraste as alças dos cantos do mapa" aria-label="Girar o mapa livremente">0°</button><button class="btn peq" id="zEsticar" title="Esticar a imagem do mapa sobre a grade" aria-label="Esticar o mapa">⬈</button><button class="btn peq" id="zGiroD" title="Girar o mapa para a direita" aria-label="Girar o mapa para a direita">⟳</button><button class="btn peq" id="zMenos">−</button><button class="btn peq" id="zMais">+</button><button class="btn" id="zMapa" aria-label="Controles do mapa" title="Controles do mapa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 4.5l2.6 7.5H9.4z" fill="currentColor" stroke="none"/><path d="M12 19.5l-2.6-7.5h5.2z" opacity=".45" fill="currentColor" stroke="none"/></svg></button></div>
  </main>
  <aside id="painel" class="fechado">
    <nav id="abas"></nav>
    <div id="conteudo"></div>
  </aside>
  <nav id="navMob"></nav>`;
  cv = $('#cv'); ctx = cv.getContext('2d'); redimensionar(); ligarMapa();
  $('#zMenos').onclick = () => zoom(1 / 1.25); $('#zMais').onclick = () => zoom(1.25);
  // no celular os controles do mapa ficam guardados num botão e somem sozinhos
  const zb = $('#zoomBox'); let zbT = 0; const zbFechar = () => { if (!modoGiro && !modoEsticar) zb.classList.remove('aberto'); }; const zbAdiar = () => { clearTimeout(zbT); zbT = setTimeout(zbFechar, 6000); };
  $('#zMapa').onclick = () => { zb.classList.toggle('aberto'); zbAdiar(); }; zb.addEventListener('click', zbAdiar);
  cv.addEventListener('pointerdown', () => { if (ehCelular()) zbFechar(); });
  $('#zGiroE').onclick = () => girar(-15); $('#zGiroD').onclick = () => girar(15); $('#zGiro0').onclick = () => alternarModoGiro(); $('#zEsticar').onclick = () => alternarModoEsticar(); $('#ePronto').onclick = () => alternarModoEsticar(false); $('#eOriginal').onclick = () => { fazer({ k: 'mapaAjuste', m: { esX: 1, esY: 1 } }); infoEsticar(); }; $('#gPronto').onclick = () => alternarModoGiro(false); $('#gEndireitar').onclick = () => { const mw = S.mapa.cols * CS, mh = S.mapa.rows * CS; const ps = tela(mw / 2, mh / 2); definirGiro(0); fixarCam(mw / 2, mh / 2, ps[0], ps[1]); enviarGiro(); };
  $('#btSair').onclick = sair;
  $('#btSom').onclick = () => { const m_ = Som.alternar(); $('#btSom').innerHTML = m_ ? ICO_MUDO : ICO_SOM; if (!m_) Som.clack(); };
  if ($('#btCod')) $('#btCod').onclick = copiarConvite;
  montarFerramentas(); montarAbas(); atualizarTudo('tudo'); marcarConexao();
  if (window.innerWidth > 900) $('#painel').classList.remove('fechado');
}
// aceita o código digitado, o link ou o convite inteiro colado ("Entre na minha mesa... #ABC123 (código ABC123)")
function extrairCodigo(txt) {
  const t = String(txt || ''); const m = t.match(/#([A-Za-z0-9]{6})\b/) || t.match(/c[oó]digo\s*:?\s*([A-Za-z0-9]{6})\b/i);
  if (m) return m[1].toUpperCase(); return t.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
}
function copiarConvite() {
  const url = location.origin + location.pathname + '#' + MESA.codigo;
  const txt = `Entre na minha mesa no Runa: ${url} (código ${MESA.codigo})`;
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Convite copiado.')).catch(() => modal(`<h3>Convite</h3><p class="mut">Copie e envie aos jogadores:</p><textarea readonly>${esc(txt)}</textarea><button class="btn" onclick="fecharModal()">Fechar</button>`));
}
function montarFerramentas() {
  const f = [['mover', 'Mover'], ['selecao', 'Selecionar vários: arraste uma caixa ou toque nos tokens'], ['regua', 'Medir distância'], ['area', 'Área de magia']];
  if (ehMestre()) f.push(['nevoa', 'Névoa de guerra'], ['vivo', 'Animar o mapa: água, lava, fogo']);
  let h = f.map(([n, d]) => `<button class="fb ${ferramenta === n ? 'on' : ''}" data-f="${n}">${svg(n)}<span class="dica">${d}</span></button>`).join('');
  h += '<div class="sep"></div>';
  if (ehMestre()) h += `<button class="fb ${ferramenta === 'criatura' ? 'on' : ''}" id="fbMonstro">${svg('monstro')}<span class="dica">Adicionar criatura</span></button>`;
  if (ehMestre()) h += `<button class="fb trava ${S.trava ? 'liga' : ''}" id="fbTrava" aria-pressed="${!!S.trava}">${svg(S.trava ? 'cadeado' : 'cadeadoA')}<span class="dica">${S.trava ? 'Mesa travada: mapa e tokens dos jogadores parados. Toque para destravar' : 'Travar a mesa: mapa e tokens dos jogadores'}</span></button>`;
  h += `<button class="fb ima ${opc.ima ? "liga" : ""}" id="fbIma" aria-pressed="${opc.ima}">${svg('ima')}<span class="dica">Ímã na grade: ${opc.ima ? 'ligado (tokens presos aos quadrados)' : 'desligado (tokens soltos)'}</span></button>`;
  h += `<button class="fb" id="fbCentro">${svg('centro')}<span class="dica">Enquadrar mapa</span></button>`;
  $('#ferr').innerHTML = h;
  $$('#ferr [data-f]').forEach((b) => (b.onclick = () => { opcRecolhida = ferramenta === b.dataset.f ? !opcRecolhida : false; ferramenta = b.dataset.f; montarFerramentas(); montarOpcoes(); }));
  if ($('#fbMonstro')) $('#fbMonstro').onclick = () => { ferramenta = 'criatura'; montarFerramentas(); editarCriatura(null); };
  $('#fbCentro').onclick = centralizar;
  if ($('#fbTrava')) $('#fbTrava').onclick = () => { const v = !S.trava; if (v) { alternarModoGiro(false); alternarModoEsticar(false); } fazer({ k: 'trava', v }); toast(v ? 'Mesa travada: o mapa não gira nem estica, e os jogadores não movem seus tokens.' : 'Mesa destravada.'); montarFerramentas(); };
  $('#fbIma').onclick = () => { opc.ima = !opc.ima; ls.set('runa_ima', opc.ima); toast(opc.ima ? 'Ímã ligado: os tokens se prendem à grade.' : 'Ímã desligado: os tokens ficam onde você soltar.'); montarFerramentas(); };
  if (ferramenta !== 'selecao' && !selMulti.size) caixaSel = null;
  montarOpcoes();
}
// no celular, painéis que somem sozinhos depois de escolher a ação, para liberar o mapa
const ehCelular = () => window.innerWidth <= 900;
let opcRecolhida = false, tokInfoRecolhido = false, tiExpandido = false;
// ao escolher um ataque/efeito/magia o cartão some (PC e celular); volta ao tocar de novo no token
function recolherTokInfo() { tokInfoRecolhido = true; const b = $('#tokInfo'); if (b) b.classList.add('oculto'); }
function montarOpcoes() {
  const o = $('#opcFerr'); let h = ''; o.classList.toggle('recolhida', opcRecolhida && ehCelular());
  if (ferramenta === 'nevoa' && ehMestre()) {
    h = `<label style="margin:0"><input type="checkbox" id="oNevAt" ${S.nevoa.ativa ? 'checked' : ''} style="width:auto"> Névoa ligada</label>
      <select id="oNevModo"><option value="1" ${opc.nevoaOn ? 'selected' : ''}>Revelar</option><option value="0" ${!opc.nevoaOn ? 'selected' : ''}>Esconder</option></select>
      <select id="oNevTam"><option value="1">Pincel 1</option><option value="3">Pincel 3</option><option value="5">Pincel 5</option>${MAS ? '<option value="sala">Sala inteira</option>' : ''}</select>
      <label style="margin:0"><input type="checkbox" id="oNevAuto" ${S.nevoa.auto !== false ? 'checked' : ''} style="width:auto"> Revelar ao entrar na sala</label><button class="btn peq" id="oRevTudo">Revelar tudo</button><button class="btn peq" id="oCobTudo">Cobrir tudo</button><button class="btn peq ${verComoJogador ? 't' : ''}" id="oVerJog">Ver como jogador</button>`;
  } else if (ferramenta === 'area') {
    h = `<select id="oAreaT"><option value="circulo">Esfera (raio)</option><option value="cone">Cone</option><option value="linha">Linha</option><option value="cubo">Cubo</option></select>
      <input type="number" id="oAreaP" min="5" step="5" value="${opc.areaPes}"> <span class="mut">pés</span>
      <input type="color" id="oAreaC" value="${opc.areaCor}" style="width:42px;padding:2px;height:34px">
      <button class="btn peq" id="oAreaL">${ehMestre() ? 'Limpar áreas' : 'Apagar as minhas'}</button>`;
  } else if (ferramenta === 'vivo' && ehMestre()) {
    h = `<div class="pilulas vivo-k">${Object.keys(Vivo.NOMES).map((k) => `<button data-vk="${k}" class="${opc.vivoK === k ? 'on' : ''}" style="--c:${Vivo.COR[k]}"><i></i>${Vivo.NOMES[k]}</button>`).join('')}</div>
      <select id="oVivoTam">${[[1, 'Pincel fino'], [2, 'Pincel médio'], [4, 'Pincel grosso'], [8, 'Pincel enorme']].map(([v, n]) => `<option value="${v}" ${opc.vivoTam === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <button class="btn peq" id="oVivoL">Limpar animações</button><span class="mut">Pinte sobre o rio, a lava ou a fogueira do mapa.</span>`;
  } else if (ferramenta === 'selecao') {
    h = `<span class="mut">Arraste para desenhar uma caixa, ou toque nos tokens para incluir ou tirar. Depois arraste um deles para mover todos.</span>
      <button class="btn peq" id="oSelTodos">Selecionar ${ehMestre() ? 'todos' : 'os meus'}</button><button class="btn peq" id="oSelLimpa">Limpar seleção</button>`;
  } else if (ferramenta === 'regua') h = '<span class="mut">Arraste para medir. Toque duas vezes em qualquer ferramenta para marcar um ponto para todos.</span>';
  o.innerHTML = h; o.classList.toggle('oculto', !h);
  if (ferramenta === 'nevoa' && ehMestre()) {
    $('#oNevTam').value = String(opc.nevoaTam);
    $('#oNevAt').onchange = (e) => { fazer({ k: 'nevoaAtiva', v: e.target.checked }); };
    $('#oNevModo').onchange = (e) => (opc.nevoaOn = e.target.value === '1');
    $('#oNevTam').onchange = (e) => (opc.nevoaTam = e.target.value === 'sala' ? 'sala' : +e.target.value);
    $('#oNevAuto').onchange = (e) => fazer({ k: 'nevoaAuto', v: e.target.checked });
    $('#oRevTudo').onclick = () => fazer({ k: 'nevoaTudo', on: true });
    $('#oCobTudo').onclick = () => fazer({ k: 'nevoaTudo', on: false });
    $('#oVerJog').onclick = () => { alternarVisaoJogador(); toast(verComoJogador ? 'Vendo o mapa como os jogadores veem.' : 'De volta à visão do mestre.'); };
  }
  if (ferramenta === 'vivo' && ehMestre()) {
    $$('[data-vk]', o).forEach((b) => (b.onclick = () => { opc.vivoK = b.dataset.vk; $$('[data-vk]', o).forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#oVivoTam').onchange = (e) => (opc.vivoTam = +e.target.value);
    $('#oVivoL').onclick = () => confirmar('Remover todas as animações pintadas neste mapa?', () => fazer({ k: 'vivoLimpar' }), 'Limpar');
  }
  if (ferramenta === 'selecao') {
    $('#oSelTodos').onclick = () => { S.tokens.forEach((t) => { if (podeArrastar(t) && tokenVisivel(t)) selMulti.add(t.id); }); toast(`${selMulti.size} ${selMulti.size === 1 ? 'token selecionado' : 'tokens selecionados'}.`); pedirDesenho(); };
    $('#oSelLimpa').onclick = () => limparSelecao();
  }
  if (ferramenta === 'area') {
    $('#oAreaT').value = opc.areaTipo; $('#oAreaT').onchange = (e) => (opc.areaTipo = e.target.value);
    $('#oAreaP').onchange = (e) => (opc.areaPes = Math.max(5, +e.target.value || 5)); $('#oAreaC').oninput = (e) => (opc.areaCor = e.target.value);
    $('#oAreaL').onclick = () => { if (ehMestre()) fazer({ k: 'areasLimpar' }); else S.areas.filter((a) => a.dono === eu.id).forEach((a) => fazer({ k: 'areaDel', id: a.id })); };
  }
}
/* ===================== ataques e efeitos entre tokens ===================== */
const FX_LISTA = [['corte', 'Corte'], ['estocada', 'Estocada'], ['impacto', 'Impacto'], ['flecha', 'Flecha'], ['raio', 'Raio'], ['fogo', 'Fogo'], ['gelo', 'Gelo'], ['acido', 'Ácido'], ['sombra', 'Sombra'], ['luz', 'Luz'], ['cura', 'Cura']];
const ICO_FX = { corte: 'M4 20 20 4M14 4h6v6', estocada: 'M3 21 17 7M15 3l6 6-3 1-4-4z', impacto: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6', flecha: 'M3 21 19 5M14 5h5v5M3 21l1-4M3 21l4-1', raio: 'M13 2 4 14h7l-1 8 9-12h-7z', fogo: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z', gelo: 'M12 2v20M2 12h20M5 5l14 14M19 5 5 19', acido: 'M12 3c3 4 6 8 6 11a6 6 0 0 1-12 0c0-3 3-7 6-11z', sombra: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z', luz: 'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', cura: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11zM12 9v6M9 12h6', arcano: 'M12 2l2.5 6.5L21 9l-5 4.5L17.5 21 12 17l-5.5 4L8 13.5 3 9l6.5-.5z' };
const svgFx = (k) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO_FX[k]}"/></svg>`;
function fxDeAtaque(nome, dano) {
  const d = (dano || '').toLowerCase(), n = (nome || '').toLowerCase();
  if (d.includes('fogo')) return 'fogo'; if (d.includes('frio')) return 'gelo'; if (d.includes('elétr')) return 'raio'; if (d.includes('áci') || d.includes('veneno')) return 'acido';
  if (d.includes('necr') || d.includes('psíq')) return 'sombra'; if (d.includes('radi')) return 'luz';
  if (/arco|besta|dardo|azagaia|funda|arremess|espinho|ferrão/.test(n)) return 'flecha';
  if (d.includes('cortante')) return 'corte'; if (d.includes('perfurante')) return 'estocada'; return 'impacto';
}
let alvoModo = null, miraPos = null; // {de, fx, rotulo, aoAcertar}
function pedirAlvo(t, fx, rotulo, aoAcertar) { recolherTokInfo(); alvoModo = { de: t.id, fx, rotulo, aoAcertar }; if (cv) cv.style.cursor = 'crosshair'; toast(`${rotulo}: toque no alvo`); pedirDesenho(); }
function cancelarAlvo() { alvoModo = null; miraPos = null; if (cv) cv.style.cursor = ''; pedirDesenho(); }
function centroTok(t) { const tam = t.tam || 1; return [(t.x + tam / 2) * CS, (t.y + tam / 2) * CS]; }
function tocarFx(deId, paraId, fx) {
  const a = S.tokens.find((x) => x.id === deId), b = S.tokens.find((x) => x.id === paraId); if (!a || !b) return;
  if (!ehMestre() && !tokenVisivel(b) && !tokenVisivel(a)) return;
  const [ax, ay] = centroTok(a), [bx, by] = centroTok(b); Efeitos.ataque(fx, ax, ay, bx, by, b.tam || 1); Som.fx(fx);
  setTimeout(() => { if (fx !== 'cura') Efeitos.registrar({ tipo: 'tremor', id: b.id, dur: 420, cor: (Efeitos.PAL_FX[fx] || ['#fff', '#FF4D6D'])[1] }); Som.fx(fx, 'acerto'); pedirDesenho(); }, Efeitos.fxImpactoEm(fx));
  pedirDesenho();
}
function dispararFx(deId, paraId, fx) { tocarFx(deId, paraId, fx); rede.enviar({ t: 'eph', e: { tipo: 'fx', fx, a: deId, b: paraId }, de: eu.id }); }
let tiPos = ls.get('runa_tipos', null);
function posicionarTokInfo(box) {
  if (!tiPos) { box.style.left = box.style.top = ''; box.style.right = box.style.bottom = ''; return; }
  const P = $('#palco').getBoundingClientRect(); const x = clamp(tiPos[0], 0, Math.max(0, P.width - box.offsetWidth)), y = clamp(tiPos[1], 0, Math.max(0, P.height - 60));
  box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto';
}
function arrastavel(box) {
  if (ehCelular()) {
    const alca = $('.ti-alca', box); if (!alca) return; let y0 = null;
    alca.onpointerdown = (e) => { y0 = e.clientY; alca.setPointerCapture(e.pointerId); };
    alca.onpointerup = (e) => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null;
      if (dy < -25) tiExpandido = true; else if (dy > 25) { if (!tiExpandido) return selecionarToken(null); tiExpandido = false; } else tiExpandido = !tiExpandido;
      mostrarTokInfo(); };
    return;
  }
  const alvo = $$('.ti-alca, .ti-cab', box);
  alvo.forEach((el) => (el.onpointerdown = (e) => {
    if (e.target.closest('button')) return; e.preventDefault(); const P = $('#palco').getBoundingClientRect(); const r = box.getBoundingClientRect(); const ox = e.clientX - r.left, oy = e.clientY - r.top;
    box.classList.add('arrastando'); el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => { tiPos = [ev.clientX - P.left - ox, ev.clientY - P.top - oy]; posicionarTokInfo(box); };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; box.classList.remove('arrastando'); ls.set('runa_tipos', tiPos); };
  }));
  const alca = $('.ti-alca', box); if (alca) alca.ondblclick = () => { tiPos = null; ls.set('runa_tipos', null); posicionarTokInfo(box); };
}
function selecionarToken(id) { tokInfoRecolhido = false; if (id !== tokSel) tiExpandido = false; tokSel = id; mostrarTokInfo(); marcarBarraTok(); pedirDesenho(); }
function montarBarraTok() {
  const el = $('#barraTok'); if (!el || !S) return; const lista = S.mapa.tipo === 'vazio' ? [] : S.tokens.filter((t) => ehMestre() || t.dono === eu.id || (tokenVisivel(t) && (t.pj || revelado(Math.floor(t.x), Math.floor(t.y)))));
  const chave = lista.map((t) => t.id + (t.img || '') + (t.pv > 0) + t.nome).join('|') + ehMestre(); if (el.dataset.k === chave) return marcarBarraTok(); el.dataset.k = chave;
  if (!lista.length && !ehMestre()) { el.classList.add('oculto'); return; } el.classList.remove('oculto');
  el.innerHTML = lista.map((t) => `<button class="bt-tok ${t.pj ? 'pj' : 'cr'} ${t.pvMax > 0 && t.pv <= 0 ? 'caido' : ''}" data-bt="${t.id}" title="${esc(t.nome)}"><img src="${esc(retratoDe(t))}" alt=""><span>${esc((t.nome || '').slice(0, 12))}</span></button>`).join('') + (ehMestre() ? `<button class="bt-tok mais" id="btNovaCr" title="Adicionar criatura"><i>+</i><span>Criatura</span></button>` : '');
  $$('[data-bt]', el).forEach((b) => (b.onclick = () => { const t = S.tokens.find((x) => x.id === b.dataset.bt); if (!t) return; selecionarToken(t.id); const [x, y] = centroTok(t); cam.x = x - W / 2 / cam.z; cam.y = y - H / 2 / cam.z; pedirDesenho(); }));
  if ($('#btNovaCr')) $('#btNovaCr').onclick = () => editarCriatura();
  marcarBarraTok();
}
function marcarBarraTok() { $$('#barraTok [data-bt]').forEach((b) => b.classList.toggle('on', b.dataset.bt === tokSel)); }
function mostrarTokInfo() {
  const box = $('#tokInfo'); const t = S && S.tokens.find((x) => x.id === tokSel);
  if (!t) { box.classList.add('oculto'); return; }
  if (tokInfoRecolhido) { box.classList.add('oculto'); return; }
  const verPV = t.pvMax > 0 && (ehMestre() || t.dono === eu.id || t.pj);
  const f = t.pvMax ? clamp(t.pv / t.pvMax, 0, 1) : 0; const b = t.ref && BESTIARIO.find((x) => x.i === t.ref);
  let h = `<div class="ti-alca" title="Arraste para mover"><i></i></div><div class="ti-cab"><img src="${esc(retratoDe(t))}" alt="" style="border-color:${esc(t.cor || corDe(t))}"><div><h4>${esc(t.nome)}</h4><small>${t.pj ? esc(t.classe || 'Personagem') : esc([b ? b.tn : '', t.tipo || 'criatura', b ? 'ND ' + b.nd : ''].filter(Boolean).join(' · '))}</small></div><button class="btn peq" id="tiX">✕</button></div>`;
  if (verPV) h += `<div class="pv"><div class="barra"><i style="width:${f * 100}%;background:${f > 0.5 ? 'var(--ok)' : f > 0.25 ? 'var(--ouro)' : 'var(--perigo)'}"></i></div><b>${t.pv}/${t.pvMax} PV</b></div>`;
  if (t.ca && (ehMestre() || t.pj)) h += `<div class="mut">CA ${t.ca}${t.oculto ? ' · oculta dos jogadores' : ''}</div>`;
  if (ehMestre() && t.nota) h += `<p class="ti-nota">${esc(t.nota)}</p>`;
  if (t.conds && t.conds.length) h += `<div class="chips">${t.conds.map((c) => `<span class="chip c">${esc(c)}</span>`).join('')}</div>`;
  const podeEditarPV = ehMestre() || t.dono === eu.id;
  if (podeEditarPV && t.pvMax) h += `<div class="linha2 ti-rap"><button class="btn peq x" data-pv="-5">−5</button><button class="btn peq x" data-pv="-1">−1</button><button class="btn peq" data-pv="1">+1</button><button class="btn peq" data-pv="5">+5</button></div>`;
  const ats = t.at || (b ? b.at : []);
  if (ehMestre() && ats.length) h += `<div class="ataques ti-rap">${ats.map((a, i) => `<button class="atq" data-at="${i}"><b>${esc(a[0])}</b><span>${sinal(a[1])} · ${esc(a[2])}</span></button>`).join('')}</div>`;
  const fT = fichaDoToken(t); const armas = fT && podeMover(t) ? (fT.sacola || []).filter((x) => x.c === 'arma' && x.dano) : [];
  if (armas.length) h += `<div class="fxs-t">Armas</div><div class="ataques ti-rap">${armas.map((it) => { const a = ataqueArma(fT, it); return `<button class="atq" data-arma="${it.id}"><b>${esc(it.n)}${(it.qtd || 1) > 1 ? ' ×' + it.qtd : ''}</b><span>${sinal(a.atq)} · ${esc(a.dano)} ${esc(it.td || '')}</span></button>`; }).join('')}</div>`;
  if (fT && podeMover(t) && (fT.magias || []).length) h += `<div class="fxs-t">Magias</div><div class="mg-fic-l ti">${(fT.magias || []).map(magiaPor).filter(Boolean).sort((a, b) => a.l - b.l).map((m) => `<button class="mgb" data-tmg="${m.i}" style="--esc:${COR_DANO[m.dt] || (m.cura ? '#3FD8A8' : '#C9D6DF')}">${svgFx(fxMagia(m))}<span>${esc(m.n)}</span><small>${m.l ? m.l + 'º' : 'T'}</small></button>`).join('')}</div>`;
  if (podeMover(t)) h += `<div class="fxs-t">Atacar ou lançar efeito</div><div class="fxs">${FX_LISTA.map(([k, n]) => `<button class="fxb fx-${k}" data-fx="${k}" title="${n}">${svgFx(k)}<span>${n}</span></button>`).join('')}</div>`;
  if (podeArrastar(t)) h += `<div class="ti-tam"><span class="mut">Tamanho</span><button class="btn peq" id="tiTamM" aria-label="Diminuir token">−</button><b>${nomeTam(t.tam || 1)}</b><button class="btn peq" id="tiTamP" aria-label="Aumentar token">+</button></div>`;
  if (ehMestre() && (t.pj || t.fichaId)) h += `<button class="btn peq ti-trava ${t.trava ? 'on' : ''}" id="tiTrava">${t.trava ? 'Destravar este token' : 'Travar este token'}</button>`;
  if (t.fichaId) h += `<button class="btn peq" id="tiFicha">Abrir ficha</button>`;
  else if (ehMestre()) h += `<div class="linha2"><button class="btn peq" id="tiEd">Editar</button><button class="btn peq x" id="tiDel">Remover</button></div>`;
  if (ehCelular()) h += `<button class="ti-mais" id="tiMais">${tiExpandido ? 'Menos ▾' : 'Mais ações ▴'}</button>`;
  box.innerHTML = h; box.classList.toggle('compacto', ehCelular() && !tiExpandido); box.classList.remove('oculto'); posicionarTokInfo(box); arrastavel(box);
  if ($('#tiMais')) $('#tiMais').onclick = () => { tiExpandido = !tiExpandido; mostrarTokInfo(); };
  $('#tiX').onclick = () => selecionarToken(null);
  if ($('#tiTrava')) $('#tiTrava').onclick = () => { const v = !t.trava; fazer({ k: 'tokSet', t: { id: t.id, trava: v } }); toast(v ? `${t.nome || 'Token'} travado: o jogador não consegue movê-lo.` : `${t.nome || 'Token'} destravado.`); mostrarTokInfo(); };
  if ($('#tiTamM')) { const passo = (d) => { const v = t.tam || 1; const ls_ = TAM_TOK.map((x) => x[0]); const n = d > 0 ? ls_.find((x) => x > v + 0.01) : [...ls_].reverse().find((x) => x < v - 0.01); if (n === undefined) return toast(d > 0 ? 'Esse já é o maior tamanho dos botões. Use o puxador no canto do token para ir além.' : 'Esse já é o menor tamanho.'); mudarTam(t, n); };
    $('#tiTamM').onclick = () => passo(-1); $('#tiTamP').onclick = () => passo(1); }
  $$('[data-pv]', box).forEach((bt) => (bt.onclick = () => ajustarPV(t, +bt.dataset.pv)));
  $$('[data-at]', box).forEach((bt) => (bt.onclick = () => { const a = ats[+bt.dataset.at]; pedirAlvo(t, fxDeAtaque(a[0], a[2]), a[0], (alvo) => { Som.criatura(t.tipo || 'humanoide', 'ataca'); rede.enviar({ t: 'eph', e: { tipo: 'som', t: t.tipo || 'humanoide', a: 'ataca' }, de: eu.id }); const d = (String(a[2]).match(/\d+\s*d\s*\d+(?:\s*[+-]\s*\d+)?/gi) || []).map((x) => x.replace(/\s/g, '').toLowerCase()).join('+'); resolverAtaque(`${t.nome} · ${a[0]}`, alvo, a[1], d); }); }));
  $$('[data-arma]', box).forEach((bt) => (bt.onclick = () => { const fA = fichaDoToken(t); const it = fA && (fA.sacola || []).find((x) => x.id === bt.dataset.arma); if (it) atacarComArma(t, fA, it); }));
  $$('[data-fx]', box).forEach((bt) => (bt.onclick = () => pedirAlvo(t, bt.dataset.fx, bt.title)));
  $$('[data-tmg]', box).forEach((bt) => (bt.onclick = () => { const m = magiaPor(bt.dataset.tmg); recolherTokInfo(); lancarMagia(m, m.l, t); }));
  if ($('#tiFicha')) $('#tiFicha').onclick = () => { abrirAba('fichas'); fichaAberta = t.fichaId; renderAba(); };
  if ($('#tiEd')) $('#tiEd').onclick = () => editarCriatura(t);
  if ($('#tiDel')) $('#tiDel').onclick = () => { fazer({ k: 'tokDel', id: t.id }); selecionarToken(null); };
}
function ajustarPV(t, d) {
  if (t.fichaId) { const f = { ...S.fichas[t.fichaId] }; f.pv = clamp((+f.pv || 0) + d, 0, +f.pvMax || 999); fazer({ k: 'ficha', f }); }
  else fazer({ k: 'tokSet', t: { id: t.id, pv: clamp((+t.pv || 0) + d, 0, +t.pvMax || 999) } });
}
/* ===================== dano automático ===================== */
function autoDanoLigado() { return !S || !S.regras || S.regras.autoDano !== false; }
function pbDe(f) { return 2 + Math.floor((Math.max(1, +f.nivel || 1) - 1) / 4); }
function caDe(t) { const f = t.fichaId && S.fichas[t.fichaId]; return +(f ? f.ca : t.ca) || 10; }
function dobrarDados(e) { return e.replace(/(\d+)d(\d+)/g, (_, n, f) => `${2 * +n}d${f}`); }
// muda os PV e devolve a mudança real (negativa = dano)
function mudarPV(alvo, d) {
  const t = S.tokens.find((x) => x.id === alvo.id); if (!t || !d) return 0;
  const f = t.fichaId && S.fichas[t.fichaId]; const atual = f ? +f.pv || 0 : +t.pv || 0; const max = f ? +f.pvMax || 999 : +t.pvMax || 999;
  const novo = clamp(atual + d, 0, max); if (novo === atual) return 0;
  if (f && (ehMestre() || f.dono === eu.id)) fazer({ k: 'ficha', f: { ...f, pv: novo } }); else fazer({ k: 'pv', id: t.id, pv: novo });
  return novo - atual;
}
let cartaoT;
function cartaoResultado(titulo, linhas, desfazer) {
  let el = $('#resultado'); if (!el) { $('#palco').insertAdjacentHTML('beforeend', '<div id="resultado" class="oculto" role="status"></div>'); el = $('#resultado'); }
  el.innerHTML = `<div class="rs-t">${esc(titulo)}</div>${linhas.map((l) => `<div class="rs-l ${l.cls || ''}"><span>${esc(l.n)}</span><b>${esc(l.v)}</b></div>`).join('')}<div class="rs-b">${desfazer ? '<button class="btn peq" id="rsDesf">Desfazer</button>' : ''}<button class="btn peq" id="rsOk">OK</button></div>`;
  el.classList.remove('oculto'); clearTimeout(cartaoT); cartaoT = setTimeout(() => el.classList.add('oculto'), 9000);
  if (desfazer) $('#rsDesf').onclick = () => { desfazer(); el.classList.add('oculto'); toast('Desfeito.'); };
  $('#rsOk').onclick = () => el.classList.add('oculto');
}
// ataque contra a CA do alvo; com o dano automático, desconta os PV
function resolverAtaque(rot, alvo, atq, danoExpr) {
  const auto = autoDanoLigado();
  const r = rolar(`1d20${sinal(atq)}`, { rotulo: `${rot} → ${alvo.nome} (ataque)`, silencioso: auto }); if (!r) return;
  if (!auto) { if (danoExpr) setTimeout(() => rolar(danoExpr, { rotulo: `${rot} (dano)`, semAnim: true }), 250); return; }
  const ca = caDe(alvo); const crit = r.nat === 20; const acertou = crit || (r.nat !== 1 && r.total >= ca); const verCA = ehMestre() || alvo.pj;
  if (!acertou) { setTimeout(() => cartaoResultado(rot, [{ n: alvo.nome, v: r.nat === 1 ? 'Errou (1 natural)' : `Errou: ${r.total}${verCA ? ' contra CA ' + ca : ''}`, cls: 'erro' }]), 300); return; }
  if (!danoExpr) { setTimeout(() => cartaoResultado(rot, [{ n: alvo.nome, v: `Acertou: ${r.total}`, cls: 'dano' }]), 300); return; }
  setTimeout(() => {
    const d = rolar(crit ? dobrarDados(danoExpr) : danoExpr, { rotulo: `${rot} → ${alvo.nome} (dano${crit ? ' crítico' : ''})`, semAnim: true, silencioso: true }); if (!d) return;
    const real = mudarPV(alvo, -Math.max(0, d.total));
    cartaoResultado(crit ? `${rot} · crítico!` : rot, [{ n: alvo.nome, v: `Acertou (${r.total}) · −${Math.max(0, d.total)} PV`, cls: 'dano' }], real ? () => mudarPV(alvo, -real) : null);
  }, 250);
}
const IDX_ATR = { for: 0, des: 1, con: 2, int: 3, sab: 4, car: 5 };
function modTR(t, a) {
  const f = t.fichaId && S.fichas[t.fichaId]; if (f) return modA(f, a) + (f.salv && f.salv[a] ? pbDe(f) : 0);
  const b = t.ref && BESTIARIO.find((x) => x.i === t.ref); if (!b || !b.atr) return 0; if (a === 'fe') a = 'sab'; if (a === 'arc') a = 'int'; if (a === 'men') return mod(Math.floor((b.atr[3] + b.atr[4]) / 2)); return mod(b.atr[IDX_ATR[a]]);
}
// teste de resistência: rola para cada alvo e aplica dano cheio, metade ou nenhum
function resolverTR(rot, alvos, m, cd, danoExpr) {
  const atr = m.cd[0]; const metade = m.cd[1] === 'metade';
  if (!autoDanoLigado()) { toast(`${alvos.length === 1 ? alvos[0].nome + ': teste' : 'Teste'} de ${NOME_ATR[atr]} CD ${cd}${danoExpr ? (metade ? ' · metade do dano se passar' : ' · sem dano se passar') : ''}`); if (danoExpr) setTimeout(() => rolar(danoExpr, { rotulo: `${rot} · dano`, semAnim: true }), 260); else Som.magia(); return; }
  if (!alvos.length) { toast('Ninguém ficou dentro da área.'); return; }
  const d = danoExpr ? rolar(danoExpr, { rotulo: `${rot} · dano`, semAnim: true, silencioso: true }) : null; const total = d ? Math.max(0, d.total) : 0; if (!d) Som.magia();
  const linhas = [], mud = [];
  alvos.forEach((a) => {
    const r = rolar(`1d20${sinal(modTR(a, atr))}`, { rotulo: `${a.nome} · TR de ${NOME_ATR[atr]} (CD ${cd})`, semAnim: true, silencioso: true });
    const passou = !!r && r.total >= cd; const dano = !total ? 0 : passou ? (metade ? Math.floor(total / 2) : 0) : total;
    const real = dano ? mudarPV(a, -dano) : 0; if (real) mud.push([a, real]);
    linhas.push({ n: a.nome, v: `${passou ? 'Passou' : 'Falhou'} (${r ? r.total : '?'})${total ? ` · −${dano} PV` : ''}`, cls: passou ? 'erro' : 'dano' });
  });
  cartaoResultado(`${rot} · ${NOME_ATR[atr]} CD ${cd}${total ? ` · ${total} de dano` : ''}`, linhas, mud.length ? () => mud.forEach(([a, r]) => mudarPV(a, -r)) : null);
}
function curarAlvo(rot, alvo, expr) {
  const r = rolar(expr, { rotulo: `${rot} · cura`, silencioso: autoDanoLigado() }); if (!r || !autoDanoLigado()) return;
  const real = mudarPV(alvo, Math.max(0, r.total));
  cartaoResultado(rot, [{ n: alvo.nome, v: `+${real} PV`, cls: 'cura' }], real ? () => mudarPV(alvo, -real) : null);
}
function tokensNaArea(a, semId) {
  const R = (a.pes / 5) * CS;
  return S.tokens.filter((t) => {
    if (t.id === semId && (a.tipo === 'cone' || a.tipo === 'linha')) return false; if (!ehMestre() && !tokenVisivel(t)) return false;
    const [cx, cy] = centroTok(t); const r0 = (t.tam || 1) * CS * 0.35; const dx = cx - a.x, dy = cy - a.y;
    if (a.tipo === 'circulo') return Math.hypot(dx, dy) <= R + r0;
    if (a.tipo === 'cubo') return Math.abs(dx) <= R / 2 + r0 && Math.abs(dy) <= R / 2 + r0;
    const ang = Math.atan2(a.dy, a.dx); const c = Math.cos(ang), s_ = Math.sin(ang); const ao = dx * c + dy * s_, lat = -dx * s_ + dy * c;
    if (a.tipo === 'linha') return ao >= -r0 && ao <= R + r0 && Math.abs(lat) <= CS / 2 + r0;
    if (a.tipo === 'cone') return ao > 0 && ao <= R + r0 && Math.abs(lat) <= ao * 0.5 + r0;
    return false;
  });
}
/* ===================== sacola ===================== */
function ataqueArma(f, it) {
  const fo = modA(f, 'for'), de = modA(f, 'des'); const p = it.p || [];
  const m_ = p.includes('distancia') ? de : p.includes('acuidade') ? Math.max(fo, de) : fo; const b = +it.bonus || 0;
  return { atq: pbDe(f) + m_ + b, dano: `${it.dano}${m_ + b ? sinal(m_ + b) : ''}` };
}
function gastarItem(fid, iid, n = 1) {
  const a = S.fichas[fid]; if (!a) return; const sac = (a.sacola || []).map((x) => ({ ...x })); const i = sac.findIndex((x) => x.id === iid); if (i < 0) return;
  if ((sac[i].qtd || 1) > n) sac[i].qtd = (sac[i].qtd || 1) - n; else sac.splice(i, 1);
  fazer({ k: 'ficha', f: { ...a, sacola: sac } });
}
function atacarComArma(t, f, it) {
  if (window.innerWidth <= 900) $('#painel').classList.add('fechado');
  pedirAlvo(t, fxDeAtaque(it.n, `${it.dano} ${it.td || ''}`), it.n, (alvo) => { const a = ataqueArma(f, it); resolverAtaque(`${t.nome} · ${it.n}`, alvo, a.atq, a.dano); if (it.gasta) gastarItem(f.id, it.id); });
}
function addItem(fid, base, qtd = 1) {
  const a = S.fichas[fid]; if (!a) return; const sac = (a.sacola || []).map((x) => ({ ...x }));
  const ig = base.k && sac.find((x) => x.k === base.k);
  if (ig) ig.qtd = (ig.qtd || 1) + qtd; else sac.push({ ...base, id: uid(), qtd });
  fazer({ k: 'ficha', f: { ...a, sacola: sac }, novoItem: base.n });
}
function darItem(fid, iid, para) {
  const a = S.fichas[fid], b = S.fichas[para]; if (!a || !b) return; const sa = (a.sacola || []).map((x) => ({ ...x })); const i = sa.findIndex((x) => x.id === iid); if (i < 0) return;
  const it = sa[i]; if ((it.qtd || 1) > 1) it.qtd -= 1; else sa.splice(i, 1);
  const sb = (b.sacola || []).map((x) => ({ ...x })); const ig = it.k && sb.find((x) => x.k === it.k);
  if (ig) ig.qtd = (ig.qtd || 1) + 1; else sb.push({ ...it, id: uid(), qtd: 1 });
  fazer({ k: 'darItem', de: fid, para, sa, sb, nome: it.n }); toast(`${it.n} foi para o inventário de ${b.nome}.`);
}
function usarItem(f, it) {
  const t = tokenDaFicha(f);
  if (it.cura) { if (!t) return toast('Coloque o personagem no mapa para usar o item.'); const r = rolar(it.cura, { rotulo: `${f.nome} · ${it.n}`, silencioso: true }); if (!r) return; tocarFxEm(t, 'cura'); const real = mudarPV(t, Math.max(0, r.total)); gastarItem(f.id, it.id); cartaoResultado(`${f.nome} · ${it.n}`, [{ n: f.nome, v: `+${real} PV`, cls: 'cura' }]); return; }
  gastarItem(f.id, it.id); toast(`${f.nome} usou ${it.n}.`);
}
function resumoItem(f, it) {
  if (it.c === 'arma' && it.dano) { const a = ataqueArma(f, it); return `Ataque ${sinal(a.atq)} · ${a.dano} ${it.td || ''}`; }
  if (it.cura) return `Recupera ${it.cura} PV`;
  return CAT_ITEM[it.c] ? CAT_ITEM[it.c].replace(/s$/, '').replace('Itens da história', 'Item da história') : '';
}
function sacolaHTML(f, pode) {
  const sac = f.sacola || []; const outras = Object.values(S.fichas).filter((x) => x.id !== f.id);
  return `<div class="sacola"><div class="sc-cab"><label>Inventário</label><span class="sc-po">Ouro <input type="number" min="0" data-c="po" value="${+f.po || 0}" ${pode ? '' : 'disabled'} aria-label="Peças de ouro"></span></div>
    ${sac.length ? sac.map((it) => `<details class="sc-it ${it.magico ? 'mag' : ''}" data-it="${it.id}"><summary><span class="sc-ic c-${esc(it.c || 'equip')}"></span><span class="sc-n"><b>${esc(it.n)}${(it.qtd || 1) > 1 ? ` <em>×${it.qtd}</em>` : ''}</b><small>${esc(resumoItem(f, it))}</small></span></summary>
      ${it.d ? `<p>${esc(it.d)}</p>` : ''}${pode ? `<div class="sc-a">${it.c === 'arma' && it.dano ? '<button class="btn peq t" data-sa="atk">Atacar</button>' : ''}${it.c === 'consumivel' ? `<button class="btn peq t" data-sa="usar">${it.cura ? 'Beber' : 'Usar'}</button>` : ''}${outras.length ? `<select data-sa="dar" aria-label="Dar a"><option value="">Dar a…</option>${outras.map((o) => `<option value="${o.id}">${esc(o.nome)}</option>`).join('')}</select>` : ''}<button class="btn peq" data-sa="editar">Editar</button><button class="btn peq x" data-sa="tirar">${(it.qtd || 1) > 1 ? 'Tirar 1' : 'Tirar'}</button></div>` : ''}</details>`).join('') : '<p class="mut">Inventário vazio.</p>'}
    ${pode ? '<button class="btn peq" id="fItem">+ Adicionar item</button>' : ''}</div>`;
}
function ligarSacola(c, f, recarregar) {
  if ($('#fItem', c)) $('#fItem', c).onclick = () => escolherItem(f.id, recarregar);
  $$('.sc-it', c).forEach((el) => {
    const it = () => (S.fichas[f.id].sacola || []).find((x) => x.id === el.dataset.it);
    const bt = (k) => $(`[data-sa=${k}]`, el);
    if (bt('atk')) bt('atk').onclick = () => { const t = tokenDaFicha(S.fichas[f.id]); if (!t) return toast('Coloque o personagem no mapa para atacar.'); atacarComArma(t, S.fichas[f.id], it()); };
    if (bt('usar')) bt('usar').onclick = () => { usarItem(S.fichas[f.id], it()); recarregar(); };
    if (bt('dar')) bt('dar').onchange = (e) => { if (e.target.value) { darItem(f.id, el.dataset.it, e.target.value); recarregar(); } };
    if (bt('tirar')) bt('tirar').onclick = () => { gastarItem(f.id, el.dataset.it); recarregar(); };
    if (bt('editar')) bt('editar').onclick = () => editarItem(f.id, el.dataset.it, recarregar);
  });
}
// editar um item que já está no inventário: nome, tipo, quantidade, dano, bônus, cura e descrição
function editarItem(fid, iid, recarregar) {
  const a = S.fichas[fid]; const it = a && (a.sacola || []).find((x) => x.id === iid); if (!it) return;
  modal(`<div class="cab"><h3>Editar item</h3><button class="btn peq" onclick="fecharModal()">✕</button></div>
    <div class="sec"><div><label>Nome</label><input id="eN" value="${esc(it.n)}"></div>
    <div class="grade2"><div><label>Tipo</label><select id="eC">${Object.entries(CAT_ITEM).map(([k, n]) => `<option value="${k}" ${it.c === k ? 'selected' : ''}>${n.replace(/s$/, '')}</option>`).join('')}</select></div><div><label>Quantidade</label><input id="eQ" type="number" min="1" max="999" value="${it.qtd || 1}"></div></div>
    <div class="grade3"><div><label>Dano</label><input id="eD" value="${esc(it.dano || '')}" placeholder="1d8"></div><div><label>Tipo de dano</label><input id="eT" value="${esc(it.td || '')}" placeholder="cortante"></div><div><label>Bônus mágico</label><input id="eB" type="number" min="-5" max="10" value="${+it.bonus || 0}"></div></div>
    <div class="grade2"><div><label>Cura</label><input id="eCu" value="${esc(it.cura || '')}" placeholder="2d4+2"></div><label class="ck-l"><input id="eM" type="checkbox" ${it.magico ? 'checked' : ''}> Item mágico</label></div>
    <div><label>Descrição</label><textarea id="eDe">${esc(it.d || '')}</textarea></div>
    <button class="btn p" id="eOk">Salvar item</button></div>`, (m) => {
    $('#eOk', m).onclick = () => {
      const n = $('#eN', m).value.trim(); if (!n) return toast('Dê um nome ao item.');
      const dano = $('#eD', m).value.trim().replace(/\s/g, '').toLowerCase(), cura = $('#eCu', m).value.trim().replace(/\s/g, '').toLowerCase(); const ok = (e) => !e || /^[0-9d+\-]+$/.test(e);
      if (!ok(dano) || !ok(cura)) return toast('Use dados no formato 1d8 ou 2d4+2.');
      const b = S.fichas[fid]; const sac = (b.sacola || []).map((x) => ({ ...x })); const i = sac.findIndex((x) => x.id === iid); if (i < 0) return fecharModal();
      const novo = { ...sac[i], n, c: $('#eC', m).value, qtd: clamp(+$('#eQ', m).value || 1, 1, 999), d: $('#eDe', m).value.trim(), magico: $('#eM', m).checked, bonus: clamp(+$('#eB', m).value || 0, -5, 10) };
      if (dano) { novo.dano = dano; novo.td = $('#eT', m).value.trim() || novo.td || 'concussão'; } else { delete novo.dano; delete novo.td; }
      if (cura) novo.cura = cura; else delete novo.cura; if (!novo.bonus) delete novo.bonus;
      delete novo.k; sac[i] = novo; // editado, deixa de se juntar ao item do catálogo
      fazer({ k: 'ficha', f: { ...b, sacola: sac } }); fecharModal(); recarregar(); toast(`${n} atualizado.`);
    };
  });
}
function escolherItem(fid, recarregar) {
  let cat = '', q = '';
  const cats = Object.entries(CAT_ITEM).filter(([k]) => k !== 'historia' || ehMestre());
  modal(`<div class="cab"><h3>Adicionar ao inventário</h3><button class="btn peq" onclick="fecharModal()">✕</button></div>
    <input id="iBusca" placeholder="Buscar item: espada, poção, corda…">
    <div class="pilulas" id="iCats"><button data-ic="" class="on">Todos</button>${cats.map(([k, n]) => `<button data-ic="${k}">${n}</button>`).join('')}${ehMestre() ? '<button data-ic="camp">Campanha</button>' : ''}</div>
    <div class="bl" id="iLista"></div>
    <details class="sc-novo"><summary>Criar um item novo</summary>
      <div class="sec"><div><label>Nome</label><input id="nN" placeholder="Ex.: Chave de ferro enferrujada"></div>
      <div class="grade2"><div><label>Tipo</label><select id="nC">${Object.entries(CAT_ITEM).map(([k, n]) => `<option value="${k}">${n.replace(/s$/, '')}</option>`).join('')}</select></div><div><label>Quantidade</label><input id="nQ" type="number" min="1" value="1"></div></div>
      <div class="grade3"><div><label>Dano</label><input id="nD" placeholder="1d8"></div><div><label>Tipo de dano</label><input id="nT" placeholder="cortante"></div><div><label>Cura</label><input id="nCu" placeholder="2d4+2"></div></div>
      <div><label>Descrição</label><textarea id="nDe" placeholder="O que o item faz"></textarea></div>
      <button class="btn p" id="nOk">Pôr no inventário</button></div></details>`, (m) => {
    const lista = () => {
      const qq = q.toLowerCase(); const itens = ITENS.filter((x) => (ehMestre() || !x.camp) && (!cat || (cat === 'camp' ? x.camp : x.c === cat)) && (!qq || x.n.toLowerCase().includes(qq)));
      $('#iLista', m).innerHTML = itens.map((x) => `<button class="it" data-ik="${x.k}" style="text-align:left"><span class="sc-ic c-${x.c}"></span><span class="tx"><b>${esc(x.n)}${x.camp ? ` <em class="chip">cap. ${x.camp}</em>` : ''}</b><small>${esc(x.dano ? `${x.dano} ${x.td}` : x.cura ? `cura ${x.cura}` : x.d)}</small></span><span class="chip">+</span></button>`).join('') || '<p class="mut">Nenhum item encontrado.</p>';
      $$('[data-ik]', m).forEach((b) => (b.onclick = () => { const x = ITENS.find((i) => i.k === b.dataset.ik); addItem(fid, x); toast(`${x.n} entrou no inventário.`); recarregar(); }));
    };
    $('#iBusca', m).oninput = (e) => { q = e.target.value; lista(); };
    $$('[data-ic]', m).forEach((b) => (b.onclick = () => { cat = b.dataset.ic; $$('[data-ic]', m).forEach((x) => x.classList.toggle('on', x === b)); lista(); }));
    $('#nOk', m).onclick = () => { const n = $('#nN', m).value.trim(); if (!n) return toast('Dê um nome ao item.'); const dano = $('#nD', m).value.trim().replace(/\s/g, '').toLowerCase(); const cura = $('#nCu', m).value.trim().replace(/\s/g, '').toLowerCase(); const ok = (e) => !e || /^[0-9d+\-]+$/.test(e);
      if (!ok(dano) || !ok(cura)) return toast('Use dados no formato 1d8 ou 2d4+2.');
      const it = { n, c: dano ? 'arma' : $('#nC', m).value, d: $('#nDe', m).value.trim() }; if (dano) { it.dano = dano; it.td = $('#nT', m).value.trim() || 'concussão'; } if (cura) { it.cura = cura; if (it.c !== 'arma') it.c = 'consumivel'; }
      addItem(fid, it, clamp(+$('#nQ', m).value || 1, 1, 99)); fecharModal(); recarregar(); };
    lista();
  });
}
/* ===================== campanhas: NPCs prontos e montagem de capítulo ===================== */
function baseCriatura(id) { const b = BESTIARIO.find((x) => x.i === id); if (!b) return null; return { nome: b.n, tipo: b.t, ref: b.i, pvMax: b.pv, ca: b.ca, ini: b.ini, tam: b.tam, cor: PAL_TIPO[b.t] ? PAL_TIPO[b.t][0] : '#17E9D5', img: null }; }
function baseNpc(cp, k) { const n = cp.npcs.find((x) => x.k === k); const b = n && baseCriatura(n.base); if (!b) return null; return { ...b, nome: n.n, nota: n.nota, npc: n.k, pvMax: n.pv || b.pvMax, tam: n.tam || b.tam }; }
function colocarNoMapa(base, u, v, oculto) {
  const m = S.mapa, tam = base.tam || 1; const x0 = clamp(Math.round(u * m.cols - tam / 2), 0, m.cols - tam), y0 = clamp(Math.round(v * m.rows - tam / 2), 0, m.rows - tam);
  const [x, y] = celulaLivre(x0, y0); fazer({ k: 'tokSet', t: { ...base, id: uid(), pv: base.pvMax, x, y, dono: null, oculto } });
}
function montarCapitulo(cpId, num) {
  const cp = CAMPANHAS.find((c) => c.id === cpId); const cap = cp && cp.caps.find((c) => c.n === +num); if (!cap) return;
  const p = MAPAS_PRONTOS.find((x) => x.id === cap.mapa);
  confirmar(`Montar o capítulo ${cap.n}, ${cap.titulo}? O mapa muda, as criaturas que estão na mesa saem e as do capítulo entram. Os inimigos ficam escondidos até você revelar. As fichas continuam.`, () => {
    S.tokens.filter((t) => !t.fichaId).forEach((t) => fazer({ k: 'tokDel', id: t.id }));
    fazer({ k: 'mapa', m: { tipo: 'imagem', pronto: cap.mapa, imgVer: (S.mapa.imgVer || 0) + 1, imgEscala: p.escala } });
    toast('Montando o capítulo…'); let tent = 0;
    const pronto_ = () => {
      if (!(imgMapa && imgMapa._pronto === cap.mapa && largMapa(imgMapa) > 0)) { if (++tent < 150) return setTimeout(pronto_, 100); return toast('O mapa demorou para carregar. Tente de novo.'); }
      prepararMapa(); const m = S.mapa;
      fazer({ k: 'clima', c: { noite: false, chuva: false, neblina: false, ...(cap.clima || {}) } });
      // personagens no ponto de partida
      S.tokens.filter((t) => t.fichaId).forEach((t) => { const [x, y] = celulaLivre(clamp(Math.round(cap.inicio[0] * m.cols), 0, m.cols - 1), clamp(Math.round(cap.inicio[1] * m.rows), 0, m.rows - 1)); fazer({ k: 'tokMove', id: t.id, x, y }); });
      // NPCs e criaturas
      cap.por.forEach((e) => {
        const base = e.npc ? baseNpc(cp, e.npc) : baseCriatura(e.base); if (!base) return;
        const lista = Array.isArray(e.em[0]) ? e.em : [e.em];
        lista.forEach(([u, v], i) => colocarNoMapa(lista.length > 1 ? { ...base, nome: `${base.nome} ${i + 1}` } : base, u, v, !e.visivel));
      });
      // névoa: cobre tudo e revela só o ponto de partida
      fazer({ k: 'nevoaAtiva', v: !!cap.nevoa });
      if (cap.nevoa) { fazer({ k: 'nevoaTudo', on: false }); if (cap.revelar) { const [u0, v0, u1, v1] = cap.revelar; const cells = []; for (let y = Math.floor(v0 * m.rows); y < Math.ceil(v1 * m.rows); y++) for (let x = Math.floor(u0 * m.cols); x < Math.ceil(u1 * m.cols); x++) cells.push(x + ',' + y); fazer({ k: 'nevoa', cells, on: true }); } }
      endireitarCam(); centralizar(); toast(`Capítulo ${cap.n} montado: ${cap.titulo}.`);
    };
    setTimeout(pronto_, 150);
  }, 'Montar capítulo');
}
const TIPOS = ['fera', 'humanoide', 'dragão', 'monstruosidade', 'corruptor', 'morto-vivo', 'elemental', 'gigante', 'enxame', 'constructo', 'planta', 'fada', 'celestial', 'aberração', 'gosma'];
function colocarCriaturas(base, q, oculto) {
  const [cx, cy] = mundo(W / 2, H / 2).map((v) => Math.floor(v / CS));
  for (let i = 0; i < q; i++) { const [x, y] = celulaLivre(cx, cy); fazer({ k: 'tokSet', t: { ...base, id: uid(), pv: base.pvMax, nome: q > 1 ? `${base.nome} ${i + 1}` : base.nome, x, y, dono: null, oculto } }); }
}
function editarCriatura(t) {
  const novo = !t;
  t = t || { id: uid(), nome: '', tipo: 'humanoide', pv: 10, pvMax: 10, ca: 12, ini: 0, tam: 1, oculto: false, img: null };
  let modo = novo ? 'b' : 'p', escolhido = null, imgNova = t.img || null;
  modal(`<div class="cab"><h3>${novo ? 'Adicionar criatura' : 'Editar criatura'}</h3><button class="btn peq" onclick="fecharModal()">✕</button></div>
    ${novo ? `<div class="pilulas"><button data-md="b" class="on">Bestiário do SRD</button>${CAMPANHAS.some((c) => (c.npcs || []).length) ? '<button data-md="c">Campanha</button>' : ''}<button data-md="p">Criatura personalizada</button></div>` : ''}
    ${novo ? `<div id="cC" class="oculto sec">${CAMPANHAS.filter((c) => (c.npcs || []).length).map((cp) => `<label>${esc(cp.nome)}</label><div class="bl npcs">${cp.npcs.map((n) => { const b = BESTIARIO.find((x) => x.i === n.base); return `<button class="it" data-npc="${cp.id}:${n.k}" style="text-align:left"><span class="tx"><b>${esc(n.n)} <em class="chip">cap. ${n.cap}</em></b><small>${esc(b ? b.n : '')} · ${esc(n.nota)}</small></span></button>`; }).join('')}</div>`).join('')}</div>` : ''}
    <div id="cB" class="${novo ? '' : 'oculto'} sec">
      <div class="linha2"><input id="bBusca" placeholder="Buscar: goblin, lobo, dragão…"><select id="bTipo" style="flex:none;width:150px"><option value="">Todos os tipos</option>${TIPOS.map((x) => `<option>${x}</option>`).join('')}</select></div>
      <div class="bl" id="bLista"></div><div id="bPrev"></div>
    </div>
    <div id="cP" class="${novo ? 'oculto' : ''} sec">
      <div class="ti-cab"><img id="cImgV" src="${esc(retratoDe(t))}" alt=""><div class="linha2"><button class="btn peq" id="cImg">Trocar imagem</button><button class="btn peq" id="cImgP">Usar emblema</button></div></div>
      <div><label>Nome</label><input id="cNome" value="${esc(t.nome)}" placeholder="Ex.: Guardião da cripta"></div>
      <div class="grade2"><div><label>Tipo</label><select id="cTipo">${TIPOS.map((x) => `<option ${x === t.tipo ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Tamanho</label><select id="cTam"><option value="1">Médio ou menor</option><option value="2">Grande (2×2)</option><option value="3">Enorme (3×3)</option><option value="4">Imenso (4×4)</option></select></div></div>
      <div class="grade3"><div><label>PV</label><input id="cPV" type="number" value="${t.pvMax || 0}"></div><div><label>CA</label><input id="cCA" type="number" value="${t.ca || 10}"></div><div><label>Bônus inic.</label><input id="cIni" type="number" value="${t.ini || 0}"></div></div>
      <div><label>Ataques</label><div id="cAtks" class="c-atks"></div><button class="btn peq" id="cAddAt" type="button">+ Ataque</button><p class="mut" style="margin:4px 0 0">Preencha nome, bônus e dano. Ex.: Garra · +4 · 1d6+2 cortante. O tipo de dano escolhe o efeito no mapa.</p></div>
    </div>
    <div class="grade2">${novo ? '<div><label>Quantidade</label><input id="cQtd" type="number" min="1" max="20" value="1"></div>' : '<div></div>'}<label class="ck-l"><input id="cOc" type="checkbox" ${t.oculto ? 'checked' : ''}> Oculta dos jogadores</label></div>
    <button class="btn p" id="cOk">${novo ? 'Colocar no mapa' : 'Salvar'}</button>`, (m) => {
    $('#cTam', m).value = String(t.tam || 1);
    // ataques: os da própria criatura, ou os do bestiário ao editar uma criatura de lá
    const bRef = t.ref && BESTIARIO.find((x) => x.i === t.ref); let atks = (t.at || (bRef ? bRef.at : []) || []).map((a) => [...a]);
    const lerAtks = () => { atks = $$('.c-atk', m).map((r) => [$('.ca-n', r).value.trim(), +$('.ca-b', r).value || 0, $('.ca-d', r).value.trim()]); };
    const desenharAtks = () => { $('#cAtks', m).innerHTML = atks.map((a, i) => `<div class="c-atk"><input class="ca-n" placeholder="Nome" aria-label="Nome do ataque" value="${esc(a[0])}"><input class="ca-b" type="number" placeholder="Bônus" aria-label="Bônus de acerto" value="${a[1]}"><input class="ca-d" placeholder="Dano" aria-label="Dano, por exemplo 1d6+2 cortante" value="${esc(a[2])}"><button class="btn peq x" data-rmat="${i}" type="button">✕</button></div>`).join('');
      $$('[data-rmat]', m).forEach((b_) => (b_.onclick = () => { lerAtks(); atks.splice(+b_.dataset.rmat, 1); desenharAtks(); })); };
    desenharAtks(); $('#cAddAt', m).onclick = () => { lerAtks(); atks.push(['', 0, '']); desenharAtks(); const ns = $$('.ca-n', m); ns[ns.length - 1].focus(); };
    const trocaModo = (md) => { modo = md; $$('[data-md]', m).forEach((b) => b.classList.toggle('on', b.dataset.md === md)); $('#cB', m).classList.toggle('oculto', md !== 'b'); $('#cP', m).classList.toggle('oculto', md !== 'p'); if ($('#cC', m)) $('#cC', m).classList.toggle('oculto', md !== 'c'); if ($('#cQtd', m)) $('#cQtd', m).closest('div').style.visibility = md === 'c' ? 'hidden' : ''; };
    let npcSel = null; $$('[data-npc]', m).forEach((bt) => (bt.onclick = () => { npcSel = bt.dataset.npc; $$('[data-npc]', m).forEach((x) => x.classList.toggle('on', x === bt)); }));
    $$('[data-md]', m).forEach((b) => (b.onclick = () => trocaModo(b.dataset.md)));
    const prev = () => { const v = $('#cImgV', m); v.src = imgNova || urlRetrato($('#cTipo', m).value, 'tipo'); };
    $('#cTipo', m).onchange = prev;
    $('#cImg', m).onclick = async () => { const u = await escolherImagemRetrato(); if (u) { imgNova = u; prev(); } };
    $('#cImgP', m).onclick = () => { imgNova = null; prev(); };
    const lista = () => {
      const q = $('#bBusca', m).value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); const tp = $('#bTipo', m).value;
      const sem = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const r = BESTIARIO.filter((b) => (!tp || b.t === tp) && (!q || sem(b.n).includes(q) || sem(b.en).includes(q))).slice(0, 60);
      $('#bLista', m).innerHTML = r.map((b) => `<button class="bi ${escolhido && escolhido.i === b.i ? 'on' : ''}" data-b="${b.i}"><img src="${esc(urlRetrato(b.t, 'tipo'))}" alt=""><span><b>${esc(b.n)}</b><small>${esc(b.t)} · ND ${b.nd} · ${b.pv} PV · CA ${b.ca}</small></span></button>`).join('') || '<p class="mut">Nada encontrado. Use a aba Criatura personalizada.</p>';
      $$('[data-b]', m).forEach((bt) => (bt.onclick = () => { escolhido = BESTIARIO.find((x) => x.i === bt.dataset.b); $$('[data-b]', m).forEach((x) => x.classList.toggle('on', x === bt)); mostrarPrev(); }));
    };
    const mostrarPrev = () => {
      const b = escolhido; if (!b) { $('#bPrev', m).innerHTML = ''; return; }
      $('#bPrev', m).innerHTML = `<div class="prev"><div class="ti-cab"><img src="${esc(urlRetrato(b.t, 'tipo'))}" alt=""><div><h4>${esc(b.n)}</h4><small>${esc(b.tn)} · ${esc(b.t)} · ND ${b.nd} (${b.xp} XP)${b.n !== b.en ? ' · ' + esc(b.en) : ''}</small></div></div>
        <div class="mini-atr">${['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'].map((n, i) => `<span><small>${n}</small><b>${b.atr[i]}</b><em>${sinal(mod(b.atr[i]))}</em></span>`).join('')}</div>
        <div class="mut">PV ${b.pv} (${esc(b.dv)}) · CA ${b.ca} · Iniciativa ${sinal(b.ini)}</div>
        ${b.at.length ? `<div class="ataques">${b.at.map((a) => `<div class="atq"><b>${esc(a[0])}</b><span>${sinal(a[1])} · ${esc(a[2])}</span></div>`).join('')}</div>` : ''}</div>`;
    };
    if (novo) { $('#bBusca', m).oninput = lista; $('#bTipo', m).onchange = lista; lista(); setTimeout(() => $('#bBusca', m).focus(), 50); }
    $('#cOk', m).onclick = () => {
      const q = novo ? clamp(+$('#cQtd', m).value || 1, 1, 20) : 1; const oc = $('#cOc', m).checked;
      if (novo && modo === 'c') { if (!npcSel) return toast('Escolha um personagem da lista.'); const [cid, k] = npcSel.split(':'); const base = baseNpc(CAMPANHAS.find((c) => c.id === cid), k); if (base) colocarCriaturas(base, 1, oc); fecharModal(); return; }
      if (novo && modo === 'b') { if (!escolhido) return toast('Escolha uma criatura da lista.'); const b = escolhido; colocarCriaturas({ nome: b.n, tipo: b.t, ref: b.i, pvMax: b.pv, ca: b.ca, ini: b.ini, tam: b.tam, cor: PAL_TIPO[b.t] ? PAL_TIPO[b.t][0] : '#17E9D5', img: null }, q, oc); fecharModal(); return; }
      const tipo = $('#cTipo', m).value;
      lerAtks(); atks = atks.map((a) => [a[0], a[1], a[2].replace(/(\d)\s*D\s*(\d)/g, '$1d$2')]); const semDano = atks.find((a) => a[0] && !/\d+\s*d\s*\d+/i.test(a[2]));
      if (semDano) { toast(`Preencha o dano de ${semDano[0]}, por exemplo 1d6+2 cortante.`); const r = $$('.c-atk', m).find((x) => $('.ca-n', x).value.trim() === semDano[0]); if (r) $('.ca-d', r).focus(); return; }
      const at = atks.filter((a) => a[0] && /\d+\s*d\s*\d+/i.test(a[2]));
      const base = { nome: $('#cNome', m).value.trim() || 'Criatura', tipo, pvMax: +$('#cPV', m).value || 0, ca: +$('#cCA', m).value || 10, ini: +$('#cIni', m).value || 0, tam: +$('#cTam', m).value, cor: PAL_TIPO[tipo] ? PAL_TIPO[tipo][0] : '#17E9D5', img: imgNova, at };
      if (novo) colocarCriaturas(base, q, oc); else fazer({ k: 'tokSet', t: { id: t.id, ...base, oculto: oc, pv: clamp((+t.pv || 0) + (base.pvMax - (+t.pvMax || 0)), 0, base.pvMax) } }); // PV atuais acompanham o novo máximo, mantendo o dano já sofrido
      fecharModal();
    };
  });
}
function atualizarVez() {
  const el = $('#vez'); if (!el) return; const i = S.ini;
  if (!i.ativa || !i.lista.length) { el.classList.add('oculto'); return; }
  const c = i.lista[i.vez]; const tk = c && S.tokens.find((t) => t.id === c.tokId); const nomeVez = c && (!tk || tokenVisivel(tk)) ? c.nome : 'uma criatura'; el.innerHTML = `Rodada ${i.rodada} · vez de <b>${esc(nomeVez)}</b>${ehMestre() ? '<button class="btn peq" id="vezProx">Próximo</button>' : ''}`;
  el.classList.remove('oculto'); if ($('#vezProx')) $('#vezProx').onclick = proximoTurno;
}
function atualizarTudo(k) {
  if (!S || !$('#mesa') || $('#mesa').classList.contains('oculto')) return;
  $('#nomeMesa').textContent = S.nome;
  const vz = $('#vazioMapa');
  if (S.mapa.tipo === 'vazio') {
    vz.innerHTML = ehMestre() ? `<div class="cx"><h3>Escolha o cenário da aventura</h3><p class="mut">Gere um mapa novo, envie a imagem de um mapa seu ou comece com uma grade em branco.</p><label>Mapas pintados e animados</label>${cartoesProntos(null)}<label style="margin-top:12px">Gerar um cenário</label>${cartoesTema(null)}<div class="linha2"><button class="btn" id="vzImg">Enviar imagem</button><button class="btn" id="vzBranco">Grade em branco</button></div></div>` : `<div class="cx"><h3>Aguardando o mapa</h3><p class="mut" id="vzAguarda">${sincronizado ? 'O mestre ainda está preparando a cena. Enquanto isso, crie a sua ficha.' : 'Conectando à mesa do mestre… Ele precisa estar com a mesa aberta.'}</p>${sincronizado ? '<button class="btn p" id="vzFicha">Criar minha ficha</button>' : ''}</div>`;
    vz.classList.remove('oculto');
    if ($('#vzImg')) { $$('[data-pronto]', vz).forEach((b) => (b.onclick = () => usarPronto(b.dataset.pronto))); $$('[data-tema]', vz).forEach((b) => (b.onclick = () => { temaSel = b.dataset.tema; novoMapa(); })); $('#vzImg').onclick = escolherImagem; $('#vzBranco').onclick = () => fazer({ k: 'mapa', m: { tipo: 'branco', cols: 30, rows: 20 } }) || centralizar(); }
    if ($('#vzFicha')) $('#vzFicha').onclick = () => { abrirAba('fichas'); novaFicha(); };
  } else vz.classList.add('oculto');
  if (k === 'mapa' || k === 'snap' || k === 'tudo') { if (k !== 'snap' || !cam.ajustada) setTimeout(() => { endireitarCam(); if (S.mapa.giro) definirGiro(S.mapa.giro); centralizar(); }, 30); montarOpcoes(); }
  if (k === 'mapaAjuste') { if (!ehMestre() || (!modoGiro && Math.abs((S.mapa.giro || 0) - cam.r) > 1e-4)) aplicarGiroMesa(); infoEsticar(); }
  if (k === 'trava' || k === 'tudo') { if (S.trava) { alternarModoGiro(false); alternarModoEsticar(false); } montarFerramentas(); if (tokSel) mostrarTokInfo(); }
  $$('#zGiroE,#zGiro0,#zGiroD,#zEsticar').forEach((b) => b.classList.toggle('oculto', !ehMestre()));
  if (S.mapa.tipo !== 'imagem' && modoEsticar) alternarModoEsticar(false);
  if (k === 'nevoaAtiva' && $('#oNevAt')) $('#oNevAt').checked = S.nevoa.ativa;
  if (tokSel && !S.tokens.some((t) => t.id === tokSel)) tokSel = null;
  mostrarTokInfo(); atualizarVez(); montarBarraTok(); pedirDesenho();
  if (['mapa', 'nevoa', 'nevoaTudo', 'nevoaAtiva', 'tokMove', 'areaAdd', 'areaDel', 'areasLimpar'].includes(k) && aba !== 'mesa') return;
  if (k === 'roll' && aba !== 'dados') return;
  const foco = document.activeElement; if (foco && $('#conteudo').contains(foco) && /INPUT|TEXTAREA|SELECT/.test(foco.tagName) && k !== 'snap') return;
  if (aba === 'magias' && k !== 'tudo') return;
  renderAba();
}
let temaSel = 'cripta', tamSel = 'm';
function novoMapa(tema = temaSel, tam = tamSel) { fazer({ k: 'mapa', m: { tipo: 'masmorra', tema, tam, seed: Math.floor(Math.random() * 1e9), imgVer: 0 } }); if (S.mapa.tipo === 'masmorra' && !MESA.solo) fazer({ k: 'nevoaAtiva', v: true }); else if (MESA.solo) fazer({ k: 'nevoaAtiva', v: true }); setTimeout(centralizar, 30); }
function cartoesProntos(sel) { return `<div class="prontos">${MAPAS_PRONTOS.map((p) => `<button class="pronto ${sel === p.id ? 'on' : ''}" data-pronto="${p.id}"><img src="${p.thumb}" alt=""><b>${esc(p.nome)}</b><small>${esc(p.desc)}</small><em>Animado</em></button>`).join('')}</div>`; }
function usarPronto(id) { const p = MAPAS_PRONTOS.find((x) => x.id === id); if (!p) return; confirmarTroca(() => { fazer({ k: 'mapa', m: { tipo: 'imagem', pronto: id, imgVer: (S.mapa.imgVer || 0) + 1, imgEscala: p.escala } }); fazer({ k: 'nevoaAtiva', v: false }); setTimeout(centralizar, 60); }); }
function cartoesTema(sel) { return `<div class="temas">${Object.entries(TEMAS).map(([k, t]) => `<button class="tema ${sel === k ? 'on' : ''}" data-tema="${k}" style="--c1:${t.cores[0]};--c2:${t.cores[1]}"><i></i><b>${t.nome}</b><small>${t.desc}</small></button>`).join('')}</div>`; }
function escolherImagem() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => reduzirImagem(rd.result).then((url) => { carregarImagemMapa(url, true); }); rd.readAsDataURL(f); };
  inp.click();
}
function reduzirImagem(url) {
  return new Promise((ok) => { const im = new Image(); im.onload = () => { const mx = 2400, s = Math.min(1, mx / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.78)); }; im.src = url; });
}
function carregarImagemMapa(url, novo) {
  const im = new Image(); im.onload = () => {
    imgMapa = im; imgDataURL = url;
    if (novo) { const ver = (S.mapa.imgVer || 0) + 1; fazer({ k: 'mapa', m: { tipo: 'imagem', imgVer: ver, imgEscala: 70, pronto: null } }); enviarImagem(); salvar(); toast('Mapa carregado. Ajuste o tamanho da grade na aba Mesa.'); }
    else { prepararMapa(); }
    pedirDesenho();
  }; im.src = url;
}

/* ===================== abas ===================== */
const ABAS = [['mesa', 'Mesa', '#FFB547'], ['fichas', 'Fichas', '#17E9D5'], ['combate', 'Iniciativa', '#FF4D6D'], ['dados', 'Dados', '#FF6A3D'], ['notas', 'Notas', '#2EE59D'], ['magias', 'Magias', '#C9D6DF']];
function montarAbas() {
  $('#abas').innerHTML = ABAS.map(([k, n, c]) => `<button data-a="${k}" class="${aba === k ? 'on' : ''}" style="--ac:${c}">${svg(k)}${n}</button>`).join('');
  $$('#abas button').forEach((b) => (b.onclick = () => abrirAba(b.dataset.a)));
  const nm = [['mapa', 'Mapa'], ['fichas', 'Fichas'], ['combate', 'Combate'], ['dados', 'Dados'], ['mais', 'Mais']];
  $('#navMob').innerHTML = nm.map(([k, n]) => `<button data-m="${k}">${svg(k)}${n}</button>`).join('');
  $$('#navMob button').forEach((b) => (b.onclick = () => {
    const k = b.dataset.m; if (k === 'mapa') { $('#painel').classList.add('fechado'); marcarNav('mapa'); setTimeout(redimensionar, 10); return; }
    abrirAba(k === 'mais' ? 'mesa' : k); $('#painel').classList.remove('fechado'); marcarNav(k);
  }));
  marcarNav('mapa');
}
function marcarNav(k) { $$('#navMob button').forEach((b) => b.classList.toggle('on', b.dataset.m === k)); }
function abrirAba(k) { aba = k; $$('#abas button').forEach((b) => b.classList.toggle('on', b.dataset.a === k)); if (window.innerWidth <= 900) { $('#painel').classList.remove('fechado'); marcarNav(['mesa', 'notas', 'magias'].includes(k) ? 'mais' : k); } renderAba(); }
function renderAba() {
  const c = $('#conteudo'); if (!c || !S) return;
  ({ mesa: abaMesa, fichas: abaFichas, combate: abaCombate, dados: abaDados, notas: abaNotas, magias: abaMagias })[aba](c);
}
/* --- Mesa --- */
function abaMesa(c) {
  const jog = Object.entries(S.jogadores || {});
  const m = S.mapa;
  let h = `<div class="sec">`;
  if (ehMestre()) {
    const thumb = (id) => (MAPAS_PRONTOS.find((p) => p.id === id) || {}).thumb || '';
    h += `<div class="cab"><h3>${CAMPANHAS.length > 1 ? 'Campanhas' : 'Campanha'}</h3></div>` + CAMPANHAS.map((cp) => `<div class="card camp"><div class="camp-cab"><img src="${thumb(cp.capa)}" alt=""><div><b>${esc(cp.nome)}</b><small>${esc(cp.resumo)}</small></div></div>
      <a class="btn" href="${cp.pagina}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">Ler a campanha (só para o mestre)</a>
      <div class="camp-caps">${cp.caps.map((k) => `<div class="camp-cap"><b>Capítulo ${k.n} · ${esc(k.nivel)}</b><span>${esc(k.titulo)}</span><div><button class="btn peq t" data-montar="${cp.id}:${k.n}">Montar</button><button class="btn peq" data-cap="${k.mapa}">Só o mapa</button>${k.cena ? `<button class="btn peq" data-cena="${cp.id}:${k.n}" title="Mostra o vídeo do capítulo para toda a mesa">▶ Cena</button>` : ''}</div></div>`).join('')}</div>
      <p class="mut" style="margin:0"><b>Montar</b> abre o mapa com os NPCs e os inimigos no lugar, escondidos pela névoa. <b>Só o mapa</b> abre o mapa limpo. <b>▶ Cena</b> mostra o vídeo de abertura do capítulo na tela de todos ao mesmo tempo. Os NPCs também ficam no botão de criatura, na aba Campanha.</p></div>`).join('');
    h += `<div class="cab"><h3>Mapa</h3></div>
    <div class="card sec">
      <div><label>Mapas pintados</label>${cartoesProntos(m.tipo === 'imagem' ? m.pronto : null)}</div>
      <div><label>Cenário gerado</label>${cartoesTema(m.tipo === 'masmorra' ? (m.tema || 'cripta') : null)}</div>
      <div><label>Tamanho</label><div class="pilulas">${[['p', 'Pequeno'], ['m', 'Médio'], ['g', 'Grande']].map(([k, n]) => `<button data-tam="${k}" class="${tamSel === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <button class="btn p" id="mGerar">${m.tipo === 'masmorra' ? 'Gerar outro mapa' : 'Gerar mapa'}</button>
      <div class="linha2"><button class="btn" id="mImg">Enviar imagem</button><button class="btn" id="mBranco">Grade em branco</button></div>
      ${S.tokens.some((t) => !t.fichaId) ? `<button class="btn peq x" id="mTirarCr">Tirar todas as criaturas (${S.tokens.filter((t) => !t.fichaId).length})</button>` : ''}
      ${m.tipo === 'imagem' ? `<div><label>Tamanho da célula na imagem: <span id="escV">${m.imgEscala}</span> px</label><input type="range" id="mEsc" min="20" max="200" value="${m.imgEscala}"></div>` : ''}
      ${m.tipo === 'branco' ? `<div class="grade2"><div><label>Colunas</label><input type="number" id="mCols" value="${m.cols}"></div><div><label>Linhas</label><input type="number" id="mRows" value="${m.rows}"></div></div>` : ''}
      ${m.tipo === 'masmorra' ? `<p class="mut">${TEMAS[m.tema || 'cripta'].nome} com ${MAS ? MAS.salas.length : 0} áreas numeradas, que só você vê. A névoa revela sozinha a área onde um personagem entra; use "Sala inteira" para revelar manualmente.</p>` : ''}
    </div>`;
  }
  h += `<div class="cab"><h3>Jogadores</h3>${!MESA.solo ? '<button class="btn peq" id="mConv">Copiar convite</button>' : ''}</div>`;
  if (MESA.solo) h += `<p class="mut">Mesa solo: você controla tudo neste aparelho. Use criaturas e masmorras geradas para jogar sozinho.</p>`;
  else h += `<div class="lista">${jog.length ? jog.map(([id, j]) => `<div class="it"><div class="tx"><b>${esc(j.nome || 'Jogador')}</b><small>${Object.values(S.fichas).filter((f) => f.dono === id).map((f) => esc(f.nome)).join(', ') || 'sem ficha'}</small></div></div>`).join('') : '<p class="mut">Ninguém entrou ainda. Envie o código <b>' + esc(MESA.codigo) + '</b> aos jogadores.</p>'}</div>`;
  if (!MESA.solo) h += `<p class="aviso">${rede.modo === 'online' ? 'Mesa ao vivo: as mudanças chegam na hora para todos.' : 'Modo local: a sincronização funciona entre abas deste navegador. Na versão publicada, a mesa fica ao vivo pela internet.'}</p>`;
  if (ehMestre() && S.mapa.tipo !== 'vazio') { const cl = S.clima || {}; h += `<div class="cab"><h3>Clima e luz</h3></div><div class="card"><div class="pilulas">${[['noite', 'Noite'], ['chuva', 'Chuva'], ['neblina', 'Neblina']].map(([k, n]) => `<button data-cl="${k}" class="${cl[k] ? 'on' : ''}">${n}</button>`).join('')}</div><p class="mut" style="margin:10px 0 0">Todos na mesa veem o clima. Portas: toque numa porta com a ferramenta de mover para abrir ou fechar; fechadas, elas bloqueiam os jogadores.</p></div>`; }
  if (ehMestre() && !MESA.solo) { const { conta, lic } = Licenca.estado(); h += `<div class="cab"><h3>Licença de mestre</h3></div><div class="card"><p class="mut" style="margin:0 0 8px">${conta ? esc(conta.email) : ''}${lic && lic.ok ? (lic.vital ? ' · sem prazo' : lic.ate ? ' · válida até ' + new Date(lic.ate).toLocaleDateString('pt-BR') : '') : ' · não encontrada'}</p><button class="btn peq" id="mLic">${lic && lic.ok && lic.ate && lic.ate - Date.now() < 30 * 864e5 ? 'Renovar' : 'Ver licença'}</button></div>`; }
  if (ehMestre()) h += `<div class="cab"><h3>Regras</h3></div><div class="card"><label class="ck-l"><input type="checkbox" id="rgDano" ${autoDanoLigado() ? 'checked' : ''}> Dano automático</label><p class="mut">Ataques comparam com a CA e descontam os PV, magias rolam os testes de resistência e curas somam nos PV. Desligado, o Runa só rola os dados e o mestre ajusta os PV à mão.</p></div>`;
  if (ehMestre()) h += `<div class="cab"><h3>Mesa</h3></div><div class="card sec"><div><label>Nome da mesa</label><input id="mNome" value="${esc(S.nome)}"></div><div class="linha2"><button class="btn" id="mExp">Exportar mesa</button><button class="btn" id="mImp">Importar</button></div></div>`;
  h += `</div>`; c.innerHTML = h;
  $$('[data-pronto]', c).forEach((b) => (b.onclick = () => usarPronto(b.dataset.pronto)));
  $$('[data-cena]', c).forEach((b) => (b.onclick = () => { const [camp, cap] = b.dataset.cena.split(':'); const e = { tipo: 'cena', camp, cap: +cap }; tocarCena(e); rede.enviar({ t: 'eph', e, de: eu.id }); }));
  $$('[data-montar]', c).forEach((b) => (b.onclick = () => { const [id, n] = b.dataset.montar.split(':'); montarCapitulo(id, n); if (ehCelular()) { $('#painel').classList.add('fechado'); marcarNav('mapa'); } }));
  $$('[data-cap]', c).forEach((b) => (b.onclick = () => { usarPronto(b.dataset.cap); if (ehCelular()) { $('#painel').classList.add('fechado'); marcarNav('mapa'); } }));
  $$('[data-tema]', c).forEach((b) => (b.onclick = () => { temaSel = b.dataset.tema; $$('[data-tema]', c).forEach((x) => x.classList.toggle('on', x === b)); }));
  $$('[data-tam]', c).forEach((b) => (b.onclick = () => { tamSel = b.dataset.tam; $$('[data-tam]', c).forEach((x) => x.classList.toggle('on', x === b)); }));
  if ($('#mGerar', c)) $('#mGerar', c).onclick = () => confirmarTroca(() => novoMapa());
  if ($('#mImg', c)) $('#mImg', c).onclick = () => confirmarTroca(escolherImagem);
  if ($('#mBranco', c)) $('#mBranco', c).onclick = () => confirmarTroca(() => fazer({ k: 'mapa', m: { tipo: 'branco', cols: 30, rows: 20 } }));
  if ($('#mEsc', c)) { $('#mEsc', c).oninput = (e) => { $('#escV').textContent = e.target.value; S.mapa.imgEscala = +e.target.value; prepararMapa(); }; $('#mEsc', c).onchange = (e) => fazer({ k: 'mapa', m: { imgEscala: +e.target.value, tipo: 'imagem' } }); }
  ['mCols', 'mRows'].forEach((id) => { if ($('#' + id, c)) $('#' + id, c).onchange = () => fazer({ k: 'mapa', m: { tipo: 'branco', cols: clamp(+$('#mCols', c).value || 30, 5, 120), rows: clamp(+$('#mRows', c).value || 20, 5, 120) } }); });
  if ($('#mConv', c)) $('#mConv', c).onclick = copiarConvite;
  if ($('#mTirarCr', c)) $('#mTirarCr', c).onclick = () => confirmar('Tirar todas as criaturas e NPCs da mesa? As fichas dos jogadores continuam.', () => { tirarCriaturas(); renderAba(); }, 'Tirar criaturas');
  $$('[data-cl]', c).forEach((b) => (b.onclick = () => { const k = b.dataset.cl; fazer({ k: 'clima', c: { [k]: !(S.clima || {})[k] } }); renderAba(); }));
  if ($('#mLic', c)) $('#mLic', c).onclick = () => Licenca.abrir(Licenca.valida() ? 'comprar' : (Licenca.estado().conta ? 'comprar' : 'email'), null);
  if ($('#rgDano', c)) $('#rgDano', c).onchange = (e) => { fazer({ k: 'regras', r: { autoDano: e.target.checked } }); toast(e.target.checked ? 'Dano automático ligado.' : 'Dano automático desligado: ajuste os PV à mão.'); };
  if ($('#mNome', c)) $('#mNome', c).onchange = (e) => fazer({ k: 'nome', v: e.target.value.trim() || S.nome });
  if ($('#mExp', c)) $('#mExp', c).onclick = exportarMesa;
  if ($('#mImp', c)) $('#mImp', c).onclick = importarMesa;
}
// troca de mapa: pergunta se as criaturas do mapa anterior saem (as fichas dos jogadores sempre ficam)
function tirarCriaturas() { S.tokens.filter((t) => !t.fichaId).forEach((t) => fazer({ k: 'tokDel', id: t.id })); }
function confirmarTroca(acao) {
  const n = S.tokens.filter((t) => !t.fichaId).length;
  if (S.mapa.tipo === 'vazio' && !n) return acao();
  if (!n) return confirmar('Trocar o mapa? A névoa e as áreas serão reiniciadas. As fichas continuam.', acao, 'Trocar mapa');
  modal(`<h3>Trocar o mapa?</h3><p class="mut" style="font-size:15px;color:var(--suave)">Há ${n} ${n === 1 ? 'criatura' : 'criaturas'} na mesa. A névoa e as áreas serão reiniciadas; as fichas dos jogadores continuam.</p>
    <button class="btn p" id="tcTirar">Trocar e tirar as criaturas</button><button class="btn" id="tcManter">Trocar e manter as criaturas</button><button class="btn peq" onclick="fecharModal()">Cancelar</button>`, (m) => {
    $('#tcTirar', m).onclick = () => { fecharModal(); tirarCriaturas(); acao(); };
    $('#tcManter', m).onclick = () => { fecharModal(); acao(); };
  });
}
function exportarMesa() { const blob = new Blob([JSON.stringify({ runa: 1, mesa: S, img: imgDataURL, notasMestre })], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `runa-${(S.nome || 'mesa').replace(/\W+/g, '-').toLowerCase()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function importarMesa() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; f.text().then((t) => { try { const d = JSON.parse(t); if (!d.mesa || !d.mesa.mapa) throw 0; const cod = S.codigo; const mestre = S.mestre; S = { ...d.mesa, codigo: cod, mestre }; notasMestre = d.notasMestre || ''; if (d.img) carregarImagemMapa(d.img, false); else { imgMapa = null; imgDataURL = null; } prepararMapa(); salvar(); rede.enviar({ t: 'snap', s: snapshot() }); enviarImagem(); atualizarTudo('tudo'); toast('Mesa importada.'); } catch { toast('Arquivo inválido.'); } }); };
  inp.click();
}
/* --- Fichas --- */
let fichaAberta = null;
function novaFicha() {
  if (!ehMestre() && !sincronizado) return toast('Aguarde a conexão com a mesa do mestre.');
  const meus = Object.values(S.fichas).filter((f) => f.dono === eu.id).length;
  const f = { id: uid(), dono: eu.id, nome: ehMestre() && !MESA.solo ? 'Aliado' : (eu.nome || 'Herói') + (meus ? ' ' + (meus + 1) : ''), classe: 'Guerreiro', raca: 'Humano', nivel: 1, pv: 10, pvMax: 10, ca: 14, desloc: 30, atr: { for: 14, des: 12, con: 13, int: 10, sab: 11, car: 10, fe: 10, arc: 10, men: 10 }, prof: {}, salv: {}, conds: [], cor: PAL_CLASSE['Guerreiro'][0], img: null, notas: '', po: 10, sacola: [{ ...ITENS.find((x) => x.k === 'espadalonga'), id: uid(), qtd: 1 }, { ...ITENS.find((x) => x.k === 'pocao'), id: uid(), qtd: 1 }, { ...ITENS.find((x) => x.k === 'corda'), id: uid(), qtd: 1 }] };
  fazer({ k: 'ficha', f }); fichaAberta = f.id; renderAba();
}
function abaFichas(c) {
  const lista = Object.values(S.fichas);
  if (fichaAberta && S.fichas[fichaAberta]) return fichaEditor(c, S.fichas[fichaAberta]);
  fichaAberta = null;
  c.innerHTML = `<div class="sec"><div class="cab"><h3>Fichas</h3><button class="btn p peq" id="fNova">Nova ficha</button></div>
    <div class="lista">${lista.length ? lista.map((f) => `<button class="it" data-f="${f.id}" style="text-align:left"><img class="av" src="${esc(retratoDe(f))}" alt="" style="border-color:${esc(f.cor)}"><span class="tx"><b>${esc(f.nome)}</b><small>${esc(f.raca)} · ${esc(f.classe)} ${f.nivel} · ${f.pv}/${f.pvMax} PV · CA ${f.ca}</small></span>${f.dono === eu.id ? '<span class="chip">sua</span>' : ''}</button>`).join('') : '<p class="mut">Nenhuma ficha ainda. Cada ficha vira um token no mapa.</p>'}</div>
    <p class="aviso">Fichas compatíveis com a 5ª edição, com regras do SRD 5.1 (licença Creative Commons BY 4.0).</p></div>`;
  $('#fNova', c).onclick = novaFicha;
  $$('[data-f]', c).forEach((b) => (b.onclick = () => { fichaAberta = b.dataset.f; renderAba(); }));
}
let fichaT;
function fichaEditor(c, f) {
  const pode = ehMestre() || f.dono === eu.id; const dis = pode ? '' : 'disabled';
  const pb = 2 + Math.floor((Math.max(1, +f.nivel || 1) - 1) / 4);
  const opt = (arr, v) => arr.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
  c.innerHTML = `<div class="sec">
    <div class="cab"><button class="btn peq" id="fVolta">← Fichas</button>${pode ? '<button class="btn peq x" id="fDel">Excluir</button>' : ''}</div>
    <div class="fhead" style="--cc:${esc(f.cor)}"><div class="ret"><img src="${esc(retratoDe(f))}" alt="Retrato de ${esc(f.nome)}"></div><div class="fh-tx"><input class="fh-nome" data-c="nome" value="${esc(f.nome)}" ${dis} aria-label="Nome"><div class="chips"><span class="chip cl">${esc(f.classe)} ${f.nivel}</span><span class="chip">${esc(f.raca)}</span><span class="chip">CA ${f.ca}</span></div>${pode ? '<div class="linha2"><button class="btn peq" id="fImg">Trocar imagem</button><button class="btn peq" id="fImgP">Emblema</button><input type="color" data-c="cor" value="' + esc(f.cor) + '" title="Cor do token" style="width:44px;flex:none;padding:2px;height:34px"></div>' : ''}</div></div>
    ${(() => { const clLivre = !CLASSES.includes(f.classe), rcLivre = !RACAS.includes(f.raca); const sel = (lista, v, livre, k) => `<select data-livre="${k}" ${dis}>${lista.map((x) => `<option ${!livre && x === v ? 'selected' : ''}>${x}</option>`).join('')}<option value="__outra" ${livre ? 'selected' : ''}>Outra…</option></select>`;
      return `<div class="grade3"><div><label>Classe</label>${sel(CLASSES, f.classe, clLivre, 'classe')}</div><div><label>Raça</label>${sel(RACAS, f.raca, rcLivre, 'raca')}</div><div><label>Nível</label><input type="number" min="1" max="20" data-c="nivel" value="${f.nivel}" ${dis}></div></div>
      ${clLivre || rcLivre ? `<div class="grade3">${clLivre ? `<div><label>Nome da classe</label><input data-c="classe" value="${esc(f.classe)}" placeholder="Ex.: Caçador de Dragões" ${dis}></div><div><label>Atributo de magia</label><select data-c="atrMagia" ${dis}>${[['', 'Nenhum'], ['arc', 'Arcano'], ['fe', 'Fé'], ['men', 'Mente'], ['int', 'Inteligência'], ['sab', 'Sabedoria'], ['car', 'Carisma']].map(([k, n]) => `<option value="${k}" ${(f.atrMagia || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}${rcLivre ? `<div><label>Nome da raça</label><input data-c="raca" value="${esc(f.raca)}" placeholder="Ex.: Povo das marés" ${dis}></div>` : ''}</div>` : ''}`; })()}
    <div class="grade3"><div><label>PV atual</label><input type="number" data-c="pv" value="${f.pv}" ${dis}></div><div><label>PV máx.</label><input type="number" data-c="pvMax" value="${f.pvMax}" ${dis}></div><div><label>CA</label><input type="number" data-c="ca" value="${f.ca}" ${dis}></div></div>
    ${pode ? `<div class="linha2"><button class="btn peq x" data-pv="-5">Dano 5</button><button class="btn peq x" data-pv="-1">Dano 1</button><button class="btn peq" data-pv="1">Cura 1</button><button class="btn peq" data-pv="5">Cura 5</button></div>` : ''}
    <div class="mut">Bônus de proficiência ${sinal(pb)} · Deslocamento ${f.desloc || 30} pés · Iniciativa ${sinal(modA(f, 'des'))}</div>
    <div class="grade3">${ATRS.map(([k, s]) => `<div class="atr" style="--ac:${COR_ATR[k]}"><small>${s}</small><input type="number" data-a="${k}" value="${atrV(f, k)}" ${dis} aria-label="Valor de ${s}"><div class="atr-m"><input class="${f.modM && f.modM[k] !== undefined && f.modM[k] !== '' ? 'manual' : ''}" data-m="${k}" inputmode="numeric" value="${sinal(modA(f, k))}" ${dis} aria-label="Modificador de ${s}" title="Modificador: calculado pela regra. Escreva outro valor para mudar; apague para voltar ao calculado."><button data-rola="${k}" title="Rolar teste de ${s}" aria-label="Rolar teste de ${s}"><svg viewBox="0 0 24 24"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M3 7l9 5 9-5"/></svg></button></div></div>`).join('')}</div>
    <div><label>Salvaguardas</label><div class="peric">${ATRS.map(([k, s, n]) => { const b = modA(f, k) + (f.salv[k] ? pb : 0); return `<div><input type="checkbox" data-s="${k}" ${f.salv[k] ? 'checked' : ''} ${dis}><span>${n}</span><button data-rs="${k}" style="background:${hexA(COR_ATR[k], 0.2)};color:${COR_ATR[k]};border-color:${hexA(COR_ATR[k], 0.5)}">${sinal(b)}</button></div>`; }).join('')}</div></div>
    <div><label>Perícias</label><div class="peric">${PERICIAS.map(([n, a]) => { const b = modA(f, a) + (f.prof[n] ? pb : 0); return `<div><input type="checkbox" data-p="${esc(n)}" ${f.prof[n] ? 'checked' : ''} ${dis}><span>${n} <em>${a.toUpperCase()}</em></span><button data-rp="${esc(n)}" style="background:${hexA(COR_ATR[a], 0.2)};color:${COR_ATR[a]};border-color:${hexA(COR_ATR[a], 0.5)}">${sinal(b)}</button></div>`; }).join('')}</div></div>
    <div><label>Condições</label><div class="conds">${CONDICOES.map((n) => `<button data-cd="${n}" class="${f.conds.includes(n) ? 'on' : ''}" ${dis}>${n}</button>`).join('')}</div></div>
    ${(() => { const cj = conjurador(f); const ms = (f.magias || []).map(magiaPor).filter(Boolean).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)); return `<div><label>Magias · CD ${cj.cd} · ataque ${sinal(cj.atq)} (${NOME_ATR[cj.at]})</label>${ms.length ? `<div class="mg-fic-l">${ms.map((m) => `<button class="mgb" data-mg="${m.i}" style="--esc:${COR_DANO[m.dt] || (m.cura ? '#3FD8A8' : '#C9D6DF')}">${svgFx(fxMagia(m))}<span>${esc(m.n)}</span><small>${m.l ? m.l + 'º' : 'T'}</small></button>`).join('')}</div>` : '<p class="mut">Nenhuma magia ainda.</p>'}<button class="btn peq" id="fGrim">Abrir o grimório</button></div>`; })()}
    ${sacolaHTML(f, pode)}
    <div><label>Anotações</label><textarea data-c="notas" ${dis}>${esc(f.notas)}</textarea></div>
    <button class="btn t" id="fIni">Rolar iniciativa (${sinal(modA(f, 'des'))})</button>
  </div>`;
  const salvarF = (imediato) => { clearTimeout(fichaT); const go = () => fazer({ k: 'ficha', f: { ...S.fichas[f.id] } }); if (imediato) go(); else fichaT = setTimeout(go, 350); };
  const atual = () => S.fichas[f.id];
  $('#fVolta', c).onclick = () => { fichaAberta = null; renderAba(); };
  $('#fGrim', c).onclick = () => { mgFiltro.fic = !!(f.magias || []).length; abrirAba('magias'); };
  $$('[data-mg]', c).forEach((b) => (b.onclick = () => { const m = magiaPor(b.dataset.mg); const t = tokenDaFicha(atual()); if (!t) { mgAberta = m.i; mgFiltro.q = m.n; abrirAba('magias'); return toast('Coloque o personagem no mapa para lançar a magia.'); } lancarMagia(m, m.l, t); }));
  if ($('#fImg', c)) { $('#fImg', c).onclick = async () => { const u = await escolherImagemRetrato(); if (u) { atual().img = u; salvarF(true); fichaEditor(c, atual()); } }; $('#fImgP', c).onclick = () => { atual().img = null; salvarF(true); fichaEditor(c, atual()); }; }
  if ($('#fDel', c)) $('#fDel', c).onclick = () => confirmar(`Excluir a ficha de ${f.nome}? O token sai do mapa.`, () => { fazer({ k: 'fichaDel', id: f.id }); fichaAberta = null; renderAba(); }, 'Excluir');
  $$('[data-c]', c).forEach((i) => (i.oninput = () => { const v = i.type === 'number' ? +i.value : i.value; const a_ = atual(); if (i.dataset.c === 'classe' && PAL_CLASSE[a_.classe] && PAL_CLASSE[v] && a_.cor === PAL_CLASSE[a_.classe][0]) a_.cor = PAL_CLASSE[v][0]; a_[i.dataset.c] = v; salvarF(i.tagName === 'SELECT' || i.type === 'color'); if (i.tagName === 'SELECT') fichaEditor(c, atual()); }));
  $$('[data-livre]', c).forEach((i) => (i.onchange = () => { const k = i.dataset.livre; const a_ = atual(); let v = i.value;
    if (v === '__outra') v = k === 'classe' ? 'Nova classe' : 'Nova raça';
    if (k === 'classe' && PAL_CLASSE[a_.classe] && a_.cor === PAL_CLASSE[a_.classe][0] && PAL_CLASSE[v]) a_.cor = PAL_CLASSE[v][0];
    a_[k] = v; salvarF(true); fichaEditor(c, atual()); if (i.value === '__outra') { const inp = $(`input[data-c=${k}]`, c); if (inp) { inp.focus(); inp.select(); } } }));
  $$('[data-a]', c).forEach((i) => { i.oninput = () => { atual().atr[i.dataset.a] = +i.value || 10; salvarF(); }; i.onchange = () => setTimeout(() => fichaEditor(c, atual()), 0); }); // ao sair do campo, o modificador se atualiza
  $$('[data-a]', c).forEach((i) => (i.onchange = () => fichaEditor(c, atual())));
  // modificador editável: vazio volta ao calculado; igual ao calculado também
  $$('[data-m]', c).forEach((i) => { i.onfocus = () => i.select(); i.onchange = () => { const k = i.dataset.m, a_ = atual(); a_.modM = { ...(a_.modM || {}) }; const t = i.value.trim().replace(',', '.'); const v = parseInt(t, 10);
    if (t === '' || isNaN(v) || v === mod(atrV(a_, k))) delete a_.modM[k]; else a_.modM[k] = v; salvarF(true); i.onchange = null; setTimeout(() => fichaEditor(c, atual()), 0); }; });
  $$('[data-c=nivel],[data-c=ca]', c).forEach((i) => (i.onchange = () => fichaEditor(c, atual())));
  $$('[data-s]', c).forEach((i) => (i.onchange = () => { atual().salv[i.dataset.s] = i.checked; salvarF(true); fichaEditor(c, atual()); }));
  $$('[data-p]', c).forEach((i) => (i.onchange = () => { atual().prof[i.dataset.p] = i.checked; salvarF(true); fichaEditor(c, atual()); }));
  $$('[data-cd]', c).forEach((b) => (b.onclick = () => { const s = new Set(atual().conds); s.has(b.dataset.cd) ? s.delete(b.dataset.cd) : s.add(b.dataset.cd); atual().conds = [...s]; b.classList.toggle('on'); salvarF(true); }));
  $$('[data-pv]', c).forEach((b) => (b.onclick = () => { const a = atual(); a.pv = clamp((+a.pv || 0) + +b.dataset.pv, 0, +a.pvMax || 999); salvarF(true); fichaEditor(c, a); }));
  $$('[data-rola]', c).forEach((b) => (b.onclick = () => rolar(`1d20${sinal(modA(atual(), b.dataset.rola))}`, { rotulo: `${f.nome} · teste de ${ATRS.find((x) => x[0] === b.dataset.rola)[2]}` })));
  $$('[data-rs]', c).forEach((b) => (b.onclick = () => { const k = b.dataset.rs; const v = modA(atual(), k) + (atual().salv[k] ? pb : 0); rolar(`1d20${sinal(v)}`, { rotulo: `${f.nome} · salvaguarda de ${ATRS.find((x) => x[0] === k)[2]}` }); }));
  $$('[data-rp]', c).forEach((b) => (b.onclick = () => { const n = b.dataset.rp; const a = PERICIAS.find((x) => x[0] === n)[1]; const v = modA(atual(), a) + (atual().prof[n] ? pb : 0); rolar(`1d20${sinal(v)}`, { rotulo: `${f.nome} · ${n}` }); }));
  ligarSacola(c, f, () => fichaEditor(c, atual()));
  $('#fIni', c).onclick = () => { const e = rolar(`1d20${sinal(modA(atual(), 'des'))}`, { rotulo: `${f.nome} · iniciativa` }); if (e) entrarIniciativa(f.nome, e.total, 't_' + f.id); };
}
/* --- Iniciativa --- */
function entrarIniciativa(nome, val, tokId) {
  const ini = JSON.parse(JSON.stringify(S.ini)); const i = ini.lista.findIndex((x) => x.tokId === tokId);
  if (i >= 0) ini.lista[i].val = val; else ini.lista.push({ id: uid(), nome, val, tokId });
  if (ehMestre()) { ordenar(ini); fazer({ k: 'ini', ini }); }
  else toast('Iniciativa rolada. O mestre organiza a ordem do combate.');
}
function ordenar(ini) { const atual = ini.lista[ini.vez]; ini.lista.sort((a, b) => b.val - a.val); ini.vez = Math.max(0, ini.lista.indexOf(atual)); }
function proximoTurno() { const ini = JSON.parse(JSON.stringify(S.ini)); if (!ini.lista.length) return; ini.vez++; if (ini.vez >= ini.lista.length) { ini.vez = 0; ini.rodada++; } ini.ativa = true; fazer({ k: 'ini', ini }); }
function abaCombate(c) {
  const ini = S.ini; const m = ehMestre();
  c.innerHTML = `<div class="sec"><div class="cab"><h3>Iniciativa</h3>${ini.ativa ? `<span class="chip">Rodada ${ini.rodada}</span>` : ''}</div>
    ${m ? `<div class="linha2"><button class="btn p" id="iTodos">Rolar para todos</button><button class="btn" id="iAdd">Adicionar</button></div>` : ''}
    <div class="lista">${ini.lista.length ? ini.lista.map((x, i) => { const t = S.tokens.find((k) => k.id === x.tokId); if (!m && t && !tokenVisivel(t)) return ''; return `<div class="it ${ini.ativa && i === ini.vez ? 'vez' : ''}"><span class="bola" style="background:${esc(t ? t.cor : '#555')}"></span><div class="tx"><b>${esc(x.nome)}</b>${t && t.pvMax && (m || t.pj) ? `<small>${t.pv}/${t.pvMax} PV</small>` : ''}</div>${m ? `<input type="number" data-v="${x.id}" value="${x.val}" style="width:64px;text-align:center;padding:6px"><button class="btn peq x" data-x="${x.id}">✕</button>` : `<b>${x.val}</b>`}</div>`; }).join('') : '<p class="mut">Ninguém na ordem de iniciativa.</p>'}</div>
    ${m && ini.lista.length ? `<div class="linha2"><button class="btn" id="iAnt">← Anterior</button><button class="btn t" id="iProx">${ini.ativa ? 'Próximo turno' : 'Começar combate'}</button></div><button class="btn x" id="iFim">Encerrar combate</button>` : ''}
    ${!m ? '<p class="aviso">Para entrar na ordem, abra a sua ficha e toque em "Rolar iniciativa".</p>' : ''}</div>`;
  if (!m) return;
  $('#iTodos', c).onclick = () => {
    const ini2 = JSON.parse(JSON.stringify(S.ini));
    S.tokens.forEach((t) => {
      const f = t.fichaId && S.fichas[t.fichaId]; const b = f ? modA(f, 'des') : (+t.ini || 0);
      const d = 1 + Math.floor(Math.random() * 20); const v = d + b; const i = ini2.lista.findIndex((x) => x.tokId === t.id);
      if (i >= 0) ini2.lista[i].val = v; else ini2.lista.push({ id: uid(), nome: t.nome, val: v, tokId: t.id });
    });
    ini2.vez = 0; ini2.rodada = 1; ini2.ativa = false; ini2.lista.sort((a, b) => b.val - a.val); fazer({ k: 'ini', ini: ini2 });
  };
  $('#iAdd', c).onclick = () => modal(`<h3>Adicionar à iniciativa</h3><div><label>Nome</label><input id="aN"></div><div><label>Valor</label><input id="aV" type="number" value="10"></div><div class="linha2"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn p" id="aOk">Adicionar</button></div>`, (mm) => { $('#aOk', mm).onclick = () => { const ini2 = JSON.parse(JSON.stringify(S.ini)); ini2.lista.push({ id: uid(), nome: $('#aN', mm).value || 'Evento', val: +$('#aV', mm).value || 0, tokId: null }); ordenar(ini2); fazer({ k: 'ini', ini: ini2 }); fecharModal(); }; });
  $$('[data-v]', c).forEach((i) => (i.onchange = () => { const ini2 = JSON.parse(JSON.stringify(S.ini)); const x = ini2.lista.find((k) => k.id === i.dataset.v); x.val = +i.value || 0; ordenar(ini2); fazer({ k: 'ini', ini: ini2 }); }));
  $$('[data-x]', c).forEach((b) => (b.onclick = () => { const ini2 = JSON.parse(JSON.stringify(S.ini)); const idx = ini2.lista.findIndex((k) => k.id === b.dataset.x); ini2.lista.splice(idx, 1); if (ini2.vez >= ini2.lista.length) ini2.vez = 0; fazer({ k: 'ini', ini: ini2 }); }));
  if ($('#iProx', c)) $('#iProx', c).onclick = () => { if (!S.ini.ativa) { const ini2 = JSON.parse(JSON.stringify(S.ini)); ini2.ativa = true; ini2.vez = 0; fazer({ k: 'ini', ini: ini2 }); } else proximoTurno(); };
  if ($('#iAnt', c)) $('#iAnt', c).onclick = () => { const ini2 = JSON.parse(JSON.stringify(S.ini)); ini2.vez--; if (ini2.vez < 0) { ini2.vez = ini2.lista.length - 1; ini2.rodada = Math.max(1, ini2.rodada - 1); } fazer({ k: 'ini', ini: ini2 }); };
  if ($('#iFim', c)) $('#iFim', c).onclick = () => fazer({ k: 'ini', ini: { lista: [], vez: 0, rodada: 1, ativa: false } });
}
/* --- Dados --- */
let vantagem = 0, privado = false; const logPrivado = [];
function rolar(expr, o = {}) {
  const txt = String(expr).replace(/\s+/g, '').toLowerCase(); if (!/^[0-9d+\-]+$/.test(txt)) { toast('Use o formato 2d6+3.'); return null; }
  const termos = txt.match(/[+\-]?[^+\-]+/g) || []; let total = 0; const det = []; let nat = null; const vistos = []; const conta = [];
  const ver = (f, v) => { if (f === 100) { vistos.push({ f: 10, tipo: 'dezenas', rotulo: v === 100 ? '00' : String(Math.floor((v % 100) / 10) * 10).padStart(2, '0') }); vistos.push({ f: 10, rotulo: String(v % 10) }); } else if (f === 10) vistos.push({ f: 10, rotulo: String(v % 10) }); else if ([4, 6, 8, 12, 20].includes(f)) vistos.push({ f, v }); };
  for (const t of termos) {
    const s = t[0] === '-' ? -1 : 1; const v = t.replace(/^[+\-]/, '');
    if (v.includes('d')) {
      let [n, f] = v.split('d'); n = clamp(+n || 1, 1, 100); f = clamp(+f || 20, 2, 1000);
      if (n === 1 && f === 20 && (o.vant ?? vantagem) !== 0 && termos.filter((x) => x.includes('d')).length === 1) {
        const a = 1 + Math.floor(Math.random() * 20), b = 1 + Math.floor(Math.random() * 20); const vv = (o.vant ?? vantagem) > 0 ? Math.max(a, b) : Math.min(a, b);
        ver(20, a); ver(20, b); nat = vv; total += s * vv; det.push(`[${a}, ${b}] ${(o.vant ?? vantagem) > 0 ? 'vantagem' : 'desvantagem'}`); conta.push({ s, txt: `${vv} (${(o.vant ?? vantagem) > 0 ? 'vantagem' : 'desvantagem'}: ${a} e ${b})` });
      } else { const rs = []; for (let i = 0; i < n; i++) { const v_ = 1 + Math.floor(Math.random() * f); rs.push(v_); ver(f, v_); } if (n === 1 && f === 20) nat = rs[0]; total += s * rs.reduce((a, b) => a + b, 0); det.push(`${s < 0 ? '−' : ''}[${rs.join(', ')}]`); conta.push({ s, txt: rs.length > 1 ? `(${rs.join(' + ')})` : String(rs[0]) }); }
    } else { total += s * (+v || 0); det.push(`${s < 0 ? '−' : '+'}${v}`); if (+v) conta.push({ s, txt: String(+v) }); }
  }
  const e = { id: uid(), quemId: eu.id, quem: ehMestre() && !MESA.solo ? 'Mestre' : eu.nome || 'Jogador', rotulo: o.rotulo || '', expr: txt, total, det: det.join(' '), nat, t: Date.now(), priv: privado && ehMestre() && !o.publico };
  if (!o.semAnim) Dados3D.mostrar(vistos, nat === 20 ? 'crit' : nat === 1 ? 'falha' : null);
  if (e.priv) { logPrivado.unshift(e); toast(`Rolagem secreta: ${total}`); if (aba === 'dados') renderAba(); }
  else fazer({ k: 'roll', e });
  if (!o.silencioso && !e.priv) {
    // a conta inteira em destaque quando os dados param: dado + bônus = total
    const txtConta = conta.map((c, i) => (i === 0 ? (c.s < 0 ? '− ' : '') : c.s < 0 ? ' − ' : ' + ') + c.txt).join('');
    setTimeout(() => mostrarConta(e.rotulo || e.expr, conta.length > 1 ? `${txtConta} = ${total}` : String(total), nat), o.semAnim ? 0 : 1400);
  }
  return e;
}
let contaT;
function mostrarConta(rotulo, conta, nat) {
  let el = $('#contaRol'); if (!el) { document.body.insertAdjacentHTML('beforeend', '<div id="contaRol" class="oculto" role="status"></div>'); el = $('#contaRol'); }
  el.className = nat === 20 ? 'crit' : nat === 1 ? 'falha' : '';
  el.innerHTML = `<small>${esc(rotulo)}</small><b>${esc(conta)}</b>${nat === 20 ? '<em>20 natural!</em>' : nat === 1 ? '<em>1 natural</em>' : ''}`;
  el.onclick = () => el.classList.add('oculto'); clearTimeout(contaT); contaT = setTimeout(() => el.classList.add('oculto'), 4200);
}
function abaDados(c) {
  Dados3D.carregar();
  const log = [...logPrivado, ...S.log].sort((a, b) => b.t - a.t).slice(0, 60);
  c.innerHTML = `<div class="sec"><div class="cab"><h3>Dados</h3></div>
    <div class="dados">${[4, 6, 8, 10, 12, 20, 100].map((n) => `<button class="dado" data-d="${n}" aria-label="Rolar d${n}">${svgDado(n)}<span>d${n}</span></button>`).join('')}<button class="dado rep" id="dRep" title="Repetir a última rolagem" aria-label="Repetir a última rolagem"><svg viewBox="0 0 48 48"><path d="M36 18a14 14 0 1 0 2 12" fill="none" stroke="#C9D6DF" stroke-width="4" stroke-linecap="round"/><path d="M38 8v11H27" fill="none" stroke="#C9D6DF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>repetir</span></button></div>
    <div class="linha2"><input id="dExpr" placeholder="Ex.: 2d6+3 ou 1d20+5"><button class="btn p" id="dRolar" style="flex:none">Rolar</button></div>
    <div class="linha2"><button class="btn peq ${vantagem > 0 ? 't' : ''}" id="dVant">Vantagem</button><button class="btn peq ${vantagem < 0 ? 't' : ''}" id="dDesv">Desvantagem</button>${ehMestre() && !MESA.solo ? `<button class="btn peq ${privado ? 't' : ''}" id="dPriv">Secreta</button>` : ''}</div>
    <div class="log">${log.map((e) => `<div class="rol ${e.nat === 20 ? 'crit' : e.nat === 1 ? 'falha' : ''}"><div class="q">${esc(e.quem)}${e.priv ? ' · secreta' : ''}${e.rotulo ? ' · ' + esc(e.rotulo) : ''} · ${esc(e.expr)}</div><div class="r"><b>${e.total}</b><span>${esc(e.det)}</span></div></div>`).join('') || '<p class="mut">As rolagens da mesa aparecem aqui para todos.</p>'}</div></div>`;
  $$('[data-d]', c).forEach((b) => (b.onclick = () => { ultimoExpr = '1d' + b.dataset.d; rolar(ultimoExpr); }));
  $('#dRep', c).onclick = () => rolar(ultimoExpr);
  const go = () => { const v = $('#dExpr', c).value.trim(); if (v) { ultimoExpr = v; rolar(v); } };
  $('#dRolar', c).onclick = go; $('#dExpr', c).onkeydown = (e) => { if (e.key === 'Enter') go(); };
  $('#dVant', c).onclick = () => { vantagem = vantagem > 0 ? 0 : 1; renderAba(); };
  $('#dDesv', c).onclick = () => { vantagem = vantagem < 0 ? 0 : -1; renderAba(); };
  if ($('#dPriv', c)) $('#dPriv', c).onclick = () => { privado = !privado; renderAba(); };
}
let ultimoExpr = '1d20';
const COR_D = { 4: ['#FF6A3D', '#7A1F0E'], 6: ['#FFB547', '#8A4B08'], 8: ['#3FD8A8', '#0D5C46'], 10: ['#4EA8FF', '#123B70'], 12: ['#17E9D5', '#0A5B54'], 20: ['#C9D6DF', '#3E5560'], 100: ['#FF4D6D', '#6B1023'] };
const FORMA_D = {
  4: ['M24 5L44 41H4Z', 'M24 5L24 29M24 29L4 41M24 29L44 41'],
  6: ['M24 4L43 14V34L24 44L5 34V14Z', 'M5 14L24 24L43 14M24 24V44'],
  8: ['M24 3L44 24L24 45L4 24Z', 'M4 24H44M24 3L14 24L24 45L34 24Z'],
  10: ['M24 3L44 20L24 45L4 20Z', 'M4 20L24 27L44 20M24 3V27'],
  12: ['M24 3L44 17L37 42H11L4 17Z', 'M24 12L34 20L30 33H18L14 20Z M24 3V12M44 17L34 20M37 42L30 33M11 42L18 33M4 17L14 20'],
  20: ['M24 2L43 13V35L24 46L5 35V13Z', 'M24 2L13 30H35Z M5 13L13 30M43 13L35 30M13 30L24 46L35 30M5 35L13 30M43 35L35 30'],
  100: ['M16 4L30 16L16 40L2 16Z M32 8L46 20L32 44L18 20Z', 'M2 16L16 22L30 16M18 20L32 26L46 20'],
};
function svgDado(n) { const [a, b] = COR_D[n]; const [fora, dentro] = FORMA_D[n]; const id = 'gd' + n; return `<svg viewBox="0 0 48 48"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="${fora}" fill="url(#${id})" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-linejoin="round"/><path d="${dentro}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.2" stroke-linejoin="round"/></svg>`; }
const COR_ATR = { for: '#FF6B6B', des: '#2EE59D', con: '#FFB547', int: '#4EA8FF', sab: '#17E9D5', car: '#FF6FD8', fe: '#FFD166', arc: '#B07CFF', men: '#9FB8FF' };
/* --- Notas --- */
function abaNotas(c) {
  c.innerHTML = `<div class="sec"><div class="cab"><h3>Notas da mesa</h3></div>
    <p class="mut">${ehMestre() ? 'Todos os jogadores leem estas notas.' : 'Escritas pelo mestre.'}</p>
    <textarea id="nComp" style="min-height:180px" ${ehMestre() ? '' : 'readonly'} placeholder="${ehMestre() ? 'Missão, pistas, nomes de lugares…' : 'Nada por enquanto.'}">${esc(S.notas)}</textarea>
    ${ehMestre() ? `<div class="cab"><h3>Notas do mestre</h3></div><p class="mut">Só você vê. Ficam salvas neste aparelho.</p><textarea id="nMestre" style="min-height:220px" placeholder="Segredos, armadilhas, estatísticas…">${esc(notasMestre)}</textarea>` : ''}</div>`;
  let t; if (ehMestre()) { $('#nComp', c).oninput = (e) => { clearTimeout(t); t = setTimeout(() => fazer({ k: 'notas', v: e.target.value }), 500); }; $('#nMestre', c).oninput = (e) => { notasMestre = e.target.value; salvar(); }; }
}
/* --- Magias (SRD) --- */
/* ===================== grimório (SRD em português) ===================== */
const ATR_CONJ = { Mago: 'arc', Clérigo: 'fe', Druida: 'sab', Patrulheiro: 'sab', Bardo: 'car', Bruxo: 'arc', Feiticeiro: 'arc', Paladino: 'fe' };
const FX_DANO = { fogo: 'fogo', frio: 'gelo', elétrico: 'raio', ácido: 'acido', veneno: 'acido', necrótico: 'sombra', psíquico: 'sombra', radiante: 'luz', energia: 'arcano', trovejante: 'impacto', concussão: 'impacto', cortante: 'corte', perfurante: 'estocada' };
const COR_DANO = { fogo: '#FF6A1F', frio: '#5CC8FF', elétrico: '#6DB8FF', ácido: '#7CFF3A', veneno: '#7CFF3A', necrótico: '#8A3DF0', psíquico: '#D06BFF', radiante: '#FFD86B', energia: '#9B6BFF', trovejante: '#FFB547' };
const NOME_ATR = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma', fe: 'Fé', arc: 'Arcano', men: 'Mente' };
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const magiaPor = (i) => GRIMORIO.find((m) => m.i === i);
function conjurador(f) {
  if (!f) return null; const pb = 2 + Math.floor((Math.max(1, +f.nivel || 1) - 1) / 4); const at = ATR_CONJ[f.classe] || f.atrMagia || 'int'; const m = modA(f, at);
  return { at, semMagia: !ATR_CONJ[f.classe] && !CLASSES.includes(f.classe) && !f.atrMagia, mod: m, pb, cd: 8 + pb + m, atq: pb + m, nivel: +f.nivel || 1 };
}
function fichaDoToken(t) { return t && t.fichaId ? S.fichas[t.fichaId] : null; }
function minhaFicha() { const t = S.tokens.find((x) => x.id === tokSel && (x.dono === eu.id || ehMestre()) && x.fichaId); if (t) return S.fichas[t.fichaId]; if (fichaAberta && S.fichas[fichaAberta] && (S.fichas[fichaAberta].dono === eu.id || ehMestre())) return S.fichas[fichaAberta]; return Object.values(S.fichas).find((f) => f.dono === eu.id) || null; }
function tokenDaFicha(f) { return f && S.tokens.find((t) => t.fichaId === f.id); }
function danoMagia(m, circ, cj) {
  let d = null;
  if (m.ds) { const ks = Object.keys(m.ds).map(Number).sort((a, b) => a - b); const k = ks.filter((x) => x <= circ).pop() ?? ks[0]; d = m.ds[k]; }
  else if (m.dn) { const ks = Object.keys(m.dn).map(Number).sort((a, b) => a - b); const k = ks.filter((x) => x <= (cj ? cj.nivel : 1)).pop() ?? ks[0]; d = m.dn[k]; }
  return d ? d.replace(/MOD/g, String(cj ? cj.mod : 0)).replace(/\s/g, '').replace(/\+-/g, '-') : null;
}
function curaMagia(m, circ, cj) { if (!m.cura) return null; const ks = Object.keys(m.cura).map(Number).sort((a, b) => a - b); const k = ks.filter((x) => x <= circ).pop() ?? ks[0]; return m.cura[k].replace(/MOD/g, String(cj ? cj.mod : 0)).replace(/\s/g, '').replace(/\+-/g, '-'); }
// texto com negrito, listas, tabelas e dados clicáveis
function textoMagia(linhas) {
  let h = '', tab = null, lista = false; const fecha = () => { if (tab) { h += `<table class="tb-mg">${tab.join('')}</table>`; tab = null; } if (lista) { h += '</ul>'; lista = false; } };
  const fmt = (t) => esc(t).replace(/\*\*\*(.+?)\*\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\b(\d+d\d+(?:\s*[+−-]\s*\d+)?)\b/g, (x) => `<button class="dado-tx" data-rd="${x.replace(/\s/g, '').replace('−', '-')}">${x}</button>`);
  linhas.forEach((l) => {
    if (/^\|/.test(l)) { if (/^\|[-\s|]+\|$/.test(l)) return; if (lista) { h += '</ul>'; lista = false; } const cel = l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()); tab = tab || []; tab.push(`<tr>${cel.map((x) => (tab.length ? `<td>${fmt(x)}</td>` : `<th>${fmt(x)}</th>`)).join('')}</tr>`); return; }
    if (/^- /.test(l)) { if (tab) fecha(); if (!lista) { h += '<ul>'; lista = true; } h += `<li>${fmt(l.slice(2))}</li>`; return; }
    fecha(); if (/^#+\s/.test(l)) h += `<h5>${fmt(l.replace(/^#+\s/, ''))}</h5>`; else if (l.trim()) h += `<p>${fmt(l)}</p>`;
  });
  fecha(); return h;
}
let mgFiltro = { q: '', nv: '', cl: '', es: '', fic: false }, mgAberta = null;
function abaMagias(c) {
  const f = minhaFicha(); const cj = conjurador(f); const minhas = new Set((f && f.magias) || []);
  const ESCs = [...new Set(GRIMORIO.map((m) => m.e))].sort();
  c.innerHTML = `<div class="sec"><div class="cab"><h3>Grimório</h3><span class="mut">${GRIMORIO.length} magias</span></div>
    ${f ? `<div class="conj"><img src="${esc(retratoDe(f))}" alt=""><div><b>${esc(f.nome)}</b><small>${esc(f.classe)} ${f.nivel} · conjura com ${NOME_ATR[cj.at]}</small></div><span class="chip">CD ${cj.cd}</span><span class="chip">Ataque ${sinal(cj.atq)}</span></div>` : '<p class="mut">Crie uma ficha para lançar magias com seus bônus e guardar as suas.</p>'}
    <input id="mgBusca" placeholder="Buscar magia (português ou inglês)" value="${esc(mgFiltro.q)}">
    <div class="grade3 mg-f"><select id="mgNivel"><option value="">Círculos</option><option value="0">Truques</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<option value="${n}">${n}º círculo</option>`).join('')}</select>
    <select id="mgClasse"><option value="">Classes</option>${Object.keys(ATR_CONJ).map((k) => `<option>${k}</option>`).join('')}</select>
    <select id="mgEscola"><option value="">Escolas</option>${ESCs.map((k) => `<option>${k}</option>`).join('')}</select></div>
    ${f ? `<label class="chk"><input type="checkbox" id="mgFic" ${mgFiltro.fic ? 'checked' : ''} style="width:auto"> Só as magias de ${esc(f.nome)} (${minhas.size})</label>` : ''}
    <div id="mgLista" class="lista"></div>
    <p class="aviso">Magias do SRD 5.1 (Wizards of the Coast, CC BY 4.0), traduzidas para o português pela Mindspyre.</p></div>`;
  $('#mgNivel', c).value = mgFiltro.nv; $('#mgClasse', c).value = mgFiltro.cl; $('#mgEscola', c).value = mgFiltro.es;
  const lista = $('#mgLista', c);
  const filtrar = () => {
    mgFiltro = { q: $('#mgBusca', c).value, nv: $('#mgNivel', c).value, cl: $('#mgClasse', c).value, es: $('#mgEscola', c).value, fic: $('#mgFic', c) ? $('#mgFic', c).checked : false };
    const q = semAcento(mgFiltro.q);
    const r = GRIMORIO.filter((m) => (!q || semAcento(m.n).includes(q) || m.en.toLowerCase().includes(q)) && (mgFiltro.nv === '' || m.l === +mgFiltro.nv) && (!mgFiltro.cl || m.cl.includes(mgFiltro.cl)) && (!mgFiltro.es || m.e === mgFiltro.es) && (!mgFiltro.fic || minhas.has(m.i)));
    lista.innerHTML = r.slice(0, 120).map((m) => `<details class="magia" data-i="${m.i}" ${mgAberta === m.i ? 'open' : ''} style="--esc:${COR_DANO[m.dt] || (m.cura ? '#3FD8A8' : '#C9D6DF')}"><summary><span><b>${esc(m.n)}</b>${minhas.has(m.i) ? ' <em class="estrela">★</em>' : ''}<small class="en">${esc(m.en)}</small></span><small>${m.l ? m.l + 'º círculo' : 'Truque'} · ${esc(m.e)}${m.conc ? ' · C' : ''}${m.rit ? ' · R' : ''}</small></summary><div class="corpo"></div></details>`).join('') + (r.length > 120 ? `<p class="mut">Mostrando 120 de ${r.length}. Refine a busca.</p>` : '') || '<p class="mut">Nenhuma magia encontrada.</p>';
    $$('details', lista).forEach((d) => { d.ontoggle = () => { if (d.open) { mgAberta = d.dataset.i; montarMagia(d); } else if (mgAberta === d.dataset.i) mgAberta = null; }; if (d.open) montarMagia(d); });
  };
  const montarMagia = (d) => {
    const m = magiaPor(d.dataset.i); const corpo = $('.corpo', d); const f = minhaFicha(); const cj = conjurador(f); const temSup = m.l > 0 && (m.ds || m.cura || m.sup);
    corpo.innerHTML = `<div class="mg-meta"><span><em>Tempo</em>${esc(m.t)}</span><span><em>Alcance</em>${esc(m.a)}${m.area ? ` (${({ circulo: 'raio', cone: 'cone', cubo: 'cubo', linha: 'linha' })[m.area[0]]} de ${String(Math.round(m.area[1] * 3) / 10).replace('.', ',')} m)` : ''}</span><span><em>Componentes</em>${m.c.split('').join(', ')}</span><span><em>Duração</em>${m.conc ? 'Concentração, ' : ''}${esc(m.d)}</span></div>
      ${m.m ? `<p class="mut mg-mat">Material: ${esc(m.m)}</p>` : ''}
      ${textoMagia(m.desc)}${m.sup ? `<div class="mg-sup"><b>Em círculos superiores.</b> ${textoMagia(m.sup)}</div>` : ''}
      <p class="mut">${esc(m.cl.join(', '))}${m.rit ? ' · pode ser conjurada como ritual' : ''}</p>
      <div class="linha2 mg-acoes">${temSup ? `<select class="mg-circ" style="flex:none;width:130px">${[m.l, 2, 3, 4, 5, 6, 7, 8, 9].filter((v, i, a) => v >= m.l && a.indexOf(v) === i).map((n) => `<option value="${n}">${n}º círculo</option>`).join('')}</select>` : ''}
      <button class="btn p mg-lancar">${svgFx(fxMagia(m))} Lançar</button>${f ? `<button class="btn mg-fic">${(f.magias || []).includes(m.i) ? '★ Na ficha' : '☆ Pôr na ficha'}</button>` : ''}</div>`;
    $$('[data-rd]', corpo).forEach((b) => (b.onclick = () => rolar(b.dataset.rd, { rotulo: `${m.n}` })));
    $('.mg-lancar', corpo).onclick = () => lancarMagia(m, $('.mg-circ', corpo) ? +$('.mg-circ', corpo).value : m.l);
    if ($('.mg-fic', corpo)) $('.mg-fic', corpo).onclick = () => { const a = S.fichas[f.id]; const set = new Set(a.magias || []); set.has(m.i) ? set.delete(m.i) : set.add(m.i); a.magias = [...set]; fazer({ k: 'ficha', f: { ...a } }); toast(set.has(m.i) ? `${m.n} entrou na ficha de ${a.nome}.` : `${m.n} saiu da ficha.`); abaMagias(c); };
  };
  ['#mgBusca'].forEach((k) => ($(k, c).oninput = filtrar)); ['#mgNivel', '#mgClasse', '#mgEscola', '#mgFic'].forEach((k) => $(k, c) && ($(k, c).onchange = filtrar));
  filtrar();
}
function fxMagia(m) { if (m.cura) return 'cura'; if (m.dt) return FX_DANO[m.dt] || 'arcano'; return 'luz'; }
// lança a magia a partir do token do personagem: ataque, teste de resistência, área ou cura
function lancarMagia(m, circ, tokForcado) {
  const f = tokForcado ? fichaDoToken(tokForcado) : minhaFicha(); const t = tokForcado || tokenDaFicha(f) || (tokSel && S.tokens.find((x) => x.id === tokSel && podeMover(x)));
  if (!t) return toast('Coloque o personagem no mapa (ou selecione um token seu) para lançar a magia.');
  const cj = conjurador(f) || { mod: 0, pb: 2, cd: 12, atq: 4, nivel: 1, at: 'int' }; const quem = t.nome; const fx = fxMagia(m); const dano = danoMagia(m, circ, cj); const cura = curaMagia(m, circ, cj);
  const rotulo = `${quem} · ${m.n}${m.l && circ > m.l ? ` (${circ}º círculo)` : ''}`;
  const rolarDano = () => { if (dano) setTimeout(() => rolar(dano, { rotulo: `${rotulo} · dano${m.dt ? ' ' + m.dt : ''}`, semAnim: true }), 260); };
  if (window.innerWidth <= 900) { $('#painel').classList.add('fechado'); recolherTokInfo(); }
  if (m.area && m.area[0] && !m.atk && (m.cd || dano)) {
    ferramenta = 'area'; opc.areaTipo = m.area[0]; opc.areaPes = m.area[1]; opc.areaCor = COR_DANO[m.dt] || '#9B6BFF'; opc.magia = { m, rolarDano, rotulo, cj, resolver: (a) => { const alvos = tokensNaArea(a, t.id); if (m.cd) resolverTR(rotulo, alvos, m, cj.cd, dano); else rolarDano(); } }; montarFerramentas(); montarOpcoes();
    toast(`${m.n}: arraste no mapa para posicionar a área${m.cd ? ` · TR de ${NOME_ATR[m.cd[0]]} CD ${cj.cd}` : ''}`); return;
  }
  if (cura) return pedirAlvo(t, 'cura', m.n, (alvo) => setTimeout(() => curarAlvo(rotulo, alvo, cura), 300));
  if (m.atk) return pedirAlvo(t, fx, m.n, (alvo) => resolverAtaque(rotulo, alvo, cj.atq, dano));
  if (m.cd) return pedirAlvo(t, fx, m.n, (alvo) => resolverTR(rotulo, [alvo], m, cj.cd, dano));
  if (m.a === 'Pessoal') { tocarFxEm(t, fx === 'luz' ? 'luz' : fx); toast(`${quem} conjurou ${m.n}.`); return; }
  pedirAlvo(t, fx, m.n, (alvo) => toast(`${quem} conjurou ${m.n} em ${alvo.nome}.`));
}
function tocarFxEm(t, fx) { dispararFx(t.id, t.id, fx === 'luz' ? 'cura' : fx); }
/* ===================== entrada ===================== */
const CENA = `<svg class="cena" viewBox="0 0 560 280" role="img" aria-label="Ilustração: castelo sob a lua, círculo de runas e um dado de vinte faces brilhando">
<defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B0F63"/><stop offset=".6" stop-color="#4A1A8C"/><stop offset="1" stop-color="#C23BFF"/></linearGradient>
<radialGradient id="lua" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6DA"/><stop offset=".55" stop-color="#FFE6A8"/><stop offset="1" stop-color="#FFE6A8" stop-opacity="0"/></radialGradient>
<linearGradient id="d20a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6FD8"/><stop offset="1" stop-color="#6A1FD9"/></linearGradient>
<radialGradient id="brilho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#17E9D5" stop-opacity=".55"/><stop offset="1" stop-color="#17E9D5" stop-opacity="0"/></radialGradient>
<clipPath id="moldura"><rect width="560" height="280" rx="26"/></clipPath></defs>
<g clip-path="url(#moldura)"><rect width="560" height="280" fill="url(#ceu)"/>
<g fill="#fff" opacity=".8"><circle cx="60" cy="40" r="1.4"/><circle cx="130" cy="22" r="1"/><circle cx="210" cy="56" r="1.2"/><circle cx="300" cy="28" r="1"/><circle cx="350" cy="70" r="1.4"/><circle cx="480" cy="30" r="1.2"/><circle cx="530" cy="80" r="1"/><circle cx="25" cy="110" r="1"/></g>
<circle cx="420" cy="78" r="70" fill="url(#lua)" opacity=".55"/><circle cx="420" cy="78" r="32" fill="#FFF3D2"/><circle cx="410" cy="70" r="6" fill="#F3DFAE"/><circle cx="430" cy="90" r="4" fill="#F3DFAE"/>
<path d="M0 200 L70 140 L120 175 L190 110 L260 170 L330 125 L400 180 L470 130 L560 190 V280 H0Z" fill="#3A1475"/>
<path d="M0 225 L90 180 L160 210 L240 170 L320 215 L410 185 L500 220 L560 205 V280 H0Z" fill="#26094F"/>
<g fill="#160533"><rect x="78" y="128" width="20" height="80"/><rect x="74" y="120" width="28" height="10"/><path d="M74 120l14-22 14 22z"/><rect x="98" y="160" width="62" height="48"/><rect x="160" y="140" width="22" height="68"/><path d="M156 140l15-24 15 24z"/><path d="M98 160h62v-8H98z"/><rect x="118" y="186" width="20" height="22" rx="10"/></g>
<g fill="#FFB547"><rect x="84" y="140" width="6" height="9" rx="2"/><rect x="166" y="156" width="6" height="9" rx="2"/><rect x="108" y="170" width="5" height="7" rx="2"/><rect x="145" y="170" width="5" height="7" rx="2"/></g>
<path d="M0 280 L0 250 Q140 228 280 245 T560 240 V280Z" fill="#12062B"/>
<g transform="translate(330 196)"><ellipse rx="92" ry="22" fill="url(#brilho)"/><ellipse rx="74" ry="16" fill="none" stroke="#17E9D5" stroke-width="2" opacity=".9"/><ellipse rx="56" ry="11" fill="none" stroke="#17E9D5" stroke-width="1.2" stroke-dasharray="4 5" opacity=".8"/>
<g fill="#7CF5E8" font-family="Urbanist,Arial" font-weight="800" font-size="10" text-anchor="middle" opacity=".9"><text x="-62" y="4">ᚱ</text><text x="62" y="4">ᚢ</text><text x="0" y="-12">ᚾ</text><text x="0" y="18">ᚨ</text></g></g>
<g transform="translate(330 120)"><ellipse cy="78" rx="30" ry="6" fill="#000" opacity=".35"/>
<path d="M0 -50 L43 -25 L43 25 L0 50 L-43 25 L-43 -25Z" fill="url(#d20a)" stroke="#FFD6F5" stroke-width="2"/>
<path d="M0 -50 L-24 6 L24 6Z M-43 -25 L-24 6 M43 -25 L24 6 M-24 6 L0 50 L24 6 M-43 25 L-24 6 M43 25 L24 6" fill="none" stroke="#FFD6F5" stroke-width="1.6" opacity=".85"/>
<path d="M0 -50 L-24 6 L24 6Z" fill="#fff" opacity=".14"/><text y="-6" text-anchor="middle" font-family="Urbanist,Arial" font-weight="800" font-size="20" fill="#fff">20</text></g>
<g fill="#160533"><path d="M470 250 l12-46 12 46z"/><path d="M500 250 l16-60 16 60z"/><path d="M20 252 l14-50 14 50z"/></g></g></svg>`;
function telaEntrada() {
  $('#mesa').classList.add('oculto'); $('#entrada').classList.remove('oculto');
  const rec = ls.get('runa_recentes', []);
  const codHash = (location.hash || '').replace('#', '').toUpperCase();
  $('#entrada').innerHTML = `<div class="ent-box">
    <div class="ent-hero"><div class="marca"><svg viewBox="0 0 813 807"><use href="#simb"/></svg><b>MINDSPYRE <span>GAMES</span></b></div>
      <h1>Runa</h1><p class="ent-sub">mesa de RPG</p>
      <button class="btn t" id="eAbertura" style="margin:4px 0 18px"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>Ver a abertura de novo</button>
      <a class="btn t" id="eManual" href="/manual.html" target="_blank" rel="noopener" style="margin:-10px 0 18px;text-decoration:none;color:inherit"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/></svg>Manual do jogo</a>
      <p>Mapas jogáveis, névoa de guerra, fichas, dados e iniciativa em um só lugar, ao vivo com o seu grupo. Compatível com a 5ª edição.</p>
      <div class="ent-tags"><span>Masmorras geradas</span><span>Névoa de guerra</span><span>Fichas 5e</span><span>Jogo solo</span></div></div>
    <div class="ent-card">
      <div><label>Seu nome</label><input id="eNome" value="${esc(eu.nome)}" placeholder="Como o grupo te chama"></div>
      <div><label>Criar mesa como mestre</label><div class="linha2"><input id="eMesa" placeholder="Nome da aventura"><button class="btn p" id="eCriar" style="flex:none">Criar</button></div><small class="ent-lic">${Licenca.valida() ? 'Licença de mestre ativa' : 'Licença de mestre: R$ 39,90 por ano · jogadores entram de graça'}</small></div>
      <div class="ou">ou</div>
      <div><label>Entrar com código</label><div class="linha2"><input id="eCod" value="${esc(codHash)}" placeholder="ABC123" autocomplete="off" style="text-transform:uppercase;letter-spacing:.14em;font-weight:800"><button class="btn t" id="eEntrar" style="flex:none">Entrar</button></div></div>
      <button class="btn" id="eSolo">Jogar sozinho neste aparelho</button>
      <div id="eNuvem"></div>
      ${rec.length ? `<div><label>Mesas recentes</label><div class="recentes">${rec.slice(0, 5).map((r) => `<button data-r="${esc(r.codigo)}" data-p="${r.papel}" data-s="${r.solo ? 1 : 0}"><span>${esc(r.nome === 'Conectando…' ? 'Mesa ' + r.codigo : r.nome)}</span><small>${r.solo ? 'solo' : r.papel === 'mestre' ? 'mestre · ' + esc(r.codigo) : 'jogador · ' + esc(r.codigo)}</small></button>`).join('')}</div></div>` : ''}
    </div></div>`;
  const nome = () => { const n = $('#eNome').value.trim(); if (!n) { toast('Digite o seu nome.'); $('#eNome').focus(); return null; } eu.nome = n; const g = ls.get('runa_eu', {}); g.nome = n; ls.set('runa_eu', { ...g, nome: n, id: g.id || eu.id }); return n; };
  $('#eCriar').onclick = () => { if (!nome()) return; const nm = $('#eMesa').value.trim() || 'Nova aventura'; Licenca.exigir(() => { const cod = gerarCodigo(); S = estadoVazio(nm, cod); entrar({ codigo: cod, papel: 'mestre' }); }); };
  $('#eSolo').onclick = () => { if (!nome()) return; const cod = 'SOLO' + gerarCodigo().slice(0, 4); S = estadoVazio('Aventura solo', cod); entrar({ codigo: cod, papel: 'mestre', solo: true }); };
  $('#eEntrar').onclick = () => { if (!nome()) return; const cod = $('#eCod').value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(cod)) return toast('O código tem 6 letras ou números.'); S = null; entrar({ codigo: cod, papel: 'jogador' }); };
  listarNuvem();
  $('#eAbertura').onclick = () => abertura(() => { const n = $('#eNome'); if (n) n.focus(); });
  $('#eMesa').onkeydown = (e) => { if (e.key === 'Enter') $('#eCriar').click(); };
  $('#eCod').onkeydown = (e) => { if (e.key === 'Enter') $('#eEntrar').click(); };
  $('#eCod').oninput = (e) => { const v = e.target.value; const c = extrairCodigo(v); if (c !== v) e.target.value = c; };
  $$('[data-r]').forEach((b) => (b.onclick = () => {
    if (!nome()) return; const cod = b.dataset.r, papel = b.dataset.p, solo = b.dataset.s === '1';
    if (papel === 'mestre') { const s = ls.get('runa_mesa_' + cod, null); if (!s) { if (!solo && Nuvem.ligada()) return abrirDaNuvem(cod); return toast('Esta mesa não está mais salva neste aparelho.'); } const ir = () => { S = s; entrar({ codigo: cod, papel, solo }); }; if (solo) ir(); else Licenca.exigir(ir); }
    else { S = null; entrar({ codigo: cod, papel }); }
  }));
}
// lista "Minhas mesas na nuvem" na tela de entrada (só com a conta de mestre logada)
function listarNuvem() {
  const box = $('#eNuvem'); if (!box) return;
  if (!Nuvem.ligada()) { box.innerHTML = ''; return; }
  box.innerHTML = '<label>Minhas mesas na nuvem</label><p class="mut" style="margin:0">Carregando…</p>';
  Nuvem.migrar().catch(() => {}).then(() => Nuvem.listar()).then((ms) => {
    if (!$('#eNuvem')) return;
    if (!ms.length) { box.innerHTML = '<label>Minhas mesas na nuvem</label><p class="mut" style="margin:0">As mesas que você criar como mestre ficam salvas aqui e abrem em qualquer aparelho.</p>'; return; }
    const quando = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    box.innerHTML = `<label>Minhas mesas na nuvem</label><div class="recentes">${ms.slice(0, 8).map((m) => `<button data-nv="${esc(m.codigo)}"><span>${esc(m.nome || 'Mesa ' + m.codigo)}</span><small>${esc(m.codigo)} · ${quando(m.atualizado_em)}</small></button>`).join('')}</div>`;
    $$('[data-nv]', box).forEach((b) => (b.onclick = () => { const n = $('#eNome').value.trim(); if (!n) { toast('Digite o seu nome.'); $('#eNome').focus(); return; } eu.nome = n; abrirDaNuvem(b.dataset.nv); }));
  }).catch(() => { if ($('#eNuvem')) box.innerHTML = '<label>Minhas mesas na nuvem</label><p class="mut" style="margin:0">Não foi possível carregar agora.</p>'; });
}
// abre a mesa salva na nuvem: baixa para este aparelho e entra como mestre
function abrirDaNuvem(cod) {
  Licenca.exigir(() => {
    toast('Abrindo a mesa da nuvem…');
    Nuvem.baixar(cod).then((st) => { S = st; entrar({ codigo: cod, papel: 'mestre' }); })
      .catch((e) => toast((e && e.erro) || 'Não foi possível abrir a mesa da nuvem agora.'));
  });
}
function entrar(m) {
  Som.ambiente(false); MESA = m; eu.id = idPara(m.codigo, m.papel); sincronizado = false; cam.ajustada = false; endireitarCam(); tokSel = null; fichaAberta = null; aba = 'mesa'; logPrivado.length = 0;
  if (m.papel === 'mestre') {
    S.mestre = eu.id; notasMestre = ls.get('runa_nm_' + m.codigo, '') || '';
    const im = ls.get('runa_img_' + m.codigo, null); imgMapa = null; imgDataURL = null;
    if (im && S.mapa.tipo === 'imagem' && im.ver === S.mapa.imgVer) carregarImagemMapa(im.d, false);
    prepararMapa(); salvar();
  } else { S = estadoVazio('Conectando…', m.codigo); S.mestre = '?'; }
  const rec0 = ls.get('runa_recentes', []); const ant = rec0.find((r) => r.codigo === m.codigo); const nomeRec = S.nome === 'Conectando…' ? (ant && ant.nome && ant.nome !== 'Conectando…' ? ant.nome : 'Mesa ' + m.codigo) : S.nome;
  const rec = rec0.filter((r) => r.codigo !== m.codigo); rec.unshift({ codigo: m.codigo, nome: nomeRec, papel: m.papel, solo: !!m.solo, ts: Date.now() }); ls.set('runa_recentes', rec.slice(0, 8));
  history.replaceState(null, '', location.pathname + (m.solo ? '' : '#' + m.codigo));
  montarMesa(); rede.iniciar(m.codigo); Visita.mesa();
  if (m.papel === 'jogador') abrirAba('fichas');
}
function sair() { if (MESA && S && ehMestre() && !MESA.solo) Nuvem.agora(S, notasMestre, imgDataURL); rede.parar(); clearInterval(helloT); clearInterval(hbT); MESA = null; S = null; history.replaceState(null, '', location.pathname); $('#mesa').innerHTML = ''; telaEntrada(); }
// guarda o nome da mesa nos recentes quando o jogador sincroniza
setInterval(() => { if (MESA && S && MESA.papel === 'jogador' && sincronizado) { const rec = ls.get('runa_recentes', []); const r = rec.find((x) => x.codigo === MESA.codigo); if (r && r.nome !== S.nome) { r.nome = S.nome; ls.set('runa_recentes', rec); } } }, 4000);

document.addEventListener('pointerdown', () => Som.destravar(), { once: true });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modoGiro) { alternarModoGiro(false); return; } if (e.key === 'Escape' && modoEsticar) { alternarModoEsticar(false); return; } if (e.key === 'Escape' && alvoModo) { cancelarAlvo(); toast('Ataque cancelado.'); } });
/* ===================== versão nova ===================== */
// o build grava a versão em /versao.json; se mudar, aparece "Nova versão · Atualizar" ao lado do "Ao vivo"
let versaoNova = false;
function conferirVersao() {
  if (window.RUNA_PREVIA || !window.RUNA_VERSAO) return;
  fetch('/versao.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j) => {
    if (!j.v || j.v === window.RUNA_VERSAO || versaoNova) return;
    if (!MESA) { location.reload(); return; } // fora da mesa, atualiza sem perguntar
    versaoNova = true; const b = $('#btVersao'); if (b) b.classList.remove('oculto');
    toast('Saiu uma versão nova do Runa. Toque em Atualizar no topo.');
  }).catch(() => {});
}
function atualizarVersao() {
  if (MESA) { try { sessionStorage.setItem('runa_voltar', JSON.stringify(MESA)); } catch {} if (S && ehMestre()) ls.set('runa_mesa_' + S.codigo, S); }
  location.reload();
}
// depois de atualizar, volta direto para a mesa em que estava
function voltarParaMesa() {
  let m = null; try { m = JSON.parse(sessionStorage.getItem('runa_voltar') || 'null'); sessionStorage.removeItem('runa_voltar'); } catch {}
  if (!m) return false;
  if (m.papel === 'mestre') { const s_ = ls.get('runa_mesa_' + m.codigo, null); if (!s_) return false; S = s_; } else S = null;
  entrar(m); return true;
}
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#btVersao')) atualizarVersao(); });
setInterval(conferirVersao, 120000); document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirVersao(); });
/* ===================== contador de visitas (só o autor vê, no painel do Opus) ===================== */
// Manda só um código aleatório do navegador; sem nome, e-mail ou IP. Conta uma visita por sessão e
// "entrou numa mesa" uma vez por dia. Não roda fora do site oficial (prévias e testes não contam).
const Visita = (() => {
  const API = 'https://opus.mindspyre.com/api/visita';
  const ativo = () => location.hostname === 'runa.mindspyre.com' && !window.RUNA_PREVIA;
  const dia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  function vid() {
    let v = ls.get('ms_vid', null);
    if (typeof v !== 'string' || !/^[a-z0-9]{16,40}$/.test(v)) {
      const b = new Uint8Array(20); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.random() * 256; });
      v = Array.from(b, (x) => (x % 36).toString(36)).join(''); ls.set('ms_vid', v);
    }
    return v;
  }
  function enviar(ev) {
    try { fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ app: 'runa', vid: vid(), ev }) }).catch(() => {}); } catch (e) {}
  }
  return {
    abriu() { if (!ativo()) return; try { if (sessionStorage.getItem('ms_vis') === dia()) return; sessionStorage.setItem('ms_vis', dia()); } catch (e) {} enviar('visita'); },
    mesa() { if (!ativo() || ls.get('ms_vis_mesa', '') === dia()) return; ls.set('ms_vis_mesa', dia()); enviar('mesa'); },
  };
})();
window.addEventListener('DOMContentLoaded', () => { Visita.abriu(); telaEntrada(); if (voltarParaMesa()) { requestAnimationFrame(desenhar); setTimeout(conferirVersao, 5000); return; } abertura(() => { const n = $('#eNome'); if (n) n.focus(); }); setTimeout(conferirVersao, 5000); requestAnimationFrame(desenhar); if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.RUNA_PREVIA) navigator.serviceWorker.register('/sw.js').catch(() => {}); });

// ao fechar a aba ou trocar de app, manda o que faltar para a nuvem
document.addEventListener('visibilitychange', () => { if (document.hidden && MESA && S && ehMestre() && !MESA.solo) Nuvem.agora(S, notasMestre, imgDataURL); });
