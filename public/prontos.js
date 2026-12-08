// Mapas prontos (pinturas) com áreas de animação já marcadas
const MAPAS_PRONTOS = [
  { id: 'enseada', nome: 'Enseada do Naufrágio', desc: 'Mar revolto, ninho de ossos rúnicos e dois navios destroçados', img: '/mapas/enseada.jpg', thumb: '/mapas/enseada_t.jpg', escala: 33, masc: { agua: '/mapas/enseada_agua.png', fogo: '/mapas/enseada_fogo.png', magia: '/mapas/enseada_magia.png' } },
  { id: 'astrolabio', nome: 'Salão do Astrolábio', desc: 'Grande salão com o globo dourado girando, escadarias e taverna', video: '/mapas/astrolabio.mp4', thumb: '/mapas/astrolabio_t.jpg', escala: 40, recorte: '/mapas/astrolabio_recorte.png', masc: { fogo: '/mapas/astrolabio_fogo.png', magia: '/mapas/astrolabio_magia.png' } },
  { id: 'masmorra', nome: 'Masmorra das Mil Câmaras', desc: 'Labirinto com lava, cachoeiras, cristais, portais e o salão do dragão', img: '/mapas/masmorra.jpg', thumb: '/mapas/masmorra_t.jpg', escala: 25, masc: { agua: '/mapas/masmorra_agua.png', lava: '/mapas/masmorra_lava.png', fogo: '/mapas/masmorra_fogo.png', magia: '/mapas/masmorra_magia.png' } },
  { id: 'cranio', nome: 'Ilha do Crânio Dracônico', desc: 'Vila sobre palafitas no crânio de um dragão, rio e portal', img: '/mapas/cranio.jpg', thumb: '/mapas/cranio_t.jpg', escala: 33, masc: { agua: '/mapas/cranio_agua.png', fogo: '/mapas/cranio_fogo.png', magia: '/mapas/cranio_magia.png' } },
];
const _prontoCache = {};
// carrega imagem e máscaras de um mapa pronto; devolve {img, masc:{k:img}} quando tudo estiver pronto
function pronto(id, aoCarregar) {
  const p = MAPAS_PRONTOS.find((x) => x.id === id); if (!p) return null;
  let c = _prontoCache[id];
  if (!c) {
    c = _prontoCache[id] = { id, img: null, masc: {}, recorte: null, falta: 1 + Object.keys(p.masc).length + (p.recorte ? 1 : 0), cbs: [] };
    const fim = () => { if (--c.falta === 0) { c.ok = true; c.cbs.forEach((f) => f(c)); c.cbs = []; } };
    if (p.video) {
      // mapa animado em vídeo: em loop, mudo, sem controles
      const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v._pronto = id;
      let feito = false; const ok = () => { if (feito) return; feito = true; c.img = v; v.play().catch(() => {}); fim(); };
      v.addEventListener('loadeddata', ok); v.addEventListener('error', () => { if (!feito) { feito = true; fim(); } }); v.src = p.video; v.load();
    } else { const im = new Image(); im.onload = () => { c.img = im; fim(); }; im.onerror = fim; im.src = p.img; im._pronto = id; }
    if (p.recorte) { const r = new Image(); r.onload = () => { c.recorte = r; fim(); }; r.onerror = fim; r.src = p.recorte; }
    Object.entries(p.masc).forEach(([k, u]) => { const m = new Image(); m.onload = () => { c.masc[k] = m; fim(); }; m.onerror = fim; m.src = u; });
  }
  if (c.ok) return c; if (aoCarregar && !c.cbs.includes(aoCarregar)) c.cbs.push(aoCarregar); return null;
}
