/**
 * Cenas de invocação e de ataque, em um canvas por cima do duelo. Clique ou tecla pula.
 * A carta é sempre a estrela: os efeitos ficam atrás dela ou somem antes de ela parar.
 */

import type { CardDef } from '../cards/types.ts';
import { ATTACK_MS, entranceOf, SUMMON_MS, type Entrance } from './entrances.ts';
import { playMonsterStrike, playSceneFlip, playSceneReveal } from './sound.ts';
import {
  allSpriteSources,
  EXODIA_PIECE_CARDS,
  getMonsterSpriteScene,
  SPRITE_SHEETS,
  type MonsterSpriteSceneConfig,
  type SpriteSheetId,
} from './summonSprites.ts';
import type { PlayerId } from './types.ts';

const INK = '#1b1630';
const PAPER = '#fff6e2';
const RATIO = 268 / 391;

const images = new Map<string, HTMLImageElement>();

function getImage(src: string): HTMLImageElement {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return img;
}

/** Adianta a fonte, as artes das cartas e os sprites dos monstros principais. */
export function preloadScenes(sources: Iterable<string>): void {
  for (const src of sources) getImage(src);
  for (const src of allSpriteSources()) getImage(src);
  void document.fonts?.load("20px 'Jersey 15'");
}

/** Desenha um quadro de spritesheet em pixel art nítido, com âncora centralizada ou na base. */
function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheetId: SpriteSheetId,
  frameIndex: number,
  x: number,
  y: number,
  zoom: number,
  facing: 1 | -1,
  anchor: 'center' | 'bottom' = 'bottom',
  rotate = 0,
): boolean {
  const def = SPRITE_SHEETS[sheetId];
  const img = getImage(def.src);
  if (!img.complete || img.naturalWidth === 0) return false;
  const idx = Math.max(0, Math.min(def.frames - 1, Math.floor(frameIndex)));
  const dw = def.frameW * zoom;
  const dh = def.frameH * zoom;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (rotate) ctx.rotate(rotate);
  if (facing < 0) ctx.scale(-1, 1);
  const dy = anchor === 'bottom' ? -dh : -dh / 2;
  ctx.drawImage(
    img,
    idx * def.frameW, 0, def.frameW, def.frameH,
    Math.round(-dw / 2), Math.round(dy), Math.round(dw), Math.round(dh),
  );
  ctx.restore();
  return true;
}

/** Escolhe um quadro dentro de uma lista conforme o progresso `p` (0..1). */
function seqFrame(frames: readonly number[], p: number): number {
  const i = Math.min(frames.length - 1, Math.max(0, Math.floor(clamp01(p) * frames.length)));
  return frames[i];
}

/** Estende a Rajada Branca do Dragão Branco até a borda da tela sem corte seco. */
function drawBlueEyesBeamTail(
  stage: Stage,
  dragonX: number,
  dragonBottomY: number,
  zoom: number,
  facing: 1 | -1,
  beamFrame: number,
): void {
  const { ctx, w } = stage;
  const sheet = SPRITE_SHEETS.blueEyesBeam;
  const img = getImage(sheet.src);
  if (!img.complete || img.naturalWidth === 0) return;
  const idx = Math.max(0, Math.min(sheet.frames - 1, beamFrame));
  const segW = Math.max(4, Math.round(sheet.frameW * zoom));
  const segH = Math.max(4, Math.round(sheet.frameH * zoom));
  // O feixe sai da boca do Dragão Branco na borda direita da célula (frameW=140, centro=70)
  const startX = dragonX + facing * (SPRITE_SHEETS.blueEyes.frameW * 0.49 * zoom);
  const beamY = dragonBottomY - 47 * zoom;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  let cur = startX;
  for (let n = 0; n < 18; n++) {
    if (facing > 0 && cur > w + segW) break;
    if (facing < 0 && cur < -segW) break;
    const drawX = facing > 0 ? Math.round(cur) : Math.round(cur - segW);
    ctx.drawImage(
      img,
      idx * sheet.frameW, 0, sheet.frameW, sheet.frameH,
      drawX, Math.round(beamY - segH / 2), segW + 1, segH,
    );
    cur += facing * segW;
  }
  ctx.restore();
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** Progresso de 0 a 1 entre dois momentos da cena. */
const span = (t: number, from: number, to: number): number => clamp01((t - from) / (to - from));
const easeOut = (v: number): number => 1 - (1 - v) ** 3;
/** Sorteio fixo por índice: a mesma peça faz sempre o mesmo caminho. */
const rand = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Stage {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scale: number;
  calm: boolean;
}

let closeCurrent: (() => void) | null = null;

/** Abre o canvas, roda `draw` até `duration` e chama `onEnd` uma única vez. */
function runScene(
  duration: number,
  draw: (stage: Stage, t: number) => void,
  cues: [number, () => void][],
  onEnd: () => void,
): void {
  closeCurrent?.();
  const canvas = document.createElement('canvas');
  canvas.className = 'monster-scene';
  canvas.setAttribute('aria-hidden', 'true');
  const scale = Math.max(2, Math.floor(Math.min(window.innerWidth / 190, window.innerHeight / 200)));
  const w = Math.ceil(window.innerWidth / scale);
  const h = Math.ceil(window.innerHeight / scale);
  canvas.width = w * scale;
  canvas.height = h * scale;
  canvas.style.width = `${w * scale}px`;
  canvas.style.height = `${h * scale}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onEnd();
    return;
  }
  const stage: Stage = { ctx, w, h, scale, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
  const pending = [...cues];
  let started = -1;
  let frame = 0;
  let closed = false;

  const close = (): void => {
    if (closed) return;
    closed = true;
    closeCurrent = null;
    cancelAnimationFrame(frame);
    clearTimeout(guard);
    window.removeEventListener('keydown', skipKey, true);
    canvas.remove();
    onEnd();
  };
  const skipKey = (e: KeyboardEvent): void => {
    if (e.repeat || !['Enter', ' ', 'Escape'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  const tick = (now: number): void => {
    if (started < 0) started = now;
    const t = now - started;
    if (t >= duration) {
      close();
      return;
    }
    while (pending.length > 0 && t >= pending[0][0]) pending.shift()![1]();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    draw(stage, t);
    frame = requestAnimationFrame(tick);
  };

  // Com a aba escondida o navegador não desenha quadros; o duelo não pode ficar preso
  const guard = window.setTimeout(close, duration + 400);
  closeCurrent = close;
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    close();
  });
  window.addEventListener('keydown', skipKey, true);
  document.body.appendChild(canvas);
  frame = requestAnimationFrame(tick);
}

/** A carta com moldura, pronta para ser desenhada inteira ou em pedaços. */
interface CardPiece {
  source: HTMLCanvasElement;
  cw: number;
  ch: number;
  scale: number;
}

function makeCard(stage: Stage, def: CardDef, e: Entrance, height: number): CardPiece | null {
  const img = getImage(def.images.small ?? '/assets/card-back.jpg');
  if (!img.complete || img.naturalWidth === 0) return null;
  const ch = Math.round(height);
  const cw = Math.round(height * RATIO);
  const source = document.createElement('canvas');
  source.width = cw * stage.scale;
  source.height = ch * stage.scale;
  const c = source.getContext('2d')!;
  c.scale(stage.scale, stage.scale);
  c.fillStyle = INK;
  c.fillRect(0, 0, cw, ch);
  c.fillStyle = e.light;
  c.fillRect(1, 1, cw - 2, ch - 2);
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 3, 3, cw - 6, ch - 6);
  return { source, cw, ch, scale: stage.scale };
}

/** Desenha um pedaço (em unidades da carta) com o canto da carta em (x, y). */
function piece(
  ctx: CanvasRenderingContext2D,
  c: CardPiece,
  x: number,
  y: number,
  px: number,
  py: number,
  pw: number,
  ph: number,
): void {
  if (pw <= 0 || ph <= 0) return;
  ctx.drawImage(
    c.source,
    px * c.scale, py * c.scale, pw * c.scale, ph * c.scale,
    Math.round(x + px), Math.round(y + py), pw, ph,
  );
}

function whole(ctx: CanvasRenderingContext2D, c: CardPiece, cx: number, cy: number, size = 1, turn = 0): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  if (turn) ctx.rotate(turn);
  ctx.drawImage(c.source, (-c.cw * size) / 2, (-c.ch * size) / 2, c.cw * size, c.ch * size);
  ctx.restore();
}

function drawBackdrop({ ctx, w, h, calm }: Stage, e: Entrance, t: number, power: number, dir: number): void {
  ctx.globalAlpha = 0.88 * power;
  ctx.fillStyle = '#120e24';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = e.main;
  for (let i = 0; i < 12 + e.tier * 8; i++) {
    const k = i + e.seed;
    const len = 24 + rand(k) * 70;
    const travel = (rand(k + 80) * (w + len) + (calm ? 0 : t * (0.12 + rand(k + 40) * 0.3))) % (w + len);
    ctx.globalAlpha = (0.1 + rand(k + 9) * 0.2) * power;
    ctx.fillRect(
      Math.round(dir > 0 ? w - travel : travel - len),
      Math.round(h * 0.12 + rand(k + 20) * h * 0.66),
      Math.round(len),
      1 + (i % 3),
    );
  }
  ctx.globalAlpha = 1;
}

function drawBars({ ctx, w, h }: Stage, e: Entrance, power: number): void {
  const bar = Math.round(h * (0.04 + e.tier * 0.02) * easeOut(power));
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
  ctx.fillStyle = e.main;
  ctx.fillRect(0, bar, w, 1);
  ctx.fillRect(0, h - bar - 1, w, 1);
}

/** Placa com o nome, entrando pelo lado de quem jogou. */
function drawPlate({ ctx, w, h }: Stage, e: Entrance, name: string, line: string, enter: number, dir: number): void {
  if (enter <= 0) return;
  const shift = Math.round((1 - easeOut(enter)) * -dir * w);
  const y = Math.round(h * 0.82);
  let size = 24;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${size}px 'Jersey 15', sans-serif`;
  while (size > 12 && ctx.measureText(name).width > w - 24) {
    size -= 1;
    ctx.font = `${size}px 'Jersey 15', sans-serif`;
  }
  ctx.fillStyle = INK;
  ctx.fillRect(shift, y - 13, w, 38);
  ctx.fillStyle = e.main;
  ctx.fillRect(shift, y - 13, w, 2);
  ctx.fillRect(shift, y + 23, w, 2);
  ctx.fillStyle = PAPER;
  ctx.fillText(name, w / 2 + shift, y);
  ctx.font = "13px 'Jersey 15', sans-serif";
  ctx.fillStyle = e.light;
  ctx.fillText(line, w / 2 + shift, y + 15, w - 16);
}

function drawFlash({ ctx, w, h, calm }: Stage, color: string, alpha: number): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha * (calm ? 0.2 : 0.7);
  ctx.fillStyle = color;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  ctx.globalAlpha = 1;
}

/** Tremor que vai morrendo, em pixels inteiros. */
function shake({ ctx, calm }: Stage, t: number, from: number, length: number, force: number): void {
  const left = 1 - span(t, from, from + length);
  if (calm || t < from || left <= 0) return;
  const step = Math.floor(t / 35);
  ctx.translate(Math.round((rand(step) - 0.5) * 2 * force * left), Math.round((rand(step + 50) - 0.5) * 2 * force * left));
}

/** Traço grosso em degraus, como uma lâmina passando. */
function slash(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, p: number, thick: number, e: Entrance): void {
  if (p <= 0 || p >= 1) return;
  const head = easeOut(clamp01(p * 1.6));
  const tail = clamp01(p * 1.6 - 0.6);
  const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  // Uma passada por cor, para o miolo branco não ser coberto pelo passo seguinte
  for (const [grow, color] of [[1, e.main], [0.7, e.light], [0.4, '#ffffff']] as const) {
    ctx.fillStyle = color;
    for (let i = Math.floor(steps * tail); i < steps * head; i++) {
      const k = i / steps;
      const size = Math.max(1, Math.round(thick * grow * Math.sin(k * Math.PI)));
      ctx.fillRect(
        Math.round(x0 + (x1 - x0) * k) - size,
        Math.round(y0 + (y1 - y0) * k) - size,
        size * 2, size * 2,
      );
    }
  }
}

function bolt(ctx: CanvasRenderingContext2D, x: number, from: number, to: number, seed: number, e: Entrance): void {
  let at = x;
  for (let y = from; y < to; y += 9) {
    const next = x + (rand(seed + y) - 0.5) * 26;
    const left = Math.round(Math.min(at, next));
    const wide = Math.round(Math.abs(next - at)) + 3;
    ctx.fillStyle = e.main;
    ctx.fillRect(left - 1, Math.round(y) - 1, wide + 2, 5);
    ctx.fillRect(Math.round(next) - 1, Math.round(y), 5, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left, Math.round(y), wide, 3);
    ctx.fillRect(Math.round(next), Math.round(y), 3, 9);
    at = next;
  }
}

/** Partículas atrás da carta: cada tipo solta a sua. */
function drawAura({ ctx, calm }: Stage, e: Entrance, c: CardPiece, cx: number, cy: number, t: number): void {
  if (calm) return;
  const bottom = cy + c.ch / 2;
  const count = 18 + e.tier * 12;
  for (let i = 0; i < count; i++) {
    const k = i * 3 + e.seed;
    const life = (t / (700 + rand(k) * 600) + rand(k + 1)) % 1;
    const spread = (rand(k + 2) - 0.5) * (c.cw + 80);
    let x = cx + spread;
    let y = bottom - life * (c.ch + 14);
    let pw = 2;
    let ph = 2;
    if (e.kind === 'folhas' || e.kind === 'mergulho') {
      // Vento: atravessa na diagonal
      x = cx + e.side * (life - 0.5) * (c.cw + 130);
      y = cy + (rand(k + 2) - 0.5) * c.ch + Math.sin(life * 7 + i) * 7;
      pw = e.kind === 'folhas' ? 4 : 9;
      ph = e.kind === 'folhas' ? 3 : 1;
    } else if (e.kind === 'onda') {
      x += Math.sin(life * 9 + i) * 4;
      pw = ph = 2 + (i % 3);
    } else if (e.kind === 'chamas') {
      pw = ph = Math.max(1, Math.round(6 * (1 - life)));
    } else if (e.kind === 'sombra') {
      pw = ph = Math.max(2, Math.round(9 * (1 - life)));
    } else if (e.kind === 'blocos' || e.kind === 'garras') {
      // Pó que sobe pouco e assenta
      y = bottom - Math.sin(life * Math.PI) * 26;
      pw = ph = 2 + (i % 3);
    } else if (e.kind === 'luz' || e.kind === 'circulo') {
      ph = 5;
    }
    ctx.globalAlpha = (1 - life) * 0.9;
    ctx.fillStyle = i % 3 === 0 ? e.light : e.main;
    ctx.fillRect(Math.round(x), Math.round(y), pw, ph);
  }
  ctx.globalAlpha = 1;
}

