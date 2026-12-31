/**
 * O duelo como o convidado o enxerga. O anfitrião roda o motor e é sempre `player` nele; aqui o
 * estado é espelhado (o convidado vira `player`) e perde o que ele não pode saber: a mão, as cartas
 * viradas e a ordem dos decks. Sem DOM, para `npm run test:online` conferir.
 */

import type { CardDef } from '../cards/types.ts';
import { DuelEngine } from '../duel/engine.ts';
import type { CardInstance, DuelEventLog, DuelPrompt, DuelState, PlayerId } from '../duel/types.ts';

/** Ocupa o lugar de qualquer carta que o convidado não pode ver */
export const HIDDEN_CARD_ID = 0;

const HIDDEN_CARD: CardDef = {
  id: HIDDEN_CARD_ID,
  name: 'Carta oculta',
  originalName: 'Hidden card',
  desc: '',
  lang: 'pt',
  type: 'Normal Monster',
  frameType: 'normal',
  race: '',
  atk: 0,
  def: 0,
  level: 1,
  images: { small: '' },
  effectId: 'vanilla',
};

/** Textos livres: um nome igual a "player" não pode virar "opponent" */
const TEXT_KEYS = new Set(['name', 'text', 'title', 'label', 'detail', 'description', 'winReason']);
const OTHER: Record<string, PlayerId> = { player: 'opponent', opponent: 'player' };

function mirror(value: unknown, key = ''): unknown {
  if (typeof value === 'string') return TEXT_KEYS.has(key) ? value : (OTHER[value] ?? value);
  if (Array.isArray(value)) return value.map((item) => mirror(item, key));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mirror(v, k)]));
}

/** De quem é a vez de decidir */
export function actorOf(state: DuelState): PlayerId {
  return state.pendingPrompt ? state.pendingPrompt.player : state.activePlayer;
}

/** Frases de fim de duelo que o motor escreve do ponto de vista do anfitrião */
const MIRRORED_REASONS: Record<string, string> = {
  'Os Pontos de Vida do oponente chegaram a 0!': 'Seus Pontos de Vida chegaram a 0!',
  'Seus Pontos de Vida chegaram a 0!': 'Os Pontos de Vida do oponente chegaram a 0!',
};

function redactLog(log: DuelEventLog[], hostName: string): DuelEventLog[] {
  return log
    .filter((entry) => entry.kind !== 'prompt')
    .map((entry) => {
      let text = entry.text.replace(/\(seed \d+\)/, '');
      if (text.startsWith(`${hostName} comprou `)) text = `${hostName} comprou uma carta.`;
      else if (text.startsWith(`${hostName} buscou `)) text = `${hostName} buscou uma carta e embaralhou o Deck.`;
      return { ...entry, text };
    });
}

/** O convidado não recebe nada da escolha que o anfitrião está fazendo. */
function waitingPrompt(prompt: DuelPrompt): DuelPrompt {
  return {
    id: prompt.id,
    kind: prompt.kind,
    player: prompt.player,
    title: 'Aguardando o outro jogador',
    description: '',
    minSelect: 1,
    maxSelect: 1,
    options: [],
    canCancel: false,
    sourceId: null,
    context: { type: 'HAND_LIMIT_DISCARD', count: 0 },
  };
}

export function viewForGuest(state: DuelState): DuelState {
  const view = structuredClone(state);
  const host = view.players.player;
  const guest = view.players.opponent;
  const hidden = new Set<string>();
  const hide = (card: CardInstance): void => {
    card.cardId = HIDDEN_CARD_ID;
    hidden.add(card.uid);
  };

  host.hand.forEach(hide);
  host.deck.forEach(hide);
  host.extraDeck.forEach(hide);
  for (const slot of host.monsters) if (slot?.position === 'SET') hide(slot.card);
  for (const slot of [...host.spellsTraps, host.fieldSpell]) if (slot && !slot.faceUp) hide(slot.card);
  host.usedThisTurn = [];
  host.lockedThisTurn = [];
  // O convidado conhece as cartas do próprio deck, mas não a ordem
  guest.deck.sort((a, b) => a.cardId - b.cardId);

  view.seed = 0;
  view.log = redactLog(view.log, host.name);
  view.winReason = view.winReason && (MIRRORED_REASONS[view.winReason] ?? view.winReason);
  const prompt = view.pendingPrompt;
  if (prompt?.player === 'player') view.pendingPrompt = waitingPrompt(prompt);
  else if (prompt) {
    for (const option of prompt.options) if (option.uid && hidden.has(option.uid)) delete option.cardId;
  }

  const mirrored = mirror(view) as DuelState;
  mirrored.players = { player: mirrored.players.opponent, opponent: mirrored.players.player };
  return mirrored;
}

/** Motor do lado do convidado: só responde perguntas sobre a mesa; quem aplica as jogadas é o anfitrião. */
export function createReplica(catalog: Record<number, CardDef>, view: DuelState): DuelEngine {
  const replica = new DuelEngine({
    catalog: { ...catalog, [HIDDEN_CARD_ID]: HIDDEN_CARD },
    playerDeck: [],
    opponentDeck: [],
    seed: 1,
    skipShuffle: true,
  });
  Object.assign(replica.state, view);
  return replica;
}
