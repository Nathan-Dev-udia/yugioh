/**
 * Motor de duelo puro em TypeScript (Caminho B) — sem dependência de DOM.
 * Compatível com `node --experimental-strip-types`.
 *
 * Regras clássicas enxutas cobrindo o catálogo 100% PT-BR:
 * - 8000 LP, 5 zonas de Monstro, 5 zonas de Magia/Armadilha, Zona de Campo e Banidas
 * - Turno 1 sem compra extra e sem Fase de Batalha
 * - Tributos (0/1/2), Invocação-Virar, Invocação-Especial da mão (Dragão Cibernético)
 * - Efeitos de Ignição (Breaker, Força Exilada, Soldado Canhão)
 * - Magias de Campo, Contínuas (Espadas da Luz Reveladora, Estandarte da Coragem),
 *   Equipamentos (incl. Pendente Negro, Juntos Resistiremos, Poder de Mago, Queda do Meteoro Angelical, Enterro Precoce),
 *   Rápidas (Tufão, Livro da Lua, Impulso Precipitado, Encolher, Controlador de Inimigos)
 * - Armadilhas e Respostas (incl. Jinzo negando armadilhas, Buraco Armadilha Sem Fundo,
 *   Tributo Torrencial, Anel da Destruição, Aparelho de Evacuação Obrigatória, Tornado de Pó,
 *   Negativação de Ataque, Chamado dos Assombrados, Jarra da Ganância, Reforços, Muralhas do Castelo, Apenas Sobremesas)
 * - Batalha completa: perfurante, ataque direto, indestrutíveis (Marshmallon, Ceifeiro),
 *   Barreira Ilusória, D.D. Lady Guerreira, Newdoria, recrutadores elementais, Sangan e Bruxa da Floresta Negra
 */

import type { CardDef } from '../cards/types.ts';
import type {
  AvailableActions,
  CardInstance,
  CardLookup,
  DuelAction,
  DuelEventLog,
  DuelPrompt,
  DuelPromptKind,
  PromptContext,
  DuelResult,
  DuelState,
  MonsterSlot,
  PlayerId,
  PlayerState,
  PromptOption,
  SpellTrapSlot,
} from './types.ts';
import { FUSIONS, isFusionCard, matchesRecipe } from './fusions.ts';

interface PendingTrigger {
  type:
    | 'FLIP'
    | 'GY_SEARCH_ATK1500'
    | 'GY_SEARCH_DEF1500'
    | 'GY_BATTLE_DESTROY'
    | 'GY_BATTLE_RECRUIT'
    | 'ON_SUMMON_CAPTAIN'
    | 'ON_TRIBUTE_ZABORG'
    | 'ON_TRIBUTE_MOBIUS'
    | 'ZALOOG_DAMAGE'
    | 'EQUIP_LEFT';
  owner: PlayerId;
  cardId: number;
  cardUid: string;
  attr?: string;
  maxAtk?: number;
}

interface PendingBattle {
  attackerOwner: PlayerId;
  attackerUid: string;
  attackerSlot: number;
  defenderOwner: PlayerId | null;
  defenderUid: string | null;
  defenderSlot: number | null;
  /** Monstros do defensor na declaração: se mudarem antes do cálculo, ocorre replay */
  opponentUidsAtDeclaration: string[];
}

/** Fim da Etapa de Dano: monstros vencidos continuam em campo até os efeitos "depois do cálculo de dano" */
interface PendingBattleEnd {
  attackerUid: string;
  destroyed: { uid: string; reason: string }[];
  defenderUid: string | null;
  /** D.D. Lady Guerreira que ainda podem usar o efeito (a do atacante primeiro) */
  ladies: { selfUid: string; oppUid: string }[];
  bounceAttacker: boolean;
}

type ResponseContext = Extract<PromptContext, { type: 'SUMMON_RESPONSE' | 'ATTACK_RESPONSE' }>;

/** Efeito já ativado, esperando a resposta do oponente para resolver. Só dados, para poder ser copiado. */
type HeldEffect =
  /** Alvo já escolhido: a escolha é executada depois */
  | { kind: 'choice'; prompt: DuelPrompt; optionIds: string[] }
  /** Magia ou Armadilha Normal sem alvo, já no Cemitério */
  | { kind: 'normal'; caster: PlayerId; cardId: number; uid: string; resumeBattle: boolean }
  /** Carta que precisa continuar em campo para valer */
  | { kind: 'field'; caster: PlayerId; uid: string }
  /** Armadilha usada contra um ataque ou uma invocação */
  | { kind: 'trap'; cardId: number; ctx: ResponseContext }
  | { kind: 'burn'; caster: PlayerId; cardId: number; amount: number };

/** Efeitos sem alvo que atingem o campo ou os LP do oponente */
const HITS_OPPONENT = new Set([
  'destroy_all_monsters',
  'destroy_opp_monsters',
  'destroy_lowest_atk_opp_monster',
  'destroy_highest_def_opp_monster',
  'destroy_all_spell_traps',
  'card_destruction',
  'swords_of_revealing_light',
  'mirror_force',
  'magic_cylinder',
  'sakuretsu_armor',
  'trap_hole',
  'bottomless_trap_hole',
  'torrential_tribute',
]);

/** Escolhas que são o alvo de um efeito: a janela de resposta abre depois delas */
const TARGET_CHOICES = new Set<PromptContext['type']>([
  'EQUIP_TARGET',
  'DESTROY_MONSTER_TARGET',
  'RING_OF_DESTRUCTION_TARGET',
  'BOUNCE_MONSTER_TARGET',
  'BOOK_OF_MOON_TARGET',
  'ENEMY_CONTROLLER_TARGET',
  'ENEMY_CONTROLLER_TAKE',
  'TEMP_ATK_TARGET',
  'TEMP_DEF_TARGET',
  'HALVE_ATK_TARGET',
  'CHANGE_OF_HEART_TARGET',
  'NOBLEMAN_TARGET',
  'DESTROY_ST_TARGET',
  'REBORN_SELECT_GY',
  'RECOVER_SPELL_GY',
]);

/** Magias e Armadilhas Normais que escolhem alvo ao serem ativadas */
const CHOOSES_TARGET = new Set([
  'nobleman_of_crossout',
  'change_of_heart',
  'reborn_any_gy_monster',
  'destroy_spell_trap',
  'book_of_moon',
  'enemy_controller',
  'temp_atk_boost',
  'temp_def_boost',
  'halve_atk_until_end',
  'ring_of_destruction',
  'bounce_monster',
  'discard_destroy_monster',
]);

/** Armadilhas que só existem como resposta a um ataque ou invocação */
const RESPONSE_TRAPS = new Set([
  'mirror_force', 'magic_cylinder', 'sakuretsu_armor', 'negate_attack', 'waboku', 'trap_hole', 'bottomless_trap_hole', 'torrential_tribute',
]);
const TARGETING_TRAPS = new Set(['magic_cylinder', 'sakuretsu_armor', 'trap_hole']);

export const HAND_LIMIT = 6;
const RING_ID = 83555666;
const CANNON_ID = 11384280;
/** LP pagos para a Nuzzler Maléfica voltar ao Deck */
const NUZZLER_COST = 500;

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyPromptHistory(): Record<DuelPromptKind, number> {
  return {
    SELECT_TRIBUTES: 0,
    SELECT_MONSTER_TARGET: 0,
    SELECT_ST_TARGET: 0,
    SELECT_HAND_DISCARD: 0,
    SELECT_GY_CARD: 0,
    SELECT_SUMMON_POSITION: 0,
    SELECT_DECK_CARD: 0,
    SELECT_ATTACK_TARGET: 0,
    SELECT_EFFECT: 0,
    RESPONSE_WINDOW: 0,
  };
}

function createEmptyMonsterSlot(
  card: CardInstance,
  position: 'ATK' | 'DEF' | 'SET',
  turn: number,
  counters = 0,
): MonsterSlot {
  return {
    card,
    position,
    summonedTurn: turn,
    hasAttacked: false,
    changedPositionTurn: turn,
    equippedUids: [],
    counters,
    tempAtkMod: 0,
    tempDefMod: 0,
    halveOriginalAtkUntilEnd: false,
    cannotChangePosUntilTurn: 0,
    effectUsedTurn: 0,
  };
}

export function getOpponent(player: PlayerId): PlayerId {
  return player === 'player' ? 'opponent' : 'player';
}

export function isMonsterCard(def: CardDef): boolean {
  return def.frameType !== 'spell' && def.frameType !== 'trap';
}

export function isSpellCard(def: CardDef): boolean {
  return def.frameType === 'spell';
}

export function isTrapCard(def: CardDef): boolean {
  return def.frameType === 'trap';
}

export function isQuickPlaySpell(def: CardDef): boolean {
  return def.frameType === 'spell' && def.race === 'Quick-Play';
}

export function isEquipSpell(def: CardDef): boolean {
  return def.frameType === 'spell' && def.race === 'Equip';
}

export function isFieldSpell(def: CardDef): boolean {
  return def.frameType === 'spell' && def.race === 'Field';
}

export function isContinuousSpell(def: CardDef): boolean {
  return def.frameType === 'spell' && def.race === 'Continuous';
}

export function getRequiredTributes(def: CardDef): number {
  const level = def.level ?? 0;
  if (level >= 7) return 2;
  if (level >= 5) return 1;
  return 0;
}

function csvHas(csv: number | string | undefined, value: string | undefined): boolean {
  if (!csv || !value) return false;
  return String(csv)
    .split(',')
    .map((s) => s.trim())
    .includes(value);
}

export class DuelEngine implements CardLookup {
  private readonly catalog: Record<number, CardDef>;
  private readonly rng: () => number;
  private uidCounter = 1;
  private promptCounter = 1;
  private pendingTriggers: PendingTrigger[] = [];
  private pendingBattle: PendingBattle | null = null;
  private pendingBattleEnd: PendingBattleEnd | null = null;
  private held: HeldEffect | null = null;
  /** Invocação feita durante a resposta: a janela dela espera o efeito original resolver */
  private lateSummon: { uid: string; kind: 'normal' | 'flip' | 'special' } | null = null;
  private activeSource: number | null = null;
  public readonly state: DuelState;

  constructor(options: {
    catalog: Record<number, CardDef>;
    playerDeck: number[];
    opponentDeck: number[];
    playerExtra?: number[];
    opponentExtra?: number[];
    playerName?: string;
    opponentName?: string;
    seed?: number;
    firstPlayer?: PlayerId;
    skipShuffle?: boolean;
  }) {
    this.catalog = options.catalog;
    const seed = options.seed ?? Date.now() >>> 0;
    this.rng = createMulberry32(seed);

    const player = this.createPlayerState('player', options.playerName ?? 'Jogador', options.playerDeck);
    const opponent = this.createPlayerState('opponent', options.opponentName ?? 'Oponente (IA)', options.opponentDeck);

    const firstPlayer: PlayerId = options.firstPlayer ?? 'player';
    for (const [ps, ids] of [[player, options.playerExtra], [opponent, options.opponentExtra]] as const) {
      ps.extraDeck = (ids ?? []).map((cardId) => ({ uid: `c${this.uidCounter++}`, cardId, owner: ps.id }));
    }

    this.state = {
      seed,
      turn: 1,
      activePlayer: firstPlayer,
      phase: 'MAIN1',
      players: { player, opponent },
      pendingPrompt: null,
      winner: null,
      winReason: null,
      log: [],
      promptHistory: emptyPromptHistory(),
    };

    if (!options.skipShuffle) {
      this.shuffle(player.deck);
      this.shuffle(opponent.deck);
    }

    for (let i = 0; i < 5; i++) {
      this.drawCard('player', true);
      this.drawCard('opponent', true);
    }

    this.addLog(
      `Duelo iniciado (seed ${seed}). ${this.state.players[firstPlayer].name} começa — Turno 1 (sem compra extra e sem Fase de Batalha).`,
      'info',
    );
  }

  public getCard(cardId: number): CardDef {
    const def = this.catalog[cardId];
    if (!def) {
      throw new Error(`Carta não encontrada no catálogo: ${cardId}`);
    }
    return def;
  }

  public isTrapNegated(): boolean {
    for (const owner of ['player', 'opponent'] as const) {
      for (const m of this.state.players[owner].monsters) {
        if (m && m.position !== 'SET' && this.getCard(m.card.cardId).effectId === 'negate_all_traps') {
          return true;
        }
      }
    }
    return false;
  }

  public hasSwordsBlocking(attackerOwner: PlayerId): boolean {
    const opp = getOpponent(attackerOwner);
    return this.state.players[opp].spellsTraps.some(
      (st) => st !== null && st.faceUp && this.getCard(st.card.cardId).effectId === 'swords_of_revealing_light',
    );
  }

  /** ATK com que um monstro ataca este alvo, já com o Arranha-Céu: só no cálculo de dano e contra quem tem mais ATK. */
  public getAttackingAtk(attacker: MonsterSlot, target: MonsterSlot): number {
    const atk = this.getEffectiveAtk(attacker);
    const boosted = this.hasSkyscraper() && this.isArchetypeMonster(attacker.card.cardId, 'Elemental HERO') && this.getEffectiveAtk(target) > atk;
    return boosted ? atk + 1000 : atk;
  }

  public getEffectiveAtk(slot: MonsterSlot): number {
    const def = this.getCard(slot.card.cardId);
    const controller = this.getMonsterController(slot.card.uid);
    let val = slot.halveOriginalAtkUntilEnd ? Math.floor((def.atk ?? 0) / 2) : (def.atk ?? 0);

    // Modificadores temporários
    val += slot.tempAtkMod;

    // Passivas do próprio monstro (somente se virado para cima)
    if (slot.position !== 'SET') {
      if (def.effectId === 'breaker_magical_warrior') {
        val += slot.counters * 300;
      } else if (def.effectId === 'buster_blader' && controller) {
        const opp = getOpponent(controller);
        const fieldDragons = this.state.players[opp].monsters.filter(
          (m) => m !== null && m.position !== 'SET' && this.getCard(m.card.cardId).race === 'Dragon',
        ).length;
        const gyDragons = this.state.players[opp].graveyard.filter(
          (c) => this.getCard(c.cardId).race === 'Dragon',
        ).length;
        val += (fieldDragons + gyDragons) * 500;
      } else if (def.effectId === 'dark_magician_girl') {
        let count = 0;
        for (const p of ['player', 'opponent'] as const) {
          count += this.state.players[p].graveyard.filter((c) => c.cardId === 46986415).length;
        }
        val += count * 300;
      }

      // Estandarte da Coragem (durante a Fase de Batalha do controlador)
      if (controller && this.state.activePlayer === controller && this.state.phase === 'BATTLE') {
        const banners = this.state.players[controller].spellsTraps.filter(
          (st) => st !== null && st.faceUp && this.getCard(st.card.cardId).effectId === 'banner_of_courage',
        ).length;
        val += banners * 200;
      }

      // Magias de Campo ativas em ambos os lados
      for (const owner of ['player', 'opponent'] as const) {
        const field = this.state.players[owner].fieldSpell;
        if (field && field.faceUp) {
          const fDef = this.getCard(field.card.cardId);
          if (fDef.effectId === 'field_stat_mod') {
            val += this.computeFieldMod(fDef, def, 'atk');
          }
        }
      }
    }

    // Equipamentos
    for (const eqUid of slot.equippedUids) {
      const found = this.findSpellTrapByUid(eqUid);
      if (found) {
        const eqDef = this.getCard(found.slot.card.cardId);
        val += this.computeEquipBonus(eqDef, found.owner, 'atk');
      }
    }

    return Math.max(0, val);
  }

  public getEffectiveDef(slot: MonsterSlot): number {
    const def = this.getCard(slot.card.cardId);
    let val = def.def ?? 0;

    val += slot.tempDefMod;

    if (slot.position !== 'SET') {
      for (const owner of ['player', 'opponent'] as const) {
        const field = this.state.players[owner].fieldSpell;
        if (field && field.faceUp) {
          const fDef = this.getCard(field.card.cardId);
          if (fDef.effectId === 'field_stat_mod') {
            val += this.computeFieldMod(fDef, def, 'def');
          }
        }
      }
    }

    for (const eqUid of slot.equippedUids) {
      const found = this.findSpellTrapByUid(eqUid);
      if (found) {
        const eqDef = this.getCard(found.slot.card.cardId);
        val += this.computeEquipBonus(eqDef, found.owner, 'def');
      }
    }

    return Math.max(0, val);
  }

  private computeFieldMod(fieldDef: CardDef, monsterDef: CardDef, stat: 'atk' | 'def'): number {
    const params = fieldDef.effectParams ?? {};
    let delta = 0;
    const boostKey = stat === 'atk' ? 'atkBoost' : 'defBoost';
    const nerfKey = stat === 'atk' ? 'atkNerf' : 'defNerf';

    if (csvHas(params.boostRaces, monsterDef.race) || csvHas(params.boostAttr, monsterDef.attribute)) {
      delta += Number(params[boostKey] ?? 0);
    }
    if (csvHas(params.nerfRaces, monsterDef.race) || csvHas(params.nerfAttr, monsterDef.attribute)) {
      delta -= Number(params[nerfKey] ?? 0);
    }
    return delta;
  }

  private computeEquipBonus(eqDef: CardDef, equipController: PlayerId, stat: 'atk' | 'def'): number {
    const params = eqDef.effectParams ?? {};
    switch (eqDef.effectId) {
      case 'equip_atk_boost':
      case 'equip_black_pendant':
        return stat === 'atk' ? Number(params.atk ?? 0) : 0;
      case 'equip_stat_boost':
        return Number(stat === 'atk' ? (params.atk ?? 0) : (params.def ?? 0));
      case 'equip_united_we_stand': {
        const faceUpCount = this.state.players[equipController].monsters.filter(
          (m) => m !== null && m.position !== 'SET',
        ).length;
        return faceUpCount * 800;
      }
      case 'equip_mage_power': {
        const stCount =
          this.state.players[equipController].spellsTraps.filter((s) => s !== null).length +
          (this.state.players[equipController].fieldSpell ? 1 : 0);
        return stCount * 500;
      }
      default:
        return 0;
    }
  }

  private hasPiercing(slot: MonsterSlot): boolean {
    const def = this.getCard(slot.card.cardId);
    if (
      def.effectId === 'piercing' ||
      def.effectId === 'spear_dragon' ||
      def.effectId === 'piercing_draw_1' ||
      def.effectId === 'piercing_races'
    ) {
      return true;
    }
    for (const eqUid of slot.equippedUids) {
      const found = this.findSpellTrapByUid(eqUid);
      if (found && this.getCard(found.slot.card.cardId).effectId === 'equip_piercing') {
        return true;
      }
    }
    return false;
  }

  private ownerHasBeastsPiercing(owner: PlayerId): boolean {
    return this.state.players[owner].monsters.some(
      (m) => m !== null && m.position !== 'SET' && this.getCard(m.card.cardId).effectId === 'piercing_races',
    );
  }

  /** Monstros que o atacante pode escolher: o Capitão Saqueador protege os outros Guerreiros do lado dele. */
  public getAttackTargets(attackerOwner: PlayerId): { slotIndex: number; slot: MonsterSlot }[] {
    const defenders = this.getAllMonsters().filter((m) => m.owner !== attackerOwner);
    const faceUp = defenders.filter((m) => m.slot.position !== 'SET');
    const captains = faceUp.filter((m) => this.getCard(m.slot.card.cardId).effectId === 'on_summon_special_hand_lv4');
    return defenders.filter(
      (m) =>
        m.slot.position === 'SET' ||
        this.getCard(m.slot.card.cardId).race !== 'Warrior' ||
        !captains.some((c) => c.slot !== m.slot),
    );
  }

  /** A carta foi buscada neste turno por um efeito que proíbe usá-la até o fim dele. */
  private isLocked(player: PlayerId, cardId: number): boolean {
    return this.state.players[player].lockedThisTurn.includes(cardId);
  }

