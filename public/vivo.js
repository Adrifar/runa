// Mapa vivo: o mestre pinta áreas (água, lava, fogo, névoa, magia) sobre qualquer mapa e o Runa anima essas áreas.
// Traços guardados em coordenadas normalizadas (u, v, raio relativo à largura) para valer em qualquer escala.
const Vivo = (() => {
  const TIPOS = ['agua', 'lava', 'fogo', 'nevoa', 'magia'];
  const NOMES = { agua: 'Água', lava: 'Lava', fogo: 'Fogo', nevoa: 'Névoa', magia: 'Magia', apagar: 'Borracha' };
  const COR = { agua: '#4FC3E8', lava: '#FF5A1F', fogo: '#FFB547', nevoa: '#C9D6DF', magia: '#B07CFF', apagar: '#FF4D6D' };
  let chave = '', Q = 0.5, mascaras = {}, brilhos = {}, caixas = {}, pontos = {}, tmp = null, parts = [];
  const tex = {};

  // ruído de valor periódico (azulejável) com várias oitavas
  function ruidoTile(N, base, oit) {
    const camadas = []; for (let o = 0; o < oit; o++) { const n = base << o; const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); camadas.push([n, g]); }
    const out = new Float32Array(N * N); const sm = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, amp = 1, tot = 0;
      for (const [n, g] of camadas) { const fx = x / N * n, fy = y / N * n; const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0); const a = g[(y0 % n) * n + (x0 % n)], b = g[(y0 % n) * n + ((x0 + 1) % n)], c = g[((y0 + 1) % n) * n + (x0 % n)], d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)]; v += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty); tot += amp; amp *= 0.5; }
      out[y * N + x] = v / tot;
    }
    return out;
  }
  function textura(nome) {
    if (tex[nome]) return tex[nome];
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); const im = x.createImageData(N, N); const d = im.data;
    if (nome === 'causticas') { const n = ruidoTile(N, 4, 3), m = ruidoTile(N, 6, 2); for (let i = 0; i < N * N; i++) { const r = 1 - Math.abs(n[i] * 2 - 1), s = 1 - Math.abs(m[i] * 2 - 1); const v = Math.pow(Math.max(r, s * 0.9), 7); d[i * 4] = 170 * v; d[i * 4 + 1] = 240 * v; d[i * 4 + 2] = 255 * v; d[i * 4 + 3] = 255; } }
    if (nome === 'lava') { const n = ruidoTile(N, 4, 4), m = ruidoTile(N, 8, 2); for (let i = 0; i < N * N; i++) { const r = Math.pow(1 - Math.abs(n[i] * 2 - 1), 5), v = Math.min(1, r * 0.95 + m[i] * 0.22); const cor = v < 0.3 ? [28 + v * 200, 4, 2] : v < 0.55 ? [88 + (v - 0.3) * 480, 10 + (v - 0.3) * 80, 3] : v < 0.78 ? [208 + (v - 0.55) * 200, 30 + (v - 0.55) * 380, 6] : [255, 118 + (v - 0.78) * 520, 20 + (v - 0.78) * 500]; d[i * 4] = cor[0]; d[i * 4 + 1] = Math.min(255, cor[1]); d[i * 4 + 2] = Math.min(255, cor[2]); d[i * 4 + 3] = 255; } }
    if (nome === 'fumaca') { const n = ruidoTile(N, 4, 4); for (let i = 0; i < N * N; i++) { const v = Math.max(0, n[i] - 0.35) / 0.65; d[i * 4] = 215; d[i * 4 + 1] = 228; d[i * 4 + 2] = 232; d[i * 4 + 3] = 255 * Math.pow(v, 1.4); } }
    x.putImageData(im, 0, 0); return (tex[nome] = c);
  }

  // recria as máscaras quando os traços ou o tamanho do mapa mudam
  function preparar(tracos, mw, mh, extra) {
    const k = (extra ? extra.id : '') + mw + 'x' + mh + ':' + (tracos ? tracos.length : 0) + ':' + (tracos && tracos.length ? JSON.stringify(tracos[tracos.length - 1]) : '');
    if (k === chave) return; chave = k; mascaras = {}; brilhos = {}; caixas = {}; pontos = {}; parts = [];
    if ((!tracos || !tracos.length) && !extra) return; tracos = tracos || [];
    Q = Math.min(1, 1800 / Math.max(mw, mh)); const W = Math.ceil(mw * Q), H = Math.ceil(mh * Q);
    const cru = {}; TIPOS.forEach((t) => { const c = document.createElement('canvas'); c.width = W; c.height = H; cru[t] = c; });
    tracos.forEach((s) => {
      const x = s.u * mw * Q, y = s.v * mh * Q, r = Math.max(2, s.r * mw * Q);
      if (s.k === 'apagar') TIPOS.forEach((t) => { const g = cru[t].getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      else if (cru[s.k]) { const g = cru[s.k].getContext('2d'); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    });
    // animações nativas do mapa entram depois dos traços: a borracha só apaga o que o mestre pintou
    if (extra) Object.entries(extra.masc || {}).forEach(([t, im]) => { if (cru[t]) { const g = cru[t].getContext('2d'); g.globalCompositeOperation = 'source-over'; g.drawImage(im, 0, 0, W, H); } });
    TIPOS.forEach((t) => {
      const c = cru[t], g = c.getContext('2d'); const dados = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1; const amostra = [];
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (dados[(y * W + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; amostra.push([x / Q, y / Q]); }
      if (x1 < 0) return;
      const pad = 12; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
      const m = document.createElement('canvas'); m.width = W; m.height = H; const mg = m.getContext('2d'); mg.filter = `blur(${Math.max(2, 6 * Q * 2)}px)`; mg.drawImage(c, 0, 0); mascaras[t] = m;
      const b = document.createElement('canvas'); b.width = W; b.height = H; const bg = b.getContext('2d'); bg.filter = `blur(${Math.max(6, 26 * Q * 2)}px)`; bg.drawImage(c, 0, 0); bg.filter = 'none'; bg.globalCompositeOperation = 'source-in'; bg.fillStyle = t === 'lava' ? '#FF4A10' : t === 'fogo' ? '#FF8A2A' : t === 'magia' ? '#9B6BFF' : t === 'agua' ? '#3FB8E0' : '#C9D6DF'; bg.fillRect(0, 0, W, H); brilhos[t] = b;
      caixas[t] = [x0 / Q, y0 / Q, (x1 - x0) / Q, (y1 - y0) / Q];
      for (let i = amostra.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [amostra[i], amostra[j]] = [amostra[j], amostra[i]]; } pontos[t] = amostra.slice(0, 600);
    });
  }

  function tela(w, h) { if (!tmp) tmp = document.createElement('canvas'); if (tmp.width < w || tmp.height < h) { tmp.width = Math.max(tmp.width, w); tmp.height = Math.max(tmp.height, h); } const g = tmp.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none'; g.clearRect(0, 0, w, h); return g; }
  function padrao(g, img, ox, oy, esc, alfa, modo) { g.save(); g.globalAlpha = alfa; g.globalCompositeOperation = modo || 'source-over'; const p = g.createPattern(img, 'repeat'); g.scale(esc, esc); g.translate(ox % 256, oy % 256); g.fillStyle = p; g.fillRect(-256, -256, g.canvas.width / esc + 512, g.canvas.height / esc + 512); g.restore(); }
  function recortar(g, t, bx, by, w, h) { g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(mascaras[t], -bx * Q, -by * Q); g.globalCompositeOperation = 'source-over'; }

  function desenhar(ctx, t, base, mw, mh, visivel) {
    if (!Object.keys(mascaras).length) return false;
    for (const k of TIPOS) {
      if (!mascaras[k]) continue; const [bx, by, bw, bh] = caixas[k]; const w = Math.ceil(bw * Q), h = Math.ceil(bh * Q); if (w < 2 || h < 2) continue;
      if (k === 'agua' && base) {
        const g = tela(w, h); const sb = (base.naturalWidth || base.videoWidth || base.width) / mw; const passo = 2;
        for (let y = 0; y < h; y += passo) { const wy = by + y / Q; const dx = Math.sin(wy * 0.045 + t * 0.0016) * 5 + Math.sin(wy * 0.11 - t * 0.0027) * 2.2; g.drawImage(base, (bx + dx) * sb, wy * sb, bw * sb, (passo / Q) * sb, 0, y, w, passo); }
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,70,100,.14)'; g.fillRect(0, 0, w, h);
        padrao(g, textura('causticas'), t * 0.012 - bx * Q, t * 0.007 - by * Q, 0.9, 0.22, 'lighter');
        padrao(g, textura('causticas'), -t * 0.009 - bx * Q, t * 0.011 - by * Q, 1.35, 0.16, 'lighter');
        recortar(g, k, bx, by, w, h); ctx.drawImage(tmp, 0, 0, w, h, bx, by, bw, bh);
      }
      if (k === 'lava') {
        const pul = 0.5 + 0.5 * Math.sin(t / 900);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + 0.15 * pul; ctx.drawImage(brilhos[k], 0, 0, mw, mh); ctx.restore();
        const g = tela(w, h); padrao(g, textura('lava'), t * 0.004 - bx * Q, t * 0.0015 - by * Q, 1.8, 1); padrao(g, textura('lava'), -t * 0.003 - bx * Q, t * 0.004 - by * Q, 1.2, 0.3 + 0.12 * pul, 'lighter');
        recortar(g, k, bx, by, w, h); ctx.save(); ctx.globalAlpha = 0.92; ctx.drawImage(tmp, 0, 0, w, h, bx, by, bw, bh); ctx.restore();
      }
      if (k === 'fogo') { const fl = 0.55 + 0.25 * Math.sin(t / 90) * Math.sin(t / 37 + 1) + 0.1 * Math.random(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * fl; ctx.drawImage(brilhos[k], 0, 0, mw, mh); ctx.globalAlpha = 0.25 * fl; ctx.drawImage(mascaras[k], 0, 0, mw, mh); ctx.restore(); }
      if (k === 'magia') { const pul = 0.5 + 0.5 * Math.sin(t / 600); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.35 * pul; ctx.drawImage(brilhos[k], 0, 0, mw, mh); ctx.restore(); }
      if (k === 'nevoa') { const g = tela(w, h); padrao(g, textura('fumaca'), t * 0.01 - bx * Q, t * 0.004 - by * Q, 1.6, 0.9); padrao(g, textura('fumaca'), -t * 0.006 - bx * Q, -t * 0.003 - by * Q, 1.1, 0.6); recortar(g, k, bx, by, w, h); ctx.save(); ctx.globalAlpha = 0.85; ctx.drawImage(tmp, 0, 0, w, h, bx, by, bw, bh); ctx.restore(); }
    }
    // partículas: brasas da lava e do fogo, faíscas de magia, bolhas e reflexos na água
    const nasce = (k, prob, mk) => { const p = pontos[k]; if (!p || !p.length || Math.random() > prob || parts.length > 340) return; const [x, y] = p[Math.floor(Math.random() * p.length)]; if (visivel && !visivel(x, y)) return; parts.push(mk(x, y)); };
    nasce('lava', 0.55, (x, y) => ({ k: 'brasa', x, y, vx: (Math.random() - 0.5) * 0.4, vy: -0.4 - Math.random() * 0.8, v: 1, r: 1 + Math.random() * 1.8, c: '255,150,50' }));
    nasce('fogo', 0.8, (x, y) => ({ k: 'brasa', x, y, vx: (Math.random() - 0.5) * 0.5, vy: -0.7 - Math.random() * 1.1, v: 1, r: 1 + Math.random() * 2, c: '255,190,90' }));
    nasce('magia', 0.5, (x, y) => ({ k: 'faisca', x, y, vx: (Math.random() - 0.5) * 0.3, vy: -0.25 - Math.random() * 0.3, v: 1, r: 1.2 + Math.random() * 1.5, c: Math.random() < 0.5 ? '176,124,255' : '23,233,213' }));
    nasce('agua', 0.25, (x, y) => ({ k: 'reflexo', x, y, vx: 0.15, vy: 0, v: 1, r: 2 + Math.random() * 3, c: '220,250,255' }));
    if (parts.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.x += p.vx; p.y += p.vy; p.v -= p.k === 'reflexo' ? 0.02 : p.k === 'faisca' ? 0.008 : 0.011; if (p.k === 'brasa') p.vx += (Math.random() - 0.5) * 0.08;
        if (p.v <= 0) { parts.splice(i, 1); continue; }
        const a = p.k === 'reflexo' ? Math.sin(p.v * Math.PI) * 0.6 : p.v;
        if (p.k === 'reflexo') { ctx.strokeStyle = `rgba(${p.c},${a})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x - p.r * 2, p.y); ctx.lineTo(p.x + p.r * 2, p.y); ctx.stroke(); continue; }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.5); g.addColorStop(0, `rgba(${p.c},${a})`); g.addColorStop(1, `rgba(${p.c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.5, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    return true;
  }
  return { TIPOS, NOMES, COR, preparar, desenhar, temAlgo: () => Object.keys(mascaras).length > 0 };
})();
