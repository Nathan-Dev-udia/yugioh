/**
 * Aparência dos personagens: catálogo de peças LPC, cores e validação.
 * Puro (sem DOM): usado pelo save, pelo criador, pelo mapa e por `scripts/sync-lpc.ts`.
 *
 * Só entram aqui peças com licença OGA-BY, CC0 ou CC-BY (o script de download recusa as demais).
 */

export type BodyId = 'male' | 'female';

export interface Appearance {
  body: BodyId;
  skin: string;
  hair: string;
  hairColor: string;
  top: string;
  topColor: string;
  jacket: string;
  jacketColor: string;
  legs: string;
  legsColor: string;
  shoes: string;
  shoesColor: string;
  accessory: string;
  accessoryColor: string;
}

export interface PlayerProfile {
  name: string;
  appearance: Appearance;
}

export interface PieceOption {
  id: string;
  label: string;
  /** Pasta da peça no LPC. `{b}` = male/female; `{t}` = male/thin */
  path?: string;
  /** Parte desenhada atrás do corpo (cabelos longos, capas) */
  back?: string;
  /** Mantém as cores originais da peça */
  fixedColor?: boolean;
}

export interface ColorOption {
  id: string;
  label: string;
  hex: string;
}

export const MAX_NAME_LENGTH = 12;

export const BODIES: { id: BodyId; label: string }[] = [
  { id: 'male', label: 'Menino' },
  { id: 'female', label: 'Menina' },
];

export const SKINS: ColorOption[] = [
  { id: 'clara', label: 'Clara', hex: '#f9d5ba' },
  { id: 'rosada', label: 'Rosada', hex: '#f2bd9d' },
  { id: 'dourada', label: 'Dourada', hex: '#dda577' },
  { id: 'morena', label: 'Morena', hex: '#bd8258' },
  { id: 'marrom', label: 'Marrom', hex: '#94603f' },
  { id: 'escura', label: 'Escura', hex: '#67412f' },
];

export const HAIRS: PieceOption[] = [
  { id: 'espetado', label: 'Espetado', path: 'hair/spiked/adult' },
  { id: 'baguncado', label: 'Bagunçado', path: 'hair/halfmessy/adult' },
  { id: 'cortina', label: 'Cortina', path: 'hair/curtains/adult' },
  { id: 'cacheado', label: 'Cacheado', path: 'hair/curly_short/adult' },
  { id: 'afro', label: 'Afro', path: 'hair/afro/adult' },
  { id: 'dread-curto', label: 'Dread curto', path: 'hair/dreadlocks_short/adult' },
  { id: 'dread-longo', label: 'Dread longo', path: 'hair/dreadlocks_long/adult' },
  { id: 'trancado', label: 'Trançado', path: 'hair/cornrows/adult' },
  { id: 'raspado', label: 'Raspado', path: 'hair/buzzcut/adult' },
  { id: 'chanel', label: 'Chanel', path: 'hair/bob/adult' },
  { id: 'medio', label: 'Médio', path: 'hair/lob/adult' },
  { id: 'cachos-longos', label: 'Cachos longos', path: 'hair/curly_long/adult' },
  { id: 'meio-preso', label: 'Meio preso', path: 'hair/half_up/adult' },
  { id: 'rabo', label: 'Rabo de cavalo', path: 'hair/high_ponytail/adult/fg', back: 'hair/high_ponytail/adult/bg' },
  { id: 'ondulado', label: 'Ondulado', path: 'hair/wavy/adult/fg', back: 'hair/wavy/adult/bg' },
  { id: 'longo', label: 'Longo', path: 'hair/xlong/adult/fg', back: 'hair/xlong/adult/bg' },
  { id: 'nenhum', label: 'Careca' },
];

export const TOPS: PieceOption[] = [
  { id: 'camiseta', label: 'Camiseta', path: 'torso/clothes/shortsleeve/tshirt/{b}' },
  { id: 'polo', label: 'Polo', path: 'torso/clothes/shortsleeve/shortsleeve_polo/{b}' },
  { id: 'gola-v', label: 'Gola V', path: 'torso/clothes/longsleeve/longsleeve2_vneck/{b}' },
  { id: 'manga-longa', label: 'Manga longa', path: 'torso/clothes/longsleeve/longsleeve2/{b}' },
  { id: 'camisa', label: 'Camisa', path: 'torso/clothes/longsleeve/longsleeve2_buttoned/{b}' },
];

