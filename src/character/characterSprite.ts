/**
 * Monta as folhas de caminhada (9 quadros × 4 direções, 64×64) a partir das peças LPC.
 */
import type { Facing } from '../world/pixelSprites.ts';
import { getLayers, pieceFileName, type Appearance } from './appearance.ts';
import { drawDiskOnSheet } from './duelDisk.ts';
import { retouchPiece } from './spriteRetouch.ts';

export const FRAME = 64;
export const WALK_FRAMES = 8;
const COLS = 9;
const ROWS: Record<Facing, number> = { up: 0, left: 1, down: 2, right: 3 };

const images = new Map<string, Promise<HTMLImageElement>>();
const tinted = new Map<string, Promise<HTMLCanvasElement>>();
let skinRamp: Promise<Set<number>> | null = null;

function loadPiece(path: string): Promise<HTMLImageElement> {
  let promise = images.get(path);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(path);
        reject(new Error(`Peça de personagem não encontrada: ${path}. Rode "npm run sync:lpc".`));
      };
      img.src = `/assets/lpc/${pieceFileName(path)}`;
    });
    images.set(path, promise);
  }
  return promise;
}

function toCanvas(img: HTMLImageElement): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = COLS * FRAME;
  canvas.height = 4 * FRAME;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return [canvas, ctx];
}

const packRgb = (d: Uint8ClampedArray, i: number): number => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];

/** Cores da pele no corpo base: na cabeça, só elas mudam, preservando os olhos. */
function getSkinRamp(): Promise<Set<number>> {
  skinRamp ??= loadPiece('body/bodies/male').then((img) => {
    const [canvas, ctx] = toCanvas(img);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const ramp = new Set<number>();
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0) ramp.add(packRgb(data, i));
    return ramp;
  });
  return skinRamp;
}

async function tintPiece(path: string, tint: string | null, isSkin: boolean): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = toCanvas(await loadPiece(path));
  if (!tint) return canvas;
  const ramp = isSkin ? await getSkinRamp() : null;
  const target = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16));
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  let brightest = 1;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0) brightest = Math.max(brightest, data[i] + data[i + 1] + data[i + 2]);
  }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0 || (ramp && !ramp.has(packRgb(data, i)))) continue;
    const light = ((data[i] + data[i + 1] + data[i + 2]) / brightest) * (isSkin ? 1.05 : 1.12);
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, target[c] * light);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** `duelDisk`: com o Disco de Duelo no braço esquerdo */
export async function composeSheet(appearance: Appearance, duelDisk = false): Promise<HTMLCanvasElement> {
  const layers = await Promise.all(
    getLayers(appearance).map(({ path, tint, isSkin }) => {
      const key = `${path}|${tint}`;
      let promise = tinted.get(key);
      if (!promise) {
        promise = tintPiece(path, tint, isSkin).then((canvas) => {
          retouchPiece(canvas.getContext('2d')!, path);
          return canvas;
        });
        promise.catch(() => tinted.delete(key));
        tinted.set(key, promise);
      }
      return promise;
    }),
  );
  const sheet = document.createElement('canvas');
  sheet.width = COLS * FRAME;
  sheet.height = 4 * FRAME;
  const ctx = sheet.getContext('2d')!;
  if (duelDisk) drawDiskOnSheet(ctx, 'atras');
  for (const layer of layers) ctx.drawImage(layer, 0, 0);
  if (duelDisk) drawDiskOnSheet(ctx, 'frente');
  return sheet;
}

/** `walkFrame`: 0 a 7 andando; `null` parado. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLCanvasElement,
  facing: Facing,
  walkFrame: number | null,
  x: number,
  y: number,
  size: number,
): void {
  const col = walkFrame === null ? 0 : 1 + (walkFrame % WALK_FRAMES);
  ctx.drawImage(sheet, col * FRAME, ROWS[facing] * FRAME, FRAME, FRAME, x, y, size, size);
}
