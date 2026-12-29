/**
 * Cores e frase da cena de invocação dos monstros chefes (`summonScene.ts`).
 * Puro (sem dependência de DOM) — compatível com `node --experimental-strip-types`.
 */

export interface BossSummonConfig {
  cardId: number;
  tagline: string;
  primaryColor: string;
  /** Tom claro, usado no brilho e na luz */
  lightColor: string;
}

export const BOSS_SUMMONS: Record<number, BossSummonConfig> = {
  46986415: {
    cardId: 46986415,
    tagline: 'O mago supremo em ataque e defesa!',
    primaryColor: '#d946ef',
    lightColor: '#f0c4ff',
  },
  89631140: {
    cardId: 89631140,
    tagline: 'Um dragão lendário que traz a destruição!',
    primaryColor: '#60a5fa',
    lightColor: '#e0f2fe',
  },
  74677427: {
    cardId: 74677427,
    tagline: 'Chamas sombrias que trazem potencial ilimitado!',
    primaryColor: '#ef4444',
    lightColor: '#ffc36b',
  },
  70781055: {
    cardId: 70781055,
    tagline: 'O trovão das trevas responde ao chamado!',
    primaryColor: '#a855f7',
    lightColor: '#fde047',
  },
  77585513: {
    cardId: 77585513,
    tagline: 'Todas as Armadilhas são silenciadas!',
    primaryColor: '#22d3ee',
    lightColor: '#b8f4ff',
  },
  70095155: {
    cardId: 70095155,
    tagline: 'Energia mecânica pronta para o avanço!',
    primaryColor: '#38bdf8',
    lightColor: '#dcefff',
  },
  38033123: {
    cardId: 38033123,
    tagline: 'O legado arcano brilha no campo!',
    primaryColor: '#f472b6',
    lightColor: '#ffe27a',
  },
  78193832: {
    cardId: 78193832,
    tagline: 'A lâmina lendária contra os dragões!',
    primaryColor: '#f59e0b',
    lightColor: '#fef08a',
  },
};

export function getBossSummonConfig(cardId: number): BossSummonConfig | null {
  return BOSS_SUMMONS[cardId] ?? null;
}
