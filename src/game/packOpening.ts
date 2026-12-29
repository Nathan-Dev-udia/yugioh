/**
 * Abertura de pacote em tela cheia, sobre o balcão da Lina: rasgar, virar e ler as cartas.
 * Só apresentação: as cartas já foram sorteadas e salvas por quem chama.
 */
import '../styles/packOpening.css';
import type { CardSleeveDef } from '../cards/accessories.ts';
import { translateAttribute, translateCardType, translateRace } from '../cards/labelsPt.ts';
import { RARITY_LABEL_PT, type BoosterPackDef, type CardRarity } from '../cards/packs.ts';
import type { CardDef } from '../cards/types.ts';
import { playCardFlip, playClick, playPackTear, playRarityCharge, playRarityReveal } from '../duel/sound.ts';

export interface OpenedCard {
  card: CardDef;
  rarity: CardRarity;
  isNew: boolean;
  /** Cópias na coleção, já contando este pacote */
  owned: number;
}

export interface PackOpeningInfo {
  pack: BoosterPackDef;
  coverImage: string;
  cards: OpenedCard[];
  sleeve: CardSleeveDef;
  canOpenAnother: boolean;
  onAnother: () => void;
  onClose: () => void;
}

/** Suspense antes de virar, em ms */
const CHARGE_MS: Record<CardRarity, number> = { comum: 0, rara: 0, super: 550, ultra: 1200 };
const FLIP_MS = 420;
const BURST: Record<CardRarity, { count: number; colors: string[] }> = {
  comum: { count: 0, colors: [] },
  rara: { count: 14, colors: ['#8fd0ff', '#ffffff'] },
  super: { count: 44, colors: ['#e0b3ff', '#b06cf0', '#ffffff'] },
  ultra: { count: 110, colors: ['#ffd166', '#fff6e2', '#e9a93c', '#ffffff'] },
};

let dismiss: (() => void) | null = null;

export function closePackOpening(): void {
  dismiss?.();
  dismiss = null;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', className, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function cardImage(card: CardDef): HTMLImageElement {
  const img = el('img', '');
  img.src = card.images.small ?? '';
  img.alt = card.name;
  img.draggable = false;
  return img;
}

/** Quadradinhos que saltam da carta; o laço só roda enquanto houver algum vivo. */
function createSparks(canvas: HTMLCanvasElement): { burst(from: Element, rarity: CardRarity): void; stop(): void } {
  const ctx = canvas.getContext('2d')!;
  let sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; size: number; color: string }> = [];
  let raf = 0;
  let last = 0;

  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparks = sparks.filter((s) => (s.life -= dt) > 0);
    for (const s of sparks) {
      s.vy += 620 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      // Pisca no fim, em vez de sumir aos poucos
      if (s.life < 0.35 && Math.floor(s.life * 20) % 2 === 0) continue;
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x / 3) * 3, Math.round(s.y / 3) * 3, s.size, s.size);
    }
    raf = sparks.length > 0 ? window.requestAnimationFrame(loop) : 0;
  };

  return {
    burst(from, rarity) {
      const { count, colors } = BURST[rarity];
      if (count === 0) return;
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const box = from.getBoundingClientRect();
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 120 + Math.random() * (rarity === 'ultra' ? 620 : 380);
        sparks.push({
          x: box.left + box.width * (0.15 + Math.random() * 0.7),
          y: box.top + box.height * (0.15 + Math.random() * 0.7),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 190,
          life: 0.6 + Math.random() * 0.9,
          size: Math.random() < 0.35 ? 9 : 6,
          color: colors[i % colors.length],
        });
      }
      if (!raf) {
        last = performance.now();
        raf = window.requestAnimationFrame(loop);
      }
    },
    stop: () => window.cancelAnimationFrame(raf),
  };
}

