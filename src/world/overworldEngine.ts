/**
 * Engine Overworld 2D Pixel Art estilo Pokémon HeartGold/SoulSilver (Canvas 2D puro).
 * - Movimento tile-a-tile suave (WASD / Setas)
 * - Interação com E / Espaço / Enter OU clique direto em NPCs, placas, loja e saídas
 */

import { getNpcById, getResidentDuel, isDuelLocked } from '../duel/npcs.ts';
import { CUPS, CUP_HOST, titleFlag } from '../duel/tournament.ts';
import { hasDuelDisk, isNodeUnlocked, type SaveData } from '../game/progress.ts';
import { DEFAULT_APPEARANCE, type Appearance } from '../character/appearance.ts';
import { composeSheet, drawFrame, WALK_FRAMES } from '../character/characterSprite.ts';
import { NPC_APPEARANCES } from './npcAppearances.ts';
import type { LinePhase } from '../game/fishing.ts';
import { getWater } from './fishData.ts';
import { drawRoadblock, drawStoneSlab } from './caveArt.ts';
import { getLoreTalk, getRelicPickups } from './loreData.ts';
import { getFriendTalk } from './friendData.ts';
import { getSparkles } from './sparkleData.ts';
import { OUTDOOR_LIGHT } from './timeData.ts';
import { wantsToTrade } from './tradeData.ts';
import { getPickups, getQuestTalk, LINA_ID, type QuestPickup } from './questData.ts';
import { getNpcSprite, getPlayerSprite, type Facing } from './pixelSprites.ts';
import { getBiomeTiles, TILE_SIZE, type TileKey } from './pixelTiles.ts';
import {
  getTownNow,
  isExitSealed,
  isCounterAt,
  isOpenDoor,
  isPropAt,
  isSolidTile,
  isWalkable,
  TOWN_MAPS,
  type MapChest,
  type MapNpcSpawn,
  type MapShopKeeper,
  type MapExit,
  type MapSign,
  type MapThing,
  type MapTownsfolk,
  type TownMapDef,
} from './townMaps.ts';
import { buildTownScene, type TownScene } from './townScene.ts';
import { getNodeById } from './worldData.ts';

export type InteractionEvent =
  | { kind: 'npc'; npcId: string }
  | { kind: 'townsfolk'; person: MapTownsfolk }
  | { kind: 'shop'; shop: MapShopKeeper }
  | { kind: 'sign'; text: string }
  | { kind: 'thing'; thing: MapThing }
  | { kind: 'chest'; chest: MapChest }
  | { kind: 'pickup'; pickup: QuestPickup }
  | { kind: 'water' }
  | { kind: 'locked_exit'; targetName: string; requiresBadges: number }
  | { kind: 'sealed_exit'; seal: NonNullable<MapExit['seal']> }
  | { kind: 'enter_exit'; targetNodeId: string; fromZoneId: string };

export interface MapPerson {
  x: number;
  y: number;
  mark: 'conversa' | 'desafio' | 'pedido';
}

export interface OverworldCallbacks {
  onInteract(event: InteractionEvent): void;
  /** Início de um passo, com a letra do tile de destino */
  onStep?(tile: string): void;
  onFrame?(zoneId: string, px: number, py: number, timeSec: number): void;
}

export const CHAR_TO_TILE: Record<string, TileKey> = {
  '.': 'grass',
  ',': 'grass2',
  ':': 'path',
  '~': 'water0',
  f: 'flower0',
  F: 'fence',
  T: 'tree',
  o: 'rock',
  '#': 'cliff',
  s: 'sign',
  H: 'houseRoof',
  h: 'houseWall',
  d: 'houseDoor',
  P: 'shopRoof',
  p: 'shopWall',
  b: 'shopDoor',
  G: 'gymRoof',
  g: 'gymWall',
  D: 'gymDoor',
  '=': 'stairs',
  E: 'exit',
  m: 'path',
  w: 'houseWall',
  ' ': 'cliff',
};

/** Morador em cena: quem passeia tem posição própria, diferente da do mapa. */
interface Walker {
  person: MapTownsfolk;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  /** 1 = parado em (x, y) */
  progress: number;
  facing: Facing;
  /** Segundos até o próximo passo */
  wait: number;
  toggle: boolean;
}

const STEPS: Record<Facing, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPPOSITE: Record<Facing, Facing> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const WALKER_SPEED = 2.8;

const folkSheet = (person: MapTownsfolk): string =>
  NPC_APPEARANCES[person.id] ? person.id : (person.spriteId ?? 'novato-leo');

