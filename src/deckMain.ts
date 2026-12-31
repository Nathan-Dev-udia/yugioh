import './styles/base.css';
import './styles/deck.css';
import {
  CARD_SLEEVES,
  getCardSleeveById,
  getPlaymatById,
  PLAYMATS,
  type CardSleeveDef,
  type PlaymatDef,
} from './cards/accessories.ts';
import {
  translateAttribute,
  translateCardType,
  translateRace,
} from './cards/labelsPt.ts';
import {
  getCardRarity,
  openBoosterPack,
  PACKS,
  RARITY_LABEL_PT,
  type BoosterPackDef,
} from './cards/packs.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { MAX_COPIES_PER_CARD, MAX_DECK_SIZE, maxCopies, MIN_DECK_SIZE } from './duel/deckRules.ts';
import { FREE_DECKS } from './duel/decks.ts';
import { isFusionCard, MAX_EXTRA_DECK } from './duel/fusions.ts';
import { isSoundMuted, toggleSoundMuted } from './duel/sound.ts';
import { openCurtain } from './game/curtain.ts';
import { MusicPlayer } from './game/music.ts';
import { closePackOpening, showPackOpening } from './game/packOpening.ts';
import {
  addCardsToCollection,
  buyAccessory,
  countUniqueOwned,
  createNewDeckSlot,
  deleteDeckSlot,
  equipAccessory,
  loadProgress,
  saveDeckSlot,
  saveProgress,
  setActiveDeckSlot,
  validateCustomDeck,
  validateExtraDeck,
  activeExtra,
  type SaveData,
} from './game/progress.ts';

type Tab = 'builder' | 'shop';
type ShopSubTab = 'packs' | 'accessories';
type TrunkTab = 'collection' | 'templates';
type TypeFilter = 'all' | 'monster' | 'spell' | 'trap' | 'limited';
type SelectedAccessory = { kind: 'sleeve' | 'playmat'; id: string };

const PACK_COVER_CARD: Record<string, number> = {
  'mago-trevas': 46986415,          // Mago Negro
  'furia-dragoes': 89631140,        // Dragão Branco de Olhos Azuis
  'vanguarda-guerreiros': 78193832, // Blader Notável
  'reliquias-controle': 77585513,   // Jinzo
  'alma-herois': 35809262,          // Homem-Alado das Chamas
};

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em deck.html');
}

let catalog: Record<number, CardDef> = {};
let save: SaveData = loadProgress();
let editingDeckId: string = save.activeDeckId;
let draftDeck: number[] = [...save.customDeck];
let draftExtra: number[] = [...activeExtra(save)];
let activeTab: Tab = 'builder';
let shopSubTab: ShopSubTab = 'packs';
let trunkTab: TrunkTab = 'collection';
let inspectedId: number | null = draftDeck[0] ?? 46986415;

// Seleção da vitrine da loja
let selectedPackId: string = PACKS[0].id;
let selectedAccessory: SelectedAccessory = { kind: 'sleeve', id: CARD_SLEEVES[1].id };
let linaSpeech = 'Bem-vindo à Loja de Cartas! Escolha um pacote na vitrine ou confira nossos acessórios.';

// Filtros da coleção
let searchQuery = '';
let typeFilter: TypeFilter = 'all';
let attrFilter = 'all';
let onlyOwned = true;

// Renomeação inline de deck
let renamingDeck = false;

// Feedback
let statusMsg: { text: string; kind: 'ok' | 'err' | 'info' } | null = null;

const music = new MusicPlayer();

const params = new URLSearchParams(window.location.search);
/** Aberta pelo mapa: "Voltar" leva ao mapa. A compra só aparece para quem falou com a Lina */
const fromMap = params.get('from') === 'mapa';
const shopOpen = params.get('tab') !== null;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getEditingDeckMeta() {
  return save.savedDecks.find((d) => d.id === editingDeckId) ?? save.savedDecks[0];
}

