/**
 * Gerador procedural de sprites Pixel Art estilo Pokémon HeartGold/SoulSilver (DS).
 * - Duelista jogador (4 direções × 3 frames)
 * - Parceiro Kuriboh (2 frames fofos seguindo o jogador, igual ao Pokémon parceiro no HGSS)
 * - NPCs (novato, vendedora da loja, Caçadores das Sombras, 8 Mestres de Arena e Campeão)
 */

export type Facing = 'down' | 'up' | 'left' | 'right';

export interface CharacterPalette {
  hair: string;
  hairAccent: string;
  skin: string;
  outfit: string;
  outfitDark: string;
  pants: string;
  accent: string;
}

const OUTLINE = '#1b1d28';

function makeSpriteCanvas(w = 16, h = 20): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawCharacterFrame(pal: CharacterPalette, facing: Facing, step: 0 | 1 | 2): HTMLCanvasElement {
  const [c, ctx] = makeSpriteCanvas(16, 20);

  // Sombra oval no chão
  px(ctx, 3, 17, 10, 2, 'rgba(15, 25, 35, 0.35)');
  px(ctx, 4, 16, 8, 1, 'rgba(15, 25, 35, 0.22)');

  const bob = step === 0 ? 0 : -1;
  const leftLegY = step === 1 ? 14 : step === 2 ? 15 : 15;
  const rightLegY = step === 1 ? 15 : step === 2 ? 14 : 15;

  // Pernas / botas
  px(ctx, 4, leftLegY, 3, 3, OUTLINE);
  px(ctx, 5, leftLegY, 2, 2, pal.pants);
  px(ctx, 9, rightLegY, 3, 3, OUTLINE);
  px(ctx, 9, rightLegY, 2, 2, pal.pants);
  // Sapatos
  px(ctx, 4, leftLegY + 2, 3, 1, pal.outfitDark);
  px(ctx, 9, rightLegY + 2, 3, 1, pal.outfitDark);

  // Tronco / Jaqueta
  px(ctx, 3, 10 + bob, 10, 6, OUTLINE);
  px(ctx, 4, 11 + bob, 8, 4, pal.outfit);
  px(ctx, 4, 13 + bob, 8, 2, pal.outfitDark);
  // Faixa / detalhe central
  if (facing !== 'up') {
    px(ctx, 7, 11 + bob, 2, 4, pal.accent);
  }
  // Braços
  const armSwing = step === 1 ? -1 : step === 2 ? 1 : 0;
  px(ctx, 2, 11 + bob + armSwing, 2, 4, OUTLINE);
  px(ctx, 2, 11 + bob + armSwing, 1, 2, pal.outfit);
  px(ctx, 2, 13 + bob + armSwing, 1, 1, pal.skin);

  px(ctx, 12, 11 + bob - armSwing, 2, 4, OUTLINE);
  px(ctx, 13, 11 + bob - armSwing, 1, 2, pal.outfit);
  px(ctx, 13, 13 + bob - armSwing, 1, 1, pal.skin);

  // Cabeça chibi (contorno + pele)
  px(ctx, 3, 2 + bob, 10, 9, OUTLINE);
  px(ctx, 2, 4 + bob, 12, 5, OUTLINE);
  px(ctx, 4, 3 + bob, 8, 7, pal.skin);
  px(ctx, 3, 5 + bob, 10, 4, pal.skin);

  // Cabelo espetado estilo duelista
  px(ctx, 3, 1 + bob, 10, 4, OUTLINE);
  px(ctx, 2, 2 + bob, 12, 4, pal.hair);
  px(ctx, 4, 1 + bob, 8, 3, pal.hair);
  // Pontas douradas / destaque
  px(ctx, 4, 0 + bob, 2, 2, pal.hairAccent);
  px(ctx, 7, 0 + bob, 2, 2, pal.hair);
  px(ctx, 10, 0 + bob, 2, 2, pal.hairAccent);

  // Rosto por direção
  if (facing === 'down') {
    px(ctx, 5, 6 + bob, 2, 2, OUTLINE);
    px(ctx, 5, 6 + bob, 1, 1, '#ffffff');
    px(ctx, 9, 6 + bob, 2, 2, OUTLINE);
    px(ctx, 9, 6 + bob, 1, 1, '#ffffff');
    px(ctx, 4, 8 + bob, 1, 1, '#e8958f');
    px(ctx, 11, 8 + bob, 1, 1, '#e8958f');
  } else if (facing === 'left') {
    px(ctx, 4, 6 + bob, 2, 2, OUTLINE);
    px(ctx, 4, 6 + bob, 1, 1, '#ffffff');
    px(ctx, 8, 3 + bob, 5, 6, pal.hair);
  } else if (facing === 'right') {
    px(ctx, 10, 6 + bob, 2, 2, OUTLINE);
    px(ctx, 11, 6 + bob, 1, 1, '#ffffff');
    px(ctx, 3, 3 + bob, 5, 6, pal.hair);
  } else {
    // Costas: cobre com cabelo
    px(ctx, 3, 4 + bob, 10, 6, pal.hair);
    px(ctx, 5, 5 + bob, 6, 2, pal.hairAccent);
  }

  return c;
}

