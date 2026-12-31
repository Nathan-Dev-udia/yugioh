/** Receitas de Fusão: de que monstros cada carta do Deck Adicional é feita. */

export interface FusionDef {
  materials: number[];
  /** Só entra em campo por Fusão: não pode ser revivida */
  fusionOnly?: boolean;
}

export const MAX_EXTRA_DECK = 15;

const AVIARIO = 21844576;
const BURSTINATRIX = 58932615;
const CLAYMAN = 84327329;
const SPARKMAN = 20721928;
const DRAGAO_CIBERNETICO = 70095155;

export const FUSIONS: Record<number, FusionDef> = {
  35809262: { materials: [AVIARIO, BURSTINATRIX], fusionOnly: true }, // Homem-Alado das Chamas
  61204971: { materials: [SPARKMAN, CLAYMAN], fusionOnly: true }, // Gigante do Trovão
  11901678: { materials: [70781055, 74677427] }, // Dragão Caveira Negro
  66889139: { materials: [6368038, 28279543] }, // Gaia, o Matador de Dragões
  45231177: { materials: [34460851, 44287299] }, // Espadachim das Chamas
  1546123: { materials: [DRAGAO_CIBERNETICO, DRAGAO_CIBERNETICO, DRAGAO_CIBERNETICO] }, // Dragão Final Cibernético
};

export const isFusionCard = (cardId: number): boolean => cardId in FUSIONS;

/** Se estas cartas, e só elas, formam a receita. */
export function matchesRecipe(fusionId: number, cardIds: number[]): boolean {
  const recipe = FUSIONS[fusionId]?.materials;
  return !!recipe && recipe.length === cardIds.length && [...recipe].sort().join() === [...cardIds].sort().join();
}
