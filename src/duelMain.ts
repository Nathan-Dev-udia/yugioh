import './styles/base.css';
import './styles/duelBoard.css';
import {
  translateAttribute,
  translateCardType,
  translateRace,
} from './cards/labelsPt.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { chooseAiAction } from './duel/ai.ts';
import { getOverLimit } from './duel/deckRules.ts';
import { FREE_DECKS, getDeckById } from './duel/decks.ts';
import { isFusionCard } from './duel/fusions.ts';
import { DuelEngine, getRequiredTributes, isFieldSpell } from './duel/engine.ts';
import { captureBoardSnapshot, playDuelStartSplash, playTransitionFx } from './duel/fx.ts';
import { createPuzzleEngine, getPuzzle, PUZZLES, puzzleFlag, type PuzzleDef } from './duel/puzzles.ts';
import { playSummonScene, preloadScenes } from './duel/summonScene.ts';
import { getNpcById, type NpcDuelistDef } from './duel/npcs.ts';
import { adaptDeck, buildEntrantDeck, getCup, getEntrant, getRivalId, toCupNpc, type TournamentRun } from './duel/tournament.ts';
import { isSoundMuted, playClick, toggleSoundMuted } from './duel/sound.ts';
import { openCurtain } from './game/curtain.ts';
import { drawFace, startDuelBackdrop } from './game/duelBackdrop.ts';
import { closeDuelEnd, showDuelEnd } from './game/duelEndScene.ts';
import { MusicPlayer } from './game/music.ts';
import { duelTrack } from './game/musicData.ts';
import {
  evaluateTutorialStep,
  getTutorialModule,
  TUTORIAL_MODULES,
  type TutorialKind,
  type TutorialStepInfo,
} from './duel/tutorial.ts';
import { NPC_APPEARANCES } from './world/npcAppearances.ts';
import type { DuelAction, DuelPrompt, DuelPromptKind, PlayerId } from './duel/types.ts';
import {
  isValidCustomDeck,
  loadProgress,
  leaveDuelNote,
  markStoryFlag,
  recordDuelResult,
  recordNpcVictory,
  activeExtra,
  validateExtraDeck,
  recordTournamentDraw,
  recordTournamentDuel,
} from './game/progress.ts';
import type { Appearance } from './character/appearance.ts';
import { openOnline, type OnlineSession } from './online/lobby.ts';
import { actorOf } from './online/view.ts';

type Selection =
  | { kind: 'hand'; uid: string }
  | { kind: 'player_monster'; slotIndex: number }
  | { kind: 'player_st'; slotIndex: number }
  | null;

type PileView = 'gy_player' | 'gy_opp' | 'ban_player' | 'ban_opp';

const CUSTOM_DECK_VALUE = '__custom__';
const CARD_CAVEIRA_INVOCADA = 70781055;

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
let pendingPlacement: { handUid: string; zoneKind: 'monster' | 'st' | 'field'; slotIndex: number } | null = null;
let inspectedCardId: number | null = null;
let promptSelection: string[] = [];
let openPile: PileView | null = null;
let bannerMessage: { text: string; kind: 'win' | 'loss' | 'info' } | null = null;
let uiError: string | null = null;
let rewardRecorded = false;
let lastRewardDp: number | null = null;
let lastEarnedBadge: string | null = null;
let activeNpc: NpcDuelistDef | null = null;
/** Partida de torneio: deck, adversário e sorteio vêm da chave guardada no save */
let cupRun: TournamentRun | null = null;
let lastPrize: string | null = null;
/** Desafio de um turno: mesa pronta, sem baralho e sem próximo turno */
let puzzle: PuzzleDef | null = null;
/** Quantas dicas já foram abertas; continuam abertas ao recomeçar */
let hintsShown = 0;
let cameFromMap = false;
let endTimer: number | null = null;
/** Rostos no placar; sem eles, ficam as iniciais */
const faces: { player?: string; opponent?: string } = {};
const music = new MusicPlayer();
/** Duelo contra outra pessoa; `null` nos duelos contra o computador */
let online: OnlineSession | null = null;

// Estado dos 3 tutoriais práticos
let tutorialMode = false;
let tutorialSelectOpen = false;
let tutorialKind: TutorialKind = 'board';
let tutorialWelcomeDismissed = false;
let tutorialOpenedGy = false;
let tutorialTributeSummoned = false;
let tutorialAttackCompleted = false;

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

/**
 * Deck do jogador, ou `null` se não der para usar. Um deck salvo antes da lista de limitadas
 * tem as cópias a mais trocadas só para o duelo; `note` explica a troca.
 */
function getPlayerDeck(): { cards: number[]; extra: number[]; note: string | null } | null {
  const data = loadProgress();
  const { customDeck, collection } = data;
  const fusions = activeExtra(data);
  // Um Deck Adicional com problema fica de fora, sem impedir o duelo
  const usable = validateExtraDeck(fusions, catalog, collection).length === 0 ? fusions : [];
  if (isValidCustomDeck(customDeck, catalog)) return { cards: [...customDeck], extra: usable, note: null };
  const extra = getOverLimit(customDeck);
  const swap = extra.length > 0 ? adaptDeck(customDeck, { allows: () => true }, catalog, collection) : null;
  if (!swap || !isValidCustomDeck(swap.cards, catalog)) return null;
  const names = (ids: number[]): string => [...new Set(ids)].map((id) => catalog[id].name).join(', ');
  return {
    cards: swap.cards,
    extra: usable,
    note: `Seu deck passa do limite de cópias. Só neste duelo, saíram: ${names(swap.out)}.${swap.in.length > 0 ? ` Entraram: ${names(swap.in)}.` : ''} Ajuste em Editar Deck.`,
  };
}

function getDeckChoice(choiceId: string): { name: string; cards: number[]; extra?: number[] } {
  if (choiceId === CUSTOM_DECK_VALUE) {
    const own = getPlayerDeck();
    if (own) return { name: 'Meu Deck', cards: own.cards, extra: own.extra };
  }
  const def = getDeckById(choiceId);
  return { name: def.name, cards: def.cards, extra: def.extra };
}

function checkAndRecordReward(): void {
  if (!engine || online || watchMode || tutorialMode || rewardRecorded || !engine.state.winner) return;
  rewardRecorded = true;
  const result = engine.state.winner;
  const won = result === 'player';
  if (puzzle) {
    // Só a primeira solução vale prêmio, e desafio não entra na conta de vitórias
    const { dp, cardId } = puzzle.reward;
    const isNew = won && !loadProgress().storyFlags.includes(puzzleFlag(puzzle));
    if (isNew) markStoryFlag(puzzleFlag(puzzle), { dp, cardIds: cardId ? [cardId] : [] });
    lastRewardDp = isNew ? dp : null;
    lastPrize = isNew && cardId ? catalog[cardId].name : null;
    return;
  }
  if (cupRun && result === 'draw') {
    cupRun = recordTournamentDraw();
  } else if (cupRun && result !== 'draw') {
    const res = recordTournamentDuel(won, engine.state.players[result].lp);
    lastRewardDp = res.rewardDp;
    lastPrize = res.prize;
    lastEarnedBadge = null;
  } else if (activeNpc && won) {
    const res = recordNpcVictory(activeNpc);
    lastRewardDp = res.rewardDp;
    lastEarnedBadge = res.earnedBadge;
    lastPrize = res.isFirstClear ? (activeNpc.gift?.label ?? null) : null;
    if (res.isFirstClear) leaveDuelNote({ npcId: activeNpc.id, rewardDp: res.rewardDp, badge: res.earnedBadge });
  } else {
    const res = recordDuelResult(result);
    lastRewardDp = res.rewardDp;
    lastEarnedBadge = null;
  }
}

/** Quem marca o lugar da quadra no mapa: os duelos de torneio acontecem ali */
const COURT_NPC = 'novato-leo';

/** O mapa do café: é lá que a mesa dos desafios fica */
const PUZZLE_ZONE = 'cafe-porto';

function startPuzzle(next: PuzzleDef): void {
  if (puzzle !== next) {
    puzzle = next;
    hintsShown = 0;
    faces.opponent = undefined;
    window.history.replaceState(null, '', `/duelo.html?desafio=${next.id}${cameFromMap ? '&from=mapa' : ''}`);
    void drawFace(NPC_APPEARANCES[next.author.id])
      .then((url) => {
        if (puzzle !== next) return;
        faces.opponent = url;
        render();
      })
      .catch((err: unknown) => console.warn(err));
  }
  startNewDuel(playerDeckId, opponentDeckId, false, 1);
}

/** Tempo para ver o golpe final no tabuleiro antes de trocar de cena */
const END_SCENE_DELAY_MS = 1300;

function resetEndScene(): void {
  if (endTimer !== null) window.clearTimeout(endTimer);
  endTimer = null;
  closeDuelEnd();
}

function scheduleEndScene(): void {
  if (!engine?.state.winner || endTimer !== null) return;
  const s = engine.state;
  endTimer = window.setTimeout(() => {
    const save = loadProgress();
    const won = s.winner === 'player';
    const draw = s.winner === 'draw';
    if (online) {
      showDuelEnd({
        title: draw ? 'Empate' : won ? 'Vitória!' : 'Derrota',
        won,
        draw,
        reason: s.winReason ?? '',
        npc: null,
        nodeId: save.currentNodeId,
        appearance: online.look(),
        turn: s.turn,
        lp: s.players.player.lp,
        rewardDp: null,
        totalDp: save.dp,
        badge: null,
        exit: { label: 'Sair da sala', href: '/duelo.html?online' },
        againLabel: 'Voltar à sala',
        onAgain: () => {
          playClick();
          online?.backToRoom();
        },
      });
      return;
    }
    if (puzzle) {
      const solved = puzzle;
      const { author } = solved;
      const flags = save.storyFlags;
      const next = PUZZLES.find((p) => !flags.includes(puzzleFlag(p)));
      showDuelEnd({
        title: won ? 'Desafio resolvido!' : 'Ainda não foi desta vez',
        won,
        reason: s.winReason ?? '',
        npc: { id: author.id, name: author.name, nodeId: PUZZLE_ZONE, quotePlayerWin: author.onWin, quotePlayerLose: author.onLose },
        prize: lastPrize,
        nodeId: PUZZLE_ZONE,
        appearance: save.player?.appearance ?? null,
        turn: null,
        lp: s.players.player.lp,
        rewardDp: lastRewardDp,
        totalDp: save.dp,
        badge: null,
        exit: cameFromMap ? { label: 'Voltar ao café', href: '/mapa.html' } : { label: 'Voltar ao menu', href: '/' },
        againLabel: !won ? 'Recomeçar' : next ? `Próximo: ${next.title}` : 'Jogar de novo',
        onAgain: () => {
          playClick();
          startPuzzle(won && next ? next : solved);
        },
      });
      return;
    }
    showDuelEnd({
      title: watchMode ? 'Fim de duelo' : draw ? 'Empate' : won ? (cupRun?.round === 1 ? 'A copa é sua!' : 'Vitória!') : 'Derrota',
      won: won || watchMode,
      draw,
      reason: watchMode && s.winner !== 'draw' ? `${s.players[s.winner!].name} venceu. ${s.winReason ?? ''}` : (s.winReason ?? ''),
      npc: activeNpc,
      place: cupRun || activeNpc?.resident ? COURT_NPC : undefined,
      prize: lastPrize,
      nodeId: save.currentNodeId,
      appearance: save.player?.appearance ?? null,
      turn: s.turn,
      lp: s.players.player.lp,
      rewardDp: lastRewardDp,
      totalDp: save.dp,
      badge: lastEarnedBadge,
      exit: tutorialMode
        ? { label: 'Outros tutoriais', href: `/duelo.html?tutorial=select${cameFromMap ? '&from=mapa' : ''}` }
        : cupRun
          ? { label: 'Ver a chave', href: '/mapa.html' }
        : cameFromMap || activeNpc
          ? { label: 'Voltar ao mapa', href: '/mapa.html' }
          : { label: 'Voltar ao menu', href: '/' },
      againLabel: cupRun ? (draw ? 'Jogar outra' : null) : watchMode ? 'Assistir outro' : won ? 'Duelar de novo' : 'Tentar de novo',
      onAgain: () => {
        playClick();
        startNewDuel(playerDeckId, opponentDeckId, watchMode, cupRun?.seeds[cupRun.round]);
      },
    });
  }, END_SCENE_DELAY_MS);
}

