/**
 * Abertura do jogo: conversa com a Lina, nome e criador de personagem.
 * `?editar=1` abre direto o criador, para mudar o visual depois.
 */
import './styles/base.css';
import './styles/inicio.css';
import {
  ACCESSORIES,
  BODIES,
  CLOTH_COLORS,
  DEFAULT_APPEARANCE,
  HAIR_COLORS,
  HAIRS,
  JACKETS,
  LEGS,
  MAX_NAME_LENGTH,
  normalizeName,
  randomAppearance,
  SHOES,
  SKINS,
  switchBody,
  TOPS,
  type Appearance,
  type BodyId,
  type ColorOption,
} from './character/appearance.ts';
import { composeSheet, drawFrame, FRAME } from './character/characterSprite.ts';
import { isSoundMuted, playClick, playPhase, toggleSoundMuted } from './duel/sound.ts';
import { leaveTo, openCurtain, preloadImage } from './game/curtain.ts';
import { MusicPlayer } from './game/music.ts';
import { canChooseStarter, chooseStarterDeck, loadProgress, savePlayerProfile, setMapReturn } from './game/progress.ts';
import { INTRO_STEPS as ALL_STEPS, STARTER_DECKS } from './world/introData.ts';
import { getKuribohSprite, type Facing } from './world/pixelSprites.ts';

const root = document.querySelector<HTMLDivElement>('#intro-root');
if (!root) throw new Error('Elemento #intro-root não encontrado em inicio.html');

type OptionField = 'body' | 'hair' | 'top' | 'jacket' | 'legs' | 'shoes' | 'accessory';
type ColorField = 'skin' | 'hairColor' | 'topColor' | 'jacketColor' | 'legsColor' | 'shoesColor' | 'accessoryColor';

interface Section {
  label: string;
  options?: { field: OptionField; items: { id: string; label: string }[] };
  colors?: { field: ColorField; items: ColorOption[]; label: string };
}

/** `zoom`: recorte do boneco mostrado nas miniaturas (x, y, lado dentro do quadro 64×64) */
const TABS: { id: string; label: string; zoom: [number, number, number]; sections: Section[] }[] = [
  {
    id: 'corpo',
    label: 'Corpo',
    zoom: [8, 10, 54],
    sections: [
      { label: 'Você é', options: { field: 'body', items: BODIES } },
      { label: 'Pele', colors: { field: 'skin', items: SKINS, label: 'Tom de pele' } },
    ],
  },
  {
    id: 'cabelo',
    label: 'Cabelo',
    zoom: [14, 8, 36],
    sections: [
      { label: 'Cor', colors: { field: 'hairColor', items: HAIR_COLORS, label: 'Cor do cabelo' } },
      { label: 'Corte', options: { field: 'hair', items: HAIRS } },
    ],
  },
  {
    id: 'roupa',
    label: 'Roupa',
    zoom: [14, 26, 36],
    sections: [
      { label: 'Camisa', options: { field: 'top', items: TOPS }, colors: { field: 'topColor', items: CLOTH_COLORS, label: 'Cor da camisa' } },
      { label: 'Jaqueta', options: { field: 'jacket', items: JACKETS }, colors: { field: 'jacketColor', items: CLOTH_COLORS, label: 'Cor da jaqueta' } },
    ],
  },
  {
    id: 'pernas',
    label: 'Pernas',
    zoom: [14, 28, 36],
    sections: [
      { label: 'Parte de baixo', options: { field: 'legs', items: LEGS }, colors: { field: 'legsColor', items: CLOTH_COLORS, label: 'Cor da parte de baixo' } },
      { label: 'Calçado', options: { field: 'shoes', items: SHOES }, colors: { field: 'shoesColor', items: CLOTH_COLORS, label: 'Cor do calçado' } },
    ],
  },
  {
    id: 'extras',
    label: 'Extras',
    zoom: [14, 8, 36],
    sections: [
      { label: 'Acessório', options: { field: 'accessory', items: ACCESSORIES }, colors: { field: 'accessoryColor', items: CLOTH_COLORS, label: 'Cor do acessório' } },
    ],
  },
];

