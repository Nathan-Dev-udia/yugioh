/**
 * Torneios locais: regras das copas, participantes, chave de quatro e checagem do deck.
 * Puro (sem DOM). A partida entre os outros dois é jogada de verdade pela IA.
 */
import type { CardDef } from '../cards/types.ts';
import { chooseAiAction } from './ai.ts';
import { maxCopies, MIN_DECK_SIZE, trimCopies } from './deckRules.ts';
import { isFusionCard } from './fusions.ts';
import { DuelEngine } from './engine.ts';
import type { NpcDuelistDef } from './npcs.ts';

type Catalog = Record<number, CardDef>;


export interface CupDef {
  id: string;
  name: string;
  /** Explicada ao jogador na inscrição */
  rule: string;
  allows: (card: CardDef) => boolean;
  /** Só na primeira vez que vence esta copa */
  prize: { name: string; kind: 'sleeve' | 'playmat' | 'card'; id: string };
}

const isMonster = (card: CardDef): boolean => card.frameType !== 'spell' && card.frameType !== 'trap';

export const CUPS: CupDef[] = [
  {
    id: 'iniciantes',
    name: 'Copa dos Iniciantes',
    rule: 'Só entram monstros de Nível 4 ou menos. Magias e Armadilhas estão liberadas.',
    allows: (c) => !isMonster(c) || (c.level ?? 0) <= 4,
    prize: { name: 'Capa Onda do Píer', kind: 'sleeve', id: 'onda-do-pier' },
  },
  {
    id: 'peito-aberto',
    name: 'Copa Peito Aberto',
    rule: 'Nenhuma Armadilha no deck. O resto está liberado.',
    allows: (c) => c.frameType !== 'trap',
    prize: { name: 'Tapete Quadra da Vila', kind: 'playmat', id: 'quadra-da-vila' },
  },
  {
    id: 'pequenos-valentes',
    name: 'Copa dos Pequenos Valentes',
    rule: 'Só entram monstros com 1500 de ATK ou menos. Magias e Armadilhas estão liberadas.',
    allows: (c) => !isMonster(c) || (c.atk ?? 0) <= 1500,
    prize: { name: 'Cilindro Mágico', kind: 'card', id: '62279055' },
  },
];

/** Morador que faz as inscrições */
export const CUP_HOST = 'folk-porto-5';

export const CUP_DP = { semifinal: 100, title: 300, out: 50 } as const;

export const titleFlag = (cupId: string): string => `torneio/${cupId}`;
export const getCup = (id: string): CupDef => CUPS.find((c) => c.id === id) ?? CUPS[0];

/** Uma de cada vez até vencer todas, na ordem de `CUPS`; depois, uma por dia, em rodízio. */
export function getOpenCup(storyFlags: string[], date: Date = new Date()): CupDef {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return CUPS.find((c) => !storyFlags.includes(titleFlag(c.id))) ?? CUPS[day % CUPS.length];
}

export interface Entrant {
  /** O mesmo id de `npcAppearances.ts` */
  id: string;
  name: string;
  title: string;
  quoteWin: string;
  quoteLose: string;
  /** Em ordem de preferência; cada copa aproveita o que a regra deixa */
  monsters: number[];
  others: number[];
}

const twice = (...ids: number[]): number[] => ids.flatMap((id) => [id, id]);

