/**
 * Aba "Região" do mapa: o continente pintado em `regionArt.ts`, com as cidades,
 * o jogador e o objetivo por cima. O que está bloqueado fica sob a névoa.
 */

import { isNodeUnlocked, type SaveData } from '../game/progress.ts';
import { drawFaceToken, drawLabel, drawStar, makeCloud } from './areaMapCanvas.ts';
import { drawCompass, nodePoint, paintRegion, REGION_H, REGION_ROUTES, REGION_W, routePoint } from './regionArt.ts';
import { getTownMap } from './townMaps.ts';
import { WORLD_NODES, type WorldNodeDef } from './worldData.ts';

/** Abaixo disso os nomes se atropelam: em tela pequena o mapa desliza */
const MIN_ZOOM = 2;
/** Ampliação guardada em pixels inteiros, para o desenho não ficar irregular ao ajustar à tela */
const SHARP = 4;

let painted: HTMLCanvasElement | null = null;

function getPainting(): HTMLCanvasElement {
  if (painted) return painted;
  painted = document.createElement('canvas');
  painted.width = REGION_W * SHARP;
  painted.height = REGION_H * SHARP;
  const ctx = painted.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(paintRegion(), 0, 0, painted.width, painted.height);
  return painted;
}

export interface RegionMapOptions {
  save: SaveData;
  /** Cidade ou rota em que o jogador está */
  zone: string;
  /** Altura dele no mapa, em tiles: na rota, diz quanto já andou */
  playerY: number;
  face: HTMLCanvasElement | null;
  objectiveId: string;
  selected: WorldNodeDef;
  onSelect(node: WorldNodeDef): void;
}

