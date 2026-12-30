/**
 * Minimapa redondo no canto de `/mapa.html`: o chão de verdade em volta do jogador,
 * quem está por perto, as portas e a direção do objetivo, dentro de um aro de latão.
 */

import type { SaveData } from '../game/progress.ts';
import { AREA_COLS, AREA_ROWS, AREA_ZONES, getObjectiveSpot, locate } from './areaData.ts';
import { drawStar, loadAreaAtlas } from './areaMapCanvas.ts';
import { CHAR_TO_TILE, type MapPerson } from './overworldEngine.ts';
import { getBiomeTiles, TILE_SIZE } from './pixelTiles.ts';
import { OUTDOOR_LIGHT } from './timeData.ts';
import { getTownMap, isExitSealed, isOpenDoor, type TownMapDef } from './townMaps.ts';
import { buildTownScene } from './townScene.ts';

/** Pixels do minimapa por tile */
const TILE = 9;
const RIM = 13;
const INK = '#2b2440';
const MARKS: Record<MapPerson['mark'], string> = { conversa: '#fff6e2', desafio: '#ff6b5e', pedido: '#7be07b' };

/** Chão de um mapa com 16 px por tile */
interface Ground {
  image: HTMLCanvasElement;
  cols: number;
  rows: number;
}

/** Mapas fora dos arredores: interiores e as cidades que ainda usam os tiles antigos. */
async function paintZone(town: TownMapDef): Promise<Ground> {
  const [cols, rows] = [town.grid[0].length, town.grid.length];
  const image = document.createElement('canvas');
  image.width = cols * TILE_SIZE;
  image.height = rows * TILE_SIZE;
  const ctx = image.getContext('2d')!;
  if (town.scene) {
    const scene = await buildTownScene(town);
    ctx.drawImage(scene.ground[0], 0, 0, image.width, image.height);
    for (const o of [...scene.objects].sort((a, b) => a.y - b.y)) o.draw(ctx, 0);
  } else {
    const tiles = getBiomeTiles(town.biome);
    town.grid.forEach((row, y) => [...row].forEach((ch, x) => ctx.drawImage(tiles[CHAR_TO_TILE[ch] ?? 'grass'], x * TILE_SIZE, y * TILE_SIZE)));
  }
  return { image, cols, rows };
}

export interface MinimapView {
  save: SaveData;
  zone: string;
  /** Em tiles do mapa atual */
  x: number;
  y: number;
  time: number;
  people: MapPerson[];
}

