/**
 * Amizade com os moradores. Puro (sem DOM).
 * Não há pontos nem visita diária: cada laço é algo que já aconteceu entre o jogador e a pessoa,
 * lido do próprio save. Com todos os laços, ela conta algo que ainda não contou a ninguém.
 */
import { finishFlag, QUESTS, type QuestLine } from './questData.ts';
import { BENTO_ID, countRumors } from './rumorData.ts';
import { tradeFlag, TRADES } from './tradeData.ts';
import type { SaveData } from '../game/progress.ts';

interface Tie {
  /** Como aparece no Diário depois de feito */
  done: string;
  /** Pista para quem ainda não fez */
  hint: string;
  test: (save: SaveData) => boolean;
}

export interface FriendDef {
  personId: string;
  name: string;
  ties: Tie[];
  lines: QuestLine[];
  gift: { dp: number; cardId?: number; text: string };
  /** O que fica no Diário depois da conversa */
  memory: string;
}

const has = (flag: string) => (s: SaveData): boolean => s.storyFlags.includes(flag);
const quest = (id: string) => (s: SaveData): boolean => s.storyFlags.includes(finishFlag(QUESTS.find((q) => q.id === id)!));
const traded = (id: string) => (s: SaveData): boolean => s.storyFlags.includes(tradeFlag(TRADES.find((t) => t.id === id)!));
const RUMORS_FOR_BENTO = 5;
const FISH_FOR_NILO = 5;

