/**
 * Mapas em tiles das 10 cidades e 9 rotas intermediárias de
 * "A Liga dos Duelos e as Relíquias Perdidas", estilo Pokémon HeartGold/SoulSilver.
 *
 * Legenda:
 *   '.' grama       ',' grama alt     ':' estrada       '~' água
 *   'f' flores      'F' cerca branca  'T' árvore        'o' pedra
 *   '#' barranco    's' placa         '=' escadaria     'E' saída de rota
 *   'H' telh. casa  'h' par. casa     'd' porta casa
 *   'P' telh. loja  'p' par. loja     'b' porta loja
 *   'G' telh. arena 'g' par. arena    'D' porta arena
 * Só em mapas com `scene` (cenário LPC, desenhado por `townScene.ts`):
 *   'a' areia       'B' píer no mar   'k' píer na areia
 *   'Y' pinheiro    't' mata fechada  'r' arbusto       'R' roseira
 *   Nesses mapas, '#' é um barranco com a face virada para baixo (2 linhas ou mais)
 *   e '=' é a escada que o atravessa.
 * Só em interiores (`scene.interior`):
 *   'm' piso de madeira   'w' parede (3 linhas)   ' ' fora do cômodo
 * Porta com saída cadastrada em cima dela abre: é só andar para dentro.
 */

import type { SaveData } from '../game/progress.ts';
import type { Period } from './timeData.ts';
import { isJucaAway } from './loreData.ts';
import type { BiomeId } from './pixelTiles.ts';
import type { Facing } from './pixelSprites.ts';

export interface MapNpcSpawn {
  id: string;
  x: number;
  y: number;
  facing: Facing;
  /** Só aparece entre estas quantidades de insígnias (as duas inclusas) */
  minBadges?: number;
  maxBadges?: number;
}

export interface MapTownsfolk {
  id: string;
  x: number;
  y: number;
  facing: Facing;
  name: string;
  role: string;
  quote: string;
  spriteId?: string;
  /** Só aparece entre estas quantidades de insígnias (as duas inclusas) */
  minBadges?: number;
  maxBadges?: number;
  /** Só aparece quando isto vale (além das insígnias) */
  when?: (save: Pick<SaveData, 'storyFlags' | 'badges' | 'period'>) => boolean;
  /** Só está aqui nestes horários. A mesma pessoa pode estar em outro mapa nos demais, com o mesmo id */
  periods?: Period[];
  /** Neste lugar, `quote` vale mais que as falas de `reactionData` e `loreData` */
  placeQuote?: boolean;
  /** Passeia até esta distância (em tiles) do ponto de partida; sem isso, fica parado */
  wander?: number;
}

export interface MapShopKeeper {
  x: number;
  y: number;
  name: string;
  quote: string;
}

export interface MapSign {
  x: number;
  y: number;
  text: string;
}

/** Objeto que responde ao apertar E: cama, televisão, computador. */
export interface MapThing {
  x: number;
  y: number;
  /** Tiles de largura; sem isso, um */
  width?: number;
  title: string;
  text: string;
  action?: { label: string; href: string };
  /** Abre a mesa de desafios */
  puzzles?: boolean;
  /** Oferece deixar o tempo passar */
  rest?: boolean;
  /** Também oferece notícias e tutorial */
  computer?: boolean;
  /** Marca do save ao olhar pela primeira vez, e o que se ganha com isso */
  flag?: string;
  reward?: { dp: number; cardId?: number; title: string; text: string };
}

export interface MapExit {
  x: number;
  y: number;
  targetNodeId: string;
  label: string;
  /** Passagem fechada: abre (e marca `flag`) para quem tem `needs`, ou some sozinha com `needsBadges` insígnias */
  seal?: { title: string; closed: string; look?: 'cavalete' } & ({ flag: string; needs: string; opens: string } | { needsBadges: number });
}

export interface MapChest {
  id: string;
  x: number;
  y: number;
  rewardDp: number;
  label: string;
}

/** Tiles que cada objeto ocupa na largura; 0 = não bloqueia (as casas já bloqueiam pela grade). */
export const PROP_WIDTH = {
  'casa-tijolo': 0,
  'casa-pedra': 0,
  loja: 0,
  cafe: 0,
  'casa-praia': 0,
  dojo: 0,
  cachoeira: 0,
  ringue: 0,
  poste: 1,
  barril: 1,
  caixote: 1,
  fogueira: 1,
  toco: 1,
  'poste-treino': 1,
  bigorna: 1,
  rebolo: 1,
  bancada: 2,
  lenha: 2,
  lobo: 2,
  pedrao: 2,
  // Interiores
  estante: 1,
  'estante-baixa': 1,
  vitrine: 1,
  balcao: 6,
  'mesa-duelo': 2,
  'cadeira-esquerda': 1,
  'cadeira-direita': 1,
  arvorezinha: 1,
  samambaia: 1,
  caixas: 1,
  passadeira: 0,
  'tapete-ramos': 0,
  janela: 0,
  arandela: 0,
  letreiro: 0,
  cama: 2,
  'criado-mudo': 1,
  computador: 2,
  'estante-livros': 1,
  televisao: 3,
  sofa: 3,
  'mesa-cafe': 2,
  'tapete-sala': 0,
  capacho: 0,
  'janela-cortina': 0,
  'quadro-paisagem': 0,
  'poster-sol': 0,
  'poster-neon': 0,
  geladeira: 1,
  fogao: 1,
  pia: 2,
  relogio: 1,
  'sofa-frente': 3,
  panelas: 0,
  'tapete-verde': 0,
  'balcao-cafe': 6,
  'placa-cafe': 0,
  'mesa-costura': 2,
  'mapa-parede': 0,
  'foto-final': 0,
  luneta: 1,
  // Gruta
  desenhos: 0,
  'vao-pedra': 0,
  'marcas-chao': 0,
  estela: 2,
} as const;

/** Objetos do cenário LPC. Nas casas, (x, y) é o tile do canto superior esquerdo do desenho. */
export interface SceneProp {
  kind: keyof typeof PROP_WIDTH;
  x: number;
  y: number;
}

export interface TownMapDef {
  nodeId: string;
  biome: BiomeId;
  displayName?: string;
  displaySubtitle?: string;
  routeBetween?: [string, string];
  /** Presente nas cidades já refeitas com cenário LPC */
  scene?: {
    props: SceneProp[];
    /** Água doce, com margem de grama; sem isso a água é mar, com praia */
    rio?: boolean;
    /** Só no mapa dos arredores (`areaData.ts`): linhas acima destas usam água doce e árvores do bosque */
    bands?: { rio: number; forest: number };
    /** Cômodo fechado: sem vento nem pássaros. O valor escolhe piso e paredes em `interiorArt.ts` */
    interior?: 'loja' | 'casa' | 'vizinha' | 'cafe' | 'praia' | 'gruta';
  };
  grid: string[];
  spawn: { x: number; y: number };
  npcs: MapNpcSpawn[];
  townsfolk?: MapTownsfolk[];
  shopKeeper?: MapShopKeeper;
  signs: MapSign[];
  things?: MapThing[];
  exits: MapExit[];
  chests?: MapChest[];
}

/** Depois do pedido do Bento, a Dona Cida passa as tardes no café. */
const hasCoffeeDate = (s: Pick<SaveData, 'storyFlags'>): boolean => s.storyFlags.includes('pedido/convite-da-final/fim');

const MIRANTE_SEAL: MapExit['seal'] = {
  title: 'Trilha em obras',
  closed: 'Um cavalete fecha a trilha. O recado diz: “Mirante sem corrimão. Volto a abrir quando o ferro chegar do Bosque da Lâmina. Tonho.”',
  look: 'cavalete',
  needsBadges: 1,
};

