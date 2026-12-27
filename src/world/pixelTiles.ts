/**
 * Gerador procedural de tiles Pixel Art 16x16 estilo Pokémon HeartGold/SoulSilver (DS).
 * Inspirado nas referências adicionadas em `arq/` (`2016-03-21-pokemon.webp`,
 * `2016-03-16-pokemon-heartgold-soulsilver-articuno.webp`, `images.jfif`, `images (1).jfif`).
 */

export type BiomeId =
  | 'grass'
  | 'forest'
  | 'mystic'
  | 'snow'
  | 'steel'
  | 'coast'
  | 'volcano'
  | 'desert'
  | 'shadow'
  | 'tournament';

export interface BiomePalette {
  grassBase: string;
  grassLight: string;
  grassDark: string;
  pathBase: string;
  pathEdge: string;
  pathShade: string;
  waterBase: string;
  waterLight: string;
  waterDeep: string;
  cliffTop: string;
  cliffFace: string;
  cliffDark: string;
  treeLight: string;
  treeMid: string;
  treeDark: string;
  roofMain: string;
  roofLight: string;
  roofDark: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  grass: {
    grassBase: '#78cf78', grassLight: '#9be29b', grassDark: '#57ad5a',
    pathBase: '#e8d09a', pathEdge: '#c8a86b', pathShade: '#d8bc80',
    waterBase: '#3196c9', waterLight: '#6ad2f0', waterDeep: '#1e6e9c',
    cliffTop: '#a6825d', cliffFace: '#825f3f', cliffDark: '#5b3f28',
    treeLight: '#6fc95c', treeMid: '#439c48', treeDark: '#266b30',
    roofMain: '#d95b66', roofLight: '#f0868f', roofDark: '#9e3541',
  },
  forest: {
    grassBase: '#5db868', grassLight: '#7fd184', grassDark: '#3d8f4b',
    pathBase: '#c7a474', pathEdge: '#9e7c51', pathShade: '#b5905f',
    waterBase: '#2782ad', waterLight: '#58bade', waterDeep: '#175a7d',
    cliffTop: '#8c6e4c', cliffFace: '#6b5135', cliffDark: '#473421',
    treeLight: '#58b54c', treeMid: '#317d38', treeDark: '#1c4f24',
    roofMain: '#4ca66b', roofLight: '#74c991', roofDark: '#2e6e44',
  },
  mystic: {
    grassBase: '#6f9c92', grassLight: '#8fbfb4', grassDark: '#4f7870',
    pathBase: '#c9bdd6', pathEdge: '#9b8bab', pathShade: '#b3a4c2',
    waterBase: '#3b6ea5', waterLight: '#70a4db', waterDeep: '#244875',
    cliffTop: '#6c5f82', cliffFace: '#514466', cliffDark: '#362c47',
    treeLight: '#8f72c7', treeMid: '#634799', treeDark: '#402c69',
    roofMain: '#8454c4', roofLight: '#ab80e0', roofDark: '#57328a',
  },
  snow: {
    grassBase: '#d4e8f2', grassLight: '#eef7fc', grassDark: '#a7cbe0',
    pathBase: '#a9c2d6', pathEdge: '#7d9db8', pathShade: '#91aec7',
    waterBase: '#2b88bd', waterLight: '#7bd8f7', waterDeep: '#1b608c',
    cliffTop: '#8fb4c9', cliffFace: '#668aa3', cliffDark: '#46647a',
    treeLight: '#67b0c2', treeMid: '#438499', treeDark: '#2a5a6b',
    roofMain: '#cc5f45', roofLight: '#eb8871', roofDark: '#8f3924',
  },
  steel: {
    grassBase: '#93a6b8', grassLight: '#b2c3d4', grassDark: '#6f8294',
    pathBase: '#c4cdd6', pathEdge: '#8b98a6', pathShade: '#aeb9c4',
    waterBase: '#2f6e99', waterLight: '#62a4cf', waterDeep: '#1d4c6e',
    cliffTop: '#738291', cliffFace: '#556370', cliffDark: '#39444f',
    treeLight: '#63a38c', treeMid: '#427a66', treeDark: '#2b5244',
    roofMain: '#477bb5', roofLight: '#71a3db', roofDark: '#2a5180',
  },
  coast: {
    grassBase: '#72cf97', grassLight: '#9be8ba', grassDark: '#4ea673',
    pathBase: '#f0dfae', pathEdge: '#d1b97b', pathShade: '#e3ce94',
    waterBase: '#239bd1', waterLight: '#6be0ff', waterDeep: '#146fa3',
    cliffTop: '#c4a97a', cliffFace: '#9e8458', cliffDark: '#735e3c',
    treeLight: '#65cc6e', treeMid: '#3a9c4d', treeDark: '#226931',
    roofMain: '#2ea8c7', roofLight: '#65d0eb', roofDark: '#1b728c',
  },
  volcano: {
    grassBase: '#87605a', grassLight: '#a67a73', grassDark: '#63423d',
    pathBase: '#c29276', pathEdge: '#94654b', pathShade: '#ad7b5f',
    waterBase: '#e35d2b', waterLight: '#ffb142', waterDeep: '#9e2e16',
    cliffTop: '#6e4542', cliffFace: '#4f2f2d', cliffDark: '#331c1b',
    treeLight: '#b35c47', treeMid: '#82392c', treeDark: '#572219',
    roofMain: '#d44646', roofLight: '#f27272', roofDark: '#8f2424',
  },
  desert: {
    grassBase: '#e3c786', grassLight: '#f2dba2', grassDark: '#bfa05c',
    pathBase: '#f2e2b8', pathEdge: '#cca966', pathShade: '#e3cf9a',
    waterBase: '#2c93b5', waterLight: '#6ed4f0', waterDeep: '#1d6685',
    cliffTop: '#c49654', cliffFace: '#9c7138', cliffDark: '#6e4d23',
    treeLight: '#7ac26b', treeMid: '#4c9449', treeDark: '#2f632e',
    roofMain: '#d9a438', roofLight: '#f2c968', roofDark: '#996d18',
  },
  shadow: {
    grassBase: '#4f5d73', grassLight: '#6a7a94', grassDark: '#384357',
    pathBase: '#8a829e', pathEdge: '#655c7a', pathShade: '#766e8a',
    waterBase: '#2f3d6e', waterLight: '#5a6da8', waterDeep: '#1c2647',
    cliffTop: '#4a435e', cliffFace: '#342e45', cliffDark: '#201c2e',
    treeLight: '#7459a3', treeMid: '#4f3a75', treeDark: '#31224d',
    roofMain: '#9046c4', roofLight: '#b572e6', roofDark: '#5c2485',
  },
  tournament: {
    grassBase: '#6ed488', grassLight: '#96ebac', grassDark: '#4da868',
    pathBase: '#f0e2c0', pathEdge: '#cbb278', pathShade: '#e0cfa2',
    waterBase: '#268cd1', waterLight: '#73dcff', waterDeep: '#16619c',
    cliffTop: '#a89f91', cliffFace: '#82796c', cliffDark: '#595248',
    treeLight: '#68cf6d', treeMid: '#3b9946', treeDark: '#23662c',
    roofMain: '#e0a92b', roofLight: '#ffd666', roofDark: '#9e6f0e',
  },
};

