/**
 * Toca a trilha com transição suave entre faixas e laço sem buraco.
 * Obedece ao mesmo botão de som dos efeitos e pausa com a aba escondida.
 */
import { isSoundMuted, volumeGain } from '../duel/sound.ts';
import { isLeaving } from './curtain.ts';
import { TRACKS, type MusicTrack, type TrackId } from './musicData.ts';

const FADE_IN = 1.5;
/** Saída curta, para duas músicas não brigarem na troca */
const FADE_OUT = 0.6;

interface Voice {
  track: MusicTrack;
  audio: HTMLAudioElement;
  /** 0 a 1, antes do volume da faixa */
  level: number;
  /** Próxima volta do laço, já carregando para entrar na hora certa */
  next: HTMLAudioElement | null;
  handedOver: boolean;
  failed: boolean;
}

export class MusicPlayer {
  private wanted: MusicTrack | null = null;
  private voices: Voice[] = [];
  /** O navegador recusou tocar antes da primeira tecla ou clique */
  private blocked = false;
  private lastTick = performance.now();

  constructor() {
    const unblock = (): void => {
      this.blocked = false;
    };
    window.addEventListener('keydown', unblock);
    window.addEventListener('pointerdown', unblock);
    window.setInterval(() => this.tick(), 50);
  }

  /** Pode ser chamado a cada quadro: só age quando a faixa muda. */
  public play(id: TrackId | null): void {
    this.wanted = id ? TRACKS[id] : null;
  }

  private addVoice(track: MusicTrack, level: number, audio = new Audio(track.file)): void {
    this.voices.push({ track, audio, level, next: null, handedOver: false, failed: false });
  }

  private tick(): void {
    const now = performance.now();
    const elapsed = (now - this.lastTick) / 1000;
    this.lastTick = now;
    const silent = isSoundMuted() || document.hidden || isLeaving();
    const { wanted } = this;

    if (wanted && !silent && !this.voices.some((v) => v.track === wanted)) {
      this.addVoice(wanted, wanted.once ? 1 : 0);
    }

    for (const voice of [...this.voices]) {
      const { audio, track } = voice;
      const active = track === wanted;
      if (active && !silent && audio.paused && !audio.ended) this.startAudio(voice);
      // Enquanto o navegador não libera, o volume espera para a entrada ser suave
      if (!audio.paused || !active) {
        const next = voice.level + (active && !silent ? elapsed / FADE_IN : -elapsed / FADE_OUT);
        voice.level = Math.max(0, Math.min(1, next));
      }
      audio.volume = Math.min(1, voice.level * track.volume * volumeGain('musica'));
      if (voice.level === 0 && (silent || !active)) audio.pause();

      if (active && !audio.paused && !voice.handedOver && track.loopAt !== undefined) {
        this.prepareLoop(voice, track.loopAt - audio.currentTime);
      }
    }
    // A vinheta que terminou fica guardada, senão começaria de novo
    this.voices = this.voices.filter((v) =>
      v.track === wanted ? !v.audio.ended || v.track.once : !v.audio.ended && v.level > 0,
    );
  }

  /** O relógio de 50 ms é grosso demais para o ritmo: o instante final vai num timer próprio. */
  private prepareLoop(voice: Voice, secondsLeft: number): void {
    if (secondsLeft < 5) voice.next ??= new Audio(voice.track.file);
    if (secondsLeft > 0.08) return;
    voice.handedOver = true;
    window.setTimeout(() => {
      if (this.wanted !== voice.track) return;
      this.addVoice(voice.track, voice.level, voice.next ?? undefined);
      this.tick();
    }, Math.max(0, secondsLeft * 1000));
  }

  private startAudio(voice: Voice): void {
    if (this.blocked || voice.failed) return;
    voice.audio.play().catch((error: unknown) => {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError') this.blocked = true;
      else if (name !== 'AbortError') voice.failed = true;
    });
  }
}
