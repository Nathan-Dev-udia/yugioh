/**
 * Pintura do continente para a aba "Região" do mapa: costa, biomas, estradas, mata
 * e o marco de cada cidade. Tudo por código, em pixels grandes; a posição vem de `worldData.ts`.
 */

import { TOWN_MAPS } from './townMaps.ts';
import { getNodeById, WORLD_NODES, type LandmarkKind } from './worldData.ts';

export const REGION_W = 400;
export const REGION_H = 250;

type Point = readonly [number, number];
type Brush = (x: number, y: number, w: number, h: number, color: string) => void;

export function nodePoint(id: string): Point {
  const node = getNodeById(id) ?? WORLD_NODES[0];
  return [Math.round(((node.x + 21) / 42) * REGION_W), Math.round(((node.z + 15) / 30) * REGION_H)];
}

/** Só as estradas que existem de verdade, com o mapa de cada uma */
export const REGION_ROUTES = Object.values(TOWN_MAPS).flatMap((t) => (t.routeBetween ? [{ id: t.nodeId, from: t.routeBetween[0], to: t.routeBetween[1] }] : []));

/** Ponto da estrada em `t` (0 = cidade de saída); ela serpenteia um pouco no caminho */
export function routePoint(route: { from: string; to: string }, t: number): Point {
  const [ax, ay] = nodePoint(route.from);
  const [bx, by] = nodePoint(route.to);
  const len = Math.hypot(bx - ax, by - ay);
  // A ponte da Ilha é reta
  const sway = route.to === 'ilha-torneio' ? 0 : Math.sin(t * Math.PI * 2) * 5 + Math.sin(t * Math.PI) * 4;
  return [ax + (bx - ax) * t + (-(by - ay) / len) * sway, ay + (by - ay) * t + ((bx - ax) / len) * sway];
}

function dice(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(y - j)];
  const top = dice(i, j) + (dice(i + 1, j) - dice(i, j)) * u;
  const low = dice(i, j + 1) + (dice(i + 1, j + 1) - dice(i, j + 1)) * u;
  return top + (low - top) * v;
}

/** Chão de cada cidade: claro, médio e escuro */
const GROUND: Record<LandmarkKind, readonly [string, string, string]> = {
  village: ['#7cc25a', '#68b04c', '#579c42'],
  forest: ['#4f9a48', '#418a40', '#357638'],
  tower: ['#79ae8c', '#689b80', '#5a8874'],
  mountain: ['#f4f8fc', '#dde8f2', '#c2d2e2'],
  citadel: ['#a9b2a6', '#98a297', '#868f88'],
  lighthouse: ['#8fd069', '#7cc05c', '#69ae50'],
  crater: ['#8a5a4e', '#764a44', '#623c3a'],
  ruins: ['#f0d894', '#e4c67c', '#d3b066'],
  sanctuary: ['#756a98', '#655a88', '#554b76'],
  stadium: ['#86cc62', '#72ba54', '#5fa647'],
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DEEP = '#2a6c9e';

function isLand(x: number, y: number): boolean {
  const wobble = (noise(x / 24, y / 24) - 0.5) * 0.5 + (noise(x / 8, y / 8) - 0.5) * 0.16;
  const ellipse = (cx: number, cy: number, rx: number, ry: number): number => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  const [ix, iy] = nodePoint('ilha-torneio');
  if (ellipse(ix, iy, 33, 21) < 1 + wobble * 0.5) return true;
  if (ellipse(ix, iy, 62, 39) < 1 + wobble * 0.6) return false;
  // A baía do farol
  const [mx, my] = nodePoint('porto-mares');
  if (ellipse(mx + 42, my + 4, 27, 20) < 1 + wobble) return false;
  return Math.abs((x - 200) / (x > 200 ? 172 : 182)) ** 3.6 + Math.abs((y - 125) / 111) ** 3.6 < 1 + wobble * 0.9;
}

/** Contorno escuro em volta do que já foi desenhado, para o marco se destacar do chão */
function outlined(w: number, h: number, draw: (b: Brush) => void): HTMLCanvasElement {
  const inner = document.createElement('canvas');
  [inner.width, inner.height] = [w, h];
  const ictx = inner.getContext('2d')!;
  draw((x, y, bw, bh, color) => {
    ictx.fillStyle = color;
    ictx.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh));
  });
  const shape = document.createElement('canvas');
  [shape.width, shape.height] = [w, h];
  const sctx = shape.getContext('2d')!;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sctx.drawImage(inner, dx, dy);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#2b2440';
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(inner, 0, 0);
  return shape;
}

