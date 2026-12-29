/**
 * O mundo reage ao jogador: o que cada morador diz conforme os Mestres vão sendo vencidos. Puro (sem DOM).
 * Para criar outra fala, basta incluir em `REACTIONS`; `npm run test:mapas` confere a jornada inteira.
 */
import type { SaveData } from '../game/progress.ts';
import { getLoreQuote } from './loreData.ts';
import { getQuestQuote, isQuestRunning, LINA_ID } from './questData.ts';

/** Depois do título da Liga */
export const CHAMPION_STAGE = 9;

/** Quantas insígnias o jogador tem, de 0 a 8; 9 para quem já venceu a Liga. */
export function getStage(save: SaveData): number {
  return save.defeatedNpcs.includes('campeao-orion') ? CHAMPION_STAGE : Math.min(8, save.badges.length);
}

interface Reaction {
  personId: string;
  from: number;
  /** Última etapa em que vale; sem isso, só na etapa `from` */
  to?: number;
  text: string;
}

const ALWAYS = CHAMPION_STAGE;

export const REACTIONS: Reaction[] = [
  // Vila Porto: cada etapa tem alguém comentando; nas outras, cada um volta ao seu assunto
  { personId: 'folk-porto-1', from: 1, text: 'Primeira insígnia! E olha que notícia boa: a trilha do Mirante reabriu. É só seguir a praia até o fim, para o leste.' },
  { personId: 'folk-porto-1', from: 2, text: 'Venceu a Mestra Helena! Ela corrigiu o meu folheto de turismo uma vez. Com caneta vermelha.' },
  { personId: 'folk-porto-1', from: 4, text: 'Quatro insígnias, metade da Liga! Já tem gente vindo à vila só para ver onde você mora. Eu cobro o passeio em conchas.' },
  { personId: 'folk-porto-1', from: 8, text: 'As OITO? Treinei a voz a semana inteira para gritar na Ilha. Olha só: VILA… Não, vou guardar para o dia.' },
  { personId: 'folk-porto-1', from: ALWAYS, text: 'Refiz o roteiro do passeio. Primeira parada: a casa de quem ganhou a Liga. Você deixa a janela aberta?' },
  { personId: LINA_ID, from: 1, text: 'Soube do Mestre Renan! A loja inteira bateu palmas. Quer reforçar o deck para a próxima cidade?' },
  { personId: LINA_ID, from: 2, to: 8, text: 'Você está rodando a região e ainda compra aqui? Que orgulho! Vamos ver os pacotes?' },
  { personId: LINA_ID, from: ALWAYS, text: 'Pus uma foto sua na vitrine e vendi tudo em uma manhã! Quer ver o que sobrou?' },
  { personId: 'folk-porto-6', from: 3, text: 'Você subiu a montanha dos dragões? Fazia frio? Tinha dragão? Tinha NEVE?' },
  { personId: 'folk-porto-6', from: 6, text: 'Na Cratera Rubra tem concha? Não? Então não me serve. Mas parabéns pela insígnia!' },
  { personId: 'folk-vizinha-2', from: 4, text: 'A vovó recorta tudo o que sai de você na Gazeta. A tesoura é minha, viu?' },
  { personId: 'folk-vizinha-2', from: ALWAYS, text: 'Contei na escola que você come bolo aqui em casa. Agora todo mundo quer vir comer bolo.' },
  { personId: 'folk-vizinha-1', from: ALWAYS, text: 'O título da vila foi meu, o da Liga é seu. Já abri espaço na estante, do lado do meu troféu.' },
  { personId: 'folk-porto-4', from: 5, text: 'Ganhou da Marina, no Porto das Marés? Aquela ali conhece o mar. Agora o mar conhece você também.' },
  { personId: 'folk-porto-4', from: 8, text: 'Vi uma luz estranha para os lados do Santuário… Já vi muita coisa neste mar. Aquilo, nunca.' },
  { personId: 'folk-porto-4', from: ALWAYS, text: 'Emprestei a luneta para a vila inteira na noite da final. Voltou com marca de pipoca, mas valeu.' },
  { personId: 'folk-porto-3', from: 5, text: 'Você já foi até o Porto das Marés? Eu não saio daqui. Rosa sente falta da gente, sabia?' },
  { personId: 'folk-porto-3', from: 7, text: 'Um viajante me trouxe uma flor do deserto, lá das Ruínas. Ela não abre nunca. Gosto dela assim mesmo.' },
  { personId: 'folk-porto-3', from: ALWAYS, text: 'Quero batizar uma rosa com o seu nome. A vermelha, que é teimosa e aguenta qualquer vento.' },
  { personId: 'folk-loja-1', from: ALWAYS, text: 'Você tem o título da Liga e mesmo assim vem mostrar cartas para mim? Lina, traz outra cadeira!' },
  { personId: 'novato-leo', from: 3, to: 4, text: 'Adivinha quem ganhou a Insígnia da Lâmina? Eu! Passei aqui só para treinar. Não se acostume com a dianteira.' },
  { personId: 'novato-leo', from: 5, to: 6, text: 'Quatro insígnias, olha só! Perdi duas vezes para a Mestra Helena, mas isso não vai para o jornal. Mais um duelo?' },
  { personId: 'novato-leo', from: 7, text: 'Estou quase alcançando você! Quando chegar às oito, eu chego junto. Último treino na quadra?' },

  // Outras cidades: quem mora com um Mestre muda de assunto depois do duelo dele
  { personId: 'folk-rota-1', from: 1, to: ALWAYS, text: 'Você já venceu o Mestre Renan e eu ainda estou aqui, descansando. Amanhã eu levanto acampamento. Juro!' },
  { personId: 'folk-floresta-1', from: 1, to: ALWAYS, text: 'Agora o Mestre Renan treina até de noite. Diz que é para a revanche. A gente segura a lanterna.' },
  { personId: 'folk-floresta-2', from: 1, to: ALWAYS, text: 'Vai passar pela Vila Porto? Veja o Mirante: o corrimão novo tem ferro meu. O Tonho só estava esperando os ganchos.' },
  { personId: 'folk-torre-1', from: 2, to: ALWAYS, text: 'A Mestra Helena abriu um caderno novo só para anotar o duelo de vocês. Já está na página doze.' },
  { personId: 'folk-pico-1', from: 3, to: ALWAYS, text: 'Depois do duelo, o Mestre Kaio ficou um tempão olhando o vale. Aí riu sozinho. Eu nunca tinha visto isso!' },
  { personId: 'folk-cidadela-1', from: 4, to: ALWAYS, text: 'Depois que perdeu, o Mestre Bruno mandou recalcular tudo, até a máquina de café. O café melhorou. Valeu!' },
  { personId: 'folk-mares-1', from: 5, to: ALWAYS, text: 'Na noite do duelo de vocês, a Mestra Marina subiu no farol e só desceu com o sol. Disse que estava ouvindo o mar contar como foi.' },
  { personId: 'folk-cratera-1', from: 6, to: ALWAYS, text: 'O chão tremeu bem na hora em que o Dante perdeu. Anotei como coincidência. Com um ponto de interrogação do lado.' },
  { personId: 'folk-ruinas-1', from: 7, to: ALWAYS, text: 'Acho que as duas metades da parede estão certas: eles partiram de noite, e cantando. Quem fecha uma porta dessas tem o que comemorar.' },
  { personId: 'folk-ilha-1', from: ALWAYS, text: 'Assinei o seu título com a caneta boa. A outra falhava, e isto aqui precisa durar.' },
];

/** O comentário do momento, se a pessoa tiver um; o mais recente ganha. */
export function getReaction(personId: string, save: SaveData): string | null {
  const stage = getStage(save);
  const now = REACTIONS.filter((r) => r.personId === personId && stage >= r.from && stage <= (r.to ?? r.from));
  return now.sort((a, b) => b.from - a.from)[0]?.text ?? null;
}

/** Fala comum que mudou com a jornada; `null` se vale a de sempre. Pedido aberto vem primeiro, para não esconder a dica. */
export function getPersonQuote(personId: string, save: SaveData): string | null {
  if (isQuestRunning(personId, save)) return getQuestQuote(personId, save);
  return getReaction(personId, save) ?? getLoreQuote(personId, save) ?? getQuestQuote(personId, save);
}
