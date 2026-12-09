// Tela de abertura animada: aurora, estrelas, montanhas, brasas, círculo de runas e título.
function abertura(aoEntrar) {
  const el = document.createElement('div'); el.id = 'abertura';
  el.innerHTML = `<canvas></canvas>
    <div class="ab-palco"><video class="ab-vid" muted playsinline preload="auto" poster="/abertura.jpg" src="/abertura.mp4" aria-label="O dragão rúnico abre as asas sobre o escudo do Runa"></video></div>
    <div class="ab-tx"><h1 class="ab-oculto">Runa</h1><p class="ab-sub">Mesa de RPG com mapas vivos, névoa de guerra e dados que rolam de verdade</p>
    <button class="ab-btn" id="abBtn">Começar a aventura</button><p class="ab-dica">Toque na tela para ouvir o dragão</p></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), x = cv.getContext('2d'); let W, H, dpr; const parts = [], estrelas = []; let vivo = true, t0 = performance.now(), explosao = 0;
  const tam = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
  tam(); addEventListener('resize', tam);
  for (let i = 0; i < 220; i++) estrelas.push({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.4 + 0.3, f: Math.random() * 6 });
  const montanha = (base, amp, seed, cor, par, t) => { x.fillStyle = cor; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) { const px = (i / 40) * W; const y = H * base - (Math.sin(i * 0.9 + seed) * 0.5 + Math.sin(i * 0.37 + seed * 2) * 0.5 + 1) * amp * H * 0.5 + Math.sin(t * 0.0001 * par + i) * 0; x.lineTo(px, y); } x.lineTo(W, H); x.closePath(); x.fill(); };
  function quadro(agora) {
    if (!vivo) return; const t = agora - t0;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#060D11'); g.addColorStop(0.5, '#0C1419'); g.addColorStop(1, '#0B2028'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    estrelas.forEach((s) => { x.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 + s.f)); x.fillStyle = '#E8F6FF'; x.beginPath(); x.arc(s.x * W, s.y * H, s.r, 0, 7); x.fill(); }); x.globalAlpha = 1;
    // aurora
    x.save(); x.globalCompositeOperation = 'lighter';
    [['63,216,168', 0.22, 0], ['23,233,213', 0.18, 2], ['201,214,223', 0.08, 4]].forEach(([c, a, ph]) => {
      x.beginPath(); for (let i = 0; i <= 60; i++) { const px = (i / 60) * W; const py = H * (0.22 + 0.06 * ph / 4) + Math.sin(i * 0.25 + t * 0.0006 + ph) * H * 0.06 + Math.sin(i * 0.07 - t * 0.0003) * H * 0.05; i ? x.lineTo(px, py) : x.moveTo(px, py); }
      for (let i = 60; i >= 0; i--) { const px = (i / 60) * W; const py = H * (0.22 + 0.06 * ph / 4) + Math.sin(i * 0.25 + t * 0.0006 + ph) * H * 0.06 + Math.sin(i * 0.07 - t * 0.0003) * H * 0.05 + H * (0.16 + 0.05 * Math.sin(i * 0.3 + t * 0.001)); x.lineTo(px, py); }
      const ga = x.createLinearGradient(0, H * 0.1, 0, H * 0.5); ga.addColorStop(0, `rgba(${c},0)`); ga.addColorStop(0.4, `rgba(${c},${a})`); ga.addColorStop(1, `rgba(${c},0)`); x.fillStyle = ga; x.fill();
    });
    x.restore();
    montanha(0.78, 0.38, 1.3, '#0A2A33', 1, t); montanha(0.86, 0.3, 4.1, '#07202A', 2, t); montanha(0.95, 0.22, 7.7, '#04151B', 3, t);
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
    if (explosao) return; Som.destravar(); Som.impacto(); Som.ambiente(true); explosao = performance.now(); el.classList.add('saindo'); const fade = setInterval(() => { som.volume = Math.max(0, som.volume - 0.1); if (som.volume <= 0) { som.pause(); clearInterval(fade); } }, 80);
    setTimeout(() => { vivo = false; el.remove(); aoEntrar && aoEntrar(); }, 1100);
  };
  // vídeo do dragão (mudo) + som à parte: toca junto se o navegador deixar; senão, o primeiro toque recomeça o vídeo com som
  const vid = el.querySelector('.ab-vid'); const som = new Audio('/abertura-som.mp3'); som.preload = 'auto'; som.volume = 0.9;
  let comSom = false, tentou = false;
  const calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tocarSom = (reiniciar) => {
    if (Som.mudo || explosao) return;
    if (reiniciar) { try { vid.currentTime = 0; } catch {} vid.play().catch(() => {}); }
    try { som.currentTime = reiniciar ? 0 : (vid.currentTime || 0); } catch {}
    const p = som.play(); if (p && p.then) p.then(() => { comSom = true; el.classList.add('com-som'); }).catch(() => {});
  };
  if (!calmo) { vid.play().catch(() => {}); vid.addEventListener('playing', () => { if (!tentou) { tentou = true; tocarSom(false); } }); }
  vid.addEventListener('ended', () => { el.classList.add('fim'); if (comSom && !explosao) Som.tema(0, false); });
  const primeiroToque = (e) => { if (e && e.target && e.target.closest && e.target.closest('#abBtn')) return; if (e && e.key === 'Enter') return; if (!comSom) { Som.destravar(); tocarSom(calmo ? false : (vid.ended || vid.currentTime > 1.2)); } };
  el.addEventListener('pointerdown', primeiroToque); addEventListener('keydown', primeiroToque, { once: true });
  el.querySelector('#abBtn').onclick = entrar; el.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });
  setTimeout(() => el.querySelector('#abBtn').focus(), 1800);
}
