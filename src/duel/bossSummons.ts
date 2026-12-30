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
  23995346: {
    cardId: 23995346,
    tagline: 'Três dragões lendários fundidos no poder absoluto!',
    primaryColor: '#38bdf8',
    lightColor: '#e0f2fe',
  },
  10000020: {
    cardId: 10000020,
    tagline: 'O Deus Egípcio dos céus rasga as nuvens!',
    primaryColor: '#ef4444',
    lightColor: '#bae6fd',
  },
  10000000: {
    cardId: 10000000,
    tagline: 'A fúria absoluta do Deus Egípcio estremece a terra!',
    primaryColor: '#3b82f6',
    lightColor: '#fde047',
  },
  10000010: {
    cardId: 10000010,
    tagline: 'Das chamas solares desperta o Deus Supremo!',
    primaryColor: '#f59e0b',
    lightColor: '#fef08a',
  },
  33396948: {
    cardId: 33396948,
    tagline: 'As cinco peças se unem — Exodia, Obliterar!',
    primaryColor: '#eab308',
    lightColor: '#fef9c3',
  },
  30208479: {
    cardId: 30208479,
    tagline: 'Do ritual proibido nasce o mestre do caos!',
    primaryColor: '#9333ea',
    lightColor: '#e9d5ff',
  },
  98502113: {
    cardId: 98502113,
    tagline: 'Magia e lâmina fundidas no cavaleiro supremo!',
    primaryColor: '#8b5cf6',
    lightColor: '#ddd6fe',
  },
  53347303: {
    cardId: 53347303,
    tagline: 'A luz suprema dos dragões brilha no campo!',
    primaryColor: '#38bdf8',
    lightColor: '#fef08a',
  },
  5405694: {
    cardId: 5405694,
    tagline: 'A espada do caos corta as trevas em chamas!',
    primaryColor: '#f59e0b',
    lightColor: '#bae6fd',
  },
  6368038: {
    cardId: 6368038,
    tagline: 'A lança espiral avança sem piedade!',
    primaryColor: '#ea580c',
    lightColor: '#fef08a',
  },
  41462083: {
    cardId: 41462083,
    tagline: 'Mil anos de poder ardem em um só sopro!',
    primaryColor: '#f97316',
    lightColor: '#fef08a',
  },
  71625222: {
    cardId: 71625222,
    tagline: 'A roleta do tempo gira — Magia do Tempo!',
    primaryColor: '#06b6d4',
    lightColor: '#fef08a',
  },
};

export function getBossSummonConfig(cardId: number): BossSummonConfig | null {
  return BOSS_SUMMONS[cardId] ?? null;
}
