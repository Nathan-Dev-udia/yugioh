import './styles/base.css';
import './styles/duelBoard.css';
import {
  translateAttribute,
  translateCardType,
  translatePhase,
  translateRace,
} from './cards/labelsPt.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { chooseAiAction } from './duel/ai.ts';
import { ALL_DECKS, getDeckById } from './duel/decks.ts';
import { DuelEngine, getRequiredTributes } from './duel/engine.ts';
import { getNpcById, type NpcDuelistDef } from './duel/npcs.ts';
import type { DuelPromptKind, PlayerId } from './duel/types.ts';
import {
  isValidCustomDeck,
  loadProgress,
  recordDuelResult,
  recordNpcVictory,
} from './game/progress.ts';

type Selection =
  | { kind: 'hand'; uid: string }
  | { kind: 'player_monster'; slotIndex: number }
  | { kind: 'player_st'; slotIndex: number }
  | null;

type SideTab = 'log' | 'gy_player' | 'gy_opp' | 'ban_player' | 'ban_opp';

const CUSTOM_DECK_VALUE = '__custom__';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em duelo.html');
}
document.body.classList.add('duel-body');

let catalog: Record<number, CardDef> = {};
let engine: DuelEngine | null = null;
let playerDeckId = 'mago';
let opponentDeckId = 'dragao';
let watchMode = false;
let botTimer: number | null = null;
let selection: Selection = null;
let inspectedCardId: number | null = null;
let promptSelection: string[] = [];
let sideTab: SideTab = 'log';
let bannerMessage: { text: string; kind: 'win' | 'loss' | 'info' } | null = null;
let uiError: string | null = null;
let rewardRecorded = false;
let lastRewardDp: number | null = null;
let lastEarnedBadge: string | null = null;
let activeNpc: NpcDuelistDef | null = null;
let cameFromMap = false;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trimEnd()}…`;
}

function stopBotTimer(): void {
  if (botTimer !== null) {
    window.clearTimeout(botTimer);
    botTimer = null;
  }
}

function getDeckChoice(choiceId: string): { name: string; cards: number[] } {
  if (choiceId === CUSTOM_DECK_VALUE) {
    const save = loadProgress();
    if (isValidCustomDeck(save.customDeck, catalog)) {
      return { name: 'Meu Deck', cards: [...save.customDeck] };
    }
  }
  const def = getDeckById(choiceId);
  return { name: def.name, cards: def.cards };
}

function checkAndRecordReward(): void {
  if (!engine || watchMode || rewardRecorded || !engine.state.winner) return;
  rewardRecorded = true;
  const won = engine.state.winner === 'player';
  if (activeNpc && won) {
    const res = recordNpcVictory(activeNpc);
    lastRewardDp = res.rewardDp;
    lastEarnedBadge = res.earnedBadge;
  } else {
    const res = recordDuelResult(won);
    lastRewardDp = res.rewardDp;
    lastEarnedBadge = null;
  }
}

function startNewDuel(pDeckId: string, oDeckId: string, watch: boolean, seed?: number): void {
  stopBotTimer();
  playerDeckId = pDeckId;
  opponentDeckId = oDeckId;
  watchMode = watch;
  selection = null;
  promptSelection = [];
  sideTab = 'log';
  bannerMessage = null;
  uiError = null;
  rewardRecorded = false;
  lastRewardDp = null;
  lastEarnedBadge = null;

  const pDeck = getDeckChoice(pDeckId);
  const oDeck = activeNpc
    ? { name: activeNpc.name, cards: activeNpc.deckCards }
    : getDeckChoice(oDeckId);

  engine = new DuelEngine({
    catalog,
    playerDeck: pDeck.cards,
    opponentDeck: oDeck.cards,
    playerName: watch ? `IA 1 (${pDeck.name})` : `Você (${pDeck.name})`,
    opponentName: activeNpc ? `${activeNpc.name} (${activeNpc.title})` : watch ? `IA 2 (${oDeck.name})` : `IA (${oDeck.name})`,
    seed: seed ?? Math.floor(Math.random() * 1_000_000),
    firstPlayer: 'player',
  });

  if (activeNpc) {
    engine.state.log.push({
      turn: engine.state.turn,
      phase: engine.state.phase,
      text: `${activeNpc.name} (${activeNpc.title}): “${activeNpc.quoteIntro}”`,
      kind: 'info',
    });
  }

  const firstHand = engine.state.players.player.hand[0];
  inspectedCardId = firstHand ? firstHand.cardId : null;

  render();
  scheduleBotStepIfNeeded();
}

function runBatchBotTest(games = 12): void {
  stopBotTimer();
  const deckA = getDeckChoice(playerDeckId);
  const deckB = getDeckChoice(opponentDeckId);
  let winsA = 0;
  let winsB = 0;
  let totalTurns = 0;
  const prompts: Record<DuelPromptKind, number> = {
    SELECT_TRIBUTES: 0,
    SELECT_MONSTER_TARGET: 0,
    SELECT_ST_TARGET: 0,
    SELECT_HAND_DISCARD: 0,
    SELECT_GY_CARD: 0,
    SELECT_SUMMON_POSITION: 0,
    SELECT_DECK_CARD: 0,
    SELECT_ATTACK_TARGET: 0,
    RESPONSE_WINDOW: 0,
  };

  for (let i = 1; i <= games; i++) {
    const sim = new DuelEngine({
      catalog,
      playerDeck: deckA.cards,
      opponentDeck: deckB.cards,
      playerName: deckA.name,
      opponentName: deckB.name,
      seed: 100 + i,
      firstPlayer: i % 2 === 1 ? 'player' : 'opponent',
    });

    let steps = 0;
    while (!sim.state.winner && steps < 2500) {
      const actor = sim.state.pendingPrompt
        ? sim.state.pendingPrompt.player
        : sim.state.activePlayer;
      const act = chooseAiAction(sim, actor);
      const res = sim.dispatch(act);
      if (!res.ok) {
        uiError = `Falha no teste automático (seed ${100 + i}): ${res.error}`;
        console.error('[bot=auto]', uiError);
        render();
        return;
      }
      steps += 1;
    }

    if (!sim.state.winner) {
      uiError = `Partida ${i} não terminou (possível loop).`;
      console.error('[bot=auto]', uiError);
      render();
      return;
    }

    if (sim.state.winner === 'player') winsA += 1;
    else winsB += 1;
    totalTurns += sim.state.turn;
    for (const k of Object.keys(prompts) as DuelPromptKind[]) {
      prompts[k] += sim.state.promptHistory[k];
    }
  }

  const summary = `Teste automático concluído: ${games}/${games} partidas sem travamentos • ${deckA.name} ${winsA} × ${winsB} ${deckB.name} • média ${(totalTurns / games).toFixed(1)} turnos.`;
  bannerMessage = { text: summary, kind: 'info' };
  console.log('[bot=auto]', summary, prompts);
  render();
}

function getActorNeedingBot(): PlayerId | null {
  if (!engine || engine.state.winner) return null;
  const s = engine.state;
  const actor = s.pendingPrompt ? s.pendingPrompt.player : s.activePlayer;
  if (watchMode) return actor;
  return actor === 'opponent' ? 'opponent' : null;
}

function scheduleBotStepIfNeeded(): void {
  stopBotTimer();
  const botActor = getActorNeedingBot();
  if (!botActor) return;
  const delay = watchMode ? 65 : 230;
  botTimer = window.setTimeout(() => {
    botTimer = null;
    if (!engine) return;
    const actorNow = getActorNeedingBot();
    if (!actorNow) return;
    const act = chooseAiAction(engine, actorNow);
    const res = engine.dispatch(act);
    if (!res.ok) {
      uiError = `Erro da IA (${actorNow}): ${res.error}`;
      console.error(uiError, act);
      render();
      return;
    }
    selection = null;
    promptSelection = [];
    checkAndRecordReward();
    render();
    scheduleBotStepIfNeeded();
  }, delay);
}

function dispatchPlayerAction(action: Parameters<DuelEngine['dispatch']>[0]): void {
  if (!engine) return;
  uiError = null;
  const res = engine.dispatch(action);
  if (!res.ok) {
    uiError = res.error ?? 'Ação inválida.';
    render();
    return;
  }
  selection = null;
  promptSelection = [];
  checkAndRecordReward();
  render();
  scheduleBotStepIfNeeded();
}

function renderInspector(): string {
  if (inspectedCardId === null || !catalog[inspectedCardId]) {
    return `
      <div class="md-inspector">
        <div class="md-stat-box">
          <div class="md-card-name">Inspetor de Carta</div>
          <div class="md-card-desc">Passe ou clique em qualquer carta do campo, da mão, do cemitério ou das banidas para ler os detalhes em PT-BR.</div>
        </div>
      </div>
    `;
  }
  const c = catalog[inspectedCardId];
  const isMonster = c.frameType !== 'spell' && c.frameType !== 'trap';

  return `
    <div class="md-inspector">
      <div class="md-card-art-wrap">
        <img class="md-card-art" width="118" height="172" src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" />
      </div>
      <div class="md-stat-box">
        <div class="md-stat-top">
          <span>${isMonster ? `★ ×${c.level ?? 0}` : escapeHtml(translateRace(c.race))}</span>
          <span>${c.attribute ? escapeHtml(translateAttribute(c.attribute)) : escapeHtml(c.frameType === 'spell' ? 'MAGIA' : 'ARMADILHA')}</span>
        </div>
        ${isMonster ? `<div class="md-atkdef"><span>⚔ ATK ${c.atk ?? 0}</span><span>🛡 DEF ${c.def ?? 0}</span></div>` : ''}
        <div class="md-card-name">${escapeHtml(c.name)}</div>
        <div class="md-card-type">[${escapeHtml(isMonster ? `${translateRace(c.race)} / ${translateCardType(c.type, c.frameType, c.race)}` : translateCardType(c.type, c.frameType, c.race))}]</div>
        <div class="md-card-desc">${escapeHtml(c.desc)}</div>
      </div>
    </div>
  `;
}

function renderSideTabs(): string {
  if (!engine) return '';
  const s = engine.state;
  const ply = s.players.player;
  const opp = s.players.opponent;

  let body = '';
  if (sideTab === 'log') {
    const logText = s.log
      .slice(-70)
      .map((entry) => `[T${entry.turn} ${translatePhase(entry.phase)}] ${entry.text}`)
      .join('\n');
    body = `<pre class="log-box" id="event-log">${escapeHtml(logText)}</pre>`;
  } else {
    const owner: PlayerId = sideTab === 'gy_player' || sideTab === 'ban_player' ? 'player' : 'opponent';
    const isGy = sideTab === 'gy_player' || sideTab === 'gy_opp';
    const list = isGy ? s.players[owner].graveyard : s.players[owner].banished;
    body = `<div class="gy-list">${
      list.length > 0
        ? list
            .slice()
            .reverse()
            .map((c) => {
              const def = engine!.getCard(c.cardId);
              return `
                <button type="button" class="prompt-option" data-inspect-id="${def.id}" style="width:100%; padding:0.28rem 0.45rem;">
                  <img width="28" height="41" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" style="border-radius:3px;" />
                  <div style="min-width:0;">
                    <div style="font-size:0.74rem; font-weight:600;">${escapeHtml(def.name)}</div>
                    <div class="muted" style="font-size:0.64rem;">${escapeHtml(translateCardType(def.type, def.frameType, def.race))}</div>
                  </div>
                </button>
              `;
            })
            .join('')
        : '<span class="muted" style="font-size:0.76rem; padding:0.3rem;">Vazio.</span>'
    }</div>`;
  }

  return `
    <div class="md-side-tabs">
      <div class="md-tab-buttons">
        <button type="button" class="btn ${sideTab === 'log' ? 'btn-primary' : ''}" data-side-tab="log">Log</button>
        <button type="button" class="btn ${sideTab === 'gy_player' ? 'btn-primary' : ''}" data-side-tab="gy_player">GY (${ply.graveyard.length})</button>
        <button type="button" class="btn ${sideTab === 'gy_opp' ? 'btn-primary' : ''}" data-side-tab="gy_opp">IA (${opp.graveyard.length})</button>
        <button type="button" class="btn ${sideTab === 'ban_player' ? 'btn-primary' : ''}" data-side-tab="ban_player">Ban (${ply.banished.length})</button>
      </div>
      ${body}
    </div>
  `;
}

function renderMonsterSlot(owner: PlayerId, idx: number): string {
  const s = engine!.state;
  const slot = s.players[owner].monsters[idx];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;

  if (!slot) {
    return `<div class="mat-slot"><span class="mat-slot-tag">M${idx + 1}</span></div>`;
  }

  const isHidden = owner === 'opponent' && slot.position === 'SET' && !watchMode;
  const isSelected =
    owner === 'player' && selection?.kind === 'player_monster' && selection.slotIndex === idx;
  const canAct =
    avail !== null &&
    (avail.canAttack.includes(idx) ||
      avail.canChangePosition.includes(idx) ||
      avail.canFlipSummon.includes(idx) ||
      avail.canActivateMonsterEffect.includes(idx));

  const classes = [
    'mat-slot',
    'occupied',
    isSelected ? 'selected' : '',
    canAct ? 'can-act' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (isHidden) {
    return `
      <button type="button" class="${classes}" data-zone-kind="opp_monster" data-slot="${idx}">
        <span class="mat-slot-tag">M${idx + 1}</span>
        <div class="mat-card-back mat-card-rot">SET</div>
      </button>
    `;
  }

  const def = engine!.getCard(slot.card.cardId);
  const effAtk = engine!.getEffectiveAtk(slot);
  const effDef = engine!.getEffectiveDef(slot);
  const baseAtk = def.atk ?? 0;
  const statClass = effAtk > baseAtk ? 'buffed' : effAtk < baseAtk ? 'nerfed' : '';
  const rotClass = slot.position !== 'ATK' ? 'mat-card-rot' : '';
  const corner =
    slot.counters > 0
      ? `C:${slot.counters}`
      : slot.controlReturnsTo
        ? 'TMP'
        : slot.hasAttacked
          ? 'OK'
          : '';

  return `
    <button
      type="button"
      class="${classes}"
      data-zone-kind="${owner}_monster"
      data-slot="${idx}"
      data-card-id="${def.id}"
      title="${escapeHtml(def.name)} (ATK ${effAtk} / DEF ${effDef})"
    >
      <span class="mat-slot-tag">M${idx + 1}</span>
      ${corner ? `<span class="mat-corner-tag">${corner}</span>` : ''}
      ${
        slot.position === 'SET' && owner === 'player'
          ? `<img class="mat-card-img ${rotClass}" width="38" height="55" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" style="opacity:0.72;" />`
          : `<img class="mat-card-img ${rotClass}" width="38" height="55" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" />`
      }
      <span class="mat-stat-chip ${statClass}">${slot.position === 'ATK' ? `${effAtk}` : `D:${effDef}`}</span>
    </button>
  `;
}

function renderSTSlot(owner: PlayerId, idx: number): string {
  const s = engine!.state;
  const slot = s.players[owner].spellsTraps[idx];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;

  if (!slot) {
    return `<div class="mat-slot"><span class="mat-slot-tag">S${idx + 1}</span></div>`;
  }

  const isHidden = owner === 'opponent' && !slot.faceUp && !watchMode;
  const isSelected =
    owner === 'player' && selection?.kind === 'player_st' && selection.slotIndex === idx;
  const canAct = avail !== null && avail.canActivateSetST.includes(idx);

  const classes = [
    'mat-slot',
    'occupied',
    isSelected ? 'selected' : '',
    canAct ? 'can-act' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (isHidden) {
    return `
      <div class="mat-slot occupied">
        <span class="mat-slot-tag">S${idx + 1}</span>
        <div class="mat-card-back">M/A</div>
      </div>
    `;
  }

  const def = engine!.getCard(slot.card.cardId);
  const badge =
    slot.turnsRemaining !== undefined
      ? `${slot.turnsRemaining}t`
      : slot.equippedToUid
        ? 'EQ'
        : slot.linkedMonsterUid
          ? 'LN'
          : !slot.faceUp
            ? 'SET'
            : '';

  return `
    <button
      type="button"
      class="${classes}"
      data-zone-kind="${owner}_st"
      data-slot="${idx}"
      data-card-id="${def.id}"
      title="${escapeHtml(def.name)}"
    >
      <span class="mat-slot-tag">S${idx + 1}</span>
      ${badge ? `<span class="mat-corner-tag">${badge}</span>` : ''}
      <img
        class="mat-card-img"
        width="38"
        height="55"
        src="${escapeHtml(def.images.small ?? '')}"
        alt="${escapeHtml(def.name)}"
        style="${slot.faceUp ? '' : 'opacity:0.7;'}"
      />
    </button>
  `;
}

function renderFieldSlot(owner: PlayerId): string {
  const f = engine!.state.players[owner].fieldSpell;
  if (!f) {
    return `
      <div class="pile-box">
        <span class="pile-label">Campo</span>
        <span class="muted" style="font-size:0.75rem;">—</span>
      </div>
    `;
  }
  if (!f.faceUp && owner === 'opponent' && !watchMode) {
    return `
      <div class="pile-box">
        <span class="pile-label">Campo</span>
        <span class="pile-count" style="font-size:0.75rem;">SET</span>
      </div>
    `;
  }
  const fDef = engine!.getCard(f.card.cardId);
  return `
    <button
      type="button"
      class="pile-box mat-slot occupied"
      data-zone-kind="${owner}_field"
      data-card-id="${fDef.id}"
      title="${escapeHtml(fDef.name)}"
    >
      <img class="mat-card-img" width="34" height="50" src="${escapeHtml(fDef.images.small ?? '')}" alt="${escapeHtml(fDef.name)}" style="width:34px;height:50px;" />
    </button>
  `;
}

function renderPhaseRibbon(): string {
  const s = engine!.state;
  const avail = !watchMode && !s.winner && !s.pendingPrompt ? engine!.getAvailableActions('player') : null;
  const phase = s.phase;

  const chip = (label: string, active: boolean, actId?: string, title?: string): string => {
    if (actId) {
      return `<button type="button" class="phase-chip ${active ? 'active' : ''}" id="${actId}" title="${title ?? ''}">${label}</button>`;
    }
    return `<span class="phase-chip ${active ? 'active' : ''}">${label}</span>`;
  };

  return `
    <div class="phase-ribbon">
      ${chip('DP', false)}
      ${chip('SP', false)}
      ${chip('MP1', phase === 'MAIN1')}
      ${chip('BP', phase === 'BATTLE', avail?.canToBattle ? 'btn-to-battle' : undefined, 'Entrar na Fase de Batalha')}
      ${chip('MP2', phase === 'MAIN2', avail?.canToMain2 ? 'btn-to-main2' : undefined, 'Ir para Fase Principal 2')}
      ${chip('EP', phase === 'END', avail?.canEndTurn ? 'btn-end-turn' : undefined, 'Passar Turno')}
    </div>
  `;
}

function renderContextualActions(): string {
  if (!engine || watchMode || engine.state.winner || engine.state.pendingPrompt || !selection) {
    return `<div class="arena-actions"><span class="muted" style="font-size:0.78rem;">Clique em uma carta da mão ou do seu campo para ver as ações.</span></div>`;
  }
  const avail = engine.getAvailableActions('player');
  const buttons: string[] = [];
  let label = '';

  if (selection.kind === 'hand') {
    const uid = selection.uid;
    const inst = engine.state.players.player.hand.find((c) => c.uid === uid);
    if (!inst) return '';
    const def = engine.getCard(inst.cardId);
    label = def.name;
    const tribs = getRequiredTributes(def);
    const tribText = tribs > 0 ? ` (${tribs} trib.)` : '';

    if (avail.canSpecialSummonHand.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="SPECIAL_SUMMON_HAND" data-uid="${uid}">Inv. Especial</button>`);
    }
    if (avail.canSummon.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="NORMAL_SUMMON" data-uid="${uid}">Invocar ATK${tribText}</button>`);
    }
    if (avail.canSetMonster.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-sm" data-act="SET_MONSTER" data-uid="${uid}">Baixar DEF${tribText}</button>`);
    }
    if (avail.canActivateSpellHand.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_SPELL_HAND" data-uid="${uid}">Ativar Magia</button>`);
    }
    if (avail.canSetSpellTrap.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-sm" data-act="SET_SPELL_TRAP" data-uid="${uid}">Baixar M/A</button>`);
    }
  } else if (selection.kind === 'player_monster') {
    const idx = selection.slotIndex;
    const slot = engine.state.players.player.monsters[idx];
    if (!slot) return '';
    label = engine.getCard(slot.card.cardId).name;
    if (avail.canAttack.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-danger btn-sm" data-act="DECLARE_ATTACK" data-slot="${idx}">⚔ Atacar</button>`);
    }
    if (avail.canActivateMonsterEffect.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_MONSTER_EFFECT" data-slot="${idx}">Ativar Efeito</button>`);
    }
    if (avail.canFlipSummon.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="FLIP_SUMMON" data-slot="${idx}">Inv. Virar (ATK)</button>`);
    }
    if (avail.canChangePosition.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-sm" data-act="CHANGE_POSITION" data-slot="${idx}">Mudar p/ ${slot.position === 'ATK' ? 'DEF' : 'ATK'}</button>`);
    }
  } else if (selection.kind === 'player_st') {
    const idx = selection.slotIndex;
    const slot = engine.state.players.player.spellsTraps[idx];
    if (!slot) return '';
    label = engine.getCard(slot.card.cardId).name;
    if (avail.canActivateSetST.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_SET_ST" data-slot="${idx}">Ativar Carta</button>`);
    }
  }

  return `
    <div class="arena-actions">
      <strong style="font-size:0.8rem; color:#ffe08a;">${escapeHtml(label)}:</strong>
      ${buttons.length > 0 ? buttons.join('') : '<span class="muted" style="font-size:0.78rem;">Sem ações disponíveis agora.</span>'}
    </div>
  `;
}

