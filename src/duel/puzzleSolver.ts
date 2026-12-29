/**
 * Procura a solução de um desafio: o jogador precisa vencer no turno seja qual for a resposta
 * do adversário. Usado pelos testes; puro (sem DOM).
 */
import { DuelEngine } from './engine.ts';
import type { DuelAction } from './types.ts';

/** Cópia independente do duelo; catálogo e sorteio são compartilhados porque não mudam aqui. */
function fork(engine: DuelEngine): DuelEngine {
  const copy = Object.create(DuelEngine.prototype) as Record<string, unknown>;
  const { catalog, rng, ...rest } = engine as unknown as Record<string, unknown>;
  const state = engine.state;
  Object.assign(copy, structuredClone({ ...rest, state: { ...state, log: [] } }), { catalog, rng });
  return copy as unknown as DuelEngine;
}

function keyOf(engine: DuelEngine): string {
  const { catalog: _catalog, rng: _rng, promptCounter: _count, ...rest } = engine as unknown as Record<string, unknown>;
  return JSON.stringify(rest, (name, value: unknown) => (name === 'log' || name === 'promptHistory' || (name === 'id' && typeof value === 'string' && value.startsWith('prompt')) ? undefined : value));
}

function subsets(ids: string[], min: number, max: number): string[][] {
  const all: string[][] = [[]];
  for (const id of ids) for (const s of [...all]) if (s.length < max) all.push([...s, id]);
  return all.filter((s) => s.length >= min);
}

/** Tudo o que quem decide agora pode fazer; encerrar o turno é desistir. */
function listMoves(engine: DuelEngine): DuelAction[] {
  const prompt = engine.state.pendingPrompt;
  if (prompt) {
    const picks = subsets(prompt.options.map((o) => o.id), prompt.minSelect, prompt.maxSelect);
    return [
      ...picks.map((optionIds): DuelAction => ({ type: 'PROMPT_SUBMIT', optionIds })),
      ...(prompt.canCancel ? [{ type: 'PROMPT_CANCEL' } as DuelAction] : []),
    ];
  }
  const can = engine.getAvailableActions('player');
  return [
    ...can.canActivateSpellHand.map((handUid): DuelAction => ({ type: 'ACTIVATE_SPELL_HAND', handUid })),
    ...can.canSpecialSummonHand.map((handUid): DuelAction => ({ type: 'SPECIAL_SUMMON_HAND', handUid })),
    ...can.canSummon.map((handUid): DuelAction => ({ type: 'NORMAL_SUMMON', handUid })),
    ...can.canActivateMonsterEffect.map((slotIndex): DuelAction => ({ type: 'ACTIVATE_MONSTER_EFFECT', slotIndex })),
    ...can.canActivateSetST.map((slotIndex): DuelAction => ({ type: 'ACTIVATE_SET_ST', slotIndex })),
    ...can.canAttack.map((slotIndex): DuelAction => ({ type: 'DECLARE_ATTACK', slotIndex })),
    ...can.canFlipSummon.map((slotIndex): DuelAction => ({ type: 'FLIP_SUMMON', slotIndex })),
    ...can.canChangePosition.map((slotIndex): DuelAction => ({ type: 'CHANGE_POSITION', slotIndex })),
    ...(can.canToBattle ? [{ type: 'TO_BATTLE' } as DuelAction] : []),
    ...(can.canToMain2 ? [{ type: 'TO_MAIN2' } as DuelAction] : []),
    ...can.canSetSpellTrap.map((handUid): DuelAction => ({ type: 'SET_SPELL_TRAP', handUid })),
    ...can.canSetMonster.map((handUid): DuelAction => ({ type: 'SET_MONSTER', handUid })),
  ];
}

export interface Solution {
  solved: boolean;
  /** Posições diferentes examinadas */
  positions: number;
  /** Uma linha vencedora, com a primeira resposta do adversário em cada janela */
  line: string[];
  /** Primeira jogada dessa linha */
  first: DuelAction | null;
}

function describeMove(engine: DuelEngine, move: DuelAction): string {
  const name = (cardId: number | undefined): string => (cardId === undefined ? '?' : engine.getCard(cardId).name);
  const me = engine.state.players.player;
  if ('handUid' in move) return `${move.type} ${name(me.hand.find((c) => c.uid === move.handUid)?.cardId)}`;
  if (move.type === 'PROMPT_SUBMIT') {
    const prompt = engine.state.pendingPrompt!;
    return `${prompt.player}: ${move.optionIds.map((id) => prompt.options.find((o) => o.id === id)?.label ?? id).join(' + ')}`;
  }
  if ('slotIndex' in move) {
    const card = move.type === 'ACTIVATE_SET_ST' ? me.spellsTraps[move.slotIndex]?.card : me.monsters[move.slotIndex]?.card;
    return `${move.type} ${name(card?.cardId)}`;
  }
  return move.type;
}

export function solve(start: DuelEngine, limit = 400_000): Solution {
  const memo = new Map<string, boolean>();
  const next = (engine: DuelEngine, move: DuelAction): DuelEngine | null => {
    const copy = fork(engine);
    return copy.dispatch(move).ok ? copy : null;
  };
  const wins = (engine: DuelEngine): boolean => {
    const { state } = engine;
    if (state.winner) return state.winner === 'player';
    const key = keyOf(engine);
    const known = memo.get(key);
    if (known !== undefined) return known;
    if (memo.size >= limit) throw new Error(`Desafio grande demais: mais de ${limit} posições`);
    // Voltar à mesma posição não ajuda ninguém
    memo.set(key, false);
    const after = listMoves(engine).flatMap((m) => next(engine, m) ?? []);
    const result = state.pendingPrompt?.player === 'opponent' ? after.length > 0 && after.every(wins) : after.some(wins);
    memo.set(key, result);
    return result;
  };

  const solved = wins(start);
  const line: string[] = [];
let first: DuelAction | null = null;
  for (let at: DuelEngine | null = solved ? start : null; at && !at.state.winner && line.length < 80; ) {
    const here: DuelEngine = at;
    const move = listMoves(here).find((m) => { const n = next(here, m); return n && wins(n); });
    if (!move) break;
    first ??= move;
    line.push(describeMove(here, move));
    at = next(here, move);
  }
  return { solved, positions: memo.size, line, first };
}
