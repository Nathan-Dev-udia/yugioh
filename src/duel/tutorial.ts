/**
 * 3 Tutoriais Práticos ("Como Jogar") — módulo puro em TypeScript (sem DOM).
 * Compatível com `node --experimental-strip-types`.
 */

import type { DuelState } from './types.ts';

export type TutorialKind = 'board' | 'cards' | 'combat';

export interface TutorialModuleDef {
  id: TutorialKind;
  order: number;
  icon: string;
  title: string;
  subtitle: string;
  summary: string;
  instructorName: string;
  playerDeck: number[];
  oppDeck: number[];
  nextId: TutorialKind | null;
}

export interface TutorialEvalContext {
  selectionKind: string | null;
  selectedCardId: number | null;
  hasPendingPlacement?: boolean;
  welcomeDismissed: boolean;
  openedGy: boolean;
  tributeSummoned: boolean;
  attackCompleted: boolean;
}

export interface TutorialStepInfo {
  id: string;
  stepNumber: number;
  totalSteps: number;
  title: string;
  body: string;
  tip: string;
  highlightSelector: string | null;
  isWelcome?: boolean;
  isDone?: boolean;
  nextTutorialId?: TutorialKind | null;
}

const CARD_ELFOS_GEMEOS = 69140098;   // Nv 4 • 1900/900 (Normal)
const CARD_AQUA_MADOOR = 85639257;    // Nv 4 • 1200/2000 (Normal - Defesa)
const CARD_LA_JINN = 97590748;        // Nv 4 • 1800/1000
const CARD_NEO = 50930991;            // Nv 4 • 1700/1000
const CARD_CAVEIRA = 70781055;        // Nv 6 • 2500/1200 (1 Tributo!)
const CARD_BREAKER = 71413901;        // Nv 4 • Efeito
const CARD_YAMI = 59197169;           // Magia de Campo
const CARD_POTE = 55144522;           // Magia Normal (compra 2)
const CARD_PODER_MAGO = 83746708;     // Magia de Equipamento
const CARD_REVIVER = 83764719;        // Magia Normal
const CARD_BURACO = 4206964;          // Armadilha

const WEAK_OPP_BASE = [
  90357090, 31560081, 10189126, 26202165,
  76184692, 31560081, 10189126, 26202165,
  90357090, 31560081, 10189126, 76184692,
  31560081, 10189126, 90357090,
];

/**
 * Como `drawCard()` usa `pop()`, as ÚLTIMAS 5 cartas de cada deck formam a mão inicial.
 * Todos os IDs existem em `DECK_MAGO` / `data/pool-fase1.json`.
 */
