/**
 * Prova que cada desafio de `src/duel/puzzles.ts` pode ser vencido no turno, seja qual for a
 * resposta do adversário, e que a mesa está bem montada.
 *
 * Uso: npm run test:desafios (com `-- --solucoes` mostra uma solução de cada)
 */
import fs from 'node:fs';
import type { CardCatalog } from '../src/cards/types.ts';
import { chooseAiAction } from '../src/duel/ai.ts';
import { createPuzzleEngine, PUZZLES, type PuzzleDef } from '../src/duel/puzzles.ts';
import { solve } from '../src/duel/puzzleSolver.ts';
import { NPC_APPEARANCES } from '../src/world/npcAppearances.ts';
import { TOWN_MAPS } from '../src/world/townMaps.ts';

const catalog = (JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog).cards;
const problems: string[] = [];

/** Efeitos ainda diferentes do texto da carta; tirar daqui conforme forem corrigidos */
const UNRELIABLE = [83555666]; // Anel da Destruição: aceita qualquer monstro, em qualquer turno

const without = (p: PuzzleDef, cardId: number): PuzzleDef => ({ ...p, player: { ...p.player, hand: p.player.hand!.filter((id) => id !== cardId) } });

for (const p of PUZZLES) {
  const cards = [p.player, p.opponent].flatMap((s) => [...(s.hand ?? []), ...(s.set ?? []), ...(s.graveyard ?? []), ...(s.monsters ?? []).map((m) => m.id)]);
  for (const id of cards) {
    if (!catalog[id]) problems.push(`${p.id}: carta ${id} não existe`);
    else if (UNRELIABLE.includes(id)) problems.push(`${p.id}: ${catalog[id].name} ainda tem efeito diferente do texto`);
  }
  // O texto conta tudo o que o adversário tem
  if (!p.goal.includes(`${p.opponent.lp} LP`)) problems.push(`${p.id}: o texto não diz os LP do adversário`);
  for (const id of [...(p.opponent.set ?? []), ...(p.opponent.monsters ?? []).map((m) => m.id)]) {
    if (!p.goal.includes(catalog[id].name)) problems.push(`${p.id}: o texto não avisa sobre ${catalog[id].name}`);
  }
  if (p.hints.length < 2) problems.push(`${p.id}: poucas dicas`);
  if (!NPC_APPEARANCES[p.author.id] || !TOWN_MAPS['cafe-porto'].townsfolk?.some((t) => t.id === p.author.id)) problems.push(`${p.id}: ${p.author.name} não está no café`);

  const result = solve(createPuzzleEngine(p, catalog));
  if (!result.solved) {
    problems.push(`${p.id}: não tem solução`);
    continue;
  }
  // Toda carta da mão é necessária, menos as que estão ali para confundir
  for (const id of p.player.hand ?? []) {
    const solved = solve(createPuzzleEngine(without(p, id), catalog)).solved;
    const isDecoy = p.decoys.includes(id);
    if (solved !== isDecoy) problems.push(`${p.id}: ${catalog[id].name} ${solved ? 'não faz falta' : 'faz falta, mas está marcada como distração'}`);
  }

  // Jogando a solução contra a IA de verdade
  const game = createPuzzleEngine(p, catalog);
  let steps = 0;
  while (!game.state.winner && steps++ < 60) {
    const action = game.state.pendingPrompt?.player === 'opponent' ? chooseAiAction(game, 'opponent') : solve(game).first;
    if (!action || !game.dispatch(action).ok) break;
  }
  if (game.state.winner !== 'player') problems.push(`${p.id}: a solução não vence a IA`);
  console.log(`${p.title} (${p.level}): ${result.positions} posições, solução em ${result.line.length} passos`);
  if (process.argv.includes('--solucoes')) console.log(`  ${result.line.join('\n  ')}`);
}

if (new Set(PUZZLES.map((p) => p.id)).size !== PUZZLES.length) problems.push('desafios com id repetido');
if (problems.length > 0) {
  console.error(`Problemas nos desafios:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`=== Desafios: ${PUZZLES.length}/${PUZZLES.length} com solução ===`);