export class OverworldEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: OverworldCallbacks;
  private save: SaveData;
  private playerDisk = false;
  private town: TownMapDef;
  /** Cenário LPC da cidade atual; `null` usa os tiles procedurais */
  private scene: TownScene | null = null;
  private sceneReady: Promise<void> = Promise.resolve();
  /** Camada de luz da tarde e da noite, em pixels do mapa */
  private readonly shade = document.createElement('canvas');
  private walkers: Walker[] = [];
  /** Itens de pedidos caídos neste mapa */
  private pickups: QuestPickup[] = [];
  /** Quem tem algo a tratar sobre um pedido */
  private readonly wanted = new Set<string>();

  // Posição em tiles
  private px = 10;
  private py = 6;
  private startX = 10;
  private startY = 6;
  private targetX = 10;
  private targetY = 6;
  private moveProgress = 1;
  private facing: Facing = 'down';
  private walkStep: 0 | 1 | 2 = 0;
  /** Folhas LPC já montadas; até carregarem, o mapa usa os sprites procedurais */
  private readonly sheets = new Map<string, HTMLCanvasElement>();
  private readonly sheetsReady = new Map<string, Promise<void>>();
  /** Tempo parado: evita um quadro de "parado" entre dois passos seguidos */
  private idleTime = 1;
  private walkToggle = false;

  /** Linha na água, dois passos à frente do jogador */
  private line: { phase: LinePhase; since: number } | null = null;

  private readonly keys = new Set<string>();
  private paused = false;
  private elapsed = 0;
  private scale = 3;
  private camX = 0;
  private camY = 0;
  private viewW = 800;
  private viewH = 600;
  private rafId = 0;
  private lastTime = 0;

  constructor(canvas: HTMLCanvasElement, save: SaveData, callbacks: OverworldCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.save = save;
    this.callbacks = callbacks;
    this.town = getTownNow(save.currentNodeId, save);
    this.placeAtSpawn(this.town.spawn.x, this.town.spawn.y);
    this.spawnWalkers();
    this.loadScene();

    this.refreshQuests();
    this.playerDisk = hasDuelDisk(save);
    this.loadSheet('player', save.player?.appearance ?? DEFAULT_APPEARANCE, this.playerDisk);
    for (const [id, look] of Object.entries(NPC_APPEARANCES)) {
      const duelist = getNpcById(id);
      this.loadSheet(id, look, duelist !== undefined && !duelist.resident);
    }

    this.resize();
    this.bindEvents();
    this.lastTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  private get cols(): number {
    return this.town.grid[0].length;
  }

  private get rows(): number {
    return this.town.grid.length;
  }

  private loadScene(): void {
    this.scene = null;
    const town = this.town;
    this.sceneReady = Promise.resolve();
    if (!town.scene) return;
    this.sceneReady = buildTownScene(town)
      .then((scene) => {
        if (this.town === town) this.scene = scene;
      })
      .catch((err: unknown) => console.warn(err));
  }

  /** Cenário e personagens do mapa atual prontos para aparecer (ou desistência, se algo travar). */
  public async ready(): Promise<void> {
    const { town } = this;
    const ids = ['player', ...town.npcs.map((n) => n.id), ...(town.townsfolk ?? []).map(folkSheet), ...(town.shopKeeper ? ['shop'] : [])];
    await Promise.race([
      Promise.all([this.sceneReady, ...ids.map((id) => this.sheetsReady.get(id))]),
      new Promise((resolve) => window.setTimeout(resolve, 5000)),
    ]);
  }

  private refreshQuests(): void {
    const { town, save } = this;
    this.pickups = [...getPickups(town.nodeId, save), ...getRelicPickups(town.nodeId, save), ...getSparkles(town.nodeId, save)];
    this.wanted.clear();
    const ids = [...town.npcs, ...(town.townsfolk ?? [])].map((p) => p.id);
    if (town.shopKeeper?.name === 'Lina') ids.push(LINA_ID);
    for (const id of ids) if (getLoreTalk(id, save) || getQuestTalk(id, save) || getFriendTalk(id, save) || wantsToTrade(id, save)) this.wanted.add(id);
    if (ids.includes(CUP_HOST) && this.callsToCup()) this.wanted.add(CUP_HOST);
  }

  /** Chama para a quadra enquanto falta o primeiro título ou há uma copa aberta. */
  private callsToCup(): boolean {
    const { save } = this;
    const fresh = save.defeatedNpcs.includes('novato-leo') && !save.storyFlags.includes(titleFlag(CUPS[0].id));
    return save.tournament !== null || fresh;
  }

  private spawnWalkers(): void {
    this.walkers = (this.town.townsfolk ?? []).map((person) => ({
      person,
      x: person.x,
      y: person.y,
      fromX: person.x,
      fromY: person.y,
      progress: 1,
      facing: person.facing,
      wait: 1 + Math.random() * 2,
      toggle: false,
    }));
    // O jogador pode ter parado no lugar de quem passeia
    for (const w of this.walkers) {
      if (w.x !== this.px || w.y !== this.py) continue;
      const free = Object.values(STEPS).find(([dx, dy]) => !this.isBlocked(w.x + dx, w.y + dy));
      if (free) {
        w.x = w.fromX = w.x + free[0];
        w.y = w.fromY = w.y + free[1];
      }
    }
  }

  private updateWalkers(dt: number): void {
    for (const w of this.walkers) {
      if (w.progress < 1) {
        w.progress = Math.min(1, w.progress + dt * WALKER_SPEED);
        continue;
      }
      if (this.paused) continue;
      if (!w.person.wander) {
        w.facing = w.person.facing;
        continue;
      }
      w.wait -= dt;
      if (w.wait > 0) continue;
      // Às vezes só olha para o lado; às vezes emenda alguns passos
      const dirs = Object.keys(STEPS) as Facing[];
      const dir = Math.random() < 0.55 ? w.facing : dirs[Math.floor(Math.random() * dirs.length)];
      w.facing = dir;
      const [nx, ny] = [w.x + STEPS[dir][0], w.y + STEPS[dir][1]];
      if (Math.random() < 0.8 && this.canWander(w, nx, ny)) {
        w.fromX = w.x;
        w.fromY = w.y;
        w.x = nx;
        w.y = ny;
        w.progress = 0;
        w.toggle = !w.toggle;
        w.wait = Math.random() < 0.6 ? 0 : 0.6 + Math.random() * 2.2;
      } else {
        w.facing = dirs[Math.floor(Math.random() * dirs.length)];
        w.wait = 0.8 + Math.random() * 1.8;
      }
    }
  }

  private canWander(w: Walker, x: number, y: number): boolean {
    if (Math.max(Math.abs(x - w.person.x), Math.abs(y - w.person.y)) > (w.person.wander ?? 0)) return false;
    if (this.isBlocked(x, y)) return false;
    // Não pisa em saída nem para na frente de porta
    if (this.town.exits.some((ex) => ex.x === x && (ex.y === y || ex.y + 1 === y))) return false;
    return !(x === this.targetX && y === this.targetY) && !(x === this.startX && y === this.startY && this.moveProgress < 1);
  }

  /** Encaixa na grade de pixels da tela, para o movimento não tremer nem borrar. */
  private snap(value: number): number {
    return Math.round(value * this.scale) / this.scale;
  }

  private loadSheet(id: string, appearance: Appearance, duelDisk: boolean): void {
    this.sheetsReady.set(
      id,
      composeSheet(appearance, duelDisk)
        .then((sheet) => void this.sheets.set(id, sheet))
        .catch((err: unknown) => console.warn(err)),
    );
  }

  /** Desenha um personagem com os pés na base do tile. */
  private drawCharacter(id: string, facing: Facing, tileX: number, tileY: number, walkFrame: number | null): void {
    const ctx = this.ctx;
    const x = this.snap(tileX * TILE_SIZE);
    const y = this.snap(tileY * TILE_SIZE);
    const sheet = this.sheets.get(id);
    if (!sheet) {
      ctx.drawImage(id === 'player' ? getPlayerSprite(facing, this.walkStep) : getNpcSprite(id, facing), x, y - 4);
      return;
    }
    ctx.fillStyle = 'rgba(15, 25, 35, 0.28)';
    ctx.fillRect(x + 3, y + 13, 10, 2);
    ctx.fillRect(x + 4, y + 12, 8, 4);
    drawFrame(ctx, sheet, facing, walkFrame, x - 8, y - 17, 32);
  }

  /** Balão sobre a cabeça, no mesmo tamanho de pixel dos personagens (meia unidade). */
  /** A linha de luz aberta no Santuário, entre a oitava insígnia e o duelo com o Aurel. */
  private drawRift(): void {
    const ctx = this.ctx;
    const x = 12 * TILE_SIZE;
    const top = 6 * TILE_SIZE - 4;
    const height = TILE_SIZE * 3;
    // Faixas finas de altura irregular, mudando poucas vezes por segundo como o resto do pixel art
    const step = Math.floor(this.elapsed * 6);
    const band = (half: number, cut: number, color: string): void => {
      ctx.fillStyle = color;
      for (let y = cut; y < height - cut; y += 2) {
        const taper = Math.min(1, (Math.min(y - cut, height - cut - y) + 2) / 12);
        const w = Math.max(1, Math.round(half * taper + ((y * 7 + step * 5) % 3) - 1));
        ctx.fillRect(x - w, top + y, w * 2, 2);
      }
    };
    band(6, 0, '#7a4fc4');
    band(4, 3, '#c9a2ff');
    band(2, 6, '#fff6e2');
    for (let i = 0; i < 7; i++) {
      const rise = (this.elapsed * (7 + i) + i * 11) % height;
      ctx.fillStyle = i % 2 ? '#c9a2ff' : '#fff6e2';
      ctx.fillRect(Math.round(x + ((i * 13) % 27) - 13), Math.round(top + height - rise), 1, 1);
    }
  }

  private drawBalloon(tileX: number, tileY: number, kind: 'conversa' | 'desafio' | 'pedido'): void {
    // Durante a pesca, só a boia pede atenção
    if (this.line) return;
    const ctx = this.ctx;
    const x = tileX * TILE_SIZE + 2;
    const y = tileY * TILE_SIZE - 27 + (Math.sin(this.elapsed * 4) > 0 ? 0.5 : 0);
    const rect = (dx: number, dy: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx / 2, y + dy / 2, w / 2, h / 2);
    };
    const [paper, ink] = { desafio: ['#ffd166', '#9a3150'], pedido: ['#a9e07c', '#1f4a2c'], conversa: ['#fff6e2', '#2b2440'] }[kind];
    rect(1, 0, 22, 18, '#2b2440');
    rect(0, 1, 24, 16, '#2b2440');
    rect(9, 18, 6, 2, '#2b2440');
    rect(11, 20, 2, 2, '#2b2440');
    rect(2, 2, 20, 14, paper);
    rect(11, 16, 2, 3, paper);
    if (kind === 'desafio') {
      rect(10, 4, 4, 6, ink);
      rect(10, 12, 4, 3, ink);
    } else if (kind === 'pedido') {
      // Cartinha: alguém tem um pedido para tratar
      rect(6, 5, 12, 9, ink);
      rect(7, 6, 10, 7, '#fff6e2');
      for (const [dx, dy] of [[7, 6], [8, 7], [9, 8], [10, 9], [16, 6], [15, 7], [14, 8], [13, 9]]) rect(dx, dy, 1, 1, ink);
      rect(11, 10, 2, 1, ink);
    } else {
      for (const dx of [5, 10, 15]) rect(dx, 8, 3, 3, ink);
    }
  }

  /** Carta caída no chão, com um brilho que chama a atenção. */
  private drawPickup(tileX: number, tileY: number, look?: QuestPickup['look']): void {
    const ctx = this.ctx;
    const rect = (dx: number, dy: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(tileX * TILE_SIZE + dx / 2, tileY * TILE_SIZE + dy / 2, w / 2, h / 2);
    };
    if (look === 'brilho') {
      // Só um pontinho no chão, com a mesma estrela dos outros achados
      rect(20, 14, 6, 2, 'rgba(15, 25, 35, 0.25)');
      rect(22, 11, 3, 3, '#ffd166');
      ctx.translate(0, 3);
    } else if (look === 'concha') {
      // Pulsa devagar, como se respondesse a algo
      const on = Math.sin(this.elapsed * 2 + tileX) > -0.2;
      if (on) {
        rect(6, 16, 20, 12, 'rgba(120, 220, 255, 0.22)');
        rect(9, 13, 14, 16, 'rgba(120, 220, 255, 0.25)');
      }
      rect(11, 18, 10, 7, '#2b2440');
      rect(13, 16, 6, 2, '#2b2440');
      rect(12, 19, 8, 5, on ? '#c8f4ff' : '#7fa6c4');
      rect(13, 17, 6, 2, on ? '#ffffff' : '#9fc0d6');
      for (const dx of [13, 16, 18]) rect(dx, 19, 1, 4, '#5f93b8');
    } else if (look === 'papel') {
      rect(9, 24, 16, 3, 'rgba(15, 25, 35, 0.3)');
      rect(9, 13, 15, 12, '#2b2440');
      rect(10, 14, 13, 10, '#f0dcae');
      rect(10, 20, 13, 4, '#9cc3c4');
      for (const dx of [12, 15, 18]) rect(dx, 17, 2, 1, '#9a3150');
    } else if (look === 'metal') {
      // Só uma ponta aparece; o resto está enterrado
      rect(8, 23, 16, 3, 'rgba(90, 60, 25, 0.35)');
      rect(11, 14, 10, 10, '#2b2440');
      rect(12, 15, 8, 8, '#6f7f86');
      rect(12, 15, 8, 2, '#a9bcc0');
      rect(14, 18, 4, 4, '#3f4c55');
      rect(10, 21, 12, 3, '#e2c48d');
    } else {
      rect(10, 25, 14, 3, 'rgba(15, 25, 35, 0.3)');
      rect(10, 9, 12, 17, '#2b2440');
      rect(11, 10, 10, 15, '#e9a93c');
      rect(12, 11, 8, 13, '#a8642f');
      rect(14, 14, 4, 7, '#7a3f1d');
      rect(15, 16, 2, 3, '#f2c14e');
    }
    const t = (this.elapsed * 1.4 + tileX * 0.37) % 1;
    const arm = [1, 3, 5, 3, 1, 0, 0, 0][Math.floor(t * 8)];
    if (arm > 0) {
      rect(23 - arm, 7, arm * 2 + 1, 1, '#fffbe0');
      rect(23, 7 - arm, 1, arm * 2 + 1, '#fffbe0');
      if (arm > 1) rect(22, 6, 3, 3, '#ffffff');
    }
    if (look === 'brilho') ctx.translate(0, -3);
  }

  /** Escuro da gruta: a luz do jogador abre em degraus, sem degradê. */
  private drawDarkness(): void {
    const { ctx } = this;
    const cx = this.snap(this.px * TILE_SIZE + TILE_SIZE / 2);
    const cy = this.snap(this.py * TILE_SIZE + TILE_SIZE / 2 - 4);
    const flicker = Math.sin(this.elapsed * 5) > 0.3 ? 1 : 0;
    const [left, top] = [this.camX - 2, this.camY - 2];
    const [right, bottom] = [left + this.viewW / this.scale + 4, top + this.viewH / this.scale + 4];
    ctx.fillStyle = 'rgba(10, 7, 22, 0.3)';
    for (const radius of [44, 62, 84]) {
      const r = radius + flicker;
      ctx.fillRect(left, top, right - left, Math.max(0, cy - r - top));
      ctx.fillRect(left, cy + r, right - left, Math.max(0, bottom - cy - r));
      for (let dy = -r; dy < r; dy += 2) {
        const half = Math.round(Math.sqrt(Math.max(0, r * r - (dy + 1) ** 2)) / 2) * 2;
        ctx.fillRect(left, cy + dy, Math.max(0, cx - half - left), 2);
        ctx.fillRect(cx + half, cy + dy, Math.max(0, right - cx - half), 2);
      }
    }
  }

  /** Tarde e noite ao ar livre: a cor escurece a cena e as luzes abrem buracos em degraus, sem degradê. */
  private drawDaylight(): void {
    const { ctx, town } = this;
    if (town.scene?.interior) {
      if (this.save.period !== 'noite' || town.scene.interior === 'gruta') return;
      // De noite, só o vidro das janelas muda
      for (const p of town.scene.props) {
        if (p.kind !== 'janela' && p.kind !== 'janela-cortina') continue;
        ctx.fillStyle = 'rgba(16, 20, 62, 0.72)';
        const inset = p.kind === 'janela' ? 3 : 4;
        ctx.fillRect(p.x * TILE_SIZE + inset, p.y * TILE_SIZE + 5, TILE_SIZE - inset * 2, 14);
      }
      return;
    }
    const color = OUTDOOR_LIGHT[this.save.period];
    if (!color) return;
    const [w, h] = [Math.ceil(this.viewW / this.scale) + 2, Math.ceil(this.viewH / this.scale) + 2];
    const [left, top] = [Math.floor(this.camX), Math.floor(this.camY)];
    const shade = this.shade;
    if (shade.width !== w || shade.height !== h) [shade.width, shade.height] = [w, h];
    const light = shade.getContext('2d')!;
    light.fillStyle = color;
    light.fillRect(0, 0, w, h);
    if (this.save.period === 'noite') {
      const spots = this.getLights();
      for (const [size, tone] of [[1, '#8a86b0'], [0.72, '#c9ac9c'], [0.42, '#ffe6b0']] as const) {
        light.fillStyle = tone;
        for (const s of spots) {
          const r = Math.round(s.r * size);
          const [cx, cy] = [Math.round(s.x) - left, Math.round(s.y) - top];
          if (cx + r < 0 || cy + r < 0 || cx - r > w || cy - r > h) continue;
          for (let dy = -r; dy < r; dy++) {
            const half = Math.round(Math.sqrt(Math.max(0, r * r - (dy + 0.5) ** 2)));
            light.fillRect(cx - half, cy + dy, half * 2, 1);
          }
        }
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(shade, left, top, w, h);
    ctx.restore();
    if (this.save.period !== 'noite') return;
    // Janelas acesas nas casas da rua da praia e na loja
    ctx.fillStyle = 'rgba(255, 196, 84, 0.62)';
    for (const p of town.scene?.props ?? []) {
      if (p.kind !== 'loja' && p.kind !== 'cafe' && p.kind !== 'casa-praia') continue;
      for (const col of [0, 1]) ctx.fillRect(p.x * TILE_SIZE + 8 + 18 + col * 9, p.y * TILE_SIZE + 39, 8, 12);
    }
  }

  /** Postes, fogueiras e portas abertas, em pixels do mapa */
  private getLights(): { x: number; y: number; r: number }[] {
    const { town } = this;
    const at = (x: number, y: number, r: number): { x: number; y: number; r: number } => ({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE, r });
    const flicker = Math.sin(this.elapsed * 7) > 0.3 ? 1 : 0;
    return [
      ...(town.scene?.props ?? []).flatMap((p) => (p.kind === 'poste' ? [at(p.x, p.y - 0.6, 46)] : p.kind === 'fogueira' ? [at(p.x, p.y, 50 + flicker)] : [])),
      ...town.exits.filter((ex) => town.grid[ex.y]?.[ex.x] !== 'C' && isOpenDoor(town, ex.x, ex.y)).map((ex) => at(ex.x, ex.y + 0.6, 26)),
      // Uma lanterninha, para o jogador nunca se perder no escuro
      { x: this.px * TILE_SIZE + TILE_SIZE / 2, y: this.py * TILE_SIZE + TILE_SIZE / 2, r: 24 },
    ];
  }

  /** Folhas caindo devagar por cima de tudo; a posição sai do tempo, sem guardar estado. */
  private drawFallingLeaves(): void {
    const ctx = this.ctx;
    const [w, h] = [this.viewW / this.scale + 20, this.viewH / this.scale + 20];
    const wrap = (v: number, max: number): number => ((v % max) + max) % max;
    for (let i = 0; i < 16; i++) {
      const t = this.elapsed * (0.8 + (i % 5) * 0.12) + i * 37;
      const x = this.camX - 10 + wrap(i * 71 - this.camX + t * 5 + Math.sin(t * 1.3) * 9, w);
      const y = this.camY - 10 + wrap(i * 53 - this.camY + t * 11, h);
      const flat = Math.sin(t * 2.6) > 0;
      ctx.fillStyle = ['#8fbf4a', '#d9a441', '#5f9a3c'][i % 3];
      ctx.fillRect(this.snap(x), this.snap(y), flat ? 2 : 1, flat ? 1 : 2);
    }
  }

  public destroy(): void {
    window.cancelAnimationFrame(this.rafId);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.keys.clear();
  }

  public syncSave(save: SaveData): void {
    this.save = save;
    this.refreshQuests();
    if (hasDuelDisk(save) !== this.playerDisk) {
      this.playerDisk = !this.playerDisk;
      this.loadSheet('player', save.player?.appearance ?? DEFAULT_APPEARANCE, this.playerDisk);
    }
  }

  public getActiveZoneId(): string {
    return this.town.nodeId;
  }

  public getPlayerPos(): { x: number; y: number } {
    return { x: this.px, y: this.py };
  }

  /** Rosto de frente, recortado do personagem; `null` enquanto a folha não carrega */
  public getFace(id: string): HTMLCanvasElement | null {
    const sheet = this.sheets.get(id);
    if (!sheet) return null;
    const face = document.createElement('canvas');
    face.width = face.height = 32;
    drawFrame(face.getContext('2d')!, sheet, 'down', null, -16, -12, 64);
    return face;
  }

  /** Quem está em cena agora, para o minimapa */
  public getPeople(): MapPerson[] {
    const mark = (id: string, duel: boolean): MapPerson['mark'] => (this.wanted.has(id) ? 'pedido' : duel ? 'desafio' : 'conversa');
    const { save, town } = this;
    return [
      ...this.walkers.map((w) => {
        const duel = getResidentDuel(w.person.id, save);
        return {
          x: w.fromX + (w.x - w.fromX) * w.progress,
          y: w.fromY + (w.y - w.fromY) * w.progress,
          mark: mark(w.person.id, duel !== null && !save.defeatedNpcs.includes(duel.id)),
        };
      }),
      ...town.npcs.map((n) => ({ x: n.x, y: n.y, mark: mark(n.id, !save.defeatedNpcs.includes(n.id) && !isDuelLocked(n.id, save)) })),
      ...(town.shopKeeper ? [{ x: town.shopKeeper.x, y: town.shopKeeper.y, mark: mark(LINA_ID, false) }] : []),
    ];
  }

  public getFacing(): Facing {
    return this.facing;
  }

  /** Volta a um ponto salvo; recusa se ele não existe mais ou está ocupado. */
  public restorePosition(nodeId: string, x: number, y: number, facing: Facing): void {
    const town = TOWN_MAPS[nodeId] && getTownNow(nodeId, this.save);
    const overWalker = town?.townsfolk?.some((t) => t.wander && t.x === x && t.y === y);
    if (!town || (!isWalkable(town, x, y) && !overWalker) || town.exits.some((ex) => ex.x === x && ex.y === y)) return;
    this.loadTown(nodeId, { x, y, facing });
  }

  /** Altura do jogador na tela, em pixels */
  public getPlayerScreenY(): number {
    return (this.py * TILE_SIZE - this.camY) * this.scale;
  }

  public loadTown(nodeId: string, spawnOverride?: { x: number; y: number; facing?: Facing }): void {
    this.town = getTownNow(nodeId, this.save);
    const sp = spawnOverride ?? this.town.spawn;
    this.placeAtSpawn(sp.x, sp.y);
    this.spawnWalkers();
    this.refreshQuests();
    this.facing = spawnOverride?.facing ?? 'down';
    this.loadScene();
    this.resize();
  }

  /** Recarrega o mapa no mesmo lugar, com quem está lá agora. */
  public reload(save: SaveData): void {
    this.save = save;
    const town = getTownNow(this.town.nodeId, this.save);
    const [x, y] = [Math.round(this.px), Math.round(this.py)];
    // Alguém pode ter chegado bem onde o jogador estava
    const spot = [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .find((s) => isWalkable(town, s.x, s.y) && !town.exits.some((ex) => ex.x === s.x && ex.y === s.y));
    this.loadTown(town.nodeId, { ...(spot ?? town.spawn), facing: this.facing });
  }

  private placeAtSpawn(x: number, y: number): void {
    this.px = this.startX = this.targetX = x;
    this.py = this.startY = this.targetY = y;
    this.moveProgress = 1;
  }

  public resize(): void {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;
    if (this.town.scene) {
      // Escala par: cada pixel da arte de 32 px ocupa um número inteiro de pixels da tela
      this.scale = 2 * Math.max(1, Math.round(Math.min(this.viewW / 320, this.viewH / 384)));
      return;
    }
    const rawScale = Math.min(this.viewW / (this.cols * TILE_SIZE * 0.85), this.viewH / (this.rows * TILE_SIZE * 0.88));
    this.scale = Math.max(2, Math.min(4, Math.floor(rawScale)));
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '].includes(k)) {
        if (!this.paused) e.preventDefault();
      }
      this.keys.add(k);

      if (!this.paused && (k === 'e' || k === 'enter' || k === ' ')) {
        this.interactInFront();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.paused) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = (e.clientX - rect.left) / this.scale + this.camX;
      const my = (e.clientY - rect.top) / this.scale + this.camY;
      const tx = Math.floor(mx / TILE_SIZE);
      const ty = Math.floor(my / TILE_SIZE);
      this.handleTileClick(tx, ty);
    });
  }

  private getCharAt(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return '#';
    return this.town.grid[y]?.[x] ?? '#';
  }

  private findNpcAt(x: number, y: number): MapNpcSpawn | undefined {
    return this.town.npcs.find((n) => n.x === x && n.y === y);
  }

  private findTownsfolkAt(x: number, y: number): Walker | undefined {
    return this.walkers.find((w) => (w.x === x && w.y === y) || (w.progress < 1 && w.fromX === x && w.fromY === y));
  }

  /** Quem é chamado vira para o jogador. */
  private talkTo(w: Walker): void {
    const [dx, dy] = [this.targetX - w.x, this.targetY - w.y];
    if (Math.abs(dx) + Math.abs(dy) === 1) w.facing = OPPOSITE[this.facing];
    else w.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down';
    this.callbacks.onInteract({ kind: 'townsfolk', person: w.person });
  }

  private findSignAt(x: number, y: number): MapSign | undefined {
    return this.town.signs.find((s) => s.x === x && s.y === y);
  }

  public setLine(phase: LinePhase | null): void {
    this.line = phase ? { phase, since: this.elapsed } : null;
  }

  private isFishable(x: number, y: number): boolean {
    return getWater(this.town.nodeId) !== null && this.getCharAt(x, y) === '~';
  }

  private drawLine(): void {
    if (!this.line) return;
    const { ctx, facing } = this;
    const { phase, since } = this.line;
    const age = this.elapsed - since;
    const [dx, dy] = STEPS[facing];
    const cx = this.px * TILE_SIZE + TILE_SIZE / 2;
    const cy = this.py * TILE_SIZE + TILE_SIZE / 2;
    const hand = { x: cx + dx * 5 + (dx === 0 ? 4 : 0), y: cy - 1 };
    const pull = phase === 'luta' ? Math.round(Math.sin(this.elapsed * 22)) : 0;
    const tip = { x: hand.x + dx * 11 + (dx === 0 ? 3 : 0), y: hand.y - (dy < 0 ? 15 : 11) + (dy > 0 ? 6 : 0) + (phase === 'luta' ? 3 : 0) };
    const sink = phase === 'fisgada' || phase === 'luta' ? 4 : phase === 'beliscada' ? 2 : Math.round(Math.sin(this.elapsed * 3) * 0.8);
    const bob = { x: cx + dx * 34 + pull * 2, y: cy + dy * 28 + (dy === 0 ? 5 : 2) };
    const trace = (a: { x: number; y: number }, b: { x: number; y: number }, size: number, sag: number, color: string): void => {
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
      ctx.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        ctx.fillRect(this.snap(a.x + (b.x - a.x) * k), this.snap(a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * sag), size, size);
      }
    };
    // Ondinhas na boia
    const ring = (age * (phase === 'espera' ? 0.6 : 2.2)) % 1;
    ctx.fillStyle = `rgba(230, 248, 250, ${0.75 * (1 - ring)})`;
    const wide = 3 + ring * 8;
    ctx.fillRect(this.snap(bob.x - wide), this.snap(bob.y + 2), wide * 2, 0.5);
    ctx.fillRect(this.snap(bob.x - wide * 0.7), this.snap(bob.y + 3.5), wide * 1.4, 0.5);
    trace(hand, tip, 1.5, 0, '#2b2440');
    trace(hand, tip, 0.5, 0, '#c58a4a');
    trace(tip, { x: bob.x, y: bob.y - 3 + sink }, 0.5, phase === 'luta' ? 0 : 4, '#f4f7f5');
    // A parte afundada da boia some na água
    const parts: [number, string][] = [[-4, '#2b2440'], [-3, '#d8433f'], [-2, '#d8433f'], [-1, '#fff6e2'], [0, '#fff6e2'], [1, '#2b2440']];
    for (const [y, color] of parts) {
      if (y + sink > 2) continue;
      ctx.fillStyle = color;
      ctx.fillRect(this.snap(bob.x - 1.5), this.snap(bob.y + y + sink), 3, 1);
    }
    if (phase === 'fisgada') {
      ctx.fillStyle = '#2b2440';
      ctx.fillRect(this.snap(cx - 4), this.snap(cy - 33), 8, 12);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(this.snap(cx - 3), this.snap(cy - 32), 6, 10);
      ctx.fillStyle = '#9a3150';
      ctx.fillRect(this.snap(cx - 1), this.snap(cy - 31), 2, 5);
      ctx.fillRect(this.snap(cx - 1), this.snap(cy - 25), 2, 2);
    }
  }

  private findChestAt(x: number, y: number): MapChest | undefined {
    return this.town.chests?.find((c) => c.x === x && c.y === y);
  }

  private findPickupAt(x: number, y: number): QuestPickup | undefined {
    return this.pickups.find((p) => p.spot.x === x && p.spot.y === y);
  }

  private findThingAt(x: number, y: number): MapThing | undefined {
    return this.town.things?.find((t) => t.y === y && x >= t.x && x < t.x + (t.width ?? 1));
  }

  private isShopAt(x: number, y: number): boolean {
    return !!this.town.shopKeeper && this.town.shopKeeper.x === x && this.town.shopKeeper.y === y;
  }

  private isBlocked(x: number, y: number): boolean {
    if (isOpenDoor(this.town, x, y)) return false;
    const ch = this.getCharAt(x, y);
    if (isSolidTile(ch) || isPropAt(this.town, x, y)) return true;
    if (this.findNpcAt(x, y)) return true;
    if (this.findTownsfolkAt(x, y)) return true;
    if (this.findChestAt(x, y)) return true;
    if (this.isShopAt(x, y)) return true;
    return false;
  }

  private interactDoorAt(tx: number, ty: number): boolean {
    const ch = this.getCharAt(tx, ty);
    if (ch === 'b' && this.town.shopKeeper) {
      this.callbacks.onInteract({ kind: 'shop', shop: this.town.shopKeeper });
      return true;
    }
    if (ch === 'D') {
      const boss = this.town.npcs.find((n) => n.id.startsWith('mestre-') || n.id.startsWith('campeao-'));
      if (boss) {
        this.callbacks.onInteract({ kind: 'npc', npcId: boss.id });
        return true;
      }
    }
    return false;
  }

  private handleTileClick(tx: number, ty: number): void {
    const npc = this.findNpcAt(tx, ty);
    if (npc) {
      this.callbacks.onInteract({ kind: 'npc', npcId: npc.id });
      return;
    }
    const person = this.findTownsfolkAt(tx, ty);
    if (person) {
      this.talkTo(person);
      return;
    }
    if (this.isShopAt(tx, ty) && this.town.shopKeeper) {
      this.callbacks.onInteract({ kind: 'shop', shop: this.town.shopKeeper });
      return;
    }
    const pickup = this.findPickupAt(tx, ty);
    if (pickup && Math.abs(tx - this.targetX) + Math.abs(ty - this.targetY) <= 1) {
      this.callbacks.onInteract({ kind: 'pickup', pickup });
      return;
    }
    const chest = this.findChestAt(tx, ty);
    if (chest) {
      this.callbacks.onInteract({ kind: 'chest', chest });
      return;
    }
    const sign = this.findSignAt(tx, ty);
    if (sign) {
      this.callbacks.onInteract({ kind: 'sign', text: sign.text });
      return;
    }
    const thing = this.findThingAt(tx, ty);
    if (thing) {
      this.callbacks.onInteract({ kind: 'thing', thing });
      return;
    }
    if (this.interactDoorAt(tx, ty)) {
      return;
    }
    const side = (Object.keys(STEPS) as Facing[]).find((f) => this.targetX + STEPS[f][0] === tx && this.targetY + STEPS[f][1] === ty);
    if (side && this.moveProgress >= 1 && this.isFishable(tx, ty)) {
      this.facing = side;
      this.callbacks.onInteract({ kind: 'water' });
      return;
    }
    const exit = this.town.exits.find((ex) => ex.x === tx && ex.y === ty);
    if (exit) {
      this.tryUseExit(exit.targetNodeId);
    }
  }

  private interactInFront(): void {
    const dx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
    const dy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
    let fx = Math.round(this.targetX) + dx;
    let fy = Math.round(this.targetY) + dy;
    // Por cima do balcão, fala com quem está atrás
    if (isCounterAt(this.town, fx, fy)) {
      fx += dx;
      fy += dy;
    }

    const npc = this.findNpcAt(fx, fy);
    if (npc) {
      this.callbacks.onInteract({ kind: 'npc', npcId: npc.id });
      return;
    }
    const person = this.findTownsfolkAt(fx, fy);
    if (person) {
      this.talkTo(person);
      return;
    }
    if (this.isShopAt(fx, fy) && this.town.shopKeeper) {
      this.callbacks.onInteract({ kind: 'shop', shop: this.town.shopKeeper });
      return;
    }
    const buried = this.findPickupAt(this.targetX, this.targetY);
    const pickup = this.findPickupAt(fx, fy) ?? (buried?.spot.hidden ? buried : undefined);
    if (pickup) {
      this.callbacks.onInteract({ kind: 'pickup', pickup });
      return;
    }
    const chest = this.findChestAt(fx, fy);
    if (chest) {
      this.callbacks.onInteract({ kind: 'chest', chest });
      return;
    }
    const sign = this.findSignAt(fx, fy);
    if (sign) {
      this.callbacks.onInteract({ kind: 'sign', text: sign.text });
      return;
    }
    const thing = this.findThingAt(fx, fy);
    if (thing) {
      this.callbacks.onInteract({ kind: 'thing', thing });
      return;
    }
    if (this.interactDoorAt(fx, fy)) {
      return;
    }
    if (this.isFishable(fx, fy)) {
      this.callbacks.onInteract({ kind: 'water' });
      return;
    }
    const door = this.town.exits.find((ex) => ex.x === fx && ex.y === fy);
    if (door && isOpenDoor(this.town, fx, fy)) this.tryUseExit(door.targetNodeId);
  }

  private tryUseExit(targetNodeId: string): void {
    const sealed = this.town.exits.find((ex) => ex.targetNodeId === targetNodeId && isExitSealed(ex, this.save));
    if (sealed?.seal) {
      this.callbacks.onInteract({ kind: 'sealed_exit', seal: sealed.seal });
      return;
    }
    const target = getNodeById(targetNodeId);
    if (target && !isNodeUnlocked(target, this.save)) {
      this.callbacks.onInteract({
        kind: 'locked_exit',
        targetName: target.name,
        requiresBadges: target.requiresBadges,
      });
      return;
    }
    this.callbacks.onInteract({
      kind: 'enter_exit',
      targetNodeId,
      fromZoneId: this.town.nodeId,
    });
  }

  private tryStartStep(dir: Facing): void {
    this.facing = dir;
    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const nx = Math.round(this.px) + dx;
    const ny = Math.round(this.py) + dy;

    if (this.isBlocked(nx, ny)) {
      // Interação rápida se bater de frente numa placa? Não, deixa no E/clique
      return;
    }

    const exit = this.town.exits.find((ex) => ex.x === nx && ex.y === ny);
    if (exit) {
      if (isExitSealed(exit, this.save)) {
        this.keys.clear();
        this.tryUseExit(exit.targetNodeId);
        return;
      }
      const target = getNodeById(exit.targetNodeId);
      if (target && !isNodeUnlocked(target, this.save)) {
        this.callbacks.onInteract({
          kind: 'locked_exit',
          targetName: target.name,
          requiresBadges: target.requiresBadges,
        });
        return;
      }
    }

    this.startX = this.px;
    this.startY = this.py;
    this.targetX = nx;
    this.targetY = ny;
    this.moveProgress = 0;
    this.walkToggle = !this.walkToggle;
    this.walkStep = this.walkToggle ? 1 : 2;
    this.callbacks.onStep?.(this.getCharAt(nx, ny));
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.updateWalkers(dt);
    this.idleTime = this.moveProgress < 1 ? 0 : this.idleTime + dt;
    if (this.moveProgress < 1) {
      const speed = this.keys.has('shift') ? 9.2 : 5.8;
      this.moveProgress = Math.min(1, this.moveProgress + dt * speed);
      this.px = this.startX + (this.targetX - this.startX) * this.moveProgress;
      this.py = this.startY + (this.targetY - this.startY) * this.moveProgress;

      if (this.moveProgress >= 1) {
        this.px = this.targetX;
        this.py = this.targetY;
        this.walkStep = 0;
        const exit = this.town.exits.find((ex) => ex.x === this.px && ex.y === this.py);
        if (exit) {
          this.tryUseExit(exit.targetNodeId);
        }
        const pickup = this.findPickupAt(this.px, this.py);
        if (pickup && !pickup.spot.hidden) this.callbacks.onInteract({ kind: 'pickup', pickup });
      }
    } else if (!this.paused) {
      if (this.keys.has('w') || this.keys.has('arrowup')) this.tryStartStep('up');
      else if (this.keys.has('s') || this.keys.has('arrowdown')) this.tryStartStep('down');
      else if (this.keys.has('a') || this.keys.has('arrowleft')) this.tryStartStep('left');
      else if (this.keys.has('d') || this.keys.has('arrowright')) this.tryStartStep('right');
    }

    // Câmera centralizada no jogador com limites no mapa
    const worldW = this.cols * TILE_SIZE;
    const worldH = this.rows * TILE_SIZE;
    const viewWorldW = this.viewW / this.scale;
    const viewWorldH = this.viewH / this.scale;

    let wantX = this.px * TILE_SIZE + TILE_SIZE / 2 - viewWorldW / 2;
    let wantY = this.py * TILE_SIZE + TILE_SIZE / 2 - viewWorldH / 2;

    if (viewWorldW >= worldW) {
      wantX = (worldW - viewWorldW) / 2;
    } else {
      wantX = Math.max(0, Math.min(worldW - viewWorldW, wantX));
    }

    if (this.town.scene?.interior) {
      // Sobra espaço em cima, para a barra do topo não esconder a parede do fundo
      const top = -Math.max(100 / this.scale, (viewWorldH - worldH) / 2);
      wantY = Math.max(top, Math.min(Math.max(top, worldH - viewWorldH), wantY - 2 * TILE_SIZE));
    } else if (viewWorldH >= worldH) {
      wantY = (worldH - viewWorldH) / 2;
    } else {
      wantY = Math.max(0, Math.min(worldH - viewWorldH, wantY));
    }

    this.camX = this.snap(wantX);
    this.camY = this.snap(wantY);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.town.scene?.interior ? '#17121f' : '#183f5e';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.camX, -this.camY);

    const tiles = getBiomeTiles(this.town.biome);
    const animFrame = Math.floor(this.elapsed * 2) % 2;

    // 1. Camada de terreno
    if (this.scene) {
      const { ground } = this.scene;
      const tide = [0, 1, 2, 1][Math.floor(this.elapsed * 1.6) % 4];
      ctx.drawImage(ground[tide], 0, 0, this.cols * TILE_SIZE, this.rows * TILE_SIZE);
    }
    for (let y = 0; y < this.rows && !this.scene; y++) {
      const row = this.town.grid[y];
      for (let x = 0; x < this.cols; x++) {
        const ch = row[x] ?? '.';
        let key: TileKey = CHAR_TO_TILE[ch] ?? 'grass';
        if (ch === '~') key = animFrame === 0 ? 'water0' : 'water1';
        if (ch === 'f') key = animFrame === 0 ? 'flower0' : 'flower1';
        ctx.drawImage(tiles[key], x * TILE_SIZE, y * TILE_SIZE);
      }
    }

    // 2. Entidades ordenadas por Y (depth sort estilo Pokémon DS)
    const entities: Array<{ y: number; draw: (ctx: CanvasRenderingContext2D, time: number) => void }> = [...(this.scene?.objects ?? [])];

    // Setas animadas nas saídas de rota
    const arrowBob = Math.round(Math.sin(this.elapsed * 5) * 1.5);
    for (const ex of this.town.exits) {
      const door = isOpenDoor(this.town, ex.x, ex.y);
      if (isExitSealed(ex, this.save)) {
        entities.push({
          y: ex.y,
          draw: () => {
            ctx.save();
            ctx.translate(ex.x * TILE_SIZE, ex.y * TILE_SIZE);
            ctx.scale(0.5, 0.5);
            if (ex.seal?.look === 'cavalete') drawRoadblock(ctx);
            else drawStoneSlab(ctx);
            ctx.restore();
          },
        });
        continue;
      }
      const side = !door && (ex.x === 0 || ex.x === this.cols - 1);
      if (side) {
        const left = ex.x === 0;
        ctx.fillStyle = 'rgba(255, 224, 130, 0.92)';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(left ? '◀' : '▶', ex.x * TILE_SIZE + TILE_SIZE / 2 + (left ? arrowBob : -arrowBob), ex.y * TILE_SIZE + 11);
        continue;
      }
      const up = door || ex.y === 0;
      if (!up && ex.y !== this.rows - 1) continue;
      const tx = ex.x * TILE_SIZE + TILE_SIZE / 2;
      const ty = up ? (door ? (ex.y + 1) * TILE_SIZE : 0) + 11 + arrowBob : ex.y * TILE_SIZE + 12 - arrowBob;
      const draw = (): void => {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.92)';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(up ? '▲' : '▼', tx, ty);
      };
      // A da porta fica por cima do degrau da casa, mas atrás de quem passa
      if (door) entities.push({ y: ex.y + 0.5, draw });
      else draw();
    }

    // Baús de DP pixel art
    for (const chest of this.town.chests ?? []) {
      const opened = this.save.openedChests.includes(chest.id);
      entities.push({
        y: chest.y,
        draw: () => {
          if (this.scene) {
            this.scene.drawChest(ctx, chest.x, chest.y, opened);
            return;
          }
          const cx = chest.x * TILE_SIZE + 2;
          const cy = chest.y * TILE_SIZE + 3;
          // Sombra
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(cx + 1, cy + 10, 10, 2);
          // Contorno
          ctx.fillStyle = '#1b1410';
          ctx.fillRect(cx, cy, 12, 11);
          if (opened) {
            ctx.fillStyle = '#5c4028';
            ctx.fillRect(cx + 1, cy + 5, 10, 5);
            ctx.fillStyle = '#3b2616';
            ctx.fillRect(cx + 1, cy + 2, 10, 3);
          } else {
            ctx.fillStyle = '#c27b1c';
            ctx.fillRect(cx + 1, cy + 1, 10, 9);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(cx + 1, cy + 1, 10, 3);
            ctx.fillRect(cx + 5, cy + 4, 2, 3);
            if (animFrame === 0) {
              ctx.fillStyle = '#fff9d6';
              ctx.fillRect(cx + 2, cy - 2, 2, 2);
            }
          }
        },
      });
    }

    for (const { spot, look } of this.pickups.filter((p) => !p.spot.hidden && p.look !== 'concha')) entities.push({ y: spot.y, draw: () => this.drawPickup(spot.x, spot.y, look) });

    // Jogador
    entities.push({
      y: this.py,
      draw: () => {
        // Um ciclo completo de caminhada a cada dois tiles
        const half = WALK_FRAMES / 2;
        const inStep = Math.min(half - 1, Math.floor(this.moveProgress * half));
        const walkFrame = this.idleTime > 0.05 ? null : (this.walkToggle ? 0 : half) + inStep;
        if (this.facing === 'up') this.drawLine();
        this.drawCharacter('player', this.facing, this.px, this.py, walkFrame);
        if (this.facing !== 'up') this.drawLine();
      },
    });

    // Vendedor da loja
    if (this.town.shopKeeper) {
      const sk = this.town.shopKeeper;
      entities.push({
        y: sk.y,
        draw: () => {
          this.drawCharacter('shop', 'down', sk.x, sk.y, null);
          if (this.wanted.has(LINA_ID)) this.drawBalloon(sk.x, sk.y, 'pedido');
        },
      });
    }

    // NPCs figurantes (dicas e lore)
    for (const w of this.walkers) {
      const x = w.fromX + (w.x - w.fromX) * w.progress;
      const y = w.fromY + (w.y - w.fromY) * w.progress;
      entities.push({
        y,
        draw: () => {
          const half = WALK_FRAMES / 2;
          const frame = w.progress < 1 ? (w.toggle ? 0 : half) + Math.min(half - 1, Math.floor(w.progress * half)) : null;
          this.drawCharacter(folkSheet(w.person), w.facing, x, y, frame);
          const duel = getResidentDuel(w.person.id, this.save);
          const challenge = duel !== null && !this.save.defeatedNpcs.includes(duel.id);
          this.drawBalloon(x, y, this.wanted.has(w.person.id) ? 'pedido' : challenge ? 'desafio' : 'conversa');
        },
      });
    }

    // NPCs duelistas
    for (const npc of this.town.npcs) {
      const defeated = this.save.defeatedNpcs.includes(npc.id);
      entities.push({
        y: npc.y,
        draw: () => {
          this.drawCharacter(npc.id, npc.facing, npc.x, npc.y, null);

          if (this.wanted.has(npc.id)) this.drawBalloon(npc.x, npc.y, 'pedido');
          else if (!defeated) this.drawBalloon(npc.x, npc.y, isDuelLocked(npc.id, this.save) ? 'conversa' : 'desafio');
        },
      });
    }

    if (this.town.nodeId === 'santuario-sombrio' && this.save.badges.length >= 8 && !this.save.defeatedNpcs.includes('aurel-santuario')) {
      entities.push({ y: 8, draw: () => this.drawRift() });
    }

    entities.sort((a, b) => a.y - b.y);
    for (const e of entities) e.draw(ctx, this.elapsed);
    if (this.scene && this.town.biome === 'forest') this.drawFallingLeaves();
    if (this.town.scene?.interior === 'gruta') this.drawDarkness();
    this.drawDaylight();
    // Têm luz própria: ficam por cima do escuro
    for (const { spot, look } of this.pickups) if (look === 'concha') this.drawPickup(spot.x, spot.y, look);

    ctx.restore();
    this.callbacks.onFrame?.(this.town.nodeId, this.px, this.py, this.elapsed);
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    this.render();
    this.rafId = window.requestAnimationFrame(this.loop);
  };
}
