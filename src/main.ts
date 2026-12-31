/**
 * Menu principal: tela de título sobre a Vila Porto, lista de opções com teclado, mouse e toque.
 */
import './styles/base.css';
import './styles/menu.css';
import { DEFAULT_APPEARANCE } from './character/appearance.ts';
import { composeSheet, drawFrame } from './character/characterSprite.ts';
import { playGameStart, playMenuBack, playMenuMove, playMenuSelect } from './duel/sound.ts';
import { leaveTo, openCurtain } from './game/curtain.ts';
import { MusicPlayer } from './game/music.ts';
import { isOptionsOpen, openOptions } from './game/options.ts';
import {
  countUniqueOwned,
  deleteSlot,
  getActiveSlot,
  hasDuelDisk,
  loadProgress,
  readSlot,
  SAVE_SLOTS,
  setActiveSlot,
  startNewGame,
  type SaveData,
} from './game/progress.ts';
import { startTitleScene } from './game/titleScene.ts';
import { getNodeById } from './world/worldData.ts';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}
document.body.classList.add('menu-body');

const slots = Array.from({ length: SAVE_SLOTS }, (_, i) => ({ slot: i + 1, save: readSlot(i + 1) }));
const usedSlots = slots.filter((s): s is { slot: number; save: SaveData } => s.save !== null);
// Espaço em uso vazio (jogo apagado, ou criação abandonada): volta para o jogado mais recentemente
if (usedSlots.length > 0 && !slots[getActiveSlot() - 1].save) {
  setActiveSlot([...usedSlots].sort((a, b) => b.save.savedAt - a.save.savedAt)[0].slot);
}

const save = loadProgress();
const player = save.player;
/** A capa aparece uma vez por visita; depois disso, volta direto para a lista */
const SEEN_KEY = 'yugi_menu_visto';

interface MenuItem {
  label: string;
  hint: string;
  run: () => void;
  /** Efeito próprio no lugar do "confirmar" */
  sound?: () => void;
}

const items: MenuItem[] = [
  ...(player
    ? [{ label: 'Continuar', hint: `Volte à aventura de ${player.name}.`, run: () => leaveTo('/mapa.html'), sound: playGameStart }]
    : []),
  {
    label: 'Novo jogo',
    hint: 'Crie seu personagem, escolha um deck e comece na Vila Porto.',
    run: () => startInFreeSlot(),
  },
  ...(usedSlots.length > 0
    ? [{ label: 'Carregar jogo', hint: `Escolha entre os jogos salvos (cabem ${SAVE_SLOTS}).`, run: () => openSlots('load') }]
    : []),
  { label: 'Duelo livre', hint: 'Uma partida avulsa contra o deck que você escolher.', run: () => leaveTo('/duelo.html') },
  { label: 'Duelo online', hint: 'Crie uma sala ou entre na de um amigo.', run: () => leaveTo('/duelo.html?online') },
  { label: 'Meus decks', hint: 'Monte e organize seus decks com as cartas que você tem.', run: () => leaveTo('/deck.html') },
  { label: 'Aprender a jogar', hint: 'Três treinos curtos: tabuleiro, cartas e combate.', run: () => leaveTo('/duelo.html?tutorial=select') },
  {
    label: 'Opções',
    hint: 'Volumes, controles e visual do personagem.',
    run: () => openOptions({ links: player ? [{ label: 'Mudar visual', href: '/inicio.html?editar=1' }] : [] }),
  },
  { label: 'Créditos', hint: 'Quem fez a arte usada no jogo.', run: () => leaveTo('/assets/lpc/creditos.html') },
];

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

app.innerHTML = `
  <canvas class="title-canvas" id="title-canvas" aria-hidden="true"></canvas>
  <main class="title-screen" id="title-screen">
    <h1 class="title-logo">
      <span>A Liga dos</span>
      <strong>Duelos</strong>
      <small>e as Relíquias Perdidas</small>
    </h1>
    <button type="button" class="title-start" id="title-start">Aperte qualquer tecla</button>
    <nav class="title-menu" id="title-menu" aria-label="Menu principal">
      ${items.map((item, i) => `<button type="button" data-item="${i}">${escapeHtml(item.label)}</button>`).join('')}
      <p id="title-hint"></p>
    </nav>
    ${
      player
        ? `<aside class="title-save" aria-label="Jogo salvo">
            <canvas id="title-player" width="40" height="52"></canvas>
            <div>
              <h2>${escapeHtml(player.name)}</h2>
              <p>${escapeHtml(getNodeById(save.currentNodeId)?.name ?? 'Vila Porto das Cartas')}</p>
              <p>${save.badges.length} de 8 relíquias</p>
              <p>${save.dp.toLocaleString('pt-BR')} DP, ${countUniqueOwned(save)} cartas</p>
              ${usedSlots.length > 1 ? `<p>Jogo ${getActiveSlot()}</p>` : ''}
            </div>
          </aside>`
        : ''
    }
  </main>
  <div id="title-confirm"></div>
`;

