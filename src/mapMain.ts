import './styles/base.css';
import './styles/worldmap.css';
import { getNpcById } from './duel/npcs.ts';
import { isSoundMuted, playClick, playPhase, playVictory, toggleSoundMuted } from './duel/sound.ts';
import {
  claimWorldChest,
  countUniqueOwned,
  isNodeUnlocked,
  loadProgress,
  markStoryFlag,
  setCurrentNode,
  type SaveData,
} from './game/progress.ts';
import { MinimapCanvas } from './world/minimapCanvas.ts';
import { OverworldEngine, type InteractionEvent } from './world/overworldEngine.ts';
import { RegionMapCanvas } from './world/regionMapCanvas.ts';
import {
  findPendingStoryEvent,
  getCurrentObjective,
  RELIC_FRAGMENTS,
  type StoryEventDef,
} from './world/storyData.ts';
import { getDirectionalSpawn, getTownMap } from './world/townMaps.ts';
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
  <div class="map-hint">WASD / Setas: andar • Shift: correr • E / Clique: interagir • M: Mapa • J: Relíquias</div>
  <button type="button" class="minimap-card" id="minimap-card" title="Abrir Mapa da Região [M]">
    <div class="minimap-head">
      <span id="minimap-label">Região</span>
      <span class="minimap-key">M</span>
    </div>
    <canvas id="minimap-canvas" width="212" height="128"></canvas>
  </button>
  <div class="map-fade" id="map-fade"></div>
  <div id="dialog-layer"></div>
  <div id="modal-layer"></div>
`;

const canvas = root.querySelector<HTMLCanvasElement>('#map-canvas')!;
const townBanner = root.querySelector<HTMLDivElement>('#town-banner')!;
const statsBar = root.querySelector<HTMLDivElement>('#map-stats-bar')!;
const dialogLayer = root.querySelector<HTMLDivElement>('#dialog-layer')!;
const modalLayer = root.querySelector<HTMLDivElement>('#modal-layer')!;
const mapFade = root.querySelector<HTMLDivElement>('#map-fade')!;
const minimapLabel = root.querySelector<HTMLSpanElement>('#minimap-label')!;
const minimapCard = root.querySelector<HTMLButtonElement>('#minimap-card')!;
const minimap = new MinimapCanvas(root.querySelector<HTMLCanvasElement>('#minimap-canvas')!);

let save: SaveData = loadProgress();
let regionOpen = false;
let journalOpen = false;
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

const overworld = new OverworldEngine(canvas, save, {
  onInteract: (event) => handleInteraction(event),
  onFrame: (zoneId, _px, py, timeSec) => {
    minimap.render(save, zoneId, py, timeSec);
  },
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
  townBanner.innerHTML = `
    <h1>${escapeHtml(displayName)}</h1>
    <p>${escapeHtml(displaySub)}</p>
    <div class="objective-strip"><strong>Objetivo:</strong> ${escapeHtml(obj.title)}</div>
  `;
  minimapLabel.textContent = displayName;

  const uniqueOwned = countUniqueOwned(save);
  const muted = isSoundMuted();
  statsBar.innerHTML = `
    <span class="badge badge-warn">Relíquias: ${save.badges.length} / 8</span>
    <span class="badge badge-ok">${save.dp} DP</span>
    <span class="badge">Cartas: ${uniqueOwned} / 136</span>
    <button type="button" class="btn btn-sm" id="btn-map-sound" title="Ativar/Desativar sons">${muted ? '🔇' : '🔊'}</button>
    <button type="button" class="btn btn-sm" id="btn-open-journal" title="Diário da Liga [J]">Relíquias [J]</button>
    <button type="button" class="btn btn-primary btn-sm" id="btn-open-region">Mapa [M]</button>
    <a class="btn btn-sm" href="/deck.html?tab=shop">Loja</a>
    <a class="btn btn-sm" href="/duelo.html">Duelo Livre</a>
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
  statsBar.querySelector('#btn-map-sound')?.addEventListener('click', () => {
    toggleSoundMuted();
    renderHud();
  });
}

function closeDialog(): void {
  dialogLayer.innerHTML = '';
  overworld.setPaused(regionOpen || journalOpen || storyPlaying);
}

