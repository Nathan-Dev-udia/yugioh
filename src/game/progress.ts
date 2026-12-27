/**
 * Sistema de Save e Progressão (localStorage).
 * Guarda DP (Duel Points), coleção de cartas, deck customizado,
 * vitórias/derrotas, pacotes abertos e progresso da campanha
 * ("A Liga dos Duelos e as Relíquias Perdidas").
 */

import type { CardDef } from '../cards/types.ts';
import { DECK_MAGO } from '../duel/decks.ts';
import type { NpcDuelistDef } from '../duel/npcs.ts';
import type { WorldNodeDef } from '../world/worldData.ts';

export const SAVE_STORAGE_KEY = 'projeto-yugi-save-v1';

export const REWARD_DP_WIN = 300;
export const REWARD_DP_LOSS = 100;
export const MIN_DECK_SIZE = 30;
export const MAX_DECK_SIZE = 40;
export const MAX_COPIES_PER_CARD = 3;

export interface SaveData {
  version: 1;
  dp: number;
  collection: Record<number, number>;
  customDeck: number[];
  wins: number;
  losses: number;
  packsOpened: number;
  defeatedNpcs: string[];
  badges: string[];
  currentNodeId: string;
}

const STARTER_EXTRA_CARDS: number[] = [
  43096270, // Dragão de Alexandrita
  11091375, // Dragão do Brilho
  5053103,  // Touro Guerreiro
  13039848, // Soldado de Pedra Gigante
  91152256, // Guardião Celta
  54652250, // Inseto Devorador de Homens
  66788016, // Fissura
  79759861, // Tributo aos Condenados
  19523799, // Ookazi
  84257639, // Dian Keto
  40619825, // Machado do Desespero
  56120475, // Armadura Sakuretsu
  12607053, // Waboku
  86318356, // Sogen
];

export function createDefaultSave(): SaveData {
  const collection: Record<number, number> = {};
  for (const id of DECK_MAGO.cards) {
    collection[id] = (collection[id] ?? 0) + 1;
  }
  for (const id of STARTER_EXTRA_CARDS) {
    collection[id] = (collection[id] ?? 0) + 1;
  }
  return {
    version: 1,
    dp: 1200,
    collection,
    customDeck: [...DECK_MAGO.cards],
    wins: 0,
    losses: 0,
    packsOpened: 0,
    defeatedNpcs: [],
    badges: [],
    currentNodeId: 'porto-inicial',
  };
}

export function loadProgress(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultSave();
      saveProgress(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1 || typeof parsed.dp !== 'number' || !parsed.collection) {
      const initial = createDefaultSave();
      saveProgress(initial);
      return initial;
    }
    return {
      version: 1,
      dp: Math.max(0, Math.floor(parsed.dp)),
      collection: parsed.collection,
      customDeck: Array.isArray(parsed.customDeck) ? parsed.customDeck : [...DECK_MAGO.cards],
      wins: Number(parsed.wins ?? 0),
      losses: Number(parsed.losses ?? 0),
      packsOpened: Number(parsed.packsOpened ?? 0),
      defeatedNpcs: Array.isArray(parsed.defeatedNpcs) ? parsed.defeatedNpcs : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      currentNodeId: typeof parsed.currentNodeId === 'string' ? parsed.currentNodeId : 'porto-inicial',
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveProgress(data: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Silencioso caso o navegador bloqueie storage
  }
}

export function resetProgress(): SaveData {
  const initial = createDefaultSave();
  saveProgress(initial);
  return initial;
}

export function addCardsToCollection(data: SaveData, cardIds: number[]): number[] {
  const newIds: number[] = [];
  for (const id of cardIds) {
    const prev = data.collection[id] ?? 0;
    if (prev === 0) {
      newIds.push(id);
    }
    data.collection[id] = prev + 1;
  }
  return newIds;
}

export function recordDuelResult(won: boolean): { rewardDp: number; data: SaveData } {
  const data = loadProgress();
  const rewardDp = won ? REWARD_DP_WIN : REWARD_DP_LOSS;
  data.dp += rewardDp;
  if (won) data.wins += 1;
  else data.losses += 1;
  saveProgress(data);
  return { rewardDp, data };
}

export function recordNpcVictory(npc: NpcDuelistDef): {
  rewardDp: number;
  isFirstClear: boolean;
  earnedBadge: string | null;
  data: SaveData;
} {
  const data = loadProgress();
  const isFirstClear = !data.defeatedNpcs.includes(npc.id);
  const rewardDp = isFirstClear ? npc.rewardDpFirst : npc.rewardDpRepeat;

  data.dp += rewardDp;
  data.wins += 1;
  if (isFirstClear) {
    data.defeatedNpcs.push(npc.id);
  }

  let earnedBadge: string | null = null;
  if (npc.badgeId && !data.badges.includes(npc.badgeId)) {
    data.badges.push(npc.badgeId);
    earnedBadge = npc.badgeName ?? npc.badgeId;
  }

  saveProgress(data);
  return { rewardDp, isFirstClear, earnedBadge, data };
}

export function setCurrentNode(nodeId: string): void {
  const data = loadProgress();
  data.currentNodeId = nodeId;
  saveProgress(data);
}

export function isNodeUnlocked(node: WorldNodeDef, data: SaveData): boolean {
  return data.badges.length >= node.requiresBadges;
}

export function countUniqueOwned(data: SaveData): number {
  return Object.values(data.collection).filter((qty) => qty > 0).length;
}

export function countTotalOwned(data: SaveData): number {
  return Object.values(data.collection).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export function validateCustomDeck(
  deckIds: number[],
  catalog: Record<number, CardDef>,
  collection?: Record<number, number>,
): string[] {
  const errors: string[] = [];
  if (deckIds.length < MIN_DECK_SIZE || deckIds.length > MAX_DECK_SIZE) {
    errors.push(`O deck precisa ter entre ${MIN_DECK_SIZE} e ${MAX_DECK_SIZE} cartas (atual: ${deckIds.length}).`);
  }
  const counts: Record<number, number> = {};
  for (const id of deckIds) {
    if (!catalog[id]) {
      errors.push(`Carta inexistente no catálogo: ${id}.`);
      continue;
    }
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const [idStr, qty] of Object.entries(counts)) {
    const id = Number(idStr);
    const name = catalog[id]?.name ?? idStr;
    if (qty > MAX_COPIES_PER_CARD) {
      errors.push(`${name}: máximo de ${MAX_COPIES_PER_CARD} cópias por deck (atual: ${qty}).`);
    }
    if (collection && qty > (collection[id] ?? 0)) {
      errors.push(`${name}: você possui ${collection[id] ?? 0}, mas colocou ${qty}.`);
    }
  }
  return errors;
}

export function isValidCustomDeck(
  deckIds: number[],
  catalog: Record<number, CardDef>,
  collection?: Record<number, number>,
): boolean {
  return validateCustomDeck(deckIds, catalog, collection).length === 0;
}
