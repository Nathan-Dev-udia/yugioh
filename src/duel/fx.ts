/**
 * Camada de animações visuais em tela para eventos de duelo (compra, invocação,
 * ida ao Cemitério, banimento, ataque, variação de LP e troca de turno/fase).
 * Uso exclusivo na camada de UI (`duelMain.ts`).
 */

import type { CardDef } from '../cards/types.ts';
import { getBossSummonConfig, type BossSummonConfig } from './bossSummons.ts';
import {
  playAttack,
  playBossSummon,
  playDamage,
  playDefeat,
  playDraw,
  playDuelStart,
  playPhase,
  playSet,
  playSpell,
  playSummon,
  playToGraveyard,
  playTrap,
} from './sound.ts';
import type { DuelState, Phase, PlayerId } from './types.ts';

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

interface CardLocationMeta {
  owner: PlayerId;
  cardId: number;
  zone: 'hand' | 'monster' | 'st' | 'field';
  faceUp: boolean;
  rect: RectBox | null;
}

export interface BoardSnapshot {
  turn: number;
  activePlayer: PlayerId;
  phase: Phase;
  winner: PlayerId | null;
  logLength: number;
  lp: Record<PlayerId, number>;
  handUids: Record<PlayerId, Set<string>>;
  gyUids: Record<PlayerId, Set<string>>;
  banUids: Record<PlayerId, Set<string>>;
  fieldCards: Map<string, CardLocationMeta>;
  attackedUids: Set<string>;
  pileRects: Record<string, RectBox>;
  handRects: Record<PlayerId, RectBox | null>;
  hudRects: Record<PlayerId, RectBox | null>;
}

const FX_LAYER_ID = 'duel-fx-layer';

function getFxLayer(): HTMLDivElement {
  let layer = document.getElementById(FX_LAYER_ID) as HTMLDivElement | null;
  if (!layer) {
    layer = document.createElement('div');
    layer.id = FX_LAYER_ID;
    layer.className = 'duel-fx-layer';
    document.body.appendChild(layer);
  }
  return layer;
}

function toRectBox(el: Element | null): RectBox | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
  };
}

function collectPileRects(root: HTMLElement): Record<string, RectBox> {
  const out: Record<string, RectBox> = {};
  root.querySelectorAll<HTMLElement>('[data-pile]').forEach((el) => {
    const key = el.dataset.pile;
    if (!key) return;
    const box = toRectBox(el);
    if (box) out[key] = box;
  });
  return out;
}

export function captureBoardSnapshot(root: HTMLElement, state: DuelState): BoardSnapshot {
  const pileRects = collectPileRects(root);
  const handRects: Record<PlayerId, RectBox | null> = {
    player: toRectBox(root.querySelector('.hand-fan')),
    opponent: toRectBox(root.querySelector('.opp-hand-strip')),
  };
  const hudRects: Record<PlayerId, RectBox | null> = {
    player: toRectBox(root.querySelector('.hud-player.blue')),
    opponent: toRectBox(root.querySelector('.hud-player.red')),
  };

  const uidRects = new Map<string, RectBox>();
  root.querySelectorAll<HTMLElement>('[data-card-uid]').forEach((el) => {
    const uid = el.dataset.cardUid;
    if (!uid) return;
    const box = toRectBox(el);
    if (box) uidRects.set(uid, box);
  });

  const fieldCards = new Map<string, CardLocationMeta>();
  const attackedUids = new Set<string>();
  const handUids: Record<PlayerId, Set<string>> = {
    player: new Set(),
    opponent: new Set(),
  };
  const gyUids: Record<PlayerId, Set<string>> = {
    player: new Set(),
    opponent: new Set(),
  };
  const banUids: Record<PlayerId, Set<string>> = {
    player: new Set(),
    opponent: new Set(),
  };

  for (const owner of ['player', 'opponent'] as const) {
    const ps = state.players[owner];
    for (const c of ps.hand) {
      handUids[owner].add(c.uid);
      fieldCards.set(c.uid, {
        owner,
        cardId: c.cardId,
        zone: 'hand',
        faceUp: owner === 'player',
        rect: uidRects.get(c.uid) ?? handRects[owner],
      });
    }
    for (const m of ps.monsters) {
      if (!m) continue;
      if (m.hasAttacked) attackedUids.add(m.card.uid);
      fieldCards.set(m.card.uid, {
        owner,
        cardId: m.card.cardId,
        zone: 'monster',
        faceUp: m.position !== 'SET',
        rect: uidRects.get(m.card.uid) ?? null,
      });
    }
    for (const st of ps.spellsTraps) {
      if (!st) continue;
      fieldCards.set(st.card.uid, {
        owner,
        cardId: st.card.cardId,
        zone: 'st',
        faceUp: st.faceUp,
        rect: uidRects.get(st.card.uid) ?? null,
      });
    }
    if (ps.fieldSpell) {
      fieldCards.set(ps.fieldSpell.card.uid, {
        owner,
        cardId: ps.fieldSpell.card.cardId,
        zone: 'field',
        faceUp: ps.fieldSpell.faceUp,
        rect: uidRects.get(ps.fieldSpell.card.uid) ?? null,
      });
    }
    for (const c of ps.graveyard) gyUids[owner].add(c.uid);
    for (const c of ps.banished) banUids[owner].add(c.uid);
  }

  return {
    turn: state.turn,
    activePlayer: state.activePlayer,
    phase: state.phase,
    winner: state.winner,
    logLength: state.log.length,
    lp: {
      player: state.players.player.lp,
      opponent: state.players.opponent.lp,
    },
    handUids,
    gyUids,
    banUids,
    fieldCards,
    attackedUids,
    pileRects,
    handRects,
    hudRects,
  };
}

