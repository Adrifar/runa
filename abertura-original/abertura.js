// Tela de abertura animada: aurora, estrelas, montanhas, brasas, círculo de runas e título.
function abertura(aoEntrar) {
  const el = document.createElement('div'); el.id = 'abertura';
  el.innerHTML = `<canvas></canvas>
    <div class="ab-runas" aria-hidden="true"><svg viewBox="0 0 400 400"><defs><radialGradient id="abg"><stop offset="0" stop-color="#17E9D5" stop-opacity=".35"/><stop offset="1" stop-color="#17E9D5" stop-opacity="0"/></radialGradient></defs>
      <circle cx="200" cy="200" r="190" fill="url(#abg)"/>
      <g class="r1" fill="none" stroke="#17E9D5" stroke-width="2"><circle cx="200" cy="200" r="170"/><circle cx="200" cy="200" r="150" stroke-dasharray="3 9"/>${Array.from({ length: 24 }, (_, i) => `<text x="200" y="44" transform="rotate(${i * 15} 200 200)" fill="#7CF5E8" stroke="none" font-size="18" text-anchor="middle" font-family="serif">${'ᚱᚢᚾᚨᛗᛁᚾᛞᛋᛈᛃᚱᛖ'[i % 13]}</text>`).join('')}</g>
      <g class="r2" fill="none" stroke="#FFB547" stroke-width="1.6" opacity=".9"><circle cx="200" cy="200" r="118"/><path d="M200 82 L302 259 L98 259Z"/><path d="M200 318 L98 141 L302 141Z"/></g>
      <g class="r3" fill="none" stroke="#3FD8A8" stroke-width="1.4" opacity=".8"><circle cx="200" cy="200" r="82" stroke-dasharray="14 6"/><circle cx="200" cy="200" r="60"/></g></svg></div>
    <div class="ab-tx"><p class="ab-sobre">MINDSPYRE GAMES apresenta</p><h1 class="ab-titulo">${'RUNA'.split('').map((l, i) => `<span style="--i:${i}">${l}</span>`).join('')}</h1><p class="ab-sub">Mesa de RPG com mapas vivos, névoa de guerra e dados que rolam de verdade</p>
    <button class="ab-btn" id="abBtn">Começar a aventura</button><p class="ab-dica">Toque para entrar · som ligado</p></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), x = cv.getContext('2d'); let W, H, dpr; const parts = [], estrelas = []; let vivo = true, t0 = performance.now(), explosao = 0;
  const tam = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
  tam(); addEventListener('resize', tam);
  for (let i = 0; i < 220; i++) estrelas.push({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.4 + 0.3, f: Math.random() * 6 });
  const montanha = (base, amp, seed, cor, par, t) => { x.fillStyle = cor; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) { const px = (i / 40) * W; const y = H * base - (Math.sin(i * 0.9 + seed) * 0.5 + Math.sin(i * 0.37 + seed * 2) * 0.5 + 1) * amp * H * 0.5 + Math.sin(t * 0.0001 * par + i) * 0; x.lineTo(px, y); } x.lineTo(W, H); x.closePath(); x.fill(); };
  function quadro(agora) {
    if (!vivo) return; const t = agora - t0;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#020A0E'); g.addColorStop(0.55, '#06202A'); g.addColorStop(1, '#0B3038'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    estrelas.forEach((s) => { x.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 + s.f)); x.fillStyle = '#E8F6FF'; x.beginPath(); x.arc(s.x * W, s.y * H, s.r, 0, 7); x.fill(); }); x.globalAlpha = 1;
    // aurora
    x.save(); x.globalCompositeOperation = 'lighter';
    [['63,216,168', 0.22, 0], ['23,233,213', 0.18, 2], ['201,214,223', 0.08, 4]].forEach(([c, a, ph]) => {
      x.beginPath(); for (let i = 0; i <= 60; i++) { const px = (i / 60) * W; const py = H * (0.22 + 0.06 * ph / 4) + Math.sin(i * 0.25 + t * 0.0006 + ph) * H * 0.06 + Math.sin(i * 0.07 - t * 0.0003) * H * 0.05; i ? x.lineTo(px, py) : x.moveTo(px, py); }
      for (let i = 60; i >= 0; i--) { const px = (i / 60) * W; const py = H * (0.22 + 0.06 * ph / 4) + Math.sin(i * 0.25 + t * 0.0006 + ph) * H * 0.06 + Math.sin(i * 0.07 - t * 0.0003) * H * 0.05 + H * (0.16 + 0.05 * Math.sin(i * 0.3 + t * 0.001)); x.lineTo(px, py); }
      const ga = x.createLinearGradient(0, H * 0.1, 0, H * 0.5); ga.addColorStop(0, `rgba(${c},0)`); ga.addColorStop(0.4, `rgba(${c},${a})`); ga.addColorStop(1, `rgba(${c},0)`); x.fillStyle = ga; x.fill();
    });
    x.restore();
    // lua
    const lx = W * 0.78, ly = H * 0.2; const lg = x.createRadialGradient(lx, ly, 10, lx, ly, 160); lg.addColorStop(0, 'rgba(255,240,205,.5)'); lg.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = lg; x.beginPath(); x.arc(lx, ly, 160, 0, 7); x.fill(); x.fillStyle = '#FFF2D1'; x.beginPath(); x.arc(lx, ly, 34, 0, 7); x.fill();
    montanha(0.78, 0.38, 1.3, '#0A2A33', 1, t); montanha(0.86, 0.3, 4.1, '#07202A', 2, t); montanha(0.95, 0.22, 7.7, '#04151B', 3, t);
    // castelo
    const cx = W * 0.2, cb = H * 0.86; x.fillStyle = '#03101A'; [[0, 120, 24], [30, 70, 70], [100, 150, 26], [-30, 90, 20]].forEach(([dx, h, w]) => { x.fillRect(cx + dx, cb - h, w, h); x.beginPath(); x.moveTo(cx + dx - 4, cb - h); x.lineTo(cx + dx + w / 2, cb - h - 30); x.lineTo(cx + dx + w + 4, cb - h); x.fill(); });
    x.fillStyle = `rgba(255,181,71,${0.7 + 0.3 * Math.sin(t * 0.01)})`; [[8, 90], [112, 120], [-24, 70], [50, 45], [80, 45]].forEach(([dx, h]) => x.fillRect(cx + dx, cb - h, 6, 9));
    // brasas
    const nNovas = explosao ? 14 : 2; for (let i = 0; i < nNovas; i++) parts.push({ x: explosao ? W / 2 : Math.random() * W, y: explosao ? H * 0.45 : H + 10, vx: explosao ? (Math.random() - 0.5) * 9 : (Math.random() - 0.5) * 0.6, vy: explosao ? (Math.random() - 0.5) * 9 : -(0.6 + Math.random() * 1.6), v: 1, r: 1 + Math.random() * 2.4, c: Math.random() < 0.7 ? '255,150,60' : '23,233,213' });
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx + Math.sin((p.y + t * 0.05) * 0.02) * 0.4; p.y += p.vy; p.v -= explosao ? 0.012 : 0.0035; if (p.v <= 0) { parts.splice(i, 1); continue; } const gg = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4); gg.addColorStop(0, `rgba(${p.c},${p.v})`); gg.addColorStop(1, `rgba(${p.c},0)`); x.fillStyle = gg; x.beginPath(); x.arc(p.x, p.y, p.r * 4, 0, 7); x.fill(); }
    x.restore();
    if (explosao) { const k = (agora - explosao) / 900; x.fillStyle = `rgba(230,255,250,${Math.max(0, 0.7 - k)})`; x.fillRect(0, 0, W, H); }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
  const entrar = () => {
    if (explosao) return; Som.destravar(); Som.impacto(); Som.ambiente(true); explosao = performance.now(); el.classList.add('saindo');
    setTimeout(() => { vivo = false; el.remove(); aoEntrar && aoEntrar(); }, 1100);
  };
  // o som do título: toca na hora se o navegador já deixar; senão, no primeiro toque na tela
  let temaTocou = false; const tInicio = performance.now();
  const tocarTema = () => { if (temaTocou || explosao) return; const passou = (performance.now() - tInicio) / 1000; if (passou < 2.2) { if (Som.tema(0, true)) temaTocou = true; } else if (Som.tema(0, false)) temaTocou = true; };
  try { Som.destravar(); setTimeout(() => { if (Som.pronto()) tocarTema(); }, 60); } catch {}
  const primeiroToque = (e) => { if (e && e.target && e.target.closest && e.target.closest('#abBtn')) return; if (e && e.key === 'Enter') return; if (!temaTocou) { Som.destravar(); tocarTema(); } };
  el.addEventListener('pointerdown', primeiroToque, { once: true }); addEventListener('keydown', primeiroToque, { once: true });
  el.querySelector('#abBtn').onclick = entrar; el.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });
  setTimeout(() => el.querySelector('#abBtn').focus(), 1800);
}
