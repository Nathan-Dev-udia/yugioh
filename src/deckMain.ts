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
  type DrawnPackCard,
} from './cards/packs.ts';
import type { CardCatalog, CardDef } from './cards/types.ts';
import { ALL_DECKS } from './duel/decks.ts';
import {
  addCardsToCollection,
  buyAccessory,
  countUniqueOwned,
  createNewDeckSlot,
  deleteDeckSlot,
  equipAccessory,
  loadProgress,
  MAX_COPIES_PER_CARD,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  saveDeckSlot,
  saveProgress,
  setActiveDeckSlot,
  validateCustomDeck,
  type SaveData,
} from './game/progress.ts';

type Tab = 'builder' | 'shop';
type ShopSubTab = 'packs' | 'accessories';
type TrunkTab = 'collection' | 'templates';
type TypeFilter = 'all' | 'monster' | 'spell' | 'trap';
type SelectedAccessory = { kind: 'sleeve' | 'playmat'; id: string };

const PACK_COVER_CARD: Record<string, number> = {
  'mago-trevas': 46986415,          // Mago Negro
  'furia-dragoes': 89631140,        // Dragão Branco de Olhos Azuis
  'vanguarda-guerreiros': 78193832, // Blader Notável
  'reliquias-controle': 77585513,   // Jinzo
};

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em deck.html');
}

let catalog: Record<number, CardDef> = {};
let save: SaveData = loadProgress();
let editingDeckId: string = save.activeDeckId;
let draftDeck: number[] = [...save.customDeck];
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

// Feedback e abertura de pacotes
let statusMsg: { text: string; kind: 'ok' | 'err' | 'info' } | null = null;
let lastPack: BoosterPackDef | null = null;
let drawnCards: (DrawnPackCard & { revealed: boolean; isNew: boolean })[] = [];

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
  renamingDeck = false;
  inspectedId = draftDeck[0] ?? inspectedId ?? 46986415;
  statusMsg = null;
  render();
}

function addCardToDeck(cardId: number): void {
  const owned = save.collection[cardId] ?? 0;
  const counts = cardCounts(draftDeck);
  const inDeck = counts[cardId] ?? 0;
  const name = catalog[cardId]?.name ?? String(cardId);

  if (owned === 0) {
    statusMsg = { text: `Você ainda não possui "${name}". Abra pacotes na Loja!`, kind: 'err' };
    render();
    return;
  }
  if (draftDeck.length >= MAX_DECK_SIZE) {
    statusMsg = { text: `Limite máximo de ${MAX_DECK_SIZE} cartas atingido.`, kind: 'err' };
    render();
    return;
  }
  if (inDeck >= MAX_COPIES_PER_CARD) {
    statusMsg = { text: `Máximo de ${MAX_COPIES_PER_CARD} cópias de "${name}" por deck.`, kind: 'err' };
    render();
    return;
  }
  if (inDeck >= owned) {
    statusMsg = { text: `Você só possui ${owned} cópia(s) de "${name}".`, kind: 'err' };
    render();
    return;
  }
  draftDeck.push(cardId);
  inspectedId = cardId;
  statusMsg = null;
  render();
}

function removeCardFromDeck(cardId: number): void {
  const idx = draftDeck.indexOf(cardId);
  if (idx !== -1) {
    draftDeck.splice(idx, 1);
    inspectedId = cardId;
    statusMsg = null;
    render();
  }
}

function saveCurrentDeck(): void {
  const errs = validateCustomDeck(draftDeck, catalog, save.collection);
  if (errs.length > 0) {
    statusMsg = { text: errs[0], kind: 'err' };
    render();
    return;
  }
  const meta = getEditingDeckMeta();
  const sorted = sortCardIds(draftDeck);
  save = saveDeckSlot(meta.id, meta.name, sorted);
  draftDeck = [...sorted];
  statusMsg = {
    text: `Deck "${meta.name}" salvo com ${sorted.length} cartas!${save.activeDeckId === meta.id ? ' (Deck ativo no duelo)' : ''}`,
    kind: 'ok',
  };
  render();
}