export type TileKey =
  | 'grass'
  | 'grass2'
  | 'path'
  | 'water0'
  | 'water1'
  | 'flower0'
  | 'flower1'
  | 'fence'
  | 'tree'
  | 'rock'
  | 'cliff'
  | 'sign'
  | 'houseWall'
  | 'houseRoof'
  | 'houseDoor'
  | 'shopWall'
  | 'shopRoof'
  | 'shopDoor'
  | 'gymWall'
  | 'gymRoof'
  | 'gymDoor'
  | 'stairs'
  | 'exit';

export const TILE_SIZE = 16;

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawGrass(p: BiomePalette, alt: boolean): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, p.grassBase);
  // Tufinhos estilo HGSS
  if (!alt) {
    px(ctx, 2, 3, 2, 1, p.grassLight);
    px(ctx, 3, 2, 1, 1, p.grassLight);
    px(ctx, 10, 11, 2, 1, p.grassLight);
    px(ctx, 11, 10, 1, 1, p.grassLight);
    px(ctx, 6, 13, 1, 1, p.grassDark);
    px(ctx, 13, 4, 1, 1, p.grassDark);
  } else {
    px(ctx, 8, 3, 2, 1, p.grassLight);
    px(ctx, 3, 12, 2, 1, p.grassLight);
    px(ctx, 12, 8, 1, 1, p.grassDark);
    px(ctx, 5, 6, 1, 1, p.grassDark);
    px(ctx, 1, 1, 1, 1, p.grassDark);
  }
  return c;
}

function drawPath(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, p.pathBase);
  px(ctx, 0, 0, 16, 1, p.pathShade);
  px(ctx, 3, 4, 2, 1, p.pathShade);
  px(ctx, 11, 10, 2, 1, p.pathEdge);
  px(ctx, 6, 12, 1, 1, p.pathEdge);
  px(ctx, 13, 3, 1, 1, p.pathShade);
  return c;
}

