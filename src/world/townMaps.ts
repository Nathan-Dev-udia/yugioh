/**
 * Mapas em tiles (22x15) das 10 cidades e arenas de
 * "A Liga dos Duelos e as Relíquias Perdidas", estilo Pokémon HeartGold/SoulSilver.
 *
 * Legenda:
 *   '.' grama       ',' grama alt     ':' estrada       '~' água
 *   'f' flores      'F' cerca branca  'T' árvore        'o' pedra
 *   '#' barranco    's' placa         '=' escadaria     'E' saída de rota
 *   'H' telh. casa  'h' par. casa     'd' porta casa
 *   'P' telh. loja  'p' par. loja     'b' porta loja
 *   'G' telh. arena 'g' par. arena    'D' porta arena
 */

import type { BiomeId } from './pixelTiles.ts';
import type { Facing } from './pixelSprites.ts';

export const MAP_COLS = 22;
export const MAP_ROWS = 15;

export interface MapNpcSpawn {
  id: string;
  x: number;
  y: number;
  facing: Facing;
}

export interface MapShopKeeper {
  x: number;
  y: number;
  name: string;
  quote: string;
}

export interface MapSign {
  x: number;
  y: number;
  text: string;
}

export interface MapExit {
  x: number;
  y: number;
  targetNodeId: string;
  label: string;
}

export interface TownMapDef {
  nodeId: string;
  biome: BiomeId;
  grid: string[];
  spawn: { x: number; y: number };
  npcs: MapNpcSpawn[];
  shopKeeper?: MapShopKeeper;
  signs: MapSign[];
  exits: MapExit[];
}

