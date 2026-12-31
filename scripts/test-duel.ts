/**
 * Bateria automatizada de testes de duelo (Bot vs Bot).
 * Valida os 4 decks temáticos contra o catálogo 100% PT-BR de 136 cartas,
 * executa 40 partidas completas cobrindo todos os confrontos e checa invariantes
 * estritas (inclusive Field Spell e Banidas) a cada passo.
 *
 * Uso:
 *   npm run test:duel
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKS } from '../src/cards/packs.ts';
import type { CardCatalog } from '../src/cards/types.ts';
import { chooseAiAction } from '../src/duel/ai.ts';
import { FREE_DECKS, DECK_MAGO, validateDeckAgainstCatalog } from '../src/duel/decks.ts';
import { DuelEngine } from '../src/duel/engine.ts';
import { ALL_NPCS } from '../src/duel/npcs.ts';
import type { DeckDef, DuelPromptKind } from '../src/duel/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'public', 'data', 'cards-fase1.json');

const TOTAL_GAMES = 40;
const MAX_STEPS_PER_GAME = 2500;

function assertInvariants(engine: DuelEngine, expectedCards: number, seed: number, step: number): void {
  const s = engine.state;
  const seenUids = new Set<string>();

  for (const id of ['player', 'opponent'] as const) {
    const p = s.players[id];
    if (!Number.isFinite(p.lp) || p.lp < 0) {
      throw new Error(`[Seed ${seed}, passo ${step}] LP inválido para ${id}: ${p.lp}`);
    }
    if (p.monsters.length !== 5 || p.spellsTraps.length !== 5) {
      throw new Error(`[Seed ${seed}, passo ${step}] Quantidade de zonas inválida para ${id}`);
    }
    const allCards = [
      ...p.deck,
      ...p.extraDeck,
      ...p.hand,
      ...p.graveyard,
      ...p.banished,
      ...p.monsters.filter((m) => m !== null).map((m) => m!.card),
      ...p.spellsTraps.filter((st) => st !== null).map((st) => st!.card),
    ];
    if (p.fieldSpell) {
      allCards.push(p.fieldSpell.card);
    }
    for (const c of allCards) {
      if (seenUids.has(c.uid)) {
        throw new Error(`[Seed ${seed}, passo ${step}] Carta duplicada detectada: ${c.uid}`);
      }
      seenUids.add(c.uid);
    }
  }

  if (seenUids.size !== expectedCards) {
    throw new Error(
      `[Seed ${seed}, passo ${step}] Conservação de cartas violada: ${seenUids.size} != ${expectedCards}`,
    );
  }
}

async function main(): Promise<void> {
  const raw = await fs.readFile(CATALOG_PATH, 'utf8');
  const catalog = JSON.parse(raw) as CardCatalog;

  const deckErrors = FREE_DECKS.flatMap((d) => validateDeckAgainstCatalog(d, catalog.cards));
  for (const npc of ALL_NPCS) {
    deckErrors.push(
      ...validateDeckAgainstCatalog(
        { id: npc.id, name: `NPC ${npc.name}`, description: npc.title, cards: npc.deckCards, extra: npc.deckExtra },
        catalog.cards,
      ),
    );
  }
  if (deckErrors.length > 0) {
    throw new Error(`Erros nos decks:\n${deckErrors.join('\n')}`);
  }

  // Valida cobertura de 100% do catálogo nos 4 pacotes de reforço
  const packCovered = new Set<number>();
  for (const pack of PACKS) {
    for (const id of pack.cardIds) {
      if (!catalog.cards[id]) {
        throw new Error(`Pacote "${pack.name}" referencia carta ausente no catálogo: ${id}`);
      }
      packCovered.add(id);
    }
  }
  const missingInPacks = Object.keys(catalog.cards)
    .map(Number)
    .filter((id) => !packCovered.has(id));
  if (missingInPacks.length > 0) {
    throw new Error(`Cartas fora de todos os pacotes (${missingInPacks.length}): ${missingInPacks.join(', ')}`);
  }

  const winsByDeck: Record<string, number> = {};
  for (const d of FREE_DECKS) winsByDeck[d.name] = 0;

  // Gera todos os pares (A vs B) para cobertura equilibrada
  const pairs: [DeckDef, DeckDef][] = [];
  for (let i = 0; i < FREE_DECKS.length; i++) {
    for (let j = i + 1; j < FREE_DECKS.length; j++) {
      pairs.push([FREE_DECKS[i], FREE_DECKS[j]]);
    }
  }

  let totalTurns = 0;
  let draws = 0;
  const promptTotals: Record<DuelPromptKind, number> = {
    SELECT_TRIBUTES: 0,
    SELECT_MONSTER_TARGET: 0,
    SELECT_ST_TARGET: 0,
    SELECT_HAND_DISCARD: 0,
    SELECT_GY_CARD: 0,
    SELECT_SUMMON_POSITION: 0,
    SELECT_DECK_CARD: 0,
    SELECT_ATTACK_TARGET: 0,
    SELECT_EFFECT: 0,
    RESPONSE_WINDOW: 0,
  };

  for (let seed = 1; seed <= TOTAL_GAMES; seed++) {
    const [deckA, deckB] = pairs[(seed - 1) % pairs.length];
    const firstPlayer = seed % 2 === 1 ? 'player' : 'opponent';
    const engine = new DuelEngine({
      catalog: catalog.cards,
      playerDeck: deckA.cards,
      opponentDeck: deckB.cards,
      playerExtra: deckA.extra,
      opponentExtra: deckB.extra,
      playerName: deckA.name,
      opponentName: deckB.name,
      seed,
      firstPlayer,
    });
    const expectedCards = [deckA, deckB].reduce((n, d) => n + d.cards.length + (d.extra?.length ?? 0), 0);

    let steps = 0;
    while (!engine.state.winner && steps < MAX_STEPS_PER_GAME) {
      const actor = engine.state.pendingPrompt
        ? engine.state.pendingPrompt.player
        : engine.state.activePlayer;
      const action = chooseAiAction(engine, actor);
      const res = engine.dispatch(action);
      if (!res.ok) {
        throw new Error(
          `[Seed ${seed}, ${deckA.name} vs ${deckB.name}, passo ${steps}] Ação da IA rejeitada (${action.type}): ${res.error}`,
        );
      }
      assertInvariants(engine, expectedCards, seed, steps);
      steps += 1;
    }

    if (!engine.state.winner) {
      throw new Error(
        `[Seed ${seed}, ${deckA.name} vs ${deckB.name}] Partida não terminou após ${MAX_STEPS_PER_GAME} passos (possível loop).`,
      );
    }

    if (engine.state.winner === 'draw') draws += 1;
    else winsByDeck[engine.state.winner === 'player' ? deckA.name : deckB.name] += 1;
    totalTurns += engine.state.turn;

    for (const key of Object.keys(promptTotals) as DuelPromptKind[]) {
      promptTotals[key] += engine.state.promptHistory[key];
    }
  }

  // Testa também todos os NPCs da campanha contra o Deck do Mago
  let npcMatchesOk = 0;
  for (let i = 0; i < ALL_NPCS.length; i++) {
    const npc = ALL_NPCS[i];
    const seed = 500 + i;
    const engine = new DuelEngine({
      catalog: catalog.cards,
      playerDeck: DECK_MAGO.cards,
      opponentDeck: npc.deckCards,
      opponentExtra: npc.deckExtra,
      playerName: DECK_MAGO.name,
      opponentName: npc.name,
      seed,
      firstPlayer: i % 2 === 0 ? 'player' : 'opponent',
    });
    const expectedCards = DECK_MAGO.cards.length + npc.deckCards.length + (npc.deckExtra?.length ?? 0);
    let steps = 0;
    while (!engine.state.winner && steps < MAX_STEPS_PER_GAME) {
      const actor = engine.state.pendingPrompt
        ? engine.state.pendingPrompt.player
        : engine.state.activePlayer;
      const action = chooseAiAction(engine, actor);
      const res = engine.dispatch(action);
      if (!res.ok) {
        throw new Error(`[NPC ${npc.id}, seed ${seed}, passo ${steps}] Ação rejeitada: ${res.error}`);
      }
      assertInvariants(engine, expectedCards, seed, steps);
      steps += 1;
    }
    if (!engine.state.winner) {
      throw new Error(`[NPC ${npc.id}, seed ${seed}] Partida não terminou após ${MAX_STEPS_PER_GAME} passos.`);
    }
    npcMatchesOk += 1;
  }

  console.log(`=== Teste de Duelo Automatizado (${TOTAL_GAMES}/${TOTAL_GAMES} presets + ${npcMatchesOk}/${ALL_NPCS.length} NPCs concluídas sem erros) ===`);
  console.log(`Catálogo carregado: ${Object.keys(catalog.cards).length} cartas 100% PT-BR (100% cobertas pelos ${PACKS.length} pacotes)`);
  console.log('Vitórias por deck:', winsByDeck, `• empates: ${draws}`);
  console.log(`Média de turnos por partida: ${(totalTurns / TOTAL_GAMES).toFixed(1)}`);
  console.log('Prompts exercitados:', promptTotals);
}

main().catch((err) => {
  console.error('FALHA no test-duel:', err);
  process.exit(1);
});
