/**
 * Tipos do motor de duelo puro (sem dependência de DOM).
 * Compatível com `node --experimental-strip-types` (sem `enum` nem parameter properties).
 */

import type { CardDef } from '../cards/types.ts';

export type PlayerId = 'player' | 'opponent';

/** `draw`: os dois jogadores chegaram a 0 LP ao mesmo tempo */
export type DuelResult = PlayerId | 'draw';

export type Phase = 'MAIN1' | 'BATTLE' | 'MAIN2' | 'END';

export type MonsterPosition = 'ATK' | 'DEF' | 'SET';

export interface CardInstance {
  uid: string;
  cardId: number;
  owner: PlayerId;
}

export interface MonsterSlot {
  card: CardInstance;
  position: MonsterPosition;
  summonedTurn: number;
  hasAttacked: boolean;
  changedPositionTurn: number;
  /** IDs (`uid`) de cartas de Equipamento atualmente equipadas a este monstro */
  equippedUids: string[];
  /** Contadores mágicos (ex.: Breaker, o Guerreiro Mágico) */
  counters: number;
  /** Modificadores temporários até o fim do turno */
  tempAtkMod: number;
  tempDefMod: number;
  /** Se true, ATK original é reduzido pela metade até o fim do turno (Encolher) */
  halveOriginalAtkUntilEnd: boolean;
  /** Não pode mudar posição manualmente enquanto turn < cannotChangePosUntilTurn (Força de Ataque dos Goblins) */
  cannotChangePosUntilTurn: number;
  /** Último turno em que usou efeito de ignição (1x/turno) */
  effectUsedTurn: number;
  /** Se controle foi tomado temporariamente (Mudança de Opinião), devolve para este jogador no Fim do Turno */
  controlReturnsTo?: PlayerId;
  /** Vínculo bidirecional com Enterro Precoce / Chamado dos Assombrados */
  linkedTrapUid?: string;
}

export interface SpellTrapSlot {
  card: CardInstance;
  faceUp: boolean;
  setTurn: number;
  /** Quando `faceUp` e for equipamento, aponta para `uid` do monstro equipado */
  equippedToUid?: string;
  /** Turnos restantes (ex.: Espadas da Luz Reveladora) */
  turnsRemaining?: number;
  /** Vínculo bidirecional com monstro revivido (Enterro Precoce / Chamado dos Assombrados) */
  linkedMonsterUid?: string;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  lp: number;
  deck: CardInstance[];
  /** Monstros de Fusão, fora do Deck */
  extraDeck: CardInstance[];
  hand: CardInstance[];
  monsters: (MonsterSlot | null)[];
  spellsTraps: (SpellTrapSlot | null)[];
  fieldSpell: SpellTrapSlot | null;
  graveyard: CardInstance[];
  banished: CardInstance[];
  normalSummonUsed: boolean;
  /** Cartas com limite de uma vez por turno que já foram usadas (por `cardId`) */
  usedThisTurn: number[];
  /** Cartas buscadas por Sangan ou Bruxa: não ativam nada até o fim do turno (por `cardId`) */
  lockedThisTurn: number[];
  /** Efeito de Waboku ativo até o fim do turno atual */
  wabokuActive: boolean;
  /** Efeito de Kuriboh pendente para o próximo dano de batalha */
  kuribohActive: boolean;
}

export interface PromptOption {
  id: string;
  label: string;
  detail?: string;
  cardId?: number;
  uid?: string;
  owner?: PlayerId;
  zoneIndex?: number;
  isFieldSpell?: boolean;
  position?: 'ATK' | 'DEF';
  isDirectAttack?: boolean;
  isPass?: boolean;
  /** Para respostas em janelas de ativação */
  source?: 'field_st' | 'hand';
}

export type DuelPromptKind =
  | 'SELECT_TRIBUTES'
  | 'SELECT_MONSTER_TARGET'
  | 'SELECT_ST_TARGET'
  | 'SELECT_HAND_DISCARD'
  | 'SELECT_GY_CARD'
  | 'SELECT_SUMMON_POSITION'
  | 'SELECT_DECK_CARD'
  | 'SELECT_ATTACK_TARGET'
  | 'SELECT_EFFECT'
  | 'RESPONSE_WINDOW';

export interface DuelPrompt {
  id: string;
  kind: DuelPromptKind;
  player: PlayerId;
  title: string;
  description: string;
  minSelect: number;
  maxSelect: number;
  options: PromptOption[];
  canCancel: boolean;
  /** Carta cujo efeito abriu a escolha */
  sourceId: number | null;
  /** Contexto interno para a retomada do motor */
  context: PromptContext;
}

