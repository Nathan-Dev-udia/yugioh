/**
 * Confere trocas e coleções: cartas e pessoas existem, as trocas compensam, as coleções são
 * possíveis e nenhum deck salvo fica com cartas que o jogador não tem.
 *
 * Uso: npm run test:trocas
 */
import fs from 'node:fs';
import { CARD_SLEEVES } from '../src/cards/accessories.ts';
import { getCardRarity, PACKS } from '../src/cards/packs.ts';
import type { CardCatalog } from '../src/cards/types.ts';
import { ALL_DECKS } from '../src/duel/decks.ts';
import { isFusionCard } from '../src/duel/fusions.ts';
import { adaptDeck, createRun, CUPS } from '../src/duel/tournament.ts';
import { chooseStarterDeck, createDefaultSave, loadProgress, validateCustomDeck, type SaveData } from '../src/game/progress.ts';
import { finishFlag, QUESTS } from '../src/world/questData.ts';
import { TOWN_MAPS } from '../src/world/townMaps.ts';
import { claimCollection, COLLECTIONS, describeSwaps, getCollections, getSpare, getSpareTrade, getTrade, makeSpareTrade, makeTrade, NICO_ID, planTrade, TRADES } from '../src/world/tradeData.ts';

const { cards } = JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog;
const problems: string[] = [];
const check = (ok: boolean, text: string): void => {
  if (!ok) problems.push(text);
};

// localStorage de mentira, para testar a gravação de verdade
const store = new Map<string, string>();
Object.assign(globalThis, {
  window: { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } },
});
const keep = (s: SaveData): SaveData => {
  store.set('projeto-yugi-save-v1', JSON.stringify(s));
  return s;
};
const total = (s: SaveData): number => Object.values(s.collection).reduce((a, b) => a + b, 0);
/** Todo deck salvo só usa cartas que o jogador tem, e o deck ativo acompanha. */
const checkDecks = (s: SaveData, where: string): void => {
  for (const d of s.savedDecks) check(validateCustomDeck(d.cards, cards, s.collection).length === 0, `${where}: deck “${d.name}” ficou inválido`);
  check(JSON.stringify(s.customDeck) === JSON.stringify(s.savedDecks.find((d) => d.id === s.activeDeckId)?.cards), `${where}: deck ativo fora de sincronia`);
  check(Object.values(s.collection).every((n) => n >= 0), `${where}: quantidade negativa`);
};

const people = new Set(Object.values(TOWN_MAPS).flatMap((m) => (m.townsfolk ?? []).map((p) => p.id)));
const inPacks = new Set(PACKS.flatMap((p) => p.cardIds));
const ends = new Set(QUESTS.map(finishFlag));
const order = ['comum', 'rara', 'super', 'ultra'];
check(people.has(NICO_ID), 'o Nico sumiu do mapa');

for (const t of TRADES) {
  check(people.has(t.personId), `${t.id}: pessoa inexistente`);
  check(Boolean(cards[t.give] && cards[t.get]) && inPacks.has(t.give), `${t.id}: carta inexistente ou fora dos pacotes`);
  const [give, get] = [t.give, t.get].map((id) => order.indexOf(getCardRarity(cards[id])));
  check(give === 0 && get === (t.needs ? 2 : 1), `${t.id}: troca fora da medida (${order[give]} por ${order[get]})`);
  check(!t.needs || ends.has(t.needs), `${t.id}: pedido inexistente (${t.needs})`);

  // Sem a carta; depois com ela sobrando; depois com ela em dois decks salvos
  const save = createDefaultSave();
  save.storyFlags = [...(t.needs ? [t.needs] : []), ...TRADES.filter((o) => o !== t).map((o) => `troca/${o.id}`)];
  check(getTrade(t.personId, save) === t, `${t.id}: não foi oferecida`);
  save.collection[t.give] = 0;
  check(!planTrade(save, [t.give], t.get, cards).ok, `${t.id}: trocou sem ter a carta`);
  save.collection[t.give] = 1;
  const deck = save.savedDecks[0].cards.filter((c) => c !== t.give);
  deck[0] = t.give;
  save.savedDecks = [
    { id: 'deck-1', name: 'Um', cards: [...deck], extra: [] },
    { id: 'b', name: 'Dois', cards: [...deck], extra: [] },
  ];
  while (save.savedDecks[0].cards.length < 30) save.savedDecks.forEach((d) => d.cards.push(43096270));
  save.collection[43096270] = 3;
  save.customDeck = [...save.savedDecks[0].cards];
  check(getSpare(save, t.give) === 0, `${t.id}: contou como sobra uma carta em uso`);
  const before = JSON.stringify(keep(save));
  const plan = planTrade(save, [t.give], t.get, cards);
  check(JSON.stringify(save) === before, `${t.id}: só olhar a troca mudou o save`);
  check(plan.ok && plan.swaps.length === 2 && describeSwaps(plan.swaps, cards).includes('“Dois”'), `${t.id}: não avisou sobre os dois decks`);
  const after = makeTrade(t, cards);
  check(after !== null && total(after) === total(save) && after.collection[t.get] >= 1, `${t.id}: a conta das cartas não fecha`);
  if (after) checkDecks(after, t.id);
  check(makeTrade(t, cards) === null, `${t.id}: aconteceu duas vezes`);
}

