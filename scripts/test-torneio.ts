/**
 * Confere os torneios: decks dentro da regra, ajuste do deck do jogador, andamento da chave
 * e equilíbrio dos participantes (IA contra IA).
 *
 * Uso: npm run test:torneio
 */
import fs from 'node:fs';
import type { CardCatalog } from '../src/cards/types.ts';
import { chooseAiAction } from '../src/duel/ai.ts';
import { getOverLimit } from '../src/duel/deckRules.ts';
import { ALL_DECKS } from '../src/duel/decks.ts';
import { DuelEngine } from '../src/duel/engine.ts';
import { adaptDeck, advanceRun, buildEntrantDeck, createRun, CUPS, ENTRANTS, getBannedCards, getOpenCup, getRivalId, replayRound, titleFlag } from '../src/duel/tournament.ts';
import { createDefaultSave } from '../src/game/progress.ts';

const { cards } = JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog;
const problems: string[] = [];
const check = (ok: boolean, text: string): void => {
  if (!ok) problems.push(text);
};
const copiesOk = (deck: number[]): boolean => getOverLimit(deck).length === 0;

let seed = 7;
const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

function winsOf(a: number[], b: number[], s: number): boolean {
  const engine = new DuelEngine({ catalog: cards, playerDeck: a, opponentDeck: b, playerName: 'A', opponentName: 'B', seed: s, firstPlayer: 'player' });
  for (let i = 0; i < 2500 && !engine.state.winner; i++) {
    const res = engine.dispatch(chooseAiAction(engine, engine.state.pendingPrompt?.player ?? engine.state.activePlayer));
    if (!res.ok) throw new Error(`Ação rejeitada: ${res.error}`);
  }
  check(engine.state.winner !== null, `partida ${s} não terminou`);
  return engine.state.winner === 'player';
}

{
  // Deck salvo antes da lista de limitadas: saem as cópias a mais e a coleção completa
  const old = [55144522, 55144522, ...ALL_DECKS[0].cards.filter((id) => id !== 55144522)];
  const fixed = adaptDeck(old, { allows: () => true }, cards, createDefaultSave().collection);
  check(fixed !== null && copiesOk(fixed.cards) && fixed.cards.length === 30, 'deck com cópia a mais não foi corrigido');
  check(fixed?.out.join() === '55144522', 'a correção tirou a carta errada');
}

const starters = ALL_DECKS.map((d) => ({ name: d.name, deck: d.cards }));
const extras = createDefaultSave().collection;

for (const cup of CUPS) {
  for (const e of ENTRANTS) {
    const deck = buildEntrantDeck(e, cup, cards);
    check(deck.length === 30, `${cup.id}/${e.id}: deck com ${deck.length} cartas`);
    check(getBannedCards(deck, cup, cards).length === 0, `${cup.id}/${e.id}: carta fora da regra`);
    check(copiesOk(deck), `${cup.id}/${e.id}: passa do limite de cópias`);
  }

  const table = starters.map(({ name, deck }) => {
    // Coleção de quem escolheu este deck na abertura, com as cartas extras de começo
    const collection: Record<number, number> = {};
    for (const id of deck) collection[id] = (collection[id] ?? 0) + 1;
    const first = createDefaultSave().customDeck;
    for (const [id, qty] of Object.entries(extras)) {
      const spare = qty - first.filter((c) => c === Number(id)).length;
      if (spare > 0) collection[Number(id)] = (collection[Number(id)] ?? 0) + spare;
    }
    const swap = adaptDeck(deck, cup, cards, collection);
    if (cup === CUPS[0]) check(swap !== null, `${cup.id}: ${name} não consegue se inscrever no começo do jogo`);
    if (!swap) return `${name}: precisa de mais cartas`;
    check(swap.cards.length >= 30 && copiesOk(swap.cards), `${cup.id}: ajuste inválido em ${name}`);
    check(getBannedCards(swap.cards, cup, cards).length === 0, `${cup.id}: ajuste de ${name} fora da regra`);
    check(swap.cards.every((id) => swap.cards.filter((c) => c === id).length <= collection[id]), `${cup.id}: ajuste de ${name} usa carta que não tem`);
    let wins = 0;
    for (const [i, e] of ENTRANTS.entries()) for (let g = 0; g < 5; g++) if (winsOf(swap.cards, buildEntrantDeck(e, cup, cards), 100 * i + g)) wins += 1;
    return `${name}: ${wins * 5}%`;
  });
  console.log(`${cup.name} — vitórias da IA com cada deck inicial: ${table.join(' • ')}`);

  const titles: Record<string, number> = {};
  for (let i = 0; i < 10; i++) {
    const run = createRun(cup, ALL_DECKS[0].cards, cards, random);
    check(new Set(run.rivals).size === 3, `${cup.id}: participante repetido`);
    check(run.rivals.slice(1).includes(run.otherSemi.winner) && run.otherSemi.lp > 0, `${cup.id}: outra semifinal inválida`);
    check([run.rivals[0], run.otherSemi.winner].includes(run.otherFinal.winner), `${cup.id}: outra final inválida`);
    titles[run.otherFinal.winner] = (titles[run.otherFinal.winner] ?? 0) + 1;
    check(getRivalId(run) === run.rivals[0], `${cup.id}: adversário errado na semifinal`);
    const again = replayRound(run);
    check(again.round === 0 && again.status === 'aberto' && again.seeds[0] !== run.seeds[0] && getRivalId(again) === run.rivals[0], `${cup.id}: empate não repete a rodada`);
    const final = advanceRun(run, true, 5000);
    check(final.round === 1 && final.status === 'aberto' && getRivalId(final) === run.otherSemi.winner, `${cup.id}: final errada`);
    check(advanceRun(final, true, 100).status === 'campeao', `${cup.id}: título não veio`);
    check(advanceRun(final, false, 900).status === 'eliminado' && advanceRun(run, false, 900).round === 0, `${cup.id}: derrota mal anotada`);
    check(advanceRun(advanceRun(run, false, 1), true, 1).status === 'eliminado', `${cup.id}: quem saiu voltou`);
  }
  console.log(`  títulos sem o jogador, em 10 copas: ${Object.entries(titles).map(([id, n]) => `${id} ${n}`).join(', ')}`);
}

check(getOpenCup([]) === CUPS[0], 'a primeira copa não é a dos iniciantes');
const all = CUPS.map((c) => titleFlag(c.id));
check(new Set([1, 2, 3].map((d) => getOpenCup(all, new Date(2027, 0, d)).id)).size === CUPS.length, 'o rodízio não passa por todas as copas');
check(adaptDeck(ALL_DECKS[0].cards, CUPS[0], cards, {}) === null, 'ajuste sem coleção deveria falhar');

if (problems.length > 0) {
  console.error(`Problemas no torneio:\n${[...new Set(problems)].join('\n')}`);
  process.exit(1);
}
console.log(`=== Torneio: ${CUPS.length} copas e ${ENTRANTS.length} participantes sem problemas ===`);