export class RegionMapCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly opts: RegionMapOptions;
  private readonly player: readonly [number, number];
  private readonly clouds = [4, 5, 6].map(makeCloud);
  private selected: WorldNodeDef;
  private hovered: WorldNodeDef | null = null;
  private zoom = 0;
  private w = 0;
  private h = 0;
  /** Canto do mapa na tela */
  private left = 0;
  private top = 0;
  private drag: { x: number; y: number; moved: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement, opts: RegionMapOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.opts = opts;
    this.selected = opts.selected;
    const route = REGION_ROUTES.find((r) => r.id === opts.zone);
    this.player = route ? routePoint(route, Math.max(0, Math.min(1, 1 - opts.playerY / (getTownMap(route.id).grid.length - 1)))) : nodePoint(opts.zone);
    this.bind();
    window.requestAnimationFrame(this.loop);
  }

  private toScreen([x, y]: readonly [number, number]): [number, number] {
    return [Math.round(this.left + x * this.zoom), Math.round(this.top + y * this.zoom)];
  }

  private nodeAt(e: MouseEvent): WorldNodeDef | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - this.left) / this.zoom;
    const y = (e.clientY - rect.top - this.top) / this.zoom;
    return (
      WORLD_NODES.find((n) => {
        const [nx, ny] = nodePoint(n.id);
        return Math.abs(x - nx) < 26 && y > ny - 35 && y < ny + 20;
      }) ?? null
    );
  }

  private bind(): void {
    const { canvas } = this;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    canvas.addEventListener('pointermove', (e) => {
      const { drag } = this;
      if (drag) {
        const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        this.left += dx;
        this.top += dy;
        this.clampView();
        this.drag = { x: e.clientX, y: e.clientY, moved: true };
        return;
      }
      this.hovered = this.nodeAt(e);
      canvas.style.cursor = this.hovered ? 'pointer' : 'default';
    });
    canvas.addEventListener('pointerup', (e) => {
      const node = this.drag && !this.drag.moved ? this.nodeAt(e) : null;
      this.drag = null;
      if (node) this.select(node);
    });
    canvas.addEventListener('pointercancel', () => (this.drag = null));
    canvas.addEventListener('pointerleave', () => (this.hovered = null));
    // Setas percorrem as cidades na ordem da jornada
    canvas.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = WORLD_NODES.indexOf(this.selected) + step;
      const node = WORLD_NODES[(i + WORLD_NODES.length) % WORLD_NODES.length];
      this.select(node);
      this.centerOn(nodePoint(node.id));
    });
  }

  private select(node: WorldNodeDef): void {
    this.selected = node;
    this.opts.onSelect(node);
  }

  private centerOn([x, y]: readonly [number, number]): void {
    this.left = this.w / 2 - x * this.zoom;
    this.top = this.h / 2 - y * this.zoom;
    this.clampView();
  }

  private clampView(): void {
    const fit = (v: number, view: number, size: number): number => (view >= size ? (view - size) / 2 : Math.max(view - size, Math.min(0, v)));
    this.left = fit(this.left, this.w, REGION_W * this.zoom);
    this.top = fit(this.top, this.h, REGION_H * this.zoom);
  }

  private readonly loop = (now: number): void => {
    const { canvas } = this;
    if (!canvas.isConnected) return;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (w > 0 && h > 0) {
      const dpr = window.devicePixelRatio || 1;
      if (w !== this.w || h !== this.h || canvas.width !== Math.round(w * dpr)) {
        [this.w, this.h] = [w, h];
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        this.zoom = Math.max(MIN_ZOOM, Math.min(w / REGION_W, h / REGION_H));
        this.centerOn(this.player);
      }
      this.ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      this.draw(now / 1000);
    }
    window.requestAnimationFrame(this.loop);
  };

  private draw(time: number): void {
    const { ctx, zoom, w, h } = this;
    const { save } = this.opts;
    ctx.fillStyle = '#2a6c9e';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(getPainting(), this.left, this.top, REGION_W * zoom, REGION_H * zoom);
    this.drawOpenRoutes(time);
    this.drawSmoke(time);
    const [compassX, compassY] = this.toScreen([24, 24]);
    drawCompass(ctx, compassX, compassY, Math.max(1, Math.round(zoom / 1.6)));

    // A névoa cobre as cidades bloqueadas, sem esconder a silhueta
    ctx.imageSmoothingEnabled = false;
    WORLD_NODES.forEach((node, i) => {
      if (isNodeUnlocked(node, save)) return;
      const [x, y] = nodePoint(node.id);
      for (const [k, dx, dy] of [[0, -38, -30], [1, -8, -22], [2, -36, -10], [0, -10, -4]]) {
        const [sx, sy] = this.toScreen([x + dx + Math.sin(time * 0.4 + i * 2 + k) * 3, y + dy]);
        ctx.globalAlpha = 0.62;
        ctx.drawImage(this.clouds[k], sx, sy, Math.round(46 * zoom), Math.round(26 * zoom));
      }
      ctx.globalAlpha = 1;
    });

    for (const node of new Set([this.selected, this.hovered])) if (node) this.drawFocus(node, node === this.hovered, time);
    const small = zoom < 2.2 ? 15 : 17;
    for (const node of WORLD_NODES) {
      const [x, y] = this.toScreen(nodePoint(node.id));
      const open = isNodeUnlocked(node, save);
      drawLabel(ctx, node.name, x, y + 17 * zoom, node === this.hovered ? small + 3 : small, open ? 'regiao' : 'fechado');
    }
    const [gx, gy] = this.toScreen(nodePoint(this.opts.objectiveId));
    drawStar(ctx, gx + 20 * zoom, gy - 28 * zoom - Math.round(Math.abs(Math.sin(time * 3)) * 6), 3);
    const [px, py] = this.toScreen(this.player);
    drawFaceToken(ctx, this.opts.face, px, py - Math.round((Math.sin(time * 4) + 1) * 1.5), 19);
  }

  /** Tracinhos claros correm pelas estradas já abertas */
  private drawOpenRoutes(time: number): void {
    const { ctx, zoom } = this;
    const { save } = this.opts;
    const isOpen = (id: string): boolean => WORLD_NODES.some((n) => n.id === id && isNodeUnlocked(n, save));
    ctx.fillStyle = '#fffbe6';
    for (const route of REGION_ROUTES) {
      if (!isOpen(route.from) || !isOpen(route.to)) continue;
      for (let i = 0; i < 9; i++) {
        const t = (i + ((time * 0.5) % 1)) / 9;
        if (t < 0.16 || t > 0.84) continue;
        const [x, y] = this.toScreen(routePoint(route, t));
        ctx.fillRect(x - zoom / 2, y - zoom / 2, zoom * 1.4, zoom * 1.4);
      }
    }
  }

  /** Fumaça do vulcão */
  private drawSmoke(time: number): void {
    const { ctx, zoom } = this;
    const [x, y] = nodePoint('cratera-rubra');
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.22 + i / 5) % 1;
      const size = Math.round((3 + t * 6) * zoom);
      const [sx, sy] = this.toScreen([x + Math.sin(t * 5 + i) * 3 + t * 7, y - 26 - t * 26]);
      ctx.fillStyle = `rgba(84, 70, 88, ${(1 - t) * 0.6})`;
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    }
  }

  private drawFocus(node: WorldNodeDef, hot: boolean, time: number): void {
    const { ctx, zoom } = this;
    const [nx, ny] = nodePoint(node.id);
    const pad = hot ? 1 + Math.round((Math.sin(time * 6) + 1) * 1.5) : 0;
    const [x0, y0] = this.toScreen([nx - 27, ny - 37]);
    const [x1, y1] = this.toScreen([nx + 27, ny + 12]);
    const arm = Math.round(7 * zoom);
    for (const [grow, t, color] of [[2, 6, '#2b2440'], [0, 3, hot ? '#ffe08a' : '#fff6e2']] as const) {
      ctx.fillStyle = color;
      for (const [x, y, sx, sy] of [[x0 - pad, y0 - pad, 1, 1], [x1 + pad, y0 - pad, -1, 1], [x0 - pad, y1 + pad, 1, -1], [x1 + pad, y1 + pad, -1, -1]]) {
        const [ox, oy] = [x - sx * (grow / 2 + 0.5 * (grow ? 1 : 0)), y - sy * (grow / 2 + 0.5 * (grow ? 1 : 0))];
        ctx.fillRect(sx > 0 ? ox : ox - arm - grow, sy > 0 ? oy : oy - t, arm + grow, t);
        ctx.fillRect(sx > 0 ? ox : ox - t, sy > 0 ? oy : oy - arm - grow, t, arm + grow);
      }
    }
  }
}