export const TOWN_MAPS: Record<string, TownMapDef> = {
  'porto-inicial': {
    nodeId: 'porto-inicial',
    biome: 'grass',
    scene: {
      props: [
        { kind: 'casa-tijolo', x: 4, y: 1 },
        { kind: 'loja', x: 21, y: 3 },
        { kind: 'casa-pedra', x: 2, y: 9 },
        { kind: 'cafe', x: 23, y: 15 },
        { kind: 'casa-praia', x: 30, y: 15 },
        { kind: 'poste', x: 29, y: 17 },
        { kind: 'poste', x: 11, y: 7 },
        { kind: 'poste', x: 20, y: 7 },
        { kind: 'poste', x: 14, y: 16 },
        { kind: 'poste', x: 17, y: 16 },
        { kind: 'barril', x: 22, y: 7 },
        { kind: 'barril', x: 11, y: 18 },
        { kind: 'caixote', x: 12, y: 18 },
        { kind: 'caixote', x: 18, y: 18 },
        { kind: 'luneta', x: 16, y: 22 },
        { kind: 'ringue', x: 35, y: 4 },
        { kind: 'poste', x: 33, y: 10 },
        { kind: 'poste', x: 44, y: 10 },
        { kind: 'poste', x: 32, y: 5 },
      ],
    },
    grid: [
      'tTtTtTtTtTtTtTtEEtTtTtTtTtTtTtTttTtTtTtTtTtTtTtT',
      'TtTtTtTtTtTtTtt::ttTtTtTtTtTtTtTTtTtTtTtTtTtTtTt',
      'Tt.............::.............tT..............tT',
      'tT...HHHH......::....PPPPPP...Tt..FFFFFFFFFFFFTt',
      'Tt...HHHH......::..T.PPPPPP...tT..F::::::::::FtT',
      'tT...HHHHf.T...::....PPPPPP.Y.Tt..F::::::::::FTt',
      'Tt...hhdhff..s.::...fppppbp...tT.::::::::::::FtT',
      'tTY.rs.:.....::::::..r...:.r..Tt.:F::::::::::FTt',
      'Tt.....:::::::::::::::::::::::::::F::::::::::FtT',
      'tT..........::::::::..........Tt..FFFF.::.FFFFTt',
      'Tt.HHHHHH...::::::::FFF..FFFo.tT.....s.::.....tT',
      'tT.HHHHHH...::::::::FRf..fRF..Tt#######==#######',
      'Tt.HHHHHH....::::::.Fff..ffF..tT#######==#######',
      'tT.HHHHHHf.....::...FRf..fRF..Tt#######==###C###',
      'Tt.hdhh...r.T..::...FFFFFFFF..tT.......::...:.tT',
      'tT.r:::::::::::::.T....PPPPPP.PPPPPP...::::::.Tt',
      'Ttf............::...f..PPPPPP.PPPPPP...::...f.tT',
      'aaaaaaaaaaoaaaakkaaaaaaPPPPPPaPPPPPPaaaaaaaaaaaE',
      'aaaoaaaaaaaaaaakkaaaaaappppbpappppbpoaaaoaaaaaaE',
      '~~~~~~aaaaaaaaakkaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      '~~~~~~~~~~~~~~~BB~~~~~~~~~aaaaaaaaaaaaaaaaaaa~~~',
      '~~~~~~~~~~~~~~~BB~~~~~~~~~~~~~~~~~~aaaaaaaa~~~~~',
      '~~~~~~~~~~~~~~~BB~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    spawn: { x: 15, y: 10 },
    npcs: [
      { id: 'novato-leo', x: 39, y: 5, facing: 'down', maxBadges: 7 },
      { id: 'heroi-icaro', x: 20, y: 9, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-porto-1',
        x: 18,
        y: 11,
        facing: 'left',
        name: 'Guia Bia',
        role: 'Moradora',
        quote: 'Dica: clique em um espaço verde ao jogar uma carta da mão para escolher onde e em que posição invocá-la!',
        spriteId: 'shop',
        periods: ['dia', 'tarde'],
      },
      {
        id: 'folk-vizinha-2',
        x: 12,
        y: 12,
        facing: 'down',
        name: 'Duda',
        role: 'Neta da Dona Cida',
        quote: 'De tarde a vovó me deixa brincar aqui fora. Quer apostar quem acha mais brilhinho no chão?',
        wander: 2,
        periods: ['tarde'],
        placeQuote: true,
      },
      {
        id: 'folk-porto-2',
        x: 15,
        y: 8,
        facing: 'down',
        name: 'Juca',
        role: 'Morador',
        quote: 'Aposto uma corrida até o píer! Dica: segurando Shift você vai bem mais rápido.',
        wander: 3,
        periods: ['dia', 'tarde'],
        when: (save) => !isJucaAway(save),
      },
      {
        id: 'folk-porto-3',
        x: 21,
        y: 15,
        facing: 'left',
        name: 'Rosa',
        role: 'Jardineira',
        quote: 'A Lina jura que chegou pacote novo hoje. Ela jura isso todo dia… e eu compro todo dia.',
        wander: 1,
        periods: ['dia', 'tarde'],
      },
      {
        id: 'folk-porto-4',
        x: 15,
        y: 21,
        facing: 'down',
        name: 'Seu Nilo',
        role: 'Marinheiro',
        quote: 'O Tito, lá da Rota 1, diz que peixe bom é de lago. Ganhe dele num duelo e avise que o mar mandou lembranças.',
        periods: ['dia', 'tarde'],
      },
      {
        id: 'professor-aurel',
        x: 16,
        y: 18,
        facing: 'right',
        name: 'Professor Aurel',
        role: 'Pesquisador',
        quote: 'Na maré baixa, esta praia vive mostrando coisas novas.',
        maxBadges: 2,
      },
      {
        id: 'folk-porto-5',
        x: 42,
        y: 10,
        facing: 'left',
        name: 'Seu Otto',
        role: 'Zelador da quadra',
        quote: 'Esta quadra é mais velha que o píer. Tem copa aberta, mas só inscrevo quem já ganhou um duelo aqui. Comece pelo Léo!',
      },
      {
        id: 'folk-porto-6',
        x: 42,
        y: 16,
        facing: 'up',
        name: 'Ana',
        role: 'Catadora de conchas',
        quote: 'Sai um vento gelado daquela gruta, sentiu? Meu irmão jura que lá dentro tem uma porta sem maçaneta.',
        periods: ['dia', 'tarde'],
      },
      {
        id: 'folk-porto-7',
        x: 45,
        y: 17,
        facing: 'left',
        name: 'Tonho',
        role: 'Carpinteiro',
        quote: 'O barranco cedeu e levou o corrimão do Mirante. A madeira eu já tenho. Faltam os ganchos da Iara, lá do Bosque da Lâmina. Logo, logo eu abro!',
        maxBadges: 0,
      },
    ],
    things: [
      { x: 16, y: 22, title: 'Luneta', text: 'Lá longe, no meio da água, dá para ver as luzes da Ilha do Grande Torneio.' },
    ],
    signs: [
      { x: 13, y: 6, text: 'Vila Porto das Cartas — Ao norte fica a Rota 1 (Trilha da Brisa).' },
      { x: 5, y: 7, text: 'Casa de {nome}.' },
      { x: 37, y: 10, text: 'Quadra da Vila. Aberta a qualquer hora. A escada leva à enseada.' },
    ],
    chests: [
      { id: 'chest-porto-1', x: 22, y: 17, rewardDp: 100, label: 'Baú da Praia' },
    ],
    exits: [
      { x: 15, y: 0, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 16, y: 0, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 25, y: 6, targetNodeId: 'loja-porto', label: 'Loja da Lina' },
      { x: 7, y: 6, targetNodeId: 'casa-jogador', label: 'Sua casa' },
      { x: 4, y: 14, targetNodeId: 'casa-vizinha', label: 'Casa da Dona Cida' },
      { x: 27, y: 18, targetNodeId: 'cafe-porto', label: 'Café Maresia' },
      { x: 34, y: 18, targetNodeId: 'casa-praia', label: 'Casa da Teresa' },
      { x: 44, y: 13, targetNodeId: 'gruta-mare', label: 'Gruta da Maré' },
      ...[17, 18].map((y) => ({ x: 47, y, targetNodeId: 'mirante', label: 'Trilha do Mirante', seal: MIRANTE_SEAL })),
    ],
  },

  mirante: {
    nodeId: 'mirante',
    biome: 'grass',
    displayName: 'Mirante do Vigia',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      props: [
        { kind: 'pedrao', x: 17, y: 4 },
        { kind: 'fogueira', x: 12, y: 6 },
        { kind: 'toco', x: 10, y: 6 },
        { kind: 'toco', x: 14, y: 6 },
        { kind: 'luneta', x: 13, y: 10 },
        { kind: 'poste', x: 7, y: 7 },
        { kind: 'caixote', x: 4, y: 7 },
        { kind: 'barril', x: 5, y: 7 },
      ],
    },
    grid: [
      'tTtTtTtTtTtTtTtTtTtTtTtT',
      'TtTtTtTtTtTtTtTtTtTtTtTt',
      'tT....f.....ff.......YtT',
      'Tt..Y.....r....o..f...Tt',
      'tT.......:::::::......tT',
      'Tt......:::::::::::...Tt',
      'tT.r....:::::::::::.f.tT',
      'Tt......:::::::::::...Tt',
      'EE::::::::::::::::....tT',
      'EE::::::::::::::......Tt',
      'Tt..f....::::::...r...tT',
      'FFFFFFFFFFFFFFFFFFFFFFFF',
      '########################',
      '########################',
      'aaaaaoaaaaaaaaaaaaoaaaaa',
      '~~~~~~aaaa~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    spawn: { x: 3, y: 8 },
    npcs: [],
    townsfolk: [
      {
        id: 'folk-mirante-1',
        x: 16,
        y: 9,
        facing: 'down',
        name: 'Tonho',
        role: 'Carpinteiro',
        quote: 'Pode encostar no corrimão, que agora ele aguenta! O ferro veio do Bosque; a teimosia é minha. Bonito daqui, não é?',
      },
    ],
    signs: [],
    things: [
      { x: 13, y: 10, title: 'Luneta', text: 'Daqui dá para ver o píer inteiro, a praia e, bem no fundo, a Ilha do Grande Torneio com as bandeiras balançando.' },
      { x: 12, y: 6, title: 'Fogueira', text: 'O Tonho acendeu para fazer café. Embaixo da lenha nova, a terra é preta de fogueiras muito antigas.' },
      {
        x: 17,
        y: 4,
        width: 2,
        title: 'Pedra do vigia',
        text: 'A pedra é lisa de tanta gente sentar. No lado do mar há letras miúdas e manchas de fuligem. Alguém fazia fogo aqui, noite após noite.',
        flag: 'historia/mirante',
      },
    ],
    chests: [{ id: 'chest-mirante-1', x: 20, y: 3, rewardDp: 150, label: 'Baú do Mirante' }],
    exits: [8, 9].map((y) => ({ x: 0, y, targetNodeId: 'porto-inicial', label: 'Praia da Vila Porto' })),
  },

  'gruta-mare': {
    nodeId: 'gruta-mare',
    biome: 'shadow',
    displayName: 'Gruta da Maré',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'gruta',
      props: [{ kind: 'desenhos', x: 5, y: 2 }, { kind: 'vao-pedra', x: 13, y: 2 }],
    },
    grid: [
      'wwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwDwwww',
      'wwww::::wwww::::ww',
      'www:::::::::::::ww',
      'ww::::::::::o:::ww',
      'ww:::~~~~::::::www',
      'ww::~~~~~~::::wwww',
      'ww::~~~~~~:::wwwww',
      'www::~~~~::::wwwww',
      'wwww:::::::::wwwww',
      'wwwwwww:::wwwwwwww',
      'wwwwwwww:wwwwwwwww',
      'wwwwwwwwEwwwwwwwww',
    ],
    spawn: { x: 8, y: 11 },
    npcs: [],
    signs: [],
    things: [
      {
        x: 5,
        y: 2,
        width: 2,
        title: 'Desenhos na parede',
        text: 'Dois retângulos riscados na pedra. Em um, uma ave de asas abertas. No outro, um barco com oito pessoas. A água nunca chegou até aqui para apagar.',
        flag: 'historia/gruta',
      },
    ],
    chests: [{ id: 'chest-gruta-1', x: 3, y: 9, rewardDp: 120, label: 'Baú da Gruta' }],
    exits: [
      { x: 8, y: 13, targetNodeId: 'porto-inicial', label: 'Enseada' },
      {
        x: 13,
        y: 2,
        targetNodeId: 'camara-antiga',
        label: 'Câmara antiga',
        seal: {
          title: 'Porta de pedra',
          flag: 'historia/porta-da-gruta',
          needs: 'historia/peca-da-areia',
          closed: 'Uma laje lisa, sem maçaneta. No meio há um encaixe do tamanho da palma da mão, com um dos lados quebrado.',
          opens: 'A peça de metal da praia entra no encaixe, com lado quebrado e tudo. Alguma coisa pesada se move dentro da parede, e a laje desce.',
        },
      },
    ],
  },

  'camara-antiga': {
    nodeId: 'camara-antiga',
    biome: 'shadow',
    displayName: 'Câmara antiga',
    displaySubtitle: 'Gruta da Maré',
    scene: {
      interior: 'gruta',
      props: [{ kind: 'marcas-chao', x: 4, y: 5 }, { kind: 'estela', x: 5, y: 3 }],
    },
    grid: [
      'wwwwwwwwwwww',
      'wwwwwwwwwwww',
      'wwwwwwwwwwww',
      'ww::::::::ww',
      'ww::::::::ww',
      'ww::::::::ww',
      'ww::::::::ww',
      'www::::::www',
      'wwwww::wwwww',
      'wwwwwEEwwwww',
    ],
    spawn: { x: 5, y: 7 },
    npcs: [],
    signs: [],
    things: [
      {
        x: 5,
        y: 3,
        width: 2,
        title: 'Pedra gravada',
        text: 'Uma figura segura um escudo dentro de um retângulo. Embaixo há oito riscos, e no chão, oito marcas que apontam para fora.',
        flag: 'historia/camara',
        reward: {
          cardId: 32012842,
          dp: 0,
          title: 'Escudo do Milênio',
          text: 'Atrás da pedra, embrulhada em couro seco, havia uma carta. Uma carta comum, de hoje. Então alguém já esteve aqui antes de você… e deixou isto.',
        },
      },
    ],
    exits: [
      { x: 5, y: 9, targetNodeId: 'gruta-mare', label: 'Gruta da Maré' },
      { x: 6, y: 9, targetNodeId: 'gruta-mare', label: 'Gruta da Maré' },
    ],
  },

  'casa-vizinha': {
    nodeId: 'casa-vizinha',
    biome: 'grass',
    displayName: 'Casa da Dona Cida',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'vizinha',
      props: [
        { kind: 'panelas', x: 2, y: 0 },
        { kind: 'janela', x: 3, y: 0 },
        { kind: 'quadro-paisagem', x: 7, y: 0 },
        { kind: 'geladeira', x: 1, y: 3 },
        { kind: 'fogao', x: 2, y: 3 },
        { kind: 'pia', x: 3, y: 3 },
        { kind: 'relogio', x: 6, y: 3 },
        { kind: 'sofa-frente', x: 7, y: 3 },
        { kind: 'estante-livros', x: 10, y: 3 },
        { kind: 'tapete-verde', x: 7, y: 4 },
        { kind: 'cadeira-esquerda', x: 1, y: 6 },
        { kind: 'mesa-cafe', x: 2, y: 6 },
        { kind: 'cadeira-direita', x: 4, y: 6 },
        { kind: 'samambaia', x: 1, y: 8 },
        { kind: 'arvorezinha', x: 10, y: 8 },
        { kind: 'capacho', x: 5, y: 8 },
      ],
    },
    grid: [
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      '     E      ',
    ],
    spawn: { x: 5, y: 8 },
    npcs: [],
    townsfolk: [
      {
        id: 'folk-vizinha-1',
        x: 5,
        y: 4,
        facing: 'down',
        name: 'Dona Cida',
        role: 'Vizinha',
        quote: 'Vai mesmo para a Liga? No meu tempo eu também duelava! Abra aquele baú, guardei uns DP para esse dia.',
        when: (save) => save.period !== 'tarde' || !hasCoffeeDate(save),
      },
      {
        id: 'folk-vizinha-2',
        x: 8,
        y: 6,
        facing: 'down',
        name: 'Duda',
        role: 'Neta da Dona Cida',
        quote: 'A vovó diz que monstro forte sem armadilha é só um alvo grande. Eu acho que ela inventou isso agora.',
        wander: 1,
        periods: ['dia', 'noite'],
      },
    ],
    signs: [],
    things: [
      { x: 1, y: 3, title: 'Geladeira', text: 'Tem um desenho de dragão preso com ímã. Está assinado: “Duda”.' },
      { x: 2, y: 3, title: 'Fogão', text: 'O cheiro é de bolo de fubá. Melhor não mexer.' },
      { x: 6, y: 3, title: 'Relógio', text: 'Tique… taque… Está sete minutos adiantado.' },
      { x: 10, y: 3, title: 'Estante', text: 'Entre os livros de receita há um troféu antigo: “Torneio da Vila Porto — Aparecida, 1º lugar”.' },
    ],
    chests: [{ id: 'chest-vizinha-1', x: 9, y: 7, rewardDp: 100, label: 'Baú da Dona Cida' }],
    exits: [{ x: 5, y: 9, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' }],
  },

  'cafe-porto': {
    nodeId: 'cafe-porto',
    biome: 'grass',
    displayName: 'Café Maresia',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'cafe',
      props: [
        { kind: 'placa-cafe', x: 2, y: 0 },
        { kind: 'panelas', x: 5, y: 0 },
        { kind: 'foto-final', x: 7, y: 0 },
        { kind: 'janela-cortina', x: 10, y: 0 },
        { kind: 'arandela', x: 12, y: 0 },
        { kind: 'fogao', x: 1, y: 3 },
        { kind: 'pia', x: 2, y: 3 },
        { kind: 'geladeira', x: 4, y: 3 },
        { kind: 'estante-livros', x: 6, y: 3 },
        { kind: 'caixas', x: 6, y: 4 },
        { kind: 'balcao-cafe', x: 1, y: 5 },
        { kind: 'sofa-frente', x: 9, y: 3 },
        { kind: 'arvorezinha', x: 12, y: 3 },
        { kind: 'cadeira-esquerda', x: 8, y: 6 },
        { kind: 'mesa-cafe', x: 9, y: 6 },
        { kind: 'cadeira-direita', x: 11, y: 6 },
        { kind: 'cadeira-esquerda', x: 1, y: 8 },
        { kind: 'mesa-duelo', x: 2, y: 8 },
        { kind: 'cadeira-direita', x: 4, y: 8 },
        { kind: 'samambaia', x: 12, y: 9 },
        { kind: 'capacho', x: 6, y: 9 },
      ],
    },
    grid: [
      ' wwwwwwwwwwww ',
      ' wwwwwwwwwwww ',
      ' wwwwwwwwwwww ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      '      E       ',
    ],
    spawn: { x: 6, y: 9 },
    npcs: [],
    townsfolk: [
      {
        id: 'folk-cafe-1',
        x: 3,
        y: 4,
        facing: 'down',
        name: 'Bento',
        role: 'Dono do Café Maresia',
        quote: 'Bem-vindo ao Maresia! Aqui o café é forte e o boato é de graça. Vai querer qual?',
      },
      {
        id: 'folk-cafe-2',
        x: 2,
        y: 7,
        facing: 'down',
        name: 'Zeca',
        role: 'Duelista',
        quote: 'Estou há três turnos com a mesma mão. A Malu finge que não percebeu. Ela percebeu.',
        periods: ['dia', 'tarde'],
      },
      {
        id: 'folk-cafe-3',
        x: 3,
        y: 9,
        facing: 'up',
        name: 'Malu',
        role: 'Duelista',
        quote: 'Regra número um: não cante vitória com armadilha virada na mesa do outro. O Zeca já cantou duas vezes hoje.',
        periods: ['dia', 'tarde'],
      },
      {
        id: 'folk-cafe-4',
        x: 10,
        y: 8,
        facing: 'up',
        name: 'Viajante',
        role: 'Freguês da noite',
        quote: 'Passei por aqui de barco, faz muitos anos. Havia um fogo aceso no alto do morro. Perguntei quem acendia, e ninguém na vila sabia de fogo nenhum.',
        periods: ['noite'],
      },
      {
        id: 'folk-porto-4',
        x: 8,
        y: 8,
        facing: 'left',
        name: 'Seu Nilo',
        role: 'Marinheiro',
        quote: 'De noite o píer fica gelado, então eu venho esquentar os ossos. Se trouxe peixe, eu compro aqui mesmo.',
        periods: ['noite'],
        placeQuote: true,
      },
      {
        id: 'folk-vizinha-1',
        x: 10,
        y: 5,
        facing: 'down',
        name: 'Dona Cida',
        role: 'Finalista',
        quote: 'O bolo está quase bom. Vou ter que voltar amanhã, só para conferir. E depois de amanhã também.',
        periods: ['tarde'],
        when: hasCoffeeDate,
        placeQuote: true,
      },
    ],
    signs: [],
    things: [
      { x: 7, y: 2, title: 'Foto antiga', text: 'Final do torneio da vila, trinta anos atrás. Uma moça de óculos levanta o troféu. Do outro lado da mesa, um rapaz de avental aplaude com os olhos vermelhos.' },
      { x: 2, y: 8, width: 2, title: 'Mesa de desafios', text: 'As cartas estão arrumadas no meio de um duelo.', puzzles: true },
      { x: 9, y: 6, width: 2, title: 'Mesa da janela', text: 'O café chega sem você pedir. Quer ficar aqui e deixar o tempo passar?', rest: true },
      { x: 9, y: 3, width: 3, title: 'Sofá', text: 'Alguém esqueceu um caderno de partidas entre as almofadas. Última linha: “Perdi para uma criança de novo. Ela pediu revanche por pena.”' },
    ],
    exits: [{ x: 6, y: 10, targetNodeId: 'porto-inicial', label: 'Rua da praia' }],
  },

  'casa-praia': {
    nodeId: 'casa-praia',
    biome: 'grass',
    displayName: 'Casa da Teresa',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'praia',
      props: [
        { kind: 'mapa-parede', x: 6, y: 0 },
        { kind: 'janela-cortina', x: 3, y: 0 },
        { kind: 'panelas', x: 9, y: 0 },
        { kind: 'estante-livros', x: 1, y: 3 },
        { kind: 'mesa-costura', x: 2, y: 3 },
        { kind: 'relogio', x: 5, y: 3 },
        { kind: 'pia', x: 7, y: 3 },
        { kind: 'fogao', x: 9, y: 3 },
        { kind: 'geladeira', x: 10, y: 3 },
        { kind: 'tapete-sala', x: 2, y: 6 },
        { kind: 'sofa', x: 2, y: 8 },
        { kind: 'cadeira-esquerda', x: 7, y: 6 },
        { kind: 'mesa-cafe', x: 8, y: 6 },
        { kind: 'cadeira-direita', x: 10, y: 6 },
        { kind: 'samambaia', x: 1, y: 8 },
        { kind: 'arvorezinha', x: 10, y: 8 },
        { kind: 'capacho', x: 6, y: 8 },
      ],
    },
    grid: [
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      '      E     ',
    ],
    spawn: { x: 6, y: 8 },
    npcs: [],
    townsfolk: [
      {
        id: 'folk-praia-1',
        x: 3,
        y: 4,
        facing: 'down',
        name: 'Teresa',
        role: 'Costureira',
        quote: 'Entre, a casa é pequena mas cabe todo mundo! Se vir o Juca ou a Ana por aí, diga que o jantar não espera.',
      },
      {
        id: 'folk-porto-2',
        x: 4,
        y: 7,
        facing: 'up',
        name: 'Juca',
        role: 'Filho da Teresa',
        quote: 'A mamãe disse que mapa não é brinquedo. Aí eu mostrei o do meu avô e ela ficou quieta um tempão.',
        wander: 1,
        periods: ['noite'],
        when: (save) => !isJucaAway(save),
        placeQuote: true,
      },
      {
        id: 'folk-porto-6',
        x: 8,
        y: 5,
        facing: 'down',
        name: 'Ana',
        role: 'Filha da Teresa',
        quote: 'Conta para o Juca que a porta da gruta existe? Quer dizer, foi ele que me contou. Agora ele diz que inventou!',
        periods: ['noite'],
        placeQuote: true,
      },
    ],
    signs: [],
    things: [
      { x: 6, y: 2, title: 'Mapa na parede', text: 'A Vila Porto desenhada à mão, casa por casa. No canto: “Juca, pescador”. No mar, do lado do píer, alguém apagou alguma coisa com cuidado.' },
      { x: 1, y: 3, title: 'Estante', text: 'Livros de costura, um dicionário sem capa e um barquinho de madeira. No casco está escrito “Teresa”.' },
      { x: 2, y: 3, width: 2, title: 'Mesa de costura', text: 'Uma camiseta vermelha com o cotovelo remendado pela quarta vez. Só pode ser do Juca.' },
      { x: 5, y: 3, title: 'Relógio', text: 'Bate mais alto que a máquina de costura. O chão range bem na frente dele.' },
      { x: 10, y: 3, title: 'Geladeira', text: 'Lista presa com ímã: leite, linha azul, “conversar com a Ana sobre ir à praia de noite”. A última está sublinhada.' },
    ],
    exits: [{ x: 6, y: 9, targetNodeId: 'porto-inicial', label: 'Rua da praia' }],
  },

  'casa-jogador': {
    nodeId: 'casa-jogador',
    biome: 'grass',
    displayName: 'Sua casa',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'casa',
      props: [
        { kind: 'poster-neon', x: 3, y: 0 },
        { kind: 'poster-sol', x: 4, y: 0 },
        { kind: 'janela-cortina', x: 6, y: 0 },
        { kind: 'quadro-paisagem', x: 7, y: 0 },
        { kind: 'cama', x: 1, y: 4 },
        { kind: 'criado-mudo', x: 3, y: 3 },
        { kind: 'computador', x: 4, y: 3 },
        { kind: 'samambaia', x: 6, y: 3 },
        { kind: 'televisao', x: 7, y: 3 },
        { kind: 'estante-livros', x: 10, y: 3 },
        { kind: 'tapete-sala', x: 7, y: 4 },
        { kind: 'sofa', x: 7, y: 6 },
        { kind: 'cadeira-esquerda', x: 1, y: 7 },
        { kind: 'mesa-cafe', x: 2, y: 7 },
        { kind: 'cadeira-direita', x: 4, y: 7 },
        { kind: 'arvorezinha', x: 10, y: 8 },
        { kind: 'capacho', x: 6, y: 8 },
      ],
    },
    grid: [
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' wwwwwwwwww ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      ' mmmmmmmmmm ',
      '      E     ',
    ],
    spawn: { x: 6, y: 8 },
    npcs: [],
    signs: [],
    things: [
      {
        x: 4,
        y: 3,
        width: 2,
        title: 'Computador',
        text: 'O que você quer abrir?',
        action: { label: 'Editar deck', href: '/deck.html?from=mapa' },
        computer: true,
      },
      { x: 1, y: 4, width: 2, title: 'Cama', text: 'Dá vontade de ficar mais cinco minutos… A Liga pode esperar um pouquinho?', rest: true },
      { x: 3, y: 3, title: 'Criado-mudo', text: 'Um abajur e o primeiro envelope de cartas que você abriu na vida.' },
      { x: 7, y: 3, width: 3, title: 'Televisão', text: 'Reprise do último Grande Torneio. Órion vence a final sem nem mudar de expressão.' },
      { x: 10, y: 3, title: 'Estante', text: 'Revistas de duelo, um manual de regras bem gasto e um caderno cheio de ideias de deck.' },
      { x: 2, y: 7, width: 2, title: 'Mesa', text: 'O café da manhã ainda está na mesa. Duelar de barriga vazia é pedir para perder.' },
    ],
    exits: [{ x: 6, y: 9, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' }],
  },

  'loja-porto': {
    nodeId: 'loja-porto',
    biome: 'grass',
    displayName: 'Loja da Lina',
    displaySubtitle: 'Vila Porto das Cartas',
    scene: {
      interior: 'loja',
      props: [
        { kind: 'letreiro', x: 6, y: 0 },
        { kind: 'janela', x: 4, y: 0 },
        { kind: 'janela', x: 9, y: 0 },
        { kind: 'arandela', x: 1, y: 0 },
        { kind: 'arandela', x: 12, y: 0 },
        { kind: 'passadeira', x: 6, y: 6 },
        { kind: 'tapete-ramos', x: 8, y: 7 },
        { kind: 'arvorezinha', x: 1, y: 3 },
        { kind: 'estante', x: 2, y: 3 },
        { kind: 'estante', x: 3, y: 3 },
        { kind: 'estante', x: 5, y: 3 },
        { kind: 'estante-baixa', x: 6, y: 3 },
        { kind: 'estante-baixa', x: 7, y: 3 },
        { kind: 'estante', x: 8, y: 3 },
        { kind: 'vitrine', x: 10, y: 3 },
        { kind: 'vitrine', x: 11, y: 3 },
        { kind: 'arvorezinha', x: 12, y: 3 },
        { kind: 'caixas', x: 4, y: 4 },
        { kind: 'samambaia', x: 9, y: 4 },
        { kind: 'balcao', x: 4, y: 5 },
        { kind: 'estante-baixa', x: 2, y: 7 },
        { kind: 'estante-baixa', x: 3, y: 7 },
        { kind: 'cadeira-esquerda', x: 9, y: 8 },
        { kind: 'mesa-duelo', x: 10, y: 8 },
        { kind: 'cadeira-direita', x: 12, y: 8 },
        { kind: 'caixas', x: 1, y: 9 },
      ],
    },
    grid: [
      ' wwwwwwwwwwww ',
      ' wwwwwwwwwwww ',
      ' wwwwwwwwwwww ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      ' mmmmmmmmmmmm ',
      '      EE      ',
    ],
    spawn: { x: 6, y: 9 },
    npcs: [],
    townsfolk: [
      {
        id: 'folk-loja-1',
        x: 3,
        y: 8,
        facing: 'up',
        name: 'Colecionador Nico',
        role: 'Colecionador',
        quote: 'Tem repetida? Tem coleção? Então puxa uma cadeira! A Lina diz que eu já faço parte dos móveis.',
      },
    ],
    shopKeeper: {
      x: 6,
      y: 4,
      name: 'Lina',
      quote: 'Olá! Esta é a Loja de Cartas. Quer montar seu deck ou abrir pacotes de reforço?',
    },
    signs: [],
    exits: [
      { x: 6, y: 10, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 7, y: 10, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
    ],
  },

  'rota-1': {
    nodeId: 'rota-1',
    biome: 'grass',
    displayName: 'Rota 1 — Trilha da Brisa',
    displaySubtitle: 'Ligação • Vila Porto ↔ Bosque da Lâmina',
    routeBetween: ['porto-inicial', 'floresta-lamina'],
    scene: {
      rio: true,
      props: [
        { kind: 'cachoeira', x: 5, y: 9 },
        { kind: 'pedrao', x: 9, y: 12 },
        { kind: 'fogueira', x: 8, y: 22 },
        { kind: 'toco', x: 5, y: 22 },
        { kind: 'toco', x: 11, y: 23 },
        { kind: 'lenha', x: 5, y: 20 },
        { kind: 'barril', x: 14, y: 22 },
        { kind: 'caixote', x: 14, y: 23 },
        { kind: 'poste', x: 15, y: 19 },
        { kind: 'poste', x: 16, y: 12 },
      ],
    },
    grid: [
      'TtTtTtTtTtTtTEETtTtTtTtTtTtT',
      'tTTtTtTtTtTt.::.TtTtTtTtTtTt',
      'TttTtT......::.....fftTtTttT',
      'tT......R...::....,....T..Tt',
      'Tt..~~~~....::..s...f.....tT',
      'tT.~~~~~~...::.......o...YTt',
      'Tt.~~~~~....:::::....ff...tT',
      'tT..~~~..f.....:::::.fRf..Tt',
      'Tt...~~...........::......tT',
      '#####~~###########==########',
      '##################==########',
      '##################==########',
      'Tt..~~~~~~........::......tT',
      'tT.~~~~~~~~.......::..o...Tt',
      'Tt.~~~~~~~~..f..:::::..ff.tT',
      'tT..~~~~~~~.....:::::.ff..Tt',
      'Tt...~~~~~~~....::........tT',
      'tT....~~~~~~~~~~BB~~~~~~~~~~',
      'Tt.....~~~~~~~~~BB~~~~~~~~~~',
      'tT......f.......::........Tt',
      'Tt..T....:::::::::..f.....tT',
      'tT.....:::::::::::...TtT..Tt',
      'Tt....::::::....::..Tt....tT',
      'tT....:::::.....::..Trrr..Tt',
      'Tt..f..:::......::........tT',
      'tT.............:::........Tt',
      'Tt.f..........:::..ff.ff..tT',
      'tT..TT.......:::....fff.f.Tt',
      'Tt..TtT..s...::......f....tT',
      'tT...T.......::......fRf..Tt',
      'Tt....,......::....ff.....tT',
      'tTTtTtTt.....::......TtTtTTt',
      'TttTtTtTtTt..::..tTtTtTtTttT',
      'TtTtTtTtTtTtTEETtTtTtTtTtTtT',
    ],
    spawn: { x: 13, y: 31 },
    npcs: [
      { id: 'pescador-tito', x: 12, y: 16, facing: 'left' },
      { id: 'aprendiz-nara', x: 19, y: 13, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-rota-1',
        x: 9,
        y: 21,
        facing: 'down',
        name: 'Campista Davi',
        role: 'Viajante',
        quote: 'Parei para descansar antes do Bosque. Se um duelo ficar difícil, volte à Loja da Lina e reforce o deck com os DP que ganhou!',
      },
    ],
    signs: [
      { x: 9, y: 28, text: 'Rota 1 — Trilha da Brisa. Norte: Bosque da Lâmina (Arena #1) • Sul: Vila Porto das Cartas.' },
      { x: 16, y: 4, text: 'Adiante: Bosque da Lâmina. O Mestre Renan só respeita quem ataca na hora certa!' },
    ],
    chests: [
      { id: 'chest-rota-1', x: 22, y: 22, rewardDp: 150, label: 'Baú da Trilha' },
    ],
    exits: [
      { x: 13, y: 33, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 14, y: 33, targetNodeId: 'porto-inicial', label: 'Vila Porto das Cartas' },
      { x: 13, y: 0, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 14, y: 0, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
    ],
  },

  'floresta-lamina': {
    nodeId: 'floresta-lamina',
    biome: 'forest',
    scene: {
      props: [
        { kind: 'dojo', x: 4, y: 2 },
        { kind: 'casa-tijolo', x: 3, y: 21 },
        { kind: 'bancada', x: 18, y: 8 },
        { kind: 'bigorna', x: 21, y: 8 },
        { kind: 'rebolo', x: 23, y: 8 },
        { kind: 'barril', x: 25, y: 9 },
        { kind: 'lobo', x: 10, y: 11 },
        { kind: 'lobo', x: 18, y: 11 },
        { kind: 'ringue', x: 10, y: 13 },
        { kind: 'poste-treino', x: 5, y: 15 },
        { kind: 'poste-treino', x: 7, y: 16 },
        { kind: 'poste-treino', x: 5, y: 17 },
        { kind: 'poste-treino', x: 24, y: 15 },
        { kind: 'poste-treino', x: 26, y: 17 },
        { kind: 'lenha', x: 24, y: 25 },
        { kind: 'lenha', x: 23, y: 23 },
        { kind: 'toco', x: 19, y: 25 },
        { kind: 'toco', x: 24, y: 22 },
        { kind: 'poste', x: 12, y: 20 },
        { kind: 'poste', x: 17, y: 20 },
        { kind: 'poste', x: 9, y: 8 },
      ],
    },
    grid: [
      'TtTtTtTtTtTtYtEEtYtYtTtYtTtTtT',
      'tTYtYtYtYtTtT.::.YtYtYtYtTtYYt',
      'YttTtYtTtY....::....YtYtTtYttY',
      'tYtY.HHHHHH...::..f.r..YtTtYTt',
      'TtT..HHHHHH...::......YtTtTttY',
      'tTY..HHHHHH...::........YtTtYt',
      'Ttt..HHHHHH...::.........tTttT',
      'tYT..hDhh.....::..........TtYt',
      'Ttt...:..f....::...........YtY',
      'tTT...::::::::::::::::....tTYt',
      'Ytt...........::..........TttT',
      'tT...T........::......r...Y.Tt',
      'Yt.r.....FFFF.::.FFFF....r..tY',
      'tY..Y....F::::::::::F....Y..Tt',
      'Tt.......F::::::::::F.......tY',
      'tY.......F::::::::::F.......Tt',
      'Yt.......F::::::::::F.......tY',
      'tY.f.....F::::::::::F.....f.Tt',
      'Tt.......FFFF.::.FFFF.......tT',
      'tT...........::::...........Tt',
      'Yt..T..::::::::::::::::..T..tT',
      'tT.....:......::......:.....Tt',
      'Tt.....:...T..::......:..oo.tY',
      'tT..HHHH:.....::......:.....Tt',
      'Tt..HHHH:.....::....T.:...f.tY',
      'tT..HHHH:.....::......:.....Tt',
      'Tt..hhdh:..R..::s...::::....tT',
      'tYT...:::.....::...........TYt',
      'TttY..........::.........YtYtY',
      'tYTtTtTtTtTtY.::.YtYtTtTtTtTTt',
      'YtTtTtYtYtYtTtEEtYtYtYtYtYtTtT',
    ],
    spawn: { x: 14, y: 23 },
    npcs: [{ id: 'mestre-renan', x: 14, y: 14, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-floresta-1',
        x: 12,
        y: 22,
        facing: 'right',
        name: 'Escoteiro Caio',
        role: 'Treinador',
        quote: 'Monstros Nível 5 ou 6 exigem 1 tributo! Use cartas como Fissura para abrir caminho antes de atacar.',
      },
      {
        id: 'folk-floresta-2',
        x: 22,
        y: 9,
        facing: 'down',
        name: 'Ferreira Iara',
        role: 'Ferreira',
        quote: 'O deck do Renan é quase todo de Guerreiros. Guarde uma armadilha para quando a Força de Ataque dos Goblins vier com 2300 de ATK!',
      },
    ],
    signs: [
      { x: 16, y: 26, text: 'Bosque da Lâmina — Arena #1 (Guerreiros). O Mestre Renan aguarda no ringue!' },
    ],
    chests: [
      { id: 'chest-floresta-1', x: 26, y: 23, rewardDp: 150, label: 'Baú do Bosque' },
    ],
    exits: [
      { x: 14, y: 30, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 15, y: 30, targetNodeId: 'rota-1', label: 'Rota 1 — Trilha da Brisa' },
      { x: 14, y: 0, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 15, y: 0, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
    ],
  },

  'rota-2': {
    nodeId: 'rota-2',
    biome: 'forest',
    displayName: 'Rota 2 — Caminho das Brumas',
    displaySubtitle: 'Ligação • Bosque ↔ Torre Arcana',
    routeBetween: ['floresta-lamina', 'torre-sombras'],
    grid: [
      'TTTTTTTTT:EE:TTTTTTTTT',
      'TT..o....::::....o..TT',
      'T..~~~..::::::..FF...T',
      'T.~~~~~..::::...f.,..T',
      'T..~~~..s::::...TT...T',
      'T...,....::::........T',
      'T.FF..::::::::::..o..T',
      'T..f..::..o...::..f..T',
      'T..o..::..f...::.....T',
      'T..,.:::::::::::.,...T',
      'T.TT.....::::..FF.TT.T',
      'T..f..o..::::...f....T',
      'TT...,...::::...,...TT',
      'TTTTTTTTT::::TTTTTTTTT',
      'TTTTTTTTT:EE:TTTTTTTTT',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 8, y: 4, text: 'Rota 2 — Norte: Torre Arcana (exige 1 Insígnia) • Sul: Bosque da Lâmina.' },
    ],
    chests: [
      { id: 'chest-rota-2', x: 19, y: 8, rewardDp: 200, label: 'Baú das Brumas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 11, y: 14, targetNodeId: 'floresta-lamina', label: 'Bosque da Lâmina' },
      { x: 10, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 0, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
    ],
  },

  'torre-sombras': {
    nodeId: 'torre-sombras',
    biome: 'mystic',
    grid: [
      '#########:EE:#########',
      '#..,.....::::.....,..#',
      '#.TT...GGGGGGGG...TT.#',
      '#.f....gggDDggg....f.#',
      '#...,..s..==..,...o..#',
      '#.:::::::====:::::::.#',
      '#.::..~...::...~..::.#',
      '#.::.~~~..::..~~~.::.#',
      '#.::..~...::...~..::.#',
      '#.::..,..::::..,..::.#',
      '#.TT..::::::::::..TT.#',
      '#..f...FF::::FF...f..#',
      '#...o....::::....o...#',
      '###::::::::::::::::###',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-vulto', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-helena', x: 10, y: 5, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-torre-1',
        x: 4,
        y: 9,
        facing: 'right',
        name: 'Aprendiz Sara',
        role: 'Estudiosa',
        quote: 'Um homem de roupa escura quer levar os livros mais velhos da biblioteca. A Mestra Helena disse não, e ele não foi embora.',
        spriteId: 'shop',
      },
      {
        id: 'juca-torre',
        x: 15,
        y: 9,
        facing: 'left',
        name: 'Juca',
        role: 'Morador da Vila Porto',
        quote: 'Aqui tem livro que nem cabe na minha casa!',
        when: isJucaAway,
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Torre Arcana — Arena #2 (Magos). Biblioteca aberta a todos, mas os livros não saem daqui.' },
    ],
    chests: [
      { id: 'chest-torre-1', x: 18, y: 9, rewardDp: 200, label: 'Baú da Torre' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 11, y: 14, targetNodeId: 'rota-2', label: 'Rota 2 — Caminho das Brumas' },
      { x: 10, y: 0, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 11, y: 0, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
    ],
  },

  'rota-3': {
    nodeId: 'rota-3',
    biome: 'snow',
    displayName: 'Rota 3 — Subida Nevada',
    displaySubtitle: 'Ligação • Torre Arcana ↔ Pico dos Dragões',
    routeBetween: ['torre-sombras', 'pico-dragoes'],
    grid: [
      '#########:EE:#########',
      '##..o....::::....o..##',
      '#...TT..::::::..~~~..#',
      '#..f...FF::::..~~~~~.#',
      '#......s.::::...~~~..#',
      '#..,.:::::::::::.....#',
      '#..o.::..TT...::.FF..#',
      '#....::..f....::.....#',
      '#..,.:::::::::::..o..#',
      '#..FF....::::...TT...#',
      '#...f....::::....f...#',
      '#..o..,..::::..,...o.#',
      '##.......::::.......##',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 7, y: 4, text: 'Rota 3 — Norte: Pico dos Dragões (exige 2 Insígnias) • Sul: Torre Arcana.' },
    ],
    chests: [
      { id: 'chest-rota-3', x: 18, y: 7, rewardDp: 200, label: 'Baú Glacial' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 11, y: 14, targetNodeId: 'torre-sombras', label: 'Torre Arcana' },
      { x: 10, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 0, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
    ],
  },

  'pico-dragoes': {
    nodeId: 'pico-dragoes',
    biome: 'snow',
    grid: [
      '#########:EE:#########',
      '##..o....::::....o..##',
      '#...~..GGGGGGGG..~...#',
      '#..~~~.gggDDggg.~~~..#',
      '#...,..s..==..,...o..#',
      '#..o..::::::::::..o..#',
      '#..#..::..~~..::..#..#',
      '#..#..::.~~~~.::..#..#',
      '#..#..::..~~..::..#..#',
      '#..T..::::::::::..T..#',
      '#..,.FF..::::..FF.,..#',
      '#...o....::::....o...#',
      '#..,..TT.::::.TT..,.##',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-kaio', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-pico-1',
        x: 3,
        y: 11,
        facing: 'right',
        name: 'Alpinista Igor',
        role: 'Viajante',
        quote: 'Dragões têm ATK altíssimo! Armadilhas como Armadura Sakuretsu ou Força do Espelho viram o jogo.',
        spriteId: 'mestre-renan',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Pico dos Dragões — Arena #3 (Dragões). Mestre Kaio domina os céus!' },
    ],
    chests: [
      { id: 'chest-pico-1', x: 19, y: 10, rewardDp: 250, label: 'Baú do Cume' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 11, y: 14, targetNodeId: 'rota-3', label: 'Rota 3 — Subida Nevada' },
      { x: 10, y: 0, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 11, y: 0, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
    ],
  },

  'rota-4': {
    nodeId: 'rota-4',
    biome: 'steel',
    displayName: 'Rota 4 — Estrada de Ferro',
    displaySubtitle: 'Ligação • Pico dos Dragões ↔ Cidadela de Ferro',
    routeBetween: ['pico-dragoes', 'cidadela-ferro'],
    grid: [
      '#########:EE:#########',
      '#..o.....::::.....o..#',
      '#..FF..::::::::..FF..#',
      '#..oo..::....::..oo..#',
      '#...s..::.oo.::......#',
      '#..::::::::::::::::..#',
      '#..::..FF::::FF..::..#',
      '#..::............::..#',
      '#..::::::::::::::::..#',
      '#......oo::::oo......#',
      '#..FF....::::....FF..#',
      '#..o.....::::.....o..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 4 — Norte: Cidadela de Ferro (exige 3 Insígnias) • Sul: Pico dos Dragões.' },
    ],
    chests: [
      { id: 'chest-rota-4', x: 17, y: 7, rewardDp: 250, label: 'Baú da Ferrovia' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 11, y: 14, targetNodeId: 'pico-dragoes', label: 'Pico dos Dragões' },
      { x: 10, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 0, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
    ],
  },

  'cidadela-ferro': {
    nodeId: 'cidadela-ferro',
    biome: 'steel',
    grid: [
      '#########:EE:#########',
      '#..o.....::::.....o..#',
      '#.PPPP..GGGGGG..HHHH.#',
      '#.pbpp..ggDDgg..hdhh.#',
      '#..::..s..==..,...::.#',
      '#.::::::::::::::::::.#',
      '#.::..FF..::..FF..::.#',
      '#.::..oo..::..oo..::.#',
      '#.::..FF..::..FF..::.#',
      '#.::::::::::::::::::.#',
      '#..,.....::::.....,..#',
      '#.FF..o..::::..o..FF.#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-bruno', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-cidadela-1',
        x: 15,
        y: 4,
        facing: 'left',
        name: 'Engenheira Tati',
        role: 'Técnica',
        quote: 'Contra o Jinzo de Bruno, Armadilhas não funcionam! Aposte em Magias como Buraco Negro ou Fissura.',
        spriteId: 'shop',
      },
      {
        id: 'aurel-cidadela',
        x: 7,
        y: 9,
        facing: 'down',
        name: 'Professor Aurel',
        role: 'Pesquisador',
        quote: 'Eu sei o que parece. Mas quando a água acaba, ninguém pergunta quem pagou pela resposta.',
        minBadges: 3,
        maxBadges: 7,
      },
    ],
    shopKeeper: {
      x: 3,
      y: 4,
      name: 'Atendente Lucas',
      quote: 'Cidadela de Ferro! Precisa de reforços para encarar o Jinzo do Mestre Bruno?',
    },
    signs: [
      { x: 7, y: 4, text: 'Cidadela de Ferro — Arena #4 (Máquinas & Controle).' },
    ],
    chests: [
      { id: 'chest-cidadela-1', x: 18, y: 10, rewardDp: 250, label: 'Baú de Aço' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 11, y: 14, targetNodeId: 'rota-4', label: 'Rota 4 — Estrada de Ferro' },
      { x: 10, y: 0, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 11, y: 0, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
    ],
  },

  'rota-5': {
    nodeId: 'rota-5',
    biome: 'coast',
    displayName: 'Rota 5 — Ponte da Baía',
    displaySubtitle: 'Ligação • Cidadela de Ferro ↔ Porto das Marés',
    routeBetween: ['cidadela-ferro', 'porto-mares'],
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
      '~~..f....::::....f..~~',
      '~..~~~..::::::..~~~..~',
      '~.~~~~~..::::..~~~~~.~',
      '~..~~~.s.::::...~~~..~',
      '~..::::::::::::::::..~',
      '~..::..f..::..f..::..~',
      '~..::.....::.....::..~',
      '~..::::::::::::::::..~',
      '~..FF....::::....FF..~',
      '~~..f....::::....f..~~',
      '~~~..o...::::...o..~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 7, y: 4, text: 'Rota 5 — Norte: Porto das Marés (exige 4 Insígnias) • Sul: Cidadela de Ferro.' },
    ],
    chests: [
      { id: 'chest-rota-5', x: 16, y: 7, rewardDp: 250, label: 'Baú da Maré' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 11, y: 14, targetNodeId: 'cidadela-ferro', label: 'Cidadela de Ferro' },
      { x: 10, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 0, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
    ],
  },

  'porto-mares': {
    nodeId: 'porto-mares',
    biome: 'coast',
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
      '~~..o....::::....o..~~',
      '~..TT..GGGGGGGG..TT..~',
      '~..f...gggDDggg...f..~',
      '~..,...s..==..,...o..~',
      '~..:::::::::::::::...~',
      '~..::..f..::..f..::..~',
      '~..::.FF..::..FF.::..~',
      '~..::.....::.....::..~',
      '~..:::::::::::::::...~',
      '~~...~...::::...~...~~',
      '~~~..~~..::::..~~..~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-marina', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-mares-1',
        x: 6,
        y: 8,
        facing: 'right',
        name: 'Marinheiro Beto',
        role: 'Pescador',
        quote: 'Este farol é mais velho que o porto. Meu avô dizia que ele foi aceso para chamar alguém, e não para guiar os barcos.',
        spriteId: 'novato-leo',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Porto das Marés — Arena #5 (Águas & Flip).' },
    ],
    chests: [
      { id: 'chest-mares-1', x: 19, y: 6, rewardDp: 300, label: 'Baú do Farol' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 11, y: 14, targetNodeId: 'rota-5', label: 'Rota 5 — Ponte da Baía' },
      { x: 10, y: 0, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 11, y: 0, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
    ],
  },

  'rota-6': {
    nodeId: 'rota-6',
    biome: 'volcano',
    displayName: 'Rota 6 — Trilha das Cinzas',
    displaySubtitle: 'Ligação • Porto das Marés ↔ Cratera Rubra',
    routeBetween: ['porto-mares', 'cratera-rubra'],
    grid: [
      '#########:EE:#########',
      '#..~~~...::::...~~~..#',
      '#..~~...::::::...~~..#',
      '#...o....::::....o...#',
      '#...s..::::::::......#',
      '#..o...::.~~.::...o..#',
      '#......::.~~.::......#',
      '#..###.::::::::.###..#',
      '#..o.....::::.....o..#',
      '#..~~~...::::...~~~..#',
      '#..o.....::::.....o..#',
      '#..,.o...::::...o.,..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 6 — Norte: Cratera Rubra (exige 5 Insígnias) • Sul: Porto das Marés.' },
    ],
    chests: [
      { id: 'chest-rota-6', x: 17, y: 6, rewardDp: 300, label: 'Baú das Cinzas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 11, y: 14, targetNodeId: 'porto-mares', label: 'Porto das Marés' },
      { x: 10, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 0, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
    ],
  },

  'cratera-rubra': {
    nodeId: 'cratera-rubra',
    biome: 'volcano',
    grid: [
      '#########:EE:#########',
      '#..~~~...::::...~~~..#',
      '#.~~~~..GGGGGG..~~~~.#',
      '#..~~...ggDDgg...~~..#',
      '#..o...s..==...o.....#',
      '#.::::::::::::::::::.#',
      '#.::..o...::...o..::.#',
      '#.::..~~..::..~~..::.#',
      '#.::..o...::...o..::.#',
      '#.::::::::::::::::::.#',
      '#...o....::::....o...#',
      '#.###....::::....###.#',
      '#..,..o..::::..o..,..#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'cacador-elite', x: 10, y: 8, facing: 'down' },
      { id: 'mestre-dante', x: 10, y: 5, facing: 'down' },
    ],
    townsfolk: [
      {
        id: 'folk-cratera-1',
        x: 6,
        y: 10,
        facing: 'right',
        name: 'Geóloga Lídia',
        role: 'Pesquisadora',
        quote: 'Os ataques perfurantes de Dante atravessam monstros em Defesa! Proteja seus Pontos de Vida.',
        spriteId: 'shop',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Cratera Rubra — Arena #6 (Chamas & Perfurante).' },
    ],
    chests: [
      { id: 'chest-cratera-1', x: 18, y: 10, rewardDp: 300, label: 'Baú da Cratera' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 11, y: 14, targetNodeId: 'rota-6', label: 'Rota 6 — Trilha das Cinzas' },
      { x: 10, y: 0, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 11, y: 0, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
    ],
  },

  'rota-7': {
    nodeId: 'rota-7',
    biome: 'desert',
    displayName: 'Rota 7 — Dunas do Sol',
    displaySubtitle: 'Ligação • Cratera Rubra ↔ Ruínas Douradas',
    routeBetween: ['cratera-rubra', 'ruinas-douradas'],
    grid: [
      '#########:EE:#########',
      '#..o..f..::::..f..o..#',
      '#..TT...::::::...TT..#',
      '#..FF....::::....FF..#',
      '#...s..::::::::......#',
      '#..o...::.FF.::...o..#',
      '#......::.ff.::......#',
      '#..TT..::::::::..TT..#',
      '#..f.....::::.....f..#',
      '#..FF....::::....FF..#',
      '#..o.....::::.....o..#',
      '#..,.....::::.....,..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 7 — Norte: Ruínas Douradas (exige 6 Insígnias) • Sul: Cratera Rubra.' },
    ],
    chests: [
      { id: 'chest-rota-7', x: 17, y: 6, rewardDp: 300, label: 'Baú das Dunas' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 11, y: 14, targetNodeId: 'cratera-rubra', label: 'Cratera Rubra' },
      { x: 10, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 0, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
    ],
  },

  'ruinas-douradas': {
    nodeId: 'ruinas-douradas',
    biome: 'desert',
    grid: [
      '#########:EE:#########',
      '#..o..f..::::..f..o..#',
      '#.TT...GGGGGGGG...TT.#',
      '#.o....gggDDggg....o.#',
      '#...,..s..==...,..f..#',
      '#.::::::::::::::::::.#',
      '#.::.FF...::...FF.::.#',
      '#.::.ff...::...ff.::.#',
      '#.::.FF...::...FF.::.#',
      '#.::::::::::::::::::.#',
      '#..o..TT.::::.TT..o..#',
      '#..,.....::::.....,..#',
      '#..FF..o.::::.o..FF..#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [{ id: 'mestre-sofia', x: 10, y: 5, facing: 'down' }],
    townsfolk: [
      {
        id: 'folk-ruinas-1',
        x: 2,
        y: 10,
        facing: 'right',
        name: 'Arqueólogo Téo',
        role: 'Historiador',
        quote: 'Meia parede diz que o povo daqui partiu em festa. A outra meia diz que fugiu de noite. E as duas são da mesma época!',
        spriteId: 'mestre-renan',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Ruínas Douradas — Arena #7 (Luz & Monarcas).' },
    ],
    chests: [
      { id: 'chest-ruinas-1', x: 19, y: 12, rewardDp: 350, label: 'Baú Solar' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 11, y: 14, targetNodeId: 'rota-7', label: 'Rota 7 — Dunas do Sol' },
      { x: 10, y: 0, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 11, y: 0, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
    ],
  },

  'rota-8': {
    nodeId: 'rota-8',
    biome: 'shadow',
    displayName: 'Rota 8 — Desfiladeiro do Eclipse',
    displaySubtitle: 'Ligação • Ruínas Douradas ↔ Santuário do Eclipse',
    routeBetween: ['ruinas-douradas', 'santuario-sombrio'],
    grid: [
      '#########:EE:#########',
      '#..TT.o..::::..o.TT..#',
      '#..###..::::::..###..#',
      '#..o.....::::.....o..#',
      '#...s..::::::::......#',
      '#..~...::.oo.::...~..#',
      '#..~...::.TT.::...~..#',
      '#......::::::::......#',
      '#..o.....::::.....o..#',
      '#..FF....::::....FF..#',
      '#..TT....::::....TT..#',
      '#..o.....::::.....o..#',
      '#........::::........#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 4, y: 4, text: 'Rota 8 — Norte: Santuário do Eclipse (exige 7 Insígnias) • Sul: Ruínas Douradas.' },
    ],
    chests: [
      { id: 'chest-rota-8', x: 16, y: 6, rewardDp: 350, label: 'Baú do Eclipse' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 11, y: 14, targetNodeId: 'ruinas-douradas', label: 'Ruínas Douradas' },
      { x: 10, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 0, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
    ],
  },

  'santuario-sombrio': {
    nodeId: 'santuario-sombrio',
    biome: 'shadow',
    grid: [
      '#########:EE:#########',
      '#..TT....::::....TT..#',
      '#.###..GGGGGGGG..###.#',
      '#..o...gggDDggg...o..#',
      '#...,..s..==...,..o..#',
      '#.:::::::====:::::::.#',
      '#.::..~...::...~..::.#',
      '#.::..~...::...~..::.#',
      '#.::..~...::...~..::.#',
      '#.:::::::====:::::::.#',
      '#..o..FF.::::.FF..o..#',
      '#..,.....::::.....,..#',
      '#..TT....::::....TT..#',
      '#########::::#########',
      '#########:EE:#########',
    ],
    spawn: { x: 10, y: 11 },
    npcs: [
      { id: 'mestre-malik', x: 10, y: 5, facing: 'down' },
      { id: 'aurel-santuario', x: 10, y: 8, facing: 'down', minBadges: 8 },
    ],
    townsfolk: [
      {
        id: 'folk-santuario-1',
        x: 4,
        y: 10,
        facing: 'right',
        name: 'Guardião Ivo',
        role: 'Sentinela',
        quote: 'São oito marcas na parede, e ninguém lembra para quê. A gente só guarda. Sempre foi assim.',
        spriteId: 'cacador-vulto',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Santuário do Eclipse — Arena #8. O último selo antes do Grande Torneio!' },
    ],
    chests: [
      { id: 'chest-santuario-1', x: 19, y: 10, rewardDp: 350, label: 'Baú Sombrio' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 11, y: 14, targetNodeId: 'rota-8', label: 'Rota 8 — Desfiladeiro do Eclipse' },
      { x: 10, y: 0, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
      { x: 11, y: 0, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
    ],
  },

  'rota-9': {
    nodeId: 'rota-9',
    biome: 'tournament',
    displayName: 'Rota 9 — Ponte da Liga',
    displaySubtitle: 'Ligação • Santuário do Eclipse ↔ Ilha do Torneio',
    routeBetween: ['santuario-sombrio', 'ilha-torneio'],
    grid: [
      '~~~~~~~~~:EE:~~~~~~~~~',
      '~~~~..f..::::..f..~~~~',
      '~~~..FF..::::..FF..~~~',
      '~~..ff...::::...ff..~~',
      '~~...s..==::==......~~',
      '~~..::::::==::::::..~~',
      '~~..::..f.::.f..::..~~',
      '~~..::....::....::..~~',
      '~~..::::::==::::::..~~',
      '~~~..FF..::::..FF..~~~',
      '~~~~..f..::::..f..~~~~',
      '~~~~~....::::....~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [],
    signs: [
      { x: 5, y: 4, text: 'Rota 9 — Ponte da Liga. Norte: Ilha do Grande Torneio (exige 8 Insígnias)!' },
    ],
    chests: [
      { id: 'chest-rota-9', x: 16, y: 7, rewardDp: 400, label: 'Baú da Ponte' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 11, y: 14, targetNodeId: 'santuario-sombrio', label: 'Santuário do Eclipse' },
      { x: 10, y: 0, targetNodeId: 'ilha-torneio', label: 'Ilha do Grande Torneio' },
      { x: 11, y: 0, targetNodeId: 'ilha-torneio', label: 'Ilha do Grande Torneio' },
    ],
  },

  'ilha-torneio': {
    nodeId: 'ilha-torneio',
    biome: 'tournament',
    grid: [
      '~~~~~~~~~~~~~~~~~~~~~~',
      '~~~..FF..GGGG..FF..~~~',
      '~~..FF..gggggg..FF..~~',
      '~~.ff...ggDDgg...ff.~~',
      '~~..f..s..==...f..o.~~',
      '~~..::::::==::::::..~~',
      '~~..::.ff.::.ff.::..~~',
      '~~..::.FF.::.FF.::..~~',
      '~~..:::::====:::::..~~',
      '~~..TT...::::...TT..~~',
      '~~~..f...::::...f..~~~',
      '~~~~...==::::==...~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~::::~~~~~~~~~',
      '~~~~~~~~~:EE:~~~~~~~~~',
    ],
    spawn: { x: 10, y: 12 },
    npcs: [
      { id: 'campeao-orion', x: 10, y: 5, facing: 'down' },
      { id: 'leo-semifinal', x: 10, y: 9, facing: 'down', minBadges: 8 },
    ],
    townsfolk: [
      {
        id: 'folk-ilha-1',
        x: 3,
        y: 6,
        facing: 'right',
        name: 'Juíza Norma',
        role: 'Liga',
        quote: 'Semifinal primeiro, final depois. Confira o deck, beba água e cumprimente o adversário.',
        spriteId: 'shop',
      },
    ],
    signs: [
      { x: 7, y: 4, text: 'Estádio do Grande Torneio. Na final, o Campeão Órion defende o título.' },
    ],
    chests: [
      { id: 'chest-ilha-1', x: 18, y: 6, rewardDp: 500, label: 'Baú Real' },
    ],
    exits: [
      { x: 10, y: 14, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
      { x: 11, y: 14, targetNodeId: 'rota-9', label: 'Rota 9 — Ponte da Liga' },
    ],
  },
};

export function isSolidTile(ch: string): boolean {
  return (
    ch === '~' ||
    ch === 'F' ||
    ch === 'T' ||
    ch === 'o' ||
    ch === '#' ||
    ch === 'C' ||
    ch === 's' ||
    ch === 'H' ||
    ch === 'h' ||
    ch === 'd' ||
    ch === 'P' ||
    ch === 'p' ||
    ch === 'b' ||
    ch === 'G' ||
    ch === 'g' ||
    ch === 'D' ||
    ch === 'Y' ||
    ch === 't' ||
    ch === 'r' ||
    ch === 'R' ||
    ch === 'w' ||
    ch === ' '
  );
}

export function isPropAt(town: TownMapDef, x: number, y: number): boolean {
  return !!town.scene?.props.some(
    (p) => p.y === y && x >= p.x && x < p.x + PROP_WIDTH[p.kind],
  );
}

/** Porta que leva a um interior: a casa bloqueia, mas por ela dá para entrar. */
export function isOpenDoor(town: TownMapDef, x: number, y: number): boolean {
  return 'bdDC'.includes(town.grid[y]?.[x] ?? ' ') && town.exits.some((ex) => ex.x === x && ex.y === y);
}

/** Balcão: dá para conversar com quem está do outro lado. */
export function isCounterAt(town: TownMapDef, x: number, y: number): boolean {
  return !!town.scene?.props.some((p) => (p.kind === 'balcao' || p.kind === 'balcao-cafe') && p.y === y && x >= p.x && x < p.x + PROP_WIDTH[p.kind]);
}

export function isWalkable(town: TownMapDef, x: number, y: number): boolean {
  const ch = town.grid[y]?.[x];
  if (ch === undefined || isSolidTile(ch) || isPropAt(town, x, y)) return false;
  const occupied = [...town.npcs, ...(town.townsfolk ?? []), ...(town.chests ?? []), ...(town.shopKeeper ? [town.shopKeeper] : [])];
  return !occupied.some((o) => o.x === x && o.y === y);
}

export function getTownMap(nodeId: string): TownMapDef {
  return TOWN_MAPS[nodeId] ?? TOWN_MAPS['porto-inicial'];
}

/** O mapa só com quem está lá neste ponto da história e neste horário. */
export function getTownNow(nodeId: string, save: SaveData): TownMapDef {
  const town = getTownMap(nodeId);
  const badges = save.badges.length;
  const here = (p: Pick<MapTownsfolk, 'minBadges' | 'maxBadges' | 'when' | 'periods'>): boolean =>
    (!p.periods || p.periods.includes(save.period)) &&
    badges >= (p.minBadges ?? 0) && badges <= (p.maxBadges ?? Infinity) && (p.when?.(save) ?? true);
  return { ...town, npcs: town.npcs.filter(here), townsfolk: town.townsfolk?.filter(here) };
}

/** Passagem ainda fechada para este save */
export function isExitSealed({ seal }: MapExit, save: Pick<SaveData, 'badges' | 'storyFlags'>): boolean {
  if (!seal) return false;
  return 'needsBadges' in seal ? save.badges.length < seal.needsBadges : !save.storyFlags.includes(seal.flag);
}

export function getDirectionalSpawn(
  targetZoneId: string,
  fromZoneId: string,
): { x: number; y: number; facing: Facing } | null {
  const target = TOWN_MAPS[targetZoneId];
  if (!target) return null;
  const match = target.exits.find((ex) => ex.targetNodeId === fromZoneId);
  if (!match) return null;
  const lastRow = target.grid.length - 1;
  const lastCol = target.grid[0].length - 1;
  if (match.y === 0) {
    return { x: match.x, y: 1, facing: 'down' };
  }
  if (match.y === lastRow) {
    return { x: match.x, y: lastRow - 1, facing: 'up' };
  }
  if (match.x === 0) {
    return { x: 1, y: match.y, facing: 'right' };
  }
  if (match.x === lastCol) {
    return { x: lastCol - 1, y: match.y, facing: 'left' };
  }
  // Porta no meio do mapa: sai para o tile da frente
  return { x: match.x, y: match.y + 1, facing: 'down' };
}
