/**
 * Interiores: chão, paredes e o que é desenhado por código (pacotes, cartas, caixa registradora).
 * Medidas em pixels de arte (32 por tile). Os móveis em si vêm das folhas LPC, em `townScene.ts`.
 */
import { PACKS } from '../cards/packs.ts';
import type { SceneSheet } from './sceneAssets.ts';

const ART = 32;
const INK = '#1c1216';
const PACK_COLORS = PACKS.map((p) => p.accentColor);

type Ctx = CanvasRenderingContext2D;
type Sheets = Record<SceneSheet, HTMLImageElement>;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Envelope fechado, 7 × 11 */
function drawPack(ctx: Ctx, x: number, y: number, color: string): void {
  rect(ctx, x, y, 7, 11, INK);
  rect(ctx, x + 1, y, 5, 10, color);
  rect(ctx, x + 1, y + 1, 5, 1, 'rgba(255, 255, 255, 0.6)');
  rect(ctx, x + 1, y + 8, 5, 2, 'rgba(28, 18, 22, 0.35)');
  rect(ctx, x + 2, y + 4, 3, 3, '#fff6e2');
  rect(ctx, x + 3, y + 5, 1, 1, INK);
}

/** Carta de frente, 9 × 13 */
function drawCard(ctx: Ctx, x: number, y: number, frame: string, art: string): void {
  rect(ctx, x, y, 9, 13, INK);
  rect(ctx, x + 1, y + 1, 7, 11, frame);
  rect(ctx, x + 2, y + 3, 5, 4, art);
  rect(ctx, x + 2, y + 8, 5, 3, '#fff6e2');
}

/** Verso, deitada na mesa, 5 × 6 */
function drawCardBack(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x, y, 5, 6, '#4a2a1c');
  rect(ctx, x + 1, y + 1, 3, 4, '#a8642f');
}

/** Pacotes ou cartas em cada prateleira; junta os vãos do armário de dois em dois. */
export function fillShelves(ctx: Ctx, x: number, y: number, shelves: number, content: 'pacotes' | 'cartas', seed: number): void {
  for (let s = 0; s < shelves; s++) {
    const top = y + s * 16;
    rect(ctx, x + 3, top, 26, 13, '#241519');
    if (content === 'pacotes') {
      // Cada prateleira é de um pacote só, com um vão de vez em quando
      const color = PACK_COLORS[(s + seed) % PACK_COLORS.length];
      for (let i = 0; i < 3; i++) if ((s * 5 + i * 3 + seed * 7) % 8 !== 1) drawPack(ctx, x + 4 + i * 8, top + 2, color);
    } else {
      const looks = [['#d99a4e', '#4f8fe6'], ['#3fa88a', '#f5c945'], ['#c2568f', '#8c58cf'], ['#e6c75c', '#c4472f']];
      for (let i = 0; i < 2; i++) {
        const [frame, art] = looks[(s * 2 + i + seed) % looks.length];
        drawCard(ctx, x + 5 + i * 13, top, frame, art);
      }
    }
  }
}

/** Caixa registradora, um baralho e um mostruário de pacotes sobre o balcão. */
export function drawCounterTop(ctx: Ctx, x: number, y: number): void {
  // Mostruário inclinado
  rect(ctx, x + 12, y + 4, 38, 10, INK);
  rect(ctx, x + 13, y + 5, 36, 8, '#e9a93c');
  PACK_COLORS.forEach((color, i) => drawPack(ctx, x + 15 + i * 8, y - 1, color));
  rect(ctx, x + 13, y + 9, 36, 4, '#c9832a');
  // Baralho
  rect(ctx, x + 112, y + 5, 9, 9, INK);
  rect(ctx, x + 113, y + 5, 7, 6, '#a8642f');
  rect(ctx, x + 115, y + 6, 3, 4, '#4a2a1c');
  rect(ctx, x + 113, y + 11, 7, 2, '#fff6e2');
  // Caixa registradora
  const [cx, cy] = [x + 140, y - 6];
  rect(ctx, cx, cy + 5, 26, 16, INK);
  rect(ctx, cx + 1, cy + 6, 24, 9, '#9a3150');
  rect(ctx, cx + 1, cy + 6, 24, 1, '#c9587a');
  rect(ctx, cx + 1, cy + 16, 24, 4, '#6e2239');
  rect(ctx, cx + 10, cy + 17, 6, 1, '#e9a93c');
  for (let i = 0; i < 8; i++) rect(ctx, cx + 4 + (i % 4) * 3, cy + 9 + Math.floor(i / 4) * 3, 2, 2, '#fff6e2');
  rect(ctx, cx + 4, cy - 1, 18, 7, INK);
  rect(ctx, cx + 5, cy, 16, 5, '#b9e6c0');
  rect(ctx, cx + 13, cy + 2, 6, 1, '#2c5b40');
}