function checkTutorialProgress(): void {
  if (!engine || !tutorialMode) return;
  const s = engine.state;
  if (!tutorialTributeSummoned && tutorialKind === 'cards') {
    if (s.players.player.monsters.some((m) => m?.card.cardId === CARD_CAVEIRA_INVOCADA)) {
      tutorialTributeSummoned = true;
    }
  }
  if (!tutorialAttackCompleted && tutorialKind === 'combat') {
    const anyAttacked = s.players.player.monsters.some((m) => m !== null && m.hasAttacked);
    if (s.turn >= 3 && (anyAttacked || s.players.opponent.lp < 8000)) {
      tutorialAttackCompleted = true;
    }
  }
}

function resetTutorialFlags(): void {
  tutorialWelcomeDismissed = false;
  tutorialOpenedGy = false;
  tutorialTributeSummoned = false;
  tutorialAttackCompleted = false;
}

function applyEquippedCosmetics(): void {
  const save = loadProgress();
  document.body.dataset.playmat = save.equippedPlaymat;
  document.body.dataset.sleeve = save.equippedSleeve;
}

function startNewDuel(
  pDeckId: string,
  oDeckId: string,
  watch: boolean,
  seed?: number,
  skipSplash = false,
): void {
  stopBotTimer();
  resetEndScene();
  applyEquippedCosmetics();
  playerDeckId = pDeckId;
  opponentDeckId = oDeckId;
  watchMode = watch;
  selection = null;
  pendingPlacement = null;
  promptSelection = [];
  openPile = null;
  bannerMessage = null;
  uiError = null;
  rewardRecorded = false;
  lastRewardDp = null;
  lastEarnedBadge = null;
  lastPrize = null;

  if (puzzle) {
    engine = createPuzzleEngine(puzzle, catalog, loadProgress().player?.name ?? 'Você');
    const { player, opponent } = engine.state.players;
    const cards = [...player.hand, ...[...player.monsters, ...opponent.monsters].flatMap((m) => (m ? [m.card] : []))];
    preloadScenes(cards.map((c) => catalog[c.cardId].images.small ?? '').filter(Boolean));
    inspectedCardId = player.hand[0]?.cardId ?? null;
    render();
    return;
  }

  if (tutorialMode) {
    resetTutorialFlags();
  }

  const tutMod = tutorialMode ? getTutorialModule(tutorialKind) : null;
  const pDeck: { name: string; cards: number[]; extra?: number[] } = tutMod
    ? { name: 'Aprendiz', cards: tutMod.playerDeck }
    : cupRun
      ? { name: 'Deck da copa', cards: cupRun.deck, extra: cupRun.extra }
    : getDeckChoice(pDeckId);
  const oDeck: { name: string; cards: number[]; extra?: number[] } = tutMod
    ? { name: tutMod.instructorName, cards: tutMod.oppDeck }
    : activeNpc
      ? { name: activeNpc.name, cards: activeNpc.deckCards, extra: activeNpc.deckExtra }
      : getDeckChoice(oDeckId);

  if (!tutMod && !cupRun && pDeckId === CUSTOM_DECK_VALUE) {
    const note = getPlayerDeck()?.note;
    if (note) bannerMessage = { text: note, kind: 'info' };
  }

  preloadScenes([...new Set([...pDeck.cards, ...oDeck.cards])].map((id) => catalog[id]?.images.small ?? '').filter(Boolean));
  engine = new DuelEngine({
    catalog,
    playerDeck: pDeck.cards,
    opponentDeck: oDeck.cards,
    playerExtra: pDeck.extra,
    opponentExtra: oDeck.extra,
    playerName: tutMod
      ? 'Você (Aprendiz)'
      : watch
        ? `IA 1 (${pDeck.name})`
        : `${loadProgress().player?.name ?? 'Você'} (${pDeck.name})`,
    opponentName: tutMod
      ? tutMod.instructorName
      : activeNpc
        ? `${activeNpc.name} (${activeNpc.title})`
        : watch
          ? `IA 2 (${oDeck.name})`
          : `IA (${oDeck.name})`,
    seed: seed ?? (tutMod ? 777 : Math.floor(Math.random() * 1_000_000)),
    firstPlayer: 'player',
    skipShuffle: Boolean(tutMod),
  });

  const firstHand = engine.state.players.player.hand[0];
  inspectedCardId = firstHand ? firstHand.cardId : null;

  render();
  if (!watch && !tutorialSelectOpen && !skipSplash) showStartSplash();
  scheduleBotStepIfNeeded();
}

function showStartSplash(): void {
  if (!engine) return;
  playDuelStartSplash(escapeHtml(engine.state.players.player.name), escapeHtml(engine.state.players.opponent.name));
}

