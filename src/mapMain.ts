import './styles/base.css';
import './styles/worldmap.css';
import { ALL_NPCS, getNpcById, getResidentDuel, isDuelLocked } from './duel/npcs.ts';
import { drawFace } from './game/duelBackdrop.ts';
import { NPC_APPEARANCES } from './world/npcAppearances.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { PACKS } from './cards/packs.ts';
import { getOverLimit, MIN_DECK_SIZE } from './duel/deckRules.ts';
import { adaptDeck, createRun, CUP_HOST, getBannedCards, getOpenCup, titleFlag, type CupDef } from './duel/tournament.ts';
import { PUZZLES } from './duel/puzzles.ts';
import { playClick, playItemGet, playPhase, playVictory } from './duel/sound.ts';
import { drawDuelDiskItem } from './character/duelDisk.ts';
import {
  claimWorldChest,
  countUniqueOwned,
  DUEL_DISK_FLAG,
  activeExtra,
  hasDuelDisk,
  getMapReturn,
  isNodeUnlocked,
  loadProgress,
  markStoryFlag,
  markTournamentSeen,
  setTournament,
  takeSparkle,
  recordCatch,
  setPeriod,
  giveFish,
  sellFish,
  setCurrentNode,
  setMapReturn,
  takeDuelNote,
  type SaveData,
} from './game/progress.ts';
import { AmbientSound, surfaceAt } from './world/ambientSound.ts';
import { showBracket } from './game/bracket.ts';
import { collectionRow, describeReward, showCollections, showPuzzles, showTrade } from './game/tradePanel.ts';
import { leaveTo, openCurtain } from './game/curtain.ts';
import { startFishing } from './game/fishing.ts';
import { openOptions } from './game/options.ts';
import { MusicPlayer } from './game/music.ts';
import { getSparkleReward, sparkleDay } from './world/sparkleData.ts';
import {
  claimCollection,
  describeSwaps,
  getCollections,
  getSpareTrade,
  getTrade,
  makeSpareTrade,
  makeTrade,
  NICO_FLAG,
  NICO_ID,
  planTrade,
  SPARES_NEEDED,
  type CollectionDef,
  type TradeDef,
} from './world/tradeData.ts';
import { friendFlag, getFriendLog, getFriendTalk } from './world/friendData.ts';
import { BENTO_ID, getRumor, rumorFlag } from './world/rumorData.ts';
import { getPeriod, PERIODS, type Period } from './world/timeData.ts';
import { zoneTrack } from './game/musicData.ts';
import { AREA_PLACES, AREA_ZONES, getObjectiveSpot, getPeopleAt, locate, type AreaPlace } from './world/areaData.ts';
import { AreaMapCanvas } from './world/areaMapCanvas.ts';
import { MinimapCanvas } from './world/minimapCanvas.ts';
import { getNews, getStandings } from './world/newsData.ts';
import { OverworldEngine, type InteractionEvent } from './world/overworldEngine.ts';
import { getKuribohSprite } from './world/pixelSprites.ts';
import { RegionMapCanvas } from './world/regionMapCanvas.ts';
import {
  findPendingStoryEvent,
  getCurrentObjective,
  RELIC_FRAGMENTS,
  type StoryEventDef,
} from './world/storyData.ts';
import { drawFish } from './world/fishArt.ts';
import { BOTTLE_FLAG, CHEST_FLAG, FISH, getBucket, getWater, hasRod, RARITY, rollBottle, rollChest, rollFish, SEA_CHEST } from './world/fishData.ts';
import { getPersonQuote, getReaction } from './world/reactionData.ts';
import { getLoreTalk, getRecords } from './world/loreData.ts';
import { finishFlag, getQuestLog, getQuestTalk, getWantedFish, isQuestRunning, LINA_ID, startFlag, type QuestTalk } from './world/questData.ts';
import { getDirectionalSpawn, getTownMap, TOWN_MAPS } from './world/townMaps.ts';
import { getNodeById, WORLD_NODES, type WorldNodeDef } from './world/worldData.ts';

const root = document.querySelector<HTMLDivElement>('#map-root');
if (!root) {
  throw new Error('Elemento #map-root não encontrado em mapa.html');
}

root.innerHTML = `
  <canvas id="map-canvas"></canvas>
  <header class="map-hud-top">
    <div class="town-banner" id="town-banner"></div>
    <div class="map-stats-bar" id="map-stats-bar"></div>
  </header>
  <div class="map-hint">WASD / Setas: andar • Shift: correr • E / Enter: interagir • M: Mapa • J: Diário • O: Opções</div>
  <button type="button" class="minimap-card" id="minimap-card" title="Abrir Mapa da Região [M]">
    <canvas id="minimap-canvas" width="184" height="184"></canvas>
    <span class="minimap-head"><span id="minimap-label">Região</span> <span class="minimap-key">M</span></span>
  </button>
  <div class="map-fade" id="map-fade"></div>
  <div id="dialog-layer"></div>
  <div id="modal-layer"></div>
`;

const canvas = root.querySelector<HTMLCanvasElement>('#map-canvas')!;
const townBanner = root.querySelector<HTMLDivElement>('#town-banner')!;
const hudTop = root.querySelector<HTMLElement>('.map-hud-top')!;
const statsBar = root.querySelector<HTMLDivElement>('#map-stats-bar')!;
const dialogLayer = root.querySelector<HTMLDivElement>('#dialog-layer')!;
const modalLayer = root.querySelector<HTMLDivElement>('#modal-layer')!;
const mapFade = root.querySelector<HTMLDivElement>('#map-fade')!;
const minimapLabel = root.querySelector<HTMLSpanElement>('#minimap-label')!;
const minimapCard = root.querySelector<HTMLButtonElement>('#minimap-card')!;
const minimap = new MinimapCanvas(root.querySelector<HTMLCanvasElement>('#minimap-canvas')!);

/** Os pacotes cobrem o catálogo inteiro (conferido em `test:duel`) */
const TOTAL_CARDS = new Set(PACKS.flatMap((p) => p.cardIds)).size;
const SHOP_HREF = '/deck.html?tab=shop&from=mapa';

let save: SaveData = loadProgress();
let regionOpen = false;
/** Aba do mapa: os arredores da vila ou a região toda */
let mapTab: 'arredores' | 'regiao' = 'arredores';
let journalOpen = false;
let newsOpen = false;
let storyPlaying = false;
let transitioning = false;
let selectedRegionNode: WorldNodeDef = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ambient = new AmbientSound();
const music = new MusicPlayer();
document.addEventListener('visibilitychange', () => ambient.setHidden(document.hidden));

const overworld = new OverworldEngine(canvas, save, {
  onInteract: (event) => handleInteraction(event),
  onStep: (tile) => ambient.step(surfaceAt(tile, getTownMap(overworld.getActiveZoneId()).biome)),
  onFrame: (zoneId, px, py, timeSec) => {
    ambient.update(getTownMap(zoneId), px, py, save.period === 'noite');
    music.play(zoneTrack(zoneId));
    if (!regionOpen) minimap.render({ save, zone: zoneId, x: px, y: py, time: timeSec, people: overworld.getPeople() });
    // Perto da borda de cima, a barra não pode esconder o jogador
    hudTop.classList.toggle('faded', overworld.getPlayerScreenY() < hudTop.offsetHeight + 60);
  },
});

// Voltar de um duelo ou da loja deixa o jogador onde estava
const back = getMapReturn(save);
if (back) overworld.restorePosition(back.zone, back.x, back.y, back.facing);
window.addEventListener('pagehide', () => {
  const pos = overworld.getPlayerPos();
  setMapReturn(save, {
    zone: overworld.getActiveZoneId(),
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    facing: overworld.getFacing(),
  });
});

minimapCard.addEventListener('click', () => {
  playClick();
  openRegionModal();
});