export const PLAYER_PALETTE: CharacterPalette = {
  hair: '#1d1b29',
  hairAccent: '#f4c430',
  skin: '#f2c7a5',
  outfit: '#2463c9',
  outfitDark: '#163f85',
  pants: '#2c364f',
  accent: '#ffd166',
};

const PLAYER_CACHE = new Map<string, HTMLCanvasElement>();

export function getPlayerSprite(facing: Facing, step: 0 | 1 | 2): HTMLCanvasElement {
  const key = `${facing}-${step}`;
  const cached = PLAYER_CACHE.get(key);
  if (cached) return cached;
  const sprite = drawCharacterFrame(PLAYER_PALETTE, facing, step);
  PLAYER_CACHE.set(key, sprite);
  return sprite;
}

const NPC_PALETTES: Record<string, CharacterPalette> = {
  shop: {
    hair: '#4a6b8c', hairAccent: '#9fd8ff', skin: '#f2c7a5',
    outfit: '#2d82d1', outfitDark: '#1a528a', pants: '#2d3a4f', accent: '#ffffff',
  },
  'novato-leo': {
    hair: '#6b4226', hairAccent: '#a86b3e', skin: '#f0c5a0',
    outfit: '#48b86b', outfitDark: '#2b7a45', pants: '#36455c', accent: '#ffe082',
  },
  'mestre-renan': {
    hair: '#2d5c38', hairAccent: '#58c474', skin: '#e8b992',
    outfit: '#348c52', outfitDark: '#1f5932', pants: '#2b333d', accent: '#ffd166',
  },
  'cacador-vulto': {
    hair: '#2b2038', hairAccent: '#694a91', skin: '#d8c2ba',
    outfit: '#382a4a', outfitDark: '#1f162b', pants: '#1a1524', accent: '#c77dff',
  },
  'mestre-helena': {
    hair: '#5a328a', hairAccent: '#b572e6', skin: '#f5d0b5',
    outfit: '#7d44bd', outfitDark: '#4f2480', pants: '#2c223b', accent: '#ffe082',
  },
  'mestre-kaio': {
    hair: '#a6382b', hairAccent: '#ff7b4a', skin: '#ebc09b',
    outfit: '#c94f34', outfitDark: '#872c1a', pants: '#2d2830', accent: '#ffd166',
  },
  'mestre-bruno': {
    hair: '#4b5563', hairAccent: '#94a3b8', skin: '#e0b18a',
    outfit: '#466a94', outfitDark: '#2b4463', pants: '#1f2937', accent: '#62e0ff',
  },
  'mestre-marina': {
    hair: '#1f7ba8', hairAccent: '#69d4ff', skin: '#f2c9a7',
    outfit: '#2694c7', outfitDark: '#145c82', pants: '#1e3547', accent: '#ffffff',
  },
  'cacador-elite': {
    hair: '#4a1b24', hairAccent: '#a82d41', skin: '#d9b5a6',
    outfit: '#2c1926', outfitDark: '#1a0d16', pants: '#181017', accent: '#ff5c77',
  },
  'mestre-dante': {
    hair: '#b82525', hairAccent: '#ff9442', skin: '#e8b690',
    outfit: '#d43f31', outfitDark: '#8f2218', pants: '#2b2020', accent: '#ffd166',
  },
  'mestre-sofia': {
    hair: '#d1a02c', hairAccent: '#ffe885', skin: '#f5cfb2',
    outfit: '#e0a92b', outfitDark: '#9e6f0e', pants: '#3b3324', accent: '#ffffff',
  },
  'mestre-malik': {
    hair: '#1e1926', hairAccent: '#b572e6', skin: '#c48f6e',
    outfit: '#4c2675', outfitDark: '#2b1345', pants: '#1c1824', accent: '#ffd166',
  },
  'campeao-orion': {
    hair: '#e8edf5', hairAccent: '#ffd166', skin: '#f2c7a5',
    outfit: '#1f2a44', outfitDark: '#111829', pants: '#182033', accent: '#ffbe0b',
  },
};