export const TOWN_MAPS: Record<string, TownMapDef> = {
  'porto-inicial': {
    nodeId: 'porto-inicial',
    biome: 'grass',
    grid: [
      'TTTTTTTTT:EE:TTTTTTTTT',
      'T..,.....::::.....,..T',
      'T.HHH..,.::::.,.PPPP.T',
      'T.hdh....,::,...pbpp.T',
      'T..:..s..::::....::..T',
      'T..:::::::..:::::::..T',
      'T..,....::::::...,...T',
      'T.FFFFFF.::::.FFFFFF.T',
      'T.FffffF.::::.FffffF.T',
      'T.FFFFFF.::::.FFFFFF.T',
      'T...o....::::....o...T',
      'T..,.~~~~::::~~~~.,..T',
      '~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~',
    ],
    spawn: { x: 10, y: 6 },
    npcs: [{ id: 'novato-leo', x: 7, y: 6, facing: 'right' }],
    shopKeeper: {
      x: 17,
      y: 4,
      name: 'Vendedora Clara',
      quote: 'Bem-vindo à Loja de Cartas! Quer montar seu deck ou abrir pacotes de reforço?',
    },
    signs: [
      { x: 6, y: 4, text: 'Vila Porto das Cartas — Ao norte fica o Bosque da Lâmina (Arena #1).' },
    ],
    exits: [
      { x: 10, y: 0, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 11, y: 0, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
    ],
  },

  'floresta-lamina': {
    nodeId: 'floresta-lamina',
    biome: 'forest',
    grid: [
      'TTTTTTTTT:EE:TTTTTTTTT',
      'TT...,.TT::::TT.,...TT',
      'T..###..GGGGGG..###..T',
      'T..#o#..ggDDgg..#o#..T',
      'T...,.s...==...,.....T',
      'T.TT..:::::::::..TT..T',
      'T..f..:::::::::..f...T',
      'T.FF..::.,..,::..FF..T',
      'T.f...::.f..f::...f..T',
      'T..o..:::::::::..o...T',
      'T..,...T.::::.T..,...T',
      'TT..FF...::::...FF..TT',
      'TTTTTT...::::...TTTTTT',
      'TTTTTTTTT::::TTTTTTTTT',
      'TTTTTTTTT:EE:TTTTTTTTT',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [{ id: 'mestre-renan', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 6, y: 4, text: 'Bosque da Lâmina — Arena #1 (Guerreiros). Mestre Renan aguarda!' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 11, y: 14, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 10, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
    ],
  },

  'torre-sombras': {
    nodeId: 'torre-sombras',
    biome: 'mystic',
    grid: [
      '#########::::#########',
      '#..,..o..::::..o..,..#',
      '#.TT...GGGGGGGG...TT.#',
      '#.f....gggDDggg....f.#',
      '#...,..s..==..,...o..#',
      '#.:::::::====:::::::.#',
      '#.::..~...::...~..::.#',
      '#.::.~~~..::..~~~.::.#',
      '#.::..~...::...~..::.#',
      '#.::..,..::::..,..::.#',
      '#.TT..::::::::::..TT.#',
      '#..f...FF::::FF...f..#',
      '#...o....::::....o...#',
      '###::::::::::::::::###',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-vulto', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-helena', x: 10, y: 5, facing: 'down' },
    ],
    signs: [
      { x: 7, y: 4, text: 'Torre Arcana — Arena #2 (Magos). Cuidado com o Caçador das Sombras!' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 11, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 10, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
    ],
  },

  'pico-dragoes': {
    nodeId: 'pico-dragoes',
    biome: 'snow',
    grid: [
      '#########::::#########',
      '##..o..TT::::TT..o..##',
      '#...~..GGGGGGGG..~...#',
      '#..~~~.gggDDggg.~~~..#',
      '#...,..s..==..,...o..#',
      '#..o..::::::::::..o..#',
      '#..#..::..~~..::..#..#',
      '#..#..::.~~~~.::..#..#',
      '#..#..::..~~..::..#..#',
      '#..T..::::::::::..T..#',
      '#..,.FF..::::..FF.,..#',
      '#...o....::::....o...#',
      '#..,..TT.::::.TT..,.##',
      '#########::::#########',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-kaio', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 7, y: 4, text: 'Pico dos Dragões — Arena #3 (Dragões). Mestre Kaio domina os céus!' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 10, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
    ],
  },

  'cidadela-ferro': {
    nodeId: 'cidadela-ferro',
    biome: 'steel',
    grid: [
      '#########::::#########',
      '#..o.....::::.....o..#',
      '#.PPPP..GGGGGG..HHHH.#',
      '#.pbpp..ggDDgg..hdhh.#',
      '#..::..s..==..,...::.#',
      '#.::::::::::::::::::.#',
      '#.::..FF..::..FF..::.#',
      '#.::..oo..::..oo..::.#',
      '#.::..FF..::..FF..::.#',
      '#.::::::::::::::::::.#',
      '#..,.....::::.....,..#',
      '#.FF..o..::::..o..FF.#',
      '#........::::........#',
      '#########::::#########',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-bruno', x: 10, y: 5, facing: 'down' }],
    shopKeeper: {
      x: 3,
      y: 4,
      name: 'Atendente Lucas',
      quote: 'Cidadela de Ferro! Precisa de reforços para encarar o Jinzo do Mestre Bruno?',
    },
    signs: [
      { x: 7, y: 4, text: 'Cidadela de Ferro — Arena #4 (Máquinas & Controle).' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 10, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
    ],
  },

  'porto-mares': {
    nodeId: 'porto-mares',
    biome: 'coast',
    grid: [
      '~~~~~~~~~::::~~~~~~~~~',
      '~~..o..FF::::FF..o..~~',
      '~..TT..GGGGGGGG..TT..~',
      '~..f...gggDDggg...f..~',
      '~..,...s..==..,...o..~',
      '~..:::::::::::::::...~',
      '~..::..f..::..f..::..~',
      '~..::.FF..::..FF.::..~',
      '~..::.....::.....::..~',
      '~..:::::::::::::::...~',
      '~~...~...::::...~...~~',
      '~~~..~~..::::..~~..~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-marina', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 7, y: 4, text: 'Porto das Marés — Arena #5 (Águas & Flip).' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 10, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
    ],
  },

  'cratera-rubra': {
    nodeId: 'cratera-rubra',
    biome: 'volcano',
    grid: [
      '#########::::#########',
      '#..~~~...::::...~~~..#',
      '#.~~~~..GGGGGG..~~~~.#',
      '#..~~...ggDDgg...~~..#',
      '#..o...s..==...o.....#',
      '#.::::::::::::::::::.#',
      '#.::..o...::...o..::.#',
      '#.::..~~..::..~~..::.#',
      '#.::..o...::...o..::.#',
      '#.::::::::::::::::::.#',
      '#...o....::::....o...#',
      '#.###....::::....###.#',
      '#..,..o..::::..o..,..#',
      '#########::::#########',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-elite', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-dante', x: 10, y: 5, facing: 'down' },
    ],
    signs: [
      { x: 7, y: 4, text: 'Cratera Rubra — Arena #6 (Chamas & Perfurante).' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 10, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
    ],
  },

  'ruinas-douradas': {
    nodeId: 'ruinas-douradas',
    biome: 'desert',
    grid: [
      '#########::::#########',
      '#..o..f..::::..f..o..#',
      '#.TT...GGGGGGGG...TT.#',
      '#.o....gggDDggg....o.#',
      '#...,..s..==...,..f..#',
      '#.::::::::::::::::::.#',
      '#.::.FF...::...FF.::.#',
      '#.::.ff...::...ff.::.#',
      '#.::.FF...::...FF.::.#',
      '#.::::::::::::::::::.#',
      '#..o..TT.::::.TT..o..#',
      '#..,.....::::.....,..#',
      '#..FF..o.::::.o..FF..#',
      '#########::::#########',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-sofia', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 7, y: 4, text: 'Ruínas Douradas — Arena #7 (Luz & Monarcas).' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 10, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
    ],
  },

  'santuario-sombrio': {
    nodeId: 'santuario-sombrio',
    biome: 'shadow',
    grid: [
      '#########::::#########',
      '#..TT.o..::::..o.TT..#',
      '#.###..GGGGGGGG..###.#',
      '#..o...gggDDggg...o..#',
      '#...,..s..==...,..o..#',
      '#.:::::::====:::::::.#',
      '#.::..~...::...~..::.#',
      '#.::..~...::...~..::.#',
      '#.::..~...::...~..::.#',
      '#.:::::::====:::::::.#',
      '#..o..FF.::::.FF..o..#',
      '#..,.....::::.....,..#',
      '#..TT....::::....TT..#',
      '#########::::#########',
      '#########::::#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-malik', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 7, y: 4, text: 'Santuário do Eclipse — Arena #8. O último selo antes do Grande Torneio!' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 10, y: 0, targetNodeId: 'ilha-torneio', label: 'Ilha do Grande Torneio' },
      { x: 11, y: 0, targetNodeId: 'ilha-torneio', label: 'Ilha do Grande Torneio' },
    ],
  },

  'ilha-torneio': {
    nodeId: 'ilha-torneio',
    biome: 'tournament',
    grid: [
      '~~~~~~~~~~~~~~~~~~~~~~',
      '~~~..FF..GGGG..FF..~~~',
      '~~..FF..gggggg..FF..~~',
      '~~.ff...ggDDgg...ff.~~',
      '~~..f..s..==...f..o.~~',
      '~~..::::::==::::::..~~',
      '~~..::.ff.::.ff.::..~~',
      '~~..::.FF.::.FF.::..~~',
      '~~..:::::====:::::..~~',
      '~~..TT...::::...TT..~~',
      '~~~..f...::::...f..~~~',
      '~~~~...==::::==...~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [{ id: 'campeao-orion', x: 10, y: 5, facing: 'down' }],
    signs: [
      { x: 7, y: 4, text: 'Estádio do Grande Torneio — Aqui aguarda o Líder Supremo Órion!' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
    ],
  },
};

export function isSolidTile(ch: string): boolean {
  return (
    ch === '~' ||
    ch === 'F' ||
    ch === 'T' ||
    ch === 'o' ||
    ch === '#' ||
    ch === 's' ||
    ch === 'H' ||
    ch === 'h' ||
    ch === 'd' ||
    ch === 'P' ||
    ch === 'p' ||
    ch === 'b' ||
    ch === 'G' ||
    ch === 'g' ||
    ch === 'D'
  );
}

export function getTownMap(nodeId: string): TownMapDef {
  return TOWN_MAPS[nodeId] ?? TOWN_MAPS['porto-inicial'];
}