/** Largura do espelho: o quadro 64×64 sem as sobras laterais */
const MIRROR_WIDTH = 48;
const FACINGS: Facing[] = ['down', 'left', 'up', 'right'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const initialSave = loadProgress();
const savedProfile = initialSave.player;
/** Quem já tinha progresso antes da abertura existir fica com as cartas que tem */
const pickDeck = canChooseStarter(initialSave);
const deckStep = ALL_STEPS.findIndex((s) => s.kind === 'deck');
const INTRO_STEPS = pickDeck ? ALL_STEPS : ALL_STEPS.filter((_, i) => i < deckStep - 1 || i > deckStep + 1);
const editMode = savedProfile !== null && new URLSearchParams(window.location.search).get('editar') === '1';

let playerName = savedProfile?.name ?? '';
let appearance: Appearance = { ...(savedProfile?.appearance ?? DEFAULT_APPEARANCE) };
let stepIndex = 0;
let activeTab = 'corpo';
let starterDeckId = STARTER_DECKS[0].deckId;
let facingIndex = 0;
let sheet: HTMLCanvasElement | null = null;
let sheetRequest = 0;
let typingTimer = 0;
let finishTyping: (() => void) | null = null;
let leaving = false;

root.innerHTML = `
  <div class="intro-sky" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
  <main class="intro-stage" id="intro-stage"></main>
  <button type="button" class="px-btn intro-sound" id="intro-sound" title="Ativar/Desativar sons" aria-label="Ativar ou desativar sons"></button>
`;
const stage = root.querySelector<HTMLElement>('#intro-stage')!;
const music = new MusicPlayer();
music.play('abertura');

const soundButton = root.querySelector<HTMLButtonElement>('#intro-sound')!;
const drawSoundButton = (): void => {
  soundButton.textContent = isSoundMuted() ? '🔇' : '🔊';
};
drawSoundButton();
soundButton.addEventListener('click', () => {
  toggleSoundMuted();
  drawSoundButton();
  // Sem o foco, Enter volta a avançar a conversa
  soundButton.blur();
});

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function kuribohUrl(): string {
  return getKuribohSprite(0).toDataURL();
}

function goTo(index: number): void {
  stepIndex = index;
  window.clearInterval(typingTimer);
  finishTyping = null;
  const step = INTRO_STEPS[index];
  if (!step) {
    enterWorld();
    return;
  }
  if (step.kind === 'fala') renderSpeech(step.speaker, step.portrait, step.text.replaceAll('{nome}', playerName));
  else if (step.kind === 'nome') renderName();
  else if (step.kind === 'deck') renderDeckChoice();
  else renderCreator();
}

function renderSpeech(speaker: string, portrait: 'lina' | 'kuriboh', text: string): void {
  const nameStep = INTRO_STEPS.findIndex((s) => s.kind === 'nome');
  stage.className = 'intro-stage talk';
  stage.innerHTML = `
    <div class="talk-portrait ${portrait}">
      <img src="${portrait === 'lina' ? '/assets/retratos/lina.png' : kuribohUrl()}" alt="" />
    </div>
    <section class="talk-box" id="talk-box">
      <h1>${escapeHtml(speaker)}</h1>
      <p class="talk-ghost">${escapeHtml(text)}</p>
      <p class="talk-text" id="talk-text" aria-hidden="true"></p>
      <button type="button" class="talk-next" id="talk-next" aria-label="Continuar">▼</button>
    </section>
    ${stepIndex < nameStep ? '<button type="button" class="px-btn ghost talk-skip" id="talk-skip">Pular conversa</button>' : ''}
  `;
  const target = stage.querySelector<HTMLElement>('#talk-text')!;
  const box = stage.querySelector<HTMLElement>('#talk-box')!;
  const letters = Array.from(text);
  let shown = reducedMotion ? letters.length : 0;
  const update = (): void => {
    target.textContent = letters.slice(0, shown).join('');
    if (shown >= letters.length) {
      window.clearInterval(typingTimer);
      finishTyping = null;
      box.classList.add('done');
    }
  };
  finishTyping = () => {
    shown = letters.length;
    update();
  };
  if (shown < letters.length) {
    typingTimer = window.setInterval(() => {
      shown += 1;
      update();
    }, 24);
  }
  update();
  box.addEventListener('click', advanceSpeech);
  stage.querySelector('#talk-skip')?.addEventListener('click', () => {
    playClick();
    goTo(nameStep);
  });
  stage.querySelector<HTMLButtonElement>('#talk-next')!.focus({ preventScroll: true });
}

function advanceSpeech(): void {
  if (leaving || INTRO_STEPS[stepIndex]?.kind !== 'fala') return;
  if (finishTyping) {
    finishTyping();
    return;
  }
  playClick();
  goTo(stepIndex + 1);
}

function renderName(): void {
  stage.className = 'intro-stage name';
  stage.innerHTML = `
    <form class="px-panel name-form" id="name-form">
      <label for="name-input">Qual é o seu nome?</label>
      <input id="name-input" maxlength="${MAX_NAME_LENGTH}" autocomplete="off" spellcheck="false" value="${escapeHtml(playerName)}" />
      <button type="submit" class="px-btn">Esse é o meu nome</button>
    </form>
  `;
  const input = stage.querySelector<HTMLInputElement>('#name-input')!;
  const button = stage.querySelector<HTMLButtonElement>('button')!;
  const sync = (): void => {
    button.disabled = normalizeName(input.value) === '';
  };
  input.addEventListener('input', sync);
  sync();
  input.focus();
  stage.querySelector('#name-form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = normalizeName(input.value);
    if (!name) return;
    playerName = name;
    playClick();
    goTo(stepIndex + 1);
  });
}

