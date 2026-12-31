/**
 * Trocas de cartas com os moradores e coleções do Nico. Puro (sem DOM).
 * O que já aconteceu fica em `storyFlags`, com os prefixos `troca/` e `colecao/`.
 * Para criar outra troca ou coleção, basta incluir em `TRADES` ou `COLLECTIONS`.
 */
import { getCardRarity } from '../cards/packs.ts';
import type { CardDef } from '../cards/types.ts';
import { maxCopies, MIN_DECK_SIZE } from '../duel/deckRules.ts';
import { isFusionCard } from '../duel/fusions.ts';
import { addCardsToCollection, loadProgress, saveProgress, type SaveData } from '../game/progress.ts';
import { roll, sparkleDay } from './sparkleData.ts';

type Cards = Record<number, CardDef>;

export interface TradeDef {
  id: string;
  personId: string;
  personName: string;
  /** Carta que a pessoa quer */
  give: number;
  /** Carta que ela oferece */
  get: number;
  /** Só aparece depois desta marca (um pedido concluído) */
  needs?: string;
  ask: string;
  thanks: string;
}

/** Na ordem em que cada pessoa oferece; uma por vez. As que têm `needs` são as melhores. */
export const TRADES: TradeDef[] = [
  {
    id: 'duda-lobo',
    personId: 'folk-vizinha-2',
    personName: 'Duda',
    give: 90357090, // O Presa de Prata
    get: 97017120, // Rato Gigante
    ask: 'A vovó não me deixa ter um cachorro. Mas de carta ela não falou nada! Você tem O Presa de Prata?',
    thanks: 'Ele é tão fofo! Vai dormir embaixo do meu travesseiro. Se rosnar, é sonho.',
  },
  {
    id: 'duda-harpia',
    personId: 'folk-vizinha-2',
    personName: 'Duda',
    give: 76812113, // Lady Harpia
    get: 14087893, // Livro da Lua
    needs: 'pedido/cartas-da-duda/fim',
    ask: 'Como você achou minhas cartas, eu te mostro a minha melhor. Troco pela Lady Harpia! Ela voa, então o vento não leva embora.',
    thanks: 'Agora sim! Se as outras fugirem, a Harpia vai buscar.',
  },
  {
    id: 'cida-elfa',
    personId: 'folk-vizinha-1',
    personName: 'Dona Cida',
    give: 15025844, // Elfa Mística
    get: 95956346, // Anjo Resplandecente
    ask: 'Minha irmã tinha uma Elfa Mística na estante. Perdi a carta na mudança e nunca mais vi outra. Se você tiver, eu troco.',
    thanks: 'É igualzinha. Ela dizia que a elfa cantava quando chovia. Vou deixar perto da janela.',
  },
  {
    id: 'cida-guardiao',
    personId: 'folk-vizinha-1',
    personName: 'Dona Cida',
    give: 91152256, // Guardião Celta
    get: 70828912, // Enterro Precoce
    needs: 'pedido/encomendas/fim',
    ask: 'Quem carrega encomenda para uma velha merece coisa boa. Preciso de um Guardião Celta para o deck da Duda. Em troca, esta aqui, que é forte demais para ela.',
    thanks: 'A Duda vai adorar. E não conte a ela que carta eu dei no lugar, senão ela chora!',
  },
  {
    id: 'rosa-feijao',
    personId: 'folk-porto-3',
    personName: 'Rosa',
    give: 23635815, // Jerry, Homem Feijão
    get: 83011278, // Tomate Místico
    ask: 'Plantei tomate e nasceu carta. Brincadeira! Mas eu troco este Tomate Místico por um Jerry, Homem Feijão. Feijão cresce mais rápido.',
    thanks: 'Vou colocar no meio do canteiro. Se nascer um pé de Jerry, você é a primeira visita.',
  },
  {
    id: 'juca-pedra',
    personId: 'folk-porto-2',
    personName: 'Juca',
    give: 13039848, // Soldado de Pedra Gigante
    get: 93920745, // Soldado Pinguim
    ask: 'Meu Pinguim fica com calor aqui na praia, dá até pena. Troca por um Soldado de Pedra Gigante? Pedra não reclama de sol.',
    thanks: 'Valeu! Cuida bem dele. De vez em quando, abre a geladeira para ele ver.',
  },
  {
    id: 'juca-carvao',
    personId: 'folk-porto-2',
    personName: 'Juca',
    give: 13179332, // Carvão Inpachi
    get: 74131780, // Força Exilada
    needs: 'pedido/mapa-do-juca/fim',
    ask: 'Parceiro de tesouro tem desconto! Vai ter churrasco na praia e eu fiquei de levar o carvão. Serve o Carvão Inpachi?',
    thanks: 'O churrasco está salvo! Quer dizer… ele não vai para a brasa de verdade, tá?',
  },
  {
    id: 'nilo-peixe',
    personId: 'folk-porto-4',
    personName: 'Seu Nilo',
    give: 23771716, // Peixe de 7 Cores
    get: 19613556, // Tempestade Pesada
    needs: 'pedido/recado-do-mar/fim',
    ask: 'Cinquenta anos de píer e nunca vi um Peixe de 7 Cores. Nem em carta! Se você me arrumar um, leva a minha Tempestade.',
    thanks: 'Sete cores, contei todas! Vou dizer ao Tito que fui eu que pesquei.',
  },
  {
    id: 'davi-uraby',
    personId: 'folk-rota-1',
    personName: 'Campista Davi',
    give: 1784619, // Uraby
    get: 64047146, // Chifre do Unicórnio
    ask: 'Ouvi um rugido ontem à noite e não dormi. Com um Uraby na porta da barraca, eu descansava. Troca?',
    thanks: 'Hoje eu durmo! Se ouvir rugido, já sei que é o meu.',
  },
];

