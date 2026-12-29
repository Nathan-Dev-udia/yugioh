/**
 * Dados da história principal: "A Liga dos Duelos e as Relíquias Perdidas".
 * Puro (sem DOM) — compatível com `node --experimental-strip-types`.
 */

import { hasDuelDisk, type SaveData } from '../game/progress.ts';

export interface RelicFragmentDef {
  badgeId: string;
  order: number;
  name: string;
  cityName: string;
  nodeId: string;
  masterName: string;
  color: string;
  lore: string;
}

export interface StoryPageDef {
  speaker: string;
  tag?: string;
  text: string;
}

export interface StoryEventDef {
  id: string;
  chapterTitle: string;
  zoneId: string;
  requiresBadges: number;
  requiresDefeatedNpc?: string;
  /** Deixa de acontecer a partir desta quantidade de insígnias */
  beforeBadges?: number;
  pages: StoryPageDef[];
  reward?: {
    dp?: number;
    cardIds?: number[];
    summaryText: string;
  };
}

export const RELIC_FRAGMENTS: RelicFragmentDef[] = [
  {
    badgeId: 'lamina',
    order: 1,
    name: 'Fragmento da Lâmina',
    cityName: 'Bosque da Lâmina',
    nodeId: 'floresta-lamina',
    masterName: 'Mestre Renan',
    color: '#3ec46d',
    lore: 'Forjado pelo juramento dos primeiros guerreiros da floresta antiga.',
  },
  {
    badgeId: 'arcana',
    order: 2,
    name: 'Fragmento Arcano',
    cityName: 'Torre Arcana',
    nodeId: 'torre-sombras',
    masterName: 'Mestre Helena',
    color: '#9b6bff',
    lore: 'Guarda os runas místicas que protegem o conhecimento dos magos.',
  },
  {
    badgeId: 'dragao',
    order: 3,
    name: 'Fragmento do Dragão',
    cityName: 'Pico dos Dragões',
    nodeId: 'pico-dragoes',
    masterName: 'Mestre Kaio',
    color: '#ff7b4a',
    lore: 'Aquecido pelo sopro ancestral dos dragões que cruzam o pico nevado.',
  },
  {
    badgeId: 'aco',
    order: 4,
    name: 'Fragmento de Aço',
    cityName: 'Cidadela de Ferro',
    nodeId: 'cidadela-ferro',
    masterName: 'Mestre Bruno',
    color: '#73b3ff',
    lore: 'Um núcleo mecânico perfeito capaz de silenciar armadilhas.',
  },
  {
    badgeId: 'ondas',
    order: 5,
    name: 'Fragmento das Ondas',
    cityName: 'Porto das Marés',
    nodeId: 'porto-mares',
    masterName: 'Mestre Marina',
    color: '#2dc8f0',
    lore: 'Cristalizado sob a luz do farol antigo que guia os navegadores.',
  },
  {
    badgeId: 'chama',
    order: 6,
    name: 'Fragmento da Chama',
    cityName: 'Cratera Rubra',
    nodeId: 'cratera-rubra',
    masterName: 'Mestre Dante',
    color: '#ef476f',
    lore: 'Brilha com o fogo inextinguível nascido no coração do vulcão.',
  },
  {
    badgeId: 'solar',
    order: 7,
    name: 'Fragmento Solar',
    cityName: 'Ruínas Douradas',
    nodeId: 'ruinas-douradas',
    masterName: 'Mestre Sofia',
    color: '#ffd166',
    lore: 'Relíquia dos antigos Monarcas que governavam o templo do deserto.',
  },
  {
    badgeId: 'eclipse',
    order: 8,
    name: 'Fragmento do Eclipse',
    cityName: 'Santuário do Eclipse',
    nodeId: 'santuario-sombrio',
    masterName: 'Mestre Malik',
    color: '#c77dff',
    lore: 'O oitavo e último selo que dissolve a barreira da Ilha da Liga.',
  },
];

