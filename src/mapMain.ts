import './styles/base.css';
import './styles/worldmap.css';
import { getNpcById } from './duel/npcs.ts';
import { isSoundMuted, playClick, playPhase, playVictory, toggleSoundMuted } from './duel/sound.ts';
import {
  claimWorldChest,
  countUniqueOwned,
  isNodeUnlocked,
  loadProgress,
  setCurrentNode,
  type SaveData,
} from './game/progress.ts';
import { MinimapCanvas } from './world/minimapCanvas.ts';
import { OverworldEngine, type InteractionEvent } from './world/overworldEngine.ts';
import { RegionMapCanvas } from './world/regionMapCanvas.ts';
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
  <div class="map-hint">WASD / Setas: andar • Shift: correr • E / Clique: interagir • M: Mapa</div>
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

  townBanner.innerHTML = `
    <h1>${escapeHtml(displayName)}</h1>
    <p>${escapeHtml(displaySub)}</p>
  `;
  minimapLabel.textContent = displayName;

  const uniqueOwned = countUniqueOwned(save);
  const muted = isSoundMuted();
  statsBar.innerHTML = `
    <span class="badge badge-warn">Insígnias: ${save.badges.length} / 8</span>
    <span class="badge badge-ok">${save.dp} DP</span>
    <span class="badge">Cartas: ${uniqueOwned} / 136</span>
    <button type="button" class="btn btn-sm" id="btn-map-sound" title="Ativar/Desativar sons">${muted ? '🔇' : '🔊'}</button>
    <button type="button" class="btn btn-primary btn-sm" id="btn-open-region">Mapa [M]</button>
    <a class="btn btn-sm" href="/deck.html?tab=shop">Loja</a>
    <a class="btn btn-sm" href="/duelo.html">Duelo Livre</a>
    <a class="btn btn-sm" href="/">← Menu</a>
  `;

  statsBar.querySelector('#btn-open-region')?.addEventListener('click', () => {
    playClick();
    openRegionModal();
  });
  statsBar.querySelector('#btn-map-sound')?.addEventListener('click', () => {
    toggleSoundMuted();
    renderHud();
  });
}

function closeDialog(): void {
  dialogLayer.innerHTML = '';
  overworld.setPaused(regionOpen);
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
    case 'shop': {
      showDialog({
        title: event.shop.name,
        tag: 'Loja de Cartas',
        text: `“${event.shop.quote}”`,
        primaryLabel: 'Abrir Loja de Pacotes & Deck',
        primaryHref: '/deck.html',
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
    }, 60);
  }, 180);
}

function closeRegionModal(): void {
  regionOpen = false;
  modalLayer.innerHTML = '';
  overworld.setPaused(dialogLayer.innerHTML.trim().length > 0);
}

function openRegionModal(): void {
  regionOpen = true;
  overworld.setPaused(true);
  selectedRegionNode = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];
  renderRegionModal();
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
  if (k === 'm') {
    if (regionOpen) closeRegionModal();
    else openRegionModal();
  } else if (k === 'escape') {
    if (regionOpen) closeRegionModal();
    else if (dialogLayer.innerHTML.trim().length > 0) closeDialog();
  }
});

renderHud();
