/**
 * Fim de duelo: em vez de um cartão sobre o tabuleiro, volta ao lugar do mapa onde o
 * duelo aconteceu, com o jogador e o oponente em cena.
 */
import '../styles/duelEnd.css';
import { DEFAULT_APPEARANCE, type Appearance } from '../character/appearance.ts';
import { composeSheet, drawFrame } from '../character/characterSprite.ts';
import type { NpcDuelistDef } from '../duel/npcs.ts';
import { NPC_APPEARANCES } from '../world/npcAppearances.ts';
import { drawGround } from './duelBackdrop.ts';
import type { Facing } from '../world/pixelSprites.ts';
import { TILE_SIZE } from '../world/pixelTiles.ts';
import { getTownMap, isWalkable, type TownMapDef } from '../world/townMaps.ts';
import { buildTownScene, type TownScene } from '../world/townScene.ts';

export interface DuelEndInfo {
  title: string;
  /** Cores e pose: só muda o clima da cena */
  won: boolean;
  /** Empate: ninguém comemora, ninguém fala e não anoitece */
  draw?: boolean;
  reason: string;
  npc: Pick<NpcDuelistDef, 'id' | 'name' | 'nodeId' | 'quotePlayerWin' | 'quotePlayerLose'> | null;
  /** Duelo marcado em outro lugar: usa o ponto do mapa deste duelista */
  place?: string;
  /** Ganho além dos DP, como a capa de um torneio */
  prize?: string | null;
  /** Mapa usado quando não há NPC */
  nodeId: string;
  appearance: Appearance | null;
  /** `null` quando a contagem de turnos não diz nada, como nos desafios */
  turn: number | null;
  lp: number;
  /** `null` quando o duelo não vale DP (tutorial ou só assistindo) */
  rewardDp: number | null;
  totalDp: number;
  badge: string | null;
  exit: { label: string; href: string };
  /** `null` quando não dá para repetir */
  againLabel: string | null;
  onAgain: () => void;
}

interface Spot {
  x: number;
  y: number;
}

/** Um passo da cena, em segundos desde a abertura */
const TURN_AT = 0.9;
const COUNT_MS = 900;

let close: (() => void) | null = null;

export function closeDuelEnd(): void {
  close?.();
  close = null;
}

const formatDp = (value: number): string => value.toLocaleString('pt-BR');

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

/** Lugar do jogador: de lado para o oponente sempre que couber, para os dois rostos aparecerem. */
function placePlayer(town: TownMapDef, foe: Spot): Spot {
  const options = [[-2, 0], [2, 0], [-1, 0], [1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of options) {
    const spot = { x: foe.x + dx, y: foe.y + dy };
    if (isWalkable(town, spot.x, spot.y)) return spot;
  }
  return town.spawn;
}

function facingTo(from: Spot, to: Spot): Facing {
  if (from.x !== to.x) return from.x < to.x ? 'right' : 'left';
  return from.y < to.y ? 'down' : 'up';
}

function startScene(canvas: HTMLCanvasElement, info: DuelEndInfo): () => void {
  const ctx = canvas.getContext('2d')!;
  const town = getTownMap(info.npc?.nodeId ?? info.nodeId);
  const foe = info.npc ? ([...town.npcs, ...(town.townsfolk ?? [])].find((n) => n.id === (info.place ?? info.npc!.id)) ?? null) : null;
  const player = foe ? placePlayer(town, foe) : town.spawn;

  const cols = town.grid[0].length;
  const rows = town.grid.length;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const started = performance.now();
  let scene: TownScene | null = null;
  let playerSheet: HTMLCanvasElement | null = null;
  let foeSheet: HTMLCanvasElement | null = null;
  let raf = 0;
  let stopped = false;

  const draw = (now: number): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // O relógio do primeiro quadro pode ser anterior à abertura da cena
    const time = still ? TURN_AT : Math.max(0, now - started) / 1000;
    // Escala par, como no mapa: cada pixel da arte ocupa um número inteiro de pixels da tela
    const scale = 2 * Math.max(2, Math.round(Math.min(width / 300, height / 230)));
    const snap = (v: number): number => Math.round(v * scale) / scale;
    const clamp = (want: number, view: number, world: number): number =>
      snap(view >= world ? (world - view) / 2 : Math.max(0, Math.min(world - view, want)));

    const midX = ((foe ? (foe.x + player.x) / 2 : player.x) + 0.5) * TILE_SIZE;
    const midY = (foe ? (foe.y + player.y) / 2 : player.y) * TILE_SIZE;
    const viewW = width / scale;
    const viewH = height / scale;
    const camX = clamp(midX - viewW / 2, viewW, cols * TILE_SIZE);
    // Os personagens ficam entre a faixa do título e a caixa de fala
    const camY = clamp(midY - viewH * 0.46, viewH, rows * TILE_SIZE);

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#183f5e';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    drawGround(ctx, town, scene, time);

    const person = (sheet: HTMLCanvasElement | null, spot: Spot, facing: Facing, hop: number): void => {
      if (!sheet) return;
      const x = spot.x * TILE_SIZE;
      const y = spot.y * TILE_SIZE;
      ctx.fillStyle = 'rgba(15, 25, 35, 0.28)';
      ctx.fillRect(x + 3, y + 13, 10, 2);
      ctx.fillRect(x + 4, y + 12, 8, 4);
      drawFrame(ctx, sheet, facing, null, x - 8, snap(y - 17 - hop), 32);
    };

    // Quem venceu se vira para a câmera e dá dois pulinhos
    const turned = time >= TURN_AT;
    const hopTime = time - TURN_AT;
    const hop = !still && turned && hopTime < 0.7 ? Math.abs(Math.sin((hopTime / 0.35) * Math.PI)) * 5 : 0;
    const playerWon = info.won;
    const foeWon = !info.won && !info.draw;
    const entities = [...(scene?.objects ?? [])];
    entities.push({
      y: player.y,
      draw: () =>
        person(playerSheet, player, (turned && playerWon) || !foe ? 'down' : facingTo(player, foe), playerWon ? hop : 0),
    });
    if (foe) {
      entities.push({
        y: foe.y,
        draw: () => person(foeSheet, foe, turned && foeWon ? 'down' : facingTo(foe, player), foeWon ? hop : 0),
      });
    }
    entities.sort((a, b) => a.y - b.y);
    for (const entity of entities) entity.draw(ctx, time);
    ctx.restore();

    if (foeWon) {
      // Anoitece na derrota
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#6a64a8';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  const loop = (now: number): void => {
    if (stopped) return;
    draw(now);
    raf = window.requestAnimationFrame(loop);
  };

  const warn = (err: unknown): void => console.warn(err);
  if (town.scene) buildTownScene(town).then((built) => (scene = built)).catch(warn);
  composeSheet(info.appearance ?? DEFAULT_APPEARANCE, true).then((sheet) => (playerSheet = sheet)).catch(warn);
  if (info.npc && NPC_APPEARANCES[info.npc.id]) {
    composeSheet(NPC_APPEARANCES[info.npc.id], true).then((sheet) => (foeSheet = sheet)).catch(warn);
  }
  raf = window.requestAnimationFrame(loop);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(raf);
  };
}