function drawWater(p: BiomePalette, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, p.waterBase);
  const shift = frame === 0 ? 0 : 3;
  px(ctx, (1 + shift) % 14, 3, 4, 1, p.waterLight);
  px(ctx, (8 + shift) % 13, 7, 5, 1, p.waterLight);
  px(ctx, (2 + shift) % 14, 12, 4, 1, p.waterLight);
  px(ctx, 4, 5, 2, 1, p.waterDeep);
  px(ctx, 11, 10, 3, 1, p.waterDeep);
  px(ctx, 0, 14, 3, 1, p.waterDeep);
  return c;
}

function drawFlower(p: BiomePalette, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawGrass(p, false), 0, 0);
  const sway = frame === 0 ? 0 : 1;
  // Flor laranja
  px(ctx, 3 + sway, 4, 3, 3, '#ff8e3c');
  px(ctx, 4 + sway, 5, 1, 1, '#fff07c');
  px(ctx, 4, 7, 1, 2, '#2d7a36');
  // Flor roxa/rosa
  px(ctx, 10 - sway, 9, 3, 3, '#e066d6');
  px(ctx, 11 - sway, 10, 1, 1, '#fff7a8');
  px(ctx, 11, 12, 1, 2, '#2d7a36');
  // Flor pequena amarela
  px(ctx, 11, 3, 2, 2, '#ffe052');
  px(ctx, 11, 5, 1, 1, '#2d7a36');
  return c;
}

function drawFence(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawGrass(p, false), 0, 0);
  // Sombra
  px(ctx, 1, 13, 14, 2, 'rgba(20, 40, 20, 0.25)');
  // Tábuas brancas estilo HGSS
  px(ctx, 2, 4, 3, 10, '#d8e3ed');
  px(ctx, 3, 4, 1, 10, '#f7fbff');
  px(ctx, 11, 4, 3, 10, '#d8e3ed');
  px(ctx, 12, 4, 1, 10, '#f7fbff');
  px(ctx, 0, 6, 16, 2, '#f0f5fa');
  px(ctx, 0, 10, 16, 2, '#d5e0eb');
  px(ctx, 2, 4, 3, 1, '#98adc2');
  px(ctx, 11, 4, 3, 1, '#98adc2');
  return c;
}

function drawTree(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawGrass(p, false), 0, 0);
  // Sombra no chão
  px(ctx, 2, 12, 12, 4, 'rgba(15, 35, 18, 0.35)');
  // Tronco
  px(ctx, 6, 11, 4, 4, '#6e472b');
  px(ctx, 7, 11, 2, 4, '#8f5f3b');
  // Copa redonda em camadas pixel art (HGSS)
  px(ctx, 2, 2, 12, 10, '#1e3622');
  px(ctx, 1, 4, 14, 6, '#1e3622');
  px(ctx, 3, 2, 10, 9, p.treeDark);
  px(ctx, 2, 4, 12, 6, p.treeDark);
  px(ctx, 3, 2, 10, 6, p.treeMid);
  px(ctx, 2, 4, 12, 4, p.treeMid);
  px(ctx, 4, 1, 8, 4, p.treeLight);
  px(ctx, 5, 2, 4, 2, p.grassLight);
  px(ctx, 10, 4, 2, 2, p.treeLight);
  return c;
}

function drawRock(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawGrass(p, false), 0, 0);
  px(ctx, 2, 12, 12, 3, 'rgba(15, 25, 35, 0.3)');
  px(ctx, 3, 6, 10, 7, '#323d4a');
  px(ctx, 2, 8, 12, 5, '#323d4a');
  px(ctx, 4, 7, 8, 5, '#68788a');
  px(ctx, 3, 9, 10, 3, '#526273');
  px(ctx, 4, 7, 5, 2, '#a3b3c4');
  return c;
}

function drawCliff(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, p.cliffFace);
  px(ctx, 0, 0, 16, 5, p.cliffTop);
  px(ctx, 0, 5, 16, 1, p.cliffDark);
  px(ctx, 0, 14, 16, 2, p.cliffDark);
  // Rachaduras/textura de rocha
  px(ctx, 3, 6, 1, 8, p.cliffDark);
  px(ctx, 9, 8, 1, 6, p.cliffDark);
  px(ctx, 13, 6, 1, 7, p.cliffDark);
  px(ctx, 5, 2, 4, 1, p.grassLight);
  return c;
}

function drawSign(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawGrass(p, false), 0, 0);
  px(ctx, 4, 13, 8, 2, 'rgba(20, 30, 20, 0.3)');
  px(ctx, 7, 10, 2, 4, '#5e3c22');
  px(ctx, 2, 3, 12, 8, '#382515');
  px(ctx, 3, 4, 10, 6, '#c7a069');
  px(ctx, 4, 5, 8, 1, '#f2d9ad');
  px(ctx, 4, 7, 7, 1, '#5e3c22');
  px(ctx, 4, 9, 5, 1, '#5e3c22');
  return c;
}

