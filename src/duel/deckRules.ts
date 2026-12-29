/**
 * Regras de montagem de deck: tamanho e quantas cópias de cada carta são aceitas.
 * A lista é a do jogo oficial de abril de 2005, a época destas cartas. As que lá eram
 * proibidas aqui ficam limitadas a 1 cópia, para nenhuma carta da coleção ser inútil.
 */

export const MIN_DECK_SIZE = 30;
export const MAX_DECK_SIZE = 40;
export const MAX_COPIES_PER_CARD = 3;

const LIMITED = new Set([
  // Proibidas na lista oficial
  12580477, // Raigeki
  53129443, // Buraco Negro
  83764719, // Reviver Monstro
  4031928, // Mudança de Opinião
  78010363, // Bruxa da Floresta Negra
  // Limitadas na lista oficial
  71413901, // Breaker, o Guerreiro Mágico
  7572887, // D.D. Lady Guerreira
  74131780, // Força Exilada
  77585513, // Jinzo
  26202165, // Sangan
  55144522, // Pote da Ganância
  79571449, // Caridade Graciosa
  72892473, // Destruição de Cards
  19613556, // Tempestade Pesada
  5318639, // Tufão Espacial Místico
  70828912, // Enterro Precoce
  72302403, // Espadas da Luz Reveladora
  83746708, // Poder de Mago
  56747793, // Juntos Resistiremos
  97077563, // Chamado dos Assombrados
  62279055, // Cilindro Mágico
  44095762, // Força do Espelho
  83555666, // Anel da Destruição
  53582587, // Tributo Torrencial
]);

const SEMI_LIMITED = new Set([
  2460565, // Capitão Saqueador
  71044499, // O Nobre de Crossout
  32807846, // Reforço do Exército
]);

/** Quantas cópias desta carta um deck aceita. */
export function maxCopies(cardId: number): number {
  return LIMITED.has(cardId) ? 1 : SEMI_LIMITED.has(cardId) ? 2 : MAX_COPIES_PER_CARD;
}

/** Cartas que passam do limite de cópias, sem repetir. */
export function getOverLimit(deck: number[]): number[] {
  return [...new Set(deck)].filter((id) => deck.filter((c) => c === id).length > maxCopies(id));
}

/** Tira só as cópias que passam do limite. */
export function trimCopies(deck: number[]): number[] {
  const used: Record<number, number> = {};
  return deck.filter((id) => (used[id] = (used[id] ?? 0) + 1) <= maxCopies(id));
}