/** Anel de blocos girando, com um quadrado dentro. */
function drawRing(ctx: CanvasRenderingContext2D, e: Entrance, cx: number, cy: number, radius: number, t: number, grow: number): void {
  const r = radius * easeOut(grow);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + t * 0.0012 * e.side;
    const size = i % 5 === 0 ? 5 : 2;
    ctx.fillStyle = i % 5 === 0 ? e.light : e.main;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), size, size);
  }
  ctx.fillStyle = e.main;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2 - t * 0.0009 * e.side;
    for (let i = 0; i < 22; i++) {
      const k = i / 22;
      const x = Math.cos(a) * (1 - k) + Math.cos(a + Math.PI / 2) * k;
      const y = Math.sin(a) * (1 - k) + Math.sin(a + Math.PI / 2) * k;
      ctx.fillRect(Math.round(cx + x * r * 0.88), Math.round(cy + y * r * 0.88), 2, 2);
    }
  }
}

/** A chegada da carta. `p` vai de 0 a 1; em 1 ela está inteira no lugar. */
function drawEntrance(stage: Stage, e: Entrance, c: CardPiece, cx: number, cy: number, p: number, t: number): void {
  const { ctx, w, h } = stage;
  const x = cx - c.cw / 2;
  const y = cy - c.ch / 2;
  const late = easeOut(span(p, 0.4, 1));

  switch (e.kind) {
    case 'corte': {
      // A lâmina passa e as duas metades da carta se juntam no corte
      const lean = 14 + rand(e.seed) * 26;
      const gap = (1 - late) * (w / 2 + c.cw);
      if (p > 0.35) {
        for (const half of [-1, 1]) {
          ctx.save();
          ctx.translate(Math.round(half * gap * e.side), Math.round(half * gap * 0.2));
          ctx.beginPath();
          const edge = half * e.side < 0 ? x - 60 : x + c.cw + 60;
          ctx.moveTo(edge, y - 60);
          ctx.lineTo(cx + lean, y - 60);
          ctx.lineTo(cx - lean, y + c.ch + 60);
          ctx.lineTo(edge, y + c.ch + 60);
          ctx.closePath();
          ctx.clip();
          piece(ctx, c, x, y, 0, 0, c.cw, c.ch);
          ctx.restore();
        }
      }
      slash(ctx, cx + lean * 3, -10, cx - lean * 3, h + 10, span(p, 0, 0.6), 6, e);
      break;
    }
    case 'garras': {
      // Três rasgos se abrem e mostram a carta por trás
      ctx.save();
      ctx.beginPath();
      const band = c.cw / 3;
      for (let i = 0; i < 3; i++) {
        const open = (band / 2 + 1) * easeOut(span(p, 0.25 + i * 0.12, 0.76 + i * 0.12));
        const mid = x + band * (i + 0.5);
        const tilt = (1 - late) * 22 * e.side;
        ctx.moveTo(mid - open + tilt, y);
        ctx.lineTo(mid + open + tilt, y);
        ctx.lineTo(mid + open - tilt, y + c.ch);
        ctx.lineTo(mid - open - tilt, y + c.ch);
        ctx.closePath();
      }
      ctx.clip();
      piece(ctx, c, x, y, 0, 0, c.cw, c.ch);
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const mid = x + band * (i + 0.5);
        slash(ctx, mid + 26 * e.side, y - 14, mid - 26 * e.side, y + c.ch + 14, span(p, i * 0.12, 0.5 + i * 0.12), 5, e);
      }
      break;
    }
    case 'circulo': {
      // A carta sobe de dentro do anel, linha por linha
      const shown = Math.round(c.ch * late);
      piece(ctx, c, x, y, 0, c.ch - shown, c.cw, shown);
      if (late > 0 && late < 1) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x - 8), Math.round(y + c.ch - shown - 1), c.cw + 16, 3);
      }
      break;
    }
    case 'luz': {
      // Uma coluna de luz se abre do meio para os lados
      const half = Math.round((c.cw / 2) * late);
      const beam = Math.round(3 + (c.cw / 2 + 12) * easeOut(span(p, 0, 0.7)));
      ctx.globalAlpha = 1 - span(p, 0.75, 1);
      ctx.fillStyle = e.main;
      ctx.fillRect(Math.round(cx - beam - 5), 0, beam * 2 + 10, h);
      ctx.fillStyle = e.light;
      ctx.fillRect(Math.round(cx - beam), 0, beam * 2, h);
      ctx.globalAlpha = 1;
      const from = Math.max(0, Math.round(c.cw / 2) - half);
      piece(ctx, c, x, y, from, 0, Math.min(half * 2, c.cw - from), c.ch);
      break;
    }
    case 'mergulho': {
      // Desce do alto em curva, maior que a tela, e freia no lugar
      const q = easeOut(p);
      const fromX = cx + e.side * w * 0.7;
      const px = fromX + (cx - fromX) * q;
      const py = -c.ch + (cy + c.ch) * Math.sin((q * Math.PI) / 2);
      for (let i = 3; i > 0 && p < 0.95; i--) {
        ctx.globalAlpha = 0.16 * i;
        ctx.fillStyle = e.main;
        ctx.fillRect(Math.round(px + e.side * i * 26 * (1 - q) - 14), Math.round(py - i * 34 * (1 - q) - c.ch / 2), 28, c.ch);
      }
      ctx.globalAlpha = 1;
      whole(ctx, c, px, py, 1 + (1 - q) * 0.9, (1 - q) * 0.55 * e.side);
      break;
    }
    case 'montagem': {
      // Faixas chegam pelos dois lados, travando de cima para baixo
      const rows = 9;
      const tall = Math.ceil(c.ch / rows);
      for (let i = 0; i < rows; i++) {
        const q = easeOut(span(p, i * 0.07, 0.4 + i * 0.07));
        const off = (1 - q) * (w / 2 + c.cw) * (i % 2 ? 1 : -1);
        const top = i * tall;
        if (q > 0) piece(ctx, c, x + off, y, 0, top, c.cw, Math.min(tall, c.ch - top));
      }
      if (p < 1) {
        ctx.fillStyle = e.light;
        ctx.fillRect(Math.round(x - 14), Math.round(y + c.ch * p), c.cw + 28, 2);
      }
      break;
    }
    case 'sombra':
    case 'blocos': {
      const cols = 6;
      const rows = 9;
      const pw = Math.ceil(c.cw / cols);
      const ph = Math.ceil(c.ch / rows);
      for (let i = 0; i < cols * rows; i++) {
        const px = (i % cols) * pw;
        const row = Math.floor(i / cols);
        const py = row * ph;
        const bw = Math.min(pw, c.cw - px);
        const bh = Math.min(ph, c.ch - py);
        const luck = rand(i + e.seed);
        if (e.kind === 'blocos') {
          // Empilha de baixo para cima
          const wait = ((rows - 1 - row) / rows) * 0.55 + luck * 0.12;
          const q = span(p, wait, wait + 0.33);
          if (q > 0) piece(ctx, c, x, y - (1 - q * q) * (h * 0.6 + py), px, py, bw, bh);
        } else {
          // A escuridão cobre e vai largando a carta aos pedaços
          const q = span(p, 0.25 + luck * 0.5, 0.45 + luck * 0.55);
          if (q > 0) piece(ctx, c, x, y, px, py, bw, bh);
          const size = Math.round(pw * 1.5 * easeOut(span(p, luck * 0.25, 0.25 + luck * 0.25)) * (1 - q));
          ctx.fillStyle = luck > 0.75 ? e.main : '#0a0714';
          ctx.fillRect(
            Math.round(x + px + (bw - size) / 2 + Math.sin(t / 90 + i) * 3),
            Math.round(y + py + (bh - size) / 2 - q * 14), size, size,
          );
        }
      }
      break;
    }
    case 'onda':
    case 'chamas': {
      // A parede sobe, cobre tudo e desce deixando a carta
      const falling = p > 0.5;
      const level = falling ? 1 - span(p, 0.5, 1) : easeOut(span(p, 0, 0.5));
      if (falling) piece(ctx, c, x, y, 0, 0, c.cw, c.ch);
      const wide = 6;
      for (let i = 0; i * wide < w; i++) {
        const wave = e.kind === 'onda'
          ? Math.sin(i * 0.35 + (t / 130) * e.side) * 9
          : (rand(i + Math.floor(t / 70) * 7) - 0.3) * 38;
        const tall = Math.round(level * (h + 40) + wave * Math.min(1, level * 4));
        if (tall <= 0) continue;
        ctx.fillStyle = e.light;
        ctx.fillRect(i * wide, h - tall, wide, tall);
        ctx.fillStyle = e.main;
        ctx.fillRect(i * wide, h - tall + 7, wide, tall);
        // Riscos claros e escuros dentro da parede
        for (let k = 0; k < 5; k++) {
          const luck = rand(i * 7 + k + e.seed);
          const down = 16 + ((luck * h + (t / 6) * (e.kind === 'chamas' ? -1 : 1) + h * 4) % h);
          ctx.fillStyle = k % 2 ? e.light : INK;
          ctx.globalAlpha = k % 2 ? 0.55 : 0.22;
          ctx.fillRect(i * wide, Math.round(h - tall + down), wide, e.kind === 'onda' ? 2 : 4 + Math.round(luck * 10));
        }
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'raio': {
      // Três raios caem; no último a carta já está lá
      const strikeNow = Math.min(2, Math.floor(p * 3));
      const inside = (p * 3) % 1;
      if (p > 0.66) piece(ctx, c, x, y, 0, 0, c.cw, c.ch);
      if (inside < 0.55 && p < 1) {
        const at = [cx - 70 * e.side, cx + 62 * e.side, cx][strikeNow];
        bolt(ctx, at, 0, cy + c.ch / 2, e.seed + strikeNow * 31, e);
        drawFlash(stage, e.light, (0.55 - inside) * 0.9);
      }
      break;
    }
    case 'folhas': {
      // Folhas em redemoinho enquanto a carta brota do chão
      const q = easeOut(span(p, 0.2, 1));
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy + c.ch / 2));
      ctx.scale(0.35 + 0.65 * q, q);
      ctx.drawImage(c.source, -c.cw / 2, -c.ch, c.cw, c.ch);
      ctx.restore();
      for (let i = 0; i < 46; i++) {
        const a = rand(i + e.seed) * 6.28 + p * 7 * e.side;
        const r = (20 + rand(i + 60) * 90) * (0.4 + p);
        ctx.globalAlpha = 1 - p * p;
        ctx.fillStyle = i % 3 === 0 ? e.light : e.main;
        ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.75), 5, 3);
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
}

/** Pentagrama dourado amplo e bem proporcionado para a invocação do Exodia. */
function drawExodiaPentagram(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  litEdges: number,
  glow: number,
  t: number,
): void {
  // 5 vértices da estrela (topo, dir-cima, dir-baixo, esq-baixo, esq-cima)
  const pts: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  ctx.save();
  // Círculo externo e interno do selo
  ctx.lineWidth = 2;
  ctx.strokeStyle = glow > 0.6 ? '#fef9c3' : '#eab308';
  ctx.globalAlpha = 0.35 + glow * 0.55;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.25 + glow * 0.45;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  // 5 linhas do pentagrama (ordem da estrela: 0->2->4->1->3->0)
  const order = [0, 2, 4, 1, 3, 0];
  const edges = Math.min(5, Math.max(0, litEdges));
  for (let i = 0; i < edges; i++) {
    const [x0, y0] = pts[order[i]];
    const [x1, y1] = pts[order[i + 1]];
    // Halo dourado
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45 + glow * 0.45;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // Miolo brilhante
    ctx.strokeStyle = glow > 0.75 ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.8 + glow * 0.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Pontos de luz nos vértices
  for (let i = 0; i < 5; i++) {
    const [vx, vy] = pts[i];
    const pulse = 2 + Math.sin(t / 110 + i) * 1;
    ctx.fillStyle = '#fef9c3';
    ctx.globalAlpha = 0.45 + glow * 0.5;
    ctx.fillRect(Math.round(vx - pulse), Math.round(vy - pulse), Math.round(pulse * 2), Math.round(pulse * 2));
  }
  ctx.restore();
}

/** Desenha uma carta em miniatura nítida (usada na montagem das 5 peças do Exodia). */
function drawMiniCard(
  ctx: CanvasRenderingContext2D,
  src: string,
  cx: number,
  cy: number,
  height: number,
  scale = 1,
  alpha = 1,
): void {
  const img = getImage(src);
  if (!img.complete || img.naturalWidth === 0) return;
  const ch = Math.round(height * scale);
  const cw = Math.round(ch * RATIO);
  const x = Math.round(cx - cw / 2);
  const y = Math.round(cy - ch / 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 2, y - 2, cw + 4, ch + 4);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x - 1, y - 1, cw + 2, ch + 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, cw, ch);
  ctx.restore();
}

