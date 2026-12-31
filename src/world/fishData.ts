/**
 * Peixes: onde vivem, raridade, preço e dificuldade. Puro (sem DOM).
 * O minijogo está em `src/game/fishing.ts` e o desenho em `fishArt.ts`.
 */
import type { SaveData } from '../game/progress.ts';

export const ROD_FLAG = 'vara-de-pesca';
export const BOTTLE_FLAG = 'historia/garrafa';
export const CHEST_FLAG = 'pesca/bau';

/** O baú que vem no anzol, uma vez só. */
export const SEA_CHEST = {
  dp: 250,
  cardId: 6631034,
  text: 'A linha pesou, pesou… e subiu um baú pequeno, coberto de mariscos! Na tampa, riscadas a faca, duas letras: J e N.',
  reward: 'Dentro havia 250 DP e, seca num pano encerado, a carta Gelidossauro.',
};

export type FishRarity = 'comum' | 'incomum' | 'raro' | 'lendario';
export type Water = 'mar';

export interface FishDef {
  id: string;
  name: string;
  water: Water;
  rarity: FishRarity;
  /** Tamanho em centímetros */
  size: [number, number];
  text: string;
}

export const RARITY: Record<FishRarity, { label: string; weight: number; price: number; hookMs: number; hits: number; zone: number; sweepMs: number }> = {
  // zone = parte da barra que vale; sweepMs = tempo da marca de ponta a ponta
  comum: { label: 'Comum', weight: 64, price: 10, hookMs: 1000, hits: 2, zone: 0.32, sweepMs: 1150 },
  incomum: { label: 'Incomum', weight: 25, price: 25, hookMs: 850, hits: 3, zone: 0.26, sweepMs: 950 },
  raro: { label: 'Raro', weight: 9, price: 70, hookMs: 700, hits: 3, zone: 0.2, sweepMs: 800 },
  lendario: { label: 'Lendário', weight: 2, price: 250, hookMs: 650, hits: 4, zone: 0.17, sweepMs: 720 },
};

export const FISH: FishDef[] = [
  { id: 'sardinha', name: 'Sardinha', water: 'mar', rarity: 'comum', size: [12, 24], text: 'Anda sempre em grupo. Esta se distraiu.' },
  { id: 'corvina', name: 'Corvina', water: 'mar', rarity: 'comum', size: [25, 55], text: 'Ronca quando sai da água. O Seu Nilo jura que é reclamação.' },
  { id: 'baiacu', name: 'Baiacu', water: 'mar', rarity: 'comum', size: [10, 26], text: 'Incha quando se assusta. Você também se assustou, tudo bem.' },
  { id: 'tainha', name: 'Tainha', water: 'mar', rarity: 'comum', size: [30, 60], text: 'Pula tanto que quase voltou sozinha para o mar.' },
  { id: 'robalo', name: 'Robalo', water: 'mar', rarity: 'incomum', size: [40, 95], text: 'Uma listra escura de ponta a ponta. Briga bem, mas é educado.' },
  { id: 'garoupa', name: 'Garoupa', water: 'mar', rarity: 'incomum', size: [45, 110], text: 'Mora embaixo do píer e não gostou da visita.' },
  { id: 'peixe-espada', name: 'Peixe-espada', water: 'mar', rarity: 'raro', size: [90, 180], text: 'Comprido e prateado. O Mestre Renan ia querer ver.' },
  { id: 'vela-da-noite', name: 'Vela-da-noite', water: 'mar', rarity: 'lendario', size: [70, 130], text: 'A barbatana acende no escuro. Os antigos diziam que ela mostrava o caminho do porto.' },
];

/** Mapas em que já dá para pescar */
const WATERS: Record<string, Water> = { 'porto-inicial': 'mar', 'gruta-mare': 'mar' };

export const getWater = (zone: string): Water | null => WATERS[zone] ?? null;
export const hasRod = (save: SaveData): boolean => save.storyFlags.includes(ROD_FLAG);
export const getFish = (id: string): FishDef | undefined => FISH.find((f) => f.id === id);

/** `wanted`: peixes de um pedido aberto, que mordem mais, para a encomenda não virar espera. */
export function rollFish(water: Water, random: () => number = Math.random, wanted: string[] = []): { fish: FishDef; size: number } {
  const asked = FISH.filter((f) => f.water === water && wanted.includes(f.id));
  const here = asked.length > 0 && random() < 0.35 ? asked : FISH.filter((f) => f.water === water);
  // Sorteia a raridade e, dentro dela, o peixe
  const rarities = (Object.keys(RARITY) as FishRarity[]).filter((r) => here.some((f) => f.rarity === r));
  let left = random() * rarities.reduce((sum, r) => sum + RARITY[r].weight, 0);
  const rarity = rarities.find((r) => (left -= RARITY[r].weight) < 0) ?? rarities[0];
  const options = here.filter((f) => f.rarity === rarity);
  const fish = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
  const [min, max] = fish.size;
  return { fish, size: Math.round(min + (max - min) * random()) };
}

export const countCaught = (save: SaveData): number => Object.values(save.fish).reduce((sum, f) => sum + f.caught, 0);

/** A garrafa vem uma vez só; a chance cresce, para ninguém ficar sem. */
export function rollBottle(save: SaveData, random: () => number = Math.random): boolean {
  const caught = countCaught(save);
  return !save.storyFlags.includes(BOTTLE_FLAG) && caught >= 3 && random() < (caught - 2) * 0.1;
}

/** O baú só vem para quem já pescou bastante; a chance também cresce. */
export function rollChest(save: SaveData, random: () => number = Math.random): boolean {
  const caught = countCaught(save);
  return !save.storyFlags.includes(CHEST_FLAG) && caught >= 8 && random() < (caught - 7) * 0.06;
}

/** O que está no balde e quanto vale; `reserved` são os peixes guardados para um pedido. */
export function getBucket(save: SaveData, reserved: string[] = []): { count: number; dp: number } {
  let count = 0;
  let dp = 0;
  for (const f of FISH) {
    const held = Math.max(0, (save.fish[f.id]?.held ?? 0) - (reserved.includes(f.id) ? 1 : 0));
    count += held;
    dp += held * RARITY[f.rarity].price;
  }
  return { count, dp };
}
