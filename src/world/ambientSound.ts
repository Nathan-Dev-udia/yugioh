/**
 * Som ambiente do mapa, gerado por Web Audio (sem arquivos): vento, folhagem,
 * água por perto, passarinhos e passos conforme o chão.
 */
import { getAudioContext, isSoundMuted, volumeGain } from '../duel/sound.ts';
import type { BiomeId } from './pixelTiles.ts';
import type { TownMapDef } from './townMaps.ts';

export type Surface = 'grama' | 'terra' | 'areia' | 'madeira' | 'pedra' | 'neve';

/** Volumes gerais, num lugar só para facilitar o ajuste */
const VOLUME = { vento: 0.09, folhas: 0.014, agua: 0.24, passos: 0.7, passaros: 0.018 };
/** Distância, em tiles, até onde a água é ouvida */
const WATER_RANGE = 11;

const GRASS_SURFACE: Partial<Record<BiomeId, Surface>> = {
  snow: 'neve',
  desert: 'areia',
  steel: 'pedra',
  volcano: 'terra',
  shadow: 'terra',
};
const LEAFY: BiomeId[] = ['grass', 'forest', 'mystic', 'coast', 'tournament'];

export function surfaceAt(ch: string, biome: BiomeId): Surface {
  if (ch === 'B' || ch === 'k' || ch === 'm') return 'madeira';
  if (ch === 'a') return 'areia';
  if (ch === '=') return 'pedra';
  if (ch === ':' || ch === 'E') return biome === 'steel' ? 'pedra' : biome === 'snow' ? 'neve' : 'terra';
  return GRASS_SURFACE[biome] ?? 'grama';
}

interface Grain {
  /** Atraso, ataque e duração em segundos */
  at: number;
  attack: number;
  length: number;
  filter: BiquadFilterType;
  freq: number;
  q: number;
  volume: number;
}

/** Cada passo é uma soma de grãos curtos de ruído filtrado. */
const STEPS: Record<Surface, Grain[]> = {
  grama: [
    { at: 0, attack: 0.012, length: 0.09, filter: 'bandpass', freq: 3200, q: 0.7, volume: 0.14 },
    { at: 0.035, attack: 0.006, length: 0.05, filter: 'highpass', freq: 5200, q: 0.5, volume: 0.07 },
    { at: 0.07, attack: 0.006, length: 0.05, filter: 'bandpass', freq: 4300, q: 1.2, volume: 0.08 },
  ],
  terra: [
    { at: 0, attack: 0.004, length: 0.07, filter: 'lowpass', freq: 420, q: 0.8, volume: 0.34 },
    { at: 0.018, attack: 0.004, length: 0.05, filter: 'bandpass', freq: 1900, q: 0.9, volume: 0.07 },
  ],
  areia: [
    { at: 0, attack: 0.03, length: 0.13, filter: 'bandpass', freq: 1500, q: 0.6, volume: 0.16 },
    { at: 0.05, attack: 0.025, length: 0.09, filter: 'bandpass', freq: 2600, q: 0.8, volume: 0.07 },
  ],
  madeira: [
    { at: 0, attack: 0.002, length: 0.09, filter: 'bandpass', freq: 210, q: 5, volume: 0.95 },
    { at: 0, attack: 0.002, length: 0.03, filter: 'bandpass', freq: 950, q: 2, volume: 0.16 },
  ],
  pedra: [
    { at: 0, attack: 0.002, length: 0.035, filter: 'bandpass', freq: 1500, q: 2, volume: 0.24 },
    { at: 0, attack: 0.003, length: 0.05, filter: 'lowpass', freq: 380, q: 0.8, volume: 0.2 },
  ],
  neve: [
    { at: 0, attack: 0.02, length: 0.1, filter: 'bandpass', freq: 900, q: 1.4, volume: 0.24 },
    { at: 0.04, attack: 0.01, length: 0.07, filter: 'bandpass', freq: 2300, q: 1.6, volume: 0.12 },
  ],
};

interface Layer {
  gain: GainNode;
  filter: BiquadFilterNode;
}

/** Taxa fixa: na taxa da placa de som, o timbre mudaria de um computador para outro */
const NOISE_RATE = 48000;

/** Ruído rosado em laço; as pontas se cruzam para a emenda não estalar. */
function makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(NOISE_RATE * seconds);
  const fade = Math.floor(NOISE_RATE * 0.25);
  const raw = new Float32Array(length + fade);
  let [b0, b1, b2] = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    raw[i] = (b0 + b1 + b2 + white * 0.1848) * 0.25;
  }
  const buffer = ctx.createBuffer(1, length, NOISE_RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const t = i / fade;
    data[i] = t < 1 ? raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t) : raw[i];
  }
  return buffer;
}

