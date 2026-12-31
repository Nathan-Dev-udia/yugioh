/**
 * Fundo do duelo: o lugar do mapa onde ele acontece, desenhado atrás do tabuleiro.
 */
import { composeSheet, drawFrame } from '../character/characterSprite.ts';
import type { Appearance } from '../character/appearance.ts';
import { CHAR_TO_TILE } from '../world/overworldEngine.ts';
import { getBiomeTiles, TILE_SIZE } from '../world/pixelTiles.ts';
import { getTownMap, type TownMapDef } from '../world/townMaps.ts';
import { buildTownScene, type TownScene } from '../world/townScene.ts';

/** Quadros por segundo: água e luzes mexem devagar, e o tabuleiro fica com o resto da máquina */
const FPS = 6;

/** Chão do mapa: cenário LPC quando existe, tiles procedurais nas demais cidades. */
export function drawGround(ctx: CanvasRenderingContext2D, town: TownMapDef, scene: TownScene | null, time: number): void {
  const cols = town.grid[0].length;
  if (scene) {
    const tide = [0, 1, 2, 1][Math.floor(time * 1.6) % 4];
    ctx.drawImage(scene.ground[tide], 0, 0, cols * TILE_SIZE, town.grid.length * TILE_SIZE);
    return;
  }
  const tiles = getBiomeTiles(town.biome);
  town.grid.forEach((row, y) => {
    for (let x = 0; x < cols; x++) ctx.drawImage(tiles[CHAR_TO_TILE[row[x]] ?? 'grass'], x * TILE_SIZE, y * TILE_SIZE);
  });
}

/** Monta o fundo do lugar; resolve com ele já desenhado. */
export async function startDuelBackdrop(nodeId: string, npcId?: string): Promise<void> {
  const town = getTownMap(nodeId);
  const spot = [...town.npcs, ...(town.townsfolk ?? [])].find((n) => n.id === npcId) ?? town.spawn;
  const scene = town.scene ? await buildTownScene(town) : null;
  const canvas = document.createElement('canvas');
  canvas.className = 'duel-backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  document.body.classList.add('has-backdrop');

  const ctx = canvas.getContext('2d')!;
  const worldW = town.grid[0].length * TILE_SIZE;
  const worldH = town.grid.length * TILE_SIZE;
  const objects = [...(scene?.objects ?? [])].sort((a, b) => a.y - b.y);

  const draw = (now: number): void => {
    const [w, h] = [window.innerWidth, window.innerHeight];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const time = now / 1000;
    // Escala par, como no mapa, e grande o bastante para não sobrar borda
    const scale = 2 * Math.ceil(Math.max(w / worldW, h / worldH, 3) / 2);
    const snap = (v: number): number => Math.round(v * scale) / scale;
    const camX = snap(Math.max(0, Math.min(worldW - w / scale, (spot.x + 0.5) * TILE_SIZE - w / scale / 2)));
    const camY = snap(Math.max(0, Math.min(worldH - h / scale, (spot.y + 0.5) * TILE_SIZE - h / scale / 2)));
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);
    drawGround(ctx, town, scene, time);
    for (const o of objects) o.draw(ctx, time);
    ctx.restore();
  };

  draw(performance.now());
  window.addEventListener('resize', () => draw(performance.now()));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.setInterval(() => {
    if (!document.hidden && !document.querySelector('.duel-end')) draw(performance.now());
  }, 1000 / FPS);
}

/** Rosto do boneco, num quadrado de `size` pixels: 22 no placar, 24 nas conversas. */
export async function drawFace(appearance: Appearance, size = 22, duelDisk = true): Promise<string> {
  const sheet = await composeSheet(appearance, duelDisk);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  drawFrame(canvas.getContext('2d')!, sheet, 'down', null, size / 2 - 32, size > 22 ? -11 : -13, 64);
  return canvas.toDataURL();
}
