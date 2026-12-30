/**
 * Mapa dos arredores (`[M]`): o mundo de `areaData.ts` pintado com a arte do jogo.
 * Arrastar move, a roda aproxima e cada lugar responde ao mouse.
 */

import type { SaveData } from '../game/progress.ts';
import { AREA_COLS, AREA_PLACES, AREA_ROWS, AREA_TITLES, AREA_ZONES, composeArea, getClouded, isZoneClosed, placeRect, type AreaPlace, type AreaRect } from './areaData.ts';
import { paintTownScene } from './townScene.ts';

export interface AreaAtlas {
  /** 32 px por tile */
  full: HTMLCanvasElement;
  /** 16 px por tile, para o mapa afastado e o minimapa */
  half: HTMLCanvasElement;
}

let atlas: Promise<AreaAtlas> | null = null;

/** Pinta o mapa uma vez só; as próximas chamadas reaproveitam. */
export function loadAreaAtlas(): Promise<AreaAtlas> {
  atlas ??= paintTownScene(composeArea())
    .then((full) => {
      const half = document.createElement('canvas');
      half.width = full.width / 2;
      half.height = full.height / 2;
      const ctx = half.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(full, 0, 0, half.width, half.height);
      return { full, half };
    })
    .catch((err: unknown) => {
      atlas = null;
      throw err;
    });
  return atlas;
}

const FONT = "'Jersey 15', system-ui, sans-serif";
const INK = '#2b2440';
const GOLD = '#e9a93c';
const PAPER = '#fff6e2';
const MAX_ZOOM = 30;

/** Nuvem em pixels grandes, com barriga sombreada */
export function makeCloud(seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [64, 36];
  const ctx = canvas.getContext('2d')!;
  const puffs = Array.from({ length: 6 }, (_, i) => [9 + i * 9, 20 - Math.abs(Math.sin(seed * 3 + i * 1.7)) * 7, 8 + Math.abs(Math.cos(seed + i * 2.3)) * 4]);
  for (const [color, dy, shrink] of [['#a9bcd8', 3, 0], ['#dbe6f4', 0, 0], ['#ffffff', -2, 3]] as const) {
    ctx.fillStyle = color;
    for (const [x, y, r] of puffs) {
      const size = r - shrink;
      for (let row = -Math.floor(size); row < size; row++) {
        const half = Math.round(Math.sqrt(Math.max(0, size * size - row * row)));
        ctx.fillRect(Math.round(x) - half, Math.round(y + dy) + row, half * 2, 1);
      }
    }
  }
  return canvas;
}

export interface AreaMapOptions {
  save: SaveData;
  /** Em tiles do mapa grande */
  player: { x: number; y: number } | null;
  face: HTMLCanvasElement | null;
  objective: { x: number; y: number };
  selected: AreaPlace | null;
  onSelect(place: AreaPlace): void;
}