function renderPromptPanel(): string {
  const prompt = engine?.state.pendingPrompt;
  if (!prompt) return '';

  if (prompt.player === 'opponent' && !watchMode) {
    return `
      <section class="arena-prompt">
        <h2>Oponente decidindo…</h2>
        <p class="subtitle" style="margin:0;">${escapeHtml(prompt.title)}</p>
      </section>
    `;
  }

  const isMulti = prompt.maxSelect > 1;
  const hasPassOption = prompt.options.some((o) => o.isPass);
  const canConfirmMulti =
    promptSelection.length >= prompt.minSelect && promptSelection.length <= prompt.maxSelect;

  const optsHtml = prompt.options
    .map((opt) => {
      const picked = promptSelection.includes(opt.id);
      const cardDef = opt.cardId ? catalog[opt.cardId] : undefined;
      return `
        <button
          type="button"
          class="prompt-option ${picked ? 'picked' : ''}"
          data-prompt-opt="${escapeHtml(opt.id)}"
          data-card-id="${opt.cardId ?? ''}"
        >
          ${cardDef ? `<img class="zone-thumb" width="34" height="50" src="${escapeHtml(cardDef.images.small ?? '')}" alt="${escapeHtml(cardDef.name)}" />` : ''}
          <div>
            <div style="font-weight:600;">${escapeHtml(opt.label)}</div>
            ${opt.detail ? `<div class="muted" style="font-size:0.7rem;">${escapeHtml(truncateText(opt.detail, 60))}</div>` : ''}
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="arena-prompt">
      <h2>Prompt: ${escapeHtml(prompt.title)}</h2>
      <p class="subtitle" style="margin:0;">${escapeHtml(prompt.description)}</p>
      <div class="prompt-actions">${optsHtml}</div>
      <div class="prompt-actions">
        ${isMulti ? `<button type="button" class="btn btn-ok btn-sm" id="btn-prompt-confirm" ${canConfirmMulti ? '' : 'disabled'}>Confirmar (${promptSelection.length}/${prompt.maxSelect})</button>` : ''}
        ${prompt.canCancel && !hasPassOption ? `<button type="button" class="btn btn-sm" id="btn-prompt-cancel">Cancelar</button>` : ''}
      </div>
    </section>
  `;
}

function render(): void {
  if (!engine) {
    app!.innerHTML = '<div class="arena-shell"><div class="panel">Carregando arena 2.5D…</div></div>';
    return;
  }

  const s = engine.state;
  const opp = s.players.opponent;
  const ply = s.players.player;
  const avail = !watchMode ? engine.getAvailableActions('player') : null;
  const save = loadProgress();
  const hasValidCustom = isValidCustomDeck(save.customDeck, catalog);
  const trapsBlocked = engine.isTrapNegated();

  const plyLpPct = Math.max(0, Math.min(100, (ply.lp / 8000) * 100));
  const oppLpPct = Math.max(0, Math.min(100, (opp.lp / 8000) * 100));

  const endBanner = s.winner
    ? `
      <div class="banner ${s.winner === 'player' ? 'banner-win' : 'banner-loss'}">
        <span>
          ${s.winner === 'player' ? 'Vitória!' : 'Derrota!'} ${escapeHtml(s.players[s.winner].name)} venceu — ${escapeHtml(s.winReason ?? '')}
          ${activeNpc ? ` • “${escapeHtml(s.winner === 'player' ? activeNpc.quotePlayerWin : activeNpc.quotePlayerLose)}”` : ''}
          ${lastRewardDp !== null ? ` • <strong>+${lastRewardDp} DP salvos!</strong>` : ''}
          ${lastEarnedBadge ? ` • <strong>Nova Insígnia: ${escapeHtml(lastEarnedBadge)}!</strong>` : ''}
        </span>
        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
          ${cameFromMap || activeNpc ? '<a class="btn btn-ok btn-sm" href="/mapa.html">Voltar ao Mapa</a>' : ''}
          <a class="btn btn-sm" href="/deck.html">Abrir Pacotes</a>
          <button type="button" class="btn btn-sm" id="btn-banner-restart">${activeNpc ? 'Desafiar novamente' : 'Jogar novamente'}</button>
        </div>
      </div>
    `
    : '';

  const infoBanner = bannerMessage
    ? `<div class="banner banner-info"><span>${escapeHtml(bannerMessage.text)}</span><button type="button" class="btn btn-sm" id="btn-close-banner">Fechar</button></div>`
    : '';

  const errorBanner = uiError
    ? `<div class="banner banner-loss"><span>${escapeHtml(uiError)}</span><button type="button" class="btn btn-sm" id="btn-close-error">Fechar</button></div>`
    : '';

  const oppHandHtml = Array.from({ length: Math.min(opp.hand.length, 9) })
    .map(() => '<div class="opp-hand-back"></div>')
    .join('');

  const plyHandHtml = ply.hand
    .map((c) => {
      const def = engine!.getCard(c.cardId);
      const isSelected = selection?.kind === 'hand' && selection.uid === c.uid;
      const canPlay =
        avail !== null &&
        (avail.canSummon.includes(c.uid) ||
          avail.canSetMonster.includes(c.uid) ||
          avail.canSpecialSummonHand.includes(c.uid) ||
          avail.canActivateSpellHand.includes(c.uid) ||
          avail.canSetSpellTrap.includes(c.uid));
      const stat =
        def.atk !== undefined && def.def !== undefined
          ? `${def.atk}/${def.def}`
          : translateRace(def.race);
      return `
        <button
          type="button"
          class="hand-tile ${isSelected ? 'selected' : ''} ${canPlay ? 'can-play' : ''}"
          data-hand-uid="${c.uid}"
          data-card-id="${def.id}"
          title="${escapeHtml(def.name)}"
        >
          <img width="56" height="82" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" />
          <span class="hand-tile-stat">${escapeHtml(stat)}</span>
          <span class="hand-tile-name">${escapeHtml(def.name)}</span>
        </button>
      `;
    })
    .join('');

  app!.innerHTML = `
    <div class="arena-shell">
      <div class="arena-toolbar">
        <div class="arena-toolbar-group">
          <select class="select" id="select-player-deck" aria-label="Seu deck">
            ${hasValidCustom ? `<option value="${CUSTOM_DECK_VALUE}" ${playerDeckId === CUSTOM_DECK_VALUE ? 'selected' : ''}>★ Meu Deck (${save.customDeck.length})</option>` : ''}
            ${ALL_DECKS.map((d) => `<option value="${d.id}" ${d.id === playerDeckId ? 'selected' : ''}>Você: ${escapeHtml(d.name)}</option>`).join('')}
          </select>
          ${
            activeNpc
              ? `<span class="badge badge-warn">Campanha: ${escapeHtml(activeNpc.name)}</span>`
              : `<select class="select" id="select-opp-deck" aria-label="Deck da IA">
                  ${ALL_DECKS.map((d) => `<option value="${d.id}" ${d.id === opponentDeckId ? 'selected' : ''}>IA: ${escapeHtml(d.name)}</option>`).join('')}
                </select>`
          }
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-duel">${activeNpc ? 'Reiniciar Duelo' : 'Novo Duelo'}</button>
          ${activeNpc ? '' : `<button type="button" class="btn btn-sm ${watchMode ? 'btn-warn' : ''}" id="btn-watch">${watchMode ? 'Parar' : 'Assistir'}</button><button type="button" class="btn btn-sm" id="btn-bot-test">Bot (12)</button>`}
        </div>
        <div class="arena-toolbar-group">
          <span class="dp-pill">${save.dp} DP</span>
          <a class="btn btn-sm" href="/mapa.html">Mapa RPG</a>
          <a class="btn btn-sm" href="/deck.html">Deck &amp; Pacotes</a>
          <a class="btn btn-sm" href="/">← Hub</a>
        </div>
      </div>

      <header class="hud-top">
        <div class="hud-player blue ${s.activePlayer === 'player' && !s.winner ? 'active-turn' : ''}">
          <div class="hud-avatar">VC</div>
          <div class="hud-info">
            <div class="hud-name-row">
              <span class="hud-name">${escapeHtml(ply.name)}</span>
              <span class="hud-lp-text">LP ${ply.lp}</span>
            </div>
            <div class="lp-bar-track"><div class="lp-bar-fill" style="width:${plyLpPct}%;"></div></div>
          </div>
        </div>

        <div class="turn-badge">
          <small>TURNO</small>
          <strong>${s.turn}</strong>
          ${trapsBlocked ? '<span class="pill-alert" style="margin-top:0.15rem;display:inline-block;">JINZO</span>' : ''}
        </div>

        <div class="hud-player red ${s.activePlayer === 'opponent' && !s.winner ? 'active-turn' : ''}">
          <div class="hud-avatar">${escapeHtml(activeNpc ? activeNpc.avatarTag : 'IA')}</div>
          <div class="hud-info">
            <div class="hud-name-row">
              <span class="hud-name">${escapeHtml(opp.name)}</span>
              <span class="hud-lp-text">LP ${opp.lp}</span>
            </div>
            <div class="lp-bar-track"><div class="lp-bar-fill" style="width:${oppLpPct}%;"></div></div>
          </div>
        </div>
      </header>

      <div class="arena-main">
        <aside class="md-left-col">
          ${renderInspector()}
          ${renderSideTabs()}
        </aside>

        <main class="arena-right">
          <div class="opp-hand-strip" title="Mão do oponente (${opp.hand.length})">
            ${oppHandHtml || '<span class="muted" style="font-size:0.74rem;">Oponente sem cartas na mão</span>'}
          </div>

          ${(() => {
            const promptHtml = renderPromptPanel();
            const overlayContent = [endBanner, infoBanner, errorBanner, promptHtml].filter(Boolean).join('');
            return overlayContent ? `<div class="arena-prompt-overlay">${overlayContent}</div>` : '';
          })()}

          <div class="mat-perspective">
            <div class="mat-plane">
              <!-- Oponente S/T -->
              <div class="mat-row">
                <div class="pile-box">
                  <span class="pile-label">Deck</span>
                  <span class="pile-count">${opp.deck.length}</span>
                </div>
                ${[4, 3, 2, 1, 0].map((i) => renderSTSlot('opponent', i)).join('')}
                <button type="button" class="pile-box mat-slot" data-side-tab="ban_opp" title="Ver banidas da IA">
                  <span class="pile-label">Ban</span>
                  <span class="pile-count">${opp.banished.length}</span>
                </button>
              </div>

              <!-- Oponente Monstros -->
              <div class="mat-row">
                <button type="button" class="pile-box mat-slot" data-side-tab="gy_opp" title="Ver Cemitério da IA">
                  <span class="pile-label">Cem.</span>
                  <span class="pile-count">${opp.graveyard.length}</span>
                </button>
                ${[4, 3, 2, 1, 0].map((i) => renderMonsterSlot('opponent', i)).join('')}
                ${renderFieldSlot('opponent')}
              </div>

              ${renderPhaseRibbon()}

              <!-- Jogador Monstros -->
              <div class="mat-row">
                ${renderFieldSlot('player')}
                ${[0, 1, 2, 3, 4].map((i) => renderMonsterSlot('player', i)).join('')}
                <button type="button" class="pile-box mat-slot" data-side-tab="ban_player" title="Ver suas Banidas">
                  <span class="pile-label">Ban</span>
                  <span class="pile-count">${ply.banished.length}</span>
                </button>
              </div>

              <!-- Jogador S/T -->
              <div class="mat-row">
                <button type="button" class="pile-box mat-slot" data-side-tab="gy_player" title="Ver seu Cemitério">
                  <span class="pile-label">Cem.</span>
                  <span class="pile-count">${ply.graveyard.length}</span>
                </button>
                ${[0, 1, 2, 3, 4].map((i) => renderSTSlot('player', i)).join('')}
                <div class="pile-box">
                  <span class="pile-label">Deck</span>
                  <span class="pile-count">${ply.deck.length}</span>
                </div>
              </div>
            </div>
          </div>

          ${renderContextualActions()}

          <div class="hand-fan">
            ${plyHandHtml || '<span class="muted" style="font-size:0.8rem;">Sem cartas na mão.</span>'}
          </div>
        </main>
      </div>
    </div>
  `;

  bindEvents();

  const logEl = app!.querySelector<HTMLPreElement>('#event-log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

function bindEvents(): void {
  const pSel = app!.querySelector<HTMLSelectElement>('#select-player-deck');
  pSel?.addEventListener('change', () => {
    playerDeckId = pSel.value;
  });

  const oSel = app!.querySelector<HTMLSelectElement>('#select-opp-deck');
  oSel?.addEventListener('change', () => {
    opponentDeckId = oSel.value;
  });

  app!.querySelector('#btn-new-duel')?.addEventListener('click', () => {
    startNewDuel(playerDeckId, opponentDeckId, false);
  });

  app!.querySelector('#btn-banner-restart')?.addEventListener('click', () => {
    startNewDuel(playerDeckId, opponentDeckId, watchMode);
  });

  app!.querySelector('#btn-watch')?.addEventListener('click', () => {
    if (!engine) return;
    if (watchMode) {
      watchMode = false;
      stopBotTimer();
      render();
    } else if (engine.state.winner) {
      startNewDuel(playerDeckId, opponentDeckId, true);
    } else {
      watchMode = true;
      render();
      scheduleBotStepIfNeeded();
    }
  });

  app!.querySelector('#btn-bot-test')?.addEventListener('click', () => {
    runBatchBotTest(12);
  });

  app!.querySelector('#btn-close-banner')?.addEventListener('click', () => {
    bannerMessage = null;
    render();
  });

  app!.querySelector('#btn-close-error')?.addEventListener('click', () => {
    uiError = null;
    render();
  });

  app!.querySelector('#btn-to-battle')?.addEventListener('click', () => {
    dispatchPlayerAction({ type: 'TO_BATTLE' });
  });

  app!.querySelector('#btn-to-main2')?.addEventListener('click', () => {
    dispatchPlayerAction({ type: 'TO_MAIN2' });
  });

  app!.querySelector('#btn-end-turn')?.addEventListener('click', () => {
    dispatchPlayerAction({ type: 'END_TURN' });
  });

  app!.querySelectorAll<HTMLElement>('[data-side-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      sideTab = el.dataset.sideTab as SideTab;
      render();
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-inspect-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = Number(el.dataset.inspectId);
      if (id) {
        inspectedCardId = id;
        render();
      }
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-hand-uid]').forEach((el) => {
    el.addEventListener('click', () => {
      const uid = el.dataset.handUid!;
      const cardId = Number(el.dataset.cardId);
      if (cardId) inspectedCardId = cardId;
      selection = { kind: 'hand', uid };
      render();
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-zone-kind]').forEach((el) => {
    el.addEventListener('click', () => {
      const kind = el.dataset.zoneKind;
      const slotIndex = Number(el.dataset.slot ?? -1);
      const cardId = Number(el.dataset.cardId);
      if (cardId) inspectedCardId = cardId;
      if (kind === 'player_monster') {
        selection = { kind: 'player_monster', slotIndex };
      } else if (kind === 'player_st') {
        selection = { kind: 'player_st', slotIndex };
      } else {
        selection = null;
      }
      render();
    });
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act;
      const uid = btn.dataset.uid ?? '';
      const slotIndex = Number(btn.dataset.slot ?? -1);
      switch (act) {
        case 'NORMAL_SUMMON':
          dispatchPlayerAction({ type: 'NORMAL_SUMMON', handUid: uid });
          break;
        case 'SET_MONSTER':
          dispatchPlayerAction({ type: 'SET_MONSTER', handUid: uid });
          break;
        case 'SPECIAL_SUMMON_HAND':
          dispatchPlayerAction({ type: 'SPECIAL_SUMMON_HAND', handUid: uid });
          break;
        case 'ACTIVATE_SPELL_HAND':
          dispatchPlayerAction({ type: 'ACTIVATE_SPELL_HAND', handUid: uid });
          break;
        case 'SET_SPELL_TRAP':
          dispatchPlayerAction({ type: 'SET_SPELL_TRAP', handUid: uid });
          break;
        case 'ACTIVATE_SET_ST':
          dispatchPlayerAction({ type: 'ACTIVATE_SET_ST', slotIndex });
          break;
        case 'ACTIVATE_MONSTER_EFFECT':
          dispatchPlayerAction({ type: 'ACTIVATE_MONSTER_EFFECT', slotIndex });
          break;
        case 'CHANGE_POSITION':
          dispatchPlayerAction({ type: 'CHANGE_POSITION', slotIndex });
          break;
        case 'FLIP_SUMMON':
          dispatchPlayerAction({ type: 'FLIP_SUMMON', slotIndex });
          break;
        case 'DECLARE_ATTACK':
          dispatchPlayerAction({ type: 'DECLARE_ATTACK', slotIndex });
          break;
      }
    });
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-prompt-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = engine?.state.pendingPrompt;
      if (!prompt) return;
      const optId = btn.dataset.promptOpt!;
      const cardId = Number(btn.dataset.cardId);
      if (cardId) inspectedCardId = cardId;

      if (prompt.maxSelect === 1) {
        dispatchPlayerAction({ type: 'PROMPT_SUBMIT', optionIds: [optId] });
      } else {
        if (promptSelection.includes(optId)) {
          promptSelection = promptSelection.filter((id) => id !== optId);
        } else if (promptSelection.length < prompt.maxSelect) {
          promptSelection = [...promptSelection, optId];
        }
        render();
      }
    });
  });

  app!.querySelector('#btn-prompt-confirm')?.addEventListener('click', () => {
    dispatchPlayerAction({ type: 'PROMPT_SUBMIT', optionIds: promptSelection });
  });

  app!.querySelector('#btn-prompt-cancel')?.addEventListener('click', () => {
    dispatchPlayerAction({ type: 'PROMPT_CANCEL' });
  });
}

async function bootstrap(): Promise<void> {
  render();
  try {
    const res = await fetch('/data/cards-fase1.json');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ao carregar /data/cards-fase1.json`);
    }
    const data = (await res.json()) as CardCatalog;
    catalog = data.cards;

    const save = loadProgress();
    const initialDeck = isValidCustomDeck(save.customDeck, catalog) ? CUSTOM_DECK_VALUE : 'mago';

    const params = new URLSearchParams(window.location.search);
    const botParam = params.get('bot');
    const npcParam = params.get('npc');
    cameFromMap = params.get('from') === 'mapa';
    activeNpc = npcParam ? (getNpcById(npcParam) ?? null) : null;

    startNewDuel(initialDeck, 'dragao', false, activeNpc ? undefined : 42);
    if (botParam === 'auto' && !activeNpc) {
      runBatchBotTest(12);
    }
  } catch (err) {
    app!.innerHTML = `
      <div class="arena-shell">
        <div class="banner banner-loss">
          Erro ao carregar o catálogo de cartas PT-BR: ${escapeHtml(String(err))}. Rode <code>npm run sync:cards</code> primeiro.
        </div>
      </div>
    `;
  }
}

void bootstrap();