const screen = app.querySelector<HTMLElement>('#title-screen')!;
const hint = app.querySelector<HTMLElement>('#title-hint')!;
const confirmLayer = app.querySelector<HTMLElement>('#title-confirm')!;
const buttons = [...app.querySelectorAll<HTMLButtonElement>('[data-item]')];
let selected = 0;

const music = new MusicPlayer();
music.play('menu');

function select(index: number, silent = false): void {
  const next = (index + buttons.length) % buttons.length;
  if (next !== selected && !silent) playMenuMove();
  selected = next;
  buttons.forEach((b, i) => b.classList.toggle('on', i === next));
  hint.textContent = items[next].hint;
  buttons[next].focus({ preventScroll: true });
  buttons[next].scrollIntoView({ block: 'nearest' });
}

function openMenu(silent = false): void {
  if (!screen.classList.contains('cover')) return;
  screen.classList.remove('cover');
  window.sessionStorage.setItem(SEEN_KEY, '1');
  if (!silent) playMenuSelect();
  select(0, true);
}

function beginNewGame(): void {
  startNewGame();
  playGameStart();
  leaveTo('/inicio.html');
}

/** O que Esc e o botão de voltar fazem no diálogo aberto */
let dialogBack = closeDialog;

/** Abre um diálogo sobre o menu; o primeiro botão, sempre o mais seguro, começa escolhido. */
function showDialog(html: string, back: () => void): HTMLButtonElement[] {
  confirmLayer.innerHTML = html;
  dialogBack = back;
  const choices = [...confirmLayer.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  choices.forEach((b) => {
    b.addEventListener('pointerenter', () => b.focus());
    b.addEventListener('focus', playMenuMove);
  });
  choices[0].focus();
  return choices;
}

function closeDialog(): void {
  playMenuBack();
  confirmLayer.innerHTML = '';
  select(selected, true);
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function describeSave(data: SaveData): string {
  const place = getNodeById(data.currentNodeId)?.name ?? 'Vila Porto das Cartas';
  return `${place} · ${data.badges.length} de 8 relíquias · ${data.dp.toLocaleString('pt-BR')} DP · ${count(countUniqueOwned(data), 'carta', 'cartas')}`;
}

const saveTitle = (slot: number, data: SaveData): string => `Jogo ${slot}: ${escapeHtml(data.player?.name ?? 'sem personagem')}`;

function startInFreeSlot(): void {
  const free = slots.find((s) => !s.save);
  if (!free) return openSlots('replace');
  setActiveSlot(free.slot);
  beginNewGame();
}

/** `load` escolhe qual jogo abrir; `replace` escolhe qual apagar quando não há espaço livre. */
function openSlots(mode: 'load' | 'replace'): void {
  const rows = slots
    .map(({ slot, save: data }) => {
      if (!data) return `<li><button type="button" class="slot" disabled><strong>Jogo ${slot}</strong><span>Vazio</span></button></li>`;
      return `<li>
        <button type="button" class="slot" data-slot="${slot}">
          <strong>${saveTitle(slot, data)}${slot === getActiveSlot() ? ' <em>em uso</em>' : ''}</strong>
          <span>${escapeHtml(describeSave(data))}</span>
        </button>
        ${mode === 'load' ? `<button type="button" class="erase" data-erase="${slot}" aria-label="Apagar o Jogo ${slot}">Apagar</button>` : ''}
      </li>`;
    })
    .join('');
  const choices = showDialog(
    `<div class="title-dialog" role="dialog" aria-modal="true" aria-labelledby="slots-title">
      <h2 id="slots-title">${mode === 'load' ? 'Carregar jogo' : 'Qual jogo substituir?'}</h2>
      ${mode === 'replace' ? '<p>Os espaços estão cheios. Escolha o jogo que vai dar lugar ao novo.</p>' : ''}
      <ul class="title-slots">${rows}</ul>
      <div><button type="button" data-back>Voltar</button></div>
    </div>`,
    closeDialog,
  );
  for (const button of choices) {
    const { slot, erase } = button.dataset;
    button.addEventListener('click', () => {
      if (erase) confirmLoss(Number(erase), 'erase');
      else if (!slot) closeDialog();
      else if (mode === 'replace') confirmLoss(Number(slot), 'replace');
      else loadSlot(Number(slot));
    });
  }
}

function loadSlot(slot: number): void {
  setActiveSlot(slot);
  // Sem personagem (só duelos avulsos): o menu passa a usar esse jogo
  if (!slots[slot - 1].save?.player) return window.location.reload();
  playGameStart();
  leaveTo('/mapa.html');
}

function confirmLoss(slot: number, mode: 'erase' | 'replace'): void {
  const data = slots[slot - 1].save!;
  const back = (): void => {
    playMenuBack();
    openSlots(mode === 'erase' ? 'load' : 'replace');
  };
  const [no, yes] = showDialog(
    `<div class="title-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <h2 id="confirm-title">${mode === 'erase' ? `Apagar o Jogo ${slot}?` : 'Começar do zero?'}</h2>
      <p>${data.player ? `O jogo de ${escapeHtml(data.player.name)}` : `O Jogo ${slot}`} será apagado: ${count(data.badges.length, 'relíquia', 'relíquias')}, ${data.dp.toLocaleString('pt-BR')} DP, ${count(countUniqueOwned(data), 'carta', 'cartas')} e ${count(data.savedDecks.length, 'deck', 'decks')}. Não dá para desfazer.</p>
      <div>
        <button type="button">Manter este jogo</button>
        <button type="button" class="danger">${mode === 'erase' ? 'Apagar' : 'Apagar e começar'}</button>
      </div>
    </div>`,
    back,
  );
  no.addEventListener('click', back);
  yes.addEventListener('click', () => {
    if (mode === 'erase') {
      deleteSlot(slot);
      window.location.reload();
    } else {
      setActiveSlot(slot);
      beginNewGame();
    }
  });
}

buttons.forEach((button, i) => {
  // Só quando o mouse anda: a lista abrindo embaixo do cursor não muda a escolha
  button.addEventListener('pointermove', () => {
    if (i !== selected) select(i);
  });
  button.addEventListener('focus', () => {
    if (i !== selected) select(i);
  });
  button.addEventListener('click', () => {
    select(i, true);
    (items[i].sound ?? playMenuSelect)();
    items[i].run();
  });
});

app.querySelector('#title-start')!.addEventListener('click', () => openMenu());

window.addEventListener('keydown', (e) => {
  if (isOptionsOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (screen.classList.contains('cover')) {
    if (['tab', 'shift', 'f5', 'f11', 'f12'].includes(key)) return;
    e.preventDefault();
    if (!e.repeat) openMenu();
    return;
  }
  const back = ['arrowup', 'w', 'arrowleft', 'a'].includes(key);
  const forward = ['arrowdown', 's', 'arrowright', 'd'].includes(key);
  if (confirmLayer.childElementCount > 0) {
    const choices = [...confirmLayer.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const step = back || (key === 'tab' && e.shiftKey) ? -1 : 1;
    const at = choices.indexOf(document.activeElement as HTMLButtonElement);
    if (key === 'escape') dialogBack();
    else if (back || forward || key === 'tab') choices[(at + step + choices.length) % choices.length].focus();
    else if (key === 'e' && !e.repeat) (document.activeElement as HTMLElement).click();
    else return;
    e.preventDefault();
    return;
  }
  if (back || forward) select(selected + (forward ? 1 : -1));
  else if (key === 'e' && !e.repeat) buttons[selected].click();
  else return;
  e.preventDefault();
});

async function drawPlayer(): Promise<void> {
  const canvas = app!.querySelector<HTMLCanvasElement>('#title-player');
  if (!canvas) return;
  const sheet = await composeSheet(player?.appearance ?? DEFAULT_APPEARANCE, hasDuelDisk(save));
  drawFrame(canvas.getContext('2d')!, sheet, 'down', null, -12, -11, 64);
}

screen.classList.add('cover');
if (window.sessionStorage.getItem(SEEN_KEY)) openMenu(true);
void openCurtain(
  Promise.all([startTitleScene(app.querySelector<HTMLCanvasElement>('#title-canvas')!), drawPlayer()]).catch((err: unknown) => console.warn(err)),
);