// A recebida não cabe no deck (já há três): entra outra parecida
{
  const save = createDefaultSave();
  const [t] = TRADES;
  const deck = [t.get, t.get, t.get, t.give, ...save.savedDecks[0].cards.filter((c) => c !== t.get && c !== t.give)].slice(0, 30);
  save.collection[t.get] = 3;
  save.collection[t.give] = 1;
  save.savedDecks[0].cards = deck;
  save.customDeck = [...deck];
  const plan = planTrade(save, [t.give], t.get, cards);
  check(plan.ok && plan.swaps[0]?.in !== t.get && plan.swaps[0]?.in !== null, 'quarta cópia entrou no deck');
  if (plan.ok) checkDecks(plan.save, 'quarta cópia');
  save.tournament = createRun(CUPS[0], deck, cards);
  const during = planTrade(save, [t.give], t.get, cards);
  check(!during.ok && during.reason === 'copa', 'deixou trocar carta do deck da copa');
}

// Repetidas do Nico
{
  const save = createDefaultSave();
  for (const id of [90357090, 1784619]) save.collection[id] = 3;
  keep(save);
  const offer = getSpareTrade(save, cards, '2027-01-01');
  check(offer.give.length === 3 && offer.give.every((id) => id === 90357090 || id === 1784619), 'o Nico pegou carta que não era repetida');
  check(getCardRarity(cards[offer.get]) === 'rara' && !save.collection[offer.get], 'a carta do dia não é uma rara nova');
  const after = makeSpareTrade(offer, cards, '2027-01-01');
  check(after !== null && total(after) === total(save) - 2, 'a conta das repetidas não fecha');
  if (after) checkDecks(after, 'repetidas');
  check(makeSpareTrade(offer, cards, '2027-01-01') === null, 'trocou repetidas duas vezes no dia');
  const days = new Set(Array.from({ length: 10 }, (_, i) => getSpareTrade(save, cards, `2027-02-1${i}`).get));
  check(days.size > 4, 'a carta do dia quase não muda');
}

// Uma Fusão da coleção nunca completa o deck principal, nem na troca nem na copa
{
  const HEAL = 84257639;
  const save = createDefaultSave();
  const deck = [...save.customDeck.slice(0, 27), HEAL, HEAL, HEAL];
  const out = deck.find((id) => (cards[id].level ?? 0) > 4)!;
  Object.assign(save.collection, { [HEAL]: 3, [out]: deck.filter((id) => id === out).length, 1546123: 1, 35809262: 1 });
  save.savedDecks[0].cards = deck;
  const plan = planTrade(save, [out], HEAL, cards);
  check(plan.ok && plan.swaps.length > 0, 'troca com Fusões na coleção: nada foi reposto');
  if (plan.ok) check(!plan.save.savedDecks[0].cards.some(isFusionCard), 'troca pôs uma Fusão no deck principal');
  // Só sobram Fusões na coleção: melhor recusar do que usá-las
  const short = deck.slice(0, 26);
  const owned = { ...Object.fromEntries(short.map((id) => [id, short.filter((c) => c === id).length])), 1546123: 3, 11901678: 3 };
  check(adaptDeck(short, { allows: () => true }, cards, owned) === null, 'copa pôs uma Fusão no deck principal');
}

// Coleções
for (const def of COLLECTIONS) {
  const empty = createDefaultSave();
  empty.collection = {};
  keep(empty);
  check(claimCollection(def, cards) === null, `${def.id}: premiou sem cartas`);
  const full = createDefaultSave();
  for (const id of Object.keys(cards)) full.collection[Number(id)] = 1;
  keep(full);
  const status = getCollections(full, cards).find((c) => c.def === def)!;
  check(status.have === status.goal && status.goal > 0, `${def.id}: impossível completar (${status.have} de ${status.goal})`);
  check(!def.reward.cardId || Boolean(cards[def.reward.cardId]), `${def.id}: prêmio inexistente`);
  check(!def.reward.sleeveId || CARD_SLEEVES.some((s) => s.id === def.reward.sleeveId), `${def.id}: capa inexistente`);
  const after = claimCollection(def, cards);
  check(after !== null && after.dp === full.dp + def.reward.dp, `${def.id}: prêmio errado`);
  check(claimCollection(def, cards) === null, `${def.id}: premiou duas vezes`);
}
for (const deck of ALL_DECKS) {
  keep(createDefaultSave());
  chooseStarterDeck(deck.id);
  check(JSON.stringify(loadProgress().customDeck) === JSON.stringify(deck.cards), `${deck.name}: a escolha do deck inicial não valeu`);
  const start = getCollections(loadProgress(), cards);
  console.log(`  ${deck.name}: ${start.map((c) => `${c.def.id} ${c.have}/${c.goal}`).join(', ')}`);
  check(start.every((c) => c.have < c.goal), `${deck.name}: há coleção já completa no jogo novo`);
}

if (problems.length > 0) {
  console.error(`Problemas nas trocas:\n${[...new Set(problems)].join('\n')}`);
  process.exit(1);
}
console.log(`=== Trocas: ${TRADES.length} trocas e ${COLLECTIONS.length} coleções sem problemas ===`);
