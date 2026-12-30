/**
 * Como cada monstro entra em campo e ataca: o tipo define o movimento, o atributo define
 * as cores, o nível define o peso e o id da carta varia ângulo e lado.
 * Puro (sem DOM); quem desenha é `summonScene.ts`.
 */

import type { CardDef } from '../cards/types.ts';
import { getBossSummonConfig } from './bossSummons.ts';
import { getMonsterSpriteScene } from './summonSprites.ts';

export type EntranceKind =
  | 'corte'
  | 'garras'
  | 'circulo'
  | 'luz'
  | 'mergulho'
  | 'montagem'
  | 'sombra'
  | 'blocos'
  | 'onda'
  | 'chamas'
  | 'raio'
  | 'folhas';

export type StrikeKind = 'cortes' | 'feixe' | 'rajada';

/** 1 = monstro de tributo (nível 5 ou mais), 2 = emblemático (lista em `bossSummons.ts`) */
export type EntranceTier = 1 | 2;

export interface Entrance {
  kind: EntranceKind;
  strike: StrikeKind;
  tier: EntranceTier;
  main: string;
  light: string;
  line: string;
  /** Lado e ângulo próprios da carta */
  side: 1 | -1;
  seed: number;
}

const KIND_BY_RACE: Record<string, EntranceKind> = {
  Warrior: 'corte',
  'Beast-Warrior': 'corte',
  Beast: 'garras',
  Dinosaur: 'garras',
  Reptile: 'garras',
  Spellcaster: 'circulo',
  Fairy: 'luz',
  Dragon: 'mergulho',
  'Winged Beast': 'mergulho',
  Machine: 'montagem',
  Fiend: 'sombra',
  Zombie: 'sombra',
  Rock: 'blocos',
  Aqua: 'onda',
  Fish: 'onda',
  'Sea Serpent': 'onda',
  Pyro: 'chamas',
  Thunder: 'raio',
  Plant: 'folhas',
  Insect: 'folhas',
};

const STRIKE_BY_KIND: Record<EntranceKind, StrikeKind> = {
  corte: 'cortes',
  garras: 'cortes',
  circulo: 'feixe',
  luz: 'feixe',
  mergulho: 'feixe',
  montagem: 'feixe',
  sombra: 'rajada',
  blocos: 'rajada',
  onda: 'rajada',
  chamas: 'rajada',
  raio: 'feixe',
  folhas: 'rajada',
};

const COLORS: Record<string, [string, string]> = {
  LIGHT: ['#e9a93c', '#fff0b0'],
  DARK: ['#8a4fc4', '#dcb8ff'],
  FIRE: ['#e2552e', '#ffc36b'],
  WATER: ['#2f86c9', '#a9e4ff'],
  EARTH: ['#b07a3c', '#f0d29a'],
  WIND: ['#3fa565', '#c4f5b0'],
  DIVINE: ['#e9a93c', '#fff0b0'],
};

export const SUMMON_MS: Record<EntranceTier, number> = { 1: 2100, 2: 2800 };
export const ATTACK_MS = 1050;

/** Só estes têm cena; os demais monstros comuns entram e atacam direto no tabuleiro. */
export function hasScene(def: CardDef): boolean {
  return getBossSummonConfig(def.id) !== null || getMonsterSpriteScene(def.id) !== null || (def.level ?? 0) >= 5;
}

export function entranceOf(def: CardDef): Entrance {
  const boss = getBossSummonConfig(def.id);
  const kind = KIND_BY_RACE[def.race] ?? (def.frameType === 'spell' ? 'circulo' : def.frameType === 'trap' ? 'raio' : 'luz');
  const fallbackColor: [string, string] =
    def.frameType === 'spell'
      ? ['#14b8a6', '#99f6e4']
      : def.frameType === 'trap'
        ? ['#ec4899', '#fbcfe8']
        : COLORS.LIGHT;
  const [main, light] = def.attribute ? (COLORS[def.attribute] ?? fallbackColor) : fallbackColor;
  return {
    kind,
    strike: STRIKE_BY_KIND[kind],
    tier: boss ? 2 : 1,
    main: boss?.primaryColor ?? main,
    light: boss?.lightColor ?? light,
    line: boss?.tagline ?? '',
    side: def.id % 2 === 0 ? 1 : -1,
    seed: def.id % 997,
  };
}
