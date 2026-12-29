/**
 * Brilhos no chão: pontos que mudam a cada dia e guardam DP ou uma carta comum. Puro (sem DOM).
 * O que já foi pego no dia fica em `sparkles`, no save.
 */
import type { SaveData } from '../game/progress.ts';
import type { QuestPickup } from './questData.ts';

/** Quantos aparecem por dia e onde podem estar */
export const SPARKLES: Record<string, { perDay: number; spots: [number, number][] }> = {
  'porto-inicial': {
    perDay: 4,
    spots: [[3, 5], [28, 6], [18, 12], [10, 16], [29, 15], [1, 17], [11, 19], [31, 20], [33, 4], [37, 15], [38, 10], [46, 18], [38, 20], [21, 18]],
  },
  'rota-1': { perDay: 3, spots: [[25, 6], [9, 7], [22, 8], [2, 13], [24, 14], [8, 19], [3, 22], [24, 27], [10, 30]] },
  'floresta-lamina': { perDay: 3, spots: [[21, 11], [21, 5], [3, 10], [26, 12], [4, 18], [23, 20], [19, 23], [9, 27], [12, 24]] },
  mirante: { perDay: 2, spots: [[3, 5], [9, 3], [21, 6], [14, 10], [18, 9], [6, 10]] },
  'gruta-mare': { perDay: 1, spots: [[4, 3], [15, 4], [12, 9], [9, 6]] },
};

/** Cartas comuns que podem estar perdidas por aí */
export const SPARKLE_CARDS: { id: number; name: string }[] = [
  { id: 549481, name: 'Rato Prevenido' },
  { id: 90357090, name: 'O Presa de Prata' },
  { id: 76184692, name: 'Gigante Hitotsu-Me' },
  { id: 1784619, name: 'Uraby' },
  { id: 13039848, name: 'Soldado de Pedra Gigante' },
  { id: 87796900, name: 'Dragão Alado, Guardião da Fortaleza Nº1' },
  { id: 84257639, name: 'Dian Keto, Mestre da Cura' },
  { id: 19523799, name: 'Ookazi' },
];

const TEXTS = [
  'Estava meio enterrado, brilhando no sol.',
  'Alguém deixou cair e nem percebeu.',
  'Você quase passou direto!',
  'O vento trouxe até aqui.',
];

export interface SparkleReward {
  dp: number;
  cardId?: number;
  title: string;
  text: string;
}

/** Dia no relógio do jogador, como 2026-12-29 */
export function sparkleDay(date: Date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/** Sorteio fixo de 0 a 1: o mesmo dia dá sempre o mesmo resultado. */
export function roll(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const sparkleId = (zone: string, x: number, y: number): string => `${zone}/${x}/${y}`;

export function getSparkles(zone: string, save: SaveData, day: string = sparkleDay()): QuestPickup[] {
  const here = SPARKLES[zone];
  if (!here) return [];
  const taken = save.sparkles.day === day ? save.sparkles.taken : [];
  return here.spots
    .map(([x, y]) => ({ x, y, order: roll(`${day}/${sparkleId(zone, x, y)}`) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, here.perDay)
    .map(({ x, y }) => ({ x, y, id: sparkleId(zone, x, y) }))
    .filter(({ id }) => !taken.includes(id))
    .map(({ x, y, id }) => ({ flag: id, itemName: 'Brilho no chão', look: 'brilho', spot: { id, zone, x, y, text: '' } }));
}

export function getSparkleReward(id: string, day: string = sparkleDay()): SparkleReward {
  const text = TEXTS[Math.floor(roll(`${day}/${id}/texto`) * TEXTS.length)];
  if (roll(`${day}/${id}/tipo`) < 0.3) {
    const card = SPARKLE_CARDS[Math.floor(roll(`${day}/${id}/carta`) * SPARKLE_CARDS.length)];
    return { dp: 0, cardId: card.id, title: card.name, text: `${text} A carta foi para a sua coleção.` };
  }
  const dp = 10 + Math.floor(roll(`${day}/${id}/dp`) * 8) * 5;
  return { dp, title: `${dp} DP`, text };
}