export class AmbientSound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private wind!: Layer;
  private leaves!: Layer;
  private water!: Layer;
  private waterPan!: StereoPannerNode;
  private town: TownMapDef | null = null;
  private waterCells: { x: number; y: number }[] = [];
  private nextUpdate = 0;
  private gust = 0.4;
  private gustTarget = 0.4;
  private nextGust = 0;
  private nextBird = 0;

  constructor() {
    // O navegador só libera áudio depois da primeira tecla ou clique
    const start = (): void => {
      if (this.start()) {
        window.removeEventListener('keydown', start);
        window.removeEventListener('pointerdown', start);
      }
    };
    window.addEventListener('keydown', start);
    window.addEventListener('pointerdown', start);
  }

  private start(): boolean {
    if (this.ctx) return true;
    const ctx = getAudioContext();
    if (!ctx) return false;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.noise = makeNoise(ctx, 7);
    this.waterPan = ctx.createStereoPanner();
    this.waterPan.connect(this.master);
    this.wind = this.addLayer('bandpass', 500, this.master, 1);
    this.leaves = this.addLayer('bandpass', 4200, this.master, 1.13);
    this.water = this.addLayer('bandpass', 900, this.waterPan, 0.87);
    this.nextBird = ctx.currentTime + 4;
    return true;
  }

  private addLayer(type: BiquadFilterType, freq: number, output: AudioNode, rate: number): Layer {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    // Faixa larga: mantém o corpo do som sem os graves que caixas pequenas não tocam
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    source.start(0, Math.random() * 6);
    return { gain, filter };
  }

  /** Chamar a cada quadro com o mapa atual e a posição do jogador. */
  public update(town: TownMapDef, px: number, py: number, night = false): void {
    const { ctx } = this;
    if (town !== this.town) {
      this.town = town;
      this.waterCells = town.grid.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '~' ? [{ x, y }] : [])));
    }
    if (!ctx || ctx.currentTime < this.nextUpdate) return;
    const now = ctx.currentTime;
    this.nextUpdate = now + 0.1;
    const glide = (param: AudioParam, value: number, time = 0.4): void => {
      param.setTargetAtTime(value, now, time);
    };

    const audible = !isSoundMuted();
    glide(this.master.gain, audible ? volumeGain('ambiente') : 0, 0.15);
    if (!audible) return;

    // Vento em rajadas; a folhagem acompanha
    if (now >= this.nextGust) {
      this.gustTarget = 0.15 + Math.random() * 0.85;
      this.nextGust = now + 2.5 + Math.random() * 4;
    }
    this.gust += (this.gustTarget - this.gust) * 0.06;
    const indoors = town.scene?.interior !== undefined;
    const windy = indoors ? 0 : town.biome === 'snow' || town.biome === 'desert' ? 1.6 : 1;
    const leafy = !indoors && LEAFY.includes(town.biome) ? (town.biome === 'forest' ? 1.5 : 1) : 0;
    glide(this.wind.gain.gain, VOLUME.vento * windy * (0.35 + this.gust));
    glide(this.wind.filter.frequency, 380 + this.gust * 520);
    glide(this.leaves.gain.gain, VOLUME.folhas * leafy * this.gust * this.gust * 2);

    this.updateWater(town.biome, px, py, now, glide);

    if (now >= this.nextBird) {
      this.nextBird = now + 5 + Math.random() * 9;
      if (leafy && night) this.playCricket();
      else if (leafy) this.playBird();
    }
  }

  private updateWater(
    biome: BiomeId, px: number, py: number, now: number, glide: (param: AudioParam, value: number, time?: number) => void,
  ): void {
    let nearest = Infinity;
    let side = 0;
    for (const cell of this.waterCells) {
      const distance = Math.hypot(cell.x - px, cell.y - py);
      if (distance < nearest) {
        nearest = distance;
        side = cell.x - px;
      }
    }
    const closeness = Math.max(0, 1 - Math.max(0, nearest - 1) / WATER_RANGE);
    // Muita água = mar, com ondas; pouca = lago ou córrego, mais constante e baixo
    const isSea = this.waterCells.length > 60 && !this.town?.scene?.rio;
    const swell = isSea ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((now * Math.PI * 2) / 6.5)) ** 2 : 0.4;
    const bright = biome === 'volcano' ? 160 : isSea ? 550 + swell * 950 : 1300;
    glide(this.water.gain.gain, VOLUME.agua * closeness * closeness * swell, 0.3);
    glide(this.water.filter.frequency, bright, 0.3);
    glide(this.waterPan.pan, Math.max(-0.7, Math.min(0.7, side / 8)));
  }

  /** Grilo: três ou quatro trinados iguais, bem agudos e baixinhos */
  private playCricket(): void {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);
    const pitch = 4100 + Math.random() * 500;
    const calls = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < calls * 4; i++) {
      const at = ctx.currentTime + 0.05 + Math.floor(i / 4) * 0.42 + (i % 4) * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = pitch;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(VOLUME.passaros * 0.5, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
      osc.connect(gain).connect(pan);
      osc.start(at);
      osc.stop(at + 0.04);
    }
  }

  private playBird(): void {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);
    const base = 2300 + Math.random() * 1300;
    const notes = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const at = ctx.currentTime + 0.05 + i * (0.12 + Math.random() * 0.05);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(base * (1 + Math.random() * 0.15), at);
      osc.frequency.exponentialRampToValueAtTime(base * (0.8 + Math.random() * 0.5), at + 0.08);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(VOLUME.passaros, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      osc.connect(gain).connect(pan);
      osc.start(at);
      osc.stop(at + 0.1);
    }
  }

  public step(surface: Surface): void {
    const { ctx } = this;
    if (!ctx || isSoundMuted()) return;
    // Pequena variação para os passos não soarem como metrônomo
    const pitch = 0.88 + Math.random() * 0.24;
    const force = 0.8 + Math.random() * 0.35;
    for (const grain of STEPS[surface]) {
      const at = ctx.currentTime + 0.01 + grain.at;
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = grain.filter;
      filter.frequency.value = grain.freq * pitch;
      filter.Q.value = grain.q;
      const gain = ctx.createGain();
      // Zerado desde já: sem isso o começo do grão pode sair em volume cheio e estalar
      gain.gain.value = 0;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(grain.volume * force * VOLUME.passos, at + grain.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + grain.attack + grain.length);
      source.connect(filter).connect(gain).connect(this.master);
      source.start(at, Math.random() * 6);
      source.stop(at + grain.attack + grain.length + 0.02);
    }
  }

  /** Silencia com a aba escondida e volta quando ela reaparece. */
  public setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }
}
