/**
 * Desafios de duelo: a mesa já montada e um turno para vencer. Puro (sem DOM).
 * Para criar outro, basta incluir em `PUZZLES`; `npm run test:desafios` prova que existe solução
 * contra qualquer resposta do adversário e recusa cartas com efeito ainda incompleto (issue #8).
 */
import type { CardDef } from '../cards/types.ts';
import { DuelEngine } from './engine.ts';
import type { MonsterPosition, PlayerId } from './types.ts';

interface PuzzleSide {
  lp: number;
  hand?: number[];
  monsters?: { id: number; position: MonsterPosition }[];
  /** Cartas baixadas; as do adversário são contadas em `goal`, para o desafio ser justo */
  set?: number[];
  graveyard?: number[];
}

export interface PuzzleDef {
  id: string;
  title: string;
  level: 'Fácil' | 'Médio' | 'Difícil';
  /** Quem montou a mesa; `id` é o do morador em `townMaps.ts` */
  author: { id: string; name: string; onWin: string; onLose: string };
  goal: string;
  /** Da mais vaga para a mais direta */
  hints: string[];
  player: PuzzleSide;
  opponent: PuzzleSide;
  /** Cartas da mão que só estão ali para confundir */
  decoys: number[];
  reward: { dp: number; cardId?: number };
}

const BESTA_LOUCA = 79870141;
const MACHADO = 40619825;
const FISSURA = 66788016;
const ELFA_MISTICA = 15025844;
const ESCUDO_DO_MILENIO = 32012842;
const BREAKER = 71413901;
const MUDANCA_DE_OPINIAO = 4031928;
const CHIFRE_DO_UNICORNIO = 64047146;
const ZABORG = 51945556;
const DRAGAO_NEGRO = 74677427;
const FORCA_DO_ESPELHO = 44095762;
const JINZO = 77585513;
const REVIVER = 83764719;
const SOLDADO_CANHAO = 11384280;
const DRAGAO_BRANCO = 89631140;
const CILINDRO_MAGICO = 62279055;

export const PUZZLES: PuzzleDef[] = [
  {
    id: 'porta-trancada',
    title: 'A porta trancada',
    level: 'Fácil',
    author: {
      id: 'folk-cafe-2',
      name: 'Zeca',
      onWin: 'Você nem olhou para o escudo! Eu fiquei uma semana tentando furar aquilo.',
      onLose: 'Eu sei. Aquele escudo olha para a gente e ri. Tenta de novo!',
    },
    goal: 'O Zeca tem 2400 LP e um Escudo do Milênio com 3000 de DEF. Vença neste turno.',
    hints: [
      'Dano perfurante ajuda, mas 3000 de DEF é muita coisa. Precisa mesmo passar por cima do escudo?',
      'Sem monstro nenhum do outro lado, o ataque vai direto.',
      'Ative Fissura, invoque a Besta Louca da Espada e equipe o Machado do Desespero nela.',
    ],
    player: { lp: 500, hand: [ELFA_MISTICA, BESTA_LOUCA, MACHADO, FISSURA] },
    opponent: { lp: 2400, monsters: [{ id: ESCUDO_DO_MILENIO, position: 'DEF' }] },
    decoys: [ELFA_MISTICA],
    reward: { dp: 100 },
  },
  {
    id: 'carta-virada',
    title: 'A carta virada',
    level: 'Médio',
    author: {
      id: 'folk-cafe-3',
      name: 'Malu',
      onWin: 'Você contou o dano antes de mexer na mão. É assim que se faz. O Zeca devia estar anotando.',
      onLose: 'Atacou antes de pensar na minha carta virada, foi? Todo mundo faz isso. Uma vez.',
    },
    goal: 'A Malu tem 4700 LP, um Dragão Negro de Olhos Vermelhos e uma carta baixada. Ela já avisou: é a Força do Espelho. Vença neste turno.',
    hints: [
      'Enquanto a carta virada estiver ali, atacar é perder tudo. Quem na sua mão cuida disso?',
      'O dragão está do lado errado da mesa. E cada ponto de ataque conta: some antes de jogar.',
      'Invoque o Breaker e gaste o contador na carta baixada. Tome o dragão com Mudança de Opinião, equipe o Chifre do Unicórnio e ataque com os dois.',
    ],
    player: { lp: 800, hand: [ZABORG, BREAKER, MUDANCA_DE_OPINIAO, CHIFRE_DO_UNICORNIO] },
    opponent: { lp: 4700, monsters: [{ id: DRAGAO_NEGRO, position: 'ATK' }], set: [FORCA_DO_ESPELHO] },
    decoys: [ZABORG],
    reward: { dp: 200 },
  },
  {
    id: 'oito-mil',
    title: 'Oito mil de uma vez',
    level: 'Difícil',
    author: {
      id: 'folk-cafe-4',
      name: 'Viajante',
      onWin: 'Hum. Em todos estes anos, você foi a primeira pessoa a terminar esta mesa. Fique com a carta. Ela já viajou bastante.',
      onLose: 'Não tenha pressa. Esta mesa está montada há mais tempo do que parece.',
    },
    goal: 'O Viajante tem 8000 LP, um Dragão Branco de Olhos Azuis e um Cilindro Mágico baixado, que devolve o dano do ataque para você. Vença neste turno.',
    hints: [
      'Existe um monstro que deixa todas as armadilhas mudas. Ele pede um tributo, e tributo não é adeus.',
      'Quem foi para o Cemitério pode voltar no mesmo turno. Encha o campo antes de atacar.',
      'Depois da batalha ainda existe a Fase Principal 2, e lá o Soldado Canhão transforma cada monstro seu em 500 de dano. Ele também conta.',
      'Tome o dragão com Mudança de Opinião. Tribute o Canhão para invocar o Jinzo e traga o Canhão de volta com Reviver Monstro. Ataque com os três, vá para a Fase Principal 2 e dispare todos.',
    ],
    player: { lp: 700, hand: [JINZO, MUDANCA_DE_OPINIAO, REVIVER], monsters: [{ id: SOLDADO_CANHAO, position: 'ATK' }] },
    opponent: { lp: 8000, monsters: [{ id: DRAGAO_BRANCO, position: 'ATK' }], set: [CILINDRO_MAGICO] },
    decoys: [],
    reward: { dp: 400, cardId: SOLDADO_CANHAO },
  },
];