function pulseElement(el: Element | null, className: string, ms = 550): void {
  if (!el) return;
  el.classList.remove(className);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(className);
  window.setTimeout(() => el.classList.remove(className), ms);
}

function spawnFlyingCard(
  from: RectBox,
  to: RectBox,
  imageSrc: string | null,
  opts: { duration?: number; delay?: number; tone?: 'gy' | 'ban' | 'draw' | 'normal'; scaleEnd?: number } = {},
): void {
  const layer = getFxLayer();
  const card = document.createElement('div');
  card.className = 'fx-flying-card';
  if (opts.tone === 'gy') card.classList.add('fx-gy');
  if (opts.tone === 'ban') card.classList.add('fx-ban');
  if (opts.tone === 'draw') card.classList.add('fx-draw');

  if (imageSrc) {
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = '';
    card.appendChild(img);
  } else {
    card.classList.add('fx-back');
  }

  const w = 52;
  const h = 76;
  card.style.left = `${from.cx - w / 2}px`;
  card.style.top = `${from.cy - h / 2}px`;
  layer.appendChild(card);

  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const isGraveOrBan = opts.tone === 'gy' || opts.tone === 'ban';
  const isDraw = opts.tone === 'draw';
  const duration = opts.duration ?? (isGraveOrBan ? 1150 : isDraw ? 950 : 540);
  const delay = opts.delay ?? 0;
  const scaleEnd = opts.scaleEnd ?? (isGraveOrBan ? 0.55 : isDraw ? 0.95 : 0.92);

  const keyframes: Keyframe[] = isGraveOrBan
    ? [
        { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
        {
          transform: 'translate(0px, -48px) scale(1.22) rotate(0deg)',
          opacity: 1,
          offset: 0.28,
        },
        {
          transform: `translate(${dx * 0.88}px, ${dy * 0.88 - 18}px) scale(0.92) rotate(${dx >= 0 ? 10 : -10}deg)`,
          opacity: 0.95,
          offset: 0.74,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${scaleEnd}) rotate(${dx >= 0 ? 14 : -14}deg)`,
          opacity: 0.2,
        },
      ]
    : isDraw
      ? [
          { transform: 'translate(0px, 0px) scale(0.65) rotate(-6deg)', opacity: 0.85 },
          {
            transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 52}px) scale(1.28) rotate(0deg)`,
            opacity: 1,
            offset: 0.38,
          },
          {
            transform: `translate(${dx * 0.82}px, ${dy * 0.82 - 14}px) scale(1.06) rotate(2deg)`,
            opacity: 1,
            offset: 0.78,
          },
          {
            transform: `translate(${dx}px, ${dy}px) scale(${scaleEnd}) rotate(0deg)`,
            opacity: 0.95,
          },
        ]
      : [
          { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 32}px) scale(1.12) rotate(${dx >= 0 ? 8 : -8}deg)`,
            opacity: 1,
            offset: 0.45,
          },
          {
            transform: `translate(${dx}px, ${dy}px) scale(${scaleEnd}) rotate(${dx >= 0 ? 14 : -14}deg)`,
            opacity: 0.95,
          },
        ];

  try {
    const anim = card.animate(keyframes, {
      duration,
      delay,
      easing: 'cubic-bezier(0.22, 0.82, 0.32, 1)',
      fill: 'forwards',
    });
    anim.onfinish = () => card.remove();
  } catch {
    card.remove();
  }
  window.setTimeout(() => card.remove(), duration + delay + 180);
}

function spawnCardLungeAttack(
  root: HTMLElement,
  from: RectBox,
  to: RectBox,
  imageSrc: string | null,
  damageAmount = 0,
): void {
  const layer = getFxLayer();
  const card = document.createElement('div');
  card.className = 'fx-lunge-card';
  if (imageSrc) {
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = '';
    card.appendChild(img);
  } else {
    card.classList.add('fx-back');
  }

  const w = 64;
  const h = 93;
  card.style.left = `${from.cx - w / 2}px`;
  card.style.top = `${from.cy - h / 2}px`;
  layer.appendChild(card);

  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const duration = 1050;

  try {
    const anim = card.animate(
      [
        { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
        {
          transform: 'translate(0px, -28px) scale(1.22) rotate(-8deg)',
          opacity: 1,
          offset: 0.28,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(1.3) rotate(9deg)`,
          opacity: 1,
          offset: 0.52,
        },
        {
          transform: `translate(${dx * 0.85}px, ${dy * 0.85 - 10}px) scale(1.16) rotate(-4deg)`,
          opacity: 1,
          offset: 0.64,
        },
        {
          transform: 'translate(0px, 0px) scale(1) rotate(0deg)',
          opacity: 0.94,
        },
      ],
      { duration, easing: 'cubic-bezier(0.22, 0.82, 0.32, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => card.remove();
  } catch {
    card.remove();
  }
  window.setTimeout(() => card.remove(), duration + 200);

  // Impacto estilo Hearthstone: flash + onda de choque + tremor na arena + dano
  window.setTimeout(() => {
    pulseElement(root.querySelector('.arena-shell'), 'fx-arena-shake', 360);

    const flash = document.createElement('div');
    flash.className = 'fx-impact-flash';
    flash.style.left = `${to.cx}px`;
    flash.style.top = `${to.cy}px`;
    layer.appendChild(flash);

    const wave = document.createElement('div');
    wave.className = 'fx-shockwave';
    wave.style.left = `${to.cx}px`;
    wave.style.top = `${to.cy}px`;
    layer.appendChild(wave);

    try {
      const f = flash.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.45)', offset: 0.38 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(2.1)' },
        ],
        { duration: 480, easing: 'ease-out', fill: 'forwards' },
      );
      f.onfinish = () => flash.remove();

      const wAnim = wave.animate(
        [
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(0.25)' },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(2.6)' },
        ],
        { duration: 540, easing: 'cubic-bezier(0.16, 0.84, 0.32, 1)', fill: 'forwards' },
      );
      wAnim.onfinish = () => wave.remove();
    } catch {
      flash.remove();
      wave.remove();
    }
    window.setTimeout(() => {
      flash.remove();
      wave.remove();
    }, 640);

    if (damageAmount > 0) {
      spawnLpDelta(to, -damageAmount);
    }
  }, 540);
}

