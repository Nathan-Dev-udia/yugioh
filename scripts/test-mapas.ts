/**
 * Confere os mapas: grade retangular e tudo alcançável a pé a partir do ponto inicial
 * (saídas, NPCs, moradores, placas, baús e vendedora).
 *
 * Uso: npm run test:mapas
 */
import { LORE_TALKS, RECORDS, RELICS } from '../src/world/loreData.ts';
import { BOTTLE_FLAG, FISH, getWater, rollFish } from '../src/world/fishData.ts';
import { ALL_NPCS } from '../src/duel/npcs.ts';
import { STORY_EVENTS } from '../src/world/storyData.ts';
import fs from 'node:fs';
import { getCardRarity } from '../src/cards/packs.ts';
import type { CardCatalog } from '../src/cards/types.ts';
import { createDefaultSave } from '../src/game/progress.ts';
import { getSparkleReward, getSparkles, SPARKLE_CARDS, SPARKLES } from '../src/world/sparkleData.ts';
import { finishFlag, QUESTS } from '../src/world/questData.ts';
import { getDirectionalSpawn, isCounterAt, isOpenDoor, isPropAt, isSolidTile, isWalkable, TOWN_MAPS } from '../src/world/townMaps.ts';

const problems: string[] = [];

for (const [id, town] of Object.entries(TOWN_MAPS)) {
  const { grid } = town;
  const cols = grid[0].length;
  if (grid.some((row) => row.length !== cols)) problems.push(`${id}: linhas com larguras diferentes`);

  const people = [...town.npcs, ...(town.townsfolk ?? []), ...(town.chests ?? []), ...(town.shopKeeper ? [town.shopKeeper] : [])];
  const blocked = (x: number, y: number): boolean =>
    grid[y]?.[x] === undefined || (isSolidTile(grid[y][x]) && !isOpenDoor(town, x, y)) || isPropAt(town, x, y) || people.some((p) => p.x === x && p.y === y);

  if (blocked(town.spawn.x, town.spawn.y)) problems.push(`${id}: ponto inicial bloqueado`);
  const seen = new Set([`${town.spawn.x},${town.spawn.y}`]);
  const queue = [town.spawn];
  for (const { x, y } of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const key = `${nx},${ny}`;
      if (seen.has(key) || blocked(nx, ny)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  const beside = (x: number, y: number): boolean =>
    [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([a, b]) => seen.has(`${a},${b}`));

  // Quem atende no balcão é alcançado pelo outro lado dele
  const acrossCounter = (x: number, y: number): boolean =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isCounterAt(town, x + a, y + b) && seen.has(`${x + a * 2},${y + b * 2}`));

  for (const p of people) if (!beside(p.x, p.y) && !acrossCounter(p.x, p.y)) problems.push(`${id}: ninguém alcança (${p.x}, ${p.y})`);
  for (const s of town.signs) {
    if (grid[s.y]?.[s.x] !== 's') problems.push(`${id}: placa fora do lugar (${s.x}, ${s.y})`);
    if (!beside(s.x, s.y)) problems.push(`${id}: placa inalcançável (${s.x}, ${s.y})`);
  }
  for (const t of town.things ?? []) {
    const tiles = Array.from({ length: t.width ?? 1 }, (_, i) => t.x + i);
    if (!tiles.some((x) => beside(x, t.y))) problems.push(`${id}: objeto inalcançável (${t.title})`);
    if (tiles.some((x) => !blocked(x, t.y))) problems.push(`${id}: objeto sem móvel embaixo (${t.title})`);
  }
  const spots = [...QUESTS.flatMap((q) => q.tasks.flatMap((t) => t.find?.spots ?? [])), ...RELICS.map((r) => r.spot)];
  for (const spot of spots.filter((s) => s.zone === id)) {
    if (!seen.has(`${spot.x},${spot.y}`)) problems.push(`${id}: item inalcançável (${spot.x}, ${spot.y})`);
  }
  for (const [x, y] of SPARKLES[id]?.spots ?? []) {
    if (!seen.has(`${x},${y}`)) problems.push(`${id}: brilho inalcançável (${x}, ${y})`);
    if (town.exits.some((ex) => ex.x === x && ex.y === y)) problems.push(`${id}: brilho em cima de uma saída (${x}, ${y})`);
  }
  for (const ex of town.exits) {
    if (!seen.has(`${ex.x},${ex.y}`)) problems.push(`${id}: saída inalcançável (${ex.x}, ${ex.y})`);
    const arrival = getDirectionalSpawn(ex.targetNodeId, id);
    if (!arrival) problems.push(`${id}: ${ex.targetNodeId} não tem saída de volta`);
    else if (!isWalkable(TOWN_MAPS[ex.targetNodeId], arrival.x, arrival.y)) problems.push(`${id}: chegada bloqueada em ${ex.targetNodeId}`);
  }
}

const everyone = new Set(['lina', ...Object.values(TOWN_MAPS).flatMap((t) => [...t.npcs, ...(t.townsfolk ?? [])].map((p) => p.id))]);
for (const q of QUESTS) {
  const people = [q.giverId, ...q.tasks.flatMap((t) => [t.talk?.personId, t.defeat])].filter((p) => p !== undefined);
  for (const p of people) if (!everyone.has(p)) problems.push(`pedido ${q.id}: ${p} não está em nenhum mapa`);
  for (const t of q.tasks) for (const s of t.find?.spots ?? []) if (!TOWN_MAPS[s.zone]) problems.push(`pedido ${q.id}: mapa ${s.zone} não existe`);
}
for (const t of LORE_TALKS) if (!everyone.has(t.personId)) problems.push(`história: ${t.personId} não está em nenhum mapa`);
for (const r of RELICS) if (!TOWN_MAPS[r.spot.zone]) problems.push(`história: mapa ${r.spot.zone} não existe`);
const loreFlags = new Set([...[...LORE_TALKS, ...RELICS].map((l) => l.flag), ...QUESTS.map(finishFlag), ...STORY_EVENTS.map((e) => e.id), ...Object.values(TOWN_MAPS).flatMap((t) => [...(t.things ?? []).map((x) => x.flag ?? ''), ...t.exits.map((x) => x.seal?.flag ?? '')]), BOTTLE_FLAG]);
for (const flag of [...RECORDS.map((r) => r.flag), ...LORE_TALKS.flatMap((t) => t.needs ?? []), ...Object.values(TOWN_MAPS).flatMap((t) => t.exits.flatMap((x) => (x.seal ? [x.seal.needs] : [])))]) {
  if (!loreFlags.has(flag)) problems.push(`história: nada marca ${flag}`);
}

for (const e of STORY_EVENTS) {
  if (!TOWN_MAPS[e.zoneId]) problems.push(`cena ${e.id}: mapa ${e.zoneId} não existe`);
  if (e.requiresDefeatedNpc && !everyone.has(e.requiresDefeatedNpc)) problems.push(`cena ${e.id}: ${e.requiresDefeatedNpc} não está em nenhum mapa`);
}
if (new Set(STORY_EVENTS.map((e) => e.id)).size !== STORY_EVENTS.length) problems.push('cenas com id repetido');
for (const n of ALL_NPCS) {
  if (!TOWN_MAPS[n.nodeId]?.npcs.some((p) => p.id === n.id)) problems.push(`duelista ${n.id} não está em ${n.nodeId}`);
  if (n.needs && !everyone.has(n.needs.npcId)) problems.push(`duelista ${n.id}: ${n.needs.npcId} não está em nenhum mapa`);
}

// Pesca: água de verdade ao alcance e todo peixe com chance de aparecer
for (const [id, town] of Object.entries(TOWN_MAPS)) {
  if (getWater(id) && !town.grid.some((row) => row.includes('~'))) problems.push(`${id}: tem peixe, mas não tem água`);
}
let seed = 1;
const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
const caught = new Set(Array.from({ length: 5000 }, () => rollFish('mar', random).fish.id));
for (const f of FISH) if (!caught.has(f.id)) problems.push(`peixe ${f.id} nunca aparece`);

// Brilhos: mudam de um dia para o outro e só dão cartas comuns
const catalog = JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog;
for (const { id, name } of SPARKLE_CARDS) {
  const card = catalog.cards[id];
  if (card?.name !== name) problems.push(`brilho: carta ${id} não se chama ${name}`);
  else if (getCardRarity(card) !== 'comum') problems.push(`brilho: ${name} não é comum`);
}
const empty = createDefaultSave();
for (const [zone, { perDay }] of Object.entries(SPARKLES)) {
  if (!TOWN_MAPS[zone]) problems.push(`brilho: mapa ${zone} não existe`);
  const days = Array.from({ length: 28 }, (_, i) => getSparkles(zone, empty, `2027-02-${i + 1}`).map((p) => p.flag));
  if (days.some((d) => d.length !== perDay)) problems.push(`${zone}: quantidade errada de brilhos`);
  if (new Set(days.map((d) => [...d].sort().join())).size < 3) problems.push(`${zone}: brilhos quase não mudam`);
  const first = getSparkles(zone, empty, 'x')[0].flag;
  if (getSparkles(zone, { ...empty, sparkles: { day: 'x', taken: [first] } }, 'x').some((p) => p.flag === first)) problems.push(`${zone}: brilho volta no mesmo dia`);
  if (getSparkleReward(first, 'x').title !== getSparkleReward(first, 'x').title) problems.push(`${zone}: prêmio muda no mesmo dia`);
}

if (problems.length > 0) {
  console.error(`Problemas nos mapas:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`=== Mapas: ${Object.keys(TOWN_MAPS).length}/${Object.keys(TOWN_MAPS).length} sem problemas ===`);