export const puzzleFlag = (p: PuzzleDef): string => `desafio/${p.id}`;
export const getPuzzle = (id: string | null): PuzzleDef | null => PUZZLES.find((p) => p.id === id) ?? null;

/** Turno em que todo desafio acontece: nada foi invocado nem baixado agora */
const PUZZLE_TURN = 5;

/** Mesa do desafio, sempre igual: os dois baralhos ficam vazios e não há sorteio. */
export function createPuzzleEngine(puzzle: PuzzleDef, catalog: Record<number, CardDef>, playerName = 'Você'): DuelEngine {
  const engine = new DuelEngine({
    catalog,
    playerDeck: [],
    opponentDeck: [],
    playerName,
    opponentName: puzzle.author.name,
    seed: 1,
    skipShuffle: true,
  });
  const { state } = engine;
  state.turn = PUZZLE_TURN;
  state.winner = null;
  state.winReason = null;
  state.log.length = 0;
  let uid = 0;
  for (const owner of ['player', 'opponent'] as PlayerId[]) {
    const side = puzzle[owner];
    const field = state.players[owner];
    const card = (cardId: number): { uid: string; cardId: number; owner: PlayerId } => ({ uid: `p${++uid}`, cardId, owner });
    field.lp = side.lp;
    field.hand = (side.hand ?? []).map(card);
    field.graveyard = (side.graveyard ?? []).map(card);
    (side.monsters ?? []).forEach(({ id, position }, i) => {
      field.monsters[i] = {
        card: card(id),
        position,
        summonedTurn: 1,
        hasAttacked: false,
        changedPositionTurn: 1,
        equippedUids: [],
        counters: 0,
        tempAtkMod: 0,
        tempDefMod: 0,
        halveOriginalAtkUntilEnd: false,
        cannotChangePosUntilTurn: 0,
        effectUsedTurn: 0,
      };
    });
    (side.set ?? []).forEach((id, i) => {
      field.spellsTraps[i] = { card: card(id), faceUp: false, setTurn: 1 };
    });
  }
  return engine;
}