export const STORY_EVENTS: StoryEventDef[] = [
  {
    id: 'primeira-manha',
    chapterTitle: 'Prólogo — O Dia da Partida',
    zoneId: 'casa-jogador',
    requiresBadges: 0,
    beforeBadges: 1,
    pages: [
      {
        speaker: 'Narrador',
        text: 'Hoje é o dia. A Liga dos Duelos espera por você do lado de fora desta porta.',
      },
      {
        speaker: 'Narrador',
        text: 'Antes de sair, dê uma olhada no computador, perto da cama: ali você arruma o deck, lê as notícias e treina as regras.',
      },
    ],
  },
  {
    id: 'intro-porto',
    chapterTitle: 'Prólogo — O Chamado da Liga',
    zoneId: 'porto-inicial',
    requiresBadges: 0,
    pages: [
      {
        speaker: 'Kuriboh',
        tag: 'Prólogo',
        text: '“Kuri-kuri!” Hoje começa a nossa grande jornada na Liga dos Duelos!',
      },
      {
        speaker: 'Narrador',
        tag: 'A Liga das Relíquias',
        text: 'Para entrar no Grande Torneio na Ilha Central, você precisa derrotar os 8 Mestres de Arena e reunir os 8 Fragmentos da Relíquia Milenar.',
      },
      {
        speaker: 'Narrador',
        tag: 'Ameaça',
        text: 'Rumores dizem que uma organização chamada Ordem das Sombras está roubando cartas raras pelas cidades. Siga ao norte pela Rota 1 até o Bosque da Lâmina!',
      },
      {
        speaker: 'Narrador',
        text: 'Mas ninguém duela sem um Disco de Duelo no braço. A Lina separou um para você: passe antes na Loja de Cartas, a casa com o letreiro de três cartas.',
      },
    ],
  },
  {
    id: 'act1-torre',
    chapterTitle: 'Ato I — Sombras na Torre',
    zoneId: 'torre-sombras',
    requiresBadges: 1,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato I',
        text: 'O ar da Torre Arcana está pesado. Figuras de manto escuro vigiam a escadaria principal.',
      },
      {
        speaker: 'Kuriboh',
        tag: 'Alerta',
        text: '“Kuri…!” Aquele é um Caçador das Sombras tentando roubar o Fragmento Arcano de Mestre Helena!',
      },
    ],
  },
  {
    id: 'act2-cidadela',
    chapterTitle: 'Ato II — O Plano de Órion',
    zoneId: 'cidadela-ferro',
    requiresBadges: 3,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato II',
        text: 'As transmissões da Cidadela de Ferro interceptaram uma mensagem secreta da Ordem das Sombras.',
      },
      {
        speaker: 'Atendente Lucas',
        tag: 'Investigação',
        text: '“O Líder Supremo Órion está na Ilha do Grande Torneio! Ele quer tomar os 8 Fragmentos para controlar a Liga inteira!”',
      },
    ],
  },
  {
    id: 'act3-cratera',
    chapterTitle: 'Ato III — Alerta na Cratera',
    zoneId: 'cratera-rubra',
    requiresBadges: 5,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato III',
        text: 'O chão treme na Cratera Rubra. Um Caçador Elite bloqueia o caminho da Arena das Chamas.',
      },
      {
        speaker: 'Kuriboh',
        tag: 'Coragem',
        text: '“Kuri-kuri!” Já conquistamos cinco fragmentos — falta pouco para chegarmos à Ilha Central!',
      },
    ],
  },
  {
    id: 'act4-ilha',
    chapterTitle: 'Ato IV — O Despertar da Relíquia',
    zoneId: 'ilha-torneio',
    requiresBadges: 8,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Clímax',
        text: 'Os 8 Fragmentos da Relíquia brilham em uníssono! A barreira da Ilha do Grande Torneio se desfaz em uma chuva dourada.',
      },
      {
        speaker: 'Voz da Relíquia',
        tag: 'Relíquia Desperta',
        text: '“Sua coragem reuniu os selos perdidos. Receba as lendas da Liga para enfrentar o Líder Supremo Órion!”',
      },
    ],
    reward: {
      dp: 500,
      cardIds: [46986415, 89631140], // Mago Negro + Dragão Branco de Olhos Azuis
      summaryText: '+500 DP • Mago Negro e Dragão Branco de Olhos Azuis adicionados à sua coleção!',
    },
  },
  {
    id: 'epilogue-campeao',
    chapterTitle: 'Epílogo — Campeão das Relíquias',
    zoneId: 'ilha-torneio',
    requiresBadges: 8,
    requiresDefeatedNpc: 'campeao-orion',
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Vitória Lendária',
        text: 'Órion se ajoelha diante do brilho dos 8 Fragmentos. O plano da Ordem das Sombras foi impedido!',
      },
      {
        speaker: 'Kuriboh',
        tag: 'Campeão',
        text: '“KURI-KURI!!” Você agora é o Grande Campeão da Liga dos Duelos e Guardião das Relíquias Perdidas!',
      },
    ],
  },
];

export function findPendingStoryEvent(zoneId: string, save: SaveData): StoryEventDef | null {
  for (const ev of STORY_EVENTS) {
    if (ev.zoneId !== zoneId) continue;
    if (save.storyFlags.includes(ev.id)) continue;
    if (save.badges.length < ev.requiresBadges) continue;
    if (ev.beforeBadges !== undefined && save.badges.length >= ev.beforeBadges) continue;
    if (ev.requiresDefeatedNpc && !save.defeatedNpcs.includes(ev.requiresDefeatedNpc)) continue;
    return ev;
  }
  return null;
}

export function getCurrentObjective(save: SaveData): {
  title: string;
  detail: string;
  targetNodeId: string;
} {
  if (!hasDuelDisk(save)) {
    return {
      title: 'Pegue seu Disco de Duelo',
      detail: 'A Lina separou um para você na Loja de Cartas da Vila Porto. Sem ele, ninguém aceita o seu desafio.',
      targetNodeId: 'porto-inicial',
    };
  }
  if (save.defeatedNpcs.includes('campeao-orion')) {
    return {
      title: 'Campeão da Liga!',
      detail: 'Você completou a história! Continue coletando cartas e desafiando mestres em revanches.',
      targetNodeId: 'ilha-torneio',
    };
  }
  for (const frag of RELIC_FRAGMENTS) {
    if (!save.badges.includes(frag.badgeId)) {
      return {
        title: `Fragmento ${frag.order}/8: ${frag.cityName}`,
        detail: `Derrote ${frag.masterName} para conquistar o ${frag.name}.`,
        targetNodeId: frag.nodeId,
      };
    }
  }
  return {
    title: 'Final da Liga: Ilha do Torneio',
    detail: 'Todos os 8 Fragmentos reunidos! Enfrente o Líder Supremo Órion.',
    targetNodeId: 'ilha-torneio',
  };
}
