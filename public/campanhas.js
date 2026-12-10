// Campanhas prontas do Runa: cada uma tem uma página para o mestre, capítulos ligados a mapas pintados (prontos.js),
// NPCs prontos (base do bestiário + nome e nota) e a montagem de cada capítulo.
// Posições em fração do mapa: [u, v] = [0..1 da largura, 0..1 da altura]. Revelar: [u0, v0, u1, v1].
// Para uma campanha nova: os mapas entram em prontos.js, o texto em src/<id>.html (página gerada pelo build/manual.py)
// e os itens da história em itens.js com camp: número do capítulo.
const CAMPANHAS = [
  {
    id: 'dragao-runico', nome: 'O Despertar do Dragão Rúnico', pagina: '/campanha.html', capa: 'cranio',
    resumo: '4 capítulos, um em cada mapa pintado · para 3 a 5 jogadores',
    npcs: [
      { k: 'pipo', n: 'Pipo', base: 'commoner', cap: 1, nota: 'Grumete de 14 anos, único sobrevivente do Garça Cinzenta. Viu o céu ficar vermelho e os ossos acenderem.' },
      { k: 'bento', n: 'Bento', base: 'commoner', cap: 1, nota: 'Pescador velho da Vila do Olho. Aparece ao amanhecer e leva o grupo até a ilha.' },
      { k: 'iara', n: 'Mãe Iara', base: 'priest', cap: 2, nota: 'Xamã da vila, última descendente dos Guardiões. O rito precisa de 5 rodadas sem interrupção.' },
      { k: 'tobias', n: 'Tobías Remo', base: 'veteran', cap: 2, nota: 'Chefe dos pescadores, grosso e honesto. Desconfia de estrangeiros.' },
      { k: 'dorvan', n: 'Dorvan Quill', base: 'cult-fanatic', cap: 2, nota: 'Mercador simpático. Em segredo, lidera o culto na ilha e quer o rubi do olho. Foge pelo portal com metade dos PV.' },
      { k: 'kesh', n: 'Kesh', base: 'lizardfolk', cap: 2, nota: 'Barqueira do povo-lagarto. Cobra em peixe seco, sabe muito e fala pouco.' },
      { k: 'sereno', n: 'Sereno', base: 'commoner', cap: 2, nota: 'Menino curioso. Viu Dorvan subindo o crânio à noite.' },
      { k: 'ondina', n: 'Mestra Ondína', base: 'acolyte', cap: 3, nota: 'Guardiã do astrolábio. Só deixa usar o globo quem provar que merece.' },
      { k: 'morwen', n: 'Lady Morwen Caldras', base: 'mage', cap: 3, nota: 'Nobre rica. Na verdade é a Sumo-Escama. No capítulo 3 usa só mísseis mágicos, sugestão e passo nebuloso, e foge com voo na rodada 3.' },
      { k: 'valente', n: 'Capitão Rodrigo Valente', base: 'veteran', cap: 3, nota: 'Contrabandista barulhento. Levou cultistas sem saber. Pode virar aliado.' },
      { k: 'gil', n: 'Gil Dedos-Leves', base: 'spy', cap: 3, nota: 'Músico simpático. Espião do culto.' },
      { k: 'clara', n: 'Irmã Clara', base: 'priest', cap: 3, nota: 'Sacerdotisa honesta que estuda as runas. Aliada: cura um personagem por rodada.' },
      { k: 'aelis', n: 'Aelis, a última Guardiã', base: 'specter', cap: 4, nota: 'Espírito da Guardiã que prendeu o dragão. Pergunta: "Por que vocês lutam por quem nunca vai saber o nome de vocês?" Convencida, renova a âncora e entrega a Lâmina Rúnica.' },
      { k: 'sumo', n: 'Sumo-Escama', base: 'mage', cap: 4, nota: 'Agora luta de verdade, mas sem bola de fogo nem cone de frio. Se cair, o dragão perde o Chamado do culto.' },
      { k: 'vhal', n: "Vhal'Karuth renascido", base: 'red-dragon-wyrmling', cap: 4, pv: 110, tam: 2, nota: 'Tire 20 PV para cada âncora renovada. Ações de covil na contagem 20: Maré de lava, Chamado do culto, Eco das runas.' },
    ],
    caps: [
      { mapa: 'enseada', n: 1, titulo: 'Os Ossos que Falam', cena: { h: '/cenas/cap1-h.mp4', v: '/cenas/cap1-v.mp4', frase: 'E nelas, gravados fundo, desenhos que parecem letras de uma língua que ninguém aqui conhece.' },  nivel: 'nível 1', nevoa: true, revelar: [0.04, 0.74, 0.62, 1], inicio: [0.3, 0.88], clima: { chuva: true },
        por: [
          { npc: 'pipo', em: [0.4, 0.86], visivel: true },
          { base: 'giant-crab', em: [[0.17, 0.9], [0.5, 0.93], [0.56, 0.84]] },
          { base: 'sahuagin', em: [[0.24, 0.62], [0.38, 0.65]] },
          { base: 'zombie', em: [[0.8, 0.33], [0.87, 0.37], [0.77, 0.4]] },
        ] },
      { mapa: 'cranio', n: 2, titulo: 'O Olho que Acorda', cena: { h: '/cenas/cap2-h.mp4', v: '/cenas/cap2-v.mp4', frase: 'Onde deveria haver um olho, uma pedra vermelha pulsa devagar, como se o crânio estivesse respirando.' },  nivel: 'níveis 2 a 3', nevoa: true, revelar: [0.45, 0.6, 0.85, 0.86], inicio: [0.6, 0.72],
        por: [
          { npc: 'iara', em: [0.3, 0.46], visivel: true }, { npc: 'tobias', em: [0.58, 0.8], visivel: true }, { npc: 'kesh', em: [0.72, 0.6], visivel: true },
          { npc: 'sereno', em: [0.43, 0.68], visivel: true }, { npc: 'dorvan', em: [0.52, 0.86], visivel: true },
          { base: 'crocodile', em: [[0.15, 0.74], [0.2, 0.52]] },
          { base: 'kobold', em: [[0.47, 0.25], [0.52, 0.3], [0.57, 0.27], [0.62, 0.3], [0.64, 0.24]] },
          { base: 'skeleton', em: [[0.78, 0.74], [0.9, 0.72], [0.8, 0.85], [0.92, 0.83]] },
          { base: 'cultist', em: [[0.3, 0.93], [0.35, 0.96], [0.4, 0.93]] },
        ] },
      { mapa: 'astrolabio', n: 3, titulo: 'A Hora das Estrelas', cena: { h: '/cenas/cap3-h.mp4', v: '/cenas/cap3-v.mp4', frase: 'No anel mais alto do globo, vocês reconhecem um desenho: as mesmas runas dos ossos.' },  nivel: 'níveis 3 a 4', nevoa: false, inicio: [0.5, 0.92], clima: { noite: true },
        por: [
          { npc: 'ondina', em: [0.5, 0.42], visivel: true }, { npc: 'morwen', em: [0.62, 0.62], visivel: true }, { npc: 'valente', em: [0.15, 0.76], visivel: true },
          { npc: 'gil', em: [0.3, 0.88], visivel: true }, { npc: 'clara', em: [0.85, 0.77], visivel: true },
          { base: 'guard', em: [[0.42, 0.78], [0.58, 0.78]], visivel: true },
          { base: 'cult-fanatic', em: [[0.2, 0.2], [0.8, 0.2]] },
        ] },
      { mapa: 'masmorra', n: 4, titulo: 'As Mil Câmaras', cena: { h: '/cenas/cap4-h.mp4', v: '/cenas/cap4-v.mp4', frase: 'Ao longe, alguma coisa bate, lenta e regular. Um coração.' },  nivel: 'níveis 4 a 5', nevoa: true, revelar: [0.01, 0.23, 0.2, 0.36], inicio: [0.1, 0.3],
        por: [
          { base: 'hell-hound', em: [0.12, 0.08] }, { base: 'magma-mephit', em: [[0.18, 0.06], [0.23, 0.1]] },
          { base: 'skeleton', em: [[0.42, 0.82], [0.55, 0.82], [0.44, 0.9], [0.56, 0.9]] }, { base: 'steam-mephit', em: [[0.5, 0.88], [0.47, 0.79]] },
          { npc: 'aelis', em: [0.76, 0.17] },
          { npc: 'vhal', em: [0.47, 0.45] }, { npc: 'sumo', em: [0.42, 0.53] }, { base: 'cult-fanatic', em: [[0.37, 0.48], [0.58, 0.48]] },
        ] },
    ],
  },
];