export const TUTORIAL_MODULES: TutorialModuleDef[] = [
  {
    id: 'board',
    order: 1,
    icon: '🗺️',
    title: '1. Tabuleiro, Deck e Cemitério',
    subtitle: 'Zonas, compras, cemitério e ciclo de rodadas',
    summary: 'Aprenda onde ficam os LP, o Deck, a Zona de Campo, como abrir o Cemitério e como passam as fases (DP → EP).',
    instructorName: 'Instrutor Kuriboh',
    playerDeck: [
      46986415, 38033123, CARD_AQUA_MADOOR, 31560081, 78010363,
      26202165, 40640058, CARD_BREAKER, 79571449, 5318639,
      14087893, 44095762, CARD_LA_JINN, CARD_NEO, CARD_CAVEIRA,
      // Mão inicial garantida (pop do fim):
      CARD_REVIVER, CARD_BURACO, CARD_ELFOS_GEMEOS, CARD_YAMI, CARD_POTE,
    ],
    oppDeck: [...WEAK_OPP_BASE, 90357090, 26202165, 10189126, 31560081, 76184692],
    nextId: 'cards',
  },
  {
    id: 'cards',
    order: 2,
    icon: '⭐',
    title: '2. Cartas, Bolinhas Laranjas e Tributos',
    subtitle: 'Tipos, cores, Nível (★) e Invocação-Tributo',
    summary: 'Entenda Monstros Normais vs Efeito, Magias, Armadilhas, as bolinhas laranjas de Nível e como invocar com 1 Tributo.',
    instructorName: 'Mestre dos Tomos',
    playerDeck: [
      46986415, 38033123, CARD_AQUA_MADOOR, 31560081, 78010363,
      26202165, 40640058, 79571449, 5318639, 14087893,
      44095762, CARD_REVIVER, CARD_POTE, CARD_LA_JINN, CARD_NEO,
      // Mão inicial garantida (pop do fim):
      CARD_BREAKER, CARD_CAVEIRA, CARD_BURACO, CARD_PODER_MAGO, CARD_ELFOS_GEMEOS,
    ],
    oppDeck: [...WEAK_OPP_BASE, 90357090, 26202165, 10189126, 31560081, 76184692],
    nextId: 'combat',
  },
  {
    id: 'combat',
    order: 3,
    icon: '⚔️',
    title: '3. Combate, Defesa e Batalha',
    subtitle: 'ATK vertical, DEF horizontal e cálculo de dano',
    summary: 'Pratique baixar um monstro forte em DEF para se proteger e depois virar o jogo atacando na Fase de Batalha (BP).',
    instructorName: 'Capitão de Arena',
    playerDeck: [
      46986415, 38033123, 31560081, 78010363, 26202165,
      40640058, CARD_BREAKER, 79571449, 5318639, 14087893,
      44095762, CARD_REVIVER, CARD_BURACO, CARD_CAVEIRA, CARD_PODER_MAGO,
      // Mão inicial garantida (pop do fim):
      CARD_LA_JINN, CARD_POTE, CARD_YAMI, CARD_ELFOS_GEMEOS, CARD_AQUA_MADOOR,
    ],
    oppDeck: [
      ...WEAK_OPP_BASE,
      // Mão inicial do oponente com Neo (1700 ATK) para demonstrar defesa contra ataque
      90357090, 31560081, 10189126, 26202165, CARD_NEO,
    ],
    nextId: null,
  },
];

export function getTutorialModule(kind: TutorialKind): TutorialModuleDef {
  return TUTORIAL_MODULES.find((m) => m.id === kind) ?? TUTORIAL_MODULES[0];
}

export function evaluateTutorialStep(
  kind: TutorialKind,
  state: DuelState,
  ctx: TutorialEvalContext,
): TutorialStepInfo {
  if (kind === 'board') return evaluateBoardTutorial(state, ctx);
  if (kind === 'cards') return evaluateCardsTutorial(state, ctx);
  return evaluateCombatTutorial(state, ctx);
}

