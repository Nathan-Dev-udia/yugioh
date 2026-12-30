/**
 * Cenário LPC das cidades: monta o chão com transições automáticas entre terrenos
 * e a lista de objetos (casas, árvores, cercas) a partir da grade do mapa.
 *
 * A arte tem 32 px por tile. O chão usa a grade "dupla": cada peça é desenhada
 * no encontro de quatro tiles e escolhida pelo terreno dos quatro cantos.
 */
import { buildInteriorGround, drawCafeBoard, drawCafeTop, drawCounterTop, drawDoormat, drawFinalPhoto, drawPlaymat, drawRug, drawTelescope, drawTvShow, drawWallMap, fillShelves } from './interiorArt.ts';
import { drawFloorMarks, drawStele, drawStoneDoorway, drawWallMarks } from './caveArt.ts';
import { SCENE_SHEETS, type SceneSheet } from './sceneAssets.ts';
import { PROP_WIDTH, type TownMapDef } from './townMaps.ts';

/** Pixels de arte por tile */
const ART = 32;
const TILE_WORLD = 16;

type Terrain = 'G' | 'D' | 'S' | 'W';
type Point = readonly [number, number];

/** Terreno sob cada letra da grade; o que não está aqui fica sobre grama. */
const TERRAIN: Record<string, Terrain> = { ':': 'D', E: 'D', a: 'S', k: 'S', '~': 'W', B: 'W', '=': 'D' };

export interface SceneObject {
  /** Linha usada na ordenação por profundidade */
  y: number;
  /** `time` em segundos, para o que se mexe */
  draw(ctx: CanvasRenderingContext2D, time: number): void;
}

export interface TownScene {
  /** Quadros da maré */
  ground: HTMLCanvasElement[];
  objects: SceneObject[];
  drawChest(ctx: CanvasRenderingContext2D, x: number, y: number, opened: boolean): void;
}

type Sheets = Record<SceneSheet, HTMLImageElement>;

let sheetsPromise: Promise<Sheets> | null = null;

function loadSheets(): Promise<Sheets> {
  sheetsPromise ??= Promise.all(
    (Object.keys(SCENE_SHEETS) as SceneSheet[]).map(async (name) => {
      const img = new Image();
      img.src = `/assets/mapa/${name}.png`;
      try {
        await img.decode();
      } catch {
        throw new Error(`Cenário não encontrado: ${name}. Rode "npm run sync:lpc".`);
      }
      return [name, img] as const;
    }),
  )
    .then((entries) => Object.fromEntries(entries) as Sheets)
    .catch((err: unknown) => {
      sheetsPromise = null;
      throw err;
    });
  return sheetsPromise;
}

/** Água doce e bosque valem para o mapa todo, menos no mapa dos arredores, que junta vários lugares. */
const isFresh = ({ scene }: TownMapDef, y: number): boolean => (scene?.bands ? y < scene.bands.rio : scene?.rio === true);
const isForest = ({ scene, biome }: TownMapDef, y: number): boolean => (scene?.bands ? y < scene.bands.forest : biome === 'forest');

/** Sorteio fixo por posição: o mapa sai sempre igual. */
function hash(x: number, y: number, salt = 0): number {
  let h = Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663) ^ Math.imul(salt + 3, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length)];

/** Cantos: 1 = cima-esquerda, 2 = cima-direita, 4 = baixo-esquerda, 8 = baixo-direita */
const PATCH: Record<number, Point> = {
  8: [0, 0], 12: [1, 0], 4: [2, 0],
  10: [0, 1], 15: [1, 1], 5: [2, 1],
  2: [0, 2], 3: [1, 2], 1: [2, 2],
};
const HOLE: Record<number, Point> = { 7: [0, 0], 11: [1, 0], 13: [0, 1], 14: [1, 1] };

function patchTiles(mask: number, patch: Point, hole: Point): Point[] {
  if (mask === 6 || mask === 9) {
    return (mask === 6 ? [2, 4] : [1, 8]).flatMap((m) => patchTiles(m, patch, hole));
  }
  const inPatch = PATCH[mask];
  if (inPatch) return [[patch[0] + inPatch[0], patch[1] + inPatch[1]]];
  const inHole = HOLE[mask];
  return inHole ? [[hole[0] + inHole[0], hole[1] + inHole[1]]] : [];
}