export type PromptContext =
  | {
      type: 'FUSION_CHOOSE';
      caster: PlayerId;
    }
  | {
      type: 'FUSION_MATERIALS';
      caster: PlayerId;
      fusionUid: string;
    }
  | {
      type: 'FUSION_POSITION';
      caster: PlayerId;
      fusionUid: string;
      materialUids: string[];
    }
  | {
      /** Gigante do Trovão: o descarte é o custo, depois vem o alvo */
      type: 'THUNDER_DISCARD';
      caster: PlayerId;
      selfUid: string;
    }
  | {
      type: 'NORMAL_SUMMON_TRIBUTE';
      handUid: string;
      position: 'ATK' | 'SET';
      slotIndex?: number;
    }
  | {
      type: 'CANNON_SOLDIER_TRIBUTE';
      caster: PlayerId;
      amount: number;
    }
  | {
      type: 'EQUIP_TARGET';
      spellSlotIndex: number;
      /** Lugar que a carta ocupava na mão, para voltar a ele se a escolha for cancelada; sem isso, ela estava baixada */
      handIndex?: number;
      spellUid: string;
      caster: PlayerId;
    }
  | {
      type: 'DESTROY_MONSTER_TARGET';
      reason: 'flip_bug' | 'tribute_doomed' | 'fissure_tie' | 'smashing_tie' | 'exiled_force' | 'zaborg' | 'newdoria' | 'thunder_giant';
      caster: PlayerId;
    }
  | {
      type: 'RING_OF_DESTRUCTION_TARGET';
      caster: PlayerId;
      resumeBattle: boolean;
    }
  | {
      type: 'BOUNCE_MONSTER_TARGET';
      caster: PlayerId;
      reason: 'compulsory' | 'penguin_soldier';
      resumeBattle: boolean;
    }
  | {
      type: 'BOOK_OF_MOON_TARGET';
      caster: PlayerId;
      resumeBattle: boolean;
    }
  | {
      type: 'ENEMY_CONTROLLER_MODE' | 'ENEMY_CONTROLLER_TRIBUTE' | 'ENEMY_CONTROLLER_TARGET' | 'ENEMY_CONTROLLER_TAKE';
      caster: PlayerId;
      resumeBattle: boolean;
    }
  | {
      type: 'TEMP_ATK_TARGET';
      caster: PlayerId;
      amount: number;
      label: string;
      resumeBattle: boolean;
    }
  | {
      type: 'TEMP_DEF_TARGET';
      caster: PlayerId;
      amount: number;
      label: string;
      resumeBattle: boolean;
    }
  | {
      type: 'HALVE_ATK_TARGET';
      caster: PlayerId;
      label: string;
      resumeBattle: boolean;
    }
  | {
      type: 'CHANGE_OF_HEART_TARGET';
      caster: PlayerId;
    }
  | {
      type: 'NOBLEMAN_TARGET';
      caster: PlayerId;
    }
  | {
      type: 'DISCARD_FOR_SPELL';
      spellUid: string;
      caster: PlayerId;
    }
  | {
      type: 'GRACEFUL_DISCARD';
      caster: PlayerId;
      count: number;
    }
  | {
      type: 'DESTROY_ST_TARGET';
      caster: PlayerId;
      excludeUid: string;
      label: string;
      maxCount: number;
      resumeBattle: boolean;
      /** Tornado de Pó: depois de destruir, pode Baixar 1 Magia/Armadilha da mão */
      thenSet: boolean;
    }
  | {
      type: 'SET_FROM_HAND';
      caster: PlayerId;
      resumeBattle: boolean;
    }
  | {
      type: 'ZALOOG_CHOICE';
      caster: PlayerId;
    }
  | {
      /** Equipamento que pode voltar ao topo do Deck pagando LP ou oferecendo um Tributo */
      type: 'EQUIP_RETURN';
      caster: PlayerId;
      equipUid: string;
      cost: 'lp' | 'tribute';
    }
  | {
      type: 'REBORN_SELECT_GY';
      caster: PlayerId;
      mode: 'reborn' | 'premature_burial' | 'call_of_the_haunted';
      linkUid?: string;
      resumeBattle?: boolean;
    }
  | {
      type: 'REBORN_SELECT_POSITION';
      caster: PlayerId;
      targetUid: string;
      targetOwner: PlayerId;
      mode: 'reborn' | 'premature_burial' | 'call_of_the_haunted';
      linkUid?: string;
      resumeBattle?: boolean;
    }
  | {
      type: 'RECOVER_SPELL_GY';
      caster: PlayerId;
    }
  | {
      type: 'SEARCH_DECK_TO_HAND';
      caster: PlayerId;
      /** Sangan e Bruxa: a carta buscada não pode ser usada neste turno */
      lockCard: boolean;
      sourceLabel: string;
    }
  | {
      type: 'RECRUIT_FROM_DECK';
      caster: PlayerId;
      sourceLabel: string;
    }
  | {
      type: 'MARAUDING_SPECIAL_HAND';
      caster: PlayerId;
    }
  | {
      type: 'DD_WARRIOR_LADY_CONFIRM';
      caster: PlayerId;
      selfUid: string;
      oppUid: string;
    }
  | {
      type: 'ATTACK_TARGET';
      attackerUid: string;
      attackerSlot: number;
      /** true = replay: o campo do defensor mudou depois da declaração do ataque */
      replay?: boolean;
    }
  | {
      type: 'HAND_LIMIT_DISCARD';
      count: number;
    }
  | {
      type: 'SUMMON_RESPONSE';
      responder: PlayerId;
      summonedUid: string;
      summonedOwner: PlayerId;
      summonedSlot: number;
      summonKind: 'normal' | 'flip' | 'special';
    }
  | {
      /** Resposta à ativação de uma carta; ela resolve depois da resposta */
      type: 'CHAIN_RESPONSE';
      responder: PlayerId;
      sourceId: number;
      targetUids: string[];
      /** O efeito mira ou atinge cartas de quem responde */
      threat: boolean;
    }
  | {
      type: 'ATTACK_RESPONSE';
      responder: PlayerId;
      attackerUid: string;
      attackerOwner: PlayerId;
      attackerSlot: number;
      defenderUid: string | null;
      defenderOwner: PlayerId | null;
      defenderSlot: number | null;
    };

