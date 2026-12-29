/**
 * Retoques do jogo sobre as peças LPC, aplicados depois da cor:
 * rosto novo (o original tem as pupilas viradas para fora e não tem boca),
 * calçados com sola e cadarço, e corpo menos largo de frente e de costas.
 */
const FRAME = 64;
const COLS = 9;
const UP = 0;
const DOWN = 2;
const RIGHT = 3;

type Rgb = readonly [number, number, number];

const INK: Rgb = [39, 25, 32];
const IRIS: Rgb = [112, 72, 58];
const WHITE: Rgb = [255, 255, 255];

/** Quadro de 64×64 dentro da folha, com coordenadas próprias. */
class FrameView {
  private readonly data: Uint8ClampedArray;
  private readonly stride: number;
  private readonly origin: number;

  constructor(image: ImageData, col: number, row: number) {
    this.data = image.data;
    this.stride = image.width;
    this.origin = row * FRAME * image.width + col * FRAME;
  }

  private at(x: number, y: number): number {
    return (this.origin + y * this.stride + x) * 4;
  }

  filled(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < FRAME && y < FRAME && this.data[this.at(x, y) + 3] > 0;
  }

  get(x: number, y: number): Rgb {
    const i = this.at(x, y);
    return [this.data[i], this.data[i + 1], this.data[i + 2]];
  }

  set(x: number, y: number, [r, g, b]: Rgb): void {
    const i = this.at(x, y);
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = 255;
  }

  clear(x: number, y: number): void {
    this.data[this.at(x, y) + 3] = 0;
  }

  copy(fromX: number, toX: number, y: number): void {
    const from = this.at(fromX, y);
    this.data.copyWithin(this.at(toX, y), from, from + 4);
  }
}

const shade = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];
const light = ([r, g, b]: Rgb): number => r * 0.3 + g * 0.59 + b * 0.11;

/** O ciano ao lado da pupila só existe nos olhos: marca a altura deles em cada quadro. */
function findEyeRow(view: FrameView): number | null {
  for (let y = 24; y < 36; y++) {
    for (let x = 24; x < 40; x++) {
      if (!view.filled(x, y)) continue;
      const [r, g, b] = view.get(x, y);
      if (r === 0x57 && g === 0xce && b === 0xe4) return y;
    }
  }
  return null;
}

function retouchFace(view: FrameView, row: number): void {
  const eye = findEyeRow(view);
  if (eye === null) return;
  const front = row === DOWN;
  // O perfil direito é o esquerdo espelhado
  const px = (x: number): number => (row === RIGHT ? FRAME - 1 - x : x);
  const skin = view.get(front ? 31 : px(27), eye);
  const lips: Rgb = [skin[0] * 0.74, skin[1] * 0.5, skin[2] * 0.5];

  const clearFrom = front ? 26 : 28;
  const clearTo = front ? 37 : 32;
  for (let y = eye - 1; y <= eye + 2; y++) {
    for (let x = clearFrom; x <= clearTo; x++) view.set(px(x), y, skin);
  }

  /** `x`: coluna esquerda da pupila; `outer`: para que lado o cílio se alonga */
  const drawEye = (x: number, outer: number): void => {
    for (const dx of [0, 1]) {
      view.set(px(x + dx), eye - 1, INK);
      view.set(px(x + dx), eye, INK);
      view.set(px(x + dx), eye + 1, INK);
      view.set(px(x + dx), eye + 2, IRIS);
    }
    view.set(px(outer), eye - 1, INK);
  };

  if (front) {
    drawEye(27, 26);
    drawEye(35, 37);
    // O brilho do mesmo lado nos dois olhos é o que faz o olhar ficar reto
    view.set(27, eye, WHITE);
    view.set(35, eye, WHITE);
    view.set(31, eye + 4, lips);
    view.set(32, eye + 4, lips);
  } else {
    drawEye(28, 30);
    view.set(px(29), eye, WHITE);
    view.set(px(27), eye + 4, lips);
    view.set(px(28), eye + 4, lips);
  }
}