export class AreaMapCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly opts: AreaMapOptions;
  private readonly clouds = [1, 2, 3].map(makeCloud);
  private readonly clouded: AreaRect[];
  private image: AreaAtlas | null = null;
  private failed = false;
  private hovered: AreaPlace | null = null;
  private selected: AreaPlace | null;
  /** Centro da vista em tiles e pixels de tela por tile */
  private cx: number;
  private cy: number;
  private zoom = 0;
  private w = 0;
  private h = 0;
  private drag: { x: number; y: number; moved: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement, opts: AreaMapOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.opts = opts;
    this.selected = opts.selected;
    this.clouded = getClouded(opts.save);
    const start = opts.player ?? opts.objective;
    [this.cx, this.cy] = [start.x + 0.5, start.y + 0.5];
    loadAreaAtlas()
      .then((image) => (this.image = image))
      .catch((err: unknown) => {
        this.failed = true;
        console.warn(err);
      });
    this.bind();
    window.requestAnimationFrame(this.loop);
  }

  /** Aproxima ou afasta, mantendo o ponto (em pixels da tela) no lugar */
  public zoomBy(factor: number, sx = this.w / 2, sy = this.h / 2): void {
    const before = this.toTile(sx, sy);
    this.zoom = Math.max(this.minZoom(), Math.min(MAX_ZOOM, this.zoom * factor));
    const after = this.toTile(sx, sy);
    this.cx += before.x - after.x;
    this.cy += before.y - after.y;
    this.clampView();
  }

  public centerOnPlayer(): void {
    const at = this.opts.player ?? this.opts.objective;
    [this.cx, this.cy] = [at.x + 0.5, at.y + 0.5];
    this.zoom = Math.max(this.zoom, this.w / AREA_COLS);
    this.clampView();
  }

  private minZoom(): number {
    return Math.min(this.w / AREA_COLS, this.h / AREA_ROWS);
  }

  private toTile(sx: number, sy: number): { x: number; y: number } {
    return { x: (sx - this.w / 2) / this.zoom + this.cx, y: (sy - this.h / 2) / this.zoom + this.cy };
  }

  private toScreen(x: number, y: number): [number, number] {
    return [Math.round((x - this.cx) * this.zoom + this.w / 2), Math.round((y - this.cy) * this.zoom + this.h / 2)];
  }

  private clampView(): void {
    const fit = (v: number, view: number, size: number): number => (view >= size ? size / 2 : Math.max(view / 2, Math.min(size - view / 2, v)));
    this.cx = fit(this.cx, this.w / this.zoom, AREA_COLS);
    this.cy = fit(this.cy, this.h / this.zoom, AREA_ROWS);
  }

  private placeAt(sx: number, sy: number): AreaPlace | null {
    const { x, y } = this.toTile(sx, sy);
    const inside = (r: AreaRect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    return AREA_PLACES.find((p) => inside(placeRect(p)) && !isZoneClosed(p.zone, this.opts.save)) ?? null;
  }

  private bind(): void {
    const { canvas } = this;
    const local = (e: MouseEvent): [number, number] => {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    canvas.addEventListener('pointermove', (e) => {
      const { drag } = this;
      if (drag) {
        const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        this.cx -= dx / this.zoom;
        this.cy -= dy / this.zoom;
        this.clampView();
        this.drag = { x: e.clientX, y: e.clientY, moved: true };
        canvas.style.cursor = 'grabbing';
        return;
      }
      this.hovered = this.placeAt(...local(e));
      canvas.style.cursor = this.hovered ? 'pointer' : 'grab';
    });
    canvas.addEventListener('pointerup', (e) => {
      const click = this.drag && !this.drag.moved;
      this.drag = null;
      canvas.style.cursor = 'grab';
      const place = click ? this.placeAt(...local(e)) : null;
      if (!place) return;
      this.selected = place;
      this.opts.onSelect(place);
    });
    canvas.addEventListener('pointercancel', () => (this.drag = null));
    canvas.addEventListener('pointerleave', () => (this.hovered = null));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18, ...local(e));
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (e) => {
      const step = 60 / this.zoom;
      const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (move) {
        this.cx += move[0];
        this.cy += move[1];
        this.clampView();
      } else if (e.key === '+' || e.key === '=') this.zoomBy(1.25);
      else if (e.key === '-') this.zoomBy(0.8);
      else return;
      e.preventDefault();
    });
  }

  /** Acompanha o tamanho na tela e a densidade de pixels */
  private fitCanvas(): void {
    const { canvas } = this;
    const dpr = window.devicePixelRatio || 1;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (w !== this.w || h !== this.h || canvas.width !== Math.round(w * dpr)) {
      [this.w, this.h] = [w, h];
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      // Abre com a largura toda à vista
      this.zoom = Math.max(this.minZoom(), this.zoom || Math.max(w / AREA_COLS, 9));
      this.clampView();
    }
    this.ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }

  private readonly loop = (now: number): void => {
    if (!this.canvas.isConnected) return;
    if (this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0) {
      this.fitCanvas();
      this.draw(now / 1000);
    }
    window.requestAnimationFrame(this.loop);
  };

  private draw(time: number): void {
    const { ctx, w, h, zoom, image } = this;
    ctx.fillStyle = '#1b1630';
    ctx.fillRect(0, 0, w, h);
    if (!image) {
      drawLabel(this.ctx, this.failed ? 'Não deu para desenhar o mapa. Rode "npm run sync:lpc".' : 'Abrindo o mapa…', w / 2, h / 2, 22);
      return;
    }
    const src = zoom * (window.devicePixelRatio || 1) > 16 ? image.full : image.half;
    const [left, top] = this.toScreen(0, 0);
    const [mapW, mapH] = [Math.round(AREA_COLS * zoom), Math.round(AREA_ROWS * zoom)];
    // De longe, o mapa vira uma folha emoldurada
    ctx.fillStyle = GOLD;
    ctx.fillRect(left - 4, top - 4, mapW + 8, mapH + 8);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, left, top, mapW, mapH);

    for (const place of new Set([this.selected, this.hovered])) if (place) this.drawFocus(placeRect(place), place === this.hovered, time);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, mapW, mapH);
    ctx.clip();
    this.drawClouds(time);
    ctx.restore();
    this.drawNames();
    this.drawObjective(time);
    this.drawPlayer(time);
    if (this.hovered) this.drawNameOf(this.hovered, 20);
  }

  /** Cantoneiras em volta do lugar apontado */
  private drawFocus(r: AreaRect, hot: boolean, time: number): void {
    const { ctx, zoom } = this;
    const [x, y] = this.toScreen(r.x, r.y);
    const [w, h] = [Math.round(r.w * zoom), Math.round(r.h * zoom)];
    const pad = hot ? 2 + Math.round((Math.sin(time * 6) + 1) * 1.5) : 2;
    if (hot) {
      ctx.fillStyle = 'rgba(255, 246, 200, 0.2)';
      ctx.fillRect(x, y, w, h);
    }
    const arm = Math.min(16, Math.round(Math.min(w, h) / 3));
    for (const [color, t] of [[INK, 5], [hot ? '#ffe08a' : PAPER, 3]] as const) {
      const o = pad + (t === 5 ? 1 : 0);
      const extra = t === 5 ? 2 : 0;
      ctx.fillStyle = color;
      for (const [px, py, sx, sy] of [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1], [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]]) {
        ctx.fillRect(sx > 0 ? px : px - arm - extra, sy > 0 ? py : py - t, arm + extra, t);
        ctx.fillRect(sx > 0 ? px : px - t, sy > 0 ? py : py - arm - extra, t, arm + extra);
      }
    }
  }

  private drawClouds(time: number): void {
    const { ctx, zoom } = this;
    ctx.imageSmoothingEnabled = false;
    const puff = (i: number, x: number, y: number, size: number): void => {
      const [sx, sy] = this.toScreen(x + Math.sin(time * 0.25 + i * 1.9) * 0.6, y + Math.sin(time * 0.4 + i) * 0.2);
      ctx.drawImage(this.clouds[i % 3], sx, sy, Math.round(size * zoom), Math.round((size * zoom * 36) / 64));
    };
    for (const r of this.clouded) {
      let i = 0;
      for (let y = r.y - 2; y < r.y + r.h - 1; y += 3) {
        for (let x = r.x - 3 + (i % 2) * 3; x < r.x + r.w - 2; x += 6) puff(i++, x, y, 11);
        i++;
      }
    }
    // Duas nuvens soltas atravessam o céu, com a sombra no chão
    for (const [i, y, speed] of [[0, 34, 0.7], [1, 66, 0.5]]) {
      const x = ((time * speed + i * 50) % (AREA_COLS + 24)) - 14;
      ctx.globalAlpha = 0.72;
      puff(i, x, y, 10);
      ctx.globalAlpha = 1;
    }
  }

  private drawNames(): void {
    const { save } = this.opts;
    // De longe só cabem os nomes das regiões
    if (this.zoom >= 9) for (const p of AREA_PLACES) if (p !== this.hovered && p.zone !== 'mirante') this.drawNameOf(p, 15);
    for (const t of AREA_TITLES) {
      const at = AREA_ZONES[t.zone];
      const [x, y] = this.toScreen(at.x + t.x, at.y + t.y);
      drawLabel(this.ctx, isZoneClosed(t.zone, save) ? '???' : t.name, x, y, this.zoom >= 9 ? 22 : 17, 'regiao');
    }
  }

  private drawNameOf(place: AreaPlace, size: number): void {
    const r = placeRect(place);
    const [x, y] = this.toScreen(r.x + r.w / 2, place.nameOnTop ? r.y : r.y + r.h);
    drawLabel(this.ctx, place.name, x, place.nameOnTop ? y - 6 : y + 4, size);
  }

  private drawObjective(time: number): void {
    const { objective } = this.opts;
    const [x, y] = this.toScreen(objective.x + 0.5, objective.y + 0.5);
    drawStar(this.ctx, x, y - 6 - Math.round(Math.abs(Math.sin(time * 3)) * 7), 3);
  }

  private drawPlayer(time: number): void {
    const { player, face } = this.opts;
    if (!player) return;
    const [x, y] = this.toScreen(player.x + 0.5, player.y + 0.5);
    drawFaceToken(this.ctx, face, x, y - Math.round((Math.sin(time * 4) + 1) * 1.5), 19);
  }
}