/** Cafeteira, xícaras e um bolo na redoma sobre o balcão do café. */
export function drawCafeTop(ctx: Ctx, sheets: Sheets, x: number, y: number): void {
  ctx.drawImage(sheets.cafeteira, 0, 0, ART, ART, x + 134, y - 16, ART, ART);
  for (const dx of [104, 118]) ctx.drawImage(sheets.cafeteira, 64, 0, ART, ART, x + dx, y - 8, ART, ART);
  // Bolo de fubá, com uma fatia a menos
  rect(ctx, x + 14, y + 10, 36, 4, INK);
  rect(ctx, x + 15, y + 10, 34, 3, '#fff6e2');
  rect(ctx, x + 19, y + 1, 26, 10, INK);
  rect(ctx, x + 20, y + 2, 17, 8, '#e9b84a');
  rect(ctx, x + 20, y + 2, 17, 2, '#c9832a');
  rect(ctx, x + 37, y + 5, 7, 5, '#f7dc8a');
  rect(ctx, x + 23, y + 6, 1, 1, '#c9832a');
  rect(ctx, x + 30, y + 7, 1, 1, '#c9832a');
}

/** Xícara fumegando sobre uma tábua: o letreiro do café, 64 × 30 */
export function drawCafeBoard(ctx: Ctx, time: number): void {
  rect(ctx, 0, 0, 64, 30, '#2b1722');
  rect(ctx, 2, 2, 60, 26, '#e9a93c');
  rect(ctx, 4, 4, 56, 22, '#1f5a5e');
  rect(ctx, 4, 4, 56, 2, '#2f8578');
  // Xícara, asa e pires
  rect(ctx, 23, 13, 16, 9, '#fff6e2');
  rect(ctx, 25, 13, 12, 2, '#5a2f24');
  rect(ctx, 39, 14, 4, 2, '#fff6e2');
  rect(ctx, 41, 16, 2, 3, '#fff6e2');
  rect(ctx, 39, 19, 4, 2, '#fff6e2');
  rect(ctx, 20, 23, 22, 2, '#fff6e2');
  // Vapor
  const sway = Math.floor(time * 2) % 2;
  for (const dx of [27, 33]) {
    rect(ctx, dx + sway, 6, 2, 3, '#fff6e2');
    rect(ctx, dx + 1 - sway, 9, 2, 2, '#fff6e2');
  }
  // Ondinhas dos lados: é o Maresia
  for (const [dx, dy] of [[8, 14], [48, 14], [8, 19], [48, 19]]) {
    rect(ctx, dx, dy + 1, 2, 1, '#8fd0c4');
    rect(ctx, dx + 2, dy, 3, 1, '#8fd0c4');
    rect(ctx, dx + 5, dy + 1, 2, 1, '#8fd0c4');
  }
}

/** Foto da final do torneio da vila: a campeã com o troféu e o rapaz de avental, 40 × 32 */
export function drawFinalPhoto(ctx: Ctx): void {
  rect(ctx, 0, 0, 40, 32, INK);
  rect(ctx, 1, 1, 38, 30, '#c9832a');
  rect(ctx, 3, 3, 34, 26, '#e8d3a4');
  rect(ctx, 3, 21, 34, 8, '#b8966a');
  // Mesa entre os dois
  rect(ctx, 14, 19, 12, 3, '#6b4a34');
  rect(ctx, 15, 22, 2, 5, '#6b4a34');
  rect(ctx, 23, 22, 2, 5, '#6b4a34');
  // Ela, com o troféu no alto
  rect(ctx, 7, 11, 6, 6, '#d9ab84');
  rect(ctx, 6, 9, 8, 3, '#5a3a2c');
  rect(ctx, 6, 12, 1, 4, '#5a3a2c');
  rect(ctx, 6, 17, 8, 9, '#7d5a78');
  rect(ctx, 13, 9, 2, 9, '#d9ab84');
  rect(ctx, 12, 5, 5, 4, '#f0c060');
  // Ele, de avental
  rect(ctx, 27, 11, 6, 6, '#b98a62');
  rect(ctx, 26, 9, 8, 3, '#3a2a24');
  rect(ctx, 26, 17, 8, 9, '#5a6b7a');
  rect(ctx, 28, 18, 4, 8, '#fff6e2');
}

