/**
 * Mapa dos arredores da Vila Porto: junta as grades da vila, da Rota 1, do Bosque e do
 * Mirante num mundo só e diz onde fica cada lugar. Como nasce das grades do jogo,
 * mexer em `townMaps.ts` já atualiza o mapa.
 * Puro (sem DOM); quem desenha é `areaMapCanvas.ts` e `minimapCanvas.ts`.
 */

import { hasDuelDisk, type SaveData } from '../game/progress.ts';
import { getNpcById } from '../duel/npcs.ts';
import { getTownNow, isExitSealed, TOWN_MAPS, type SceneProp, type TownMapDef } from './townMaps.ts';

export const AREA_COLS = 94;
export const AREA_ROWS = 100;

/** Canto de cada lugar no mapa grande. As saídas de um encostam nas do vizinho (conferido em `test:mapas`). */
export const AREA_ZONES: Record<string, { x: number; y: number }> = {
  'floresta-lamina': { x: 15, y: 7 },
  'rota-1': { x: 16, y: 38 },
  'porto-inicial': { x: 14, y: 72 },
  mirante: { x: 62, y: 81 },
};

export interface AreaRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AreaPlace {
  id: string;
  /** Mapa em que o lugar fica; `rect` está em tiles dele */
  zone: string;
  rect: AreaRect;
  name: string;
  text: string;
  /** Interior que se abre por aqui: quem está lá dentro também conta */
  inside?: string;
  /** Nome acima do lugar, quando embaixo encosta no do vizinho */
  nameOnTop?: boolean;
}

export const AREA_TITLES: { zone: string; name: string; x: number; y: number }[] = [
  { zone: 'porto-inicial', name: 'Vila Porto das Cartas', x: 16, y: 0 },
  { zone: 'rota-1', name: 'Rota 1 — Trilha da Brisa', x: 14, y: 0 },
  { zone: 'floresta-lamina', name: 'Bosque da Lâmina', x: 15, y: 0 },
  { zone: 'mirante', name: 'Mirante do Vigia', x: 12, y: 1 },
];

export const AREA_PLACES: AreaPlace[] = [
  { id: 'casa', zone: 'porto-inicial', rect: { x: 4, y: 1, w: 6, h: 6 }, name: 'Sua casa', text: 'Cama para descansar e computador com as notícias da Gazeta do Porto.', inside: 'casa-jogador' },
  { id: 'loja', zone: 'porto-inicial', rect: { x: 21, y: 3, w: 6, h: 4 }, name: 'Loja da Lina', text: 'Pacotes, capas e tapetes. O Nico costuma estar olhando as prateleiras.', inside: 'loja-porto' },
  { id: 'vizinha', zone: 'porto-inicial', rect: { x: 2, y: 9, w: 8, h: 6 }, name: 'Casa da Dona Cida', text: 'A vizinha que conhece todo mundo, e a neta Duda.', inside: 'casa-vizinha' },
  { id: 'praca', zone: 'porto-inicial', rect: { x: 11, y: 8, w: 9, h: 7 }, name: 'Praça', text: 'O centro da vila. Ao norte começa a Rota 1.' },
  { id: 'cafe', zone: 'porto-inicial', rect: { x: 23, y: 15, w: 6, h: 4 }, name: 'Café Maresia', text: 'Boatos, desafios de duelo e uma mesa para deixar o tempo passar.', inside: 'cafe-porto' },
  { id: 'praia', zone: 'porto-inicial', rect: { x: 30, y: 15, w: 6, h: 4 }, name: 'Casa da Teresa', text: 'A casa azul da rua da praia.', inside: 'casa-praia', nameOnTop: true },
  { id: 'pier', zone: 'porto-inicial', rect: { x: 14, y: 17, w: 4, h: 6 }, name: 'Píer', text: 'Bom lugar para pescar no mar. Da luneta dá para ver a Ilha do Grande Torneio.' },
  { id: 'quadra', zone: 'porto-inicial', rect: { x: 33, y: 3, w: 13, h: 7 }, name: 'Quadra da Vila', text: 'O ringue da vila, cuidado pelo Seu Otto. É aqui que acontecem as copas.' },
  { id: 'gruta', zone: 'porto-inicial', rect: { x: 43, y: 12, w: 3, h: 3 }, name: 'Gruta da Maré', text: 'Sai um vento gelado lá de dentro.', inside: 'gruta-mare' },
  { id: 'mirante', zone: 'mirante', rect: { x: 2, y: 2, w: 20, h: 9 }, name: 'Mirante do Vigia', text: 'O ponto mais alto da costa. Dá para ver o píer inteiro.' },
  { id: 'lago', zone: 'rota-1', rect: { x: 2, y: 9, w: 12, h: 9 }, name: 'Lago da cachoeira', text: 'Água doce, com outros peixes. O Tito jura que os melhores estão aqui.' },
  { id: 'acampamento', zone: 'rota-1', rect: { x: 4, y: 19, w: 12, h: 6 }, name: 'Acampamento', text: 'Fogueira, lenha e um viajante descansando antes do Bosque.' },
  { id: 'arena', zone: 'floresta-lamina', rect: { x: 9, y: 12, w: 12, h: 7 }, name: 'Arena da Lâmina', text: 'Arena nº 1. O Mestre Renan e os Guerreiros dele esperam no ringue.' },
  { id: 'dojo', zone: 'floresta-lamina', rect: { x: 4, y: 2, w: 8, h: 6 }, name: 'Dojô', text: 'Onde os alunos do Mestre Renan treinam.' },
  { id: 'forja', zone: 'floresta-lamina', rect: { x: 17, y: 7, w: 9, h: 4 }, name: 'Forja da Iara', text: 'Bigorna, rebolo e muito barulho.' },
];