/** Triângulo com a face esquerda clara e a direita escura; `cap` pinta a ponta */
function peak(b: Brush, cx: number, top: number, h: number, half: number, light: string, dark: string, cap = 0, capColors: readonly [string, string] = ['#ffffff', '#d3e0ee']): void {
  for (let i = 0; i < h; i++) {
    const w = Math.max(1, Math.round((half * (i + 1)) / h));
    const snow = i < cap + (cap ? Math.round(dice(i, cx) * 3) : 0);
    b(cx - w, top + i, w, 1, snow ? capColors[0] : light);
    b(cx, top + i, w, 1, snow ? capColors[1] : dark);
  }
}

function house(b: Brush, x: number, y: number, roof: string, roofDark: string): void {
  b(x + 1, y + 5, 11, 7, '#f0dfb8');
  b(x + 9, y + 5, 3, 7, '#d2bb8c');
  for (let i = 0; i < 6; i++) b(x + 5 - i, y + i, 3 + i * 2, 1, i % 2 ? roofDark : roof);
  b(x + 5, y + 8, 3, 4, '#6b4027');
  b(x + 2, y + 7, 2, 2, '#58a6cf');
}

/** Marcos em 48 × 46, com o pé no centro da base */
const LANDMARKS: Record<LandmarkKind, (b: Brush) => void> = {
  village(b) {
    house(b, 4, 18, '#d8523f', '#b03a30');
    house(b, 30, 17, '#3f8fc4', '#2f709e');
    house(b, 17, 27, '#d8523f', '#b03a30');
    b(38, 34, 2, 6, '#8a5a34');
    b(35, 32, 8, 3, '#ffd98a');
  },
  forest(b) {
    for (const [x, y, r] of [[10, 17, 9], [38, 16, 9], [24, 10, 9]]) {
      b(x - 2, y + r - 2, 4, 11, '#6b4027');
      for (let i = -r; i <= r; i++) {
        const w = Math.round(Math.sqrt(r * r - i * i));
        b(x - w, y + i, w * 2, 1, '#2f7a3c');
        b(x - w + 1, y + i, w, 1, i < 2 ? '#56ab4c' : '#3f9143');
      }
    }
    b(13, 29, 22, 12, '#e8d3a2');
    b(28, 29, 7, 12, '#c9ae78');
    for (let i = 0; i < 7; i++) b(17 - i, 22 + i, 14 + i * 2, 1, i % 2 ? '#7a2438' : '#9a3150');
    b(21, 33, 6, 8, '#4a2a1c');
    b(23, 23, 2, 5, '#ffffff');
    b(22, 27, 4, 1, '#f5c945');
  },
  tower(b) {
    b(12, 36, 24, 6, '#8d84a8');
    b(17, 14, 14, 24, '#c4b9e0');
    b(26, 14, 5, 24, '#9a8dc0');
    b(15, 13, 18, 3, '#7d6cae');
    b(15, 25, 18, 2, '#7d6cae');
    peak(b, 24, 0, 13, 10, '#9b6bff', '#6e45c4');
    b(22, 18, 4, 5, '#ffe58a');
    b(22, 29, 4, 4, '#ffe58a');
    b(21, 36, 6, 6, '#4a3568');
  },
  mountain(b) {
    peak(b, 12, 17, 25, 13, '#8f9db4', '#6b7994', 8);
    peak(b, 38, 15, 27, 11, '#8f9db4', '#6b7994', 8);
    peak(b, 25, 2, 40, 19, '#a3b0c6', '#75839e', 14);
    b(22, 35, 6, 7, '#3b3350');
    b(23, 36, 4, 6, '#ff9a4a');
  },
  citadel(b) {
    b(8, 20, 32, 22, '#a8b4c6');
    b(29, 20, 11, 22, '#8592a8');
    for (const x of [4, 35]) {
      b(x, 12, 9, 30, '#bac5d6');
      b(x + 6, 12, 3, 30, '#8f9cb2');
      for (const i of [0, 4, 7]) b(x + i, 9, 2, 3, '#bac5d6');
    }
    for (let i = 0; i < 5; i++) b(14 + i * 4, 17, 2, 3, '#a8b4c6');
    b(19, 5, 10, 16, '#99a6bc');
    b(25, 5, 4, 16, '#76849c');
    b(19, 3, 10, 2, '#e07a4c');
    b(20, 31, 8, 11, '#3b3350');
    b(21, 33, 6, 9, '#5d6b84');
    b(21, 23, 6, 6, '#e9a93c');
    b(23, 25, 2, 2, '#3b3350');
    for (const x of [7, 38]) b(x, 20, 3, 4, '#73d0ff');
  },
  lighthouse(b) {
    b(10, 38, 28, 4, '#8b8f9c');
    b(14, 36, 20, 3, '#a6abb8');
    for (let i = 0; i < 26; i++) {
      const half = 5 + Math.floor(i / 9);
      const red = Math.floor(i / 5) % 2 === 1;
      b(24 - half, 11 + i, half * 2, 1, red ? '#dd4f4a' : '#fbfaf4');
      b(24 + half - 3, 11 + i, 3, 1, red ? '#b13a3b' : '#cfd3da');
    }
    b(17, 10, 14, 2, '#3b3350');
    b(20, 4, 8, 6, '#ffe58a');
    peak(b, 24, 0, 4, 6, '#dd4f4a', '#b13a3b');
    b(22, 32, 4, 5, '#5a3a2c');
  },
  crater(b) {
    peak(b, 24, 4, 38, 23, '#8d5148', '#64363a');
    b(17, 10, 14, 3, '#ffcf5a');
    b(16, 13, 16, 2, '#ff8a3c');
    for (const [x, y, h] of [[20, 14, 13], [25, 14, 20], [29, 14, 10]]) {
      b(x, y, 2, h, '#ff6a32');
      b(x, y, 1, h - 3, '#ffcf5a');
    }
    b(10, 36, 4, 2, '#ff6a32');
  },
  ruins(b) {
    b(4, 38, 40, 4, '#d2ab5c');
    b(7, 34, 34, 4, '#ecca7a');
    for (const x of [9, 17, 28, 36]) {
      b(x, 18, 4, 16, '#fbe6a8');
      b(x + 3, 18, 1, 16, '#cfa858');
      b(x - 1, 17, 6, 2, '#e4c06c');
    }
    b(6, 13, 36, 4, '#ecca7a');
    peak(b, 24, 4, 9, 17, '#fbe6a8', '#dcb864');
    b(22, 8, 4, 4, '#ff9a4a');
    b(21, 24, 6, 10, '#7a5a34');
  },
  sanctuary(b) {
    for (let i = -11; i <= 11; i++) {
      const w = Math.round(Math.sqrt(121 - i * i));
      b(24 - w, 12 + i, w * 2, 1, '#d9a8ff');
    }
    for (let i = -9; i <= 9; i++) {
      const w = Math.round(Math.sqrt(81 - i * i));
      b(24 - w, 12 + i, w * 2, 1, '#2a1d44');
    }
    b(5, 38, 38, 4, '#5a4c80');
    b(10, 26, 28, 12, '#75659e');
    b(30, 26, 8, 12, '#54467a');
    b(8, 23, 32, 3, '#8d7cba');
    for (const x of [6, 39]) {
      b(x, 18, 4, 20, '#8d7cba');
      peak(b, x + 2, 12, 6, 3, '#c77dff', '#8f52c8');
    }
    b(21, 29, 6, 9, '#c77dff');
    b(23, 29, 2, 9, '#f0d8ff');
  },
  stadium(b) {
    const oval = (cy: number, rx: number, ry: number, color: string): void => {
      for (let i = -ry; i <= ry; i++) {
        const w = Math.round(rx * Math.sqrt(1 - (i / (ry + 0.5)) ** 2));
        b(24 - w, cy + i, w * 2, 1, color);
      }
    };
    oval(32, 22, 10, '#c98f3a');
    b(2, 24, 44, 8, '#f2d08a');
    for (let x = 5; x < 43; x += 6) b(x, 28, 3, 6, '#7a4f2a');
    oval(23, 22, 9, '#fff0c4');
    oval(24, 17, 6, '#d8523f');
    oval(25, 12, 4, '#e8c98c');
    b(23, 21, 2, 8, '#fff6e2');
    for (const [x, c] of [[6, '#3f8fc4'], [24, '#d8523f'], [41, '#3fa565']] as const) {
      b(x, 4, 1, 14, '#5a3a2c');
      b(x + 1, 4, 6, 4, c);
    }
  },
};

