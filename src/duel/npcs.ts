/**
 * Duelistas e Mestres de Arena da campanha oficial:
 * "A Liga dos Duelos e as Relíquias Perdidas"
 *
 * Puro (sem DOM e sem Three.js) — compatível com `node --experimental-strip-types`.
 * Todos os decks têm exatamente 30 cartas válidas de `data/pool-fase1.json`.
 */

export interface NpcDuelistDef {
  id: string;
  name: string;
  title: string;
  nodeId: string;
  avatarTag: string;
  isGymLeader: boolean;
  isBoss?: boolean;
  badgeId?: string;
  badgeName?: string;
  fragmentNumber?: number;
  rewardDpFirst: number;
  rewardDpRepeat: number;
  quoteIntro: string;
  quotePlayerWin: string;
  quotePlayerLose: string;
  deckCards: number[];
}

export const ALL_NPCS: NpcDuelistDef[] = [
  {
    id: 'novato-leo',
    name: 'Léo',
    title: 'Duelista Novato',
    nodeId: 'porto-inicial',
    avatarTag: 'LE',
    isGymLeader: false,
    rewardDpFirst: 250,
    rewardDpRepeat: 120,
    quoteIntro: 'Ei, também está indo desafiar os 8 Mestres de Arena? Vamos aquecer com um duelo!',
    quotePlayerWin: 'Uau, você joga muito bem! O Bosque da Lâmina fica logo ali adiante.',
    quotePlayerLose: 'Haha! Ainda preciso treinar muito, mas dessa vez levei a melhor.',
    deckCards: [
      5053103, 5053103, 91152256, 91152256, 13039848, 15025844, 41392891, 41392891,
      76184692, 76184692, 90357090, 90357090, 549481, 1784619, 1784619, 38289717,
      87796900, 23771716, 49003308, 24611934, 19523799, 76103675, 84257639, 84257639,
      66788016, 99597615, 12607053, 44209392, 17814387, 83968380,
    ],
  },
  {
    id: 'pescador-tito',
    name: 'Tito',
    title: 'Pescador do Lago',
    nodeId: 'rota-1',
    avatarTag: 'TT',
    isGymLeader: false,
    rewardDpFirst: 200,
    rewardDpRepeat: 100,
    quoteIntro: 'Shhh… vai espantar os peixes! Bom, já que espantou, que tal um duelo enquanto eles não voltam?',
    quotePlayerWin: 'Você me fisgou direitinho! Leve uns DP e siga pela ponte.',
    quotePlayerLose: 'Mordeu a isca! Paciência também ganha duelo.',
    deckCards: [
      23771716, 23771716, 49003308, 49003308, 85639257, 85639257, 93920745, 57839750,
      60806437, 13039848, 6631034, 90357090, 90357090, 76184692, 76184692, 15025844,
      91152256, 549481, 22702055, 22702055, 12607053, 17814387, 66788016, 4206964,
      84257639, 84257639, 19523799, 44209392, 83968380, 60082869,
    ],
  },
  {
    id: 'aprendiz-nara',
    name: 'Nara',
    title: 'Aprendiz da Lâmina',
    nodeId: 'rota-1',
    avatarTag: 'NR',
    isGymLeader: false,
    rewardDpFirst: 260,
    rewardDpRepeat: 120,
    quoteIntro: 'Eu treino com o Mestre Renan! Se não passar por mim, nem adianta subir até o Bosque.',
    quotePlayerWin: 'Boa! O Mestre Renan usa Guerreiros ainda mais fortes. Prepare suas armadilhas!',
    quotePlayerLose: 'Viu? A lâmina precisa ser afiada todo dia!',
    deckCards: [
      91152256, 91152256, 11321183, 48305365, 48305365, 5053103, 5053103, 2460565,
      7572887, 74131780, 97017120, 90357090, 76184692, 13039848, 1784619, 1784619,
      76922029, 50930991, 86318356, 86318356, 32807846, 10012614, 66788016, 12607053,
      17814387, 4206964, 99597615, 65169794, 55713623, 84257639,
    ],
  },
  {
    id: 'mestre-renan',
    name: 'Renan',
    title: 'Mestre da Arena da Lâmina',
    nodeId: 'floresta-lamina',
    avatarTag: 'RN',
    isGymLeader: true,
    badgeId: 'lamina',
    badgeName: 'Insígnia da Lâmina',
    fragmentNumber: 1,
    rewardDpFirst: 450,
    rewardDpRepeat: 180,
    quoteIntro: 'A disciplina da espada decide cada turno! Mostre que merece a Insígnia da Lâmina!',
    quotePlayerWin: 'Excelente técnica! Leve a Insígnia da Lâmina e proteja o 1º Fragmento da Relíquia.',
    quotePlayerLose: 'Sua guarda abriu rápido demais. Reforce o deck e volte quando quiser!',
    deckCards: [
      78193832, 78658564, 78658564, 11321183, 11321183, 48305365, 48305365, 91152256,
      74131780, 2460565, 76922029, 7572887, 97017120, 97017120, 5053103, 76909279,
      86318356, 86318356, 10012614, 32807846, 55144522, 66788016, 55713623, 65169794,
      98045062, 4206964, 56120475, 12607053, 94192409, 17814387,
    ],
  },
  {
    id: 'cacador-vulto',
    name: 'Vulto',
    title: 'Caçador das Sombras',
    nodeId: 'torre-sombras',
    avatarTag: 'VL',
    isGymLeader: false,
    rewardDpFirst: 320,
    rewardDpRepeat: 150,
    quoteIntro: 'A Ordem quer o fragmento desta torre! Saia da frente ou entregue suas cartas raras!',
    quotePlayerWin: 'Tsc… recuando por enquanto. O Líder Supremo vai esmagar você no fim!',
    quotePlayerLose: 'As sombras sempre cobram o preço!',
    deckCards: [
      70781055, 70781055, 14898066, 14898066, 79182538, 49881766, 14531242, 24611934,
      83011278, 83011278, 4335645, 26202165, 78010363, 23205979, 13945283, 40640058,
      18161786, 59197169, 79759861, 65169794, 99597615, 72892473, 5318639, 19523799,
      62279055, 24068492, 44209392, 56120475, 97077563, 83968380,
    ],
  },
  {
    id: 'mestre-helena',
    name: 'Helena',
    title: 'Mestra da Torre Arcana',
    nodeId: 'torre-sombras',
    avatarTag: 'HL',
    isGymLeader: true,
    badgeId: 'arcana',
    badgeName: 'Insígnia Arcana',
    fragmentNumber: 2,
    rewardDpFirst: 500,
    rewardDpRepeat: 200,
    quoteIntro: 'Aquele Caçador quase levou o 2º Fragmento. Prove sua sabedoria mágica contra meu deck!',
    quotePlayerWin: 'Brilhante! A Insígnia Arcana é sua — e o 2º Fragmento está em boas mãos.',
    quotePlayerLose: 'Você caiu nas minhas armadilhas arcanas. Tente novamente!',
    deckCards: [
      46986415, 46986415, 38033123, 70781055, 71413901, 69140098, 69140098, 50930991,
      97590748, 10189126, 85639257, 31560081, 31560081, 78010363, 26202165, 40640058,
      59197169, 55144522, 79571449, 53129443, 83764719, 83746708, 14087893, 5318639,
      72302403, 4206964, 44095762, 62279055, 97077563, 83968380,
    ],
  },
  {
    id: 'mestre-kaio',
    name: 'Kaio',
    title: 'Mestre do Pico dos Dragões',
    nodeId: 'pico-dragoes',
    avatarTag: 'KA',
    isGymLeader: true,
    badgeId: 'dragao',
    badgeName: 'Insígnia do Dragão',
    fragmentNumber: 3,
    rewardDpFirst: 550,
    rewardDpRepeat: 220,
    quoteIntro: 'No alto desta montanha só os dragões mais poderosos sobrevivem! Está pronto?',
    quotePlayerWin: 'Incrível… você derrubou meus dragões! Aceite a Insígnia do Dragão e o 3º Fragmento.',
    quotePlayerLose: 'O rugido dos dragões foi forte demais para você desta vez!',
    deckCards: [
      89631140, 89631140, 74677427, 17658803, 28279543, 70095155, 43096270, 43096270,
      11091375, 11091375, 31553716, 31553716, 79870141, 69247929, 95956346, 26202165,
      50913601, 50913601, 55144522, 12580477, 97169186, 40619825, 56747793, 97687912,
      70828912, 29401950, 44095762, 56120475, 14315573, 17814387,
    ],
  },
  {
    id: 'mestre-bruno',
    name: 'Bruno',
    title: 'Mestre da Cidadela de Ferro',
    nodeId: 'cidadela-ferro',
    avatarTag: 'BR',
    isGymLeader: true,
    badgeId: 'aco',
    badgeName: 'Insígnia de Aço',
    fragmentNumber: 4,
    rewardDpFirst: 600,
    rewardDpRepeat: 240,
    quoteIntro: 'Engrenagens, força precisa e zero armadilhas! Jinzo comanda minha cidadela!',
    quotePlayerWin: 'Cálculo perfeito! Tome a Insígnia de Aço e o 4º Fragmento.',
    quotePlayerLose: 'Seu plano travou contra a defesa de ferro!',
    deckCards: [
      77585513, 77585513, 70095155, 70095155, 51945556, 7359741, 7359741, 11384280,
      11384280, 32809211, 32809211, 13039848, 67284908, 31305911, 95956346, 26202165,
      55144522, 19613556, 97169186, 56747793, 40619825, 70046172, 55713623, 98045062,
      14087893, 4031928, 83555666, 94192409, 60082869, 14315573,
    ],
  },
  {
    id: 'mestre-marina',
    name: 'Marina',
    title: 'Mestra do Porto das Marés',
    nodeId: 'porto-mares',
    avatarTag: 'MR',
    isGymLeader: true,
    badgeId: 'ondas',
    badgeName: 'Insígnia das Ondas',
    fragmentNumber: 5,
    rewardDpFirst: 650,
    rewardDpRepeat: 250,
    quoteIntro: 'As marés levam embora os descuidados! Vamos ver como lida com o controle das águas!',
    quotePlayerWin: 'Você surfou cada jogada! A Insígnia das Ondas e o 5º Fragmento são seus.',
    quotePlayerLose: 'A correnteza puxou suas cartas de volta para a mão!',
    deckCards: [
      4929256, 4929256, 6631034, 6631034, 49003308, 49003308, 23771716, 23771716,
      85639257, 57839750, 57839750, 93920745, 93920745, 54652250, 31560081, 26202165,
      82999629, 22702055, 55144522, 83764719, 71044499, 72302403, 14087893, 5318639,
      53582587, 94192409, 29401950, 44095762, 12607053, 83968380,
    ],
  },
  {
    id: 'cacador-elite',
    name: 'Kael',
    title: 'Caçador de Relíquias Elite',
    nodeId: 'cratera-rubra',
    avatarTag: 'KL',
    isGymLeader: false,
    rewardDpFirst: 420,
    rewardDpRepeat: 180,
    quoteIntro: 'Você atrapalhou o Vulto na Torre, mas não vai passar de mim nesta cratera!',
    quotePlayerWin: 'Maldição… você é mesmo forte! Avise os Mestres: a Ordem não vai parar!',
    quotePlayerLose: 'Entregue esses fragmentos para a Ordem!',
    deckCards: [
      74677427, 70781055, 70095155, 77585513, 5464695, 5464695, 60806437, 60806437,
      78658564, 79870141, 31553716, 76922029, 7572887, 4335645, 26202165, 78010363,
      19384334, 55144522, 79571449, 12580477, 97169186, 40619825, 70828912, 46918794,
      19523799, 83555666, 29401950, 56120475, 62279055, 24068492,
    ],
  },
  {
    id: 'mestre-dante',
    name: 'Dante',
    title: 'Mestre da Cratera Rubra',
    nodeId: 'cratera-rubra',
    avatarTag: 'DN',
    isGymLeader: true,
    badgeId: 'chama',
    badgeName: 'Insígnia da Chama',
    fragmentNumber: 6,
    rewardDpFirst: 700,
    rewardDpRepeat: 260,
    quoteIntro: 'Aqui o fogo atravessa qualquer defesa! Prepare-se para dano direto e perfurante!',
    quotePlayerWin: 'Chamas apagadas pela sua estratégia! Pegue a Insígnia da Chama e o 6º Fragmento.',
    quotePlayerLose: 'A lava desta arena derreteu seus Pontos de Vida!',
    deckCards: [
      74677427, 70781055, 17658803, 5464695, 5464695, 13179332, 60806437, 60806437,
      79870141, 79870141, 76909279, 31553716, 11384280, 32809211, 26202165, 40640058,
      19384334, 19384334, 55144522, 19523799, 46918794, 76103675, 65169794, 97687912,
      70046172, 24068492, 62279055, 83555666, 53582587, 97077563,
    ],
  },
  {
    id: 'mestre-sofia',
    name: 'Sofia',
    title: 'Mestra das Ruínas Douradas',
    nodeId: 'ruinas-douradas',
    avatarTag: 'SF',
    isGymLeader: true,
    badgeId: 'solar',
    badgeName: 'Insígnia Solar',
    fragmentNumber: 7,
    rewardDpFirst: 750,
    rewardDpRepeat: 280,
    quoteIntro: 'Estas ruínas guardam o brilho dos antigos Monarcas. Enfrente a força da Luz!',
    quotePlayerWin: 'Digno das antigas lendas! Aqui está a Insígnia Solar e o 7º Fragmento.',
    quotePlayerLose: 'O brilho das ruínas ofuscou sua jogada!',
    deckCards: [
      89631140, 18036057, 18036057, 51945556, 51945556, 4929256, 70095155, 7572887,
      7572887, 95956346, 95956346, 31305911, 32012842, 43096270, 78010363, 26202165,
      81777047, 81777047, 55144522, 79571449, 83764719, 72302403, 56747793, 98045062,
      4031928, 44095762, 29401950, 53582587, 14315573, 97077563,
    ],
  },
  {
    id: 'mestre-malik',
    name: 'Malik',
    title: 'Mestre do Santuário Sombrio',
    nodeId: 'santuario-sombrio',
    avatarTag: 'MK',
    isGymLeader: true,
    badgeId: 'eclipse',
    badgeName: 'Insígnia do Eclipse',
    fragmentNumber: 8,
    rewardDpFirst: 850,
    rewardDpRepeat: 320,
    quoteIntro: 'Eu guardo o último selo antes da Ilha do Grande Torneio. Sobreviva ao Eclipse!',
    quotePlayerWin: 'Todos os 8 Fragmentos reunidos… Vá para o Grande Torneio e pare o Líder Supremo!',
    quotePlayerLose: 'A escuridão engoliu sua esperança!',
    deckCards: [
      46986415, 70781055, 77585513, 4929256, 23205979, 31305911, 13945283, 4335645,
      83011278, 83011278, 76922029, 71413901, 54652250, 31560081, 26202165, 78010363,
      18161786, 55144522, 79571449, 53129443, 12580477, 83764719, 70828912, 4031928,
      71044499, 53582587, 83555666, 29401950, 44095762, 62279055,
    ],
  },
  {
    id: 'campeao-orion',
    name: 'Órion',
    title: 'Líder Supremo da Ordem & Campeão',
    nodeId: 'ilha-torneio',
    avatarTag: 'OR',
    isGymLeader: false,
    isBoss: true,
    rewardDpFirst: 1500,
    rewardDpRepeat: 500,
    quoteIntro: 'Você reuniu os 8 Fragmentos e chegou ao Grande Torneio. Prove que merece o título de Campeão da Liga!',
    quotePlayerWin: 'Inacreditável… a luz dos 8 Fragmentos venceu! Você é o grande Campeão da Liga dos Duelos!',
    quotePlayerLose: 'A Relíquia ainda não reconheceu você. Ajuste seu deck e desafie-me novamente!',
    deckCards: [
      89631140, 46986415, 70095155, 77585513, 51945556, 4929256, 18036057, 71413901,
      7572887, 74131780, 31553716, 78658564, 31305911, 23205979, 26202165, 78010363,
      55144522, 79571449, 12580477, 53129443, 19613556, 83764719, 70828912, 4031928,
      56747793, 44095762, 53582587, 83555666, 29401950, 97077563,
    ],
  },
];

export function getNpcById(id: string): NpcDuelistDef | undefined {
  return ALL_NPCS.find((n) => n.id === id);
}

export function getNpcsByNode(nodeId: string): NpcDuelistDef[] {
  return ALL_NPCS.filter((n) => n.nodeId === nodeId);
}
