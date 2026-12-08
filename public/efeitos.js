// Efeitos animados sobre o mapa: luz tremulando, água, brasas, poeira, vaga-lumes, chuva, neblina,
// névoa em fumaça, portas, explosões de área e reações das criaturas (respirar, dano, queda).
const Efeitos = (() => {
  const eventos = []; // {tipo, ..., t0, dur}
  const parts = [];
  let fumaca = null;
  function texturaFumaca() {
    if (fumaca) return fumaca; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    for (let i = 0; i < 160; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 14 + Math.random() * 46; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, r); g.addColorStop(0, 'rgba(130,170,180,.05)'); g.addColorStop(1, 'rgba(130,170,180,0)'); x.fillStyle = g; x.beginPath(); x.arc(px + dx, py + dy, r, 0, 7); x.fill(); } }
    fumaca = c; return c;
  }
  const ruido = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.1 + s * 2.3) * 0.3 + Math.sin(t * 7.3 + s * 0.7) * 0.2;
  function registrar(e) { e.t0 = performance.now(); eventos.push(e); }
  // camada logo acima do mapa pintado
  function fundo(ctx, M, t, visivel) {
    if (!M) return; const C = CS; const s = t / 1000;
    // água viva
    ctx.save();
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      if (M.g[y * M.W + x] !== 4 || !visivel(x, y)) continue;
      for (let k = 0; k < 2; k++) { const fase = (s * 0.6 + k * 0.5 + (x * 0.37 + y * 0.21)) % 1; const yy = y * C + fase * C; ctx.strokeStyle = `rgba(210,240,255,${0.32 * Math.sin(fase * Math.PI)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x * C + 8 + Math.sin(s * 2 + y) * 4, yy); ctx.lineTo(x * C + 30 + Math.sin(s * 2 + y) * 4, yy + Math.sin(s * 3 + x) * 3); ctx.stroke(); }
    }
    // luzes tremulando
    ctx.globalCompositeOperation = 'lighter';
    M.luzes.forEach((l, i) => {
      if (!visivel(Math.floor(l.x), Math.floor(l.y))) return; const fogo = l.c.startsWith('255'); const k = fogo ? 0.55 + 0.45 * ruido(s * 2.2, i) : 0.6 + 0.4 * Math.sin(s * 1.6 + i);
      const cx = l.x * C, cy = l.y * C, R = l.r * C * (0.85 + 0.12 * k); const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(${l.c},${0.16 * k + 0.04})`); g.addColorStop(1, `rgba(${l.c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    });
    ctx.restore();
  }
  // partículas: brasas, poeira, vaga-lumes, esporos
  function particulas(ctx, M, t, visivel, clima) {
    if (!M) return; const C = CS; const dt = 16;
    const fontes = M.dec.filter((d) => ['tocha', 'braseiro', 'fogueira', 'altar'].includes(d.t));
    fontes.forEach((d) => { if (Math.random() < (d.t === 'fogueira' ? 0.5 : 0.18) && visivel(d.x, d.y)) parts.push({ k: 'brasa', x: d.x * C + C / 2 + (Math.random() - 0.5) * 12, y: d.y * C + C / 2 - (d.t === 'tocha' ? (d.lado > 0 ? -18 : 6) : 4), vx: (Math.random() - 0.5) * 0.3, vy: -0.5 - Math.random() * 0.8, v: 1, r: 1 + Math.random() * 1.6 }); });
    if (M.tema === 'floresta' && parts.length < 260 && Math.random() < (clima.noite ? 0.6 : 0.15)) { const x = Math.random() * M.W, y = Math.random() * M.H; if (visivel(Math.floor(x), Math.floor(y))) parts.push({ k: 'vagalume', x: x * C, y: y * C, vx: 0, vy: 0, v: 1, r: 2, f: Math.random() * 6 }); }
    if ((M.tema === 'cripta' || M.tema === 'templo') && parts.length < 220 && Math.random() < 0.35) { const l = M.luzes[Math.floor(Math.random() * M.luzes.length)]; if (l && visivel(Math.floor(l.x), Math.floor(l.y))) parts.push({ k: 'poeira', x: (l.x + (Math.random() - 0.5) * 4) * C, y: (l.y + (Math.random() - 0.5) * 4) * C, vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15, v: 1, r: 1 + Math.random() }); }
    if (M.tema === 'pantano' && parts.length < 260) {
      if (Math.random() < (clima.noite ? 0.5 : 0.2)) { const x = Math.random() * M.W, y = Math.random() * M.H; if (visivel(Math.floor(x), Math.floor(y))) parts.push({ k: 'vagalume', x: x * C, y: y * C, vx: 0, vy: 0, v: 1, r: 2, f: Math.random() * 6 }); }
      if (Math.random() < 0.45) { const x = Math.floor(Math.random() * M.W), y = Math.floor(Math.random() * M.H); if (M.g[y * M.W + x] === 4 && visivel(x, y)) parts.push({ k: 'bolha', x: x * C + Math.random() * C, y: y * C + Math.random() * C, vx: 0, vy: -0.08, v: 1, r: 1.5 + Math.random() * 2.5, c: '170,255,150' }); }
    }
    if (M.tema === 'caverna' && parts.length < 200 && Math.random() < 0.3) { const d = M.dec.filter((q) => q.t === 'cogumelo' || q.t === 'cristal'); const q = d[Math.floor(Math.random() * d.length)]; if (q && visivel(q.x, q.y)) parts.push({ k: 'esporo', x: q.x * C + Math.random() * C, y: q.y * C + Math.random() * C, vx: (Math.random() - 0.5) * 0.2, vy: -0.15 - Math.random() * 0.2, v: 1, r: 1.5, c: q.t === 'cristal' ? '62,230,210' : '120,255,140' }); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.x += p.vx; p.y += p.vy;
      if (p.k === 'brasa') { p.v -= 0.012; p.vx += (Math.random() - 0.5) * 0.06; }
      else if (p.k === 'vagalume') { p.f += 0.05; p.vx = Math.cos(p.f) * 0.4; p.vy = Math.sin(p.f * 1.3) * 0.3; p.v -= 0.0025; }
      else if (p.k === 'poeira') p.v -= 0.004; else if (p.k === 'bolha') { p.v -= 0.012; p.r += 0.05; } else p.v -= 0.006;
      if (p.k === 'bolha') { if (p.v <= 0) { parts.splice(i, 1); continue; } ctx.strokeStyle = `rgba(${p.c},${p.v * 0.7})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.stroke(); continue; }
      if (p.v <= 0) { parts.splice(i, 1); continue; }
      const cor = p.k === 'brasa' ? '255,160,70' : p.k === 'vagalume' ? '210,255,120' : p.k === 'poeira' ? '255,230,190' : p.c;
      const a = p.k === 'vagalume' ? p.v * (0.5 + 0.5 * Math.sin(t / 200 + p.f * 3)) : p.k === 'poeira' ? p.v * 0.45 : p.v;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.5); g.addColorStop(0, `rgba(${cor},${a})`); g.addColorStop(1, `rgba(${cor},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.5, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (parts.length > 500) parts.splice(0, parts.length - 500);
  }
  // portas (desenhadas ao vivo para poderem abrir)
  function portas(ctx, M, abertas, visivel) {
    if (!M) return; const C = CS;
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      if (M.g[y * M.W + x] !== 2 || !visivel(x, y)) continue; const px = x * C, py = y * C;
      const pisoEsq = x > 0 && M.g[y * M.W + x - 1] !== 0; const horiz = pisoEsq && x < M.W - 1 && M.g[y * M.W + x + 1] !== 0;
      const aberta = !!abertas[x + ',' + y];
      ctx.save(); ctx.translate(px + C / 2, py + C / 2); if (!horiz) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#1A120A'; ctx.fillRect(-7, -C / 2, 3, C); ctx.fillRect(4, -C / 2, 3, C);
      if (aberta) { ctx.translate(0, -C / 2 + 3); ctx.rotate(-Math.PI / 2 + 0.25); ctx.translate(0, C / 2 - 3); ctx.globalAlpha = 0.9; }
      const g = ctx.createLinearGradient(-5, 0, 5, 0); g.addColorStop(0, '#9A6532'); g.addColorStop(1, '#5E3A18'); ctx.fillStyle = g; ctx.fillRect(-4.5, -C / 2 + 3, 9, C - 6);
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -C / 2 + 3); ctx.lineTo(0, C / 2 - 3); ctx.stroke();
      ctx.fillStyle = '#AAB6BC'; ctx.fillRect(-5, -C / 4, 10, 3); ctx.fillRect(-5, C / 4 - 3, 10, 3); ctx.fillStyle = '#FFB547'; ctx.beginPath(); ctx.arc(2.5, 0, 1.8, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  // clima sobre o mapa inteiro (coordenadas de mundo)
  function clima(ctx, M, t, cl, mw, mh) {
    if (cl.noite) {
      ctx.fillStyle = 'rgba(2,10,30,.5)'; ctx.fillRect(0, 0, mw, mh);
      if (M) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; M.luzes.forEach((l) => { const cx = l.x * CS, cy = l.y * CS, R = l.r * CS * 1.1; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(${l.c},.22)`); g.addColorStop(1, `rgba(${l.c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); }); ctx.restore(); }
    }
    if (cl.neblina) { const tx = texturaFumaca(); const pat = ctx.createPattern(tx, 'repeat'); ctx.save(); ctx.globalAlpha = 0.55; ctx.translate((t / 60) % 256, (t / 140) % 256); ctx.fillStyle = pat; ctx.fillRect(-256, -256, mw + 512, mh + 512); ctx.globalAlpha = 0.35; ctx.translate(-(t / 35) % 256, 40); ctx.scale(1.7, 1.7); ctx.fillRect(-256, -256, mw + 512, mh + 512); ctx.restore(); }
    if (cl.chuva) {
      ctx.save(); ctx.strokeStyle = 'rgba(180,215,235,.38)'; ctx.lineWidth = 1.4; ctx.beginPath();
      const n = Math.min(900, Math.floor((mw * mh) / 4500));
      for (let i = 0; i < n; i++) { const sx = (i * 97.3) % mw, sy = ((i * 53.7) % mh + t * 0.9 + i * 13) % mh; ctx.moveTo(sx + ((t * 0.25) % 40), sy); ctx.lineTo(sx + ((t * 0.25) % 40) - 6, sy + 22); }
      ctx.stroke(); ctx.restore();
    }
  }
  function nevoaFumaca(ctx, t, forca = 0.5) { const tx = texturaFumaca(); const pat = ctx.createPattern(tx, 'repeat'); ctx.save(); ctx.clip(); ctx.fillStyle = pat; ctx.globalAlpha = forca; ctx.translate((t / 45) % 256, (t / 90) % 256); ctx.scale(1.4, 1.4); ctx.fillRect(-512, -512, 99999, 99999); ctx.translate(-(t / 25) % 256, 0); ctx.scale(1.6, 1.6); ctx.globalAlpha = forca * 0.6; ctx.fillRect(-512, -512, 99999, 99999); ctx.restore(); }
  // eventos: explosão de área, números de dano/cura
  function eventosQuadro(ctx, t) {
    const agora = performance.now();
    for (let i = eventos.length - 1; i >= 0; i--) {
      const e = eventos[i]; const k = (agora - e.t0) / e.dur; if (k >= 1) { eventos.splice(i, 1); continue; }
      if (e.tipo === 'explosao') {
        const R = e.r * (0.3 + 0.9 * (1 - Math.pow(1 - k, 3))); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, R); g.addColorStop(0, hexA(e.cor, 0.5 * (1 - k))); g.addColorStop(0.7, hexA(e.cor, 0.25 * (1 - k))); g.addColorStop(1, hexA(e.cor, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, 7); ctx.fill();
        ctx.strokeStyle = hexA('#FFFFFF', 0.7 * (1 - k)); ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, 7); ctx.stroke();
        for (let j = 0; j < 18; j++) { const a = j / 18 * Math.PI * 2 + e.t0, d = R * (0.6 + 0.5 * k); ctx.fillStyle = hexA(e.cor, 1 - k); ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 3 * (1 - k) + 1, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (e.tipo === 'fx') { desenharFx(ctx, e, k); continue; }
      if (e.tipo === 'numero') {
        const y = e.y - 20 - k * 46; ctx.save(); ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; ctx.font = `800 ${24 + (1 - k) * 8}px Urbanist, Arial`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(e.txt, e.x, y); ctx.fillStyle = e.cor; ctx.fillText(e.txt, e.x, y); ctx.restore();
      }
    }
  }

  // ===== efeitos de ataque e magia entre tokens =====
  const PAL_FX = { fogo: ['#FFF3B0', '#FF6A1F'], gelo: ['#F0FFFF', '#5CC8FF'], acido: ['#F4FFB8', '#7CFF3A'], sombra: ['#EBD6FF', '#8A3DF0'], luz: ['#FFFFFF', '#FFD86B'], raio: ['#FFFFFF', '#4DA6FF'], flecha: ['#FFF', '#C9D6DF'], corte: ['#FFFFFF', '#BFEFFF'], estocada: ['#FFFFFF', '#BFEFFF'], impacto: ['#FFF4D6', '#FFB547'], cura: ['#E9FFF4', '#3FD8A8'], arcano: ['#F0E6FF', '#9B6BFF'] };
  const VIAJA = ['fogo', 'gelo', 'acido', 'sombra', 'luz', 'flecha', 'arcano'];
  const brilho = (ctx, x, y, R, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, hexA(c, a)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); };
  const rnd = (sem) => { let v = sem; return () => ((v = (v * 16807) % 2147483647) / 2147483647); };
  function raioZig(ctx, ax, ay, bx, by, desvio, seg, r) { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; ctx.beginPath(); ctx.moveTo(ax, ay); for (let i = 1; i < seg; i++) { const t = i / seg, o = (r() - 0.5) * desvio * Math.sin(Math.PI * t); ctx.lineTo(ax + dx * t + nx * o, ay + dy * t + ny * o); } ctx.lineTo(bx, by); ctx.stroke(); }
  function explosaoFx(ctx, e, k, c1, c2, R) {
    const r = rnd(e.sem); brilho(ctx, e.bx, e.by, R * (0.5 + k * 0.9), c2, 0.85 * (1 - k)); brilho(ctx, e.bx, e.by, R * 0.45 * (1 - k * 0.5), c1, 1 - k);
    ctx.strokeStyle = hexA(c1, 0.8 * (1 - k)); ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(e.bx, e.by, R * (0.3 + k * 1.1), 0, 7); ctx.stroke();
    for (let j = 0; j < 22; j++) { const a = r() * 7, v = 0.5 + r(), d = R * (0.2 + k * 1.3 * v); ctx.fillStyle = hexA(j % 3 ? c2 : c1, 1 - k); ctx.beginPath(); ctx.arc(e.bx + Math.cos(a) * d, e.by + Math.sin(a) * d + k * k * 18, (2.6 * (1 - k) + 0.6) * (0.6 + r()), 0, 7); ctx.fill(); }
  }
  function desenharFx(ctx, e, k) {
    const [c1, c2] = PAL_FX[e.fx] || PAL_FX.impacto; const R = CS * 0.9 * (e.tam || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (VIAJA.includes(e.fx)) {
      const kv = Math.min(1, k / 0.42); const ev = kv * kv * (3 - 2 * kv); const x = e.ax + (e.bx - e.ax) * ev, y = e.ay + (e.by - e.ay) * ev; const ang = Math.atan2(e.by - e.ay, e.bx - e.ax);
      if (k < 0.45) {
        if (e.fx === 'flecha') { ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.rotate(ang); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-24, 0); ctx.stroke(); ctx.strokeStyle = '#8A5D35'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(8, 0); ctx.stroke(); ctx.fillStyle = '#D9E2E8'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(6, -5); ctx.lineTo(6, 5); ctx.fill(); ctx.fillStyle = '#E8E0CF'; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-32, -6); ctx.lineTo(-20, 0); ctx.lineTo(-32, 6); ctx.fill(); }
        else {
          // rastro
          for (let i = 10; i >= 0; i--) { const q = Math.max(0, ev - i * 0.035); const tx = e.ax + (e.bx - e.ax) * q, ty = e.ay + (e.by - e.ay) * q; brilho(ctx, tx + Math.sin(i * 2 + k * 40) * 3, ty + Math.cos(i * 2 + k * 40) * 3, 18 - i * 1.2, c2, 0.5 - i * 0.04); }
          brilho(ctx, x, y, 34, c2, 0.9); brilho(ctx, x, y, 13, c1, 1);
          if (e.fx === 'gelo') { ctx.strokeStyle = hexA(c1, 0.9); ctx.lineWidth = 2; for (let j = 0; j < 6; j++) { const a = j / 6 * 7 + k * 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.stroke(); } }
        }
      } else {
        const ki = (k - 0.45) / 0.55;
        if (e.fx === 'flecha') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 - ki; ctx.translate(e.bx, e.by); ctx.rotate(ang); ctx.strokeStyle = '#8A5D35'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34 + 4, 0); ctx.lineTo(-4, 0); ctx.stroke(); ctx.fillStyle = '#E8E0CF'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-40, -6); ctx.lineTo(-28, 0); ctx.lineTo(-40, 6); ctx.fill(); ctx.setTransform(ctx.getTransform()); ctx.rotate(-ang); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA('#FFFFFF', 0.7 * (1 - ki)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10 + ki * 26, 0, 7); ctx.stroke(); }
        else {
          explosaoFx(ctx, e, ki, c1, c2, R);
          if (e.fx === 'gelo') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = hexA('#DDF6FF', 0.55 * (1 - ki)); const r = rnd(e.sem); for (let j = 0; j < 7; j++) { const a = r() * 7, d = 10 + r() * R * 0.4; ctx.save(); ctx.translate(e.bx + Math.cos(a) * d, e.by + Math.sin(a) * d); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(5, 0); ctx.lineTo(0, 12); ctx.lineTo(-5, 0); ctx.fill(); ctx.restore(); } }
          if (e.fx === 'sombra') { ctx.strokeStyle = hexA(c2, 0.7 * (1 - ki)); ctx.lineWidth = 3; for (let j = 0; j < 5; j++) { const a = j / 5 * 7 + ki * 3; ctx.beginPath(); ctx.arc(e.bx, e.by, R * (0.3 + ki * 0.6), a, a + 0.8); ctx.stroke(); } }
        }
      }
    } else if (e.fx === 'raio') {
      const r = rnd(e.sem + Math.floor(k * 30)); const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      ctx.strokeStyle = hexA(c2, 0.35 * a); ctx.lineWidth = 22; raioZig(ctx, e.ax, e.ay, e.bx, e.by, 10, 6, r);
      for (let j = 0; j < 3; j++) { ctx.strokeStyle = hexA(c2, 0.8 * a); ctx.lineWidth = 6 - j; raioZig(ctx, e.ax, e.ay, e.bx, e.by, 46, 14, r); ctx.strokeStyle = hexA(c1, a); ctx.lineWidth = 2; raioZig(ctx, e.ax, e.ay, e.bx, e.by, 30, 18, r); }
      brilho(ctx, e.ax, e.ay, 30, c2, 0.8 * a); brilho(ctx, e.bx, e.by, 46 + 10 * Math.sin(k * 60), c2, 0.9 * a); brilho(ctx, e.bx, e.by, 16, c1, a);
      for (let j = 0; j < 8; j++) { const an = r() * 7, d = 14 + r() * 30; ctx.strokeStyle = hexA(c1, a); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(e.bx, e.by); ctx.lineTo(e.bx + Math.cos(an) * d, e.by + Math.sin(an) * d); ctx.stroke(); }
    } else if (e.fx === 'corte' || e.fx === 'estocada') {
      const ang = Math.atan2(e.by - e.ay, e.bx - e.ax); ctx.translate(e.bx, e.by); ctx.rotate(ang);
      if (e.fx === 'corte') { for (let j = 0; j < 2; j++) { const kk = Math.max(0, Math.min(1, (k - j * 0.12) / 0.5)); if (kk <= 0) continue; const ini = -1.6, fim = ini + 3.0 * kk; const al = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; ctx.rotate(j ? 0.9 : 0); ctx.strokeStyle = hexA(c2, 0.55 * al); ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, ini + (fim - ini) * 0.4, fim); ctx.stroke(); ctx.strokeStyle = hexA(c1, al); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, ini + (fim - ini) * 0.55, fim); ctx.stroke(); } }
      else { const kk = Math.min(1, k / 0.3), al = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6; ctx.strokeStyle = hexA(c2, 0.6 * al); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-R * 1.4, 0); ctx.lineTo(-R * 1.4 + R * 1.5 * kk, 0); ctx.stroke(); ctx.strokeStyle = hexA(c1, al); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-R * 1.2, 0); ctx.lineTo(-R * 1.4 + R * 1.5 * kk, 0); ctx.stroke(); }
      if (k > 0.25) { ctx.setTransform(ctx.getTransform()); const ki = (k - 0.25) / 0.75; ctx.rotate(-ang); const rr_ = rnd(e.sem); for (let j = 0; j < 14; j++) { const a = ang + Math.PI + (rr_() - 0.5) * 1.6, d = 8 + ki * 50 * (0.5 + rr_()); ctx.fillStyle = hexA(j % 2 ? '#FF4D6D' : c1, 1 - ki); ctx.beginPath(); ctx.arc(-Math.cos(a) * d * -1, Math.sin(a) * d, 2.2 * (1 - ki) + 0.6, 0, 7); ctx.fill(); } }
    } else if (e.fx === 'impacto') {
      const kk = Math.min(1, k / 0.5); ctx.strokeStyle = hexA(c1, 1 - k); ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.arc(e.bx, e.by, R * (0.2 + kk * 0.9), 0, 7); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.bx, e.by, R * (0.1 + kk * 0.6), 0, 7); ctx.stroke();
      explosaoFx(ctx, e, k, c1, c2, R * 0.7);
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = `rgba(30,20,10,${0.7 * (1 - k)})`; ctx.lineWidth = 2; const r = rnd(e.sem); for (let j = 0; j < 6; j++) { let a = r() * 7, x = e.bx, y = e.by; ctx.beginPath(); ctx.moveTo(x, y); for (let q = 0; q < 3; q++) { a += (r() - 0.5) * 0.8; x += Math.cos(a) * R * 0.2; y += Math.sin(a) * R * 0.2; ctx.lineTo(x, y); } ctx.stroke(); }
    } else if (e.fx === 'cura') {
      const r = rnd(e.sem); brilho(ctx, e.bx, e.by, R * (0.6 + 0.3 * Math.sin(k * 9)), c2, 0.6 * (1 - k));
      ctx.strokeStyle = hexA(c2, 0.8 * (1 - k)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(e.bx, e.by + R * 0.35, R * 0.7, R * 0.25, 0, 0, 7); ctx.stroke();
      for (let j = 0; j < 18; j++) { const a = r() * 7, d = r() * R * 0.6, y = e.by + R * 0.3 - ((k * 1.4 + r()) % 1) * R * 1.4; const x = e.bx + Math.cos(a) * d; ctx.fillStyle = hexA(j % 3 ? c2 : c1, (1 - k)); ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); if (j % 5 === 0) { ctx.fillRect(x - 1, y - 6, 2, 12); ctx.fillRect(x - 6, y - 1, 12, 2); } }
    }
    ctx.restore();
  }
  const FX_DUR = { raio: 900, corte: 650, estocada: 600, impacto: 750, cura: 1500, flecha: 900 };
  function ataque(fx, ax, ay, bx, by, tam) { registrar({ tipo: 'fx', fx, ax, ay, bx, by, tam, sem: 1 + Math.floor(Math.random() * 1e6), dur: FX_DUR[fx] || 1100 }); }
  const fxImpactoEm = (fx) => (VIAJA.includes(fx) && fx !== 'flecha' ? 0.45 : fx === 'flecha' ? 0.42 : fx === 'raio' ? 0.05 : 0.2) * (FX_DUR[fx] || 1100);
  // estado visual de cada token (tremor, flash)
  function estadoToken(id) { const agora = performance.now(); const e = eventos.find((q) => q.tipo === 'tremor' && q.id === id); if (!e) return null; const k = (agora - e.t0) / e.dur; return { dx: Math.sin(k * 40) * 5 * (1 - k), flash: 1 - k, cor: e.cor }; }
  return { registrar, ataque, fxImpactoEm, PAL_FX, fundo, particulas, portas, clima, nevoaFumaca, eventosQuadro, estadoToken, temAlgo: () => eventos.length > 0 };
})();