function landmarkSprite(kind: LandmarkKind): HTMLCanvasElement {
  return outlined(50, 46, (b) => LANDMARKS[kind]((x, y, w, h, c) => b(x + 1, y + 1, w, h, c)));
}

type Decor = 'arvore' | 'pinheiro' | 'pinheiro-neve' | 'morro' | 'morro-neve' | 'morro-cinza' | 'morro-brasa' | 'palmeira' | 'cacto' | 'seca' | 'casa';

function decorSprite(kind: Decor): HTMLCanvasElement {
  const pine = (light: string, dark: string, tip?: string): HTMLCanvasElement =>
    outlined(11, 14, (b) => {
      b(5, 10, 2, 3, '#5a3a2c');
      for (const [y, half] of [[1, 2], [4, 3], [7, 4]]) peak(b, 5, y, 4, half, light, dark, tip ? 2 : 0);
    });
  switch (kind) {
    case 'arvore':
      return outlined(11, 12, (b) => {
        b(5, 8, 2, 3, '#6b4027');
        b(3, 1, 5, 8, '#3f9143');
        b(1, 3, 9, 4, '#3f9143');
        b(3, 2, 4, 3, '#6dbb55');
        b(6, 6, 3, 2, '#2f7a3c');
      });
    case 'pinheiro':
      return pine('#3a8a4a', '#24603a');
    case 'pinheiro-neve':
      return pine('#4f8d78', '#35695e', 'neve');
    case 'morro':
      return outlined(20, 14, (b) => peak(b, 10, 1, 12, 8, '#8fae6a', '#66884f'));
    case 'morro-neve':
      return outlined(24, 18, (b) => peak(b, 12, 1, 16, 10, '#93a2ba', '#6d7c98', 6));
    case 'morro-cinza':
      return outlined(20, 14, (b) => peak(b, 10, 1, 12, 8, '#a4aaa6', '#757d7e'));
    case 'morro-brasa':
      return outlined(20, 14, (b) => peak(b, 10, 1, 12, 8, '#85493f', '#57302f', 2, ['#ffb04a', '#ff6a32']));
    case 'palmeira':
      return outlined(13, 14, (b) => {
        b(6, 5, 2, 8, '#a8743c');
        b(2, 2, 9, 2, '#4fae52');
        b(1, 4, 3, 2, '#3f9143');
        b(9, 4, 3, 2, '#3f9143');
        b(5, 1, 3, 3, '#6dcb5c');
      });
    case 'cacto':
      return outlined(9, 11, (b) => {
        b(3, 1, 3, 9, '#4f9a55');
        b(1, 3, 1, 3, '#4f9a55');
        b(1, 5, 2, 1, '#4f9a55');
        b(7, 2, 1, 3, '#4f9a55');
        b(6, 4, 2, 1, '#4f9a55');
      });
    case 'seca':
      return outlined(9, 12, (b) => {
        b(4, 3, 1, 8, '#4a3b5e');
        b(2, 2, 1, 3, '#4a3b5e');
        b(2, 5, 2, 1, '#4a3b5e');
        b(6, 1, 1, 4, '#4a3b5e');
        b(5, 5, 1, 1, '#4a3b5e');
      });
    case 'casa':
      return outlined(11, 10, (b) => {
        b(2, 5, 7, 4, '#f0dfb8');
        for (let i = 0; i < 4; i++) b(4 - i, 1 + i, 3 + i * 2, 1, '#c8493a');
        b(5, 6, 2, 3, '#6b4027');
      });
  }
}

