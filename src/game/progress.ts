/**
 * Sistema de Save e Progressão (localStorage).
 * Guarda DP (Duel Points), coleção de cartas, deck customizado,
 * vitórias/derrotas, pacotes abertos e progresso da campanha
 * ("A Liga dos Duelos e as Relíquias Perdidas").
 */

import { isPeriod, type Period } from '../world/timeData.ts';
import type { CardDef } from '../cards/types.ts';
import { normalizeProfile, type PlayerProfile } from '../character/appearance.ts';
import { DECK_MAGO, getDeckById } from '../duel/decks.ts';
import { MAX_DECK_SIZE, maxCopies, MIN_DECK_SIZE } from '../duel/deckRules.ts';
import { isFusionCard, MAX_EXTRA_DECK } from '../duel/fusions.ts';
import type { NpcDuelistDef } from '../duel/npcs.ts';
import type { DuelResult } from '../duel/types.ts';
import { advanceRun, CUP_DP, getCup, replayRound, titleFlag, type TournamentRun } from '../duel/tournament.ts';
import type { Facing } from '../world/pixelSprites.ts';
import type { WorldNodeDef } from '../world/worldData.ts';

export const SAVE_STORAGE_KEY = 'projeto-yugi-save-v1';
/** Quantos jogos salvos cabem. O primeiro usa a chave antiga, então o save de antes vira o Jogo 1. */
export const SAVE_SLOTS = 3;
const SLOT_KEY = 'projeto-yugi-save-slot';
const slotKey = (slot: number): string => (slot === 1 ? SAVE_STORAGE_KEY : `${SAVE_STORAGE_KEY}-${slot}`);

export const REWARD_DP_WIN = 300;
export const REWARD_DP_LOSS = 100;
export const REWARD_DP_DRAW = 200;

export interface SavedDeckEntry {
  id: string;
  name: string;
  cards: number[];
  /** Deck Adicional (Fusões) */
  extra: number[];
}

export interface FishCount {
  caught: number;
  held: number;
  best: number;
}

