/**
 * Dados do Mapa-Mundo 3D — "A Liga dos Duelos e as Relíquias Perdidas".
 * Inspirado nas rotas/cidades coloridas estilo Pokémon de `arq/map.jfif`.
 *
 * Puro (sem DOM e sem Three.js).
 */

export type LandmarkKind =
  | 'village'
  | 'forest'
  | 'tower'
  | 'mountain'
  | 'citadel'
  | 'lighthouse'
  | 'crater'
  | 'ruins'
  | 'sanctuary'
  | 'stadium';

export interface WorldNodeDef {
  id: string;
  name: string;
  subtitle: string;
  biome: string;
  x: number;
  z: number;
  y: number;
  color: string;
  landmark: LandmarkKind;
  requiresBadges: number;
  hasShop?: boolean;
  description: string;
}

export interface WorldEdgeDef {
  from: string;
  to: string;
}

export const WORLD_NODES: WorldNodeDef[] = [
  {
    id: 'porto-inicial',
    name: 'Vila Porto das Cartas',
    subtitle: 'Ponto de Partida',
    biome: 'Vila Costeira',
    x: -16,
    z: 10,
    y: 0.9,
    color: '#48c774',
    landmark: 'village',
    requiresBadges: 0,
    hasShop: true,
    description: 'Onde todo duelista começa sua jornada. Conta com Loja de Pacotes e o Léo, seu amigo e rival, para aquecer.',
  },
  {
    id: 'floresta-lamina',
    name: 'Bosque da Lâmina',
    subtitle: 'Arena #1 • Guerreiros',
    biome: 'Floresta Antiga',
    x: -9,
    z: 5,
    y: 1.0,
    color: '#3ec46d',
    landmark: 'forest',
    requiresBadges: 0,
    description: 'Arena escondida entre árvores gigantes. Derrote Renan para conquistar a Insígnia da Lâmina (Fragmento #1).',
  },
  {
    id: 'torre-sombras',
    name: 'Torre Arcana',
    subtitle: 'Arena #2 • Magos',
    biome: 'Torre Mística',
    x: -13,
    z: -4,
    y: 1.3,
    color: '#9b6bff',
    landmark: 'tower',
    requiresBadges: 1,
    description: 'A maior biblioteca da região, com um visitante insistente na porta. Enfrente Helena pela Insígnia Arcana (Fragmento #2).',
  },
  {
    id: 'pico-dragoes',
    name: 'Pico dos Dragões',
    subtitle: 'Arena #3 • Dragões',
    biome: 'Montanha Nevada',
    x: -5,
    z: -10,
    y: 1.8,
    color: '#ff7b4a',
    landmark: 'mountain',
    requiresBadges: 2,
    description: 'Cume ventoso onde dragões lendários treinam. Vença Kaio pela Insígnia do Dragão (Fragmento #3).',
  },
  {
    id: 'cidadela-ferro',
    name: 'Cidadela de Ferro',
    subtitle: 'Arena #4 • Máquinas',
    biome: 'Cidade Industrial',
    x: 4,
    z: -9,
    y: 1.4,
    color: '#73b3ff',
    landmark: 'citadel',
    requiresBadges: 3,
    hasShop: true,
    description: 'Metrópole mecânica com Loja de Pacotes. Supere Bruno e seu Jinzo pela Insígnia de Aço (Fragmento #4).',
  },
  {
    id: 'porto-mares',
    name: 'Porto das Marés',
    subtitle: 'Arena #5 • Águas',
    biome: 'Baía Azul',
    x: 14,
    z: -5,
    y: 0.9,
    color: '#2dc8f0',
    landmark: 'lighthouse',
    requiresBadges: 4,
    description: 'Cais ensolarado protegido por um farol antigo. Derrote Marina pela Insígnia das Ondas (Fragmento #5).',
  },
  {
    id: 'cratera-rubra',
    name: 'Cratera Rubra',
    subtitle: 'Arena #6 • Chamas',
    biome: 'Terra Vulcânica',
    x: 16,
    z: 5,
    y: 1.5,
    color: '#ef476f',
    landmark: 'crater',
    requiresBadges: 5,
    description: 'Terra de vulcão, onde o chão treme e ninguém se assusta. Desafie Dante no calor da arena pela Insígnia da Chama (Fragmento #6).',
  },
  {
    id: 'ruinas-douradas',
    name: 'Ruínas Douradas',
    subtitle: 'Arena #7 • Luz',
    biome: 'Deserto Sagrado',
    x: 7,
    z: 10,
    y: 1.1,
    color: '#ffd166',
    landmark: 'ruins',
    requiresBadges: 6,
    description: 'Templo dos antigos Monarcas. Vença Sofia pela Insígnia Solar (Fragmento #7).',
  },
  {
    id: 'santuario-sombrio',
    name: 'Santuário do Eclipse',
    subtitle: 'Arena #8 • Sombras',
    biome: 'Penhasco Sombrio',
    x: -1,
    z: 7,
    y: 1.25,
    color: '#c77dff',
    landmark: 'sanctuary',
    requiresBadges: 7,
    description: 'O último selo antes da ilha central. Enfrente Malik pela Insígnia do Eclipse (Fragmento #8).',
  },
  {
    id: 'ilha-torneio',
    name: 'Ilha do Grande Torneio',
    subtitle: 'Final da Liga',
    biome: 'Ilha Central',
    x: 0,
    z: -1,
    y: 1.9,
    color: '#ffbe0b',
    landmark: 'stadium',
    requiresBadges: 8,
    description: 'O estádio da Liga, aberto a quem reúne as 8 insígnias. O Campeão Órion espera na final.',
  },
];

export const WORLD_EDGES: WorldEdgeDef[] = [
  { from: 'porto-inicial', to: 'floresta-lamina' },
  { from: 'floresta-lamina', to: 'torre-sombras' },
  { from: 'torre-sombras', to: 'pico-dragoes' },
  { from: 'pico-dragoes', to: 'cidadela-ferro' },
  { from: 'cidadela-ferro', to: 'porto-mares' },
  { from: 'porto-mares', to: 'cratera-rubra' },
  { from: 'cratera-rubra', to: 'ruinas-douradas' },
  { from: 'ruinas-douradas', to: 'santuario-sombrio' },
  { from: 'santuario-sombrio', to: 'ilha-torneio' },
  // Atalho visual conectando também o bosque ao santuário
  { from: 'floresta-lamina', to: 'santuario-sombrio' },
];

export function getNodeById(id: string): WorldNodeDef | undefined {
  return WORLD_NODES.find((n) => n.id === id);
}