export type ActivationShowcaseKind = 'flip' | 'trap' | 'spell' | 'effect';

function getArenaCenter(root: HTMLElement): { x: number; y: number } {
  const arena = root.querySelector<HTMLElement>('.arena-right');
  if (arena) {
    const r = arena.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

export function spawnCardActivationShowcase(
  imageSrc: string | null,
  cardName: string,
  ownerLabel: string,
  isPlayer: boolean,
  subtitle: string,
  kind: ActivationShowcaseKind = 'effect',
  center: { x: number; y: number } = { x: window.innerWidth / 2, y: window.innerHeight / 2 },
): void {
  const layer = getFxLayer();
  layer.querySelectorAll('.fx-activation-center').forEach((el) => el.remove());

  const kindLabel =
    kind === 'flip'
      ? '⚡ EFEITO VIRAR (FLIP)!'
      : kind === 'trap'
        ? '✦ ARMADILHA ATIVADA!'
        : kind === 'spell'
          ? '✦ MAGIA ATIVADA!'
          : '⚡ EFEITO ATIVADO!';

  const wrap = document.createElement('div');
  wrap.className = `fx-activation-center ${kind} ${isPlayer ? 'player' : 'opponent'}`;
  wrap.style.left = `${center.x}px`;
  wrap.style.top = `${center.y}px`;
  wrap.innerHTML = `
    <div class="fx-activation-rays"></div>
    <div class="fx-activation-badge">
      <span class="fx-act-owner">${ownerLabel}</span>
      <span>${kindLabel}</span>
    </div>
    <div class="fx-activation-card">
      ${imageSrc ? `<img src="${imageSrc}" alt="" />` : ''}
    </div>
    <div class="fx-activation-name">${cardName}</div>
    <div class="fx-activation-sub">${subtitle}</div>
  `;
  layer.appendChild(wrap);
  try {
    const anim = wrap.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.55)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.06)', offset: 0.14 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.82 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.92)' },
      ],
      { duration: 2600, easing: 'cubic-bezier(0.22, 0.85, 0.35, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => wrap.remove();
  } catch {
    wrap.remove();
  }
  window.setTimeout(() => wrap.remove(), 2780);
}