const has = (save: SaveData, flag: string): boolean => save.storyFlags.includes(flag);
export const tradeFlag = (t: TradeDef): string => `troca/${t.id}`;

/** Quem está em outra cidade continua fazendo as mesmas trocas */
const SAME_PERSON: Record<string, string> = { 'juca-torre': 'folk-porto-2' };

/** Troca que a pessoa oferece agora. */
export function getTrade(id: string, save: SaveData): TradeDef | null {
  const personId = SAME_PERSON[id] ?? id;
  return TRADES.find((t) => t.personId === personId && !has(save, tradeFlag(t)) && (!t.needs || has(save, t.needs))) ?? null;
}

const count = (deck: number[], id: number): number => deck.reduce((n, c) => n + Number(c === id), 0);
const owned = (save: SaveData, id: number): number => save.collection[id] ?? 0;

/** Cópias sobrando: guarda uma no álbum e todas as que algum deck usa. */
export function getSpare(save: SaveData, id: number): number {
  const decks = [...save.savedDecks.map((d) => [...d.cards, ...d.extra]), [...(save.tournament?.deck ?? []), ...(save.tournament?.extra ?? [])]];
  return Math.max(0, owned(save, id) - Math.max(1, ...decks.map((d) => count(d, id))));
}

/** A pessoa quer uma carta que você tem sobrando: vale chamar. */
export function wantsToTrade(personId: string, save: SaveData): boolean {
  const trade = getTrade(personId, save);
  return trade !== null && getSpare(save, trade.give) > 0;
}

export interface DeckSwap {
  deckName: string;
  out: number;
  /** `null` se não houver carta para pôr no lugar */
  in: number | null;
  size: number;
}

export type TradePlan =
  | { ok: false; reason: 'falta' | 'copa' }
  | { ok: true; save: SaveData; swaps: DeckSwap[] };

const kindOf = (card: CardDef | undefined): string =>
  !card ? '' : card.frameType === 'spell' || card.frameType === 'trap' ? card.frameType : (card.level ?? 0) > 4 ? 'tributo' : 'monstro';

/**
 * Como o save fica depois da troca, sem gravar nada. Nenhum deck salvo termina com
 * cartas que o jogador não tem: a recebida (ou outra parecida) entra no lugar.
 */