function showDialog(opts: {
  title: string;
  tag?: string;
  text: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
}): void {
  overworld.setPaused(true);
  dialogLayer.innerHTML = `
    <div class="ds-dialog" role="dialog">
      <div class="ds-dialog-head">
        <span class="ds-dialog-name">${escapeHtml(opts.title)}</span>
        ${opts.tag ? `<span class="badge badge-warn">${escapeHtml(opts.tag)}</span>` : ''}
      </div>
      <p class="ds-dialog-text">${escapeHtml(opts.text)}</p>
      <div class="ds-dialog-actions">
        <button type="button" class="btn btn-sm" id="btn-dialog-close">${escapeHtml(opts.secondaryLabel ?? 'Fechar')}</button>
        ${opts.primaryLabel && opts.primaryHref ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(opts.primaryHref)}">${escapeHtml(opts.primaryLabel)}</a>` : ''}
      </div>
    </div>
  `;
  dialogLayer.querySelector('#btn-dialog-close')?.addEventListener('click', closeDialog);
}

function handleInteraction(event: InteractionEvent): void {
  switch (event.kind) {
    case 'npc': {
      const npc = getNpcById(event.npcId);
      if (!npc) return;
      const defeated = save.defeatedNpcs.includes(npc.id);
      const reward = defeated ? npc.rewardDpRepeat : npc.rewardDpFirst;
      const tag = defeated
        ? `Vencido • +${reward} DP`
        : npc.badgeName
          ? `Mestre • ${npc.badgeName} • +${reward} DP`
          : npc.isBoss
            ? `Chefe Final • +${reward} DP`
            : `+${reward} DP`;
      showDialog({
        title: `${npc.name} — ${npc.title}`,
        tag,
        text: `“${npc.quoteIntro}”`,
        primaryLabel: defeated ? 'Revanche!' : 'Desafiar para Duelo!',
        primaryHref: `/duelo.html?npc=${encodeURIComponent(npc.id)}&from=mapa`,
      });
      break;
    }
    case 'townsfolk': {
      playClick();
      showDialog({
        title: event.person.name,
        tag: event.person.role,
        text: `“${event.person.quote}”`,
      });
      break;
    }
    case 'shop': {
      showDialog({
        title: event.shop.name,
        tag: 'Loja de Cartas',
        text: `“${event.shop.quote}”`,
        primaryLabel: 'Abrir Loja de Pacotes',
        primaryHref: '/deck.html?tab=shop',
      });
      break;
    }
    case 'sign': {
      playClick();
      showDialog({
        title: 'Placa',
        text: event.text,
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
    case 'kuriboh': {
      playClick();
      showDialog({
        title: 'Kuriboh',
        tag: 'Parceiro',
        text: '“Kuri-kuri!” Ele parece animado para o próximo duelo!',
      });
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

  window.setTimeout(() => {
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
    window.setTimeout(() => {
      mapFade.classList.remove('active');
      overworld.setPaused(false);
      transitioning = false;
      triggerPendingStory();
    }, 60);
  }, 180);
}

function closeRegionModal(): void {
  regionOpen = false;
  journalOpen = false;
  modalLayer.innerHTML = '';
  overworld.setPaused(dialogLayer.innerHTML.trim().length > 0 || storyPlaying);
}

function openRegionModal(): void {
  journalOpen = false;
  regionOpen = true;
  overworld.setPaused(true);
  selectedRegionNode = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];
  renderRegionModal();
}

function openJournalModal(): void {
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

  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="journal-backdrop">
      <div class="region-modal journal-modal">
        <div class="region-modal-head">
          <h2>Diário da Liga &amp; Relíquias Perdidas (${save.badges.length}/8)</h2>
          <button type="button" class="btn btn-sm" id="btn-close-journal">Fechar [Esc]</button>
        </div>
        <div class="journal-objective">
          <span class="badge badge-warn">Objetivo Atual</span>
          <div>
            <strong>${escapeHtml(obj.title)}</strong>
            <div class="muted" style="font-size:0.78rem;">${escapeHtml(obj.detail)}</div>
          </div>
        </div>
        <div class="relic-grid">${fragsHtml}</div>
      </div>
    </div>
  `;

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

function renderRegionModal(): void {
  const unlocked = isNodeUnlocked(selectedRegionNode, save);
  const isCurrent = save.currentNodeId === selectedRegionNode.id;

  modalLayer.innerHTML = `
    <div class="region-modal-backdrop" id="region-backdrop">
      <div class="region-modal">
        <div class="region-modal-head">
          <h2>Mapa da Região — A Liga dos Duelos</h2>
          <button type="button" class="btn btn-sm" id="btn-close-region">Fechar [Esc]</button>
        </div>
        <div class="region-canvas-wrap">
          <canvas id="region-map-canvas" width="760" height="400"></canvas>
        </div>
        <div class="region-footer">
          <div style="min-width:0; flex:1;">
            <strong style="color:#ffe08a;">${escapeHtml(selectedRegionNode.name)}</strong>
            <div class="muted" style="font-size:0.78rem;">${escapeHtml(selectedRegionNode.subtitle)} • ${escapeHtml(selectedRegionNode.description)}</div>
          </div>
          <button
            type="button"
            class="btn ${unlocked && !isCurrent ? 'btn-primary' : ''} btn-sm"
            id="btn-travel-node"
            ${unlocked && !isCurrent ? '' : 'disabled'}
          >
            ${isCurrent ? 'Você está aqui' : unlocked ? 'Viajar para cá' : `Bloqueada (${selectedRegionNode.requiresBadges} insíg.)`}
          </button>
        </div>
      </div>
    </div>
  `;

  const mapCanvas = modalLayer.querySelector<HTMLCanvasElement>('#region-map-canvas')!;
  new RegionMapCanvas(mapCanvas, save, (node) => {
    selectedRegionNode = node;
    renderRegionModal();
  });

  modalLayer.querySelector('#btn-close-region')?.addEventListener('click', closeRegionModal);
  modalLayer.querySelector('#region-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeRegionModal();
  });
  modalLayer.querySelector('#btn-travel-node')?.addEventListener('click', () => {
    travelToTown(selectedRegionNode.id);
  });
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm' && !storyPlaying) {
    if (regionOpen) closeRegionModal();
    else openRegionModal();
  } else if (k === 'j' && !storyPlaying) {
    if (journalOpen) closeRegionModal();
    else openJournalModal();
  } else if (k === 'escape' && !storyPlaying) {
    if (regionOpen || journalOpen) closeRegionModal();
    else if (dialogLayer.innerHTML.trim().length > 0) closeDialog();
  }
});

renderHud();
triggerPendingStory();