/** Sorteio fixo por posição, de 0 a 1 */
function dice(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Ruído suave de 0 a 1, para as clareiras da mata não ficarem quadradas. */
function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(y - j)];
  const top = dice(i, j) + (dice(i + 1, j) - dice(i, j)) * u;
  const low = dice(i, j + 1) + (dice(i + 1, j + 1) - dice(i, j + 1)) * u;
  return top + (low - top) * v;
}

/** O que existe entre um lugar e outro: mata, clareiras, o rio que sai da Rota 1 e o mar. */
function wildTile(x: number, y: number): string {
  const vila = TOWN_MAPS['porto-inicial'].grid;
  const mirante = TOWN_MAPS.mirante.grid;
  // A costa continua para os dois lados
  const shore = x < AREA_ZONES['porto-inicial'].x ? vila[Math.min(vila.length - 1, y - AREA_ZONES['porto-inicial'].y)]?.[0]
    : y - AREA_ZONES.mirante.y >= 12 ? mirante[Math.min(mirante.length - 1, y - AREA_ZONES.mirante.y)]?.[23]
    : undefined;
  if (shore === '~' || shore === 'a' || shore === '#') return shore;
  if (y >= AREA_ZONES['porto-inicial'].y + vila.length) return '~';

  // A estrada segue para a Rota 2
  if (y < AREA_ZONES['floresta-lamina'].y && (x === 29 || x === 30)) return ':';
  const rota = AREA_ZONES['rota-1'].y;
  if (x > 40) {
    const bend = rota + 17 + Math.round(Math.sin((x - 44) / 6) * Math.min(3, (x - 44) / 5));
    const from = x < 46 ? rota + 17 : bend;
    if (y >= from && y <= from + 1) return '~';
    if (y >= from - 1 && y <= from + 2) return '.';
  }

  // O barranco da Rota 1 acaba dentro da mata, então ali não há clareira
  const besideCliff = y >= rota + 7 && y <= rota + 14 && x > 10 && x < 50;
  if (noise(x / 7, y / 6) > 0.6 && x > 3 && x < AREA_COLS - 3 && !besideCliff) {
    const roll = dice(x, y);
    return roll > 0.95 ? 'f' : roll < 0.03 ? 'r' : roll < 0.045 ? 'o' : '.';
  }
  return (x + y) % 2 ? 't' : dice(x, y) > 0.86 ? 'Y' : 'T';
}

