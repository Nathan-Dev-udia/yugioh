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
    masterName: 'Mestra Helena',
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
    masterName: 'Mestra Marina',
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
    masterName: 'Mestra Sofia',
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
    lore: 'O último dos oito. Fica no mesmo lugar onde a chave foi partida.',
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
        speaker: 'Narrador',
        text: 'Manhã de sol na Vila Porto. Os barcos já voltaram, a praça está acordando e a Liga dos Duelos abriu as inscrições.',
      },
      {
        speaker: 'Narrador',
        tag: 'A Liga dos Duelos',
        text: 'São oito Mestres de Arena, cada um em uma cidade. Quem vence um Mestre leva a insígnia e o Fragmento que ele guarda. Com os oito, você entra no Grande Torneio. O primeiro fica ao norte, no Bosque da Lâmina.',
      },
      {
        speaker: 'Narrador',
        text: 'Mas ninguém duela sem um Disco de Duelo no braço. A Lina separou um para você: passe antes na Loja de Cartas, a casa com o letreiro de três cartas.',
      },
    ],
  },
  {
    id: 'bosque-escavacao',
    chapterTitle: 'Bosque da Lâmina — Terra Mexida',
    zoneId: 'floresta-lamina',
    requiresBadges: 0,
    beforeBadges: 1,
    pages: [
      {
        speaker: 'Narrador',
        text: 'O Bosque da Lâmina cheira a serragem e folha molhada. Do ringue vem o som de espadas de treino.',
      },
      {
        speaker: 'Ferreira Iara',
        text: 'Cuidado onde pisa! Alguém passou a noite cavando perto da lenha, lá no canto leste. Não levou ferramenta nem madeira. Quem cava um buraco só para olhar dentro?',
      },
    ],
  },
  {
    id: 'act1-torre',
    chapterTitle: 'Ato I — Os Papéis da Torre',
    zoneId: 'torre-sombras',
    requiresBadges: 1,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato I',
        text: 'A biblioteca da Torre Arcana é a maior da região. Hoje, um homem de roupa escura está parado bem na frente dela.',
      },
      {
        speaker: 'Aprendiz Sara',
        text: 'Ele quer levar os documentos mais antigos. A Mestra Helena já disse não três vezes, e ele não sai do caminho!',
      },
    ],
  },
  {
    id: 'torre-simbolos',
    chapterTitle: 'Ato I — O Mesmo Desenho',
    zoneId: 'torre-sombras',
    requiresBadges: 1,
    requiresDefeatedNpc: 'cacador-vulto',
    pages: [
      {
        speaker: 'Helena',
        text: 'Era isto que ele queria. São cópias de pedras achadas no deserto, na montanha e no fundo do mar. Repare bem: o desenho é sempre o mesmo.',
      },
      {
        speaker: 'Helena',
        text: 'Um retângulo com uma criatura dentro. Esses lugares ficam a semanas de viagem uns dos outros, e tudo isso é muito mais velho que a Liga. Quem ensinou quem?',
      },
    ],
  },
  {
    id: 'act2-cidadela',
    chapterTitle: 'Ato II — Quem Paga as Expedições',
    zoneId: 'cidadela-ferro',
    requiresBadges: 3,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato II',
        text: 'A Cidadela de Ferro está lotada. É dia de torneio, e cada telão mostra uma partida diferente.',
      },
      {
        speaker: 'Atendente Lucas',
        text: 'Veio pelo torneio? Eu nem consigo assistir, de tanta caixa que chega: picareta, corda, lampião… Tudo para escavação, e tudo na conta da mesma pessoa. Professor Aurel, diz aqui.',
      },
      {
        speaker: 'Professor Aurel',
        tag: 'Pesquisador',
        text: 'É verdade, sou eu que pago. E já soube do que o Vulto fez na Torre. Não me orgulho disso.',
      },
      {
        speaker: 'Professor Aurel',
        tag: 'Pesquisador',
        text: 'Mas há cidades inteiras ficando sem água, e a resposta pode estar nessas pedras. Eu não posso esperar mais. Continue vencendo, sim? Torço por você, de verdade.',
      },
    ],
  },
  {
    id: 'act3-cratera',
    chapterTitle: 'Ato III — Chão Quente',
    zoneId: 'cratera-rubra',
    requiresBadges: 5,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato III',
        text: 'O chão da Cratera Rubra treme de leve. Ninguém se assusta: todos param, esperam passar e voltam ao que faziam.',
      },
      {
        speaker: 'Geóloga Lídia',
        text: 'Viu a faixa escura no chão? A lava chegou até ali da última vez. O Dante montou a arena bem em cima. Diz ele que é para ninguém esquecer.',
      },
    ],
  },
  {
    id: 'ruinas-povo-antigo',
    chapterTitle: 'Ato III — O Povo que Sumiu',
    zoneId: 'ruinas-douradas',
    requiresBadges: 7,
    requiresDefeatedNpc: 'mestre-sofia',
    pages: [
      {
        speaker: 'Sofia',
        text: 'Antes de ir, olhe esta parede. O povo daqui não inventou as criaturas. Elas já existiam, e eles acharam um jeito de chamá-las, com símbolos e nomes. As cartas de hoje são uma lembrança pequena disso.',
      },
      {
        speaker: 'Sofia',
        text: 'Um dia quiseram deixar a passagem sempre aberta e perderam o controle. Os últimos deles a fecharam, no Santuário, e partiram a chave em oito pedaços.',
      },
      {
        speaker: 'Sofia',
        text: 'Sim, são os Fragmentos. A Liga nasceu para mantê-los separados, só que quase ninguém lembra. Por isso eu peço a todo mundo que passa por aqui: não reabram o Santuário.',
      },
    ],
  },
  {
    id: 'santuario-passagem',
    chapterTitle: 'Ato IV — A Passagem',
    zoneId: 'santuario-sombrio',
    requiresBadges: 8,
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato IV',
        text: 'Os oito Fragmentos esquentam ao mesmo tempo. No meio do Santuário, uma linha de luz se abre no ar.',
      },
      {
        speaker: 'Professor Aurel',
        text: 'Os oito, juntos! Não se assuste. Com a passagem aberta, a terra seca pode voltar a dar fruto. Esperei a vida inteira por este dia.',
      },
      {
        speaker: 'Malik',
        text: 'Professor, a luz está crescendo sozinha. Feche isso!',
      },
      {
        speaker: 'Professor Aurel',
        text: 'Eu… não consigo. Ela não me obedece. Por favor, venha até aqui. Acho que só um duelo pode fechá-la.',
      },
    ],
  },
  {
    id: 'santuario-fim',
    chapterTitle: 'Ato IV — A Porta Fechada',
    zoneId: 'santuario-sombrio',
    requiresBadges: 8,
    requiresDefeatedNpc: 'aurel-santuario',
    pages: [
      {
        speaker: 'Narrador',
        text: 'A linha de luz se fecha sem barulho. Os Fragmentos esfriam, e o Santuário volta a ser só pedra e silêncio.',
      },
      {
        speaker: 'Professor Aurel',
        text: 'Tive tanto medo de chegar tarde que não parei para perguntar se devia. A culpa é minha, e vou responder por ela diante dos Mestres.',
      },
      {
        speaker: 'Malik',
        text: 'Vai, sim. E depois vai nos ajudar a ler estas paredes, com calma. Saber não é o problema, Professor. A pressa é.',
      },
      {
        speaker: 'Malik',
        text: 'Os Fragmentos voltam para os oito Mestres, um em cada cidade. As insígnias são suas. E a Ilha do Grande Torneio está esperando, ao norte.',
      },
    ],
  },
  {
    id: 'act4-ilha',
    chapterTitle: 'Ato V — O Grande Torneio',
    zoneId: 'ilha-torneio',
    requiresBadges: 8,
    requiresDefeatedNpc: 'aurel-santuario',
    pages: [
      {
        speaker: 'Narrador',
        tag: 'Ato V',
        text: 'A Ilha do Grande Torneio está cheia. Tem gente das oito cidades e, bem no meio da arquibancada, uma faixa torta: “VILA PORTO”.',
      },
      {
        speaker: 'Juíza Norma',
        text: 'Sua inscrição chegou assinada pelos oito Mestres. Junto veio isto: duas cartas que eles guardam desde a primeira Liga. Disseram que você saberia cuidar delas.',
      },
      {
        speaker: 'Léo',
        text: 'Ei! Semifinal, eu contra você! Vem logo, antes que eu fique nervoso!',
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
    chapterTitle: 'Epílogo — O Título da Liga',
    zoneId: 'ilha-torneio',
    requiresBadges: 8,
    requiresDefeatedNpc: 'campeao-orion',
    pages: [
      {
        speaker: 'Órion',
        text: 'Guardei este título por muito tempo e quase esqueci que era um jogo. Ele é seu agora. Divirta-se mais do que eu.',
      },
      {
        speaker: 'Léo',
        text: 'É DA VILA PORTO! É da MINHA vila! Ano que vem sou eu, hein? Pode anotar!',
      },
      {
        speaker: 'Narrador',
        tag: 'Fim',
        text: 'Naquela noite, dava para ver as luzes da ilha lá do píer. O Seu Nilo emprestou a luneta para a vila inteira.',
      },
      {
        speaker: 'Narrador',
        tag: 'Fim',
        text: 'Ainda há símbolos que ninguém sabe ler, e muita gente querendo revanche. Mas isso fica para amanhã.',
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
  if (save.badges.length === 0 && !save.defeatedNpcs.includes('novato-leo')) {
    return {
      title: 'Duelo de estreia',
      detail: 'O Léo espera por você na quadra da vila, a leste da praça.',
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
        detail: `Vença ${frag.masterName} para conquistar o ${frag.name}.`,
        targetNodeId: frag.nodeId,
      };
    }
  }
  if (!save.defeatedNpcs.includes('aurel-santuario')) {
    return {
      title: 'A passagem do Santuário',
      detail: 'Os 8 Fragmentos abriram algo no Santuário do Eclipse. Fale com o Professor Aurel.',
      targetNodeId: 'santuario-sombrio',
    };
  }
  const semifinal = !save.defeatedNpcs.includes('leo-semifinal');
  return {
    title: semifinal ? 'Grande Torneio: semifinal' : 'Grande Torneio: final',
    detail: semifinal ? 'O Léo chegou lá também e espera por você na Ilha do Grande Torneio.' : 'Falta um duelo. Enfrente Órion, o Campeão da Liga.',
    targetNodeId: 'ilha-torneio',
  };
}
