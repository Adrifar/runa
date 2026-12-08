// Gerador e pintor de mapas procedurais. Células: 0 parede, 1 piso, 2 porta, 4 água, 5 obstáculo.
const TEMAS = {
  cripta: { nome: 'Cripta', desc: 'Pedra antiga, tochas, sarcófagos', cores: ['#4A3F66', '#FFB547'] },
  templo: { nome: 'Templo', desc: 'Mármore, tapetes, altar e colunas', cores: ['#D9CDEF', '#E8B84A'] },
  caverna: { nome: 'Caverna', desc: 'Galerias naturais, cristais e lagos', cores: ['#5B4636', '#3EE6D2'] },
  floresta: { nome: 'Floresta', desc: 'Trilha, rio, árvores e acampamento', cores: ['#2F6B34', '#7FD86B'] },
  pantano: { nome: 'Pântano', desc: 'Água tóxica, passarelas e o covil num crânio colossal', cores: ['#1F5A3A', '#9BE15D'] },
};
const TAMS = { p: [28, 20, 6], m: [40, 28, 9], g: [56, 40, 13] };
const andavel = (v) => v === 1 || v === 2;
function gerarMapa(tema, seed, tam) {
  const [W, H, N] = TAMS[tam] || TAMS.m; const r = rngSeed(seed); const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const M = { W, H, g: new Uint8Array(W * H), salas: [], dec: [], luzes: [], tema: TEMAS[tema] ? tema : 'cripta' };
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : M.g[y * W + x]);
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) M.g[y * W + x] = v; };
  if (M.tema === 'cripta' || M.tema === 'templo') {
    const grande = M.tema === 'templo';
    for (let t = 0; t < 500 && M.salas.length < N; t++) {
      const w = ri(grande ? 6 : 4, grande ? 11 : 9), h = ri(grande ? 5 : 4, grande ? 9 : 8), x = ri(1, W - w - 2), y = ri(1, H - h - 2);
      if (M.salas.some((s) => x < s.x + s.w + 2 && x + w + 2 > s.x && y < s.y + s.h + 2 && y + h + 2 > s.y)) continue;
      M.salas.push({ x, y, w, h });
    }
    M.salas.sort((a, b) => a.x + a.y - (b.x + b.y));
    M.salas.forEach((s) => { for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) set(x, y, 1); });
    const cava = (x, y) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && !at(x, y)) set(x, y, 3); };
    const ctr = (s) => [Math.floor(s.x + s.w / 2), Math.floor(s.y + s.h / 2)];
    const ligar = (a, b) => { const [cx, cy] = ctr(a), [ox, oy] = ctr(b); if (r() < 0.5) { for (let x = Math.min(cx, ox); x <= Math.max(cx, ox); x++) cava(x, cy); for (let y = Math.min(cy, oy); y <= Math.max(cy, oy); y++) cava(ox, y); } else { for (let y = Math.min(cy, oy); y <= Math.max(cy, oy); y++) cava(cx, y); for (let x = Math.min(cx, ox); x <= Math.max(cx, ox); x++) cava(x, oy); } };
    for (let i = 1; i < M.salas.length; i++) { let best = 0, bd = 1e9; const [cx, cy] = ctr(M.salas[i]); for (let j = 0; j < i; j++) { const [ox, oy] = ctr(M.salas[j]); const d = Math.abs(cx - ox) + Math.abs(cy - oy); if (d < bd) { bd = d; best = j; } } ligar(M.salas[i], M.salas[best]); }
    for (let k = 0; k < Math.floor(M.salas.length / 4); k++) ligar(M.salas[ri(0, M.salas.length - 1)], M.salas[ri(0, M.salas.length - 1)]);
    const dentro = (s, x, y) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h;
    M.salas.forEach((s) => { for (let y = s.y - 1; y <= s.y + s.h; y++) for (let x = s.x - 1; x <= s.x + s.w; x++) { if (dentro(s, x, y) || at(x, y) !== 3) continue; const lado = (dentro(s, x + 1, y) || dentro(s, x - 1, y)) !== (dentro(s, x, y + 1) || dentro(s, x, y - 1)); if (lado && r() < 0.75) set(x, y, 2); } });
    for (let i = 0; i < M.g.length; i++) if (M.g[i] === 3) M.g[i] = 1;
    // decoração por sala
    M.salas.forEach((s, idx) => {
      const area = s.w * s.h; const cx = s.x + Math.floor(s.w / 2), cy = s.y + Math.floor(s.h / 2);
      const livre = (x, y) => at(x, y) === 1 && at(x + 1, y) !== 2 && at(x - 1, y) !== 2 && at(x, y + 1) !== 2 && at(x, y - 1) !== 2;
      // tochas nas paredes de cima e de baixo
      const nT = grande ? 4 : 2 + (area > 40 ? 1 : 0);
      for (let k = 0; k < nT; k++) { const x = ri(s.x, s.x + s.w - 1); const cima = r() < 0.5; const y = cima ? s.y - 1 : s.y + s.h; if (at(x, y) === 0) { M.dec.push({ t: 'tocha', x, y, lado: cima ? 1 : -1 }); M.luzes.push({ x: x + 0.5, y: y + (cima ? 1 : 0), r: 4.2, c: '255,170,80' }); } }
      if (grande) {
        if (s.w >= 7 && s.h >= 5) for (let x = s.x + 1; x < s.x + s.w - 1; x += 2) [s.y + 1, s.y + s.h - 2].forEach((y) => { if (livre(x, y)) { set(x, y, 5); M.dec.push({ t: 'coluna', x, y }); } });
        M.dec.push({ t: 'tapete', x: s.x + 1, y: cy - 1, w: s.w - 2, h: Math.min(3, s.h - 2) });
        if (idx === M.salas.length - 1 || r() < 0.35) { const ax = s.x + s.w - 2; if (livre(ax, cy)) { set(ax, cy, 5); M.dec.push({ t: 'altar', x: ax, y: cy }); M.luzes.push({ x: ax + 0.5, y: cy + 0.5, r: 3.5, c: '255,214,120' }); } }
        if (r() < 0.6) [[s.x, s.y], [s.x + s.w - 1, s.y + s.h - 1]].forEach(([x, y]) => { if (livre(x, y)) { set(x, y, 5); M.dec.push({ t: 'estatua', x, y }); } });
        if (r() < 0.5 && livre(cx, cy + 2)) { set(cx, cy + 2, 5); M.dec.push({ t: 'braseiro', x: cx, y: cy + 2 }); M.luzes.push({ x: cx + 0.5, y: cy + 2.5, r: 4, c: '255,140,60' }); }
      } else {
        if (s.w >= 6 && s.h >= 6) [[s.x + 1, s.y + 1], [s.x + s.w - 2, s.y + 1], [s.x + 1, s.y + s.h - 2], [s.x + s.w - 2, s.y + s.h - 2]].forEach(([x, y]) => { if (livre(x, y)) { set(x, y, 5); M.dec.push({ t: 'coluna', x, y }); } });
        const sorteio = r();
        if (sorteio < 0.3 && livre(cx, cy) && livre(cx + 1, cy)) { set(cx, cy, 5); set(cx + 1, cy, 5); M.dec.push({ t: 'sarcofago', x: cx, y: cy }); }
        else if (sorteio < 0.55 && livre(cx, cy)) { set(cx, cy, 5); M.dec.push({ t: 'braseiro', x: cx, y: cy }); M.luzes.push({ x: cx + 0.5, y: cy + 0.5, r: 4.5, c: '255,140,60' }); }
        else if (sorteio < 0.7) M.dec.push({ t: 'mesa', x: cx, y: cy });
        if (r() < 0.5) { const x = ri(s.x, s.x + s.w - 1), y = ri(s.y, s.y + s.h - 1); if (livre(x, y)) M.dec.push({ t: 'bau', x, y }); }
        const ossos = ri(0, 3); for (let k = 0; k < ossos; k++) M.dec.push({ t: 'ossos', x: ri(s.x, s.x + s.w - 1), y: ri(s.y, s.y + s.h - 1) });
        const ent = ri(0, 3); for (let k = 0; k < ent; k++) M.dec.push({ t: 'entulho', x: ri(s.x, s.x + s.w - 1), y: ri(s.y, s.y + s.h - 1) });
        if (r() < 0.6) M.dec.push({ t: 'teia', x: s.x, y: s.y }); if (r() < 0.4) M.dec.push({ t: 'teia', x: s.x + s.w - 1, y: s.y, f: 1 });
        if (r() < 0.25) M.dec.push({ t: 'sangue', x: ri(s.x, s.x + s.w - 1), y: ri(s.y, s.y + s.h - 1) });
      }
    });
  } else if (M.tema === 'caverna') {
    let g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = r() < 0.46 ? 0 : 1;
    for (let it = 0; it < 5; it++) { const n = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || !g[Y * W + X]) c++; } n[y * W + x] = c >= 5 ? 0 : 1; } g = n; }
    for (let x = 0; x < W; x++) { g[x] = 0; g[(H - 1) * W + x] = 0; } for (let y = 0; y < H; y++) { g[y * W] = 0; g[y * W + W - 1] = 0; }
    // maior região conectada
    const reg = new Int32Array(W * H).fill(-1); let melhor = -1, mt = 0, id = 0;
    for (let i = 0; i < g.length; i++) { if (!g[i] || reg[i] >= 0) continue; const pilha = [i]; reg[i] = id; let tam_ = 0; while (pilha.length) { const p = pilha.pop(); tam_++; const x = p % W, y = (p / W) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const q = (y + dy) * W + x + dx; if (x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H && g[q] && reg[q] < 0) { reg[q] = id; pilha.push(q); } }); } if (tam_ > mt) { mt = tam_; melhor = id; } id++; }
    for (let i = 0; i < g.length; i++) M.g[i] = reg[i] === melhor ? 1 : 0;
    // lagos, estalagmites, cristais, cogumelos
    const pisos = []; for (let i = 0; i < M.g.length; i++) if (M.g[i] === 1) pisos.push(i);
    const longe = (x, y, d) => { for (let yy = y - d; yy <= y + d; yy++) for (let xx = x - d; xx <= x + d; xx++) if (at(xx, yy) !== 1) return false; return true; };
    for (let k = 0; k < Math.round(N / 3); k++) { const p = pisos[ri(0, pisos.length - 1)]; const x = p % W, y = (p / W) | 0; if (!longe(x, y, 2)) continue; for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 2; xx <= x + 1; xx++) if (r() < 0.85) set(xx, yy, 4); M.luzes.push({ x: x, y: y + 0.5, r: 3, c: '60,180,255' }); }
    for (let k = 0; k < N * 3; k++) { const p = pisos[ri(0, pisos.length - 1)]; const x = p % W, y = (p / W) | 0; if (at(x, y) !== 1) continue; const s = r(); if (s < 0.4) { set(x, y, 5); M.dec.push({ t: 'estalagmite', x, y }); } else if (s < 0.7) { M.dec.push({ t: 'cristal', x, y, c: r() < 0.5 ? '#3EE6D2' : '#B06BFF' }); M.luzes.push({ x: x + 0.5, y: y + 0.5, r: 2.6, c: r() < 0.5 ? '62,230,210' : '176,107,255' }); } else if (s < 0.85) { M.dec.push({ t: 'cogumelo', x, y }); M.luzes.push({ x: x + 0.5, y: y + 0.5, r: 1.8, c: '120,255,140' }); } else M.dec.push({ t: 'pedras', x, y }); }
    // "salas": câmaras amplas para revelar por região
    const usados = new Set();
    for (let k = 0; k < 400 && M.salas.length < N; k++) { const p = pisos[ri(0, pisos.length - 1)]; const x = p % W, y = (p / W) | 0; if (!longe(x, y, 2) || usados.has(Math.floor(x / 6) + ',' + Math.floor(y / 6))) continue; usados.add(Math.floor(x / 6) + ',' + Math.floor(y / 6)); M.salas.push({ x: x - 3, y: y - 3, w: 7, h: 7, livre: true }); }
  } else if (M.tema === 'pantano') {
    // ilhas por autômato celular sobre a água
    let g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = r() < 0.47 ? 1 : 0;
    for (let it = 0; it < 4; it++) { const n = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && g[Y * W + X]) c++; } n[y * W + x] = c >= 5 ? 1 : 0; } g = n; }
    for (let i = 0; i < g.length; i++) M.g[i] = g[i] ? 1 : 4;
    // covil: crânio colossal no centro
    const sw = Math.min(11, Math.floor(W / 3.2)), sh = Math.min(9, Math.floor(H / 2.6)); const sx = Math.floor(W / 2 - sw / 2) + ri(-2, 2), sy = Math.floor(H / 2 - sh / 2) + ri(-1, 1);
    for (let y = sy - 2; y < sy + sh + 2; y++) for (let x = sx - 2; x < sx + sw + 2; x++) set(x, y, 1);
    for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) { const nx = (x - sx + 0.5) / sw - 0.5, ny = (y - sy + 0.5) / sh - 0.5; const borda = nx * nx * 3.2 + ny * ny * 3.6 > 0.62; set(x, y, borda ? 5 : 1); }
    const bocaX = sx + Math.floor(sw / 2); for (let y = sy + sh - 2; y < sy + sh + 2; y++) { set(bocaX, y, 1); set(bocaX - 1, y, 1); }
    M.cranio = { x: sx, y: sy, w: sw, h: sh, boca: bocaX };
    M.salas.push({ x: sx + 1, y: sy + 1, w: sw - 2, h: sh - 2 });
    M.luzes.push({ x: sx + sw * 0.32, y: sy + sh * 0.44, r: 2.2, c: '150,255,110' }, { x: sx + sw * 0.68, y: sy + sh * 0.44, r: 2.2, c: '150,255,110' }, { x: sx + sw / 2, y: sy + sh * 0.92, r: 2.6, c: '255,150,60' });
    M.dec.push({ t: 'caldeirao', x: sx + Math.floor(sw / 2), y: sy + Math.floor(sh / 2) }); set(sx + Math.floor(sw / 2), sy + Math.floor(sh / 2), 5);
    // regiões de terra e passarelas ligando ao covil
    const reg = new Int32Array(W * H).fill(-1); const regs = []; let id = 0;
    for (let i = 0; i < M.g.length; i++) { if (M.g[i] === 4 || reg[i] >= 0) continue; const pilha = [i], cel = []; reg[i] = id; while (pilha.length) { const q = pilha.pop(); cel.push(q); const x = q % W, y = (q / W) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy, k = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && M.g[k] !== 4 && reg[k] < 0) { reg[k] = id; pilha.push(k); } }); } regs.push(cel); id++; }
    const principal = reg[(sy + sh) * W + bocaX] >= 0 ? reg[(sy + sh) * W + bocaX] : 0;
    const ligado = new Set([principal]);
    const ordemR = regs.map((c, i) => [i, c.length]).filter(([i, n]) => n >= 6 && i !== principal).sort((a, b) => b[1] - a[1]).slice(0, 10);
    ordemR.forEach(([ri_]) => {
      const alvo = regs[ri_][Math.floor(regs[ri_].length / 2)]; let ax = alvo % W, ay = (alvo / W) | 0; let melhor = null, bd = 1e9;
      for (const q of regs[principal]) { const x = q % W, y = (q / W) | 0; const d = Math.abs(x - ax) + Math.abs(y - ay); if (d < bd) { bd = d; melhor = [x, y]; } }
      if (!melhor || bd > 26) return; let [x, y] = [ax, ay]; const hor = r() < 0.5;
      const passo = (nx, ny) => { if (M.g[ny * W + nx] === 4) { set(nx, ny, 1); M.dec.push({ t: 'passarela', x: nx, y: ny }); } };
      if (hor) { while (x !== melhor[0]) { x += Math.sign(melhor[0] - x); passo(x, y); } while (y !== melhor[1]) { y += Math.sign(melhor[1] - y); passo(x, y); } }
      else { while (y !== melhor[1]) { y += Math.sign(melhor[1] - y); passo(x, y); } while (x !== melhor[0]) { x += Math.sign(melhor[0] - x); passo(x, y); } }
      if (r() < 0.6) M.luzes.push({ x: x + 0.5, y: y + 0.5, r: 2.6, c: '255,180,90' }) && M.dec.push({ t: 'lanterna', x, y });
      M.salas.push({ x: ax - 3, y: ay - 3, w: 7, h: 7, livre: true });
    });
    // decoração
    const pisos = [], aguas = []; for (let i = 0; i < M.g.length; i++) { if (M.g[i] === 1 && !M.dec.some((d) => d.t === 'passarela' && d.y * W + d.x === i)) pisos.push(i); else if (M.g[i] === 4) aguas.push(i); }
    const dentroCranio = (x, y) => x >= sx - 1 && x <= sx + sw && y >= sy - 1 && y <= sy + sh;
    for (let k = 0; k < aguas.length * 0.14; k++) { const q = aguas[ri(0, aguas.length - 1)]; M.dec.push({ t: r() < 0.75 ? 'vitoria' : 'bolhas', x: q % W, y: (q / W) | 0, a: r() * 6 }); }
    for (let k = 0; k < 5; k++) { const q = aguas[ri(0, aguas.length - 1)]; const x = q % W, y = (q / W) | 0; if (!dentroCranio(x, y)) { M.dec.push({ t: 'tronco', x, y, a: r() * Math.PI }); set(x, y, 5); } }
    for (let k = 0; k < pisos.length * 0.16; k++) { const q = pisos[ri(0, pisos.length - 1)]; const x = q % W, y = (q / W) | 0; if (dentroCranio(x, y) || M.g[q] !== 1) continue; const s_ = r(); if (s_ < 0.32) { set(x, y, 5); M.dec.push({ t: 'arvorePantano', x, y, s: 0.9 + r() * 0.6, h: r() }); } else if (s_ < 0.55) M.dec.push({ t: 'cogumeloVermelho', x, y }); else if (s_ < 0.75) M.dec.push({ t: 'junco', x, y }); else if (s_ < 0.85) { set(x, y, 5); M.dec.push({ t: 'toco', x, y }); } else M.dec.push({ t: 'ossada', x, y }); }
    for (let k = 0; k < 6; k++) { const q = aguas[ri(0, aguas.length - 1)]; M.luzes.push({ x: (q % W) + 0.5, y: ((q / W) | 0) + 0.5, r: 1.6, c: '120,255,160' }); }
  } else {
    // floresta
    for (let i = 0; i < M.g.length; i++) M.g[i] = 1;
    // rio
    const rio = []; let ry = ri(Math.floor(H * 0.3), Math.floor(H * 0.7)); for (let x = -1; x <= W; x++) { ry += Math.round((r() - 0.5) * 1.6); ry = clamp(ry, 3, H - 4); rio.push([x, ry]); for (let d = -1; d <= 1; d++) set(x, ry + d, 4); }
    M.rio = rio;
    // trilha
    const trilha = []; let tx = ri(Math.floor(W * 0.3), Math.floor(W * 0.7)); for (let y = -1; y <= H; y++) { if (at(tx, y) !== 4 && at(tx, y + 1) !== 4 && at(tx + 1, y + 1) !== 4) tx += Math.round((r() - 0.5) * 1.6); tx = clamp(tx, 3, W - 4); trilha.push([tx, y]); for (let d = 0; d <= 1; d++) { const v = at(tx + d, y); if (v === 4) { set(tx + d, y, 1); M.dec.push({ t: 'ponte', x: tx + d, y }); } } }
    M.trilha = trilha;
    // clareiras (salas) com fogueira
    for (let k = 0; k < Math.max(3, Math.round(N / 2)); k++) { const x = ri(3, W - 9), y = ri(3, H - 9); if (M.salas.some((s) => Math.abs(s.x - x) < 9 && Math.abs(s.y - y) < 8)) continue; M.salas.push({ x, y, w: 6, h: 6, livre: true, clareira: true }); }
    const naClareira = (x, y) => M.salas.some((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
    const naTrilha = (x, y) => trilha.some(([a, b]) => b === y && (x === a || x === a + 1 || x === a - 1 || x === a + 2));
    M.salas.forEach((s, i) => { if (i === 0 || r() < 0.4) { const x = s.x + 2, y = s.y + 2; M.dec.push({ t: 'fogueira', x, y }); set(x, y, 5); M.luzes.push({ x: x + 0.5, y: y + 0.5, r: 5, c: '255,150,60' }); } if (r() < 0.5) M.dec.push({ t: 'tenda', x: s.x + 4, y: s.y + 1 }); if (r() < 0.4) { M.dec.push({ t: 'ruina', x: s.x, y: s.y + 4 }); set(s.x, s.y + 4, 5); set(s.x + 1, s.y + 4, 5); } });
    for (let k = 0; k < W * H * 0.11; k++) { const x = ri(0, W - 1), y = ri(0, H - 1); if (at(x, y) !== 1 || naClareira(x, y) || naTrilha(x, y)) continue; const s = r(); if (s < 0.62) { set(x, y, 5); M.dec.push({ t: 'arvore', x, y, s: 0.9 + r() * 0.7, h: r() }); } else if (s < 0.8) M.dec.push({ t: 'arbusto', x, y }); else if (s < 0.9) { set(x, y, 5); M.dec.push({ t: 'rocha', x, y }); } else M.dec.push({ t: 'flores', x, y }); }
  }
  return M;
}

/* ---------------- pintura ---------------- */
function pintarMapa(M, seed) {
  const C = CS, c = document.createElement('canvas'); c.width = M.W * C; c.height = M.H * C; const x = c.getContext('2d'); const r = rngSeed(seed ^ 0x5bd1e995);
  const at = (X, Y) => (X < 0 || Y < 0 || X >= M.W || Y >= M.H ? 0 : M.g[Y * M.W + X]);
  const piso = (X, Y) => { const v = at(X, Y); return v === 1 || v === 2 || v === 5 || v === 4; };
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  if (M.tema === 'floresta') return pintarFloresta(M, c, x, r);
  if (M.tema === 'caverna') return pintarCaverna(M, c, x, r);
  if (M.tema === 'pantano') return pintarPantano(M, c, x, r);
  const templo = M.tema === 'templo';
  // fundo de rocha
  x.fillStyle = templo ? '#0E1A1F' : '#070F12'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < M.W * M.H * 1.4; i++) { x.fillStyle = hsl(templo ? 200 : 205, 16, 10 + r() * 10, 0.55); const s = 3 + r() * 14; x.beginPath(); x.ellipse(r() * c.width, r() * c.height, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); x.fill(); }
  // piso
  for (let Y = 0; Y < M.H; Y++) for (let X = 0; X < M.W; X++) {
    if (!piso(X, Y)) continue; const px = X * C, py = Y * C;
    if (templo) {
      const claro = (X + Y) % 2 === 0; x.fillStyle = claro ? hsl(200, 12, 84 + r() * 4) : hsl(196, 14, 52 + r() * 5); x.fillRect(px, py, C, C);
      x.strokeStyle = claro ? 'rgba(90,120,130,.25)' : 'rgba(255,255,255,.18)'; x.lineWidth = 1.2; x.beginPath(); let vx = px + r() * C, vy = py; x.moveTo(vx, vy); for (let k = 0; k < 4; k++) { vx += (r() - 0.5) * 22; vy += C / 4; x.lineTo(vx, vy); } x.stroke();
      x.strokeStyle = 'rgba(30,50,60,.35)'; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, C - 1, C - 1);
    } else {
      x.fillStyle = '#111C21'; x.fillRect(px, py, C, C);
      const padrao = r(); const pedras = padrao < 0.3 ? [[0, 0, 1, 1]] : padrao < 0.55 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : padrao < 0.8 ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
      pedras.forEach(([a, b, w, h]) => { const L = 26 + r() * 9, H_ = 192 + r() * 26; const gx = px + a * C + 2, gy = py + b * C + 2, gw = w * C - 4, gh = h * C - 4; const gr = x.createLinearGradient(gx, gy, gx + gw, gy + gh); gr.addColorStop(0, hsl(H_, 10, L + 6)); gr.addColorStop(1, hsl(H_, 12, L - 4)); x.fillStyle = gr; rr(x, gx, gy, gw, gh, 4); x.fill(); x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 1; x.beginPath(); x.moveTo(gx + 3, gy + gh - 2); x.lineTo(gx + 3, gy + 3); x.lineTo(gx + gw - 2, gy + 3); x.stroke(); });
      if (r() < 0.22) { x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.3; x.beginPath(); let vx = px + r() * C, vy = py + r() * C; x.moveTo(vx, vy); for (let k = 0; k < 3; k++) { vx += (r() - 0.5) * 18; vy += (r() - 0.5) * 18; x.lineTo(vx, vy); } x.stroke(); }
      if (r() < 0.12) { x.fillStyle = 'rgba(90,160,80,.28)'; for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(px + r() * C, py + r() * C, 1.5 + r() * 3, 0, 7); x.fill(); } }
    }
  }
  pintarDecChao(M, x, r);
  // sombra das paredes sobre o piso e borda superior das paredes
  for (let Y = 0; Y < M.H; Y++) for (let X = 0; X < M.W; X++) {
    if (!piso(X, Y)) continue; const px = X * C, py = Y * C; const S = 15;
    [[0, -1, px, py, px, py + S, C, S], [0, 1, px, py + C, px, py + C - S, C, S], [-1, 0, px, py, px + S, py, S, C], [1, 0, px + C, py, px + C - S, py, S, C]].forEach(([dx, dy, x0, y0, x1, y1]) => {
      if (piso(X + dx, Y + dy)) return; const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g;
      if (dy) x.fillRect(px, dy < 0 ? py : py + C - S, C, S); else x.fillRect(dx < 0 ? px : px + C - S, py, S, C);
    });
  }
  for (let Y = 0; Y < M.H; Y++) for (let X = 0; X < M.W; X++) {
    if (piso(X, Y)) continue; const px = X * C, py = Y * C; const T = 10;
    const borda = (dx, dy) => piso(X + dx, Y + dy);
    x.fillStyle = templo ? '#9FB2BA' : '#3E5560';
    if (borda(0, 1)) { x.fillRect(px, py + C - T, C, T); x.fillStyle = templo ? '#D8E4E8' : '#6E8E99'; x.fillRect(px, py + C - T, C, 3); x.fillStyle = templo ? '#9FB2BA' : '#3E5560'; }
    if (borda(0, -1)) x.fillRect(px, py, C, T * 0.6);
    if (borda(1, 0)) x.fillRect(px + C - T * 0.7, py, T * 0.7, C);
    if (borda(-1, 0)) x.fillRect(px, py, T * 0.7, C);
  }
  pintarDecAlto(M, x, r);
  iluminar(M, c, x, templo ? 0.28 : 0.42);
  return c;
}
function rr(x, X, Y, w, h, r_) { x.beginPath(); x.moveTo(X + r_, Y); x.arcTo(X + w, Y, X + w, Y + h, r_); x.arcTo(X + w, Y + h, X, Y + h, r_); x.arcTo(X, Y + h, X, Y, r_); x.arcTo(X, Y, X + w, Y, r_); x.closePath(); }
function pintarDecChao(M, x, r) {
  const C = CS;
  M.dec.forEach((d) => {
    const px = d.x * C, py = d.y * C;
    if (d.t === 'tapete') { const g = x.createLinearGradient(0, py, 0, py + d.h * C); g.addColorStop(0, '#8E1B3A'); g.addColorStop(0.5, '#B3264B'); g.addColorStop(1, '#8E1B3A'); x.fillStyle = g; x.fillRect(px, py + 6, d.w * C, d.h * C - 12); x.strokeStyle = '#E8B84A'; x.lineWidth = 3; x.strokeRect(px + 6, py + 12, d.w * C - 12, d.h * C - 24); x.lineWidth = 1; x.setLineDash([4, 4]); x.strokeRect(px + 12, py + 18, d.w * C - 24, d.h * C - 36); x.setLineDash([]); }
    if (d.t === 'sangue') { x.fillStyle = 'rgba(120,10,25,.55)'; for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(px + 15 + r() * 20, py + 15 + r() * 20, 3 + r() * 9, 0, 7); x.fill(); } }
    if (d.t === 'ossos') { x.strokeStyle = '#D8D0BE'; x.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = r() * 7, cx = px + 10 + r() * 30, cy = py + 10 + r() * 30; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - Math.cos(a) * 8, cy - Math.sin(a) * 8); x.lineTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8); x.stroke(); } if (r() < 0.4) { x.fillStyle = '#E6DFCF'; x.beginPath(); x.arc(px + 25, py + 25, 7, 0, 7); x.fill(); x.fillStyle = '#111C21'; x.beginPath(); x.arc(px + 22, py + 24, 1.8, 0, 7); x.arc(px + 28, py + 24, 1.8, 0, 7); x.fill(); } }
    if (d.t === 'entulho') { for (let k = 0; k < 7; k++) { x.fillStyle = `hsl(200,10%,${30 + r() * 20}%)`; x.beginPath(); x.ellipse(px + r() * C, py + r() * C, 2 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); x.fill(); } }
    if (d.t === 'teia') { x.save(); x.translate(px + (d.f ? C : 0), py); if (d.f) x.scale(-1, 1); x.strokeStyle = 'rgba(230,230,240,.45)'; x.lineWidth = 1; for (let k = 1; k <= 4; k++) { x.beginPath(); x.arc(0, 0, k * 9, 0, Math.PI / 2); x.stroke(); } for (let a = 0; a <= 4; a++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a * Math.PI / 8) * 40, Math.sin(a * Math.PI / 8) * 40); x.stroke(); } x.restore(); }
  });
}
function sombra(x, cx, cy, rx, ry) { x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(cx + 4, cy + 6, rx, ry, 0, 0, 7); x.fill(); }
function pintarDecAlto(M, x, r) {
  const C = CS;
  M.dec.forEach((d) => {
    const px = d.x * C, py = d.y * C, cx = px + C / 2, cy = py + C / 2;
    switch (d.t) {
      case 'coluna': { sombra(x, cx, cy, 19, 19); const g = x.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 20); g.addColorStop(0, M.tema === 'templo' ? '#F4FAFC' : '#9DB4BD'); g.addColorStop(1, M.tema === 'templo' ? '#9AAFB7' : '#33474F'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 18, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 2; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.stroke(); break; }
      case 'estatua': { sombra(x, cx, cy, 18, 14); x.fillStyle = '#6B7A80'; x.fillRect(px + 7, py + 7, C - 14, C - 14); const g = x.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 16); g.addColorStop(0, '#E6EEF1'); g.addColorStop(1, '#869AA2'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy - 2, 11, 0, 7); x.fill(); x.beginPath(); x.arc(cx, cy - 12, 6, 0, 7); x.fill(); break; }
      case 'altar': { sombra(x, cx, cy, 22, 14); const g = x.createLinearGradient(px, py, px, py + C); g.addColorStop(0, '#F2EAD3'); g.addColorStop(1, '#BFAE88'); x.fillStyle = g; rr(x, px + 5, py + 8, C - 10, C - 16, 4); x.fill(); x.strokeStyle = '#E8B84A'; x.lineWidth = 2; x.stroke(); [[px + 12, py + 15], [px + C - 12, py + 15]].forEach(([a, b]) => { x.fillStyle = '#FFF4D6'; x.fillRect(a - 2, b - 2, 4, 9); x.fillStyle = '#FFB547'; x.beginPath(); x.ellipse(a, b - 5, 2.5, 4, 0, 0, 7); x.fill(); }); x.fillStyle = '#B3264B'; x.fillRect(cx - 6, cy - 2, 12, 9); break; }
      case 'sarcofago': { sombra(x, px + C, cy, 44, 18); const g = x.createLinearGradient(px, py, px, py + C); g.addColorStop(0, '#93A3AA'); g.addColorStop(1, '#56666D'); x.fillStyle = g; rr(x, px + 6, py + 10, C * 2 - 12, C - 20, 8); x.fill(); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.stroke(); x.strokeStyle = '#C3D1D6'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 28, cy); x.lineTo(px + C * 2 - 28, cy); x.moveTo(px + C, py + 16); x.lineTo(px + C, py + C - 16); x.stroke(); break; }
      case 'braseiro': { sombra(x, cx, cy, 16, 12); x.fillStyle = '#3A2A1C'; x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fill(); x.strokeStyle = '#B08040'; x.lineWidth = 3; x.stroke(); fogo(x, cx, cy, 11, r); break; }
      case 'mesa': { sombra(x, cx, cy, 30, 18); x.fillStyle = '#6B4524'; rr(x, px - 10, py + 6, C + 20, C - 12, 5); x.fill(); x.strokeStyle = '#3D2610'; x.lineWidth = 2; x.stroke(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(px - 8, py + 6 + k * 9.5); x.lineTo(px + C + 8, py + 6 + k * 9.5); x.stroke(); } x.fillStyle = '#E8DFC8'; x.fillRect(cx - 12, cy - 6, 14, 10); x.fillStyle = '#C0392B'; x.beginPath(); x.arc(cx + 12, cy, 4, 0, 7); x.fill(); break; }
      case 'bau': { sombra(x, cx, cy, 16, 10); x.fillStyle = '#7A4A1E'; rr(x, px + 10, py + 14, C - 20, C - 26, 4); x.fill(); x.fillStyle = '#E8B84A'; x.fillRect(px + 10, py + 22, C - 20, 3); x.fillRect(cx - 3, py + 19, 6, 8); x.strokeStyle = '#3D2610'; x.lineWidth = 2; rr(x, px + 10, py + 14, C - 20, C - 26, 4); x.stroke(); break; }
      case 'tocha': { const yb = d.lado > 0 ? py + C - 6 : py + 6; x.fillStyle = '#4A3018'; x.fillRect(cx - 3, yb - 4, 6, 8); fogo(x, cx, yb + (d.lado > 0 ? 3 : -3), 6, r); break; }
      case 'estalagmite': { sombra(x, cx, cy, 16, 12); const g = x.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, 17); g.addColorStop(0, '#9C8672'); g.addColorStop(1, '#3E2F24'); x.fillStyle = g; x.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr_ = 12 + r() * 6; x.lineTo(cx + Math.cos(a) * rr_, cy + Math.sin(a) * rr_); } x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx - 3, cy - 3, 3, 0, 7); x.fill(); break; }
      case 'cristal': { for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.6, L = 12 + r() * 12, bx = cx + (r() - 0.5) * 12, by = cy + 6; x.fillStyle = d.c; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(bx - 4, by); x.lineTo(bx + Math.cos(a) * L, by + Math.sin(a) * L); x.lineTo(bx + 4, by); x.closePath(); x.fill(); x.globalAlpha = 1; x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1; x.stroke(); } break; }
      case 'cogumelo': { for (let k = 0; k < 3; k++) { const bx = px + 12 + r() * 26, by = py + 14 + r() * 24; x.fillStyle = '#E8E0D0'; x.fillRect(bx - 1.5, by, 3, 7); x.fillStyle = '#7DFF9A'; x.beginPath(); x.ellipse(bx, by, 6, 4, 0, Math.PI, 0); x.fill(); } break; }
      case 'pedras': case 'rocha': { const n = d.t === 'rocha' ? 1 : 3; for (let k = 0; k < n; k++) { const bx = d.t === 'rocha' ? cx : px + 10 + r() * 30, by = d.t === 'rocha' ? cy : py + 10 + r() * 30, s = d.t === 'rocha' ? 17 : 5 + r() * 5; sombra(x, bx, by, s, s * 0.7); const g = x.createRadialGradient(bx - s / 3, by - s / 3, 1, bx, by, s); g.addColorStop(0, '#A3B1B6'); g.addColorStop(1, '#46555B'); x.fillStyle = g; x.beginPath(); x.ellipse(bx, by, s, s * 0.8, r(), 0, 7); x.fill(); } break; }
      case 'arvore': { const s = 26 * d.s; sombra(x, cx + 6, cy + 6, s, s * 0.8); const hh = 110 + d.h * 30; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, ox = Math.cos(a) * s * 0.45, oy = Math.sin(a) * s * 0.45; const g = x.createRadialGradient(cx + ox - 5, cy + oy - 6, 2, cx + ox, cy + oy, s * 0.7); g.addColorStop(0, `hsl(${hh},45%,40%)`); g.addColorStop(1, `hsl(${hh},50%,18%)`); x.fillStyle = g; x.beginPath(); x.arc(cx + ox, cy + oy, s * 0.62, 0, 7); x.fill(); } const g = x.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, s * 0.7); g.addColorStop(0, `hsl(${hh - 10},55%,50%)`); g.addColorStop(1, `hsl(${hh},50%,24%)`); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, s * 0.55, 0, 7); x.fill(); break; }
      case 'arbusto': { for (let k = 0; k < 4; k++) { const bx = px + 14 + r() * 22, by = py + 14 + r() * 22; x.fillStyle = `hsl(${100 + r() * 30},45%,${24 + r() * 10}%)`; x.beginPath(); x.arc(bx, by, 7 + r() * 5, 0, 7); x.fill(); } break; }
      case 'flores': { for (let k = 0; k < 7; k++) { x.fillStyle = ['#FF8AE2', '#FFD86B', '#FFFFFF', '#B06BFF'][Math.floor(r() * 4)]; x.beginPath(); x.arc(px + r() * C, py + r() * C, 2, 0, 7); x.fill(); } break; }
      case 'fogueira': { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(cx, cy, 20, 0, 7); x.fill(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; x.fillStyle = '#7C8A90'; x.beginPath(); x.arc(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, 4.5, 0, 7); x.fill(); } x.strokeStyle = '#5E3A18'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 9, cy + 6); x.lineTo(cx + 9, cy - 6); x.moveTo(cx - 9, cy - 6); x.lineTo(cx + 9, cy + 6); x.stroke(); fogo(x, cx, cy, 10, r); break; }
      case 'tenda': { sombra(x, cx, cy, 30, 20); x.fillStyle = '#8E1B3A'; x.beginPath(); x.moveTo(px - 5, py + C - 2); x.lineTo(cx, py - 4); x.lineTo(px + C + 5, py + C - 2); x.closePath(); x.fill(); x.fillStyle = '#B3264B'; x.beginPath(); x.moveTo(cx, py - 4); x.lineTo(px + C + 5, py + C - 2); x.lineTo(cx + 4, py + C - 2); x.closePath(); x.fill(); x.strokeStyle = '#E8B84A'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, py - 4); x.lineTo(cx, py + C - 2); x.stroke(); break; }
      case 'ruina': { for (let k = 0; k < 2; k++) { const bx = px + k * C; sombra(x, bx + C / 2, cy, 22, 14); x.fillStyle = '#85939A'; rr(x, bx + 3, py + 12, C - 6, C - 22, 3); x.fill(); x.strokeStyle = '#46555B'; x.lineWidth = 2; x.stroke(); x.fillStyle = 'rgba(90,160,80,.5)'; x.beginPath(); x.arc(bx + 10 + r() * 30, py + 16, 4, 0, 7); x.fill(); } break; }
      case 'ponte': { x.fillStyle = '#6B4524'; x.fillRect(px - 2, py + 2, C + 4, C - 4); x.strokeStyle = '#3D2610'; x.lineWidth = 2; for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(px - 2 + k * 11, py + 2); x.lineTo(px - 2 + k * 11, py + C - 2); x.stroke(); } x.fillStyle = '#3D2610'; x.fillRect(px - 2, py + 2, C + 4, 3); x.fillRect(px - 2, py + C - 5, C + 4, 3); break; }
    }
  });
}
function fogo(x, cx, cy, s, r) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, s * 1.6); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.35, 'rgba(255,170,60,.95)'); g.addColorStop(0.7, 'rgba(230,80,30,.6)'); g.addColorStop(1, 'rgba(230,80,30,0)');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, s * 1.6, 0, 7); x.fill();
  x.fillStyle = '#FFF6D0'; x.beginPath(); x.ellipse(cx, cy - s * 0.2, s * 0.35, s * 0.6, 0, 0, 7); x.fill();
}
function iluminar(M, c, x, escuro) {
  x.fillStyle = `rgba(2,8,12,${escuro})`; x.fillRect(0, 0, c.width, c.height);
  x.save(); x.globalCompositeOperation = 'lighter';
  M.luzes.forEach((l) => { const cx = l.x * CS, cy = l.y * CS, R = l.r * CS; const g = x.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(${l.c},.32)`); g.addColorStop(0.5, `rgba(${l.c},.12)`); g.addColorStop(1, `rgba(${l.c},0)`); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); });
  x.restore();
}
function mascara(M, valor) {
  const m = document.createElement('canvas'); m.width = M.W; m.height = M.H; const mx = m.getContext('2d'); const id = mx.createImageData(M.W, M.H);
  for (let i = 0; i < M.g.length; i++) { const on = valor(M.g[i]); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = on ? 255 : 0; }
  mx.putImageData(id, 0, 0);
  // amplia suavemente e aplica limiar para bordas orgânicas
  const big = document.createElement('canvas'); big.width = M.W * CS; big.height = M.H * CS; const bx = big.getContext('2d');
  const mid = document.createElement('canvas'); mid.width = M.W * 6; mid.height = M.H * 6; const mm = mid.getContext('2d'); mm.imageSmoothingEnabled = true; mm.drawImage(m, 0, 0, mid.width, mid.height);
  mm.filter = 'blur(4px)'; mm.drawImage(mid, 0, 0); mm.filter = 'none';
  const d = mm.getImageData(0, 0, mid.width, mid.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 120 ? 255 : 0; mm.putImageData(d, 0, 0);
  bx.imageSmoothingEnabled = true; bx.drawImage(mid, 0, 0, big.width, big.height);
  return big;
}
function pintarCaverna(M, c, x, r) {
  const C = CS; const W = c.width, H = c.height;
  // rocha
  x.fillStyle = '#140C0A'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < M.W * M.H * 2; i++) { x.fillStyle = `hsla(${20 + r() * 20},20%,${8 + r() * 12}%,.7)`; const s = 4 + r() * 16; x.beginPath(); x.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, 7); x.fill(); }
  // piso orgânico
  const mk = mascara(M, (v) => v !== 0);
  const chao = document.createElement('canvas'); chao.width = W; chao.height = H; const cx_ = chao.getContext('2d');
  cx_.fillStyle = '#4A3A30'; cx_.fillRect(0, 0, W, H);
  for (let i = 0; i < M.W * M.H * 3; i++) { cx_.fillStyle = `hsla(${18 + r() * 20},${18 + r() * 10}%,${22 + r() * 14}%,.6)`; const s = 3 + r() * 12; cx_.beginPath(); cx_.ellipse(r() * W, r() * H, s, s * 0.7, r() * 3, 0, 7); cx_.fill(); }
  for (let i = 0; i < M.W * M.H * 1.2; i++) { cx_.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`; cx_.beginPath(); cx_.arc(r() * W, r() * H, 1 + r() * 2.5, 0, 7); cx_.fill(); }
  // água
  for (let Y = 0; Y < M.H; Y++) for (let X = 0; X < M.W; X++) if (M.g[Y * M.W + X] === 4) { const g = cx_.createRadialGradient(X * C + 25, Y * C + 25, 4, X * C + 25, Y * C + 25, 40); g.addColorStop(0, '#2E8FD8'); g.addColorStop(1, '#0E3A66'); cx_.fillStyle = g; cx_.beginPath(); cx_.arc(X * C + 25, Y * C + 25, 32, 0, 7); cx_.fill(); }
  cx_.globalCompositeOperation = 'destination-in'; cx_.drawImage(mk, 0, 0);
  // borda iluminada
  const borda = document.createElement('canvas'); borda.width = W; borda.height = H; const bb = borda.getContext('2d');
  [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, -7], [0, 7], [-7, 0], [7, 0]].forEach(([dx, dy]) => bb.drawImage(mk, dx, dy)); bb.globalCompositeOperation = 'source-in'; bb.fillStyle = '#8A6A52'; bb.fillRect(0, 0, W, H);
  x.drawImage(borda, 0, 0); x.drawImage(chao, 0, 0);
  // sombra interna
  const sm = document.createElement('canvas'); sm.width = W; sm.height = H; const sx = sm.getContext('2d'); sx.filter = 'blur(10px)'; sx.fillStyle = '#000'; sx.fillRect(0, 0, W, H); sx.globalCompositeOperation = 'destination-out'; sx.drawImage(mk, 0, 0); sx.filter = 'none'; sx.globalCompositeOperation = 'destination-in'; sx.drawImage(mk, 0, 0);
  x.globalAlpha = 0.7; x.drawImage(sm, 0, 0); x.globalAlpha = 1;
  pintarDecAlto(M, x, r);
  iluminar(M, c, x, 0.45);
  return c;
}
function pintarFloresta(M, c, x, r) {
  const C = CS, W = c.width, H = c.height;
  x.fillStyle = '#244A26'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < M.W * M.H * 4; i++) { x.fillStyle = `hsla(${95 + r() * 35},${35 + r() * 20}%,${18 + r() * 16}%,.55)`; const s = 4 + r() * 16; x.beginPath(); x.ellipse(r() * W, r() * H, s, s * 0.7, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < M.W * M.H * 6; i++) { x.strokeStyle = `hsla(${90 + r() * 30},45%,${30 + r() * 20}%,.5)`; x.lineWidth = 1; const a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 4, b - 4 - r() * 4); x.stroke(); }
  // clareiras
  M.salas.forEach((s) => { const g = x.createRadialGradient((s.x + s.w / 2) * C, (s.y + s.h / 2) * C, 10, (s.x + s.w / 2) * C, (s.y + s.h / 2) * C, s.w * C * 0.6); g.addColorStop(0, 'rgba(160,190,90,.35)'); g.addColorStop(1, 'rgba(160,190,90,0)'); x.fillStyle = g; x.fillRect(s.x * C - C, s.y * C - C, (s.w + 2) * C, (s.h + 2) * C); });
  // trilha
  const tri = M.trilha.map(([a, b]) => [a, b]);
  x.strokeStyle = '#6B5137'; x.lineWidth = C * 1.7; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); tri.forEach(([a, b], i) => { const X = (a + 1) * C, Y = (b + 0.5) * C; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
  x.strokeStyle = '#8A6C4A'; x.lineWidth = C * 1.2; x.stroke();
  for (let i = 0; i < 600; i++) { const [a, b] = tri[Math.floor(r() * tri.length)]; x.fillStyle = `rgba(60,40,25,${0.3 + r() * 0.3})`; x.beginPath(); x.arc((a + 1) * C + (r() - 0.5) * C, (b + 0.5) * C + (r() - 0.5) * C, 1 + r() * 2.5, 0, 7); x.fill(); }
  // rio
  const rio = M.rio; x.lineCap = 'round'; x.lineJoin = 'round';
  [[C * 3.6, '#5C4A33'], [C * 3.1, '#1D5E8C'], [C * 2.3, '#2E86C1'], [C * 1.2, '#5DADE2']].forEach(([w, cor]) => { x.strokeStyle = cor; x.lineWidth = w; x.beginPath(); rio.forEach(([a, b], i) => { const X = (a + 0.5) * C, Y = (b + 0.5) * C; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); });
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; for (let i = 0; i < rio.length; i += 2) { const [a, b] = rio[i]; x.beginPath(); x.moveTo((a + 0.2) * C, (b + 0.3 + r() * 0.4) * C); x.lineTo((a + 0.8) * C, (b + 0.3 + r() * 0.4) * C); x.stroke(); }
  pintarDecAlto(M, x, r);
  iluminar(M, c, x, 0.18);
  return c;
}

function pintarPantano(M, c, x, r) {
  const C = CS, W = c.width, H = c.height;
  // água tóxica
  const ga = x.createLinearGradient(0, 0, W, H); ga.addColorStop(0, '#16603A'); ga.addColorStop(0.5, '#2A8A3E'); ga.addColorStop(1, '#145234'); x.fillStyle = ga; x.fillRect(0, 0, W, H);
  for (let i = 0; i < M.W * M.H * 2; i++) { x.fillStyle = `hsla(${105 + r() * 35},${55 + r() * 25}%,${22 + r() * 18}%,.35)`; const s = 6 + r() * 22; x.beginPath(); x.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < M.W * M.H * 0.5; i++) { x.strokeStyle = `rgba(130,255,190,${0.05 + r() * 0.1})`; x.lineWidth = 1.5; const a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); x.bezierCurveTo(a + 20, b - 10, a + 40, b + 10, a + 60, b); x.stroke(); }
  // terra com bordas orgânicas
  const mk = mascara(M, (v) => v !== 4);
  const brilho = document.createElement('canvas'); brilho.width = W; brilho.height = H; const bb = brilho.getContext('2d');
  bb.filter = 'blur(9px)'; bb.drawImage(mk, 0, 0); bb.filter = 'none'; bb.globalCompositeOperation = 'source-in'; bb.fillStyle = 'rgba(120,255,170,.85)'; bb.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.55; x.drawImage(brilho, 0, 0); x.restore();
  const lama = document.createElement('canvas'); lama.width = W; lama.height = H; const lm = lama.getContext('2d');
  [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 6], [0, -6], [6, 0], [-6, 0]].forEach(([dx, dy]) => lm.drawImage(mk, dx, dy)); lm.globalCompositeOperation = 'source-in'; lm.fillStyle = '#4A3320'; lm.fillRect(0, 0, W, H);
  x.drawImage(lama, 0, 0);
  const chao = document.createElement('canvas'); chao.width = W; chao.height = H; const ch = chao.getContext('2d');
  ch.fillStyle = '#4C5A22'; ch.fillRect(0, 0, W, H);
  for (let i = 0; i < M.W * M.H * 3; i++) { ch.fillStyle = `hsla(${62 + r() * 30},${35 + r() * 25}%,${20 + r() * 18}%,.55)`; const s = 4 + r() * 14; ch.beginPath(); ch.ellipse(r() * W, r() * H, s, s * 0.7, r() * 3, 0, 7); ch.fill(); }
  for (let i = 0; i < M.W * M.H * 0.6; i++) { ch.fillStyle = `rgba(70,45,25,${0.2 + r() * 0.25})`; ch.beginPath(); ch.ellipse(r() * W, r() * H, 6 + r() * 12, 4 + r() * 8, r() * 3, 0, 7); ch.fill(); }
  ch.globalCompositeOperation = 'destination-in'; ch.drawImage(mk, 0, 0);
  x.drawImage(chao, 0, 0);
  // decoração do chão e da água
  M.dec.forEach((d) => {
    const px = d.x * C, py = d.y * C, cx = px + C / 2, cy = py + C / 2;
    if (d.t === 'vitoria') { for (let k = 0; k < 2; k++) { const bx = px + 10 + r() * 30, by = py + 10 + r() * 30, rr_ = 6 + r() * 5; x.fillStyle = `hsl(${95 + r() * 25},45%,${34 + r() * 10}%)`; x.beginPath(); x.moveTo(bx, by); x.arc(bx, by, rr_, d.a + 0.4, d.a + Math.PI * 2 - 0.1); x.closePath(); x.fill(); x.strokeStyle = 'rgba(20,50,20,.5)'; x.lineWidth = 1; x.stroke(); } }
    if (d.t === 'bolhas') { x.strokeStyle = 'rgba(190,255,200,.5)'; x.lineWidth = 1.3; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(px + 12 + r() * 26, py + 12 + r() * 26, 2 + r() * 4, 0, 7); x.stroke(); } }
    if (d.t === 'passarela') { x.save(); x.translate(cx, cy); const g = x.createLinearGradient(-C / 2, 0, C / 2, 0); g.addColorStop(0, '#7A5230'); g.addColorStop(1, '#5A3A1E'); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-C / 2 + 3, -C / 2 + 5, C, C); x.fillStyle = g; x.fillRect(-C / 2, -C / 2 + 2, C, C - 4); x.strokeStyle = '#2E1C0D'; x.lineWidth = 2; for (let k = -C / 2; k <= C / 2; k += 10) { x.beginPath(); x.moveTo(k, -C / 2 + 2); x.lineTo(k, C / 2 - 2); x.stroke(); } x.fillStyle = '#3B2614'; [[-C / 2 + 3, -C / 2 + 3], [C / 2 - 7, -C / 2 + 3], [-C / 2 + 3, C / 2 - 7], [C / 2 - 7, C / 2 - 7]].forEach(([a, b]) => x.fillRect(a, b, 4, 4)); x.restore(); }
    if (d.t === 'ossada') { x.strokeStyle = '#E7DCC2'; x.lineCap = 'round'; x.lineWidth = 3; for (let k = 0; k < 4; k++) { const a = r() * 7, bx = px + 12 + r() * 26, by = py + 12 + r() * 26; x.beginPath(); x.moveTo(bx - Math.cos(a) * 7, by - Math.sin(a) * 7); x.lineTo(bx + Math.cos(a) * 7, by + Math.sin(a) * 7); x.stroke(); } }
    if (d.t === 'junco') { x.strokeStyle = '#6F8F2C'; x.lineWidth = 2; for (let k = 0; k < 7; k++) { const bx = px + 10 + r() * 30, by = py + 30 + r() * 12; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + (r() - 0.5) * 10, by - 14, bx + (r() - 0.5) * 14, by - 24 - r() * 8); x.stroke(); } x.fillStyle = '#5A3A1E'; for (let k = 0; k < 2; k++) { x.beginPath(); x.ellipse(px + 15 + r() * 20, py + 8 + r() * 10, 2.5, 6, 0, 0, 7); x.fill(); } }
  });
  pintarCranio(M, x, r);
  pintarDecAlto(M, x, r);
  M.dec.forEach((d) => {
    const px = d.x * C, py = d.y * C, cx = px + C / 2, cy = py + C / 2;
    if (d.t === 'arvorePantano') { const s = 28 * d.s; sombra(x, cx + 6, cy + 6, s, s * 0.8); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + d.h, ox = Math.cos(a) * s * 0.42, oy = Math.sin(a) * s * 0.42; const g = x.createRadialGradient(cx + ox - 5, cy + oy - 6, 2, cx + ox, cy + oy, s * 0.62); g.addColorStop(0, `hsl(${70 + d.h * 20},45%,${38 + d.h * 8}%)`); g.addColorStop(1, `hsl(${80 + d.h * 20},50%,14%)`); x.fillStyle = g; x.beginPath(); x.arc(cx + ox, cy + oy, s * 0.55, 0, 7); x.fill(); } x.strokeStyle = 'rgba(160,190,90,.5)'; x.lineWidth = 1.5; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx + (r() - 0.5) * s, cy + (r() - 0.5) * s, 4 + r() * 6, 0, 3); x.stroke(); } }
    if (d.t === 'cogumeloVermelho') { for (let k = 0; k < 2; k++) { const bx = px + 12 + r() * 26, by = py + 12 + r() * 26, rr_ = 7 + r() * 5; const g = x.createRadialGradient(bx - 2, by - 3, 1, bx, by, rr_); g.addColorStop(0, '#FF6B5A'); g.addColorStop(1, '#8E1B2A'); x.fillStyle = g; x.beginPath(); x.arc(bx, by, rr_, 0, 7); x.fill(); x.strokeStyle = '#F3D6C8'; x.lineWidth = 1.4; x.beginPath(); x.arc(bx, by, rr_ * 0.55, 0, 7); x.stroke(); x.beginPath(); x.arc(bx, by, rr_ * 0.25, 0, 7); x.stroke(); } }
    if (d.t === 'toco') { sombra(x, cx, cy, 15, 11); x.fillStyle = '#5A3A1E'; x.beginPath(); x.arc(cx, cy, 13, 0, 7); x.fill(); x.fillStyle = '#A27447'; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill(); x.strokeStyle = '#6B4524'; x.lineWidth = 1.2; [7, 4].forEach((k) => { x.beginPath(); x.arc(cx, cy, k, 0, 7); x.stroke(); }); }
    if (d.t === 'tronco') { x.save(); x.translate(cx, cy); x.rotate(d.a); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(-36, -7, 76, 18); const g = x.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, '#8A5D35'); g.addColorStop(1, '#4A2E17'); x.fillStyle = g; rr(x, -38, -9, 76, 18, 8); x.fill(); x.strokeStyle = '#2E1C0D'; x.lineWidth = 1.2; for (let k = -30; k < 34; k += 9) { x.beginPath(); x.moveTo(k, -7); x.lineTo(k + 6, 7); x.stroke(); } x.fillStyle = '#B88A5A'; x.beginPath(); x.ellipse(38, 0, 4, 9, 0, 0, 7); x.fill(); x.restore(); }
    if (d.t === 'lanterna') { x.fillStyle = '#2E1C0D'; x.fillRect(cx - 1.5, cy - 18, 3, 18); fogo(x, cx, cy - 20, 5, r); }
    if (d.t === 'caldeirao') { sombra(x, cx, cy, 17, 12); x.fillStyle = '#1E2326'; x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fill(); const g = x.createRadialGradient(cx, cy, 1, cx, cy, 11); g.addColorStop(0, '#C8FF7A'); g.addColorStop(1, '#3E9A2E'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 11, 0, 7); x.fill(); fogo(x, cx, cy + 16, 5, r); }
  });
  iluminar(M, c, x, 0.16);
  return c;
}
// crânio colossal visto de cima: abóbada de osso, órbitas, chifres e mandíbula com presas
function pintarCranio(M, x, r) {
  const k = M.cranio; if (!k) return; const C = CS; const cx = (k.x + k.w / 2) * C, cy = (k.y + k.h / 2) * C, RX = k.w * C / 2, RY = k.h * C / 2;
  x.save();
  // sombra projetada
  x.fillStyle = 'rgba(0,0,0,.38)'; x.beginPath(); x.ellipse(cx + 12, cy + 14, RX * 0.95, RY * 0.9, 0, 0, 7); x.fill();
  // chifres grossos e curvos (cadeia de discos ao longo de uma curva)
  [-1, 1].forEach((lado) => {
    const p0 = [cx + lado * RX * 0.55, cy - RY * 0.55], p1 = [cx + lado * RX * 1.55, cy - RY * 0.8], p2 = [cx + lado * RX * 1.25, cy - RY * 1.75];
    for (let i = 0; i <= 22; i++) { const t = i / 22, u = 1 - t; const px = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], py = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]; const w = RX * 0.17 * (1 - t * 0.85) + 2; const g = x.createRadialGradient(px - w * 0.3, py - w * 0.3, 1, px, py, w); g.addColorStop(0, '#C2AC84'); g.addColorStop(1, '#4E3B29'); x.fillStyle = g; x.beginPath(); x.arc(px, py, w, 0, 7); x.fill(); if (i % 3 === 0) { x.strokeStyle = 'rgba(40,28,16,.5)'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, w * 0.9, 0.3, 2.8); x.stroke(); } }
  });
  // abóbada de osso envelhecido
  const g = x.createRadialGradient(cx - RX * 0.25, cy - RY * 0.45, RX * 0.05, cx, cy, RX * 1.05); g.addColorStop(0, '#D8C9A2'); g.addColorStop(0.55, '#AE9A6E'); g.addColorStop(1, '#6B5A3C'); x.fillStyle = g;
  x.beginPath(); x.moveTo(cx, cy - RY); x.bezierCurveTo(cx + RX * 1.1, cy - RY, cx + RX * 1.05, cy + RY * 0.2, cx + RX * 0.55, cy + RY * 0.45); x.lineTo(cx - RX * 0.55, cy + RY * 0.45); x.bezierCurveTo(cx - RX * 1.05, cy + RY * 0.2, cx - RX * 1.1, cy - RY, cx, cy - RY); x.fill(); x.strokeStyle = '#4A3B25'; x.lineWidth = 3; x.stroke();
  // sutura central e arcos das sobrancelhas
  x.strokeStyle = 'rgba(70,52,30,.7)'; x.lineWidth = 2; x.beginPath(); let sy_ = cy - RY * 0.95; x.moveTo(cx, sy_); while (sy_ < cy - RY * 0.45) { sy_ += 8; x.lineTo(cx + (r() - 0.5) * 8, sy_); } x.stroke();
  [-1, 1].forEach((l) => { x.strokeStyle = 'rgba(60,45,25,.6)'; x.lineWidth = 4; x.beginPath(); x.arc(cx + l * RX * 0.36, cy - RY * 0.2, RX * 0.27, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); });
  // rachaduras, manchas e musgo
  x.lineWidth = 1.6; for (let i = 0; i < 10; i++) { x.strokeStyle = `rgba(60,45,25,${0.35 + r() * 0.3})`; x.beginPath(); let a = cx + (r() - 0.5) * RX * 1.3, b = cy + (r() - 0.7) * RY * 1.1; x.moveTo(a, b); for (let j = 0; j < 5; j++) { a += (r() - 0.5) * 26; b += (r() - 0.5) * 26; x.lineTo(a, b); } x.stroke(); }
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(90,70,40,${0.12 + r() * 0.15})`; x.beginPath(); x.ellipse(cx + (r() - 0.5) * RX * 1.4, cy + (r() - 0.7) * RY * 1.1, 6 + r() * 14, 4 + r() * 8, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 50; i++) { const a = r() * Math.PI * 2, d = 0.75 + r() * 0.3; x.fillStyle = `rgba(${80 + r() * 40},${120 + r() * 40},45,${0.5 + r() * 0.3})`; x.beginPath(); x.arc(cx + Math.cos(a) * RX * d * 0.95, cy - RY * 0.25 + Math.sin(a) * RY * d * 0.7, 2 + r() * 6, 0, 7); x.fill(); }
  // órbitas profundas com brilho verde
  [-1, 1].forEach((l) => { const ex = cx + l * RX * 0.36, ey = cy - RY * 0.12; x.fillStyle = '#140D07'; x.beginPath(); x.ellipse(ex, ey, RX * 0.19, RY * 0.17, l * 0.35, 0, 7); x.fill(); const gg = x.createRadialGradient(ex, ey, 1, ex, ey, RX * 0.15); gg.addColorStop(0, 'rgba(210,255,140,.95)'); gg.addColorStop(0.4, 'rgba(120,230,70,.6)'); gg.addColorStop(1, 'rgba(40,120,30,0)'); x.fillStyle = gg; x.beginPath(); x.arc(ex, ey, RX * 0.15, 0, 7); x.fill(); });
  // focinho alongado com narinas
  const fy = cy + RY * 0.42; const gf = x.createLinearGradient(0, fy - RY * 0.3, 0, fy + RY * 0.5); gf.addColorStop(0, '#A8946A'); gf.addColorStop(1, '#6E5D3E'); x.fillStyle = gf;
  x.beginPath(); x.moveTo(cx - RX * 0.55, cy + RY * 0.3); x.quadraticCurveTo(cx - RX * 0.5, fy + RY * 0.55, cx, fy + RY * 0.6); x.quadraticCurveTo(cx + RX * 0.5, fy + RY * 0.55, cx + RX * 0.55, cy + RY * 0.3); x.closePath(); x.fill(); x.strokeStyle = '#4A3B25'; x.lineWidth = 2.5; x.stroke();
  [-1, 1].forEach((l) => { x.fillStyle = '#140D07'; x.beginPath(); x.ellipse(cx + l * RX * 0.12, fy + RY * 0.02, RX * 0.05, RY * 0.08, l * 0.4, 0, 7); x.fill(); });
  // boca escura (entrada do covil) com presas
  const by = fy + RY * 0.42; x.fillStyle = '#120A05'; x.beginPath(); x.ellipse(cx, by, RX * 0.26, RY * 0.14, 0, 0, 7); x.fill();
  const gl = x.createRadialGradient(cx, by, 1, cx, by, RX * 0.25); gl.addColorStop(0, 'rgba(255,140,60,.35)'); gl.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = gl; x.beginPath(); x.arc(cx, by, RX * 0.25, 0, 7); x.fill();
  x.fillStyle = '#EFE3C3'; x.strokeStyle = '#6E5B3E'; x.lineWidth = 1.2;
  for (let i = -3; i <= 3; i++) { const tx = cx + i * RX * 0.075, ty = by - RY * 0.13; const h = 12 + (3 - Math.abs(i)) * 3; x.beginPath(); x.moveTo(tx - 5, ty); x.lineTo(tx, ty + h); x.lineTo(tx + 5, ty); x.closePath(); x.fill(); x.stroke(); }
  for (let i = -2; i <= 2; i++) { const tx = cx + i * RX * 0.09, ty = by + RY * 0.13; x.beginPath(); x.moveTo(tx - 4, ty); x.lineTo(tx, ty - 10); x.lineTo(tx + 4, ty); x.closePath(); x.fill(); x.stroke(); }
  x.restore();
}
