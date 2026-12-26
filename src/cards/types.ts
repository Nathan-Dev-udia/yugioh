/**
 * Contrato canônico de cartas do Projeto Yugi.
 *
 * Toda a interface (bancada de duelo, inspetor de carta, deckbuilder e pacotes)
 * lê exclusivamente este formato, independente de o motor de regras por trás
 * ser `ocgcore` + `WindBot` (Caminho A) ou TypeScript próprio (Caminho B).
 */

export type CardLang = 'pt' | 'en';

export type CardFrameType =
  | 'normal'
  | 'effect'
  | 'ritual'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'link'
  | 'normal_pendulum'
  | 'effect_pendulum'
  | 'ritual_pendulum'
  | 'fusion_pendulum'
  | 'synchro_pendulum'
  | 'xyz_pendulum'
  | 'spell'
  | 'trap'
  | 'token'
  | 'skill';

export type CardAttribute =
  | 'DARK'
  | 'LIGHT'
  | 'EARTH'
  | 'WATER'
  | 'FIRE'
  | 'WIND'
  | 'DIVINE';

export interface CardImages {
  /** Carta completa (normal) — URL remota de referência ou caminho local em cache */
  full?: string;
  /** Miniatura para mão e deckbuilder */
  small?: string;
  /** Apenas a ilustração (sem moldura/texto) */
  cropped?: string;
}

export interface CardSetEntry {
  setName: string;
  setCode: string;
  rarity: string;
}

/**
 * Mensagens específicas de prompt (`str1`..`str16`) vindas do `cards.cdb`.
 * Usadas no Caminho A quando o `ocgcore` referencia uma descrição de escolha
 * da própria carta. Índice 0 corresponde a `str1`.
 */
export type CardPromptStrings = string[];

export interface CardDef {
  /** Passcode oficial de 8 dígitos (chave única em API, cards.cdb, Lua e .ydk) */
  id: number;
  /** Nome exibido ao jogador (PT-BR quando disponível, fallback em EN) */
  name: string;
  /** Nome original em inglês (útil para busca, logs e debug) */
  originalName: string;
  /** Descrição/texto de efeito exibido ao jogador */
  desc: string;
  /** Idioma efetivamente resolvido para `name` e `desc` */
  lang: CardLang;
  /** Tipo completo retornado pela API (ex.: "Normal Monster", "Trap Card") */
  type: string;
  /** Moldura/categoria visual */
  frameType: CardFrameType;
  /** Tipo de monstro ou subtipo de magia/armadilha (ex.: "Spellcaster", "Normal") */
  race: string;
  /** Atributo elemental (presente em monstros) */
  attribute?: CardAttribute;
  atk?: number;
  def?: number;
  /** Nível (ou Rank para monstros Xyz) */
  level?: number;
  /** Escala Pêndulo */
  scale?: number;
  /** Valor Link */
  linkVal?: number;
  /** Marcadores Link (ex.: ["Top", "Bottom-Left"]) */
  linkMarkers?: string[];
  archetype?: string;
  sets?: CardSetEntry[];
  images: CardImages;
  /** Opcional (Caminho A): textos `str1`..`str16` do `cards.cdb` */
  promptStrings?: CardPromptStrings;
  /** Opcional (Caminho B): identificador do handler/receita executável em TS */
  effectId?: string;
}

export interface CardCatalog {
  version: string;
  generatedAt: string;
  source: 'mock' | 'ygoprodeck' | 'ygoprodeck+cdb';
  cards: Record<number, CardDef>;
}