export type DuelAction =
  | { type: 'NORMAL_SUMMON'; handUid: string; slotIndex?: number }
  | { type: 'SET_MONSTER'; handUid: string; slotIndex?: number }
  | { type: 'SPECIAL_SUMMON_HAND'; handUid: string; slotIndex?: number }
  | { type: 'ACTIVATE_SPELL_HAND'; handUid: string; slotIndex?: number }
  | { type: 'SET_SPELL_TRAP'; handUid: string; slotIndex?: number }
  /** `slotIndex` -1 = Magia de Campo baixada */
  | { type: 'ACTIVATE_SET_ST'; slotIndex: number }
  | { type: 'ACTIVATE_MONSTER_EFFECT'; slotIndex: number }
  | { type: 'CHANGE_POSITION'; slotIndex: number }
  | { type: 'FLIP_SUMMON'; slotIndex: number }
  | { type: 'DECLARE_ATTACK'; slotIndex: number }
  | { type: 'TO_BATTLE' }
  | { type: 'TO_MAIN2' }
  | { type: 'END_TURN' }
  | { type: 'PROMPT_SUBMIT'; optionIds: string[] }
  | { type: 'PROMPT_CANCEL' };

export interface DuelEventLog {
  turn: number;
  phase: Phase;
  text: string;
  kind: 'info' | 'summon' | 'spell' | 'trap' | 'battle' | 'damage' | 'prompt' | 'end';
}

export interface AvailableActions {
  canSummon: string[];
  canSetMonster: string[];
  canSpecialSummonHand: string[];
  canActivateSpellHand: string[];
  canSetSpellTrap: string[];
  /** Índices das Zonas M/A; -1 representa a Magia de Campo baixada */
  canActivateSetST: number[];
  canActivateMonsterEffect: number[];
  canChangePosition: number[];
  canFlipSummon: number[];
  canAttack: number[];
  canToBattle: boolean;
  canToMain2: boolean;
  canEndTurn: boolean;
}

export interface DuelState {
  seed: number;
  turn: number;
  activePlayer: PlayerId;
  phase: Phase;
  players: Record<PlayerId, PlayerState>;
  pendingPrompt: DuelPrompt | null;
  winner: DuelResult | null;
  winReason: string | null;
  log: DuelEventLog[];
  promptHistory: Record<DuelPromptKind, number>;
}

export interface CardLookup {
  getCard(cardId: number): CardDef;
}

export interface DeckDef {
  id: string;
  name: string;
  description: string;
  cards: number[];
  /** Deck Adicional (monstros de Fusão) */
  extra?: number[];
}