export interface SaveData {
  version: 1;
  dp: number;
  collection: Record<number, number>;
  customDeck: number[];
  savedDecks: SavedDeckEntry[];
  activeDeckId: string;
  wins: number;
  losses: number;
  draws: number;
  packsOpened: number;
  defeatedNpcs: string[];
  badges: string[];
  currentNodeId: string;
  openedChests: string[];
  ownedSleeves: string[];
  ownedPlaymats: string[];
  equippedSleeve: string;
  equippedPlaymat: string;
  storyFlags: string[];
  /** Por peixe: total pescado, quantos estão no balde e o maior, em cm */
  fish: Record<string, FishCount>;
  /** Brilhos já pegos hoje; em outro dia a lista recomeça */
  sparkles: { day: string; taken: string[] };
  /** Dia da última troca de repetidas com o Nico */
  spareTradeDay: string;
  /** Horário do dia; só muda quando o jogador descansa */
  period: Period;
  /** Copa em andamento; `null` fora de um torneio */
  tournament: TournamentRun | null;
  /** Nome e aparência definidos na abertura; `null` até o jogador passar por ela */
  player: PlayerProfile | null;
  /** Quando foi gravado pela última vez (ms); 0 em saves anteriores aos espaços */
  savedAt: number;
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

function starterCollection(deckCards: number[]): Record<number, number> {
  const collection: Record<number, number> = {};
  for (const id of [...deckCards, ...STARTER_EXTRA_CARDS]) {
    collection[id] = (collection[id] ?? 0) + 1;
  }
  return collection;
}

export function createDefaultSave(): SaveData {
  const collection = starterCollection(DECK_MAGO.cards);
  return {
    version: 1,
    dp: 1200,
    collection,
    customDeck: [...DECK_MAGO.cards],
    savedDecks: [{ id: 'deck-1', name: 'Deck Principal', cards: [...DECK_MAGO.cards], extra: [] }],
    activeDeckId: 'deck-1',
    wins: 0,
    losses: 0,
    draws: 0,
    packsOpened: 0,
    defeatedNpcs: [],
    badges: [],
    currentNodeId: 'porto-inicial',
    openedChests: [],
    ownedSleeves: ['classic'],
    ownedPlaymats: ['cyber-teal'],
    equippedSleeve: 'classic',
    equippedPlaymat: 'cyber-teal',
    storyFlags: [],
    fish: {},
    sparkles: { day: '', taken: [] },
    spareTradeDay: '',
    period: 'dia',
    tournament: null,
    player: null,
    savedAt: 0,
  };
}

/**
 * Jogo em uso. Cada aba guarda o seu (`sessionStorage`), para um duelo aberto não gravar em outro
 * save quando o menu de outra aba troca de jogo; uma aba nova começa pelo último escolhido.
 */
export function getActiveSlot(): number {
  try {
    const own = window.sessionStorage.getItem(SLOT_KEY);
    const stored = Number(own ?? window.localStorage.getItem(SLOT_KEY) ?? 1);
    const slot = Number.isInteger(stored) && stored >= 1 && stored <= SAVE_SLOTS ? stored : 1;
    if (own === null) window.sessionStorage.setItem(SLOT_KEY, String(slot));
    return slot;
  } catch {
    return 1;
  }
}

/** Esquece o que ficou anotado desta visita (lugar no mapa e recado do último duelo). */
function clearVisitNotes(): void {
  try {
    window.sessionStorage.removeItem(MAP_RETURN_KEY);
    window.sessionStorage.removeItem(DUEL_NOTE_KEY);
  } catch {
    // sem sessionStorage não há o que limpar
  }
}

export function setActiveSlot(slot: number): void {
  if (slot !== getActiveSlot()) clearVisitNotes();
  try {
    window.sessionStorage.setItem(SLOT_KEY, String(slot));
    window.localStorage.setItem(SLOT_KEY, String(slot));
  } catch {
    // sem storage, fica no Jogo 1
  }
}

/** O jogo guardado num espaço, sem criar nada; `null` se o espaço está vazio. */
export function readSlot(slot: number): SaveData | null {
  try {
    const raw = window.localStorage.getItem(slotKey(slot));
    const data = raw ? parseSave(raw) : null;
    const used = data && (data.player || data.wins + data.losses + data.draws > 0 || data.packsOpened > 0);
    return used ? data : null;
  } catch {
    return null;
  }
}

export function deleteSlot(slot: number): void {
  try {
    window.localStorage.removeItem(slotKey(slot));
  } catch {
    // sem storage não há o que apagar
  }
  if (slot === getActiveSlot()) clearVisitNotes();
}

export function loadProgress(): SaveData {
  try {
    const raw = window.localStorage.getItem(slotKey(getActiveSlot()));
    const saved = raw ? parseSave(raw) : null;
    if (saved) return saved;
    const initial = createDefaultSave();
    saveProgress(initial);
    return initial;
  } catch {
    return createDefaultSave();
  }
}

/** `null` se o texto não é um save; lança erro se não é JSON. */
function parseSave(raw: string): SaveData | null {
  const parsed = JSON.parse(raw) as Partial<SaveData>;
  if (parsed.version !== 1 || typeof parsed.dp !== 'number' || !parsed.collection) return null;
  const customDeck = Array.isArray(parsed.customDeck) ? parsed.customDeck : [...DECK_MAGO.cards];
  const savedDecks: SavedDeckEntry[] =
    Array.isArray(parsed.savedDecks) && parsed.savedDecks.length > 0
      ? parsed.savedDecks
          .filter(
            (d): d is SavedDeckEntry =>
              Boolean(d) && typeof d.id === 'string' && typeof d.name === 'string' && Array.isArray(d.cards),
          )
          .map((d) => ({ id: d.id, name: d.name.trim() || 'Sem Nome', cards: [...d.cards], extra: Array.isArray(d.extra) ? [...d.extra] : [] }))
      : [{ id: 'deck-1', name: 'Deck Principal', cards: [...customDeck], extra: [] }];
  const activeDeckId =
    typeof parsed.activeDeckId === 'string' && savedDecks.some((d) => d.id === parsed.activeDeckId)
      ? parsed.activeDeckId
      : savedDecks[0].id;
  const activeDeck = savedDecks.find((d) => d.id === activeDeckId) ?? savedDecks[0];

  return {
    version: 1,
    dp: Math.max(0, Math.floor(parsed.dp)),
    collection: parsed.collection,
    customDeck: [...activeDeck.cards],
    savedDecks,
    activeDeckId,
    wins: Number(parsed.wins ?? 0),
    losses: Number(parsed.losses ?? 0),
    draws: Number(parsed.draws ?? 0),
    packsOpened: Number(parsed.packsOpened ?? 0),
    defeatedNpcs: Array.isArray(parsed.defeatedNpcs) ? parsed.defeatedNpcs : [],
    badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    currentNodeId: typeof parsed.currentNodeId === 'string' ? parsed.currentNodeId : 'porto-inicial',
    openedChests: Array.isArray(parsed.openedChests) ? parsed.openedChests : [],
    ownedSleeves: Array.isArray(parsed.ownedSleeves) && parsed.ownedSleeves.length > 0
      ? Array.from(new Set(['classic', ...parsed.ownedSleeves]))
      : ['classic'],
    ownedPlaymats: Array.isArray(parsed.ownedPlaymats) && parsed.ownedPlaymats.length > 0
      ? Array.from(new Set(['cyber-teal', ...parsed.ownedPlaymats]))
      : ['cyber-teal'],
    equippedSleeve: typeof parsed.equippedSleeve === 'string' ? parsed.equippedSleeve : 'classic',
    equippedPlaymat: typeof parsed.equippedPlaymat === 'string' ? parsed.equippedPlaymat : 'cyber-teal',
    storyFlags: Array.isArray(parsed.storyFlags) ? parsed.storyFlags : [],
    sparkles: Array.isArray(parsed.sparkles?.taken) ? parsed.sparkles : { day: '', taken: [] },
    spareTradeDay: typeof parsed.spareTradeDay === 'string' ? parsed.spareTradeDay : '',
    period: isPeriod(parsed.period) ? parsed.period : 'dia',
    tournament: parsed.tournament && Array.isArray(parsed.tournament.deck) ? parsed.tournament : null,
    fish: parsed.fish && typeof parsed.fish === 'object' ? parsed.fish : {},
    player: normalizeProfile(parsed.player),
    savedAt: Number(parsed.savedAt ?? 0),
  };
}

export function saveProgress(data: SaveData): void {
  data.savedAt = Date.now();
  try {
    window.localStorage.setItem(slotKey(getActiveSlot()), JSON.stringify(data));
  } catch {
    // Silencioso caso o navegador bloqueie storage
  }
}

export function resetProgress(): SaveData {
  const initial = createDefaultSave();
  saveProgress(initial);
  return initial;
}

/** Recomeça o jogo em uso; volumes, opções e os outros espaços continuam. */
export function startNewGame(): void {
  resetProgress();
  clearVisitNotes();
}

export const DUEL_DISK_FLAG = 'disco-duelo';

/** Quem já estava na campanha antes de o disco existir fica com um. */
export function hasDuelDisk(data: SaveData): boolean {
  const flags = data.storyFlags;
  const oldSave = flags.includes('intro-porto') && !flags.includes('primeira-manha');
  return flags.includes(DUEL_DISK_FLAG) || data.defeatedNpcs.length > 0 || data.badges.length > 0 || oldSave;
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

export function recordDuelResult(result: DuelResult): { rewardDp: number; data: SaveData } {
  const data = loadProgress();
  const rewardDp = result === 'draw' ? REWARD_DP_DRAW : result === 'player' ? REWARD_DP_WIN : REWARD_DP_LOSS;
  data.dp += rewardDp;
  if (result === 'draw') data.draws += 1;
  else if (result === 'player') data.wins += 1;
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
    if (npc.gift) addCardsToCollection(data, npc.gift.cards);
  }

  let earnedBadge: string | null = null;
  if (npc.badgeId && !data.badges.includes(npc.badgeId)) {
    data.badges.push(npc.badgeId);
    earnedBadge = npc.badgeName ?? npc.badgeId;
  }

  saveProgress(data);
  return { rewardDp, isFirstClear, earnedBadge, data };
}

const MAP_RETURN_KEY = 'yugi_mapa_posicao';

/** Inscreve na copa (ou encerra a atual, com `null`). */
export function setTournament(run: TournamentRun | null): SaveData {
  const data = loadProgress();
  data.tournament = run;
  saveProgress(data);
  return data;
}

/** O mapa já mostrou a chave atualizada. */
export function markTournamentSeen(): SaveData {
  const data = loadProgress();
  if (data.tournament) data.tournament.news = false;
  saveProgress(data);
  return data;
}

/** Empate na copa: conta no placar, não paga DP e a rodada recomeça. */
export function recordTournamentDraw(): TournamentRun | null {
  const data = loadProgress();
  data.draws += 1;
  data.tournament = data.tournament && replayRound(data.tournament);
  saveProgress(data);
  return data.tournament;
}

/** Fim de uma partida de torneio: avança a chave, paga os DP e entrega o prêmio do primeiro título. */
export function recordTournamentDuel(won: boolean, winnerLp: number): { rewardDp: number; prize: string | null; run: TournamentRun | null } {
  const data = loadProgress();
  if (data.tournament?.status !== 'aberto') return { rewardDp: 0, prize: null, run: data.tournament };
  const run = advanceRun(data.tournament, won, winnerLp);
  data.tournament = run;
  if (won) data.wins += 1;
  else data.losses += 1;
  const rewardDp = !won ? CUP_DP.out : run.status === 'campeao' ? CUP_DP.title : CUP_DP.semifinal;
  data.dp += rewardDp;
  let prize: string | null = null;
  const flag = titleFlag(run.cupId);
  if (run.status === 'campeao' && !data.storyFlags.includes(flag)) {
    data.storyFlags.push(flag);
    const { kind, id, name } = getCup(run.cupId).prize;
    prize = name;
    if (kind === 'card') addCardsToCollection(data, [Number(id)]);
    else (kind === 'sleeve' ? data.ownedSleeves : data.ownedPlaymats).push(id);
  }
  saveProgress(data);
  return { rewardDp, prize, run };
}

/** Pega um brilho do chão; devolve o save sem mudar nada se ele já foi pego. */
export function takeSparkle(day: string, id: string, reward: { dp: number; cardId?: number }): SaveData {
  const data = loadProgress();
  if (data.sparkles.day !== day) data.sparkles = { day, taken: [] };
  if (data.sparkles.taken.includes(id)) return data;
  data.sparkles.taken.push(id);
  data.dp += reward.dp;
  if (reward.cardId) addCardsToCollection(data, [reward.cardId]);
  saveProgress(data);
  return data;
}

export interface MapSpot {
  zone: string;
  x: number;
  y: number;
  facing: Facing;
}

const mapOwner = (save: SaveData): string => (save.player?.name ?? '') + save.currentNodeId;

/** Guarda onde o jogador está no mapa (rotas e interiores não ficam no save). */
export function setMapReturn(save: SaveData, spot: MapSpot): void {
  try {
    window.sessionStorage.setItem(MAP_RETURN_KEY, JSON.stringify({ ...spot, save: mapOwner(save) }));
  } catch {
    // sem sessionStorage, volta ao ponto inicial da cidade
  }
}

/** Outro personagem ou jogo reiniciado começa do ponto normal. */
export function getMapReturn(save: SaveData): MapSpot | null {
  try {
    const back = JSON.parse(window.sessionStorage.getItem(MAP_RETURN_KEY) ?? 'null') as (MapSpot & { save: string }) | null;
    return back && back.save === mapOwner(save) ? back : null;
  } catch {
    return null;
  }
}

const DUEL_NOTE_KEY = 'yugi_fim_duelo';

export interface DuelNote {
  npcId: string;
  rewardDp: number;
  badge: string | null;
}

/** Recado da página de duelo para o mapa: o duelista vencido comenta a derrota na volta. */
export function leaveDuelNote(note: DuelNote): void {
  try {
    window.sessionStorage.setItem(DUEL_NOTE_KEY, JSON.stringify(note));
  } catch {
    // sem sessionStorage, só não há comentário
  }
}

/** Lê e apaga o recado, para ele aparecer uma vez só. */
export function takeDuelNote(): DuelNote | null {
  try {
    const note = JSON.parse(window.sessionStorage.getItem(DUEL_NOTE_KEY) ?? 'null') as DuelNote | null;
    window.sessionStorage.removeItem(DUEL_NOTE_KEY);
    return note;
  } catch {
    return null;
  }
}

/** Salva só o perfil: DP, cartas e progresso ficam intactos. */
export function savePlayerProfile(profile: PlayerProfile): SaveData {
  const data = loadProgress();
  data.player = profile;
  saveProgress(data);
  return data;
}

/** Só um jogo recém-criado pode escolher o deck inicial; assim ninguém perde cartas nem decks. */
export function canChooseStarter(data: SaveData): boolean {
  const initial = createDefaultSave();
  const untouched = (['dp', 'collection', 'savedDecks', 'wins', 'losses', 'draws', 'packsOpened', 'defeatedNpcs', 'openedChests'] as const).every(
    (key) => JSON.stringify(data[key]) === JSON.stringify(initial[key]),
  );
  return data.player === null && untouched;
}

/** Troca o deck padrão de um jogo novo pelo escolhido na abertura. */
export function chooseStarterDeck(deckId: string): void {
  const data = loadProgress();
  if (!canChooseStarter(data)) return;
  const deck = getDeckById(deckId);
  data.collection = starterCollection(deck.cards);
  data.customDeck = [...deck.cards];
  data.savedDecks = [{ id: 'deck-1', name: deck.name, cards: [...deck.cards], extra: [...(deck.extra ?? [])] }];
  data.activeDeckId = 'deck-1';
  saveProgress(data);
}

export function setCurrentNode(nodeId: string): void {
  const data = loadProgress();
  data.currentNodeId = nodeId;
  saveProgress(data);
}

export function claimWorldChest(chestId: string, rewardDp: number): { save: SaveData; claimed: boolean } {
  const data = loadProgress();
  if (data.openedChests.includes(chestId)) {
    return { save: data, claimed: false };
  }
  data.openedChests.push(chestId);
  data.dp += Math.max(0, Math.floor(rewardDp));
  saveProgress(data);
  return { save: data, claimed: true };
}

export function buyAccessory(
  kind: 'sleeve' | 'playmat',
  id: string,
  priceDp: number,
): { ok: boolean; reason?: 'owned' | 'dp'; data: SaveData } {
  const data = loadProgress();
  const owned = kind === 'sleeve' ? data.ownedSleeves : data.ownedPlaymats;
  if (owned.includes(id)) {
    return { ok: false, reason: 'owned', data };
  }
  const cost = Math.max(0, Math.floor(priceDp));
  if (data.dp < cost) {
    return { ok: false, reason: 'dp', data };
  }
  data.dp -= cost;
  owned.push(id);
  if (kind === 'sleeve') {
    data.equippedSleeve = id;
  } else {
    data.equippedPlaymat = id;
  }
  saveProgress(data);
  return { ok: true, data };
}

export function equipAccessory(kind: 'sleeve' | 'playmat', id: string): SaveData {
  const data = loadProgress();
  const owned = kind === 'sleeve' ? data.ownedSleeves : data.ownedPlaymats;
  if (!owned.includes(id)) {
    return data;
  }
  if (kind === 'sleeve') {
    data.equippedSleeve = id;
  } else {
    data.equippedPlaymat = id;
  }
  saveProgress(data);
  return data;
}

export function saveDeckSlot(deckId: string, name: string, cards: number[], extra: number[]): SaveData {
  const data = loadProgress();
  const cleanName = name.trim() || 'Deck Sem Nome';
  const existing = data.savedDecks.find((d) => d.id === deckId);
  if (existing) {
    existing.name = cleanName;
    existing.cards = [...cards];
    existing.extra = [...extra];
  } else {
    data.savedDecks.push({ id: deckId, name: cleanName, cards: [...cards], extra: [...extra] });
  }
  if (data.activeDeckId === deckId) {
    data.customDeck = [...cards];
  }
  saveProgress(data);
  return data;
}

export function createNewDeckSlot(
  name: string,
  cards: number[] = [],
): { data: SaveData; deck: SavedDeckEntry } {
  const data = loadProgress();
  const newId = `deck-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const deck: SavedDeckEntry = {
    id: newId,
    name: name.trim() || `Deck ${data.savedDecks.length + 1}`,
    cards: [...cards],
    extra: [],
  };
  data.savedDecks.push(deck);
  saveProgress(data);
  return { data, deck };
}

export function deleteDeckSlot(deckId: string): SaveData {
  const data = loadProgress();
  if (data.savedDecks.length <= 1) {
    return data;
  }
  data.savedDecks = data.savedDecks.filter((d) => d.id !== deckId);
  if (!data.savedDecks.some((d) => d.id === data.activeDeckId)) {
    data.activeDeckId = data.savedDecks[0].id;
    data.customDeck = [...data.savedDecks[0].cards];
  }
  saveProgress(data);
  return data;
}

export function setActiveDeckSlot(deckId: string): SaveData {
  const data = loadProgress();
  const target = data.savedDecks.find((d) => d.id === deckId);
  if (!target) {
    return data;
  }
  data.activeDeckId = target.id;
  data.customDeck = [...target.cards];
  saveProgress(data);
  return data;
}

export function markStoryFlag(
  flagId: string,
  reward?: { dp?: number; cardIds?: number[] },
): SaveData {
  const data = loadProgress();
  if (data.storyFlags.includes(flagId)) {
    return data;
  }
  data.storyFlags.push(flagId);
  if (reward?.dp && reward.dp > 0) {
    data.dp += Math.floor(reward.dp);
  }
  if (reward?.cardIds && reward.cardIds.length > 0) {
    addCardsToCollection(data, reward.cardIds);
  }
  saveProgress(data);
  return data;
}

export function setPeriod(period: Period): SaveData {
  const data = loadProgress();
  data.period = period;
  saveProgress(data);
  return data;
}

export function recordCatch(fishId: string, size: number): SaveData {
  const data = loadProgress();
  const prev = data.fish[fishId] ?? { caught: 0, held: 0, best: 0 };
  data.fish[fishId] = { caught: prev.caught + 1, held: prev.held + 1, best: Math.max(prev.best, size) };
  saveProgress(data);
  return data;
}

/** Entrega um peixe de cada tipo da lista. */
export function giveFish(ids: string[]): SaveData {
  const data = loadProgress();
  for (const id of ids) if (data.fish[id]?.held) data.fish[id].held -= 1;
  saveProgress(data);
  return data;
}

/** Esvazia o balde, menos um de cada tipo em `reserved`; o Diário continua lembrando de tudo o que foi pescado. */
export function sellFish(dp: number, reserved: string[] = []): SaveData {
  const data = loadProgress();
  for (const [id, f] of Object.entries(data.fish)) f.held = reserved.includes(id) ? Math.min(1, f.held) : 0;
  data.dp += dp;
  saveProgress(data);
  return data;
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

/** Deck Adicional do deck em uso */
export function activeExtra(data: SaveData): number[] {
  return data.savedDecks.find((d) => d.id === data.activeDeckId)?.extra ?? [];
}

export function validateExtraDeck(extraIds: number[], catalog: Record<number, CardDef>, collection?: Record<number, number>): string[] {
  const errors: string[] = [];
  if (extraIds.length > MAX_EXTRA_DECK) errors.push(`O Deck Adicional aceita até ${MAX_EXTRA_DECK} cartas (atual: ${extraIds.length}).`);
  for (const id of new Set(extraIds)) {
    const name = catalog[id]?.name ?? String(id);
    const qty = extraIds.filter((c) => c === id).length;
    if (!catalog[id] || !isFusionCard(id)) errors.push(`${name} não é um monstro de Fusão.`);
    else if (qty > maxCopies(id)) errors.push(`${name}: máximo de ${maxCopies(id)} cópias por deck (atual: ${qty}).`);
    else if (collection && qty > (collection[id] ?? 0)) errors.push(`${name}: você possui ${collection[id] ?? 0}, mas colocou ${qty}.`);
  }
  return errors;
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
    if (isFusionCard(id)) errors.push(`${catalog[id].name} vai no Deck Adicional.`);
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const [idStr, qty] of Object.entries(counts)) {
    const id = Number(idStr);
    const name = catalog[id]?.name ?? idStr;
    const max = maxCopies(id);
    if (qty > max) {
      errors.push(`${name}: máximo de ${max} ${max === 1 ? 'cópia' : 'cópias'} por deck (atual: ${qty}).`);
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
