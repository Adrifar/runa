// Mapas prontos (pinturas) com áreas de animação já marcadas
const MAPAS_PRONTOS = [
  { id: 'enseada', nome: 'Enseada do Naufrágio', desc: 'Mar revolto, ninho de ossos rúnicos e dois navios destroçados', img: '/mapas/enseada.jpg', thumb: '/mapas/enseada_t.jpg', escala: 33, masc: { agua: '/mapas/enseada_agua.png', fogo: '/mapas/enseada_fogo.png', magia: '/mapas/enseada_magia.png' } },
  { id: 'cranio', nome: 'Ilha do Crânio Dracônico', desc: 'Vila sobre palafitas no crânio de um dragão, rio e portal', img: '/mapas/cranio.jpg', thumb: '/mapas/cranio_t.jpg', escala: 33, masc: { agua: '/mapas/cranio_agua.png', fogo: '/mapas/cranio_fogo.png', magia: '/mapas/cranio_magia.png' } },
];
const _prontoCache = {};
// carrega imagem e máscaras de um mapa pronto; devolve {img, masc:{k:img}} quando tudo estiver pronto
function pronto(id, aoCarregar) {
  const p = MAPAS_PRONTOS.find((x) => x.id === id); if (!p) return null;
  let c = _prontoCache[id];
  if (!c) {
    c = _prontoCache[id] = { id, img: null, masc: {}, falta: 1 + Object.keys(p.masc).length, cbs: [] };
    const fim = () => { if (--c.falta === 0) { c.ok = true; c.cbs.forEach((f) => f(c)); c.cbs = []; } };
    const im = new Image(); im.onload = () => { c.img = im; fim(); }; im.onerror = fim; im.src = p.img; im._pronto = id;
    Object.entries(p.masc).forEach(([k, u]) => { const m = new Image(); m.onload = () => { c.masc[k] = m; fim(); }; m.onerror = fim; m.src = u; });
  }
  if (c.ok) return c; if (aoCarregar && !c.cbs.includes(aoCarregar)) c.cbs.push(aoCarregar); return null;
}