export class MinimapCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly size: number;
  private readonly frame: HTMLCanvasElement;
  /** `null` enquanto pinta */
  private readonly grounds = new Map<string, Ground | null>();

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.size = canvas.width;
    this.frame = this.makeFrame();
  }

  private groundOf(zone: string): Ground | null {
    const key = AREA_ZONES[zone] ? 'arredores' : zone;
    const known = this.grounds.get(key);
    if (known !== undefined) return known;
    this.grounds.set(key, null);
    const painted = key === 'arredores' ? loadAreaAtlas().then(({ half }) => ({ image: half, cols: AREA_COLS, rows: AREA_ROWS })) : paintZone(getTownMap(zone));
    painted.then((g) => this.grounds.set(key, g)).catch((err: unknown) => console.warn(err));
    return null;
  }

  public render(view: MinimapView): void {
    const { ctx, size } = this;
    const { save, zone, time } = view;
    const town = getTownMap(zone);
    const interior = town.scene?.interior;
    const at = AREA_ZONES[zone] ?? { x: 0, y: 0 };
    const [px, py] = [at.x + view.x + 0.5, at.y + view.y + 0.5];
    const mid = size / 2;
    const radius = mid - RIM;
    const spot = (x: number, y: number): [number, number] => [Math.round(mid + (at.x + x + 0.5 - px) * TILE), Math.round(mid + (at.y + y + 0.5 - py) * TILE)];
    const dot = ([x, y]: [number, number], half: number, color: string): void => {
      ctx.fillStyle = INK;
      ctx.fillRect(x - half - 1, y - half, half * 2 + 2, half * 2);
      ctx.fillRect(x - half, y - half - 1, half * 2, half * 2 + 2);
      ctx.fillStyle = color;
      ctx.fillRect(x - half, y - half, half * 2, half * 2);
    };

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(mid, mid, radius + 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = interior ? '#17121f' : '#1d4e74';
    ctx.fillRect(0, 0, size, size);
    const ground = this.groundOf(zone);
    if (ground) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(ground.image, Math.round(mid - px * TILE), Math.round(mid - py * TILE), ground.cols * TILE, ground.rows * TILE);
    }
    const tint = interior ? null : OUTDOOR_LIGHT[save.period];
    if (tint) {
      ctx.globalCompositeOperation = 'multiply';
      // Mais claro que a cena: aqui é preciso enxergar
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (interior === 'gruta') {
      // Na gruta só se vê o que a luz do jogador alcança
      ctx.fillStyle = 'rgba(10, 7, 22, 0.94)';
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.arc(mid, mid, TILE * 4.5, 0, Math.PI * 2, true);
      ctx.fill();
    }

    for (const ex of town.exits) {
      if (isOpenDoor(town, ex.x, ex.y) && !isExitSealed(ex, save) && interior !== 'gruta') dot(spot(ex.x, ex.y), 2, '#ffc861');
    }
    const blink = Math.floor(time * 3) % 2 === 0;
    for (const p of interior === 'gruta' ? [] : view.people) dot(spot(p.x, p.y), p.mark === 'conversa' ? 2 : blink ? 4 : 3, MARKS[p.mark]);

    this.drawArrow(mid, time);
    ctx.restore();
    ctx.drawImage(this.frame, 0, 0);
    this.drawObjective(view, px, py, radius);
    this.drawPeriod(save);
  }

  /** Seta branca do jogador, com um pulso em volta */
  private drawArrow(mid: number, time: number): void {
    const { ctx } = this;
    const pulse = (time * 0.8) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - pulse) * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mid, mid, 5 + pulse * 11, 0, Math.PI * 2);
    ctx.stroke();
    for (const [r, color] of [[7, INK], [5, '#ffffff'], [3, '#2f7de0']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mid, mid, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Estrela no lugar do objetivo ou, se ele está longe, presa ao aro na direção certa */
  private drawObjective(view: MinimapView, px: number, py: number, radius: number): void {
    if (!AREA_ZONES[view.zone] || !locate(view.zone, view.x, view.y)) return;
    const goal = getObjectiveSpot(view.save);
    const [dx, dy] = [(goal.x + 0.5 - px) * TILE, (goal.y + 0.5 - py) * TILE];
    const far = Math.hypot(dx, dy);
    if (far < TILE * 1.5) return;
    const k = Math.min(1, (radius - 10) / far);
    drawStar(this.ctx, this.size / 2 + dx * k, this.size / 2 + dy * k, 2);
  }

  /** Sol ou lua encaixados no aro */
  private drawPeriod({ period }: SaveData): void {
    const { ctx } = this;
    const [x, y] = [25, 25];
    const disc = (cx: number, cy: number, r: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const sky = { dia: '#6cc3ea', tarde: '#e07a4c', noite: '#27305e' }[period];
    disc(x, y, 17, INK);
    disc(x, y, 15, '#e9a93c');
    disc(x, y, 12, sky);
    if (period === 'noite') {
      disc(x, y, 7, '#f6f0d2');
      disc(x + 4, y - 2, 6, sky);
      return;
    }
    disc(x, y, 5, '#ffe58a');
    ctx.fillStyle = '#ffe58a';
    for (const [ax, ay] of [[0, -9], [0, 8], [-9, 0], [8, 0], [-6, -6], [5, -6], [-6, 5], [5, 5]]) ctx.fillRect(x + ax, y + ay, 2, 2);
  }

  /** Aro de latão em pixels de 2 px, com rebites e o norte marcado */
  private makeFrame(): HTMLCanvasElement {
    const frame = document.createElement('canvas');
    frame.width = frame.height = this.size;
    const ctx = frame.getContext('2d')!;
    const mid = this.size / 2;
    for (let y = 0; y < this.size; y += 2) {
      for (let x = 0; x < this.size; x += 2) {
        const [dx, dy] = [x + 1 - mid, y + 1 - mid];
        const d = mid - Math.hypot(dx, dy);
        if (d < 0 || d > RIM) continue;
        // Luz vinda de cima, à esquerda
        const light = -(dx + dy) / (mid * 1.414);
        const brass = light > 0.45 ? '#ffd98a' : light > -0.35 ? '#e9a93c' : '#b8752a';
        ctx.fillStyle = d < 2 || d > RIM - 2 ? INK : d > RIM - 4 ? '#8a4f22' : d < 4 ? (light > 0 ? '#fff0bd' : '#d08f35') : brass;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    for (let i = 0; i < 12; i++) {
      if (i === 9) continue;
      const a = (i * Math.PI) / 6;
      const [x, y] = [Math.round((mid + Math.cos(a) * (mid - 7)) / 2) * 2, Math.round((mid + Math.sin(a) * (mid - 7)) / 2) * 2];
      const major = i % 3 === 0;
      ctx.fillStyle = major ? INK : '#8a4f22';
      ctx.fillRect(x - 2, y - 2, major ? 4 : 2, major ? 4 : 2);
    }
    ctx.fillStyle = INK;
    ctx.fillRect(mid - 11, 0, 22, 19);
    ctx.fillStyle = '#9a3150';
    ctx.fillRect(mid - 9, 2, 18, 15);
    ctx.fillStyle = '#fff6e2';
    for (const [x, y, w, h] of [[-5, 4, 3, 11], [2, 4, 3, 11], [-2, 6, 2, 4], [0, 9, 2, 4]]) ctx.fillRect(mid + x, y, w, h);
    return frame;
  }
}