export const FRIENDS: FriendDef[] = [
  {
    personId: 'folk-vizinha-1',
    name: 'Dona Cida',
    ties: [
      { done: 'Recebeu das suas mãos os protetores de carta', hint: 'A Lina tem uma encomenda para ela', test: has('pedido/encomendas/cida') },
      { done: 'Voltou à quadra depois de trinta anos, por sua causa', hint: 'Ela ainda duela com quem tiver uma insígnia', test: (s) => s.defeatedNpcs.includes('folk-vizinha-1') },
      { done: 'Aceitou o convite do Bento', hint: 'O Bento, do café, tem um convite guardado', test: has('pedido/convite-da-final/convite') },
    ],
    lines: [
      { speaker: 'Dona Cida', text: 'Senta aqui um pouquinho. Sabe por que eu parei de jogar? Todo mundo acha que foi por causa da idade.' },
      { speaker: 'Dona Cida', text: 'Foi a mãe da Duda, que nasceu na semana da final seguinte. Escolhi ficar em casa e nunca me arrependi. Mas senti falta. As duas coisas cabem, viu?' },
    ],
    gift: { dp: 150, cardId: 17814387, text: 'A Dona Cida lhe deu Reforços, a carta que decidiu a final dela, e 150 DP.' },
    memory: 'Parou de jogar porque a filha nasceu na semana da final. Não se arrepende, mas sentia falta.',
  },
  {
    personId: 'folk-vizinha-2',
    name: 'Duda',
    ties: [
      { done: 'Você achou as cinco cartas que o vento levou', hint: 'O vento levou alguma coisa dela', test: quest('cartas-da-duda') },
      { done: 'Tem o cachorro que queria, em forma de carta', hint: 'Ela procura uma carta de lobo', test: traded('duda-lobo') },
    ],
    lines: [
      { speaker: 'Duda', text: 'Vou te contar um segredo de verdade. Eu não treino para ganhar da vovó.' },
      { speaker: 'Duda', text: 'Eu treino porque, quando a gente joga, ela esquece que está com dor no joelho. Não conta, tá?' },
    ],
    gift: { dp: 100, text: 'A Duda quebrou o cofrinho e insistiu: 100 DP, “para comprar pacote”.' },
    memory: 'Joga com a avó para ela esquecer a dor no joelho.',
  },
  {
    personId: 'folk-porto-4',
    name: 'Seu Nilo',
    ties: [
      { done: 'Recebeu a linha de pesca nova', hint: 'A Lina tem uma encomenda para ele', test: has('pedido/encomendas/nilo') },
      { done: 'Fez as pazes com o lago do Tito', hint: 'Ele tem um recado para alguém da Rota 1', test: quest('recado-do-mar') },
      { done: 'Viu você pescar com a vara dele', hint: `Pesque ${FISH_FOR_NILO} peixes com a vara dele`, test: (s) => Object.values(s.fish).reduce((n, f) => n + f.caught, 0) >= FISH_FOR_NILO },
    ],
    lines: [
      { speaker: 'Seu Nilo', text: 'Essa vara que eu dei a você era do velho Juca, o avô do menino. A gente dividia o barco.' },
      { speaker: 'Seu Nilo', text: 'Uma noite ele voltou sozinho, sem um peixe, e nunca mais pescou depois do pôr do sol. Eu perguntei uma vez só. Ele disse: ‘Nilo, ela me esperou’.' },
    ],
    gift: { dp: 200, text: 'O Seu Nilo dividiu com você o lucro da semana: 200 DP.' },
    memory: 'Dividia o barco com o velho Juca, que uma noite voltou diferente do mar.',
  },
  {
    personId: 'folk-porto-2',
    name: 'Juca',
    ties: [
      { done: 'Vocês cavaram um tesouro juntos', hint: 'Ele achou um mapa no sótão', test: quest('mapa-do-juca') },
      { done: 'Ganhou a carta que faltava no deck dele', hint: 'Ele quer trocar uma carta', test: traded('juca-pedra') },
    ],
    lines: [
      { speaker: 'Juca', text: 'Decidi uma coisa. Quando eu crescer, não vou ser duelista. Vou desenhar mapa, igual ao meu avô!' },
      { speaker: 'Juca', text: 'O primeiro já está pronto. É da vila, e tem você nele. Estou cobrando barato porque é estreia: de graça.' },
    ],
    gift: { dp: 100, text: 'Atrás do mapa, o Juca colou 100 DP, “para a viagem”.' },
    memory: 'Quer desenhar mapas, como o avô. No primeiro que fez, você aparece.',
  },
  {
    personId: 'folk-porto-6',
    name: 'Ana',
    ties: [
      { done: 'Você foi conferir a gruta que ela indicou', hint: 'Ela sente um vento gelado vindo da gruta', test: has('historia/gruta') },
      { done: 'Tem três conchas que brilham no escuro', hint: 'Ela procura algo que só aparece de noite', test: quest('conchas-da-lua') },
    ],
    lines: [
      { speaker: 'Ana', text: 'Descobri por que as conchas brilham! Quer dizer, descobri que ninguém sabe. Escrevi para a biblioteca da Torre e eles não sabiam também.' },
      { speaker: 'Ana', text: 'Então agora sou eu que estudo isso. Já tenho um caderno. O seu nome está na primeira página, em ‘equipe’.' },
    ],
    gift: { dp: 120, text: 'A Ana pagou a equipe: 120 DP e meio sanduíche.' },
    memory: 'Estuda as conchas que brilham. Você está na equipe.',
  },
  {
    personId: 'folk-porto-3',
    name: 'Rosa',
    ties: [
      { done: 'Mandou a erva-doce do canteiro dela', hint: 'O bolo do Bento precisa de uma erva', test: has('pedido/convite-da-final/erva') },
      { done: 'Trocou uma carta com você', hint: 'Ela quer trocar uma carta', test: traded('rosa-feijao') },
    ],
    lines: [
      { speaker: 'Rosa', text: 'Todo mundo pergunta por que eu não viajo. Eu já viajei! Morei em quatro cidades antes daqui.' },
      { speaker: 'Rosa', text: 'Em nenhuma eu fiquei tempo bastante para ver uma roseira abrir duas vezes. Aqui já vi dezesseis. Por isso eu fico.' },
    ],
    gift: { dp: 120, text: 'A Rosa pôs 120 DP num envelope com uma pétala dentro.' },
    memory: 'Morou em quatro cidades. Ficou aqui para ver a roseira abrir de novo.',
  },
  {
    personId: BENTO_ID,
    name: 'Bento',
    ties: [
      { done: 'A Dona Cida voltou ao café', hint: 'Ele tem um convite guardado há muito tempo', test: quest('convite-da-final') },
      { done: `Você ouviu ${RUMORS_FOR_BENTO} boatos no balcão`, hint: `Ouça ${RUMORS_FOR_BENTO} boatos com ele`, test: (s) => countRumors(s) >= RUMORS_FOR_BENTO },
    ],
    lines: [
      { speaker: 'Bento', text: 'Você escuta bem. Quem tem café aprende a perceber. Então vou contar uma que não é boato.' },
      { speaker: 'Bento', text: 'Eu abri isto aqui com o prêmio de segundo lugar. Se eu tivesse ganhado aquela final, teria ido embora duelar. Perder foi a melhor coisa que me aconteceu.' },
    ],
    gift: { dp: 150, text: 'O Bento devolveu tudo o que você gastou em café. Você nunca pagou nada. Mesmo assim, 150 DP.' },
    memory: 'Abriu o café com o prêmio de segundo lugar. Diz que perder foi sorte.',
  },
  {
    personId: 'folk-praia-1',
    name: 'Teresa',
    ties: [
      { done: 'Você achou a caixinha que o pai dela enterrou', hint: 'O Juca, filho dela, achou um mapa', test: quest('mapa-do-juca') },
      { done: 'Viu inteiro o último mapa do pai', hint: 'Ela guarda um mapa rasgado', test: quest('ultimo-mapa') },
    ],
    lines: [
      { speaker: 'Teresa', text: 'Costurei o mapa do meu pai em pano, para não rasgar de novo. Ficou na parede, no lugar do retrato.' },
      { speaker: 'Teresa', text: 'Eu passei anos brava, achando que ele escondia alguma coisa da gente. Acho que ele só não sabia como contar. Obrigada por me ajudar a perguntar.' },
    ],
    gift: { dp: 150, text: 'A Teresa reforçou a costura do seu bolso e deixou 150 DP dentro.' },
    memory: 'Costurou o último mapa do pai em pano e fez as pazes com ele.',
  },
];

export const friendFlag = (f: FriendDef): string => `amizade/${f.personId}`;
const countTies = (f: FriendDef, save: SaveData): number => f.ties.filter((t) => t.test(save)).length;

/** Conversa única de quem já tem todos os laços com o jogador. */
export function getFriendTalk(personId: string, save: SaveData): FriendDef | null {
  const friend = FRIENDS.find((f) => f.personId === personId);
  return friend && !save.storyFlags.includes(friendFlag(friend)) && countTies(friend, save) === friend.ties.length ? friend : null;
}

export interface FriendEntry {
  name: string;
  /** Já teve a conversa */
  close: boolean;
  memory: string;
  steps: { text: string; done: boolean }[];
}

/** Só quem já tem algum laço, para o Diário não virar lista de tarefas. */
export function getFriendLog(save: SaveData): FriendEntry[] {
  return FRIENDS.filter((f) => countTies(f, save) > 0).map((f) => {
    const steps = f.ties.map((t) => ({ text: t.test(save) ? t.done : t.hint, done: t.test(save) }));
    if (steps.every((s) => s.done)) steps.push({ text: `Passe para conversar com ${f.name}`, done: save.storyFlags.includes(friendFlag(f)) });
    return { name: f.name, close: save.storyFlags.includes(friendFlag(f)), memory: f.memory, steps };
  });
}