const GRASS_PLAIN: Point = [1, 1];
const GRASS_TUFTS: Point[] = [[3, 1], [4, 1], [5, 1], [3, 2], [4, 2], [5, 2]];
const DIRT: Point[] = [[3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [5, 4]];
const SAND: Point[] = [[3, 5], [3, 5], [3, 5], [4, 5], [5, 5]];
const WATER: Point = [1, 21];
const TIDE: { patch: Point; hole: Point }[] = [
  { patch: [0, 20], hole: [3, 20] },
  { patch: [10, 20], hole: [13, 20] },
  { patch: [5, 20], hole: [8, 20] },
];

/** Água doce: margem de grama, ou de terra onde a trilha encosta */
const RIVER: { grass: { patch: Point; hole: Point }; dirt: { patch: Point; hole: Point } }[] = [0, 3, 0].map((dx) => ({
  grass: { patch: [dx, 10], hole: [dx, 13] },
  dirt: { patch: [6 + dx, 10], hole: [6 + dx, 13] },
}));

function buildGround(town: TownMapDef, sheets: Sheets, frame: number): HTMLCanvasElement {
  const { grid } = town;
  const rows = grid.length;
  const cols = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = cols * ART;
  canvas.height = rows * ART;
  const ctx = canvas.getContext('2d')!;

  const clamp = (v: number, max: number): number => Math.max(0, Math.min(max - 1, v));
  const charAt = (x: number, y: number): string => grid[clamp(y, rows)][clamp(x, cols)];
  // Pedra e loja não têm terreno próprio: ficam sobre o do tile à esquerda
  const terrainAt = (x: number, y: number): Terrain => {
    let left = x;
    while (left > 0 && 'oPpb'.includes(charAt(left, y))) left--;
    return TERRAIN[charAt(left, y)] ?? 'G';
  };
  const near = (x: number, y: number, radius: number, test: (t: Terrain) => boolean): boolean => {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) if (test(terrainAt(x + dx, y + dy))) return true;
    }
    return false;
  };
  const isWet = (x: number, y: number): boolean => near(x, y, 1, (t) => t === 'W');
  const isDeep = (x: number, y: number): boolean => !near(x, y, 2, (t) => t !== 'W');

  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const corners: Point[] = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]];
      const maskOf = (test: (x: number, y: number) => boolean): number =>
        corners.reduce((mask, [x, y], bit) => (test(x, y) ? mask | (1 << bit) : mask), 0);
      const tile = ([tx, ty]: Point): void => {
        ctx.drawImage(sheets.terreno, tx * ART, ty * ART, ART, ART, i * ART - ART / 2, j * ART - ART / 2, ART, ART);
      };
      const roll = hash(i, j);
      const fresh = isFresh(town, j);

      const water = maskOf((x, y) => terrainAt(x, y) === 'W');
      const wet = maskOf(isWet);
      const dirt = maskOf((x, y) => terrainAt(x, y) === 'D');
      const sand = maskOf((x, y) => terrainAt(x, y) === 'S');
      const grass = maskOf((x, y) => terrainAt(x, y) === 'G');

      const bank = water !== 0 && water !== 15 && fresh;
      if (bank) {
        const river = dirt ? RIVER[frame].dirt : RIVER[frame].grass;
        patchTiles(water, river.patch, river.hole).forEach(tile);
      } else if (water === 15) {
        tile(WATER);
        if (!fresh) patchTiles(maskOf(isDeep), [0, 23], [3, 23]).forEach(tile);
      } else if (water) {
        patchTiles(water, TIDE[frame].patch, TIDE[frame].hole).forEach(tile);
      } else if (wet && !fresh) {
        patchTiles(wet, [9, 5], [9, 8]).forEach(tile);
      } else if (dirt && sand) {
        patchTiles(sand, [9, 0], [9, 3]).forEach(tile);
      } else if (dirt) {
        tile(pick(DIRT, roll));
      } else if (sand) {
        tile(pick(SAND, roll));
      }

      if (bank && !dirt) continue;
      if (grass === 15) tile(roll < 0.3 ? pick(GRASS_TUFTS, hash(i, j, 1)) : GRASS_PLAIN);
      else patchTiles(grass, [0, 0], [0, 6]).forEach(tile);
    }
  }

  const shadow = (x: number, y: number): void => {
    ctx.drawImage(sheets.arvores, 16, 88, 64, 32, x * ART - 16, y * ART + 6, 64, 32);
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = grid[y][x];
      if ((ch === '.' || ch === ',') && hash(x, y, 2) < 0.1) {
        const [sx, sy] = [Math.floor(hash(x, y, 3) * 4), Math.floor(hash(x, y, 4) * 5)];
        if (isForest(town, y) && sx < 2) {
          ctx.drawImage(sheets.cogumelos, (3 + sx) * ART, (sy % 2) * ART, ART, ART, x * ART, y * ART, ART, ART);
        } else {
          ctx.drawImage(sheets.florzinhas, sx * ART, sy * ART, ART, ART, x * ART, y * ART, ART, ART);
        }
      } else if (ch === '~' && isFresh(town, y) && hash(x, y, 2) < 0.16) {
        // Vitória-régia ou junco
        const sx = (hash(x, y, 3) < 0.6 ? 12 : 14) + Math.floor(hash(x, y, 4) * 2);
        ctx.drawImage(sheets.plantas, sx * ART, 2 * ART, ART, ART, x * ART, y * ART, ART, ART);
      } else if (ch === 'C' || (ch === '#' && charAt(x, y + 1) === 'C')) {
        // Boca de caverna: arco em cima e chão embaixo
        ctx.drawImage(sheets.barranco, 6 * ART, (ch === 'C' ? 11 : 9) * ART, ART, ART, x * ART, y * ART, ART, ART);
      } else if (ch === '#') {
        // Topo com a borda da grama, miolo de terra e pé do barranco
        const row = charAt(x, y - 1) !== '#' ? 7 : charAt(x, y + 1) !== '#' ? 8 : 3;
        ctx.drawImage(sheets.barranco, 2 * ART, row * ART, ART, ART, x * ART, y * ART, ART, ART);
      } else if (ch === '=' && charAt(x, y - 1) === '=') {
        const col = charAt(x - 1, y) === '=' ? 13 : 12;
        const row = charAt(x, y + 1) === '=' ? 10 : 11;
        ctx.drawImage(sheets.barranco, col * ART, row * ART, ART, ART, x * ART, y * ART, ART, ART);
      } else if (ch === 'T' || ch === 'Y') {
        shadow(x, y);
      } else if (ch === 'B' || ch === 'k') {
        const plank = (c: string): boolean => c === 'B' || c === 'k';
        // Peça de três tiles: bordas nas pontas, miolo no meio
        const part = !plank(charAt(x - 1, y)) || x === 0 ? 0 : !plank(charAt(x + 1, y)) ? 2 : 1;
        ctx.drawImage(sheets.pier, part * ART, 112 + (y % 2) * ART, ART, ART, x * ART, y * ART, ART, ART);
        if (charAt(x, y + 1) === '~') {
          ctx.fillStyle = '#4a2a1c';
          ctx.fillRect(x * ART, (y + 1) * ART, ART, 5);
          ctx.fillStyle = 'rgba(12, 30, 56, 0.4)';
          ctx.fillRect(x * ART, (y + 1) * ART + 5, ART, 7);
        }
      }
    }
  }
  return canvas;
}