export function planTrade(before: SaveData, give: number[], get: number, cards: Cards): TradePlan {
  const save = structuredClone(before);
  for (const id of give) {
    if (owned(save, id) < 1) return { ok: false, reason: 'falta' };
    save.collection[id] -= 1;
  }
  const run = save.tournament;
  if (run?.status === 'aberto' && give.some((id) => count(run.deck, id) > owned(save, id))) return { ok: false, reason: 'copa' };
  addCardsToCollection(save, [get]);

  const swaps: DeckSwap[] = [];
  for (const deck of save.savedDecks) {
    for (const out of new Set(give)) {
      while (count(deck.cards, out) > owned(save, out)) {
        const at = deck.cards.indexOf(out);
        const fits = (id: number): boolean => id !== out && Boolean(cards[id]) && !isFusionCard(id) && count(deck.cards, id) < Math.min(maxCopies(id), owned(save, id));
        const pool = Object.keys(save.collection).map(Number).filter(fits);
        const alike = pool.filter((id) => kindOf(cards[id]) === kindOf(cards[out])).sort((a, b) => (cards[b].atk ?? 0) - (cards[a].atk ?? 0) || a - b);
        const next = fits(get) ? get : (alike[0] ?? pool[0] ?? null);
        if (next === null) deck.cards.splice(at, 1);
        else deck.cards[at] = next;
        swaps.push({ deckName: deck.name, out, in: next, size: deck.cards.length });
      }
    }
  }
  const active = save.savedDecks.find((d) => d.id === save.activeDeckId);
  if (active) save.customDeck = [...active.cards];
  return { ok: true, save, swaps };
}

/** Aviso sobre os decks mexidos pela troca; vazio se nenhum usa a carta. */
export function describeSwaps(swaps: DeckSwap[], cards: Cards): string {
  const name = (id: number): string => cards[id]?.name ?? `carta ${id}`;
  return swaps
    .map((s) => {
      if (s.in !== null) return `${name(s.out)} está no deck “${s.deckName}”. Se trocar, ${name(s.in)} entra no lugar.`;
      const short = s.size < MIN_DECK_SIZE ? ', menos que o mínimo para duelar' : '';
      return `${name(s.out)} está no deck “${s.deckName}”, que vai ficar com ${s.size} cartas${short}.`;
    })
    .join(' ');
}

/** Faz a troca com o morador; `null` se não der mais (carta em falta ou já trocada). */
export function makeTrade(trade: TradeDef, cards: Cards): SaveData | null {
  const now = loadProgress();
  if (has(now, tradeFlag(trade))) return null;
  const plan = planTrade(now, [trade.give], trade.get, cards);
  if (!plan.ok) return null;
  plan.save.storyFlags.push(tradeFlag(trade));
  saveProgress(plan.save);
  return plan.save;
}

// --- Nico: repetidas -------------------------------------------------------

export const NICO_ID = 'folk-loja-1';
export const NICO_FLAG = 'colecao/nico';
export const SPARES_NEEDED = 3;

export interface SpareTrade {
  /** Já trocou hoje */
  done: boolean;
  /** Menos de `SPARES_NEEDED` quando faltam repetidas */
  give: number[];
  get: number;
}

/** Três repetidas comuns ou raras por uma rara, uma vez por dia. */
export function getSpareTrade(save: SaveData, cards: Cards, day: string = sparkleDay()): SpareTrade {
  const all = Object.values(cards);
  const rares = all.filter((c) => getCardRarity(c) === 'rara');
  const missing = rares.filter((c) => owned(save, c.id) === 0);
  const fresh = missing.length > 0 ? missing : rares;
  const get = fresh.sort((a, b) => roll(`${day}/nico/${a.id}`) - roll(`${day}/nico/${b.id}`))[0].id;
  // Comuns primeiro, e começando por quem tem mais cópias
  const give = all
    .filter((c) => c.id !== get && ['comum', 'rara'].includes(getCardRarity(c)))
    .flatMap((c) => Array.from({ length: getSpare(save, c.id) }, (_, i) => ({ id: c.id, left: getSpare(save, c.id) - i, rare: getCardRarity(c) === 'rara' })))
    .sort((a, b) => Number(a.rare) - Number(b.rare) || b.left - a.left || a.id - b.id)
    .slice(0, SPARES_NEEDED)
    .map((c) => c.id);
  return { done: save.spareTradeDay === day, give, get };
}

/** Troca exatamente as cartas mostradas; `null` se algo mudou no caminho. */
export function makeSpareTrade(offer: SpareTrade, cards: Cards, day: string = sparkleDay()): SaveData | null {
  const now = loadProgress();
  if (now.spareTradeDay === day || offer.give.length < SPARES_NEEDED) return null;
  if (offer.give.some((id) => getSpare(now, id) < count(offer.give, id))) return null;
  const plan = planTrade(now, offer.give, offer.get, cards);
  if (!plan.ok) return null;
  plan.save.spareTradeDay = day;
  saveProgress(plan.save);
  return plan.save;
}

// --- Nico: coleções --------------------------------------------------------

