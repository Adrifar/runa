// Retratos padrão (emblemas) por classe e por tipo de criatura. Substituíveis por imagem própria.
const PAL_CLASSE = {
  'Bárbaro': ['#FF7A45', '#7A1F0E'], 'Bardo': ['#FF5FA2', '#5E1450'], 'Bruxo': ['#B06BFF', '#24074F'], 'Clérigo': ['#FFD86B', '#8A5A12'],
  'Druida': ['#4BE08A', '#0F4A2B'], 'Feiticeiro': ['#FF8F3D', '#7D1636'], 'Guerreiro': ['#5BB4FF', '#13325F'], 'Ladino': ['#9AA7B8', '#1B2330'],
  'Mago': ['#6E7BFF', '#14185C'], 'Monge': ['#2EF0DA', '#0A4D49'], 'Paladino': ['#FFE48A', '#6B5208'], 'Patrulheiro': ['#9BD54A', '#2B4813'],
};
const PAL_TIPO = {
  fera: ['#C8964B', '#4A2E10'], humanoide: ['#E0B48A', '#5A3B26'], 'dragão': ['#FF5A4E', '#4D0B12'], monstruosidade: ['#9B7BFF', '#2A1458'],
  corruptor: ['#FF3B5C', '#3D0612'], 'morto-vivo': ['#B8C7D9', '#1A2230'], elemental: ['#4FD8FF', '#0B3550'], gigante: ['#D3A36B', '#4A3315'],
  enxame: ['#A3B85C', '#2E3812'], constructo: ['#A9B4C2', '#2B3340'], planta: ['#5EDB6B', '#123D1A'], fada: ['#FF8AE2', '#4D1352'],
  celestial: ['#FFF1A8', '#7A5B12'], 'aberração': ['#C25BFF', '#2D0846'], gosma: ['#8CF06A', '#1C4A10'], outro: ['#17E9D5', '#0B2128'],
};
// desenhos em viewBox 100x100, traço claro
const EMB = {
  'Bárbaro': '<path d="M50 14v72"/><path d="M50 22c-14-6-26 2-28 16 10-4 20-2 28 6"/><path d="M50 22c14-6 26 2 28 16-10-4-20-2-28 6"/>',
  'Bardo': '<ellipse cx="44" cy="64" rx="16" ry="18"/><path d="M56 52l22-34M74 16l8 6"/><circle cx="44" cy="64" r="5"/><path d="M36 50l16 28"/>',
  'Bruxo': '<path d="M50 16L84 78H16z"/><path d="M30 56c10-12 30-12 40 0-10 12-30 12-40 0z"/><circle cx="50" cy="56" r="5"/>',
  'Clérigo': '<circle cx="50" cy="50" r="14"/><path d="M50 14v12M50 74v12M14 50h12M74 50h12M25 25l8 8M67 67l8 8M75 25l-8 8M33 67l-8 8"/>',
  'Druida': '<path d="M50 84C26 70 22 40 50 16c28 24 24 54 0 68z"/><path d="M50 84V30M50 50l-12-8M50 62l14-10"/>',
  'Feiticeiro': '<path d="M50 86c-18 0-26-14-22-28 4-12 14-16 12-32 14 8 22 22 18 34 6-4 8-10 8-16 10 10 12 22 8 30-4 8-12 12-24 12z"/><path d="M50 78c-6 0-10-6-8-12 2-5 8-8 8-14 6 6 10 12 8 18-1 5-4 8-8 8z"/>',
  'Guerreiro': '<path d="M22 22l50 50M78 22L28 72"/><path d="M64 78l14-14M22 64l14 14"/><path d="M18 18l8 0 0 8M82 18l-8 0 0 8"/>',
  'Ladino': '<path d="M50 14l8 42H42z"/><path d="M34 56h32M50 56v18"/><circle cx="50" cy="80" r="5"/>',
  'Mago': '<path d="M50 12l22 50H28z"/><path d="M22 62h56"/><path d="M50 30l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path d="M40 62l-6 24M60 62l6 24"/>',
  'Monge': '<circle cx="50" cy="50" r="34"/><path d="M50 16a17 17 0 0 1 0 34 17 17 0 0 0 0 34"/><circle cx="50" cy="33" r="4"/><circle cx="50" cy="67" r="4"/>',
  'Paladino': '<path d="M50 14l30 10v22c0 20-14 34-30 40-16-6-30-20-30-40V24z"/><path d="M50 28v40M36 44h28"/>',
  'Patrulheiro': '<path d="M30 14c30 10 30 62 0 72"/><path d="M30 14v72"/><path d="M22 50h62M76 44l8 6-8 6"/><path d="M26 46l-6-4M26 54l-6 4"/>',
  fera: '<ellipse cx="50" cy="62" rx="16" ry="14"/><ellipse cx="30" cy="40" rx="7" ry="9"/><ellipse cx="44" cy="28" rx="7" ry="9"/><ellipse cx="58" cy="28" rx="7" ry="9"/><ellipse cx="72" cy="40" rx="7" ry="9"/>',
  humanoide: '<path d="M26 54c0-18 10-32 24-32s24 14 24 32v20H26z"/><path d="M26 54h48M44 54v20M56 54v20"/><path d="M50 14v8"/>',
  'dragão': '<path d="M18 70c10-30 30-46 58-48-8 8-10 14-8 22l14 6-14 4c-2 10-12 18-26 20z"/><circle cx="62" cy="36" r="3"/><path d="M36 50l-10-16M46 44l-4-18"/>',
  monstruosidade: '<path d="M18 40c10 20 54 20 64 0"/><path d="M28 46l6 14 6-12 6 14 6-14 6 12 6-14"/><path d="M22 34c8-14 48-14 56 0"/>',
  corruptor: '<path d="M30 40c-12-8-14-22-8-30 2 12 10 18 18 22M70 40c12-8 14-22 8-30-2 12-10 18-18 22"/><path d="M28 44c0 20 10 36 22 40 12-4 22-20 22-40-12-8-32-8-44 0z"/><path d="M40 56l6 4M60 56l-6 4"/>',
  'morto-vivo': '<path d="M50 16c-20 0-32 14-30 32 1 10 6 14 10 18v12h40V66c4-4 9-8 10-18 2-18-10-32-30-32z"/><circle cx="38" cy="48" r="7"/><circle cx="62" cy="48" r="7"/><path d="M46 66l4-8 4 8M40 78v-8M50 78v-8M60 78v-8"/>',
  elemental: '<path d="M50 50m-6 0a6 6 0 1 1 12 0c0 14-24 16-24-2 0-22 34-24 36 2 2 28-40 32-44 0"/>',
  gigante: '<path d="M30 84l10-46h20l10 46"/><path d="M60 38l18-22 6 6-18 22"/><circle cx="50" cy="26" r="10"/>',
  enxame: '<circle cx="30" cy="34" r="5"/><circle cx="56" cy="26" r="5"/><circle cx="72" cy="48" r="5"/><circle cx="42" cy="56" r="5"/><circle cx="62" cy="72" r="5"/><circle cx="28" cy="74" r="5"/>',
  constructo: '<circle cx="50" cy="50" r="12"/><path d="M50 18v10M50 72v10M18 50h10M72 50h10M27 27l7 7M66 66l7 7M73 27l-7 7M34 66l-7 7"/><circle cx="50" cy="50" r="24"/>',
  planta: '<path d="M50 86V44"/><path d="M50 56C30 56 22 42 24 26c16 0 26 10 26 30z"/><path d="M50 46c4-18 14-28 30-26 0 16-12 28-30 26z"/>',
  fada: '<path d="M50 30v44"/><path d="M50 40C34 18 14 24 18 42c4 14 22 12 32 2M50 40c16-22 36-16 32 2-4 14-22 12-32 2"/><path d="M50 58c-10 4-22 14-18 24 8 2 16-8 18-20M50 58c10 4 22 14 18 24-8 2-16-8-18-20"/>',
  celestial: '<ellipse cx="50" cy="20" rx="14" ry="5"/><path d="M50 34v44"/><path d="M48 40C34 28 14 32 14 52c12-4 24 0 34 8M52 40c14-12 34-8 34 12-12-4-24 0-34 8"/>',
  'aberração': '<circle cx="50" cy="40" r="20"/><circle cx="50" cy="40" r="7"/><path d="M36 56c-6 10-16 12-20 22M46 60c-2 10-8 16-8 26M56 60c2 10 8 16 8 26M64 56c6 10 16 12 20 22"/>',
  gosma: '<path d="M22 70c-6-26 10-44 28-44s34 18 28 44c-4 10-18 10-22 4-4 8-16 8-20 0-4 6-12 4-14-4z"/><circle cx="40" cy="50" r="4"/><circle cx="58" cy="46" r="6"/>',
  outro: '<path d="M50 16l10 24 26 2-20 16 6 26-22-14-22 14 6-26-20-16 26-2z"/>',
};
function svgRetrato(chave, tipo) {
  const pal = (tipo === 'classe' ? PAL_CLASSE[chave] : PAL_TIPO[chave]) || PAL_TIPO.outro; const emb = EMB[chave] || EMB.outro;
  const id = 'g' + Math.abs([...chave].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7));
  // medalhão de metal escuro, tingido pela cor da classe/tipo, com o emblema gravado em prata
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>
<radialGradient id="${id}" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="${pal[0]}" stop-opacity=".55"/><stop offset=".55" stop-color="${pal[1]}" stop-opacity=".55"/><stop offset="1" stop-color="#05090B" stop-opacity=".9"/></radialGradient>
<linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#D7E0E5"/><stop offset=".55" stop-color="#9AA8B0"/><stop offset="1" stop-color="#E6EDF0"/></linearGradient>
<radialGradient id="${id}b" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
<pattern id="${id}t" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 6 0" stroke="#fff" stroke-opacity=".05"/></pattern></defs>
<rect width="100" height="100" fill="#20292E"/><rect width="100" height="100" fill="url(#${id})"/><rect width="100" height="100" fill="url(#${id}t)"/>
<g fill="none" stroke-width="1.2"><circle cx="50" cy="50" r="42" stroke="#000" stroke-opacity=".45"/><circle cx="50" cy="50" r="40.5" stroke="#fff" stroke-opacity=".12"/><circle cx="50" cy="50" r="35" stroke="#fff" stroke-opacity=".08" stroke-dasharray="1.5 4"/></g>
<g transform="translate(50 53) scale(.6) translate(-50 -50)" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<g transform="translate(50 50) scale(.6) translate(-50 -50)" fill="none" stroke="#3E4A50" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<g transform="translate(50 50) scale(.6) translate(-50 -50)" fill="none" stroke="url(#${id}p)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<g transform="translate(50 49.2) scale(.6) translate(-50 -50)" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<ellipse cx="40" cy="24" rx="30" ry="12" fill="#fff" opacity=".07"/><rect width="100" height="100" fill="url(#${id}b)"/></svg>`;
}
const urlRetrato = (chave, tipo) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgRetrato(chave, tipo));
const _imgCache = new Map();
function imagem(url) {
  if (!url) return null; let im = _imgCache.get(url);
  if (!im) { im = new Image(); im.onload = () => typeof pedirDesenho === 'function' && pedirDesenho(); im.src = url; _imgCache.set(url, im); if (_imgCache.size > 200) _imgCache.delete(_imgCache.keys().next().value); }
  return im.complete && im.naturalWidth ? im : null;
}
function retratoDe(obj) {
  if (obj.img) return obj.img;
  if (obj.classe) return urlRetrato(obj.classe, 'classe');
  return urlRetrato(obj.tipo || 'outro', 'tipo');
}
function corDe(obj) {
  if (obj.cor) return obj.cor;
  const p = obj.classe ? PAL_CLASSE[obj.classe] : PAL_TIPO[obj.tipo || 'outro'];
  return (p || PAL_TIPO.outro)[0];
}
function escolherImagemRetrato() {
  return new Promise((ok) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return ok(null); const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => { const L = 256, c = document.createElement('canvas'); c.width = c.height = L; const s = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, L, L); ok(c.toDataURL('image/jpeg', 0.84)); }; im.onerror = () => ok(null); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    inp.click();
  });
}
