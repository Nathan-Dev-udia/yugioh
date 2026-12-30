/**
 * Definição dos spritesheets pixel art dos principais monstros para `summonScene.ts`.
 * Puro (sem DOM) — seguro para importar em scripts Node (`--experimental-strip-types`).
 * Gerados a partir das sheets em `public/` por `scripts/extract-sprites.py`.
 */

export interface SpriteSheetDef {
  src: string;
  frameW: number;
  frameH: number;
  frames: number;
}

export type SpriteSheetId =
  | 'blueEyes'
  | 'blueEyesBeam'
  | 'blueEyesUltimate'
  | 'darkMagician'
  | 'magicCircle'
  | 'darkMagicianGirl'
  | 'dmgOrb'
  | 'summonedSkull'
  | 'summonedLightning'
  | 'curseOfDragon'
  | 'slifer'
  | 'obelisk'
  | 'ra'
  | 'exodia'
  | 'exodiaBeam'
  | 'blackChaos'
  | 'darkPaladin'
  | 'shiningDragon'
  | 'shiningNova'
  | 'redEyes'
  | 'redEyesFire'
  | 'busterBlader'
  | 'blackLuster'
  | 'gaia'
  | 'thousandDragon'
  | 'timeWizard'
  | 'timeMagic'
  | 'kuriboh'
  | 'magicianOfFaith'
  | 'spiritReaper'
  | 'marshmallon'
  | 'marshmallonBoom'
  | 'millenniumShield'
  | 'penguinSoldier'
  | 'mysticalElf'
  | 'mysticalElfFx'
  | 'celticGuardian'
  | 'laJinn'
  | 'laJinnWind'
  | 'mirrorForce'
  | 'swordsOfLight'
  | 'mysticalTyphoon'
  | 'monsterReborn'
  | 'ringOfDestruction'
  | 'ringFire';