function evaluateBoardTutorial(state: DuelState, ctx: TutorialEvalContext): TutorialStepInfo {
  const total = 6;
  const ply = state.players.player;
  const potUsed = ply.graveyard.some((c) => c.cardId === CARD_POTE);
  const hasFieldSpell = ply.fieldSpell !== null;

  if (!ctx.welcomeDismissed) {
    return {
      id: 'board_welcome',
      stepNumber: 1,
      totalSteps: total,
      title: 'Mapa do Tabuleiro',
      body: 'Você e o oponente começam com 8000 LP (em cima). À direita fica o Deck (se zerar e precisar comprar, você perde!), à esquerda o Cemitério (Cem.) e no meio a barra de fases: DP → SP → MP1 → BP → MP2 → EP.',
      tip: 'No lado esquerdo da tela fica o Inspetor ampliado: basta clicar em qualquer carta para ler tudo em PT-BR.',
      highlightSelector: '.phase-ribbon',
      isWelcome: true,
    };
  }

  if (state.turn >= 2 || state.winner !== null) {
    return {
      id: 'board_done',
      stepNumber: total,
      totalSteps: total,
      title: 'Tabuleiro dominado! 🎉',
      body: 'Você comprou do Deck, viu a animação da carta indo ao Cemitério, abriu o Cemitério, ativou uma Magia de Campo e encerrou a rodada.',
      tip: 'Próximo passo recomendado: aprender os tipos de cartas, as bolinhas laranjas (Nível ★) e Invocação-Tributo!',
      highlightSelector: null,
      isDone: true,
      nextTutorialId: 'cards',
    };
  }

  if (!potUsed && ply.hand.some((c) => c.cardId === CARD_POTE)) {
    if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_POTE) {
      if (ctx.hasPendingPlacement) {
        return {
          id: 'board_activate_pot',
          stepNumber: 2,
          totalSteps: total,
          title: 'Ative “Pote da Ganância”',
          body: 'Agora clique em “Ativar Magia” para comprar 2 cartas do Deck e enviar o Pote ao Cemitério!',
          tip: 'Toda Magia Normal vai para o Cemitério (Cem.) assim que termina de resolver.',
          highlightSelector: '[data-act="ACTIVATE_SPELL_HAND"]',
        };
      }
      return {
        id: 'board_activate_pot',
        stepNumber: 2,
        totalSteps: total,
        title: 'Escolha um espaço verde (S1–S5)',
        body: 'Clique em qualquer espaço iluminado da fileira S1–S5 no campo para colocar “Pote da Ganância” (ou use o botão na barra de ações).',
        tip: 'Você escolhe exatamente em qual zona quer jogar sua carta!',
        highlightSelector: '.mat-slot.valid-drop',
      };
    }
    return {
      id: 'board_select_pot',
      stepNumber: 2,
      totalSteps: total,
      title: 'Clique em “Pote da Ganância”',
      body: 'Selecione a carta verde “Pote da Ganância” na sua mão para ver como funcionam o Deck e o Cemitério.',
      tip: 'Olhe o contador do Deck diminuir quando ela for ativada.',
      highlightSelector: `[data-hand-uid][data-card-id="${CARD_POTE}"]`,
    };
  }

  if (!ctx.openedGy) {
    return {
      id: 'board_open_gy',
      stepNumber: 3,
      totalSteps: total,
      title: 'Abra seu Cemitério (Cem.)',
      body: 'Reparou que o Pote da Ganância foi para o Cemitério? Clique na pilha “Cem.” no canto esquerdo do seu campo para ver todas as cartas lá dentro.',
      tip: 'Cartas destruídas, usadas ou tributadas vão para o Cemitério — e podem voltar com cartas como “Reviver Monstro”!',
      highlightSelector: '[data-pile="player_gy"]',
    };
  }

  if (!hasFieldSpell && ply.hand.some((c) => c.cardId === CARD_YAMI)) {
    if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_YAMI) {
      if (ctx.hasPendingPlacement) {
        return {
          id: 'board_activate_yami',
          stepNumber: 4,
          totalSteps: total,
          title: 'Ative “Yami” na Zona de Campo',
          body: 'Clique em “Ativar Magia”. Ela ficará fixa na Zona de Campo (ao lado de M1).',
          tip: 'Magias de Campo dão bônus contínuo enquanto permanecerem ativas!',
          highlightSelector: '[data-act="ACTIVATE_SPELL_HAND"]',
        };
      }
      return {
        id: 'board_activate_yami',
        stepNumber: 4,
        totalSteps: total,
        title: 'Clique na Zona de Campo',
        body: 'Clique no espaço iluminado “Campo” à esquerda dos seus monstros (ou no botão “Ativar Magia”) para colocar Yami.',
        tip: 'Cada jogador tem uma Zona de Campo dedicada ao lado de M1.',
        highlightSelector: '.mat-slot.valid-drop',
      };
    }
    return {
      id: 'board_select_yami',
      stepNumber: 4,
      totalSteps: total,
      title: 'Selecione a Magia de Campo “Yami”',
      body: 'Feche o Cemitério (se ainda estiver aberto) e clique na carta verde “Yami” na sua mão.',
      tip: 'Cada jogador tem uma Zona de Campo dedicada ao lado de M1.',
      highlightSelector: `[data-hand-uid][data-card-id="${CARD_YAMI}"]`,
    };
  }

  return {
    id: 'board_end_turn',
    stepNumber: 5,
    totalSteps: total,
    title: 'Encerre a rodada (EP)',
    body: 'As rodadas alternam entre você e o oponente. Como é o Turno 1, não há Fase de Batalha. Clique em “EP” na barra central para concluir!',
    tip: 'Ordem das fases: DP (Compra) → SP → MP1 (Principal 1) → BP (Batalha) → MP2 → EP (Fim).',
    highlightSelector: '#btn-end-turn',
  };
}