export function playDuelStartSplash(playerName: string, opponentName: string): void {
  const layer = getFxLayer();
  layer.querySelectorAll('.fx-duel-splash').forEach((el) => el.remove());

  const splash = document.createElement('div');
  splash.className = 'fx-duel-splash';
  splash.innerHTML = `
    <div class="fx-duel-speedlines"></div>
    <div class="fx-duel-vs">${playerName} <span>VS</span> ${opponentName}</div>
    <div class="fx-duel-word">DUELO!</div>
  `;
  layer.appendChild(splash);
  playDuelStart();

  try {
    const anim = splash.animate(
      [
        { opacity: 0, transform: 'scale(1.28)' },
        { opacity: 1, transform: 'scale(0.98)', offset: 0.14 },
        { opacity: 1, transform: 'scale(1)', offset: 0.8 },
        { opacity: 0, transform: 'scale(1.1)' },
      ],
      { duration: 2150, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => splash.remove();
  } catch {
    splash.remove();
  }
  window.setTimeout(() => splash.remove(), 2350);
}

function buildMagicCircleSvg(color: string, secondary: string): string {
  return `
    <svg viewBox="0 0 280 280" class="fx-boss-circle-svg" aria-hidden="true">
      <defs>
        <filter id="bossGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#bossGlow)" fill="none" stroke="${color}">
        <circle cx="140" cy="140" r="128" stroke-width="3" opacity="0.92" />
        <circle cx="140" cy="140" r="114" stroke-width="1.5" stroke-dasharray="10 7" stroke="${secondary}" opacity="0.88" />
        <circle cx="140" cy="140" r="88" stroke-width="2.4" opacity="0.9" />
        <polygon points="140,18 246,202 34,202" stroke-width="2.2" opacity="0.82" />
        <polygon points="140,262 246,78 34,78" stroke-width="2.2" stroke="${secondary}" opacity="0.78" />
        <circle cx="140" cy="140" r="46" stroke-width="2" stroke-dasharray="6 4" opacity="0.9" />
      </g>
    </svg>
  `;
}

function spawnBossSummonCutIn(
  root: HTMLElement,
  def: CardDef,
  cfg: BossSummonConfig,
  owner: PlayerId,
  toRect: RectBox | null,
  center: { x: number; y: number },
  onLand?: () => void,
): void {
  const layer = getFxLayer();
  layer.querySelectorAll('.fx-boss-cutin').forEach((el) => el.remove());

  const particlesHtml = Array.from({ length: 16 })
    .map((_, idx) => {
      const angle = (idx / 16) * 360;
      const dist = 120 + (idx % 4) * 34;
      const delay = (idx % 6) * 0.08;
      return `<span class="fx-boss-particle" style="--angle:${angle}deg; --dist:${dist}px; animation-delay:${delay}s;"></span>`;
    })
    .join('');

  const wrap = document.createElement('div');
  wrap.className = `fx-boss-cutin motif-${cfg.motif} ${owner}`;
  wrap.style.setProperty('--boss-primary', cfg.primaryColor);
  wrap.style.setProperty('--boss-secondary', cfg.secondaryColor);
  wrap.style.setProperty('--boss-glow', cfg.glowColor);
  wrap.innerHTML = `
    <div class="fx-boss-backdrop"></div>
    <div class="fx-boss-core" style="left:${center.x}px; top:${center.y}px;">
      <div class="fx-boss-rays"></div>
      <div class="fx-boss-circle-wrap">
        ${buildMagicCircleSvg(cfg.primaryColor, cfg.secondaryColor)}
      </div>
      <div class="fx-boss-particles">${particlesHtml}</div>
      <div class="fx-boss-kicker">${owner === 'player' ? 'INVOCAÇÃO LENDÁRIA!' : 'CHEFÃO DO OPONENTE!'}</div>
      <div class="fx-boss-card">
        ${def.images.small ? `<img src="${def.images.small}" alt="${def.name}" />` : ''}
        <div class="fx-boss-card-glare"></div>
      </div>
      <div class="fx-boss-title-band">
        <div class="fx-boss-name">${cfg.title}</div>
        <div class="fx-boss-tagline">${cfg.tagline}</div>
      </div>
    </div>
  `;
  layer.appendChild(wrap);

  const core = wrap.querySelector<HTMLElement>('.fx-boss-core');
  const dx = toRect ? toRect.cx - center.x : 0;
  const dy = toRect ? toRect.cy - center.y : 0;
  let landed = false;
  const finish = (): void => {
    if (landed) return;
    landed = true;
    wrap.remove();
    pulseElement(root.querySelector('.arena-shell'), 'fx-arena-shake', 420);
    onLand?.();
  };

  try {
    wrap.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { opacity: 1, offset: 0.84 },
        { opacity: 0 },
      ],
      { duration: 2250, easing: 'ease-out', fill: 'forwards' },
    );
    if (core) {
      const anim = core.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.45)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.08)', offset: 0.16 },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.78 },
          {
            opacity: 0.15,
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.28)`,
          },
        ],
        { duration: 2250, easing: 'cubic-bezier(0.22, 0.85, 0.35, 1)', fill: 'forwards' },
      );
      anim.onfinish = finish;
    }
  } catch {
    finish();
  }
  window.setTimeout(finish, 2400);
}

function spawnTributeShowcase(
  imageSrc: string | null,
  cardName: string,
  level: number,
  toRect: RectBox | null,
  center: { x: number; y: number },
  onLand?: () => void,
): void {
  const layer = getFxLayer();
  const wrap = document.createElement('div');
  wrap.className = 'fx-tribute-showcase';
  wrap.style.left = `${center.x}px`;
  wrap.style.top = `${center.y}px`;
  const stars = '★'.repeat(Math.max(1, Math.min(12, level)));
  wrap.innerHTML = `
    <div class="fx-tribute-halo"></div>
    <div class="fx-tribute-label">⚡ INVOCAÇÃO-TRIBUTO!</div>
    <div class="fx-tribute-card">
      ${imageSrc ? `<img src="${imageSrc}" alt="" />` : ''}
    </div>
    <div class="fx-tribute-name">${cardName} <small>(${stars})</small></div>
  `;
  layer.appendChild(wrap);

  const dx = toRect ? toRect.cx - center.x : 0;
  const dy = toRect ? toRect.cy - center.y : 0;

  try {
    const anim = wrap.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.45)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.06)', offset: 0.16 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.72 },
        {
          opacity: 0.15,
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3)`,
        },
      ],
      { duration: 1900, easing: 'cubic-bezier(0.22, 0.85, 0.35, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => {
      wrap.remove();
      onLand?.();
    };
  } catch {
    wrap.remove();
    onLand?.();
  }
  window.setTimeout(() => {
    wrap.remove();
    onLand?.();
  }, 2080);
}