export const JACKETS: PieceOption[] = [
  { id: 'nenhum', label: 'Sem jaqueta' },
  { id: 'jaqueta', label: 'Jaqueta', path: 'torso/clothes/longsleeve/longsleeve2_cardigan/{b}' },
  { id: 'colete', label: 'Manga curta', path: 'torso/clothes/shortsleeve/shortsleeve_cardigan/{b}' },
];

export const LEGS: PieceOption[] = [
  { id: 'calca', label: 'Calça', path: 'legs/pants2/{t}' },
  { id: 'dobrada', label: 'Barra dobrada', path: 'legs/cuffed/{t}' },
  { id: 'bermuda', label: 'Bermuda', path: 'legs/shorts/shorts/{t}' },
  { id: 'saia', label: 'Saia', path: 'legs/skirts/plain/{t}' },
];

export const SHOES: PieceOption[] = [
  { id: 'tenis', label: 'Tênis', path: 'feet/shoes/revised/{t}' },
  { id: 'botas', label: 'Botas', path: 'feet/boots/revised/{t}' },
];

export const ACCESSORIES: PieceOption[] = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'oculos', label: 'Óculos', path: 'facial/glasses/glasses/adult', fixedColor: true },
  { id: 'faixa', label: 'Faixa', path: 'hat/headband/thick/adult' },
  { id: 'bandana', label: 'Bandana', path: 'hat/cloth/bandana/adult' },
];

export const HAIR_COLORS: ColorOption[] = [
  { id: 'preto', label: 'Preto', hex: '#3c3550' },
  { id: 'castanho', label: 'Castanho', hex: '#8a5234' },
  { id: 'ruivo', label: 'Ruivo', hex: '#d9622f' },
  { id: 'loiro', label: 'Loiro', hex: '#f2cc6b' },
  { id: 'prata', label: 'Prata', hex: '#dfe5ef' },
  { id: 'vermelho', label: 'Vermelho', hex: '#d5344a' },
  { id: 'rosa', label: 'Rosa', hex: '#f08bb4' },
  { id: 'roxo', label: 'Roxo', hex: '#9a62d8' },
  { id: 'azul', label: 'Azul', hex: '#4f8fe6' },
  { id: 'verde', label: 'Verde', hex: '#4fb574' },
];

export const CLOTH_COLORS: ColorOption[] = [
  { id: 'branco', label: 'Branco', hex: '#f3f2f5' },
  { id: 'cinza', label: 'Cinza', hex: '#8d95a5' },
  { id: 'preto', label: 'Preto', hex: '#414357' },
  { id: 'marrom', label: 'Marrom', hex: '#8d6242' },
  { id: 'vermelho', label: 'Vermelho', hex: '#d8323f' },
  { id: 'laranja', label: 'Laranja', hex: '#f08a3c' },
  { id: 'amarelo', label: 'Amarelo', hex: '#f5c945' },
  { id: 'verde', label: 'Verde', hex: '#3fa86a' },
  { id: 'azul', label: 'Azul', hex: '#3b72d9' },
  { id: 'marinho', label: 'Marinho', hex: '#3b4877' },
  { id: 'roxo', label: 'Roxo', hex: '#8c58cf' },
  { id: 'rosa', label: 'Rosa', hex: '#ee7fa6' },
];

export const DEFAULT_APPEARANCE: Appearance = {
  body: 'male',
  skin: 'clara',
  hair: 'espetado',
  hairColor: 'preto',
  top: 'camiseta',
  topColor: 'branco',
  jacket: 'jaqueta',
  jacketColor: 'azul',
  legs: 'calca',
  legsColor: 'marinho',
  shoes: 'tenis',
  shoesColor: 'vermelho',
  accessory: 'nenhum',
  accessoryColor: 'vermelho',
};

/** Visual inicial de cada corpo */
export const DEFAULT_LOOKS: Record<BodyId, Appearance> = {
  male: DEFAULT_APPEARANCE,
  female: { ...DEFAULT_APPEARANCE, body: 'female', hair: 'ondulado', hairColor: 'castanho', jacketColor: 'vermelho', shoesColor: 'branco' },
};