/** O que nasce em cada chão, do mais comum ao mais raro */
const DECOR: Record<LandmarkKind, readonly Decor[]> = {
  village: ['arvore', 'arvore', 'arvore', 'casa'],
  forest: ['pinheiro', 'arvore', 'pinheiro'],
  tower: ['arvore', 'pinheiro', 'morro'],
  mountain: ['morro-neve', 'pinheiro-neve', 'pinheiro-neve'],
  citadel: ['morro-cinza', 'pinheiro', 'casa'],
  lighthouse: ['palmeira', 'arvore', 'casa'],
  crater: ['morro-brasa', 'seca'],
  ruins: ['cacto', 'cacto', 'palmeira'],
  sanctuary: ['seca', 'pinheiro', 'seca'],
  stadium: ['arvore'],
};

export function paintRegion(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = REGION_W;
  canvas.height = REGION_H;
  const ctx = canvas.getContext('2d')!;
  const px = (x: number, y: number, color: string, w = 1, h = 1): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const at = (x: number, y: number): number => y * REGION_W + x;

  const land = new Uint8Array(REGION_W * REGION_H);
  for (let y = 0; y < REGION_H; y++) for (let x = 0; x < REGION_W; x++) land[at(x, y)] = isLand(x, y) ? 1 : 0;
  const landAt = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < REGION_W && y < REGION_H && land[at(x, y)] === 1;

  // Distância até a costa, dos dois lados dela
  const coast = new Uint8Array(land.length).fill(255);
  let front: Point[] = [];
  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => landAt(x + a, y + b) !== landAt(x, y))) continue;
      coast[at(x, y)] = 0;
      front.push([x, y]);
    }
  }
  for (let d = 1; d < 20; d++) {
    const next: Point[] = [];
    for (const [x, y] of front) {
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [nx, ny] = [x + a, y + b];
        if (nx < 0 || ny < 0 || nx >= REGION_W || ny >= REGION_H || coast[at(nx, ny)] !== 255) continue;
        coast[at(nx, ny)] = d;
        next.push([nx, ny]);
      }
    }
    front = next;
  }

  const towns = WORLD_NODES.map((node) => ({ kind: node.landmark, at: nodePoint(node.id) }));
  const kindAt = (x: number, y: number): LandmarkKind => {
    const [wx, wy] = [x + (noise(x / 15, y / 15) - 0.5) * 34, y + (noise(x / 15 + 40, y / 15) - 0.5) * 34];
    // O tabuleiro de pontos mistura os biomas na divisa
    const mix = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 7;
    const far = towns.map((t) => ({ kind: t.kind, d: Math.hypot(wx - t.at[0], (wy - t.at[1]) * 1.15) })).sort((a, b) => a.d - b.d);
    // A Ilha não empresta o chão ao continente
    const [first, second] = far.filter((f) => f.kind !== 'stadium' || f.d < 48);
    return second.d - first.d < mix ? second.kind : first.kind;
  };

  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      const d = coast[at(x, y)];
      const dither = BAYER[(y % 4) * 4 + (x % 4)] / 16;
      if (!landAt(x, y)) {
        // Barranco sob a costa que olha para o sul
        const drop = landAt(x, y - 1) ? 1 : landAt(x, y - 2) ? 2 : landAt(x, y - 3) ? 3 : 0;
        if (drop) px(x, y, drop === 3 ? '#8a6040' : '#b98a58');
        else if (landAt(x, y - 4)) px(x, y, '#e8f8fb');
        else if (d < 1) px(x, y, '#e8f8fb');
        else px(x, y, d + dither * 3 < 6 ? '#6cc6dc' : d + dither * 5 < 14 ? '#429cc6' : DEEP);
        continue;
      }
      const kind = kindAt(x, y);
      if (d + noise(x / 6, y / 6) * 3 < 3.4 && kind !== 'mountain') {
        px(x, y, d < 1 ? '#f8e7b4' : '#ecd394');
        continue;
      }
      const tone = noise(x / 11, y / 11) * 0.75 + noise(x / 4, y / 4) * 0.25 + (dither - 0.5) * 0.22;
      px(x, y, GROUND[kind][tone > 0.6 ? 0 : tone > 0.36 ? 1 : 2]);
    }
  }
  // Ondinhas
  for (let i = 0; i < 260; i++) {
    const [x, y] = [Math.floor(dice(i, 1) * REGION_W), Math.floor(dice(i, 2) * REGION_H)];
    if (landAt(x, y) || coast[at(x, y)] < 9) continue;
    px(x, y, '#4a90be', 4);
    px(x + 1, y - 1, '#4a90be', 2);
  }

  // Estradas: beirada escura e miolo claro; sobre a água, viram ponte
  const road = new Uint8Array(land.length);
  for (const pass of [0, 1]) {
    for (const route of REGION_ROUTES) {
      for (let i = 0; i <= 260; i++) {
        const [x, y] = routePoint(route, i / 260).map(Math.round) as [number, number];
        if (landAt(x, y)) {
          if (pass === 0) px(x - 2, y - 2, '#8a6438', 5, 5);
          else px(x - 1, y - 1, '#e6c78c', 3, 3);
        } else if (pass === 0) px(x - 4, y - 1, '#5a3a2c', 9, 4);
        else px(x - 3, y, y % 3 ? '#c98f52' : '#8a5a34', 7, 1);
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (landAt(x + dx, y + dy)) road[at(x + dx, y + dy)] = 1;
      }
    }
  }

  // Mata e morros, de trás para a frente, com os marcos no meio
  const sprites = new Map<Decor, HTMLCanvasElement>();
  const things: { y: number; draw(): void }[] = [];
  for (let gy = 4; gy < REGION_H; gy += 6) {
    for (let gx = 4; gx < REGION_W; gx += 8) {
      const [x, y] = [gx + Math.floor(dice(gx, gy) * 6), gy + Math.floor(dice(gy, gx) * 4)];
      if (!landAt(x, y) || coast[at(x, y)] < 6 || road[at(x, y)] || road[at(x, Math.max(0, y - 5))]) continue;
      if (towns.some((t) => Math.abs(x - t.at[0]) < 31 && y > t.at[1] - 32 && y < t.at[1] + 17)) continue;
      const kind = kindAt(x, y);
      const dense = { forest: 0.22, mountain: 0.36, tower: 0.45, village: 0.5, lighthouse: 0.52, citadel: 0.5, crater: 0.45, ruins: 0.62, sanctuary: 0.42, stadium: 0.9 }[kind];
      if (noise(x / 17 + 5, y / 17) * 0.8 + dice(x, y) * 0.2 < dense) continue;
      const list = DECOR[kind];
      const what = list[Math.floor(dice(x + 3, y + 8) * list.length)];
      let sprite = sprites.get(what);
      if (!sprite) sprites.set(what, (sprite = decorSprite(what)));
      const s = sprite;
      things.push({
        y,
        draw: () => {
          px(x - Math.floor(s.width / 3), y - 1, 'rgba(30, 24, 50, 0.24)', Math.floor(s.width * 0.75), 2);
          ctx.drawImage(s, x - Math.floor(s.width / 2), y - s.height + 1);
        },
      });
    }
  }
  for (const t of towns) {
    const s = landmarkSprite(t.kind);
    const [x, y] = t.at;
    things.push({
      y: y + 10,
      draw: () => {
        px(x - 21, y + 7, 'rgba(30, 24, 50, 0.28)', 43, 4);
        ctx.drawImage(s, x - 25, y - 35);
      },
    });
  }
  for (const t of things.sort((a, b) => a.y - b.y)) t.draw();
  return canvas;
}

/** Rosa dos ventos no mar, desenhada por cima */
export function drawCompass(ctx: CanvasRenderingContext2D, cx: number, cy: number, px: number): void {
  const b = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(cx + x * px, cy + y * px, w * px, h * px);
  };
  for (const [size, light, dark] of [[8, '#e9a93c', '#b8752a'], [14, '#fff6e2', '#9a3150']] as const) {
    const diagonal = size === 8;
    for (let i = 0; i < size; i++) {
      const half = diagonal ? 1 : Math.max(1, Math.round((3 * (size - i)) / size));
      if (diagonal) {
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b(sx * i - 1, sy * i - 1, 2, 2, sx > 0 ? light : dark);
      } else {
        for (const s of [-1, 1]) {
          b(-half, s * i, half, 1, light);
          b(0, s * i, half, 1, dark);
          b(s * i, -half, 1, half, light);
          b(s * i, 0, 1, half, dark);
        }
      }
    }
  }
}
