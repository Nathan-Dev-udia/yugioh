/**
 * Definição dos Pacotes de Reforço temáticos, que cobrem todo o catálogo PT-BR
 * e classificação determinística de raridade.
 *
 * Puro (sem dependência de DOM) — compatível com `node --experimental-strip-types`.
 */

import type { CardDef } from './types.ts';

export type CardRarity = 'comum' | 'rara' | 'super' | 'ultra';

export interface BoosterPackDef {
  id: string;
  name: string;
  subtitle: string;
  accentColor: string;
  priceDp: number;
  cardsPerPack: number;
  cardIds: number[];
}

export interface DrawnPackCard {
  cardId: number;
  rarity: CardRarity;
}

export const RARITY_LABEL_PT: Record<CardRarity, string> = {
  comum: 'Comum',
  rara: 'Rara',
  super: 'Super Rara',
  ultra: 'Ultra Rara',
};

const ULTRA_IDS = new Set<number>([
  89631140, // Dragão Branco de Olhos Azuis
  46986415, // Mago Negro
  74677427, // Dragão Negro de Olhos Vermelhos
  77585513, // Jinzo
  70095155, // Dragão Cibernético
  12580477, // Raigeki
  55144522, // Pote da Ganância
  83764719, // Reviver Monstro
  4031928,  // Mudança de Opinião
  44095762, // Força do Espelho
  53582587, // Tributo Torrencial
  83555666, // Anel da Destruição
  35809262, // Homem-Alado das Chamas
  1546123, // Dragão Final Cibernético
]);

const SUPER_IDS = new Set<number>([
  70781055, // Caveira Invocada
  38033123, // Pequena Maga Negra
  78193832, // Blader Notável
  51945556, // Zaborg
  4929256,  // Mebius
  18036057, // Parshath
  71413901, // Breaker
  7572887,  // D.D. Lady Guerreira
  74131780, // Força Exilada
  31305911, // Marshmallon
  23205979, // Ceifeiro de Espíritos
  53129443, // Buraco Negro
  19613556, // Tempestade Pesada
  79571449, // Caridade Graciosa
  72302403, // Espadas da Luz Reveladora
  70828912, // Enterro Precoce
  56747793, // Juntos Resistiremos
  83746708, // Poder de Mago
  40619825, // Machado do Desespero
  14087893, // Livro da Lua
  98045062, // Controlador de Inimigos
  62279055, // Cilindro Mágico
  29401950, // Buraco Armadilha Sem Fundo
  97077563, // Chamado dos Assombrados
  61204971, // Gigante do Trovão
  11901678, // Dragão Caveira Negro
  66889139, // Gaia, o Matador de Dragões
]);

export function getCardRarity(card: CardDef): CardRarity {
  if (ULTRA_IDS.has(card.id)) return 'ultra';
  if (SUPER_IDS.has(card.id)) return 'super';
  if (card.effectId && card.effectId !== 'vanilla') {
    if (
      card.frameType === 'effect' ||
      card.race === 'Field' ||
      card.race === 'Quick-Play' ||
      card.race === 'Equip' ||
      card.frameType === 'trap'
    ) {
      return 'rara';
    }
  }
  if ((card.level ?? 0) >= 6 || (card.atk ?? 0) >= 1900) {
    return 'rara';
  }
  return 'comum';
}