  /** Alvos do Anel da Destruição: só no turno do oponente, monstros dele com ATK até os LP dele. */
  private getRingTargets(caster: PlayerId): PromptOption[] {
    const opp = getOpponent(caster);
    if (this.state.activePlayer !== opp || this.state.players[caster].usedThisTurn.includes(RING_ID)) return [];
    const { lp } = this.state.players[opp];
    return this.getAllMonsters()
      .filter((m) => m.owner === opp && m.slot.position !== 'SET' && this.getEffectiveAtk(m.slot) <= lp)
      .map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster));
  }

  private countSpellsTraps(player: PlayerId): number {
    return this.getAllSpellsTraps().filter((st) => st.owner === player).length;
  }

  private getMonsterController(uid: string): PlayerId | null {
    const found = this.findMonsterByUid(uid);
    return found ? found.owner : null;
  }

  public getAvailableActions(player: PlayerId): AvailableActions {
    const empty: AvailableActions = {
      canSummon: [],
      canSetMonster: [],
      canSpecialSummonHand: [],
      canActivateSpellHand: [],
      canSetSpellTrap: [],
      canActivateSetST: [],
      canActivateMonsterEffect: [],
      canChangePosition: [],
      canFlipSummon: [],
      canAttack: [],
      canToBattle: false,
      canToMain2: false,
      canEndTurn: false,
    };

    if (this.state.winner || this.state.pendingPrompt || this.state.activePlayer !== player) {
      return empty;
    }

    const ps = this.state.players[player];
    const opp = getOpponent(player);
    const phase = this.state.phase;

    if (phase === 'MAIN1' || phase === 'MAIN2') {
      const monsterCount = this.countMonsters(player);
      const emptyMonsterSlots = 5 - monsterCount;

      for (const inst of ps.hand) {
        const def = this.getCard(inst.cardId);
        if (isMonsterCard(def)) {
          if (!ps.normalSummonUsed) {
            const req = getRequiredTributes(def);
            if (req === 0 && emptyMonsterSlots > 0) {
              empty.canSummon.push(inst.uid);
              empty.canSetMonster.push(inst.uid);
            } else if (req > 0 && monsterCount >= req) {
              empty.canSummon.push(inst.uid);
              empty.canSetMonster.push(inst.uid);
            }
          }
          // Invocação-Especial da mão: Dragão Cibernético
          if (def.effectId === 'cyber_dragon' && monsterCount === 0 && this.countMonsters(opp) > 0) {
            empty.canSpecialSummonHand.push(inst.uid);
          }
        } else if (isSpellCard(def)) {
          if (this.canActivateSpell(player, inst.uid, true)) {
            empty.canActivateSpellHand.push(inst.uid);
          }
          if (isFieldSpell(def) || this.findEmptySTSlot(player) !== -1) {
            empty.canSetSpellTrap.push(inst.uid);
          }
        } else if (isTrapCard(def)) {
          if (this.findEmptySTSlot(player) !== -1) {
            empty.canSetSpellTrap.push(inst.uid);
          }
        }
      }

      if (ps.fieldSpell && !ps.fieldSpell.faceUp) {
        empty.canActivateSetST.push(-1);
      }

      for (let i = 0; i < 5; i++) {
        const st = ps.spellsTraps[i];
        if (st && !st.faceUp) {
          const def = this.getCard(st.card.cardId);
          if (isSpellCard(def)) {
            const canTiming = isQuickPlaySpell(def) ? st.setTurn < this.state.turn : true;
            if (canTiming && this.canActivateSpell(player, st.card.uid, false)) {
              empty.canActivateSetST.push(i);
            }
          } else if (isTrapCard(def) && st.setTurn < this.state.turn && !this.isTrapNegated()) {
            if (this.canActivateFreeTrap(player, def)) {
              empty.canActivateSetST.push(i);
            }
          }
        }

        const m = ps.monsters[i];
        if (m) {
          const mDef = this.getCard(m.card.cardId);
          if (
            m.summonedTurn < this.state.turn &&
            m.changedPositionTurn < this.state.turn &&
            !m.hasAttacked &&
            this.state.turn >= m.cannotChangePosUntilTurn
          ) {
            if (m.position === 'SET') {
              empty.canFlipSummon.push(i);
            } else {
              empty.canChangePosition.push(i);
            }
          }

          if (m.position !== 'SET' && m.effectUsedTurn < this.state.turn && !this.isLocked(player, mDef.id)) {
            if (
              mDef.effectId === 'breaker_magical_warrior' &&
              m.counters > 0 &&
              this.getAllSpellsTraps().length > 0
            ) {
              empty.canActivateMonsterEffect.push(i);
            } else if (mDef.effectId === 'tribute_self_destroy_monster' && this.getAllMonsters().length > 0) {
              empty.canActivateMonsterEffect.push(i);
            } else if (mDef.effectId === 'tribute_burn' && monsterCount > 0) {
              empty.canActivateMonsterEffect.push(i);
            } else if (mDef.effectId === 'thunder_giant' && ps.hand.length > 0 && this.getThunderTargets(m).length > 0) {
              empty.canActivateMonsterEffect.push(i);
            }
          }
        }
      }

      if (phase === 'MAIN1' && this.state.turn > 1) {
        empty.canToBattle = true;
      }
      empty.canEndTurn = true;
    } else if (phase === 'BATTLE') {
      const blocked = this.hasSwordsBlocking(player);
      if (!blocked) {
        const hasTarget = this.countMonsters(opp) === 0 || this.getAttackTargets(player).length > 0;
        for (let i = 0; i < 5; i++) {
          const m = ps.monsters[i];
          const canReach = hasTarget || (m && this.getCard(m.card.cardId).effectId === 'direct_attacker');
          if (m && m.position === 'ATK' && !m.hasAttacked && canReach) {
            empty.canAttack.push(i);
          }
        }
      }
      // Magias Rápidas e Armadilhas livres também valem entre um ataque e outro
      for (const inst of ps.hand) {
        if (isQuickPlaySpell(this.getCard(inst.cardId)) && this.canActivateSpell(player, inst.uid, true)) {
          empty.canActivateSpellHand.push(inst.uid);
        }
      }
      for (let i = 0; i < 5; i++) {
        const st = ps.spellsTraps[i];
        if (!st || st.faceUp || st.setTurn >= this.state.turn) continue;
        const def = this.getCard(st.card.cardId);
        const usable = isTrapCard(def)
          ? !this.isTrapNegated() && this.canActivateFreeTrap(player, def)
          : isQuickPlaySpell(def) && this.canActivateSpell(player, st.card.uid, false);
        if (usable) empty.canActivateSetST.push(i);
      }
      empty.canToMain2 = true;
      empty.canEndTurn = true;
    }

    return empty;
  }

  public dispatch(action: DuelAction): { ok: boolean; error?: string } {
    const res = this.perform(action);
    // Rede de segurança: nenhum efeito obrigatório fica esperando a próxima ação
    if (res.ok) this.drainPendingTriggers();
    return res;
  }

  private perform(action: DuelAction): { ok: boolean; error?: string } {
    if (this.state.winner) {
      return { ok: false, error: 'O duelo já terminou.' };
    }

    if (action.type === 'PROMPT_SUBMIT') {
      return this.handlePromptSubmit(action.optionIds);
    }
    if (action.type === 'PROMPT_CANCEL') {
      return this.handlePromptCancel();
    }

    if (this.state.pendingPrompt) {
      return { ok: false, error: 'Responda ao prompt pendente antes de realizar outra ação.' };
    }

    const player = this.state.activePlayer;
    const avail = this.getAvailableActions(player);

    switch (action.type) {
      case 'NORMAL_SUMMON': {
        if (!avail.canSummon.includes(action.handUid)) {
          return { ok: false, error: 'Não é possível Invocar este monstro agora.' };
        }
        return this.startNormalSummon(player, action.handUid, 'ATK', action.slotIndex);
      }
      case 'SET_MONSTER': {
        if (!avail.canSetMonster.includes(action.handUid)) {
          return { ok: false, error: 'Não é possível Baixar este monstro agora.' };
        }
        return this.startNormalSummon(player, action.handUid, 'SET', action.slotIndex);
      }
      case 'SPECIAL_SUMMON_HAND': {
        if (!avail.canSpecialSummonHand.includes(action.handUid)) {
          return { ok: false, error: 'Não é possível Invocar Especialmente esta carta agora.' };
        }
        return this.specialSummonFromHand(player, action.handUid, action.slotIndex);
      }
      case 'ACTIVATE_SPELL_HAND': {
        if (!avail.canActivateSpellHand.includes(action.handUid)) {
          return { ok: false, error: 'Não é possível ativar esta Magia agora.' };
        }
        return this.activateSpellFromHand(player, action.handUid, action.slotIndex);
      }
      case 'SET_SPELL_TRAP': {
        if (!avail.canSetSpellTrap.includes(action.handUid)) {
          return { ok: false, error: 'Sem espaço para Baixar Magia/Armadilha.' };
        }
        return this.setSpellTrapFromHand(player, action.handUid, action.slotIndex);
      }
      case 'ACTIVATE_SET_ST': {
        if (!avail.canActivateSetST.includes(action.slotIndex)) {
          return { ok: false, error: 'Não é possível ativar esta carta baixada agora.' };
        }
        return this.activateSetST(player, action.slotIndex);
      }
      case 'ACTIVATE_MONSTER_EFFECT': {
        if (!avail.canActivateMonsterEffect.includes(action.slotIndex)) {
          return { ok: false, error: 'Não é possível ativar o efeito deste monstro agora.' };
        }
        return this.activateMonsterIgnition(player, action.slotIndex);
      }
      case 'CHANGE_POSITION': {
        if (!avail.canChangePosition.includes(action.slotIndex)) {
          return { ok: false, error: 'Este monstro não pode mudar de posição agora.' };
        }
        const slot = this.state.players[player].monsters[action.slotIndex]!;
        const def = this.getCard(slot.card.cardId);
        slot.position = slot.position === 'ATK' ? 'DEF' : 'ATK';
        slot.changedPositionTurn = this.state.turn;
        this.addLog(
          `${this.state.players[player].name} mudou ${def.name} para Posição de ${slot.position === 'ATK' ? 'Ataque' : 'Defesa'}.`,
          'info',
        );
        return { ok: true };
      }
      case 'FLIP_SUMMON': {
        if (!avail.canFlipSummon.includes(action.slotIndex)) {
          return { ok: false, error: 'Este monstro não pode ser Invocado por Virar agora.' };
        }
        const slot = this.state.players[player].monsters[action.slotIndex]!;
        const def = this.getCard(slot.card.cardId);
        slot.position = 'ATK';
        slot.changedPositionTurn = this.state.turn;
        this.addLog(`${this.state.players[player].name} fez Invocação-Virar de ${def.name}!`, 'summon');
        if (this.isFlipEffect(def)) {
          this.pendingTriggers.push({
            type: 'FLIP',
            owner: player,
            cardId: def.id,
            cardUid: slot.card.uid,
          });
        }
        // A janela de resposta vem antes dos efeitos: sem correntes, equivale a responder a eles
        this.maybeOpenSummonResponse(player, slot, action.slotIndex, 'flip');
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'DECLARE_ATTACK': {
        if (!avail.canAttack.includes(action.slotIndex)) {
          return { ok: false, error: 'Este monstro não pode atacar agora.' };
        }
        return this.startDeclareAttack(player, action.slotIndex);
      }
      case 'TO_BATTLE': {
        if (!avail.canToBattle) {
          return { ok: false, error: 'Não é possível entrar na Fase de Batalha agora.' };
        }
        this.state.phase = 'BATTLE';
        this.addLog(`${this.state.players[player].name} entrou na Fase de Batalha.`, 'info');
        return { ok: true };
      }
      case 'TO_MAIN2': {
        if (!avail.canToMain2) {
          return { ok: false, error: 'Não é possível ir para a Fase Principal 2 agora.' };
        }
        this.finishBattlePhase();
        this.state.phase = 'MAIN2';
        this.addLog(`${this.state.players[player].name} entrou na Fase Principal 2.`, 'info');
        return { ok: true };
      }
      case 'END_TURN': {
        if (!avail.canEndTurn) {
          return { ok: false, error: 'Não é possível encerrar o turno agora.' };
        }
        this.startEndPhase();
        return { ok: true };
      }
    }
  }

  private isFlipEffect(def: CardDef): boolean {
    return (
      def.effectId === 'flip_destroy_monster' ||
      def.effectId === 'flip_recover_spell' ||
      def.effectId === 'flip_bounce_up_to_2'
    );
  }

  private createPlayerState(id: PlayerId, name: string, deckIds: number[]): PlayerState {
    const deck: CardInstance[] = deckIds.map((cardId) => ({
      uid: `c${this.uidCounter++}`,
      cardId,
      owner: id,
    }));
    return {
      id,
      name,
      lp: 8000,
      deck,
      extraDeck: [],
      hand: [],
      monsters: [null, null, null, null, null],
      spellsTraps: [null, null, null, null, null],
      fieldSpell: null,
      graveyard: [],
      banished: [],
      normalSummonUsed: false,
      usedThisTurn: [],
      lockedThisTurn: [],
      wabokuActive: false,
      kuribohActive: false,
    };
  }

  private shuffle(arr: CardInstance[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  private addLog(text: string, kind: DuelEventLog['kind']): void {
    this.state.log.push({
      turn: this.state.turn,
      phase: this.state.phase,
      text,
      kind,
    });
  }

  private setPrompt(prompt: Omit<DuelPrompt, 'id' | 'sourceId'>): void {
    this.state.pendingPrompt = {
      ...prompt,
      sourceId: this.activeSource,
      id: `p${this.promptCounter++}`,
    };
    this.state.promptHistory[prompt.kind] += 1;
    this.addLog(`Prompt [${prompt.kind}] para ${this.state.players[prompt.player].name}: ${prompt.title}`, 'prompt');
  }

  private drawCard(player: PlayerId, silent = false): boolean {
    const ps = this.state.players[player];
    if (ps.deck.length === 0) {
      const winner = getOpponent(player);
      this.finishDuel(winner, `${ps.name} não tem mais cartas no Deck para comprar!`);
      return false;
    }
    const card = ps.deck.pop()!;
    ps.hand.push(card);
    if (!silent) {
      const def = this.getCard(card.cardId);
      const label = player === 'player' ? def.name : 'uma carta';
      this.addLog(`${ps.name} comprou ${label}.`, 'info');
    }
    return true;
  }

  private finishDuel(winner: DuelResult, reason: string): void {
    if (this.state.winner) return;
    this.state.winner = winner;
    this.state.winReason = reason;
    this.state.pendingPrompt = null;
    this.pendingTriggers = [];
    this.pendingBattle = null;
    this.pendingBattleEnd = null;
    this.held = null;
    this.lateSummon = null;
    const outcome = winner === 'draw' ? 'Empate' : `Vitória de ${this.state.players[winner].name}`;
    this.addLog(`FIM DE DUELO! ${outcome} — ${reason}`, 'end');
  }

  private checkLpWinner(): void {
    if (this.state.winner) return;
    const pLp = this.state.players.player.lp;
    const oLp = this.state.players.opponent.lp;
    if (pLp <= 0 && oLp <= 0) {
      this.finishDuel('draw', 'Os dois jogadores chegaram a 0 LP ao mesmo tempo!');
    } else if (oLp <= 0) {
      this.finishDuel('player', 'Os Pontos de Vida do oponente chegaram a 0!');
    } else if (pLp <= 0) {
      this.finishDuel('opponent', 'Seus Pontos de Vida chegaram a 0!');
    }
  }

  private countMonsters(player: PlayerId): number {
    return this.state.players[player].monsters.filter((m) => m !== null).length;
  }

  private findEmptyMonsterSlot(player: PlayerId, preferredSlot?: number): number {
    const monsters = this.state.players[player].monsters;
    if (preferredSlot !== undefined && preferredSlot >= 0 && preferredSlot < 5 && monsters[preferredSlot] === null) {
      return preferredSlot;
    }
    return monsters.findIndex((m) => m === null);
  }

  private findEmptySTSlot(player: PlayerId, preferredSlot?: number): number {
    const sts = this.state.players[player].spellsTraps;
    if (preferredSlot !== undefined && preferredSlot >= 0 && preferredSlot < 5 && sts[preferredSlot] === null) {
      return preferredSlot;
    }
    return sts.findIndex((s) => s === null);
  }

  private findMonsterByUid(uid: string): { owner: PlayerId; slotIndex: number; slot: MonsterSlot } | null {
    for (const owner of ['player', 'opponent'] as const) {
      const monsters = this.state.players[owner].monsters;
      for (let i = 0; i < 5; i++) {
        const slot = monsters[i];
        if (slot && slot.card.uid === uid) {
          return { owner, slotIndex: i, slot };
        }
      }
    }
    return null;
  }

  private findSpellTrapByUid(uid: string): { owner: PlayerId; slotIndex: number; slot: SpellTrapSlot } | null {
    for (const owner of ['player', 'opponent'] as const) {
      const field = this.state.players[owner].fieldSpell;
      if (field && field.card.uid === uid) {
        return { owner, slotIndex: -1, slot: field };
      }
      const sts = this.state.players[owner].spellsTraps;
      for (let i = 0; i < 5; i++) {
        const slot = sts[i];
        if (slot && slot.card.uid === uid) {
          return { owner, slotIndex: i, slot };
        }
      }
    }
    return null;
  }

  private getAllMonsters(): { owner: PlayerId; slotIndex: number; slot: MonsterSlot }[] {
    const out: { owner: PlayerId; slotIndex: number; slot: MonsterSlot }[] = [];
    for (const owner of ['player', 'opponent'] as const) {
      const monsters = this.state.players[owner].monsters;
      for (let i = 0; i < 5; i++) {
        if (monsters[i]) {
          out.push({ owner, slotIndex: i, slot: monsters[i]! });
        }
      }
    }
    return out;
  }

  private getAllSpellsTraps(excludeUid?: string): { owner: PlayerId; slotIndex: number; slot: SpellTrapSlot; isFieldSpell: boolean }[] {
    const out: { owner: PlayerId; slotIndex: number; slot: SpellTrapSlot; isFieldSpell: boolean }[] = [];
    for (const owner of ['player', 'opponent'] as const) {
      const field = this.state.players[owner].fieldSpell;
      if (field && field.card.uid !== excludeUid) {
        out.push({ owner, slotIndex: -1, slot: field, isFieldSpell: true });
      }
      const sts = this.state.players[owner].spellsTraps;
      for (let i = 0; i < 5; i++) {
        const st = sts[i];
        if (st && st.card.uid !== excludeUid) {
          out.push({ owner, slotIndex: i, slot: st, isFieldSpell: false });
        }
      }
    }
    return out;
  }

  private detachAndDestroyEquipsForMonster(monsterUid: string, reason = 'monstro equipado saiu do campo'): void {
    const toDestroy: { owner: PlayerId; slotIndex: number }[] = [];
    for (const owner of ['player', 'opponent'] as const) {
      const sts = this.state.players[owner].spellsTraps;
      for (let i = 0; i < 5; i++) {
        const st = sts[i];
        if (st && st.equippedToUid === monsterUid) {
          toDestroy.push({ owner, slotIndex: i });
        }
      }
    }
    for (const d of toDestroy) {
      this.sendSTToGraveyard(d.owner, d.slotIndex, reason);
    }
  }

  /** Vira para baixo: o monstro perde equipamentos, contadores e tudo o que valia só para ele com a face para cima. */
  private turnFaceDown(slot: MonsterSlot): void {
    const reason = 'monstro equipado foi virado para baixo';
    slot.position = 'SET';
    slot.counters = 0;
    slot.tempAtkMod = 0;
    slot.tempDefMod = 0;
    slot.halveOriginalAtkUntilEnd = false;
    slot.cannotChangePosUntilTurn = 0;
    this.detachAndDestroyEquipsForMonster(slot.card.uid, reason);

    // O vínculo do monstro revivido acaba sem destruí-lo; o Chamado dos Assombrados fica em campo, sem efeito
    const link = slot.linkedTrapUid ? this.findSpellTrapByUid(slot.linkedTrapUid) : null;
    slot.linkedTrapUid = undefined;
    if (!link) return;
    link.slot.linkedMonsterUid = undefined;
    if (isEquipSpell(this.getCard(link.slot.card.cardId))) this.sendSTToGraveyard(link.owner, link.slotIndex, reason);
  }

  /** Ceifeiro de Espíritos: destruído depois de resolver um efeito que o escolheu como alvo com a face para cima. */
  private destroyTargetedReaper(uid: string): void {
    const found = this.findMonsterByUid(uid);
    if (!found || found.slot.position === 'SET') return;
    const def = this.getCard(found.slot.card.cardId);
    if (def.effectId === 'spirit_reaper') {
      this.sendMonsterToGraveyard(found.owner, found.slotIndex, `${def.name} foi alvo de um efeito`);
    }
  }

  /** Passa o monstro para `caster` até a Fase Final. */
  private takeControl(caster: PlayerId, uid: string): void {
    const target = this.findMonsterByUid(uid);
    const emptySlot = this.findEmptyMonsterSlot(caster);
    if (!target || target.owner === caster || emptySlot === -1) return;
    const { slot } = target;
    // Se o controle já era emprestado, volta para quem o tinha antes de tudo
    const home = slot.controlReturnsTo ?? target.owner;
    this.state.players[target.owner].monsters[target.slotIndex] = null;
    slot.controlReturnsTo = home === caster ? undefined : home;
    this.state.players[caster].monsters[emptySlot] = slot;
    this.addLog(`${this.state.players[caster].name} tomou controle de ${this.getCard(slot.card.cardId).name} até o fim do turno!`, 'spell');
  }

  /** Atacante que saiu da Posição de Ataque ou trocou de lado: a batalha acaba ali. */
  private stopAttackOf(uid: string): void {
    if (this.pendingBattle?.attackerUid !== uid) return;
    this.addLog('O ataque foi interrompido!', 'battle');
    this.pendingBattle = null;
  }

  /** O Chamado dos Assombrados só é destruído junto se o monstro foi destruído; senão fica em campo, sem efeito. */
  private clearLinkedTrapForMonster(slot: MonsterSlot, destroyed: boolean): void {
    if (!slot.linkedTrapUid) return;
    const linkUid = slot.linkedTrapUid;
    slot.linkedTrapUid = undefined;
    const found = this.findSpellTrapByUid(linkUid);
    if (found) {
      found.slot.linkedMonsterUid = undefined;
      if (!destroyed && !isEquipSpell(this.getCard(found.slot.card.cardId))) return;
      this.sendSTToGraveyard(found.owner, found.slotIndex, 'monstro vinculado saiu do campo');
    }
  }

  private sendMonsterToGraveyard(
    owner: PlayerId,
    slotIndex: number,
    reason: string,
    how: 'effect' | 'battle' | 'tribute' = 'effect',
  ): CardInstance | null {
    const destroyedByBattle = how === 'battle';
    const slot = this.state.players[owner].monsters[slotIndex];
    if (!slot) return null;
    this.state.players[owner].monsters[slotIndex] = null;
    const def = this.getCard(slot.card.cardId);

    this.detachAndDestroyEquipsForMonster(slot.card.uid);
    this.clearLinkedTrapForMonster(slot, how !== 'tribute');

    this.state.players[slot.card.owner].graveyard.push(slot.card);
    this.addLog(`${def.name} foi enviado ao Cemitério (${reason}).`, 'info');

    if (def.effectId === 'gy_search_monster_1500') {
      this.pendingTriggers.push({
        type: 'GY_SEARCH_ATK1500',
        owner: slot.card.owner,
        cardId: def.id,
        cardUid: slot.card.uid,
      });
    } else if (def.effectId === 'gy_search_monster_def_1500') {
      this.pendingTriggers.push({
        type: 'GY_SEARCH_DEF1500',
        owner: slot.card.owner,
        cardId: def.id,
        cardUid: slot.card.uid,
      });
    } else if (destroyedByBattle && def.effectId === 'gy_battle_destroy_monster') {
      this.pendingTriggers.push({
        type: 'GY_BATTLE_DESTROY',
        owner: slot.card.owner,
        cardId: def.id,
        cardUid: slot.card.uid,
      });
    } else if (destroyedByBattle && def.effectId === 'gy_battle_recruit') {
      this.pendingTriggers.push({
        type: 'GY_BATTLE_RECRUIT',
        owner: slot.card.owner,
        cardId: def.id,
        cardUid: slot.card.uid,
        attr: String(def.effectParams?.attr ?? ''),
        maxAtk: Number(def.effectParams?.maxAtk ?? 1500),
      });
    }

    return slot.card;
  }

  private banishMonster(owner: PlayerId, slotIndex: number, reason: string, destroyed = false): CardInstance | null {
    const slot = this.state.players[owner].monsters[slotIndex];
    if (!slot) return null;
    this.state.players[owner].monsters[slotIndex] = null;
    const def = this.getCard(slot.card.cardId);

    this.detachAndDestroyEquipsForMonster(slot.card.uid);
    this.clearLinkedTrapForMonster(slot, destroyed);

    this.state.players[slot.card.owner].banished.push(slot.card);
    this.addLog(`${def.name} foi BANIDO (${reason}).`, 'info');
    return slot.card;
  }

  /** Os dois Decks são revelados, por isso os dois são embaralhados depois. */
  private banishCopiesFromDecks(def: CardDef): void {
    for (const owner of ['player', 'opponent'] as const) {
      const ps = this.state.players[owner];
      const copies = ps.deck.filter((c) => c.cardId === def.id);
      ps.deck = ps.deck.filter((c) => c.cardId !== def.id);
      ps.banished.push(...copies);
      this.shuffle(ps.deck);
      this.addLog(`${ps.name} revelou o Deck: ${copies.length} cópia(s) de ${def.name} banida(s).`, 'spell');
    }
  }

  private bounceMonster(owner: PlayerId, slotIndex: number, reason: string): CardInstance | null {
    const slot = this.state.players[owner].monsters[slotIndex];
    if (!slot) return null;
    this.state.players[owner].monsters[slotIndex] = null;
    const def = this.getCard(slot.card.cardId);

    this.detachAndDestroyEquipsForMonster(slot.card.uid);
    this.clearLinkedTrapForMonster(slot, false);

    const original = this.state.players[slot.card.owner];
    if (isFusionCard(def.id)) {
      original.extraDeck.push(slot.card);
      this.addLog(`${def.name} voltou para o Deck Adicional de ${original.name} (${reason}).`, 'info');
      return slot.card;
    }
    original.hand.push(slot.card);
    this.addLog(`${def.name} voltou para a mão de ${original.name} (${reason}).`, 'info');
    return slot.card;
  }

  private sendSTToGraveyard(owner: PlayerId, slotIndex: number, reason: string): CardInstance | null {
    const ps = this.state.players[owner];
    const slot = slotIndex === -1 ? ps.fieldSpell : ps.spellsTraps[slotIndex];
    if (!slot) return null;

    if (slotIndex === -1) ps.fieldSpell = null;
    else ps.spellsTraps[slotIndex] = null;

    const def = this.getCard(slot.card.cardId);

    if (slot.equippedToUid) {
      const target = this.findMonsterByUid(slot.equippedToUid);
      if (target) {
        target.slot.equippedUids = target.slot.equippedUids.filter((u) => u !== slot.card.uid);
      }
      slot.equippedToUid = undefined;
    }

    const linkedUid = slot.linkedMonsterUid;
    slot.linkedMonsterUid = undefined;

    ps.graveyard.push(slot.card);
    this.addLog(`${def.name} foi enviada ao Cemitério (${reason}).`, 'info');

    if (linkedUid) {
      const target = this.findMonsterByUid(linkedUid);
      if (target) {
        target.slot.linkedTrapUid = undefined;
        this.sendMonsterToGraveyard(target.owner, target.slotIndex, def.name);
      }
    }

    if (def.effectParams?.returnToDeck) {
      this.pendingTriggers.push({ type: 'EQUIP_LEFT', owner, cardId: def.id, cardUid: slot.card.uid });
    }

    if (def.effectId === 'equip_black_pendant') {
      const opp = getOpponent(slot.card.owner);
      const burn = Number(def.effectParams?.burn ?? 500);
      this.state.players[opp].lp = Math.max(0, this.state.players[opp].lp - burn);
      this.addLog(`${def.name} causou ${burn} de dano em ${this.state.players[opp].name}! LP: ${this.state.players[opp].lp}`, 'damage');
      this.checkLpWinner();
    }

    return slot.card;
  }

  private startNormalSummon(
    player: PlayerId,
    handUid: string,
    position: 'ATK' | 'SET',
    preferredSlot?: number,
  ): { ok: boolean; error?: string } {
    const ps = this.state.players[player];
    const inst = ps.hand.find((c) => c.uid === handUid);
    if (!inst) return { ok: false, error: 'Carta não encontrada na mão.' };
    const def = this.getCard(inst.cardId);
    const req = getRequiredTributes(def);

    if (req === 0) {
      this.completeNormalSummon(player, handUid, position, [], preferredSlot);
      return { ok: true };
    }

    const options: PromptOption[] = [];
    for (let i = 0; i < 5; i++) {
      const m = ps.monsters[i];
      if (m) {
        const mDef = this.getCard(m.card.cardId);
        options.push({
          id: m.card.uid,
          label: `${mDef.name} (Zona M${i + 1})`,
          detail: m.position === 'SET' ? 'Baixado' : `ATK ${this.getEffectiveAtk(m)} / DEF ${this.getEffectiveDef(m)}`,
          cardId: m.card.cardId,
          uid: m.card.uid,
          owner: player,
          zoneIndex: i,
        });
      }
    }

    this.setPrompt({
      kind: 'SELECT_TRIBUTES',
      player,
      title: `Escolha ${req} tributo(s) para ${def.name}`,
      description: `${def.name} (Nível ${def.level}) exige ${req} tributo(s) do seu campo.`,
      minSelect: req,
      maxSelect: req,
      options,
      canCancel: true,
      context: {
        type: 'NORMAL_SUMMON_TRIBUTE',
        handUid,
        position,
        slotIndex: preferredSlot,
      },
    });
    return { ok: true };
  }

  private completeNormalSummon(
    player: PlayerId,
    handUid: string,
    position: 'ATK' | 'SET',
    tributeUids: string[],
    preferredSlot?: number,
  ): void {
    const ps = this.state.players[player];
    for (const tUid of tributeUids) {
      const found = this.findMonsterByUid(tUid);
      if (found && found.owner === player) {
        this.sendMonsterToGraveyard(player, found.slotIndex, 'tributo', 'tribute');
      }
    }

    const idx = ps.hand.findIndex((c) => c.uid === handUid);
    if (idx === -1) return;
    const [card] = ps.hand.splice(idx, 1);
    const slotIndex = this.findEmptyMonsterSlot(player, preferredSlot);
    if (slotIndex === -1) return;

    const def = this.getCard(card.cardId);
    const initialCounters = position === 'ATK' && def.effectId === 'breaker_magical_warrior' && !this.isLocked(player, def.id) ? 1 : 0;
    const slot = createEmptyMonsterSlot(card, position, this.state.turn, initialCounters);
    ps.monsters[slotIndex] = slot;
    ps.normalSummonUsed = true;

    if (position === 'SET') {
      this.addLog(`${ps.name} baixou um monstro em Posição de Defesa.`, 'summon');
    } else {
      const counterInfo = initialCounters > 0 ? ` (+${initialCounters} Contador Mágico)` : '';
      this.addLog(`${ps.name} Invocou ${def.name} em Posição de Ataque (ATK ${this.getEffectiveAtk(slot)})${counterInfo}.`, 'summon');

      if (def.effectId === 'on_summon_special_hand_lv4') {
        this.pendingTriggers.push({
          type: 'ON_SUMMON_CAPTAIN',
          owner: player,
          cardId: def.id,
          cardUid: card.uid,
        });
      } else if (tributeUids.length > 0 && def.effectId === 'tribute_summon_destroy_monster') {
        this.pendingTriggers.push({
          type: 'ON_TRIBUTE_ZABORG',
          owner: player,
          cardId: def.id,
          cardUid: card.uid,
        });
      } else if (tributeUids.length > 0 && def.effectId === 'tribute_summon_destroy_st_up_to_2') {
        this.pendingTriggers.push({
          type: 'ON_TRIBUTE_MOBIUS',
          owner: player,
          cardId: def.id,
          cardUid: card.uid,
        });
      }
    }

    // A janela de resposta vem antes dos efeitos: sem correntes, equivale a responder a eles
    if (position === 'ATK') {
      this.maybeOpenSummonResponse(player, slot, slotIndex, 'normal');
    }
    this.drainPendingTriggers();
  }

  private specialSummonFromHand(
    player: PlayerId,
    handUid: string,
    preferredSlot?: number,
  ): { ok: boolean; error?: string } {
    const ps = this.state.players[player];
    const slotIndex = this.findEmptyMonsterSlot(player, preferredSlot);
    if (slotIndex === -1) return { ok: false, error: 'Sem zona de monstro livre.' };
    const idx = ps.hand.findIndex((c) => c.uid === handUid);
    if (idx === -1) return { ok: false, error: 'Carta não encontrada na mão.' };

    const [card] = ps.hand.splice(idx, 1);
    const slot = createEmptyMonsterSlot(card, 'ATK', this.state.turn);
    ps.monsters[slotIndex] = slot;

    const def = this.getCard(card.cardId);
    this.addLog(`${ps.name} fez Invocação-Especial de ${def.name} em Ataque (ATK ${this.getEffectiveAtk(slot)})!`, 'summon');
    this.maybeOpenSummonResponse(player, slot, slotIndex, 'special');
    return { ok: true };
  }

  private activateMonsterIgnition(player: PlayerId, slotIndex: number): { ok: boolean; error?: string } {
    const slot = this.state.players[player].monsters[slotIndex];
    if (!slot) return { ok: false, error: 'Monstro não encontrado.' };
    const def = this.getCard(slot.card.cardId);
    this.activeSource = def.id;

    if (def.effectId === 'breaker_magical_warrior') {
      if (slot.counters <= 0) return { ok: false, error: 'Sem Contadores Mágicos.' };
      slot.counters -= 1;
      slot.effectUsedTurn = this.state.turn;
      this.addLog(`${this.state.players[player].name} removeu 1 Contador Mágico de ${def.name}.`, 'spell');
      this.openDestroySTPrompt(player, '', def.name, 1, false);
      return { ok: true };
    }

    if (def.effectId === 'tribute_self_destroy_monster') {
      this.addLog(`${this.state.players[player].name} tributou ${def.name} para ativar seu efeito!`, 'spell');
      this.sendMonsterToGraveyard(player, slotIndex, 'efeito próprio', 'tribute');
      this.openDestroyMonsterPrompt(player, 'exiled_force', `${def.name}: escolha 1 monstro para destruir`);
      return { ok: true };
    }

    if (def.effectId === 'tribute_burn') {
      const amount = Number(def.effectParams?.amount ?? 500);
      const options: PromptOption[] = [];
      for (let i = 0; i < 5; i++) {
        const m = this.state.players[player].monsters[i];
        if (m) {
          const mDef = this.getCard(m.card.cardId);
          options.push({
            id: m.card.uid,
            label: `${mDef.name} (M${i + 1})`,
            detail: m.position === 'SET' ? 'Baixado' : `ATK ${this.getEffectiveAtk(m)} / DEF ${this.getEffectiveDef(m)}`,
            cardId: mDef.id,
            uid: m.card.uid,
            owner: player,
            zoneIndex: i,
          });
        }
      }
      this.setPrompt({
        kind: 'SELECT_TRIBUTES',
        player,
        title: `${def.name}: tributar 1 monstro (${amount} dano)`,
        description: `O monstro tributado é enviado ao Cemitério e o oponente sofre ${amount} de dano.`,
        minSelect: 1,
        maxSelect: 1,
        options,
        canCancel: true,
        context: { type: 'CANNON_SOLDIER_TRIBUTE', caster: player, amount },
      });
      return { ok: true };
    }

    if (def.effectId === 'thunder_giant') {
      const ps = this.state.players[player];
      if (ps.hand.length === 0 || this.getThunderTargets(slot).length === 0) {
        return { ok: false, error: 'Falta carta para descartar ou alvo mais fraco.' };
      }
      slot.effectUsedTurn = this.state.turn;
      this.activeSource = def.id;
      this.setPrompt({
        kind: 'SELECT_HAND_DISCARD',
        player,
        title: `${def.name}: descarte 1 carta`,
        description: 'Depois você escolhe o monstro que será destruído.',
        minSelect: 1,
        maxSelect: 1,
        options: ps.hand.map((c) => ({ id: c.uid, label: this.getCard(c.cardId).name, cardId: c.cardId, uid: c.uid, owner: player })),
        canCancel: false,
        context: { type: 'THUNDER_DISCARD', caster: player, selfUid: slot.card.uid },
      });
      return { ok: true };
    }

    return { ok: false, error: 'Este monstro não tem efeito ativável.' };
  }

  private maybeOpenSummonResponse(
    summoner: PlayerId,
    summonedSlot: MonsterSlot,
    slotIndex: number,
    summonKind: 'normal' | 'flip' | 'special',
    responder = getOpponent(summoner),
  ): void {
    if (this.state.winner || this.state.pendingPrompt) return;
    if (this.held) {
      this.lateSummon = { uid: summonedSlot.card.uid, kind: summonKind };
      return;
    }
    // Quem invocou só tem o Tributo Torrencial: as outras respostas são contra invocações do oponente
    const isOwn = responder === summoner;
    const rs = this.state.players[responder];
    const trapsNegated = this.isTrapNegated();
    const atk = this.getEffectiveAtk(summonedSlot);
    const options: PromptOption[] = [];

    for (let i = 0; i < 5; i++) {
      const st = rs.spellsTraps[i];
      if (!st || st.faceUp || st.setTurn >= this.state.turn) continue;
      const stDef = this.getCard(st.card.cardId);

      if (isTrapCard(stDef) && trapsNegated) continue;
      if (isOwn && stDef.effectId !== 'torrential_tribute') continue;

      if (stDef.effectId === 'trap_hole' && (summonKind === 'normal' || summonKind === 'flip') && atk >= 1000) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Destrói o monstro invocado (ATK ≥ 1000)',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (stDef.effectId === 'bottomless_trap_hole' && atk >= 1500) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Destrói e BANE o monstro invocado (ATK ≥ 1500)',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (stDef.effectId === 'torrential_tribute') {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Destrói TODOS os monstros no campo',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (
        stDef.effectId === 'bounce_monster' ||
        stDef.effectId === 'book_of_moon' ||
        (stDef.effectId === 'ring_of_destruction' && this.getRingTargets(responder).length > 0)
      ) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: stDef.desc.slice(0, 68),
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      }
    }

    if (options.length === 0) {
      if (!isOwn) this.maybeOpenSummonResponse(summoner, summonedSlot, slotIndex, summonKind, summoner);
      return;
    }

    const sDef = this.getCard(summonedSlot.card.cardId);
    options.push({
      id: 'PASS',
      label: 'Não ativar (Passar)',
      detail: 'Deixa a invocação prosseguir',
      isPass: true,
    });

    this.setPrompt({
      kind: 'RESPONSE_WINDOW',
      player: responder,
      title: `Responder à Invocação de ${sDef.name}?`,
      description: `${this.state.players[summoner].name} invocou ${sDef.name} (ATK ${atk}).`,
      minSelect: 1,
      maxSelect: 1,
      options,
      canCancel: false,
      context: {
        type: 'SUMMON_RESPONSE',
        responder,
        summonedUid: summonedSlot.card.uid,
        summonedOwner: summoner,
        summonedSlot: slotIndex,
        summonKind,
      },
    });
  }

  /** O que o jogador pode usar em resposta: Magias Rápidas e Armadilhas que não dependem de ataque ou invocação. */
  private getChainOptions(responder: PlayerId): PromptOption[] {
    const rs = this.state.players[responder];
    const options: PromptOption[] = [];
    const add = (card: CardInstance, where: string, source: 'field_st' | 'hand', zoneIndex?: number): void => {
      const def = this.getCard(card.cardId);
      options.push({
        id: card.uid,
        label: `Ativar ${def.name} (${where})`,
        detail: def.desc.slice(0, 68),
        cardId: def.id,
        uid: card.uid,
        owner: responder,
        zoneIndex,
        source,
      });
    };
    rs.spellsTraps.forEach((st, i) => {
      if (!st || st.faceUp || st.setTurn >= this.state.turn) return;
      const def = this.getCard(st.card.cardId);
      const usable = isTrapCard(def)
        ? !this.isTrapNegated() &&
          (def.effectId === 'waboku' ||
            (def.effectId === 'ring_of_destruction' ? this.getRingTargets(responder).length > 0 : this.canActivateFreeTrap(responder, def)))
        : isQuickPlaySpell(def) && this.canActivateSpell(responder, st.card.uid, false);
      if (usable) add(st.card, `S${i + 1}`, 'field_st', i);
    });
    // Da mão, só no próprio turno
    if (this.state.activePlayer === responder) {
      for (const c of rs.hand) {
        if (isQuickPlaySpell(this.getCard(c.cardId)) && this.canActivateSpell(responder, c.uid, true)) add(c, 'mão', 'hand');
      }
    }
    return options;
  }

  /** Nome de uma carta como `viewer` a enxerga. */
  private describeTarget(uid: string, viewer: PlayerId): string | null {
    const monster = this.findMonsterByUid(uid);
    if (monster) return monster.slot.position === 'SET' && monster.owner !== viewer ? 'um monstro baixado' : this.getCard(monster.slot.card.cardId).name;
    const st = this.findSpellTrapByUid(uid);
    if (st) return !st.slot.faceUp && st.owner !== viewer ? 'uma carta baixada' : this.getCard(st.slot.card.cardId).name;
    const inGy = [...this.state.players.player.graveyard, ...this.state.players.opponent.graveyard].find((c) => c.uid === uid);
    return inGy ? `${this.getCard(inGy.cardId).name}, no Cemitério` : null;
  }

  /**
   * Oferece uma resposta ao oponente de quem ativou. Uma só por ativação: a própria resposta não abre outra janela.
   * Devolve `true` se o efeito ficou esperando; ele resolve em `resolveHeld`.
   */
  private openChainWindow(activator: PlayerId, sourceId: number, targetUids: string[], held: HeldEffect): boolean {
    if (this.held || this.state.winner) return false;
    const responder = getOpponent(activator);
    const options = this.getChainOptions(responder);
    if (options.length === 0) return false;
    const def = this.getCard(sourceId);
    const targets = targetUids.flatMap((uid) => this.describeTarget(uid, responder) ?? []);
    const aimed = targetUids.some((uid) => (this.findMonsterByUid(uid) ?? this.findSpellTrapByUid(uid))?.owner === responder);
    this.held = held;
    this.setPrompt({
      kind: 'RESPONSE_WINDOW',
      player: responder,
      title: 'Responder à ativação?',
      description: `${this.state.players[activator].name} ativou ${def.name}.${targets.length > 0 ? ` Alvo: ${targets.join(' e ')}.` : ''} Sua resposta resolve antes.`,
      minSelect: 1,
      maxSelect: 1,
      options: [...options, { id: 'PASS', label: 'Não responder', detail: 'Deixa o efeito acontecer', isPass: true }],
      canCancel: false,
      context: {
        type: 'CHAIN_RESPONSE',
        responder,
        sourceId,
        targetUids,
        threat: aimed || HITS_OPPONENT.has(def.effectId ?? ''),
      },
    });
    return true;
  }

  /** Janela para um efeito cujo alvo acabou de ser escolhido. */
  private holdChoice(prompt: DuelPrompt, optionIds: string[]): boolean {
    const ctx = prompt.context;
    if (!TARGET_CHOICES.has(ctx.type) || prompt.sourceId === null || optionIds.length === 0) return false;
    if (ctx.type === 'DESTROY_MONSTER_TARGET' && (ctx.reason === 'newdoria' || ctx.reason.endsWith('_tie'))) return false;
    // Monstro virado por um ataque: o efeito acontece na Etapa de Dano, onde estas respostas não cabem
    if (this.state.phase === 'BATTLE' && this.isFlipEffect(this.getCard(prompt.sourceId))) return false;
    return this.openChainWindow(prompt.player, prompt.sourceId, optionIds, { kind: 'choice', prompt, optionIds });
  }

  private resolveHeld(): void {
    const held = this.held;
    if (!held) return;
    this.held = null;
    if (held.kind === 'choice') {
      this.activeSource = held.prompt.sourceId;
      this.runPrompt(held.prompt, held.optionIds);
    } else if (held.kind === 'normal') {
      this.activeSource = held.cardId;
      this.resolveNormalEffect(held.caster, this.getCard(held.cardId), held.uid, held.resumeBattle);
    } else if (held.kind === 'trap') {
      this.resolveResponseTrap(this.getCard(held.cardId), held.ctx);
    } else if (held.kind === 'burn') {
      this.burnOpponent(held.caster, held.amount, this.getCard(held.cardId).name);
    } else {
      const found = this.findSpellTrapByUid(held.uid);
      if (found) this.resolveFieldCard(held.caster, found.slot);
      else this.addLog('A carta saiu do campo antes de resolver e não teve efeito.', 'info');
    }
  }

  /** Parte das cartas que ficam em campo que só acontece quando elas resolvem. */
  private resolveFieldCard(caster: PlayerId, slot: SpellTrapSlot): void {
    if (this.getCard(slot.card.cardId).effectId !== 'swords_of_revealing_light') return;
    const opp = getOpponent(caster);
    for (const m of this.state.players[opp].monsters) {
      if (!m || m.position !== 'SET') continue;
      m.position = 'DEF';
      const mDef = this.getCard(m.card.cardId);
      this.addLog(`${mDef.name} foi revelado por Espadas da Luz Reveladora!`, 'spell');
      if (this.isFlipEffect(mDef)) {
        this.pendingTriggers.push({ type: 'FLIP', owner: opp, cardId: mDef.id, cardUid: m.card.uid });
      }
    }
    this.drainPendingTriggers();
  }

  private burnOpponent(caster: PlayerId, amount: number, source: string): void {
    const rival = this.state.players[getOpponent(caster)];
    rival.lp = Math.max(0, rival.lp - amount);
    this.addLog(`${source} causou ${amount} de dano em ${rival.name}! LP: ${rival.lp}`, 'damage');
    this.checkLpWinner();
  }

  private canActivateFreeTrap(player: PlayerId, def: CardDef): boolean {
    const opp = getOpponent(player);
    switch (def.effectId) {
      case 'draw_cards':
        return true;
      case 'burn_per_opp_monster':
        return this.countMonsters(opp) > 0;
      case 'call_of_the_haunted':
        return this.findEmptyMonsterSlot(player) !== -1 && this.hasMonsterInGy(player);
      case 'destroy_spell_trap':
        // Tornado de Pó: só cartas do oponente
        return this.countSpellsTraps(opp) > 0;
      case 'bounce_monster':
        return this.getAllMonsters().length > 0;
      case 'temp_atk_boost':
      case 'temp_def_boost':
      case 'halve_atk_until_end':
        return this.getAllMonsters().some((m) => m.slot.position !== 'SET');
      default:
        return false;
    }
  }

  private canActivateSpell(player: PlayerId, uid: string, fromHand: boolean): boolean {
    const ps = this.state.players[player];
    const inst = fromHand
      ? ps.hand.find((c) => c.uid === uid)
      : ps.spellsTraps.find((s) => s?.card.uid === uid)?.card;
    if (!inst) return false;
    const def = this.getCard(inst.cardId);
    if (!isSpellCard(def)) return false;

    if (fromHand && !isFieldSpell(def) && this.findEmptySTSlot(player) === -1) {
      return false;
    }

    const opp = getOpponent(player);
    switch (def.effectId) {
      case 'draw_cards':
      case 'burn_lp':
      case 'burn_both':
      case 'heal_lp':
      case 'field_stat_mod':
      case 'swords_of_revealing_light':
      case 'banner_of_courage':
      case 'skyscraper':
        return true;
      case 'fusion_summon':
        return this.getFusionTargets(player, uid).length > 0;
      case 'search_deck_archetype':
        return ps.deck.some((c) => this.isArchetypeMonster(c.cardId, String(def.effectParams?.archetype ?? '')));
      case 'draw_and_discard':
        return ps.deck.length >= Number(def.effectParams?.draw ?? 3);
      case 'card_destruction':
        return ps.hand.length > 1 || this.state.players[opp].hand.length > 0;
      case 'destroy_all_monsters':
        return this.getAllMonsters().length > 0;
      case 'destroy_opp_monsters':
        return this.countMonsters(opp) > 0;
      case 'destroy_lowest_atk_opp_monster':
      case 'destroy_highest_def_opp_monster':
        return this.state.players[opp].monsters.some((m) => m !== null && m.position !== 'SET');
      case 'nobleman_of_crossout':
        return this.getAllMonsters().some((m) => m.slot.position === 'SET');
      case 'change_of_heart':
        return this.findEmptyMonsterSlot(player) !== -1 && this.countMonsters(opp) > 0;
      case 'search_deck_race': {
        const race = String(def.effectParams?.race ?? '');
        const maxLv = Number(def.effectParams?.maxLevel ?? 4);
        return ps.deck.some((c) => {
          const d = this.getCard(c.cardId);
          return isMonsterCard(d) && d.race === race && (d.level ?? 99) <= maxLv;
        });
      }
      case 'reborn_any_gy_monster':
        return (
          this.findEmptyMonsterSlot(player) !== -1 &&
          (this.hasMonsterInGy(player) || this.hasMonsterInGy(opp))
        );
      case 'premature_burial': {
        const cost = Number(def.effectParams?.cost ?? 800);
        return ps.lp > cost && this.findEmptyMonsterSlot(player) !== -1 && this.hasMonsterInGy(player);
      }
      case 'destroy_spell_trap':
      case 'destroy_all_spell_traps':
        return this.getAllSpellsTraps(uid).length > 0;
      case 'equip_atk_boost':
      case 'equip_stat_boost':
      case 'equip_black_pendant':
      case 'equip_united_we_stand':
      case 'equip_mage_power':
      case 'equip_piercing':
      case 'temp_atk_boost':
      case 'temp_def_boost':
      case 'halve_atk_until_end':
      case 'book_of_moon':
        return this.getAllMonsters().some((m) => m.slot.position !== 'SET');
      case 'enemy_controller':
        return this.state.players[opp].monsters.some((m) => m !== null && m.position !== 'SET');
      case 'discard_destroy_monster': {
        const otherHandCount = fromHand ? ps.hand.length - 1 : ps.hand.length;
        return otherHandCount >= 1 && this.getAllMonsters().length > 0;
      }
      default:
        return false;
    }
  }

  private isArchetypeMonster(cardId: number, archetype: string): boolean {
    const def = this.getCard(cardId);
    return isMonsterCard(def) && def.archetype === archetype;
  }

  private hasSkyscraper(): boolean {
    return (['player', 'opponent'] as const).some((owner) => {
      const field = this.state.players[owner].fieldSpell;
      return !!field && field.faceUp && this.getCard(field.card.cardId).effectId === 'skyscraper';
    });
  }

  private getThunderTargets(giant: MonsterSlot): { owner: PlayerId; slotIndex: number; slot: MonsterSlot }[] {
    const limit = this.getEffectiveAtk(giant);
    return this.getAllMonsters().filter(
      (m) => m.slot.card.uid !== giant.card.uid && m.slot.position !== 'SET' && (this.getCard(m.slot.card.cardId).atk ?? 0) < limit,
    );
  }

  /** Homem-Alado das Chamas: queima o ATK do monstro que ele destruiu em batalha. */
  private applyFlameWingman(end: PendingBattleEnd): void {
    const pairs = [
      [end.attackerUid, end.defenderUid],
      [end.defenderUid, end.attackerUid],
    ];
    for (const [wingUid, foeUid] of pairs) {
      if (!wingUid || !foeUid || !end.destroyed.some((d) => d.uid === foeUid)) continue;
      const wing = this.findMonsterByUid(wingUid);
      if (!wing || this.getCard(wing.slot.card.cardId).effectId !== 'flame_wingman') continue;
      const rival = this.state.players[getOpponent(wing.owner)];
      const dead = [...this.state.players.player.graveyard, ...this.state.players.opponent.graveyard].find((c) => c.uid === foeUid);
      const amount = dead ? (this.getCard(dead.cardId).atk ?? 0) : 0;
      if (amount <= 0) continue;
      rival.lp = Math.max(0, rival.lp - amount);
      this.addLog(`${this.getCard(wing.slot.card.cardId).name} causou ${amount} de dano em ${rival.name}! LP: ${rival.lp}`, 'damage');
      this.checkLpWinner();
    }
  }

  // ---------- Fusão ----------

  /** Monstros que podem virar matéria: os da mão e os do próprio campo. */
  private getFusionPool(player: PlayerId): { card: CardInstance; slotIndex: number | null }[] {
    const ps = this.state.players[player];
    return [
      ...ps.monsters.flatMap((m, slotIndex) => (m ? [{ card: m.card, slotIndex }] : [])),
      ...ps.hand.filter((c) => isMonsterCard(this.getCard(c.cardId))).map((card) => ({ card, slotIndex: null })),
    ];
  }

  /** Fusões que dá para invocar agora. */
  private getFusionTargets(player: PlayerId, excludeUid = ''): CardInstance[] {
    const pool = this.getFusionPool(player).filter((p) => p.card.uid !== excludeUid);
    const full = this.countMonsters(player) === 5;
    return this.state.players[player].extraDeck.filter((fusion) => {
      const left = [...pool].sort((a, b) => Number(a.slotIndex === null) - Number(b.slotIndex === null));
      let fromField = false;
      for (const cardId of FUSIONS[fusion.cardId]?.materials ?? [-1]) {
        const at = left.findIndex((p) => p.card.cardId === cardId);
        if (at === -1) return false;
        fromField ||= left.splice(at, 1)[0].slotIndex !== null;
      }
      return !full || fromField;
    });
  }

  private openFusionPrompt(caster: PlayerId, source: string): void {
    // Uma entrada por monstro, mesmo com cópias no Deck Adicional
    const targets = this.getFusionTargets(caster);
    const options = targets.filter((c, i) => targets.findIndex((o) => o.cardId === c.cardId) === i).map((c) => {
      const def = this.getCard(c.cardId);
      const materials = FUSIONS[c.cardId].materials.map((id) => this.getCard(id).name).join(' + ');
      return { id: c.uid, label: def.name, detail: `ATK ${def.atk ?? 0} • ${materials}`, cardId: def.id, uid: c.uid, owner: caster };
    });
    if (options.length === 0) {
      this.addLog(`${source} não encontrou matérias para uma Fusão.`, 'spell');
      return;
    }
    this.setPrompt({
      kind: 'SELECT_EFFECT',
      player: caster,
      title: `${source}: escolha o monstro de Fusão`,
      description: 'Ele vem do seu Deck Adicional.',
      minSelect: 1,
      maxSelect: 1,
      options,
      canCancel: false,
      context: { type: 'FUSION_CHOOSE', caster },
    });
  }

  /** Só pergunta quais cartas usar quando há mais de um jeito. */
  private chooseFusionMaterials(caster: PlayerId, fusionUid: string): void {
    const fusion = this.state.players[caster].extraDeck.find((c) => c.uid === fusionUid);
    if (!fusion) return;
    const recipe = FUSIONS[fusion.cardId].materials;
    const usable = this.getFusionPool(caster).filter((p) => recipe.includes(p.card.cardId));
    if (usable.length === recipe.length) {
      this.openFusionPosition(caster, fusionUid, usable.map((p) => p.card.uid));
      return;
    }
    const def = this.getCard(fusion.cardId);
    this.setPrompt({
      kind: 'SELECT_TRIBUTES',
      player: caster,
      title: `${def.name}: escolha as ${recipe.length} matérias`,
      description: recipe.map((id) => this.getCard(id).name).join(' + '),
      minSelect: recipe.length,
      maxSelect: recipe.length,
      options: usable.map((p) => ({
        id: p.card.uid,
        label: `${this.getCard(p.card.cardId).name} (${p.slotIndex === null ? 'mão' : `campo M${p.slotIndex + 1}`})`,
        cardId: p.card.cardId,
        uid: p.card.uid,
        owner: caster,
      })),
      canCancel: false,
      context: { type: 'FUSION_MATERIALS', caster, fusionUid },
    });
  }

  private openFusionPosition(caster: PlayerId, fusionUid: string, materialUids: string[]): void {
    const fusion = this.state.players[caster].extraDeck.find((c) => c.uid === fusionUid)!;
    const def = this.getCard(fusion.cardId);
    this.setPrompt({
      kind: 'SELECT_SUMMON_POSITION',
      player: caster,
      title: `Invocar ${def.name} em qual posição?`,
      description: `ATK ${def.atk ?? 0} / DEF ${def.def ?? 0}.`,
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: 'ATK', label: 'Posição de Ataque', detail: `ATK ${def.atk ?? 0}`, position: 'ATK' },
        { id: 'DEF', label: 'Posição de Defesa', detail: `DEF ${def.def ?? 0}`, position: 'DEF' },
      ],
      canCancel: false,
      context: { type: 'FUSION_POSITION', caster, fusionUid, materialUids },
    });
  }

  private completeFusion(caster: PlayerId, fusionUid: string, materialUids: string[], position: 'ATK' | 'DEF'): void {
    const ps = this.state.players[caster];
    for (const uid of materialUids) {
      const onField = ps.monsters.findIndex((m) => m?.card.uid === uid);
      if (onField !== -1) {
        this.sendMonsterToGraveyard(caster, onField, 'Matéria de Fusão');
        continue;
      }
      const inHand = ps.hand.findIndex((c) => c.uid === uid);
      if (inHand === -1) continue;
      const [card] = ps.hand.splice(inHand, 1);
      this.state.players[card.owner].graveyard.push(card);
      this.addLog(`${this.getCard(card.cardId).name} foi enviado ao Cemitério (Matéria de Fusão).`, 'info');
    }
    const at = ps.extraDeck.findIndex((c) => c.uid === fusionUid);
    const slotIndex = this.findEmptyMonsterSlot(caster);
    if (at === -1 || slotIndex === -1) return;
    const [card] = ps.extraDeck.splice(at, 1);
    const slot = createEmptyMonsterSlot(card, position, this.state.turn);
    ps.monsters[slotIndex] = slot;
    const def = this.getCard(card.cardId);
    this.addLog(`${ps.name} fez Invocação-Fusão de ${def.name} (ATK ${this.getEffectiveAtk(slot)})!`, 'summon');
    this.maybeOpenSummonResponse(caster, slot, slotIndex, 'special');
  }

  private hasMonsterInGy(player: PlayerId): boolean {
    return this.state.players[player].graveyard.some((c) => isMonsterCard(this.getCard(c.cardId)) && !FUSIONS[c.cardId]?.fusionOnly);
  }

  private setSpellTrapFromHand(
    player: PlayerId,
    handUid: string,
    preferredSlot?: number,
  ): { ok: boolean; error?: string } {
    const ps = this.state.players[player];
    const handIdx = ps.hand.findIndex((c) => c.uid === handUid);
    if (handIdx === -1) return { ok: false, error: 'Carta não encontrada na mão.' };
    const def = this.getCard(ps.hand[handIdx].cardId);

    if (isFieldSpell(def)) {
      if (ps.fieldSpell) {
        this.sendSTToGraveyard(player, -1, 'substituída');
      }
      const [card] = ps.hand.splice(handIdx, 1);
      ps.fieldSpell = { card, faceUp: false, setTurn: this.state.turn };
      this.addLog(`${ps.name} baixou uma Magia de Campo.`, 'spell');
      return { ok: true };
    }

    const slotIndex = this.findEmptySTSlot(player, preferredSlot);
    if (slotIndex === -1) return { ok: false, error: 'Zonas de Magia/Armadilha cheias.' };
    const [card] = ps.hand.splice(handIdx, 1);
    ps.spellsTraps[slotIndex] = {
      card,
      faceUp: false,
      setTurn: this.state.turn,
    };
    this.addLog(`${ps.name} baixou uma carta na Zona M/A S${slotIndex + 1}.`, 'spell');
    return { ok: true };
  }

  private activateSpellFromHand(
    player: PlayerId,
    handUid: string,
    preferredSlot?: number,
  ): { ok: boolean; error?: string } {
    const ps = this.state.players[player];
    const handIdx = ps.hand.findIndex((c) => c.uid === handUid);
    if (handIdx === -1) return { ok: false, error: 'Carta não encontrada na mão.' };
    const def = this.getCard(ps.hand[handIdx].cardId);

    if (isFieldSpell(def)) {
      if (ps.fieldSpell) {
        this.sendSTToGraveyard(player, -1, 'substituída');
      }
      const [card] = ps.hand.splice(handIdx, 1);
      ps.fieldSpell = { card, faceUp: true, setTurn: this.state.turn };
      this.addLog(`${ps.name} ativou a Magia de Campo: ${def.name}!`, 'spell');
      this.openChainWindow(player, def.id, [], { kind: 'field', caster: player, uid: card.uid });
      return { ok: true };
    }

    const slotIndex = this.findEmptySTSlot(player, preferredSlot);
    if (slotIndex === -1) return { ok: false, error: 'Sem zona livre de Magia/Armadilha.' };
    const [card] = ps.hand.splice(handIdx, 1);
    ps.spellsTraps[slotIndex] = {
      card,
      faceUp: true,
      setTurn: this.state.turn,
    };
    this.resolveSpellOrTrapEffect(player, slotIndex, false, handIdx);
    return { ok: true };
  }

  private activateSetST(player: PlayerId, slotIndex: number): { ok: boolean; error?: string } {
    if (slotIndex === -1) {
      const field = this.state.players[player].fieldSpell;
      if (!field) return { ok: false, error: 'Zona vazia.' };
      field.faceUp = true;
      this.addLog(
        `${this.state.players[player].name} ativou a Magia de Campo: ${this.getCard(field.card.cardId).name}!`,
        'spell',
      );
      this.openChainWindow(player, field.card.cardId, [], { kind: 'field', caster: player, uid: field.card.uid });
      return { ok: true };
    }
    const st = this.state.players[player].spellsTraps[slotIndex];
    if (!st) return { ok: false, error: 'Zona vazia.' };
    st.faceUp = true;
    this.resolveSpellOrTrapEffect(player, slotIndex, false);
    return { ok: true };
  }

  private resolveSpellOrTrapEffect(caster: PlayerId, slotIndex: number, resumeBattle: boolean, handIndex?: number): void {
    const ps = this.state.players[caster];
    const slot = ps.spellsTraps[slotIndex];
    if (!slot) return;
    const def = this.getCard(slot.card.cardId);

    this.activeSource = def.id;
    this.addLog(`${ps.name} ativou ${def.name}!`, isTrapCard(def) ? 'trap' : 'spell');

    if (def.effectId === 'swords_of_revealing_light') {
      slot.turnsRemaining = 3;
      if (!this.openChainWindow(caster, def.id, [], { kind: 'field', caster, uid: slot.card.uid })) this.resolveFieldCard(caster, slot);
      return;
    }

    if (isContinuousSpell(def) || def.effectId === 'banner_of_courage') {
      this.openChainWindow(caster, def.id, [], { kind: 'field', caster, uid: slot.card.uid });
      return;
    }

    if (def.effectId === 'call_of_the_haunted') {
      const options = this.buildGyMonsterOptions(caster);
      this.setPrompt({
        kind: 'SELECT_GY_CARD',
        player: caster,
        title: `${def.name}: escolha 1 monstro do seu Cemitério`,
        description: 'Invoca em Posição de Ataque vinculado a esta Armadilha.',
        minSelect: 1,
        maxSelect: 1,
        options,
        canCancel: true,
        context: {
          type: 'REBORN_SELECT_GY',
          caster,
          mode: 'call_of_the_haunted',
          linkUid: slot.card.uid,
          resumeBattle,
        },
      });
      return;
    }

    if (def.effectId === 'premature_burial') {
      const cost = Number(def.effectParams?.cost ?? 800);
      ps.lp = Math.max(0, ps.lp - cost);
      this.addLog(`${ps.name} pagou ${cost} LP por ${def.name}. LP: ${ps.lp}`, 'damage');
      const options = this.buildGyMonsterOptions(caster);
      this.setPrompt({
        kind: 'SELECT_GY_CARD',
        player: caster,
        title: `${def.name}: escolha 1 monstro do seu Cemitério`,
        description: 'Invoca em Posição de Ataque vinculado a este Equipamento.',
        minSelect: 1,
        maxSelect: 1,
        options,
        canCancel: false,
        context: {
          type: 'REBORN_SELECT_GY',
          caster,
          mode: 'premature_burial',
          linkUid: slot.card.uid,
        },
      });
      return;
    }

    if (isEquipSpell(def)) {
      const options = this.buildFaceUpMonsterOptions(caster);
      this.setPrompt({
        kind: 'SELECT_MONSTER_TARGET',
        player: caster,
        title: `Equipar ${def.name} em qual monstro?${ps.monsters.some((m) => m?.position === 'SET') ? ' Os virados para baixo não contam' : ''}`,
        description: def.desc,
        minSelect: 1,
        maxSelect: 1,
        options,
        canCancel: true,
        context: {
          type: 'EQUIP_TARGET',
          spellSlotIndex: slotIndex,
          handIndex,
          spellUid: slot.card.uid,
          caster,
        },
      });
      return;
    }

    const spellUid = slot.card.uid;
    ps.spellsTraps[slotIndex] = null;
    ps.graveyard.push(slot.card);

    // Com alvo, a janela abre depois da escolha (ver holdChoice); sem alvo, abre já
    if (!CHOOSES_TARGET.has(def.effectId ?? '')) {
      const held: HeldEffect = { kind: 'normal', caster, cardId: def.id, uid: spellUid, resumeBattle };
      if (this.openChainWindow(caster, def.id, [], held)) return;
    }
    this.resolveNormalEffect(caster, def, spellUid, resumeBattle);
  }

  private resolveNormalEffect(caster: PlayerId, def: CardDef, spellUid: string, resumeBattle: boolean): void {
    const ps = this.state.players[caster];
    const opp = getOpponent(caster);
    switch (def.effectId) {
      case 'draw_cards': {
        const count = Number(def.effectParams?.count ?? 1);
        for (let i = 0; i < count; i++) {
          if (!this.drawCard(caster)) break;
        }
        break;
      }
      case 'draw_and_discard': {
        const drawN = Number(def.effectParams?.draw ?? 3);
        const discN = Number(def.effectParams?.discard ?? 2);
        for (let i = 0; i < drawN; i++) {
          if (!this.drawCard(caster)) return;
        }
        if (ps.hand.length === 0) break;
        const actualDiscard = Math.min(discN, ps.hand.length);
        this.setPrompt({
          kind: 'SELECT_HAND_DISCARD',
          player: caster,
          title: `${def.name}: descarte ${actualDiscard} carta(s)`,
          description: 'Escolha as cartas da sua mão para enviar ao Cemitério.',
          minSelect: actualDiscard,
          maxSelect: actualDiscard,
          options: ps.hand.map((c) => {
            const cDef = this.getCard(c.cardId);
            return {
              id: c.uid,
              label: cDef.name,
              detail: isMonsterCard(cDef) ? `ATK ${cDef.atk ?? 0} / DEF ${cDef.def ?? 0}` : cDef.race,
              cardId: cDef.id,
              uid: c.uid,
              owner: caster,
            };
          }),
          canCancel: false,
          context: { type: 'GRACEFUL_DISCARD', caster, count: actualDiscard },
        });
        break;
      }
      case 'card_destruction': {
        const pCount = ps.hand.length;
        const oCount = this.state.players[opp].hand.length;
        while (ps.hand.length > 0) {
          ps.graveyard.push(ps.hand.pop()!);
        }
        while (this.state.players[opp].hand.length > 0) {
          this.state.players[opp].graveyard.push(this.state.players[opp].hand.pop()!);
        }
        this.addLog(`${def.name}: ${ps.name} descartou ${pCount} e comprou ${pCount}; ${this.state.players[opp].name} descartou ${oCount} e comprou ${oCount}.`, 'spell');
        for (let i = 0; i < pCount; i++) {
          if (!this.drawCard(caster, true)) return;
        }
        for (let i = 0; i < oCount; i++) {
          if (!this.drawCard(opp, true)) return;
        }
        break;
      }
      case 'destroy_all_monsters': {
        for (const m of this.getAllMonsters()) {
          this.sendMonsterToGraveyard(m.owner, m.slotIndex, def.name);
        }
        this.drainPendingTriggers();
        break;
      }
      case 'destroy_opp_monsters': {
        for (let i = 0; i < 5; i++) {
          if (this.state.players[opp].monsters[i]) {
            this.sendMonsterToGraveyard(opp, i, def.name);
          }
        }
        this.drainPendingTriggers();
        break;
      }
      case 'destroy_lowest_atk_opp_monster': {
        const faceUp = this.getAllMonsters().filter((m) => m.owner === opp && m.slot.position !== 'SET');
        if (faceUp.length === 0) break;
        const minAtk = Math.min(...faceUp.map((m) => this.getEffectiveAtk(m.slot)));
        const lowest = faceUp.filter((m) => this.getEffectiveAtk(m.slot) === minAtk);
        if (lowest.length === 1) {
          this.sendMonsterToGraveyard(opp, lowest[0].slotIndex, def.name);
          this.drainPendingTriggers();
        } else {
          this.setPrompt({
            kind: 'SELECT_MONSTER_TARGET',
            player: caster,
            title: `${def.name}: escolha qual monstro empatado destruir`,
            description: `Monstros com o menor ATK (${minAtk}):`,
            minSelect: 1,
            maxSelect: 1,
            options: lowest.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster)),
            canCancel: false,
            context: { type: 'DESTROY_MONSTER_TARGET', reason: 'fissure_tie', caster },
          });
        }
        break;
      }
      case 'destroy_highest_def_opp_monster': {
        const faceUp = this.getAllMonsters().filter((m) => m.owner === opp && m.slot.position !== 'SET');
        if (faceUp.length === 0) break;
        const maxDef = Math.max(...faceUp.map((m) => this.getEffectiveDef(m.slot)));
        const highest = faceUp.filter((m) => this.getEffectiveDef(m.slot) === maxDef);
        if (highest.length === 1) {
          this.sendMonsterToGraveyard(opp, highest[0].slotIndex, def.name);
          this.drainPendingTriggers();
        } else {
          this.setPrompt({
            kind: 'SELECT_MONSTER_TARGET',
            player: caster,
            title: `${def.name}: escolha qual monstro empatado destruir`,
            description: `Monstros com a maior DEF (${maxDef}):`,
            minSelect: 1,
            maxSelect: 1,
            options: highest.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster)),
            canCancel: false,
            context: { type: 'DESTROY_MONSTER_TARGET', reason: 'smashing_tie', caster },
          });
        }
        break;
      }
      case 'nobleman_of_crossout': {
        const faceDown = this.getAllMonsters().filter((m) => m.slot.position === 'SET');
        if (faceDown.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: escolha 1 monstro baixado para banir`,
          description: 'O monstro será destruído e removido do jogo.',
          minSelect: 1,
          maxSelect: 1,
          options: faceDown.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster)),
          canCancel: false,
          context: { type: 'NOBLEMAN_TARGET', caster },
        });
        break;
      }
      case 'change_of_heart': {
        const oppMonsters = this.getAllMonsters().filter((m) => m.owner === opp);
        if (oppMonsters.length === 0 || this.findEmptyMonsterSlot(caster) === -1) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: tome controle de 1 monstro do oponente`,
          description: 'O controle volta para o dono no final deste turno.',
          minSelect: 1,
          maxSelect: 1,
          options: oppMonsters.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster)),
          canCancel: false,
          context: { type: 'CHANGE_OF_HEART_TARGET', caster },
        });
        break;
      }
      case 'search_deck_race': {
        const race = String(def.effectParams?.race ?? '');
        const maxLv = Number(def.effectParams?.maxLevel ?? 4);
        const matches = ps.deck.filter((c) => {
          const d = this.getCard(c.cardId);
          return isMonsterCard(d) && d.race === race && (d.level ?? 99) <= maxLv;
        });
        if (matches.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_DECK_CARD',
          player: caster,
          title: `${def.name}: escolha 1 Guerreiro (NV ≤ ${maxLv})`,
          description: 'A carta escolhida vai para a sua mão e o Deck será embaralhado.',
          minSelect: 1,
          maxSelect: 1,
          options: matches.map((c) => {
            const mDef = this.getCard(c.cardId);
            return {
              id: c.uid,
              label: mDef.name,
              detail: `NV ${mDef.level ?? 0} • ATK ${mDef.atk ?? 0} / DEF ${mDef.def ?? 0}`,
              cardId: mDef.id,
              uid: c.uid,
              owner: caster,
            };
          }),
          canCancel: false,
          context: { type: 'SEARCH_DECK_TO_HAND', caster, sourceLabel: def.name, lockCard: false },
        });
        break;
      }
      case 'fusion_summon': {
        this.openFusionPrompt(caster, def.name);
        break;
      }
      case 'search_deck_archetype': {
        const archetype = String(def.effectParams?.archetype ?? '');
        const matches = ps.deck.filter((c) => this.isArchetypeMonster(c.cardId, archetype));
        if (matches.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_DECK_CARD',
          player: caster,
          title: `${def.name}: escolha 1 monstro`,
          description: 'A carta escolhida vai para a sua mão e o Deck será embaralhado.',
          minSelect: 1,
          maxSelect: 1,
          options: matches.map((c) => {
            const mDef = this.getCard(c.cardId);
            return { id: c.uid, label: mDef.name, detail: `NV ${mDef.level ?? 0} • ATK ${mDef.atk ?? 0} / DEF ${mDef.def ?? 0}`, cardId: mDef.id, uid: c.uid, owner: caster };
          }),
          canCancel: false,
          context: { type: 'SEARCH_DECK_TO_HAND', caster, sourceLabel: def.name, lockCard: false },
        });
        break;
      }
      case 'reborn_any_gy_monster': {
        const options = this.buildGyMonsterOptions();
        this.setPrompt({
          kind: 'SELECT_GY_CARD',
          player: caster,
          title: `${def.name}: escolha um monstro do Cemitério`,
          description: 'Você pode escolher qualquer monstro no seu Cemitério ou no do oponente.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'REBORN_SELECT_GY', caster, mode: 'reborn' },
        });
        break;
      }
      case 'destroy_spell_trap': {
        this.openDestroySTPrompt(caster, spellUid, def.name, 1, resumeBattle, isTrapCard(def));
        break;
      }
      case 'destroy_all_spell_traps': {
        for (const st of this.getAllSpellsTraps(spellUid)) {
          this.sendSTToGraveyard(st.owner, st.slotIndex, def.name);
        }
        break;
      }
      case 'book_of_moon': {
        const options = this.buildFaceUpMonsterOptions(caster);
        if (options.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: coloque 1 monstro em Defesa (Baixada)`,
          description: 'Se virar o monstro atacante, o ataque é interrompido.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'BOOK_OF_MOON_TARGET', caster, resumeBattle },
        });
        break;
      }
      case 'enemy_controller': {
        if (this.countMonsters(caster) === 0) {
          this.openEnemyControllerTarget(caster, 'ENEMY_CONTROLLER_TARGET', resumeBattle);
          break;
        }
        this.setPrompt({
          kind: 'SELECT_EFFECT',
          player: caster,
          title: `${def.name}: escolha 1 efeito`,
          description: 'Só um dos dois é usado.',
          minSelect: 1,
          maxSelect: 1,
          options: [
            { id: 'POSITION', label: 'Mudar a posição', detail: 'Ataque ↔ Defesa de 1 monstro do oponente' },
            { id: 'CONTROL', label: 'Tomar o controle', detail: 'Oferece 1 monstro seu; dura até a Fase Final' },
          ],
          canCancel: false,
          context: { type: 'ENEMY_CONTROLLER_MODE', caster, resumeBattle },
        });
        break;
      }
      case 'temp_atk_boost': {
        const amount = Number(def.effectParams?.atk ?? 700);
        const options = this.buildFaceUpMonsterOptions(caster);
        if (options.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: +${amount} ATK até o fim do turno`,
          description: 'Escolha 1 monstro virado para cima.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'TEMP_ATK_TARGET', caster, amount, label: def.name, resumeBattle },
        });
        break;
      }
      case 'temp_def_boost': {
        const amount = Number(def.effectParams?.def ?? 500);
        const options = this.buildFaceUpMonsterOptions(caster);
        if (options.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: +${amount} DEF até o fim do turno`,
          description: 'Escolha 1 monstro virado para cima.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'TEMP_DEF_TARGET', caster, amount, label: def.name, resumeBattle },
        });
        break;
      }
      case 'halve_atk_until_end': {
        const options = this.buildFaceUpMonsterOptions(caster);
        if (options.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: metade do ATK original até o fim do turno`,
          description: 'Escolha 1 monstro virado para cima.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'HALVE_ATK_TARGET', caster, label: def.name, resumeBattle },
        });
        break;
      }
      case 'ring_of_destruction': {
        const options = this.getRingTargets(caster);
        if (options.length === 0) break;
        ps.usedThisTurn.push(def.id);
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: destrua 1 monstro do oponente`,
          description: 'Você sofre dano igual ao ATK original dele e, depois, o oponente sofre o mesmo.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'RING_OF_DESTRUCTION_TARGET', caster, resumeBattle },
        });
        break;
      }
      case 'bounce_monster': {
        const options = this.getAllMonsters().map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster));
        if (options.length === 0) break;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: caster,
          title: `${def.name}: devolva 1 monstro para a mão`,
          description: 'O monstro volta para a mão do dono original.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'BOUNCE_MONSTER_TARGET', caster, reason: 'compulsory', resumeBattle },
        });
        break;
      }
      case 'discard_destroy_monster': {
        const options = ps.hand.map((c) => {
          const cDef = this.getCard(c.cardId);
          return {
            id: c.uid,
            label: cDef.name,
            detail: isSpellCard(cDef) ? 'Magia' : isTrapCard(cDef) ? 'Armadilha' : `ATK ${cDef.atk ?? 0}`,
            cardId: cDef.id,
            uid: c.uid,
            owner: caster,
          };
        });
        this.setPrompt({
          kind: 'SELECT_HAND_DISCARD',
          player: caster,
          title: `${def.name}: descarte 1 carta da mão`,
          description: 'Depois você escolherá 1 monstro no campo para destruir.',
          minSelect: 1,
          maxSelect: 1,
          options,
          canCancel: false,
          context: { type: 'DISCARD_FOR_SPELL', spellUid, caster },
        });
        break;
      }
      case 'burn_lp': {
        const amount = Number(def.effectParams?.amount ?? 800);
        this.state.players[opp].lp = Math.max(0, this.state.players[opp].lp - amount);
        this.addLog(`${this.state.players[opp].name} sofreu ${amount} de dano de efeito (${def.name})! LP: ${this.state.players[opp].lp}`, 'damage');
        this.checkLpWinner();
        break;
      }
      case 'burn_both': {
        const oppDmg = Number(def.effectParams?.opp ?? 1000);
        const selfDmg = Number(def.effectParams?.self ?? 500);
        this.state.players[opp].lp = Math.max(0, this.state.players[opp].lp - oppDmg);
        ps.lp = Math.max(0, ps.lp - selfDmg);
        this.addLog(`${def.name}: ${this.state.players[opp].name} sofreu ${oppDmg} (LP ${this.state.players[opp].lp}) e ${ps.name} sofreu ${selfDmg} (LP ${ps.lp}).`, 'damage');
        this.checkLpWinner();
        break;
      }
      case 'burn_per_opp_monster': {
        const per = Number(def.effectParams?.amount ?? 500);
        const dmg = this.countMonsters(opp) * per;
        if (dmg > 0) {
          this.state.players[opp].lp = Math.max(0, this.state.players[opp].lp - dmg);
          this.addLog(`${def.name} causou ${dmg} de dano em ${this.state.players[opp].name}! LP: ${this.state.players[opp].lp}`, 'damage');
          this.checkLpWinner();
        }
        break;
      }
      case 'heal_lp': {
        const amount = Number(def.effectParams?.amount ?? 1000);
        ps.lp += amount;
        this.addLog(`${ps.name} recuperou ${amount} Pontos de Vida (${def.name})! LP: ${ps.lp}`, 'spell');
        break;
      }
      default:
        break;
    }
  }

  private makeMonsterOption(owner: PlayerId, slotIndex: number, viewer: PlayerId): PromptOption {
    const slot = this.state.players[owner].monsters[slotIndex]!;
    const mDef = this.getCard(slot.card.cardId);
    const isHidden = slot.position === 'SET' && owner !== viewer;
    return {
      id: slot.card.uid,
      label: isHidden
        ? `Monstro baixado (${this.state.players[owner].name} • M${slotIndex + 1})`
        : `${mDef.name} (${this.state.players[owner].name} • M${slotIndex + 1})`,
      detail: isHidden ? 'Defesa (Baixada)' : `ATK ${this.getEffectiveAtk(slot)} / DEF ${this.getEffectiveDef(slot)}`,
      cardId: isHidden ? undefined : mDef.id,
      uid: slot.card.uid,
      owner,
      zoneIndex: slotIndex,
    };
  }

  private openEnemyControllerTarget(
    caster: PlayerId,
    type: 'ENEMY_CONTROLLER_TARGET' | 'ENEMY_CONTROLLER_TAKE',
    resumeBattle: boolean,
  ): void {
    const options = this.buildFaceUpMonsterOptions(caster, getOpponent(caster));
    if (options.length === 0) return;
    const take = type === 'ENEMY_CONTROLLER_TAKE';
    this.setPrompt({
      kind: 'SELECT_MONSTER_TARGET',
      player: caster,
      title: `Controlador de Inimigos: ${take ? 'tome o controle' : 'mude a posição'} de 1 monstro do oponente`,
      description: take ? 'O controle volta na Fase Final.' : 'Troca Ataque ↔ Defesa.',
      minSelect: 1,
      maxSelect: 1,
      options,
      canCancel: false,
      context: { type, caster, resumeBattle },
    });
  }

  private buildFaceUpMonsterOptions(viewer: PlayerId, onlyOwner?: PlayerId): PromptOption[] {
    return this.getAllMonsters()
      .filter((m) => m.slot.position !== 'SET' && (!onlyOwner || m.owner === onlyOwner))
      .map((m) => this.makeMonsterOption(m.owner, m.slotIndex, viewer));
  }

  private openDestroySTPrompt(
    caster: PlayerId,
    excludeUid: string,
    titlePrefix: string,
    maxCount: number,
    resumeBattle: boolean,
    /** Tornado de Pó: só cartas do oponente e, depois, pode Baixar 1 da mão */
    dustTornado = false,
  ): void {
    const targets = this.getAllSpellsTraps(excludeUid).filter((st) => !dustTornado || st.owner !== caster);
    const options = targets.map((st) => {
      const stDef = this.getCard(st.slot.card.cardId);
      const isHidden = !st.slot.faceUp && st.owner !== caster;
      const zoneLabel = st.isFieldSpell ? 'Campo' : `S${st.slotIndex + 1}`;
      return {
        id: st.slot.card.uid,
        label: isHidden
          ? `Carta baixada (${this.state.players[st.owner].name} • ${zoneLabel})`
          : `${stDef.name} (${this.state.players[st.owner].name} • ${zoneLabel})`,
        detail: isHidden ? 'Magia/Armadilha baixada' : st.slot.faceUp ? 'Virada para cima' : 'Baixada (sua)',
        cardId: isHidden ? undefined : stDef.id,
        uid: st.slot.card.uid,
        owner: st.owner,
        zoneIndex: st.slotIndex,
        isFieldSpell: st.isFieldSpell,
      };
    });

    if (options.length === 0) {
      if (resumeBattle) this.resumePendingBattleIfAny();
      else this.drainPendingTriggers();
      return;
    }

    const actualMax = Math.min(maxCount, options.length);
    this.setPrompt({
      kind: 'SELECT_ST_TARGET',
      player: caster,
      title: `${titlePrefix}: destrua ${actualMax > 1 ? `até ${actualMax} Magias/Armadilhas` : '1 Magia/Armadilha'}`,
      description: dustTornado
        ? 'Só cartas do oponente. Depois você pode Baixar 1 Magia/Armadilha da mão.'
        : 'Inclui Zonas de Magia/Armadilha e Magias de Campo.',
      minSelect: actualMax > 1 ? 0 : 1,
      maxSelect: actualMax,
      options,
      canCancel: actualMax > 1,
      context: { type: 'DESTROY_ST_TARGET', caster, excludeUid, label: titlePrefix, maxCount: actualMax, resumeBattle, thenSet: dustTornado },
    });
  }

  /** Devolve `false` se não há o que ou onde Baixar. */
  private openSetFromHandPrompt(caster: PlayerId, label: string, resumeBattle: boolean): boolean {
    const hasZone = this.findEmptySTSlot(caster) !== -1;
    const cards = this.state.players[caster].hand.filter((c) => {
      const def = this.getCard(c.cardId);
      return !isMonsterCard(def) && (hasZone || isFieldSpell(def));
    });
    if (cards.length === 0) return false;
    this.setPrompt({
      kind: 'SELECT_EFFECT',
      player: caster,
      title: `${label}: Baixar 1 Magia/Armadilha da mão?`,
      description: 'Opcional.',
      minSelect: 1,
      maxSelect: 1,
      options: [
        ...cards.map((c): PromptOption => {
          const def = this.getCard(c.cardId);
          return { id: c.uid, label: def.name, detail: isSpellCard(def) ? 'Magia' : 'Armadilha', cardId: def.id, uid: c.uid, owner: caster };
        }),
        { id: 'PASS', label: 'Não Baixar', isPass: true },
      ],
      canCancel: false,
      context: { type: 'SET_FROM_HAND', caster, resumeBattle },
    });
    return true;
  }

  private returnEquipToDeck(owner: PlayerId, uid: string): void {
    const ps = this.state.players[owner];
    const idx = ps.graveyard.findIndex((c) => c.uid === uid);
    if (idx === -1) return;
    const [card] = ps.graveyard.splice(idx, 1);
    ps.deck.push(card);
    this.addLog(`${this.getCard(card.cardId).name} voltou para o topo do Deck de ${ps.name}.`, 'spell');
  }

  private discardRandom(target: PlayerId, source: string): void {
    const ps = this.state.players[target];
    if (ps.hand.length === 0) return;
    const [card] = ps.hand.splice(Math.floor(this.rng() * ps.hand.length), 1);
    ps.graveyard.push(card);
    this.addLog(`${source} descartou ${this.getCard(card.cardId).name} da mão de ${ps.name}!`, 'battle');
  }

  /** Efeitos de "quando este card causar dano de batalha ao oponente", atacando ou defendendo. */
  private applyDamageEffects(source: CardInstance, controller: PlayerId, wasDirectAttack: boolean): void {
    const def = this.getCard(source.cardId);
    if (this.isLocked(controller, def.id)) return;
    if (def.effectId === 'piercing_draw_1' || def.effectId === 'battle_damage_draw_1') {
      this.addLog(`${def.name} permitiu comprar 1 carta!`, 'spell');
      this.drawCard(controller);
    } else if (def.effectId === 'battle_damage_discard_1') {
      this.pendingTriggers.push({ type: 'ZALOOG_DAMAGE', owner: controller, cardId: def.id, cardUid: source.uid });
    } else if (def.effectId === 'spirit_reaper' && wasDirectAttack) {
      this.discardRandom(getOpponent(controller), def.name);
    }
  }

  private buildGyMonsterOptions(onlyOwner?: PlayerId): PromptOption[] {
    const out: PromptOption[] = [];
    const owners: PlayerId[] = onlyOwner ? [onlyOwner] : ['player', 'opponent'];
    for (const owner of owners) {
      for (const c of this.state.players[owner].graveyard) {
        const def = this.getCard(c.cardId);
        if (isMonsterCard(def) && !FUSIONS[def.id]?.fusionOnly) {
          out.push({
            id: c.uid,
            label: `${def.name} (Cemitério: ${this.state.players[owner].name})`,
            detail: `NV ${def.level ?? 0} • ATK ${def.atk ?? 0} / DEF ${def.def ?? 0}`,
            cardId: def.id,
            uid: c.uid,
            owner,
          });
        }
      }
    }
    return out;
  }

  private openDestroyMonsterPrompt(
    caster: PlayerId,
    reason: 'flip_bug' | 'tribute_doomed' | 'exiled_force' | 'zaborg' | 'newdoria',
    title: string,
  ): void {
    const options = this.getAllMonsters().map((m) => this.makeMonsterOption(m.owner, m.slotIndex, caster));
    if (options.length === 0) {
      this.drainPendingTriggers();
      return;
    }

    this.setPrompt({
      kind: 'SELECT_MONSTER_TARGET',
      player: caster,
      title,
      description: 'Escolha 1 monstro no campo para destruir.',
      minSelect: 1,
      maxSelect: 1,
      options,
      canCancel: false,
      context: { type: 'DESTROY_MONSTER_TARGET', reason, caster },
    });
  }

  private startDeclareAttack(attackerOwner: PlayerId, attackerSlot: number): { ok: boolean; error?: string } {
    const slot = this.state.players[attackerOwner].monsters[attackerSlot];
    if (!slot) return { ok: false, error: 'Atacante não encontrado.' };

    if (this.countMonsters(getOpponent(attackerOwner)) === 0) {
      this.proceedAttackDeclaration(attackerOwner, attackerSlot, null);
      return { ok: true };
    }

    this.openAttackTargetPrompt(attackerOwner, attackerSlot, false);
    return { ok: true };
  }

  private openAttackTargetPrompt(attackerOwner: PlayerId, attackerSlot: number, replay: boolean): void {
    const slot = this.state.players[attackerOwner].monsters[attackerSlot]!;
    const atkDef = this.getCard(slot.card.cardId);
    const opp = getOpponent(attackerOwner);
    const targets = this.getAttackTargets(attackerOwner);
    const protectedCount = this.countMonsters(opp) - targets.length;
    const options: PromptOption[] = targets.map((m) => this.makeMonsterOption(opp, m.slotIndex, attackerOwner));

    if (atkDef.effectId === 'direct_attacker') {
      options.unshift({
        id: 'DIRECT',
        label: `ATAQUE DIRETO em ${this.state.players[opp].name}!`,
        detail: `${atkDef.name} pode atacar diretamente (${this.getEffectiveAtk(slot)} dano)`,
        isDirectAttack: true,
      });
    }

    this.setPrompt({
      kind: 'SELECT_ATTACK_TARGET',
      player: attackerOwner,
      title: replay
        ? `O campo mudou! Novo alvo para ${atkDef.name}`
        : `Escolha o alvo de ataque de ${atkDef.name}${protectedCount > 0 ? ' (o Capitão Saqueador protege os outros Guerreiros)' : ''}`,
      description: `ATK efetivo: ${this.getEffectiveAtk(slot)}.${replay ? ' Cancele para desistir do ataque.' : ''}`,
      minSelect: 1,
      maxSelect: 1,
      options,
      canCancel: true,
      context: {
        type: 'ATTACK_TARGET',
        attackerUid: slot.card.uid,
        attackerSlot,
        replay,
      },
    });
  }

  private proceedAttackDeclaration(
    attackerOwner: PlayerId,
    attackerSlot: number,
    defenderSlot: number | null,
  ): void {
    const attacker = this.state.players[attackerOwner].monsters[attackerSlot];
    if (!attacker) return;
    attacker.hasAttacked = true;
    // O Kuriboh vale só para a batalha em que foi descartado
    for (const id of ['player', 'opponent'] as const) this.state.players[id].kuribohActive = false;

    const opp = getOpponent(attackerOwner);
    const defender = defenderSlot !== null ? this.state.players[opp].monsters[defenderSlot] : null;
    const atkDef = this.getCard(attacker.card.cardId);

    if (defender) {
      const defLabel = defender.position === 'SET' ? 'monstro baixado' : this.getCard(defender.card.cardId).name;
      this.addLog(`${this.state.players[attackerOwner].name} declarou ataque: ${atkDef.name} → ${defLabel}!`, 'battle');
    } else {
      this.addLog(`${this.state.players[attackerOwner].name} declarou ATAQUE DIRETO com ${atkDef.name}!`, 'battle');
    }

    const battle: PendingBattle = {
      attackerOwner,
      attackerUid: attacker.card.uid,
      attackerSlot,
      defenderOwner: defender ? opp : null,
      defenderUid: defender ? defender.card.uid : null,
      defenderSlot,
      opponentUidsAtDeclaration: this.getMonsterUids(opp),
    };

    const responseOptions = this.getAttackResponseOptions(opp);
    if (responseOptions.length > 0) {
      this.pendingBattle = battle;
      responseOptions.push({
        id: 'PASS',
        label: 'Não responder (Passar)',
        detail: 'Deixa o ataque continuar',
        isPass: true,
      });
      this.setPrompt({
        kind: 'RESPONSE_WINDOW',
        player: opp,
        title: `Responder ao ataque de ${atkDef.name}?`,
        description: defender
          ? `Alvo: ${defender.position === 'SET' ? 'monstro baixado' : this.getCard(defender.card.cardId).name}.`
          : 'Este é um ataque direto aos seus Pontos de Vida!',
        minSelect: 1,
        maxSelect: 1,
        options: responseOptions,
        canCancel: false,
        context: {
          type: 'ATTACK_RESPONSE',
          responder: opp,
          attackerUid: battle.attackerUid,
          attackerOwner: battle.attackerOwner,
          attackerSlot: battle.attackerSlot,
          defenderUid: battle.defenderUid,
          defenderOwner: battle.defenderOwner,
          defenderSlot: battle.defenderSlot,
        },
      });
      return;
    }

    this.resolveBattle(battle);
  }

  private getAttackResponseOptions(responder: PlayerId): PromptOption[] {
    const rs = this.state.players[responder];
    const trapsNegated = this.isTrapNegated();
    const options: PromptOption[] = [];

    for (let i = 0; i < 5; i++) {
      const st = rs.spellsTraps[i];
      if (!st || st.faceUp || st.setTurn >= this.state.turn) continue;
      const stDef = this.getCard(st.card.cardId);

      if (isTrapCard(stDef) && trapsNegated) continue;

      const isAttackTrap =
        stDef.effectId === 'mirror_force' ||
        stDef.effectId === 'magic_cylinder' ||
        stDef.effectId === 'sakuretsu_armor' ||
        stDef.effectId === 'waboku' ||
        stDef.effectId === 'negate_attack' ||
        (stDef.effectId === 'ring_of_destruction' && this.getRingTargets(responder).length > 0) ||
        stDef.effectId === 'bounce_monster';

      if (isAttackTrap) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: stDef.desc.slice(0, 68),
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (
        stDef.effectId === 'call_of_the_haunted' &&
        this.findEmptyMonsterSlot(responder) !== -1 &&
        this.hasMonsterInGy(responder)
      ) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Revive 1 monstro do seu Cemitério',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (
        (stDef.effectId === 'book_of_moon' ||
          stDef.effectId === 'temp_atk_boost' ||
          stDef.effectId === 'temp_def_boost' ||
          stDef.effectId === 'halve_atk_until_end') &&
        this.getAllMonsters().some((m) => m.slot.position !== 'SET')
      ) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: stDef.desc.slice(0, 68),
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (
        stDef.effectId === 'enemy_controller' &&
        this.state.players[getOpponent(responder)].monsters.some((m) => m !== null && m.position !== 'SET')
      ) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Muda a posição de 1 monstro ou, com um Tributo, toma o controle',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      } else if (stDef.effectId === 'destroy_spell_trap' &&
        (isTrapCard(stDef) ? this.countSpellsTraps(getOpponent(responder)) : this.getAllSpellsTraps(st.card.uid).length) > 0
      ) {
        options.push({
          id: st.card.uid,
          label: `Ativar ${stDef.name} (S${i + 1})`,
          detail: 'Destrói 1 Magia/Armadilha no campo',
          cardId: stDef.id,
          uid: st.card.uid,
          owner: responder,
          zoneIndex: i,
          source: 'field_st',
        });
      }
    }

    for (const c of rs.hand) {
      const cDef = this.getCard(c.cardId);
      if (cDef.effectId === 'hand_negate_battle_damage' && !this.isLocked(responder, cDef.id)) {
        options.push({
          id: c.uid,
          label: `Descartar ${cDef.name} da mão`,
          detail: 'Reduz o dano desta batalha a 0',
          cardId: cDef.id,
          uid: c.uid,
          owner: responder,
          source: 'hand',
        });
      }
    }

    return options;
  }

  private resumePendingBattleIfAny(): void {
    if (!this.pendingBattle || this.held) return;
    if (this.state.pendingPrompt || this.state.winner) return;
    const battle = this.pendingBattle;
    this.pendingBattle = null;

    const attacker = this.findMonsterByUid(battle.attackerUid);
    const opp = getOpponent(battle.attackerOwner);
    const before = battle.opponentUidsAtDeclaration;
    const now = this.getMonsterUids(opp);
    const fieldChanged = before.length !== now.length || now.some((uid) => !before.includes(uid));
    const canStillAttack =
      attacker !== null && attacker.owner === battle.attackerOwner && attacker.slot.position === 'ATK';

    if (fieldChanged && canStillAttack) {
      this.addLog('O campo do defensor mudou: o ataque é refeito (replay)!', 'battle');
      const canChoose =
        this.getAttackTargets(battle.attackerOwner).length > 0 ||
        this.getCard(attacker.slot.card.cardId).effectId === 'direct_attacker';
      if (now.length > 0 && !canChoose) {
        this.addLog('Não sobrou alvo que possa ser atacado: o ataque termina.', 'battle');
        this.drainPendingTriggers();
        return;
      }
      if (now.length > 0) {
        this.openAttackTargetPrompt(battle.attackerOwner, attacker.slotIndex, true);
        return;
      }
      this.resolveBattle({ ...battle, defenderOwner: null, defenderUid: null, defenderSlot: null });
      return;
    }
    this.resolveBattle(battle);
  }

  private getMonsterUids(owner: PlayerId): string[] {
    return this.state.players[owner].monsters.flatMap((m) => (m ? [m.card.uid] : []));
  }

  private resolveBattle(battle: PendingBattle): void {
    const atkFound = this.findMonsterByUid(battle.attackerUid);
    if (!atkFound || atkFound.owner !== battle.attackerOwner || atkFound.slot.position !== 'ATK') {
      this.drainPendingTriggers();
      return;
    }

    const atkSlot = atkFound.slot;
    const atkDef = this.getCard(atkSlot.card.cardId);
    let atkVal = this.getEffectiveAtk(atkSlot);
    const opp = getOpponent(battle.attackerOwner);
    let damageDealtToDefender = 0;
    let wasDirectAttack = false;
    let marshmallonHit = false;
    let damageDealtToAttacker = 0;
    let defenderCard: CardInstance | null = null;
    const end: PendingBattleEnd = {
      attackerUid: battle.attackerUid,
      defenderUid: battle.defenderUid,
      destroyed: [],
      ladies: [],
      bounceAttacker: false,
    };

    if (!battle.defenderUid || battle.defenderOwner === null) {
      if (atkDef.effectId !== 'direct_attacker' && this.state.players[opp].monsters.some((m) => m !== null)) {
        this.addLog(`O ataque direto de ${atkDef.name} não encontrou campo aberto.`, 'battle');
        this.drainPendingTriggers();
        return;
      }
      wasDirectAttack = true;
      damageDealtToDefender = this.applyBattleDamage(opp, atkVal);
      if (damageDealtToDefender > 0) {
        this.addLog(`${atkDef.name} causou ${damageDealtToDefender} de dano direto em ${this.state.players[opp].name}! LP: ${this.state.players[opp].lp}`, 'damage');
      } else {
        this.addLog(`O dano direto de ${atkDef.name} foi reduzido a 0!`, 'battle');
      }
    } else {
      const defFound = this.findMonsterByUid(battle.defenderUid);
      if (!defFound) {
        this.addLog('O alvo de ataque saiu do campo antes da batalha resolver.', 'battle');
        this.drainPendingTriggers();
        return;
      }

      const defSlot = defFound.slot;
      const defDef = this.getCard(defSlot.card.cardId);
      const wasSet = defSlot.position === 'SET';
      defenderCard = defSlot.card;

      if (wasSet) {
        defSlot.position = 'DEF';
        this.addLog(`${defDef.name} foi virado para cima em Posição de Defesa!`, 'battle');
        if (this.isFlipEffect(defDef)) {
          this.pendingTriggers.push({
            type: 'FLIP',
            owner: defFound.owner,
            cardId: defDef.id,
            cardUid: defSlot.card.uid,
          });
        }
        marshmallonHit = defDef.effectId === 'marshmallon';
      }

      const boosted = this.getAttackingAtk(atkSlot, defSlot);
      if (boosted !== atkVal) {
        atkVal = boosted;
        this.addLog(`Arranha-Céu: ${atkDef.name} ataca com ${atkVal} de ATK!`, 'battle');
      }

      const waboku = this.state.players[defFound.owner].wabokuActive;
      const defIndestructible = defDef.effectId === 'marshmallon' || defDef.effectId === 'spirit_reaper';
      const atkIndestructible = atkDef.effectId === 'marshmallon' || atkDef.effectId === 'spirit_reaper';

      if (defSlot.position === 'ATK') {
        const defVal = this.getEffectiveAtk(defSlot);
        if (atkVal > defVal) {
          damageDealtToDefender = this.applyBattleDamage(defFound.owner, atkVal - defVal);
          if (!waboku && !defIndestructible) {
            end.destroyed.push({ uid: defSlot.card.uid, reason: `batalha contra ${atkDef.name}` });
          } else {
            this.addLog(`${defDef.name} não foi destruído em batalha!`, 'battle');
          }
          this.addLog(
            `${atkDef.name} (${atkVal}) venceu ${defDef.name} (${defVal})! Dano em ${this.state.players[defFound.owner].name}: ${damageDealtToDefender} (LP: ${this.state.players[defFound.owner].lp}).`,
            'damage',
          );
        } else if (atkVal < defVal) {
          const dmg = this.applyBattleDamage(atkFound.owner, defVal - atkVal);
          damageDealtToAttacker = dmg;
          if (!atkIndestructible) {
            end.destroyed.push({ uid: atkSlot.card.uid, reason: `batalha contra ${defDef.name}` });
          }
          this.addLog(
            `${defDef.name} (${defVal}) destruiu o atacante ${atkDef.name} (${atkVal})! Dano em ${this.state.players[atkFound.owner].name}: ${dmg} (LP: ${this.state.players[atkFound.owner].lp}).`,
            'damage',
          );
        } else {
          if (!atkIndestructible) {
            end.destroyed.push({ uid: atkSlot.card.uid, reason: 'empate de batalha' });
          }
          if (!waboku && !defIndestructible) {
            end.destroyed.push({ uid: defSlot.card.uid, reason: 'empate de batalha' });
          }
          this.addLog(`Empate! ${atkDef.name} e ${defDef.name} (${atkVal}) se enfrentaram.`, 'battle');
        }
      } else {
        const defVal = this.getEffectiveDef(defSlot);
        if (atkVal > defVal) {
          const hasPierce =
            this.hasPiercing(atkSlot) ||
            (this.ownerHasBeastsPiercing(atkFound.owner) &&
              (atkDef.race === 'Beast' || atkDef.race === 'Beast-Warrior' || atkDef.race === 'Winged Beast'));

          if (hasPierce) {
            damageDealtToDefender = this.applyBattleDamage(defFound.owner, atkVal - defVal);
          }

          if (!waboku && !defIndestructible) {
            end.destroyed.push({ uid: defSlot.card.uid, reason: `batalha contra ${atkDef.name}` });
            this.addLog(
              `${atkDef.name} (${atkVal}) destruiu ${defDef.name} em Defesa (${defVal})${damageDealtToDefender > 0 ? ` • Dano perfurante: ${damageDealtToDefender}` : ''}!`,
              damageDealtToDefender > 0 ? 'damage' : 'battle',
            );
          } else {
            this.addLog(
              `${defDef.name} (${defVal}) resistiu ao ataque de ${atkDef.name} (${atkVal})${damageDealtToDefender > 0 ? ` • Dano perfurante: ${damageDealtToDefender}` : ''}!`,
              damageDealtToDefender > 0 ? 'damage' : 'battle',
            );
          }
        } else if (atkVal < defVal) {
          const dmg = this.applyBattleDamage(atkFound.owner, defVal - atkVal);
          damageDealtToAttacker = dmg;
          this.addLog(
            `${defDef.name} (DEF ${defVal}) bloqueou ${atkDef.name} (ATK ${atkVal})! Dano em ${this.state.players[atkFound.owner].name}: ${dmg} (LP: ${this.state.players[atkFound.owner].lp}).`,
            'damage',
          );
        } else {
          this.addLog(`${defDef.name} (DEF ${defVal}) segurou o ataque de ${atkDef.name} (ATK ${atkVal}) sem destruição.`, 'battle');
        }
      }

      end.bounceAttacker = defDef.effectId === 'wall_of_illusion';

      if (atkDef.effectId === 'dd_warrior_lady') {
        end.ladies.push({ selfUid: atkSlot.card.uid, oppUid: defSlot.card.uid });
      }
      if (defDef.effectId === 'dd_warrior_lady') {
        end.ladies.push({ selfUid: defSlot.card.uid, oppUid: atkSlot.card.uid });
      }
    }

    // O dano de batalha vem primeiro: quem já venceu nele não sofre os efeitos seguintes
    this.checkLpWinner();
    if (marshmallonHit && !this.state.winner) {
      const attackerState = this.state.players[battle.attackerOwner];
      attackerState.lp = Math.max(0, attackerState.lp - 1000);
      this.addLog(`Marshmallon causou 1000 de dano em ${attackerState.name}! LP: ${attackerState.lp}`, 'damage');
      this.checkLpWinner();
    }

    if (damageDealtToDefender > 0 && !this.state.winner) {
      this.applyDamageEffects(atkSlot.card, battle.attackerOwner, wasDirectAttack);
    } else if (damageDealtToAttacker > 0 && defenderCard && !this.state.winner) {
      this.applyDamageEffects(defenderCard, opp, false);
    }

    if (this.state.winner) return;
    this.pendingBattleEnd = end;
    this.continueBattleEnd();
  }

  /** Oferece o efeito da D.D. Lady Guerreira e só então conclui as destruições da batalha. */
  private continueBattleEnd(): void {
    const end = this.pendingBattleEnd;
    if (!end) return;

    while (end.ladies.length > 0) {
      const { selfUid, oppUid } = end.ladies.shift()!;
      const lady = this.findMonsterByUid(selfUid);
      if (!lady || !this.findMonsterByUid(oppUid) || this.isLocked(lady.owner, lady.slot.card.cardId)) continue;
      const def = this.getCard(lady.slot.card.cardId);
      this.setPrompt({
        kind: 'RESPONSE_WINDOW',
        player: lady.owner,
        title: `${def.name}: banir ambos os monstros?`,
        description: 'Efeito opcional após cálculo de dano.',
        minSelect: 1,
        maxSelect: 1,
        options: [
          { id: 'YES', label: 'Sim, banir ambos os monstros', detail: 'Remove os dois do jogo' },
          { id: 'PASS', label: 'Não (Passar)', detail: 'Segue o resultado normal da batalha', isPass: true },
        ],
        canCancel: false,
        context: { type: 'DD_WARRIOR_LADY_CONFIRM', caster: lady.owner, selfUid, oppUid },
      });
      return;
    }

    this.pendingBattleEnd = null;
    for (const d of end.destroyed) {
      const found = this.findMonsterByUid(d.uid);
      if (found) this.sendMonsterToGraveyard(found.owner, found.slotIndex, d.reason, 'battle');
    }
    this.applyFlameWingman(end);
    if (this.state.winner) return;

    const atkAfter = this.findMonsterByUid(end.attackerUid);
    if (atkAfter) {
      const atkDef = this.getCard(atkAfter.slot.card.cardId);
      if (atkDef.effectId === 'spear_dragon' && atkAfter.slot.position === 'ATK') {
        atkAfter.slot.position = 'DEF';
        this.addLog(`${atkDef.name} mudou para Posição de Defesa após atacar.`, 'info');
      }
      if (end.bounceAttacker) {
        this.bounceMonster(atkAfter.owner, atkAfter.slotIndex, 'Barreira Ilusória');
      }
    }

    this.checkLpWinner();
    this.drainPendingTriggers();
  }

  private applyBattleDamage(target: PlayerId, rawDamage: number): number {
    const ps = this.state.players[target];
    if (rawDamage <= 0) return 0;
    if (ps.wabokuActive) return 0;
    if (ps.kuribohActive) {
      ps.kuribohActive = false;
      this.addLog(`Kuriboh protegeu ${ps.name}: dano desta batalha reduzido a 0!`, 'trap');
      return 0;
    }
    ps.lp = Math.max(0, ps.lp - rawDamage);
    return rawDamage;
  }

  private drainPendingTriggers(): void {
    // Primeiro o efeito que esperava a resposta; os desencadeados por ela vêm depois
    if (this.held && !this.state.pendingPrompt && !this.state.winner) this.resolveHeld();
    if (this.lateSummon && !this.held && !this.state.pendingPrompt && !this.state.winner) {
      const { uid, kind } = this.lateSummon;
      this.lateSummon = null;
      const found = this.findMonsterByUid(uid);
      if (found && found.slot.position !== 'SET') this.maybeOpenSummonResponse(found.owner, found.slot, found.slotIndex, kind);
    }
    while (this.pendingTriggers.length > 0 && !this.state.pendingPrompt && !this.state.winner) {
      const trig = this.pendingTriggers.shift()!;
      const def = this.getCard(trig.cardId);
      this.activeSource = def.id;
      const owner = this.state.players[trig.owner];
      if (this.isLocked(trig.owner, trig.cardId)) {
        this.addLog(`${def.name} foi buscado neste turno e não pode usar seu efeito.`, 'info');
        continue;
      }

      if (trig.type === 'FLIP') {
        if (def.effectId === 'flip_destroy_monster') {
          this.addLog(`Efeito de Virar ativado: ${def.name}!`, 'spell');
          this.openDestroyMonsterPrompt(trig.owner, 'flip_bug', `${def.name}: escolha 1 monstro para destruir`);
        } else if (def.effectId === 'flip_recover_spell') {
          const gySpells = this.state.players[trig.owner].graveyard.filter((c) => isSpellCard(this.getCard(c.cardId)));
          if (gySpells.length === 0) {
            this.addLog(`${def.name} ativou, mas não há Magias no Cemitério.`, 'info');
            continue;
          }
          this.addLog(`Efeito de Virar ativado: ${def.name}!`, 'spell');
          this.setPrompt({
            kind: 'SELECT_GY_CARD',
            player: trig.owner,
            title: `${def.name}: recupere 1 Magia do Cemitério`,
            description: 'A Magia escolhida voltará para a sua mão.',
            minSelect: 1,
            maxSelect: 1,
            options: gySpells.map((c) => {
              const sDef = this.getCard(c.cardId);
              return {
                id: c.uid,
                label: sDef.name,
                detail: sDef.desc.slice(0, 68),
                cardId: sDef.id,
                uid: c.uid,
                owner: trig.owner,
              };
            }),
            canCancel: false,
            context: { type: 'RECOVER_SPELL_GY', caster: trig.owner },
          });
        } else if (def.effectId === 'flip_bounce_up_to_2') {
          const allM = this.getAllMonsters();
          if (allM.length === 0) continue;
          const maxC = Math.min(2, allM.length);
          this.addLog(`Efeito de Virar ativado: ${def.name}!`, 'spell');
          this.setPrompt({
            kind: 'SELECT_MONSTER_TARGET',
            player: trig.owner,
            title: `${def.name}: devolva até ${maxC} monstro(s) para a mão`,
            description: 'Selecione de 0 a 2 monstros no campo.',
            minSelect: 0,
            maxSelect: maxC,
            options: allM.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, trig.owner)),
            canCancel: true,
            context: { type: 'BOUNCE_MONSTER_TARGET', caster: trig.owner, reason: 'penguin_soldier', resumeBattle: false },
          });
        }
      } else if (trig.type === 'GY_SEARCH_ATK1500' || trig.type === 'GY_SEARCH_DEF1500') {
        const isAtk = trig.type === 'GY_SEARCH_ATK1500';
        const deckMatches = this.state.players[trig.owner].deck.filter((c) => {
          const cDef = this.getCard(c.cardId);
          return isMonsterCard(cDef) && (isAtk ? (cDef.atk ?? 9999) <= 1500 : (cDef.def ?? 9999) <= 1500);
        });
        if (deckMatches.length === 0 || owner.usedThisTurn.includes(def.id)) continue;
        owner.usedThisTurn.push(def.id);
        this.addLog(`Efeito de ${def.name} ativado no Cemitério!`, 'spell');
        this.setPrompt({
          kind: 'SELECT_DECK_CARD',
          player: trig.owner,
          title: `${def.name}: busque 1 monstro com ${isAtk ? 'ATK' : 'DEF'} ≤ 1500`,
          description: 'O monstro escolhido vai para a sua mão, mas não pode usar efeitos neste turno.',
          minSelect: 1,
          maxSelect: 1,
          options: deckMatches.map((c) => {
            const mDef = this.getCard(c.cardId);
            return {
              id: c.uid,
              label: mDef.name,
              detail: `NV ${mDef.level ?? 0} • ATK ${mDef.atk ?? 0} / DEF ${mDef.def ?? 0}`,
              cardId: mDef.id,
              uid: c.uid,
              owner: trig.owner,
            };
          }),
          canCancel: false,
          context: { type: 'SEARCH_DECK_TO_HAND', caster: trig.owner, sourceLabel: def.name, lockCard: true },
        });
      } else if (trig.type === 'GY_BATTLE_DESTROY') {
        this.openDestroyMonsterPrompt(trig.owner, 'newdoria', `${def.name}: escolha 1 monstro para destruir`);
      } else if (trig.type === 'GY_BATTLE_RECRUIT') {
        if (this.findEmptyMonsterSlot(trig.owner) === -1) continue;
        const attr = trig.attr ?? '';
        const maxAtk = trig.maxAtk ?? 1500;
        const matches = this.state.players[trig.owner].deck.filter((c) => {
          const mDef = this.getCard(c.cardId);
          return isMonsterCard(mDef) && mDef.attribute === attr && (mDef.atk ?? 9999) <= maxAtk;
        });
        if (matches.length === 0) continue;
        this.addLog(`Efeito de ${def.name}: recrute do Deck!`, 'summon');
        this.setPrompt({
          kind: 'SELECT_DECK_CARD',
          player: trig.owner,
          title: `${def.name}: invoque 1 monstro (${attr}, ATK ≤ ${maxAtk})`,
          description: 'O monstro será Invocado Especialmente em Posição de Ataque.',
          minSelect: 1,
          maxSelect: 1,
          options: matches.map((c) => {
            const mDef = this.getCard(c.cardId);
            return {
              id: c.uid,
              label: mDef.name,
              detail: `ATK ${mDef.atk ?? 0} / DEF ${mDef.def ?? 0}`,
              cardId: mDef.id,
              uid: c.uid,
              owner: trig.owner,
            };
          }),
          canCancel: true,
          context: { type: 'RECRUIT_FROM_DECK', caster: trig.owner, sourceLabel: def.name },
        });
      } else if (trig.type === 'ON_SUMMON_CAPTAIN') {
        if (this.findEmptyMonsterSlot(trig.owner) === -1) continue;
        const lv4 = this.state.players[trig.owner].hand.filter((c) => {
          const d = this.getCard(c.cardId);
          return isMonsterCard(d) && (d.level ?? 99) <= 4;
        });
        if (lv4.length === 0) continue;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: trig.owner,
          title: `${def.name}: Invocar Especialmente 1 monstro NV ≤ 4 da mão?`,
          description: 'Opcional.',
          minSelect: 1,
          maxSelect: 1,
          options: lv4.map((c) => {
            const mDef = this.getCard(c.cardId);
            return {
              id: c.uid,
              label: mDef.name,
              detail: `NV ${mDef.level ?? 0} • ATK ${mDef.atk ?? 0} / DEF ${mDef.def ?? 0}`,
              cardId: mDef.id,
              uid: c.uid,
              owner: trig.owner,
            };
          }),
          canCancel: true,
          context: { type: 'MARAUDING_SPECIAL_HAND', caster: trig.owner },
        });
      } else if (trig.type === 'ON_TRIBUTE_ZABORG') {
        this.openDestroyMonsterPrompt(trig.owner, 'zaborg', `${def.name}: escolha 1 monstro para destruir`);
      } else if (trig.type === 'ZALOOG_DAMAGE') {
        const rival = this.state.players[getOpponent(trig.owner)];
        const options: PromptOption[] = [];
        if (rival.hand.length > 0) options.push({ id: 'DISCARD', label: 'Descartar da mão', detail: '1 carta aleatória da mão do oponente' });
        if (rival.deck.length >= 2) options.push({ id: 'MILL', label: 'Enviar do Deck', detail: '2 cartas do topo do Deck dele ao Cemitério' });
        if (options.length === 0) continue;
        this.setPrompt({
          kind: 'SELECT_EFFECT',
          player: trig.owner,
          title: `${def.name}: escolha 1 efeito`,
          description: 'Opcional.',
          minSelect: 1,
          maxSelect: 1,
          options: [...options, { id: 'PASS', label: 'Não usar', isPass: true }],
          canCancel: false,
          context: { type: 'ZALOOG_CHOICE', caster: trig.owner },
        });
      } else if (trig.type === 'EQUIP_LEFT') {
        this.resolveEquipLeft(trig, def);
      } else if (trig.type === 'ON_TRIBUTE_MOBIUS') {
        this.openDestroySTPrompt(trig.owner, '', def.name, 2, false);
      }
    }
    // Uma invocação no meio do ataque pode ter aberto uma janela: a batalha continua quando tudo resolver
    this.resumePendingBattleIfAny();
  }

  /** Chifre do Unicórnio volta sozinho; Nuzzler Maléfica custa LP; Machado do Desespero, um Tributo. */
  private resolveEquipLeft(trig: PendingTrigger, def: CardDef): void {
    const ps = this.state.players[trig.owner];
    if (!ps.graveyard.some((c) => c.uid === trig.cardUid)) return;
    const mode = def.effectParams?.returnToDeck;
    if (mode === 'free') {
      this.returnEquipToDeck(trig.owner, trig.cardUid);
      return;
    }
    const byLp = mode === 'lp';
    if (byLp ? ps.lp <= NUZZLER_COST : this.countMonsters(trig.owner) === 0) return;
    const payments: PromptOption[] = byLp
      ? [{ id: 'PAY', label: `Pagar ${NUZZLER_COST} LP`, detail: `Seus LP: ${ps.lp}` }]
      : this.getAllMonsters().filter((m) => m.owner === trig.owner).map((m) => this.makeMonsterOption(m.owner, m.slotIndex, trig.owner));
    this.setPrompt({
      kind: 'SELECT_EFFECT',
      player: trig.owner,
      title: `${def.name}: devolver ao topo do Deck?`,
      description: byLp ? 'Opcional.' : 'Opcional: escolha o monstro que será oferecido como Tributo.',
      minSelect: 1,
      maxSelect: 1,
      options: [...payments, { id: 'PASS', label: 'Deixar no Cemitério', isPass: true }],
      canCancel: false,
      context: { type: 'EQUIP_RETURN', caster: trig.owner, equipUid: trig.cardUid, cost: byLp ? 'lp' : 'tribute' },
    });
  }

  private handlePromptCancel(): { ok: boolean; error?: string } {
    const prompt = this.state.pendingPrompt;
    if (!prompt) return { ok: false, error: 'Nenhum prompt pendente.' };
    if (!prompt.canCancel) return { ok: false, error: 'Este prompt não pode ser cancelado.' };

    const ctx = prompt.context;
    this.state.pendingPrompt = null;
    if (ctx.type === 'SUMMON_RESPONSE') {
      this.addLog(`${this.state.players[prompt.player].name} não respondeu à invocação.`, 'info');
    } else if (ctx.type === 'ATTACK_RESPONSE') {
      this.addLog(`${this.state.players[prompt.player].name} não respondeu ao ataque.`, 'info');
      this.resumePendingBattleIfAny();
    } else if (ctx.type === 'DESTROY_ST_TARGET' && ctx.resumeBattle) {
      this.resumePendingBattleIfAny();
    } else if (ctx.type === 'REBORN_SELECT_GY' && ctx.mode === 'call_of_the_haunted') {
      const stList = this.state.players[ctx.caster].spellsTraps;
      const trapSlot = stList.find((st) => st !== null && st.card.uid === ctx.linkUid);
      if (trapSlot) {
        trapSlot.faceUp = false;
      }
      this.addLog(`${this.state.players[ctx.caster].name} cancelou Chamado dos Assombrados (voltou para virada para baixo).`, 'info');
      if (ctx.resumeBattle) {
        this.resumePendingBattleIfAny();
      }
    } else if (ctx.type === 'EQUIP_TARGET') {
      // Ainda sem alvo, a carta não foi usada: volta para onde estava
      const ps = this.state.players[ctx.caster];
      const st = ps.spellsTraps[ctx.spellSlotIndex];
      if (st && st.card.uid === ctx.spellUid) {
        if (ctx.handIndex === undefined) {
          st.faceUp = false;
        } else {
          ps.spellsTraps[ctx.spellSlotIndex] = null;
          ps.hand.splice(ctx.handIndex, 0, st.card);
        }
      }
      this.addLog(`${ps.name} desistiu do Equipamento, e a carta voltou para ${ctx.handIndex === undefined ? 'a posição baixada' : 'a mão'}.`, 'info');
    } else {
      this.addLog(`Ação cancelada por ${this.state.players[prompt.player].name}.`, 'info');
    }
    this.drainPendingTriggers();
    return { ok: true };
  }

  private handlePromptSubmit(optionIds: string[]): { ok: boolean; error?: string } {
    const prompt = this.state.pendingPrompt;
    if (!prompt) return { ok: false, error: 'Nenhum prompt pendente.' };

    const unique = Array.from(new Set(optionIds));
    if (unique.length < prompt.minSelect || unique.length > prompt.maxSelect) {
      return {
        ok: false,
        error: `Selecione entre ${prompt.minSelect} e ${prompt.maxSelect} opção(ões).`,
      };
    }

    const validIds = new Set(prompt.options.map((o) => o.id));
    for (const id of unique) {
      if (!validIds.has(id)) {
        return { ok: false, error: `Opção inválida no prompt: ${id}` };
      }
    }

    this.state.pendingPrompt = null;
    if (this.holdChoice(prompt, unique)) return { ok: true };
    return this.runPrompt(prompt, unique);
  }

  /** Executa uma escolha já validada. */
  private runPrompt(prompt: DuelPrompt, unique: string[]): { ok: boolean; error?: string } {
    const ctx = prompt.context;
    switch (ctx.type) {
      case 'CHAIN_RESPONSE': {
        const rs = this.state.players[ctx.responder];
        if (unique[0] === 'PASS') {
          this.addLog(`${rs.name} não respondeu.`, 'info');
        } else {
          this.addLog(`${rs.name} respondeu a ${this.getCard(ctx.sourceId).name}!`, 'info');
          const st = this.findSpellTrapByUid(unique[0]);
          if (!st) {
            this.activateSpellFromHand(ctx.responder, unique[0]);
          } else if (this.getCard(st.slot.card.cardId).effectId === 'waboku') {
            this.sendSTToGraveyard(st.owner, st.slotIndex, 'ativada');
            rs.wabokuActive = true;
            this.addLog(`${rs.name} ativou Waboku!`, 'trap');
          } else {
            st.slot.faceUp = true;
            this.resolveSpellOrTrapEffect(st.owner, st.slotIndex, false);
          }
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'FUSION_CHOOSE': {
        this.chooseFusionMaterials(ctx.caster, unique[0]);
        return { ok: true };
      }
      case 'FUSION_MATERIALS': {
        const fusion = this.state.players[ctx.caster].extraDeck.find((c) => c.uid === ctx.fusionUid);
        const pool = this.getFusionPool(ctx.caster);
        const chosen = unique.map((uid) => pool.find((p) => p.card.uid === uid)!);
        const needsZone = this.countMonsters(ctx.caster) === 5 && !chosen.some((p) => p?.slotIndex !== null);
        if (!fusion || chosen.some((p) => !p) || !matchesRecipe(fusion.cardId, chosen.map((p) => p.card.cardId)) || needsZone) {
          this.state.pendingPrompt = prompt;
          return { ok: false, error: needsZone ? 'Sem zona livre: use uma matéria que está no campo.' : 'Essas cartas não formam a Fusão.' };
        }
        this.openFusionPosition(ctx.caster, ctx.fusionUid, unique);
        return { ok: true };
      }
      case 'FUSION_POSITION': {
        this.completeFusion(ctx.caster, ctx.fusionUid, ctx.materialUids, unique[0] === 'DEF' ? 'DEF' : 'ATK');
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'THUNDER_DISCARD': {
        const ps = this.state.players[ctx.caster];
        const idx = ps.hand.findIndex((c) => c.uid === unique[0]);
        const self = this.findMonsterByUid(ctx.selfUid);
        if (idx === -1) return { ok: true };
        const [card] = ps.hand.splice(idx, 1);
        this.state.players[card.owner].graveyard.push(card);
        this.addLog(`${ps.name} descartou ${this.getCard(card.cardId).name}.`, 'spell');
        if (!self) return { ok: true };
        const targets = this.getThunderTargets(self.slot);
        if (targets.length === 0) return { ok: true };
        const name = this.getCard(self.slot.card.cardId).name;
        this.setPrompt({
          kind: 'SELECT_MONSTER_TARGET',
          player: ctx.caster,
          title: `${name}: escolha 1 monstro para destruir`,
          description: 'Monstros virados para cima com ATK original menor que o do Gigante.',
          minSelect: 1,
          maxSelect: 1,
          options: targets.map((t) => this.makeMonsterOption(t.owner, t.slotIndex, ctx.caster)),
          canCancel: false,
          context: { type: 'DESTROY_MONSTER_TARGET', reason: 'thunder_giant', caster: ctx.caster },
        });
        return { ok: true };
      }
      case 'NORMAL_SUMMON_TRIBUTE': {
        this.completeNormalSummon(prompt.player, ctx.handUid, ctx.position, unique, ctx.slotIndex);
        return { ok: true };
      }
      case 'CANNON_SOLDIER_TRIBUTE': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.owner === ctx.caster) {
          this.sendMonsterToGraveyard(target.owner, target.slotIndex, 'Soldado Canhão', 'tribute');
          const burn = { kind: 'burn', caster: ctx.caster, cardId: CANNON_ID, amount: ctx.amount } as const;
          if (!this.state.winner && !this.openChainWindow(ctx.caster, CANNON_ID, [], burn)) {
            this.burnOpponent(ctx.caster, ctx.amount, 'Soldado Canhão');
          }
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'EQUIP_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        const st = this.state.players[ctx.caster].spellsTraps[ctx.spellSlotIndex];
        if (st && st.card.uid === ctx.spellUid && (!target || target.slot.position === 'SET')) {
          this.sendSTToGraveyard(ctx.caster, ctx.spellSlotIndex, 'ficou sem alvo');
        } else if (target && st && st.card.uid === ctx.spellUid) {
          st.equippedToUid = target.slot.card.uid;
          target.slot.equippedUids.push(st.card.uid);
          const eqDef = this.getCard(st.card.cardId);
          const mDef = this.getCard(target.slot.card.cardId);
          this.addLog(`${eqDef.name} equipado em ${mDef.name} (ATK efetivo: ${this.getEffectiveAtk(target.slot)}).`, 'spell');
          this.destroyTargetedReaper(target.slot.card.uid);
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'DISCARD_FOR_SPELL': {
        const ps = this.state.players[ctx.caster];
        const idx = ps.hand.findIndex((c) => c.uid === unique[0]);
        if (idx !== -1) {
          const [discarded] = ps.hand.splice(idx, 1);
          ps.graveyard.push(discarded);
          this.addLog(`${ps.name} descartou ${this.getCard(discarded.cardId).name}.`, 'spell');
        }
        const spellDef = this.getCard(79759861);
        this.openDestroyMonsterPrompt(ctx.caster, 'tribute_doomed', `${spellDef.name}: escolha 1 monstro para destruir`);
        return { ok: true };
      }
      case 'HAND_LIMIT_DISCARD':
      case 'GRACEFUL_DISCARD': {
        const ps = this.state.players[prompt.player];
        for (const uid of unique) {
          const idx = ps.hand.findIndex((c) => c.uid === uid);
          if (idx !== -1) {
            const [discarded] = ps.hand.splice(idx, 1);
            ps.graveyard.push(discarded);
            this.addLog(`${ps.name} descartou ${this.getCard(discarded.cardId).name}.`, 'spell');
          }
        }
        if (ctx.type === 'HAND_LIMIT_DISCARD') this.endTurn();
        return { ok: true };
      }
      case 'DESTROY_MONSTER_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target) {
          const reasonMap: Record<typeof ctx.reason, string> = {
            flip_bug: 'Inseto Devorador de Homens',
            tribute_doomed: 'Tributo aos Condenados',
            fissure_tie: 'Fissura',
            smashing_tie: 'Esmagando o Chão',
            exiled_force: 'Força Exilada',
            zaborg: 'Zaborg o Trovão Monarca',
            newdoria: 'Newdoria',
            thunder_giant: 'Gigante do Trovão',
          };
          this.sendMonsterToGraveyard(target.owner, target.slotIndex, reasonMap[ctx.reason]);
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'RING_OF_DESTRUCTION_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          const dmg = this.getCard(target.slot.card.cardId).atk ?? 0;
          this.sendMonsterToGraveyard(target.owner, target.slotIndex, 'Anel da Destruição');
          // Um de cada vez: quem ativou sofre primeiro e pode perder antes de o oponente sofrer
          for (const id of [ctx.caster, getOpponent(ctx.caster)]) {
            if (this.state.winner) break;
            const hurt = this.state.players[id];
            hurt.lp = Math.max(0, hurt.lp - dmg);
            this.addLog(`Anel da Destruição causou ${dmg} de dano em ${hurt.name}! LP: ${hurt.lp}`, 'damage');
            this.checkLpWinner();
          }
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'BOUNCE_MONSTER_TARGET': {
        for (const uid of unique) {
          const target = this.findMonsterByUid(uid);
          if (target) {
            const label = ctx.reason === 'penguin_soldier' ? 'Soldado Pinguim' : 'Aparelho de Evacuação Obrigatória';
            this.bounceMonster(target.owner, target.slotIndex, label);
          }
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'BOOK_OF_MOON_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          const mDef = this.getCard(target.slot.card.cardId);
          this.addLog(`Livro da Lua colocou ${mDef.name} em Defesa (Baixada).`, 'spell');
          this.turnFaceDown(target.slot);
          this.stopAttackOf(target.slot.card.uid);
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'ENEMY_CONTROLLER_MODE': {
        if (unique[0] === 'POSITION') {
          this.openEnemyControllerTarget(ctx.caster, 'ENEMY_CONTROLLER_TARGET', ctx.resumeBattle);
          return { ok: true };
        }
        const own = this.getAllMonsters().filter((m) => m.owner === ctx.caster);
        this.setPrompt({
          kind: 'SELECT_TRIBUTES',
          player: ctx.caster,
          title: 'Controlador de Inimigos: ofereça 1 monstro como Tributo',
          description: 'Depois você escolhe o monstro que vai controlar até a Fase Final.',
          minSelect: 1,
          maxSelect: 1,
          options: own.map((m) => this.makeMonsterOption(m.owner, m.slotIndex, ctx.caster)),
          canCancel: false,
          context: { ...ctx, type: 'ENEMY_CONTROLLER_TRIBUTE' },
        });
        return { ok: true };
      }
      case 'ENEMY_CONTROLLER_TRIBUTE': {
        const tribute = this.findMonsterByUid(unique[0]);
        if (tribute) this.sendMonsterToGraveyard(tribute.owner, tribute.slotIndex, 'tributo', 'tribute');
        // Um equipamento do tributo pode ter encerrado o duelo
        if (!this.state.winner) this.openEnemyControllerTarget(ctx.caster, 'ENEMY_CONTROLLER_TAKE', ctx.resumeBattle);
        return { ok: true };
      }
      case 'ENEMY_CONTROLLER_TAKE': {
        if (this.findMonsterByUid(unique[0])?.slot.position !== 'SET') this.takeControl(ctx.caster, unique[0]);
        this.stopAttackOf(unique[0]);
        this.destroyTargetedReaper(unique[0]);
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'ENEMY_CONTROLLER_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          target.slot.position = target.slot.position === 'ATK' ? 'DEF' : 'ATK';
          const mDef = this.getCard(target.slot.card.cardId);
          this.addLog(`Controlador de Inimigos mudou ${mDef.name} para ${target.slot.position === 'ATK' ? 'Ataque' : 'Defesa'}.`, 'spell');
          if (target.slot.position !== 'ATK') this.stopAttackOf(target.slot.card.uid);
          this.destroyTargetedReaper(target.slot.card.uid);
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'TEMP_ATK_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          target.slot.tempAtkMod += ctx.amount;
          this.addLog(`${ctx.label}: ${this.getCard(target.slot.card.cardId).name} ganhou +${ctx.amount} ATK (ATK ${this.getEffectiveAtk(target.slot)}).`, 'spell');
          this.destroyTargetedReaper(target.slot.card.uid);
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'TEMP_DEF_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          target.slot.tempDefMod += ctx.amount;
          this.addLog(`${ctx.label}: ${this.getCard(target.slot.card.cardId).name} ganhou +${ctx.amount} DEF (DEF ${this.getEffectiveDef(target.slot)}).`, 'spell');
          this.destroyTargetedReaper(target.slot.card.uid);
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'HALVE_ATK_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target && target.slot.position !== 'SET') {
          target.slot.halveOriginalAtkUntilEnd = true;
          this.addLog(`${ctx.label}: ATK original de ${this.getCard(target.slot.card.cardId).name} caiu pela metade (ATK ${this.getEffectiveAtk(target.slot)}).`, 'spell');
          this.destroyTargetedReaper(target.slot.card.uid);
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'CHANGE_OF_HEART_TARGET': {
        this.takeControl(ctx.caster, unique[0]);
        this.destroyTargetedReaper(unique[0]);
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'NOBLEMAN_TARGET': {
        const target = this.findMonsterByUid(unique[0]);
        if (target?.slot.position === 'SET') {
          const def = this.getCard(target.slot.card.cardId);
          this.banishMonster(target.owner, target.slotIndex, 'O Nobre de Crossout');
          if (def.type.startsWith('Flip')) this.banishCopiesFromDecks(def);
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'DESTROY_ST_TARGET': {
        for (const uid of unique) {
          const target = this.findSpellTrapByUid(uid);
          if (target) {
            this.sendSTToGraveyard(target.owner, target.slotIndex, ctx.label);
          }
        }
        if (ctx.thenSet && !this.state.winner && this.openSetFromHandPrompt(ctx.caster, ctx.label, ctx.resumeBattle)) {
          return { ok: true };
        }
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'SET_FROM_HAND': {
        if (unique[0] !== 'PASS') this.setSpellTrapFromHand(ctx.caster, unique[0]);
        if (ctx.resumeBattle) this.resumePendingBattleIfAny();
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'ZALOOG_CHOICE': {
        const rival = this.state.players[getOpponent(ctx.caster)];
        if (unique[0] === 'DISCARD') {
          this.discardRandom(rival.id, 'Dom Zaloog');
        } else if (unique[0] === 'MILL') {
          const sent = rival.deck.splice(-2).reverse();
          rival.graveyard.push(...sent);
          this.addLog(`Dom Zaloog enviou do topo do Deck de ${rival.name} para o Cemitério: ${sent.map((c) => this.getCard(c.cardId).name).join(' e ')}.`, 'battle');
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'EQUIP_RETURN': {
        if (unique[0] !== 'PASS') {
          const ps = this.state.players[ctx.caster];
          if (ctx.cost === 'lp') {
            ps.lp -= NUZZLER_COST;
            this.addLog(`${ps.name} pagou ${NUZZLER_COST} LP. LP: ${ps.lp}`, 'damage');
          } else {
            const tribute = this.findMonsterByUid(unique[0]);
            if (tribute) this.sendMonsterToGraveyard(tribute.owner, tribute.slotIndex, 'tributo', 'tribute');
          }
          this.returnEquipToDeck(ctx.caster, ctx.equipUid);
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'REBORN_SELECT_GY': {
        const opt = prompt.options.find((o) => o.id === unique[0])!;
        const targetOwner = opt.owner!;
        const targetUid = opt.uid!;
        if (ctx.mode === 'premature_burial' || ctx.mode === 'call_of_the_haunted') {
          this.completeSpecialSummonFromGy(ctx.caster, targetOwner, targetUid, 'ATK', ctx.linkUid);
          if (ctx.resumeBattle) this.resumePendingBattleIfAny();
          return { ok: true };
        }
        const card = this.state.players[targetOwner].graveyard.find((c) => c.uid === targetUid);
        if (!card) return { ok: true };
        const def = this.getCard(card.cardId);
        this.setPrompt({
          kind: 'SELECT_SUMMON_POSITION',
          player: ctx.caster,
          title: `Invocar ${def.name} em qual posição?`,
          description: `ATK ${def.atk ?? 0} / DEF ${def.def ?? 0}.`,
          minSelect: 1,
          maxSelect: 1,
          options: [
            { id: 'ATK', label: 'Posição de Ataque', detail: `ATK ${def.atk ?? 0}`, position: 'ATK' },
            { id: 'DEF', label: 'Posição de Defesa', detail: `DEF ${def.def ?? 0}`, position: 'DEF' },
          ],
          canCancel: false,
          context: {
            type: 'REBORN_SELECT_POSITION',
            caster: ctx.caster,
            targetUid,
            targetOwner,
            mode: ctx.mode,
          },
        });
        return { ok: true };
      }
      case 'REBORN_SELECT_POSITION': {
        const position = unique[0] === 'DEF' ? 'DEF' : 'ATK';
        this.completeSpecialSummonFromGy(ctx.caster, ctx.targetOwner, ctx.targetUid, position);
        return { ok: true };
      }
      case 'RECOVER_SPELL_GY': {
        const gy = this.state.players[ctx.caster].graveyard;
        const idx = gy.findIndex((c) => c.uid === unique[0]);
        if (idx !== -1) {
          const [card] = gy.splice(idx, 1);
          this.state.players[ctx.caster].hand.push(card);
          this.addLog(`${this.state.players[ctx.caster].name} recuperou ${this.getCard(card.cardId).name} para a mão.`, 'spell');
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'SEARCH_DECK_TO_HAND': {
        const deck = this.state.players[ctx.caster].deck;
        const idx = deck.findIndex((c) => c.uid === unique[0]);
        if (idx !== -1) {
          const [card] = deck.splice(idx, 1);
          this.state.players[ctx.caster].hand.push(card);
          this.shuffle(deck);
          if (ctx.lockCard) this.state.players[ctx.caster].lockedThisTurn.push(card.cardId);
          const def = this.getCard(card.cardId);
          const label = ctx.caster === 'player' ? def.name : '1 monstro do Deck';
          this.addLog(`${this.state.players[ctx.caster].name} buscou ${label} (${ctx.sourceLabel}) e embaralhou o Deck.`, 'spell');
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'RECRUIT_FROM_DECK': {
        const deck = this.state.players[ctx.caster].deck;
        const idx = deck.findIndex((c) => c.uid === unique[0]);
        const slotIndex = this.findEmptyMonsterSlot(ctx.caster);
        if (idx !== -1 && slotIndex !== -1) {
          const [card] = deck.splice(idx, 1);
          this.shuffle(deck);
          const slot = createEmptyMonsterSlot(card, 'ATK', this.state.turn);
          this.state.players[ctx.caster].monsters[slotIndex] = slot;
          const def = this.getCard(card.cardId);
          this.addLog(`${this.state.players[ctx.caster].name} recrutou ${def.name} do Deck (${ctx.sourceLabel})!`, 'summon');
          this.maybeOpenSummonResponse(ctx.caster, slot, slotIndex, 'special');
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'MARAUDING_SPECIAL_HAND': {
        const ps = this.state.players[ctx.caster];
        const idx = ps.hand.findIndex((c) => c.uid === unique[0]);
        const slotIndex = this.findEmptyMonsterSlot(ctx.caster);
        if (idx !== -1 && slotIndex !== -1) {
          const [card] = ps.hand.splice(idx, 1);
          const slot = createEmptyMonsterSlot(card, 'ATK', this.state.turn);
          ps.monsters[slotIndex] = slot;
          this.addLog(`${ps.name} Invocou Especialmente ${this.getCard(card.cardId).name} (Capitão Saqueador)!`, 'summon');
          this.maybeOpenSummonResponse(ctx.caster, slot, slotIndex, 'special');
        }
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'DD_WARRIOR_LADY_CONFIRM': {
        if (unique[0] === 'YES') {
          const s = this.findMonsterByUid(ctx.selfUid);
          if (s) this.banishMonster(s.owner, s.slotIndex, 'D.D. Lady Guerreira');
          const o = this.findMonsterByUid(ctx.oppUid);
          if (o) this.banishMonster(o.owner, o.slotIndex, 'D.D. Lady Guerreira');
        }
        this.continueBattleEnd();
        return { ok: true };
      }
      case 'ATTACK_TARGET': {
        const opt = prompt.options.find((o) => o.id === unique[0])!;
        if (ctx.replay) {
          // Replay não é uma nova declaração: não abre outra janela de resposta
          const opp = getOpponent(prompt.player);
          this.resolveBattle({
            attackerOwner: prompt.player,
            attackerUid: ctx.attackerUid,
            attackerSlot: ctx.attackerSlot,
            defenderOwner: opt.isDirectAttack ? null : opp,
            defenderUid: opt.isDirectAttack ? null : (opt.uid ?? null),
            defenderSlot: opt.isDirectAttack ? null : (opt.zoneIndex ?? null),
            opponentUidsAtDeclaration: this.getMonsterUids(opp),
          });
        } else if (opt.isDirectAttack) {
          this.proceedAttackDeclaration(prompt.player, ctx.attackerSlot, null);
        } else {
          this.proceedAttackDeclaration(prompt.player, ctx.attackerSlot, opt.zoneIndex ?? null);
        }
        return { ok: true };
      }
      case 'SUMMON_RESPONSE': {
        if (unique[0] === 'PASS') {
          this.addLog(`${this.state.players[ctx.responder].name} deixou a invocação acontecer.`, 'info');
          const summoned = this.findMonsterByUid(ctx.summonedUid);
          if (summoned && ctx.responder !== ctx.summonedOwner) {
            this.maybeOpenSummonResponse(ctx.summonedOwner, summoned.slot, summoned.slotIndex, ctx.summonKind, ctx.summonedOwner);
          }
          this.drainPendingTriggers();
          return { ok: true };
        }
        this.activateResponse(unique[0], ctx);
        this.drainPendingTriggers();
        return { ok: true };
      }
      case 'ATTACK_RESPONSE': {
        if (unique[0] === 'PASS') {
          this.addLog(`${this.state.players[ctx.responder].name} não respondeu ao ataque.`, 'info');
          this.resumePendingBattleIfAny();
          return { ok: true };
        }

        const opt = prompt.options.find((o) => o.id === unique[0])!;
        if (opt.source === 'hand') {
          const rs = this.state.players[ctx.responder];
          const hIdx = rs.hand.findIndex((c) => c.uid === unique[0]);
          if (hIdx !== -1) {
            const [card] = rs.hand.splice(hIdx, 1);
            rs.graveyard.push(card);
            rs.kuribohActive = true;
            this.addLog(`${rs.name} descartou ${this.getCard(card.cardId).name} para zerar o próximo dano de batalha!`, 'trap');
          }
          this.resumePendingBattleIfAny();
          return { ok: true };
        }

        this.activateResponse(unique[0], ctx);
        this.drainPendingTriggers();
        return { ok: true };
      }
    }
  }

  /** Carta baixada usada contra um ataque ou uma invocação. */
  private activateResponse(uid: string, ctx: ResponseContext): void {
    const found = this.findSpellTrapByUid(uid);
    if (!found) return;
    const def = this.getCard(found.slot.card.cardId);
    if (!RESPONSE_TRAPS.has(def.effectId ?? '')) {
      found.slot.faceUp = true;
      this.resolveSpellOrTrapEffect(found.owner, found.slotIndex, ctx.type === 'ATTACK_RESPONSE');
      return;
    }
    this.sendSTToGraveyard(found.owner, found.slotIndex, 'ativada');
    this.addLog(`${this.state.players[ctx.responder].name} ativou ${def.name}!`, 'trap');
    const aimed = TARGETING_TRAPS.has(def.effectId ?? '') ? [ctx.type === 'ATTACK_RESPONSE' ? ctx.attackerUid : ctx.summonedUid] : [];
    // Armadilha de Resposta: nada aqui é rápido o bastante para responder a ela
    if (def.race !== 'Counter' && this.openChainWindow(ctx.responder, def.id, aimed, { kind: 'trap', cardId: def.id, ctx })) return;
    this.resolveResponseTrap(def, ctx);
  }

  private resolveResponseTrap(def: CardDef, ctx: ResponseContext): void {
    if (ctx.type === 'SUMMON_RESPONSE') {
      const summoned = this.findMonsterByUid(ctx.summonedUid);
      if (def.effectId === 'trap_hole') {
        if (summoned) this.sendMonsterToGraveyard(summoned.owner, summoned.slotIndex, def.name);
      } else if (def.effectId === 'bottomless_trap_hole') {
        if (summoned && summoned.slot.position !== 'SET') this.banishMonster(summoned.owner, summoned.slotIndex, def.name, true);
      } else {
        for (const m of this.getAllMonsters()) this.sendMonsterToGraveyard(m.owner, m.slotIndex, def.name);
      }
      this.drainPendingTriggers();
      return;
    }

    const attacker = this.findMonsterByUid(ctx.attackerUid);
    if (def.effectId === 'waboku') {
      this.state.players[ctx.responder].wabokuActive = true;
      this.drainPendingTriggers();
      return;
    }
    if (def.effectId === 'mirror_force') {
      this.state.players[ctx.attackerOwner].monsters.forEach((m, i) => {
        if (m?.position === 'ATK') this.sendMonsterToGraveyard(ctx.attackerOwner, i, def.name);
      });
      this.pendingBattle = null;
    } else if (def.effectId === 'sakuretsu_armor') {
      if (attacker) this.sendMonsterToGraveyard(attacker.owner, attacker.slotIndex, def.name);
      this.pendingBattle = null;
    } else if (def.effectId === 'magic_cylinder') {
      // Sem ataque para negar, não há dano
      if (attacker && this.pendingBattle && attacker.slot.position === 'ATK') {
        const dmg = this.getEffectiveAtk(attacker.slot);
        const hurt = this.state.players[ctx.attackerOwner];
        hurt.lp = Math.max(0, hurt.lp - dmg);
        this.addLog(`${def.name} refletiu ${dmg} de dano em ${hurt.name}! LP: ${hurt.lp}`, 'damage');
        this.checkLpWinner();
        if (!this.state.winner) this.destroyTargetedReaper(ctx.attackerUid);
      }
      this.pendingBattle = null;
    } else {
      this.addLog('Fase de Batalha encerrada.', 'trap');
      this.pendingBattle = null;
      this.destroyTargetedReaper(ctx.attackerUid);
      this.finishBattlePhase();
      this.state.phase = 'MAIN2';
    }
    this.drainPendingTriggers();
  }

  private completeSpecialSummonFromGy(
    caster: PlayerId,
    targetOwner: PlayerId,
    targetUid: string,
    position: 'ATK' | 'DEF',
    linkUid?: string,
  ): void {
    const gy = this.state.players[targetOwner].graveyard;
    const idx = gy.findIndex((c) => c.uid === targetUid);
    const slotIndex = this.findEmptyMonsterSlot(caster);
    const link = linkUid ? this.findSpellTrapByUid(linkUid) : null;
    if (linkUid && !link) {
      this.addLog('A carta saiu do campo antes de resolver: ninguém foi revivido.', 'info');
      return;
    }
    if (idx === -1 || slotIndex === -1) {
      if (link && isEquipSpell(this.getCard(link.slot.card.cardId))) this.sendSTToGraveyard(link.owner, link.slotIndex, 'ficou sem alvo');
      return;
    }

    const [card] = gy.splice(idx, 1);
    const slot = createEmptyMonsterSlot(card, position, this.state.turn);
    if (linkUid) {
      slot.linkedTrapUid = linkUid;
      if (link) link.slot.linkedMonsterUid = card.uid;
    }
    this.state.players[caster].monsters[slotIndex] = slot;
    const def = this.getCard(card.cardId);
    this.addLog(
      `${this.state.players[caster].name} reviveu ${def.name} em Posição de ${position === 'ATK' ? 'Ataque' : 'Defesa'}!`,
      'summon',
    );
    this.maybeOpenSummonResponse(caster, slot, slotIndex, 'special');
  }

  /** Fim da Fase de Batalha: a Força de Ataque dos Goblins que atacou vai para Defesa. */
  private finishBattlePhase(): void {
    for (const { slot } of this.getAllMonsters()) {
      const def = this.getCard(slot.card.cardId);
      if (def.effectId !== 'goblin_attack_force' || !slot.hasAttacked || slot.position !== 'ATK') continue;
      slot.position = 'DEF';
      // Travada durante todo o próximo turno de quem atacou, que é o turno atual + 2
      slot.cannotChangePosUntilTurn = this.state.turn + 3;
      this.addLog(`${def.name} foi para Defesa e só pode mudar de posição depois do seu próximo turno.`, 'info');
    }
  }

  /** Fase Final: descarta até o limite de cartas na mão antes de passar o turno. */
  private startEndPhase(): void {
    if (this.state.phase === 'BATTLE') this.finishBattlePhase();
    const player = this.state.activePlayer;
    const ps = this.state.players[player];
    const excess = ps.hand.length - HAND_LIMIT;
    if (excess <= 0) {
      this.endTurn();
      return;
    }
    this.state.phase = 'END';
    this.setPrompt({
      kind: 'SELECT_HAND_DISCARD',
      player,
      title: `Limite de mão: descarte ${excess} carta(s)`,
      description: `Você só pode terminar o turno com ${HAND_LIMIT} cartas na mão.`,
      minSelect: excess,
      maxSelect: excess,
      options: ps.hand.map((c) => {
        const cDef = this.getCard(c.cardId);
        return {
          id: c.uid,
          label: cDef.name,
          detail: isMonsterCard(cDef)
            ? `ATK ${cDef.atk ?? 0} / DEF ${cDef.def ?? 0}`
            : isSpellCard(cDef)
              ? 'Magia'
              : 'Armadilha',
          cardId: cDef.id,
          uid: c.uid,
          owner: player,
        };
      }),
      canCancel: false,
      context: { type: 'HAND_LIMIT_DISCARD', count: excess },
    });
  }

  private endTurn(): void {
    const ending = this.state.activePlayer;
    const next = getOpponent(ending);

    for (const owner of ['player', 'opponent'] as const) {
      const monsters = this.state.players[owner].monsters;
      for (let i = 0; i < 5; i++) {
        const m = monsters[i];
        if (m && m.controlReturnsTo) {
          const destOwner = m.controlReturnsTo;
          m.controlReturnsTo = undefined;
          const emptySlot = this.findEmptyMonsterSlot(destOwner);
          monsters[i] = null;
          if (emptySlot !== -1) {
            this.state.players[destOwner].monsters[emptySlot] = m;
            this.addLog(`${this.getCard(m.card.cardId).name} retornou para o controle de ${this.state.players[destOwner].name}.`, 'info');
          } else {
            this.detachAndDestroyEquipsForMonster(m.card.uid);
            this.clearLinkedTrapForMonster(m, true);
            this.state.players[m.card.owner].graveyard.push(m.card);
            this.addLog(`${this.getCard(m.card.cardId).name} foi ao Cemitério (sem zona livre para retorno).`, 'info');
          }
        }
      }
    }

    for (const owner of ['player', 'opponent'] as const) {
      this.state.players[owner].wabokuActive = false;
      this.state.players[owner].kuribohActive = false;
      this.state.players[owner].usedThisTurn = [];
      this.state.players[owner].lockedThisTurn = [];
      for (const m of this.state.players[owner].monsters) {
        if (m) {
          m.hasAttacked = false;
          m.tempAtkMod = 0;
          m.tempDefMod = 0;
          m.halveOriginalAtkUntilEnd = false;
        }
      }
    }

    const oppST = this.state.players[next].spellsTraps;
    for (let i = 0; i < 5; i++) {
      const st = oppST[i];
      if (st && st.faceUp && this.getCard(st.card.cardId).effectId === 'swords_of_revealing_light') {
        st.turnsRemaining = (st.turnsRemaining ?? 1) - 1;
        if (st.turnsRemaining <= 0) {
          this.sendSTToGraveyard(next, i, 'expirou após 3 turnos');
        }
      }
    }

    this.state.players[ending].normalSummonUsed = false;
    this.state.turn += 1;
    this.state.activePlayer = next;
    this.state.phase = 'MAIN1';
    this.state.players[next].normalSummonUsed = false;

    this.addLog(`--- Turno ${this.state.turn}: vez de ${this.state.players[next].name} ---`, 'info');
    this.drawCard(next);
  }
}
