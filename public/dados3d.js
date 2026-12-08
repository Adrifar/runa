// Dados 3D com three.js (r128, cdnjs). Cada dado gira, quica e para mostrando a face sorteada.
const Dados3D = (() => {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  let pronto = null, T = null, renderer, scene, camera, cv, ativos = [], raf = 0, fimT = 0;
  const CORES = { 4: ['#FF6A3D', '#7A1F0E'], 6: ['#FFB547', '#8A4B08'], 8: ['#3FD8A8', '#0D5C46'], 10: ['#4EA8FF', '#123B70'], 12: ['#17E9D5', '#0A5B54'], 20: ['#C9D6DF', '#3E5560'], 100: ['#FF4D6D', '#6B1023'] };
  function carregar() {
    if (pronto) return pronto;
    pronto = new Promise((ok) => {
      if (window.THREE) return ok(true);
      const s = document.createElement('script'); s.src = CDN; s.onload = () => ok(!!window.THREE); s.onerror = () => ok(false); document.head.appendChild(s);
      setTimeout(() => ok(!!window.THREE), 8000);
    });
    return pronto;
  }
  function iniciar() {
    if (renderer) return true; T = window.THREE; if (!T) return false;
    cv = document.createElement('canvas'); cv.id = 'dados3d'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    try { renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { cv.remove(); return false; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new T.Scene(); camera = new T.PerspectiveCamera(32, 1, 0.1, 100); camera.position.set(0, 0, 30);
    scene.add(new T.AmbientLight(0xbfd8e0, 0.55));
    const d = new T.DirectionalLight(0xffffff, 0.9); d.position.set(-6, 8, 12); scene.add(d);
    const p = new T.PointLight(0xffb547, 0.9, 60); p.position.set(8, -4, 10); scene.add(p);
    const tam = () => { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); };
    tam(); window.addEventListener('resize', tam);
    return true;
  }
  function geometria(f) {
    if (f === 4) return new T.TetrahedronGeometry(1.25);
    if (f === 6) return new T.BoxGeometry(1.55, 1.55, 1.55);
    if (f === 8) return new T.OctahedronGeometry(1.2);
    if (f === 12) return new T.DodecahedronGeometry(1.2);
    if (f === 20) return new T.IcosahedronGeometry(1.3);
    // d10: trapezoedro pentagonal
    const z0 = 0.11, A = Math.PI * 2 / 5; const U = [], L = [];
    for (let k = 0; k < 5; k++) { U.push(new T.Vector3(Math.cos(k * A), Math.sin(k * A), z0)); L.push(new T.Vector3(Math.cos(k * A + A / 2), Math.sin(k * A + A / 2), -z0)); }
    const n = new T.Vector3().subVectors(L[0], U[0]).cross(new T.Vector3().subVectors(U[1], U[0])); const h = n.dot(U[0]) / n.z;
    const top = new T.Vector3(0, 0, h), bot = new T.Vector3(0, 0, -h); const pos = [];
    const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 5; k++) { const k1 = (k + 1) % 5; tri(top, U[k], L[k]); tri(top, L[k], U[k1]); tri(bot, L[k], U[k1]); tri(bot, L[k1 === 0 ? 0 : k1], U[k1]); }
    // refaz a parte de baixo com orientação consistente
    pos.length = 0;
    for (let k = 0; k < 5; k++) { const k1 = (k + 1) % 5; tri(top, U[k], L[k]); tri(top, L[k], U[k1]); tri(bot, U[k1], L[k]); tri(bot, L[k1], U[k1]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.scale(1.3, 1.3, 1.3); g.computeVertexNormals(); return g;
  }
  function rotulos(f, tipo) {
    if (f === 10 && tipo === 'dezenas') return ['00', '10', '20', '30', '40', '50', '60', '70', '80', '90'];
    if (f === 10) return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return Array.from({ length: f }, (_, i) => String(i + 1));
  }
  function textura(txt, cor) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(48, 40, 10, 64, 64, 90); g.addColorStop(0, cor[0]); g.addColorStop(1, cor[1]); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.font = `800 ${txt.length > 1 ? 46 : 58}px Urbanist, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.55)'; x.strokeText(txt, 64, 66); x.fillStyle = '#FFFDF5'; x.fillText(txt, 64, 66);
    if (txt === '6' || txt === '9') { x.fillRect(46, 96, 36, 5); }
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  // agrupa triângulos por face plana e gera UVs + materiais por face
  function montar(f, tipo) {
    let g = geometria(f); if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position; const nTri = p.count / 3; const faces = [];
    const v = (i) => new T.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    for (let t = 0; t < nTri; t++) {
      const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2); const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a)).normalize();
      const ctr = new T.Vector3().add(a).add(b).add(c).divideScalar(3); if (n.dot(ctr) < 0) n.negate();
      let fc = faces.find((x) => x.n.dot(n) > 0.995); if (!fc) { fc = { n, tris: [] }; faces.push(fc); } fc.tris.push(t);
    }
    const uv = new Float32Array(p.count * 2); g.clearGroups();
    const ordem = []; faces.forEach((fc, fi) => {
      const pts = []; fc.tris.forEach((t) => { for (let j = 0; j < 3; j++) pts.push(v(t * 3 + j)); });
      const c = pts.reduce((s, q) => s.add(q), new T.Vector3()).divideScalar(pts.length); fc.c = c;
      const up = Math.abs(fc.n.z) < 0.9 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
      const ux = new T.Vector3().crossVectors(up, fc.n).normalize(), uy = new T.Vector3().crossVectors(fc.n, ux);
      let R = 0; pts.forEach((q) => { const d = q.clone().sub(c); R = Math.max(R, Math.abs(d.dot(ux)), Math.abs(d.dot(uy))); });
      const esc = f === 4 ? 0.62 : f === 6 ? 1.0 : 0.82;
      fc.tris.forEach((t) => { for (let j = 0; j < 3; j++) { const i = t * 3 + j; const d = v(i).sub(c); uv[i * 2] = 0.5 + d.dot(ux) / (2 * R) / esc; uv[i * 2 + 1] = 0.5 + d.dot(uy) / (2 * R) / esc; } g.addGroup(t * 3, 3, fi); });
      ordem.push(fi);
    });
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const nomes = rotulos(f, tipo); const cor = CORES[tipo === 'dezenas' ? 100 : f] || CORES[20];
    const mats = faces.map((fc, i) => new T.MeshStandardMaterial({ map: textura(nomes[i % nomes.length], cor), roughness: 0.32, metalness: 0.12, flatShading: true }));
    const malha = new T.Mesh(g, mats);
    const arestas = new T.LineSegments(new T.EdgesGeometry(g, 10), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); malha.add(arestas);
    return { malha, faces, nomes };
  }
  function animar() {
    const agora = performance.now(); let vivo = false;
    ativos.forEach((d) => {
      const e = clamp((agora - d.t0) / d.dur, 0, 1); const ease = 1 - Math.pow(1 - e, 3);
      const x = d.x0 + (d.x1 - d.x0) * ease, y = d.y0 + (d.y1 - d.y0) * ease;
      const pulos = Math.abs(Math.sin(e * Math.PI * 3.2)) * (1 - e) * 4.2; d.obj.position.set(x, y, pulos);
      const fase = Math.floor(e * 3.2); if (fase !== d.fase && e < 0.98) { d.fase = fase; Som.clack(1 - e * 0.6); }
      const resid = new T.Quaternion().setFromAxisAngle(d.eixo, d.giro * Math.pow(1 - ease, 1.6)); d.obj.quaternion.copy(resid.multiply(d.qFinal));
      d.sombra.position.set(x + 0.25, y - 0.35, -1.4); d.sombra.scale.setScalar(1 - pulos * 0.08);
      if (e < 1) vivo = true;
      else if (!d.fimOk) { d.fimOk = true; d.halo.visible = true; }
      if (d.halo.visible) { const k = (agora - d.t0 - d.dur) / 600; d.halo.material.opacity = Math.max(0, 0.55 * (1 - k * 0.5)); d.halo.scale.setScalar(1.4 + Math.min(1, k) * 0.6); d.halo.position.set(x, y, -1.3); }
    });
    renderer.render(scene, camera);
    if (vivo || agora < fimT) raf = requestAnimationFrame(animar);
    else { limpar(); }
  }
  function limpar() { ativos.forEach((d) => { scene.remove(d.obj); scene.remove(d.sombra); scene.remove(d.halo); }); ativos = []; renderer.render(scene, camera); cv.style.opacity = '0'; }
  async function mostrar(lista, critico) {
    if (!lista || !lista.length) return; if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ok = await carregar(); if (!ok || !iniciar()) return;
    cancelAnimationFrame(raf); limpar(); cv.style.opacity = '1';
    const vis = lista.slice(0, 8); const n = vis.length; const larg = Math.min(15, 3.1 * n);
    vis.forEach((it, i) => {
      const { malha, faces, nomes } = montar(it.f, it.tipo); const idx = Math.max(0, nomes.indexOf(String(it.rotulo ?? it.v))); const face = faces[idx] || faces[0];
      const q1 = new T.Quaternion().setFromUnitVectors(face.n.clone().normalize(), new T.Vector3(0, 0, 1));
      const q2 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), (Math.random() - 0.5) * 0.9);
      const sombra = new T.Mesh(new T.CircleGeometry(1.25, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
      const halo = new T.Mesh(new T.RingGeometry(1.2, 1.7, 40), new T.MeshBasicMaterial({ color: critico === 'crit' ? 0xffc857 : critico === 'falha' ? 0xff4d6d : 0x17e9d5, transparent: true, opacity: 0.5 })); halo.visible = false;
      scene.add(sombra); scene.add(halo); scene.add(malha);
      const x1 = n === 1 ? 0 : -larg / 2 + (larg * i) / (n - 1), y1 = -1 + (Math.random() - 0.5) * 1.2;
      ativos.push({ obj: malha, sombra, halo, qFinal: q2.multiply(q1), eixo: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), giro: Math.PI * (7 + Math.random() * 5), x0: 11 + Math.random() * 3, y0: -7 + Math.random() * 3, x1, y1, t0: performance.now() + i * 70, dur: 1250 + Math.random() * 300, fase: -1 });
    });
    fimT = performance.now() + 3400; raf = requestAnimationFrame(animar);
    if (critico === 'crit') setTimeout(() => Som.brilho(), 1400); else if (critico === 'falha') setTimeout(() => Som.grave(), 1400);
  }
  return { mostrar, carregar };
})();