export const ENTRANTS: Entrant[] = [
  {
    id: 'folk-vizinha-2',
    name: 'Duda',
    title: 'Neta da Dona Cida',
    quoteWin: 'Você ganhou de uma criança, sabia? Brincadeira! Foi muito legal!',
    quoteLose: 'GANHEI! Vovó, você viu? VOVÓ!',
    monsters: twice(31305911, 95956346, 31560081, 15025844, 7572887, 10189126, 85639257, 40640058, 26202165, 69140098, 11091375, 93920745),
    others: [55144522, 84257639, 84257639, 72302403, 12607053, 14087893, 83968380, 83764719, 44209392, 66788016, 14315573, 19523799, 5318639, 99597615, 55713623, 79571449, 40619825, 76103675],
  },
  {
    id: 'aprendiz-nara',
    name: 'Nara',
    title: 'Aprendiz da Lâmina',
    quoteWin: 'Perdi a copa, mas aprendi um corte novo. Valeu a viagem!',
    quoteLose: 'Cem cortes por dia, todo dia. Eu avisei!',
    monsters: twice(11321183, 48305365, 91152256, 7572887, 2460565, 74131780, 97017120, 13039848, 90357090, 5053103, 76922029, 1784619, 54652250),
    others: [32807846, 10012614, 86318356, 66788016, 12607053, 65169794, 4206964, 99597615, 17814387, 55713623, 40619825, 5318639, 56120475, 84257639, 55144522, 98045062, 56747793, 83746708],
  },
  {
    id: 'pescador-tito',
    name: 'Tito',
    title: 'Pescador do Lago',
    quoteWin: 'Escapou da rede! Tudo bem, amanhã eu pesco outro título.',
    quoteLose: 'Mordeu a isca direitinho. Paciência ganha copa também!',
    monsters: twice(23771716, 49003308, 85639257, 57839750, 93920745, 60806437, 13039848, 54652250, 90357090, 15025844, 76184692, 78010363),
    others: [22702055, 22702055, 12607053, 82999629, 66788016, 4206964, 84257639, 14087893, 83968380, 53129443, 60082869, 71044499, 5318639, 72302403, 19523799, 55144522, 44209392, 76103675],
  },
  {
    id: 'novato-leo',
    name: 'Léo',
    title: 'Amigo e Rival',
    quoteWin: 'Tá, essa copa é sua. A próxima eu ganho. E a Liga também!',
    quoteLose: 'ISSO! Pode avisar na Gazeta do Porto: deu Léo!',
    monsters: twice(5053103, 69247929, 48305365, 37265642, 41392891, 76184692, 1784619, 79870141, 97017120, 76812113, 11384280, 91152256, 26202165),
    others: [66788016, 40619825, 99597615, 56120475, 19523799, 55144522, 17814387, 4206964, 64047146, 12607053, 76103675, 65169794, 5318639, 84257639, 97169186, 56747793, 83764719, 55713623],
  },
];

export const getEntrant = (id: string): Entrant => ENTRANTS.find((e) => e.id === id) ?? ENTRANTS[0];

/** 17 monstros e 13 outras cartas, só com o que a copa aceita. */
export function buildEntrantDeck(entrant: Entrant, cup: CupDef, catalog: Catalog): number[] {
  const valid = (id: number): boolean => catalog[id] !== undefined && cup.allows(catalog[id]);
  const others = entrant.others.filter(valid).slice(0, 13);
  return [...trimCopies(entrant.monsters.filter(valid)).slice(0, MIN_DECK_SIZE - others.length), ...others];
}

export function toCupNpc(entrant: Entrant, deckCards: number[]): NpcDuelistDef {
  return {
    id: entrant.id,
    name: entrant.name,
    title: entrant.title,
    nodeId: 'porto-inicial',
    avatarTag: entrant.name.slice(0, 2).toUpperCase(),
    // Usa a música de campeonato
    isGymLeader: true,
    rewardDpFirst: 0,
    rewardDpRepeat: 0,
    quoteIntro: '',
    quotePlayerWin: entrant.quoteWin,
    quotePlayerLose: entrant.quoteLose,
    quoteReturn: '',
    quoteRematch: '',
    deckCards,
  };
}

/** As cartas que a regra da copa aceita */
const getAllowed = (cards: number[], cup: Pick<CupDef, 'allows'>, catalog: Catalog): number[] =>
  cards.filter((id) => catalog[id] && cup.allows(catalog[id]));

/** Cartas do deck que a regra não aceita, sem repetir. */
export function getBannedCards(deck: number[], cup: Pick<CupDef, 'allows'>, catalog: Catalog): number[] {
  return [...new Set(deck)].filter((id) => !catalog[id] || !cup.allows(catalog[id]));
}

export interface DeckSwap {
  cards: number[];
  out: number[];
  in: number[];
}