const NPC_CACHE = new Map<string, HTMLCanvasElement>();

export function getNpcSprite(id: string, facing: Facing = 'down'): HTMLCanvasElement {
  const key = `${id}-${facing}`;
  const cached = NPC_CACHE.get(key);
  if (cached) return cached;
  const pal = NPC_PALETTES[id] ?? NPC_PALETTES['novato-leo'];
  const sprite = drawCharacterFrame(pal, facing, 0);
  NPC_CACHE.set(key, sprite);
  return sprite;
}

const KURIBOH_CACHE: HTMLCanvasElement[] = [];

/** Kuriboh em 32×32, na mesma densidade de pixels dos personagens LPC. */
export function getKuribohSprite(frame: 0 | 1): HTMLCanvasElement {
  if (KURIBOH_CACHE[frame]) return KURIBOH_CACHE[frame];
  const [c, ctx] = makeSpriteCanvas(32, 32);
  const top = frame === 0 ? 0 : -1;
  const fur = ['#4a2a18', '#6e4222', '#8f5b34', '#b27a48', '#d09a62'];

  px(ctx, 8, 28, 16, 2, 'rgba(15, 25, 35, 0.3)');
  px(ctx, 6, 29, 20, 1, 'rgba(15, 25, 35, 0.3)');

  // Pés
  for (const x of [8, 18]) {
    px(ctx, x, 25, 6, 4, OUTLINE);
    px(ctx, x + 1, 25, 4, 3, '#7f9a3f');
    px(ctx, x + 1, 27, 1, 1, '#f3ecd2');
    px(ctx, x + 4, 27, 1, 1, '#f3ecd2');
  }

  // Pelo: círculo de borda espetada, com luz vindo de cima à esquerda
  const inside = (x: number, y: number): boolean => {
    const dx = x - 15.5;
    const dy = y - 15.5;
    const spikes = Math.abs(((Math.atan2(dy, dx) / Math.PI) * 9 + 18) % 1 - 0.5) * 4;
    return Math.hypot(dx, dy) < 10 + spikes;
  };
  for (let y = 2; y < 30; y++) {
    for (let x = 2; x < 30; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const tuft = ((x * 7 + y * 13 + x * y) % 5) / 9 - 0.2;
      const light = 0.5 - ((x - 15.5) * 0.35 + (y - 15.5) * 0.65) / 13 + tuft;
      px(ctx, x, y + top, 1, 1, edge ? OUTLINE : fur[Math.max(0, Math.min(4, Math.floor(light * 5)))]);
    }
  }

  // Olhos grandes
  for (const [x, inner] of [[8, 3], [18, 1]] as const) {
    px(ctx, x, 12 + top, 6, 7, OUTLINE);
    px(ctx, x + 1, 11 + top, 4, 9, OUTLINE);
    px(ctx, x + 1, 12 + top, 4, 7, '#f7f3d8');
    px(ctx, x + inner - 1, 14 + top, 3, 4, '#7b4fb5');
    px(ctx, x + inner, 15 + top, 1, 3, OUTLINE);
    px(ctx, x + inner - 1, 14 + top, 1, 1, '#ffffff');
  }

  // Mãozinhas
  for (const x of [2, 25]) {
    px(ctx, x, 18 - top, 5, 5, OUTLINE);
    px(ctx, x + 1, 19 - top, 3, 3, '#7f9a3f');
    px(ctx, x + 1, 21 - top, 1, 1, '#f3ecd2');
    px(ctx, x + 3, 21 - top, 1, 1, '#f3ecd2');
  }

  KURIBOH_CACHE[frame] = c;
  return c;
}