export const SPRITE_SHEETS: Record<SpriteSheetId, SpriteSheetDef> = {
  blueEyes: {
    src: '/assets/sprites/blue-eyes.png',
    frameW: 140,
    frameH: 89,
    frames: 17,
  },
  blueEyesBeam: {
    src: '/assets/sprites/blue-eyes-beam.png',
    frameW: 25,
    frameH: 34,
    frames: 5,
  },
  blueEyesUltimate: {
    src: '/assets/sprites/blue-eyes-ultimate.png',
    frameW: 130,
    frameH: 116,
    frames: 11,
  },
  darkMagician: {
    src: '/assets/sprites/dark-magician.png',
    frameW: 108,
    frameH: 96,
    frames: 10,
  },
  magicCircle: {
    src: '/assets/sprites/magic-circle.png',
    frameW: 68,
    frameH: 68,
    frames: 4,
  },
  darkMagicianGirl: {
    src: '/assets/sprites/dark-magician-girl.png',
    frameW: 56,
    frameH: 62,
    frames: 9,
  },
  dmgOrb: {
    src: '/assets/sprites/dmg-orb.png',
    frameW: 36,
    frameH: 36,
    frames: 2,
  },
  summonedSkull: {
    src: '/assets/sprites/summoned-skull.png',
    frameW: 94,
    frameH: 122,
    frames: 3,
  },
  summonedLightning: {
    src: '/assets/sprites/summoned-lightning.png',
    frameW: 188,
    frameH: 311,
    frames: 7,
  },
  curseOfDragon: {
    src: '/assets/sprites/curse-of-dragon.png',
    frameW: 65,
    frameH: 43,
    frames: 3,
  },
  slifer: {
    src: '/assets/sprites/slifer.png',
    frameW: 135,
    frameH: 122,
    frames: 12,
  },
  obelisk: {
    src: '/assets/sprites/obelisk.png',
    frameW: 136,
    frameH: 85,
    frames: 16,
  },
  ra: {
    src: '/assets/sprites/ra.png',
    frameW: 146,
    frameH: 89,
    frames: 14,
  },
  exodia: {
    src: '/assets/sprites/exodia.png',
    frameW: 86,
    frameH: 106,
    frames: 14,
  },
  exodiaBeam: {
    src: '/assets/sprites/exodia-beam.png',
    frameW: 94,
    frameH: 60,
    frames: 5,
  },
  blackChaos: {
    src: '/assets/sprites/black-chaos.png',
    frameW: 83,
    frameH: 122,
    frames: 14,
  },
  darkPaladin: {
    src: '/assets/sprites/dark-paladin.png',
    frameW: 85,
    frameH: 141,
    frames: 10,
  },
  shiningDragon: {
    src: '/assets/sprites/shining-dragon.png',
    frameW: 125,
    frameH: 120,
    frames: 1,
  },
  shiningNova: {
    src: '/assets/sprites/shining-nova.png',
    frameW: 128,
    frameH: 127,
    frames: 10,
  },
  redEyes: {
    src: '/assets/sprites/red-eyes.png',
    frameW: 87,
    frameH: 108,
    frames: 3,
  },
  redEyesFire: {
    src: '/assets/sprites/red-eyes-fire.png',
    frameW: 92,
    frameH: 92,
    frames: 7,
  },
  busterBlader: {
    src: '/assets/sprites/buster-blader.png',
    frameW: 109,
    frameH: 68,
    frames: 5,
  },
  blackLuster: {
    src: '/assets/sprites/black-luster.png',
    frameW: 160,
    frameH: 78,
    frames: 9,
  },
  gaia: {
    src: '/assets/sprites/gaia.png',
    frameW: 107,
    frameH: 68,
    frames: 4,
  },
  thousandDragon: {
    src: '/assets/sprites/thousand-dragon.png',
    frameW: 296,
    frameH: 114,
    frames: 8,
  },
  timeWizard: {
    src: '/assets/sprites/time-wizard.png',
    frameW: 78,
    frameH: 107,
    frames: 3,
  },
  timeMagic: {
    src: '/assets/sprites/time-magic.png',
    frameW: 176,
    frameH: 85,
    frames: 6,
  },
  kuriboh: {
    src: '/assets/sprites/kuriboh.png',
    frameW: 53,
    frameH: 57,
    frames: 5,
  },
  magicianOfFaith: {
    src: '/assets/sprites/magician-of-faith.png',
    frameW: 34,
    frameH: 73,
    frames: 3,
  },
  spiritReaper: {
    src: '/assets/sprites/spirit-reaper.png',
    frameW: 126,
    frameH: 126,
    frames: 5,
  },
  marshmallon: {
    src: '/assets/sprites/marshmallon.png',
    frameW: 28,
    frameH: 37,
    frames: 2,
  },
  marshmallonBoom: {
    src: '/assets/sprites/marshmallon-boom.png',
    frameW: 46,
    frameH: 50,
    frames: 8,
  },
  millenniumShield: {
    src: '/assets/sprites/millennium-shield.png',
    frameW: 62,
    frameH: 78,
    frames: 2,
  },
  penguinSoldier: {
    src: '/assets/sprites/penguin-soldier.png',
    frameW: 57,
    frameH: 47,
    frames: 4,
  },
  mysticalElf: {
    src: '/assets/sprites/mystical-elf.png',
    frameW: 32,
    frameH: 70,
    frames: 5,
  },
  mysticalElfFx: {
    src: '/assets/sprites/mystical-elf-fx.png',
    frameW: 31,
    frameH: 54,
    frames: 5,
  },
  celticGuardian: {
    src: '/assets/sprites/celtic-guardian.png',
    frameW: 67,
    frameH: 50,
    frames: 6,
  },
  laJinn: {
    src: '/assets/sprites/la-jinn.png',
    frameW: 84,
    frameH: 73,
    frames: 6,
  },
  laJinnWind: {
    src: '/assets/sprites/la-jinn-wind.png',
    frameW: 75,
    frameH: 70,
    frames: 4,
  },
  mirrorForce: {
    src: '/assets/sprites/mirror-force.png',
    frameW: 154,
    frameH: 93,
    frames: 10,
  },
  swordsOfLight: {
    src: '/assets/sprites/swords-of-light.png',
    frameW: 82,
    frameH: 97,
    frames: 6,
  },
  mysticalTyphoon: {
    src: '/assets/sprites/mystical-typhoon.png',
    frameW: 54,
    frameH: 104,
    frames: 7,
  },
  monsterReborn: {
    src: '/assets/sprites/monster-reborn.png',
    frameW: 82,
    frameH: 99,
    frames: 12,
  },
  ringOfDestruction: {
    src: '/assets/sprites/ring-of-destruction.png',
    frameW: 32,
    frameH: 36,
    frames: 3,
  },
  ringFire: {
    src: '/assets/sprites/ring-fire.png',
    frameW: 58,
    frameH: 32,
    frames: 8,
  },
};

export type MonsterSpriteSceneKind =
  | 'blue-eyes'
  | 'blue-eyes-ultimate'
  | 'dark-magician'
  | 'dark-magician-girl'
  | 'summoned-skull'
  | 'curse-of-dragon'
  | 'slifer'
  | 'obelisk'
  | 'ra'
  | 'exodia'
  | 'black-chaos'
  | 'dark-paladin'
  | 'shining-dragon'
  | 'red-eyes'
  | 'buster-blader'
  | 'black-luster'
  | 'gaia'
  | 'thousand-dragon'
  | 'time-wizard'
  | 'kuriboh'
  | 'magician-of-faith'
  | 'spirit-reaper'
  | 'marshmallon'
  | 'millennium-shield'
  | 'penguin-soldier'
  | 'mystical-elf'
  | 'celtic-guardian'
  | 'la-jinn'
  | 'mirror-force'
  | 'swords-of-light'
  | 'mystical-typhoon'
  | 'monster-reborn'
  | 'ring-of-destruction';