function renderDeckChoice(): void {
  stage.className = 'intro-stage decks';
  stage.innerHTML = `
    <h1 class="decks-title">Escolha seu primeiro deck</h1>
    <div class="deck-options" role="radiogroup" aria-label="Deck inicial">
      ${STARTER_DECKS.map(
        (d) => `
        <button type="button" class="deck-option" role="radio" data-deck="${d.deckId}">
          <img src="/cards/${d.ace}.jpg" alt="${escapeHtml(d.aceName)}" />
          <strong>${escapeHtml(d.title)}</strong>
          <span>${escapeHtml(d.style)}</span>
        </button>`,
      ).join('')}
    </div>
    <button type="button" class="px-btn" id="btn-deck">Quero este deck</button>
  `;
  const options = [...stage.querySelectorAll<HTMLButtonElement>('.deck-option')];
  const select = (deckId: string): void => {
    starterDeckId = deckId;
    for (const el of options) {
      const on = el.dataset.deck === deckId;
      el.classList.toggle('on', on);
      el.setAttribute('aria-checked', String(on));
      el.tabIndex = on ? 0 : -1;
      if (on) el.focus({ preventScroll: true });
    }
  };
  options.forEach((el, i) => {
    // Sem as cartas sincronizadas, fica o verso no lugar da arte
    const img = el.querySelector('img')!;
    img.addEventListener('error', () => {
      img.src = '/assets/card-back.jpg';
    }, { once: true });
    el.addEventListener('click', () => {
      playClick();
      select(el.dataset.deck!);
    });
    el.addEventListener('keydown', (e) => {
      const step = ['ArrowRight', 'ArrowDown', 'd'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp', 'a'].includes(e.key) ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      playClick();
      select(options[(i + step + options.length) % options.length].dataset.deck!);
    });
  });
  stage.querySelector('#btn-deck')!.addEventListener('click', confirmDeck);
  select(starterDeckId);
}

function confirmDeck(): void {
  playPhase();
  goTo(stepIndex + 1);
}

function renderCreator(): void {
  stage.className = 'intro-stage creator';
  stage.innerHTML = `
    <section class="px-panel mirror" aria-label="Seu personagem">
      ${
        editMode
          ? `<input class="mirror-name-input" id="mirror-name" aria-label="Nome" maxlength="${MAX_NAME_LENGTH}" autocomplete="off" spellcheck="false" value="${escapeHtml(playerName)}" />`
          : `<h1 class="mirror-name">${escapeHtml(playerName)}</h1>`
      }
      <canvas id="mirror-canvas" width="${MIRROR_WIDTH}" height="${FRAME}"></canvas>
      <div class="mirror-actions">
        <button type="button" class="px-btn ghost" id="turn-left" aria-label="Girar para a esquerda">◀</button>
        <button type="button" class="px-btn ghost" id="btn-random">Sortear</button>
        <button type="button" class="px-btn ghost" id="turn-right" aria-label="Girar para a direita">▶</button>
      </div>
    </section>
    <section class="px-panel wardrobe">
      <nav class="wardrobe-tabs" id="wardrobe-tabs"></nav>
      <div class="wardrobe-body" id="wardrobe-body"></div>
      <p class="wardrobe-error" id="wardrobe-error" role="alert"></p>
      <footer class="wardrobe-footer">
        ${editMode ? '<a class="px-btn ghost" href="/mapa.html">Cancelar</a>' : ''}
        <button type="button" class="px-btn" id="btn-done">${editMode ? 'Salvar visual' : 'Esse é o meu visual'}</button>
      </footer>
    </section>
  `;
  stage.querySelector('#turn-left')!.addEventListener('click', () => turn(1));
  stage.querySelector('#turn-right')!.addEventListener('click', () => turn(-1));
  stage.querySelector('#btn-random')!.addEventListener('click', () => {
    playClick();
    appearance = randomAppearance(appearance.body);
    renderWardrobe();
  });
  const done = stage.querySelector<HTMLButtonElement>('#btn-done')!;
  const nameInput = stage.querySelector<HTMLInputElement>('#mirror-name');
  const syncDone = (): void => {
    done.disabled = Boolean(nameInput) && normalizeName(nameInput!.value) === '';
  };
  nameInput?.addEventListener('input', syncDone);
  syncDone();
  done.addEventListener('click', () => {
    playClick();
    if (nameInput) playerName = normalizeName(nameInput.value);
    if (editMode) enterWorld();
    else goTo(stepIndex + 1);
  });
  renderWardrobe();
}

function withChoice(el: HTMLElement): Appearance {
  const { field, value } = el.dataset;
  if (field === 'body') return switchBody(appearance, value as BodyId);
  return { ...appearance, [field!]: value! };
}

/** Na miniatura de camisa a jaqueta sai da frente, senão todas parecem iguais. */
function thumbLook(el: HTMLElement): Appearance {
  const look = withChoice(el);
  return el.dataset.field === 'top' ? { ...look, jacket: 'nenhum' } : look;
}

function turn(delta: number): void {
  playClick();
  facingIndex = (facingIndex + delta + FACINGS.length) % FACINGS.length;
}

function renderWardrobe(): void {
  const tab = TABS.find((t) => t.id === activeTab)!;
  const tabs = stage.querySelector<HTMLElement>('#wardrobe-tabs')!;
  const body = stage.querySelector<HTMLElement>('#wardrobe-body')!;
  const scroll = body.scrollTop;
  const focusKey = (document.activeElement as HTMLElement | null)?.dataset.key;

  tabs.innerHTML = TABS.map(
    (t) =>
      `<button type="button" class="${t.id === activeTab ? 'on' : ''}" aria-pressed="${t.id === activeTab}" data-key="tab-${t.id}" data-tab="${t.id}">${t.label}</button>`,
  ).join('');

  body.innerHTML = tab.sections
    .map((section) => {
      const { options, colors } = section;
      const pieceMissing = options && appearance[options.field] === 'nenhum';
      const fixedColor = options?.field === 'accessory' && ACCESSORIES.find((a) => a.id === appearance.accessory)?.fixedColor;
      const swatches =
        colors && !pieceMissing && !fixedColor
          ? `<div class="swatches" role="group" aria-label="${colors.label}">${colors.items
              .map(
                (c) =>
                  `<button type="button" class="${appearance[colors.field] === c.id ? 'on' : ''}" style="--c:${c.hex}" title="${c.label}" aria-label="${c.label}" aria-pressed="${appearance[colors.field] === c.id}" data-key="${colors.field}-${c.id}" data-field="${colors.field}" data-value="${c.id}"></button>`,
              )
              .join('')}</div>`
          : '';
      const thumbs = options
        ? `<div class="thumbs${tab.zoom[2] > 36 ? ' wide' : ''}" role="group" aria-label="${section.label}">${options.items
            .map(
              (o) =>
                `<button type="button" class="${appearance[options.field] === o.id ? 'on' : ''}" aria-pressed="${appearance[options.field] === o.id}" data-key="${options.field}-${o.id}" data-field="${options.field}" data-value="${o.id}"><canvas width="${tab.zoom[2]}" height="${tab.zoom[2]}" style="width:${tab.zoom[2] * 2}px"></canvas><span>${o.label}</span></button>`,
            )
            .join('')}</div>`
        : '';
      return `<div class="wardrobe-section"><h2>${section.label}</h2>${options ? thumbs + swatches : swatches}</div>`;
    })
    .join('');
  body.scrollTop = scroll;
  if (focusKey) stage.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });

  tabs.querySelectorAll<HTMLElement>('[data-tab]').forEach((el) =>
    el.addEventListener('click', () => {
      playClick();
      activeTab = el.dataset.tab!;
      body.scrollTop = 0;
      renderWardrobe();
    }),
  );
  body.querySelectorAll<HTMLElement>('[data-field]').forEach((el) =>
    el.addEventListener('click', () => {
      playClick();
      appearance = withChoice(el);
      renderWardrobe();
    }),
  );
  void refreshSprites(tab.zoom);
}