const LABELS = {
  lugar: { edge: 0, back: PAPER, text: INK },
  regiao: { edge: 2, back: '#9a3150', text: PAPER },
  fechado: { edge: 0, back: '#5b5573', text: '#e4dff0' },
} as const;

/** Plaquinha de papel; as regiões levam a faixa vinho e as bloqueadas ficam cinza, com cadeado */
export function drawLabel(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, size: number, kind: keyof typeof LABELS = 'lugar'): void {
  const { edge, back, text: color } = LABELS[kind];
  const lock = kind === 'fechado' ? 14 : 0;
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.ceil(ctx.measureText(text).width) + 12 + edge * 6 + lock;
  const h = size + 4 + edge * 2;
  const [x, y] = [Math.round(cx - w / 2), Math.round(cy - h / 2)];
  ctx.fillStyle = INK;
  ctx.fillRect(x - 2, y, w + 4, h);
  ctx.fillRect(x, y - 2, w, h + 4);
  ctx.fillStyle = GOLD;
  if (edge) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = back;
  ctx.fillRect(x + edge, y + edge, w - edge * 2, h - edge * 2);
  if (lock) {
    const top = y + Math.round(h / 2) - 5;
    ctx.fillStyle = GOLD;
    ctx.fillRect(x + 6, top + 4, 9, 7);
    ctx.fillRect(x + 7, top, 2, 4);
    ctx.fillRect(x + 12, top, 2, 4);
    ctx.fillRect(x + 8, top - 1, 5, 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(cx + lock / 2), y + h / 2 - 1);
}

const STAR = [
  '.....#.....', '....#o#....', '....#o#....', '#####o#####', '#ooooooooo#', '.#ooooooo#.', '..#ooooo#..', '..#ooooo#..', '.#ooo#ooo#.', '.#o##.##o#.', '.##.....##.',
];

/** Estrela do objetivo, em pixels de tamanho `px` */
export function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, px: number): void {
  const [left, top] = [Math.round(cx - 5.5 * px), Math.round(cy - 5.5 * px)];
  STAR.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      ctx.fillStyle = ch === '#' ? INK : y < 5 ? '#ffe08a' : '#f5b83d';
      ctx.fillRect(left + x * px, top + y * px, px, px);
    }),
  );
}

/** Rosto do jogador numa ficha redonda */
export function drawFaceToken(ctx: CanvasRenderingContext2D, face: HTMLCanvasElement | null, cx: number, cy: number, r: number): void {
  const disc = (radius: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  disc(r + 2, INK);
  disc(r, GOLD);
  disc(r - 3, '#8fd0e8');
  if (!face) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  const size = r * 2;
  ctx.drawImage(face, Math.round(cx - size / 2), Math.round(cy - size / 2 + 1), size, size);
  ctx.restore();
}
