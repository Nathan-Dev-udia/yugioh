/**
 * Tradutores PT-BR para os identificadores canônicos vindos da YGOPRODeck API
 * e para os estados/fases do motor de duelo.
 */

const ATTRIBUTE_PT: Record<string, string> = {
  DARK: 'TREVAS',
  LIGHT: 'LUZ',
  EARTH: 'TERRA',
  WATER: 'ÁGUA',
  FIRE: 'FOGO',
  WIND: 'VENTO',
  DIVINE: 'DIVINO',
};

const FRAME_TYPE_PT: Record<string, string> = {
  normal: 'Normal',
  effect: 'Efeito',
  ritual: 'Ritual',
  fusion: 'Fusão',
  synchro: 'Sincro',
  xyz: 'Xyz',
  link: 'Link',
  normal_pendulum: 'Pêndulo Normal',
  effect_pendulum: 'Pêndulo de Efeito',
  ritual_pendulum: 'Pêndulo Ritual',
  fusion_pendulum: 'Pêndulo Fusão',
  synchro_pendulum: 'Pêndulo Sincro',
  xyz_pendulum: 'Pêndulo Xyz',
  spell: 'Magia',
  trap: 'Armadilha',
  token: 'Ficha',
  skill: 'Habilidade',
};

const RACE_PT: Record<string, string> = {
  // Tipos de monstro
  Aqua: 'Aqua',
  Beast: 'Besta',
  'Beast-Warrior': 'Besta-Guerreira',
  'Creator-God': 'Deus Criador',
  Cyberse: 'Ciberso',
  Dinosaur: 'Dinossauro',
  'Divine-Beast': 'Besta Divina',
  Dragon: 'Dragão',
  Fairy: 'Fada',
  Fiend: 'Demônio',
  Fish: 'Peixe',
  Illusion: 'Ilusão',
  Insect: 'Inseto',
  Machine: 'Máquina',
  Plant: 'Planta',
  Psychic: 'Psíquico',
  Pyro: 'Piro',
  Reptile: 'Réptil',
  Rock: 'Rocha',
  'Sea Serpent': 'Serpente Marinha',
  Spellcaster: 'Mago',
  Thunder: 'Trovão',
  Warrior: 'Guerreiro',
  'Winged Beast': 'Besta Alada',
  Wyrm: 'Wyrm',
  Zombie: 'Zumbi',
  // Subtipos de Magia/Armadilha
  Normal: 'Normal',
  Continuous: 'Contínua',
  'Quick-Play': 'Rápida',
  Equip: 'Equipamento',
  Field: 'Campo',
  Ritual: 'Ritual',
  Counter: 'Resposta',
};

const CARD_TYPE_PT: Record<string, string> = {
  'Normal Monster': 'Monstro Normal',
  'Effect Monster': 'Monstro de Efeito',
  'Flip Effect Monster': 'Monstro de Efeito (Virar)',
  'Tuner Monster': 'Monstro Regulador',
  'Ritual Monster': 'Monstro de Ritual',
  'Fusion Monster': 'Monstro de Fusão',
  'Synchro Monster': 'Monstro Sincro',
  'XYZ Monster': 'Monstro Xyz',
  'Link Monster': 'Monstro Link',
  'Spell Card': 'Carta de Magia',
  'Trap Card': 'Carta de Armadilha',
  Token: 'Ficha',
};

const PHASE_PT: Record<string, string> = {
  DRAW: 'Compra',
  STANDBY: 'Espera',
  MAIN1: 'Principal 1',
  BATTLE: 'Batalha',
  MAIN2: 'Principal 2',
  END: 'Final',
};

const POSITION_PT: Record<string, string> = {
  ATK: 'Ataque',
  DEF: 'Defesa',
  SET: 'Defesa (Baixada)',
};

export function translateAttribute(attr: string | undefined): string {
  if (!attr) return '—';
  return ATTRIBUTE_PT[attr] ?? attr;
}

export function translateFrameType(frameType: string): string {
  return FRAME_TYPE_PT[frameType] ?? frameType;
}

export function translateRace(race: string): string {
  return RACE_PT[race] ?? race;
}

export function translateCardType(type: string, frameType?: string, race?: string): string {
  if (CARD_TYPE_PT[type]) {
    if ((type === 'Spell Card' || type === 'Trap Card') && race) {
      return `${CARD_TYPE_PT[type]} • ${translateRace(race)}`;
    }
    return CARD_TYPE_PT[type];
  }
  if (frameType) {
    return translateFrameType(frameType);
  }
  return type;
}

export function translatePhase(phase: string): string {
  return PHASE_PT[phase] ?? phase;
}

export function translatePosition(pos: string): string {
  return POSITION_PT[pos] ?? pos;
}