export const PACKS: BoosterPackDef[] = [
  {
    id: 'mago-trevas',
    name: 'Lendas do Mago & Trevas',
    subtitle: 'Magos, Demônios, Yami, Zona de Plasma e magias arcanas.',
    accentColor: '#9b6bff',
    priceDp: 200,
    cardsPerPack: 5,
    cardIds: [
      46986415, 38033123, 70781055, 69140098, 97590748, 50930991, 15025844, 85639257,
      41392891, 14531242, 24611934, 49881766, 79182538, 31560081, 71413901, 10189126,
      78010363, 26202165, 40640058, 4335645, 83011278, 13945283, 23205979, 59197169,
      18161786, 55144522, 53129443, 83764719, 83746708, 65169794, 99597615, 79571449,
      44095762, 62279055,
    ],
  },
  {
    id: 'furia-dragoes',
    name: 'Fúria dos Dragões',
    subtitle: 'Dragões, Dinossauros, Montanha, dano perfurante e equipamentos.',
    accentColor: '#ff6f4a',
    priceDp: 200,
    cardsPerPack: 5,
    cardIds: [
      89631140, 74677427, 28279543, 43096270, 11091375, 17658803, 87796900, 38289717,
      6631034, 37265642, 1784619, 13179332, 5464695, 31553716, 79870141, 76909279,
      18036057, 70095155, 60806437, 50913601, 19384334, 23424603, 12580477, 40619825,
      64047146, 56747793, 97687912, 70046172, 79759861, 19523799, 46918794, 76103675,
      56120475, 17814387,
    ],
  },
  {
    id: 'vanguarda-guerreiros',
    name: 'Vanguarda dos Guerreiros',
    subtitle: 'Guerreiros, Bestas, Sogen, Poder de Gaia, Floresta e Magias Rápidas.',
    accentColor: '#48c774',
    priceDp: 200,
    cardsPerPack: 5,
    cardIds: [
      5053103, 91152256, 32012842, 48305365, 11321183, 76184692, 14898066, 69247929,
      90357090, 549481, 23635815, 35052053, 76812113, 78658564, 74131780, 2460565,
      76922029, 78193832, 7572887, 97017120, 86318356, 87430998, 56594520, 10012614,
      32807846, 97169186, 66788016, 19613556, 55713623, 98045062, 14087893, 5318639,
      29401950, 12607053,
    ],
  },
  {
    id: 'reliquias-controle',
    name: 'Relíquias do Controle',
    subtitle: 'Monarcas, Jinzo, Máquinas, Água/Luz, Flip e Armadilhas pesadas.',
    accentColor: '#4aa3ff',
    priceDp: 200,
    cardsPerPack: 5,
    cardIds: [
      7359741, 49003308, 13039848, 67284908, 23771716, 54652250, 77585513, 31305911,
      32809211, 11384280, 51945556, 4929256, 93920745, 95956346, 57839750, 22702055,
      81777047, 82999629, 72302403, 70828912, 71044499, 72892473, 4031928, 84257639,
      4206964, 97077563, 53582587, 83555666, 94192409, 60082869, 14315573, 83968380,
      44209392, 24068492,
    ],
  },
  {
    id: 'alma-herois',
    name: 'Alma dos Heróis',
    subtitle: 'Heróis do Elemento, Polimerização, Arranha-Céu e monstros de Fusão.',
    accentColor: '#ffc94a',
    priceDp: 200,
    cardsPerPack: 5,
    cardIds: [
      24094653, 21844576, 58932615, 84327329, 20721928, 35809262, 61204971, 213326, 63035430,
      11901678, 66889139, 6368038, 45231177, 34460851, 44287299, 1546123, 70095155,
    ],
  },
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Abre um pacote de reforço sorteando `cardsPerPack` cartas.
 * O último slot sempre garante pelo menos uma carta Rara, Super Rara ou Ultra Rara.
 */
export function openBoosterPack(
  pack: BoosterPackDef,
  catalog: Record<number, CardDef>,
): DrawnPackCard[] {
  const byRarity: Record<CardRarity, number[]> = {
    comum: [],
    rara: [],
    super: [],
    ultra: [],
  };

  for (const id of pack.cardIds) {
    const card = catalog[id];
    if (!card) continue;
    byRarity[getCardRarity(card)].push(id);
  }

  const pickByPool = (target: CardRarity): DrawnPackCard => {
    const pool = byRarity[target];
    if (pool.length > 0) {
      return { cardId: pickRandom(pool), rarity: target };
    }
    const fallbackId = pickRandom(pack.cardIds);
    return { cardId: fallbackId, rarity: getCardRarity(catalog[fallbackId]) };
  };

  const result: DrawnPackCard[] = [];
  for (let i = 0; i < pack.cardsPerPack - 1; i++) {
    const roll = Math.random();
    if (roll < 0.62) result.push(pickByPool('comum'));
    else if (roll < 0.90) result.push(pickByPool('rara'));
    else if (roll < 0.98) result.push(pickByPool('super'));
    else result.push(pickByPool('ultra'));
  }

  // Último slot garantido Rara+
  const lastRoll = Math.random();
  if (lastRoll < 0.50) result.push(pickByPool('rara'));
  else if (lastRoll < 0.82) result.push(pickByPool('super'));
  else result.push(pickByPool('ultra'));

  return result;
}