function renderHud(): void {
  const activeId = overworld.getActiveZoneId();
  const city = getNodeById(activeId);
  const zone = getTownMap(activeId);
  const displayName = city ? city.name : zone.displayName ?? 'Rota';
  const displaySub = city
    ? `${city.subtitle} • ${city.biome}`
    : zone.displaySubtitle ?? 'Estrada entre cidades';

  const obj = getCurrentObjective(save);
  const open = getQuestLog(save).filter((q) => !q.finished);
  const step = open[0]?.steps.find((s) => !s.done)?.text;
  townBanner.innerHTML = `
    <h1>${escapeHtml(displayName)}</h1>
    <p>${escapeHtml(displaySub)}</p>
    <div class="objective-strip"><strong>Objetivo:</strong> ${escapeHtml(obj.title)}</div>
    ${save.tournament?.status === 'aberto' ? `<div class="objective-strip quest"><strong>Copa:</strong> ${save.tournament.round === 0 ? 'jogue a semifinal' : 'jogue a final'}, com o Seu Otto</div>` : ''}
    ${step ? `<div class="objective-strip quest"><strong>Pedido:</strong> ${escapeHtml(step)}${open.length > 1 ? ` (+${open.length - 1})` : ''}</div>` : ''}
  `;
  minimapLabel.textContent = displayName;

  const uniqueOwned = countUniqueOwned(save);
  statsBar.innerHTML = `
    <span class="badge" title="Descanse na cama ou no café para mudar">${getPeriod(save.period).label}</span>
    <span class="badge badge-warn">Relíquias: ${save.badges.length} / 8</span>
    <span class="badge badge-ok">${save.dp} DP</span>
    <span class="badge">Cartas: ${uniqueOwned} / ${TOTAL_CARDS}</span>
    <button type="button" class="btn btn-sm" id="btn-open-journal" title="Pedidos e relíquias [J]">Diário [J]</button>
    <button type="button" class="btn btn-primary btn-sm" id="btn-open-region">Mapa [M]</button>
    <button type="button" class="btn btn-sm" id="btn-map-options">Opções [O]</button>
    <a class="btn btn-sm" href="/">← Menu</a>
  `;

  statsBar.querySelector('#btn-open-region')?.addEventListener('click', () => {
    playClick();
    openRegionModal();
  });
  statsBar.querySelector('#btn-open-journal')?.addEventListener('click', () => {
    playClick();
    openJournalModal();
  });
  statsBar.querySelector('#btn-map-options')?.addEventListener('click', showOptions);
}

function showOptions(): void {
  overworld.setPaused(true);
  openOptions({
    onClose: () => overworld.setPaused(dialogLayer.innerHTML.trim().length > 0 || regionOpen || journalOpen || newsOpen || storyPlaying),
  });
}

/** Retrato de quem fala; quem ainda não tem arte aparece só pelo nome. */
function portraitHtml(speaker: string): string {
  if (speaker === 'Lina') return '<img class="ds-dialog-portrait" src="/assets/retratos/lina.png" alt="" />';
  if (speaker === 'Kuriboh') return `<img class="ds-dialog-portrait kuriboh" src="${getKuribohSprite(0).toDataURL()}" alt="" />`;
  if (speaker === 'Disco de Duelo') return `<img class="ds-dialog-portrait" src="${drawDuelDiskItem().toDataURL()}" alt="" />`;
  // "Léo — Novato da Vila": só o nome interessa
  const name = speaker.split(' — ')[0];
  const look = LOOK_BY_NAME.get(name);
  if (!look) return '';
  const ready = faceUrls.get(name);
  if (!ready) {
    void drawFace(look, 24, false)
      .then((url) => {
        faceUrls.set(name, url);
        dialogLayer.querySelectorAll<HTMLImageElement>('[data-face]').forEach((img) => {
          if (img.dataset.face === name) img.src = url;
        });
      })
      .catch((err: unknown) => console.warn(err));
  }
  return `<img class="ds-dialog-portrait face" data-face="${escapeHtml(name)}" ${ready ? `src="${ready}"` : ''} alt="" />`;
}

/** Rostos já desenhados, por nome */
const faceUrls = new Map<string, string>();
/** Quem fala nas conversas é citado pelo nome; o visual vem do boneco do mapa. */
const LOOK_BY_NAME = new Map(
  [...ALL_NPCS, ...Object.values(TOWN_MAPS).flatMap((t) => t.townsfolk ?? [])].flatMap((p) => (NPC_APPEARANCES[p.id] ? [[p.name, NPC_APPEARANCES[p.id]] as const] : [])),
);

/** A Lina entrega o disco; só depois disso a loja abre a compra. */
function receiveDuelDisk(): void {
  playClick();
  showDialog({
    title: 'Lina',
    tag: 'Loja de Cartas',
    text: `“Bom dia, ${save.player?.name ?? 'duelista'}! Estava te esperando. Estica o braço esquerdo… isso, assim!”`,
    secondaryLabel: 'Próximo →',
  });
  afterDialog = () => {
    save = markStoryFlag(DUEL_DISK_FLAG);
    overworld.syncSave(save);
    renderHud();
    playItemGet();
    showDialog({
      title: 'Disco de Duelo',
      tag: 'Item recebido',
      text: 'Você prendeu o Disco de Duelo no braço! Encaixe o deck, abra a lâmina e as cartas ganham vida. Agora os duelistas vão aceitar o seu desafio.',
      secondaryLabel: 'Próximo →',
    });
    afterDialog = () =>
      showDialog({
        title: 'Lina',
        tag: 'Loja de Cartas',
        text: '“Ficou ótimo em você! O Léo está na praça, doido por um duelo. Vai lá estrear, e volte quando quiser pacotes novos.”',
      });
  };
}

/** Encadeia falas; `onEnd` roda depois da última, mesmo se fecharem com Esc. */
function playLines(lines: { speaker: string; text: string }[], onEnd?: () => void): void {
  const [line, ...rest] = lines;
  if (!line) {
    onEnd?.();
    return;
  }
  playClick();
  const more = rest.length > 0 || onEnd !== undefined;
  showDialog({ title: line.speaker, text: `“${line.text}”`, secondaryLabel: more ? 'Próximo →' : undefined });
  if (more) afterDialog = () => playLines(rest, onEnd);
}

/** Conversa da trama ou de um pedido, se a pessoa tiver algo novo a dizer. */
function runSpecialTalk(personId: string): boolean {
  const lore = getLoreTalk(personId, save);
  if (lore) {
    // Guarda antes de conversar: fechar no meio não repete tudo
    save = markStoryFlag(lore.flag, lore.gift?.cardId ? { cardIds: [lore.gift.cardId] } : undefined);
    overworld.syncSave(save);
    const { gift } = lore;
    playLines(
      lore.lines,
      gift &&
        (() => {
          playItemGet();
          showDialog({ title: gift.title, tag: gift.cardId ? 'Carta recebida' : 'Item recebido', text: gift.text, cardId: gift.cardId });
        }),
    );
    return true;
  }
  const talk = getQuestTalk(personId, save);
  if (talk) {
    runQuestTalk(talk);
    return true;
  }
  const friend = getFriendTalk(personId, save);
  if (!friend) return false;
  const { dp, cardId, text } = friend.gift;
  save = markStoryFlag(friendFlag(friend), { dp, cardIds: cardId ? [cardId] : [] });
  overworld.syncSave(save);
  renderHud();
  playLines(friend.lines, () => {
    playItemGet();
    showDialog({ title: friend.name, tag: 'Amizade', text, cardId });
  });
  return true;
}

/** Escolhe até quando descansar; é o único jeito de o tempo passar. */
function offerRest(title: string, text: string): void {
  showDialog({
    title,
    text,
    secondaryLabel: 'Agora não',
    extras: PERIODS.filter((p) => p.id !== save.period).map((p) => ({ label: p.until, onClick: () => restUntil(p.id) })),
  });
}

