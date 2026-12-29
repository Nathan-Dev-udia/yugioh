/**
 * Painéis de troca de cartas, das coleções do Nico e dos desafios do café: só apresentação.
 * As regras ficam em `src/world/tradeData.ts`.
 */
import { getCardSleeveById } from '../cards/accessories.ts';
import { getCardRarity, RARITY_LABEL_PT } from '../cards/packs.ts';
import type { CardDef } from '../cards/types.ts';
import { puzzleFlag, type PuzzleDef } from '../duel/puzzles.ts';
import type { CollectionDef, CollectionStatus } from '../world/tradeData.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function openPanel(host: HTMLElement, title: string, subtitle: string, className: string): { body: HTMLElement; foot: HTMLElement } {
  const root = el('div', 'region-modal-backdrop');
  const panel = el('div', `cup-panel ${className}`);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', title);
  const head = el('header');
  head.append(el('h2', '', title), el('p', '', subtitle));
  const body = el('div', 'trade-body');
  const foot = el('footer');
  panel.append(head, body, foot);
  root.append(panel);
  host.replaceChildren(root);
  return { body, foot };
}

function button(label: string, main: boolean, onClick: () => void): HTMLButtonElement {
  const b = el('button', `btn${main ? ' btn-primary' : ''}`, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

const statsOf = (c: CardDef): string => (c.atk === undefined || c.atk === null ? '' : `ATK ${c.atk} / DEF ${c.def ?? 0}`);

export interface TradePanelOptions {
  host: HTMLElement;
  title: string;
  ask: string;
  give: CardDef[];
  get: CardDef;
  /** Quantas de cada carta o jogador tem */
  owned: (id: number) => number;
  /** Por que não dá para trocar agora */
  blocked?: string;
  /** A carta está em um deck: o que muda nele */
  warning?: string;
  onTrade: () => void;
  onClose: () => void;
}

export function showTrade({ host, title, ask, give, get, owned, blocked, warning, onTrade, onClose }: TradePanelOptions): void {
  const { body, foot } = openPanel(host, title, `“${ask}”`, 'trade-panel');
  const cardView = (c: CardDef, copies: number): HTMLElement => {
    const box = el('figure', `trade-card${owned(c.id) > 0 ? '' : ' missing'}`);
    const img = el('img');
    img.src = `/cards/${c.id}.jpg`;
    img.alt = '';
    const text = el('figcaption');
    text.append(el('strong', '', copies > 1 ? `${copies}× ${c.name}` : c.name), el('small', '', [RARITY_LABEL_PT[getCardRarity(c)], statsOf(c)].filter(Boolean).join(' • ')));
    text.append(el('small', '', owned(c.id) > 0 ? `Você tem ${owned(c.id)}` : 'Você não tem'));
    box.append(img, text);
    return box;
  };
  const side = (label: string, cards: CardDef[], className: string): HTMLElement => {
    const box = el('section', `trade-side ${className}`);
    const row = el('div', 'trade-cards');
    row.append(...[...new Set(cards)].map((c) => cardView(c, cards.filter((x) => x === c).length)));
    box.append(el('h3', '', label), row);
    return box;
  };
  if (give.length > 0) body.append(side('Você dá', give, 'give'), el('span', 'trade-arrow', '→'));
  body.append(side('Você recebe', [get], 'get'));
  if (blocked ?? warning) foot.append(el('p', blocked ? '' : 'trade-warning', blocked ?? warning));

  const actions = el('div', 'cup-actions');
  const close = button(blocked ? 'Fechar' : 'Agora não', Boolean(blocked), onClose);
  const trade = button(warning ? 'Trocar mesmo assim' : 'Trocar', true, onTrade);
  actions.append(close, ...(blocked ? [] : [trade]));
  foot.append(actions);
  // Mexer em um deck pede uma escolha consciente: Enter não confirma sozinho
  (blocked || warning ? close : trade).focus({ preventScroll: true });
}

export interface CollectionsOptions {
  host: HTMLElement;
  list: CollectionStatus[];
  cards: Record<number, CardDef>;
  onClaim: (def: CollectionDef) => void;
  onClose: () => void;
}

export function describeReward({ reward }: CollectionDef, cards: Record<number, CardDef>): string {
  return [
    `${reward.dp} DP`,
    reward.cardId ? cards[reward.cardId]?.name : '',
    reward.sleeveId ? `capa ${getCardSleeveById(reward.sleeveId).name}` : '',
  ]
    .filter(Boolean)
    .join(' + ');
}

/** Linha com nome, barra e contagem; usada aqui e no Diário. */
export function collectionRow({ def, have, goal, claimed }: CollectionStatus): HTMLElement {
  const row = el('article', `album-row${claimed ? ' claimed' : have >= goal ? ' ready' : ''}`);
  const text = el('div');
  text.append(el('strong', '', def.name), el('small', '', def.hint));
  const bar = el('span', 'album-bar');
  const fill = el('i');
  fill.style.width = `${Math.floor((have / goal) * 100)}%`;
  bar.append(fill);
  row.append(text, bar, el('span', 'album-count', claimed ? 'Completa' : `${have} de ${goal}`));
  return row;
}

export function showCollections({ host, list, cards, onClaim, onClose }: CollectionsOptions): void {
  const { body, foot } = openPanel(host, 'Coleções do Nico', '“Eu só quero ver as cartas, prometo! Elas continuam suas.”', 'album-panel');
  let first: HTMLButtonElement | null = null;
  for (const status of list) {
    const row = collectionRow(status);
    if (!status.claimed) {
      row.append(el('small', 'album-reward', `Prêmio: ${describeReward(status.def, cards)}`));
      if (status.have >= status.goal) {
        const claim = button('Mostrar ao Nico', true, () => onClaim(status.def));
        first ??= claim;
        row.append(claim);
      }
    }
    body.append(row);
  }
  const actions = el('div', 'cup-actions');
  const close = button('Fechar', false, onClose);
  actions.append(close);
  foot.append(actions);
  (first ?? close).focus({ preventScroll: true });
}

/** Mesa do café: os desafios, do mais fácil ao mais difícil. */
export function showPuzzles({ host, list, flags, cards, onPlay, onClose }: {
  host: HTMLElement;
  list: PuzzleDef[];
  flags: string[];
  cards: Record<number, CardDef>;
  onPlay: (puzzle: PuzzleDef) => void;
  onClose: () => void;
}): void {
  const { body, foot } = openPanel(host, 'Mesa de desafios', 'A mesa já está montada e é a sua vez. Você tem um turno para vencer.', 'album-panel puzzle-panel');
  let first: HTMLButtonElement | null = null;
  for (const p of list) {
    const solved = flags.includes(puzzleFlag(p));
    const row = el('article', `album-row${solved ? ' claimed' : ''}`);
    const text = el('div');
    text.append(el('strong', '', p.title), el('small', '', `${p.level} • ${p.author.name}`));
    const prize = [`${p.reward.dp} DP`, p.reward.cardId ? cards[p.reward.cardId]?.name : ''].filter(Boolean).join(' + ');
    const play = button(solved ? 'Jogar de novo' : 'Jogar', !solved, () => onPlay(p));
    if (!solved) first ??= play;
    row.append(text, el('span', 'album-count', solved ? 'Resolvido' : ''), el('small', 'album-reward', solved ? 'Prêmio recebido' : `Prêmio: ${prize}`), play);
    body.append(row);
  }
  const actions = el('div', 'cup-actions');
  const close = button('Fechar', false, onClose);
  actions.append(close);
  foot.append(actions);
  (first ?? close).focus({ preventScroll: true });
}