function startTutorial(kind: TutorialKind): void {
  tutorialMode = true;
  tutorialSelectOpen = false;
  tutorialKind = kind;
  startNewDuel(playerDeckId, opponentDeckId, false, 777);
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
    SELECT_EFFECT: 0,
    RESPONSE_WINDOW: 0,
  };

  for (let i = 1; i <= games; i++) {
    const sim = new DuelEngine({
      catalog,
      playerDeck: deckA.cards,
      opponentDeck: deckB.cards,
      playerExtra: deckA.extra,
      opponentExtra: deckB.extra,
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
    else if (sim.state.winner === 'opponent') winsB += 1;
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

/** Quando perguntar se o jogador quer responder à ativação de uma carta */
const CHAIN_ASK_KEY = 'yugi_perguntar_respostas';
let askEveryChain = window.localStorage.getItem(CHAIN_ASK_KEY) === 'sempre';

/** Ativação que não atinge o jogador, com o aviso em "só se me afeta": passa sozinho. */
function isQuietChain(): boolean {
  const prompt = engine?.state.pendingPrompt;
  return !askEveryChain && prompt?.player === 'player' && prompt.context.type === 'CHAIN_RESPONSE' && !prompt.context.threat;
}

function getActorNeedingBot(): PlayerId | null {
  if (!engine || engine.state.winner || tutorialSelectOpen) return null;
  const actor = actorOf(engine.state);
  if (online) return isQuietChain() ? actor : null;
  if (watchMode || isQuietChain()) return actor;
  return actor === 'opponent' ? 'opponent' : null;
}

function scheduleBotStepIfNeeded(turnJustChanged = false, extraDelayMs = 0): void {
  stopBotTimer();
  const botActor = getActorNeedingBot();
  if (!botActor) return;
  const delay = !watchMode && isQuietChain() ? Math.max(120, extraDelayMs) : watchMode ? Math.max(180, extraDelayMs) : Math.max(turnJustChanged ? 1550 : 780, extraDelayMs);
  botTimer = window.setTimeout(() => {
    botTimer = null;
    if (!engine) return;
    const actorNow = getActorNeedingBot();
    if (!actorNow) return;
    const act: DuelAction = !watchMode && isQuietChain() ? { type: 'PROMPT_SUBMIT', optionIds: ['PASS'] } : chooseAiAction(engine, actorNow);
    if (online?.role() === 'guest') return online.sendAction(act);
    const table = engine;
    commitChange(() => {
      const res = table.dispatch(act);
      if (!res.ok) {
        uiError = `Erro da IA (${actorNow}): ${res.error}`;
        console.error(uiError, act);
      }
      return res.ok;
    });
    online?.broadcast();
  }, delay);
}

/**
 * Aplica uma mudança na mesa, redesenha, anima o que mudou e chama o computador se for a vez dele.
 * `change` devolve `false` quando nada mudou.
 */
function commitChange(change: () => boolean | void): void {
  if (!engine) return;
  const prevTurn = engine.state.turn;
  const prevActive = engine.state.activePlayer;
  const snap = captureBoardSnapshot(app!, engine.state);
  if (change() === false) {
    render();
    return;
  }
  selection = null;
  pendingPlacement = null;
  promptSelection = [];
  openPile = null;
  checkTutorialProgress();
  checkAndRecordReward();
  render();
  const fxResult = playTransitionFx(app!, snap, engine.state, catalog);
  if (fxResult.activatedCardId && fxResult.activatedCardId !== inspectedCardId) {
    inspectedCardId = fxResult.activatedCardId;
    const leftCol = app!.querySelector<HTMLElement>('.md-left-col');
    if (leftCol) leftCol.innerHTML = renderInspector();
  }
  const turnChanged = engine.state.turn !== prevTurn || engine.state.activePlayer !== prevActive;
  scheduleBotStepIfNeeded(turnChanged, fxResult.showcaseMs);
}

function dispatchPlayerAction(action: Parameters<DuelEngine['dispatch']>[0]): void {
  if (!engine) return;
  uiError = null;
  if (online) {
    if (engine.state.winner || actorOf(engine.state) !== 'player') return;
    if (online.role() === 'guest') {
      selection = null;
      pendingPlacement = null;
      promptSelection = [];
      openPile = null;
      online.sendAction(action);
      render();
      return;
    }
  }
  if (puzzle && action.type === 'END_TURN') {
    // Não existe próximo turno: encerrar é desistir desta tentativa
    engine.state.winner = 'opponent';
    engine.state.winReason = `O turno acabou e ${puzzle.author.name} ainda tem ${engine.state.players.opponent.lp} LP.`;
    render();
    return;
  }
  const table = engine;
  commitChange(() => {
    const res = table.dispatch(action);
    if (!res.ok) uiError = res.error ?? 'Ação inválida.';
    return res.ok;
  });
  if (!uiError) online?.broadcast();
}

interface DropZones {
  monsters: Set<number>;
  sts: Set<number>;
  field: boolean;
}

function getValidDropZones(): DropZones {
  const empty: DropZones = { monsters: new Set(), sts: new Set(), field: false };
  if (!engine || watchMode || engine.state.winner || engine.state.pendingPrompt || selection?.kind !== 'hand') {
    return empty;
  }
  const uid = selection.uid;
  const inst = engine.state.players.player.hand.find((c) => c.uid === uid);
  if (!inst) return empty;
  const def = engine.getCard(inst.cardId);
  const avail = engine.getAvailableActions('player');

  const canPlayMonster =
    avail.canSummon.includes(uid) ||
    avail.canSetMonster.includes(uid) ||
    avail.canSpecialSummonHand.includes(uid);
  if (canPlayMonster) {
    const plyMonsters = engine.state.players.player.monsters;
    let added = false;
    for (let i = 0; i < 5; i++) {
      if (plyMonsters[i] === null) {
        empty.monsters.add(i);
        added = true;
      }
    }
    if (!added && getRequiredTributes(def) > 0) {
      for (let i = 0; i < 5; i++) empty.monsters.add(i);
    }
    return empty;
  }

  const canPlayST = avail.canActivateSpellHand.includes(uid) || avail.canSetSpellTrap.includes(uid);
  if (canPlayST) {
    if (isFieldSpell(def)) {
      empty.field = true;
    } else {
      const plyST = engine.state.players.player.spellsTraps;
      for (let i = 0; i < 5; i++) {
        if (plyST[i] === null) empty.sts.add(i);
      }
    }
  }
  return empty;
}

function handleDropZoneClick(zoneKind: 'monster' | 'st' | 'field', slotIndex: number): void {
  if (!engine || selection?.kind !== 'hand') return;
  const uid = selection.uid;
  const avail = engine.getAvailableActions('player');
  const preferred = slotIndex >= 0 ? slotIndex : undefined;

  if (zoneKind === 'monster') {
    const options: Parameters<DuelEngine['dispatch']>[0][] = [];
    if (avail.canSpecialSummonHand.includes(uid)) options.push({ type: 'SPECIAL_SUMMON_HAND', handUid: uid, slotIndex: preferred });
    if (avail.canSummon.includes(uid)) options.push({ type: 'NORMAL_SUMMON', handUid: uid, slotIndex: preferred });
    if (avail.canSetMonster.includes(uid)) options.push({ type: 'SET_MONSTER', handUid: uid, slotIndex: preferred });
    if (options.length === 1) {
      dispatchPlayerAction(options[0]);
      return;
    }
    if (options.length > 1) {
      playClick();
      pendingPlacement = { handUid: uid, zoneKind: 'monster', slotIndex };
      render();
    }
    return;
  }

  const options: Parameters<DuelEngine['dispatch']>[0][] = [];
  if (avail.canActivateSpellHand.includes(uid)) options.push({ type: 'ACTIVATE_SPELL_HAND', handUid: uid, slotIndex: preferred });
  if (avail.canSetSpellTrap.includes(uid)) options.push({ type: 'SET_SPELL_TRAP', handUid: uid, slotIndex: preferred });
  if (options.length === 1) {
    dispatchPlayerAction(options[0]);
    return;
  }
  if (options.length > 1) {
    playClick();
    pendingPlacement = { handUid: uid, zoneKind, slotIndex };
    render();
  }
}

const SVG_ICON_SWORD =
  '<svg class="pos-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>';
const SVG_ICON_SHIELD =
  '<svg class="pos-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/></svg>';
const SVG_ICON_SPARK =
  '<svg class="pos-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2z"/></svg>';
const SVG_ICON_SET =
  '<svg class="pos-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M9.5 12h5"/></svg>';

function renderPlacementChooser(): string {
  if (!engine || !pendingPlacement) return '';
  const { handUid, zoneKind, slotIndex } = pendingPlacement;
  const inst = engine.state.players.player.hand.find((c) => c.uid === handUid);
  if (!inst) return '';
  const def = engine.getCard(inst.cardId);
  const avail = engine.getAvailableActions('player');
  const tribs = getRequiredTributes(def);
  const tribTag = tribs > 0 ? `<span class="pos-trib">${tribs} trib.</span>` : '';
  const zoneTag =
    zoneKind === 'field'
      ? 'CAMPO'
      : zoneKind === 'monster'
        ? `M${slotIndex + 1}`
        : `S${slotIndex + 1}`;
  const artSrc = escapeHtml(def.images.small ?? '');
  const subType = translateRace(def.race);

  const cards: string[] = [];
  if (zoneKind === 'monster') {
    if (avail.canSpecialSummonHand.includes(handUid)) {
      cards.push(`
        <button type="button" class="pos-choice special" data-act="SPECIAL_SUMMON_HAND" data-uid="${handUid}" data-slot="${slotIndex}">
          <div class="pos-preview">
            <img class="pos-card upright" src="${artSrc}" alt="" />
          </div>
          <span class="pos-label">${SVG_ICON_SPARK}ESPECIAL</span>
          <span class="pos-sub">ATK ${def.atk ?? 0}</span>
        </button>
      `);
    }
    if (avail.canSummon.includes(handUid)) {
      cards.push(`
        <button type="button" class="pos-choice atk" data-act="NORMAL_SUMMON" data-uid="${handUid}" data-slot="${slotIndex}">
          <div class="pos-preview">
            <img class="pos-card upright" src="${artSrc}" alt="" />
          </div>
          <span class="pos-label">${SVG_ICON_SWORD}ATAQUE</span>
          <span class="pos-sub">ATK ${def.atk ?? 0} ${tribTag}</span>
        </button>
      `);
    }
    if (avail.canSetMonster.includes(handUid)) {
      cards.push(`
        <button type="button" class="pos-choice def" data-act="SET_MONSTER" data-uid="${handUid}" data-slot="${slotIndex}">
          <div class="pos-preview">
            <img class="pos-card sideways" src="/assets/card-back.jpg" alt="" />
          </div>
          <span class="pos-label">${SVG_ICON_SHIELD}DEFESA</span>
          <span class="pos-sub">DEF ${def.def ?? 0} ${tribTag}</span>
        </button>
      `);
    }
  } else {
    if (avail.canActivateSpellHand.includes(handUid)) {
      cards.push(`
        <button type="button" class="pos-choice activate" data-act="ACTIVATE_SPELL_HAND" data-uid="${handUid}" data-slot="${slotIndex}">
          <div class="pos-preview">
            <img class="pos-card upright" src="${artSrc}" alt="" />
          </div>
          <span class="pos-label">${SVG_ICON_SPARK}ATIVAR</span>
          <span class="pos-sub">${escapeHtml(subType)}</span>
        </button>
      `);
    }
    if (avail.canSetSpellTrap.includes(handUid)) {
      cards.push(`
        <button type="button" class="pos-choice set-st" data-act="SET_SPELL_TRAP" data-uid="${handUid}" data-slot="${slotIndex}">
          <div class="pos-preview">
            <img class="pos-card upright" src="/assets/card-back.jpg" alt="" />
          </div>
          <span class="pos-label">${SVG_ICON_SET}BAIXAR</span>
          <span class="pos-sub">Virada p/ baixo</span>
        </button>
      `);
    }
  }

  return `
    <section class="placement-chooser" role="dialog" aria-label="Escolher posição da carta">
      <header class="placement-chooser-head">
        <div class="placement-chooser-title">
          <strong>${escapeHtml(def.name)}</strong>
          <span class="placement-zone-tag">${escapeHtml(zoneTag)}</span>
        </div>
        <button type="button" class="placement-close-btn" id="btn-cancel-placement" title="Cancelar" aria-label="Cancelar">×</button>
      </header>
      <div class="pos-choices-row">
        ${cards.join('')}
      </div>
    </section>
  `;
}

const SVG_PLATE_AXE =
  '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><rect x="7" y="4" width="2" height="11" rx="0.6" fill="#9c6428" stroke="#3a1e08" stroke-width="0.6"/><path d="M7.5 3.5C5.5 2 2.5 2.5 2 5.5c-.3 1.8.8 3.2 2.5 3.2 1.2 0 2.3-.7 3-1.8z" fill="#5ec8ff" stroke="#184e86" stroke-width="0.8"/><path d="M8.5 3.5C10.5 2 13.5 2.5 14 5.5c.3 1.8-.8 3.2-2.5 3.2-1.2 0-2.3-.7-3-1.8z" fill="#5ec8ff" stroke="#184e86" stroke-width="0.8"/></svg>';
const SVG_PLATE_SHIELD =
  '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M8 1.5l5.5 2v4.6c0 3.3-2.3 5.5-5.5 6.6-3.2-1.1-5.5-3.3-5.5-6.6V3.5L8 1.5z" fill="#7c3aed" stroke="#2e1065" stroke-width="0.9"/><path d="M8 2.8v10.3M3.6 7h8.8" stroke="#f5f3ff" stroke-width="1.3"/></svg>';

function renderPileDeck(owner: PlayerId, count: number): string {
  const pileKey = owner === 'player' ? 'player_deck' : 'opp_deck';
  const extra = engine!.state.players[owner].extraDeck.length;
  const title = (owner === 'player' ? `Seu Deck (${count})` : `Deck do oponente (${count})`) + (extra ? ` • Deck Adicional (${extra})` : '');
  return `
    <div class="pile-box pile-deck-slot ${count === 0 ? 'empty' : ''}" data-pile="${pileKey}" title="${title}">
      <div class="pile-deck-card">
        <span class="pile-deck-count">${count}</span>
      </div>
      ${extra ? `<span class="pile-extra">+${extra} Fusão</span>` : ''}
    </div>
  `;
}

function renderPileGy(owner: PlayerId): string {
  const list = engine!.state.players[owner].graveyard;
  const pileKey = owner === 'player' ? 'player_gy' : 'opp_gy';
  const openKey: PileView = owner === 'player' ? 'gy_player' : 'gy_opp';
  const topCard = list.length > 0 ? engine!.getCard(list[list.length - 1].cardId) : null;
  const title = owner === 'player' ? `Ver seu Cemitério (${list.length})` : `Ver Cemitério do oponente (${list.length})`;
  if (!topCard) {
    return `
      <button type="button" class="pile-box mat-slot pile-gy empty" data-pile="${pileKey}" data-open-pile="${openKey}" title="${title}">
        <span class="pile-count">0</span>
        <span class="pile-label">Cem.</span>
      </button>
    `;
  }
  return `
    <button type="button" class="pile-box mat-slot pile-gy" data-pile="${pileKey}" data-open-pile="${openKey}" title="${title}">
      <div class="pile-gy-card">
        <img class="pile-gy-img" width="54" height="78" src="${escapeHtml(topCard.images.small ?? '')}" alt="${escapeHtml(topCard.name)}" />
        <span class="pile-gy-num">${list.length}</span>
      </div>
    </button>
  `;
}

function renderPileBan(owner: PlayerId): string {
  const list = engine!.state.players[owner].banished;
  const pileKey = owner === 'player' ? 'player_ban' : 'opp_ban';
  const openKey: PileView = owner === 'player' ? 'ban_player' : 'ban_opp';
  const title = owner === 'player' ? `Ver suas Banidas (${list.length})` : `Ver Banidas do oponente (${list.length})`;
  return `
    <button type="button" class="pile-box mat-slot pile-ban" data-pile="${pileKey}" data-open-pile="${openKey}" title="${title}">
      <span class="pile-ban-glyph" aria-hidden="true">☒</span>
      <span class="pile-count" style="font-size:0.86rem;">${list.length}</span>
      <span class="pile-label">Ban</span>
    </button>
  `;
}

function renderLevelOrbs(level: number): string {
  const safe = Math.max(0, Math.min(12, level));
  const orbs = Array.from({ length: safe })
    .map(() => '<span class="level-orb" aria-hidden="true">★</span>')
    .join('');
  return `
    <div class="level-orbs" title="Nível ${safe} (estrelas laranjas)">
      ${orbs}
      <span class="level-num">Nv. ${safe}</span>
    </div>
  `;
}

let lastMousePos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let targetArrowListenersBound = false;

interface BoardTargetMap {
  monsters: Map<string, string>; // `${owner}:${slotIndex}` -> optId
  sts: Map<string, string>;      // `${owner}:${slotIndex}` -> optId
  fields: Map<PlayerId, string>; // owner -> optId
  directAttackOptId: string | null;
  kind: 'attack' | 'spell';
}

function isBoardTargetPrompt(prompt: DuelPrompt | null | undefined): boolean {
  if (!prompt || prompt.player !== 'player' || watchMode || prompt.maxSelect !== 1) return false;
  if (prompt.kind === 'SELECT_ATTACK_TARGET') return true;
  if (prompt.kind !== 'SELECT_MONSTER_TARGET' && prompt.kind !== 'SELECT_ST_TARGET') return false;
  const nonPass = prompt.options.filter((o) => !o.isPass);
  if (nonPass.length === 0) return false;
  return nonPass.every((o) => o.owner !== undefined && (o.zoneIndex !== undefined || o.isFieldSpell));
}

function getBoardTargetMap(prompt: DuelPrompt | null | undefined): BoardTargetMap | null {
  if (!isBoardTargetPrompt(prompt) || !prompt) return null;
  const map: BoardTargetMap = {
    monsters: new Map(),
    sts: new Map(),
    fields: new Map(),
    directAttackOptId: null,
    kind: prompt.kind === 'SELECT_ATTACK_TARGET' ? 'attack' : 'spell',
  };
  for (const opt of prompt.options) {
    if (opt.isPass) continue;
    if (opt.isDirectAttack) {
      map.directAttackOptId = opt.id;
      continue;
    }
    if (!opt.owner) continue;
    if (opt.isFieldSpell) {
      map.fields.set(opt.owner, opt.id);
    } else if (opt.zoneIndex !== undefined) {
      if (prompt.kind === 'SELECT_ST_TARGET') {
        map.sts.set(`${opt.owner}:${opt.zoneIndex}`, opt.id);
      } else {
        map.monsters.set(`${opt.owner}:${opt.zoneIndex}`, opt.id);
      }
    }
  }
  return map;
}

function getTargetingOriginRect(prompt: DuelPrompt): DOMRect | null {
  if (prompt.kind === 'SELECT_ATTACK_TARGET' && prompt.context.type === 'ATTACK_TARGET') {
    const slotEl = app!.querySelector<HTMLElement>(
      `[data-zone-kind="player_monster"][data-slot="${prompt.context.attackerSlot}"]`,
    );
    if (slotEl) return slotEl.getBoundingClientRect();
  }
  if (prompt.context.type === 'EQUIP_TARGET') {
    const stEl = app!.querySelector<HTMLElement>(
      `[data-zone-kind="player_st"][data-slot="${prompt.context.spellSlotIndex}"]`,
    );
    if (stEl) return stEl.getBoundingClientRect();
  }
  const activeSpell = app!.querySelector<HTMLElement>('[data-zone-kind="player_st"]');
  if (activeSpell) return activeSpell.getBoundingClientRect();
  const actionBar = app!.querySelector<HTMLElement>('.arena-actions');
  return actionBar ? actionBar.getBoundingClientRect() : null;
}

function getTargetingSvg(): SVGSVGElement {
  let svg = document.getElementById('targeting-svg-layer') as SVGSVGElement | null;
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'targeting-svg-layer';
    svg.setAttribute('class', 'targeting-svg-layer');
    document.body.appendChild(svg);
  }
  return svg;
}

function drawTargetingCurve(): void {
  const prompt = engine?.state.pendingPrompt;
  const svg = document.getElementById('targeting-svg-layer') as SVGSVGElement | null;
  if (!isBoardTargetPrompt(prompt) || !prompt) {
    if (svg) svg.innerHTML = '';
    return;
  }
  const origin = getTargetingOriginRect(prompt);
  if (!origin) return;

  const targetSvg = getTargetingSvg();
  const x1 = origin.left + origin.width / 2;
  const y1 = origin.top + origin.height / 2;
  const x2 = lastMousePos.x;
  const y2 = lastMousePos.y;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 10) {
    targetSvg.innerHTML = '';
    return;
  }
  const arch = Math.min(75, Math.max(20, dist * 0.18));
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 - arch;

  const isAttack = prompt.kind === 'SELECT_ATTACK_TARGET';
  const stroke = isAttack ? '#ff6169' : '#4ee4ff';
  const glow = isAttack ? 'rgba(255, 82, 92, 0.75)' : 'rgba(78, 228, 255, 0.75)';
  const markerId = isAttack ? 'arrow-attack' : 'arrow-spell';

  targetSvg.innerHTML = `
    <defs>
      <marker id="${markerId}" markerUnits="userSpaceOnUse" markerWidth="18" markerHeight="16" refX="14" refY="8" orient="auto">
        <polygon points="0 2, 16 8, 0 14, 4 8" fill="${stroke}" />
      </marker>
    </defs>
    <circle cx="${x1}" cy="${y1}" r="6" fill="${stroke}" opacity="0.9" />
    <path
      d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}"
      fill="none"
      stroke="${stroke}"
      stroke-width="4"
      stroke-linecap="round"
      stroke-dasharray="9 6"
      marker-end="url(#${markerId})"
      style="filter: drop-shadow(0 0 6px ${glow});"
    />
  `;
}

function syncTargetingArrow(): void {
  if (!targetArrowListenersBound) {
    targetArrowListenersBound = true;
    window.addEventListener('mousemove', (e) => {
      lastMousePos = { x: e.clientX, y: e.clientY };
      if (isBoardTargetPrompt(engine?.state.pendingPrompt)) {
        drawTargetingCurve();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isBoardTargetPrompt(engine?.state.pendingPrompt) && engine?.state.pendingPrompt?.canCancel) {
        dispatchPlayerAction({ type: 'PROMPT_CANCEL' });
      }
    });
    window.addEventListener('contextmenu', (e) => {
      if (isBoardTargetPrompt(engine?.state.pendingPrompt) && engine?.state.pendingPrompt?.canCancel) {
        e.preventDefault();
        dispatchPlayerAction({ type: 'PROMPT_CANCEL' });
      }
    });
  }
  drawTargetingCurve();
}

function renderTributePill(level: number): string {
  const req = level >= 7 ? 2 : level >= 5 ? 1 : 0;
  if (req === 0) return '<span class="tribute-pill none">Sem tributo</span>';
  if (req === 1) return '<span class="tribute-pill one">⚡ 1 Tributo</span>';
  return '<span class="tribute-pill two">⚡ 2 Tributos</span>';
}

function renderInspector(): string {
  if (inspectedCardId === null || !catalog[inspectedCardId]) {
    return `
      <div class="md-inspector">
        <div class="md-stat-box">
          <div class="md-card-name">Inspetor de Carta</div>
          <div class="md-card-desc">Clique em qualquer carta do campo, da mão, do cemitério ou das banidas para ampliar a arte e ler todos os detalhes em PT-BR.</div>
        </div>
      </div>
    `;
  }
  const c = catalog[inspectedCardId];
  const isMonster = c.frameType !== 'spell' && c.frameType !== 'trap';
  const kindClass =
    c.frameType === 'spell'
      ? 'spell'
      : c.frameType === 'trap'
        ? 'trap'
        : c.frameType === 'normal'
          ? 'normal'
          : 'effect';

  return `
    <div class="md-inspector">
      <div class="md-card-art-wrap">
        <img class="md-card-art" width="190" height="276" src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" />
      </div>
      <div class="md-stat-box">
        <div class="md-stat-top">
          <span class="card-kind-pill ${kindClass}">
            ${escapeHtml(isMonster ? (c.attribute ? translateAttribute(c.attribute) : 'MONSTRO') : c.frameType === 'spell' ? 'MAGIA' : 'ARMADILHA')}
          </span>
          <span class="muted" style="font-size:0.68rem;">${escapeHtml(translateRace(c.race))}</span>
        </div>
        ${isMonster ? `${renderLevelOrbs(c.level ?? 0)}<div class="tribute-row">${isFusionCard(c.id) ? '<span class="tribute-pill none">Fusão</span>' : renderTributePill(c.level ?? 0)}</div>` : ''}
        ${isMonster ? `<div class="md-atkdef"><span>⚔ ATK ${c.atk ?? 0}</span><span>🛡 DEF ${c.def ?? 0}</span></div>` : ''}
        <div class="md-card-name">${escapeHtml(c.name)}</div>
        <div class="md-card-type">[${escapeHtml(isMonster ? `${translateRace(c.race)} / ${translateCardType(c.type, c.frameType, c.race)}` : translateCardType(c.type, c.frameType, c.race))}]</div>
        <div class="md-card-desc">${escapeHtml(c.desc)}</div>
      </div>
    </div>
  `;
}

function renderPileViewer(): string {
  if (!openPile || !engine) return '';
  const s = engine.state;
  const owner: PlayerId = openPile === 'gy_player' || openPile === 'ban_player' ? 'player' : 'opponent';
  const isGy = openPile === 'gy_player' || openPile === 'gy_opp';
  const list = isGy ? s.players[owner].graveyard : s.players[owner].banished;
  const title = isGy
    ? owner === 'player'
      ? `Seu Cemitério (${list.length})`
      : `Cemitério do Oponente (${list.length})`
    : owner === 'player'
      ? `Suas Banidas (${list.length})`
      : `Banidas do Oponente (${list.length})`;

  const itemsHtml =
    list.length > 0
      ? list
          .slice()
          .reverse()
          .map((c) => {
            const def = engine!.getCard(c.cardId);
            return `
              <button type="button" class="prompt-option ${def.id === inspectedCardId ? 'picked' : ''}" data-inspect-id="${def.id}" style="width:100%; padding:0.32rem 0.48rem;">
                <img width="32" height="47" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" style="border-radius:3px;" />
                <div style="min-width:0;">
                  <div style="font-size:0.78rem; font-weight:700;">${escapeHtml(def.name)}</div>
                  <div class="muted" style="font-size:0.68rem;">${escapeHtml(translateCardType(def.type, def.frameType, def.race))}</div>
                </div>
              </button>
            `;
          })
          .join('')
      : '<p class="muted" style="font-size:0.8rem; margin:0.4rem 0;">Nenhuma carta aqui ainda.</p>';

  return `
    <section class="pile-viewer">
      <div class="pile-viewer-head">
        <h2>${escapeHtml(title)}</h2>
        <button type="button" class="btn btn-sm" id="btn-close-pile">Fechar</button>
      </div>
      <div class="pile-viewer-list">${itemsHtml}</div>
    </section>
  `;
}

function renderTutorialPicker(): string {
  if (!tutorialSelectOpen) return '';
  return `
    <section class="tutorial-picker">
      <div class="pile-viewer-head">
        <h2>Escolha um Tutorial Prático</h2>
        ${cameFromMap ? '<a class="btn btn-sm" href="/mapa.html">← Voltar ao mapa</a>' : '<a class="btn btn-sm" href="/">← Menu</a>'}
      </div>
      <p class="subtitle" style="margin:0 0 0.5rem;">
        Aprenda na prática com instruções douradas indicando onde clicar, animações e som:
      </p>
      <div class="tutorial-picker-grid">
        ${TUTORIAL_MODULES.map(
          (mod) => `
            <button type="button" class="tutorial-pick-card" data-start-tutorial="${mod.id}">
              <span class="tutorial-pick-icon" aria-hidden="true">${mod.icon}</span>
              <strong>${escapeHtml(mod.title)}</strong>
              <small>${escapeHtml(mod.subtitle)}</small>
              <p>${escapeHtml(mod.summary)}</p>
              <span class="tutorial-pick-cta">Começar →</span>
            </button>
          `,
        ).join('')}
      </div>
    </section>
  `;
}

function renderMonsterSlot(
  owner: PlayerId,
  idx: number,
  dropZones: DropZones,
  targetMap: BoardTargetMap | null,
): string {
  const s = engine!.state;
  const slot = s.players[owner].monsters[idx];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;
  const isDrop = owner === 'player' && dropZones.monsters.has(idx);
  const isChosen =
    isDrop &&
    pendingPlacement?.zoneKind === 'monster' &&
    pendingPlacement.slotIndex === idx;
  const targetOptId = targetMap?.monsters.get(`${owner}:${idx}`) ?? null;
  const targetClass = targetOptId
    ? targetMap?.kind === 'attack'
      ? 'targetable-attack'
      : 'targetable-spell'
    : '';

  if (!slot) {
    if (isDrop) {
      return `
        <button
          type="button"
          class="mat-slot valid-drop ${isChosen ? 'drop-chosen' : ''}"
          data-drop-zone="monster"
          data-drop-slot="${idx}"
          title="Colocar monstro em M${idx + 1}"
        >
          <span class="mat-slot-tag">M${idx + 1}</span>
          <span class="drop-plus">+</span>
        </button>
      `;
    }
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
    canAct && !isDrop && !targetOptId ? 'can-act' : '',
    isDrop ? 'valid-drop' : '',
    isChosen ? 'drop-chosen' : '',
    targetClass,
  ]
    .filter(Boolean)
    .join(' ');

  if (isHidden) {
    return `
      <button
        type="button"
        class="${classes}"
        data-zone-kind="opp_monster"
        data-slot="${idx}"
        data-card-uid="${slot.card.uid}"
        ${targetOptId ? `data-target-opt-id="${escapeHtml(targetOptId)}"` : ''}
      >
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
  const lv = def.level ?? 0;

  // Carta baixada mostra o verso; o nome fica na dica e a carta inteira no inspetor, ao clicar.
  const faceDown = slot.position === 'SET';
  const isAtkPos = slot.position === 'ATK';
  const atkCls = [isAtkPos ? 'active' : 'dim', statClass].filter(Boolean).join(' ');
  const defCls = !isAtkPos ? 'active' : 'dim';

  return `
    <button
      type="button"
      class="${classes}"
      data-zone-kind="${owner}_monster"
      data-slot="${idx}"
      data-card-id="${def.id}"
      data-card-uid="${slot.card.uid}"
      ${isDrop ? `data-drop-zone="monster" data-drop-slot="${idx}"` : ''}
      ${targetOptId ? `data-target-opt-id="${escapeHtml(targetOptId)}"` : ''}
      title="${escapeHtml(def.name)} (Nv. ${lv} • ATK ${effAtk} / DEF ${effDef})"
    >
      <span class="mat-slot-tag">M${idx + 1}</span>
      ${corner ? `<span class="mat-corner-tag">${corner}</span>` : ''}
      ${
        faceDown
          ? '<div class="mat-card-back mat-card-rot"></div>'
          : `<img class="mat-card-img ${rotClass}" width="54" height="78" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" />`
      }
      ${faceDown ? '' : `<span class="mat-stat-plate">
        ${lv > 0 ? `<span class="plate-lv">${lv}</span>` : '<span class="plate-lv-spacer"></span>'}
        <span class="plate-nums">
          <span class="plate-line ${atkCls}">${effAtk}</span>
          <span class="plate-line ${defCls}">${effDef}</span>
        </span>
        <span class="plate-icons">
          ${SVG_PLATE_AXE}
          ${SVG_PLATE_SHIELD}
        </span>
      </span>`}
    </button>
  `;
}

function renderSTSlot(
  owner: PlayerId,
  idx: number,
  dropZones: DropZones,
  targetMap: BoardTargetMap | null,
): string {
  const s = engine!.state;
  const slot = s.players[owner].spellsTraps[idx];
  const avail = owner === 'player' && !watchMode ? engine!.getAvailableActions('player') : null;
  const isDrop = owner === 'player' && dropZones.sts.has(idx);
  const isChosen =
    isDrop &&
    pendingPlacement?.zoneKind === 'st' &&
    pendingPlacement.slotIndex === idx;
  const targetOptId = targetMap?.sts.get(`${owner}:${idx}`) ?? null;
  const targetClass = targetOptId ? 'targetable-spell' : '';

  if (!slot) {
    if (isDrop) {
      return `
        <button
          type="button"
          class="mat-slot valid-drop ${isChosen ? 'drop-chosen' : ''}"
          data-drop-zone="st"
          data-drop-slot="${idx}"
          title="Colocar carta em S${idx + 1}"
        >
          <span class="mat-slot-tag">S${idx + 1}</span>
          <span class="drop-plus">+</span>
        </button>
      `;
    }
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
    canAct && !targetOptId ? 'can-act' : '',
    targetClass,
  ]
    .filter(Boolean)
    .join(' ');

  if (isHidden) {
    return `
      <div class="${classes}" data-card-uid="${slot.card.uid}" ${targetOptId ? `data-target-opt-id="${escapeHtml(targetOptId)}"` : ''}>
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
          : '';

  return `
    <button
      type="button"
      class="${classes}"
      data-zone-kind="${owner}_st"
      data-slot="${idx}"
      data-card-id="${def.id}"
      data-card-uid="${slot.card.uid}"
      ${targetOptId ? `data-target-opt-id="${escapeHtml(targetOptId)}"` : ''}
      title="${escapeHtml(def.name)}"
    >
      <span class="mat-slot-tag">S${idx + 1}</span>
      ${badge ? `<span class="mat-corner-tag">${badge}</span>` : ''}
      ${
        slot.faceUp
          ? `<img class="mat-card-img" width="54" height="78" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" />`
          : '<div class="mat-card-back"></div>'
      }
    </button>
  `;
}

function renderFieldSlot(
  owner: PlayerId,
  dropZones: DropZones,
  targetMap: BoardTargetMap | null,
): string {
  const f = engine!.state.players[owner].fieldSpell;
  const isDrop = owner === 'player' && dropZones.field;
  const isChosen = isDrop && pendingPlacement?.zoneKind === 'field';
  const dropAttrs = isDrop ? `data-drop-zone="field" data-drop-slot="-1"` : '';
  const dropCls = `${isDrop ? 'valid-drop' : ''} ${isChosen ? 'drop-chosen' : ''}`;
  const targetOptId = targetMap?.fields.get(owner) ?? null;
  const targetCls = targetOptId ? 'targetable-spell' : '';
  const targetAttrs = targetOptId ? `data-target-opt-id="${escapeHtml(targetOptId)}"` : '';

  if (!f) {
    if (isDrop) {
      return `
        <button type="button" class="pile-box mat-slot pile-field ${dropCls}" ${dropAttrs} title="Colocar Magia de Campo">
          <span class="drop-plus">+</span>
          <span class="pile-label">Campo</span>
        </button>
      `;
    }
    return `
      <div class="pile-box pile-field">
        <span class="pile-field-glyph" aria-hidden="true">✦</span>
        <span class="pile-label">Campo</span>
      </div>
    `;
  }
  if (!f.faceUp && owner === 'opponent' && !watchMode) {
    return `
      <div class="pile-box pile-field ${targetCls}" data-card-uid="${f.card.uid}" ${targetAttrs}>
        <span class="pile-label">Campo</span>
        <span class="pile-count" style="font-size:0.75rem;">SET</span>
      </div>
    `;
  }
  const fDef = engine!.getCard(f.card.cardId);
  const isSelected = owner === 'player' && selection?.kind === 'player_st' && selection.slotIndex === -1;
  const canAct =
    owner === 'player' && !watchMode && !targetOptId && engine!.getAvailableActions('player').canActivateSetST.includes(-1);
  return `
    <button
      type="button"
      class="pile-box mat-slot occupied pile-field ${dropCls} ${targetCls} ${isSelected ? 'selected' : ''} ${canAct ? 'can-act' : ''}"
      data-zone-kind="${owner}_field"
      data-card-id="${fDef.id}"
      data-card-uid="${f.card.uid}"
      ${dropAttrs}
      ${targetAttrs}
      title="${escapeHtml(fDef.name)}"
    >
      ${
        f.faceUp
          ? `<img class="mat-card-img" width="48" height="70" src="${escapeHtml(fDef.images.small ?? '')}" alt="${escapeHtml(fDef.name)}" style="width:48px;height:70px;" />`
          : '<div class="mat-card-back" style="width:48px;height:70px;"></div>'
      }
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
      <span class="phase-sep" aria-hidden="true">▸</span>
      ${chip('SP', false)}
      <span class="phase-sep" aria-hidden="true">▸</span>
      ${chip('MP1', phase === 'MAIN1')}
      <span class="phase-sep" aria-hidden="true">▸</span>
      ${chip('BP', phase === 'BATTLE', avail?.canToBattle ? 'btn-to-battle' : undefined, 'Entrar na Fase de Batalha')}
      <span class="phase-sep" aria-hidden="true">▸</span>
      ${chip('MP2', phase === 'MAIN2', avail?.canToMain2 ? 'btn-to-main2' : undefined, 'Ir para Fase Principal 2')}
      <span class="phase-sep" aria-hidden="true">▸</span>
      ${chip('EP', phase === 'END', avail?.canEndTurn ? 'btn-end-turn' : undefined, 'Passar Turno')}
    </div>
  `;
}

function renderContextualActions(): string {
  if (!engine || watchMode || engine.state.winner || engine.state.pendingPrompt || !selection) {
    return `<div class="arena-actions arena-actions-idle"></div>`;
  }
  if (selection.kind === 'hand') {
    // Cartas da mão usam os espaços verdes do campo — sem faixa redundante de ações
    return `<div class="arena-actions arena-actions-idle"></div>`;
  }
  const avail = engine.getAvailableActions('player');
  const buttons: string[] = [];
  let label = '';

  if (selection.kind === 'player_monster') {
    const idx = selection.slotIndex;
    const slot = engine.state.players.player.monsters[idx];
    if (!slot) return `<div class="arena-actions arena-actions-idle"></div>`;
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
    // Índice -1 = Magia de Campo
    const slot = idx === -1 ? engine.state.players.player.fieldSpell : engine.state.players.player.spellsTraps[idx];
    if (!slot) return `<div class="arena-actions arena-actions-idle"></div>`;
    label = engine.getCard(slot.card.cardId).name;
    if (avail.canActivateSetST.includes(idx)) {
      buttons.push(`<button type="button" class="btn btn-primary btn-sm" data-act="ACTIVATE_SET_ST" data-slot="${idx}">Ativar Carta</button>`);
    }
  }

  if (buttons.length === 0) {
    return `<div class="arena-actions arena-actions-idle"></div>`;
  }

  return `
    <div class="arena-actions">
      <strong style="font-size:0.8rem; color:#ffe08a;">${escapeHtml(label)}:</strong>
      ${buttons.join('')}
    </div>
  `;
}

function isPreviewBeforeConfirmPrompt(prompt: DuelPrompt): boolean {
  return (
    prompt.maxSelect === 1 &&
    (prompt.kind === 'SELECT_GY_CARD' ||
      prompt.kind === 'SELECT_DECK_CARD' ||
      prompt.kind === 'SELECT_HAND_DISCARD' ||
      prompt.kind === 'SELECT_TRIBUTES')
  );
}

function findPromptSourceCard(prompt: DuelPrompt): CardDef | null {
  const cards = Object.values(catalog).sort((a, b) => b.name.length - a.name.length);
  for (const c of cards) {
    if (prompt.title.startsWith(c.name)) {
      return c;
    }
  }
  if (prompt.context.type === 'NORMAL_SUMMON_TRIBUTE') {
    const inst = engine?.state.players[prompt.player].hand.find(
      (h) => h.uid === (prompt.context as { handUid: string }).handUid,
    );
    if (inst && catalog[inst.cardId]) return catalog[inst.cardId];
  }
  return null;
}

function renderPromptPanel(): string {
  const prompt = engine?.state.pendingPrompt;
  if (!prompt || isBoardTargetPrompt(prompt) || (!watchMode && isQuietChain())) return '';

  if (prompt.player === 'opponent' && !watchMode) {
    return `
      <section class="arena-prompt">
        <h2>Oponente decidindo…</h2>
        <p class="subtitle" style="margin:0;">${escapeHtml(prompt.title)}</p>
      </section>
    `;
  }

  const isMulti = prompt.maxSelect > 1;
  const previewMode = isPreviewBeforeConfirmPrompt(prompt);
  const showConfirm = isMulti || previewMode;
  const hasPassOption = prompt.options.some((o) => o.isPass);
  const canConfirm =
    promptSelection.length >= prompt.minSelect && promptSelection.length <= prompt.maxSelect;
  const sourceCard = findPromptSourceCard(prompt);
  const isPlayerPrompt = prompt.player === 'player';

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
      <div class="prompt-header-row">
        <span class="prompt-owner-pill ${isPlayerPrompt ? 'player' : 'opponent'}">${!isPlayerPrompt ? 'OPONENTE' : prompt.kind === 'RESPONSE_WINDOW' ? 'SUA RESPOSTA' : 'SEU EFEITO'}</span>
        ${
          sourceCard
            ? `<button type="button" class="prompt-source-chip" data-inspect-id="${sourceCard.id}" title="Clique para ler esta carta no Inspetor">
                <img width="20" height="29" src="${escapeHtml(sourceCard.images.small ?? '')}" alt="" />
                <span>${escapeHtml(sourceCard.name)}</span>
              </button>`
            : ''
        }
      </div>
      <h2>${escapeHtml(prompt.title)}</h2>
      <p class="subtitle" style="margin:0;">${escapeHtml(prompt.description)}${previewMode ? ' • Passe o mouse para ler ou clique 2× para confirmar.' : ''}</p>
      <div class="prompt-actions">${optsHtml}</div>
      <div class="prompt-actions">
        ${showConfirm ? `<button type="button" class="btn btn-ok btn-sm" id="btn-prompt-confirm" ${canConfirm ? '' : 'disabled'}>${isMulti ? `Confirmar (${promptSelection.length}/${prompt.maxSelect})` : 'Confirmar escolha'}</button>` : ''}
        ${prompt.canCancel && !hasPassOption ? `<button type="button" class="btn btn-sm" id="btn-prompt-cancel">Cancelar</button>` : ''}
      </div>
    </section>
  `;
}

function getCurrentTutorialStep(): TutorialStepInfo | null {
  if (!tutorialMode || tutorialSelectOpen || !engine) return null;
  let selectedCardId: number | null = null;
  if (selection?.kind === 'hand') {
    const handUid = selection.uid;
    const inst = engine.state.players.player.hand.find((c) => c.uid === handUid);
    selectedCardId = inst ? inst.cardId : null;
  } else if (selection?.kind === 'player_monster') {
    const slot = engine.state.players.player.monsters[selection.slotIndex];
    selectedCardId = slot ? slot.card.cardId : null;
  } else if (selection?.kind === 'player_st') {
    const slot = engine.state.players.player.spellsTraps[selection.slotIndex];
    selectedCardId = slot ? slot.card.cardId : null;
  }
  return evaluateTutorialStep(tutorialKind, engine.state, {
    selectionKind: selection?.kind ?? null,
    selectedCardId,
    hasPendingPlacement: pendingPlacement !== null,
    welcomeDismissed: tutorialWelcomeDismissed,
    openedGy: tutorialOpenedGy,
    tributeSummoned: tutorialTributeSummoned,
    attackCompleted: tutorialAttackCompleted,
  });
}

function renderTutorialCoach(step: TutorialStepInfo | null): string {
  if (!step) return '';
  const pct = Math.max(0, Math.min(100, (step.stepNumber / step.totalSteps) * 100));
  const nextBtn = step.nextTutorialId
    ? `<button type="button" class="btn btn-primary btn-sm" id="btn-tut-next" data-next-tutorial="${step.nextTutorialId}">Próximo Tutorial →</button>`
    : '';
  const actions = step.isWelcome
    ? `
      <div class="tutorial-coach-actions">
        <button type="button" class="btn btn-ok btn-sm" id="btn-tut-start">Começar prática →</button>
        <button type="button" class="btn btn-sm" id="btn-tut-picker">Outros tutoriais</button>
        <button type="button" class="btn btn-sm" id="btn-tut-skip">Pular</button>
      </div>
    `
    : step.isDone
      ? `
        <div class="tutorial-coach-actions">
          ${nextBtn}
          <button type="button" class="btn btn-ok btn-sm" id="btn-tut-skip">Continuar duelo</button>
          <button type="button" class="btn btn-sm" id="btn-tut-picker">Tutoriais</button>
          <a class="btn btn-sm" href="/mapa.html">Ver Mapa</a>
        </div>
      `
      : `
        <div class="tutorial-coach-actions">
          <button type="button" class="btn btn-sm" id="btn-tut-picker">Trocar tutorial</button>
          <button type="button" class="btn btn-sm" id="btn-tut-skip">Pular</button>
        </div>
      `;

  return `
    <aside class="tutorial-coach" aria-live="polite">
      <div class="tutorial-coach-head">
        <span class="badge badge-warn">Passo ${step.stepNumber}/${step.totalSteps}</span>
        <strong>${escapeHtml(step.title)}</strong>
      </div>
      <div class="tutorial-progress"><div class="tutorial-progress-fill" style="width:${pct}%;"></div></div>
      <p class="tutorial-coach-body">${escapeHtml(step.body)}</p>
      <p class="tutorial-coach-tip">💡 ${escapeHtml(step.tip)}</p>
      ${actions}
    </aside>
  `;
}

function renderPuzzleCoach(): string {
  if (!puzzle || engine?.state.winner) return '';
  const left = puzzle.hints.length - hintsShown;
  return `
    <aside class="tutorial-coach puzzle-coach">
      <div class="tutorial-coach-head"><strong>${escapeHtml(puzzle.title)}</strong><span>${puzzle.level}</span></div>
      <p class="tutorial-coach-body">${escapeHtml(puzzle.goal)}</p>
      <div aria-live="polite">${puzzle.hints.slice(0, hintsShown).map((h) => `<p class="tutorial-coach-tip">${escapeHtml(h)}</p>`).join('')}</div>
      <div class="tutorial-coach-actions">
        <button type="button" class="btn btn-primary btn-sm" id="btn-puzzle-restart">Recomeçar</button>
        ${left > 0 ? `<button type="button" class="btn btn-sm" id="btn-puzzle-hint">${left === 1 ? 'Ver a solução' : hintsShown === 0 ? 'Uma dica' : 'Outra dica'}</button>` : ''}
      </div>
    </aside>
  `;
}

function render(): void {
  // Sem partida, quem desenha no modo online é a sala
  if (online && !engine) return;
  if (!engine) {
    app!.innerHTML = '<div class="arena-shell"><div class="panel">Carregando arena 2.5D…</div></div>';
    return;
  }

  checkTutorialProgress();
  const tutorialStep = getCurrentTutorialStep();

  const s = engine.state;
  const opp = s.players.opponent;
  const ply = s.players.player;
  const avail = !watchMode ? engine.getAvailableActions('player') : null;
  const save = loadProgress();
  const hasValidCustom = getPlayerDeck() !== null;
  const trapsBlocked = engine.isTrapNegated();
  const muted = isSoundMuted();
  music.play(!s.winner ? duelTrack(activeNpc) : s.winner === 'player' ? 'vitoria' : null);

  const plyLpPct = Math.max(0, Math.min(100, (ply.lp / 8000) * 100));
  const oppLpPct = Math.max(0, Math.min(100, (opp.lp / 8000) * 100));

  const prevPileScroll = app!.querySelector<HTMLElement>('.pile-viewer-list')?.scrollTop ?? 0;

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
          data-card-uid="${c.uid}"
          title="${escapeHtml(def.name)}"
        >
          <img width="68" height="99" src="${escapeHtml(def.images.small ?? '')}" alt="${escapeHtml(def.name)}" />
          <span class="hand-tile-stat">${escapeHtml(stat)}</span>
          <span class="hand-tile-name">${escapeHtml(def.name)}</span>
        </button>
      `;
    })
    .join('');

  const overlayContent = [
    renderTutorialPicker(),
    infoBanner,
    errorBanner,
    renderPromptPanel(),
    renderPlacementChooser(),
    renderPileViewer(),
  ]
    .filter(Boolean)
    .join('');

  const dropZones = getValidDropZones();
  const targetMap = getBoardTargetMap(s.pendingPrompt);
  const directAttackOptId = targetMap?.directAttackOptId ?? null;
  const targetingBanner =
    // No ataque, os alvos acesos já dizem tudo; sobra só o botão de desistir
    targetMap && s.pendingPrompt && (targetMap.kind !== 'attack' || s.pendingPrompt.canCancel)
      ? `<div class="targeting-banner ${targetMap.kind}">
          ${targetMap.kind === 'attack' ? '' : `<span>✨ ${escapeHtml(s.pendingPrompt.title)} — clique em um alvo iluminado${directAttackOptId ? ' ou no painel vermelho de LP' : ''}!</span>`}
          ${s.pendingPrompt.canCancel ? '<button type="button" class="btn btn-sm" id="btn-prompt-cancel">Cancelar (ESC)</button>' : ''}
        </div>`
      : '';

  app!.innerHTML = `
    <div class="arena-shell">
      <div class="arena-toolbar">
        <div class="arena-toolbar-group">
          ${
            online
              ? '<span class="badge badge-warn">Duelo online</span>'
              : tutorialMode
              ? `<span class="badge badge-warn">Tutorial: ${escapeHtml(getTutorialModule(tutorialKind).title)}</span>`
              : puzzle
                ? `<span class="badge badge-warn">Desafio: ${escapeHtml(puzzle.title)}</span>`
              : cupRun
                ? `<span class="badge badge-warn">${escapeHtml(getCup(cupRun.cupId).name)}: ${cupRun.round === 0 ? 'semifinal' : 'final'}</span>`
              : `<select class="select" id="select-player-deck" aria-label="Seu deck">
                  ${hasValidCustom ? `<option value="${CUSTOM_DECK_VALUE}" ${playerDeckId === CUSTOM_DECK_VALUE ? 'selected' : ''}>★ Meu Deck (${save.customDeck.length})</option>` : ''}
                  ${FREE_DECKS.map((d) => `<option value="${d.id}" ${d.id === playerDeckId ? 'selected' : ''}>Você: ${escapeHtml(d.name)}</option>`).join('')}
                </select>`
          }
          ${
            online
              ? ''
              : tutorialMode
              ? `<button type="button" class="btn btn-sm" id="btn-tut-picker-top">Tutoriais</button>`
              : cupRun || puzzle
                ? ''
              : activeNpc
                ? `<span class="badge badge-warn">Campanha: ${escapeHtml(activeNpc.name)}</span>`
                : `<select class="select" id="select-opp-deck" aria-label="Deck da IA">
                    ${FREE_DECKS.map((d) => `<option value="${d.id}" ${d.id === opponentDeckId ? 'selected' : ''}>IA: ${escapeHtml(d.name)}</option>`).join('')}
                  </select>`
          }
          ${online || cupRun || puzzle ? '' : `<button type="button" class="btn btn-primary btn-sm" id="btn-new-duel">${tutorialMode || activeNpc ? 'Reiniciar' : 'Novo Duelo'}</button>`}
          ${online || tutorialMode || activeNpc || puzzle ? '' : `<button type="button" class="btn btn-sm ${watchMode ? 'btn-warn' : ''}" id="btn-watch">${watchMode ? 'Parar' : 'Assistir'}</button><button type="button" class="btn btn-sm" id="btn-bot-test">Bot (12)</button>`}
        </div>
        <div class="arena-toolbar-group">
          <button type="button" class="btn btn-sm" id="btn-chain-ask" title="Quando o oponente ativa uma carta, perguntar se você quer responder">Responder: ${askEveryChain ? 'sempre' : 'quando me afeta'}</button>
          <button type="button" class="btn btn-sm" id="btn-sound-toggle" title="Ativar/Desativar sons">${muted ? '🔇 Mudo' : '🔊 Som'}</button>
          ${
            online
              ? '<a class="btn btn-sm" href="/duelo.html?online">Sair da partida</a>'
              : `<span class="dp-pill">${save.dp} DP</span>
          <a class="btn btn-sm" href="/mapa.html">Mapa</a>
          <a class="btn btn-sm" href="/">← Menu</a>`
          }
        </div>
      </div>

      <header class="hud-top">
        <div class="hud-player blue ${s.activePlayer === 'player' && !s.winner ? 'active-turn' : ''}">
          <div class="hud-avatar">${faces.player && !watchMode ? `<img src="${faces.player}" alt="" />` : 'VC'}</div>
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

        <div class="hud-player red ${s.activePlayer === 'opponent' && !s.winner ? 'active-turn' : ''} ${directAttackOptId ? 'targetable-attack' : ''}" ${directAttackOptId ? `data-target-opt-id="${escapeHtml(directAttackOptId)}" role="button" tabindex="0" title="Clique para Ataque Direto!"` : ''}>
          <div class="hud-avatar">${faces.opponent ? `<img src="${faces.opponent}" alt="" />` : escapeHtml(activeNpc ? activeNpc.avatarTag : tutorialMode ? 'IN' : 'IA')}</div>
          <div class="hud-info">
            <div class="hud-name-row">
              <span class="hud-name">${escapeHtml(opp.name)}</span>
              <span class="hud-lp-text">LP ${opp.lp}</span>
            </div>
            <div class="lp-bar-track"><div class="lp-bar-fill" style="width:${oppLpPct}%;"></div></div>
            ${directAttackOptId ? '<span class="direct-attack-pill">⚔ CLIQUE PARA ATAQUE DIRETO!</span>' : ''}
          </div>
        </div>
      </header>

      <div class="arena-main ${puzzle ? 'with-puzzle' : ''}">
        <aside class="md-left-col">
          ${renderInspector()}
        </aside>

        <main class="arena-right">
          <div class="opp-hand-strip" title="Mão do oponente (${opp.hand.length})">
            ${oppHandHtml || '<span class="muted" style="font-size:0.74rem;">Oponente sem cartas na mão</span>'}
          </div>

          ${targetingBanner}

          ${renderTutorialCoach(tutorialStep)}

          ${overlayContent ? `<div class="arena-prompt-overlay">${overlayContent}</div>` : ''}

          <div class="mat-perspective">
            <div class="mat-plane">
              <!-- Oponente S/T: Deck | S5..S1 | Ban -->
              <div class="mat-row opp-row">
                ${renderPileDeck('opponent', opp.deck.length)}
                ${[4, 3, 2, 1, 0].map((i) => renderSTSlot('opponent', i, dropZones, targetMap)).join('')}
                ${renderPileBan('opponent')}
              </div>

              <!-- Oponente Monstros: Cem. | M5..M1 | Campo -->
              <div class="mat-row opp-row">
                ${renderPileGy('opponent')}
                ${[4, 3, 2, 1, 0].map((i) => renderMonsterSlot('opponent', i, dropZones, targetMap)).join('')}
                ${renderFieldSlot('opponent', dropZones, targetMap)}
              </div>

              ${renderPhaseRibbon()}

              <!-- Jogador Monstros: Campo | M1..M5 | Cem. -->
              <div class="mat-row ply-row">
                ${renderFieldSlot('player', dropZones, targetMap)}
                ${[0, 1, 2, 3, 4].map((i) => renderMonsterSlot('player', i, dropZones, targetMap)).join('')}
                ${renderPileGy('player')}
              </div>

              <!-- Jogador S/T: Ban | S1..S5 | Deck -->
              <div class="mat-row ply-row">
                ${renderPileBan('player')}
                ${[0, 1, 2, 3, 4].map((i) => renderSTSlot('player', i, dropZones, targetMap)).join('')}
                ${renderPileDeck('player', ply.deck.length)}
              </div>
            </div>
          </div>

          ${renderContextualActions()}

          <div class="hand-fan">
            ${plyHandHtml || '<span class="muted" style="font-size:0.8rem;">Sem cartas na mão.</span>'}
          </div>
        </main>
        ${renderPuzzleCoach()}
      </div>
    </div>
  `;

  bindEvents();
  syncTargetingArrow();
  scheduleEndScene();

  const pileListEl = app!.querySelector<HTMLElement>('.pile-viewer-list');
  if (pileListEl && prevPileScroll > 0) {
    pileListEl.scrollTop = prevPileScroll;
  }

  if (tutorialStep?.highlightSelector) {
    const target = app!.querySelector<HTMLElement>(tutorialStep.highlightSelector);
    if (target) {
      target.classList.add('tutorial-highlight');
    }
  }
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

  app!.querySelector('#btn-sound-toggle')?.addEventListener('click', () => {
    toggleSoundMuted();
    render();
  });

  app!.querySelector('#btn-chain-ask')?.addEventListener('click', () => {
    playClick();
    askEveryChain = !askEveryChain;
    window.localStorage.setItem(CHAIN_ASK_KEY, askEveryChain ? 'sempre' : 'afeta');
    render();
    scheduleBotStepIfNeeded();
  });

  app!.querySelector('#btn-new-duel')?.addEventListener('click', () => {
    playClick();
    startNewDuel(playerDeckId, opponentDeckId, false);
  });

  app!.querySelector('#btn-watch')?.addEventListener('click', () => {
    if (!engine) return;
    playClick();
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
    playClick();
    runBatchBotTest(12);
  });

  app!.querySelector('#btn-close-banner')?.addEventListener('click', () => {
    playClick();
    bannerMessage = null;
    render();
  });

  app!.querySelector('#btn-close-error')?.addEventListener('click', () => {
    playClick();
    uiError = null;
    render();
  });

  app!.querySelector('#btn-close-pile')?.addEventListener('click', () => {
    playClick();
    openPile = null;
    render();
  });

  app!.querySelector('#btn-cancel-placement')?.addEventListener('click', () => {
    playClick();
    pendingPlacement = null;
    render();
  });

  app!.querySelectorAll<HTMLElement>('[data-target-opt-id]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const optId = el.dataset.targetOptId;
      if (optId && engine?.state.pendingPrompt) {
        dispatchPlayerAction({ type: 'PROMPT_SUBMIT', optionIds: [optId] });
      }
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-drop-zone]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const zoneKind = el.dataset.dropZone as 'monster' | 'st' | 'field';
      const slotIndex = Number(el.dataset.dropSlot ?? -1);
      handleDropZoneClick(zoneKind, slotIndex);
    });
  });

  app!.querySelector('#btn-puzzle-restart')?.addEventListener('click', () => {
    playClick();
    if (puzzle) startPuzzle(puzzle);
  });

  app!.querySelector('#btn-puzzle-hint')?.addEventListener('click', () => {
    playClick();
    hintsShown += 1;
    render();
  });

  app!.querySelector('#btn-tut-start')?.addEventListener('click', () => {
    playClick();
    tutorialWelcomeDismissed = true;
    render();
  });

  app!.querySelector('#btn-tut-skip')?.addEventListener('click', () => {
    playClick();
    tutorialMode = false;
    tutorialSelectOpen = false;
    render();
  });

  app!.querySelector('#btn-tut-picker')?.addEventListener('click', () => {
    playClick();
    stopBotTimer();
    tutorialSelectOpen = true;
    render();
  });

  app!.querySelector('#btn-tut-picker-top')?.addEventListener('click', () => {
    playClick();
    stopBotTimer();
    tutorialSelectOpen = true;
    render();
  });

  app!.querySelector('#btn-tut-next')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const nextKind = btn.dataset.nextTutorial as TutorialKind | undefined;
    if (nextKind) {
      playClick();
      startTutorial(nextKind);
    }
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-start-tutorial]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.startTutorial as TutorialKind;
      playClick();
      startTutorial(kind);
    });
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

  app!.querySelectorAll<HTMLElement>('[data-open-pile]').forEach((el) => {
    el.addEventListener('click', () => {
      playClick();
      const pile = el.dataset.openPile as PileView;
      openPile = openPile === pile ? null : pile;
      if (pile === 'gy_player' && tutorialMode && tutorialKind === 'board') {
        tutorialOpenedGy = true;
      }
      render();
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-inspect-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = Number(el.dataset.inspectId);
      if (id) {
        playClick();
        inspectedCardId = id;
        render();
      }
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-hand-uid]').forEach((el) => {
    el.addEventListener('click', () => {
      playClick();
      const uid = el.dataset.handUid!;
      const cardId = Number(el.dataset.cardId);
      if (cardId) inspectedCardId = cardId;
      pendingPlacement = null;
      selection = { kind: 'hand', uid };
      render();
    });
  });

  app!.querySelectorAll<HTMLElement>('[data-zone-kind]').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.classList.contains('valid-drop') || el.hasAttribute('data-target-opt-id')) return;
      playClick();
      const kind = el.dataset.zoneKind;
      const slotIndex = Number(el.dataset.slot ?? -1);
      const cardId = Number(el.dataset.cardId);
      if (cardId) inspectedCardId = cardId;
      pendingPlacement = null;
      if (kind === 'player_monster') {
        if (engine && !watchMode && engine.state.phase === 'BATTLE' && !engine.state.pendingPrompt) {
          const avail = engine.getAvailableActions('player');
          if (avail.canAttack.includes(slotIndex)) {
            dispatchPlayerAction({ type: 'DECLARE_ATTACK', slotIndex });
            return;
          }
        }
        selection = { kind: 'player_monster', slotIndex };
      } else if (kind === 'player_st' || kind === 'player_field') {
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
      const rawSlot = btn.dataset.slot;
      const slotIndex = rawSlot !== undefined ? Number(rawSlot) : -1;
      const preferredSlot = slotIndex >= 0 ? slotIndex : pendingPlacement && pendingPlacement.slotIndex >= 0 ? pendingPlacement.slotIndex : undefined;
      switch (act) {
        case 'NORMAL_SUMMON':
          dispatchPlayerAction({ type: 'NORMAL_SUMMON', handUid: uid, slotIndex: preferredSlot });
          break;
        case 'SET_MONSTER':
          dispatchPlayerAction({ type: 'SET_MONSTER', handUid: uid, slotIndex: preferredSlot });
          break;
        case 'SPECIAL_SUMMON_HAND':
          dispatchPlayerAction({ type: 'SPECIAL_SUMMON_HAND', handUid: uid, slotIndex: preferredSlot });
          break;
        case 'ACTIVATE_SPELL_HAND':
          dispatchPlayerAction({ type: 'ACTIVATE_SPELL_HAND', handUid: uid, slotIndex: preferredSlot });
          break;
        case 'SET_SPELL_TRAP':
          dispatchPlayerAction({ type: 'SET_SPELL_TRAP', handUid: uid, slotIndex: preferredSlot });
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
    btn.addEventListener('mouseenter', () => {
      const cardId = Number(btn.dataset.cardId);
      if (cardId && cardId !== inspectedCardId) {
        inspectedCardId = cardId;
        const leftCol = app!.querySelector<HTMLElement>('.md-left-col');
        if (leftCol) leftCol.innerHTML = renderInspector();
      }
    });
    btn.addEventListener('click', () => {
      const prompt = engine?.state.pendingPrompt;
      if (!prompt) return;
      const optId = btn.dataset.promptOpt!;
      const optObj = prompt.options.find((o) => o.id === optId);
      const cardId = Number(btn.dataset.cardId);
      if (cardId) inspectedCardId = cardId;

      const rerenderKeepPromptScroll = (): void => {
        const promptScroll = app!.querySelector<HTMLElement>('.arena-prompt')?.scrollTop ?? 0;
        const optsScroll = app!.querySelector<HTMLElement>('.prompt-options')?.scrollTop ?? 0;
        render();
        const promptEl = app!.querySelector<HTMLElement>('.arena-prompt');
        const optsEl = app!.querySelector<HTMLElement>('.prompt-options');
        if (promptEl) promptEl.scrollTop = promptScroll;
        if (optsEl) optsEl.scrollTop = optsScroll;
      };

      if (prompt.maxSelect === 1) {
        if (isPreviewBeforeConfirmPrompt(prompt) && !optObj?.isPass) {
          if (promptSelection[0] === optId) {
            dispatchPlayerAction({ type: 'PROMPT_SUBMIT', optionIds: [optId] });
          } else {
            playClick();
            promptSelection = [optId];
            rerenderKeepPromptScroll();
          }
          return;
        }
        dispatchPlayerAction({ type: 'PROMPT_SUBMIT', optionIds: [optId] });
      } else {
        playClick();
        if (promptSelection.includes(optId)) {
          promptSelection = promptSelection.filter((id) => id !== optId);
        } else if (promptSelection.length < prompt.maxSelect) {
          promptSelection = [...promptSelection, optId];
        }
        rerenderKeepPromptScroll();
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

/** Partida online: o motor chega pronto da sala. */
function startOnlineMatch(table: DuelEngine, look: Appearance, rivalLook: Appearance): void {
  stopBotTimer();
  resetEndScene();
  applyEquippedCosmetics();
  selection = null;
  pendingPlacement = null;
  promptSelection = [];
  openPile = null;
  bannerMessage = null;
  uiError = null;
  engine = table;
  const hand = table.state.players.player.hand;
  inspectedCardId = hand[0]?.cardId ?? null;
  preloadScenes(hand.map((c) => catalog[c.cardId]?.images.small ?? '').filter(Boolean));
  const warn = (err: unknown): void => console.warn(err);
  for (const [side, appearance] of [['player', look], ['opponent', rivalLook]] as const) {
    faces[side] = undefined;
    void drawFace(appearance)
      .then((url) => {
        faces[side] = url;
        render();
      })
      .catch(warn);
  }
  render();
  showStartSplash();
  scheduleBotStepIfNeeded();
}

function leaveOnlineTable(): void {
  stopBotTimer();
  resetEndScene();
  engine = null;
  music.play('menu');
}

/** Cenário e rostos; se algo falhar, o duelo segue com o fundo do tapete. */
async function prepareArena(): Promise<void> {
  const save = loadProgress();
  const rivalId = puzzle?.author.id ?? activeNpc?.id;
  const look = rivalId ? NPC_APPEARANCES[rivalId] : undefined;
  const warn = (err: unknown): void => console.warn(err);
  await Promise.all([
    startDuelBackdrop(puzzle ? PUZZLE_ZONE : (activeNpc?.nodeId ?? save.currentNodeId), cupRun || activeNpc?.resident ? COURT_NPC : rivalId).catch(warn),
    save.player ? drawFace(save.player.appearance).then((url) => void (faces.player = url)).catch(warn) : null,
    look ? drawFace(look).then((url) => void (faces.opponent = url)).catch(warn) : null,
  ]);
  render();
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
    const initialDeck = getPlayerDeck() ? CUSTOM_DECK_VALUE : 'mago';

    const params = new URLSearchParams(window.location.search);
    const botParam = params.get('bot');
    const npcParam = params.get('npc');
    const tutParam = params.get('tutorial');
    cameFromMap = params.get('from') === 'mapa';

    if (params.has('online')) {
      online = openOnline({
        catalog,
        root: app!,
        engine: () => engine,
        start: startOnlineMatch,
        commit: commitChange,
        leaveTable: leaveOnlineTable,
      });
      music.play('menu');
      await openCurtain(startDuelBackdrop(save.currentNodeId).catch((err: unknown) => console.warn(err)));
      return;
    }

    if (tutParam) {
      tutorialMode = true;
      if (tutParam === 'select') {
        tutorialSelectOpen = true;
        tutorialKind = 'board';
      } else if (tutParam === 'board' || tutParam === 'cards' || tutParam === 'combat') {
        tutorialSelectOpen = false;
        tutorialKind = tutParam;
      } else {
        tutorialSelectOpen = false;
        tutorialKind = 'board';
      }
      activeNpc = null;
    } else {
      tutorialMode = false;
      tutorialSelectOpen = false;
      puzzle = getPuzzle(params.get('desafio'));
      activeNpc = npcParam && !puzzle ? (getNpcById(npcParam) ?? null) : null;
      if (params.has('torneio')) {
        if (save.tournament?.status !== 'aberto') {
          window.location.replace('/mapa.html');
          return;
        }
        cupRun = save.tournament;
        const rival = getEntrant(getRivalId(cupRun));
        activeNpc = toCupNpc(rival, buildEntrantDeck(rival, getCup(cupRun.cupId), catalog));
      }
    }

    startNewDuel(
      initialDeck,
      'dragao',
      false,
      tutorialMode ? 777 : cupRun ? cupRun.seeds[cupRun.round] : activeNpc ? undefined : 42,
      true,
    );
    // O "DUELO!" espera a cortina, senão passaria no escuro
    await openCurtain(prepareArena());
    const cenaId = Number(params.get('cena') ?? '');
    const PREVIEW_LEGENDS: Record<number, CardDef> = {
      23995346: {
        id: 23995346,
        name: 'Dragão Definitivo de Olhos Azuis',
        originalName: 'Blue-Eyes Ultimate Dragon',
        desc: 'Fusão lendária de três Dragões Brancos de Olhos Azuis.',
        lang: 'pt',
        type: 'Fusion Monster',
        frameType: 'fusion',
        race: 'Dragon',
        attribute: 'LIGHT',
        atk: 4500,
        def: 3800,
        level: 12,
        images: { small: '/assets/sprites/cards/23995346.jpg' },
        effectId: 'vanilla',
      },
      10000020: {
        id: 10000020,
        name: 'Slifer, o Dragão Celeste',
        originalName: 'Slifer the Sky Dragon',
        desc: 'O Deus Egípcio dos céus.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Divine-Beast',
        attribute: 'DIVINE',
        atk: 4000,
        def: 4000,
        level: 10,
        images: { small: '/assets/sprites/cards/10000020.jpg' },
        effectId: 'vanilla',
      },
      10000000: {
        id: 10000000,
        name: 'Obelisco, o Atormentador',
        originalName: 'Obelisk the Tormentor',
        desc: 'O Deus Egípcio da força absoluta.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Divine-Beast',
        attribute: 'DIVINE',
        atk: 4000,
        def: 4000,
        level: 10,
        images: { small: '/assets/sprites/cards/10000000.jpg' },
        effectId: 'vanilla',
      },
      10000010: {
        id: 10000010,
        name: 'O Dragão Alado de Rá',
        originalName: 'The Winged Dragon of Ra',
        desc: 'O Deus Egípcio supremo das chamas solares.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Divine-Beast',
        attribute: 'DIVINE',
        atk: 4000,
        def: 4000,
        level: 10,
        images: { small: '/assets/sprites/cards/10000010.jpg' },
        effectId: 'vanilla',
      },
      33396948: {
        id: 33396948,
        name: 'Exodia, o Proibido',
        originalName: 'Exodia the Forbidden One',
        desc: 'Quando as cinco peças se reúnem, a vitória é imediata.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Spellcaster',
        attribute: 'DARK',
        atk: 1000,
        def: 1000,
        level: 3,
        images: { small: '/assets/sprites/cards/33396948.jpg' },
        effectId: 'vanilla',
      },
      30208479: {
        id: 30208479,
        name: 'Mago do Caos Negro',
        originalName: 'Magician of Black Chaos',
        desc: 'Mago invocado por ritual das trevas.',
        lang: 'pt',
        type: 'Ritual Monster',
        frameType: 'ritual',
        race: 'Spellcaster',
        attribute: 'DARK',
        atk: 2800,
        def: 2600,
        level: 8,
        images: { small: '/assets/sprites/cards/30208479.jpg' },
        effectId: 'vanilla',
      },
      98502113: {
        id: 98502113,
        name: 'Paladino Negro',
        originalName: 'Dark Paladin',
        desc: 'Fusão de Mago Negro e Blader Notável.',
        lang: 'pt',
        type: 'Fusion Monster',
        frameType: 'fusion',
        race: 'Spellcaster',
        attribute: 'DARK',
        atk: 2900,
        def: 2400,
        level: 8,
        images: { small: '/assets/sprites/cards/98502113.jpg' },
        effectId: 'vanilla',
      },
      53347303: {
        id: 53347303,
        name: 'Dragão Brilhante de Olhos Azuis',
        originalName: 'Blue-Eyes Shining Dragon',
        desc: 'Evolução luminosa do Dragão Definitivo de Olhos Azuis.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Dragon',
        attribute: 'LIGHT',
        atk: 3000,
        def: 2500,
        level: 10,
        images: { small: '/assets/sprites/cards/53347303.jpg' },
        effectId: 'vanilla',
      },
      5405694: {
        id: 5405694,
        name: 'Soldado do Lustro Negro',
        originalName: 'Black Luster Soldier',
        desc: 'Guerreiro lendário invocado pelo Ritual do Lustro Negro.',
        lang: 'pt',
        type: 'Ritual Monster',
        frameType: 'ritual',
        race: 'Warrior',
        attribute: 'EARTH',
        atk: 3000,
        def: 2500,
        level: 8,
        images: { small: '/assets/sprites/cards/5405694.jpg' },
        effectId: 'vanilla',
      },
      6368038: {
        id: 6368038,
        name: 'Gaia, o Cavaleiro Impetuoso',
        originalName: 'Gaia The Fierce Knight',
        desc: 'Um cavaleiro cuja montaria galopa mais rápido que o vento.',
        lang: 'pt',
        type: 'Normal Monster',
        frameType: 'normal',
        race: 'Warrior',
        attribute: 'EARTH',
        atk: 2300,
        def: 2100,
        level: 7,
        images: { small: '/assets/sprites/cards/6368038.jpg' },
        effectId: 'vanilla',
      },
      41462083: {
        id: 41462083,
        name: 'Dragão Milenar',
        originalName: 'Thousand Dragon',
        desc: 'Fusão do Mago do Tempo com o Dragão Bebê.',
        lang: 'pt',
        type: 'Fusion Monster',
        frameType: 'fusion',
        race: 'Dragon',
        attribute: 'WIND',
        atk: 2400,
        def: 2000,
        level: 7,
        images: { small: '/assets/sprites/cards/41462083.jpg' },
        effectId: 'vanilla',
      },
      71625222: {
        id: 71625222,
        name: 'Mago do Tempo',
        originalName: 'Time Wizard',
        desc: 'Gira a roleta do tempo para decidir o destino do campo.',
        lang: 'pt',
        type: 'Effect Monster',
        frameType: 'effect',
        race: 'Spellcaster',
        attribute: 'LIGHT',
        atk: 500,
        def: 400,
        level: 2,
        images: { small: '/assets/sprites/cards/71625222.jpg' },
        effectId: 'vanilla',
      },
    };
    const cenaDef = Number.isFinite(cenaId) && cenaId > 0 ? (catalog[cenaId] ?? PREVIEW_LEGENDS[cenaId]) : undefined;
    if (cenaDef) {
      window.setTimeout(() => playSummonScene(cenaDef, 'player', null, () => {}), 250);
    } else if (botParam !== 'auto' && !tutorialSelectOpen) {
      showStartSplash();
    }
    if (botParam === 'auto' && !activeNpc && !tutorialMode && !puzzle) {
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
    await openCurtain();
  }
}

void bootstrap();