export interface MonsterSpriteSceneConfig {
  kind: MonsterSpriteSceneKind;
  durationMs: number;
}

/** As 5 peças oficiais do Exodia em ordem de montagem na animação (pernas -> braços -> cabeça). */
export const EXODIA_PIECE_CARDS = [
  '/assets/sprites/cards/8124921.jpg',  // Perna Direita
  '/assets/sprites/cards/44519536.jpg', // Perna Esquerda
  '/assets/sprites/cards/70903634.jpg', // Braço Direito
  '/assets/sprites/cards/7902349.jpg',  // Braço Esquerdo
  '/assets/sprites/cards/33396948.jpg', // Exodia, o Proibido (Cabeça)
] as const;

/** Monstros principais que possuem animação dedicada com sprites pixel art. */
export const MONSTER_SPRITE_SCENES: Record<number, MonsterSpriteSceneConfig> = {
  89631140: { kind: 'blue-eyes', durationMs: 4550 },          // Dragão Branco de Olhos Azuis
  23995346: { kind: 'blue-eyes-ultimate', durationMs: 4850 }, // Dragão Definitivo de Olhos Azuis
  46986415: { kind: 'dark-magician', durationMs: 4500 },      // Mago Negro
  38033123: { kind: 'dark-magician-girl', durationMs: 4350 }, // Pequena Maga Negra
  70781055: { kind: 'summoned-skull', durationMs: 4300 },     // Caveira Invocada
  28279543: { kind: 'curse-of-dragon', durationMs: 3600 },    // Maldição do Dragão
  10000020: { kind: 'slifer', durationMs: 4850 },             // Slifer, o Dragão Celeste
  10000000: { kind: 'obelisk', durationMs: 4850 },            // Obelisco, o Atormentador
  10000010: { kind: 'ra', durationMs: 4900 },                 // O Dragão Alado de Rá
  33396948: { kind: 'exodia', durationMs: 6400 },             // Exodia, o Proibido
  30208479: { kind: 'black-chaos', durationMs: 4750 },        // Mago do Caos Negro
  98502113: { kind: 'dark-paladin', durationMs: 4800 },       // Paladino Negro
  53347303: { kind: 'shining-dragon', durationMs: 4700 },     // Dragão Brilhante de Olhos Azuis
  74677427: { kind: 'red-eyes', durationMs: 4600 },           // Dragão Negro de Olhos Vermelhos
  78193832: { kind: 'buster-blader', durationMs: 4450 },      // Blader Notável
  5405694: { kind: 'black-luster', durationMs: 4700 },        // Soldado do Lustro Negro
  6368038: { kind: 'gaia', durationMs: 4350 },                // Gaia, o Cavaleiro Impetuoso
  41462083: { kind: 'thousand-dragon', durationMs: 4700 },    // Dragão Milenar
  71625222: { kind: 'time-wizard', durationMs: 4450 },        // Mago do Tempo
  // Monstros clássicos do catálogo
  40640058: { kind: 'kuriboh', durationMs: 2900 },            // Kuriboh
  31560081: { kind: 'magician-of-faith', durationMs: 2850 },  // Maga da Fé
  23205979: { kind: 'spirit-reaper', durationMs: 3100 },      // Ceifeiro de Espíritos
  31305911: { kind: 'marshmallon', durationMs: 3000 },        // Marshmallon
  32012842: { kind: 'millennium-shield', durationMs: 3050 },  // Escudo do Milênio
  93920745: { kind: 'penguin-soldier', durationMs: 2900 },    // Soldado Pinguim
  15025844: { kind: 'mystical-elf', durationMs: 3000 },       // Elfa Mística
  91152256: { kind: 'celtic-guardian', durationMs: 3000 },    // Guardião Celta
  97590748: { kind: 'la-jinn', durationMs: 3150 },            // La Jinn, o Gênio Místico da Lâmpada
  // Magias e Armadilhas icônicas
  44095762: { kind: 'mirror-force', durationMs: 3150 },       // Força do Espelho
  72302403: { kind: 'swords-of-light', durationMs: 3100 },    // Espadas da Luz Reveladora
  5318639: { kind: 'mystical-typhoon', durationMs: 2950 },    // Tufão Espacial Místico
  83764719: { kind: 'monster-reborn', durationMs: 3250 },     // Reviver Monstro
  83555666: { kind: 'ring-of-destruction', durationMs: 3100 }, // Anel da Destruição
};

export function getMonsterSpriteScene(cardId: number): MonsterSpriteSceneConfig | null {
  return MONSTER_SPRITE_SCENES[cardId] ?? null;
}

export function allSpriteSources(): string[] {
  return [...Object.values(SPRITE_SHEETS).map((s) => s.src), ...EXODIA_PIECE_CARDS];
}