function restUntil(period: Period): void {
  if (transitioning) return;
  transitioning = true;
  overworld.setPaused(true);
  mapFade.classList.add('active');
  window.setTimeout(async () => {
    save = setPeriod(period);
    overworld.reload(save);
    renderHud();
    await overworld.ready();
    mapFade.classList.remove('active');
    transitioning = false;
    const { label, arrival } = getPeriod(period);
    showDialog({ title: label, text: arrival });
  }, 450);
}

/** Quem fica na mesa de desafios do café */
const PUZZLE_HOSTS = PUZZLES.map((p) => p.author.id);

async function openPuzzles(): Promise<void> {
  const cards = await cardsOrExcuse('Mesa de desafios', 'Alguém derrubou café nas cartas. Tente daqui a pouco.');
  if (!cards) return;
  holdForPanel();
  showPuzzles({
    host: modalLayer,
    list: PUZZLES,
    flags: save.storyFlags,
    cards,
    onPlay: (p) => leaveTo(`/duelo.html?desafio=${encodeURIComponent(p.id)}&from=mapa`),
    onClose: closeRegionModal,
  });
}

let rumorTurn = 0;

function tellRumor(): void {
  const rumor = getRumor(save, rumorTurn++);
  save = markStoryFlag(rumorFlag(rumor));
  overworld.syncSave(save);
  playClick();
  showDialog({ title: 'Bento', tag: 'Boato', text: `“${rumor.text}”`, extras: [{ label: 'Tem outro?', onClick: tellRumor }] });
}

/** Aceitar, cumprir uma etapa ou encerrar o pedido de um morador. */
function runQuestTalk(talk: QuestTalk): void {
  const { quest } = talk;
  const keep = (flag: string, reward?: { dp: number; cardIds: number[] }): void => {
    save = markStoryFlag(flag, reward);
    overworld.syncSave(save);
    renderHud();
  };
  if (talk.kind === 'offer') {
    playClick();
    showDialog({
      title: quest.giverName,
      tag: 'Pedido',
      text: `“${quest.offer}”`,
      secondaryLabel: 'Agora não',
      extras: [
        ...(quest.giverId === LINA_ID ? [{ label: 'Ver pacotes', href: SHOP_HREF }] : []),
        {
          label: 'Pode deixar!',
          main: true,
          onClick: () => {
            keep(startFlag(quest));
            playLines([{ speaker: quest.giverName, text: quest.accepted }]);
          },
        },
      ],
    });
    return;
  }
  if (talk.kind === 'task') {
    // Guarda antes de conversar: fechar no meio não perde a entrega
    keep(talk.flag);
    playLines(talk.lines);
    return;
  }
  const { dp, cardId, text } = quest.reward;
  const fish = quest.tasks.flatMap((t) => t.fish ?? []);
  if (fish.length > 0) save = giveFish(fish);
  keep(finishFlag(quest), { dp, cardIds: cardId ? [cardId] : [] });
  playLines(quest.finish, () => {
    playItemGet();
    showDialog({ title: quest.title, tag: 'Pedido concluído', text, cardId });
    // Quem pediu ainda pode ter algo a contar
    if (getLoreTalk(quest.giverId, save)) afterDialog = () => runSpecialTalk(quest.giverId);
  });
}

let catalog: Promise<Record<number, CardDef>> | null = null;

