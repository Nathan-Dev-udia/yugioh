/**
 * Cenas de invocação e de ataque, em um canvas por cima do duelo. Clique ou tecla pula.
 * A carta é sempre a estrela: os efeitos ficam atrás dela ou somem antes de ela parar.
 */

import type { CardDef } from '../cards/types.ts';
import { ATTACK_MS, entranceOf, SUMMON_MS, type Entrance } from './entrances.ts';
import { playMonsterStrike, playSceneFlip, playSceneReveal } from './sound.ts';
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

/** Adianta a fonte e as artes das cartas deste duelo. */
export function preloadScenes(sources: Iterable<string>): void {
  for (const src of sources) getImage(src);
  void document.fonts?.load("20px 'Jersey 15'");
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

/** Mostra a chegada do monstro e devolve quanto a cena dura, para o oponente esperar. */
export function playSummonScene(
  def: CardDef,
  owner: PlayerId,
  target: { cx: number; cy: number } | null,
  onEnd: () => void,
): number {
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
  const dir = owner === 'player' ? 1 : -1;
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
      drawStrike(stage, e, x + (dir * card.cw) / 2, foeX, cy, t, p);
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