async function refreshSprites([zx, zy, side]: [number, number, number]): Promise<void> {
  const request = ++sheetRequest;
  const thumbs = Array.from(stage.querySelectorAll<HTMLElement>('.thumbs [data-field]'));
  const error = stage.querySelector<HTMLElement>('#wardrobe-error');
  try {
    const [main, ...others] = await Promise.all([
      composeSheet(appearance),
      ...thumbs.map((el) => composeSheet(thumbLook(el))),
    ]);
    if (request !== sheetRequest) return;
    sheet = main;
    others.forEach((thumbSheet, i) => {
      const ctx = thumbs[i].querySelector('canvas')!.getContext('2d')!;
      ctx.clearRect(0, 0, side, side);
      drawFrame(ctx, thumbSheet, 'down', null, -zx, -zy, FRAME);
    });
    if (error) error.textContent = '';
  } catch (err) {
    if (request === sheetRequest && error) error.textContent = (err as Error).message;
  }
}

function drawMirror(now: number): void {
  const canvas = stage.querySelector<HTMLCanvasElement>('#mirror-canvas');
  if (canvas && sheet) {
    const ctx = canvas.getContext('2d')!;
    const x = (MIRROR_WIDTH - FRAME) / 2;
    ctx.clearRect(0, 0, MIRROR_WIDTH, FRAME);
    ctx.fillStyle = 'rgba(8, 12, 32, 0.35)';
    ctx.fillRect(x + 20, 60, 24, 3);
    ctx.fillRect(x + 23, 59, 18, 1);
    drawFrame(ctx, sheet, FACINGS[facingIndex], reducedMotion ? null : Math.floor(now / 110) % 8, x, 0, FRAME);
  }
  window.requestAnimationFrame(drawMirror);
}

