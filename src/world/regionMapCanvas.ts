/**
 * Mapa da Região 2D estilo Pokémon (`arq/map.jfif`) desenhado em Canvas 2D.
 * Usado no modal `[M]` para mostrar todas as 10 cidades, rotas e viagem rápida.
 */

import { isNodeUnlocked, type SaveData } from '../game/progress.ts';
import { getNodeById, WORLD_EDGES, WORLD_NODES, type WorldNodeDef } from './worldData.ts';

interface MappedPos {
  node: WorldNodeDef;
  px: number;
  py: number;
}

export class RegionMapCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly save: SaveData;
  private readonly onSelect: (node: WorldNodeDef) => void;
  private hoveredId: string | null = null;
  private positions: MappedPos[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    save: SaveData,
    onSelect: (node: WorldNodeDef) => void,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.save = save;
    this.onSelect = onSelect;
    this.computePositions();
    this.bind();
    this.draw();
  }

  private computePositions(): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const minX = -19;
    const maxX = 19;
    const minZ = -13;
    const maxZ = 13;

    this.positions = WORLD_NODES.map((node) => ({
      node,
      px: ((node.x - minX) / (maxX - minX)) * (w - 80) + 40,
      py: ((node.z - minZ) / (maxZ - minZ)) * (h - 70) + 35,
    }));
  }

  private findPos(id: string): MappedPos | undefined {
    return this.positions.find((p) => p.node.id === id);
  }

  private pickAt(clientX: number, clientY: number): MappedPos | undefined {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((clientY - rect.top) / rect.height) * this.canvas.height;
    return this.positions.find((p) => Math.hypot(p.px - x, p.py - y) <= 22);
  }

  private bind(): void {
    this.canvas.addEventListener('pointermove', (e) => {
      const hit = this.pickAt(e.clientX, e.clientY);
      const next = hit ? hit.node.id : null;
      if (next !== this.hoveredId) {
        this.hoveredId = next;
        this.canvas.style.cursor = hit ? 'pointer' : 'default';
        this.draw();
      }
    });
    this.canvas.addEventListener('click', (e) => {
      const hit = this.pickAt(e.clientX, e.clientY);
      if (hit) {
        this.onSelect(hit.node);
      }
    });
  }

  private isArenaCleared(nodeId: string): boolean {
    const map: Record<string, string> = {
      'floresta-lamina': 'lamina',
      'torre-sombras': 'arcana',
      'pico-dragoes': 'dragao',
      'cidadela-ferro': 'aco',
      'porto-mares': 'ondas',
      'cratera-rubra': 'chama',
      'ruinas-douradas': 'solar',
      'santuario-sombrio': 'eclipse',
    };
    const b = map[nodeId];
    return b ? this.save.badges.includes(b) : false;
  }

  public draw(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Oceano azul estilo mapa Pokémon
    ctx.fillStyle = '#3395c9';
    ctx.fillRect(0, 0, w, h);

    // Grade sutil do oceano
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Silhueta do continente verde (estilo arq/map.jfif)
    ctx.fillStyle = '#c8b37b';
    ctx.beginPath();
    ctx.roundRect(42, 30, w - 84, h - 60, 46);
    ctx.fill();

    ctx.fillStyle = '#6ec473';
    ctx.beginPath();
    ctx.roundRect(52, 40, w - 104, h - 80, 40);
    ctx.fill();

    // Mancha de montanha no norte e areia no sul-leste
    ctx.fillStyle = '#9aa8b8';
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.19, 105, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e6cf94';
    ctx.beginPath();
    ctx.ellipse(w * 0.68, h * 0.8, 92, 44, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#a85a50';
    ctx.beginPath();
    ctx.ellipse(w * 0.86, h * 0.64, 62, 52, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Mar interno ao redor da Ilha do Grande Torneio
    const center = this.findPos('ilha-torneio');
    if (center) {
      ctx.fillStyle = '#3395c9';
      ctx.beginPath();
      ctx.ellipse(center.px, center.py, 76, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9c58d';
      ctx.beginPath();
      ctx.ellipse(center.px, center.py, 44, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7ad685';
      ctx.beginPath();
      ctx.ellipse(center.px, center.py, 36, 27, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotas brancas com contorno escuro (igual ao estilo de `arq/map.jfif`)
    for (const e of WORLD_EDGES) {
      const a = this.findPos(e.from);
      const b = this.findPos(e.to);
      if (!a || !b) continue;
      const na = getNodeById(e.from)!;
      const nb = getNodeById(e.to)!;
      const open = isNodeUnlocked(na, this.save) && isNodeUnlocked(nb, this.save);

      ctx.strokeStyle = '#1b2736';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();

      ctx.strokeStyle = open ? '#f7f9fc' : '#8592a1';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
    }

    // Nós quadrados estilo cidades Pokémon
    for (const p of this.positions) {
      const unlocked = isNodeUnlocked(p.node, this.save);
      const isCurrent = this.save.currentNodeId === p.node.id;
      const cleared =
        p.node.id === 'porto-inicial'
          ? this.save.defeatedNpcs.includes('novato-leo')
          : p.node.id === 'ilha-torneio'
            ? this.save.defeatedNpcs.includes('campeao-orion')
            : this.isArenaCleared(p.node.id);
      const size = isCurrent || p.node.id === this.hoveredId ? 22 : 18;

      ctx.fillStyle = '#1b2430';
      ctx.fillRect(p.px - size / 2 - 2, p.py - size / 2 - 2, size + 4, size + 4);

      if (!unlocked) ctx.fillStyle = '#6c7785';
      else if (cleared) ctx.fillStyle = '#ffd166';
      else if (p.node.hasShop) ctx.fillStyle = '#3b82f6';
      else ctx.fillStyle = '#e04f5f';

      ctx.fillRect(p.px - size / 2, p.py - size / 2, size, size);

      if (isCurrent) {
        ctx.strokeStyle = '#ffe680';
        ctx.lineWidth = 3;
        ctx.strokeRect(p.px - size / 2 - 5, p.py - size / 2 - 5, size + 10, size + 10);
      }

      // Nome legível
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 18, 28, 0.85)';
      ctx.fillText(p.node.name, p.px + 1, p.py - size / 2 - 6);
      ctx.fillStyle = unlocked ? '#ffffff' : '#cbd5e1';
      ctx.fillText(p.node.name, p.px, p.py - size / 2 - 7);
    }
  }
}
