import './styles/base.css';
import './styles/worldmap.css';
import { getNpcById } from './duel/npcs.ts';
import {
  countUniqueOwned,
  isNodeUnlocked,
  loadProgress,
  setCurrentNode,
  type SaveData,
} from './game/progress.ts';
import { OverworldEngine, type InteractionEvent } from './world/overworldEngine.ts';
import { RegionMapCanvas } from './world/regionMapCanvas.ts';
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
  <div class="map-hint">WASD / Setas: andar • E / Clique: interagir • M: Mapa da Região</div>
  <div id="dialog-layer"></div>
  <div id="modal-layer"></div>
`;

const canvas = root.querySelector<HTMLCanvasElement>('#map-canvas')!;
const townBanner = root.querySelector<HTMLDivElement>('#town-banner')!;
const statsBar = root.querySelector<HTMLDivElement>('#map-stats-bar')!;
const dialogLayer = root.querySelector<HTMLDivElement>('#dialog-layer')!;
const modalLayer = root.querySelector<HTMLDivElement>('#modal-layer')!;

let save: SaveData = loadProgress();
let regionOpen = false;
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
});

function renderHud(): void {
  const node = getNodeById(save.currentNodeId) ?? WORLD_NODES[0];
  townBanner.innerHTML = `
    <h1>${escapeHtml(node.name)}</h1>
    <p>${escapeHtml(node.subtitle)} • ${escapeHtml(node.biome)}</p>
  `;

  const uniqueOwned = countUniqueOwned(save);
  statsBar.innerHTML = `
    <span class="badge badge-warn">Insígnias: ${save.badges.length} / 8</span>
    <span class="badge badge-ok">${save.dp} DP</span>
    <span class="badge">Cartas: ${uniqueOwned} / 136</span>
    <button type="button" class="btn btn-primary btn-sm" id="btn-open-region">Mapa [M]</button>
    <a class="btn btn-sm" href="/deck.html">Deck &amp; Pacotes</a>
    <a class="btn btn-sm" href="/duelo.html">Duelo Livre</a>
    <a class="btn btn-sm" href="/">← Menu</a>
  `;

  statsBar.querySelector('#btn-open-region')?.addEventListener('click', openRegionModal);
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
      showDialog({
        title: 'Placa',
        text: event.text,
      });
      break;
    }
    case 'locked_exit': {
      showDialog({
        title: 'Rota bloqueada',
        tag: `Exige ${event.requiresBadges} insígnias`,
        text: `Você ainda precisa conquistar mais ${event.requiresBadges - save.badges.length} Insígnia(s) para avançar até ${event.targetName}.`,
      });
      break;
    }
    case 'enter_exit': {
      travelToTown(event.targetNodeId);
      break;
    }
    case 'kuriboh': {
      showDialog({
        title: 'Kuriboh',
        tag: 'Parceiro',
        text: '“Kuri-kuri!” Ele parece animado para o próximo duelo!',
      });
      break;
    }
  }
}

function travelToTown(nodeId: string): void {
  const target = getNodeById(nodeId);
  if (!target || !isNodeUnlocked(target, save)) return;
  setCurrentNode(nodeId);
  save = loadProgress();
  selectedRegionNode = target;
  overworld.syncSave(save);
  overworld.loadTown(nodeId);
  renderHud();
  closeRegionModal();
  closeDialog();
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