/** Os DP ganhos passam para o total, como em um placar. */
function countUp(el: HTMLElement, from: number, to: number): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = formatDp(to);
    return;
  }
  el.textContent = formatDp(from);
  const start = performance.now() + TURN_AT * 1000;
  const step = (now: number): void => {
    if (!el.isConnected) return;
    const t = Math.max(0, Math.min(1, (now - start) / COUNT_MS));
    el.textContent = formatDp(Math.round(from + (to - from) * t));
    if (t < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}

export function showDuelEnd(info: DuelEndInfo): void {
  closeDuelEnd();

  const root = element('section', `duel-end ${info.draw ? 'draw' : info.won ? 'won' : 'lost'}`);
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'duel-end-title');

  const canvas = element('canvas', 'duel-end-scene');
  canvas.setAttribute('aria-hidden', 'true');

  const band = element('header', 'duel-end-band');
  const title = element('h2', '', info.title);
  title.id = 'duel-end-title';
  band.append(title, element('p', '', info.reason));

  const box = element('div', 'duel-end-box');
  if (info.npc && !info.draw) {
    const speech = element('div', 'duel-end-speech');
    speech.append(
      element('h3', '', info.npc.name),
      element('p', '', info.won ? info.npc.quotePlayerWin : info.npc.quotePlayerLose),
    );
    box.append(speech);
  }

  const score = element('dl', 'duel-end-score');
  const row = (label: string, value: string, className = ''): HTMLElement => {
    const line = element('div', className);
    const dd = element('dd', '', value);
    line.append(element('dt', '', label), dd);
    score.append(line);
    return dd;
  };
  if (info.prize) row('Prêmio', info.prize, 'badge-row');
  if (info.badge) row('Insígnia nova', info.badge, 'badge-row');
  if (info.rewardDp !== null) row('DP ganhos', `+${formatDp(info.rewardDp)}`, 'gain');
  const total = info.rewardDp !== null ? row('Seu total de DP', formatDp(info.totalDp)) : null;
  row('Seus LP no fim', formatDp(info.lp));
  if (info.turn !== null) row('Turnos', String(info.turn));
  box.append(score);

  const actions = element('div', 'duel-end-actions');
  const exit = element('a', 'duel-end-btn', info.exit.label);
  exit.href = info.exit.href;
  const again = element('button', 'duel-end-btn', info.againLabel ?? '');
  again.type = 'button';
  again.addEventListener('click', info.onAgain);
  // A ação mais provável vem primeiro: seguir viagem na vitória, tentar outra vez na derrota
  const [main, other] = info.won || info.againLabel === null ? [exit, again] : [again, exit];
  other.classList.add('ghost');
  actions.append(main);
  if (info.againLabel !== null) actions.append(other);

  const foot = element('div', 'duel-end-foot');
  foot.append(box, actions);
  root.append(canvas, band, foot);
  document.body.append(root);

  // O tabuleiro fica por baixo, fora do alcance do teclado
  const app = document.querySelector<HTMLElement>('#app');
  if (app) app.inert = true;
  const stop = startScene(canvas, info);
  if (total && info.rewardDp !== null) countUp(total, info.totalDp - info.rewardDp, info.totalDp);
  main.focus({ preventScroll: true });

  close = () => {
    stop();
    root.remove();
    if (app) app.inert = false;
  };
}