function loadCatalog(): Promise<Record<number, CardDef>> {
  catalog ??= fetch('/data/cards-fase1.json')
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar as cartas`);
      return res.json() as Promise<CardCatalog>;
    })
    .then((data) => data.cards)
    .catch((err: unknown) => {
      catalog = null;
      throw err;
    });
  return catalog;
}

/** Catálogo para as conversas do mapa; `null` (com aviso) se não carregar. */
async function cardsOrExcuse(speaker: string, excuse: string): Promise<Record<number, CardDef> | null> {
  overworld.setPaused(true);
  try {
    return await loadCatalog();
  } catch (err) {
    console.warn(err);
    showDialog({ title: speaker, text: `“${excuse}”` });
    return null;
  }
}

/** Abre um painel no lugar do mapa, como o jornal e a chave da copa. */
function holdForPanel(): void {
  regionOpen = false;
  journalOpen = false;
  newsOpen = true;
  overworld.setPaused(true);
}

function afterTrade(next: SaveData | null, done: Parameters<typeof showDialog>[0]): void {
  closeRegionModal();
  if (!next) {
    showDialog({ title: done.title, text: '“Ué, suas cartas mudaram. Fala comigo de novo?”' });
    return;
  }
  save = next;
  overworld.syncSave(save);
  renderHud();
  playItemGet();
  showDialog(done);
}

/** Troca com um morador: mostra as duas cartas e o que muda nos decks. */
async function openTrade(trade: TradeDef): Promise<void> {
  const cards = await cardsOrExcuse(trade.personName, 'Onde foi que eu guardei a carta? Volta daqui a pouco!');
  if (!cards) return;
  const plan = planTrade(save, [trade.give], trade.get, cards);
  const [give, get] = [cards[trade.give], cards[trade.get]];
  const blocked = plan.ok
    ? undefined
    : plan.reason === 'falta'
      ? `Falta ${give.name}. Procure nos pacotes da Lina e nos brilhos pelo chão.`
      : `${give.name} está no seu deck da copa. Termine o torneio antes de trocar.`;
  holdForPanel();
  showTrade({
    host: modalLayer,
    title: `Troca com ${trade.personName}`,
    ask: trade.ask,
    give: [give],
    get,
    owned: (id) => save.collection[id] ?? 0,
    blocked,
    warning: plan.ok ? describeSwaps(plan.swaps, cards) || undefined : undefined,
    onClose: closeRegionModal,
    onTrade: () => afterTrade(makeTrade(trade, cards), { title: trade.personName, tag: `Recebeu ${get.name}`, text: `“${trade.thanks}”`, cardId: get.id }),
  });
}

/** Nico: três repetidas por uma rara, uma vez por dia. */
async function openSpareTrade(): Promise<void> {
  const cards = await cardsOrExcuse('Colecionador Nico', 'Derrubei a minha caixa de repetidas… Me dá um minuto?');
  if (!cards) return;
  const offer = getSpareTrade(save, cards);
  if (offer.done) {
    showDialog({ title: 'Colecionador Nico', text: '“Por hoje chega de troca, senão a Lina me expulsa! Amanhã eu trago outra carta.”' });
    return;
  }
  const get = cards[offer.get];
  const missing = SPARES_NEEDED - offer.give.length;
  holdForPanel();
  showTrade({
    host: modalLayer,
    title: 'Repetidas do Nico',
    ask: `Me dá ${SPARES_NEEDED} repetidas e leva a carta de hoje. Amanhã eu trago outra!`,
    give: offer.give.map((id) => cards[id]),
    get,
    owned: (id) => save.collection[id] ?? 0,
    blocked: missing > 0 ? `${missing === 1 ? 'Falta 1 repetida' : `Faltam ${missing} repetidas`}. Só valem cópias comuns e raras que nenhum deck usa.` : undefined,
    onClose: closeRegionModal,
    onTrade: () =>
      afterTrade(makeSpareTrade(offer, cards), { title: 'Colecionador Nico', tag: `Recebeu ${get.name}`, text: '“Negócio fechado! Repetida para um é novidade para outro.”', cardId: get.id }),
  });
}

async function openCollections(): Promise<void> {
  const cards = await cardsOrExcuse('Colecionador Nico', 'Cadê o meu álbum? Estava aqui agora mesmo!');
  if (!cards) return;
  save = markStoryFlag(NICO_FLAG);
  overworld.syncSave(save);
  holdForPanel();
  showCollections({
    host: modalLayer,
    list: getCollections(save, cards),
    cards,
    onClose: closeRegionModal,
    onClaim: (def: CollectionDef) => {
      afterTrade(claimCollection(def, cards), { title: 'Colecionador Nico', tag: describeReward(def, cards), text: `“${def.praise}”`, cardId: def.reward.cardId });
      afterDialog = () => void openCollections();
    },
  });
}

/** Seu Otto: abre a chave em andamento ou oferece a inscrição. */
async function talkAboutCup(): Promise<void> {
  playClick();
  if (save.tournament) {
    openBracket();
    return;
  }
  overworld.setPaused(true);
  const cup = getOpenCup(save.storyFlags);
  const first = !save.storyFlags.includes(titleFlag(cup.id));
  showDialog({
    title: 'Seu Otto',
    tag: cup.name,
    text: `“${cup.rule} São quatro na chave, e quem perde sai.${first ? ` O prêmio é especial: ${cup.prize.name}!` : ''} Quer se inscrever?”`,
    secondaryLabel: 'Agora não',
    extras: [{ label: 'Fazer inscrição', main: true, onClick: () => void enterCup(cup) }],
  });
}

const listNames = (ids: number[], cards: Record<number, CardDef>): string => {
  const names = [...new Set(ids)].map((id) => cards[id]?.name ?? `carta ${id}`);
  return names.length > 6 ? `${names.slice(0, 5).join(', ')} e mais ${names.length - 5}` : names.join(', ');
};

/** Confere o deck antes de inscrever e explica o que não vale. */
async function enterCup(cup: CupDef): Promise<void> {
  const cards = await cardsOrExcuse('Seu Otto', 'Perdi o caderno de inscrições… Tente de novo daqui a pouco.');
  if (!cards) return;
  const start = (deck: number[]): void => {
    save = setTournament(createRun(cup, deck, cards, Math.random, activeExtra(save)));
    overworld.syncSave(save);
    renderHud();
    openBracket();
  };
  const banned = getBannedCards(save.customDeck, cup, cards);
  const extra = getOverLimit(save.customDeck);
  if (banned.length === 0 && extra.length === 0 && save.customDeck.length >= MIN_DECK_SIZE) {
    start(save.customDeck);
    return;
  }
  const swap = adaptDeck(save.customDeck, cup, cards, save.collection);
  const problem = banned.length
    ? `Não vale nesta copa: ${listNames(banned, cards)}.`
    : extra.length
      ? `Cópias demais no deck: ${listNames(extra, cards)}.`
      : `Seu deck precisa ter pelo menos ${MIN_DECK_SIZE} cartas.`;
  const edit = { label: 'Editar deck', href: '/deck.html' };
  if (!swap) {
    showDialog({
      title: 'Seu Otto',
      tag: 'Deck fora da regra',
      text: `“${problem} E você ainda não tem cartas válidas para completar ${MIN_DECK_SIZE}. Abra uns pacotes na Lina e volte!”`,
      extras: [edit],
    });
    return;
  }
  showDialog({
    title: 'Seu Otto',
    tag: 'Deck fora da regra',
    text: `“${problem} Quer que eu troque só para a copa? O seu deck de verdade fica como está.”`,
    secondaryLabel: 'Agora não',
    extras: [
      edit,
      {
        label: 'Trocar só para a copa',
        main: true,
        onClick: () =>
          showDialog({
            title: 'Deck da copa',
            tag: `${swap.cards.length} cartas`,
            text: `Entram: ${listNames(swap.in, cards) || 'nenhuma'}.`,
            secondaryLabel: 'Cancelar',
            extras: [{ label: 'Entrar na copa', main: true, onClick: () => start(swap.cards) }],
          }),
      },
    ],
  });
}

function openBracket(): void {
  const run = save.tournament;
  if (!run) return;
  holdForPanel();
  const end = (): void => {
    save = setTournament(null);
    overworld.syncSave(save);
    renderHud();
    closeRegionModal();
  };
  void showBracket({
    host: modalLayer,
    save,
    run,
    onPlay: () => leaveTo('/duelo.html?torneio=1&from=mapa'),
    onLater: closeRegionModal,
    onQuit: () => {
      closeRegionModal();
      showDialog({
        title: 'Seu Otto',
        text: '“Vai mesmo sair da copa? Aí a sua vaga acaba, mas pode se inscrever de novo quando quiser.”',
        secondaryLabel: 'Continuar na copa',
        extras: [{ label: 'Sair da copa', onClick: end }],
      });
    },
    onFinish: end,
  });
}

/** Joga a linha na água à frente do jogador. */
function goFishing(): void {
  const water = getWater(overworld.getActiveZoneId());
  if (!water) return;
  if (!hasRod(save)) {
    playClick();
    showDialog({ title: 'Mar', text: 'Dá para ver uns peixes passando. Com uma vara de pesca, quem sabe…' });
    return;
  }
  const { fish, size } = rollFish(water, Math.random, getWantedFish(save));
  const bottle = rollBottle(save);
  const chest = !bottle && rollChest(save);
  const again = { label: 'Pescar de novo', main: true, onClick: goFishing };
  overworld.setPaused(true);
  startFishing({
    host: root!,
    raised: overworld.getPlayerScreenY() > window.innerHeight - 230,
    fish,
    onPhase: (phase) => overworld.setLine(phase),
    onEnd: (result) => {
      overworld.setLine(null);
      if (result === 'desistiu') {
        overworld.setPaused(false);
        return;
      }
      if (result !== 'pegou') {
        const text = {
          cedo: 'Você puxou antes da hora e o peixe foi embora.',
          tarde: 'O peixe comeu a isca e saiu de fininho.',
          escapou: 'A linha afrouxou e o peixe escapou. Foi por pouco!',
        }[result];
        showDialog({ title: 'Escapou!', text, extras: [again] });
        return;
      }
      if (bottle) {
        save = markStoryFlag(BOTTLE_FLAG);
        overworld.syncSave(save);
        playItemGet();
        showDialog({
          title: 'Garrafa',
          tag: 'Guardada no Diário',
          text: 'Não era um peixe! É uma garrafa bem fechada, com um bilhete muito antigo dentro.',
          extras: [again],
        });
        return;
      }
      if (chest) {
        save = markStoryFlag(CHEST_FLAG, { dp: SEA_CHEST.dp, cardIds: [SEA_CHEST.cardId] });
        overworld.syncSave(save);
        renderHud();
        playItemGet();
        showDialog({ title: 'Baú do mar', text: SEA_CHEST.text, secondaryLabel: 'Abrir →' });
        afterDialog = () => {
          playItemGet();
          showDialog({ title: 'Baú do mar', tag: 'Carta recebida', text: SEA_CHEST.reward, cardId: SEA_CHEST.cardId, extras: [again] });
        };
        return;
      }
      const before = save.fish[fish.id];
      save = recordCatch(fish.id, size);
      overworld.syncSave(save);
      playItemGet();
      const news = !before ? 'Novo no Diário!' : size > before.best ? 'Seu maior até agora!' : '';
      showDialog({
        title: fish.name,
        tag: [RARITY[fish.rarity].label, `${size} cm`].join(' • '),
        text: [news, fish.text].filter(Boolean).join(' '),
        image: drawFish(fish.id),
        extras: [again],
      });
    },
  });
}

function sellBucket(): void {
  const reserved = getWantedFish(save);
  const { count, dp } = getBucket(save, reserved);
  save = sellFish(dp, reserved);
  overworld.syncSave(save);
  renderHud();
  playItemGet();
  showDialog({
    title: 'Seu Nilo',
    tag: `+${dp} DP`,
    text: `“${count === 1 ? 'Um peixe só, mas bem escolhido' : `${count} peixes! O mar gosta de você`}. Aqui está, ${dp} DP.”`,
  });
}

/** Botão que segue a conversa: o último, seja "Próximo", "Fechar" ou "Desafiar". */
function getDialogAction(): HTMLElement | undefined {
  return [...dialogLayer.querySelectorAll<HTMLElement>('.ds-dialog-actions .btn')].pop();
}

function focusDialogAction(): void {
  getDialogAction()?.focus({ preventScroll: true });
}

// "E" (e Enter, se o foco saiu do diálogo) segue a conversa. Na fase de captura e sem
// propagar: senão o mesmo toque que fecha o diálogo falaria com o NPC de novo.
window.addEventListener(
  'keydown',
  (e) => {
    const isInteract = e.key.toLowerCase() === 'e' || (e.key === 'Enter' && !dialogLayer.contains(e.target as Node));
    const action = getDialogAction();
    if (!action || regionOpen || journalOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const buttons = [...dialogLayer.querySelectorAll<HTMLElement>('.ds-dialog-actions .btn')];
      const at = buttons.indexOf(document.activeElement as HTMLElement);
      const step = e.key === 'ArrowRight' ? 1 : -1;
      buttons[(at + step + buttons.length) % buttons.length].focus({ preventScroll: true });
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!isInteract) return;
    e.preventDefault();
    e.stopPropagation();
    const focused = dialogLayer.contains(document.activeElement) ? (document.activeElement as HTMLElement) : action;
    if (!e.repeat) (focused.matches('.btn') ? focused : action).click();
  },
  true,
);

// Segurar Enter não pode atravessar o diálogo recém-aberto
dialogLayer.addEventListener('keydown', (e) => {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
});

/** O que vem depois da conversa aberta, se houver */
let afterDialog: (() => void) | null = null;

function closeDialog(): void {
  dialogLayer.innerHTML = '';
  overworld.setPaused(regionOpen || journalOpen || newsOpen || storyPlaying);
  const next = afterDialog;
  afterDialog = null;
  next?.();
}

function showDialog(opts: {
  title: string;
  tag?: string;
  text: string;
  primaryLabel?: string;
  primaryHref?: string;
  /** Mais opções, entre "Fechar" e a principal */
  extras?: { label: string; href?: string; main?: boolean; onClick?: () => void }[];
  /** Mostra esta carta no lugar do retrato */
  cardId?: number;
  /** Ou este desenho */
  image?: string;
  secondaryLabel?: string;
}): void {
  overworld.setPaused(true);
  dialogLayer.innerHTML = `
    <div class="ds-dialog" role="dialog">
      ${opts.cardId ? `<img class="ds-dialog-portrait card" src="/cards/${opts.cardId}.jpg" alt="" />` : opts.image ? `<img class="ds-dialog-portrait fish" src="${opts.image}" alt="" />` : portraitHtml(opts.title)}
      <div class="ds-dialog-head">
        <span class="ds-dialog-name">${escapeHtml(opts.title)}</span>
        ${opts.tag ? `<span class="badge badge-warn">${escapeHtml(opts.tag)}</span>` : ''}
      </div>
      <p class="ds-dialog-text">${escapeHtml(opts.text)}</p>
      <div class="ds-dialog-actions">
        <button type="button" class="btn btn-sm" id="btn-dialog-close">${escapeHtml(opts.secondaryLabel ?? 'Fechar')}</button>
        ${(opts.extras ?? []).map((x, i) => (x.href ? `<a class="btn ${x.main ? 'btn-primary ' : ''}btn-sm" href="${escapeHtml(x.href)}">${escapeHtml(x.label)}</a>` : `<button type="button" class="btn ${x.main ? 'btn-primary ' : ''}btn-sm" data-extra="${i}">${escapeHtml(x.label)}</button>`)).join('')}
        ${opts.primaryLabel && opts.primaryHref ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(opts.primaryHref)}">${escapeHtml(opts.primaryLabel)}</a>` : ''}
      </div>
    </div>
  `;
  dialogLayer.querySelector('#btn-dialog-close')?.addEventListener('click', closeDialog);
  dialogLayer.querySelectorAll<HTMLElement>('[data-extra]').forEach((el) =>
    el.addEventListener('click', () => {
      closeDialog();
      opts.extras?.[Number(el.dataset.extra)].onClick?.();
    }),
  );
  focusDialogAction();
}

const duelHref = (npcId: string): string => `/duelo.html?npc=${encodeURIComponent(npcId)}&from=mapa`;

function handleInteraction(event: InteractionEvent): void {
  switch (event.kind) {
    case 'npc': {
      const npc = getNpcById(event.npcId);
      if (!npc) return;
      if (!hasDuelDisk(save)) {
        playClick();
        showDialog({
          title: `${npc.name} — ${npc.title}`,
          text: '“Ué, cadê o seu Disco de Duelo? Sem ele não dá para jogar. A Lina, da Loja de Cartas, deve ter um para você!”',
        });
        return;
      }
      if (runSpecialTalk(npc.id)) return;
      if (npc.needs && isDuelLocked(npc.id, save)) {
        playClick();
        showDialog({ title: `${npc.name} — ${npc.title}`, text: `“${npc.needs.quote}”` });
        return;
      }
      const defeated = save.defeatedNpcs.includes(npc.id);
      const reward = defeated ? npc.rewardDpRepeat : npc.rewardDpFirst;
      const tag = defeated
        ? `Vencido • +${reward} DP`
        : npc.badgeName
          ? `Mestre • ${npc.badgeName} • +${reward} DP`
          : npc.stage
            ? `${npc.stage} • +${reward} DP`
            : `+${reward} DP`;
      showDialog({
        title: `${npc.name} — ${npc.title}`,
        tag,
        text: `“${defeated ? (getPersonQuote(npc.id, save) ?? npc.quoteRematch) : npc.quoteIntro}”`,
        primaryLabel: defeated ? 'Revanche!' : 'Desafiar para Duelo!',
        primaryHref: duelHref(npc.id),
      });
      break;
    }
    case 'townsfolk': {
      if (event.person.id === CUP_HOST && save.defeatedNpcs.includes('novato-leo')) {
        void talkAboutCup();
        return;
      }
      if (runSpecialTalk(event.person.id)) return;
      playClick();
      const trade = getTrade(event.person.id, save);
      const duel = getResidentDuel(event.person.id, save);
      const beaten = duel !== null && save.defeatedNpcs.includes(duel.id);
      const placeQuote = event.person.placeQuote && !isQuestRunning(event.person.id, save) ? event.person.quote : null;
      const bucket = getBucket(save, getWantedFish(save));
      const sells = event.person.id === 'folk-porto-4' && bucket.count > 0;
      showDialog({
        title: event.person.name,
        tag: duel && !beaten ? `${duel.stage} • +${duel.rewardDpFirst} DP` : event.person.role,
        text: `“${duel && !beaten ? duel.quoteIntro : (placeQuote ?? getPersonQuote(event.person.id, save) ?? duel?.quoteRematch ?? event.person.quote)}”`,
        extras: [
          ...(duel && beaten ? [{ label: 'Revanche!', href: duelHref(duel.id) }] : []),
          ...(trade ? [{ label: 'Trocar cartas', main: !sells && (!duel || beaten), onClick: () => void openTrade(trade) }] : []),
          ...(event.person.id === NICO_ID
            ? [
                { label: 'Trocar repetidas', onClick: () => void openSpareTrade() },
                { label: 'Ver coleções', main: true, onClick: () => void openCollections() },
              ]
            : []),
          ...(PUZZLE_HOSTS.includes(event.person.id) ? [{ label: 'Ver desafios', main: true, onClick: () => void openPuzzles() }] : []),
          ...(event.person.id === BENTO_ID
            ? [
                { label: 'Passar o tempo', onClick: () => offerRest('Bento', '“Fica à vontade. O café vai enchendo a xícara sozinho. Até que horas?”') },
                { label: 'Ouvir um boato', main: true, onClick: tellRumor },
              ]
            : []),
          ...(sells ? [{ label: `Vender ${bucket.count === 1 ? '1 peixe' : `${bucket.count} peixes`} (${bucket.dp} DP)`, main: true, onClick: sellBucket }] : []),
          ...(duel && !beaten ? [{ label: 'Desafiar para Duelo!', main: true, href: duelHref(duel.id) }] : []),
        ],
      });
      break;
    }
    case 'shop': {
      if (!hasDuelDisk(save)) {
        receiveDuelDisk();
        return;
      }
      const talk = event.shop.name === 'Lina' ? getQuestTalk(LINA_ID, save) : null;
      if (talk) {
        runQuestTalk(talk);
        return;
      }
      showDialog({
        title: event.shop.name,
        tag: 'Loja de Cartas',
        text: `“${(event.shop.name === 'Lina' ? getReaction(LINA_ID, save) : null) ?? event.shop.quote}”`,
        primaryLabel: 'Abrir Loja de Pacotes',
        primaryHref: SHOP_HREF,
      });
      break;
    }
    case 'thing': {
      playClick();
      const { flag, reward } = event.thing;
      if (event.thing.puzzles) {
        void openPuzzles();
        break;
      }
      if (event.thing.rest) {
        offerRest(event.thing.title, event.thing.text);
        break;
      }
      if (flag && !save.storyFlags.includes(flag)) {
        save = markStoryFlag(flag, reward && { dp: reward.dp, cardIds: reward.cardId ? [reward.cardId] : [] });
        overworld.syncSave(save);
        renderHud();
        showDialog({ title: event.thing.title, tag: 'Guardado no Diário', text: event.thing.text, secondaryLabel: reward ? 'Próximo →' : undefined });
        if (reward) {
          afterDialog = () => {
            playItemGet();
            showDialog({ title: reward.title, tag: 'Carta recebida', text: reward.text, cardId: reward.cardId });
          };
        }
        break;
      }
      showDialog({
        title: event.thing.title,
        text: event.thing.text,
        primaryLabel: event.thing.action?.label,
        primaryHref: event.thing.action?.href,
        extras: event.thing.computer
          ? [
              { label: 'Tutorial', href: '/duelo.html?tutorial=select&from=mapa' },
              { label: 'Notícias', onClick: openNews },
            ]
          : undefined,
      });
      break;
    }
    case 'sign': {
      playClick();
      showDialog({
        title: 'Placa',
        text: event.text.replace('{nome}', save.player?.name ?? 'duelista'),
      });
      break;
    }
    case 'water':
      goFishing();
      break;
    case 'sealed_exit': {
      const { seal } = event;
      const opens = 'needs' in seal && save.storyFlags.includes(seal.needs) ? seal.opens : null;
      if (opens && 'flag' in seal) {
        save = markStoryFlag(seal.flag);
        overworld.syncSave(save);
        playItemGet();
      } else {
        playClick();
      }
      showDialog({ title: seal.title, text: opens ?? seal.closed });
      break;
    }
    case 'pickup': {
      if (event.pickup.look === 'brilho') {
        const day = sparkleDay();
        const reward = getSparkleReward(event.pickup.flag, day);
        save = takeSparkle(day, event.pickup.flag, reward);
        overworld.syncSave(save);
        renderHud();
        playItemGet();
        showDialog({ title: reward.title, tag: 'Achado', text: reward.text, cardId: reward.cardId });
        break;
      }
      const { flag, spot, itemName, count, total } = event.pickup;
      save = markStoryFlag(flag);
      overworld.syncSave(save);
      renderHud();
      playItemGet();
      showDialog({
        title: itemName,
        tag: spot.hidden ? 'Tesouro' : total ? `${count} de ${total}` : 'Guardada no Diário',
        text: total && total > 1 && count === total ? `${spot.text} Era a última! Hora de devolver todas.` : spot.text,
      });
      break;
    }
    case 'chest': {
      const res = claimWorldChest(event.chest.id, event.chest.rewardDp);
      save = res.save;
      overworld.syncSave(save);
      renderHud();
      if (res.claimed) {
        playVictory();
        showDialog({
          title: event.chest.label,
          tag: `+${event.chest.rewardDp} DP`,
          text: `Você encontrou ${event.chest.rewardDp} Duel Points escondidos no mapa!`,
        });
      } else {
        playClick();
        showDialog({
          title: event.chest.label,
          tag: 'Vazio',
          text: 'Você já abriu este baú.',
        });
      }
      break;
    }
    case 'locked_exit': {
      playClick();
      showDialog({
        title: 'Rota bloqueada',
        tag: `Exige ${event.requiresBadges} insígnias`,
        text: `Você ainda precisa conquistar mais ${event.requiresBadges - save.badges.length} Insígnia(s) para avançar até ${event.targetName}.`,
      });
      break;
    }
    case 'enter_exit': {
      travelToTown(event.targetNodeId, event.fromZoneId);
      break;
    }
  }
}

function travelToTown(zoneId: string, fromZoneId?: string): void {
  if (transitioning) return;
  const city = getNodeById(zoneId);
  if (city && !isNodeUnlocked(city, save)) return;

  transitioning = true;
  overworld.setPaused(true);
  playPhase();
  mapFade.classList.add('active');

  window.setTimeout(async () => {
    if (city) {
      setCurrentNode(zoneId);
      save = loadProgress();
      selectedRegionNode = city;
    }
    const dirSpawn = fromZoneId ? getDirectionalSpawn(zoneId, fromZoneId) : null;
    overworld.syncSave(save);
    overworld.loadTown(zoneId, dirSpawn ?? undefined);
    renderHud();
    closeRegionModal();
    closeDialog();
    // Só clareia com o cenário e os moradores prontos
    await overworld.ready();
    mapFade.classList.remove('active');
    overworld.setPaused(false);
    transitioning = false;
    triggerPendingStory();
  }, 270);
}

function closeRegionModal(): void {
  regionOpen = false;
  newsOpen = false;
  journalOpen = false;
  modalLayer.innerHTML = '';
  overworld.setPaused(dialogLayer.innerHTML.trim().length > 0 || storyPlaying);
}

function openRegionModal(): void {
  newsOpen = false;
  journalOpen = false;
  regionOpen = true;
  overworld.setPaused(true);
  selectedRegionNode = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];
  mapTab = locate(overworld.getActiveZoneId(), 0, 0) ? 'arredores' : 'regiao';
  renderMapModal();
}

function renderMapModal(): void {
  if (mapTab === 'arredores') renderAreaModal();
  else renderRegionModal();
}

const mapTabsHtml = (): string => `
  <div class="map-tabs" role="group" aria-label="Mapa">
    <button type="button" class="btn btn-sm ${mapTab === 'arredores' ? 'btn-primary' : ''}" data-map-tab="arredores" aria-pressed="${mapTab === 'arredores'}">Vila e arredores</button>
    <button type="button" class="btn btn-sm ${mapTab === 'regiao' ? 'btn-primary' : ''}" data-map-tab="regiao" aria-pressed="${mapTab === 'regiao'}">Região</button>
  </div>
  <button type="button" class="btn btn-sm" id="btn-close-region">Fechar [Esc]</button>
`;

function bindMapModal(): void {
  modalLayer.querySelector('#btn-close-region')?.addEventListener('click', closeRegionModal);
  modalLayer.querySelector('#region-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeRegionModal();
  });
  modalLayer.querySelectorAll<HTMLButtonElement>('[data-map-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const tab = btn.dataset.mapTab === 'regiao' ? 'regiao' : 'arredores';
      if (tab === mapTab) return;
      playClick();
      mapTab = tab;
      renderMapModal();
      modalLayer.querySelector<HTMLElement>(`[data-map-tab="${tab}"]`)?.focus({ preventScroll: true });
    }),
  );
}

/** Mapa ilustrado da vila, da Rota 1, do Bosque e do Mirante */
function renderAreaModal(): void {
  const pos = overworld.getPlayerPos();
  const here = locate(overworld.getActiveZoneId(), pos.x, pos.y);
  const goal = getObjectiveSpot(save);
  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="region-backdrop">
      <div class="region-modal area-modal" role="dialog" aria-label="Mapa da vila e dos arredores">
        <div class="region-modal-head"><h2>Mapa</h2>${mapTabsHtml()}</div>
        <div class="area-body">
          <div class="area-view">
            <canvas id="area-map-canvas" tabindex="0" aria-label="Mapa ilustrado. Setas movem, mais e menos aproximam."></canvas>
            <div class="area-tools">
              <button type="button" class="btn btn-sm" data-zoom="1.35" aria-label="Aproximar">+</button>
              <button type="button" class="btn btn-sm" data-zoom="0.74" aria-label="Afastar">−</button>
              <button type="button" class="btn btn-sm" id="btn-area-me">Onde estou</button>
            </div>
          </div>
          <aside class="area-side" id="area-side" aria-live="polite"></aside>
        </div>
      </div>
    </div>
  `;
  const side = modalLayer.querySelector<HTMLElement>('#area-side')!;
  const showPlace = (place: AreaPlace | null): void => {
    const obj = getCurrentObjective(save);
    const people = place ? getPeopleAt(place, save) : [];
    // Só as cidades recebem viagem rápida
    const city = place ? getNodeById(place.zone) : undefined;
    side.innerHTML = `
      ${
        place
          ? `<h3>${escapeHtml(place.name)}</h3>
             <p>${escapeHtml(place.text)}</p>
             <h4>Quem está aqui agora</h4>
             ${people.length ? `<ul>${people.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` : '<p class="area-empty">Ninguém por enquanto.</p>'}
             ${city && here?.zone !== city.id ? `<button type="button" class="btn btn-primary" id="btn-area-travel">Viajar: ${escapeHtml(city.name)}</button>` : ''}`
          : '<h3>Vila e arredores</h3><p>Escolha um lugar no mapa para ver o que tem lá.</p>'
      }
      <div class="area-goal"><h4>Objetivo (estrela)</h4><strong>${escapeHtml(obj.title)}</strong><p>${escapeHtml(obj.detail)}</p></div>
    `;
    side.querySelector('#btn-area-travel')?.addEventListener('click', () => city && travelToTown(city.id));
  };
  // Abre já no lugar em que o jogador está
  const current =
    AREA_PLACES.find((p) => p.inside === overworld.getActiveZoneId()) ??
    AREA_PLACES.find(({ zone, rect }) => {
      if (!here || zone !== here.zone) return false;
      const [x, y] = [here.x - AREA_ZONES[zone].x, here.y - AREA_ZONES[zone].y];
      return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
    }) ??
    null;
  showPlace(current);
  const area = new AreaMapCanvas(modalLayer.querySelector<HTMLCanvasElement>('#area-map-canvas')!, {
    save,
    player: here,
    face: overworld.getFace('player'),
    objective: goal,
    selected: current,
    onSelect: (place) => {
      playClick();
      showPlace(place);
    },
  });
  modalLayer.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((btn) => btn.addEventListener('click', () => area.zoomBy(Number(btn.dataset.zoom))));
  modalLayer.querySelector('#btn-area-me')?.addEventListener('click', () => area.centerOnPlayer());
  bindMapModal();
  modalLayer.querySelector<HTMLElement>('#area-map-canvas')?.focus({ preventScroll: true });
}

