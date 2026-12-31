/**
 * IA heurística genérica para o Caminho B (TypeScript próprio).
 * Funciona com QUALQUER deck (inclusive decks simples de NPCs da Rota 1)
 * sem depender de scripts por deck.
 */

import { DuelEngine, getOpponent, getRequiredTributes, isMonsterCard, isSpellCard } from './engine.ts';
import { FUSIONS } from './fusions.ts';
import type { DuelAction, DuelPrompt, PlayerId } from './types.ts';

function pickBestMonsterFromOptions(
  engine: DuelEngine,
  options: DuelPrompt['options'],
  mode: 'highest' | 'lowest',
): string {
  const sorted = [...options].sort((a, b) => {
    const atkA = a.cardId ? (engine.getCard(a.cardId).atk ?? 0) : 0;
    const atkB = b.cardId ? (engine.getCard(b.cardId).atk ?? 0) : 0;
    return mode === 'highest' ? atkB - atkA : atkA - atkB;
  });
  return sorted[0].id;
}

function chooseDiscardOrder(engine: DuelEngine, options: DuelPrompt['options']): DuelPrompt['options'] {
  return [...options].sort((a, b) => {
    const dA = a.cardId ? engine.getCard(a.cardId) : null;
    const dB = b.cardId ? engine.getCard(b.cardId) : null;
    const score = (d: typeof dA): number => {
      if (!d) return 0;
      if (d.effectId === 'draw_cards' || d.effectId === 'destroy_opp_monsters' || d.effectId === 'reborn_any_gy_monster' || d.effectId === 'change_of_heart') return 95;
      if (d.effectId === 'draw_and_discard' || d.effectId === 'mirror_force' || d.effectId === 'ring_of_destruction') return 85;
      if (isMonsterCard(d)) return (d.atk ?? 0) / 50 + (d.level && d.level >= 7 ? -20 : 0);
      return 45;
    };
    return score(dA) - score(dB);
  });
}

/** O monstro mais forte que ainda pode atacar neste turno, durante a própria Fase de Batalha. */
function getReadyAttacker(engine: DuelEngine, player: PlayerId): { uid: string; atk: number } | null {
  if (engine.state.phase !== 'BATTLE' || engine.state.activePlayer !== player) return null;
  const ready = engine.state.players[player].monsters.flatMap((m) =>
    m && m.position === 'ATK' && !m.hasAttacked ? [{ uid: m.card.uid, atk: engine.getEffectiveAtk(m) }] : [],
  );
  return ready.sort((a, b) => b.atk - a.atk)[0] ?? null;
}

/** Vale a pena usar esta carta agora, já que ela seria perdida ou o momento pede? */
function isUsefulResponse(engine: DuelEngine, player: PlayerId, effectId: string | undefined): boolean {
  const opp = getOpponent(player);
  const rival = engine.state.players[opp];
  const hasMonster = rival.monsters.some((m) => m !== null);
  const hasFaceUp = rival.monsters.some((m) => m !== null && m.position !== 'SET');
  switch (effectId) {
    case 'draw_cards':
    case 'call_of_the_haunted':
    case 'burn_per_opp_monster':
      return true;
    case 'destroy_spell_trap':
      return rival.fieldSpell !== null || rival.spellsTraps.some((s) => s !== null);
    case 'bounce_monster':
      return hasMonster;
    case 'book_of_moon':
    case 'enemy_controller':
    case 'halve_atk_until_end':
      return hasFaceUp;
    case 'waboku':
      return engine.state.activePlayer === opp && hasMonster;
    case 'ring_of_destruction':
      return rival.monsters.every((m) => !m || (engine.getCard(m.card.cardId).atk ?? 0) < engine.state.players[player].lp);
    default:
      return false;
  }
}

