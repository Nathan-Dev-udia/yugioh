/**
 * Gruta: o que é desenhado por código (porta selada, pedra gravada, marcas no chão e desenhos na parede).
 * Medidas em pixels de arte (32 por tile), com a origem no canto do tile.
 */
type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Vão escavado na parede; a laje vai por cima enquanto estiver fechada */
export function drawStoneDoorway(ctx: Ctx): void {
  rect(ctx, 0, -22, 32, 54, '#1b1626');
  rect(ctx, 1, -21, 30, 53, '#6f6a80');
  rect(ctx, 1, -21, 30, 2, '#a39db3');
  rect(ctx, 5, -15, 22, 47, '#0c0912');
}

export function drawStoneSlab(ctx: Ctx): void {
  rect(ctx, 5, -15, 22, 45, '#3a354a');
  rect(ctx, 6, -14, 20, 43, '#575169');
  rect(ctx, 6, -14, 20, 2, '#7d7792');
  rect(ctx, 6, 27, 20, 2, '#2b2638');
  // Encaixe com o contorno da peça que falta
  rect(ctx, 11, 0, 10, 13, '#1b1626');
  rect(ctx, 12, 1, 8, 11, '#2b2638');
  rect(ctx, 18, 1, 2, 5, '#575169');
}

/** Cavalete listrado que fecha uma trilha em obras */
export function drawRoadblock(ctx: Ctx): void {
  rect(ctx, 1, 26, 30, 4, 'rgba(15, 25, 35, 0.3)');
  for (const x of [4, 24]) {
    rect(ctx, x, -2, 5, 31, '#2b1722');
    rect(ctx, x + 1, -1, 3, 29, '#a8743f');
    rect(ctx, x + 1, -1, 1, 29, '#cf9a5c');
  }
  for (const y of [2, 14]) {
    rect(ctx, 0, y, 32, 9, '#2b1722');
    rect(ctx, 1, y + 1, 30, 7, '#fff6e2');
    // Listras inclinadas
    for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) rect(ctx, 2 + i * 8 + (6 - k) / 2, y + 1 + k, i === 3 ? 3 : 4, 1, '#c8423c');
  }
}

/** Criatura dentro de um retângulo: o desenho que se repete pelo mundo */
export function drawWallMarks(ctx: Ctx): void {
  const ink = '#d9b88a';
  for (const x of [2, 40]) {
    rect(ctx, x, 2, 20, 1, ink);
    rect(ctx, x, 27, 20, 1, ink);
    rect(ctx, x, 2, 1, 26, ink);
    rect(ctx, x + 19, 2, 1, 26, ink);
  }
  // Ave de asas abertas
  rect(ctx, 11, 8, 2, 12, ink);
  for (let i = 0; i < 6; i++) {
    rect(ctx, 10 - i, 10 + (i >> 1), 1, 3, ink);
    rect(ctx, 13 + i, 10 + (i >> 1), 1, 3, ink);
  }
  rect(ctx, 9, 20, 6, 1, ink);
  // Barco com oito riscos
  rect(ctx, 44, 20, 12, 2, ink);
  rect(ctx, 42, 18, 2, 2, ink);
  rect(ctx, 56, 18, 2, 2, ink);
  for (let i = 0; i < 8; i++) rect(ctx, 43 + i * 2, 11 + (i % 2), 1, 5, ink);
}

/** Oito marcas em volta de um centro, em 96 × 64 */
export function drawFloorMarks(ctx: Ctx, time: number): void {
  const marks = [[48, 4], [74, 12], [86, 32], [74, 52], [48, 60], [22, 52], [10, 32], [22, 12]];
  const lit = Math.floor(time * 1.5) % 8;
  rect(ctx, 44, 28, 8, 8, '#8f7a5a');
  rect(ctx, 46, 30, 4, 4, '#4b3a30');
  marks.forEach(([x, y], i) => {
    rect(ctx, x - 5, y - 4, 10, 9, '#3a2a26');
    rect(ctx, x - 4, y - 3, 8, 7, i === lit ? '#a9e6e0' : '#6f8f8c');
    rect(ctx, x - 2, y - 1, 4, 3, '#3a2a26');
    // Risco até o meio
    for (let k = 3; k < 8; k++) rect(ctx, Math.round(48 + ((x - 48) * k) / 11) - 1, Math.round(32 + ((y - 32) * k) / 11) - 1, 2, 2, '#6b5240');
  });
}

/** Pedra gravada, 64 × 70: sobe do chão */
export function drawStele(ctx: Ctx, time: number): void {
  rect(ctx, 2, 24, 60, 8, 'rgba(10, 6, 16, 0.45)');
  rect(ctx, 6, -36, 52, 66, '#1b1626');
  rect(ctx, 12, -40, 40, 6, '#1b1626');
  rect(ctx, 8, -34, 48, 62, '#6f6a80');
  rect(ctx, 14, -38, 36, 5, '#6f6a80');
  rect(ctx, 14, -38, 36, 2, '#a39db3');
  rect(ctx, 8, -34, 3, 62, '#8f8aa0');
  rect(ctx, 52, -34, 4, 62, '#575169');
  // Moldura e figura com escudo
  const glow = Math.sin(time * 1.6) > 0.2 ? '#bff3ec' : '#86c9c3';
  for (const [x, y, w, h] of [[18, -28, 28, 2], [18, 14, 28, 2], [18, -28, 2, 44], [44, -28, 2, 44]]) rect(ctx, x, y, w, h, glow);
  rect(ctx, 28, -22, 8, 7, glow);
  rect(ctx, 30, -19, 1, 2, '#575169');
  rect(ctx, 33, -19, 1, 2, '#575169');
  rect(ctx, 24, -13, 16, 18, glow);
  rect(ctx, 26, -11, 12, 14, '#575169');
  rect(ctx, 31, -9, 2, 10, glow);
  rect(ctx, 28, -5, 8, 2, glow);
  rect(ctx, 26, 7, 4, 5, glow);
  rect(ctx, 34, 7, 4, 5, glow);
  for (let i = 0; i < 8; i++) rect(ctx, 16 + i * 4, 20, 2, 4, '#3a354a');
}
