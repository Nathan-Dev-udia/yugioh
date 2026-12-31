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
  /** Duelo decisivo: usa a música de final */
  isBoss?: boolean;
  /** Etiqueta no convite para o duelo */
  stage?: string;
  /** Só aceita o duelo depois que este outro for vencido */
  needs?: { npcId: string; quote: string };
  /** Morador que passa a aceitar duelos: onde mora e a partir de quantas insígnias */
  resident?: { zone: string; needsBadges: number };
  badgeId?: string;
  badgeName?: string;
  fragmentNumber?: number;
  rewardDpFirst: number;
  rewardDpRepeat: number;
  quoteIntro: string;
  quotePlayerWin: string;
  quotePlayerLose: string;
  /** Ao reencontrar o jogador no mapa, logo depois da primeira derrota */
  quoteReturn: string;
  /** Conversa com quem já venceu este duelista */
  quoteRematch: string;
  deckCards: number[];
  /** Deck Adicional (Fusões) */
  deckExtra?: number[];
  /** Cartas entregues na primeira vitória; `label` é como aparecem na tela de vitória */
  gift?: { label: string; cards: number[] };
}

export const ALL_NPCS: NpcDuelistDef[] = [
  {
    id: 'novato-leo',
    name: 'Léo',
    title: 'Amigo e Rival',
    nodeId: 'porto-inicial',
    avatarTag: 'LE',
    isGymLeader: false,
    rewardDpFirst: 250,
    rewardDpRepeat: 120,
    quoteIntro: 'Olha só esse Disco de Duelo! A gente fala da Liga desde criança e agora é de verdade. O primeiro duelo tinha que ser comigo, né?',
    quotePlayerWin: 'Uau! Tá, essa foi boa. Mas só um de nós vai ser campeão, e eu ainda nem comecei!',
    quotePlayerLose: 'Ganhei! Ganhei mesmo! Calma, foi sorte de principiante. De novo?',
    quoteReturn: 'Ainda estou repassando aquela última jogada na cabeça… Vai na frente, eu te alcanço. E se ganhar do Mestre Renan, volta pra me contar!',
    quoteRematch: 'Troquei umas cartas do meu deck desde aquele duelo. Quer ver se adiantou?',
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
    quoteReturn: 'Perdi o duelo, mas o lago acalmou. Acho que os peixes estavam torcendo por você!',
    quoteRematch: 'Ih, lá vem você espantar os peixes de novo. Senta aí, vai: uma partidinha?',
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
    quoteReturn: 'Não conta pro Mestre Renan que perdi tão rápido, tá? Vou treinar mais cem cortes hoje.',
    quoteRematch: 'Já fiz meus cem cortes. Desta vez a minha lâmina está afiada!',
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
    quoteReturn: 'Guarde bem essa insígnia. Uma lâmina só vale pela mão que a segura.',
    quoteRematch: 'A floresta anda mais quieta desde o nosso duelo. Vamos cruzar espadas outra vez?',
    deckCards: [
      78193832, 78658564, 78658564, 11321183, 11321183, 48305365, 48305365, 91152256,
      74131780, 2460565, 76922029, 7572887, 97017120, 97017120, 5053103, 76909279,
      86318356, 86318356, 10012614, 32807846, 55144522, 66788016, 55713623, 65169794,
      98045062, 4206964, 56120475, 12607053, 94192409, 17814387,
    ],
  },
  {
    id: 'heroi-icaro',
    name: 'Ícaro',
    title: 'Herói da Praça',
    nodeId: 'porto-inicial',
    avatarTag: 'IC',
    isGymLeader: false,
    rewardDpFirst: 300,
    rewardDpRepeat: 130,
    quoteIntro: 'Alto lá! Os meus Heróis defendem esta praça. Sozinhos eles são fortes, mas juntos viram outra coisa. Quer ver uma Fusão?',
    quotePlayerWin: 'Derrotaram os meus Heróis… Herói de verdade sabe perder. Toma esta Polimerização e a minha dupla: ponha no seu deck e faça a sua Fusão!',
    quotePlayerLose: 'A justiça venceu! Treine bastante e volte: todo herói merece revanche.',
    quoteReturn: 'Já pôs as cartas no deck? A Fusão vai no Deck Adicional, e a Polimerização no deck principal.',
    quoteRematch: 'O herói voltou mais forte! Aceita o desafio?',
    deckCards: [
      21844576, 21844576, 21844576, 58932615, 58932615, 58932615, 84327329, 84327329, 20721928, 20721928,
      24094653, 24094653, 24094653, 213326, 213326, 63035430, 63035430, 40619825, 66788016, 98045062,
      14087893, 5318639, 56120475, 56120475, 12607053, 12607053, 94192409, 29401950, 4206964, 84257639,
    ],
    deckExtra: [35809262, 35809262, 61204971, 61204971],
    gift: {
      label: 'Polimerização, Aviário, Burstinatrix e Homem-Alado',
      cards: [24094653, 21844576, 58932615, 35809262],
    },
  },
  {
    id: 'folk-vizinha-1',
    name: 'Dona Cida',
    title: 'Campeã da Vila',
    nodeId: 'porto-inicial',
    avatarTag: 'DC',
    isGymLeader: false,
    stage: 'Duelo na quadra',
    resident: { zone: 'casa-vizinha', needsBadges: 1 },
    rewardDpFirst: 400,
    rewardDpRepeat: 160,
    quoteIntro: 'Ganhou do Renan? Então já aguenta uma partida comigo. Aquele troféu na estante não é enfeite. Pegue o disco e vamos para a quadra!',
    quotePlayerWin: 'Ah, que saudade eu estava disto! Você jogou limpo e jogou bem. Agora me ajude com a cadeira.',
    quotePlayerLose: 'Trinta anos sem jogar, e ainda ganho! Volte quando quiser. Eu faço um café.',
    quoteReturn: 'Fazia trinta anos que eu não suava numa quadra. Não conte ao médico!',
    quoteRematch: 'Limpei as cartas, troquei os óculos e dormi cedo. Hoje eu ganho! Vamos?',
    deckCards: [
      69140098, 69140098, 85639257, 85639257, 13039848, 13039848, 50930991, 50930991,
      11091375, 11091375, 43096270, 78010363, 26202165, 31560081, 7572887, 18036057,
      66788016, 72302403, 84257639, 83746708, 98045062, 4206964, 4206964, 56120475,
      56120475, 12607053, 62279055, 44095762, 94192409, 29401950,
    ],
  },
  {
    id: 'cacador-vulto',
    name: 'Vulto',
    title: 'Caçador de Relíquias',
    nodeId: 'torre-sombras',
    avatarTag: 'VL',
    isGymLeader: false,
    rewardDpFirst: 320,
    rewardDpRepeat: 150,
    quoteIntro: 'Só vim buscar uns papéis velhos. Quem me paga tem pressa, então saia da frente!',
    quotePlayerWin: 'Tsc. Tá bom, os papéis ficam. Mas quem me paga não vai desistir deles.',
    quotePlayerLose: 'Era só ter saído da frente.',
    quoteReturn: 'Não me olhe assim. Fiquei só para recolher minhas cartas.',
    quoteRematch: 'Você de novo? Hoje não estou trabalhando. Este duelo é só por mim.',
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
    quoteIntro: 'Quem cuida de uma biblioteca aprende a ler as pessoas. Vamos ver o que o seu deck conta sobre você!',
    quotePlayerWin: 'Brilhante! A Insígnia Arcana é sua — e o 2º Fragmento está em boas mãos.',
    quotePlayerLose: 'Você caiu nas minhas armadilhas arcanas. Tente novamente!',
    quoteReturn: 'Anotei cada jogada sua. Faz tempo que ninguém me ensinava algo novo.',
    quoteRematch: 'Estudei o nosso duelo de trás para frente. Vamos testar a minha teoria?',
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
    quoteReturn: 'Meus dragões não abaixam a cabeça para qualquer um. Para você, abaixaram.',
    quoteRematch: 'Os dragões reconheceram seus passos na trilha. Eles querem revanche, e eu também!',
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
    quoteReturn: 'Revisei os cálculos três vezes. O erro foi meu; o mérito, seu.',
    quoteRematch: 'Recalibrei o deck inteiro. Probabilidade de vitória: bem melhor que da última vez.',
    deckCards: [
      77585513, 70095155, 70095155, 70095155, 51945556, 7359741, 7359741, 11384280,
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
    quoteReturn: 'Que onda foi aquela, hein? Fazia tempo que eu não tomava um caldo desses!',
    quoteRematch: 'A maré virou desde aquele dia. Quer entrar na água de novo?',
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
    title: 'Caçador de Relíquias',
    nodeId: 'cratera-rubra',
    avatarTag: 'KL',
    isGymLeader: false,
    rewardDpFirst: 420,
    rewardDpRepeat: 180,
    quoteIntro: 'Relaxa, hoje estou de folga. Só quero ver se quem junta Fragmentos joga tão bem quanto dizem por aí.',
    quotePlayerWin: 'É, dizem a verdade. Se um dia cansar da Liga, tem trabalho bem pago para gente como você.',
    quotePlayerLose: 'E eu nem estava trabalhando. Imagina se estivesse!',
    quoteReturn: 'Quem me contrata fala muito de você, sabia? Sempre bem. Acho isso meio esquisito.',
    quoteRematch: 'Passei noites pensando em como te derrubar. Vamos resolver isso agora.',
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
    quoteReturn: 'Você atravessou a minha cratera e nem chamuscou as cartas. Pouca gente pode dizer isso!',
    quoteRematch: 'As brasas ainda estão quentes daquele duelo. Vamos acender o fogo de novo?',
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
    quoteReturn: 'Os antigos escreveriam o seu nome nestas paredes. Eu mesma vou gravar.',
    quoteRematch: 'Seu nome já está gravado na parede. Quer me dar motivo para gravar mais uma vitória?',
    deckCards: [
      89631140, 18036057, 18036057, 51945556, 51945556, 4929256, 70095155, 7572887,
      50930991, 95956346, 95956346, 31305911, 32012842, 43096270, 78010363, 26202165,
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
    quotePlayerWin: 'Os oito estão com você. Nunca ficaram juntos desde que a Liga existe… Espere. Está sentindo esse calor?',
    quotePlayerLose: 'A escuridão engoliu sua esperança!',
    quoteReturn: 'Até o eclipse passa. Obrigado por me lembrar disso.',
    quoteRematch: 'A sombra descansou bastante desde aquele duelo. Você tem coragem de acordá-la?',
    deckCards: [
      46986415, 70781055, 77585513, 4929256, 23205979, 31305911, 13945283, 4335645,
      83011278, 83011278, 76922029, 71413901, 54652250, 31560081, 26202165, 78010363,
      18161786, 55144522, 79571449, 53129443, 12580477, 83764719, 70828912, 4031928,
      71044499, 53582587, 83555666, 29401950, 44095762, 62279055,
    ],
  },
  {
    id: 'aurel-santuario',
    name: 'Professor Aurel',
    title: 'Pesquisador',
    nodeId: 'santuario-sombrio',
    avatarTag: 'AU',
    isGymLeader: false,
    isBoss: true,
    stage: 'Feche a passagem',
    rewardDpFirst: 1000,
    rewardDpRepeat: 350,
    quoteIntro: 'A passagem segue o duelo de quem a abriu: só fecha se eu perder. E ela não me deixa perder de propósito. Jogue a sério, por favor!',
    quotePlayerWin: 'Está fechando… Está fechando! Obrigado. De verdade, obrigado.',
    quotePlayerLose: 'Não, não! Ela ficou ainda maior. Respire, arrume o deck e tente outra vez. Eu aguento.',
    quoteReturn: 'Eu não teria conseguido parar sozinho. Passei a vida estudando esta porta e nunca perguntei por que a fecharam.',
    quoteRematch: 'Agora só estudo o que já está aberto. Que tal um duelo comum, sem nada em jogo? Faz anos que não jogo um desses.',
    deckCards: [
      70781055, 70781055, 28279543, 6631034, 6631034, 97590748, 97590748, 71413901,
      69140098, 69140098, 83011278, 83011278, 13039848, 26202165, 78010363, 23205979,
      4335645, 55144522, 79571449, 83764719, 70828912, 53129443, 12580477, 59197169,
      5318639, 97077563, 44095762, 62279055, 53582587, 29401950,
    ],
  },
  {
    id: 'leo-semifinal',
    name: 'Léo',
    title: 'Amigo e Rival',
    nodeId: 'ilha-torneio',
    avatarTag: 'LE',
    isGymLeader: false,
    stage: 'Semifinal',
    needs: {
      npcId: 'aurel-santuario',
      quote: 'Viu aquela luz lá no Santuário? Está todo mundo assustado. Eu guardo o nosso lugar aqui, vai ver o que é!',
    },
    rewardDpFirst: 900,
    rewardDpRepeat: 350,
    quoteIntro: 'Oito insígnias, igual a você! Eu falei que alcançava. Lembra do nosso primeiro duelo, na quadra? Este vale a final!',
    quotePlayerWin: 'Perdi… Que raiva! E que duelo! Vai lá e ganha do Órion, senão eu nunca mais te perdoo.',
    quotePlayerLose: 'Ganhei?! Não, espera, assim não tem graça. Pedi outra partida para a juíza. Vai, de novo!',
    quoteReturn: 'Tá, já passou. Mais ou menos. Agora eu grito o seu nome na final até perder a voz!',
    quoteRematch: 'Quem diria, dois da Vila Porto jogando aqui. Mais uma, antes que acabe a festa?',
    deckCards: [
      5053103, 5053103, 76909279, 76909279, 69247929, 69247929, 49003308, 49003308,
      37265642, 37265642, 78658564, 17658803, 74677427, 78193832, 1784619, 26202165,
      7572887, 55144522, 83764719, 12580477, 97169186, 56747793, 40619825, 5318639,
      44095762, 56120475, 29401950, 97077563, 4206964, 17814387,
    ],
  },
  {
    id: 'campeao-orion',
    name: 'Órion',
    title: 'Campeão da Liga',
    nodeId: 'ilha-torneio',
    avatarTag: 'OR',
    isGymLeader: false,
    isBoss: true,
    stage: 'Final da Liga',
    needs: { npcId: 'leo-semifinal', quote: 'A final é com quem vencer a semifinal. O Léo está esperando por você.' },
    rewardDpFirst: 1500,
    rewardDpRepeat: 500,
    quoteIntro: 'Assisti aos seus duelos, um por um. Você joga melhor quando está se divertindo. Faça isso agora: é a final.',
    quotePlayerWin: 'Perdi, e foi o melhor duelo que já joguei. O título da Liga é seu!',
    quotePlayerLose: 'Ainda não. Arrume o deck, durma bem e volte. A final espera.',
    quoteReturn: 'Faz muito tempo que não saio de um duelo com tanta vontade de jogar outro.',
    quoteRematch: 'Um campeão precisa defender o título. Aceito perder de novo, se você conseguir!',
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

/** Ainda falta vencer outra pessoa antes desta? */
export function isDuelLocked(id: string, save: { defeatedNpcs: string[] }): boolean {
  const needs = getNpcById(id)?.needs;
  return needs !== undefined && !save.defeatedNpcs.includes(id) && !save.defeatedNpcs.includes(needs.npcId);
}

/** O duelo que este morador aceita agora, se já aceitar algum. */
export function getResidentDuel(id: string, save: { badges: string[] }): NpcDuelistDef | null {
  const npc = getNpcById(id);
  return npc?.resident && save.badges.length >= npc.resident.needsBadges ? npc : null;
}

export function getNpcsByNode(nodeId: string): NpcDuelistDef[] {
  return ALL_NPCS.filter((n) => n.nodeId === nodeId);
}