function evaluateCardsTutorial(state: DuelState, ctx: TutorialEvalContext): TutorialStepInfo {
  const total = 7;
  const ply = state.players.player;
  const hasMonster = ply.monsters.some((m) => m !== null);
  const hasTrapSet = ply.spellsTraps.some((st) => st !== null);
  const hasCaveiraOnField = ply.monsters.some((m) => m?.card.cardId === CARD_CAVEIRA);

  if (ctx.tributeSummoned || hasCaveiraOnField || state.winner !== null) {
    return {
      id: 'cards_done',
      stepNumber: total,
      totalSteps: total,
      title: 'Mestre das Cartas! 🎉',
      body: 'Você invocou um monstro sem tributo, preparou uma Armadilha roxa e fez uma Invocação-Tributo usando as bolinhas laranjas (Nv 6 = 1 tributo)!',
      tip: 'Resumo: Nv 1–4 = 0 tributos • Nv 5–6 = 1 tributo • Nv 7+ = 2 tributos.',
      highlightSelector: null,
      isDone: true,
      nextTutorialId: 'combat',
    };
  }

  if (!ctx.welcomeDismissed) {
    return {
      id: 'cards_welcome',
      stepNumber: 1,
      totalSteps: total,
      title: 'Cores e Tipos de Cartas',
      body: 'Cada cor representa um tipo de carta: Amarela = Monstro Normal, Laranja = Monstro de Efeito, Verde = Magia e Roxa = Armadilha.',
      tip: 'No Inspetor à esquerda você também vê o selo colorido do tipo e lê o texto completo em PT-BR.',
      highlightSelector: '.md-inspector',
      isWelcome: true,
    };
  }

  if (state.turn === 1 && state.activePlayer === 'player') {
    if (!hasMonster && ply.hand.some((c) => c.cardId === CARD_ELFOS_GEMEOS)) {
      if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_ELFOS_GEMEOS) {
        if (ctx.hasPendingPlacement) {
          return {
            id: 'cards_summon_elf',
            stepNumber: 2,
            totalSteps: total,
            title: 'Invoque “Elfos Gêmeos” em ATK',
            body: 'Escolha “Invocar ATK” para colocar o monstro em pé nesse espaço!',
            tip: 'Cartas amarelas são Monstros Normais: entram direto no campo para lutar.',
            highlightSelector: '[data-act="NORMAL_SUMMON"]',
          };
        }
        return {
          id: 'cards_summon_elf',
          stepNumber: 2,
          totalSteps: total,
          title: 'Escolha um espaço M1–M5 no campo',
          body: 'Clique em qualquer espaço iluminado M1–M5 para colocar “Elfos Gêmeos” e depois escolha ATK ou DEF!',
          tip: 'Cartas amarelas (Monstros Normais) entram direto sem efeito extra, mas têm bom ATK.',
          highlightSelector: '.mat-slot.valid-drop',
        };
      }
      return {
        id: 'cards_select_elf',
        stepNumber: 2,
        totalSteps: total,
        title: 'Clique em “Elfos Gêmeos” (Monstro Normal)',
        body: 'Selecione a carta amarela “Elfos Gêmeos” na sua mão e observe o Inspetor à esquerda.',
        tip: 'Carta amarela = Monstro Normal (sem efeito especial, mas alto ATK).',
        highlightSelector: `[data-hand-uid][data-card-id="${CARD_ELFOS_GEMEOS}"]`,
      };
    }

    if (!hasTrapSet && ply.hand.some((c) => c.cardId === CARD_BURACO)) {
      if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_BURACO) {
        return {
          id: 'cards_set_trap',
          stepNumber: 3,
          totalSteps: total,
          title: 'Baixe a Armadilha em S1–S5',
          body: 'Clique em um espaço iluminado da fileira S1–S5 para baixar “Buraco Armadilha” virada para baixo.',
          tip: 'Tanto Magias quanto Armadilhas são jogadas na MP1 ou na MP2 (nunca na Batalha BP). Magias ativam na mesma rodada; Armadilhas ficam viradas para baixo e ativam a partir do próximo turno (inclusive no turno do oponente).',
          highlightSelector: '.mat-slot.valid-drop',
        };
      }
      return {
        id: 'cards_select_trap',
        stepNumber: 3,
        totalSteps: total,
        title: 'Clique em “Buraco Armadilha” (Armadilha)',
        body: 'Selecione a carta roxa “Buraco Armadilha” na sua mão para ver como ela funciona.',
        tip: 'Magias (verdes) e Armadilhas (roxas) são colocadas na MP1 ou MP2. Armadilhas sempre são baixadas primeiro e só ativam a partir do próximo turno!',
        highlightSelector: `[data-hand-uid][data-card-id="${CARD_BURACO}"]`,
      };
    }

    return {
      id: 'cards_end_turn_1',
      stepNumber: 4,
      totalSteps: total,
      title: 'Passe a rodada (EP)',
      body: 'Você já usou sua única Invocação-Normal deste turno. Clique em “EP” na barra central para passar!',
      tip: 'Na próxima rodada vamos aprender sobre as bolinhas laranjas (★) e o sacrifício/tributo!',
      highlightSelector: '#btn-end-turn',
    };
  }

  if (state.activePlayer === 'opponent') {
    return {
      id: 'cards_wait_opp',
      stepNumber: 5,
      totalSteps: total,
      title: 'Rodada do oponente',
      body: 'Aguarde o Mestre dos Tomos jogar. Se sua Armadilha “Buraco Armadilha” oferecer resposta, você pode ativar ou passar.',
      tip: 'Na próxima rodada veremos as bolinhas laranjas (★) para invocar um monstro mais forte!',
      highlightSelector: state.pendingPrompt ? '.arena-prompt' : null,
    };
  }

  if (state.pendingPrompt) {
    return {
      id: 'cards_pick_tribute',
      stepNumber: 6,
      totalSteps: total,
      title: 'Escolha o monstro para sacrificar (tributo)!',
      body: 'Por causa das 6 bolinhas laranjas ★ da “Caveira Invocada”, você precisa enviar 1 monstro do seu campo ao Cemitério como sacrifício.',
      tip: 'Regra das bolinhas laranjas: Nv 1–4 = sem sacrifício • Nv 5–6 = 1 tributo • Nv 7+ = 2 tributos.',
      highlightSelector: '.arena-prompt',
    };
  }

  if (ply.hand.some((c) => c.cardId === CARD_CAVEIRA)) {
    if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_CAVEIRA) {
      return {
        id: 'cards_summon_skull',
        stepNumber: 6,
        totalSteps: total,
        title: 'Bolinhas laranjas (★) = Sacrifício!',
        body: 'Veja as 6 bolinhas laranjas no topo da “Caveira Invocada” no Inspetor! Clique em “Invocar ATK (1 trib.)” (ou em um espaço verde) para sacrificar 1 monstro do campo.',
        tip: 'Nível 1–4: entra direto • Nível 5–6: 1 sacrifício/tributo • Nível 7+: 2 sacrifícios.',
        highlightSelector: '[data-act="NORMAL_SUMMON"]',
      };
    }
    return {
      id: 'cards_select_skull',
      stepNumber: 6,
      totalSteps: total,
      title: 'Clique em “Caveira Invocada” (6 ★)',
      body: 'Agora sim: selecione “Caveira Invocada” na sua mão para conhecer as bolinhas laranjas de Nível (★)!',
      tip: 'As bolinhas laranjas no topo da carta indicam quantos sacrifícios ela precisa: 5–6 exigem 1 tributo e 7+ exigem 2.',
      highlightSelector: `[data-hand-uid][data-card-id="${CARD_CAVEIRA}"]`,
    };
  }

  return {
    id: 'cards_fallback',
    stepNumber: 6,
    totalSteps: total,
    title: 'Continue praticando',
    body: 'Experimente clicar nas cartas da mão para conferir o Nível (★), tipo e efeito de cada uma no Inspetor!',
    tip: 'Você também pode encerrar o tutorial quando quiser.',
    highlightSelector: null,
  };
}

