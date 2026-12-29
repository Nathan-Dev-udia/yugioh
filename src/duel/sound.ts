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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  } catch {
    // silencia erros de áudio
  }
}

export function playClick(): void {
  tone(620, 480, 0.045, 'sine', 0.045);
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

export function playBossSummon(): void {
  // Acorde grave dramático + ascensão brilhante + impacto final
  tone(110, 146.8, 0.55, 'sawtooth', 0.06, 0);
  tone(164.8, 220, 0.5, 'triangle', 0.065, 0.04);
  noiseBurst(0.28, 760, 0.055, 0.06);
  const rise = [293.7, 369.9, 440, 587.3, 880];
  rise.forEach((freq, idx) => {
    tone(freq, freq * 1.015, idx === rise.length - 1 ? 0.62 : 0.2, 'triangle', 0.068, 0.14 + idx * 0.095);
  });
  tone(130.8, 98, 0.48, 'sawtooth', 0.05, 0.58);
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
