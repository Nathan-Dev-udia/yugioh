/**
 * Engine Overworld 2D Pixel Art estilo Pokémon HeartGold/SoulSilver (Canvas 2D puro).
 * - Movimento tile-a-tile suave (WASD / Setas)
 * - Parceiro Kuriboh seguindo 1 tile atrás (igual ao Pokémon parceiro no HGSS)
 * - Interação com E / Espaço / Enter OU clique direto em NPCs, placas, loja e saídas
 * - Balãozinho de emoção sobre o Kuriboh ao interagir com ele
 */

import { isNodeUnlocked, type SaveData } from '../game/progress.ts';
import { DEFAULT_APPEARANCE, type Appearance } from '../character/appearance.ts';
import { composeSheet, drawFrame, WALK_FRAMES } from '../character/characterSprite.ts';
import { NPC_APPEARANCES } from './npcAppearances.ts';
import { getKuribohSprite, getNpcSprite, getPlayerSprite, type Facing } from './pixelSprites.ts';
import { getBiomeTiles, TILE_SIZE, type TileKey } from './pixelTiles.ts';
import {
  getTownMap,
  isPropAt,
  isSolidTile,
  isWalkable,
  TOWN_MAPS,
  type MapChest,
  type MapNpcSpawn,
  type MapShopKeeper,
  type MapSign,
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
  | { kind: 'chest'; chest: MapChest }
  | { kind: 'locked_exit'; targetName: string; requiresBadges: number }
  | { kind: 'enter_exit'; targetNodeId: string; fromZoneId: string }
  | { kind: 'kuriboh' };

export interface OverworldCallbacks {
  onInteract(event: InteractionEvent): void;
  /** Início de um passo, com a letra do tile de destino */
  onStep?(tile: string): void;
  onFrame?(zoneId: string, px: number, py: number, timeSec: number): void;
}

const CHAR_TO_TILE: Record<string, TileKey> = {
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
};

export class OverworldEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: OverworldCallbacks;
  private save: SaveData;
  private town: TownMapDef;
  /** Cenário LPC da cidade atual; `null` usa os tiles procedurais */
  private scene: TownScene | null = null;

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
  /** Tempo parado: evita um quadro de "parado" entre dois passos seguidos */
  private idleTime = 1;
  private walkToggle = false;

  // Parceiro Kuriboh (segue 1 tile atrás)
  private kx = 10;
  private ky = 7;
  private kStartX = 10;
  private kStartY = 7;
  private kTargetX = 10;
  private kTargetY = 7;
  private emoteTimer = 0;
  private emoteText = '♥';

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
    this.town = getTownMap(save.currentNodeId);
    this.placeAtSpawn(this.town.spawn.x, this.town.spawn.y);
    this.loadScene();

    this.loadSheet('player', save.player?.appearance ?? DEFAULT_APPEARANCE);
    for (const [id, look] of Object.entries(NPC_APPEARANCES)) this.loadSheet(id, look);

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
    if (!town.scene) return;
    buildTownScene(town)
      .then((scene) => {
        if (this.town === town) this.scene = scene;
      })
      .catch((err: unknown) => console.warn(err));
  }

  /** Encaixa na grade de pixels da tela, para o movimento não tremer nem borrar. */
  private snap(value: number): number {
    return Math.round(value * this.scale) / this.scale;
  }

  private loadSheet(id: string, appearance: Appearance): void {
    composeSheet(appearance)
      .then((sheet) => this.sheets.set(id, sheet))
      .catch((err: unknown) => console.warn(err));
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
  private drawBalloon(tileX: number, tileY: number, kind: 'conversa' | 'desafio'): void {
    const ctx = this.ctx;
    const x = tileX * TILE_SIZE + 2;
    const y = tileY * TILE_SIZE - 27 + (Math.sin(this.elapsed * 4) > 0 ? 0.5 : 0);
    const rect = (dx: number, dy: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx / 2, y + dy / 2, w / 2, h / 2);
    };
    const [paper, ink] = kind === 'desafio' ? ['#ffd166', '#9a3150'] : ['#fff6e2', '#2b2440'];
    rect(1, 0, 22, 18, '#2b2440');
    rect(0, 1, 24, 16, '#2b2440');
    rect(9, 18, 6, 2, '#2b2440');
    rect(11, 20, 2, 2, '#2b2440');
    rect(2, 2, 20, 14, paper);
    rect(11, 16, 2, 3, paper);
    if (kind === 'desafio') {
      rect(10, 4, 4, 6, ink);
      rect(10, 12, 4, 3, ink);
    } else {
      for (const dx of [5, 10, 15]) rect(dx, 8, 3, 3, ink);
    }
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
  }

  public getActiveZoneId(): string {
    return this.town.nodeId;
  }

  public getPlayerPos(): { x: number; y: number } {
    return { x: this.px, y: this.py };
  }

  public getFacing(): Facing {
    return this.facing;
  }

  /** Volta a um ponto salvo; recusa se ele não existe mais ou está ocupado. */
  public restorePosition(nodeId: string, x: number, y: number, facing: Facing): void {
    const town = TOWN_MAPS[nodeId];
    if (!town || !isWalkable(town, x, y) || town.exits.some((ex) => ex.x === x && ex.y === y)) return;
    this.loadTown(nodeId, { x, y, facing });
  }

  /** Altura do jogador na tela, em pixels */
  public getPlayerScreenY(): number {
    return (this.py * TILE_SIZE - this.camY) * this.scale;
  }

  public loadTown(nodeId: string, spawnOverride?: { x: number; y: number; facing?: Facing }): void {
    this.town = getTownMap(nodeId);
    const sp = spawnOverride ?? this.town.spawn;
    this.placeAtSpawn(sp.x, sp.y);
    this.facing = spawnOverride?.facing ?? 'down';
    this.loadScene();
    this.resize();
  }

  private placeAtSpawn(x: number, y: number): void {
    this.px = this.startX = this.targetX = x;
    this.py = this.startY = this.targetY = y;
    this.moveProgress = 1;
    // Posiciona Kuriboh logo abaixo ou acima se for sólido
    const kyTry = y + 1 < this.rows && !this.isBlocked(x, y + 1) ? y + 1 : Math.max(0, y - 1);
    this.kx = this.kStartX = this.kTargetX = x;
    this.ky = this.kStartY = this.kTargetY = kyTry;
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

  private findTownsfolkAt(x: number, y: number): MapTownsfolk | undefined {
    return this.town.townsfolk?.find((t) => t.x === x && t.y === y);
  }

  private findSignAt(x: number, y: number): MapSign | undefined {
    return this.town.signs.find((s) => s.x === x && s.y === y);
  }

  private findChestAt(x: number, y: number): MapChest | undefined {
    return this.town.chests?.find((c) => c.x === x && c.y === y);
  }

  private isShopAt(x: number, y: number): boolean {
    return !!this.town.shopKeeper && this.town.shopKeeper.x === x && this.town.shopKeeper.y === y;
  }

  private isBlocked(x: number, y: number): boolean {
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
      this.callbacks.onInteract({ kind: 'townsfolk', person });
      return;
    }
    if (this.isShopAt(tx, ty) && this.town.shopKeeper) {
      this.callbacks.onInteract({ kind: 'shop', shop: this.town.shopKeeper });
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
    if (this.interactDoorAt(tx, ty)) {
      return;
    }
    if (tx === Math.round(this.kx) && ty === Math.round(this.ky)) {
      this.triggerKuribohEmote();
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
    const fx = Math.round(this.targetX) + dx;
    const fy = Math.round(this.targetY) + dy;

    const npc = this.findNpcAt(fx, fy);
    if (npc) {
      this.callbacks.onInteract({ kind: 'npc', npcId: npc.id });
      return;
    }
    const person = this.findTownsfolkAt(fx, fy);
    if (person) {
      this.callbacks.onInteract({ kind: 'townsfolk', person });
      return;
    }
    if (this.isShopAt(fx, fy) && this.town.shopKeeper) {
      this.callbacks.onInteract({ kind: 'shop', shop: this.town.shopKeeper });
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
    if (this.interactDoorAt(fx, fy)) {
      return;
    }
    if (fx === Math.round(this.kTargetX) && fy === Math.round(this.kTargetY)) {
      this.triggerKuribohEmote();
      return;
    }
  }

  private triggerKuribohEmote(): void {
    const emotes = ['♥', '^_^', '♪', '!'];
    this.emoteText = emotes[Math.floor(Math.random() * emotes.length)];
    this.emoteTimer = 1.6;
    this.callbacks.onInteract({ kind: 'kuriboh' });
  }

  private tryUseExit(targetNodeId: string): void {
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
    this.kStartX = this.kx;
    this.kStartY = this.ky;
    this.kTargetX = this.px;
    this.kTargetY = this.py;
    this.moveProgress = 0;
    this.walkToggle = !this.walkToggle;
    this.walkStep = this.walkToggle ? 1 : 2;
    this.callbacks.onStep?.(this.getCharAt(nx, ny));
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.idleTime = this.moveProgress < 1 ? 0 : this.idleTime + dt;
    if (this.emoteTimer > 0) {
      this.emoteTimer = Math.max(0, this.emoteTimer - dt);
    }

    if (this.moveProgress < 1) {
      const speed = this.keys.has('shift') ? 9.2 : 5.8;
      this.moveProgress = Math.min(1, this.moveProgress + dt * speed);
      this.px = this.startX + (this.targetX - this.startX) * this.moveProgress;
      this.py = this.startY + (this.targetY - this.startY) * this.moveProgress;
      this.kx = this.kStartX + (this.kTargetX - this.kStartX) * this.moveProgress;
      this.ky = this.kStartY + (this.kTargetY - this.kStartY) * this.moveProgress;

      if (this.moveProgress >= 1) {
        this.px = this.targetX;
        this.py = this.targetY;
        this.kx = this.kTargetX;
        this.ky = this.kTargetY;
        this.walkStep = 0;
        const exit = this.town.exits.find((ex) => ex.x === this.px && ex.y === this.py);
        if (exit) {
          this.tryUseExit(exit.targetNodeId);
        }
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

    if (viewWorldH >= worldH) {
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
    ctx.fillStyle = '#183f5e';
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
      if (ex.y === 0 || ex.y === this.rows - 1) {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.92)';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const tx = ex.x * TILE_SIZE + TILE_SIZE / 2;
        const ty = ex.y === 0 ? 11 + arrowBob : ex.y * TILE_SIZE + 12 - arrowBob;
        ctx.fillText(ex.y === 0 ? '▲' : '▼', tx, ty);
      }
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

    // Kuriboh parceiro
    entities.push({
      y: this.ky,
      draw: () => {
        const kSprite = getKuribohSprite(animFrame as 0 | 1);
        const dx = this.snap(this.kx * TILE_SIZE);
        const dy = this.snap(this.ky * TILE_SIZE);
        ctx.drawImage(kSprite, dx, dy, TILE_SIZE, TILE_SIZE);

        // Balãozinho de emoção estilo HGSS
        if (this.emoteTimer > 0) {
          const bx = dx + 1;
          const by = dy - 13;
          ctx.fillStyle = '#1b2430';
          ctx.fillRect(bx - 1, by - 1, 16, 12);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx, by, 14, 10);
          ctx.fillStyle = '#e04f5f';
          ctx.font = 'bold 8px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(this.emoteText, bx + 7, by + 8);
        }
      },
    });

    // Jogador
    entities.push({
      y: this.py,
      draw: () => {
        // Um ciclo completo de caminhada a cada dois tiles
        const half = WALK_FRAMES / 2;
        const inStep = Math.min(half - 1, Math.floor(this.moveProgress * half));
        const walkFrame = this.idleTime > 0.05 ? null : (this.walkToggle ? 0 : half) + inStep;
        this.drawCharacter('player', this.facing, this.px, this.py, walkFrame);
      },
    });

    // Vendedor da loja
    if (this.town.shopKeeper) {
      const sk = this.town.shopKeeper;
      entities.push({
        y: sk.y,
        draw: () => {
          this.drawCharacter('shop', 'down', sk.x, sk.y, null);
        },
      });
    }

    // NPCs figurantes (dicas e lore)
    for (const person of this.town.townsfolk ?? []) {
      entities.push({
        y: person.y,
        draw: () => {
          this.drawCharacter(NPC_APPEARANCES[person.id] ? person.id : (person.spriteId ?? 'novato-leo'), person.facing, person.x, person.y, null);
          this.drawBalloon(person.x, person.y, 'conversa');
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

          if (!defeated) this.drawBalloon(npc.x, npc.y, 'desafio');
        },
      });
    }

    entities.sort((a, b) => a.y - b.y);
    for (const e of entities) e.draw(ctx, this.elapsed);
    if (this.scene && this.town.biome === 'forest') this.drawFallingLeaves();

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