function retouchShoes(view: FrameView, row: number, laces: boolean): void {
  const facing = row === DOWN || row === UP;
  let top = FRAME;
  let brightest: Rgb = [0, 0, 0];
  for (let y = 48; y < FRAME; y++) {
    for (let x = 0; x < FRAME; x++) {
      if (!view.filled(x, y)) continue;
      top = Math.min(top, y);
      const color = view.get(x, y);
      if (light(color) > light(brightest)) brightest = color;
    }
  }
  if (top === FRAME) return;

  // De frente e de costas a ponta abre para fora como uma bola: tira a coluna que sobra
  if (facing) {
    for (const side of [-1, 1]) {
      let edge = side < 0 ? 0 : FRAME - 1;
      const hasColumn = (x: number): boolean => Array.from({ length: 16 }, (_, i) => 48 + i).some((y) => view.filled(x, y));
      while (!hasColumn(edge) && edge !== 32) edge -= side;
      for (let y = 48; y < FRAME; y++) {
        if (!view.filled(edge, y)) continue;
        view.clear(edge, y);
        view.set(edge - side, y, INK);
      }
    }
  }

  const pale = light(brightest) > 190;
  const sole: Rgb = laces ? (pale ? [150, 162, 186] : [246, 240, 226]) : shade(brightest, 0.42);
  const lace: Rgb = pale ? [150, 162, 186] : [246, 240, 226];

  // Sola: último pixel colorido de cada coluna, logo acima do contorno
  for (let x = 0; x < FRAME; x++) {
    let y = FRAME - 1;
    while (y > 48 && !view.filled(x, y)) y--;
    if (y - 2 > 48 && view.filled(x, y - 1) && light(view.get(x, y - 1)) > 60) view.set(x, y - 1, sole);
  }

  if (!laces || row !== DOWN) return;
  for (const half of [0, 32]) {
    // Cadarço: dois riscos no peito de cada pé
    let min = FRAME;
    let max = -1;
    let footTop = FRAME;
    for (let y = 48; y < FRAME; y++) {
      for (let x = half; x < half + 32; x++) {
        if (!view.filled(x, y)) continue;
        min = Math.min(min, x);
        max = Math.max(max, x);
        footTop = Math.min(footTop, y);
      }
    }
    if (max < 0) continue;
    const mid = Math.floor((min + max) / 2);
    for (const y of [footTop + 2, footTop + 4]) {
      for (const x of [mid, mid + 1]) {
        if (view.filled(x, y) && light(view.get(x, y)) > 60) view.set(x, y, lace);
      }
    }
  }
}

/** Fecha 1 pixel de cada lado: no tronco, na junção do braço; nas pernas, no vão do meio. */
function slimBody(view: FrameView): void {
  for (let y = 30; y < FRAME; y++) {
    const cut = y < 48 ? 24 : 31;
    for (let x = cut; x > 0; x--) view.copy(x - 1, x, y);
    for (let x = FRAME - 1 - cut; x < FRAME - 1; x++) view.copy(x + 1, x, y);
  }
}

export function retouchPiece(ctx: CanvasRenderingContext2D, path: string): void {
  const isHead = path.startsWith('head/');
  const isShoes = path.startsWith('feet/');
  const isBody = isShoes || /^(body|legs|torso)\//.test(path);
  if (!isHead && !isBody) return;
  const image = ctx.getImageData(0, 0, COLS * FRAME, 4 * FRAME);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < COLS; col++) {
      const view = new FrameView(image, col, row);
      if (isHead && row !== UP) retouchFace(view, row);
      if (isShoes) retouchShoes(view, row, path.includes('/shoes/'));
      if (isBody && (row === UP || row === DOWN)) {
        slimBody(view);
        // O corpo masculino vem bem mais largo e de pernas abertas
        if (path.endsWith('/male')) slimBody(view);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}