function buildPack(info: PackOpeningInfo): HTMLButtonElement {
  const pack = button('po-pack', '', () => undefined);
  pack.setAttribute('aria-label', `Rasgar o pacote ${info.pack.name}`);
  // A mesma embalagem duas vezes, cada uma recortada de um lado do rasgo
  for (const part of ['po-pack-body', 'po-pack-strip']) {
    const wrap = el('span', part);
    const art = el('span', 'po-pack-art');
    art.style.backgroundImage = `url("${info.coverImage}")`;
    wrap.append(el('span', 'po-crimp'), art, el('span', 'po-pack-name', info.pack.name), el('span', 'po-pack-count', `${info.pack.cardsPerPack} cartas`), el('span', 'po-crimp'));
    pack.append(wrap);
  }
  pack.append(el('span', 'po-tear'));
  return pack;
}

export function showPackOpening(info: PackOpeningInfo): void {
  closePackOpening();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealed = info.cards.map(() => false);
  const flipping = info.cards.map(() => false);
  let torn = false;
  let gone = false;
  let detailIndex: number | null = null;

  const root = el('section', 'pack-open');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `Abrindo o pacote ${info.pack.name}`);
  root.style.setProperty('--pack', info.pack.accentColor);

  const table = el('div', 'po-table');
  const stage = el('div', 'po-stage');
  const pack = buildPack(info);
  const row = el('div', 'po-cards');
  const canvas = el('canvas', 'po-sparks');
  canvas.setAttribute('aria-hidden', 'true');
  const sparks = createSparks(canvas);

  // ---------- Lina e botões ----------
  const foot = el('footer', 'po-foot');
  const talk = el('div', 'po-talk');
  const lina = el('img', '');
  lina.src = '/assets/retratos/lina.png';
  lina.alt = '';
  const words = el('div', '');
  const speech = el('p', '', 'Segure o pacote e arraste para o lado para rasgar. Se preferir, é só clicar!');
  speech.setAttribute('aria-live', 'polite');
  words.append(el('h2', '', 'Lina'), speech);
  talk.append(lina, words);

  const actions = el('div', 'po-actions');
  const mainBtn = button('po-btn', 'Rasgar pacote', () => {
    playClick();
    if (!torn) void tear();
    else if (revealed.every(Boolean)) info.onAnother();
    else void revealAll();
  });
  const backBtn = button('po-btn ghost', 'Voltar à loja', () => {
    playClick();
    info.onClose();
  });
  actions.append(mainBtn, backBtn);
  foot.append(talk, actions);

  // ---------- Cartas ----------
  const slots = info.cards.map((entry, index) => {
    const slot = button(`po-card ${entry.rarity}`, '', () => {
      if (revealed[index]) openDetail(index);
      else void reveal(index);
    });
    slot.style.setProperty('--i', String(index));
    slot.setAttribute('aria-label', `Virar a carta ${index + 1}`);
    const flip = el('span', 'po-flip');
    const back = el('span', `po-back ${info.sleeve.usesDefaultBack ? 'classic' : ''}`);
    if (!info.sleeve.usesDefaultBack) {
      back.style.background = info.sleeve.previewGradient;
      back.style.borderColor = info.sleeve.accentColor;
      back.style.color = info.sleeve.accentColor;
      back.textContent = info.sleeve.badgeIcon;
    }
    const front = el('span', 'po-front');
    front.append(cardImage(entry.card));
    if (entry.isNew) front.append(el('span', 'po-new', 'Nova!'));
    flip.append(back, front);
    const caption = el('span', 'po-caption');
    caption.append(el('strong', '', entry.card.name), el('span', '', RARITY_LABEL_PT[entry.rarity]));
    slot.append(el('span', 'po-rays'), flip, caption);
    row.append(slot);
    return slot;
  });

  async function tear(): Promise<void> {
    if (torn) return;
    torn = true;
    playPackTear();
    pack.classList.add('torn');
    pack.disabled = true;
    mainBtn.disabled = true;
    await wait(calm ? 0 : 750);
    if (gone) return;
    pack.remove();
    row.classList.add('dealt');
    if (!calm) info.cards.forEach((_, i) => window.setTimeout(() => !gone && playCardFlip(), i * 90));
    mainBtn.disabled = false;
    mainBtn.textContent = 'Virar todas';
    speech.textContent = 'Agora vire as cartas, uma de cada vez. A última é sempre Rara ou melhor!';
    slots[0].focus({ preventScroll: true });
  }

  async function reveal(index: number): Promise<void> {
    if (!torn || revealed[index] || flipping[index]) return;
    flipping[index] = true;
    const entry = info.cards[index];
    const slot = slots[index];
    const charge = calm ? 0 : CHARGE_MS[entry.rarity];
    if (charge > 0) {
      slot.classList.add('charging');
      root.classList.add('suspense');
      playRarityCharge(charge / 1000);
      await wait(charge);
      if (gone) return;
      slot.classList.remove('charging');
    }
    playCardFlip();
    slot.classList.add('open');
    await wait(calm ? 0 : FLIP_MS / 2);
    if (gone) return;
    revealed[index] = true;
    playRarityReveal(entry.rarity);
    if (!calm) {
      sparks.burst(slot, entry.rarity);
      if (entry.rarity === 'ultra') {
        root.classList.remove('quake');
        void root.offsetWidth;
        root.classList.add('quake');
      }
    }
    if (!slots.some((s) => s.classList.contains('charging'))) root.classList.remove('suspense');
    slot.setAttribute('aria-label', `${entry.card.name}, ${RARITY_LABEL_PT[entry.rarity]}. Ler a carta`);
    speech.textContent = lineFor(entry);
    if (revealed.every(Boolean)) finish();
  }

  function lineFor(entry: OpenedCard): string {
    const { name } = entry.card;
    if (entry.rarity === 'ultra') return `Não acredito! "${name}" é Ultra Rara!`;
    if (entry.rarity === 'super') return `Olha só! "${name}" é Super Rara!`;
    if (entry.isNew) return `"${name}" é nova na sua coleção!`;
    return `"${name}". Agora você tem ${entry.owned}.`;
  }

  function finish(): void {
    mainBtn.textContent = info.canOpenAnother ? `Abrir outro (${info.pack.priceDp} DP)` : 'DP insuficiente';
    mainBtn.disabled = !info.canOpenAnother;
    const fresh = info.cards.filter((c) => c.isNew).length;
    const best = info.cards.find((c) => c.rarity === 'ultra') ?? info.cards.find((c) => c.rarity === 'super');
    const news = fresh === 0 ? 'Nenhuma carta nova desta vez.' : fresh === 1 ? 'Veio 1 carta nova.' : `Vieram ${fresh} cartas novas.`;
    speech.textContent = `${best ? `Que sorte com "${best.card.name}"! ` : ''}${news} Clique em uma carta para ler.`;
  }

  async function revealAll(): Promise<void> {
    mainBtn.disabled = true;
    for (let i = 0; i < slots.length; i++) {
      if (revealed[i] || flipping[i]) continue;
      await reveal(i);
      if (gone) return;
      await wait(calm ? 0 : 260);
      if (gone) return;
    }
    // O botão ficou desativado durante a sequência e perdeu o foco do teclado
    if (document.activeElement === document.body) (mainBtn.disabled ? backBtn : mainBtn).focus({ preventScroll: true });
  }

  // ---------- Leitura da carta ----------
  const detail = el('div', 'po-detail');
  detail.hidden = true;
  detail.addEventListener('click', (event) => {
    if (event.target === detail) closeDetail();
  });

  function openDetail(index: number): void {
    playClick();
    detailIndex = index;
    const { card, rarity, owned } = info.cards[index];
    const isMonster = card.frameType !== 'spell' && card.frameType !== 'trap';
    const sheet = el('article', 'po-sheet');
    const text = el('div', 'po-sheet-text');
    const facts = el('dl', '');
    const fact = (label: string, value: string | undefined): void => {
      if (value === undefined) return;
      const line = el('div', '');
      line.append(el('dt', '', label), el('dd', '', value));
      facts.append(line);
    };
    fact('Raridade', RARITY_LABEL_PT[rarity]);
    if (isMonster) {
      fact('Nível', card.level === undefined ? undefined : `${card.level} ★`);
      fact('Atributo', card.attribute && translateAttribute(card.attribute));
      fact('ATK', card.atk?.toString());
      fact('DEF', card.def?.toString());
    }
    fact('Você tem', String(owned));
    const kind = translateCardType(card.type, card.frameType, card.race);
    text.append(
      el('h2', '', card.name),
      el('p', 'po-kind', isMonster ? `${kind} / ${translateRace(card.race)}` : kind),
      facts,
      el('p', 'po-desc', card.desc),
    );
    const nav = el('div', 'po-sheet-nav');
    const closeBtn = button('po-btn', 'Fechar', closeDetail);
    if (revealed.filter(Boolean).length > 1) {
      nav.append(button('po-btn ghost', 'Anterior', () => stepDetail(-1)), button('po-btn ghost', 'Próxima', () => stepDetail(1)));
    }
    nav.append(closeBtn);
    text.append(nav);
    sheet.append(cardImage(card), text);
    detail.replaceChildren(sheet);
    detail.hidden = false;
    stage.inert = true;
    foot.inert = true;
    closeBtn.focus({ preventScroll: true });
  }

  function stepDetail(direction: 1 | -1): void {
    if (detailIndex === null) return;
    const total = info.cards.length;
    let next = detailIndex;
    do next = (next + direction + total) % total;
    while (!revealed[next]);
    openDetail(next);
  }

  function closeDetail(): void {
    if (detailIndex === null) return;
    const slot = slots[detailIndex];
    detailIndex = null;
    detail.hidden = true;
    stage.inert = false;
    foot.inert = false;
    slot.focus({ preventScroll: true });
  }

  // ---------- Rasgo com o ponteiro ----------
  let dragFrom: number | null = null;
  let dragged = false;
  let progress = 0;
  const setProgress = (value: number): void => {
    progress = Math.max(0, Math.min(1, value));
    pack.style.setProperty('--tear', String(progress));
  };
  pack.addEventListener('pointerdown', (event) => {
    dragFrom = event.clientX;
    dragged = false;
    pack.setPointerCapture(event.pointerId);
  });
  pack.addEventListener('pointermove', (event) => {
    if (dragFrom === null || torn) return;
    const distance = Math.abs(event.clientX - dragFrom);
    if (distance > 6) dragged = true;
    setProgress(distance / (pack.clientWidth * 0.85));
    if (progress === 1) void tear();
  });
  const release = (): void => {
    dragFrom = null;
    if (torn) return;
    if (progress > 0.5) void tear();
    else setProgress(0);
  };
  pack.addEventListener('pointerup', release);
  pack.addEventListener('pointercancel', release);
  pack.addEventListener('click', () => {
    // Um arrasto curto demais também termina em clique, mas foi desistência
    if (!dragged) void tear();
    dragged = false;
  });

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      if (detailIndex !== null) closeDetail();
      else info.onClose();
    } else if (detailIndex !== null && event.key === 'ArrowRight') stepDetail(1);
    else if (detailIndex !== null && event.key === 'ArrowLeft') stepDetail(-1);
  };
  window.addEventListener('keydown', onKey);

  stage.append(pack, row);
  root.append(table, stage, canvas, foot, detail);
  document.body.append(root);
  const app = document.querySelector<HTMLElement>('#app');
  if (app) app.inert = true;
  pack.focus({ preventScroll: true });

  dismiss = () => {
    gone = true;
    sparks.stop();
    window.removeEventListener('keydown', onKey);
    root.remove();
    if (app) app.inert = false;
  };
}