/** Mapa da vila feito à mão, numa moldura de 44 × 34 */
export function drawWallMap(ctx: Ctx): void {
  rect(ctx, 0, 0, 44, 34, INK);
  rect(ctx, 1, 1, 42, 32, '#8d6038');
  rect(ctx, 3, 3, 38, 28, '#f0dcae');
  rect(ctx, 3, 21, 38, 10, '#9cc3c4');
  rect(ctx, 3, 20, 14, 2, '#d9b878');
  rect(ctx, 17, 21, 24, 2, '#d9b878');
  // Casas, caminho e píer
  for (const [dx, dy, color] of [[8, 7, '#a8432f'], [26, 8, '#a8432f'], [7, 14, '#6b5a78'], [24, 16, '#2f7a78'], [31, 16, '#4a6aa0']] as const) {
    rect(ctx, dx, dy, 6, 2, color);
    rect(ctx, dx + 1, dy + 2, 4, 2, '#5a3a2c');
  }
  rect(ctx, 18, 4, 2, 17, '#c39562');
  rect(ctx, 18, 21, 2, 6, '#5a3a2c');
  // O que foi apagado no mar
  rect(ctx, 28, 26, 8, 3, '#c6d8c9');
}

/** Duelo parado no meio sobre a mesa de 64 px */
export function drawPlaymat(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x + 5, y, 54, 15, '#1c5a54');
  rect(ctx, x + 6, y + 1, 52, 13, '#2f8578');
  rect(ctx, x + 31, y + 1, 2, 13, '#1c5a54');
  for (const [dx, dy] of [[8, 1], [8, 8], [51, 1], [51, 8]] as const) drawCardBack(ctx, x + dx, y + dy);
  for (const [dx, dy, color] of [[17, 1, '#d99a4e'], [24, 8, '#3fa88a'], [35, 1, '#c2568f'], [42, 8, '#d99a4e']] as const) {
    rect(ctx, x + dx, y + dy, 5, 6, '#fff6e2');
    rect(ctx, x + dx + 1, y + dy + 1, 3, 4, color);
  }
}

/** Tapetinho da porta, 32 × 32 */
export function drawDoormat(ctx: Ctx): void {
  rect(ctx, 2, 12, 28, 17, '#5a3a2c');
  rect(ctx, 3, 13, 26, 15, '#a8784a');
  for (let i = 0; i < 6; i++) rect(ctx, 5, 15 + i * 2, 22, 1, i % 2 ? '#8d6038' : '#c39562');
}

/** Luneta do píer apontada para o mar */
export function drawTelescope(ctx: Ctx): void {
  rect(ctx, 5, 27, 22, 3, 'rgba(12, 30, 56, 0.35)');
  for (let i = 0; i < 8; i++) {
    rect(ctx, 14 - i, 12 + i * 2, 3, 2, '#4a2a1c');
    rect(ctx, 15 + i, 12 + i * 2, 3, 2, '#5f3a26');
  }
  rect(ctx, 15, 12, 2, 16, '#3a2016');
  rect(ctx, 11, -2, 10, 16, INK);
  rect(ctx, 12, -1, 8, 14, '#c9832a');
  rect(ctx, 13, -1, 2, 14, '#f0c060');
  rect(ctx, 10, 10, 12, 6, INK);
  rect(ctx, 11, 11, 10, 4, '#e9a93c');
  rect(ctx, 13, 12, 6, 2, '#8fd0f0');
}

/** Duelo na televisão: dois monstros trocando golpes, em 47 × 26 */
export function drawTvShow(ctx: Ctx, x: number, y: number, time: number): void {
  rect(ctx, x, y, 47, 26, '#2c4f7a');
  rect(ctx, x, y + 16, 47, 10, '#3f7a5c');
  rect(ctx, x + 3, y + 2, 14, 2, '#5fcf7a');
  rect(ctx, x + 30, y + 2, 14 - (Math.floor(time / 2) % 4) * 3, 2, '#e0584f');
  const hit = Math.floor(time * 3) % 6;
  const [a, b] = [hit === 1 ? 6 : 0, hit === 4 ? 6 : 0];
  rect(ctx, x + 8 + a, y + 9, 8, 11, '#8c58cf');
  rect(ctx, x + 10 + a, y + 6, 4, 4, '#c9a3f0');
  rect(ctx, x + 31 - b, y + 9, 8, 11, '#d9e4f2');
  rect(ctx, x + 33 - b, y + 6, 4, 4, '#ffffff');
  if (hit === 1 || hit === 4) rect(ctx, x + 22, y + 10, 4, 6, '#ffe08a');
  rect(ctx, x, y, 47, 1, 'rgba(255, 255, 255, 0.35)');
}

