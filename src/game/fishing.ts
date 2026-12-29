/**
 * Minijogo de pesca, com um botão só (E, Enter, Espaço ou toque; Esc recolhe):
 * esperar a fisgada, puxar na hora e acertar a faixa enquanto o peixe luta.
 */
import { playCast, playFishBite, playFishEscape, playNibble, playReelHit, playReelMiss } from '../duel/sound.ts';
import { RARITY, type FishDef } from '../world/fishData.ts';

export type LinePhase = 'espera' | 'beliscada' | 'fisgada' | 'luta';
export type FishingResult = 'pegou' | 'cedo' | 'tarde' | 'escapou' | 'desistiu';

const MAX_MISSES = 3;

interface FishingOptions {
  host: HTMLElement;
  /** Jogador perto da borda de baixo: o painel sobe para não cobrir a boia */
  raised: boolean;
  fish: FishDef;
  /** Avisa o mapa para desenhar a boia */
  onPhase(phase: LinePhase): void;
  onEnd(result: FishingResult): void;
}

export function startFishing({ host, raised, fish, onPhase, onEnd }: FishingOptions): void {
  const rules = RARITY[fish.rarity];
  const panel = document.createElement('div');
  panel.className = `fishing-panel${raised ? ' raised' : ''}`;
  panel.innerHTML = `
    <p class="fishing-text" role="status"></p>
    <div class="fishing-fight" hidden>
      <div class="fishing-bar"><span class="fishing-zone"></span><span class="fishing-mark"></span></div>
      <div class="fishing-count"><span class="fishing-hits"></span><span class="fishing-misses"></span></div>
    </div>
    <div class="fishing-actions">
      <button type="button" class="btn btn-sm" data-quit>Recolher [Esc]</button>
      <button type="button" class="btn btn-primary btn-sm" data-pull>Puxar [E]</button>
    </div>`;
  host.appendChild(panel);
  const el = <T extends HTMLElement>(sel: string): T => panel.querySelector<T>(sel)!;
  const text = el('.fishing-text');
  const fight = el('.fishing-fight');
  const zoneEl = el('.fishing-zone');
  const markEl = el('.fishing-mark');

  let phase: LinePhase = 'espera';
  let clock = 0;
  const biteAt = 1800 + Math.random() * 3800;
  // Às vezes o peixe só belisca antes: puxar nessa hora espanta
  const nibbleAt = biteAt > 3000 && Math.random() < 0.6 ? biteAt * (0.35 + Math.random() * 0.25) : -1;
  let zoneStart = 0;
  let mark = 0;
  let hits = 0;
  let misses = 0;
  let last = -1;
  let frame = 0;
  let closed = false;

  const setPhase = (next: LinePhase, message: string): void => {
    phase = next;
    text.textContent = message;
    panel.dataset.phase = next;
    onPhase(next);
  };
  const finish = (result: FishingResult): void => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', onKey, true);
    panel.remove();
    if (result !== 'pegou' && result !== 'desistiu') playFishEscape();
    onEnd(result);
  };
  const placeZone = (): void => {
    zoneStart = Math.random() * (1 - rules.zone);
    zoneEl.style.left = `${zoneStart * 100}%`;
    zoneEl.style.width = `${rules.zone * 100}%`;
  };
  const renderCount = (): void => {
    el('.fishing-hits').textContent = `Puxadas: ${hits} de ${rules.hits}`;
    el('.fishing-misses').textContent = `Erros: ${misses} de ${MAX_MISSES}`;
  };

  const pull = (): void => {
    if (closed) return;
    if (phase === 'espera' || phase === 'beliscada') {
      // Um toque logo depois de lançar é sobra da conversa, não uma puxada
      if (clock > 500) finish('cedo');
      return;
    }
    if (phase === 'fisgada') {
      playReelHit(0);
      fight.hidden = false;
      clock = 0;
      placeZone();
      renderCount();
      setPhase('luta', 'Fisgou! Puxe quando a marca passar pela faixa.');
      return;
    }
    if (mark >= zoneStart && mark <= zoneStart + rules.zone) {
      hits += 1;
      playReelHit(hits);
      if (hits >= rules.hits) {
        finish('pegou');
        return;
      }
      text.textContent = 'Boa! Continue puxando.';
      placeZone();
    } else {
      misses += 1;
      playReelMiss();
      if (misses >= MAX_MISSES) {
        finish('escapou');
        return;
      }
      text.textContent = 'A linha escorregou. Espere a faixa!';
    }
    renderCount();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Nada do mapa responde durante a pesca; Tab continua servindo para os botões
    if (e.key === 'Tab') return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      finish('desistiu');
      return;
    }
    if (!['e', 'E', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (document.activeElement === el('[data-quit]') && e.key !== 'e' && e.key !== 'E') finish('desistiu');
    else pull();
  };

  const tick = (now: number): void => {
    if (closed) return;
    // Aba escondida não conta como tempo
    clock += last < 0 ? 0 : Math.min(60, now - last);
    last = now;
    if (phase === 'espera' && nibbleAt > 0 && clock >= nibbleAt && clock < nibbleAt + 350) {
      playNibble();
      setPhase('beliscada', 'Alguma coisa beliscou… calma.');
    } else if (phase === 'beliscada' && clock >= nibbleAt + 350) {
      setPhase('espera', 'Alguma coisa beliscou… calma.');
    } else if (phase === 'espera' && clock >= biteAt) {
      clock = 0;
      playFishBite();
      setPhase('fisgada', 'Agora! Puxe!');
    } else if (phase === 'fisgada' && clock > rules.hookMs) {
      finish('tarde');
      return;
    } else if (phase === 'luta') {
      const turn = (clock / rules.sweepMs) % 2;
      mark = turn < 1 ? turn : 2 - turn;
      markEl.style.left = `${mark * 100}%`;
    }
    frame = requestAnimationFrame(tick);
  };

  // O toque vale ao encostar, não ao soltar
  el('[data-pull]').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pull();
  });
  el('[data-quit]').addEventListener('click', () => finish('desistiu'));
  window.addEventListener('keydown', onKey, true);
  playCast();
  setPhase('espera', 'Linha na água. Espere a boia afundar…');
  frame = requestAnimationFrame(tick);
}
