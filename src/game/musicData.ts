/**
 * Trilha sonora: quais faixas existem e onde cada uma toca (sem DOM).
 * Para incluir uma música: ponha o MP3 em `public/assets/musicas/` e cadastre em `TRACKS`.
 */
import type { NpcDuelistDef } from '../duel/npcs.ts';

export interface MusicTrack {
  file: string;
  /** Volume de 0 a 1 */
  volume: number;
  /** Segundo em que a faixa recomeça por cima do próprio final; sem isso, só ao terminar */
  loopAt?: number;
  /** Toca uma vez só, já em volume cheio (vinhetas) */
  once?: boolean;
}

export type TrackId =
  | 'menu' | 'abertura' | 'vila-porto' | 'rota' | 'bosque-lamina' | 'duelo-mundo' | 'duelo-campeonato' | 'duelo-final' | 'vitoria' | 'loja';

/** `loopAt` cai em compasso inteiro (medido pelo BPM), para o recomeço entrar no tempo. */
export const TRACKS: Record<TrackId, MusicTrack> = {
  // "Before the Great Journey", 90 BPM
  menu: { file: '/assets/musicas/menu.mp3', volume: 0.185, loopAt: 173.33 },
  // "Before the Kingdom Wakes", 80 BPM
  abertura: { file: '/assets/musicas/abertura.mp3', volume: 0.2, loopAt: 180 },
  // "Harbor at Daybreak", 90 BPM
  'vila-porto': { file: '/assets/musicas/vila-porto.mp3', volume: 0.22, loopAt: 173.33 },
  // "Path Through the Clover", 115 BPM
  rota: { file: '/assets/musicas/rota.mp3', volume: 0.2, loopAt: 169.04 },
  // "Morning in the Ironwood", 152 BPM
  'bosque-lamina': { file: '/assets/musicas/bosque-lamina.mp3', volume: 0.2, loopAt: 180 },
  // "Three Aces at Noon", 128 BPM (1,5 s de silêncio no começo do arquivo)
  'duelo-mundo': { file: '/assets/musicas/duelo-mundo.mp3', volume: 0.17, loopAt: 151.93 },
  // "The Winning Hand", 144 BPM
  'duelo-campeonato': { file: '/assets/musicas/duelo-campeonato.mp3', volume: 0.17, loopAt: 178.34 },
  // "The Last Card Drawn", 150 BPM
  'duelo-final': { file: '/assets/musicas/duelo-final.mp3', volume: 0.18, loopAt: 167.99 },
  // "Crown of the Victor", 1 min com final próprio
  vitoria: { file: '/assets/musicas/vitoria.mp3', volume: 0.2, once: true },
  // "The Cardboard Counter", 105,1 BPM: recomeça junto com o acorde final
  loja: { file: '/assets/musicas/loja.mp3', volume: 0.18, loopAt: 173.55 },
};

const ZONE_MUSIC: Record<string, TrackId> = {
  'porto-inicial': 'vila-porto',
  'loja-porto': 'loja',
  mirante: 'vila-porto',
  'casa-jogador': 'vila-porto',
  'casa-vizinha': 'vila-porto',
  'casa-praia': 'vila-porto',
  'cafe-porto': 'loja',
  'floresta-lamina': 'bosque-lamina',
};

export function zoneTrack(zoneId: string): TrackId | null {
  if (zoneId.startsWith('rota-')) return 'rota';
  return ZONE_MUSIC[zoneId] ?? null;
}

/** Mestres de Arena = campeonato; chefe = final; o resto (inclusive duelo livre) = mundo. */
export function duelTrack(npc: NpcDuelistDef | null): TrackId {
  if (npc?.isBoss) return 'duelo-final';
  return npc?.isGymLeader ? 'duelo-campeonato' : 'duelo-mundo';
}
