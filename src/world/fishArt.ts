/**
 * Peixes em pixel art, desenhados por código a partir de medidas e cores.
 */
interface FishLook {
  long: number;
  tall: number;
  back: string;
  side: string;
  belly: string;
  fin: string;
  /** Desenho do corpo */
  mark?: 'listra' | 'manchas' | 'espinhos' | 'brilho';
}

const W = 48;
const H = 30;
const INK = '#2b2440';

const LOOKS: Record<string, FishLook> = {
  sardinha: { long: 24, tall: 7, back: '#3f7391', side: '#9fc4cf', belly: '#e6f1ee', fin: '#5b8ea6' },
  corvina: { long: 30, tall: 12, back: '#9a7b4f', side: '#cdb583', belly: '#f1e4c3', fin: '#7d5f3a' },
  baiacu: { long: 22, tall: 19, back: '#c79a3b', side: '#ecc964', belly: '#fff3d0', fin: '#a8742c', mark: 'espinhos' },
  tainha: { long: 32, tall: 10, back: '#4d5f73', side: '#9aabb5', belly: '#e9ecea', fin: '#6b7d8c' },
  robalo: { long: 34, tall: 12, back: '#6f8a5a', side: '#c3cfa0', belly: '#f3f1d8', fin: '#d9a441', mark: 'listra' },
  garoupa: { long: 32, tall: 17, back: '#7a3f2b', side: '#b8643c', belly: '#e8b483', fin: '#5f2e24', mark: 'manchas' },
  'peixe-espada': { long: 41, tall: 6, back: '#7d93a8', side: '#d3dfe6', belly: '#ffffff', fin: '#5c7389' },
  'vela-da-noite': { long: 34, tall: 13, back: '#1f2a5c', side: '#36479a', belly: '#6f86d6', fin: '#ffd166', mark: 'brilho' },
};

/** Desenha o peixe virado para a esquerda; `hidden` mostra só a silhueta. */
export function drawFish(id: string, hidden = false): string {
  const look = LOOKS[id];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  if (!look) return canvas.toDataURL();
  const px = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = hidden ? '#54506b' : color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const { long, tall } = look;
  const x0 = Math.round((W - long - 6) / 2);
  const mid = H / 2;
  const half = (i: number): number => Math.max(1, Math.round((tall / 2) * Math.sin(Math.PI * (0.13 + 0.8 * (i / long))) ** 0.75));

  // Cauda em V e barbatana de cima, atrás do corpo
  for (let i = 0; i < 8; i++) {
    const spread = 1 + Math.round((i * Math.max(6, tall * 0.5)) / 8);
    px(x0 + long - 2 + i, mid - spread - 1, 1, spread * 2 + 2, INK);
    if (i < 7) px(x0 + long - 2 + i, mid - spread, 1, spread * 2, look.fin);
    if (i > 4) px(x0 + long - 2 + i, mid - (i - 4), 1, (i - 4) * 2, INK);
    if (i > 5) ctx.clearRect(x0 + long - 2 + i, mid - (i - 5), 1, (i - 5) * 2);
  }
  const finTall = look.mark === 'brilho' ? 8 : 4;
  for (let i = Math.round(long * 0.3); i < long * 0.7; i++) {
    const rise = Math.round(finTall * Math.sin((Math.PI * (i - long * 0.3)) / (long * 0.4)));
    px(x0 + i, mid - half(i) - rise - 1, 1, rise + 2, INK);
    if (rise > 0) px(x0 + i, mid - half(i) - rise, 1, rise + 1, look.fin);
  }
  for (let i = 0; i < long; i++) px(x0 + i, mid - half(i) - 1, 1, half(i) * 2 + 2, INK);
  px(x0 - 1, mid - 1, 1, 2, INK);
  for (let i = 0; i < long; i++) {
    const h = half(i);
    px(x0 + i, mid - h, 1, h * 2, look.side);
    px(x0 + i, mid - h, 1, Math.max(1, Math.round(h * 0.7)), look.back);
    px(x0 + i, mid + h - Math.max(1, Math.round(h * 0.45)), 1, Math.max(1, Math.round(h * 0.45)), look.belly);
  }
  if (look.mark === 'listra') px(x0 + 7, mid - 1, long - 9, 1, INK);
  if (look.mark === 'manchas') for (const [dx, dy] of [[11, -5], [16, -1], [21, -5], [24, 1], [13, 3]]) px(x0 + dx, mid + dy, 2, 2, look.fin);
  if (look.mark === 'brilho') for (let i = 9; i < long - 3; i += 5) px(x0 + i, mid, 2, 2, '#ffe9a3');
  if (look.mark === 'espinhos') for (let i = 3; i < long - 2; i += 4) {
    px(x0 + i, mid - half(i) - 3, 1, 2, INK);
    px(x0 + i, mid + half(i) + 1, 1, 2, INK);
  }
  // Barbatana do lado, guelra e olho
  px(x0 + Math.round(long * 0.36), mid + 1, 4, 2, look.fin);
  if (tall > 8) px(x0 + 8, mid - 2, 1, 5, look.back);
  px(x0 + 3, mid - 2, 3, 3, '#ffffff');
  px(x0 + 3, mid - 1, 2, 2, INK);
  return canvas.toDataURL();
}
