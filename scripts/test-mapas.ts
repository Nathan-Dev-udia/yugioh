/**
 * Confere os mapas: grade retangular e tudo alcançável a pé a partir do ponto inicial
 * (saídas, NPCs, moradores, placas, baús e vendedora).
 *
 * Uso: npm run test:mapas
 */
import { LORE_TALKS, RECORDS, RELICS } from '../src/world/loreData.ts';
import { BOTTLE_FLAG, FISH, getBucket, getWater, rollFish, SEA_CHEST } from '../src/world/fishData.ts';
import { ALL_NPCS } from '../src/duel/npcs.ts';
import { STORY_EVENTS } from '../src/world/storyData.ts';
import fs from 'node:fs';
import { getCardRarity } from '../src/cards/packs.ts';
import type { CardCatalog } from '../src/cards/types.ts';
import { createDefaultSave, type SaveData } from '../src/game/progress.ts';
import { CHAMPION_STAGE, getPersonQuote, REACTIONS } from '../src/world/reactionData.ts';
import { tradeFlag, TRADES } from '../src/world/tradeData.ts';
import { getSparkleReward, getSparkles, SPARKLE_CARDS, SPARKLES } from '../src/world/sparkleData.ts';
import { FRIENDS, friendFlag, getFriendLog, getFriendTalk } from '../src/world/friendData.ts';
import { BENTO_ID, countRumors, getRumor, rumorFlag, RUMORS } from '../src/world/rumorData.ts';
import { PERIODS } from '../src/world/timeData.ts';
import { finishFlag, getPickups, getQuestLog, getQuestTalk, getWantedFish, startFlag, LINA_ID, QUESTS } from '../src/world/questData.ts';
import { AREA_COLS, AREA_PLACES, AREA_ROWS, AREA_ZONES, composeArea, locate, placeRect } from '../src/world/areaData.ts';
import { getDirectionalSpawn, isCounterAt, isOpenDoor, isPropAt, isSolidTile, isWalkable, TOWN_MAPS } from '../src/world/townMaps.ts';

const problems: string[] = [];

// Mapa dos arredores: as saídas de lugares vizinhos encostam, e todo lugar marcado existe
for (const [id, at] of Object.entries(AREA_ZONES)) {
  for (const ex of TOWN_MAPS[id].exits) {
    const to = AREA_ZONES[ex.targetNodeId];
    if (!to) continue;
    const meets = TOWN_MAPS[ex.targetNodeId].exits.some(
      (back) => back.targetNodeId === id && Math.abs(to.x + back.x - at.x - ex.x) + Math.abs(to.y + back.y - at.y - ex.y) === 1,
    );
    if (!meets) problems.push(`arredores: a saída de ${id} (${ex.x}, ${ex.y}) não encosta em ${ex.targetNodeId}`);
  }
}
const area = composeArea();
if (area.grid.length !== AREA_ROWS || area.grid.some((row) => row.length !== AREA_COLS)) problems.push('arredores: algum lugar passa da borda do mapa');
for (const p of AREA_PLACES) {
  const r = placeRect(p);
  if (p.inside) {
    const door = locate(p.inside, 0, 0);
    if (!door || door.x < r.x || door.x >= r.x + r.w || door.y < r.y || door.y >= r.y + r.h) problems.push(`arredores: a porta de ${p.name} está fora do lugar marcado`);
  }
}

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
const loreFlags = new Set([...[...LORE_TALKS, ...RELICS].map((l) => l.flag), ...QUESTS.map(finishFlag), ...STORY_EVENTS.map((e) => e.id), ...Object.values(TOWN_MAPS).flatMap((t) => [...(t.things ?? []).map((x) => x.flag ?? ''), ...t.exits.map((x) => (x.seal && 'flag' in x.seal ? x.seal.flag : ''))]), BOTTLE_FLAG]);
for (const flag of [...RECORDS.map((r) => r.flag), ...LORE_TALKS.flatMap((t) => t.needs ?? []), ...Object.values(TOWN_MAPS).flatMap((t) => t.exits.flatMap((x) => (x.seal && 'needs' in x.seal ? [x.seal.needs] : [])))]) {
  if (!loreFlags.has(flag)) problems.push(`história: nada marca ${flag}`);
}

