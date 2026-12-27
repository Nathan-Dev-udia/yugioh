import './styles/base.css';
import './styles/deck.css';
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
import { DECK_MAGO } from './duel/decks.ts';
import {
  addCardsToCollection,
  countUniqueOwned,
  loadProgress,
  MAX_COPIES_PER_CARD,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  resetProgress,
  saveProgress,
  validateCustomDeck,
  type SaveData,
} from './game/progress.ts';

type Tab = 'builder' | 'shop';
type TypeFilter = 'all' | 'monster' | 'spell' | 'trap';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em deck.html');
}

let catalog: Record<number, CardDef> = {};
let save: SaveData = loadProgress();
let draftDeck: number[] = [...save.customDeck];
let activeTab: Tab = 'builder';
let inspectedId: number | null = draftDeck[0] ?? 46986415;

// Filtros da coleção
let searchQuery = '';
let typeFilter: TypeFilter = 'all';
let attrFilter = 'all';
let onlyOwned = true;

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
  save.customDeck = sortCardIds(draftDeck);
  draftDeck = [...save.customDeck];
  saveProgress(save);
  statusMsg = { text: `Deck salvo com ${save.customDeck.length} cartas! Já pode usar em /duelo.html ("★ Meu Deck").`, kind: 'ok' };
  render();
}

function buyPack(pack: BoosterPackDef): void {
  if (save.dp < pack.priceDp) {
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
  drawnCards = drawn.map((d) => ({
    ...d,
    revealed: false,
    isNew: newIds.has(d.cardId),
  }));
  statusMsg = { text: `Pacote "${pack.name}" aberto! Clique nas cartas para revelar.`, kind: 'info' };
  render();
}

function renderInspector(): string {
  if (inspectedId === null || !catalog[inspectedId]) {
    return `
      <h2>Inspetor</h2>
      <p class="muted" style="margin:0; font-size:0.84rem;">Selecione uma carta para ver detalhes em PT-BR.</p>
    `;
  }
  const c = catalog[inspectedId];
  const rarity = getCardRarity(c);
  const owned = save.collection[c.id] ?? 0;

  return `
    <h2>Inspetor</h2>
    <div style="display:flex; flex-direction:column; align-items:center; gap:0.55rem;">
      <img
        src="${escapeHtml(c.images.small ?? '')}"
        alt="${escapeHtml(c.name)}"
        width="172"
        height="250"
        style="width:172px; height:auto; border-radius:8px; border:2px solid #39557a;"
      />
      <div style="width:100%;">
        <div style="font-size:1.02rem; font-weight:700; color:#ffe08a;">${escapeHtml(c.name)}</div>
        <div class="muted" style="font-size:0.75rem;">
          ${escapeHtml(translateCardType(c.type, c.frameType, c.race))}
          ${c.attribute ? ` • ${escapeHtml(translateAttribute(c.attribute))}` : ''}
          ${c.frameType !== 'spell' && c.frameType !== 'trap' ? ` • ${escapeHtml(translateRace(c.race))}` : ''}
        </div>
        <div class="inspector-meta">
          <span class="badge">${escapeHtml(RARITY_LABEL_PT[rarity])}</span>
          ${c.level !== undefined ? `<span class="badge">★ ×${c.level}</span>` : ''}
          ${c.atk !== undefined && c.def !== undefined ? `<span class="badge">ATK ${c.atk} / DEF ${c.def}</span>` : ''}
          <span class="badge ${owned > 0 ? 'badge-ok' : 'badge-warn'}">Possui: ${owned}</span>
        </div>
        <p class="inspector-desc">${escapeHtml(c.desc)}</p>
      </div>
    </div>
  `;
}

function renderBuilderTab(): string {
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

  return `
    <div class="deck-layout">
      <aside class="panel">${renderInspector()}</aside>

      <section class="panel">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.45rem;">
          <h2 style="margin:0;">Meu Deck (${draftDeck.length} / ${MIN_DECK_SIZE}–${MAX_DECK_SIZE})</h2>
          <span class="badge ${isValid ? 'badge-ok' : 'badge-warn'}">${isValid ? 'Válido' : 'Incompleto'}</span>
        </div>
        <div class="deck-summary" style="align-items:center;">
          <div class="md-cat-strip" title="Normais / Efeito / Magias / Armadilhas">
            <span class="md-cat-cell md-cat-normal" title="Monstros Normais">${normalCount}</span>
            <span class="md-cat-cell md-cat-effect" title="Monstros de Efeito">${effectCount}</span>
            <span class="md-cat-cell md-cat-spell" title="Magias">${spellCount}</span>
            <span class="md-cat-cell md-cat-trap" title="Armadilhas">${trapCount}</span>
          </div>
          <span class="muted" style="font-size:0.72rem;">Normais • Efeito • Magias • Armadilhas</span>
        </div>
        <div class="deck-filters">
          <button type="button" class="btn btn-ok btn-sm" id="btn-save-deck">Salvar Deck</button>
          <button type="button" class="btn btn-sm" id="btn-sort-deck">Ordenar</button>
          <button type="button" class="btn btn-sm" id="btn-clear-deck">Limpar</button>
          <button type="button" class="btn btn-sm" id="btn-load-mago">Deck Mago Inicial</button>
        </div>
        <p class="muted" style="font-size:0.74rem; margin:0 0 0.5rem;">
          Clique em uma carta abaixo para remover 1 cópia.
        </p>
        <div class="card-grid">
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
                      >
                        <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="90" height="131" loading="lazy" />
                        <span class="rarity-dot rarity-${rarity}" title="${RARITY_LABEL_PT[rarity]}"></span>
                        <span class="tile-name">${escapeHtml(c.name)}</span>
                      </button>
                    `;
                  })
                  .join('')
              : '<span class="muted">Deck vazio. Adicione cartas da coleção ao lado.</span>'
          }
        </div>
      </section>

      <section class="panel">
        <h2>Coleção (${sortedPool.length} exibidas)</h2>
        <div class="deck-filters">
          <input type="text" class="input-text" id="input-search" placeholder="Buscar nome ou efeito…" value="${escapeHtml(searchQuery)}" />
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
          <button type="button" class="btn btn-sm ${onlyOwned ? 'btn-primary' : ''}" id="btn-toggle-owned">
            ${onlyOwned ? 'Só que possuo' : 'Ver catálogo (136)'}
          </button>
        </div>
        <p class="muted" style="font-size:0.74rem; margin:0 0 0.5rem;">
          Clique em uma carta possuída para adicionar ao deck (máx. ${MAX_COPIES_PER_CARD} cópias).
        </p>
        <div class="card-grid">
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
                >
                  <img src="${escapeHtml(c.images.small ?? '')}" alt="${escapeHtml(c.name)}" width="90" height="131" loading="lazy" />
                  <span class="tile-qty">x${owned}</span>
                  ${inDeck > 0 ? `<span class="tile-in-deck">${inDeck}/3</span>` : ''}
                  <span class="rarity-dot rarity-${rarity}" title="${RARITY_LABEL_PT[rarity]}"></span>
                  <span class="tile-name">${escapeHtml(c.name)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}