function enterWorld(): void {
  if (leaving) return;
  leaving = true;
  // Só grava no fim: sair no meio da abertura não muda nada
  if (pickDeck) chooseStarterDeck(starterDeckId);
  const save = savePlayerProfile({ name: playerName, appearance });
  // A primeira manhã começa no quarto, ao lado da cama
  if (savedProfile === null && save.currentNodeId === 'porto-inicial') {
    setMapReturn(save, { zone: 'casa-jogador', x: 3, y: 4, facing: 'down' });
  }
  playPhase();
  leaveTo('/mapa.html');
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const isInteract = e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey;
  const kind = INTRO_STEPS[stepIndex]?.kind;
  // Na escolha do deck, E ou Enter fica com o que está marcado
  if (kind === 'deck' && (isInteract || (e.key === 'Enter' && e.target instanceof HTMLButtonElement && e.target.role === 'radio'))) {
    e.preventDefault();
    confirmDeck();
    return;
  }
  // Enter/Espaço em um botão já disparam o clique dele
  const isConfirm = (e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement);
  if ((isInteract || isConfirm) && kind === 'fala') {
    e.preventDefault();
    advanceSpeech();
  }
});

window.requestAnimationFrame(drawMirror);
// A conversa só começa a ser digitada quando a cortina abre
if (editMode) goTo(INTRO_STEPS.findIndex((s) => s.kind === 'criador'));
void openCurtain(editMode ? composeSheet(appearance) : preloadImage('/assets/retratos/lina.png')).then(() => {
  if (!editMode) goTo(0);
});
