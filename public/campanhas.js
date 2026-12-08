// Campanhas prontas do Runa: cada uma tem uma página para o mestre e capítulos ligados a mapas pintados (prontos.js).
// Para uma campanha nova: os mapas entram em prontos.js, o texto em src/<id>.html (página gerada pelo build/manual.py)
// e os itens da história em itens.js com camp: '<id>' ou um número de capítulo.
const CAMPANHAS = [
  {
    id: 'dragao-runico', nome: 'O Despertar do Dragão Rúnico', pagina: '/campanha.html', capa: 'cranio',
    resumo: '4 capítulos, um em cada mapa pintado · para 3 a 5 jogadores',
    caps: [
      { mapa: 'enseada', n: 1, titulo: 'Os Ossos que Falam', nivel: 'nível 1' },
      { mapa: 'cranio', n: 2, titulo: 'O Olho que Acorda', nivel: 'níveis 2 a 3' },
      { mapa: 'astrolabio', n: 3, titulo: 'A Hora das Estrelas', nivel: 'níveis 3 a 4' },
      { mapa: 'masmorra', n: 4, titulo: 'As Mil Câmaras', nivel: 'níveis 4 a 5' },
    ],
  },
];
