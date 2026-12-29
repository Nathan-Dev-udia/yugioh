/**
 * Painel de opções, igual no menu e no mapa: volumes, som geral e controles.
 */
import '../styles/options.css';
import { getVolume, isSoundMuted, playMenuBack, playMenuMove, playMenuSelect, resetVolumes, setVolume, toggleSoundMuted, VOLUME_MAX, type VolumeKind } from './../duel/sound.ts';

const SLIDERS: { kind: VolumeKind; label: string }[] = [
  { kind: 'musica', label: 'Música' },
  { kind: 'efeitos', label: 'Efeitos' },
  { kind: 'ambiente', label: 'Ambiente' },
];
const CONTROLS: [string, string][] = [
  ['WASD ou setas', 'andar'],
  ['Shift', 'correr'],
  ['E ou Enter', 'falar e confirmar'],
  ['M', 'mapa da região'],
  ['J', 'relíquias'],
  ['O', 'opções'],
  ['Esc', 'fechar'],
];

let layer: HTMLElement | null = null;

export const isOptionsOpen = (): boolean => layer !== null;

export function openOptions(opts: { links?: { label: string; href: string }[]; onClose?: () => void } = {}): void {
  if (layer) return;
  const before = document.activeElement as HTMLElement | null;
  const el = document.createElement('div');
  layer = el;
  el.className = 'options-layer';
  el.innerHTML = `
    <section class="options-panel" role="dialog" aria-modal="true" aria-label="Opções">
      <h2>Opções</h2>
      <div class="options-rows">
        ${SLIDERS.map(
          ({ kind, label }) => `
          <div class="options-row" data-row role="slider" tabindex="0" data-kind="${kind}" aria-label="${label}" aria-valuemin="0" aria-valuemax="${VOLUME_MAX}">
            <span>${label}</span>
            <button type="button" tabindex="-1" data-step="-1" aria-hidden="true">◀</button>
            <i class="options-bar">${'<b></b>'.repeat(VOLUME_MAX)}</i>
            <button type="button" tabindex="-1" data-step="1" aria-hidden="true">▶</button>
          </div>`,
        ).join('')}
        <button type="button" class="options-row" data-row id="opt-mute"><span>Som geral</span><em></em></button>
      </div>
      <dl class="options-keys">${CONTROLS.map(([key, what]) => `<div><dt>${key}</dt><dd>${what}</dd></div>`).join('')}</dl>
      <footer>
        <button type="button" class="options-btn" data-row id="opt-reset">Restaurar volumes</button>
        ${(opts.links ?? []).map((l) => `<a class="options-btn" data-row href="${l.href}">${l.label}</a>`).join('')}
        <button type="button" class="options-btn main" data-row id="opt-close">Voltar</button>
      </footer>
    </section>
  `;
  document.body.append(el);
  const rows = [...el.querySelectorAll<HTMLElement>('[data-row]')];

  const draw = (): void => {
    for (const row of el.querySelectorAll<HTMLElement>('[data-kind]')) {
      const value = getVolume(row.dataset.kind as VolumeKind);
      row.setAttribute('aria-valuenow', String(value));
      row.querySelectorAll('b').forEach((b, i) => b.classList.toggle('on', i < value));
    }
    el.querySelector('#opt-mute em')!.textContent = isSoundMuted() ? 'Desligado' : 'Ligado';
    el.classList.toggle('muted', isSoundMuted());
  };
  const change = (kind: VolumeKind, value: number): void => {
    setVolume(kind, value);
    // O próprio bipe serve de amostra do volume dos efeitos
    playMenuMove();
    draw();
  };
  const close = (): void => {
    window.removeEventListener('keydown', onKey, true);
    playMenuBack();
    el.remove();
    layer = null;
    before?.focus({ preventScroll: true });
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent): void => {
    // Nada do que se aperta aqui chega ao mapa ou ao menu por trás
    e.stopImmediatePropagation();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const kind = rows[at]?.dataset.kind as VolumeKind | undefined;
    const key = e.key.toLowerCase();
    if (key === 'escape' || (key === 'o' && !e.repeat)) close();
    else if (key === 'arrowdown' || key === 's' || key === 'arrowup' || key === 'w') {
      const step = key === 'arrowdown' || key === 's' ? 1 : -1;
      rows[(at + step + rows.length) % rows.length].focus();
    } else if (kind && (key === 'arrowleft' || key === 'a')) change(kind, getVolume(kind) - 1);
    else if (kind && (key === 'arrowright' || key === 'd')) change(kind, getVolume(kind) + 1);
    else if (!kind && (key === 'arrowleft' || key === 'arrowright')) {
      rows[(at + (key === 'arrowright' ? 1 : -1) + rows.length) % rows.length].focus();
    } else if (key === 'e' && !kind && !e.repeat) rows[at]?.click();
    else if (key === 'tab') {
      rows[(at + (e.shiftKey ? -1 : 1) + rows.length) % rows.length].focus();
    } else return;
    e.preventDefault();
  };

  el.addEventListener('focusin', () => playMenuMove());
  el.addEventListener('pointerover', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('[data-row]');
    if (row && row !== document.activeElement) row.focus({ preventScroll: true });
  });
  el.addEventListener('click', (e) => {
    const target = e.target as Element;
    const row = target.closest<HTMLElement>('[data-kind]');
    const kind = row?.dataset.kind as VolumeKind | undefined;
    if (kind) {
      const step = target.closest<HTMLElement>('[data-step]')?.dataset.step;
      const bars = [...row!.querySelectorAll('b')];
      if (step) change(kind, getVolume(kind) + Number(step));
      else if (target instanceof HTMLElement && bars.includes(target)) change(kind, bars.indexOf(target) + 1);
    } else if (target.closest('#opt-mute')) {
      toggleSoundMuted();
      draw();
    } else if (target.closest('#opt-reset')) {
      resetVolumes();
      playMenuSelect();
      draw();
    } else if (target.closest('#opt-close') || target === el) close();
  });
  window.addEventListener('keydown', onKey, true);
  draw();
  rows[0].focus();
}