function spawnLpDelta(target: RectBox, delta: number): void {
  const layer = getFxLayer();
  const badge = document.createElement('div');
  badge.className = `fx-lp-delta ${delta < 0 ? 'loss' : 'gain'}`;
  badge.textContent = `${delta > 0 ? '+' : ''}${delta} LP`;
  badge.style.left = `${target.cx}px`;
  badge.style.top = `${target.cy}px`;
  layer.appendChild(badge);
  try {
    const anim = badge.animate(
      [
        { opacity: 0, transform: 'translate(-50%, 6px) scale(0.8)' },
        { opacity: 1, transform: 'translate(-50%, -18px) scale(1.15)', offset: 0.25 },
        { opacity: 0, transform: 'translate(-50%, -52px) scale(0.95)' },
      ],
      { duration: 950, easing: 'ease-out', fill: 'forwards' },
    );
    anim.onfinish = () => badge.remove();
  } catch {
    badge.remove();
  }
  window.setTimeout(() => badge.remove(), 1100);
}

export function playTurnBanner(turn: number, activePlayer: PlayerId, opponentName: string): void {
  const layer = getFxLayer();
  layer.querySelectorAll('.fx-turn-banner').forEach((el) => el.remove());
  const banner = document.createElement('div');
  banner.className = `fx-turn-banner ${activePlayer}`;
  const sub =
    turn === 1
      ? 'Turno Inicial • Sem compra extra e sem Batalha'
      : 'Fase de Compra → Fase Principal 1';
  const who = activePlayer === 'player' ? 'SUA VEZ!' : opponentName.toUpperCase();
  banner.innerHTML = `
    <div class="fx-turn-banner-kicker">TURNO ${turn}</div>
    <div class="fx-turn-banner-title">${who}</div>
    <div class="fx-turn-banner-sub">${sub}</div>
  `;
  layer.appendChild(banner);
  try {
    const anim = banner.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scaleX(0.45) scaleY(0.85)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scaleX(1.02) scaleY(1.02)', offset: 0.14 },
        { opacity: 1, transform: 'translate(-50%, -50%) scaleX(1) scaleY(1)', offset: 0.82 },
        { opacity: 0, transform: 'translate(-50%, -50%) scaleX(1.05) scaleY(0.92)' },
      ],
      { duration: 1950, easing: 'cubic-bezier(0.22, 0.85, 0.35, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => banner.remove();
  } catch {
    banner.remove();
  }
  window.setTimeout(() => banner.remove(), 2130);
}

function spawnPhaseToast(text: string): void {
  const layer = getFxLayer();
  const toast = document.createElement('div');
  toast.className = 'fx-phase-toast';
  toast.textContent = text;
  layer.appendChild(toast);
  try {
    const anim = toast.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.85)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.03)', offset: 0.15 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.8 },
        { opacity: 0, transform: 'translate(-50%, -58%) scale(0.96)' },
      ],
      { duration: 1550, easing: 'ease-out', fill: 'forwards' },
    );
    anim.onfinish = () => toast.remove();
  } catch {
    toast.remove();
  }
  window.setTimeout(() => toast.remove(), 1730);
}

export interface TransitionFxResult {
  showcaseMs: number;
  activatedCardId: number | null;
}