/** Feixe dourado contínuo e poderoso do "Exodia, Obliterar!". */
function drawObliterateBeam(
  stage: Stage,
  originX: number,
  originY: number,
  dir: 1 | -1,
  p: number,
  t: number,
): void {
  if (p <= 0 || p >= 1) return;
  const { ctx, w } = stage;
  const reach = w * 1.15 * easeOut(span(p, 0, 0.24));
  const fade = 1 - span(p, 0.78, 1);
  const pulse = Math.sin(t / 32) * 3;
  const x0 = dir > 0 ? originX : originX - reach;

  ctx.save();
  // Camadas do feixe (halo âmbar -> ouro -> amarelo-claro -> miolo branco)
  const layers: [number, string, number][] = [
    [28 + pulse, '#ca8a04', 0.55],
    [20 + pulse * 0.7, '#facc15', 0.85],
    [13 + pulse * 0.4, '#fef08a', 0.95],
    [7, '#ffffff', 1],
  ];
  for (const [half, color, alpha] of layers) {
    const hHalf = Math.max(1, Math.round(half * fade));
    ctx.globalAlpha = alpha * fade;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x0), Math.round(originY - hHalf), Math.round(reach), hHalf * 2);
  }

  // Esfera de disparo incandescente nas mãos do Exodia
  const orbR = Math.round((20 + pulse) * fade);
  ctx.globalAlpha = 0.85 * fade;
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(Math.round(originX), Math.round(originY), orbR + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(Math.round(originX), Math.round(originY), Math.max(2, orbR - 4), 0, Math.PI * 2);
  ctx.fill();

  // Anéis de choque dourados correndo ao longo do feixe
  for (let i = 0; i < 4; i++) {
    const rp = ((p * 2.6 + i * 0.25) % 1);
    const rx = originX + dir * rp * reach;
    const ry = Math.round((24 + (1 - rp) * 10) * fade);
    ctx.globalAlpha = (1 - rp) * 0.85 * fade;
    ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(rx), Math.round(originY), 4, Math.max(2, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Brilho radial pixelado atrás do monstro durante a materialização. */
function drawEnergyBurst(
  { ctx, calm }: Stage,
  e: Entrance,
  cx: number,
  cy: number,
  radius: number,
  t: number,
  alpha: number,
): void {
  if (alpha <= 0) return;
  ctx.save();
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + (calm ? 0 : t * 0.0022 * e.side);
    const len = radius * (0.7 + 0.35 * ((i + Math.floor(t / 70)) % 2));
    ctx.globalAlpha = alpha * (i % 2 === 0 ? 0.45 : 0.25);
    ctx.fillStyle = i % 2 === 0 ? e.light : e.main;
    const steps = 8;
    for (let s = 2; s <= steps; s++) {
      const k = s / steps;
      const sz = Math.max(2, Math.round((1 - k * 0.6) * 6));
      ctx.fillRect(
        Math.round(cx + Math.cos(a) * len * k - sz / 2),
        Math.round(cy + Math.sin(a) * len * k - sz / 2),
        sz,
        sz,
      );
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Cena de invocação com sprites pixel art completos para os monstros principais. */
function playSpriteSummonScene(
  def: CardDef,
  owner: PlayerId,
  target: { cx: number; cy: number } | null,
  spriteCfg: MonsterSpriteSceneConfig,
  onEnd: () => void,
): number {
  const e = entranceOf(def);
  const dir: 1 | -1 = owner === 'player' ? 1 : -1;
  const total = spriteCfg.durationMs;
  const outAt = total - 300;

  // Tempos-chave por monstro (ritmo mais cadenciado + ~1.9s exibindo carta e monstro juntos)
  let revealAt = 2400;
  let cues: [number, () => void][] = [];
  if (spriteCfg.kind === 'blue-eyes') {
    revealAt = 2450;
    cues = [
      [320, playSceneFlip],
      [940, playSceneReveal],
      [1680, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'blue-eyes-ultimate') {
    revealAt = 2720;
    cues = [
      [300, playSceneFlip],
      [980, playSceneReveal],
      [1820, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'dark-magician') {
    revealAt = 2380;
    cues = [
      [220, playSceneFlip],
      [720, playSceneReveal],
      [1420, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'dark-magician-girl') {
    revealAt = 2280;
    cues = [
      [220, playSceneFlip],
      [560, playSceneReveal],
      [1400, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'summoned-skull') {
    revealAt = 2220;
    cues = [
      [240, playSceneFlip],
      [620, playSceneReveal],
      [1200, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'slifer') {
    revealAt = 2720;
    cues = [
      [260, playSceneFlip],
      [960, playSceneReveal],
      [1960, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'obelisk') {
    revealAt = 2720;
    cues = [
      [260, playSceneFlip],
      [940, playSceneReveal],
      [1820, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'ra') {
    revealAt = 2780;
    cues = [
      [260, playSceneFlip],
      [1080, playSceneReveal],
      [2040, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'exodia') {
    revealAt = 4420;
    cues = [
      [120, playSceneFlip],
      [480, playSceneFlip],
      [840, playSceneFlip],
      [1200, playSceneFlip],
      [1580, playSceneReveal],
      [2400, playSceneReveal],
      [3340, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'black-chaos') {
    revealAt = 2640;
    cues = [
      [240, playSceneFlip],
      [1020, playSceneReveal],
      [1820, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'dark-paladin') {
    revealAt = 2680;
    cues = [
      [240, playSceneFlip],
      [1140, playSceneReveal],
      [1780, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'shining-dragon') {
    revealAt = 2560;
    cues = [
      [260, playSceneFlip],
      [960, playSceneReveal],
      [1660, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'red-eyes') {
    revealAt = 2500;
    cues = [
      [240, playSceneFlip],
      [820, playSceneReveal],
      [1520, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'buster-blader') {
    revealAt = 2360;
    cues = [
      [220, playSceneFlip],
      [700, playSceneReveal],
      [1460, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'black-luster') {
    revealAt = 2600;
    cues = [
      [240, playSceneFlip],
      [820, playSceneReveal],
      [1580, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'gaia') {
    revealAt = 2280;
    cues = [
      [200, playSceneFlip],
      [760, playSceneReveal],
      [1380, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'thousand-dragon') {
    revealAt = 2580;
    cues = [
      [240, playSceneFlip],
      [920, playSceneReveal],
      [1680, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (spriteCfg.kind === 'time-wizard') {
    revealAt = 2360;
    cues = [
      [220, playSceneFlip],
      [680, playSceneReveal],
      [1380, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (
    spriteCfg.kind === 'kuriboh' ||
    spriteCfg.kind === 'magician-of-faith' ||
    spriteCfg.kind === 'penguin-soldier' ||
    spriteCfg.kind === 'mystical-elf' ||
    spriteCfg.kind === 'celtic-guardian' ||
    spriteCfg.kind === 'marshmallon'
  ) {
    revealAt = 1580;
    cues = [
      [180, playSceneFlip],
      [920, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (
    spriteCfg.kind === 'spirit-reaper' ||
    spriteCfg.kind === 'millennium-shield' ||
    spriteCfg.kind === 'la-jinn'
  ) {
    revealAt = 1720;
    cues = [
      [180, playSceneFlip],
      [980, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else if (
    spriteCfg.kind === 'mirror-force' ||
    spriteCfg.kind === 'swords-of-light' ||
    spriteCfg.kind === 'mystical-typhoon' ||
    spriteCfg.kind === 'monster-reborn' ||
    spriteCfg.kind === 'ring-of-destruction'
  ) {
    revealAt = 1740;
    cues = [
      [160, playSceneFlip],
      [880, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  } else {
    revealAt = 1520;
    cues = [
      [200, playSceneFlip],
      [760, playMonsterStrike],
      [revealAt, playSceneReveal],
    ];
  }

  let card: CardPiece | null = null;

  runScene(total, (stage, t) => {
    const { ctx, w, h } = stage;
    const cardTall = Math.min(h * 0.56, (w * 0.36) / RATIO);
    card ??= makeCard(stage, def, e, cardTall);
    const leaving = span(t, outAt, total);
    const power = span(t, 0, 160) * (1 - leaving);
    const cx = w / 2;
    const cy = h * 0.425;
    const bottomY = h * 0.69;

    // Na revelação, a carta fica de um lado e o monstro posa ao lado dela por bastante tempo
    const split = Math.min(w * 0.21, 66);
    const cardHomeX = cx - dir * split;
    const spriteRestX = cx + dir * Math.min(w * 0.19, 60);
    const revealed = span(t, revealAt, revealAt + 300);

    ctx.save();
    // Tremor sincronizado com os clímax de cada monstro
    if (spriteCfg.kind === 'blue-eyes') {
      shake(stage, t, 940, 280, 3);
      shake(stage, t, 1680, 560, 5);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'blue-eyes-ultimate') {
      shake(stage, t, 980, 320, 4);
      shake(stage, t, 1820, 680, 6);
      shake(stage, t, revealAt, 320, 5);
    } else if (spriteCfg.kind === 'dark-magician') {
      shake(stage, t, 1420, 520, 5);
      shake(stage, t, revealAt, 260, 3);
    } else if (spriteCfg.kind === 'dark-magician-girl') {
      shake(stage, t, 1400, 360, 3);
      shake(stage, t, revealAt, 240, 3);
    } else if (spriteCfg.kind === 'summoned-skull') {
      shake(stage, t, 1200, 700, 6);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'slifer') {
      shake(stage, t, 960, 320, 4);
      shake(stage, t, 1960, 620, 6);
      shake(stage, t, revealAt, 320, 5);
    } else if (spriteCfg.kind === 'obelisk') {
      shake(stage, t, 940, 360, 5);
      shake(stage, t, 1820, 660, 7);
      shake(stage, t, revealAt, 320, 5);
    } else if (spriteCfg.kind === 'ra') {
      shake(stage, t, 1080, 340, 4);
      shake(stage, t, 2040, 620, 6);
      shake(stage, t, revealAt, 320, 5);
    } else if (spriteCfg.kind === 'exodia') {
      shake(stage, t, 1580, 220, 3);
      shake(stage, t, 2400, 360, 5);
      shake(stage, t, 3340, 860, 7);
      shake(stage, t, revealAt, 320, 5);
    } else if (spriteCfg.kind === 'black-chaos') {
      shake(stage, t, 1020, 300, 4);
      shake(stage, t, 1820, 540, 5);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'dark-paladin') {
      shake(stage, t, 1140, 320, 4);
      shake(stage, t, 1780, 560, 5);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'shining-dragon') {
      shake(stage, t, 960, 280, 3);
      shake(stage, t, 1660, 600, 5);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'red-eyes') {
      shake(stage, t, 820, 280, 4);
      shake(stage, t, 1520, 660, 6);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'buster-blader') {
      shake(stage, t, 1460, 480, 5);
      shake(stage, t, revealAt, 260, 4);
    } else if (spriteCfg.kind === 'black-luster') {
      shake(stage, t, 1580, 640, 6);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'gaia') {
      shake(stage, t, 1380, 480, 5);
      shake(stage, t, revealAt, 260, 4);
    } else if (spriteCfg.kind === 'thousand-dragon') {
      shake(stage, t, 920, 260, 3);
      shake(stage, t, 1680, 680, 6);
      shake(stage, t, revealAt, 280, 4);
    } else if (spriteCfg.kind === 'time-wizard') {
      shake(stage, t, 1380, 520, 4);
      shake(stage, t, revealAt, 240, 3);
    } else if (
      spriteCfg.kind === 'spirit-reaper' ||
      spriteCfg.kind === 'millennium-shield' ||
      spriteCfg.kind === 'la-jinn' ||
      spriteCfg.kind === 'mirror-force' ||
      spriteCfg.kind === 'ring-of-destruction' ||
      spriteCfg.kind === 'mystical-typhoon'
    ) {
      shake(stage, t, 920, 440, 5);
      shake(stage, t, revealAt, 220, 3);
    } else if (
      spriteCfg.kind === 'marshmallon' ||
      spriteCfg.kind === 'celtic-guardian' ||
      spriteCfg.kind === 'penguin-soldier' ||
      spriteCfg.kind === 'swords-of-light' ||
      spriteCfg.kind === 'monster-reborn'
    ) {
      shake(stage, t, 900, 360, 4);
      shake(stage, t, revealAt, 200, 3);
    } else {
      shake(stage, t, 760, 400, 4);
      shake(stage, t, revealAt, 240, 3);
    }

    drawBackdrop(stage, e, t * 1.1, power, dir);

    // --- ATO 1 & 2: Coreografia dedicada com sprites ---
    if (spriteCfg.kind === 'blue-eyes') {
      if (t < 960 && !stage.calm) {
        const beat = Math.floor(t / 150);
        if (t % 150 < 75) {
          bolt(ctx, w * (0.12 + rand(beat + e.seed) * 0.76), 0, h, beat * 17 + e.seed, e);
          drawFlash(stage, e.light, 0.18);
        }
      }

      const heroZoom = Math.min((w * 0.78) / SPRITE_SHEETS.blueEyes.frameW, (h * 0.56) / SPRITE_SHEETS.blueEyes.frameH);
      const restZoom = heroZoom * 0.84;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const bodyOffset = dir * 18 * zoom;
      const actX = cx + bodyOffset * (1 - moveP);
      const sx = actX + (spriteRestX + dir * 10 * restZoom - actX) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;

      if (leaving === 0) {
        const burstAlpha = t < 940 ? span(t, 280, 920) : 0.55 * (1 - span(t, revealAt + 140, total));
        drawEnergyBurst(stage, e, sx - dir * 18 * zoom, sy - 42 * zoom, 56 * zoom, t, burstAlpha);

        let frame = 0;
        let beamTail: number | null = null;
        if (t < 360) {
          frame = 0;
        } else if (t < 920) {
          frame = seqFrame([0, 1, 2], span(t, 360, 920));
        } else if (t < 1120) {
          frame = 3; // Silhueta branca dourada
        } else if (t < 1580) {
          frame = seqFrame([4, 5, 6, 7, 8, 9], span(t, 1120, 1580));
        } else if (t < 1740) {
          frame = 10; // Esfera carregada na boca
        } else if (t < 2420) {
          const bf = seqFrame([11, 12, 13, 12, 13, 14, 15], span(t, 1740, 2420));
          frame = bf;
          beamTail = bf <= 13 ? (bf - 11) % 2 : bf === 14 ? 2 : 3;
        } else {
          // Posa rugindo suavemente ao lado da carta
          frame = Math.floor(t / 190) % 2 === 0 ? 16 : 6;
        }

        if (stage.calm && t < revealAt) {
          frame = 6;
          beamTail = null;
        }

        if (beamTail !== null) {
          drawBlueEyesBeamTail(stage, sx, sy, zoom, dir, beamTail);
        }
        drawSprite(ctx, 'blueEyes', frame, sx, sy, zoom, dir, 'bottom');
      }

      if (t >= 920 && t < 1140) drawFlash(stage, '#ffffff', 0.75 * (1 - span(t, 920, 1140)));
      if (t >= 1740 && t < 2040) drawFlash(stage, e.light, 0.55 * (1 - span(t, 1740, 2040)));
    } else if (spriteCfg.kind === 'blue-eyes-ultimate') {
      // Tempestade azul intensa -> 3 Dragões Brancos se fundindo -> Esfera de fusão -> 3 cabeças + Nêutron!
      if (t < 1020 && !stage.calm) {
        const beat = Math.floor(t / 135);
        if (t % 135 < 75) {
          bolt(ctx, w * (0.1 + rand(beat + e.seed) * 0.8), 0, h, beat * 23 + e.seed, e);
          bolt(ctx, w * (0.15 + rand(beat + 7 + e.seed) * 0.7), 0, h, beat * 29 + e.seed, e);
          drawFlash(stage, e.light, 0.22);
        }
      }

      const heroZoom = Math.min((w * 0.74) / SPRITE_SHEETS.blueEyesUltimate.frameW, (h * 0.58) / SPRITE_SHEETS.blueEyesUltimate.frameH);
      const restZoom = heroZoom * 0.85;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        const burstAlpha = t < 1900 ? 0.75 : 0.45 * (1 - span(t, revealAt + 140, total));
        drawEnergyBurst(stage, e, sx, sy - 48 * zoom, 66 * zoom, t, burstAlpha);

        let frame = 0;
        let showBeam = false;
        if (t < 820) {
          frame = seqFrame([0, 1, 2], span(t, 140, 820));
        } else if (t < 1460) {
          // Os 3 Dragões Brancos aparecem e brilham em fusão dourada
          frame = seqFrame([3, 4, 4, 5], span(t, 820, 1460));
        } else if (t < 1860) {
          // Esfera branca de fusão implodindo
          frame = seqFrame([6, 7, 8], span(t, 1460, 1860));
        } else if (t < 2680) {
          // Dragão Definitivo de 3 cabeças ruge e dispara o feixe de nêutrons
          frame = Math.floor(t / 150) % 2 === 0 ? 10 : 9;
          showBeam = t >= 2040 && t < 2620 && !stage.calm;
        } else {
          frame = Math.floor(t / 210) % 2 === 0 ? 10 : 9;
        }

        if (stage.calm && t < revealAt) {
          frame = 9;
          showBeam = false;
        }

        if (showBeam) {
          const beamIdx = Math.floor(t / 70) % 2;
          drawBlueEyesBeamTail(stage, sx - dir * 24 * zoom, sy - 6 * zoom, zoom * 1.15, dir, beamIdx);
        }
        drawSprite(ctx, 'blueEyesUltimate', frame, sx, sy, zoom, dir, 'bottom');
      }

      if (t >= 860 && t < 1100) drawFlash(stage, '#ffffff', 0.72 * (1 - span(t, 860, 1100)));
      if (t >= 1820 && t < 2140) drawFlash(stage, '#ffffff', 0.88 * (1 - span(t, 1820, 2140)));
    } else if (spriteCfg.kind === 'dark-magician') {
      const heroZoom = Math.min((w * 0.68) / SPRITE_SHEETS.darkMagician.frameW, (h * 0.56) / SPRITE_SHEETS.darkMagician.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        // Círculo Mágico dourado girando atrás do Mago Negro
        const circleGrow = easeOut(span(t, 80, 680));
        const circleFrame = t < 680
          ? seqFrame([0, 1, 2, 3], span(t, 80, 680))
          : 2 + (Math.floor(t / 140) % 2);
        const circleZoom = (1.15 + 0.35 * circleGrow) * (1 - 0.18 * moveP);
        ctx.globalAlpha = (t < revealAt ? 0.95 : 0.65) * circleGrow;
        drawSprite(
          ctx,
          'magicCircle',
          circleFrame,
          sx - dir * 18 * zoom,
          sy - 44 * zoom,
          circleZoom,
          1,
          'center',
          stage.calm ? 0 : t * 0.0012 * dir,
        );
        ctx.globalAlpha = 1;

        if (t >= 680) {
          let frame = 0;
          if (t < 860) frame = 0;
          else if (t < 1340) frame = seqFrame([1, 2], span(t, 860, 1340));
          else if (t < 2360) frame = seqFrame([3, 4, 5, 5, 6, 7, 8], span(t, 1340, 2360));
          else frame = 9;
          if (stage.calm && t < revealAt) frame = 9;

          drawEnergyBurst(stage, e, sx + dir * 8 * zoom, sy - 46 * zoom, 44 * zoom, t, t >= 1420 && t < 2240 ? 0.85 : 0.28);
          drawSprite(ctx, 'darkMagician', frame, sx, sy, zoom, dir, 'bottom');
        }
      }

      if (t >= 680 && t < 900) drawFlash(stage, e.light, 0.7 * (1 - span(t, 680, 900)));
      if (t >= 1480 && t < 1780) drawFlash(stage, '#ffffff', 0.65 * (1 - span(t, 1480, 1780)));
    } else if (spriteCfg.kind === 'dark-magician-girl') {
      const heroZoom = Math.min((w * 0.44) / SPRITE_SHEETS.darkMagicianGirl.frameW, (h * 0.5) / SPRITE_SHEETS.darkMagicianGirl.frameH);
      const restZoom = heroZoom * 0.9;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;

      if (leaving === 0) {
        drawRing(ctx, e, sx, sy - 30 * zoom, 46 * zoom, t, span(t, 60, 580));
        if (t >= 480) {
          let frame = 0;
          if (t < 660) frame = 0;
          else if (t < 1360) frame = seqFrame([1, 2, 3, 2], span(t, 660, 1360));
          else if (t < 2240) frame = seqFrame([4, 5, 6, 7, 8], span(t, 1360, 2240));
          else frame = Math.floor(t / 280) % 2 === 0 ? 8 : 3;
          if (stage.calm && t < revealAt) frame = 8;

          drawEnergyBurst(stage, e, sx, sy - 30 * zoom, 40 * zoom, t, t >= 1380 && t < 2140 ? 0.75 : 0.25);
          drawSprite(ctx, 'darkMagicianGirl', frame, sx, sy, zoom, dir, 'bottom');

          // Orbe mágico rosa disparado da ponta do cajado
          const orbP = span(t, 1460, 2180);
          if (orbP > 0 && orbP < 1 && !stage.calm) {
            const ox = sx + dir * (22 * zoom + easeOut(orbP) * w * 0.38);
            const oy = sy - 24 * zoom - Math.sin(orbP * Math.PI) * 14;
            const orbFrame = Math.floor(t / 80) % 2;
            drawSprite(ctx, 'dmgOrb', orbFrame, ox, oy, zoom * (0.9 + 0.35 * Math.sin(orbP * Math.PI)), dir, 'center');
          }
        }
      }

      if (t >= 500 && t < 720) drawFlash(stage, e.light, 0.65 * (1 - span(t, 500, 720)));
      if (t >= 1460 && t < 1700) drawFlash(stage, '#ffffff', 0.55 * (1 - span(t, 1460, 1700)));
    } else if (spriteCfg.kind === 'summoned-skull') {
      // Caveira Invocada (sprite de MAISDOYUGI.png) + Pilar de Relâmpago gigante!
      if (t < 640 && !stage.calm) {
        const beat = Math.floor(t / 130);
        if (t % 130 < 65) {
          bolt(ctx, w * (0.15 + rand(beat + e.seed) * 0.7), 0, h, beat * 19 + e.seed, e);
          drawFlash(stage, e.main, 0.22);
        }
      }
      const heroZoom = Math.min((w * 0.48) / SPRITE_SHEETS.summonedSkull.frameW, (h * 0.56) / SPRITE_SHEETS.summonedSkull.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        // Pilar de relâmpago gigante atrás/ao lado da Caveira Invocada
        const strikeP = span(t, 1180, 2320);
        if (strikeP > 0 && strikeP < 1 && !stage.calm) {
          const boltZoom = (h * 1.04) / SPRITE_SHEETS.summonedLightning.frameH;
          const bFrame = seqFrame([0, 1, 2, 0, 1, 3, 4, 5, 6], strikeP);
          ctx.globalAlpha = strikeP < 0.72 ? 1 : 1 - span(strikeP, 0.72, 1);
          drawSprite(ctx, 'summonedLightning', bFrame, sx + dir * 22 * zoom, h * 0.5, boltZoom, dir, 'center');
          ctx.globalAlpha = 1;
        }
        if (t >= 380) {
          let frame = 0;
          if (t < 640) frame = 0; // Silhueta branca
          else if (t < 1180) frame = 1; // Caveira Invocada surge
          else if (t < 2240) frame = 2; // Ruge invocando o trovão
          else frame = Math.floor(t / 260) % 2 === 0 ? 2 : 1;
          if (stage.calm && t < revealAt) frame = 1;

          drawEnergyBurst(stage, e, sx, sy - 54 * zoom, 48 * zoom, t, t >= 1180 && t < 2200 ? 0.8 : 0.3);
          drawSprite(ctx, 'summonedSkull', frame, sx, sy, zoom, dir, 'bottom');
        }
      }
      if (t >= 620 && t < 840) drawFlash(stage, e.light, 0.68 * (1 - span(t, 620, 840)));
      if (t >= 1180 && t < 1480) drawFlash(stage, '#ffffff', 0.88 * (1 - span(t, 1180, 1480)));
    } else if (spriteCfg.kind === 'slifer') {
      // Slifer, o Dragão Celeste: nuvens rubras + vórtice celeste -> silhueta -> Slifer serpenteando e carregando Thunderforce!
      if (t < 960 && !stage.calm) {
        const beat = Math.floor(t / 130);
        if (t % 130 < 70) {
          bolt(ctx, w * (0.14 + rand(beat + e.seed) * 0.72), 0, h, beat * 31 + e.seed, e);
          drawFlash(stage, e.main, 0.24);
        }
      }
      const heroZoom = Math.min((w * 0.74) / SPRITE_SHEETS.slifer.frameW, (h * 0.58) / SPRITE_SHEETS.slifer.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 52 * zoom, 64 * zoom, t, t < revealAt ? 0.72 : 0.35);
        let frame = 0;
        if (t < 720) {
          frame = seqFrame([0, 1, 0, 1], span(t, 120, 720));
        } else if (t < 980) {
          frame = 2; // Silhueta branca gigante
        } else if (t < 1940) {
          frame = seqFrame([3, 4, 5, 6, 7, 8, 9], span(t, 980, 1940));
        } else if (t < 2700) {
          // Segunda boca carregando o Raio da Força (azul brilhante)
          frame = seqFrame([9, 10, 11, 10, 11], span(t, 1940, 2700));
        } else {
          frame = Math.floor(t / 200) % 2 === 0 ? 11 : 7;
        }
        if (stage.calm && t < revealAt) frame = 7;

        drawSprite(ctx, 'slifer', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 940 && t < 1200) drawFlash(stage, '#ffffff', 0.82 * (1 - span(t, 940, 1200)));
      if (t >= 1960 && t < 2280) drawFlash(stage, e.light, 0.65 * (1 - span(t, 1960, 2280)));
    } else if (spriteCfg.kind === 'obelisk') {
      // Obelisco, o Atormentador: tremor no chão -> silhueta erguendo-se -> carga dourada -> Punho do Destino!
      const heroZoom = Math.min((w * 0.74) / SPRITE_SHEETS.obelisk.frameW, (h * 0.56) / SPRITE_SHEETS.obelisk.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const bodyOffset = dir * 16 * zoom;
      const actX = cx + bodyOffset * (1 - moveP);
      // Afasta levemente a poeira/base do Obelisco da borda da carta na pose final
      const sx = actX + (spriteRestX + dir * 24 * restZoom - actX) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx - dir * 14 * zoom, sy - 42 * zoom, 58 * zoom, t, t >= 1500 && t < 2600 ? 0.85 : 0.32);
        let frame = 0;
        if (t < 680) {
          frame = seqFrame([0, 1, 2], span(t, 100, 680));
        } else if (t < 1040) {
          frame = seqFrame([3, 4], span(t, 680, 1040));
        } else if (t < 1460) {
          frame = seqFrame([5, 6], span(t, 1040, 1460));
        } else if (t < 1820) {
          // Carregando esfera dourada no punho
          frame = seqFrame([7, 8, 9, 10], span(t, 1460, 1820));
        } else if (t < 2680) {
          // Punho do Destino!
          frame = seqFrame([11, 12, 13, 14, 13, 14, 15], span(t, 1820, 2680));
        } else {
          frame = Math.floor(t / 220) % 2 === 0 ? 15 : 6;
        }
        if (stage.calm && t < revealAt) frame = 6;

        drawSprite(ctx, 'obelisk', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 940 && t < 1180) drawFlash(stage, '#ffffff', 0.78 * (1 - span(t, 940, 1180)));
      if (t >= 1820 && t < 2160) drawFlash(stage, e.light, 0.78 * (1 - span(t, 1820, 2160)));
    } else if (spriteCfg.kind === 'ra') {
      // O Dragão Alado de Rá: Modo Esfera solar -> asas abrindo em chamas -> Rá dourado -> rajada de fogo!
      const heroZoom = Math.min((w * 0.74) / SPRITE_SHEETS.ra.frameW, (h * 0.56) / SPRITE_SHEETS.ra.frameH);
      const restZoom = heroZoom * 0.85;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const bodyOffset = dir * 16 * zoom;
      const actX = cx + bodyOffset * (1 - moveP);
      // Afasta levemente a poeira/base do Obelisco da borda da carta na pose final
      const sx = actX + (spriteRestX + dir * 24 * restZoom - actX) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx - dir * 12 * zoom, sy - 44 * zoom, 66 * zoom, t, t < revealAt ? 0.85 : 0.42);
        let frame = 0;
        if (t < 1020) {
          // Modo Esfera solar crescendo em chamas
          frame = seqFrame([0, 1, 2, 3, 4], span(t, 100, 1020));
        } else if (t < 1500) {
          // Silhueta branca abrindo as asas de fogo
          frame = seqFrame([5, 6, 7], span(t, 1020, 1500));
        } else if (t < 2040) {
          // Dragão Alado de Rá em chamas douradas
          frame = seqFrame([8, 9, 10, 11], span(t, 1500, 2040));
        } else if (t < 2740) {
          // Rajada solar / Fênix de fogo
          frame = seqFrame([12, 13, 12, 13], span(t, 2040, 2740));
        } else {
          frame = Math.floor(t / 190) % 2 === 0 ? 10 : 8;
        }
        if (stage.calm && t < revealAt) frame = 9;

        drawSprite(ctx, 'ra', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 1040 && t < 1300) drawFlash(stage, '#ffffff', 0.85 * (1 - span(t, 1040, 1300)));
      if (t >= 2040 && t < 2360) drawFlash(stage, e.light, 0.72 * (1 - span(t, 2040, 2360)));
    } else if (spriteCfg.kind === 'exodia') {
      // ATO 1 (0..2420ms): As 5 cartas oficiais do Exodia vão se montando no pentagrama dourado amplo!
      // ATO 2 (2420..3340ms): Clarão dourado -> Exodia rompe o selo e carrega poder nas mãos!
      // ATO 3 (3340..4420ms): EXODIA, OBLITERAR! Feixe dourado contínuo atravessando a tela!
      // ATO 4 (4420..6100ms): Carta oficial + Exodia posando lado a lado sobre o pentagrama!
      const sealRadius = Math.min(w * 0.26, h * 0.29);
      const sealY = h * 0.5;
      const heroZoom = Math.min((w * 0.56) / SPRITE_SHEETS.exodia.frameW, (h * 0.58) / SPRITE_SHEETS.exodia.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        if (t < 2440) {
          // Tempos de chegada de cada peça (perna dir, perna esq, braço dir, braço esq, cabeça)
          const times = [120, 480, 840, 1200, 1580];
          const lit = times.filter((ms) => t >= ms).length;
          const converge = easeOut(span(t, 2000, 2400));
          const pentGlow = lit >= 5 ? 0.85 + 0.15 * Math.sin(t / 60) : lit * 0.14;
          drawExodiaPentagram(ctx, cx, sealY, sealRadius * (1 - converge * 0.35), lit, pentGlow, t);

          // Posições das 5 cartas ao redor do pentagrama (em formação anatômica clássica, sem cortar nas barras)
          const pieceTargets: [number, number][] = [
            [cx - sealRadius * 0.64, sealY + sealRadius * 0.68], // Perna Direita (inf-esq)
            [cx + sealRadius * 0.64, sealY + sealRadius * 0.68], // Perna Esquerda (inf-dir)
            [cx - sealRadius * 1.02, sealY - sealRadius * 0.14], // Braço Direito (esq)
            [cx + sealRadius * 1.02, sealY - sealRadius * 0.14], // Braço Esquerdo (dir)
            [cx, sealY - sealRadius * 0.72],                     // Cabeça (topo)
          ];
          const miniH = Math.min(h * 0.26, (w * 0.14) / RATIO);

          for (let i = 0; i < 5; i++) {
            const arrive = span(t, times[i], times[i] + 220);
            if (arrive <= 0) continue;
            const q = easeOut(arrive);
            const [tx, ty] = pieceTargets[i];
            const px = tx + (cx - tx) * converge;
            const py = ty + (sealY - ty) * converge;
            const popScale = (1.55 - 0.55 * q) * (1 - converge * 0.35);
            const alpha = 1 - span(t, 2240, 2420);
            drawMiniCard(ctx, EXODIA_PIECE_CARDS[i], px, py, miniH, popScale, alpha);
            // Flash curto em cada peça que bate na tela
            if (t >= times[i] && t < times[i] + 150) {
              drawFlash(stage, '#fef08a', 0.28 * (1 - span(t, times[i], times[i] + 150)));
            }
          }
          if (t >= 1580 && t < 1880) {
            drawFlash(stage, '#fef9c3', 0.6 * (1 - span(t, 1580, 1880)));
          }
        } else {
          // Pentagrama dourado brilhando suavemente atrás do Exodia
          drawExodiaPentagram(ctx, sx, sy - 46 * zoom, sealRadius * (0.82 - 0.18 * moveP), 5, t < revealAt ? 0.85 : 0.45, t);
          drawEnergyBurst(stage, e, sx, sy - 48 * zoom, 66 * zoom, t, t < revealAt ? 0.85 : 0.35);

          let frame = 6;
          if (t < 3120) {
            // Exodia rompendo o selo com as 5 luzes elementais
            frame = seqFrame([6, 7, 8, 9], span(t, 2440, 3120));
          } else if (t < 3340) {
            // Carregando a esfera dourada nas mãos
            frame = seqFrame([10, 11], span(t, 3120, 3340));
          } else if (t < 4380) {
            // Disparando Exodia, Obliterar!
            frame = Math.floor(t / 110) % 2 === 0 ? 13 : 12;
          } else {
            // Posando triunfante ao lado da carta
            frame = Math.floor(t / 240) % 2 === 0 ? 13 : 10;
          }
          if (stage.calm && t < revealAt) frame = 10;

          drawSprite(ctx, 'exodia', frame, sx, sy, zoom, dir, 'bottom');

          // Feixe dourado contínuo "EXODIA, OBLITERAR!" saindo das mãos dele
          const beamP = span(t, 3340, 4380);
          if (beamP > 0 && beamP < 1 && !stage.calm) {
            drawObliterateBeam(stage, sx + dir * 24 * zoom, sy - 32 * zoom, dir, beamP, t);
          }
        }
      }
      if (t >= 2380 && t < 2680) drawFlash(stage, '#ffffff', 0.92 * (1 - span(t, 2380, 2680)));
      if (t >= 3340 && t < 3720) drawFlash(stage, '#fef08a', 0.78 * (1 - span(t, 3340, 3720)));
    } else if (spriteCfg.kind === 'black-chaos') {
      // Mago do Caos Negro: tochas do ritual + chamas roxas -> silhueta -> Mago do Caos -> Orbe do Caos!
      const heroZoom = Math.min((w * 0.56) / SPRITE_SHEETS.blackChaos.frameW, (h * 0.58) / SPRITE_SHEETS.blackChaos.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawRing(ctx, e, sx, sy - 46 * zoom, 52 * zoom, t, span(t, 60, 620));
        drawEnergyBurst(stage, e, sx, sy - 54 * zoom, 56 * zoom, t, t >= 1760 && t < 2580 ? 0.85 : 0.3);
        let frame = 0;
        if (t < 960) {
          // Altar do ritual, tochas roxas e silhueta branca subindo
          frame = seqFrame([0, 1, 2, 3, 4], span(t, 80, 960));
        } else if (t < 1760) {
          // Mago do Caos Negro surge do ritual e ergue o cajado
          frame = seqFrame([5, 6, 7, 8], span(t, 960, 1760));
        } else if (t < 2600) {
          // Orbe gigante de Magia do Caos
          frame = seqFrame([9, 10, 11, 12, 11, 12], span(t, 1760, 2600));
        } else {
          frame = Math.floor(t / 240) % 2 === 0 ? 13 : 7;
        }
        if (stage.calm && t < revealAt) frame = 13;

        drawSprite(ctx, 'blackChaos', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 960 && t < 1220) drawFlash(stage, e.light, 0.78 * (1 - span(t, 960, 1220)));
      if (t >= 1820 && t < 2140) drawFlash(stage, '#ffffff', 0.72 * (1 - span(t, 1820, 2140)));
    } else if (spriteCfg.kind === 'dark-paladin') {
      // Paladino Negro: Mago Negro + Blader Notável -> fusão brilhante -> Paladino Negro + esfera violeta!
      const heroZoom = Math.min((w * 0.56) / SPRITE_SHEETS.darkPaladin.frameW, (h * 0.6) / SPRITE_SHEETS.darkPaladin.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.69 - bottomY) * moveP;

      if (leaving === 0) {
        // Círculo Mágico dourado atrás durante a fusão
        const circleGrow = easeOut(span(t, 80, 620));
        ctx.globalAlpha = (t < revealAt ? 0.8 : 0.45) * circleGrow;
        drawSprite(
          ctx,
          'magicCircle',
          t < 620 ? seqFrame([0, 1, 2, 3], span(t, 80, 620)) : 2 + (Math.floor(t / 150) % 2),
          sx,
          sy - 56 * zoom,
          1.25 * (1 - 0.18 * moveP),
          1,
          'center',
          stage.calm ? 0 : t * 0.0014 * dir,
        );
        ctx.globalAlpha = 1;

        drawEnergyBurst(stage, e, sx, sy - 62 * zoom, 58 * zoom, t, t >= 1720 && t < 2620 ? 0.85 : 0.3);
        let frame = 0;
        if (t < 1080) {
          // Mago Negro + Blader Notável surgindo e fundindo em luz branca
          frame = seqFrame([0, 1, 1, 2, 3], span(t, 120, 1080));
        } else if (t < 1720) {
          // Paladino Negro se materializa
          frame = seqFrame([3, 4, 4], span(t, 1080, 1720));
        } else if (t < 2640) {
          // Esfera violeta girando acima da lança dupla!
          frame = seqFrame([5, 6, 7, 8, 6, 7, 8], span(t, 1720, 2640));
        } else {
          frame = Math.floor(t / 240) % 2 === 0 ? 9 : 4;
        }
        if (stage.calm && t < revealAt) frame = 9;

        drawSprite(ctx, 'darkPaladin', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 1080 && t < 1360) drawFlash(stage, '#ffffff', 0.85 * (1 - span(t, 1080, 1360)));
      if (t >= 1780 && t < 2100) drawFlash(stage, e.light, 0.72 * (1 - span(t, 1780, 2100)));
    } else if (spriteCfg.kind === 'shining-dragon') {
      // Dragão Brilhante de Olhos Azuis: raios de luz -> anéis dourados Nova Brilhante -> dragão planando!
      if (t < 960 && !stage.calm) {
        const beat = Math.floor(t / 135);
        if (t % 135 < 70) {
          bolt(ctx, w * (0.14 + rand(beat + e.seed) * 0.72), 0, h, beat * 23 + e.seed, e);
          drawFlash(stage, e.light, 0.2);
        }
      }
      const heroZoom = Math.min((w * 0.66) / SPRITE_SHEETS.shiningDragon.frameW, (h * 0.56) / SPRITE_SHEETS.shiningDragon.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const hover = stage.calm ? 0 : Math.sin(t / 200) * 4;
      const sy = cy + hover;

      if (leaving === 0) {
        // Ondas concêntricas douradas da Nova Brilhante expandindo por trás do dragão
        const novaP = t < 2520 ? span(t, 180, 2520) : ((t - 2520) % 1400) / 1400;
        const novaFrame = seqFrame([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], novaP);
        ctx.globalAlpha = t < revealAt ? 0.95 : 0.62;
        drawSprite(ctx, 'shiningNova', novaFrame, sx, sy, zoom * (t < revealAt ? 1.35 : 1.05), 1, 'center');
        ctx.globalAlpha = 1;

        if (t >= 760) {
          const rise = easeOut(span(t, 760, 1280));
          drawEnergyBurst(stage, e, sx, sy, 62 * zoom, t, t < revealAt ? 0.78 : 0.35);
          ctx.globalAlpha = rise;
          drawSprite(ctx, 'shiningDragon', 0, sx, sy - (1 - rise) * 28, zoom * (0.7 + 0.3 * rise), dir, 'center');
          ctx.globalAlpha = 1;
        }
      }
      if (t >= 940 && t < 1220) drawFlash(stage, '#ffffff', 0.82 * (1 - span(t, 940, 1220)));
      if (t >= 1660 && t < 2000) drawFlash(stage, e.light, 0.74 * (1 - span(t, 1660, 2000)));
    } else if (spriteCfg.kind === 'red-eyes') {
      // Dragão Negro de Olhos Vermelhos: silhueta -> dragão estende a garra -> Inferno Fire Blast!
      const heroZoom = Math.min((w * 0.56) / SPRITE_SHEETS.redEyes.frameW, (h * 0.58) / SPRITE_SHEETS.redEyes.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 48 * zoom, 58 * zoom, t, t >= 1460 && t < 2460 ? 0.88 : 0.3);
        let frame = 0;
        if (t < 820) frame = 0;
        else if (t < 1460) frame = 1;
        else if (t < 2480) frame = 2;
        else frame = Math.floor(t / 260) % 2 === 0 ? 2 : 1;
        if (stage.calm && t < revealAt) frame = 1;

        drawSprite(ctx, 'redEyes', frame, sx, sy, zoom, dir, 'bottom');

        // Bola de fogo gigante Inferno Fire Blast voando à frente da garra
        const fireP = span(t, 1520, 2460);
        if (fireP > 0 && fireP < 1 && !stage.calm) {
          const fx = sx + dir * (44 * zoom + easeOut(fireP) * w * 0.34);
          const fy = sy - 50 * zoom;
          const ff = seqFrame([0, 1, 2, 3, 4, 5, 6], fireP);
          drawSprite(ctx, 'redEyesFire', ff, fx, fy, zoom * (0.95 + 0.3 * Math.sin(fireP * Math.PI)), dir, 'center');
        }
      }
      if (t >= 800 && t < 1060) drawFlash(stage, '#ffffff', 0.78 * (1 - span(t, 800, 1060)));
      if (t >= 1520 && t < 1860) drawFlash(stage, e.light, 0.74 * (1 - span(t, 1520, 1860)));
    } else if (spriteCfg.kind === 'buster-blader') {
      // Blader Notável: silhueta -> saca a espada -> grande corte ciano horizontal!
      const heroZoom = Math.min((w * 0.66) / SPRITE_SHEETS.busterBlader.frameW, (h * 0.5) / SPRITE_SHEETS.busterBlader.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.66 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 34 * zoom, 52 * zoom, t, t >= 1420 && t < 2300 ? 0.82 : 0.28);
        let frame = 0;
        if (t < 700) frame = 0;
        else if (t < 1140) frame = 1;
        else if (t < 1460) frame = 2;
        else if (t < 2320) frame = seqFrame([3, 4, 4, 3], span(t, 1460, 2320));
        else frame = Math.floor(t / 280) % 2 === 0 ? 1 : 2;
        if (stage.calm && t < revealAt) frame = 1;

        drawSprite(ctx, 'busterBlader', frame, sx, sy, zoom, dir, 'bottom');

        const sp = span(t, 1480, 1980);
        if (sp > 0 && sp < 1 && !stage.calm) {
          slash(ctx, sx - dir * 70, sy - 46 * zoom, sx + dir * 90, sy - 16 * zoom, sp, 6, e);
        }
      }
      if (t >= 680 && t < 920) drawFlash(stage, '#ffffff', 0.72 * (1 - span(t, 680, 920)));
      if (t >= 1460 && t < 1760) drawFlash(stage, '#bae6fd', 0.7 * (1 - span(t, 1460, 1760)));
    } else if (spriteCfg.kind === 'black-luster') {
      // Soldado do Lustro Negro: anel ritual -> silhueta -> corte crescente -> onda de chamas!
      const heroZoom = Math.min((w * 0.8) / SPRITE_SHEETS.blackLuster.frameW, (h * 0.54) / SPRITE_SHEETS.blackLuster.frameH);
      const restZoom = heroZoom * 0.84;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const bodyOffset = dir * 24 * zoom;
      const actX = cx + bodyOffset * (1 - moveP);
      const sx = actX + (spriteRestX + dir * 18 * restZoom - actX) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;

      if (leaving === 0) {
        // Célula bottom-left (160px): o corpo do guerreiro fica à esquerda do centro da célula
        drawRing(ctx, e, sx - dir * 48 * zoom, sy - 38 * zoom, 52 * zoom, t, span(t, 60, 720));
        drawEnergyBurst(stage, e, sx - dir * 44 * zoom, sy - 38 * zoom, 56 * zoom, t, t >= 1560 && t < 2540 ? 0.85 : 0.28);
        let frame = 0;
        if (t < 820) frame = 0;
        else if (t < 1560) frame = seqFrame([1, 2, 3, 4], span(t, 820, 1560));
        else if (t < 2560) frame = seqFrame([5, 6, 7, 6, 7, 8], span(t, 1560, 2560));
        else frame = Math.floor(t / 260) % 2 === 0 ? 1 : 2;
        if (stage.calm && t < revealAt) frame = 1;

        drawSprite(ctx, 'blackLuster', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 800 && t < 1040) drawFlash(stage, '#ffffff', 0.78 * (1 - span(t, 800, 1040)));
      if (t >= 1580 && t < 1920) drawFlash(stage, e.light, 0.76 * (1 - span(t, 1580, 1920)));
    } else if (spriteCfg.kind === 'gaia') {
      // Gaia, o Cavaleiro Impetuoso: galope veloz entrando de lado -> Lança Espiral!
      const heroZoom = Math.min((w * 0.68) / SPRITE_SHEETS.gaia.frameW, (h * 0.5) / SPRITE_SHEETS.gaia.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const enterP = easeOut(span(t, 140, 1280));
      const gallopX = cx - dir * w * 0.52 * (1 - enterP);
      const sx = gallopX + (spriteRestX - gallopX) * moveP;
      const sy = bottomY + (h * 0.66 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 32 * zoom, 52 * zoom, t, t >= 1340 && t < 2240 ? 0.82 : 0.25);
        let frame = 0;
        if (t < 640) frame = 0;
        else if (t < 1360) frame = 1;
        else if (t < 2260) frame = Math.floor(t / 110) % 2 === 0 ? 2 : 3;
        else frame = Math.floor(t / 220) % 2 === 0 ? 3 : 1;
        if (stage.calm && t < revealAt) frame = 1;

        drawSprite(ctx, 'gaia', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 740 && t < 960) drawFlash(stage, '#ffffff', 0.7 * (1 - span(t, 740, 960)));
      if (t >= 1380 && t < 1700) drawFlash(stage, e.light, 0.74 * (1 - span(t, 1380, 1700)));
    } else if (spriteCfg.kind === 'thousand-dragon') {
      // Dragão Milenar: 3 esferas de luz -> silhueta -> dragão ruge -> baforada gigante de chamas!
      const heroZoom = Math.min((w * 0.88) / SPRITE_SHEETS.thousandDragon.frameW, (h * 0.56) / SPRITE_SHEETS.thousandDragon.frameH);
      const restZoom = heroZoom * 1.12;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      // O corpo do Dragão Milenar fica à esquerda da célula larga (296px) por causa da chama à direita
      const bodyOffset = dir * 92 * zoom;
      const actX = cx + bodyOffset * (1 - moveP);
      const sx = actX + (spriteRestX + dir * 74 * restZoom - actX) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;

      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx - dir * 86 * zoom, sy - 44 * zoom, 56 * zoom, t, t >= 1640 && t < 2520 ? 0.85 : 0.32);
        let frame = 0;
        if (t < 820) frame = seqFrame([0, 1, 2], span(t, 120, 820));
        else if (t < 1040) frame = 3;
        else if (t < 1660) frame = seqFrame([4, 5, 6], span(t, 1040, 1660));
        else if (t < 2540) frame = 7; // Grande baforada de fogo!
        else frame = Math.floor(t / 240) % 2 === 0 ? 6 : 5;
        if (stage.calm && t < revealAt) frame = 5;

        drawSprite(ctx, 'thousandDragon', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 900 && t < 1140) drawFlash(stage, '#ffffff', 0.78 * (1 - span(t, 900, 1140)));
      if (t >= 1680 && t < 2040) drawFlash(stage, e.light, 0.75 * (1 - span(t, 1680, 2040)));
    } else if (spriteCfg.kind === 'time-wizard') {
      // Mago do Tempo: anel temporal -> silhueta -> ergue cajado -> explosão temporal + raios dourados!
      const heroZoom = Math.min((w * 0.48) / SPRITE_SHEETS.timeWizard.frameW, (h * 0.5) / SPRITE_SHEETS.timeWizard.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;

      if (leaving === 0) {
        drawRing(ctx, e, sx, sy - 42 * zoom, 52 * zoom, t, span(t, 60, 620));
        const fxP = span(t, 1340, 2340);
        if (fxP > 0 && fxP < 1 && !stage.calm) {
          const ff = seqFrame([0, 1, 2, 3, 4, 5, 5], fxP);
          drawSprite(ctx, 'timeMagic', ff, sx, sy - 58 * zoom, zoom * 1.15, 1, 'center');
        }
        let frame = 0;
        if (t < 680) frame = 0;
        else if (t < 1260) frame = 1;
        else if (t < 2340) frame = 2;
        else frame = Math.floor(t / 260) % 2 === 0 ? 2 : 1;
        if (stage.calm && t < revealAt) frame = 1;

        drawSprite(ctx, 'timeWizard', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 660 && t < 900) drawFlash(stage, '#ffffff', 0.72 * (1 - span(t, 660, 900)));
      if (t >= 1380 && t < 1720) drawFlash(stage, e.light, 0.76 * (1 - span(t, 1380, 1720)));
    } else if (spriteCfg.kind === 'kuriboh') {
      // Kuriboh: silhueta -> multiplica em 5 Kuribohs saltitando -> pousa ao lado da carta!
      const heroZoom = Math.min((w * 0.44) / SPRITE_SHEETS.kuriboh.frameW, (h * 0.44) / SPRITE_SHEETS.kuriboh.frameH);
      const restZoom = heroZoom * 0.92;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const hover = Math.sin(t / 150) * 5;
      const sy = h * 0.46 + (cy - h * 0.46) * moveP + hover;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy, 48 * zoom, t, t < revealAt ? 0.65 : 0.25);
        let frame = 0;
        if (t < 320) frame = 0;
        else if (t < 640) frame = 1;
        else if (t < 1520) frame = Math.floor(t / 180) % 2 === 0 ? 2 : 3;
        else frame = Math.floor(t / 260) % 2 === 0 ? 2 : 3;
        if (stage.calm && t < revealAt) frame = 2;
        drawSprite(ctx, 'kuriboh', frame, sx, sy, zoom, dir, 'center');
      }
      if (t >= 620 && t < 860) drawFlash(stage, e.light, 0.65 * (1 - span(t, 620, 860)));
    } else if (spriteCfg.kind === 'magician-of-faith') {
      // Maga da Fé: anel arcano -> silhueta -> ergue o cajado lunar com brilho dourado!
      const heroZoom = Math.min((w * 0.36) / SPRITE_SHEETS.magicianOfFaith.frameW, (h * 0.48) / SPRITE_SHEETS.magicianOfFaith.frameH);
      const restZoom = heroZoom * 0.9;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;
      if (leaving === 0) {
        drawRing(ctx, e, sx, sy - 36 * zoom, 44 * zoom, t, span(t, 40, 560));
        drawEnergyBurst(stage, e, sx, sy - 42 * zoom, 48 * zoom, t, t >= 820 && t < 1560 ? 0.78 : 0.28);
        let frame = 0;
        if (t < 460) frame = 0;
        else if (t < 900) frame = 1;
        else if (t < 1560) frame = 2;
        else frame = Math.floor(t / 280) % 2 === 0 ? 2 : 1;
        if (stage.calm && t < revealAt) frame = 1;
        drawSprite(ctx, 'magicianOfFaith', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 880 && t < 1140) drawFlash(stage, e.light, 0.72 * (1 - span(t, 880, 1140)));
    } else if (spriteCfg.kind === 'spirit-reaper') {
      // Ceifeiro de Espíritos: névoa sombria -> silhueta -> golpe gigante de foice prateada!
      const heroZoom = Math.min((w * 0.68) / SPRITE_SHEETS.spiritReaper.frameW, (h * 0.56) / SPRITE_SHEETS.spiritReaper.frameH);
      const restZoom = heroZoom * 0.86;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 48 * zoom, 56 * zoom, t, t >= 920 && t < 1680 ? 0.82 : 0.3);
        let frame = 0;
        if (t < 480) frame = 0;
        else if (t < 940) frame = 1;
        else if (t < 1680) frame = seqFrame([2, 2, 3, 4], span(t, 940, 1680));
        else frame = Math.floor(t / 280) % 2 === 0 ? 1 : 4;
        if (stage.calm && t < revealAt) frame = 1;
        drawSprite(ctx, 'spiritReaper', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 940 && t < 1200) drawFlash(stage, '#ffffff', 0.76 * (1 - span(t, 940, 1200)));
    } else if (spriteCfg.kind === 'marshmallon') {
      // Marshmallon: silhueta -> Marshmallon saltita -> explosão surpresa de fogo e fumaça!
      const heroZoom = Math.min((w * 0.36) / SPRITE_SHEETS.marshmallon.frameW, (h * 0.36) / SPRITE_SHEETS.marshmallon.frameH);
      const restZoom = heroZoom * 0.92;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const bounce = Math.abs(Math.sin(t / 160)) * 8;
      const sy = bottomY - 12 + (h * 0.64 - (bottomY - 12)) * moveP - bounce;
      if (leaving === 0) {
        const frame = t < 440 ? 0 : 1;
        drawSprite(ctx, 'marshmallon', frame, sx, sy, zoom, dir, 'bottom');
        const boomP = span(t, 860, 1560);
        if (boomP > 0 && boomP < 1 && !stage.calm) {
          const bf = seqFrame([0, 1, 2, 3, 4, 5, 6, 7], boomP);
          drawSprite(ctx, 'marshmallonBoom', bf, sx + dir * 24 * zoom, sy - 20 * zoom, zoom * 1.15, dir, 'center');
        }
      }
      if (t >= 920 && t < 1180) drawFlash(stage, '#ffc36b', 0.72 * (1 - span(t, 920, 1180)));
    } else if (spriteCfg.kind === 'millennium-shield') {
      // Escudo do Milênio: cai do alto com impacto pesado -> muralha dourada impenetrável!
      const heroZoom = Math.min((w * 0.44) / SPRITE_SHEETS.millenniumShield.frameW, (h * 0.5) / SPRITE_SHEETS.millenniumShield.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const drop = 1 - easeOut(span(t, 120, 620));
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY - drop * h * 0.55 + (h * 0.68 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 38 * zoom, 56 * zoom, t, t >= 620 && t < 1660 ? 0.75 : 0.25);
        const frame = t < 620 ? 0 : 1;
        drawSprite(ctx, 'millenniumShield', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 620 && t < 900) drawFlash(stage, '#fef08a', 0.78 * (1 - span(t, 620, 900)));
    } else if (spriteCfg.kind === 'penguin-soldier') {
      // Soldado Pinguim: silhueta -> investida ágil -> corte giratório de gelo!
      const heroZoom = Math.min((w * 0.46) / SPRITE_SHEETS.penguinSoldier.frameW, (h * 0.44) / SPRITE_SHEETS.penguinSoldier.frameH);
      const restZoom = heroZoom * 0.9;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.66 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 24 * zoom, 44 * zoom, t, t >= 860 && t < 1540 ? 0.72 : 0.22);
        let frame = 0;
        if (t < 420) frame = 0;
        else if (t < 860) frame = 1;
        else if (t < 1540) frame = seqFrame([2, 3, 2, 3], span(t, 860, 1540));
        else frame = Math.floor(t / 240) % 2 === 0 ? 1 : 3;
        if (stage.calm && t < revealAt) frame = 1;
        drawSprite(ctx, 'penguinSoldier', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 880 && t < 1120) drawFlash(stage, '#a9e4ff', 0.7 * (1 - span(t, 880, 1120)));
    } else if (spriteCfg.kind === 'mystical-elf') {
      // Elfa Mística: coluna de luz celeste -> silhueta -> prece com estrelas brilhantes!
      const heroZoom = Math.min((w * 0.34) / SPRITE_SHEETS.mysticalElf.frameW, (h * 0.48) / SPRITE_SHEETS.mysticalElf.frameH);
      const restZoom = heroZoom * 0.9;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 38 * zoom, 50 * zoom, t, t >= 760 && t < 1540 ? 0.75 : 0.28);
        let frame = 0;
        if (t < 420) frame = 0;
        else if (t < 960) frame = seqFrame([1, 2, 3], span(t, 420, 960));
        else if (t < 1220) frame = 4;
        else frame = Math.floor(t / 260) % 2 === 0 ? 2 : 3;
        if (stage.calm && t < revealAt) frame = 2;
        drawSprite(ctx, 'mysticalElf', frame, sx, sy, zoom, dir, 'bottom');
        const fxP = span(t, 760, 1560);
        if (fxP > 0 && fxP < 1 && !stage.calm) {
          const ff = seqFrame([0, 1, 2, 3, 4], fxP);
          drawSprite(ctx, 'mysticalElfFx', ff, sx - 14 * zoom, sy - 44 * zoom, zoom * 1.1, 1, 'center');
          drawSprite(ctx, 'mysticalElfFx', (ff + 2) % 5, sx + 14 * zoom, sy - 28 * zoom, zoom * 1.1, -1, 'center');
        }
      }
      if (t >= 940 && t < 1200) drawFlash(stage, '#bae6fd', 0.72 * (1 - span(t, 940, 1200)));
    } else if (spriteCfg.kind === 'celtic-guardian') {
      // Guardião Celta: entrada veloz -> sequência de cortes com grande arco ciano da espada!
      const heroZoom = Math.min((w * 0.48) / SPRITE_SHEETS.celticGuardian.frameW, (h * 0.46) / SPRITE_SHEETS.celticGuardian.frameH);
      const restZoom = heroZoom * 0.9;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const dash = 1 - easeOut(span(t, 100, 560));
      const sx = cx - dir * w * 0.42 * dash + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 28 * zoom, 46 * zoom, t, t >= 860 && t < 1540 ? 0.74 : 0.24);
        let frame = 0;
        if (t < 420) frame = 0;
        else if (t < 820) frame = seqFrame([1, 2], span(t, 420, 820));
        else if (t < 1540) frame = seqFrame([3, 4, 4, 5], span(t, 820, 1540));
        else frame = Math.floor(t / 260) % 2 === 0 ? 5 : 1;
        if (stage.calm && t < revealAt) frame = 5;
        drawSprite(ctx, 'celticGuardian', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 880 && t < 1140) drawFlash(stage, '#bae6fd', 0.72 * (1 - span(t, 880, 1140)));
    } else if (spriteCfg.kind === 'la-jinn') {
      // La Jinn, o Gênio Místico da Lâmpada: silhueta -> poses do gênio -> rajada de vento cortante!
      const heroZoom = Math.min((w * 0.56) / SPRITE_SHEETS.laJinn.frameW, (h * 0.5) / SPRITE_SHEETS.laJinn.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 38 * zoom, 52 * zoom, t, t >= 920 && t < 1680 ? 0.78 : 0.28);
        let frame = 0;
        if (t < 420) frame = 0;
        else if (t < 920) frame = seqFrame([1, 2, 3, 4], span(t, 420, 920));
        else if (t < 1680) frame = 5;
        else frame = Math.floor(t / 260) % 2 === 0 ? 3 : 4;
        if (stage.calm && t < revealAt) frame = 3;
        drawSprite(ctx, 'laJinn', frame, sx, sy, zoom, dir, 'bottom');
        const windP = span(t, 920, 1680);
        if (windP > 0 && windP < 1 && !stage.calm) {
          const wf = seqFrame([0, 1, 2, 3], windP);
          const wx = sx + dir * (28 + windP * 68) * zoom;
          drawSprite(ctx, 'laJinnWind', wf, wx, sy - 36 * zoom, zoom * 1.15, dir, 'center');
        }
      }
      if (t >= 940 && t < 1200) drawFlash(stage, e.light, 0.74 * (1 - span(t, 940, 1200)));
    } else if (spriteCfg.kind === 'mirror-force') {
      // Força do Espelho: anel no chão -> domo brilhante sobe e explode em clarão rosa-branco!
      const heroZoom = Math.min((w * 0.78) / SPRITE_SHEETS.mirrorForce.frameW, (h * 0.56) / SPRITE_SHEETS.mirrorForce.frameH);
      const restZoom = heroZoom * 0.72;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.66 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 38 * zoom, 62 * zoom, t, t >= 680 && t < 1680 ? 0.85 : 0.3);
        let frame = 0;
        if (t < 1680) frame = seqFrame([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], span(t, 100, 1680));
        else frame = Math.floor(t / 220) % 2 === 0 ? 7 : 6;
        if (stage.calm && t < revealAt) frame = 7;
        drawSprite(ctx, 'mirrorForce', frame, sx, sy, zoom, 1, 'bottom');
      }
      if (t >= 860 && t < 1220) drawFlash(stage, '#fbcfe8', 0.82 * (1 - span(t, 860, 1220)));
    } else if (spriteCfg.kind === 'swords-of-light') {
      // Espadas da Luz Reveladora: faíscas no céu -> espadas douradas descem e cravam no chão!
      const heroZoom = Math.min((w * 0.58) / SPRITE_SHEETS.swordsOfLight.frameW, (h * 0.56) / SPRITE_SHEETS.swordsOfLight.frameH);
      const restZoom = heroZoom * 0.82;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.67 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 46 * zoom, 56 * zoom, t, t >= 620 && t < 1660 ? 0.82 : 0.28);
        let frame = 0;
        if (t < 1680) frame = seqFrame([0, 1, 2, 3, 3, 4, 5], span(t, 100, 1680));
        else frame = Math.floor(t / 240) % 2 === 0 ? 3 : 4;
        if (stage.calm && t < revealAt) frame = 3;
        drawSprite(ctx, 'swordsOfLight', frame, sx, sy, zoom, 1, 'bottom');
      }
      if (t >= 840 && t < 1180) drawFlash(stage, '#fef08a', 0.78 * (1 - span(t, 840, 1180)));
    } else if (spriteCfg.kind === 'mystical-typhoon') {
      // Tufão Espacial Místico: tornado branco gigante varrendo a tela em alta rotação!
      const heroZoom = Math.min((w * 0.44) / SPRITE_SHEETS.mysticalTyphoon.frameW, (h * 0.58) / SPRITE_SHEETS.mysticalTyphoon.frameH);
      const restZoom = heroZoom * 0.84;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sweep = Math.sin(span(t, 100, 1660) * Math.PI * 1.5) * 26 * (1 - moveP);
      const sx = cx + sweep + (spriteRestX - cx) * moveP;
      const sy = bottomY + (h * 0.68 - bottomY) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy - 50 * zoom, 54 * zoom, t, t < revealAt ? 0.72 : 0.28);
        const frame = t < 1680 ? seqFrame([0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 6], span(t, 100, 1680)) : Math.floor(t / 140) % 5;
        drawSprite(ctx, 'mysticalTyphoon', frame, sx, sy, zoom, dir, 'bottom');
      }
      if (t >= 860 && t < 1140) drawFlash(stage, '#99f6e4', 0.72 * (1 - span(t, 860, 1140)));
    } else if (spriteCfg.kind === 'monster-reborn') {
      // Reviver Monstro: Ankh azul girando em brilho sagrado -> explosão de luz e estrelas!
      const heroZoom = Math.min((w * 0.52) / SPRITE_SHEETS.monsterReborn.frameW, (h * 0.56) / SPRITE_SHEETS.monsterReborn.frameH);
      const restZoom = heroZoom * 0.84;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = h * 0.45 + (cy - h * 0.45) * moveP;
      if (leaving === 0) {
        drawRing(ctx, e, sx, sy, 52 * zoom, t, span(t, 40, 620));
        drawEnergyBurst(stage, e, sx, sy, 58 * zoom, t, t >= 820 && t < 1700 ? 0.88 : 0.32);
        let frame = 0;
        if (t < 1700) frame = seqFrame([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], span(t, 100, 1700));
        else frame = Math.floor(t / 200) % 4;
        if (stage.calm && t < revealAt) frame = 0;
        drawSprite(ctx, 'monsterReborn', frame, sx, sy, zoom, 1, 'center');
      }
      if (t >= 1100 && t < 1440) drawFlash(stage, '#bae6fd', 0.84 * (1 - span(t, 1100, 1440)));
    } else if (spriteCfg.kind === 'ring-of-destruction') {
      // Anel da Destruição: anel flamejante girando -> explosões de fogo em cadeia!
      const heroZoom = Math.min((w * 0.44) / SPRITE_SHEETS.ringOfDestruction.frameW, (h * 0.44) / SPRITE_SHEETS.ringOfDestruction.frameH);
      const restZoom = heroZoom * 0.88;
      const moveP = easeOut(revealed);
      const zoom = heroZoom + (restZoom - heroZoom) * moveP;
      const sx = cx + (spriteRestX - cx) * moveP;
      const sy = h * 0.45 + (cy - h * 0.45) * moveP;
      if (leaving === 0) {
        drawEnergyBurst(stage, e, sx, sy, 54 * zoom, t, t >= 760 && t < 1680 ? 0.85 : 0.3);
        const rf = Math.floor(t / 130) % 3;
        drawSprite(ctx, 'ringOfDestruction', rf, sx, sy, zoom, 1, 'center');
        const fireP = span(t, 760, 1680);
        if (fireP > 0 && fireP < 1 && !stage.calm) {
          const ff = seqFrame([0, 1, 2, 3, 4, 5, 6, 7], fireP);
          drawSprite(ctx, 'ringFire', ff, sx + dir * 22 * zoom, sy, zoom * 1.15, dir, 'center');
          drawSprite(ctx, 'ringFire', (ff + 3) % 8, sx - dir * 22 * zoom, sy - 6 * zoom, zoom * 1.05, (-dir) as 1 | -1, 'center');
        }
      }
      if (t >= 860 && t < 1200) drawFlash(stage, '#ffc36b', 0.8 * (1 - span(t, 860, 1200)));
    } else {
      // Maldição do Dragão: rasante diagonal veloz com rastro dourado
      const swoopP = span(t, 160, 1480);
      const restZoom = Math.min((w * 0.36) / SPRITE_SHEETS.curseOfDragon.frameW, (h * 0.32) / SPRITE_SHEETS.curseOfDragon.frameH);
      if (leaving === 0) {
        if (swoopP > 0 && t < revealAt) {
          const q = easeOut(swoopP);
          const sx = cx - dir * w * 0.62 + dir * w * 0.62 * q;
          const sy = h * 0.14 + (h * 0.48 - h * 0.14) * q + Math.sin(q * Math.PI) * 14;
          const frame = swoopP < 0.2 ? 0 : Math.floor(t / 95) % 2 === 0 ? 2 : 1;
          drawEnergyBurst(stage, e, sx, sy, 36, t, 0.55);
          drawSprite(ctx, 'curseOfDragon', frame, sx, sy, restZoom * (1.25 - 0.15 * q), dir, 'center');
        } else if (t >= revealAt) {
          const hover = Math.sin(t / 180) * 4;
          drawSprite(ctx, 'curseOfDragon', Math.floor(t / 170) % 2 === 0 ? 1 : 2, spriteRestX, cy + hover, restZoom, dir, 'center');
        }
      }
      if (t >= 760 && t < 980) drawFlash(stage, e.light, 0.6 * (1 - span(t, 760, 980)));
    }

    // --- CARTA: surge no clímax e permanece exibida junto do monstro até a saída ---
    if (card) {
      if (leaving > 0) {
        const p = leaving * leaving;
        const unit = w / window.innerWidth;
        const gx = target ? target.cx * unit : cx;
        const gy = target ? target.cy * unit : cy;
        whole(ctx, card, cardHomeX + (gx - cardHomeX) * p, cy + (gy - cy) * p, 1 - p * 0.78);
      } else if (t >= revealAt) {
        const pop = easeOut(span(t, revealAt, revealAt + 260));
        drawAura(stage, e, card, cardHomeX, cy, t);
        whole(ctx, card, cardHomeX, cy, 1.18 - 0.18 * pop);
      }
    }

    if (t >= revealAt) drawFlash(stage, '#ffffff', 0.85 * (1 - span(t, revealAt, revealAt + 260)));
    ctx.restore();

    drawBars(stage, e, power);
    if (leaving === 0) {
      const subtitle =
        def.frameType === 'spell'
          ? 'Magia ativada!'
          : def.frameType === 'trap'
            ? 'Armadilha ativada!'
            : `ATK ${def.atk ?? 0}   DEF ${def.def ?? 0}`;
      drawPlate(stage, e, def.name, e.line || subtitle, span(t, revealAt, revealAt + 240), dir);
    }
  }, cues, onEnd);
  return total;
}

/** Mostra a chegada do monstro e devolve quanto a cena dura, para o oponente esperar. */
export function playSummonScene(
  def: CardDef,
  owner: PlayerId,
  target: { cx: number; cy: number } | null,
  onEnd: () => void,
): number {
  const spriteCfg = getMonsterSpriteScene(def.id);
  if (spriteCfg) {
    return playSpriteSummonScene(def, owner, target, spriteCfg, onEnd);
  }
  const e = entranceOf(def);
  const dir = owner === 'player' ? 1 : -1;
  const total = SUMMON_MS[e.tier];
  // Chefe tem um prelúdio de tempestade antes da entrada
  const start = e.tier === 2 ? 620 : 90;
  const landed = start + (e.tier === 2 ? 760 : 620);
  const outAt = total - 260;
  const cues: [number, () => void][] = [[start, playSceneFlip], [landed, playSceneReveal]];
  let card: CardPiece | null = null;

  runScene(total, (stage, t) => {
    const { ctx, w, h } = stage;
    card ??= makeCard(stage, def, e, Math.min(h * (0.6 + e.tier * 0.02), (w * 0.72) / RATIO));
    const leaving = span(t, outAt, total);
    const power = span(t, 0, 140) * (1 - leaving);
    const cx = w / 2;
    const cy = h * 0.425;

    ctx.save();
    shake(stage, t, landed, 260 + e.tier * 120, 2 + e.tier * 2);
    drawBackdrop(stage, e, t, power, dir);
    if (e.tier === 2 && t < start + 200 && !stage.calm) {
      const beat = Math.floor(t / 150);
      if (t % 150 < 85) {
        bolt(ctx, w * (0.1 + rand(beat + e.seed) * 0.8), 0, h, beat * 13 + e.seed, e);
        drawFlash(stage, e.light, 0.22);
      }
    }
    if (card) {
      if (leaving > 0) {
        const p = leaving * leaving;
        const unit = w / window.innerWidth;
        const gx = target ? target.cx * unit : cx;
        const gy = target ? target.cy * unit : cy;
        whole(ctx, card, cx + (gx - cx) * p, cy + (gy - cy) * p, 1 - p * 0.78);
      } else {
        if (e.kind === 'circulo' && t > start) {
          drawRing(ctx, e, cx, cy, card.ch * 0.62, t, span(t, start, landed));
        }
        if (t >= landed) {
          drawAura(stage, e, card, cx, cy, t);
          whole(ctx, card, cx, cy, 1 + 0.07 * (1 - easeOut(span(t, landed, landed + 200))));
        } else if (t >= start) {
          const p = span(t, start, landed);
          if (stage.calm) {
            ctx.globalAlpha = p;
            whole(ctx, card, cx, cy);
            ctx.globalAlpha = 1;
          } else {
            drawEntrance(stage, e, card, cx, cy, p, t);
          }
        }
      }
    }
    if (t >= landed) drawFlash(stage, '#ffffff', 0.9 - span(t, landed, landed + 200));
    ctx.restore();

    drawBars(stage, e, power);
    if (leaving === 0) {
      const stats = `ATK ${def.atk ?? 0}   DEF ${def.def ?? 0}`;
      drawPlate(stage, e, def.name, e.line || stats, span(t, landed, landed + 200), dir);
    }
  }, cues, onEnd);
  return total;
}

function drawStrike(stage: Stage, e: Entrance, x0: number, x1: number, y: number, t: number, p: number): void {
  const { ctx } = stage;
  if (p <= 0 || p >= 1) return;
  const dir = x1 > x0 ? 1 : -1;
  if (e.strike === 'cortes') {
    const blades = e.kind === 'garras' ? 3 : 2;
    for (let i = 0; i < blades; i++) {
      const lean = e.kind === 'garras' ? 1 : i % 2 ? -1 : 1;
      const off = e.kind === 'garras' ? (i - 1) * 20 : 0;
      slash(ctx, x1 - dir * 48 + off, y - 58 * lean, x1 + dir * 48 + off, y + 58 * lean, span(p, i * 0.16, 0.6 + i * 0.16), 6, e);
    }
  } else if (e.strike === 'feixe') {
    const reach = (x1 - x0 + dir * 30) * easeOut(span(p, 0, 0.3));
    const thin = 1 - span(p, 0.65, 1);
    const pulse = Math.floor(t / 45) % 2;
    for (const [half, color] of [[13 + pulse, e.main], [8, e.light], [3 + pulse, '#ffffff']] as const) {
      const tall = Math.round(half * thin);
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(Math.min(x0, x0 + reach)), Math.round(y - tall), Math.round(Math.abs(reach)), tall * 2);
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const q = span(p, i * 0.03, 0.42 + i * 0.03);
      if (q <= 0 || q >= 1) continue;
      const size = 5 + Math.round(rand(i + e.seed) * 9);
      const px = x0 + (x1 - x0) * q;
      const py = y + (rand(i + 30) - 0.5) * 60 - Math.sin(q * Math.PI) * 26;
      ctx.fillStyle = e.main;
      ctx.fillRect(Math.round(px - size / 2 - 1), Math.round(py - size / 2 - 1), size + 2, size + 2);
      ctx.fillStyle = e.light;
      ctx.fillRect(Math.round(px - size / 4), Math.round(py - size / 4), Math.ceil(size / 2), Math.ceil(size / 2));
    }
  }
}

/** A carta atingida se parte em pedaços que voam para longe do golpe. */
function drawShatter({ ctx }: Stage, e: Entrance, c: CardPiece, cx: number, cy: number, dir: number, p: number): void {
  const cols = 5;
  const rows = 7;
  const pw = Math.ceil(c.cw / cols);
  const ph = Math.ceil(c.ch / rows);
  ctx.globalAlpha = 1 - p * p;
  for (let i = 0; i < cols * rows; i++) {
    const px = (i % cols) * pw;
    const py = Math.floor(i / cols) * ph;
    const push = 26 + rand(i + e.seed) * 90;
    piece(
      ctx, c,
      cx - c.cw / 2 + dir * push * p + (px - c.cw / 2) * p * 0.6,
      cy - c.ch / 2 + (py - c.ch / 2) * p * 0.8 + 90 * p * p,
      px, py, Math.min(pw, c.cw - px), Math.min(ph, c.ch - py),
    );
  }
  ctx.globalAlpha = 1;
}

/** Ataque: a carta avança, solta o golpe do seu tipo e atinge o alvo (ou o jogador). */
export function playAttackScene(
  def: CardDef,
  owner: PlayerId,
  destroyed: CardDef | null,
  damage: number,
  onEnd: () => void,
): number {
  const e = entranceOf(def);
  const spriteCfg = getMonsterSpriteScene(def.id);
  const dir: 1 | -1 = owner === 'player' ? 1 : -1;
  const hit = 400;
  let card: CardPiece | null = null;
  let victim: CardPiece | null = null;

  runScene(ATTACK_MS, (stage, t) => {
    const { ctx, w, h } = stage;
    const tall = Math.min(h * 0.5, (w * 0.38) / RATIO);
    card ??= makeCard(stage, def, e, tall);
    if (destroyed) victim ??= makeCard(stage, destroyed, entranceOf(destroyed), tall * 0.9);
    const leaving = span(t, ATTACK_MS - 160, ATTACK_MS);
    const power = span(t, 0, 90) * (1 - leaving);
    const cy = h * 0.43;
    const reach = Math.min(w * 0.25, 120);
    const homeX = w / 2 - dir * reach;
    const foeX = w / 2 + dir * reach;

    ctx.save();
    shake(stage, t, hit + 60, 340, 4 + e.tier);
    drawBackdrop(stage, e, t * 1.8, power, dir);
    ctx.globalAlpha = 1 - leaving;
    const p = span(t, hit, hit + 420);
    if (victim) {
      const broken = span(t, hit + 130, ATTACK_MS - 60);
      if (broken > 0) drawShatter(stage, e, victim, foeX, cy, dir, broken);
      else whole(ctx, victim, foeX, cy);
    }
    if (card) {
      const enter = easeOut(span(t, 0, 200));
      const back = Math.sin(span(t, 210, hit) * Math.PI) * 14;
      const lunge = Math.sin(span(t, hit - 40, hit + 260) * Math.PI) * (e.strike === 'cortes' ? reach : 22);
      const x = homeX - dir * (1 - enter) * w * 0.6 + dir * (lunge - back);
      whole(ctx, card, x, cy, 1, dir * (lunge > 0 ? 0.1 : -0.08 * span(t, 210, hit)));

      // Sprite de ataque dos monstros principais ao lado da carta
      if (spriteCfg && !stage.calm) {
        const bottomY = cy + tall * 0.48;
        if (spriteCfg.kind === 'blue-eyes') {
          const z = Math.min(1.15, (h * 0.44) / SPRITE_SHEETS.blueEyes.frameH);
          const sx = x + dir * (card.cw * 0.35);
          const frame = t < hit ? 10 : seqFrame([11, 12, 13, 14, 15], p);
          if (t >= hit && p < 0.95) {
            drawBlueEyesBeamTail(stage, sx, bottomY, z, dir, frame <= 13 ? 0 : 2);
          }
          drawSprite(ctx, 'blueEyes', frame, sx, bottomY, z, dir, 'bottom');
        } else if (spriteCfg.kind === 'dark-magician') {
          const z = Math.min(1.1, (h * 0.46) / SPRITE_SHEETS.darkMagician.frameH);
          const sx = x + dir * (card.cw * 0.3);
          const frame = t < hit ? 2 : seqFrame([3, 4, 5, 6, 7, 8], p);
          drawSprite(ctx, 'darkMagician', frame, sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'dark-magician-girl') {
          const z = Math.min(1.2, (h * 0.42) / SPRITE_SHEETS.darkMagicianGirl.frameH);
          const sx = x + dir * (card.cw * 0.3);
          const frame = t < hit ? 4 : seqFrame([5, 6, 7, 8], p);
          drawSprite(ctx, 'darkMagicianGirl', frame, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            const ox = sx + (foeX - sx) * easeOut(p);
            drawSprite(ctx, 'dmgOrb', Math.floor(t / 60) % 2, ox, cy, z * 1.1, dir, 'center');
          }
        } else if (spriteCfg.kind === 'summoned-skull') {
          const z = Math.min(0.95, (h * 0.44) / SPRITE_SHEETS.summonedSkull.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'summonedSkull', t < hit ? 1 : 2, sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, x + (dir * card.cw) / 2, foeX, cy, t, p);
          if (p > 0 && p < 1) {
            const bz = (h * 0.92) / SPRITE_SHEETS.summonedLightning.frameH;
            drawSprite(ctx, 'summonedLightning', seqFrame([0, 1, 2, 3, 4, 5, 6], p), foeX, h * 0.48, bz, dir, 'center');
          }
        } else if (spriteCfg.kind === 'blue-eyes-ultimate') {
          const z = Math.min(1.05, (h * 0.44) / SPRITE_SHEETS.blueEyesUltimate.frameH);
          const sx = x + dir * (card.cw * 0.34);
          if (t >= hit && p < 0.95) {
            drawBlueEyesBeamTail(stage, sx - dir * 18 * z, bottomY - 4 * z, z * 1.1, dir, Math.floor(t / 65) % 2);
          }
          drawSprite(ctx, 'blueEyesUltimate', t < hit ? 9 : 10, sx, bottomY, z, dir, 'bottom');
        } else if (spriteCfg.kind === 'slifer') {
          const z = Math.min(1.0, (h * 0.44) / SPRITE_SHEETS.slifer.frameH);
          const sx = x + dir * (card.cw * 0.32);
          drawSprite(ctx, 'slifer', t < hit ? 9 : seqFrame([10, 11, 10, 11], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'obelisk') {
          const z = Math.min(1.1, (h * 0.44) / SPRITE_SHEETS.obelisk.frameH);
          const sx = x + dir * (card.cw * 0.32);
          drawSprite(ctx, 'obelisk', t < hit ? 10 : seqFrame([11, 12, 13, 14], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 28 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'ra') {
          const z = Math.min(1.1, (h * 0.44) / SPRITE_SHEETS.ra.frameH);
          const sx = x + dir * (card.cw * 0.32);
          drawSprite(ctx, 'ra', t < hit ? 10 : seqFrame([12, 13, 12, 13], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 28 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'exodia') {
          const z = Math.min(1.0, (h * 0.46) / SPRITE_SHEETS.exodia.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'exodia', t < hit ? 10 : seqFrame([11, 12, 13, 12], p), sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            drawObliterateBeam(stage, sx + dir * 20 * z, bottomY - 30 * z, dir, p, t);
          }
        } else if (spriteCfg.kind === 'black-chaos') {
          const z = Math.min(0.95, (h * 0.46) / SPRITE_SHEETS.blackChaos.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'blackChaos', t < hit ? 8 : seqFrame([9, 10, 11, 12], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'dark-paladin') {
          const z = Math.min(0.92, (h * 0.48) / SPRITE_SHEETS.darkPaladin.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'darkPaladin', t < hit ? 4 : seqFrame([5, 6, 7, 8], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 22 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'shining-dragon') {
          const z = Math.min(0.95, (h * 0.44) / SPRITE_SHEETS.shiningDragon.frameH);
          const sx = x + dir * (card.cw * 0.32);
          if (p > 0 && p < 1) {
            drawSprite(ctx, 'shiningNova', seqFrame([2, 4, 6, 8, 9], p), foeX, cy, z * 1.1, 1, 'center');
          }
          drawSprite(ctx, 'shiningDragon', 0, sx, cy, z, dir, 'center');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'red-eyes') {
          const z = Math.min(0.95, (h * 0.44) / SPRITE_SHEETS.redEyes.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'redEyes', t < hit ? 1 : 2, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            const fx = sx + (foeX - sx) * easeOut(p);
            drawSprite(ctx, 'redEyesFire', seqFrame([0, 1, 2, 3, 4, 5, 6], p), fx, cy, z * 1.05, dir, 'center');
          }
        } else if (spriteCfg.kind === 'buster-blader') {
          const z = Math.min(1.1, (h * 0.44) / SPRITE_SHEETS.busterBlader.frameH);
          const sx = x + dir * (card.cw * 0.32);
          drawSprite(ctx, 'busterBlader', t < hit ? 2 : seqFrame([3, 4, 4, 3], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 20 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'black-luster') {
          const z = Math.min(1.05, (h * 0.44) / SPRITE_SHEETS.blackLuster.frameH);
          const sx = x + dir * (card.cw * 0.4);
          drawSprite(ctx, 'blackLuster', t < hit ? 4 : seqFrame([5, 6, 7, 8], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'gaia') {
          const z = Math.min(1.05, (h * 0.44) / SPRITE_SHEETS.gaia.frameH);
          const sx = x + dir * (card.cw * 0.32);
          drawSprite(ctx, 'gaia', t < hit ? 1 : (Math.floor(t / 90) % 2 === 0 ? 2 : 3), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 24 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'thousand-dragon') {
          const z = Math.min(0.85, (h * 0.46) / SPRITE_SHEETS.thousandDragon.frameH);
          const sx = x + dir * (card.cw * 0.52);
          drawSprite(ctx, 'thousandDragon', t < hit ? 6 : 7, sx, bottomY, z, dir, 'bottom');
        } else if (spriteCfg.kind === 'time-wizard') {
          const z = Math.min(0.95, (h * 0.44) / SPRITE_SHEETS.timeWizard.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'timeWizard', t < hit ? 1 : 2, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            drawSprite(ctx, 'timeMagic', seqFrame([0, 1, 2, 3, 4, 5], p), foeX, cy, z * 1.1, 1, 'center');
          }
        } else if (spriteCfg.kind === 'celtic-guardian') {
          const z = Math.min(1.25, (h * 0.42) / SPRITE_SHEETS.celticGuardian.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'celticGuardian', t < hit ? 2 : seqFrame([3, 4, 4, 5], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 18 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'la-jinn') {
          const z = Math.min(1.05, (h * 0.44) / SPRITE_SHEETS.laJinn.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'laJinn', t < hit ? 3 : 5, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            const wx = sx + (foeX - sx) * easeOut(p);
            drawSprite(ctx, 'laJinnWind', seqFrame([0, 1, 2, 3], p), wx, cy, z * 1.1, dir, 'center');
          }
        } else if (spriteCfg.kind === 'spirit-reaper') {
          const z = Math.min(0.9, (h * 0.46) / SPRITE_SHEETS.spiritReaper.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'spiritReaper', t < hit ? 1 : seqFrame([2, 2, 3, 4], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 22 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'penguin-soldier') {
          const z = Math.min(1.25, (h * 0.4) / SPRITE_SHEETS.penguinSoldier.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'penguinSoldier', t < hit ? 1 : seqFrame([2, 3, 2, 3], p), sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 16 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'mystical-elf') {
          const z = Math.min(1.0, (h * 0.44) / SPRITE_SHEETS.mysticalElf.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'mysticalElf', t < hit ? 2 : 3, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            drawSprite(ctx, 'mysticalElfFx', seqFrame([0, 1, 2, 3, 4], p), foeX, cy, z * 1.15, 1, 'center');
          }
          drawStrike(stage, e, sx + dir * 16 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'magician-of-faith') {
          const z = Math.min(1.0, (h * 0.44) / SPRITE_SHEETS.magicianOfFaith.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'magicianOfFaith', t < hit ? 1 : 2, sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 16 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'marshmallon') {
          const z = Math.min(1.3, (h * 0.36) / SPRITE_SHEETS.marshmallon.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'marshmallon', 1, sx, bottomY, z, dir, 'bottom');
          if (p > 0 && p < 1) {
            drawSprite(ctx, 'marshmallonBoom', seqFrame([0, 1, 2, 3, 4, 5, 6, 7], p), foeX, cy, z * 1.15, dir, 'center');
          }
        } else if (spriteCfg.kind === 'kuriboh') {
          const z = Math.min(1.1, (h * 0.4) / SPRITE_SHEETS.kuriboh.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'kuriboh', t < hit ? 2 : 3, sx, cy, z, dir, 'center');
          drawStrike(stage, e, sx + dir * 16 * z, foeX, cy, t, p);
        } else if (spriteCfg.kind === 'millennium-shield') {
          const z = Math.min(1.0, (h * 0.44) / SPRITE_SHEETS.millenniumShield.frameH);
          const sx = x + dir * (card.cw * 0.3);
          drawSprite(ctx, 'millenniumShield', 1, sx, bottomY, z, dir, 'bottom');
          drawStrike(stage, e, sx + dir * 18 * z, foeX, cy, t, p);
        } else {
          drawStrike(stage, e, x + (dir * card.cw) / 2, foeX, cy, t, p);
        }
      } else {
        drawStrike(stage, e, x + (dir * card.cw) / 2, foeX, cy, t, p);
      }
    }
    if (damage > 0 && t > hit + 130) {
      const rise = easeOut(span(t, hit + 130, hit + 330));
      ctx.font = "34px 'Jersey 15', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#ff6b72';
      ctx.strokeText(`-${damage}`, foeX, cy - rise * 22);
      ctx.fillText(`-${damage}`, foeX, cy - rise * 22);
    }
    ctx.globalAlpha = 1;
    drawFlash(stage, '#ffffff', t >= hit + 90 ? 0.8 - span(t, hit + 90, hit + 210) : 0);
    ctx.restore();
    drawBars(stage, e, power);
    if (leaving === 0) drawPlate(stage, e, def.name, 'Ataca!', span(t, 60, 220), dir);
  }, [[hit, playMonsterStrike]], onEnd);
  return ATTACK_MS;
}
