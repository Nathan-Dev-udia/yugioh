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
import { countUniqueOwned, hasDuelDisk, loadProgress, startNewGame } from './game/progress.ts';
import { startTitleScene } from './game/titleScene.ts';
import { getNodeById } from './world/worldData.ts';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}
document.body.classList.add('menu-body');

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

const newGame: MenuItem = {
  label: 'Novo jogo',
  hint: 'Crie seu personagem, escolha um deck e comece na Vila Porto.',
  run: () => (player || save.wins + save.losses + save.draws > 0 ? confirmNewGame() : beginNewGame()),
};
const items: MenuItem[] = [
  ...(player
    ? [{ label: 'Continuar', hint: `Volte à aventura de ${player.name}.`, run: () => leaveTo('/mapa.html'), sound: playGameStart }]
    : [newGame]),
  { label: 'Duelo livre', hint: 'Uma partida avulsa contra o deck que você escolher.', run: () => leaveTo('/duelo.html') },
  { label: 'Meus decks', hint: 'Monte e organize seus decks com as cartas que você tem.', run: () => leaveTo('/deck.html') },
  { label: 'Aprender a jogar', hint: 'Três treinos curtos: tabuleiro, cartas e combate.', run: () => leaveTo('/duelo.html?tutorial=select') },
  ...(player ? [newGame] : []),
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

function confirmNewGame(): void {
  confirmLayer.innerHTML = `
    <div class="title-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <h2 id="confirm-title">Começar do zero?</h2>
      <p>${player ? `O jogo de ${escapeHtml(player.name)}` : 'Seu progresso atual'} será apagado: ${save.badges.length} relíquias, ${save.dp.toLocaleString('pt-BR')} DP, ${countUniqueOwned(save)} cartas e ${save.savedDecks.length === 1 ? '1 deck' : `${save.savedDecks.length} decks`}. Não dá para desfazer.</p>
      <div>
        <button type="button" id="confirm-no">Manter meu jogo</button>
        <button type="button" class="danger" id="confirm-yes">Apagar e começar</button>
      </div>
    </div>
  `;
  const choices = [...confirmLayer.querySelectorAll('button')];
  choices.forEach((b) => {
    b.addEventListener('pointerenter', () => b.focus());
    b.addEventListener('focus', playMenuMove);
  });
  choices[0].addEventListener('click', closeConfirm);
  choices[1].addEventListener('click', beginNewGame);
  choices[0].focus();
}

function closeConfirm(): void {
  playMenuBack();
  confirmLayer.innerHTML = '';
  select(selected, true);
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
    const choices = [...confirmLayer.querySelectorAll('button')];
    if (key === 'escape') closeConfirm();
    else if (back || forward || key === 'tab') choices[choices[0] === document.activeElement ? 1 : 0].focus();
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