function renderShopTab(): string {
  const packsHtml = PACKS.map((pack) => {
    const ownedCount = pack.cardIds.filter((id) => (save.collection[id] ?? 0) > 0).length;
    const canAfford = save.dp >= pack.priceDp;
    return `
      <article class="pack-card" style="--pack-color: ${pack.accentColor};">
        <div class="pack-foil">
          <div style="font-size:0.72rem; opacity:0.85;">PACOTE • ${pack.cardsPerPack} CARTAS</div>
          <div style="font-size:1.05rem;">${escapeHtml(pack.name)}</div>
        </div>
        <p class="subtitle" style="margin:0; font-size:0.82rem;">${escapeHtml(pack.subtitle)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.78rem;">
          <span class="muted">Descobertas: <strong>${ownedCount} / ${pack.cardIds.length}</strong></span>
          <span class="badge">${pack.priceDp} DP</span>
        </div>
        <button
          type="button"
          class="btn btn-primary"
          data-buy-pack="${pack.id}"
          ${canAfford ? '' : 'disabled'}
        >
          ${canAfford ? `Abrir Pacote (${pack.priceDp} DP)` : `DP insuficiente (${pack.priceDp} DP)`}
        </button>
      </article>
    `;
  }).join('');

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
                  return `
                    <button type="button" class="reveal-slot" data-reveal-idx="${idx}">
                      <div class="reveal-card-face reveal-back">
                        <div>
                          <div>YUGI</div>
                          <div style="font-size:0.68rem; margin-top:0.3rem; opacity:0.85;">Clique p/ revelar</div>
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

  return `
    <section class="panel">
      <h2>Loja de Pacotes <span class="badge">Pacotes abertos: ${save.packsOpened}</span></h2>
      <p class="subtitle" style="margin:0 0 0.85rem;">
        Os 4 pacotes cobrem 100% das ${Object.keys(catalog).length} cartas PT-BR. Ganhe DP duelando (+300 vitória / +100 derrota).
      </p>
      <div class="pack-grid">${packsHtml}</div>
      ${revealStage}
    </section>
  `;
}

function render(): void {
  const uniqueOwned = countUniqueOwned(save);
  const totalCatalog = Object.keys(catalog).length;

  const msgHtml = statusMsg
    ? `<div class="banner ${statusMsg.kind === 'ok' ? 'banner-win' : statusMsg.kind === 'err' ? 'banner-loss' : 'banner-info'}"><span>${escapeHtml(statusMsg.text)}</span><button type="button" class="btn btn-sm" id="btn-close-msg">Fechar</button></div>`
    : '';

  app!.innerHTML = `
    <div class="deck-shell">
      <header class="deck-header">
        <div>
          <h1>Deckbuilder &amp; Pacotes <span class="badge badge-ok">Fase 2 • 100% PT-BR</span></h1>
          <p class="subtitle">
            Coleção: <strong>${uniqueOwned} / ${totalCatalog}</strong> cartas • Placar: ${save.wins}V / ${save.losses}D
          </p>
        </div>
        <div class="deck-tabs">
          <span class="dp-pill">${save.dp} DP</span>
          <button type="button" class="btn ${activeTab === 'builder' ? 'btn-primary' : ''}" id="tab-builder">Montar Deck</button>
          <button type="button" class="btn ${activeTab === 'shop' ? 'btn-primary' : ''}" id="tab-shop">Loja de Pacotes</button>
          <a class="btn btn-primary" href="/mapa.html">Mapa RPG</a>
          <a class="btn btn-ok" href="/duelo.html">Duelo →</a>
          <a class="btn" href="/">← Menu</a>
          <button type="button" class="btn btn-sm" id="btn-add-dp" title="Apenas para testes">+1000 DP</button>
          <button type="button" class="btn btn-danger btn-sm" id="btn-reset-save">Resetar</button>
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
    render();
  });
  app!.querySelector('#tab-shop')?.addEventListener('click', () => {
    activeTab = 'shop';
    render();
  });
  app!.querySelector('#btn-close-msg')?.addEventListener('click', () => {
    statusMsg = null;
    render();
  });
  app!.querySelector('#btn-add-dp')?.addEventListener('click', () => {
    save.dp += 1000;
    saveProgress(save);
    statusMsg = { text: '+1000 DP adicionados para teste.', kind: 'info' };
    render();
  });
  app!.querySelector('#btn-reset-save')?.addEventListener('click', () => {
    save = resetProgress();
    draftDeck = [...save.customDeck];
    lastPack = null;
    drawnCards = [];
    statusMsg = { text: 'Save restaurado para o estado inicial.', kind: 'info' };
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
  app!.querySelector('#btn-load-mago')?.addEventListener('click', () => {
    draftDeck = [...DECK_MAGO.cards];
    statusMsg = { text: 'Deck Mago Inicial carregado no editor (clique em Salvar Deck para confirmar).', kind: 'info' };
    render();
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
        const aside = app!.querySelector('aside.panel');
        if (aside) aside.innerHTML = renderInspector();
      }
    });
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
        inspectedId = drawnCards[idx].cardId;
        render();
      }
    });
  });
  app!.querySelector('#btn-reveal-all')?.addEventListener('click', () => {
    for (const d of drawnCards) d.revealed = true;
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
    draftDeck = [...save.customDeck];
    inspectedId = draftDeck[0] ?? 46986415;
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam === 'shop') {
      activeTab = 'shop';
    }
    render();
  } catch (err) {
    app!.innerHTML = `<div class="deck-shell"><div class="banner banner-loss">Erro ao carregar catálogo: ${escapeHtml(String(err))}</div></div>`;
  }
}

void bootstrap();