/** Jornal da vila, no computador de casa */
function openNews(): void {
  playClick();
  regionOpen = false;
  journalOpen = false;
  newsOpen = true;
  overworld.setPaused(true);
  const [lead, ...rest] = getNews(save);
  const item = (n: typeof lead, tag: 'h3' | 'h4'): string =>
    `<article><span>${escapeHtml(n.section)}</span><${tag}>${escapeHtml(n.title)}</${tag}><p>${escapeHtml(n.text)}</p></article>`;
  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="news-backdrop">
      <div class="newspaper" role="dialog" aria-label="Notícias da Vila Porto">
        <header>
          <h2>Gazeta do Porto</h2>
          <button type="button" class="btn btn-sm" id="btn-close-news">Fechar [Esc]</button>
        </header>
        <div class="news-lead">${item(lead, 'h3')}</div>
        <div class="news-rest">${rest.map((n) => item(n, 'h4')).join('')}</div>
        <footer>${escapeHtml(getStandings(save))}</footer>
      </div>
    </div>
  `;
  modalLayer.querySelector('#btn-close-news')?.addEventListener('click', closeRegionModal);
  modalLayer.querySelector('#news-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeRegionModal();
  });
  modalLayer.querySelector<HTMLElement>('#btn-close-news')?.focus({ preventScroll: true });
}

function openJournalModal(): void {
  newsOpen = false;
  regionOpen = false;
  journalOpen = true;
  overworld.setPaused(true);
  const obj = getCurrentObjective(save);

  const fragsHtml = RELIC_FRAGMENTS.map((frag) => {
    const owned = save.badges.includes(frag.badgeId);
    return `
      <div class="relic-card ${owned ? 'collected' : 'locked'}" style="--relic-color:${frag.color};">
        <div class="relic-head">
          <span class="relic-gem">${owned ? '◆' : '◇'}</span>
          <strong>#${frag.order} ${escapeHtml(frag.name)}</strong>
        </div>
        <div class="relic-city">${escapeHtml(frag.cityName)} • ${escapeHtml(frag.masterName)}</div>
        <p>${owned ? escapeHtml(frag.lore) : 'Derrote o Mestre desta arena para despertar este fragmento.'}</p>
      </div>
    `;
  }).join('');

  const quests = getQuestLog(save);
  const questsHtml = quests
    .map(
      (q) => `
      <article class="quest-entry ${q.finished ? 'finished' : ''}">
        <h3>${escapeHtml(q.title)}${q.finished ? ' <span>Concluído</span>' : ''}</h3>
        ${q.finished ? '' : `<ul>${q.steps.map((s) => `<li class="${s.done ? 'done' : ''}">${escapeHtml(s.text)}</li>`).join('')}</ul>`}
      </article>`,
    )
    .join('');

  const friends = getFriendLog(save);
  const friendsHtml = friends.length
    ? `<h2 class="journal-title">Amizades</h2>
        <div class="quest-list">${friends
          .map(
            (f) => `
          <article class="quest-entry ${f.close ? 'finished' : ''}">
            <h3>${escapeHtml(f.name)}${f.close ? ' <span>De casa</span>' : ''}</h3>
            ${f.close ? `<p>${escapeHtml(f.memory)}</p>` : `<ul>${f.steps.map((s) => `<li class="${s.done ? 'done' : ''}">${escapeHtml(s.text)}</li>`).join('')}</ul>`}
          </article>`,
          )
          .join('')}</div>`
    : '';

  // Só aparece depois do primeiro achado, para não entregar o mistério
  const records = getRecords(save);
  const recordsHtml = records.length
    ? `<h2 class="journal-title">Registros antigos</h2>
        <div class="quest-list">${records
          .map((r) => `<article class="quest-entry record"><h3>${escapeHtml(r.title)} <small>${escapeHtml(r.region)}</small></h3><p>${escapeHtml(r.text)}</p></article>`)
          .join('')}</div>`
    : '';

  const fishHtml = hasRod(save)
    ? `<h2 class="journal-title">Peixes (${FISH.filter((f) => save.fish[f.id]).length} de ${FISH.length})</h2>
        <div class="fish-grid">${FISH.map((f) => {
          const got = save.fish[f.id];
          return `<article class="fish-card ${got ? '' : 'unknown'}"><img src="${drawFish(f.id, !got)}" alt="" /><strong>${got ? escapeHtml(f.name) : '???'}</strong><small>${RARITY[f.rarity].label}${got ? ` • maior: ${got.best} cm` : ''}</small></article>`;
        }).join('')}</div>`
    : '';

  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="journal-backdrop">
      <div class="region-modal journal-modal">
        <div class="region-modal-head">
          <h2>Diário</h2>
          <button type="button" class="btn btn-sm" id="btn-close-journal">Fechar [Esc]</button>
        </div>
        <div class="journal-objective">
          <span class="badge badge-warn">Objetivo Atual</span>
          <div>
            <strong>${escapeHtml(obj.title)}</strong>
            <div class="muted">${escapeHtml(obj.detail)}</div>
          </div>
        </div>
        <h2 class="journal-title">Pedidos dos moradores</h2>
        <div class="quest-list">${questsHtml || '<p>Nenhum pedido por enquanto. Procure quem tem um balão verde com uma carta.</p>'}</div>
        ${fishHtml}
        ${friendsHtml}
        <div id="journal-albums"></div>
        ${recordsHtml}
        <h2 class="journal-title">Relíquias (${save.badges.length} de 8)</h2>
        <div class="relic-grid">${fragsHtml}</div>
      </div>
    </div>
  `;

  // As coleções dependem do catálogo, que chega depois na primeira vez
  const albums = modalLayer.querySelector<HTMLElement>('#journal-albums');
  if (albums && save.storyFlags.includes(NICO_FLAG)) {
    loadCatalog()
      .then((cards) => {
        const list = getCollections(save, cards);
        const title = document.createElement('h2');
        title.className = 'journal-title';
        title.textContent = `Coleções do Nico (${list.filter((c) => c.claimed).length} de ${list.length})`;
        const rows = document.createElement('div');
        rows.className = 'quest-list';
        rows.append(...list.map(collectionRow));
        albums.replaceChildren(title, rows);
      })
      .catch((err: unknown) => console.warn(err));
  }

  modalLayer.querySelector('#btn-close-journal')?.addEventListener('click', closeRegionModal);
  modalLayer.querySelector('#journal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeRegionModal();
  });
}