export interface CollectionDef {
  id: string;
  name: string;
  hint: string;
  /** Quantas cartas diferentes; sem isso, o catálogo inteiro */
  goal?: number;
  match: (card: CardDef) => boolean;
  /** Conta grupos diferentes em vez de cartas (ex.: atributos) */
  group?: (card: CardDef) => string;
  reward: { dp: number; cardId?: number; sleeveId?: string };
  praise: string;
}

const isMonster = (c: CardDef): boolean => c.frameType !== 'spell' && c.frameType !== 'trap';

export const COLLECTIONS: CollectionDef[] = [
  {
    id: 'atributos',
    name: 'Seis atributos',
    hint: 'Um monstro de cada atributo.',
    goal: 6,
    match: isMonster,
    group: (c) => c.attribute ?? '',
    reward: { dp: 200 },
    praise: 'Fogo, água, terra, vento, luz e trevas! É assim que todo álbum bom começa.',
  },
  {
    id: 'dragoes',
    name: 'Escama por escama',
    hint: '8 Dragões diferentes.',
    goal: 8,
    match: (c) => c.race === 'Dragon',
    reward: { dp: 200, cardId: 98045062 },
    praise: 'Oito dragões na mesma página! Deixa eu afastar o meu café, por segurança.',
  },
  {
    id: 'magos',
    name: 'Escola de magia',
    hint: '10 Magos diferentes.',
    goal: 10,
    match: (c) => c.race === 'Spellcaster',
    reward: { dp: 200, cardId: 83746708 },
    praise: 'Com tanto mago junto, a página até formiga na mão. Sentiu?',
  },
  {
    id: 'guerreiros',
    name: 'Tropa da vila',
    hint: '10 Guerreiros diferentes.',
    goal: 10,
    match: (c) => c.race === 'Warrior',
    reward: { dp: 200, cardId: 56747793 },
    praise: 'Que tropa! Já dá para guardar a praia, a praça e ainda sobra um para a loja.',
  },
  {
    id: 'campos',
    name: 'Cartões-postais',
    hint: '6 Magias de Campo diferentes.',
    goal: 6,
    match: (c) => c.race === 'Field',
    reward: { dp: 200, cardId: 97077563 },
    praise: 'Eu nunca saí da vila, sabia? Com essas cartas, é como se eu viajasse.',
  },
  {
    id: 'meio-album',
    name: 'Meio álbum',
    hint: '76 cartas diferentes.',
    goal: 76,
    match: () => true,
    reward: { dp: 500, sleeveId: 'pagina-de-album' },
    praise: 'Metade! Eu levei onze anos para chegar aí. Toma, esta capa é só para colecionador de verdade.',
  },
  {
    id: 'album',
    name: 'Álbum completo',
    hint: 'Todas as cartas do jogo.',
    match: () => true,
    reward: { dp: 2000 },
    praise: 'Todas. TODAS! Lina, fecha a loja! Hoje é feriado!',
  },
];

export const collectionFlag = (c: CollectionDef): string => `colecao/${c.id}`;

export interface CollectionStatus {
  def: CollectionDef;
  have: number;
  goal: number;
  claimed: boolean;
}

export function getCollections(save: SaveData, cards: Cards): CollectionStatus[] {
  const all = Object.values(cards);
  return COLLECTIONS.map((def) => {
    const goal = def.goal ?? all.filter(def.match).length;
    const mine = all.filter((c) => def.match(c) && owned(save, c.id) > 0).map((c) => (def.group ? def.group(c) : String(c.id)));
    return { def, goal, have: Math.min(goal, new Set(mine).size), claimed: has(save, collectionFlag(def)) };
  });
}

/** Entrega o prêmio de uma coleção completa, uma vez só. O jogador fica com as cartas. */
export function claimCollection(def: CollectionDef, cards: Cards): SaveData | null {
  const save = loadProgress();
  const status = getCollections(save, cards).find((c) => c.def.id === def.id);
  if (!status || status.claimed || status.have < status.goal) return null;
  const { dp, cardId, sleeveId } = def.reward;
  save.storyFlags.push(collectionFlag(def));
  save.dp += dp;
  if (cardId) addCardsToCollection(save, [cardId]);
  if (sleeveId && !save.ownedSleeves.includes(sleeveId)) save.ownedSleeves.push(sleeveId);
  saveProgress(save);
  return save;
}
