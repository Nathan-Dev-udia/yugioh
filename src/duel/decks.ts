/**
 * Decks temáticos de 30 cartas para a Fase 1 (catálogo 100% PT-BR).
 * Todos os IDs pertencem ao pool em `data/pool-fase1.json`.
 */

import type { CardDef } from '../cards/types.ts';
import { getOverLimit, MAX_DECK_SIZE, maxCopies, MIN_DECK_SIZE } from './deckRules.ts';
import type { DeckDef } from './types.ts';

export const DECK_MAGO: DeckDef = {
  id: 'mago',
  name: 'Deck do Mago',
  description: 'Focado em Magos, Yami, contadores mágicos, recuperação de Magias e controle.',
  cards: [
    // Tributo (4)
    46986415, // Mago Negro
    46986415, // Mago Negro
    38033123, // Pequena Maga Negra
    70781055, // Caveira Invocada
    // Nível 4 ou menos (12)
    71413901, // Breaker, o Guerreiro Mágico
    69140098, // Elfos Gêmeos
    69140098, // Elfos Gêmeos
    97590748, // La Jinn, o Gênio Místico da Lâmpada
    50930991, // Neo, o Espadachim Mágico
    10189126, // Feiticeiro Mascarado
    85639257, // Aqua Madoor
    31560081, // Maga da Fé
    31560081, // Maga da Fé
    78010363, // Bruxa da Floresta Negra
    26202165, // Sangan
    40640058, // Kuriboh
    // Magias (9)
    59197169, // Yami
    55144522, // Pote da Ganância
    79571449, // Caridade Graciosa
    53129443, // Buraco Negro
    83764719, // Reviver Monstro
    83746708, // Poder de Mago
    14087893, // Livro da Lua
    5318639,  // Tufão Espacial Místico
    72302403, // Espadas da Luz Reveladora
    // Armadilhas (5)
    4206964,  // Buraco Armadilha
    44095762, // Força do Espelho
    62279055, // Cilindro Mágico
    97077563, // Chamado dos Assombrados
    83968380, // Jarra da Ganância
  ],
};

export const DECK_DRAGAO: DeckDef = {
  id: 'dragao',
  name: 'Deck do Dragão',
  description: 'Agressivo, com Dragões de alto ATK, dano perfurante, Montanha e equipamentos.',
  cards: [
    // Tributo / Especial (5)
    89631140, // Dragão Branco de Olhos Azuis
    74677427, // Dragão Negro de Olhos Vermelhos
    17658803, // Dragão do Brilho nº 2
    70095155, // Dragão Cibernético
    18036057, // Cavaleiro Celeste Parshath
    // Nível 4 ou menos (11)
    43096270, // Dragão de Alexandrita
    43096270, // Dragão de Alexandrita
    11091375, // Dragão do Brilho
    31553716, // Dragão Lança
    31553716, // Dragão Lança
    79870141, // Besta Louca da Espada
    69247929, // Lobo de Guerra Geneticamente Alterado
    95956346, // Anjo Resplandecente
    60806437, // Tartaruga Disco Voador
    54652250, // Inseto Devorador de Homens
    26202165, // Sangan
    // Magias (9)
    50913601, // Montanha
    55144522, // Pote da Ganância
    12580477, // Raigeki
    97169186, // Esmagando o Chão
    40619825, // Machado do Desespero
    56747793, // Juntos Resistiremos
    97687912, // Queda do Meteoro Angelical
    70046172, // Impulso Precipitado
    70828912, // Enterro Precoce
    // Armadilhas (5)
    29401950, // Buraco Armadilha Sem Fundo
    44095762, // Força do Espelho
    56120475, // Armadura Sakuretsu
    14315573, // Negativação de Ataque
    17814387, // Reforços
  ],
};

export const DECK_GUERREIRO: DeckDef = {
  id: 'guerreiro',
  name: 'Deck dos Guerreiros',
  description: 'Pressão rápida com Sogen, Reforço do Exército, Goblins, D.D. Lady e Jinzo.',
  cards: [
    // Tributo / Especial (4)
    78193832, // Blader Notável
    77585513, // Jinzo
    51945556, // Zaborg o Trovão Monarca
    70095155, // Dragão Cibernético
    // Nível 4 ou menos (12)
    78658564, // Força de Ataque dos Goblins
    78658564, // Força de Ataque dos Goblins
    11321183, // Lâmina Sombria
    91152256, // Guardião Celta
    7572887,  // D.D. Lady Guerreira
    74131780, // Força Exilada
    2460565,  // Capitão Saqueador
    76922029, // Dom Zaloog
    76909279, // Touro Guerreiro Enfurecido
    97017120, // Rato Gigante
    97017120, // Rato Gigante
    48305365, // Predador com Machado
    // Magias (9)
    86318356, // Sogen
    10012614, // Estandarte da Coragem
    32807846, // Reforço do Exército
    55144522, // Pote da Ganância
    19613556, // Tempestade Pesada
    66788016, // Fissura
    55713623, // Encolher
    98045062, // Controlador de Inimigos
    65169794, // Pendente Negro
    // Armadilhas (5)
    29401950, // Buraco Armadilha Sem Fundo
    94192409, // Aparelho de Evacuação Obrigatória
    60082869, // Tornado de Pó
    12607053, // Waboku
    97077563, // Chamado dos Assombrados
  ],
};

