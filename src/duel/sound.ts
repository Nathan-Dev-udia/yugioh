/**
 * Efeitos sonoros procedurais via Web Audio API (sem arquivos externos).
 * Uso exclusivo na camada de UI. O som ambiente do mapa fica em `src/world/ambientSound.ts`.
 */

const STORAGE_KEY = 'yugi_sound_muted';

let audioCtx: AudioContext | null = null;
let mutedCache: boolean | null = null;

function readMutedFromStorage(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isSoundMuted(): boolean {
  if (mutedCache === null) {
    mutedCache = readMutedFromStorage();
  }
  return mutedCache;
}

export function toggleSoundMuted(): boolean {
  const next = !isSoundMuted();
  mutedCache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    // ignora falha de armazenamento
  }
  if (!next) {
    playClick();
  }
  return next;
}

export type VolumeKind = 'musica' | 'efeitos' | 'ambiente';
export const VOLUME_MAX = 10;
/** Ponto em que cada som toca no volume em que foi mixado; acima disso é reforço */
const VOLUME_DEFAULT = 7;
const VOLUME_KEY = 'yugi_volumes';

let volumes: Record<VolumeKind, number> | null = null;
let effectsGain: GainNode | null = null;

function readVolumes(): Record<VolumeKind, number> {
  let saved: Partial<Record<VolumeKind, number>> = {};
  try {
    saved = (JSON.parse(window.localStorage.getItem(VOLUME_KEY) ?? '{}') as typeof saved | null) ?? {};
  } catch {
    // volumes inválidos: fica o padrão
  }
  const read = (kind: VolumeKind): number => {
    const value = saved[kind];
    return typeof value === 'number' && value >= 0 && value <= VOLUME_MAX ? Math.round(value) : VOLUME_DEFAULT;
  };
  return { musica: read('musica'), efeitos: read('efeitos'), ambiente: read('ambiente') };
}

/** De 0 a 10, como aparece nas opções */
export function getVolume(kind: VolumeKind): number {
  volumes ??= readVolumes();
  return volumes[kind];
}

/** Multiplicador para aplicar no som; 1 no volume padrão */
export function volumeGain(kind: VolumeKind): number {
  return getVolume(kind) / VOLUME_DEFAULT;
}

export function setVolume(kind: VolumeKind, value: number): void {
  volumes = { ...(volumes ?? readVolumes()), [kind]: Math.max(0, Math.min(VOLUME_MAX, Math.round(value))) };
  if (effectsGain) effectsGain.gain.value = volumeGain('efeitos');
  try {
    window.localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes));
  } catch {
    // ignora falha de armazenamento
  }
}

export function resetVolumes(): void {
  for (const kind of ['musica', 'efeitos', 'ambiente'] as const) setVolume(kind, VOLUME_DEFAULT);
}

function effectsOutput(ctx: AudioContext): GainNode {
  if (!effectsGain) {
    effectsGain = ctx.createGain();
    effectsGain.gain.value = volumeGain('efeitos');
    effectsGain.connect(ctx.destination);
  }
  return effectsGain;
}

/** Contexto de áudio compartilhado; `null` com o som desligado ou sem suporte. */
export function getAudioContext(): AudioContext | null {
  if (isSoundMuted()) return null;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  delay = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(effectsOutput(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // silencia erros de áudio
  }
}

function noiseBurst(duration: number, filterFreq: number, volume = 0.05, delay = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(effectsOutput(ctx));
    source.start(now);
    source.stop(now + duration + 0.02);
  } catch {
    // silencia erros de áudio
  }
}

export function playClick(): void {
  tone(620, 480, 0.045, 'sine', 0.045);
}

/** Carta deslizando: passar por uma opção do menu */
export function playMenuMove(): void {
  noiseBurst(0.035, 3200, 0.03);
  tone(880, 990, 0.05, 'square', 0.014);
}

export function playMenuSelect(): void {
  tone(660, 660, 0.07, 'square', 0.022);
  tone(988, 988, 0.13, 'square', 0.022, 0.065);
}

export function playMenuBack(): void {
  tone(740, 740, 0.06, 'square', 0.02);
  tone(494, 494, 0.11, 'square', 0.02, 0.06);
}

/** Começar ou continuar a aventura */
export function playGameStart(): void {
  [523, 659, 784, 1047].forEach((n, i) => tone(n, n, i === 3 ? 0.42 : 0.1, 'square', 0.022, i * 0.08));
  noiseBurst(0.3, 2600, 0.03, 0.24);
}

/** Item importante recebido */
export function playItemGet(): void {
  [392, 523, 659, 784, 1047].forEach((n, i) => tone(n, n, i === 4 ? 0.6 : 0.12, 'triangle', 0.075, i * 0.1));
}

/** Pesca: linha lançada e boia caindo na água */
export function playCast(): void {
  noiseBurst(0.22, 2600, 0.03);
  tone(300, 130, 0.12, 'sine', 0.06, 0.3);
  noiseBurst(0.14, 900, 0.04, 0.3);
}

export function playNibble(): void {
  tone(240, 170, 0.07, 'sine', 0.05);
}

export function playFishBite(): void {
  tone(880, 880, 0.08, 'square', 0.03);
  tone(1175, 1175, 0.14, 'square', 0.03, 0.09);
  noiseBurst(0.2, 800, 0.05);
}

export function playReelHit(step: number): void {
  const n = 440 * 1.19 ** step;
  tone(n, n * 1.06, 0.1, 'triangle', 0.07);
  noiseBurst(0.07, 3000, 0.02);
}

