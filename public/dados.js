// Conteúdo de regras: SRD 5.1 (Creative Commons BY 4.0), nomes traduzidos.
const CLASSES = ['Bárbaro', 'Bardo', 'Bruxo', 'Clérigo', 'Druida', 'Feiticeiro', 'Guerreiro', 'Ladino', 'Mago', 'Monge', 'Paladino', 'Patrulheiro'];
const RACAS = ['Anão', 'Elfo', 'Halfling', 'Humano', 'Draconato', 'Gnomo', 'Meio-elfo', 'Meio-orc', 'Tiefling'];
const ATRS = [['for', 'FOR', 'Força'], ['des', 'DES', 'Destreza'], ['con', 'CON', 'Constituição'], ['int', 'INT', 'Inteligência'], ['sab', 'SAB', 'Sabedoria'], ['car', 'CAR', 'Carisma']];
const PERICIAS = [
  ['Acrobacia', 'des'], ['Adestrar Animais', 'sab'], ['Arcanismo', 'int'], ['Atletismo', 'for'], ['Atuação', 'car'],
  ['Enganação', 'car'], ['Furtividade', 'des'], ['História', 'int'], ['Intimidação', 'car'], ['Intuição', 'sab'],
  ['Investigação', 'int'], ['Medicina', 'sab'], ['Natureza', 'int'], ['Percepção', 'sab'], ['Persuasão', 'car'],
  ['Prestidigitação', 'des'], ['Religião', 'int'], ['Sobrevivência', 'sab'],
];
const CONDICOES = ['Agarrado', 'Amedrontado', 'Atordoado', 'Caído', 'Cego', 'Concentrando', 'Enfeitiçado', 'Envenenado', 'Exaustão', 'Impedido', 'Incapacitado', 'Inconsciente', 'Invisível', 'Paralisado', 'Petrificado', 'Surdo'];
const CORES = ['#17E9D5', '#A66BFF', '#FFC857', '#FF5C8A', '#4EA8FF', '#7CE38B', '#FF8A3D', '#F7F5FD'];
const CORES_MONSTRO = ['#E0475B', '#B23A48', '#8C2F39', '#D9822B', '#6B705C'];
const ESCOLAS = { Abjuration: 'Abjuração', Conjuration: 'Conjuração', Divination: 'Adivinhação', Enchantment: 'Encantamento', Evocation: 'Evocação', Illusion: 'Ilusão', Necromancy: 'Necromancia', Transmutation: 'Transmutação' };