function evaluateCombatTutorial(state: DuelState, ctx: TutorialEvalContext): TutorialStepInfo {
  const total = 8;
  const ply = state.players.player;
  const hasMonster = ply.monsters.some((m) => m !== null);
  const hasDefMonster = ply.monsters.some((m) => m !== null && (m.position === 'DEF' || m.position === 'SET'));
  const hasElfOnField = ply.monsters.some((m) => m?.card.cardId === CARD_ELFOS_GEMEOS);

  if (ctx.attackCompleted || state.winner !== null) {
    return {
      id: 'combat_done',
      stepNumber: total,
      totalSteps: total,
      title: 'Combate dominado! 🎉',
      body: 'Você se defendeu em modo DEF (horizontal) e contra-atacou em modo ATK (vertical) na Fase de Batalha!',
      tip: 'Lembre-se: em DEF você não perde LP quando o monstro é destruído. Se o ATK inimigo for menor que a sua DEF, ele é quem perde LP!',
      highlightSelector: null,
      isDone: true,
      nextTutorialId: null,
    };
  }

  if (!ctx.welcomeDismissed) {
    return {
      id: 'combat_welcome',
      stepNumber: 1,
      totalSteps: total,
      title: 'Ataque vs Defesa na Batalha',
      body: 'Monstros em pé (vertical) estão em Modo de Ataque (ATK). Monstros deitados (horizontal) estão em Modo de Defesa (DEF): protegem seus LP contra dano!',
      tip: 'Baixada em DEF, a carta fica de verso e o oponente não sabe qual é. Efeitos de VIRE só acontecem quando ela é revelada: por um ataque ou pela Invocação-Virar. E Equipamento só vai em monstro com a face para cima.',
      highlightSelector: '.mat-plane',
      isWelcome: true,
    };
  }

  if (state.turn === 1 && state.activePlayer === 'player') {
    if (!hasDefMonster && !hasMonster && ply.hand.some((c) => c.cardId === CARD_AQUA_MADOOR)) {
      if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_AQUA_MADOOR) {
        if (ctx.hasPendingPlacement) {
          return {
            id: 'combat_set_def',
            stepNumber: 2,
            totalSteps: total,
            title: 'Clique em “Baixar DEF”',
            body: 'Escolha “Baixar DEF” nesse espaço! “Aqua Madoor” ficará deitado (horizontal) protegendo seus LP com 2000 DEF.',
            tip: 'Use DEF sempre que a DEF for maior que o ATK do monstro inimigo.',
            highlightSelector: '[data-act="SET_MONSTER"]',
          };
        }
        return {
          id: 'combat_set_def',
          stepNumber: 2,
          totalSteps: total,
          title: 'Escolha um espaço M1–M5 para defender',
          body: 'Clique em qualquer espaço iluminado M1–M5 e depois escolha “Baixar DEF” para proteger seus LP com 2000 DEF!',
          tip: 'Monstros em DEF ficam deitados na horizontal.',
          highlightSelector: '.mat-slot.valid-drop',
        };
      }
      return {
        id: 'combat_select_aqua',
        stepNumber: 2,
        totalSteps: total,
        title: 'Escolha seu defensor: “Aqua Madoor”',
        body: 'Clique em “Aqua Madoor” (1200 ATK / 2000 DEF) na sua mão. Veja a defesa alta no Inspetor!',
        tip: 'Se o oponente atacar com menos de 2000 ATK, ele recebe a diferença em dano e seu monstro sobrevive!',
        highlightSelector: `[data-hand-uid][data-card-id="${CARD_AQUA_MADOOR}"]`,
      };
    }

    return {
      id: 'combat_end_turn_1',
      stepNumber: 3,
      totalSteps: total,
      title: 'Passe a rodada (EP)',
      body: 'Sua defesa está pronta! Clique em “EP” na barra central para ver o oponente enfrentar sua barreira de 2000 DEF.',
      tip: 'No Turno 1 você não pode entrar em BP (Fase de Batalha).',
      highlightSelector: '#btn-end-turn',
    };
  }

  if (state.activePlayer === 'opponent') {
    return {
      id: 'combat_wait_opp',
      stepNumber: 4,
      totalSteps: total,
      title: 'Rodada do oponente',
      body: 'Veja como o monstro em DEF protege seus LP se o oponente atacar!',
      tip: 'Quando voltar a sua vez, vamos invocar um atacante forte e ir para a Batalha (BP).',
      highlightSelector: state.pendingPrompt ? '.arena-prompt' : null,
    };
  }

  if (state.phase === 'MAIN1') {
    if (!hasElfOnField && ply.hand.some((c) => c.cardId === CARD_ELFOS_GEMEOS)) {
      if (ctx.selectionKind === 'hand' && ctx.selectedCardId === CARD_ELFOS_GEMEOS) {
        return {
          id: 'combat_summon_elf',
          stepNumber: 5,
          totalSteps: total,
          title: 'Invoque “Elfos Gêmeos” em ATK',
          body: 'Clique em “Invocar ATK” para colocar 1900 ATK em pé (vertical) no campo!',
          tip: 'Agora sim é hora de atacar!',
          highlightSelector: '[data-act="NORMAL_SUMMON"]',
        };
      }
      return {
        id: 'combat_select_elf',
        stepNumber: 5,
        totalSteps: total,
        title: 'Prepare o contra-ataque!',
        body: 'Clique em “Elfos Gêmeos” (1900 ATK) na sua mão para colocá-lo em posição de Ataque.',
        tip: 'Se você tiver um monstro com ATK alto, coloque-o em pé (vertical).',
        highlightSelector: `[data-hand-uid][data-card-id="${CARD_ELFOS_GEMEOS}"]`,
      };
    }

    return {
      id: 'combat_enter_bp',
      stepNumber: 6,
      totalSteps: total,
      title: 'Entre na Fase de Batalha (BP)',
      body: 'Clique em “BP” na barra central para liberar seus ataques!',
      tip: 'Na Fase de Batalha, monstros em ATK ficam com borda verde indicando que podem atacar.',
      highlightSelector: '#btn-to-battle',
    };
  }

  if (state.phase === 'BATTLE') {
    if (state.pendingPrompt) {
      return {
        id: 'combat_pick_target',
        stepNumber: 7,
        totalSteps: total,
        title: 'Escolha o alvo com a mira!',
        body: 'Leve o mouse até o monstro do oponente (ou no painel vermelho de LP dele para Ataque Direto) e clique!',
        tip: 'ATK vs ATK: o menor é destruído e o dono perde a diferença de LP. ATK vs DEF: o perdedor em DEF não perde LP.',
        highlightSelector: '.targetable-attack',
      };
    }

    return {
      id: 'combat_select_attacker',
      stepNumber: 7,
      totalSteps: total,
      title: 'Clique no seu atacante para mirar',
      body: 'Clique no seu monstro em ATK (com borda verde) para abrir a seta curva de mira!',
      tip: 'Cada monstro em ATK pode atacar 1 vez por rodada.',
      highlightSelector: '.mat-slot.can-act',
    };
  }

  return {
    id: 'combat_mp2',
    stepNumber: 6,
    totalSteps: total,
    title: 'Encerre a rodada (EP)',
    body: 'Na Fase Principal 2 (MP2) você pode reforçar a defesa. Clique em “EP” na barra central para passar o turno.',
    tip: 'Continue praticando o quanto quiser!',
    highlightSelector: '#btn-end-turn',
  };
}