export function playReelMiss(): void {
  tone(200, 130, 0.16, 'square', 0.03);
}

export function playFishEscape(): void {
  noiseBurst(0.25, 700, 0.05);
  tone(392, 262, 0.28, 'triangle', 0.05, 0.05);
}

export function playDraw(): void {
  noiseBurst(0.11, 1800, 0.05);
  tone(420, 680, 0.09, 'triangle', 0.035);
}

export function playSummon(): void {
  tone(330, 520, 0.14, 'triangle', 0.075);
  tone(520, 780, 0.18, 'sine', 0.07, 0.07);
}

export function playSet(): void {
  noiseBurst(0.07, 900, 0.06);
  tone(190, 120, 0.09, 'triangle', 0.06);
}

export function playSpell(): void {
  tone(523, 659, 0.13, 'sine', 0.06, 0);
  tone(659, 784, 0.13, 'sine', 0.06, 0.06);
  tone(784, 1046, 0.22, 'sine', 0.065, 0.12);
}

export function playTrap(): void {
  tone(220, 390, 0.12, 'sawtooth', 0.055, 0);
  tone(440, 260, 0.18, 'sawtooth', 0.055, 0.08);
}

export function playAttack(): void {
  noiseBurst(0.16, 1200, 0.085);
  tone(360, 95, 0.18, 'sawtooth', 0.08);
}

export function playToGraveyard(): void {
  tone(340, 140, 0.24, 'triangle', 0.06);
  noiseBurst(0.16, 650, 0.035, 0.04);
}

export function playDamage(): void {
  tone(180, 65, 0.26, 'sawtooth', 0.085);
  tone(110, 55, 0.28, 'square', 0.045, 0.03);
}

export function playPhase(): void {
  tone(540, 720, 0.085, 'sine', 0.05);
}

export function playVictory(): void {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => {
    tone(n, n, i === notes.length - 1 ? 0.36 : 0.14, 'triangle', 0.075, i * 0.11);
  });
}

export function playDefeat(): void {
  const notes = [392, 349, 311, 220];
  notes.forEach((n, i) => {
    tone(n, n * 0.96, i === notes.length - 1 ? 0.42 : 0.18, 'sawtooth', 0.055, i * 0.13);
  });
}

/** Cena de invocação: a carta vira e a luz começa a subir. */
export function playSceneFlip(): void {
  noiseBurst(0.09, 2400, 0.05);
  tone(330, 494, 0.12, 'square', 0.03);
  tone(110, 440, 0.6, 'triangle', 0.06, 0.05);
}

/** Cena de invocação: o monstro aparece. */
export function playSceneReveal(): void {
  noiseBurst(0.35, 420, 0.1);
  tone(130, 49, 0.5, 'sawtooth', 0.07);
  [293.7, 440, 587.3].forEach((f, i) => tone(f, f, 0.5 - i * 0.08, 'triangle', 0.055, 0.05 + i * 0.07));
}

/** Golpe do monstro que tem sprite. */
export function playMonsterStrike(): void {
  tone(880, 160, 0.32, 'sawtooth', 0.055);
  noiseBurst(0.42, 900, 0.09, 0.03);
  tone(98, 45, 0.45, 'square', 0.05, 0.08);
}

export function playDuelStart(): void {
  // Impacto rápido de abertura para o splash "DUELO!"
  noiseBurst(0.18, 1500, 0.075, 0);
  tone(196, 130.8, 0.22, 'sawtooth', 0.07, 0);
  tone(392, 587.3, 0.18, 'triangle', 0.065, 0.06);
  tone(784, 784, 0.34, 'triangle', 0.07, 0.14);
}

/** Papel laminado rasgando: estalos curtos que sobem de tom. */
export function playPackTear(): void {
  for (let i = 0; i < 7; i++) noiseBurst(0.07, 1300 + i * 420, 0.09, i * 0.045);
  noiseBurst(0.3, 900, 0.07, 0.32);
}

export function playCardFlip(): void {
  noiseBurst(0.06, 2300, 0.05);
  tone(420, 640, 0.06, 'triangle', 0.035);
}

/** Tensão crescente enquanto a carta treme. */
export function playRarityCharge(seconds: number): void {
  tone(90, 360, seconds, 'sawtooth', 0.035);
  const ticks = Math.round(seconds * 11);
  for (let i = 0; i < ticks; i++) {
    const pitch = 420 + (i / ticks) * 620;
    tone(pitch, pitch, 0.05, 'square', 0.022, (i / ticks) * seconds);
  }
}

export function playRarityReveal(rarity: 'comum' | 'rara' | 'super' | 'ultra'): void {
  if (rarity === 'comum') return;
  const arpeggio = {
    rara: [784, 1175],
    super: [587, 740, 880, 1175],
    ultra: [523, 659, 784, 1047, 1319, 1568],
  }[rarity];
  arpeggio.forEach((note, i) => {
    tone(note, note, i === arpeggio.length - 1 ? 0.6 : 0.13, 'triangle', 0.075, i * 0.075);
  });
  if (rarity !== 'ultra') return;
  // Impacto + acorde sustentado + brilho agudo
  tone(130, 55, 0.5, 'sawtooth', 0.09);
  noiseBurst(0.5, 5200, 0.06);
  for (const note of [523, 659, 784, 1047]) tone(note, note, 1.5, 'triangle', 0.045, 0.45);
  for (let i = 0; i < 6; i++) tone(2093 + i * 180, 2093 + i * 180, 0.12, 'sine', 0.025, 0.6 + i * 0.09);
}