function choosePromptAction(engine: DuelEngine, prompt: DuelPrompt, player: PlayerId): DuelAction {
  const opp = getOpponent(player);
  const ctx = prompt.context;

  switch (ctx.type) {
    case 'FUSION_CHOOSE':
      return { type: 'PROMPT_SUBMIT', optionIds: [pickBestMonsterFromOptions(engine, prompt.options, 'highest')] };

    case 'FUSION_MATERIALS': {
      // As do campo primeiro (vêm antes na lista), o que também garante a zona livre
      const left = [...prompt.options];
      const fusion = engine.state.players[player].extraDeck.find((c) => c.uid === ctx.fusionUid)!;
      const optionIds = FUSIONS[fusion.cardId].materials.map((cardId) => left.splice(left.findIndex((o) => o.cardId === cardId), 1)[0].id);
      return { type: 'PROMPT_SUBMIT', optionIds };
    }

    case 'FUSION_POSITION': {
      const atk = engine.state.players[player].extraDeck.find((c) => c.uid === ctx.fusionUid);
      const def = atk ? engine.getCard(atk.cardId) : null;
      return { type: 'PROMPT_SUBMIT', optionIds: [def && (def.def ?? 0) > (def.atk ?? 0) ? 'DEF' : 'ATK'] };
    }

    case 'THUNDER_DISCARD':
      return { type: 'PROMPT_SUBMIT', optionIds: [chooseDiscardOrder(engine, prompt.options)[0].id] };

    case 'NORMAL_SUMMON_TRIBUTE': {
      const sorted = [...prompt.options].sort((a, b) => {
        const atkA = a.cardId ? (engine.getCard(a.cardId).atk ?? 0) : 0;
        const atkB = b.cardId ? (engine.getCard(b.cardId).atk ?? 0) : 0;
        return atkA - atkB;
      });
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: sorted.slice(0, prompt.minSelect).map((o) => o.id),
      };
    }

    case 'ENEMY_CONTROLLER_TRIBUTE':
    case 'CANNON_SOLDIER_TRIBUTE': {
      const sorted = [...prompt.options].sort((a, b) => {
        const atkA = a.cardId ? (engine.getCard(a.cardId).atk ?? 0) : 0;
        const atkB = b.cardId ? (engine.getCard(b.cardId).atk ?? 0) : 0;
        return atkA - atkB;
      });
      return { type: 'PROMPT_SUBMIT', optionIds: [sorted[0].id] };
    }

    case 'EQUIP_TARGET': {
      // Não equipar no Ceifeiro de Espíritos (ele se autodestrói)
      const safe = prompt.options.filter(
        (o) => o.owner === player && !(o.cardId && engine.getCard(o.cardId).effectId === 'spirit_reaper'),
      );
      const own = safe.length > 0 ? safe : prompt.options.filter((o) => o.owner === player);
      const pool = own.length > 0 ? own : prompt.options;
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, pool, 'highest')],
      };
    }

    case 'DESTROY_MONSTER_TARGET': {
      const oppOpts = prompt.options.filter((o) => o.owner === opp);
      const pool = oppOpts.length > 0 ? oppOpts : prompt.options;
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, pool, 'highest')],
      };
    }

    case 'RING_OF_DESTRUCTION_TARGET': {
      const myLp = engine.state.players[player].lp;
      const oppOpts = prompt.options.filter((o) => {
        if (o.owner !== opp) return false;
        const atk = o.cardId ? (engine.getCard(o.cardId).atk ?? 0) : 0;
        return atk < myLp;
      });
      const pool = oppOpts.length > 0 ? oppOpts : prompt.options;
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, pool, 'highest')],
      };
    }

    case 'BOUNCE_MONSTER_TARGET': {
      const oppOpts = prompt.options.filter((o) => o.owner === opp);
      if (oppOpts.length === 0 && prompt.minSelect === 0) {
        return { type: 'PROMPT_SUBMIT', optionIds: [] };
      }
      const sorted = [...(oppOpts.length > 0 ? oppOpts : prompt.options)].sort((a, b) => {
        const atkA = a.cardId ? (engine.getCard(a.cardId).atk ?? 0) : 0;
        const atkB = b.cardId ? (engine.getCard(b.cardId).atk ?? 0) : 0;
        return atkB - atkA;
      });
      const count = Math.min(prompt.maxSelect, Math.max(prompt.minSelect, oppOpts.length));
      return { type: 'PROMPT_SUBMIT', optionIds: sorted.slice(0, count).map((o) => o.id) };
    }

    case 'ZALOOG_CHOICE':
      return { type: 'PROMPT_SUBMIT', optionIds: [prompt.options[0].id] };

    case 'SET_FROM_HAND': {
      const card = prompt.options.find((o) => {
        const def = o.cardId ? engine.getCard(o.cardId) : null;
        return def && (def.frameType === 'trap' || def.race === 'Quick-Play');
      });
      return { type: 'PROMPT_SUBMIT', optionIds: [card?.id ?? 'PASS'] };
    }

    // Comprar o equipamento de novo vale 500 LP com folga, mas não um monstro
    case 'EQUIP_RETURN':
      return { type: 'PROMPT_SUBMIT', optionIds: [ctx.cost === 'lp' && engine.state.players[player].lp > 2000 ? 'PAY' : 'PASS'] };

    case 'ENEMY_CONTROLLER_MODE':
      // Parar o ataque já resolve; oferecer um monstro para isso seria pior
      return { type: 'PROMPT_SUBMIT', optionIds: ['POSITION'] };

    case 'BOOK_OF_MOON_TARGET':
    case 'ENEMY_CONTROLLER_TARGET':
    case 'ENEMY_CONTROLLER_TAKE':
    case 'HALVE_ATK_TARGET': {
      const oppOpts = prompt.options.filter((o) => o.owner === opp);
      const pool = oppOpts.length > 0 ? oppOpts : prompt.options;
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, pool, 'highest')],
      };
    }

    case 'TEMP_ATK_TARGET':
    case 'TEMP_DEF_TARGET': {
      const ready = getReadyAttacker(engine, player);
      if (ready && ctx.type === 'TEMP_ATK_TARGET' && prompt.options.some((o) => o.id === ready.uid)) {
        return { type: 'PROMPT_SUBMIT', optionIds: [ready.uid] };
      }
      const own = prompt.options.filter((o) => o.owner === player);
      const pool = own.length > 0 ? own : prompt.options;
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, pool, 'highest')],
      };
    }

    case 'CHANGE_OF_HEART_TARGET': {
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, prompt.options, 'highest')],
      };
    }

    case 'NOBLEMAN_TARGET': {
      const oppOpts = prompt.options.filter((o) => o.owner === opp);
      const pool = oppOpts.length > 0 ? oppOpts : prompt.options;
      return { type: 'PROMPT_SUBMIT', optionIds: [pool[0].id] };
    }

    case 'DESTROY_ST_TARGET': {
      const oppOpts = prompt.options.filter((o) => o.owner === opp);
      if (oppOpts.length === 0 && prompt.minSelect === 0) {
        return { type: 'PROMPT_SUBMIT', optionIds: [] };
      }
      const pool = oppOpts.length > 0 ? oppOpts : prompt.options;
      const count = Math.min(prompt.maxSelect, Math.max(prompt.minSelect, pool.length));
      return { type: 'PROMPT_SUBMIT', optionIds: pool.slice(0, count).map((o) => o.id) };
    }

    case 'DISCARD_FOR_SPELL': {
      const sorted = chooseDiscardOrder(engine, prompt.options);
      return { type: 'PROMPT_SUBMIT', optionIds: [sorted[0].id] };
    }

    case 'HAND_LIMIT_DISCARD':
    case 'GRACEFUL_DISCARD': {
      const sorted = chooseDiscardOrder(engine, prompt.options);
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: sorted.slice(0, prompt.minSelect).map((o) => o.id),
      };
    }

    case 'REBORN_SELECT_GY': {
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, prompt.options, 'highest')],
      };
    }

    case 'REBORN_SELECT_POSITION': {
      const card = engine.state.players[ctx.targetOwner].graveyard.find((c) => c.uid === ctx.targetUid);
      const def = card ? engine.getCard(card.cardId) : null;
      const pos = def && (def.def ?? 0) > (def.atk ?? 0) ? 'DEF' : 'ATK';
      return { type: 'PROMPT_SUBMIT', optionIds: [pos] };
    }

    case 'RECOVER_SPELL_GY': {
      const sorted = [...prompt.options].sort((a, b) => {
        const priority = (id?: number): number => {
          if (!id) return 0;
          const e = engine.getCard(id).effectId;
          if (e === 'destroy_opp_monsters') return 100;
          if (e === 'draw_cards' || e === 'draw_and_discard') return 95;
          if (e === 'reborn_any_gy_monster' || e === 'change_of_heart') return 90;
          if (e === 'destroy_all_monsters' || e === 'premature_burial') return 80;
          if (e?.startsWith('equip_')) return 70;
          return 50;
        };
        return priority(b.cardId) - priority(a.cardId);
      });
      return { type: 'PROMPT_SUBMIT', optionIds: [sorted[0].id] };
    }

    case 'SEARCH_DECK_TO_HAND': {
      const sorted = [...prompt.options].sort((a, b) => {
        const dA = a.cardId ? engine.getCard(a.cardId) : null;
        const dB = b.cardId ? engine.getCard(b.cardId) : null;
        const score = (d: typeof dA): number => {
          if (!d) return 0;
          if (d.effectId === 'flip_destroy_monster' || d.effectId === 'dd_warrior_lady') return 90;
          if (d.effectId === 'flip_recover_spell' || d.effectId === 'marshmallon') return 80;
          if (d.effectId === 'negate_all_traps') return 95;
          return (d.atk ?? 0) / 15;
        };
        return score(dB) - score(dA);
      });
      return { type: 'PROMPT_SUBMIT', optionIds: [sorted[0].id] };
    }

    case 'RECRUIT_FROM_DECK': {
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, prompt.options, 'highest')],
      };
    }

    case 'MARAUDING_SPECIAL_HAND': {
      return {
        type: 'PROMPT_SUBMIT',
        optionIds: [pickBestMonsterFromOptions(engine, prompt.options, 'highest')],
      };
    }

    case 'DD_WARRIOR_LADY_CONFIRM': {
      return { type: 'PROMPT_SUBMIT', optionIds: ['YES'] };
    }

    case 'ATTACK_TARGET': {
      const direct = prompt.options.find((o) => o.isDirectAttack);
      if (direct) {
        return { type: 'PROMPT_SUBMIT', optionIds: [direct.id] };
      }

      const atkSlot = engine.state.players[player].monsters[ctx.attackerSlot];
      const atkVal = atkSlot ? engine.getEffectiveAtk(atkSlot) : 0;
      const oppMonsters = engine.state.players[opp].monsters;

      let bestId = prompt.options[0].id;
      let bestScore = -99999;

      for (const opt of prompt.options) {
        const idx = opt.zoneIndex ?? 0;
        const target = oppMonsters[idx];
        if (!target) continue;
        let score = 0;
        // O Arranha-Céu depende do alvo; de um monstro virado para baixo a IA não sabe o ATK
        const hit = atkSlot && target.position !== 'SET' ? engine.getAttackingAtk(atkSlot, target) : atkVal;
        if (target.position === 'SET') {
          score = atkVal >= 2000 ? 60 : atkVal >= 1500 ? 35 : 5;
        } else if (target.position === 'ATK') {
          const tAtk = engine.getEffectiveAtk(target);
          if (hit > tAtk) score = 100 + (hit - tAtk) / 100;
          else if (hit === tAtk) score = -10;
          else score = -200;
        } else {
          const tDef = engine.getEffectiveDef(target);
          if (hit > tDef) score = 70;
          else score = -100;
        }
        if (score > bestScore) {
          bestScore = score;
          bestId = opt.id;
        }
      }

      if (bestScore < -50 && prompt.canCancel) {
        return { type: 'PROMPT_CANCEL' };
      }
      return { type: 'PROMPT_SUBMIT', optionIds: [bestId] };
    }

    case 'SUMMON_RESPONSE': {
      const myCount = engine.state.players[player].monsters.filter((m) => m !== null).length;
      const oppCount = engine.state.players[opp].monsters.filter((m) => m !== null).length;

      for (const eff of ['bottomless_trap_hole', 'trap_hole', 'bounce_monster', 'book_of_moon']) {
        const match = prompt.options.find((o) => o.cardId && engine.getCard(o.cardId).effectId === eff);
        if (match) return { type: 'PROMPT_SUBMIT', optionIds: [match.id] };
      }
      // Na própria invocação, só vale se limpar bem mais do lado de lá
      if (oppCount > myCount + (ctx.responder === ctx.summonedOwner ? 1 : 0)) {
        const tor = prompt.options.find((o) => o.cardId && engine.getCard(o.cardId).effectId === 'torrential_tribute');
        if (tor) return { type: 'PROMPT_SUBMIT', optionIds: [tor.id] };
      }
      return { type: 'PROMPT_SUBMIT', optionIds: ['PASS'] };
    }

    case 'CHAIN_RESPONSE': {
      const pass: DuelAction = { type: 'PROMPT_SUBMIT', optionIds: ['PASS'] };
      const effectOf = (cardId?: number): string | undefined => (cardId ? engine.getCard(cardId).effectId : undefined);
      const useful = prompt.options.filter((o) => !o.isPass && isUsefulResponse(engine, player, effectOf(o.cardId)));
      if (useful.length === 0) return pass;
      const source = engine.getCard(ctx.sourceId);
      // A carta baixada vai ser destruída: melhor gastá-la
      const doomed =
        source.effectId === 'destroy_all_spell_traps'
          ? useful.find((o) => o.source === 'field_st')
          : useful.find((o) => ctx.targetUids.includes(o.id));
      if (doomed) return { type: 'PROMPT_SUBMIT', optionIds: [doomed.id] };
      // Equipamento no monstro do oponente: tirar o monstro de cena leva o equipamento junto
      const aimsAtRival = ctx.targetUids.some((uid) => engine.state.players[opp].monsters.some((m) => m?.card.uid === uid));
      if (source.race === 'Equip' && aimsAtRival) {
        const answer = useful.find((o) => ['bounce_monster', 'book_of_moon'].includes(effectOf(o.cardId) ?? ''));
        if (answer) return { type: 'PROMPT_SUBMIT', optionIds: [answer.id] };
      }
      return pass;
    }

    case 'ATTACK_RESPONSE': {
      const atk = engine.state.players[ctx.attackerOwner].monsters[ctx.attackerSlot];
      const atkVal = atk ? engine.getEffectiveAtk(atk) : 0;
      const def =
        ctx.defenderOwner && ctx.defenderSlot !== null
          ? engine.state.players[ctx.defenderOwner].monsters[ctx.defenderSlot]
          : null;

      const isThreat =
        !def ||
        (def.position === 'ATK' && atkVal >= engine.getEffectiveAtk(def)) ||
        (def.position === 'DEF' && atkVal > engine.getEffectiveDef(def)) ||
        (def.position === 'SET' && atkVal >= 1500);

      if (!isThreat) {
        return { type: 'PROMPT_SUBMIT', optionIds: ['PASS'] };
      }

      const priorityOrder = [
        'mirror_force',
        'magic_cylinder',
        'sakuretsu_armor',
        'bounce_monster',
        'book_of_moon',
        'enemy_controller',
        'halve_atk_until_end',
        'negate_attack',
        'waboku',
        'hand_negate_battle_damage',
      ];
      for (const eff of priorityOrder) {
        const match = prompt.options.find((o) => o.cardId && engine.getCard(o.cardId).effectId === eff);
        if (match) {
          return { type: 'PROMPT_SUBMIT', optionIds: [match.id] };
        }
      }
      return { type: 'PROMPT_SUBMIT', optionIds: ['PASS'] };
    }
  }
}