/** Gruta: chão de terra, água e paredes de barranco, tudo escurecido. O escuro em volta fica no `overworldEngine`. */
function buildCaveGround(town: TownMapDef, sheets: Sheets, frame: number): HTMLCanvasElement {
  const { grid } = town;
  const [cols, rows] = [grid[0].length, grid.length];
  const canvas = document.createElement('canvas');
  canvas.width = cols * ART;
  canvas.height = rows * ART;
  const ctx = canvas.getContext('2d')!;
  const at = (x: number, y: number): string => grid[y]?.[x] ?? 'w';
  const { patch, hole } = RIVER[frame].dirt;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const wet = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].reduce((mask, [x, y], bit) => (at(x, y) === '~' ? mask | (1 << bit) : mask), 0);
      const tiles = wet === 0 ? [pick(DIRT, hash(i, j))] : wet === 15 ? [WATER] : patchTiles(wet, patch, hole);
      for (const [tx, ty] of tiles) ctx.drawImage(sheets.terreno, tx * ART, ty * ART, ART, ART, i * ART - ART / 2, j * ART - ART / 2, ART, ART);
    }
  }
  ctx.fillStyle = 'rgba(30, 20, 66, 0.42)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const isWall = (x: number, y: number): boolean => at(x, y) === 'w' || at(x, y) === 'D';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!isWall(x, y)) {
        if (isWall(x, y - 1)) {
          ctx.fillStyle = 'rgba(12, 8, 24, 0.5)';
          ctx.fillRect(x * ART, y * ART, ART, 6);
        }
        continue;
      }
      // Dois tiles de paredão acima do chão; o resto é rocha fechada
      const face = !isWall(x, y + 1) ? 4 : !isWall(x, y + 2) ? 3 : 0;
      if (face) {
        ctx.drawImage(sheets.barranco, (5 + (x % 2)) * ART, face * ART, ART, ART, x * ART, y * ART, ART, ART);
        ctx.fillStyle = 'rgba(30, 20, 66, 0.5)';
        ctx.fillRect(x * ART, y * ART, ART, ART);
        if (face === 3) {
          ctx.fillStyle = '#6b5a78';
          ctx.fillRect(x * ART, y * ART, ART, 2);
        }
      } else {
        ctx.fillStyle = '#17121f';
        ctx.fillRect(x * ART, y * ART, ART, ART);
        // Beirada da rocha, para o contorno do chão aparecer
        ctx.fillStyle = '#3d3350';
        if (!isWall(x + 1, y)) ctx.fillRect(x * ART + ART - 4, y * ART, 4, ART);
        if (!isWall(x - 1, y)) ctx.fillRect(x * ART, y * ART, 4, ART);
        if (!isWall(x, y - 1)) ctx.fillRect(x * ART, y * ART, ART, 4);
      }
    }
  }
  return canvas;
}

