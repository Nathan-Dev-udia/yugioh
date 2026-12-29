/**
 * Falas da abertura. `{nome}` vira o nome do jogador. Puro (sem DOM).
 */
export type IntroStep =
  | { kind: 'fala'; speaker: string; portrait: 'lina' | 'kuriboh'; text: string }
  | { kind: 'nome' }
  | { kind: 'criador' }
  | { kind: 'deck' };

/** Decks oferecidos no começo; `ace` é a carta mostrada. */
export const STARTER_DECKS: { deckId: string; ace: number; aceName: string; title: string; style: string }[] = [
  { deckId: 'mago', ace: 46986415, aceName: 'Mago Negro', title: 'Magos', style: 'Magias e armadilhas para controlar o duelo.' },
  { deckId: 'dragao', ace: 89631140, aceName: 'Dragão Branco de Olhos Azuis', title: 'Dragões', style: 'Monstros enormes que batem muito forte.' },
  { deckId: 'guerreiro', ace: 78193832, aceName: 'Blader Notável', title: 'Guerreiros', style: 'Ataque rápido, desde o primeiro turno.' },
];

export const INTRO_STEPS: IntroStep[] = [
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Oi! Chegou na hora certa. Eu sou a Lina, da Loja de Cartas.' },
  { kind: 'fala', speaker: 'Kuriboh', portrait: 'kuriboh', text: 'Kuri-kuriii!' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Ouviu isso? É a carta do Kuriboh! Pelo jeito, ela já escolheu com quem quer viajar.' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Por aqui, tudo se resolve no duelo. Você invoca monstros, usa magias e prepara armadilhas até zerar os 8000 Pontos de Vida do rival.' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Quem duela ganha DP, abre pacotes e deixa o deck cada vez mais forte.' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Mas me conta: como você se chama?' },
  { kind: 'nome' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: '{nome}! Gostei. E como você é?' },
  { kind: 'criador' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Agora sim! Só falta o mais importante: seu primeiro deck. Qual desses combina com você?' },
  { kind: 'deck' },
  { kind: 'fala', speaker: 'Lina', portrait: 'lina', text: 'Boa escolha! Coloquei umas cartas extras para você mexer no deck depois. Agora vá descansar, {nome}. Amanhã passe na loja, que eu tenho um Disco de Duelo guardado para você!' },
  { kind: 'fala', speaker: 'Kuriboh', portrait: 'kuriboh', text: 'Kuri!' },
];
