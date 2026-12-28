/**
 * Minimapa ao vivo da região exibido no canto da tela em `/mapa.html`.
 * Mostra todas as cidades, rotas e um marcador pulsante em tempo real na posição do jogador.
 */

import { isNodeUnlocked, type SaveData } from '../game/progress.ts';
import { getTownMap, MAP_ROWS } from './townMaps.ts';
import { getNodeById, WORLD_EDGES, WORLD_NODES } from './worldData.ts';

export class MinimapCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  private mapCoord(x: number, z: number): { px: number; py: number } {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const minX = -19;
    const maxX = 19;
    const minZ = -13;
    const maxZ = 13;
    return {
      px: ((x - minX) / (maxX - minX)) * (w - 28) + 14,
      py: ((z - minZ) / (maxZ - minZ)) * (h - 24) + 12,
    };
  }

  public render(
    save: SaveData,
    activeZoneId: string,
    playerTileY: number,
    timeSec: number,
  ): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Oceano
    ctx.fillStyle = '#0d263d';
    ctx.fillRect(0, 0, w, h);

    // Silhueta continental simplificada
    ctx.fillStyle = '#1b4738';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.44, h * 0.41, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 200, 148, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rotas
    for (const edge of WORLD_EDGES) {
      const a = getNodeById(edge.from);
      const b = getNodeById(edge.to);
      if (!a || !b) continue;
      const pa = this.mapCoord(a.x, a.z);
      const pb = this.mapCoord(b.x, b.z);
      const bothUnlocked = isNodeUnlocked(a, save) && isNodeUnlocked(b, save);
      ctx.strokeStyle = bothUnlocked ? 'rgba(235, 214, 152, 0.78)' : 'rgba(120, 140, 160, 0.35)';
      ctx.lineWidth = bothUnlocked ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(pa.px, pa.py);
      ctx.lineTo(pb.px, pb.py);
      ctx.stroke();
    }

    // Nós das cidades
    for (const node of WORLD_NODES) {
      const p = this.mapCoord(node.x, node.z);
      const unlocked = isNodeUnlocked(node, save);
      ctx.fillStyle = unlocked ? node.color : '#475569';
      ctx.beginPath();
      ctx.arc(p.px, p.py, node.id === activeZoneId ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = unlocked ? '#0f172a' : '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Marcador pulsante do jogador
    let marker: { px: number; py: number } | null = null;
    const city = getNodeById(activeZoneId);
    if (city) {
      marker = this.mapCoord(city.x, city.z);
    } else {
      const zone = getTownMap(activeZoneId);
      if (zone.routeBetween) {
        const a = getNodeById(zone.routeBetween[0]);
        const b = getNodeById(zone.routeBetween[1]);
        if (a && b) {
          const pa = this.mapCoord(a.x, a.z);
          const pb = this.mapCoord(b.x, b.z);
          const t = Math.max(0, Math.min(1, 1 - playerTileY / (MAP_ROWS - 1)));
          marker = {
            px: pa.px + (pb.px - pa.px) * t,
            py: pa.py + (pb.py - pa.py) * t,
          };
        }
      }
    }
    if (!marker) {
      const fallback = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];
      marker = this.mapCoord(fallback.x, fallback.z);
    }

    const pulse = (timeSec * 1.4) % 1;
    ctx.strokeStyle = `rgba(120, 240, 255, ${(1 - pulse) * 0.9})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(marker.px, marker.py, 5 + pulse * 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(marker.px, marker.py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}