/** Tira o que não vale e as cópias além do limite, e completa com a coleção; `null` se faltar carta válida. */
export function adaptDeck(deck: number[], cup: Pick<CupDef, 'allows'>, catalog: Catalog, collection: Record<number, number>): DeckSwap | null {
  const banned = new Set(getBannedCards(deck, cup, catalog));
  const cards = trimCopies(deck.filter((id) => !banned.has(id)));
  const left = [...cards];
  const out = deck.filter((id) => {
    const at = left.indexOf(id);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
  const target = Math.max(MIN_DECK_SIZE, cards.length);
  const added: number[] = [];
  const used = (id: number): number => cards.filter((c) => c === id).length;
  const spare = Object.keys(collection)
    .map(Number)
    .filter((id) => catalog[id] && !isFusionCard(id) && cup.allows(catalog[id]))
    .sort((a, b) => (catalog[b].atk ?? 0) - (catalog[a].atk ?? 0) || a - b);
  const take = (test: (card: CardDef) => boolean, limit: number): void => {
    for (const id of spare) {
      while (test(catalog[id]) && limit > 0 && cards.length < target && used(id) < Math.min(maxCopies(id), collection[id])) {
        cards.push(id);
        added.push(id);
        limit -= 1;
      }
    }
  };
  // Repõe na mesma proporção: monstro por monstro, o resto pelo resto
  const lostMonsters = out.filter((id) => catalog[id] && isMonster(catalog[id])).length;
  take(isMonster, lostMonsters);
  take((c) => !isMonster(c), target);
  take(isMonster, target);
  if (cards.length < MIN_DECK_SIZE) return null;
  return { cards, out, in: added };
}

interface SideResult {
  winner: string;
  loser: string;
  /** LP de quem venceu no fim */
  lp: number;
}

export interface TournamentRun {
  cupId: string;
  /** Deck inscrito: mudar o deck no meio não muda a copa */
  deck: number[];
  /** Deck Adicional inscrito */
  extra?: number[];
  /** O primeiro enfrenta o jogador; os outros dois se enfrentam */
  rivals: [string, string, string];
  otherSemi: SideResult;
  /** Final entre os outros, caso o jogador caia na semifinal */
  otherFinal: SideResult;
  /** Fixas: sair e voltar recomeça a mesma partida, com as mesmas cartas */
  seeds: [number, number];
  round: 0 | 1;
  /** LP do jogador ao fim de cada partida vencida */
  scores: number[];
  /** LP de quem eliminou o jogador */
  lostLp: number;
  status: 'aberto' | 'campeao' | 'eliminado';
  /** O mapa ainda não mostrou a chave depois da última partida */
  news: boolean;
}

/** Partida entre dois participantes, jogada pela IA até o fim. */
function playSide(aId: string, bId: string, cup: CupDef, catalog: Catalog, seed: number): SideResult {
  const engine = new DuelEngine({
    catalog,
    playerDeck: buildEntrantDeck(getEntrant(aId), cup, catalog),
    opponentDeck: buildEntrantDeck(getEntrant(bId), cup, catalog),
    playerName: aId,
    opponentName: bId,
    seed,
    firstPlayer: seed % 2 ? 'player' : 'opponent',
  });
  for (let step = 0; step < 2500 && !engine.state.winner; step++) {
    const res = engine.dispatch(chooseAiAction(engine, engine.state.pendingPrompt?.player ?? engine.state.activePlayer));
    if (!res.ok) break;
  }
  // Empate não elimina ninguém: joga outra
  if (engine.state.winner === 'draw') return playSide(aId, bId, cup, catalog, seed + 1);
  const { player, opponent } = engine.state.players;
  // Sem vencedor no limite, decide quem tem mais LP
  const first = engine.state.winner ? engine.state.winner === 'player' : player.lp >= opponent.lp;
  return first ? { winner: aId, loser: bId, lp: player.lp } : { winner: bId, loser: aId, lp: opponent.lp };
}

export function createRun(cup: CupDef, deck: number[], catalog: Catalog, random: () => number = Math.random, extra: number[] = []): TournamentRun {
  const pool = ENTRANTS.map((e) => ({ id: e.id, order: random() })).sort((a, b) => a.order - b.order);
  const rivals: [string, string, string] = [pool[0].id, pool[1].id, pool[2].id];
  const seed = (): number => 1 + Math.floor(random() * 999_999);
  const otherSemi = playSide(rivals[1], rivals[2], cup, catalog, seed());
  return {
    cupId: cup.id,
    deck: [...deck],
    extra: getAllowed(extra, cup, catalog),
    rivals,
    otherSemi,
    otherFinal: playSide(rivals[0], otherSemi.winner, cup, catalog, seed()),
    seeds: [seed(), seed()],
    round: 0,
    scores: [],
    lostLp: 0,
    status: 'aberto',
    news: false,
  };
}

/** Quem o jogador enfrenta agora */
export const getRivalId = (run: TournamentRun): string => (run.round === 0 ? run.rivals[0] : run.otherSemi.winner);

/** Empate: a mesma rodada é jogada de novo, com outras cartas. */
export function replayRound(run: TournamentRun): TournamentRun {
  if (run.status !== 'aberto') return run;
  const seeds: [number, number] = [...run.seeds];
  seeds[run.round] += 1;
  return { ...run, seeds };
}

/** Anota o fim da partida atual. */
export function advanceRun(run: TournamentRun, won: boolean, lp: number): TournamentRun {
  if (run.status !== 'aberto') return run;
  if (!won) return { ...run, status: 'eliminado', lostLp: lp, news: true };
  const scores = [...run.scores, lp];
  return run.round === 0 ? { ...run, round: 1, scores, news: true } : { ...run, scores, status: 'campeao', news: true };
}
