/** Decks que podem ir para um duelo online: os prontos, os dos jogos salvos e os montados só para o online. */

import type { CardDef } from '../cards/types.ts';
import { getOverLimit, maxCopies, MAX_DECK_SIZE, MIN_DECK_SIZE } from '../duel/deckRules.ts';
import { isFusionCard, MAX_EXTRA_DECK } from '../duel/fusions.ts';

/** Por que o deck não vale, ou `null` se vale. Com `collection`, só as cartas que a pessoa tem. */
export function deckProblem(
  cards: unknown,
  catalog: Record<number, CardDef>,
  collection?: Record<number, number>,
  extra: unknown = [],
): string | null {
  const known = (ids: unknown): ids is number[] => Array.isArray(ids) && ids.every((id) => Number.isInteger(id) && !!catalog[id as number]);
  if (!known(cards) || !known(extra)) return 'O deck tem cartas que este jogo não conhece.';
  const list = cards;
  if (list.some(isFusionCard)) return 'Monstros de Fusão vão no Deck Adicional.';
  if (!extra.every(isFusionCard)) return 'O Deck Adicional só aceita monstros de Fusão.';
  if (extra.length > MAX_EXTRA_DECK) return `O Deck Adicional aceita até ${MAX_EXTRA_DECK} cartas.`;
  if (list.length < MIN_DECK_SIZE || list.length > MAX_DECK_SIZE) {
    return `O deck precisa ter de ${MIN_DECK_SIZE} a ${MAX_DECK_SIZE} cartas (tem ${list.length}).`;
  }
  const over = getOverLimit([...list, ...extra])[0];
  if (over !== undefined) return `Só cabem ${maxCopies(over)} de ${catalog[over].name}.`;
  if (collection) {
    const all = [...list, ...extra];
    const missing = all.find((id) => all.filter((c) => c === id).length > (collection[id] ?? 0));
    if (missing !== undefined) return `Você não tem cópias suficientes de ${catalog[missing].name}.`;
  }
  return null;
}