/** Valores aceitos em cada campo; também define o que o sorteio pode escolher. */
export const FIELD_OPTIONS: Record<keyof Appearance, { id: string; label: string }[]> = {
  body: BODIES,
  skin: SKINS,
  hair: HAIRS,
  hairColor: HAIR_COLORS,
  top: TOPS,
  topColor: CLOTH_COLORS,
  jacket: JACKETS,
  jacketColor: CLOTH_COLORS,
  legs: LEGS,
  legsColor: CLOTH_COLORS,
  shoes: SHOES,
  shoesColor: CLOTH_COLORS,
  accessory: ACCESSORIES,
  accessoryColor: CLOTH_COLORS,
};

const FIELDS = Object.keys(FIELD_OPTIONS) as (keyof Appearance)[];

/** Troca qualquer valor desconhecido (save antigo ou corrompido) pelo padrão. */
export function normalizeAppearance(raw: unknown): Appearance {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = { ...DEFAULT_APPEARANCE };
  for (const field of FIELDS) {
    const value = source[field];
    if (FIELD_OPTIONS[field].some((o) => o.id === value)) out[field] = value as string;
  }
  return out as unknown as Appearance;
}

/** Troca o corpo. Quem ainda não mexeu em nada recebe o visual inicial do outro; escolhas feitas são mantidas. */
export function switchBody(current: Appearance, body: BodyId): Appearance {
  const untouched = FIELDS.every((f) => current[f] === DEFAULT_LOOKS[current.body][f]);
  return untouched ? { ...DEFAULT_LOOKS[body] } : { ...current, body };
}

export function normalizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME_LENGTH).join('').trim();
}

export function normalizeProfile(raw: unknown): PlayerProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const { name, appearance } = raw as { name?: unknown; appearance?: unknown };
  const cleanName = normalizeName(name);
  return cleanName ? { name: cleanName, appearance: normalizeAppearance(appearance) } : null;
}

export function randomAppearance(body: BodyId): Appearance {
  const out: Record<string, string> = {};
  for (const field of FIELDS) {
    const options = FIELD_OPTIONS[field];
    out[field] = options[Math.floor(Math.random() * options.length)].id;
  }
  return { ...(out as unknown as Appearance), body };
}

export interface SpriteLayer {
  path: string;
  /** Cor aplicada; `null` mantém a original */
  tint: string | null;
  isSkin: boolean;
}

export function resolvePath(path: string, body: BodyId): string {
  return path.replace('{b}', body).replace('{t}', body === 'male' ? 'male' : 'thin');
}

/** Camadas de baixo para cima. */
export function getLayers(a: Appearance): SpriteLayer[] {
  const layers: SpriteLayer[] = [];
  const hex = (colors: ColorOption[], id: string): string => (colors.find((c) => c.id === id) ?? colors[0]).hex;
  const add = (path: string | undefined, tint: string | null, isSkin = false): void => {
    if (path) layers.push({ path: resolvePath(path, a.body), tint, isSkin });
  };
  const piece = (options: PieceOption[], id: string): PieceOption => options.find((o) => o.id === id) ?? options[0];

  const skin = hex(SKINS, a.skin);
  const hair = piece(HAIRS, a.hair);
  const accessory = piece(ACCESSORIES, a.accessory);

  add(hair.back, hex(HAIR_COLORS, a.hairColor));
  add('body/bodies/{b}', skin, true);
  add(piece(SHOES, a.shoes).path, hex(CLOTH_COLORS, a.shoesColor));
  add(piece(LEGS, a.legs).path, hex(CLOTH_COLORS, a.legsColor));
  add(piece(TOPS, a.top).path, hex(CLOTH_COLORS, a.topColor));
  add(piece(JACKETS, a.jacket).path, hex(CLOTH_COLORS, a.jacketColor));
  add('head/heads/human/{b}', skin, true);
  add(hair.path, hex(HAIR_COLORS, a.hairColor));
  add(accessory.path, accessory.fixedColor ? null : hex(CLOTH_COLORS, a.accessoryColor));
  return layers;
}

/** Todas as pastas LPC usadas pelo catálogo, para o script de download. */
export function listAllPaths(): string[] {
  const templates = ['body/bodies/{b}', 'head/heads/human/{b}'];
  for (const options of [HAIRS, TOPS, JACKETS, LEGS, SHOES, ACCESSORIES]) {
    for (const o of options) {
      if (o.path) templates.push(o.path);
      if (o.back) templates.push(o.back);
    }
  }
  return [...new Set(templates.flatMap((t) => BODIES.map((b) => resolvePath(t, b.id))))].sort();
}

/** Nome do arquivo local de uma pasta LPC. */
export function pieceFileName(path: string): string {
  return `${path.replaceAll('/', '_')}.png`;
}