/** Três cartas em leque sobre uma tábua: o letreiro da loja. */
function drawShopBoard(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const rect = (dx: number, dy: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx / 2, y + dy / 2, w / 2, h / 2);
  };
  rect(0, 0, 64, 30, '#2b1722');
  rect(2, 2, 60, 26, '#e9a93c');
  rect(4, 4, 56, 22, '#5a2f24');
  rect(4, 4, 56, 2, '#7d4632');
  [10, 25, 40].forEach((cx, i) => {
    const cy = i === 1 ? 6 : 7;
    rect(cx, cy, 14, 18, '#2b1722');
    // Moldura, arte e caixa de texto: monstro, magia e armadilha
    const [frame, art] = [['#d99a4e', '#4f8fe6'], ['#3fa88a', '#f5c945'], ['#c2568f', '#8c58cf']][i];
    rect(cx + 1, cy + 1, 12, 16, '#fff6e2');
    rect(cx + 2, cy + 2, 10, 14, frame);
    rect(cx + 3, cy + 4, 8, 6, art);
    rect(cx + 3, cy + 11, 8, 4, '#fff6e2');
  });
}

/** Duas espadas cruzadas: o letreiro da arena. */
function drawDojoBoard(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const rect = (dx: number, dy: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx / 2, y + dy / 2, w / 2, h / 2);
  };
  rect(0, 0, 44, 32, '#2b1722');
  rect(2, 2, 40, 28, '#e9a93c');
  rect(4, 4, 36, 24, '#7a2438');
  for (let i = 0; i < 16; i++) {
    for (const px of [13 + i, 29 - i]) rect(px, 5 + i, 2, 2, i % 2 ? '#dfe5ef' : '#ffffff');
  }
  for (const [px, dir] of [[29, 1], [13, -1]] as const) {
    rect(px - 3, 20, 8, 2, '#f5c945');
    rect(px + dir * 2, 22, 2, 2, '#f5c945');
    rect(px + dir * 4, 24, 2, 2, '#f5c945');
  }
}

type Rgb = [number, number, number];

/** A mesma construção com outras cores: `roof` vale para os tons de telha, `wall` para o resto da parede escura. */
function repaint(img: HTMLImageElement, roof: (c: Rgb) => Rgb, wall: (c: Rgb) => Rgb): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const c: Rgb = [px[i], px[i + 1], px[i + 2]];
    const isRoof = c[0] > 40 && c[0] > c[1] * 1.35 && c[0] > c[2] * 1.2;
    const isWall = !isRoof && c[2] >= c[0] && c[2] < 125;
    if (isRoof || isWall) [px[i], px[i + 1], px[i + 2]] = (isRoof ? roof : wall)(c);
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