for (const e of STORY_EVENTS) {
  if (!TOWN_MAPS[e.zoneId]) problems.push(`cena ${e.id}: mapa ${e.zoneId} não existe`);
  if (e.requiresDefeatedNpc && !everyone.has(e.requiresDefeatedNpc)) problems.push(`cena ${e.id}: ${e.requiresDefeatedNpc} não está em nenhum mapa`);
}
if (new Set(STORY_EVENTS.map((e) => e.id)).size !== STORY_EVENTS.length) problems.push('cenas com id repetido');
for (const n of ALL_NPCS) {
  const place = n.resident ? TOWN_MAPS[n.resident.zone]?.townsfolk : TOWN_MAPS[n.nodeId]?.npcs;
  if (!place?.some((p) => p.id === n.id)) problems.push(`duelista ${n.id} não está em ${n.nodeId}`);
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

// Pedido com peixe: só termina com os peixes no balde, eles não são vendidos e o Diário continua marcado depois da entrega
for (const q of QUESTS.filter((x) => x.tasks.some((t) => t.fish))) {
  const ids = q.tasks.flatMap((t) => t.fish ?? []);
  for (const id of ids) if (!caught.has(id)) problems.push(`pedido ${q.id}: peixe ${id} não existe`);
  const open: SaveData = { ...createDefaultSave(), storyFlags: ['disco-duelo', startFlag(q)] };
  if (getQuestTalk(q.giverId, open)?.kind === 'finish') problems.push(`pedido ${q.id}: termina sem os peixes`);
  const full: SaveData = { ...open, fish: Object.fromEntries(ids.map((id) => [id, { caught: 2, held: 2, best: 30 }])) };
  if (getQuestTalk(q.giverId, full)?.kind !== 'finish') problems.push(`pedido ${q.id}: não termina com os peixes`);
  if (getBucket(full, getWantedFish(full)).count !== ids.length) problems.push(`pedido ${q.id}: o peixe do pedido seria vendido`);
  const after: SaveData = { ...open, storyFlags: [...open.storyFlags, finishFlag(q)] };
  if (getQuestLog(after)[0]?.steps.some((s) => !s.done)) problems.push(`pedido ${q.id}: o Diário desmarca depois da entrega`);
}

// Brilhos: mudam de um dia para o outro e só dão cartas comuns
const catalog = JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog;
for (const { id, name } of SPARKLE_CARDS) {
  const card = catalog.cards[id];
  if (card?.name !== name) problems.push(`brilho: carta ${id} não se chama ${name}`);
  else if (getCardRarity(card) !== 'comum') problems.push(`brilho: ${name} não é comum`);
}
if (!SEA_CHEST.reward.includes(catalog.cards[SEA_CHEST.cardId]?.name)) problems.push('baú do mar: o texto não cita a carta certa');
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

// A jornada inteira, insígnia por insígnia: quem comenta o quê
const MASTERS = ['renan', 'helena', 'kaio', 'bruno', 'marina', 'dante', 'sofia', 'malik'].map((m) => `mestre-${m}`);
const saveAt = (stage: number): SaveData => ({
  ...createDefaultSave(),
  storyFlags: ['disco-duelo'],
  badges: MASTERS.slice(0, stage).map((id) => ALL_NPCS.find((n) => n.id === id)!.badgeId!),
  defeatedNpcs: ['novato-leo', ...MASTERS.slice(0, stage), ...(stage === CHAMPION_STAGE ? ['aurel-santuario', 'leo-semifinal', 'campeao-orion'] : [])],
});
const HOME = ['porto-inicial', 'loja-porto', 'casa-vizinha', 'cafe-porto', 'casa-praia'];
const residents = Object.entries(TOWN_MAPS).flatMap(([zone, t]) => [
  ...[...t.npcs, ...(t.townsfolk ?? [])].map((p) => ({ zone, minBadges: 0, maxBadges: Infinity, when: undefined, periods: undefined, quote: '', ...p })),
  ...(t.shopKeeper?.name === 'Lina' ? [{ id: LINA_ID, zone, minBadges: 0, maxBadges: Infinity, when: undefined, periods: undefined, quote: t.shopKeeper.quote }] : []),
]);
for (const r of REACTIONS) if (!residents.some((p) => p.id === r.personId)) problems.push(`fala: ${r.personId} não está em nenhum mapa`);
for (let stage = 1; stage <= CHAMPION_STAGE; stage++) {
  const [before, after] = [saveAt(stage - 1), saveAt(stage)];
  const here = residents.filter((p) => after.badges.length >= p.minBadges && after.badges.length <= p.maxBadges && (p.when?.(after) ?? true));
  const changed = here.filter((p) => getPersonQuote(p.id, after) !== null && getPersonQuote(p.id, after) !== getPersonQuote(p.id, before));
  const zone = ALL_NPCS.find((n) => n.id === (MASTERS[stage - 1] ?? 'campeao-orion'))!.nodeId;
  if (!changed.some((p) => HOME.includes(p.zone))) problems.push(`etapa ${stage}: ninguém na Vila Porto comenta`);
  if (!changed.some((p) => p.zone === zone)) problems.push(`etapa ${stage}: ninguém em ${zone} comenta`);
  if (process.argv.includes('--falas')) {
    console.log(`\n## Etapa ${stage}`);
    for (const p of here.filter((x) => HOME.includes(x.zone) || changed.includes(x))) console.log(`${changed.includes(p) ? '*' : ' '} ${p.id}: ${getPersonQuote(p.id, after) ?? p.quote}`);
  }
  // Ninguém fala de um Mestre como se ele já tivesse perdido antes da hora
  for (const r of REACTIONS.filter((x) => x.from < stage && (x.to ?? x.from) < CHAMPION_STAGE)) {
    const name = ALL_NPCS.find((n) => n.id === MASTERS[stage - 1])?.name;
    if (name && r.text.includes(name)) problems.push(`fala de ${r.personId} na etapa ${r.from} já cita ${name}`);
  }
}
// O Juca nunca está em dois lugares
for (let stage = 0; stage <= CHAMPION_STAGE; stage++) {
  for (const storyFlags of [[], ['pedido/mapa-do-juca/fim']]) {
    for (const { id: period } of PERIODS) {
      const s = { ...saveAt(stage), storyFlags, period };
      const seen = residents.filter((p) => ['folk-porto-2', 'juca-torre'].includes(p.id) && (!p.periods || p.periods.includes(period)) && (p.when?.(s) ?? true)).length;
      if (seen !== 1) problems.push(`etapa ${stage}, ${period}: o Juca está em ${seen} lugares`);
    }
  }
}

// Horários: ninguém em dois lugares ao mesmo tempo, e quem tem pedido, troca ou duelo sempre aparece em algum horário
const EVERYTHING = QUESTS.map(finishFlag);
for (let stage = 0; stage <= CHAMPION_STAGE; stage++) {
  for (const storyFlags of [[], EVERYTHING]) {
    const times = new Map<string, number>();
    for (const { id: period } of PERIODS) {
      const s: SaveData = { ...saveAt(stage), storyFlags, period };
      const ids = residents
        .filter((p) => s.badges.length >= p.minBadges && s.badges.length <= p.maxBadges && (!p.periods || p.periods.includes(period)) && (p.when?.(s) ?? true))
        .map((p) => p.id);
      for (const id of new Set(ids)) {
        times.set(id, (times.get(id) ?? 0) + 1);
        if (ids.filter((x) => x === id).length > 1) problems.push(`etapa ${stage}, ${period}: ${id} está em dois lugares`);
      }
    }
    const needed = [...QUESTS.map((q) => q.giverId), ...FRIENDS.map((f) => f.personId)].filter((id) => id !== 'folk-porto-2');
    for (const id of needed) if (!times.has(id)) problems.push(`etapa ${stage}: ${id} não aparece em horário nenhum`);
  }
}

// Itens com horário só aparecem nele
for (const q of QUESTS) {
  for (const t of q.tasks.filter((x) => x.find?.period)) {
    for (const { id: period } of PERIODS) {
      const s: SaveData = { ...saveAt(0), storyFlags: ['disco-duelo', startFlag(q)], period };
      const seen = new Set(t.find!.spots.map((x) => x.zone));
      const count = [...seen].reduce((n, zone) => n + getPickups(zone, s).length, 0);
      if (count !== (period === t.find!.period ? t.find!.spots.length : 0)) problems.push(`pedido ${q.id}: ${count} itens de ${period}`);
    }
  }
}

// Boatos: todos circulam em algum momento, sem repetir enquanto houver novidade
const heard = new Set<string>();
for (let stage = 0; stage <= CHAMPION_STAGE; stage++) {
  for (const extra of [[], ['historia/porta-da-gruta', 'vara-de-pesca']]) {
    const s = { ...saveAt(stage), storyFlags: [...extra] };
    const now = RUMORS.filter((r) => !r.when || r.when(s)).length;
    const told = Array.from({ length: now }, (_, i) => {
      const r = getRumor(s, i);
      s.storyFlags = [...s.storyFlags, rumorFlag(r)];
      return r.id;
    });
    told.forEach((id) => heard.add(id));
    if (new Set(told).size !== now) problems.push(`etapa ${stage}: boato repetido antes da hora`);
    if (countRumors(s) !== now) problems.push(`etapa ${stage}: contagem de boatos errada`);
    if (!getRumor(s, 99)) problems.push(`etapa ${stage}: o Bento ficou sem assunto`);
  }
}
for (const r of RUMORS) if (!heard.has(r.id)) problems.push(`boato ${r.id} nunca circula`);
if (!everyone.has(BENTO_ID)) problems.push('o Bento não está em nenhum mapa');

// Amizades: do zero ninguém é amigo; com tudo feito, cada conversa acontece uma vez
const thingFlags = Object.values(TOWN_MAPS).flatMap((t) => (t.things ?? []).flatMap((x) => (x.flag ? [x.flag] : [])));
const done: SaveData = {
  ...saveAt(CHAMPION_STAGE),
  storyFlags: ['disco-duelo', ...thingFlags, ...QUESTS.flatMap((q) => [finishFlag(q), ...q.tasks.map((t) => `${startFlag(q)}/${t.id}`)]), ...TRADES.map(tradeFlag), ...RUMORS.map(rumorFlag)],
  fish: { x: { caught: 5, held: 0, best: 1 } },
};
done.defeatedNpcs.push('folk-vizinha-1');
if (getFriendLog(saveAt(0)).length > 0) problems.push('amizade: alguém já é amigo no começo');
for (const f of FRIENDS) {
  if (!everyone.has(f.personId)) problems.push(`amizade: ${f.personId} não está em nenhum mapa`);
  if (getFriendTalk(f.personId, done) !== f) problems.push(`amizade: não dá para completar ${f.name}`);
  if (getFriendTalk(f.personId, { ...done, storyFlags: [...done.storyFlags, friendFlag(f)] })) problems.push(`amizade: ${f.name} repete a conversa`);
  if (f.gift.cardId && !catalog.cards[f.gift.cardId]) problems.push(`amizade: carta ${f.gift.cardId} não existe`);
}
for (const q of QUESTS) if (q.reward.cardId && !q.reward.text.includes(catalog.cards[q.reward.cardId]?.name)) problems.push(`pedido ${q.id}: o texto não cita a carta certa`);

if (problems.length > 0) {
  console.error(`Problemas nos mapas:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`=== Mapas: ${Object.keys(TOWN_MAPS).length}/${Object.keys(TOWN_MAPS).length} sem problemas ===`);