export function chooseAiAction(engine: DuelEngine, player: PlayerId): DuelAction {
  const state = engine.state;
  if (state.pendingPrompt && state.pendingPrompt.player === player) {
    return choosePromptAction(engine, state.pendingPrompt, player);
  }

  const avail = engine.getAvailableActions(player);
  const ps = state.players[player];
  const opp = getOpponent(player);
  const os = state.players[opp];

  const myMonsters = ps.monsters.filter((m) => m !== null);
  const oppMonsters = os.monsters.filter((m) => m !== null);
  const myStrongestAtk = myMonsters.reduce((max, m) => Math.max(max, engine.getEffectiveAtk(m)), 0);
  const oppStrongestFaceUpAtk = oppMonsters
    .filter((m) => m.position !== 'SET')
    .reduce((max, m) => Math.max(max, engine.getEffectiveAtk(m)), 0);
  const mySTCount = ps.spellsTraps.filter((s) => s !== null).length + (ps.fieldSpell ? 1 : 0);
  const oppSTCount = os.spellsTraps.filter((s) => s !== null).length + (os.fieldSpell ? 1 : 0);

  if (state.phase === 'MAIN1' || state.phase === 'MAIN2') {
    // 1. Compras, busca, burn e cura
    for (const uid of avail.canActivateSpellHand) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if (
        def.effectId === 'draw_cards' ||
        def.effectId === 'draw_and_discard' ||
        def.effectId === 'search_deck_race' ||
        def.effectId === 'search_deck_archetype' ||
        def.effectId === 'burn_lp'
      ) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'burn_both' && os.lp <= 1000 && ps.lp > 500) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'heal_lp' && ps.lp <= 7000) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }

    // 2. Armadilhas livres vantajosas já baixadas
    for (const idx of avail.canActivateSetST) {
      if (idx === -1) {
        return { type: 'ACTIVATE_SET_ST', slotIndex: -1 };
      }
      const st = ps.spellsTraps[idx]!;
      const def = engine.getCard(st.card.cardId);
      if (def.effectId === 'draw_cards') {
        return { type: 'ACTIVATE_SET_ST', slotIndex: idx };
      }
      if (def.effectId === 'call_of_the_haunted') {
        return { type: 'ACTIVATE_SET_ST', slotIndex: idx };
      }
      if (def.effectId === 'burn_per_opp_monster' && oppMonsters.length >= 2) {
        return { type: 'ACTIVATE_SET_ST', slotIndex: idx };
      }
      if (def.effectId === 'destroy_spell_trap' && oppSTCount > 0) {
        return { type: 'ACTIVATE_SET_ST', slotIndex: idx };
      }
    }

    // Fusão antes da Invocação-Normal, para não gastar as matérias
    for (const uid of avail.canActivateSpellHand) {
      if (engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId).effectId === 'fusion_summon') {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }
    for (const idx of avail.canActivateSetST) {
      if (idx !== -1 && engine.getCard(ps.spellsTraps[idx]!.card.cardId).effectId === 'fusion_summon') {
        return { type: 'ACTIVATE_SET_ST', slotIndex: idx };
      }
    }

    // 3. Magia de Campo (somente se não tiver campo ativo igual)
    for (const uid of avail.canActivateSpellHand) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if ((def.effectId === 'field_stat_mod' || def.effectId === 'skyscraper') && (!ps.fieldSpell || ps.fieldSpell.card.cardId !== def.id)) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }

    // 4. Remoções de Magias/Armadilhas
    for (const uid of avail.canActivateSpellHand) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if (def.effectId === 'destroy_all_spell_traps' && oppSTCount > mySTCount) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'destroy_spell_trap' && oppSTCount > 0) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }

    // 5. Efeitos de ignição (Breaker, Força Exilada, Soldado Canhão letal)
    for (const idx of avail.canActivateMonsterEffect) {
      const m = ps.monsters[idx]!;
      const def = engine.getCard(m.card.cardId);
      if (def.effectId === 'breaker_magical_warrior' && oppSTCount > 0) {
        return { type: 'ACTIVATE_MONSTER_EFFECT', slotIndex: idx };
      }
      if (def.effectId === 'tribute_self_destroy_monster' && oppStrongestFaceUpAtk >= myStrongestAtk && oppMonsters.length > 0) {
        return { type: 'ACTIVATE_MONSTER_EFFECT', slotIndex: idx };
      }
      if (def.effectId === 'tribute_burn' && os.lp <= 500) {
        return { type: 'ACTIVATE_MONSTER_EFFECT', slotIndex: idx };
      }
      if (def.effectId === 'thunder_giant' && os.monsters.some((o) => o && o.position !== 'SET' && (engine.getCard(o.card.cardId).atk ?? 0) < engine.getEffectiveAtk(m))) {
        return { type: 'ACTIVATE_MONSTER_EFFECT', slotIndex: idx };
      }
    }

    // 6. Remoções de monstros e controle
    for (const uid of avail.canActivateSpellHand) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if (def.effectId === 'destroy_opp_monsters' && oppMonsters.length > 0) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (
        (def.effectId === 'destroy_lowest_atk_opp_monster' || def.effectId === 'destroy_highest_def_opp_monster') &&
        oppStrongestFaceUpAtk >= myStrongestAtk
      ) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'nobleman_of_crossout' && oppMonsters.some((m) => m.position === 'SET')) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'change_of_heart' && oppMonsters.length > 0 && state.phase === 'MAIN1' && state.turn > 1) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'destroy_all_monsters' && oppMonsters.length > myMonsters.length && oppMonsters.length > 0) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (
        def.effectId === 'discard_destroy_monster' &&
        ps.hand.length >= 3 &&
        oppStrongestFaceUpAtk > myStrongestAtk &&
        oppMonsters.some((m) => m.position !== 'SET')
      ) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }

    // 7. Revives e Contínuas defensivas/ofensivas
    for (const uid of avail.canActivateSpellHand) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if (def.effectId === 'reborn_any_gy_monster' || def.effectId === 'premature_burial') {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'swords_of_revealing_light' && oppMonsters.length > 0 && myMonsters.length < oppMonsters.length) {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
      if (def.effectId === 'banner_of_courage') {
        return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
      }
    }

    // 8. Invocação-Especial da mão (Dragão Cibernético)
    if (avail.canSpecialSummonHand.length > 0) {
      return { type: 'SPECIAL_SUMMON_HAND', handUid: avail.canSpecialSummonHand[0] };
    }

    // 9. Virar monstros em Flip se favorável
    for (const idx of avail.canFlipSummon) {
      const m = ps.monsters[idx]!;
      const def = engine.getCard(m.card.cardId);
      if (def.effectId === 'flip_destroy_monster' && oppMonsters.length > 0) {
        return { type: 'FLIP_SUMMON', slotIndex: idx };
      }
      if (def.effectId === 'flip_bounce_up_to_2' && oppMonsters.length > 0) {
        return { type: 'FLIP_SUMMON', slotIndex: idx };
      }
      if (def.effectId === 'flip_recover_spell' && ps.graveyard.some((c) => isSpellCard(engine.getCard(c.cardId)))) {
        return { type: 'FLIP_SUMMON', slotIndex: idx };
      }
    }

    // 10. Invocar ou Baixar monstro
    if (avail.canSummon.length > 0) {
      const summonCandidates = avail.canSummon
        .map((uid) => ({ uid, def: engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId) }))
        .sort((a, b) => (b.def.atk ?? 0) - (a.def.atk ?? 0));

      const bestTribute = summonCandidates.find((c) => getRequiredTributes(c.def) > 0);
      if (bestTribute && (bestTribute.def.atk ?? 0) > myStrongestAtk) {
        const myWeakestAtk = myMonsters.reduce((min, m) => Math.min(min, engine.getEffectiveAtk(m)), 9999);
        if (myWeakestAtk < (bestTribute.def.atk ?? 0)) {
          return { type: 'NORMAL_SUMMON', handUid: bestTribute.uid };
        }
      }

      const normals = summonCandidates.filter((c) => getRequiredTributes(c.def) === 0);
      if (normals.length > 0) {
        const bestNormal = normals[0];
        const isFlipOrWall =
          bestNormal.def.effectId === 'flip_destroy_monster' ||
          bestNormal.def.effectId === 'flip_recover_spell' ||
          bestNormal.def.effectId === 'flip_bounce_up_to_2' ||
          bestNormal.def.effectId === 'hand_negate_battle_damage' ||
          bestNormal.def.effectId === 'marshmallon' ||
          bestNormal.def.effectId === 'spirit_reaper' ||
          bestNormal.def.effectId === 'wall_of_illusion' ||
          (bestNormal.def.def ?? 0) > (bestNormal.def.atk ?? 0) + 400;

        if (isFlipOrWall && avail.canSetMonster.includes(bestNormal.uid)) {
          return { type: 'SET_MONSTER', handUid: bestNormal.uid };
        }
        return { type: 'NORMAL_SUMMON', handUid: bestNormal.uid };
      }
    }

    // 11. Equipamentos no próprio monstro mais forte (evitando Ceifeiro de Espíritos)
    const hasSafeTarget = myMonsters.some(
      (m) => m.position !== 'SET' && engine.getCard(m.card.cardId).effectId !== 'spirit_reaper',
    );
    if (hasSafeTarget) {
      for (const uid of avail.canActivateSpellHand) {
        const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
        if (def.effectId?.startsWith('equip_') && def.effectId !== 'premature_burial') {
          return { type: 'ACTIVATE_SPELL_HAND', handUid: uid };
        }
      }
    }

    // 12. Baixar armadilhas e magias rápidas
    for (const uid of avail.canSetSpellTrap) {
      const def = engine.getCard(ps.hand.find((c) => c.uid === uid)!.cardId);
      if (def.frameType === 'trap' || def.race === 'Quick-Play') {
        return { type: 'SET_SPELL_TRAP', handUid: uid };
      }
    }

    // 13. Ajustar posição de monstros de ataque/defesa se útil
    for (const idx of avail.canChangePosition) {
      const m = ps.monsters[idx]!;
      const atk = engine.getEffectiveAtk(m);
      const def = engine.getEffectiveDef(m);
      const mDef = engine.getCard(m.card.cardId);
      if (mDef.effectId === 'marshmallon' || mDef.effectId === 'spirit_reaper') continue;
      if (m.position === 'DEF' && atk >= 1400 && atk >= oppStrongestFaceUpAtk && state.phase === 'MAIN1') {
        return { type: 'CHANGE_POSITION', slotIndex: idx };
      }
      if (m.position === 'ATK' && def > atk && atk < oppStrongestFaceUpAtk) {
        return { type: 'CHANGE_POSITION', slotIndex: idx };
      }
    }

    if (avail.canToBattle && myMonsters.some((m) => m.position === 'ATK')) {
      return { type: 'TO_BATTLE' };
    }
    return { type: 'END_TURN' };
  }

  // Fase de Batalha
  for (const idx of avail.canAttack) {
    const m = ps.monsters[idx]!;
    const mDef = engine.getCard(m.card.cardId);
    const atkVal = engine.getEffectiveAtk(m);
    if (oppMonsters.length === 0 || mDef.effectId === 'direct_attacker') {
      return { type: 'DECLARE_ATTACK', slotIndex: idx };
    }
    const canBeatSomething = engine.getAttackTargets(player).some(({ slot: om }) => {
      if (om.position === 'SET') return atkVal >= 1500;
      return engine.getAttackingAtk(m, om) > (om.position === 'ATK' ? engine.getEffectiveAtk(om) : engine.getEffectiveDef(om));
    });
    if (canBeatSomething) {
      return { type: 'DECLARE_ATTACK', slotIndex: idx };
    }
  }

  // Ninguém ganha a luta do jeito que está: um reforço agora resolve?
  const ready = getReadyAttacker(engine, player);
  const walls = engine.getAttackTargets(player).filter(({ slot }) => slot.position !== 'SET');
  if (ready && avail.canAttack.length > 0 && walls.length > 0) {
    const weakest = Math.min(...walls.map(({ slot }) => (slot.position === 'ATK' ? engine.getEffectiveAtk(slot) : engine.getEffectiveDef(slot))));
    const helps = (cardId: number): boolean => {
      const def = engine.getCard(cardId);
      return def.effectId === 'temp_atk_boost' && ready.atk + Number(def.effectParams?.atk ?? 0) > weakest;
    };
    const inHand = avail.canActivateSpellHand.find((uid) => helps(ps.hand.find((c) => c.uid === uid)!.cardId));
    if (inHand) return { type: 'ACTIVATE_SPELL_HAND', handUid: inHand };
    const set = avail.canActivateSetST.find((i) => i >= 0 && helps(ps.spellsTraps[i]!.card.cardId));
    if (set !== undefined) return { type: 'ACTIVATE_SET_ST', slotIndex: set };
  }

  if (avail.canToMain2) {
    return { type: 'TO_MAIN2' };
  }
  return { type: 'END_TURN' };
}