function playStoryEvent(event: StoryEventDef): void {
  storyPlaying = true;
  overworld.setPaused(true);
  let pageIdx = 0;

  const renderPage = (): void => {
    const page = event.pages[pageIdx];
    const isLast = pageIdx >= event.pages.length - 1;
    dialogLayer.innerHTML = `
      <div class="ds-dialog ds-story-dialog" role="dialog">
        ${portraitHtml(page.speaker)}
        <div class="ds-dialog-head">
          <span class="ds-dialog-name">${escapeHtml(page.speaker)}</span>
          <span class="badge badge-warn">${escapeHtml(event.chapterTitle)} (${pageIdx + 1}/${event.pages.length})</span>
        </div>
        <p class="ds-dialog-text">${escapeHtml(page.text)}</p>
        ${isLast && event.reward ? `<div class="story-reward-box">✦ Recompensa: ${escapeHtml(event.reward.summaryText)}</div>` : ''}
        <div class="ds-dialog-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btn-story-next">
            ${isLast ? 'Concluir' : 'Próximo →'}
          </button>
        </div>
      </div>
    `;
    dialogLayer.querySelector('#btn-story-next')?.addEventListener('click', () => {
      playClick();
      if (!isLast) {
        pageIdx += 1;
        renderPage();
        return;
      }
      save = markStoryFlag(event.id, event.reward);
      overworld.syncSave(save);
      if (event.reward) {
        playVictory();
      }
      storyPlaying = false;
      dialogLayer.innerHTML = '';
      overworld.setPaused(regionOpen || journalOpen);
      renderHud();
    });
    focusDialogAction();
  };

  renderPage();
}