/** O mundo inteiro da primeira fase como se fosse um mapa só. */
export function composeArea(): TownMapDef {
  const rows = Array.from({ length: AREA_ROWS }, (_, y) => Array.from({ length: AREA_COLS }, (_, x) => wildTile(x, y)));
  const props: SceneProp[] = [];
  for (const [id, at] of Object.entries(AREA_ZONES)) {
    const town = TOWN_MAPS[id];
    town.grid.forEach((row, y) => [...row].forEach((ch, x) => (rows[at.y + y][at.x + x] = ch)));
    props.push(...(town.scene?.props ?? []).map((p) => ({ ...p, x: p.x + at.x, y: p.y + at.y })));
  }
  return {
    nodeId: 'arredores',
    biome: 'grass',
    scene: { props, bands: { rio: AREA_ZONES['porto-inicial'].y, forest: AREA_ZONES['rota-1'].y } },
    grid: rows.map((r) => r.join('')),
    spawn: { x: 0, y: 0 },
    npcs: [],
    signs: [],
    exits: [],
  };
}

/** Posição no mapa grande. De dentro de uma casa, vale a porta dela; fora dos arredores, `null`. */
export function locate(zone: string, x: number, y: number): { x: number; y: number; zone: string } | null {
  const seen = new Set<string>();
  let [id, px, py] = [zone, x, y];
  while (!AREA_ZONES[id]) {
    if (seen.has(id)) return null;
    seen.add(id);
    const parent = Object.values(TOWN_MAPS).find((t) => !seen.has(t.nodeId) && t.exits.some((ex) => ex.targetNodeId === id && t.grid[ex.y][ex.x] !== 'E'));
    const door = parent?.exits.find((ex) => ex.targetNodeId === id);
    if (!parent || !door) return null;
    [id, px, py] = [parent.nodeId, door.x, door.y];
  }
  return { x: AREA_ZONES[id].x + px, y: AREA_ZONES[id].y + py, zone: id };
}

export function placeRect({ zone, rect }: AreaPlace): AreaRect {
  const at = AREA_ZONES[zone];
  return { ...rect, x: rect.x + at.x, y: rect.y + at.y };
}

/** Partes ainda cobertas por nuvens: o que o jogador não pode alcançar. */
export function getClouded(save: SaveData): AreaRect[] {
  const out: AreaRect[] = [];
  if (save.badges.length === 0) out.push({ x: 0, y: 0, w: AREA_COLS, h: 6 });
  if (isZoneClosed('mirante', save)) out.push({ x: 63, y: 82, w: 28, h: 13 });
  return out;
}

export function isZoneClosed(zone: string, save: SaveData): boolean {
  const ways = Object.values(TOWN_MAPS).flatMap((t) => t.exits.filter((ex) => ex.targetNodeId === zone));
  return ways.length > 0 && ways.every((ex) => isExitSealed(ex, save));
}

/** Nomes de quem está no lugar agora, dentro e na porta. */
export function getPeopleAt(place: AreaPlace, save: SaveData): string[] {
  const names = (id: string, near: (p: { x: number; y: number }) => boolean): string[] => {
    const town = getTownNow(id, save);
    return [
      ...(town.shopKeeper && near(town.shopKeeper) ? [town.shopKeeper.name] : []),
      ...town.npcs.filter(near).map((n) => getNpcById(n.id)?.name ?? n.id),
      ...(town.townsfolk ?? []).filter(near).map((t) => t.name),
    ];
  };
  const { x, y, w, h } = place.rect;
  const outside = names(place.zone, (p) => p.x >= x && p.x < x + w && p.y >= y && p.y < y + h);
  return [...new Set([...(place.inside ? names(place.inside, () => true) : []), ...outside])];
}

/** Onde está o objetivo atual; depois do Bosque, a estrada do norte. */
export function getObjectiveSpot(save: SaveData): { x: number; y: number; placeId: string | null } {
  const at = (id: string): { x: number; y: number; placeId: string } => {
    const r = placeRect(AREA_PLACES.find((p) => p.id === id)!);
    return { x: r.x + r.w / 2 - 0.5, y: r.y + r.h / 2 - 0.5, placeId: id };
  };
  if (!hasDuelDisk(save)) return at('loja');
  if (save.badges.length === 0 && !save.defeatedNpcs.includes('novato-leo')) return at('quadra');
  if (!save.badges.includes('lamina')) return at('arena');
  return { x: 29.5, y: AREA_ZONES['floresta-lamina'].y - 4, placeId: null };
}
