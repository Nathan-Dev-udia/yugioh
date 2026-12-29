/**
 * Folhas de cenário do LPC Revised usadas pelos mapas. Puro (sem DOM):
 * compartilhado entre o jogo e `scripts/sync-lpc.ts`.
 */
export const SCENE_SHEETS = {
  terreno: 'Terrain/terrain_summer.png',
  arvores: 'Terrain/trees_summer.png',
  plantas: 'Terrain/plants_summer.png',
  flores: 'Terrain/flowers.png',
  florzinhas: 'Terrain/wildflowers_summer.png',
  pedras: 'Terrain/Rocks, Grasslands.png',
  cerca: 'Structure/Fences/Plain Fence A.png',
  placa: 'Structure/Signs/Sign Backgrounds A.png',
  'casa-pedra': 'Structure/Structures/Brick House A.png',
  'casa-tijolo': 'Structure/Structures/Brick House B.png',
  loja: 'Structure/Structures/Paneled House A.png',
  'porta-baixa': 'Structure/Doors/32x48px Doors/12 Panel Door A.png',
  'porta-alta': 'Structure/Doors/32x64px Doors/15 Panel Door A.png',
  pier: 'Structure/Bridges/Wood Bridge A - No Rails.png',
  bau: 'Objects/Furniture/Chest.png',
  poste: 'Objects/Furniture/Lighting, Outdoors.png',
  barril: 'Objects/Furniture/Barrel.png',
  caixote: 'Objects/Furniture/Crate.png',
  barranco: 'Terrain/cliff_summer.png',
  cachoeira: 'Terrain/Waterfall.png',
  cogumelos: 'Terrain/mushrooms.png',
  fogueira: 'Objects/Small Items/Fire, Camp.png',
  lenha: 'Objects/Small Items/Lumber.png',
  lobo: 'Objects/Furniture/Wolf Stone.png',
  bigorna: 'Objects/Furniture/Smithing/Anvils.png',
  rebolo: 'Objects/Furniture/Smithing/Grindstone.png',
  bancada: 'Objects/Furniture/Smithing/Workbench, Smith.png',
  // Interiores
  piso: 'Structure/Floor/Wood Floor A.png',
  papel: 'Structure/Walls/Striped Wallpaper A.png',
  lambri: 'Structure/Walls/Half-Wall Paneling A.png',
  janela: 'Structure/Windows/Ornamental Windows A.png',
  armario: 'Objects/Furniture/Cabinet.png',
  balcao: 'Objects/Furniture/Countertop.png',
  mesa: 'Objects/Furniture/Table, Card.png',
  cadeira: 'Objects/Furniture/Seating/Chair, Dining A.png',
  vaso: 'Objects/Furniture/Planter.png',
  tapete: 'Objects/Furniture/Rugs/Diamond Rug, tiling.png',
  'tapete-ramos': 'Objects/Furniture/Rugs/Swirling Vine Rug.png',
  arandela: 'Objects/Wall Items/Lighting, Wall.png',
  caixas: 'Objects/Small Items/Boxes.png',
} as const;

export type SceneSheet = keyof typeof SCENE_SHEETS;
