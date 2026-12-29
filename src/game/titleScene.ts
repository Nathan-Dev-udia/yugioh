/**
 * Fundo do menu: a Vila Porto de verdade, com a câmera passeando devagar.
 */
import { composeSheet, drawFrame } from '../character/characterSprite.ts';
import { getNpcById } from '../duel/npcs.ts';
import { NPC_APPEARANCES } from '../world/npcAppearances.ts';
import type { Facing } from '../world/pixelSprites.ts';
import { getTownMap } from '../world/townMaps.ts';
import { buildTownScene } from '../world/townScene.ts';

const TILE = 16;
/** Volta da câmera, em segundos */
const LOOP = 90;

export async function startTitleScene(canvas: HTMLCanvasElement): Promise<void> {
  const town = getTownMap('porto-inicial');
  const people: { id: string; x: number; y: number; facing: Facing }[] = [...town.npcs, ...(town.townsfolk ?? [])].filter(
    (p) => NPC_APPEARANCES[p.id],
  );
  const [scene, ...sheets] = await Promise.all([
    buildTownScene(town),
    ...people.map((p) => composeSheet(NPC_APPEARANCES[p.id], getNpcById(p.id) !== undefined)),
  ]);
  const cast = people.map((p, i) => ({
    y: p.y,
    draw: (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = 'rgba(15, 25, 35, 0.28)';
      ctx.fillRect(p.x * TILE + 3, p.y * TILE + 13, 10, 2);
      drawFrame(ctx, sheets[i], p.facing, null, p.x * TILE - 8, p.y * TILE - 17, 32);
    },
  }));
  const objects = [...scene.objects, ...cast].sort((a, b) => a.y - b.y);
  const ctx = canvas.getContext('2d')!;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const worldW = town.grid[0].length * TILE;
  const worldH = town.grid.length * TILE;

  const draw = (now: number): void => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const time = now / 1000;
    // Escala par e grande o bastante para nunca sobrar borda
    const scale = 2 * Math.ceil(Math.max(w / worldW, h / worldH, 3) / 2);
    const angle = still ? 0.9 : (time / LOOP) * Math.PI * 2 + 0.9;
    const snap = (v: number): number => Math.round(v * scale) / scale;
    const camX = snap((worldW - w / scale) * (0.5 + 0.5 * Math.sin(angle)));
    const camY = snap((worldH - h / scale) * (0.42 + 0.42 * Math.cos(angle * 2)));
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);
    ctx.drawImage(scene.ground[[0, 1, 2, 1][Math.floor(time * 1.6) % 4]], 0, 0, worldW, worldH);
    for (const o of objects) o.draw(ctx, time);
    ctx.restore();
    window.requestAnimationFrame(draw);
  };
  draw(performance.now());
}