export const DECK_CONTROLE: DeckDef = {
  id: 'controle',
  name: 'Deck de Controle',
  description: 'Armadilhas pesadas, recrutadores, Flip, Marshmallon, Ceifeiro e dano de efeito.',
  cards: [
    // Tributo (3)
    77585513, // Jinzo
    4929256,  // Mebius, o Monarca Frio como o Gelo
    67284908, // Paredes do Labirinto
    // Nível 4 ou menos (13)
    31305911, // Marshmallon
    23205979, // Ceifeiro de Espíritos
    13945283, // Barreira Ilusória
    93920745, // Soldado Pinguim
    93920745, // Soldado Pinguim
    54652250, // Inseto Devorador de Homens
    4335645,  // Newdoria
    83011278, // Tomate Místico
    57839750, // Mãe Ursa Parda
    11384280, // Soldado Canhão
    32809211, // Jinzo Nº 7
    26202165, // Sangan
    78010363, // Bruxa da Floresta Negra
    // Magias (8)
    18161786, // Zona de Plasma Mística
    4031928,  // Mudança de Opinião
    71044499, // O Nobre de Crossout
    72892473, // Destruição de Cards
    79759861, // Tributo aos Condenados
    72302403, // Espadas da Luz Reveladora
    19523799, // Ookazi
    46918794, // Fogo Medonho
    // Armadilhas (6)
    53582587, // Tributo Torrencial
    83555666, // Anel da Destruição
    24068492, // Apenas Sobremesas
    94192409, // Aparelho de Evacuação Obrigatória
    44209392, // Muralhas do Castelo
    62279055, // Cilindro Mágico
  ],
};

export const ALL_DECKS: DeckDef[] = [DECK_MAGO, DECK_DRAGAO, DECK_GUERREIRO, DECK_CONTROLE];

/** Heróis do Elemento (Yu-Gi-Oh! GX): o deck pronto que usa Fusão. */
export const DECK_HEROIS: DeckDef = {
  id: 'herois',
  name: 'Heróis do Elemento',
  description: 'Junte os Heróis com a Polimerização para invocar as formas de Fusão.',
  cards: [
    21844576, 21844576, 21844576, // Aviário
    58932615, 58932615, 58932615, // Burstinatrix
    84327329, 84327329, 84327329, // Clayman
    20721928, 20721928, 20721928, // Sparkman
    24094653, 24094653, 24094653, // Polimerização
    213326, 213326, 213326, // E - Chamada de Emergência
    63035430, 63035430, // Arranha-Céu
    26202165, // Sangan
    55144522, // Pote da Ganância
    79571449, // Caridade Graciosa
    53129443, // Buraco Negro
    12580477, // Raigeki
    83764719, // Reviver Monstro
    5318639, // Tufão Espacial Místico
    56120475, 56120475, // Armadura Sakuretsu
    44095762, // Força do Espelho
    14087893, // Livro da Lua
  ],
  extra: [35809262, 35809262, 61204971, 61204971],
};

/** Decks prontos do duelo livre e do online e modelos do editor; o deck inicial da história sai de `ALL_DECKS`. */
export const FREE_DECKS: DeckDef[] = [...ALL_DECKS, DECK_HEROIS];

export function getDeckById(id: string): DeckDef {
  return FREE_DECKS.find((d) => d.id === id) ?? DECK_MAGO;
}

export function validateDeckAgainstCatalog(
  deck: DeckDef,
  catalog: Record<number, CardDef>,
): string[] {
  const errors: string[] = [];
  if (deck.cards.length < MIN_DECK_SIZE || deck.cards.length > MAX_DECK_SIZE) {
    errors.push(`Deck "${deck.name}" tem ${deck.cards.length} cartas (esperado ${MIN_DECK_SIZE}..${MAX_DECK_SIZE}).`);
  }
  for (const id of getOverLimit(deck.cards)) {
    errors.push(`Deck "${deck.name}" passa do limite de ${maxCopies(id)} de ${catalog[id]?.name ?? id}.`);
  }
  for (const id of [...deck.cards, ...(deck.extra ?? [])]) {
    if (!catalog[id]) {
      errors.push(`Deck "${deck.name}" referencia carta ausente no catálogo: ${id}.`);
    }
  }
  return errors;
}