function buildObjects(town: TownMapDef, sheets: Sheets): SceneObject[] {
  const { grid } = town;
  const objects: SceneObject[] = [];
  /** `dx`/`dy`: posição em pixels de arte a partir do tile */
  const add = (
    sheet: SceneSheet, src: readonly [number, number, number, number], x: number, y: number, dx: number, dy: number, depth = y,
  ): void => {
    const [sx, sy, w, h] = src;
    objects.push({
      y: depth,
      draw: (ctx) =>
        ctx.drawImage(sheets[sheet], sx, sy, w, h, x * TILE_WORLD + dx / 2, y * TILE_WORLD + dy / 2, w / 2, h / 2),
    });
  };
  /** Desenho em pixels de arte, com a origem no canto do tile */
  const paint = (x: number, y: number, depth: number, draw: (ctx: CanvasRenderingContext2D, time: number) => void): void => {
    objects.push({
      y: depth,
      draw: (ctx, time) => {
        ctx.save();
        ctx.translate(x * TILE_WORLD, y * TILE_WORLD);
        ctx.scale(0.5, 0.5);
        draw(ctx, time);
        ctx.restore();
      },
    });
  };
  const isFence = (x: number, y: number): boolean => grid[y]?.[x] === 'F';

  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const roll = hash(x, y, 5);
      switch (row[x]) {
        case 'T':
          add('arvores', [128, isForest(town, y) ? 264 : 8, 96, 102], x, y, -32, -74);
          break;
        case 'Y':
          add('arvores', [128, 384, 96, 110], x, y, -32, -82);
          break;
        case 'r':
          add('plantas', [0, 0, 32, 32], x, y, 0, 0);
          break;
        case 'R':
          add('flores', [Math.floor(roll * 9) * ART, 0, 32, 32], x, y, 0, 0);
          break;
        case 'f':
          add('flores', [Math.floor(roll * 9) * ART, 96, 32, 32], x, y, 0, 0);
          break;
        case 'o':
          add('pedras', [128, 64, 32, 32], x, y, 0, 0);
          break;
        case 's':
          add('cerca', [128, 96, 32, 32], x, y, 0, 0);
          add('placa', [0, 32, 32, 32], x, y, 0, -10);
          objects.push({
            y,
            draw: (ctx) => {
              ctx.fillStyle = '#5a3a2c';
              [14, 10, 12].forEach((w, i) => ctx.fillRect(x * TILE_WORLD + 4.5, y * TILE_WORLD + 0.5 + i * 2, w / 2, 1));
            },
          });
          break;
        case 'F': {
          const [l, r, u, d] = [isFence(x - 1, y), isFence(x + 1, y), isFence(x, y - 1), isFence(x, y + 1)];
          const onlyVertical = !l && !r && (u || d);
          const line = u && d ? 1 : d ? 0 : 2;
          const col = onlyVertical ? 3 : l && r ? 1 : l ? 2 : 0;
          add('cerca', !l && !r && !u && !d ? [128, 96, 32, 32] : [col * ART, line * ART, 32, 32], x, y, 0, 0);
          break;
        }
      }
    }
  });

  for (const prop of town.scene?.props ?? []) {
    const { x, y } = prop;
    switch (prop.kind) {
      // Casas: (x, y) é o tile do canto de cima; a profundidade é a linha da parede da frente
      case 'casa-tijolo':
        add('casa-tijolo', [0, 0, 192, 192], x, y, 0, 0, y + 5);
        add('porta-alta', [224, 38, 32, 58], x, y, 96, 134, y + 5);
        break;
      case 'casa-pedra':
        add('casa-pedra', [0, 0, 256, 224], x, y, 0, 0, y + 5);
        add('porta-baixa', [224, 112, 32, 48], x, y, 64, 128, y + 5);
        break;
      case 'loja':
        add('loja', [0, 0, 160, 160], x, y, 16, 0, y + 3);
        add('porta-baixa', [224, 16, 32, 48], x, y, 128, 80, y + 3);
        objects.push({
          y: y + 3,
          draw: (ctx) => drawShopBoard(ctx, x * TILE_WORLD + 18, y * TILE_WORLD + 11),
        });
        break;
      case 'cafe':
      case 'casa-praia': {
        const painted =
          prop.kind === 'cafe'
            ? repaint(sheets.loja, ([r, g, b]) => [b * 0.9, r * 0.62 + g * 0.2, r * 0.6 + b * 0.2], ([r, g, b]) => [r * 1.9 + 24, g * 1.45 + 18, b * 1.0])
            : repaint(sheets.loja, ([r, g, b]) => [b * 0.9 + g * 0.3, g * 0.6 + r * 0.25, r * 0.8], ([r, g, b]) => [r * 1.5 + 62, g * 1.5 + 62, b * 1.25 + 62]);
        objects.push({ y: y + 3, draw: (ctx) => ctx.drawImage(painted, x * TILE_WORLD + 8, y * TILE_WORLD, 80, 80) });
        add('porta-baixa', [224, 16, 32, 48], x, y, 128, 80, y + 3);
        if (prop.kind === 'cafe') paint(x + 18 / 16, y + 11 / 16, y + 3, drawCafeBoard);
        break;
      }
      case 'dojo':
        add('casa-pedra', [0, 0, 256, 224], x, y, 0, 0, y + 5);
        add('porta-baixa', [224, 112, 32, 48], x, y, 64, 128, y + 5);
        objects.push({
          y: y + 5,
          draw: (ctx) => drawDojoBoard(ctx, x * TILE_WORLD + 29, y * TILE_WORLD + 44),
        });
        break;
      case 'cachoeira':
        // (x, y) é a beirada de cima; desce dois tiles e espirra no terceiro
        // Água lisa por baixo da beirada, para a margem do rio não aparecer
        for (const dx of [0, 1]) add('terreno', [WATER[0] * ART, WATER[1] * ART, ART, ART], x + dx, y, 0, 0, y - 0.6);
        [0, 2, 3, 4].forEach((row, i) =>
          objects.push({
            y: y + i - 0.5,
            draw: (ctx, time) =>
              ctx.drawImage(
                sheets.cachoeira, (Math.floor(time * 7) % 4) * 96, row * ART, 96, ART,
                (x - 0.5) * TILE_WORLD, (y + i) * TILE_WORLD, 48, TILE_WORLD,
              ),
          }),
        );
        break;
      case 'fogueira':
        objects.push({
          y,
          draw: (ctx, time) =>
            ctx.drawImage(
              sheets.fogueira, (Math.floor(time * 8) % 4) * ART, ART, ART, ART,
              x * TILE_WORLD, y * TILE_WORLD, TILE_WORLD, TILE_WORLD,
            ),
        });
        break;
      case 'toco':
        add('arvores', [24, 434, 44, 36], x, y, -6, -4);
        break;
      case 'poste-treino':
        add('arvores', [32, 490, 32, 68], x, y, 0, -38);
        // Corda enrolada e marca de alvo
        objects.push({
          y,
          draw: (ctx) => {
            const [px, py] = [x * TILE_WORLD + 4, y * TILE_WORLD - 13];
            [0, 1.5, 3, 9, 10.5].forEach((dy, i) => {
              ctx.fillStyle = i % 2 ? '#c9a566' : '#e3c78c';
              ctx.fillRect(px, py + dy, 8, 1.5);
            });
            ctx.fillStyle = '#b3323f';
            ctx.fillRect(px + 2.5, py + 5.5, 3, 2);
          },
        });
        break;
      case 'ringue':
        // Riscado de giz de 10 × 5 tiles, no chão
        objects.push({
          y: -1,
          draw: (ctx) => {
            const [px, py] = [x * TILE_WORLD + 8, y * TILE_WORLD + 8];
            const [w, h] = [10 * TILE_WORLD - 16, 5 * TILE_WORLD - 16];
            ctx.fillStyle = 'rgba(255, 246, 226, 0.5)';
            ctx.fillRect(px, py, w, 1);
            ctx.fillRect(px, py + h - 1, w, 1);
            ctx.fillRect(px, py + 1, 1, h - 2);
            ctx.fillRect(px + w - 1, py + 1, 1, h - 2);
            // Meio-campo e o lugar de cada duelista
            ctx.fillRect(px + 8, py + h / 2, w - 16, 1);
            for (const dy of [10, h - 11]) ctx.fillRect(px + w / 2 - 12, py + dy, 24, 1);
          },
        });
        break;
      case 'lenha':
        add('lenha', [hash(x, y, 6) < 0.5 ? 0 : 64, 64, 64, 32], x, y, 0, 0);
        break;
      case 'lobo':
        add('lobo', [64, 0, 64, 64], x, y, 0, -32);
        break;
      case 'pedrao':
        add('pedras', [128, 128, 64, 60], x, y, 0, -28);
        break;
      case 'bigorna':
        add('bigorna', [32, 0, 32, 32], x, y, 0, 0);
        break;
      case 'rebolo':
        add('rebolo', [0, 32, 32, 32], x, y, 0, 0);
        break;
      case 'bancada':
        add('bancada', [64, 0, 64, 64], x, y, 0, -32);
        break;
      case 'poste':
        add('poste', [0, 0, 32, 96], x, y, 0, -68);
        break;
      case 'barril':
        add('barril', [0, 0, 32, 48], x, y, 0, -18);
        break;
      case 'caixote':
        add('caixote', [0, 0, 32, 32], x, y, 0, -4);
        break;

      // Interiores: o que fica no chão ou na parede vai por baixo de tudo
      case 'estante':
        add('armario', [0, 101, 32, 69], x, y, 0, -40);
        paint(x, y, y, (ctx) => fillShelves(ctx, 0, -29, 3, 'pacotes', x));
        break;
      case 'estante-baixa':
        add('armario', [192, 69, 32, 43], x, y, 0, -14);
        paint(x, y, y, (ctx) => fillShelves(ctx, 0, -3, 2, 'pacotes', x + y));
        break;
      case 'vitrine':
        add('armario', [0, 101, 32, 69], x, y, 0, -40);
        paint(x, y, y, (ctx) => fillShelves(ctx, 0, -29, 3, 'cartas', x));
        add('armario', [2, 208, 28, 56], x, y, 2, -29);
        break;
      case 'balcao':
        for (let i = 0; i < PROP_WIDTH.balcao; i++) {
          const part = i === 0 ? 0 : i === PROP_WIDTH.balcao - 1 ? 2 : 1;
          add('balcao', [96 + part * ART, 139, 32, 51], x + i, y, 0, -14);
        }
        paint(x, y, y, (ctx) => drawCounterTop(ctx, 0, -12));
        break;
      case 'balcao-cafe':
        for (let i = 0; i < PROP_WIDTH['balcao-cafe']; i++) {
          const part = i === 0 ? 0 : i === PROP_WIDTH['balcao-cafe'] - 1 ? 2 : 1;
          add('balcao', [96 + part * ART, 139, 32, 51], x + i, y, 0, -14);
        }
        paint(x, y, y, (ctx) => drawCafeTop(ctx, sheets, 0, -12));
        break;
      case 'placa-cafe':
        paint(x, y + 0.6, -1, drawCafeBoard);
        break;
      case 'foto-final':
        paint(x - 0.1, y + 0.5, -1, drawFinalPhoto);
        break;
      case 'mapa-parede':
        paint(x - 0.2, y + 0.5, -1, drawWallMap);
        break;
      case 'mesa-costura':
        add('escrivaninha', [128, 76, 64, 42], x, y, 0, -12);
        add('costura', [32, 0, 32, 32], x, y, 2, -22);
        add('costura', [128, 0, 32, 32], x, y, 32, -18);
        break;
      case 'mesa-duelo':
        add('mesa', [32, 11, 64, 41], x, y, 0, -8);
        paint(x, y, y, (ctx) => drawPlaymat(ctx, 0, -5));
        break;
      case 'cadeira-esquerda':
        add('cadeira', [32, 32, 32, 32], x, y, 4, -4);
        break;
      case 'cadeira-direita':
        add('cadeira', [128, 32, 32, 32], x, y, -4, -4);
        break;
      case 'arvorezinha':
        add('vaso', [64, 0, 32, 84], x, y, 0, -54);
        break;
      case 'samambaia':
        add('vaso', [128, 32, 32, 52], x, y, 0, -22);
        break;
      case 'caixas':
        add('caixas', [32, 32, 32, 32], x, y, 0, -14);
        add('caixas', [32, 0, 32, 32], x, y, 0, 0);
        break;
      case 'passadeira':
        paint(x, y, -1, (ctx) => drawRug(ctx, sheets, [0, 0], 2, 4));
        break;
      case 'tapete-ramos':
        add('tapete-ramos', [0, 64, 160, 64], x, y, 0, 12, -1);
        break;
      case 'janela':
        add('janela', [32, 18, 32, 40], x, y, 0, 4, -1);
        add('janela', [32, 98, 32, 12], x, y, 0, 44, -1);
        break;
      case 'arandela':
        add('arandela', [0, 0, 32, 32], x, y, 0, 12, -1);
        break;
      case 'letreiro':
        objects.push({ y: -1, draw: (ctx) => drawShopBoard(ctx, x * TILE_WORLD, y * TILE_WORLD + 9) });
        break;
      case 'luneta':
        paint(x, y, y, drawTelescope);
        break;
      case 'geladeira':
        add('geladeira', [32, 0, 32, 64], x, y, 0, -34);
        break;
      case 'fogao':
        add('fogao', [0, 8, 32, 42], x, y, 0, -12);
        break;
      case 'pia':
        add('balcao', [64, 139, 32, 21], x, y, 0, -9);
        add('balcao', [64, 160, 32, 18], x, y, 0, 12);
        add('balcao', [64, 139, 32, 21], x + 1, y, 0, -9);
        add('balcao', [64, 192, 32, 18], x + 1, y, 0, 12);
        add('pia', [32, 40, 32, 24], x, y, 0, -15);
        break;
      case 'panelas':
        add('louca', [160, 32, 32, 32], x, y, 0, 18, -1);
        break;
      case 'relogio':
        objects.push({
          y,
          draw: (ctx, time) => {
            const swing = [0, 1, 2, 1][Math.floor(time * 2) % 4];
            ctx.drawImage(sheets.relogio, swing * ART, 20, ART, 74, x * TILE_WORLD, y * TILE_WORLD - 23, 16, 37);
          },
        });
        break;
      case 'sofa-frente':
        add('sofa', [160, 16, 96, 40], x, y, 0, -10);
        break;
      case 'tapete-verde':
        paint(x, y, -1, (ctx) => drawRug(ctx, sheets, [96, 0], 4, 3));
        break;
      case 'cama':
        // Dois tiles de altura: a cabeceira encosta na parede
        add('cama', [256, 0, 64, 96], x, y, 0, -66);
        break;
      case 'criado-mudo':
        add('criado-mudo', [0, 64, 32, 32], x, y, 0, 0);
        add('abajur', [64, 0, 32, 32], x, y, 0, -20);
        break;
      case 'computador':
        add('escrivaninha', [128, 76, 64, 42], x, y, 0, -12);
        add('notebook', [38, 0, 20, 32], x, y, 28, -20);
        // A folha tem um pixel verde perdido na borda
        paint(x, y, y, (ctx) => {
          ctx.fillStyle = '#14141c';
          ctx.fillRect(28, 4, 1, 1);
        });
        break;
      case 'estante-livros':
        add('armario', [64, 101, 32, 69], x, y, 0, -40);
        break;
      case 'televisao':
        add('comoda', [32, 256, 64, 48], x, y, 16, -18);
        add('tv', [324, 23, 53, 34], x, y, 21, -40);
        paint(x, y, y, (ctx, time) => drawTvShow(ctx, 24, -37, time));
        break;
      case 'sofa':
        add('sofa', [0, 192, 96, 32], x, y, 0, -2);
        break;
      case 'mesa-cafe':
        add('mesa', [32, 139, 64, 41], x, y, 0, -8);
        add('louca', [128, 32, 32, 32], x, y, 16, -21);
        add('louca', [128, 0, 32, 32], x, y, -1, -10);
        add('louca', [128, 0, 32, 32], x, y, 33, -10);
        break;
      case 'tapete-sala':
        paint(x, y, -1, (ctx) => drawRug(ctx, sheets, [288, 0], 3, 2));
        break;
      case 'capacho':
        paint(x, y, -1, drawDoormat);
        break;
      case 'janela-cortina':
        add('janela', [32, 18, 32, 40], x, y, 0, 4, -1);
        add('janela', [32, 98, 32, 12], x, y, 0, 44, -1);
        add('cortina', [488, 32, 48, 64], x, y, -8, 6, -1);
        break;
      case 'quadro-paisagem':
        add('quadros', [6, 100, 82, 26], x, y, 8, 14, -1);
        break;
      case 'poster-sol':
        add('posteres', [0, 32, 32, 48], x, y, 6, 6, -1);
        break;
      case 'desenhos':
        paint(x, y, -1, drawWallMarks);
        break;
      case 'vao-pedra':
        paint(x, y, -1, drawStoneDoorway);
        break;
      case 'marcas-chao':
        paint(x + 0.5, y, -1, drawFloorMarks);
        break;
      case 'estela':
        paint(x, y, y, drawStele);
        break;
      case 'poster-neon':
        add('posteres', [32, 32, 32, 32], x, y, 0, 14, -1);
        break;
    }
  }
  return objects;
}