function triggerPendingStory(): void {
  if (storyPlaying) return;
  const ev = findPendingStoryEvent(overworld.getActiveZoneId(), save);
  if (ev) {
    playStoryEvent(ev);
  }
}

/** O continente todo, com as 10 cidades e a viagem rápida */
function renderRegionModal(): void {
  const zone = overworld.getActiveZoneId();
  const pos = overworld.getPlayerPos();
  const obj = getCurrentObjective(save);
  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="region-backdrop">
      <div class="region-modal area-modal" role="dialog" aria-label="Mapa da região">
        <div class="region-modal-head"><h2>Mapa</h2>${mapTabsHtml()}</div>
        <div class="area-body">
          <div class="area-view">
            <canvas id="region-map-canvas" tabindex="0" aria-label="Mapa da região. As setas percorrem as cidades."></canvas>
          </div>
          <aside class="area-side" id="area-side" aria-live="polite"></aside>
        </div>
      </div>
    </div>
  `;
  // Dentro de uma casa ou no Mirante, vale a cidade em volta
  const hereId = getNodeById(zone) || getTownMap(zone).routeBetween ? zone : save.currentNodeId;
  const side = modalLayer.querySelector<HTMLElement>('#area-side')!;
  const showNode = (node: WorldNodeDef): void => {
    selectedRegionNode = node;
    const unlocked = isNodeUnlocked(node, save);
    const relic = RELIC_FRAGMENTS.find((f) => f.nodeId === node.id);
    const missing = node.requiresBadges - save.badges.length;
    const action = !unlocked
      ? `<p class="area-locked">Bloqueada: ${missing === 1 ? 'falta 1 insígnia' : `faltam ${missing} insígnias`}.</p>`
      : hereId === node.id
        ? '<p class="area-empty">Você está aqui.</p>'
        : '<button type="button" class="btn btn-primary" id="btn-travel-node">Viajar para cá</button>';
    side.innerHTML = `
      <h3>${escapeHtml(node.name)}</h3>
      <h4>${escapeHtml(node.subtitle)} • ${escapeHtml(node.biome)}</h4>
      <p>${escapeHtml(node.description)}</p>
      ${node.hasShop ? '<h4>Tem loja de cartas</h4>' : ''}
      ${relic ? `<h4>${save.badges.includes(relic.badgeId) ? `Conquistado: ${escapeHtml(relic.name)}` : `Em jogo: ${escapeHtml(relic.name)}`}</h4>` : ''}
      ${action}
      <div class="area-goal"><h4>Objetivo (estrela)</h4><strong>${escapeHtml(obj.title)}</strong><p>${escapeHtml(obj.detail)}</p></div>
    `;
    side.querySelector('#btn-travel-node')?.addEventListener('click', () => travelToTown(node.id));
  };
  showNode(selectedRegionNode);
  const mapCanvas = modalLayer.querySelector<HTMLCanvasElement>('#region-map-canvas')!;
  new RegionMapCanvas(mapCanvas, {
    save,
    zone: hereId,
    playerY: pos.y,
    face: overworld.getFace('player'),
    objectiveId: obj.targetNodeId,
    selected: selectedRegionNode,
    onSelect: (node) => {
      playClick();
      showNode(node);
    },
  });
  bindMapModal();
  mapCanvas.focus({ preventScroll: true });
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm' && !storyPlaying) {
    if (regionOpen) closeRegionModal();
    else openRegionModal();
  } else if (k === 'j' && !storyPlaying) {
    if (journalOpen) closeRegionModal();
    else openJournalModal();
  } else if (k === 'o' && !e.repeat) {
    playClick();
    showOptions();
  } else if (k === 'escape' && !storyPlaying) {
    if (regionOpen || journalOpen || newsOpen) closeRegionModal();
    else if (dialogLayer.innerHTML.trim().length > 0) closeDialog();
  }
});

/** Quem acabou de perder para o jogador comenta o duelo; a história espera a conversa acabar. */
function greetAfterDuel(): void {
  if (save.tournament?.news) {
    save = markTournamentSeen();
    if (save.tournament?.status === 'campeao') playVictory();
    openBracket();
    return;
  }
  const note = takeDuelNote();
  const npc = note ? getNpcById(note.npcId) : undefined;
  if (!note || !npc || (npc.resident?.zone ?? npc.nodeId) !== overworld.getActiveZoneId()) {
    triggerPendingStory();
    return;
  }
  showDialog({
    title: `${npc.name} — ${npc.title}`,
    tag: [note.badge, `+${note.rewardDp} DP`].filter(Boolean).join(' • '),
    text: `“${npc.quoteReturn}”`,
  });
  afterDialog = triggerPendingStory;
}

renderHud();
overworld.setPaused(true);
void openCurtain(overworld.ready()).then(() => {
  overworld.setPaused(false);
  greetAfterDuel();
});