function applyTemplateOwnedCards(deckPresetId: string): void {
  const preset = ALL_DECKS.find((d) => d.id === deckPresetId);
  if (!preset) return;
  const counts: Record<number, number> = {};
  const filled: number[] = [];
  for (const id of preset.cards) {
    const owned = save.collection[id] ?? 0;
    const used = counts[id] ?? 0;
    if (owned > used && used < MAX_COPIES_PER_CARD && filled.length < MAX_DECK_SIZE) {
      counts[id] = used + 1;
      filled.push(id);
    }
  }
  draftDeck = sortCardIds(filled);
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

  lastPack = pack;
  selectedPackId = pack.id;
  drawnCards = drawn.map((d) => ({
    ...d,
    revealed: false,
    isNew: newIds.has(d.cardId),
  }));
  linaSpeech = `Boa sorte! Seu pacote "${pack.name}" chegou — clique nas cartas abaixo para revelar cada uma!`;
  statusMsg = { text: `Pacote "${pack.name}" aberto! Clique nas cartas para revelar.`, kind: 'info' };
  render();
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

function renderInspector(): string {
  if (inspectedId === null || !catalog[inspectedId]) {
    return `
      <div class="con-inspector-card">
        <div class="con-gold-title">Inspetor de Carta</div>
        <p class="muted" style="padding:0.75rem; margin:0; font-size:0.84rem;">Passe o mouse ou clique em uma carta para ver os detalhes em PT-BR.</p>
      </div>
    `;
  }
  const c = catalog[inspectedId];
  const rarity = getCardRarity(c);
  const owned = save.collection[c.id] ?? 0;
  const inDeck = cardCounts(draftDeck)[c.id] ?? 0;
  const canAdd = owned > inDeck && inDeck < MAX_COPIES_PER_CARD && draftDeck.length < MAX_DECK_SIZE;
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
          <div class="con-owned-line">Possui: <strong>${owned}</strong> • Deck: <strong>${inDeck}/3</strong></div>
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
  const cardsHtml = ALL_DECKS.map((preset) => {
    const neededCounts = cardCounts(preset.cards);
    let ownedMatch = 0;
    for (const [idStr, needQty] of Object.entries(neededCounts)) {
      const id = Number(idStr);
      const owned = save.collection[id] ?? 0;
      ownedMatch += Math.min(needQty, owned);
    }
    const pct = Math.round((ownedMatch / Math.max(1, preset.cards.length)) * 100);
    return `
      <article class="con-template-card">
        <div class="con-template-head">
          <strong>${escapeHtml(preset.name)}</strong>
          <span class="con-template-own">${ownedMatch}/${preset.cards.length} (${pct}%)</span>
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

function renderBuilderTab(): string {
  const meta = getEditingDeckMeta();
  const isActiveDeck = meta.id === save.activeDeckId;
  const sortedDeck = sortCardIds(draftDeck);
  const countsInDeck = cardCounts(draftDeck);

  const normalCount = draftDeck.filter((id) => catalog[id]?.frameType === 'normal').length;
  const effectCount = draftDeck.filter((id) => catalog[id]?.frameType === 'effect').length;
  const spellCount = draftDeck.filter((id) => catalog[id]?.frameType === 'spell').length;
  const trapCount = draftDeck.filter((id) => catalog[id]?.frameType === 'trap').length;
  const deckErrors = validateCustomDeck(draftDeck, catalog, save.collection);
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
              ? sortedDeck
                  .map((id) => {
                    const c = catalog[id];
                    if (!c) return '';
                    const rarity = getCardRarity(c);
                    return `
                      <button
                        type="button"
                        class="deck-card-tile ${inspectedId === id ? 'selected' : ''}"
                        data-deck-remove="${id}"
                        data-inspect="${id}"
                        title="Clique para remover 1 cópia de ${escapeHtml(c.name)}"
                      >
                        <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="86" height="125" loading="lazy" />
                        <span class="rarity-dot rarity-${rarity}" title="${RARITY_LABEL_PT[rarity]}"></span>
                        <span class="tile-name">${escapeHtml(c.name)}</span>
                      </button>
                    `;
                  })
                  .join('')
              : '<div class="con-empty-deck">Deck vazio. Clique nas cartas da Coleção ou escolha um Modelo de Deck ao lado.</div>'
          }
        </div>

        <div class="con-deck-bottombar">
          <span class="con-bottom-hint">Clique em uma carta para remover 1 cópia</span>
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
                    ${onlyOwned ? 'Só possuídas' : 'Todas (136)'}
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
                        title="${owned > 0 ? `Clique para adicionar ${escapeHtml(c.name)}` : 'Ainda não possuída — abra pacotes na Loja'}"
                      >
                        <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="86" height="125" loading="lazy" />
                        <span class="tile-qty">${owned}</span>
                        ${inDeck > 0 ? `<span class="tile-in-deck">${inDeck}/3</span>` : ''}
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
      : `<span class="tf-acc-badge price">${sleeve.priceDp} DP</span>`;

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
      : `<span class="tf-acc-badge price">${mat.priceDp} DP</span>`;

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
  const canAfford = save.dp >= item.priceDp;

  const btnLabel = isEquipped
    ? 'Equipado ✓'
    : isOwned
      ? 'Equipar'
      : canAfford
        ? `Comprar (${item.priceDp} DP)`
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
        <div class="tf-footer-price">${isOwned ? 'SUA' : `${item.priceDp} <span>DP</span>`}</div>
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
  const revealStage =
    lastPack && drawnCards.length > 0
      ? `
        <section class="pack-stage">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.5rem;">
            <h2 style="margin:0;">${escapeHtml(lastPack.name)} — Clique nas cartas para revelar</h2>
            <div style="display:flex; gap:0.45rem;">
              <button type="button" class="btn btn-ok btn-sm" id="btn-reveal-all">Revelar Todas</button>
              <button type="button" class="btn btn-primary btn-sm" data-buy-pack="${lastPack.id}" ${save.dp >= lastPack.priceDp ? '' : 'disabled'}>Abrir Outro (${lastPack.priceDp} DP)</button>
            </div>
          </div>
          <div class="reveal-row">
            ${drawnCards
              .map((entry, idx) => {
                const c = catalog[entry.cardId];
                if (!entry.revealed) {
                  const sl = getCardSleeveById(save.equippedSleeve);
                  return `
                    <button type="button" class="reveal-slot" data-reveal-idx="${idx}">
                      <div class="reveal-card-face reveal-back" style="background:${sl.previewGradient}; border-color:${sl.accentColor};">
                        <div>
                          <div>${sl.badgeIcon} YUGI</div>
                          <div style="font-size:0.68rem; margin-top:0.3rem; opacity:0.88;">Clique p/ revelar</div>
                        </div>
                      </div>
                      <span class="badge">Carta #${idx + 1}</span>
                    </button>
                  `;
                }
                return `
                  <button type="button" class="reveal-slot" data-inspect-only="${c.id}">
                    <div class="reveal-card-face reveal-face-${entry.rarity}">
                      <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="150" height="218" />
                      ${entry.isNew ? '<span class="badge-new">NOVA!</span>' : ''}
                    </div>
                    <strong style="font-size:0.8rem;">${escapeHtml(c.name)}</strong>
                    <span class="badge">${RARITY_LABEL_PT[entry.rarity]}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>
      `
      : '';

  const showcaseBody =
    shopSubTab === 'packs'
      ? `
        <div class="tf-showcase-section-head">
          <span>Vitrine de Pacotes</span>
          <small>Pacotes abertos: ${save.packsOpened} • 136 cartas PT-BR</small>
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
    ${revealStage}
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
          <a class="gtb-back-btn" href="/" title="Voltar ao Menu Principal">
            <span class="gtb-back-icon" aria-hidden="true">↩</span>
            <span>Voltar</span>
          </a>
          <h1 class="gtb-title">${pageTitle}</h1>
        </div>

        <nav class="gtb-center" aria-label="Navegação Deck e Loja">
          <div class="gtb-tab-switch">
            <button type="button" class="gtb-tab ${activeTab === 'shop' ? 'active' : ''}" id="tab-shop">Loja</button>
            <button type="button" class="gtb-tab ${activeTab === 'builder' ? 'active' : ''}" id="tab-builder">Meus Decks</button>
          </div>
          <div class="gtb-dp-bar" title="Seus Duel Points">
            <span class="gtb-dp-tag">DP</span>
            <strong class="gtb-dp-num">${save.dp.toLocaleString('pt-BR')}</strong>
          </div>
        </nav>

        <div class="gtb-right">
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
    save = saveDeckSlot(meta.id, newName, meta.cards);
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

  app!.querySelectorAll<HTMLElement>('[data-deck-remove]').forEach((el) => {
    el.addEventListener('click', () => removeCardFromDeck(Number(el.dataset.deckRemove)));
  });
  app!.querySelectorAll<HTMLElement>('[data-pool-add]').forEach((el) => {
    el.addEventListener('click', () => addCardToDeck(Number(el.dataset.poolAdd)));
  });
  app!.querySelectorAll<HTMLElement>('[data-inspect]').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      const id = Number(el.dataset.inspect);
      if (id && inspectedId !== id && activeTab === 'builder') {
        inspectedId = id;
        const aside = app!.querySelector('.con-col-left');
        if (aside) {
          aside.innerHTML = renderInspector();
          aside.querySelector<HTMLButtonElement>('[data-insp-add]')?.addEventListener('click', () => {
            addCardToDeck(id);
          });
          aside.querySelector<HTMLButtonElement>('[data-insp-rem]')?.addEventListener('click', () => {
            removeCardFromDeck(id);
          });
        }
      }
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
  app!.querySelectorAll<HTMLButtonElement>('[data-reveal-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.revealIdx);
      if (drawnCards[idx]) {
        drawnCards[idx].revealed = true;
        const card = catalog[drawnCards[idx].cardId];
        inspectedId = drawnCards[idx].cardId;
        if (card) {
          linaSpeech =
            drawnCards[idx].rarity === 'ultra'
              ? `UAU! Você tirou uma ULTRA RARA: "${card.name}"!`
              : drawnCards[idx].rarity === 'super'
                ? `Incrível! "${card.name}" é uma Super Rara!`
                : `Você revelou "${card.name}" (${RARITY_LABEL_PT[drawnCards[idx].rarity]})!`;
        }
        render();
      }
    });
  });
  app!.querySelectorAll<HTMLButtonElement>('[data-inspect-only]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.inspectOnly);
      const card = catalog[id];
      if (!card) return;
      inspectedId = id;
      linaSpeech = `"${card.name}": ${card.desc.slice(0, 125)}${card.desc.length > 125 ? '…' : ''}`;
      render();
    });
  });
  app!.querySelector('#btn-reveal-all')?.addEventListener('click', () => {
    for (const d of drawnCards) d.revealed = true;
    const ultraCount = drawnCards.filter((d) => d.rarity === 'ultra').length;
    linaSpeech =
      ultraCount > 0
        ? `Que sorte absurda! Veio ${ultraCount} Ultra Rara neste pacote!`
        : 'Todas as cartas foram reveladas! Confira os destaques e monte seu deck.';
    render();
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
    inspectedId = draftDeck[0] ?? 46986415;
    const tabParam = new URLSearchParams(window.location.search).get('tab');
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
}

void bootstrap();