/** Lugar ao ar livre num desenho só, parado, com 32 px por tile: usado pelos mapas. */
export async function paintTownScene(town: TownMapDef): Promise<HTMLCanvasElement> {
  const sheets = await loadSheets();
  const canvas = buildGround(town, sheets, 0);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ART / TILE_WORLD, ART / TILE_WORLD);
  for (const o of buildObjects(town, sheets).sort((a, b) => a.y - b.y)) o.draw(ctx, 0);
  return canvas;
}

export async function buildTownScene(town: TownMapDef): Promise<TownScene> {
  const sheets = await loadSheets();
  const style = town.scene?.interior;
  const interior = style && style !== 'gruta' ? buildInteriorGround(style, town.grid, sheets, hash) : null;
  return {
    ground: style === 'gruta' ? TIDE.map((_, frame) => buildCaveGround(town, sheets, frame)) : interior ? TIDE.map(() => interior) : TIDE.map((_, frame) => buildGround(town, sheets, frame)),
    objects: buildObjects(town, sheets),
    drawChest: (ctx, x, y, opened) =>
      ctx.drawImage(sheets.bau, 64, opened ? 64 : 0, 32, 32, x * TILE_WORLD, y * TILE_WORLD, TILE_WORLD, TILE_WORLD),
  };
}
