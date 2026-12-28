/**
 * Configuração das animações 2.5D de invocação dos 8 monstros chefes/icônicos.
 * Puro (sem dependência de DOM) — compatível com `node --experimental-strip-types`.
 */

export interface BossSummonConfig {
  cardId: number;
  title: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  motif: 'arcane' | 'light' | 'flame' | 'thunder' | 'psychic' | 'cyber' | 'star' | 'blade';
}

export const BOSS_SUMMONS: Record<number, BossSummonConfig> = {
  46986415: {
    cardId: 46986415,
    title: 'MAGO NEGRO',
    tagline: 'O mago supremo em ataque e defesa!',
    primaryColor: '#d946ef',
    secondaryColor: '#7e22ce',
    glowColor: 'rgba(217, 70, 239, 0.72)',
    motif: 'arcane',
  },
  89631140: {
    cardId: 89631140,
    title: 'DRAGÃO BRANCO DE OLHOS AZUIS',
    tagline: 'Um dragão lendário que traz a destruição!',
    primaryColor: '#60a5fa',
    secondaryColor: '#e0f2fe',
    glowColor: 'rgba(96, 165, 250, 0.78)',
    motif: 'light',
  },
  74677427: {
    cardId: 74677427,
    title: 'DRAGÃO NEGRO DE OLHOS VERMELHOS',
    tagline: 'Chamas sombrias que trazem potencial ilimitado!',
    primaryColor: '#ef4444',
    secondaryColor: '#7f1d1d',
    glowColor: 'rgba(239, 68, 68, 0.74)',
    motif: 'flame',
  },
  70781055: {
    cardId: 70781055,
    title: 'CAVEIRA INVOCADA',
    tagline: 'O trovão das trevas responde ao chamado!',
    primaryColor: '#a855f7',
    secondaryColor: '#fde047',
    glowColor: 'rgba(168, 85, 247, 0.76)',
    motif: 'thunder',
  },
  77585513: {
    cardId: 77585513,
    title: 'JINZO',
    tagline: 'Todas as Armadilhas são silenciadas!',
    primaryColor: '#22d3ee',
    secondaryColor: '#0e7490',
    glowColor: 'rgba(34, 211, 238, 0.74)',
    motif: 'psychic',
  },
  70095155: {
    cardId: 70095155,
    title: 'DRAGÃO CIBERNÉTICO',
    tagline: 'Energia mecânica pronta para o avanço!',
    primaryColor: '#38bdf8',
    secondaryColor: '#94a3b8',
    glowColor: 'rgba(56, 189, 248, 0.76)',
    motif: 'cyber',
  },
  38033123: {
    cardId: 38033123,
    title: 'PEQUENA MAGA NEGRA',
    tagline: 'O legado arcano brilha no campo!',
    primaryColor: '#f472b6',
    secondaryColor: '#facc15',
    glowColor: 'rgba(244, 114, 182, 0.76)',
    motif: 'star',
  },
  78193832: {
    cardId: 78193832,
    title: 'BLADER NOTÁVEL',
    tagline: 'A lâmina lendária contra os dragões!',
    primaryColor: '#f59e0b',
    secondaryColor: '#fef08a',
    glowColor: 'rgba(245, 158, 11, 0.76)',
    motif: 'blade',
  },
};

export function getBossSummonConfig(cardId: number): BossSummonConfig | null {
  return BOSS_SUMMONS[cardId] ?? null;
}
