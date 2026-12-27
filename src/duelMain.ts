import './styles/base.css';
import {
  translateAttribute,
  translateCardType,
  translatePhase,
  translatePosition,
  translateRace,
} from './cards/labelsPt.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { chooseAiAction } from './duel/ai.ts';
import { ALL_DECKS, getDeckById } from './duel/decks.ts';
import { DuelEngine, getRequiredTributes } from './duel/engine.ts';
import type { DuelPromptKind, PlayerId } from './duel/types.ts';

type Selection =
  | { kind: 'hand'; uid: string }
  | { kind: 'player_monster'; slotIndex: number }
  | { kind: 'player_st'; slotIndex: number }
  | null;

type PileView = { owner: PlayerId; zone: 'gy' | 'banished' } | null;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em duelo.html');
}

let catalog: Record<number, CardDef> = {};
let engine: DuelEngine | null = null;
let playerDeckId = 'mago';
let opponentDeckId = 'dragao';
let watchMode = false;
let botTimer: number | null = null;
let selection: Selection = null;
let inspectedCardId: number | null = null;
let promptSelection: string[] = [];
let pileView: PileView = null;
let bannerMessage: { text: string; kind: 'win' | 'loss' | 'info' } | null = null;
let uiError: string | null = null;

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

function cardImageTag(def: CardDef, className: string, w: number, h: number): string {
  const src = def.images.small;
  if (!src) {
    return `<div class="${className}" aria-hidden="true"></div>`;
  }
  return `<img class="${className}" width="${w}" height="${h}" src="${escapeHtml(src)}" alt="${escapeHtml(def.name)}" loading="lazy" />`;
}

function startNewDuel(pDeckId: string, oDeckId: string, watch: boolean, seed?: number): void {
  stopBotTimer();
  playerDeckId = pDeckId;
  opponentDeckId = oDeckId;
  watchMode = watch;
  selection = null;
  promptSelection = [];
  pileView = null;
  bannerMessage = null;
  uiError = null;

  const pDeckDef = getDeckById(pDeckId);
  const oDeckDef = getDeckById(oDeckId);

  engine = new DuelEngine({
    catalog,
    playerDeck: pDeckDef.cards,
    opponentDeck: oDeckDef.cards,
    playerName: watch ? `IA 1 (${pDeckDef.name})` : `Você (${pDeckDef.name})`,
    opponentName: watch ? `IA 2 (${oDeckDef.name})` : `IA (${oDeckDef.name})`,
    seed: seed ?? Math.floor(Math.random() * 1_000_000),
    firstPlayer: 'player',
  });

  const firstHand = engine.state.players.player.hand[0];
  inspectedCardId = firstHand ? firstHand.cardId : null;

  render();
  scheduleBotStepIfNeeded();
}

function runBatchBotTest(games = 12): void {
  stopBotTimer();
  const deckA = getDeckById(playerDeckId);
  const deckB = getDeckById(opponentDeckId);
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
  const delay = watchMode ? 60 : 240;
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
  render();
  scheduleBotStepIfNeeded();
}

function renderInspector(cardId: number | null): string {
  if (cardId === null || !catalog[cardId]) {
    return `
      <h2>Inspetor de carta</h2>
      <p class="muted" style="margin: 0; font-size: 0.84rem;">
        Clique em uma carta da mão, do campo, do cemitério ou das banidas para ver a arte e a descrição em PT-BR.
      </p>
    `;
  }
  const card = catalog[cardId];
  const badges: string[] = [
    translateCardType(card.type, card.frameType, card.race),
  ];
  if (card.attribute) badges.push(translateAttribute(card.attribute));
  if (card.frameType !== 'spell' && card.frameType !== 'trap') {
    badges.push(translateRace(card.race));
  }
  if (card.level !== undefined) badges.push(`NV ${card.level}`);
  if (card.atk !== undefined && card.def !== undefined) {
    badges.push(`ATK ${card.atk} / DEF ${card.def}`);
  }

  return `
    <h2>Inspetor de carta</h2>
    <div class="inspector-header">
      ${cardImageTag(card, 'inspector-img', 112, 162)}
      <div style="min-width: 0;">
        <div style="font-size: 1rem; font-weight: 700;">${escapeHtml(card.name)}</div>
        <div class="muted" style="font-size: 0.72rem; margin-top: 0.15rem;">
          Código: ${card.id} • PT-BR
        </div>
        <div class="inspector-meta">
          ${badges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join('')}
        </div>
      </div>
    </div>
    <p class="inspector-desc">${escapeHtml(card.desc)}</p>
  `;
}