export function playTransitionFx(
  root: HTMLElement,
  prev: BoardSnapshot,
  nextState: DuelState,
  catalog: Record<number, CardDef>,
): TransitionFxResult {
  let showcaseMs = 0;
  let activatedCardId: number | null = null;
  let centralShowcaseShown = false;
  const newLogs = nextState.log.slice(prev.logLength);
  const arenaCenter = getArenaCenter(root);

  const registerShowcase = (
    cardId: number,
    img: string | null,
    name: string,
    owner: PlayerId,
    subtitle: string,
    kind: ActivationShowcaseKind,
  ): void => {
    if (centralShowcaseShown) return;
    centralShowcaseShown = true;
    showcaseMs = 2200;
    activatedCardId = cardId;
    spawnCardActivationShowcase(
      img,
      name,
      owner === 'player' ? 'SUA CARTA' : 'OPONENTE',
      owner === 'player',
      subtitle,
      kind,
      arenaCenter,
    );
  };
  const nextPileRects = collectPileRects(root);
  const nextHandRects: Record<PlayerId, RectBox | null> = {
    player: toRectBox(root.querySelector('.hand-fan')),
    opponent: toRectBox(root.querySelector('.opp-hand-strip')),
  };
  const nextHudRects: Record<PlayerId, RectBox | null> = {
    player: toRectBox(root.querySelector('.hud-player.blue')),
    opponent: toRectBox(root.querySelector('.hud-player.red')),
  };
  const nextUidRects = new Map<string, RectBox>();
  root.querySelectorAll<HTMLElement>('[data-card-uid]').forEach((el) => {
    const uid = el.dataset.cardUid;
    if (!uid) return;
    const box = toRectBox(el);
    if (box) nextUidRects.set(uid, box);
  });

  const fallbackCenter: RectBox = {
    left: window.innerWidth / 2 - 26,
    top: window.innerHeight / 2 - 38,
    width: 52,
    height: 76,
    cx: window.innerWidth / 2,
    cy: window.innerHeight / 2,
  };

  let playedDraw = false;
  let totalGySent = 0;
  for (const owner of ['player', 'opponent'] as const) {
    for (const c of nextState.players[owner].graveyard) {
      if (!prev.gyUids[owner].has(c.uid)) totalGySent += 1;
    }
    for (const c of nextState.players[owner].banished) {
      if (!prev.banUids[owner].has(c.uid)) totalGySent += 1;
    }
  }
  const drawDelays: number[] = [];
  let playedSummon = false;
  let playedBoss = false;
  let playedSet = false;
  let playedSpell = false;
  let playedTrap = false;
  let playedGy = false;
  let playedAttack = false;
  let playedDamage = false;
  const lungeDamageShownFor = new Set<PlayerId>();

  // 1. Cartas indo para o Cemitério
  for (const owner of ['player', 'opponent'] as const) {
    const gyPileKey = owner === 'player' ? 'player_gy' : 'opp_gy';
    const gyRect = nextPileRects[gyPileKey] ?? prev.pileRects[gyPileKey];
    let gyCount = 0;
    for (const c of nextState.players[owner].graveyard) {
      if (prev.gyUids[owner].has(c.uid)) continue;
      const fromMeta = prev.fieldCards.get(c.uid);
      const fromRect =
        fromMeta?.rect ??
        prev.handRects[owner] ??
        fallbackCenter;
      const def = catalog[c.cardId];
      const img = def?.images.small ?? null;
      if (c.cardId === 40640058 && prev.handUids[owner].has(c.uid)) {
        registerShowcase(
          c.cardId,
          img,
          def?.name ?? 'Kuriboh',
          owner,
          'Descartado da mão — dano reduzido a 0!',
          'effect',
        );
      } else if (
        def &&
        (def.frameType === 'spell' || def.frameType === 'trap') &&
        (prev.handUids[owner].has(c.uid) || prev.fieldCards.get(c.uid)?.zone === 'st') &&
        newLogs.some((l) => l.text.includes(def.name) && l.text.toLowerCase().includes('ativ'))
      ) {
        registerShowcase(
          def.id,
          img,
          def.name,
          owner,
          def.frameType === 'trap' ? 'Armadilha ativada!' : 'Magia ativada!',
          def.frameType === 'trap' ? 'trap' : 'spell',
        );
        if (def.frameType === 'trap') playedTrap = true;
        else playedSpell = true;
      }
      if (gyRect) {
        const delay = Math.min(gyCount * 160, 480);
        spawnFlyingCard(fromRect, gyRect, img, {
          tone: 'gy',
          duration: 1150,
          delay,
        });
        window.setTimeout(() => {
          pulseElement(root.querySelector(`[data-pile="${gyPileKey}"]`), 'fx-pile-pulse', 850);
        }, delay + 520);
      }
      gyCount += 1;
      playedGy = true;
    }

    // 2. Cartas banidas
    const banPileKey = owner === 'player' ? 'player_ban' : 'opp_ban';
    const banRect = nextPileRects[banPileKey] ?? prev.pileRects[banPileKey];
    let banCount = 0;
    for (const c of nextState.players[owner].banished) {
      if (prev.banUids[owner].has(c.uid)) continue;
      const fromMeta = prev.fieldCards.get(c.uid);
      const fromRect = fromMeta?.rect ?? prev.handRects[owner] ?? fallbackCenter;
      const img = catalog[c.cardId]?.images.small ?? null;
      if (banRect) {
        const delay = Math.min(banCount * 160, 480);
        spawnFlyingCard(fromRect, banRect, img, {
          tone: 'ban',
          duration: 1150,
          delay,
        });
        window.setTimeout(() => {
          pulseElement(root.querySelector(`[data-pile="${banPileKey}"]`), 'fx-pile-pulse', 850);
        }, delay + 520);
      }
      banCount += 1;
      playedGy = true;
    }

    // 3. Cartas compradas (Deck -> Mão, escalonadas após ida ao Cemitério)
    const deckPileKey = owner === 'player' ? 'player_deck' : 'opp_deck';
    const deckRect = prev.pileRects[deckPileKey] ?? nextPileRects[deckPileKey];
    const handRect = nextHandRects[owner] ?? prev.handRects[owner];
    let drawCount = 0;
    for (const c of nextState.players[owner].hand) {
      if (prev.handUids[owner].has(c.uid)) continue;
      const delay = (totalGySent > 0 ? 340 : 0) + drawCount * 290;
      if (deckRect && handRect) {
        const showFront = owner === 'player' ? catalog[c.cardId]?.images.small ?? null : null;
        spawnFlyingCard(deckRect, handRect, showFront, {
          tone: 'draw',
          duration: 950,
          delay,
          scaleEnd: 0.95,
        });
        if (owner === 'player') {
          const cardUid = c.uid;
          window.setTimeout(() => {
            pulseElement(root.querySelector(`.hand-tile[data-card-uid="${cardUid}"]`), 'fx-hand-new', 1200);
          }, delay + 520);
        }
      }
      drawDelays.push(delay);
      drawCount += 1;
      playedDraw = true;
    }

    // 4. Cartas que entraram no campo (Mão -> Slot ou Showcase de Tributo)
    for (const m of nextState.players[owner].monsters) {
      if (!m) continue;
      const oldMeta = prev.fieldCards.get(m.card.uid);
      if (oldMeta && oldMeta.zone === 'monster') continue;
      const def = catalog[m.card.cardId];
      const fromRect = oldMeta?.rect ?? prev.handRects[owner] ?? fallbackCenter;
      const toRect = nextUidRects.get(m.card.uid) ?? null;
      const showFront =
        owner === 'player' || m.position !== 'SET' ? def?.images.small ?? null : null;
      const bossCfg = m.position !== 'SET' && def ? getBossSummonConfig(def.id) : null;
      const isTributeShowcase = (def?.level ?? 0) >= 5 && totalGySent > 0 && m.position !== 'SET';
      if (bossCfg && def && !centralShowcaseShown) {
        centralShowcaseShown = true;
        showcaseMs = 2300;
        activatedCardId = def.id;
        playedBoss = true;
        const slotUid = m.card.uid;
        spawnBossSummonCutIn(root, def, bossCfg, owner, toRect, arenaCenter, () => {
          pulseElement(root.querySelector(`[data-card-uid="${slotUid}"]`), 'fx-pile-pulse', 780);
        });
      } else if (isTributeShowcase && def && !centralShowcaseShown) {
        centralShowcaseShown = true;
        showcaseMs = 2200;
        activatedCardId = def.id;
        const slotUid = m.card.uid;
        spawnTributeShowcase(showFront, def.name, def.level ?? 5, toRect, arenaCenter, () => {
          pulseElement(root.querySelector(`[data-card-uid="${slotUid}"]`), 'fx-pile-pulse', 680);
        });
      } else if (toRect) {
        spawnFlyingCard(fromRect, toRect, showFront, { duration: 420 });
        pulseElement(root.querySelector(`[data-card-uid="${m.card.uid}"]`), 'fx-pile-pulse', 500);
      }
      if (m.position === 'SET') playedSet = true;
      else playedSummon = true;
    }

    for (const st of nextState.players[owner].spellsTraps) {
      if (!st) continue;
      const oldMeta = prev.fieldCards.get(st.card.uid);
      if (oldMeta && oldMeta.zone === 'st') {
        if (!oldMeta.faceUp && st.faceUp) {
          const def = catalog[st.card.cardId];
          registerShowcase(
            st.card.cardId,
            def?.images.small ?? null,
            def?.name ?? 'Carta',
            owner,
            def?.frameType === 'trap' ? 'Armadilha ativada!' : 'Magia ativada!',
            def?.frameType === 'trap' ? 'trap' : 'spell',
          );
          if (def?.frameType === 'trap') playedTrap = true;
          else playedSpell = true;
        }
        continue;
      }
      const fromRect = oldMeta?.rect ?? prev.handRects[owner] ?? fallbackCenter;
      const toRect = nextUidRects.get(st.card.uid) ?? null;
      const showFront =
        owner === 'player' || st.faceUp ? catalog[st.card.cardId]?.images.small ?? null : null;
      if (toRect) {
        spawnFlyingCard(fromRect, toRect, showFront, { duration: 380 });
      }
      if (st.faceUp) {
        const def = catalog[st.card.cardId];
        registerShowcase(
          st.card.cardId,
          def?.images.small ?? null,
          def?.name ?? 'Carta',
          owner,
          def?.frameType === 'trap' ? 'Armadilha ativada!' : 'Magia ativada!',
          def?.frameType === 'trap' ? 'trap' : 'spell',
        );
        if (def?.frameType === 'trap') playedTrap = true;
        else playedSpell = true;
      } else {
        playedSet = true;
      }
    }

    const fieldSpell = nextState.players[owner].fieldSpell;
    if (fieldSpell) {
      const oldMeta = prev.fieldCards.get(fieldSpell.card.uid);
      if (!oldMeta || oldMeta.zone !== 'field') {
        const fromRect = oldMeta?.rect ?? prev.handRects[owner] ?? fallbackCenter;
        const toRect = nextUidRects.get(fieldSpell.card.uid) ?? null;
        if (toRect) {
          spawnFlyingCard(fromRect, toRect, catalog[fieldSpell.card.cardId]?.images.small ?? null, {
            duration: 420,
          });
        }
        playedSpell = true;
      }
    }

    // 5. Ataque físico ("porrada" da carta no alvo)
    for (const m of nextState.players[owner].monsters) {
      if (!m || !m.hasAttacked || prev.attackedUids.has(m.card.uid)) continue;
      const fromRect = nextUidRects.get(m.card.uid) ?? prev.fieldCards.get(m.card.uid)?.rect;
      const opp: PlayerId = owner === 'player' ? 'opponent' : 'player';
      let targetRect: RectBox | null = null;
      for (const [uid, meta] of prev.fieldCards.entries()) {
        if (meta.owner === opp && meta.zone === 'monster' && meta.rect) {
          const stillOnField = nextState.players[opp].monsters.some((om) => om?.card.uid === uid);
          if (!stillOnField) {
            targetRect = meta.rect;
            break;
          }
        }
      }
      if (!targetRect) {
        targetRect =
          opp === 'player'
            ? (toRectBox(root.querySelector('.mat-row.ply-row')) ?? nextHandRects.player ?? nextHudRects.player)
            : (toRectBox(root.querySelector('.mat-row.opp-row')) ?? nextHandRects.opponent ?? nextHudRects.opponent ?? prev.hudRects.opponent);
      }
      const oppDamage = Math.max(0, prev.lp[opp] - nextState.players[opp].lp);
      if (fromRect && targetRect) {
        spawnCardLungeAttack(
          root,
          fromRect,
          targetRect,
          catalog[m.card.cardId]?.images.small ?? null,
          oppDamage,
        );
        if (oppDamage > 0) lungeDamageShownFor.add(opp);
        playedAttack = true;
      }
    }

    // 6. Variação de LP
    const delta = nextState.players[owner].lp - prev.lp[owner];
    if (delta !== 0) {
      const hudEl = root.querySelector(owner === 'player' ? '.hud-player.blue' : '.hud-player.red');
      const hudRect = nextHudRects[owner] ?? prev.hudRects[owner] ?? fallbackCenter;
      if (!(delta < 0 && lungeDamageShownFor.has(owner))) {
        spawnLpDelta(hudRect, delta);
      }
      if (delta < 0) {
        pulseElement(hudEl, 'fx-hud-shake', 420);
        playedDamage = true;
      }
    }
  }

  // 6b. Detecção de Efeito Virar (Flip) — ex.: Inseto Devorador de Homens, Maga da Fé
  if (!centralShowcaseShown && newLogs.length > 0) {
    for (const [, meta] of prev.fieldCards.entries()) {
      if (meta.zone !== 'monster' || meta.faceUp) continue;
      const def = catalog[meta.cardId];
      if (!def) continue;
      const flippedLog = newLogs.some(
        (l) =>
          l.text.includes(def.name) &&
          (l.text.includes('Virar') ||
            l.text.includes('Efeito') ||
            l.text.includes('efeito') ||
            l.text.includes('destru') ||
            l.text.includes('ativ')),
      );
      const isFlipCard =
        def.type.toLowerCase().includes('flip') ||
        def.desc.toLowerCase().includes('vire:') ||
        def.desc.toLowerCase().includes('virar:');
      if (flippedLog && isFlipCard) {
        registerShowcase(
          def.id,
          def.images.small ?? null,
          def.name,
          meta.owner,
          'Efeito Virar (Flip) ativado!',
          'flip',
        );
        playedTrap = true;
        break;
      }
    }
  }

  // 6c. Detecção de Efeito disparado do Cemitério (ex.: Bruxa da Floresta Negra, Sangan)
  if (!centralShowcaseShown && nextState.pendingPrompt) {
    for (const owner of ['player', 'opponent'] as const) {
      for (const c of nextState.players[owner].graveyard) {
        if (prev.gyUids[owner].has(c.uid)) continue;
        const def = catalog[c.cardId];
        if (def && nextState.pendingPrompt.title.startsWith(def.name)) {
          registerShowcase(
            def.id,
            def.images.small ?? null,
            def.name,
            owner,
            'Efeito de Cemitério ativado!',
            'effect',
          );
          break;
        }
      }
      if (centralShowcaseShown) break;
    }
  }

  // 7. Banner largo de troca de turno / Toast de fase
  let phaseToast = false;
  if ((nextState.activePlayer !== prev.activePlayer || nextState.turn !== prev.turn) && !nextState.winner) {
    playTurnBanner(nextState.turn, nextState.activePlayer, nextState.players.opponent.name);
    phaseToast = true;
  } else if (nextState.phase !== prev.phase && !nextState.winner) {
    const labels: Record<Phase, string> = {
      MAIN1: 'FASE PRINCIPAL 1',
      BATTLE: 'FASE DE BATALHA!',
      MAIN2: 'FASE PRINCIPAL 2',
      END: 'FIM DO TURNO',
    };
    spawnPhaseToast(labels[nextState.phase]);
    phaseToast = true;
  }

  // Disparo sonoro consolidado (sem empilhar ruído excessivo)
  if (nextState.winner && !prev.winner) {
    // Na vitória quem toca é a música (ver duelMain)
    if (nextState.winner !== 'player') playDefeat();
    return { showcaseMs, activatedCardId };
  }
  if (playedDamage) playDamage();
  else if (playedAttack) playAttack();
  if (playedTrap) playTrap();
  else if (playedSpell) playSpell();
  else if (playedBoss) playBossSummon();
  else if (playedSummon) playSummon();
  else if (playedSet) playSet();
  if (playedGy) window.setTimeout(() => playToGraveyard(), 200);
  if (playedDraw) {
    drawDelays.forEach((d) => {
      window.setTimeout(() => playDraw(), d);
    });
  }
  if (phaseToast && !playedDraw && !playedSummon && !playedSpell && !playedTrap && !playedAttack) {
    playPhase();
  }
  return { showcaseMs, activatedCardId };
}