function cardCounts(ids: number[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const id of ids) {
    out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

function sortCardIds(ids: number[]): number[] {
  return [...ids].sort((a, b) => {
    const ca = catalog[a];
    const cb = catalog[b];
    if (!ca || !cb) return a - b;
    const catRank = (c: CardDef): number =>
      c.frameType === 'spell' ? 1 : c.frameType === 'trap' ? 2 : 0;
    const diff = catRank(ca) - catRank(cb);
    if (diff !== 0) return diff;
    if (catRank(ca) === 0) {
      const lvDiff = (cb.level ?? 0) - (ca.level ?? 0);
      if (lvDiff !== 0) return lvDiff;
      const atkDiff = (cb.atk ?? 0) - (ca.atk ?? 0);
      if (atkDiff !== 0) return atkDiff;
    }
    return ca.name.localeCompare(cb.name, 'pt-BR');
  });
}

function switchEditingDeck(deckId: string): void {
  const target = save.savedDecks.find((d) => d.id === deckId);
  if (!target) return;
  editingDeckId = target.id;
  draftDeck = [...target.cards];
  draftExtra = [...target.extra];
  renamingDeck = false;
  inspectedId = draftDeck[0] ?? inspectedId ?? 46986415;
  statusMsg = null;
  render();
}

function addCardToDeck(cardId: number): void {
  const owned = save.collection[cardId] ?? 0;
  const fusion = isFusionCard(cardId);
  const pile = fusion ? draftExtra : draftDeck;
  const inDeck = cardCounts(pile)[cardId] ?? 0;
  const name = catalog[cardId]?.name ?? String(cardId);

  if (owned === 0) {
    statusMsg = { text: `Você ainda não possui "${name}". Abra pacotes na Loja!`, kind: 'err' };
    render();
    return;
  }
  const room = fusion ? MAX_EXTRA_DECK : MAX_DECK_SIZE;
  if (pile.length >= room) {
    statusMsg = { text: `Limite máximo de ${room} cartas${fusion ? ' no Deck Adicional' : ''} atingido.`, kind: 'err' };
    render();
    return;
  }
  const max = maxCopies(cardId);
  if (inDeck >= max) {
    statusMsg = { text: `Máximo de ${max} ${max === 1 ? 'cópia' : 'cópias'} de "${name}" por deck.`, kind: 'err' };
    render();
    return;
  }
  if (inDeck >= owned) {
    statusMsg = { text: `Você só possui ${owned} cópia(s) de "${name}".`, kind: 'err' };
    render();
    return;
  }
  pile.push(cardId);
  inspectedId = cardId;
  statusMsg = null;
  render();
}

function removeCardFromDeck(cardId: number): void {
  const pile = isFusionCard(cardId) ? draftExtra : draftDeck;
  const idx = pile.indexOf(cardId);
  if (idx !== -1) {
    pile.splice(idx, 1);
    inspectedId = cardId;
    statusMsg = null;
    render();
  }
}

function saveCurrentDeck(): void {
  const errs = [...validateCustomDeck(draftDeck, catalog, save.collection), ...validateExtraDeck(draftExtra, catalog, save.collection)];
  if (errs.length > 0) {
    statusMsg = { text: errs[0], kind: 'err' };
    render();
    return;
  }
  const meta = getEditingDeckMeta();
  const sorted = sortCardIds(draftDeck);
  const extra = sortCardIds(draftExtra);
  save = saveDeckSlot(meta.id, meta.name, sorted, extra);
  draftDeck = [...sorted];
  draftExtra = [...extra];
  statusMsg = {
    text: `Deck "${meta.name}" salvo com ${sorted.length} cartas${extra.length ? ` e ${extra.length} de Fusão` : ''}!${save.activeDeckId === meta.id ? ' (Deck ativo no duelo)' : ''}`,
    kind: 'ok',
  };
  render();
}

function applyTemplateOwnedCards(deckPresetId: string): void {
  const preset = FREE_DECKS.find((d) => d.id === deckPresetId);
  if (!preset) return;
  const counts: Record<number, number> = {};
  const filled: number[] = [];
  for (const id of preset.cards) {
    const owned = save.collection[id] ?? 0;
    const used = counts[id] ?? 0;
    if (owned > used && used < maxCopies(id) && filled.length < MAX_DECK_SIZE) {
      counts[id] = used + 1;
      filled.push(id);
    }
  }
  draftDeck = sortCardIds(filled);
  const have = cardCounts(preset.extra ?? []);
  draftExtra = Object.entries(have).flatMap(([id, n]) => Array<number>(Math.min(n, save.collection[Number(id)] ?? 0)).fill(Number(id)));
  inspectedId = draftDeck[0] ?? inspectedId;
  statusMsg = {
    text: `Modelo "${preset.name}" carregado com ${filled.length} carta(s) que você já possui. Clique em Salvar para confirmar.`,
    kind: filled.length >= MIN_DECK_SIZE ? 'ok' : 'info',
  };
  render();
}

function buyPack(pack: BoosterPackDef): void {
  if (save.dp < pack.priceDp) {
    linaSpeech = `Poxa, faltam ${pack.priceDp - save.dp} DP para "${pack.name}". Que tal vencer um duelo ou abrir um baú no mapa?`;
    statusMsg = { text: `DP insuficiente! Você precisa de ${pack.priceDp} DP.`, kind: 'err' };
    render();
    return;
  }
  save.dp -= pack.priceDp;
  save.packsOpened += 1;
  const drawn = openBoosterPack(pack, catalog);
  const newIds = new Set(addCardsToCollection(save, drawn.map((d) => d.cardId)));
  saveProgress(save);

  selectedPackId = pack.id;
  linaSpeech = 'E aí, gostou do que veio? Dá para montar um deck novo em "Meus Decks"!';
  statusMsg = null;
  render();

  const cover = catalog[PACK_COVER_CARD[pack.id]] ?? catalog[pack.cardIds[0]];
  showPackOpening({
    pack,
    coverImage: cover?.images.small ?? '',
    cards: drawn.map((d) => ({
      card: catalog[d.cardId],
      rarity: d.rarity,
      isNew: newIds.has(d.cardId),
      owned: save.collection[d.cardId] ?? 0,
    })),
    sleeve: getCardSleeveById(save.equippedSleeve),
    canOpenAnother: save.dp >= pack.priceDp,
    onAnother: () => buyPack(pack),
    onClose: () => {
      closePackOpening();
      app!.querySelector<HTMLElement>('.tf-buy-btn')?.focus({ preventScroll: true });
    },
  });
}

function handleAccessoryAction(kind: 'sleeve' | 'playmat', id: string): void {
  const item = kind === 'sleeve' ? getCardSleeveById(id) : getPlaymatById(id);
  const ownedList = kind === 'sleeve' ? save.ownedSleeves : save.ownedPlaymats;
  const isOwned = ownedList.includes(id);
  const isEquipped = (kind === 'sleeve' ? save.equippedSleeve : save.equippedPlaymat) === id;

  if (isEquipped) {
    linaSpeech = `"${item.name}" já está equipado para o seu próximo duelo!`;
    render();
    return;
  }

  if (isOwned) {
    save = equipAccessory(kind, id);
    linaSpeech = `Prontinho! Equipei "${item.name}" no seu deck. Vai ficar incrível na arena!`;
    statusMsg = { text: `${kind === 'sleeve' ? 'Capa' : 'Tapete'} "${item.name}" equipado!`, kind: 'ok' };
    render();
    return;
  }

  if (item.prizeOf) return;
  const res = buyAccessory(kind, id, item.priceDp);
  save = res.data;
  if (!res.ok && res.reason === 'dp') {
    linaSpeech = `Você precisa de mais ${item.priceDp - save.dp} DP para levar "${item.name}". Continue duelando!`;
    statusMsg = { text: `DP insuficiente! "${item.name}" custa ${item.priceDp} DP.`, kind: 'err' };
  } else if (res.ok) {
    linaSpeech = `Excelente escolha! Você adquiriu "${item.name}" e eu já deixei equipado para você!`;
    statusMsg = { text: `"${item.name}" comprado por ${item.priceDp} DP e equipado!`, kind: 'ok' };
  }
  render();
}

/** Selo das cartas limitadas; some nas que aceitam 3 cópias. */
function limitMark(cardId: number): string {
  const max = maxCopies(cardId);
  if (max === MAX_COPIES_PER_CARD) return '';
  return `<span class="tile-limit" title="Máximo de ${max} ${max === 1 ? 'cópia' : 'cópias'} por deck">${max}</span>`;
}

function renderInspector(cardId = inspectedId): string {
  if (cardId === null || !catalog[cardId]) {
    return `
      <div class="con-inspector-card">
        <div class="con-gold-title">Inspetor de Carta</div>
        <p class="muted" style="padding:0.75rem; margin:0; font-size:0.84rem;">Passe o mouse ou clique em uma carta para ver os detalhes em PT-BR.</p>
      </div>
    `;
  }
  const c = catalog[cardId];
  const rarity = getCardRarity(c);
  const owned = save.collection[c.id] ?? 0;
  const fusion = isFusionCard(c.id);
  const inDeck = cardCounts(fusion ? draftExtra : draftDeck)[c.id] ?? 0;
  const canAdd = owned > inDeck && inDeck < maxCopies(c.id) && (fusion ? draftExtra.length < MAX_EXTRA_DECK : draftDeck.length < MAX_DECK_SIZE);
  const canRemove = inDeck > 0;
  const raceLine = [
    translateCardType(c.type, c.frameType, c.race),
    c.frameType !== 'spell' && c.frameType !== 'trap' ? translateRace(c.race) : '',
  ]
    .filter(Boolean)
    .join(' / ');

  return `
    <div class="con-inspector-card">
      <div class="con-gold-title" title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</div>

      <div class="con-insp-top">
        <img
          src="${escapeHtml(c.images.small ?? '')}"
          alt="${escapeHtml(c.name)}"
          width="112"
          height="163"
          class="con-insp-art"
        />
        <div class="con-insp-stats">
          <div class="con-rarity-pill rarity-bg-${rarity}">${escapeHtml(RARITY_LABEL_PT[rarity])}</div>
          ${c.level !== undefined ? `<div class="con-stat-line"><span class="con-star">★</span> <strong>${c.level}</strong></div>` : ''}
          ${c.attribute ? `<div class="con-stat-sub">${escapeHtml(translateAttribute(c.attribute))}</div>` : ''}
          ${c.atk !== undefined ? `<div class="con-stat-line">⚔ <strong>${c.atk}</strong></div>` : ''}
          ${c.def !== undefined ? `<div class="con-stat-line">🛡 <strong>${c.def}</strong></div>` : ''}
          <div class="con-owned-line">Possui: <strong>${owned}</strong> • Deck: <strong>${inDeck}/${maxCopies(c.id)}</strong></div>
          ${maxCopies(c.id) < MAX_COPIES_PER_CARD ? `<div class="con-limit-line">${maxCopies(c.id) === 1 ? 'Limitada: 1 cópia por deck' : 'Semilimitada: 2 cópias por deck'}</div>` : ''}
        </div>
      </div>

      <div class="con-type-band">[${escapeHtml(raceLine)}]</div>
      <div class="con-insp-desc">${escapeHtml(c.desc)}</div>

      <div class="con-insp-actions">
        <button type="button" class="con-qty-btn add" data-insp-add="${c.id}" ${canAdd ? '' : 'disabled'}>+1 no Deck</button>
        <button type="button" class="con-qty-btn rem" data-insp-rem="${c.id}" ${canRemove ? '' : 'disabled'}>−1 do Deck</button>
      </div>
    </div>
  `;
}

function renderTemplatesPane(): string {
  const cardsHtml = FREE_DECKS.map((preset) => {
    const needed = [...preset.cards, ...(preset.extra ?? [])];
    const neededCounts = cardCounts(needed);
    let ownedMatch = 0;
    for (const [idStr, needQty] of Object.entries(neededCounts)) {
      const id = Number(idStr);
      const owned = save.collection[id] ?? 0;
      ownedMatch += Math.min(needQty, owned);
    }
    const pct = Math.round((ownedMatch / Math.max(1, needed.length)) * 100);
    return `
      <article class="con-template-card">
        <div class="con-template-head">
          <strong>${escapeHtml(preset.name)}</strong>
          <span class="con-template-own">${ownedMatch}/${needed.length} (${pct}%)</span>
        </div>
        <p>${escapeHtml(preset.description)}</p>
        <div class="con-template-bar"><span style="width:${pct}%;"></span></div>
        <button type="button" class="con-template-btn" data-apply-template="${preset.id}">
          Usar cartas possuídas
        </button>
      </article>
    `;
  }).join('');

  return `
    <div class="con-templates-list">
      <p class="con-trunk-hint">Escolha um modelo de arquétipo para preencher seu deck atual com as cartas que você já tem na coleção.</p>
      ${cardsHtml}
    </div>
  `;
}

/** Carta de um dos decks; clicar tira uma cópia */
function renderDeckTile(id: number): string {
  const c = catalog[id];
  if (!c) return '';
  const rarity = getCardRarity(c);
  const over = [...draftDeck, ...draftExtra].filter((x) => x === id).length > maxCopies(id);
  return `
    <button
      type="button"
      class="deck-card-tile ${inspectedId === id ? 'selected' : ''} ${over ? 'over-limit' : ''}"
      data-deck-remove="${id}"
      data-inspect="${id}"
      title="${escapeHtml(c.name)}: dois cliques tiram 1 cópia"
    >
      <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="86" height="125" loading="lazy" />
      ${limitMark(id)}
      <span class="rarity-dot rarity-${rarity}" title="${RARITY_LABEL_PT[rarity]}"></span>
      <span class="tile-name">${escapeHtml(c.name)}</span>
    </button>
  `;
}

function renderBuilderTab(): string {
  const meta = getEditingDeckMeta();
  const isActiveDeck = meta.id === save.activeDeckId;
  const sortedDeck = sortCardIds(draftDeck);
  const countsInDeck = cardCounts([...draftDeck, ...draftExtra]);

  const normalCount = draftDeck.filter((id) => catalog[id]?.frameType === 'normal').length;
  const effectCount = draftDeck.filter((id) => catalog[id]?.frameType === 'effect').length;
  const spellCount = draftDeck.filter((id) => catalog[id]?.frameType === 'spell').length;
  const trapCount = draftDeck.filter((id) => catalog[id]?.frameType === 'trap').length;
  const deckErrors = [...validateCustomDeck(draftDeck, catalog, save.collection), ...validateExtraDeck(draftExtra, catalog, save.collection)];
  const isValid = deckErrors.length === 0;

  const q = searchQuery.trim().toLowerCase();
  const poolIds = Object.keys(catalog)
    .map(Number)
    .filter((id) => {
      const c = catalog[id];
      if (!c) return false;
      if (onlyOwned && (save.collection[id] ?? 0) === 0) return false;
      if (typeFilter === 'monster' && (c.frameType === 'spell' || c.frameType === 'trap')) return false;
      if (typeFilter === 'spell' && c.frameType !== 'spell') return false;
      if (typeFilter === 'trap' && c.frameType !== 'trap') return false;
      if (typeFilter === 'limited' && maxCopies(id) === MAX_COPIES_PER_CARD) return false;
      if (attrFilter !== 'all' && c.attribute !== attrFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.desc.toLowerCase().includes(q)) return false;
      return true;
    });
  const sortedPool = sortCardIds(poolIds);
  const uniqueOwned = countUniqueOwned(save);
  const totalCatalog = Object.keys(catalog).length;

  const deckOptionsHtml = save.savedDecks
    .map(
      (d) =>
        `<option value="${escapeHtml(d.id)}" ${d.id === meta.id ? 'selected' : ''}>${d.id === save.activeDeckId ? '★ ' : ''}${escapeHtml(d.name)} (${d.cards.length})</option>`,
    )
    .join('');

  return `
    <div class="con-deck-layout">
      <aside class="con-col-left">${renderInspector()}</aside>

      <section class="con-col-panel con-col-deck">
        <div class="con-deck-selector-bar">
          ${
            renamingDeck
              ? `<input type="text" class="con-rename-input" id="input-deck-name" maxlength="28" value="${escapeHtml(meta.name)}" />
                 <button type="button" class="con-mini-btn gold" id="btn-confirm-rename">OK</button>
                 <button type="button" class="con-mini-btn" id="btn-cancel-rename">Cancelar</button>`
              : `<select class="con-deck-select" id="select-deck-slot" aria-label="Selecionar deck salvo">${deckOptionsHtml}</select>
                 <button type="button" class="con-mini-btn" id="btn-rename-deck" title="Renomear deck">Renomear</button>
                 <button type="button" class="con-mini-btn" id="btn-new-deck" title="Criar novo deck">+ Novo</button>
                 ${!isActiveDeck ? `<button type="button" class="con-mini-btn blue" id="btn-activate-deck" title="Usar este deck nos duelos">Definir Ativo</button>` : `<span class="con-active-pill" title="Este deck será usado nos duelos">★ Ativo</span>`}
                 ${save.savedDecks.length > 1 ? `<button type="button" class="con-mini-btn danger" id="btn-delete-deck" title="Excluir este deck">Excluir</button>` : ''}`
          }
        </div>

        <div class="con-deck-subbar">
          <div class="con-deck-title">
            <strong>Deck Principal</strong>
            <span class="con-deck-count ${isValid ? 'ok' : 'warn'}">${draftDeck.length} / ${MIN_DECK_SIZE}–${MAX_DECK_SIZE}</span>
          </div>
          <div class="md-cat-strip" title="Normais / Efeito / Magias / Armadilhas">
            <span class="md-cat-cell md-cat-normal" title="Monstros Normais">${normalCount}</span>
            <span class="md-cat-cell md-cat-effect" title="Monstros de Efeito">${effectCount}</span>
            <span class="md-cat-cell md-cat-spell" title="Magias">${spellCount}</span>
            <span class="md-cat-cell md-cat-trap" title="Armadilhas">${trapCount}</span>
          </div>
        </div>

        <div class="con-card-grid">
          ${
            sortedDeck.length > 0
              ? sortedDeck.map(renderDeckTile).join('')
              : '<div class="con-empty-deck">Deck vazio. Dê dois cliques nas cartas da Coleção ou escolha um Modelo de Deck ao lado.</div>'
          }
        </div>

        ${
          draftExtra.length > 0
            ? `<div class="con-extra-deck">
                <div class="con-deck-title"><strong>Deck Adicional</strong><span class="con-deck-count ok">${draftExtra.length} / ${MAX_EXTRA_DECK}</span></div>
                <div class="con-card-grid">${sortCardIds(draftExtra).map(renderDeckTile).join('')}</div>
              </div>`
            : ''
        }

        <div class="con-deck-bottombar">
          <span class="con-bottom-hint ${isValid ? '' : 'warn'}">${isValid ? 'Um clique mostra a carta; dois cliques tiram 1 cópia' : escapeHtml(deckErrors[0])}</span>
          <div class="con-bottom-btns">
            <button type="button" class="con-mini-btn" id="btn-sort-deck">Ordenar</button>
            <button type="button" class="con-mini-btn danger" id="btn-clear-deck">Limpar</button>
          </div>
        </div>
      </section>

      <section class="con-col-panel con-col-trunk">
        <div class="con-trunk-tabs">
          <button type="button" class="con-trunk-tab ${trunkTab === 'collection' ? 'active' : ''}" id="trunk-tab-collection">
            Coleção (${uniqueOwned}/${totalCatalog})
          </button>
          <button type="button" class="con-trunk-tab ${trunkTab === 'templates' ? 'active' : ''}" id="trunk-tab-templates">
            Modelos de Deck
          </button>
        </div>

        ${
          trunkTab === 'collection'
            ? `
              <div class="con-trunk-filters">
                <input type="text" class="input-text" id="input-search" placeholder="Buscar carta por nome ou efeito…" value="${escapeHtml(searchQuery)}" />
                <div class="con-filter-row">
                  <select class="select" id="select-type" aria-label="Filtrar por tipo">
                    <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>Todos</option>
                    <option value="monster" ${typeFilter === 'monster' ? 'selected' : ''}>Monstros</option>
                    <option value="spell" ${typeFilter === 'spell' ? 'selected' : ''}>Magias</option>
                    <option value="trap" ${typeFilter === 'trap' ? 'selected' : ''}>Armadilhas</option>
                    <option value="limited" ${typeFilter === 'limited' ? 'selected' : ''}>Limitadas</option>
                  </select>
                  <select class="select" id="select-attr" aria-label="Filtrar por atributo">
                    <option value="all" ${attrFilter === 'all' ? 'selected' : ''}>Atributo: Todos</option>
                    <option value="DARK" ${attrFilter === 'DARK' ? 'selected' : ''}>TREVAS</option>
                    <option value="LIGHT" ${attrFilter === 'LIGHT' ? 'selected' : ''}>LUZ</option>
                    <option value="EARTH" ${attrFilter === 'EARTH' ? 'selected' : ''}>TERRA</option>
                    <option value="WATER" ${attrFilter === 'WATER' ? 'selected' : ''}>ÁGUA</option>
                    <option value="FIRE" ${attrFilter === 'FIRE' ? 'selected' : ''}>FOGO</option>
                    <option value="WIND" ${attrFilter === 'WIND' ? 'selected' : ''}>VENTO</option>
                  </select>
                  <button type="button" class="con-mini-btn ${onlyOwned ? 'blue' : ''}" id="btn-toggle-owned">
                    ${onlyOwned ? 'Só possuídas' : `Todas (${totalCatalog})`}
                  </button>
                </div>
              </div>
              <div class="con-card-grid con-trunk-grid">
                ${sortedPool
                  .map((id) => {
                    const c = catalog[id];
                    const owned = save.collection[id] ?? 0;
                    const inDeck = countsInDeck[id] ?? 0;
                    const rarity = getCardRarity(c);
                    return `
                      <button
                        type="button"
                        class="deck-card-tile ${owned === 0 ? 'unowned' : ''} ${inspectedId === id ? 'selected' : ''}"
                        data-pool-add="${id}"
                        data-inspect="${id}"
                        title="${owned > 0 ? `${escapeHtml(c.name)}: dois cliques colocam no deck` : 'Ainda não possuída — abra pacotes na Loja'}"
                      >
                        <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="86" height="125" loading="lazy" />
                        <span class="tile-qty">${owned}</span>
                        ${inDeck > 0 ? `<span class="tile-in-deck">${inDeck}/${maxCopies(id)}</span>` : ''}
                        ${limitMark(id)}
                        <span class="rarity-dot rarity-${rarity}" title="${RARITY_LABEL_PT[rarity]}"></span>
                        <span class="tile-name">${escapeHtml(c.name)}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            `
            : renderTemplatesPane()
        }
      </section>
    </div>
  `;
}

function renderPackShowcaseItem(pack: BoosterPackDef): string {
  const coverId = PACK_COVER_CARD[pack.id];
  const coverCard = coverId ? catalog[coverId] : null;
  const coverImg = coverCard?.images.small ?? '';
  const ownedCount = pack.cardIds.filter((id) => (save.collection[id] ?? 0) > 0).length;
  const isSelected = selectedPackId === pack.id;

  return `
    <button
      type="button"
      class="tf-booster ${isSelected ? 'is-selected' : ''}"
      style="--pack-color: ${pack.accentColor};"
      data-select-pack="${pack.id}"
    >
      <span class="tf-booster-crimp top"></span>
      <span class="tf-booster-art">
        ${coverImg ? `<img src="${escapeHtml(coverImg)}" alt="${escapeHtml(pack.name)}" loading="lazy" />` : ''}
        <span class="tf-booster-sheen"></span>
      </span>
      <span class="tf-booster-label">
        <span class="tf-booster-kicker">5 CARTAS • RARA+</span>
        <strong>${escapeHtml(pack.name)}</strong>
      </span>
      <span class="tf-booster-meta">
        <span>${ownedCount}/${pack.cardIds.length}</span>
        <span class="tf-price-chip">${pack.priceDp} DP</span>
      </span>
      <span class="tf-booster-crimp bottom"></span>
    </button>
  `;
}

function renderSleeveCard(sleeve: CardSleeveDef): string {
  const isOwned = save.ownedSleeves.includes(sleeve.id);
  const isEquipped = save.equippedSleeve === sleeve.id;
  const isSelected = selectedAccessory.kind === 'sleeve' && selectedAccessory.id === sleeve.id;
  const statusBadge = isEquipped
    ? '<span class="tf-acc-badge equipped">Equipado</span>'
    : isOwned
      ? '<span class="tf-acc-badge owned">Possuído</span>'
      : `<span class="tf-acc-badge price">${sleeve.prizeOf ? 'Prêmio' : `${sleeve.priceDp} DP`}</span>`;

  return `
    <button
      type="button"
      class="tf-acc-card ${isSelected ? 'is-selected' : ''} ${isEquipped ? 'is-equipped' : ''}"
      style="--acc-color: ${sleeve.accentColor};"
      data-select-acc-kind="sleeve"
      data-select-acc-id="${sleeve.id}"
    >
      <div class="tf-sleeve-preview ${sleeve.usesDefaultBack ? 'uses-classic' : ''}" style="background:${sleeve.previewGradient};">
        <span class="tf-sleeve-frame">
          <span class="tf-sleeve-emblem">${sleeve.badgeIcon}</span>
        </span>
      </div>
      <div class="tf-acc-title">${escapeHtml(sleeve.name)}</div>
      ${statusBadge}
    </button>
  `;
}

function renderPlaymatCard(mat: PlaymatDef): string {
  const isOwned = save.ownedPlaymats.includes(mat.id);
  const isEquipped = save.equippedPlaymat === mat.id;
  const isSelected = selectedAccessory.kind === 'playmat' && selectedAccessory.id === mat.id;
  const statusBadge = isEquipped
    ? '<span class="tf-acc-badge equipped">Equipado</span>'
    : isOwned
      ? '<span class="tf-acc-badge owned">Possuído</span>'
      : `<span class="tf-acc-badge price">${mat.prizeOf ? 'Prêmio' : `${mat.priceDp} DP`}</span>`;

  return `
    <button
      type="button"
      class="tf-acc-card tf-mat-card ${isSelected ? 'is-selected' : ''} ${isEquipped ? 'is-equipped' : ''}"
      style="--acc-color: ${mat.accentColor};"
      data-select-acc-kind="playmat"
      data-select-acc-id="${mat.id}"
    >
      <div class="tf-playmat-preview" style="background:${mat.previewGradient};">
        <span class="tf-playmat-grid"></span>
        <span class="tf-playmat-icon">${mat.badgeIcon}</span>
      </div>
      <div class="tf-acc-title">${escapeHtml(mat.name)}</div>
      ${statusBadge}
    </button>
  `;
}

function renderShopFooter(): string {
  if (shopSubTab === 'packs') {
    const pack = PACKS.find((p) => p.id === selectedPackId) ?? PACKS[0];
    const ownedCount = pack.cardIds.filter((id) => (save.collection[id] ?? 0) > 0).length;
    const canAfford = save.dp >= pack.priceDp;
    return `
      <footer class="tf-shop-footer">
        <div class="tf-footer-info">
          <div class="tf-footer-title-row">
            <strong>${escapeHtml(pack.name)}</strong>
            <span class="tf-footer-sub-badge">Descobertas: ${ownedCount}/${pack.cardIds.length}</span>
          </div>
          <p>${escapeHtml(pack.subtitle)} Última carta garantida Rara, Super ou Ultra Rara!</p>
        </div>
        <div class="tf-footer-action">
          <div class="tf-footer-price">${pack.priceDp} <span>DP</span></div>
          <button
            type="button"
            class="tf-buy-btn"
            data-buy-pack="${pack.id}"
            ${canAfford ? '' : 'disabled'}
          >
            ${canAfford ? `Abrir Pacote (${pack.priceDp} DP)` : 'DP insuficiente'}
          </button>
        </div>
      </footer>
    `;
  }

  const isSleeve = selectedAccessory.kind === 'sleeve';
  const item = isSleeve
    ? getCardSleeveById(selectedAccessory.id)
    : getPlaymatById(selectedAccessory.id);
  const ownedList = isSleeve ? save.ownedSleeves : save.ownedPlaymats;
  const isOwned = ownedList.includes(item.id);
  const isEquipped = (isSleeve ? save.equippedSleeve : save.equippedPlaymat) === item.id;
  const canAfford = !item.prizeOf && save.dp >= item.priceDp;

  const btnLabel = isEquipped
    ? 'Equipado ✓'
    : isOwned
      ? 'Equipar'
      : canAfford
        ? `Comprar (${item.priceDp} DP)`
        : item.prizeOf
          ? 'Só como prêmio'
          : 'DP insuficiente';

  const btnClass = isEquipped ? 'tf-buy-btn is-equipped' : isOwned ? 'tf-buy-btn is-equip' : 'tf-buy-btn';

  return `
    <footer class="tf-shop-footer">
      <div class="tf-footer-info">
        <div class="tf-footer-title-row">
          <strong>${escapeHtml(item.name)}</strong>
          <span class="tf-footer-sub-badge">${isSleeve ? 'Capa de Carta (Verso)' : 'Tapete de Duelo'}</span>
        </div>
        <p>${escapeHtml(item.description)}</p>
      </div>
      <div class="tf-footer-action">
        <div class="tf-footer-price">${isOwned ? 'SUA' : item.prizeOf ? 'PRÊMIO' : `${item.priceDp} <span>DP</span>`}</div>
        <button
          type="button"
          class="${btnClass}"
          id="btn-acc-action"
          data-acc-kind="${selectedAccessory.kind}"
          data-acc-id="${item.id}"
          ${!isOwned && !canAfford ? 'disabled' : isEquipped ? 'disabled' : ''}
        >
          ${btnLabel}
        </button>
      </div>
    </footer>
  `;
}

function renderShopTab(): string {
  const showcaseBody =
    shopSubTab === 'packs'
      ? `
        <div class="tf-showcase-section-head">
          <span>Vitrine de Pacotes</span>
          <small>Pacotes abertos: ${save.packsOpened} • ${Object.keys(catalog).length} cartas PT-BR</small>
        </div>
        <div class="tf-booster-grid">
          ${PACKS.map(renderPackShowcaseItem).join('')}
        </div>
      `
      : `
        <div class="tf-shelf-block">
          <div class="tf-showcase-section-head">
            <span>Capas de Carta (Versos)</span>
            <small>Equipada: ${escapeHtml(getCardSleeveById(save.equippedSleeve).name)}</small>
          </div>
          <div class="tf-acc-grid">
            ${CARD_SLEEVES.map(renderSleeveCard).join('')}
          </div>
        </div>
        <div class="tf-shelf-block">
          <div class="tf-showcase-section-head">
            <span>Tapetes de Duelo (Playmats)</span>
            <small>Equipado: ${escapeHtml(getPlaymatById(save.equippedPlaymat).name)}</small>
          </div>
          <div class="tf-acc-grid tf-mat-grid">
            ${PLAYMATS.map(renderPlaymatCard).join('')}
          </div>
        </div>
      `;

  return `
    <section class="tf-shop-frame">
      <div class="tf-shop-topbar">
        <div class="tf-subtabs">
          <button type="button" class="tf-subtab ${shopSubTab === 'packs' ? 'active' : ''}" id="subtab-packs">
            Pacotes de Cartas
          </button>
          <button type="button" class="tf-subtab ${shopSubTab === 'accessories' ? 'active' : ''}" id="subtab-accessories">
            Acessórios
          </button>
        </div>
        <div class="tf-dp-banner">
          <span class="tf-dp-label">SEU SALDO</span>
          <strong class="tf-dp-value">${save.dp} DP</strong>
        </div>
      </div>

      <div class="tf-shop-body">
        <div class="tf-showcase-pane">
          ${showcaseBody}
        </div>

        <aside class="tf-counter-pane">
          <div class="tf-speech-bubble">
            <p>${escapeHtml(linaSpeech)}</p>
          </div>
          <div class="tf-keeper-stage">
            <img
              src="/assets/shopkeeper.png"
              alt="Lina, atendente da loja de cartas"
              class="tf-keeper-img"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
            />
            <div class="tf-keeper-fallback" style="display:none;">
              <span>L</span>
            </div>
          </div>
          <div class="tf-keeper-plate">
            <strong>Lina</strong>
            <span>Loja de Cartas</span>
          </div>
        </aside>
      </div>

      ${renderShopFooter()}
    </section>
  `;
}

function render(): void {
  const msgHtml = statusMsg
    ? `<div class="banner ${statusMsg.kind === 'ok' ? 'banner-win' : statusMsg.kind === 'err' ? 'banner-loss' : 'banner-info'}"><span>${escapeHtml(statusMsg.text)}</span><button type="button" class="btn btn-sm" id="btn-close-msg">Fechar</button></div>`
    : '';

  const pageTitle = activeTab === 'shop' ? 'Loja de Cartas' : 'Editar Deck';

  app!.innerHTML = `
    <div class="deck-shell">
      <header class="game-topbar">
        <div class="gtb-left">
          <a class="gtb-back-btn" href="${fromMap ? '/mapa.html' : '/'}" title="${fromMap ? 'Voltar ao mapa' : 'Voltar ao Menu Principal'}">
            <span class="gtb-back-icon" aria-hidden="true">↩</span>
            <span>Voltar</span>
          </a>
          <h1 class="gtb-title">${pageTitle}</h1>
        </div>

        <nav class="gtb-center" aria-label="Navegação Deck e Loja">
          <div class="gtb-tab-switch">
            ${shopOpen ? `<button type="button" class="gtb-tab ${activeTab === 'shop' ? 'active' : ''}" id="tab-shop">Loja</button>` : ''}
            <button type="button" class="gtb-tab ${activeTab === 'builder' ? 'active' : ''}" id="tab-builder">Meus Decks</button>
          </div>
          <div class="gtb-dp-bar" title="Seus Duel Points">
            <span class="gtb-dp-tag">DP</span>
            <strong class="gtb-dp-num">${save.dp.toLocaleString('pt-BR')}</strong>
          </div>
        </nav>

        <div class="gtb-right">
          <button type="button" class="gtb-sound" id="btn-sound">${isSoundMuted() ? 'Som desligado' : 'Som ligado'}</button>
          ${
            activeTab === 'builder'
              ? `<button type="button" class="gtb-gold-btn" id="btn-save-deck">Salvar</button>`
              : `<a class="gtb-gold-btn" href="/duelo.html">Duelo →</a>`
          }
        </div>
      </header>
      ${msgHtml}
      ${activeTab === 'builder' ? renderBuilderTab() : renderShopTab()}
    </div>
  `;

  bindEvents();
}

function bindEvents(): void {
  app!.querySelector('#tab-builder')?.addEventListener('click', () => {
    activeTab = 'builder';
    statusMsg = null;
    render();
  });
  app!.querySelector('#tab-shop')?.addEventListener('click', () => {
    activeTab = 'shop';
    statusMsg = null;
    render();
  });
  app!.querySelector('#subtab-packs')?.addEventListener('click', () => {
    shopSubTab = 'packs';
    const pack = PACKS.find((p) => p.id === selectedPackId) ?? PACKS[0];
    linaSpeech = `"${pack.name}" é um ótimo pedido! Cada pacote garante pelo menos uma carta Rara.`;
    render();
  });
  app!.querySelector('#subtab-accessories')?.addEventListener('click', () => {
    shopSubTab = 'accessories';
    linaSpeech = 'Olha só nossa vitrine de Acessórios! Troque o verso das suas cartas e o tapete do duelo.';
    render();
  });
  app!.querySelector('#trunk-tab-collection')?.addEventListener('click', () => {
    trunkTab = 'collection';
    render();
  });
  app!.querySelector('#trunk-tab-templates')?.addEventListener('click', () => {
    trunkTab = 'templates';
    render();
  });
  app!.querySelector('#btn-sound')?.addEventListener('click', () => {
    toggleSoundMuted();
    render();
  });
  app!.querySelector('#btn-close-msg')?.addEventListener('click', () => {
    statusMsg = null;
    render();
  });

  // Gerenciamento de múltiplos decks
  app!.querySelector<HTMLSelectElement>('#select-deck-slot')?.addEventListener('change', (e) => {
    const id = (e.currentTarget as HTMLSelectElement).value;
    switchEditingDeck(id);
  });
  app!.querySelector('#btn-rename-deck')?.addEventListener('click', () => {
    renamingDeck = true;
    render();
    const input = app!.querySelector<HTMLInputElement>('#input-deck-name');
    input?.focus();
    input?.select();
  });
  app!.querySelector('#btn-cancel-rename')?.addEventListener('click', () => {
    renamingDeck = false;
    render();
  });
  app!.querySelector('#btn-confirm-rename')?.addEventListener('click', () => {
    const input = app!.querySelector<HTMLInputElement>('#input-deck-name');
    const newName = (input?.value ?? '').trim() || getEditingDeckMeta().name;
    const meta = getEditingDeckMeta();
    save = saveDeckSlot(meta.id, newName, meta.cards, meta.extra);
    renamingDeck = false;
    statusMsg = { text: `Deck renomeado para "${newName}".`, kind: 'ok' };
    render();
  });
  app!.querySelector<HTMLInputElement>('#input-deck-name')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      app!.querySelector<HTMLButtonElement>('#btn-confirm-rename')?.click();
    } else if (e.key === 'Escape') {
      renamingDeck = false;
      render();
    }
  });
  app!.querySelector('#btn-new-deck')?.addEventListener('click', () => {
    const nextNum = save.savedDecks.length + 1;
    const res = createNewDeckSlot(`Deck ${nextNum}`, []);
    save = res.data;
    editingDeckId = res.deck.id;
    draftDeck = [];
    draftExtra = [];
    renamingDeck = false;
    statusMsg = {
      text: `Novo deck "${res.deck.name}" criado! Adicione cartas da Coleção ou use um Modelo de Deck.`,
      kind: 'info',
    };
    render();
  });
  app!.querySelector('#btn-activate-deck')?.addEventListener('click', () => {
    const meta = getEditingDeckMeta();
    save = setActiveDeckSlot(meta.id);
    statusMsg = {
      text: `"${meta.name}" agora é o seu deck ativo para os duelos!`,
      kind: 'ok',
    };
    render();
  });
  app!.querySelector('#btn-delete-deck')?.addEventListener('click', () => {
    if (save.savedDecks.length <= 1) return;
    const meta = getEditingDeckMeta();
    save = deleteDeckSlot(meta.id);
    editingDeckId = save.activeDeckId;
    draftDeck = [...save.customDeck];
    draftExtra = [...activeExtra(save)];
    statusMsg = { text: `Deck "${meta.name}" excluído.`, kind: 'info' };
    render();
  });

  app!.querySelector('#btn-save-deck')?.addEventListener('click', saveCurrentDeck);
  app!.querySelector('#btn-sort-deck')?.addEventListener('click', () => {
    draftDeck = sortCardIds(draftDeck);
    render();
  });
  app!.querySelector('#btn-clear-deck')?.addEventListener('click', () => {
    draftDeck = [];
    draftExtra = [];
    render();
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-apply-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.applyTemplate;
      if (id) applyTemplateOwnedCards(id);
    });
  });

  app!.querySelector<HTMLButtonElement>('[data-insp-add]')?.addEventListener('click', (e) => {
    addCardToDeck(Number((e.currentTarget as HTMLButtonElement).dataset.inspAdd));
  });
  app!.querySelector<HTMLButtonElement>('[data-insp-rem]')?.addEventListener('click', (e) => {
    removeCardFromDeck(Number((e.currentTarget as HTMLButtonElement).dataset.inspRem));
  });

  const searchInput = app!.querySelector<HTMLInputElement>('#input-search');
  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    const pos = searchInput.selectionStart ?? searchQuery.length;
    render();
    const again = app!.querySelector<HTMLInputElement>('#input-search');
    if (again) {
      again.focus();
      again.setSelectionRange(pos, pos);
    }
  });

  app!.querySelector<HTMLSelectElement>('#select-type')?.addEventListener('change', (e) => {
    typeFilter = (e.currentTarget as HTMLSelectElement).value as TypeFilter;
    render();
  });
  app!.querySelector<HTMLSelectElement>('#select-attr')?.addEventListener('change', (e) => {
    attrFilter = (e.currentTarget as HTMLSelectElement).value;
    render();
  });
  app!.querySelector('#btn-toggle-owned')?.addEventListener('click', () => {
    onlyOwned = !onlyOwned;
    render();
  });

  // Um clique escolhe a carta; o segundo muda o deck. Sem redesenhar no primeiro, a lista não sai do lugar.
  const showInInspector = (id: number): void => {
    const aside = app!.querySelector('.con-col-left');
    if (!aside || activeTab !== 'builder') return;
    aside.innerHTML = renderInspector(id);
    aside.querySelector<HTMLButtonElement>('[data-insp-add]')?.addEventListener('click', () => addCardToDeck(id));
    aside.querySelector<HTMLButtonElement>('[data-insp-rem]')?.addEventListener('click', () => removeCardFromDeck(id));
  };
  app!.querySelectorAll<HTMLElement>('[data-inspect]').forEach((el) => {
    const id = Number(el.dataset.inspect);
    if (!id) return;
    el.addEventListener('mouseenter', () => showInInspector(id));
    // Saiu de cima: o painel volta para a carta escolhida, para dar tempo de chegar aos botões
    el.addEventListener('mouseleave', () => {
      if (inspectedId !== null && inspectedId !== id) showInInspector(inspectedId);
    });
    el.addEventListener('click', (e) => {
      if (e.detail > 0 && e.detail % 2 === 0) {
        if (el.dataset.deckRemove) removeCardFromDeck(id);
        else if (el.dataset.poolAdd) addCardToDeck(id);
        return;
      }
      inspectedId = id;
      app!.querySelectorAll<HTMLElement>('.deck-card-tile').forEach((t) => t.classList.toggle('selected', t.dataset.inspect === String(id)));
      showInInspector(id);
    });
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-select-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pack = PACKS.find((p) => p.id === btn.dataset.selectPack);
      if (!pack) return;
      selectedPackId = pack.id;
      linaSpeech = `"${pack.name}": ${pack.subtitle} Custa apenas ${pack.priceDp} DP!`;
      render();
    });
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-select-acc-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.selectAccKind as 'sleeve' | 'playmat';
      const id = btn.dataset.selectAccId ?? '';
      if (!id) return;
      selectedAccessory = { kind, id };
      const item = kind === 'sleeve' ? getCardSleeveById(id) : getPlaymatById(id);
      const owned = (kind === 'sleeve' ? save.ownedSleeves : save.ownedPlaymats).includes(id);
      const equipped = (kind === 'sleeve' ? save.equippedSleeve : save.equippedPlaymat) === id;
      linaSpeech = equipped
        ? `"${item.name}" já está equipado no seu duelo!`
        : owned
          ? `Você já tem "${item.name}". Quer equipar agora?`
          : item.prizeOf
            ? `"${item.name}" não está à venda. É o prêmio ${item.prizeOf}!`
            : `"${item.name}" — ${item.description} Sai por ${item.priceDp} DP.`;
      render();
    });
  });

  app!.querySelector<HTMLButtonElement>('#btn-acc-action')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const kind = el.dataset.accKind as 'sleeve' | 'playmat';
    const id = el.dataset.accId ?? '';
    if (id) handleAccessoryAction(kind, id);
  });

  app!.querySelectorAll<HTMLButtonElement>('[data-buy-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pack = PACKS.find((p) => p.id === btn.dataset.buyPack);
      if (pack) buyPack(pack);
    });
  });
}

async function bootstrap(): Promise<void> {
  app!.innerHTML = '<div class="deck-shell"><div class="panel">Carregando coleção PT-BR…</div></div>';
  try {
    const res = await fetch('/data/cards-fase1.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as CardCatalog;
    catalog = data.cards;
    save = loadProgress();
    editingDeckId = save.activeDeckId;
    draftDeck = [...save.customDeck];
    draftExtra = [...activeExtra(save)];
    inspectedId = draftDeck[0] ?? 46986415;
    music.play('loja');
    const tabParam = params.get('tab');
    if (tabParam === 'shop') {
      activeTab = 'shop';
    } else if (tabParam === 'accessories') {
      activeTab = 'shop';
      shopSubTab = 'accessories';
    }
    render();
  } catch (err) {
    app!.innerHTML = `<div class="deck-shell"><div class="banner banner-loss">Erro ao carregar catálogo: ${escapeHtml(String(err))}</div></div>`;
  }
  await openCurtain();
}

void bootstrap();