function renderMonsterRow(owner: PlayerId): string {
  const s = engine!.state;
  const p = s.players[owner];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;

  const cells = p.monsters.map((slot, idx) => {
    const label = `M${idx + 1}`;
    if (!slot) {
      return `
        <div class="zone">
          <div class="zone-title"><span>${label}</span></div>
          <span class="muted">—</span>
        </div>
      `;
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
      'zone',
      'zone-btn',
      'zone-occupied',
      isSelected ? 'zone-selected' : '',
      canAct ? 'zone-can-act' : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (isHidden) {
      return `
        <button type="button" class="${classes}" data-zone-kind="opp_monster" data-slot="${idx}">
          <div class="zone-title"><span>${label}</span><span>BAIXADA</span></div>
          <div class="zone-card-head">
            <div class="card-back">YUGI</div>
            <div class="zone-card-name">Monstro baixado</div>
          </div>
          <div class="zone-stats">Defesa (Baixada)</div>
        </button>
      `;
    }

    const def = engine!.getCard(slot.card.cardId);
    const effAtk = engine!.getEffectiveAtk(slot);
    const effDef = engine!.getEffectiveDef(slot);
    const baseAtk = def.atk ?? 0;
    const statClass = effAtk > baseAtk ? 'buffed' : effAtk < baseAtk ? 'nerfed' : '';
    const extraTags: string[] = [];
    if (slot.counters > 0) extraTags.push(`Cont:${slot.counters}`);
    if (slot.controlReturnsTo) extraTags.push('Temp');
    if (slot.hasAttacked) extraTags.push('Atacou');

    return `
      <button
        type="button"
        class="${classes}"
        data-zone-kind="${owner}_monster"
        data-slot="${idx}"
        data-card-id="${def.id}"
      >
        <div class="zone-title">
          <span>${label}</span>
          <span>${escapeHtml(translatePosition(slot.position))}</span>
        </div>
        <div class="zone-card-head">
          ${cardImageTag(def, 'zone-thumb', 34, 50)}
          <div class="zone-card-name">${escapeHtml(def.name)}</div>
        </div>
        <div class="zone-stats ${statClass}">
          ${effAtk}/${effDef}${extraTags.length ? ` • ${extraTags.join(' ')}` : ''}
        </div>
      </button>
    `;
  });

  cells.push(`
    <button
      type="button"
      class="zone zone-btn ${p.graveyard.length > 0 ? 'zone-occupied' : ''}"
      data-pile-owner="${owner}"
      data-pile-zone="gy"
    >
      <div class="zone-title"><span>Cemitério</span><span>${p.graveyard.length}</span></div>
      <div class="zone-card-name">${p.graveyard.length > 0 ? 'Ver cartas' : 'Vazio'}</div>
      <div class="zone-stats">Banidas: ${p.banished.length}</div>
    </button>
  `);

  return cells.join('');
}

function renderSTRow(owner: PlayerId): string {
  const s = engine!.state;
  const p = s.players[owner];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;

  const cells = p.spellsTraps.map((slot, idx) => {
    const label = `S${idx + 1}`;
    if (!slot) {
      return `
        <div class="zone">
          <div class="zone-title"><span>${label}</span></div>
          <span class="muted">—</span>
        </div>
      `;
    }

    const isHidden = owner === 'opponent' && !slot.faceUp && !watchMode;
    const isSelected =
      owner === 'player' && selection?.kind === 'player_st' && selection.slotIndex === idx;
    const canAct = avail !== null && avail.canActivateSetST.includes(idx);

    const classes = [
      'zone',
      'zone-btn',
      'zone-occupied',
      isSelected ? 'zone-selected' : '',
      canAct ? 'zone-can-act' : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (isHidden) {
      return `
        <div class="zone zone-occupied">
          <div class="zone-title"><span>${label}</span><span>BAIXADA</span></div>
          <div class="zone-card-head">
            <div class="card-back">M/A</div>
            <div class="zone-card-name">Carta baixada</div>
          </div>
          <div class="zone-stats">Magia/Armadilha</div>
        </div>
      `;
    }

    const def = engine!.getCard(slot.card.cardId);
    const statusText = slot.turnsRemaining !== undefined
      ? `Ativa (${slot.turnsRemaining}t)`
      : slot.equippedToUid
        ? 'Equipamento'
        : slot.linkedMonsterUid
          ? 'Vinculada'
          : translateRace(def.race);

    return `
      <button
        type="button"
        class="${classes}"
        data-zone-kind="${owner}_st"
        data-slot="${idx}"
        data-card-id="${def.id}"
      >
        <div class="zone-title">
          <span>${label}</span>
          <span>${slot.faceUp ? 'ATIVA' : 'BAIXADA'}</span>
        </div>
        <div class="zone-card-head">
          ${cardImageTag(def, 'zone-thumb', 34, 50)}
          <div class="zone-card-name">${escapeHtml(def.name)}</div>
        </div>
        <div class="zone-stats">${escapeHtml(statusText)}</div>
      </button>
    `;
  });

  // 6ª coluna: Magia de Campo + contagem Deck/Banidas
  const f = p.fieldSpell;
  if (f && (f.faceUp || owner === 'player' || watchMode)) {
    const fDef = engine!.getCard(f.card.cardId);
    cells.push(`
      <button
        type="button"
        class="zone zone-btn zone-occupied"
        data-zone-kind="${owner}_field"
        data-card-id="${fDef.id}"
      >
        <div class="zone-title"><span>Campo</span><span>${f.faceUp ? 'ATIVA' : 'SET'}</span></div>
        <div class="zone-card-head">
          ${cardImageTag(fDef, 'zone-thumb', 34, 50)}
          <div class="zone-card-name">${escapeHtml(fDef.name)}</div>
        </div>
        <div class="zone-stats">Deck: ${p.deck.length}</div>
      </button>
    `);
  } else {
    cells.push(`
      <div class="zone">
        <div class="zone-title"><span>Campo</span><span>${f ? 'SET' : '—'}</span></div>
        <div class="zone-card-name">${f ? 'Campo baixado' : 'Sem campo'}</div>
        <div class="zone-stats">Deck: ${p.deck.length}</div>
      </div>
    `);
  }

  return cells.join('');
}

function renderContextualActions(): string {
  if (!engine || watchMode || engine.state.winner || engine.state.pendingPrompt || !selection) {
    return '';
  }
  const avail = engine.getAvailableActions('player');
  const buttons: string[] = [];

  if (selection.kind === 'hand') {
    const uid = selection.uid;
    const inst = engine.state.players.player.hand.find((c) => c.uid === uid);
    if (!inst) return '';
    const def = engine.getCard(inst.cardId);
    const tribs = getRequiredTributes(def);
    const tribText = tribs > 0 ? ` (${tribs} tributo${tribs > 1 ? 's' : ''})` : '';

    if (avail.canSpecialSummonHand.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="SPECIAL_SUMMON_HAND" data-uid="${uid}">Invocação-Especial (ATK)</button>`);
    }
    if (avail.canSummon.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="NORMAL_SUMMON" data-uid="${uid}">Invocar em Ataque${tribText}</button>`);
    }
    if (avail.canSetMonster.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-sm" data-act="SET_MONSTER" data-uid="${uid}">Baixar em Defesa${tribText}</button>`);
    }
    if (avail.canActivateSpellHand.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_SPELL_HAND" data-uid="${uid}">Ativar Magia</button>`);
    }
    if (avail.canSetSpellTrap.includes(uid)) {
      buttons.push(`<button type="button" class="btn btn-sm" data-act="SET_SPELL_TRAP" data-uid="${uid}">Baixar Magia/Armadilha</button>`);
    }
    if (buttons.length === 0) {
      return `<div class="action-bar"><span class="muted">Nenhuma ação disponível para <strong>${escapeHtml(def.name)}</strong> agora.</span></div>`;
    }
    return `<div class="action-bar"><span class="muted"><strong>${escapeHtml(def.name)}</strong>:</span>${buttons.join('')}</div>`;
  }

  if (selection.kind === 'player_monster') {
    const idx = selection.slotIndex;
    const slot = engine.state.players.player.monsters[idx];
    if (!slot) return '';
    const def = engine.getCard(slot.card.cardId);
    if (avail.canAttack.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-danger btn-sm" data-act="DECLARE_ATTACK" data-slot="${idx}">Atacar</button>`);
    }
    if (avail.canActivateMonsterEffect.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_MONSTER_EFFECT" data-slot="${idx}">Ativar Efeito</button>`);
    }
    if (avail.canFlipSummon.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-ok btn-sm" data-act="FLIP_SUMMON" data-slot="${idx}">Invocação-Virar (ATK)</button>`);
    }
    if (avail.canChangePosition.includes(idx)) {
      const nextPos = slot.position === 'ATK' ? 'Defesa' : 'Ataque';
      buttons.push(`<button type="button" class="btn btn-sm" data-act="CHANGE_POSITION" data-slot="${idx}">Mudar para ${nextPos}</button>`);
    }
    if (buttons.length === 0) {
      return `<div class="action-bar"><span class="muted"><strong>${escapeHtml(def.name)}</strong> não tem ações disponíveis agora.</span></div>`;
    }
    return `<div class="action-bar"><span class="muted"><strong>${escapeHtml(def.name)}</strong> (M${idx + 1}):</span>${buttons.join('')}</div>`;
  }

  if (selection.kind === 'player_st') {
    const idx = selection.slotIndex;
    const slot = engine.state.players.player.spellsTraps[idx];
    if (!slot) return '';
    const def = engine.getCard(slot.card.cardId);
    if (avail.canActivateSetST.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_SET_ST" data-slot="${idx}">Ativar Carta Baixada</button>`);
    }
    if (buttons.length === 0) {
      return `<div class="action-bar"><span class="muted"><strong>${escapeHtml(def.name)}</strong> (S${idx + 1}) aguarda janela válida de ativação.</span></div>`;
    }
    return `<div class="action-bar"><span class="muted"><strong>${escapeHtml(def.name)}</strong> (S${idx + 1}):</span>${buttons.join('')}</div>`;
  }

  return '';
}

function renderPromptPanel(): string {
  const prompt = engine?.state.pendingPrompt;
  if (!prompt) {
    return `
      <section class="panel">
        <h2>Prompts do Motor</h2>
        <p class="subtitle" style="margin: 0;">
          Nenhum prompt pendente. Quando o motor exigir escolha (tributo, alvo, descarte, cemitério, busca ou resposta), os botões aparecem aqui.
        </p>
      </section>
    `;
  }

  if (prompt.player === 'opponent' && !watchMode) {
    return `
      <section class="panel prompt-panel">
        <h2>Oponente decidindo…</h2>
        <p class="subtitle" style="margin: 0;">${escapeHtml(prompt.title)}</p>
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
          ${cardDef ? cardImageTag(cardDef, 'zone-thumb', 34, 50) : ''}
          <div>
            <div style="font-weight: 600;">${escapeHtml(opt.label)}</div>
            ${opt.detail ? `<div class="muted" style="font-size: 0.72rem;">${escapeHtml(truncateText(opt.detail, 64))}</div>` : ''}
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="panel prompt-panel">
      <h2>Prompt: ${escapeHtml(prompt.title)}</h2>
      <p class="subtitle" style="margin: 0;">${escapeHtml(prompt.description)}</p>
      <div class="prompt-actions">${optsHtml}</div>
      <div class="prompt-actions">
        ${isMulti ? `<button type="button" class="btn btn-ok btn-sm" id="btn-prompt-confirm" ${canConfirmMulti ? '' : 'disabled'}>Confirmar seleção (${promptSelection.length}/${prompt.maxSelect})</button>` : ''}
        ${prompt.canCancel && !hasPassOption ? `<button type="button" class="btn btn-sm" id="btn-prompt-cancel">Cancelar</button>` : ''}
      </div>
    </section>
  `;
}

function renderPilePanel(): string {
  if (!pileView || !engine) return '';
  const ps = engine.state.players[pileView.owner];
  const list = pileView.zone === 'gy' ? ps.graveyard : ps.banished;
  const title = pileView.zone === 'gy' ? 'Cemitério' : 'Banidas';

  const items = list
    .slice()
    .reverse()
    .map((c) => {
      const def = engine!.getCard(c.cardId);
      return `
        <button type="button" class="prompt-option" data-card-id="${def.id}" style="width: 100%;">
          ${cardImageTag(def, 'zone-thumb', 34, 50)}
          <div>
            <div style="font-weight: 600;">${escapeHtml(def.name)}</div>
            <div class="muted" style="font-size: 0.7rem;">${escapeHtml(translateCardType(def.type, def.frameType, def.race))}</div>
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="panel">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; margin-bottom: 0.5rem;">
        <h2 style="margin: 0;">${title}: ${escapeHtml(ps.name)} (${list.length})</h2>
        <div style="display: flex; gap: 0.3rem;">
          <button type="button" class="btn btn-sm" data-switch-pile="${pileView.zone === 'gy' ? 'banished' : 'gy'}">
            Ver ${pileView.zone === 'gy' ? `Banidas (${ps.banished.length})` : `Cemitério (${ps.graveyard.length})`}
          </button>
          <button type="button" class="btn btn-sm" id="btn-close-pile">Fechar</button>
        </div>
      </div>
      <div class="gy-list">${items || `<span class="muted">Nenhuma carta em ${title}.</span>`}</div>
    </section>
  `;
}

function render(): void {
  if (!engine) {
    app!.innerHTML = `
      <div class="duel-shell">
        <div class="panel">Carregando catálogo 100% PT-BR…</div>
      </div>
    `;
    return;
  }

  const s = engine.state;
  const opp = s.players.opponent;
  const ply = s.players.player;
  const avail = !watchMode ? engine.getAvailableActions('player') : null;
  const trapsBlocked = engine.isTrapNegated();

  const endBanner = s.winner
    ? `
      <div class="banner ${s.winner === 'player' ? 'banner-win' : 'banner-loss'}">
        <span>${s.winner === 'player' ? 'Vitória!' : 'Derrota!'} ${escapeHtml(s.players[s.winner].name)} venceu — ${escapeHtml(s.winReason ?? '')}</span>
        <button type="button" class="btn btn-sm" id="btn-banner-restart">Jogar novamente</button>
      </div>
    `
    : '';

  const infoBanner = bannerMessage
    ? `<div class="banner banner-info"><span>${escapeHtml(bannerMessage.text)}</span><button type="button" class="btn btn-sm" id="btn-close-banner">Fechar</button></div>`
    : '';

  const errorBanner = uiError
    ? `<div class="banner banner-loss"><span>${escapeHtml(uiError)}</span><button type="button" class="btn btn-sm" id="btn-close-error">Fechar</button></div>`
    : '';

  const logText = s.log
    .slice(-90)
    .map((entry) => `[T${entry.turn} ${translatePhase(entry.phase)}] ${entry.text}`)
    .join('\n');

  const handHtml = ply.hand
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
      const extra =
        def.atk !== undefined && def.def !== undefined
          ? `NV ${def.level ?? 0} • ${def.atk}/${def.def}`
          : translateCardType(def.type, def.frameType, def.race);
      return `
        <button
          type="button"
          class="hand-card ${isSelected ? 'selected' : ''} ${canPlay ? 'can-play' : ''}"
          data-hand-uid="${c.uid}"
          data-card-id="${def.id}"
        >
          ${cardImageTag(def, 'zone-thumb', 34, 50)}
          <div style="min-width: 0;">
            <div style="font-weight: 600;">${escapeHtml(def.name)}</div>
            <small>${escapeHtml(extra)}</small>
          </div>
        </button>
      `;
    })
    .join('');

  app!.innerHTML = `
    <div class="duel-shell">
      <header class="duel-header">
        <div>
          <h1>Bancada de Duelo <span class="badge badge-ok">${Object.keys(catalog).length} cartas PT-BR</span></h1>
          <p class="subtitle">
            Motor próprio em TypeScript (Caminho B) • 4 decks temáticos • artes em cache local.
          </p>
        </div>
        <div class="duel-controls">
          <select class="select" id="select-player-deck" aria-label="Seu deck">
            ${ALL_DECKS.map((d) => `<option value="${d.id}" ${d.id === playerDeckId ? 'selected' : ''}>Você: ${escapeHtml(d.name)}</option>`).join('')}
          </select>
          <select class="select" id="select-opp-deck" aria-label="Deck do oponente">
            ${ALL_DECKS.map((d) => `<option value="${d.id}" ${d.id === opponentDeckId ? 'selected' : ''}>IA: ${escapeHtml(d.name)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-primary" id="btn-new-duel">Novo Duelo</button>
          <button type="button" class="btn ${watchMode ? 'btn-warn' : ''}" id="btn-watch">
            ${watchMode ? 'Parar Assistir' : 'Assistir (Bot vs Bot)'}
          </button>
          <button type="button" class="btn" id="btn-bot-test">Bot de Teste (12)</button>
          <a class="btn" href="/">← Hub</a>
        </div>
      </header>

      ${endBanner}
      ${infoBanner}
      ${errorBanner}

      <section class="duel-status">
        <div class="player-bar ${s.activePlayer === 'opponent' && !s.winner ? 'active-turn' : ''}">
          <div>
            <strong>${escapeHtml(opp.name)}</strong>
            <div class="subtitle">Mão: ${opp.hand.length} • Deck: ${opp.deck.length} • GY: ${opp.graveyard.length} • Ban: ${opp.banished.length}</div>
          </div>
          <span class="lp ${opp.lp <= 2000 ? 'low' : ''}">${opp.lp} LP</span>
        </div>

        <div class="turn-pill">
          TURNO ${s.turn} • ${escapeHtml(translatePhase(s.phase).toUpperCase())}
          ${trapsBlocked ? '<div style="margin-top:0.25rem;"><span class="pill-alert">Jinzo: Armadilhas bloqueadas</span></div>' : ''}
          ${avail && !s.winner && !s.pendingPrompt ? `
            <div class="phase-controls" style="justify-content: center;">
              ${avail.canToBattle ? '<button type="button" class="btn btn-danger btn-sm" id="btn-to-battle">Batalha</button>' : ''}
              ${avail.canToMain2 ? '<button type="button" class="btn btn-sm" id="btn-to-main2">Principal 2</button>' : ''}
              ${avail.canEndTurn ? '<button type="button" class="btn btn-warn btn-sm" id="btn-end-turn">Passar Turno</button>' : ''}
            </div>
          ` : ''}
        </div>

        <div class="player-bar ${s.activePlayer === 'player' && !s.winner ? 'active-turn' : ''}">
          <div>
            <strong>${escapeHtml(ply.name)}</strong>
            <div class="subtitle" style="white-space: nowrap;">
              Mão: ${ply.hand.length} • Deck: ${ply.deck.length} • GY: ${ply.graveyard.length}${ply.normalSummonUsed ? ' • Inv. usada' : ''}
            </div>
          </div>
          <span class="lp ${ply.lp <= 2000 ? 'low' : ''}">${ply.lp} LP</span>
        </div>
      </section>

      <div class="duel-layout">
        <main class="board">
          ${renderPromptPanel()}

          <section class="panel field-side">
            <div class="field-side-label">
              <span>Campo do Oponente</span>
              <span class="field-extras">
                ${opp.wabokuActive ? '<span class="badge badge-ok">Waboku</span>' : ''}
                ${opp.kuribohActive ? '<span class="badge badge-ok">Kuriboh</span>' : ''}
              </span>
            </div>
            <div class="zone-row">${renderSTRow('opponent')}</div>
            <div class="zone-row">${renderMonsterRow('opponent')}</div>
          </section>

          <section class="panel field-side">
            <div class="field-side-label">
              <span>Seu Campo</span>
              <span class="field-extras">
                ${ply.wabokuActive ? '<span class="badge badge-ok">Waboku</span>' : ''}
                ${ply.kuribohActive ? '<span class="badge badge-ok">Kuriboh</span>' : ''}
              </span>
            </div>
            <div class="zone-row">${renderMonsterRow('player')}</div>
            <div class="zone-row">${renderSTRow('player')}</div>
          </section>

          <section class="panel">
            <h2>Sua Mão (${ply.hand.length})</h2>
            <div class="hand-row">${handHtml || '<span class="muted">Sem cartas na mão.</span>'}</div>
            ${renderContextualActions()}
          </section>
        </main>

        <aside class="sidebar">
          <section class="panel">${renderInspector(inspectedCardId)}</section>
          ${renderPilePanel()}
          <section class="panel">
            <h2>Log de Eventos</h2>
            <pre class="log-box" id="event-log">${escapeHtml(logText)}</pre>
          </section>
        </aside>
      </div>
    </div>
  `;

  bindEvents();

  const logEl = app!.querySelector<HTMLPreElement>('#event-log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

function bindEvents(): void {
  const pDeckSel = app!.querySelector<HTMLSelectElement>('#select-player-deck');
  pDeckSel?.addEventListener('change', () => {
    playerDeckId = pDeckSel.value;
  });

  const oDeckSel = app!.querySelector<HTMLSelectElement>('#select-opp-deck');
  oDeckSel?.addEventListener('change', () => {
    opponentDeckId = oDeckSel.value;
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

  app!.querySelector('#btn-close-pile')?.addEventListener('click', () => {
    pileView = null;
    render();
  });

  app!.querySelector<HTMLButtonElement>('[data-switch-pile]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    if (pileView) {
      pileView = { owner: pileView.owner, zone: btn.dataset.switchPile as 'gy' | 'banished' };
      render();
    }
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

  app!.querySelectorAll<HTMLElement>('[data-pile-owner]').forEach((el) => {
    el.addEventListener('click', () => {
      pileView = {
        owner: el.dataset.pileOwner as PlayerId,
        zone: (el.dataset.pileZone as 'gy' | 'banished') ?? 'gy',
      };
      render();
    });
  });

  app!.querySelectorAll<HTMLElement>('.gy-list [data-card-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const cardId = Number(el.dataset.cardId);
      if (cardId) {
        inspectedCardId = cardId;
        render();
      }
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

    const params = new URLSearchParams(window.location.search);
    const botParam = params.get('bot');

    startNewDuel('mago', 'dragao', false, 42);
    if (botParam === 'auto') {
      runBatchBotTest(12);
    }
  } catch (err) {
    app!.innerHTML = `
      <div class="duel-shell">
        <div class="banner banner-loss">
          Erro ao carregar o catálogo de cartas PT-BR: ${escapeHtml(String(err))}. Rode <code>npm run sync:cards</code> primeiro.
        </div>
      </div>
    `;
  }
}

void bootstrap();