function drawBuildingWall(wallColor: string, trimColor: string, windowColor: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, wallColor);
  px(ctx, 0, 0, 16, 2, trimColor);
  px(ctx, 0, 13, 16, 3, '#576270');
  // Janela iluminada estilo DS
  px(ctx, 3, 4, 10, 7, '#2d3b4d');
  px(ctx, 4, 5, 8, 5, windowColor);
  px(ctx, 5, 5, 2, 2, '#e3f7ff');
  px(ctx, 8, 5, 1, 5, '#2d3b4d');
  return c;
}

function drawBuildingRoof(main: string, light: string, dark: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, main);
  px(ctx, 0, 0, 16, 2, light);
  px(ctx, 0, 6, 16, 1, dark);
  px(ctx, 0, 12, 16, 1, dark);
  px(ctx, 0, 14, 16, 2, '#242936');
  // Telhas
  for (let x = 2; x < 16; x += 4) {
    px(ctx, x, 2, 1, 4, dark);
    px(ctx, x - 2, 7, 1, 5, dark);
    px(ctx, x, 3, 2, 1, light);
  }
  return c;
}

function drawBuildingDoor(wallColor: string, doorColor: string, emblemColor?: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, wallColor);
  px(ctx, 0, 14, 16, 2, '#576270');
  px(ctx, 2, 3, 12, 13, '#1d2430');
  px(ctx, 3, 4, 10, 12, doorColor);
  px(ctx, 4, 5, 8, 4, '#243a54');
  px(ctx, 10, 10, 2, 2, '#ffd166');
  if (emblemColor) {
    px(ctx, 6, 0, 4, 3, '#1e2430');
    px(ctx, 7, 1, 2, 1, emblemColor);
  }
  return c;
}

function drawStairs(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, p.pathShade);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 0, y, 16, 2, '#c8d2dc');
    px(ctx, 0, y + 2, 16, 2, '#7d8a99');
  }
  px(ctx, 0, 0, 2, 16, '#505b69');
  px(ctx, 14, 0, 2, 16, '#505b69');
  return c;
}

function drawExit(p: BiomePalette): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  ctx.drawImage(drawPath(p), 0, 0);
  // Tapete de saída com setas douradas
  px(ctx, 2, 3, 12, 10, '#2a588a');
  px(ctx, 3, 4, 10, 8, '#3f7ec2');
  px(ctx, 7, 5, 2, 2, '#ffe082');
  px(ctx, 5, 7, 6, 2, '#ffe082');
  px(ctx, 7, 9, 2, 2, '#ffe082');
  return c;
}

const CACHE = new Map<BiomeId, Record<TileKey, HTMLCanvasElement>>();

export function getBiomeTiles(biome: BiomeId): Record<TileKey, HTMLCanvasElement> {
  const cached = CACHE.get(biome);
  if (cached) return cached;

  const p = BIOME_PALETTES[biome];
  const tiles: Record<TileKey, HTMLCanvasElement> = {
    grass: drawGrass(p, false),
    grass2: drawGrass(p, true),
    path: drawPath(p),
    water0: drawWater(p, 0),
    water1: drawWater(p, 1),
    flower0: drawFlower(p, 0),
    flower1: drawFlower(p, 1),
    fence: drawFence(p),
    tree: drawTree(p),
    rock: drawRock(p),
    cliff: drawCliff(p),
    sign: drawSign(p),
    houseWall: drawBuildingWall('#e8dfc8', '#c7baa0', '#7ecdf0'),
    houseRoof: drawBuildingRoof('#d95b66', '#f28c95', '#9e323d'),
    houseDoor: drawBuildingDoor('#e8dfc8', '#9c4333'),
    shopWall: drawBuildingWall('#dce8f5', '#a9c1db', '#8de0ff'),
    shopRoof: drawBuildingRoof('#2d82d1', '#67b5ff', '#1c538c'),
    shopDoor: drawBuildingDoor('#dce8f5', '#2b73b5', '#ffd166'),
    gymWall: drawBuildingWall('#d6dce3', '#9eaab8', '#9ad9ff'),
    gymRoof: drawBuildingRoof(p.roofMain, p.roofLight, p.roofDark),
    gymDoor: drawBuildingDoor('#d6dce3', '#314154', '#ffd166'),
    stairs: drawStairs(p),
    exit: drawExit(p),
  };

  CACHE.set(biome, tiles);
  return tiles;
}
