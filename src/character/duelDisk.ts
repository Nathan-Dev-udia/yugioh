/**
 * Disco de Duelo: o aparelho que os duelistas usam no braço esquerdo.
 * Desenhado por código sobre as folhas de caminhada e, grande, na hora de ganhar o item.
 */
const FRAME = 64;

const COLORS: Record<string, string> = {
  K: '#271920', // contorno
  W: '#f4f1e6', // lâmina branca
  S: '#b9c0cf', // sombra do branco
  D: '#7d869c', // metal
  R: '#d8433f', // gema
  P: '#ffb3a6', // brilho da gema
  Y: '#f0b83c', // friso dourado
  B: '#3b67b5', // casa de carta
};

/** De frente ou de costas: a pulseira no antebraço e a lâmina por fora, da altura do cotovelo até abaixo da mão */
const FRONT = [
  '.....KKK..',
  '....KWWSK.',
  '....KWWWSK',
  '....KWBWSK',
  '.KKKKWBWSK',
  'KDSSKWWWSK',
  'KSYRYWWWSK',
  'KSYRYWWWSK',
  'KDSSKWWWSK',
  '.KKKKWBWSK',
  '....KWBWSK',
  '....KWWSDK',
  '....KSSDK.',
  '.....KKK..',
];
/** De lado: a lâmina inteira, com a gema no meio */
const SIDE = [
  '...KKK...',
  '..KWWSK..',
  '..KWBWSK.',
  '.KWWBWSK.',
  '.KWWWWSK.',
  'KWYYYWSK.',
  'KYYRYYWSK',
  'KYRPRYWSK',
  'KYYRYYWSK',
  'KWYYYWSK.',
  '.KWWWSK..',
  '.KWBWSK..',
  '..KWSDK..',
  '...KKK...',
];

/** Centro do antebraço esquerdo em cada quadro: parado e os 8 da caminhada */
const ARM_LEFT: readonly (readonly [number, number])[] = [
  [39, 43], [35, 42], [36, 42], [40, 43], [41, 42], [43, 42], [42, 42], [40, 43], [38, 43],
];
/** Balanço vertical do corpo de frente e de costas */
const BOB = [0, 0, 0, 1, 0, 0, 0, 1, 0];

function stamp(ctx: CanvasRenderingContext2D, art: string[], x: number, y: number, flip: boolean): void {
  art.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = COLORS[row[flip ? row.length - 1 - dx : dx]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  });
}

/** Linhas da folha: costas, esquerda, frente, direita. A `parte` diz se vai atrás ou na frente do corpo. */
export function drawDiskOnSheet(ctx: CanvasRenderingContext2D, part: 'atras' | 'frente'): void {
  for (let col = 0; col < BOB.length; col++) {
    const x = col * FRAME;
    if (part === 'atras') {
      // Virado para a direita, o braço esquerdo fica do outro lado e balança ao contrário
      const ahead = col === 0 ? 34 : ARM_LEFT[1 + ((col + 3) % 8)][0];
      stamp(ctx, SIDE, x + 63 - ahead - 1, 3 * FRAME + 34 + BOB[col], true);
      continue;
    }
    stamp(ctx, FRONT, x + 15, 35 + BOB[col], true);
    const [ax, ay] = ARM_LEFT[col];
    stamp(ctx, SIDE, x + ax - 4, FRAME + ay - 9, false);
    stamp(ctx, FRONT, x + 39, 2 * FRAME + 35 + BOB[col], false);
  }
}

/** O item de perto, 64 × 64: disco com gema, lâmina e cinco casas de carta. */
export function drawDuelDiskItem(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FRAME;
  const ctx = canvas.getContext('2d')!;
  const [hubX, hubY] = [18, 41];
  const angle = -0.42;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** Devolve a cor de um pixel, ou `null` fora do desenho */
  const colorAt = (x: number, y: number): string | null => {
    const [dx, dy] = [x - hubX, y - hubY];
    const hub = Math.hypot(dx, dy);
    if (hub < 2.5) return dx + dy < 0 ? COLORS.P : COLORS.R;
    if (hub < 5.5) return COLORS.R;
    if (hub < 8) return COLORS.Y;
    if (hub < 13) return dy > 5 ? COLORS.S : COLORS.W;
    // Eixo da lâmina: u ao longo, v atravessado, com a ponta afinando
    const u = dx * cos + dy * sin;
    const v = -dx * sin + dy * cos;
    const half = u > 38 ? 8 - (u - 38) : 8;
    if (u < 0 || u > 45 || Math.abs(v) > half) return null;
    const slot = (u - 13) % 6.2;
    if (u > 13 && u < 43 && slot > 1 && slot < 5.4 && Math.abs(v) < 5) return v < -3.6 ? '#8fb4ee' : COLORS.B;
    return v > 5.5 ? COLORS.D : v < -6.4 ? COLORS.Y : COLORS.W;
  };
  for (let y = 0; y < FRAME; y++) {
    for (let x = 0; x < FRAME; x++) {
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => colorAt(x + a, y + b));
      const color = colorAt(x, y) ?? (near ? COLORS.K : null);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}
