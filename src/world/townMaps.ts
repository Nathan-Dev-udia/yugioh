/**
 * Mapas em tiles (22x15) das 10 cidades e 9 rotas intermediárias de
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

export interface MapTownsfolk {
  id: string;
  x: number;
  y: number;
  facing: Facing;
  name: string;
  role: string;
  quote: string;
  spriteId?: string;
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

export interface MapChest {
  id: string;
  x: number;
  y: number;
  rewardDp: number;
  label: string;
}

export interface TownMapDef {
  nodeId: string;
  biome: BiomeId;
  displayName?: string;
  displaySubtitle?: string;
  routeBetween?: [string, string];
  grid: string[];
  spawn: { x: number; y: number };
  npcs: MapNpcSpawn[];
  townsfolk?: MapTownsfolk[];
  shopKeeper?: MapShopKeeper;
  signs: MapSign[];
  exits: MapExit[];
  chests?: MapChest[];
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
    townsfolk: [
      {
        id: 'folk-porto-1',
        x: 15,
        y: 6,
        facing: 'left',
        name: 'Guia Bia',
        role: 'Moradora',
        quote: 'Dica: clique em um espaço verde ao jogar uma carta da mão para escolher onde e em que posição invocá-la!',
        spriteId: 'shop',
      },
    ],
    shopKeeper: {
      x: 17,
      y: 4,
      name: 'Vendedora Clara',
      quote: 'Bem-vindo à Loja de Cartas! Quer montar seu deck ou abrir pacotes de reforço?',
    },
    signs: [
      { x: 6, y: 4, text: 'Vila Porto das Cartas — Ao norte fica a Rota 1 (Trilha da Brisa).' },
    ],
    chests: [
      { id: 'chest-porto-1', x: 18, y: 10, rewardDp: 100, label: 'Baú da Praia' },
    ],
    exits: [
      { x: 10, y: 0, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 11, y: 0, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
    ],
  },

  'rota-1': {
    nodeId: 'rota-1',
    biome: 'grass',
    displayName: 'Rota 1 — Trilha da Brisa',
    displaySubtitle: 'Ligação • Vila Porto ↔ Bosque da Lâmina',
    routeBetween: ['porto-inicial', 'floresta-lamina'],
    grid: [
      'TTTTTTTTT:EE:TTTTTTTTT',
      'TT..,.f..::::..f.,..TT',
      'T..o.....::::..~~~...T',
      'T..f..FF.::::.~~~~~..T',
      'T.....s..::::..~~~...T',
      'T..,.:::::::.........T',
      'T.TT.::..::::..FF.o..T',
      'T..f.::..::::..f.....T',
      'T....::::::::..,.TT..T',
      'T..o.....::::....f...T',
      'T..FF.,..::::..FF....T',
      'T..f.....::::...,..o.T',
      'TT...,...::::...f...TT',
      'TTTTTTTTT::::TTTTTTTTT',
      'TTTTTTTTT:EE:TTTTTTTTT',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 6, y: 4, text: 'Rota 1 — Norte: Bosque da Lâmina (Arena #1) • Sul: Vila Porto das Cartas.' },
    ],
    chests: [
      { id: 'chest-rota-1', x: 16, y: 7, rewardDp: 150, label: 'Baú da Trilha' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 11, y: 14, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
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
    townsfolk: [
      {
        id: 'folk-floresta-1',
        x: 4,
        y: 6,
        facing: 'right',
        name: 'Escoteiro Caio',
        role: 'Treinador',
        quote: 'Monstros Nível 5 ou 6 exigem 1 tributo! Use cartas como Fissura para abrir caminho antes de atacar.',
        spriteId: 'novato-leo',
      },
    ],
    signs: [
      { x: 6, y: 4, text: 'Bosque da Lâmina — Arena #1 (Guerreiros). Mestre Renan aguarda!' },
    ],
    chests: [
      { id: 'chest-floresta-1', x: 19, y: 8, rewardDp: 150, label: 'Baú do Bosque' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 11, y: 14, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 10, y: 0, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 11, y: 0, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
    ],
  },

  'rota-2': {
    nodeId: 'rota-2',
    biome: 'forest',
    displayName: 'Rota 2 — Caminho das Brumas',
    displaySubtitle: 'Ligação • Bosque ↔ Torre Arcana',
    routeBetween: ['floresta-lamina', 'torre-sombras'],
    grid: [
      'TTTTTTTTT:EE:TTTTTTTTT',
      'TT..o....::::....o..TT',
      'T..~~~..::::::..FF...T',
      'T.~~~~~..::::...f.,..T',
      'T..~~~..s::::...TT...T',
      'T...,....::::........T',
      'T.FF..::::::::::..o..T',
      'T..f..::..o...::..f..T',
      'T..o..::..f...::.....T',
      'T..,.:::::::::::.,...T',
      'T.TT.....::::..FF.TT.T',
      'T..f..o..::::...f....T',
      'TT...,...::::...,...TT',
      'TTTTTTTTT::::TTTTTTTTT',
      'TTTTTTTTT:EE:TTTTTTTTT',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 8, y: 4, text: 'Rota 2 — Norte: Torre Arcana (exige 1 Insígnia) • Sul: Bosque da Lâmina.' },
    ],
    chests: [
      { id: 'chest-rota-2', x: 19, y: 8, rewardDp: 200, label: 'Baú das Brumas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 11, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 10, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
    ],
  },

  'torre-sombras': {
    nodeId: 'torre-sombras',
    biome: 'mystic',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-vulto', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-helena', x: 10, y: 5, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-torre-1',
        x: 4,
        y: 9,
        facing: 'right',
        name: 'Aprendiz Sara',
        role: 'Estudiosa',
        quote: 'A Ordem das Sombras surgiu ontem à noite perguntando pelo Fragmento Arcano. Tenha cuidado!',
        spriteId: 'shop',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Torre Arcana — Arena #2 (Magos). Cuidado com o Caçador das Sombras!' },
    ],
    chests: [
      { id: 'chest-torre-1', x: 18, y: 9, rewardDp: 200, label: 'Baú da Torre' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 11, y: 14, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 10, y: 0, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 11, y: 0, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
    ],
  },

  'rota-3': {
    nodeId: 'rota-3',
    biome: 'snow',
    displayName: 'Rota 3 — Subida Nevada',
    displaySubtitle: 'Ligação • Torre Arcana ↔ Pico dos Dragões',
    routeBetween: ['torre-sombras', 'pico-dragoes'],
    grid: [
      '#########:EE:#########',
      '##..o....::::....o..##',
      '#...TT..::::::..~~~..#',
      '#..f...FF::::..~~~~~.#',
      '#......s.::::...~~~..#',
      '#..,.:::::::::::.....#',
      '#..o.::..TT...::.FF..#',
      '#....::..f....::.....#',
      '#..,.:::::::::::..o..#',
      '#..FF....::::...TT...#',
      '#...f....::::....f...#',
      '#..o..,..::::..,...o.#',
      '##.......::::.......##',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 7, y: 4, text: 'Rota 3 — Norte: Pico dos Dragões (exige 2 Insígnias) • Sul: Torre Arcana.' },
    ],
    chests: [
      { id: 'chest-rota-3', x: 18, y: 7, rewardDp: 200, label: 'Baú Glacial' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 10, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
    ],
  },

  'pico-dragoes': {
    nodeId: 'pico-dragoes',
    biome: 'snow',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-kaio', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-pico-1',
        x: 3,
        y: 11,
        facing: 'right',
        name: 'Alpinista Igor',
        role: 'Viajante',
        quote: 'Dragões têm ATK altíssimo! Armadilhas como Armadura Sakuretsu ou Força do Espelho viram o jogo.',
        spriteId: 'mestre-renan',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Pico dos Dragões — Arena #3 (Dragões). Mestre Kaio domina os céus!' },
    ],
    chests: [
      { id: 'chest-pico-1', x: 19, y: 10, rewardDp: 250, label: 'Baú do Cume' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 11, y: 14, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 10, y: 0, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 11, y: 0, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
    ],
  },

  'rota-4': {
    nodeId: 'rota-4',
    biome: 'steel',
    displayName: 'Rota 4 — Estrada de Ferro',
    displaySubtitle: 'Ligação • Pico dos Dragões ↔ Cidadela de Ferro',
    routeBetween: ['pico-dragoes', 'cidadela-ferro'],
    grid: [
      '#########:EE:#########',
      '#..o.....::::.....o..#',
      '#..FF..::::::::..FF..#',
      '#..oo..::....::..oo..#',
      '#...s..::.oo.::......#',
      '#..::::::::::::::::..#',
      '#..::..FF::::FF..::..#',
      '#..::............::..#',
      '#..::::::::::::::::..#',
      '#......oo::::oo......#',
      '#..FF....::::....FF..#',
      '#..o.....::::.....o..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 4 — Norte: Cidadela de Ferro (exige 3 Insígnias) • Sul: Pico dos Dragões.' },
    ],
    chests: [
      { id: 'chest-rota-4', x: 17, y: 7, rewardDp: 250, label: 'Baú da Ferrovia' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 10, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
    ],
  },

  'cidadela-ferro': {
    nodeId: 'cidadela-ferro',
    biome: 'steel',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-bruno', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-cidadela-1',
        x: 15,
        y: 4,
        facing: 'left',
        name: 'Engenheira Tati',
        role: 'Técnica',
        quote: 'Contra o Jinzo de Bruno, Armadilhas não funcionam! Aposte em Magias como Buraco Negro ou Fissura.',
        spriteId: 'shop',
      },
    ],
    shopKeeper: {
      x: 3,
      y: 4,
      name: 'Atendente Lucas',
      quote: 'Cidadela de Ferro! Precisa de reforços para encarar o Jinzo do Mestre Bruno?',
    },
    signs: [
      { x: 7, y: 4, text: 'Cidadela de Ferro — Arena #4 (Máquinas & Controle).' },
    ],
    chests: [
      { id: 'chest-cidadela-1', x: 18, y: 10, rewardDp: 250, label: 'Baú de Aço' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 11, y: 14, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 10, y: 0, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 11, y: 0, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
    ],
  },

  'rota-5': {
    nodeId: 'rota-5',
    biome: 'coast',
    displayName: 'Rota 5 — Ponte da Baía',
    displaySubtitle: 'Ligação • Cidadela de Ferro ↔ Porto das Marés',
    routeBetween: ['cidadela-ferro', 'porto-mares'],
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
      '~~..f....::::....f..~~',
      '~..~~~..::::::..~~~..~',
      '~.~~~~~..::::..~~~~~.~',
      '~..~~~.s.::::...~~~..~',
      '~..::::::::::::::::..~',
      '~..::..f..::..f..::..~',
      '~..::.....::.....::..~',
      '~..::::::::::::::::..~',
      '~..FF....::::....FF..~',
      '~~..f....::::....f..~~',
      '~~~..o...::::...o..~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 7, y: 4, text: 'Rota 5 — Norte: Porto das Marés (exige 4 Insígnias) • Sul: Cidadela de Ferro.' },
    ],
    chests: [
      { id: 'chest-rota-5', x: 16, y: 7, rewardDp: 250, label: 'Baú da Maré' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 10, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
    ],
  },

  'porto-mares': {
    nodeId: 'porto-mares',
    biome: 'coast',
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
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
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-marina', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-mares-1',
        x: 6,
        y: 8,
        facing: 'right',
        name: 'Marinheiro Beto',
        role: 'Pescador',
        quote: 'Um navio suspeito da Ordem das Sombras rumou para a Cratera Rubra carregando caixas de cartas!',
        spriteId: 'novato-leo',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Porto das Marés — Arena #5 (Águas & Flip).' },
    ],
    chests: [
      { id: 'chest-mares-1', x: 19, y: 6, rewardDp: 300, label: 'Baú do Farol' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 11, y: 14, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 10, y: 0, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 11, y: 0, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
    ],
  },

  'rota-6': {
    nodeId: 'rota-6',
    biome: 'volcano',
    displayName: 'Rota 6 — Trilha das Cinzas',
    displaySubtitle: 'Ligação • Porto das Marés ↔ Cratera Rubra',
    routeBetween: ['porto-mares', 'cratera-rubra'],
    grid: [
      '#########:EE:#########',
      '#..~~~...::::...~~~..#',
      '#..~~...::::::...~~..#',
      '#...o....::::....o...#',
      '#...s..::::::::......#',
      '#..o...::.~~.::...o..#',
      '#......::.~~.::......#',
      '#..###.::::::::.###..#',
      '#..o.....::::.....o..#',
      '#..~~~...::::...~~~..#',
      '#..o.....::::.....o..#',
      '#..,.o...::::...o.,..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 6 — Norte: Cratera Rubra (exige 5 Insígnias) • Sul: Porto das Marés.' },
    ],
    chests: [
      { id: 'chest-rota-6', x: 17, y: 6, rewardDp: 300, label: 'Baú das Cinzas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 10, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
    ],
  },

  'cratera-rubra': {
    nodeId: 'cratera-rubra',
    biome: 'volcano',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-elite', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-dante', x: 10, y: 5, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-cratera-1',
        x: 6,
        y: 10,
        facing: 'right',
        name: 'Geóloga Lídia',
        role: 'Pesquisadora',
        quote: 'Os ataques perfurantes de Dante atravessam monstros em Defesa! Proteja seus Pontos de Vida.',
        spriteId: 'shop',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Cratera Rubra — Arena #6 (Chamas & Perfurante).' },
    ],
    chests: [
      { id: 'chest-cratera-1', x: 18, y: 10, rewardDp: 300, label: 'Baú da Cratera' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 11, y: 14, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 10, y: 0, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 11, y: 0, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
    ],
  },

  'rota-7': {
    nodeId: 'rota-7',
    biome: 'desert',
    displayName: 'Rota 7 — Dunas do Sol',
    displaySubtitle: 'Ligação • Cratera Rubra ↔ Ruínas Douradas',
    routeBetween: ['cratera-rubra', 'ruinas-douradas'],
    grid: [
      '#########:EE:#########',
      '#..o..f..::::..f..o..#',
      '#..TT...::::::...TT..#',
      '#..FF....::::....FF..#',
      '#...s..::::::::......#',
      '#..o...::.FF.::...o..#',
      '#......::.ff.::......#',
      '#..TT..::::::::..TT..#',
      '#..f.....::::.....f..#',
      '#..FF....::::....FF..#',
      '#..o.....::::.....o..#',
      '#..,.....::::.....,..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 7 — Norte: Ruínas Douradas (exige 6 Insígnias) • Sul: Cratera Rubra.' },
    ],
    chests: [
      { id: 'chest-rota-7', x: 17, y: 6, rewardDp: 300, label: 'Baú das Dunas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 10, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
    ],
  },

  'ruinas-douradas': {
    nodeId: 'ruinas-douradas',
    biome: 'desert',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-sofia', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-ruinas-1',
        x: 2,
        y: 10,
        facing: 'right',
        name: 'Arqueólogo Davi',
        role: 'Historiador',
        quote: 'As inscrições dizem que quando os 8 Fragmentos se unirem na Ilha Central, duas cartas lendárias despertarão!',
        spriteId: 'mestre-renan',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Ruínas Douradas — Arena #7 (Luz & Monarcas).' },
    ],
    chests: [
      { id: 'chest-ruinas-1', x: 19, y: 12, rewardDp: 350, label: 'Baú Solar' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 11, y: 14, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 10, y: 0, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 11, y: 0, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
    ],
  },

  'rota-8': {
    nodeId: 'rota-8',
    biome: 'shadow',
    displayName: 'Rota 8 — Desfiladeiro do Eclipse',
    displaySubtitle: 'Ligação • Ruínas Douradas ↔ Santuário do Eclipse',
    routeBetween: ['ruinas-douradas', 'santuario-sombrio'],
    grid: [
      '#########:EE:#########',
      '#..TT.o..::::..o.TT..#',
      '#..###..::::::..###..#',
      '#..o.....::::.....o..#',
      '#...s..::::::::......#',
      '#..~...::.oo.::...~..#',
      '#..~...::.TT.::...~..#',
      '#......::::::::......#',
      '#..o.....::::.....o..#',
      '#..FF....::::....FF..#',
      '#..TT....::::....TT..#',
      '#..o.....::::.....o..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 8 — Norte: Santuário do Eclipse (exige 7 Insígnias) • Sul: Ruínas Douradas.' },
    ],
    chests: [
      { id: 'chest-rota-8', x: 16, y: 6, rewardDp: 350, label: 'Baú do Eclipse' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 10, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
    ],
  },

  'santuario-sombrio': {
    nodeId: 'santuario-sombrio',
    biome: 'shadow',
    grid: [
      '#########:EE:#########',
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
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-malik', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-santuario-1',
        x: 4,
        y: 10,
        facing: 'right',
        name: 'Guardião Ivo',
        role: 'Sentinela',
        quote: 'Malik testa se o coração do duelista merece portar o oitavo selo. Boa sorte contra Órion na ilha!',
        spriteId: 'cacador-vulto',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Santuário do Eclipse — Arena #8. O último selo antes do Grande Torneio!' },
    ],
    chests: [
      { id: 'chest-santuario-1', x: 19, y: 10, rewardDp: 350, label: 'Baú Sombrio' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 11, y: 14, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 10, y: 0, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
      { x: 11, y: 0, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
    ],
  },

  'rota-9': {
    nodeId: 'rota-9',
    biome: 'tournament',
    displayName: 'Rota 9 — Ponte da Liga',
    displaySubtitle: 'Ligação • Santuário do Eclipse ↔ Ilha do Torneio',
    routeBetween: ['santuario-sombrio', 'ilha-torneio'],
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
      '~~~~..f..::::..f..~~~~',
      '~~~..FF..::::..FF..~~~',
      '~~..ff...::::...ff..~~',
      '~~...s..==::==......~~',
      '~~..::::::==::::::..~~',
      '~~..::..f.::.f..::..~~',
      '~~..::....::....::..~~',
      '~~..::::::==::::::..~~',
      '~~~..FF..::::..FF..~~~',
      '~~~~..f..::::..f..~~~~',
      '~~~~~....::::....~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 5, y: 4, text: 'Rota 9 — Ponte da Liga. Norte: Ilha do Grande Torneio (exige 8 Insígnias)!' },
    ],
    chests: [
      { id: 'chest-rota-9', x: 16, y: 7, rewardDp: 400, label: 'Baú da Ponte' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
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
    townsfolk: [
      {
        id: 'folk-ilha-1',
        x: 3,
        y: 6,
        facing: 'right',
        name: 'Juíza Helena',
        role: 'Liga',
        quote: 'Os holofotes do estádio estão prontos! Dê tudo de si contra o Líder Supremo Órion!',
        spriteId: 'shop',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Estádio do Grande Torneio — Aqui aguarda o Líder Supremo Órion!' },
    ],
    chests: [
      { id: 'chest-ilha-1', x: 18, y: 6, rewardDp: 500, label: 'Baú Real' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
      { x: 11, y: 14, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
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

export function getDirectionalSpawn(
  targetZoneId: string,
  fromZoneId: string,
): { x: number; y: number; facing: Facing } | null {
  const target = TOWN_MAPS[targetZoneId];
  if (!target) return null;
  const match = target.exits.find((ex) => ex.targetNodeId === fromZoneId);
  if (!match) return null;
  if (match.y === 0) {
    return { x: match.x, y: 1, facing: 'down' };
  }
  if (match.y === MAP_ROWS - 1) {
    return { x: match.x, y: MAP_ROWS - 2, facing: 'up' };
  }
  if (match.x === 0) {
    return { x: 1, y: match.y, facing: 'right' };
  }
  if (match.x === MAP_COLS - 1) {
    return { x: MAP_COLS - 2, y: match.y, facing: 'left' };
  }
  return { x: match.x, y: match.y, facing: 'down' };
}