/** Tapete de losangos em qualquer tamanho; `from` é o canto da peça de 3 × 3 tiles na folha */
export function drawRug(ctx: Ctx, sheets: Sheets, from: readonly [number, number], cols: number, rows: number): void {
  const part = (i: number, n: number): number => (i === 0 ? 0 : i === n - 1 ? 2 : 1);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      ctx.drawImage(sheets.tapete, from[0] + part(i, cols) * ART, from[1] + part(j, rows) * ART, ART, ART, i * ART, j * ART, ART, ART);
    }
  }
}

/** Onde cada acabamento começa na folha: coluna do piso, coluna do papel e linha do lambri */
const FINISH = {
  loja: { floor: 32, paper: 672, panel: 0 },
  casa: { floor: 128, paper: 480, panel: 32 },
  vizinha: { floor: 0, paper: 768, panel: 64 },
  cafe: { floor: 0, paper: 0, panel: 0 },
  praia: { floor: 96, paper: 96, panel: 32 },
} as const;

export function buildInteriorGround(
  style: keyof typeof FINISH, grid: string[], sheets: Sheets, hash: (x: number, y: number) => number,
): HTMLCanvasElement {
  const finish = FINISH[style];
  const canvas = document.createElement('canvas');
  canvas.width = grid[0].length * ART;
  canvas.height = grid.length * ART;
  const ctx = canvas.getContext('2d')!;
  const at = (x: number, y: number): string => grid[y]?.[x] ?? ' ';
  const isFloor = (x: number, y: number): boolean => at(x, y) === 'm' || at(x, y) === 'E';

  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const [px, py] = [x * ART, y * ART];
      if (isFloor(x, y)) {
        const line = Math.floor(hash(x, y) * 3);
        ctx.drawImage(sheets.piso, finish.floor, line * ART, ART, ART, px, py, ART, ART);
        if (at(x, y - 1) === 'w') {
          rect(ctx, px, py, ART, 5, 'rgba(28, 18, 22, 0.35)');
          rect(ctx, px, py + 5, ART, 4, 'rgba(28, 18, 22, 0.16)');
        }
      } else if (row[x] === 'w' && at(x, y - 1) !== 'w') {
        // A parede tem três tiles de altura: papel listrado em cima, lambri embaixo
        ctx.drawImage(sheets.papel, finish.paper + (x % 3) * ART, 0, ART, 96, px, py, ART, 96);
        ctx.drawImage(sheets.lambri, (x % 3) * ART, finish.panel, ART, ART, px, py + 64, ART, ART);
      }
    }
  });

  // Moldura de madeira em volta do cômodo
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== ' ') continue;
      const [px, py] = [x * ART, y * ART];
      if (at(x + 1, y) !== ' ') {
        rect(ctx, px + 22, py, 10, ART, '#4a2a2c');
        rect(ctx, px + 22, py, 2, ART, '#7d4632');
        rect(ctx, px + 30, py, 2, ART, INK);
      }
      if (at(x - 1, y) !== ' ') {
        rect(ctx, px, py, 10, ART, '#4a2a2c');
        rect(ctx, px + 8, py, 2, ART, '#7d4632');
        rect(ctx, px, py, 2, ART, INK);
      }
      const above = at(x, y - 1) !== ' ';
      const cornerLeft = at(x + 1, y) === ' ' && at(x + 1, y - 1) !== ' ';
      const cornerRight = at(x - 1, y) === ' ' && at(x - 1, y - 1) !== ' ';
      const corner = !above && (cornerLeft || cornerRight);
      if (above || corner) {
        const left = corner && cornerLeft ? 22 : 0;
        const w = corner ? 10 : ART;
        rect(ctx, px + left, py, w, 10, '#4a2a2c');
        rect(ctx, px + left, py + 8, w, 2, '#7d4632');
        if (above) rect(ctx, px, py, ART, 2, INK);
      }
    }
  });
  return canvas;
}
