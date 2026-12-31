/**
 * Pedidos dos moradores: o que pedem, as etapas e a recompensa. Puro (sem DOM).
 * O andamento fica em `storyFlags`, com o prefixo `pedido/`. Para criar outro, basta incluir em `QUESTS`.
 */
import { hasDuelDisk, type SaveData } from '../game/progress.ts';
import { ROD_FLAG } from './fishData.ts';
import type { Period } from './timeData.ts';

export interface QuestLine {
  speaker: string;
  text: string;
}

/** Algo caído no mapa: basta passar por cima. */
export interface QuestSpot {
  id: string;
  zone: string;
  x: number;
  y: number;
  text: string;
  /** Enterrado: não aparece no chão, só sai com E em cima ou em frente */
  hidden?: boolean;
}

interface QuestTask {
  id: string;
  /** Como aparece no diário */
  todo: string;
  /** Só abre depois desta outra etapa */
  after?: string;
  /** Conversa com alguém */
  talk?: { personId: string; lines: QuestLine[] };
  /** Vencer um duelista (vale também se já foi vencido antes) */
  defeat?: string;
  /** Ter no balde um peixe de cada tipo; são entregues no fim */
  fish?: string[];
  /** `period`: só aparece neste horário */
  find?: { itemName: string; spots: QuestSpot[]; period?: Period; look?: QuestPickup['look'] };
}

export interface QuestDef {
  id: string;
  title: string;
  giverId: string;
  giverName: string;
  /** Só é oferecido depois desta marca */
  needs?: string;
  offer: string;
  accepted: string;
  /** Quem pediu, enquanto espera */
  waiting: string;
  tasks: QuestTask[];
  finish: QuestLine[];
  reward: { dp: number; cardId?: number; text: string };
  /** Fala de quem pediu, depois de tudo resolvido */
  afterQuote: string;
}

/** A vendedora não tem id no mapa */
export const LINA_ID = 'lina';

export const QUESTS: QuestDef[] = [
  {
    id: 'encomendas',
    title: 'As encomendas da Lina',
    giverId: LINA_ID,
    giverName: 'Lina',
    offer: 'Chegaram duas encomendas e eu não posso largar o balcão. Você leva para mim? É tudo aqui na vila mesmo.',
    accepted: 'Você é demais! Uma é da Dona Cida, na casa de pedra a oeste da praça. A outra é do Seu Nilo, que vive lá no fim do píer.',
    waiting: 'A Dona Cida mora na casa de pedra e o Seu Nilo está no píer. Sem pressa!',
    tasks: [
      {
        id: 'cida',
        todo: 'Leve o pacote da Dona Cida, na casa de pedra',
        talk: {
          personId: 'folk-vizinha-1',
          lines: [
            { speaker: 'Dona Cida', text: 'Meu pacote! São protetores novos para as minhas cartas antigas. Carta bem cuidada dura mais que muita gente, viu?' },
            { speaker: 'Dona Cida', text: 'Já que está aqui, dê uma palavrinha com a Duda. Ela está com um probleminha e não quer me contar.' },
          ],
        },
      },
      {
        id: 'nilo',
        todo: 'Leve o pacote do Seu Nilo, no píer',
        talk: {
          personId: 'folk-porto-4',
          lines: [{ speaker: 'Seu Nilo', text: 'Ora, minha linha de pesca nova! A Lina vende de tudo naquela loja. Diga a ela que o velho Nilo agradece.' }],
        },
      },
    ],
    finish: [{ speaker: 'Lina', text: 'Entregou as duas? Que rapidez! Toma, isto é pelo trabalho. E pode contar com um cafezinho sempre que passar aqui.' }],
    reward: { dp: 200, text: 'A Lina pagou 200 DP pelas entregas.' },
    afterQuote: '',
  },
  {
    id: 'recado-do-mar',
    title: 'O recado do mar',
    giverId: 'folk-porto-4',
    giverName: 'Seu Nilo',
    offer: 'O Tito, lá da Rota 1, diz que peixe bom é de lago. Vence ele num duelo e avisa que o mar mandou lembranças? Eu ia adorar ver a cara dele!',
    accepted: 'Ele fica na beira do lago, perto da ponte. Cuidado: de tanto esperar peixe, ele aprendeu a ter paciência.',
    waiting: 'E o Tito, já ouviu o recado? Ele fica perto da ponte, na Rota 1.',
    tasks: [
      { id: 'vencer', todo: 'Vença o Tito, na Rota 1', defeat: 'pescador-tito' },
      {
        id: 'recado',
        todo: 'Dê ao Tito o recado do Seu Nilo',
        after: 'vencer',
        talk: {
          personId: 'pescador-tito',
          lines: [
            { speaker: 'Tito', text: 'O mar mandou lembranças? Hahaha! Só pode ser coisa do Nilo. Foi ele quem me ensinou a pescar, sabia?' },
            { speaker: 'Tito', text: 'Entrega esta concha para ele. Achei no fundo do lago. Se tem concha aqui, o mar já passou por estas bandas. Ele ganhou essa!' },
          ],
        },
      },
    ],
    finish: [
      { speaker: 'Seu Nilo', text: 'Uma concha no lago?! Eu sabia! Há trinta anos eu digo que aquele lago já foi mar.' },
      { speaker: 'Seu Nilo', text: 'Fica com esta carta. Pesquei numa garrafa, faz tempo, e estava esperando o duelista certo.' },
    ],
    reward: { dp: 150, cardId: 60806437, text: 'Você recebeu Tartaruga Disco Voador e 150 DP.' },
    afterQuote: 'Deixo a concha na janela de casa. Quando venta, juro que dá para ouvir o lago reclamando.',
  },
  {
    id: 'cartas-da-duda',
    title: 'As cartas da Duda',
    giverId: 'folk-vizinha-2',
    giverName: 'Duda',
    offer: 'Não conta para a vovó? Eu estava treinando lá fora e o vento levou cinco cartas do meu deck! Você me ajuda a achar?',
    accepted: 'Oba! Acho que três ficaram aqui na vila. As outras duas voaram para a Rota 1. Elas brilham quando bate o sol!',
    waiting: 'Já achou minhas cartas? São três na vila e duas na Rota 1. Procura nos cantinhos!',
    tasks: [
      {
        id: 'cartas',
        todo: 'Ache as cartas perdidas na Vila Porto e na Rota 1',
        find: {
          itemName: 'Carta da Duda',
          spots: [
            { id: '1', zone: 'porto-inicial', x: 24, y: 12, text: 'Ela estava no meio do jardim da Rosa, entre as flores.' },
            { id: '2', zone: 'porto-inicial', x: 22, y: 19, text: 'Tem areia até na moldura, mas dá para limpar.' },
            { id: '3', zone: 'porto-inicial', x: 2, y: 8, text: 'O vento prendeu a carta aqui, na beira da mata.' },
            { id: '4', zone: 'rota-1', x: 3, y: 30, text: 'Por pouco ela não entrou na floresta.' },
            { id: '5', zone: 'rota-1', x: 24, y: 4, text: 'Esta voou longe! Atravessou o lago e subiu o barranco.' },
          ],
        },
      },
    ],
    finish: [
      { speaker: 'Duda', text: 'Uma, duas, três, quatro… cinco! Todas! Ninguém na vila é melhor que você. Não conta para o Léo que eu falei isso.' },
      { speaker: 'Duda', text: 'Toma, eu tenho duas iguais desta. Ele parece um docinho, mas ninguém consegue acabar com ele numa batalha!' },
    ],
    reward: { dp: 100, cardId: 31305911, text: 'Você recebeu Marshmallon e 100 DP.' },
    afterQuote: 'Agora eu só treino com a janela fechada. E adivinha? Ganhei da vovó ontem!',
  },
  {
    id: 'mapa-do-juca',
    title: 'O mapa do Juca',
    giverId: 'folk-porto-2',
    giverName: 'Juca',
    offer: 'Achei um mapa do tesouro no sótão! Só que a goteira apagou quase tudo e sobrou uma frase. Você procura comigo? A gente racha!',
    accepted: 'Diz assim: “Duas pedras vigiam a enseada. Durmo bem no meio delas.” A enseada fica na ponta leste da praia. Quando achar o lugar, fique em cima e aperte E para cavar!',
    waiting: '“Duas pedras vigiam a enseada. Durmo bem no meio delas.” É na ponta leste da praia. Fique em cima e aperte E para cavar!',
    tasks: [
      {
        id: 'cavar',
        todo: 'Cave entre as duas pedras da enseada, a leste da praia',
        find: {
          itemName: 'Caixinha enferrujada',
          spots: [{ id: '1', zone: 'porto-inicial', x: 38, y: 18, hidden: true, text: 'A areia estava mais fofa aqui. A caixinha é pequena, mas alguma coisa balança lá dentro!' }],
        },
      },
    ],
    finish: [
      { speaker: 'Juca', text: 'Abre, abre! Olha: uma carta, umas moedas e um bilhete: “Para quem teve paciência. J.” J de Juca? Mas eu não escrevi isso!' },
      { speaker: 'Juca', text: 'Ah, meu avô também era Juca… Fica com a carta. O bilhete eu guardo, pode ser?' },
    ],
    reward: { dp: 150, cardId: 2460565, text: 'Você recebeu Capitão Saqueador e 150 DP.' },
    afterQuote: 'Vou esconder uma caixinha também, para o meu neto achar. Mas não conta onde, hein?',
  },
  {
    id: 'convite-da-final',
    title: 'O convite de trinta anos',
    giverId: 'folk-cafe-1',
    giverName: 'Bento',
    offer: 'Está vendo a foto na parede? A final do torneio da vila: eu de um lado, a Dona Cida do outro. Escrevi um convite para ela tomar um café comigo. Nunca entreguei. Você leva?',
    accepted: 'Se ela rir, me conta. Se ela não rir… me conta também, mas devagar. A casa dela é a de pedra, a oeste da praça.',
    waiting: 'E então, ela riu? Pode falar. Eu aguento.',
    tasks: [
      {
        id: 'convite',
        todo: 'Leve o convite do Bento para a Dona Cida',
        talk: {
          personId: 'folk-vizinha-1',
          lines: [
            { speaker: 'Dona Cida', text: 'O papel está até amarelo! Trinta anos, e o café dele fica a dois minutos daqui. Que dupla de bobos nós somos.' },
            { speaker: 'Dona Cida', text: 'Diga que eu vou. Mas quero bolo de fubá com erva-doce, e erva-doce boa é a da Rosa. Se ele usar a de saquinho, eu percebo.' },
          ],
        },
      },
      {
        id: 'erva',
        todo: 'Peça erva-doce para a Rosa, perto do jardim',
        after: 'convite',
        talk: {
          personId: 'folk-porto-3',
          lines: [
            { speaker: 'Rosa', text: 'Para a Cida e o Bento? ATÉ QUE ENFIM! A vila inteira torce por esse café desde antes de eu chegar.' },
            { speaker: 'Rosa', text: 'Leva este maço, colhi hoje cedo. E diga ao Bento para pôr toalha na mesa. Ele nunca lembra da toalha.' },
          ],
        },
      },
    ],
    finish: [
      { speaker: 'Bento', text: 'Ela vem?! Eu passei trinta anos achando que ela não aparecia porque eu chorei quando perdi.' },
      { speaker: 'Bento', text: 'E era só porque ninguém tinha convidado. Vou assar o bolo. Passe aqui de tarde, que é a hora que ela gosta. Ah, e isto é seu!' },
    ],
    reward: { dp: 150, cardId: 78010363, text: 'Você recebeu Bruxa da Floresta Negra e 150 DP. A carta estava com o Bento desde a final.' },
    afterQuote: 'Ela vem de tarde e reclama do bolo. Pede dois pedaços. Nunca estive tão feliz com uma reclamação.',
  },
  {
    id: 'conchas-da-lua',
    title: 'As conchas da lua',
    giverId: 'folk-porto-6',
    giverName: 'Ana',
    offer: 'Você acredita em concha que acende? Eu vi, juro! Só que foi de noite, e a mamãe não me deixa ir à praia no escuro. Você pega três para mim?',
    accepted: 'Procure na areia, da pedra grande até a enseada. Mas só de noite! De dia elas ficam iguaizinhas às outras. Dá para esperar escurecer no café ou na sua cama.',
    waiting: 'Já escureceu? Elas só acendem de noite, na areia da praia. Dá para esperar no café ou na sua cama.',
    tasks: [
      {
        id: 'conchas',
        todo: 'De noite, ache as conchas que brilham na praia da vila',
        find: {
          itemName: 'Concha da lua',
          period: 'noite',
          look: 'concha',
          spots: [
            { id: '1', zone: 'porto-inicial', x: 8, y: 18, text: 'Ela brilha azul, bem fraquinho, e apaga quando você cobre com a mão.' },
            { id: '2', zone: 'porto-inicial', x: 27, y: 20, text: 'Estava na beira da água. Quando a onda encosta, ela acende mais forte.' },
            { id: '3', zone: 'porto-inicial', x: 43, y: 19, text: 'Esta pisca devagar, como se respondesse a alguma coisa lá no mar.' },
          ],
        },
      },
    ],
    finish: [
      { speaker: 'Ana', text: 'Elas acendem mesmo! Olha, quando eu junto as três, elas piscam na mesma hora! O Juca me deve um pedido de desculpas.' },
      { speaker: 'Ana', text: 'Toma, esta carta combina com você. Peguei emprestada do Juca. Para sempre.' },
    ],
    reward: { dp: 120, cardId: 23771716, text: 'Você recebeu Peixe de 7 Cores e 120 DP.' },
    afterQuote: 'Ponho as conchas na janela toda noite. Às vezes elas piscam sozinhas. Aí eu pisco a lanterna de volta.',
  },
  {
    id: 'ultimo-mapa',
    title: 'O último mapa',
    giverId: 'folk-praia-1',
    giverName: 'Teresa',
    needs: 'pedido/mapa-do-juca/fim',
    offer: 'Foi você que cavou com o meu Juca? Então talvez possa me ajudar. O último mapa do meu pai, ele mesmo rasgou em três. Escondeu os pedaços e nunca disse por quê.',
    accepted: 'Só achei este bilhete: “Um onde eu moro, na tábua que range, em frente ao relógio. Um onde a água entra na pedra. Um onde o vigia fazia fogo.”',
    waiting: '“Um onde eu moro, na tábua que range, em frente ao relógio. Um onde a água entra na pedra. Um onde o vigia fazia fogo.” O Mirante reabre com a sua primeira insígnia.',
    tasks: [
      {
        id: 'pedacos',
        todo: 'Ache os pedaços do mapa: na casa da Teresa, na gruta e no Mirante',
        find: {
          itemName: 'Pedaço do mapa',
          look: 'papel',
          spots: [
            { id: '1', zone: 'casa-praia', x: 5, y: 4, hidden: true, text: 'A tábua levanta fácil. Embaixo, dobrado em quatro, está o canto do mapa com o desenho da vila.' },
            { id: '2', zone: 'gruta-mare', x: 14, y: 5, text: 'Estava enrolado num pano encerado, seco como no primeiro dia. Só tem mar neste pedaço, e uma linha pontilhada.' },
            { id: '3', zone: 'mirante', x: 19, y: 5, text: 'Preso embaixo de uma pedra, ao lado da pedra do vigia. A linha pontilhada termina aqui, em um X.' },
          ],
        },
      },
    ],
    finish: [
      { speaker: 'Teresa', text: 'É a nossa costa. E esta linha sai da praia, vai mar adentro e para neste X. Só que aí não tem ilha, não tem pedra, não tem nada.' },
      { speaker: 'Teresa', text: 'Tem uma coisa escrita atrás: ‘Ela parou aqui e esperou. Não tive coragem de ir junto.’ Ela quem, pai?' },
      { speaker: 'Teresa', text: 'Acho que não vou saber nunca. Mas agora eu sei o que ele olhava da janela. Obrigada. Fica com a carta que estava no bolso do casaco dele.' },
    ],
    reward: { dp: 250, cardId: 85639257, text: 'Você recebeu Aqua Madoor e 250 DP.' },
    afterQuote: 'De noite, às vezes, eu também olho para lá. Nunca vi nada. Mas olho.',
  },
  {
    id: 'ensopado-da-cida',
    title: 'O ensopado da Dona Cida',
    giverId: 'folk-vizinha-1',
    giverName: 'Dona Cida',
    needs: ROD_FLAG,
    offer: 'Essa vara aí é do Nilo, não é? Então me faz um favor. A Duda anda enjoada da minha sopa, e eu queria fazer o ensopado de peixe da minha mãe. Você pesca para mim?',
    accepted: 'Preciso de uma corvina e de uma tainha. Se pescar mais, pode vender, que o Nilo separa os meus. E não deixe ele te empurrar sardinha!',
    waiting: 'Uma corvina e uma tainha, lembra? As duas nadam aqui no mar da vila. A panela já está separada.',
    tasks: [{ id: 'peixes', todo: 'Pesque uma corvina e uma tainha no mar da vila', fish: ['corvina', 'tainha'] }],
    finish: [
      { speaker: 'Dona Cida', text: 'Que beleza de peixe! O segredo é pôr o coentro só no fim. Minha mãe dizia que quem tem pressa come peixe triste.' },
      { speaker: 'Dona Cida', text: 'Separei um pote para você e outro para o Nilo, que nunca vai admitir que gosta. E leve esta carta: ele nada melhor que nós dois.' },
    ],
    reward: { dp: 120, cardId: 49003308, text: 'Você recebeu Gagagigo e 120 DP.' },
    afterQuote: 'A Duda repetiu três vezes o ensopado. Três! Agora ela quer aprender a pescar. Olha o que você foi arrumar.',
  },
];

const base = (q: QuestDef): string => `pedido/${q.id}`;
const has = (save: SaveData, flag: string): boolean => save.storyFlags.includes(flag);

export const startFlag = (q: QuestDef): string => base(q);
export const finishFlag = (q: QuestDef): string => `${base(q)}/fim`;
export const isStarted = (q: QuestDef, save: SaveData): boolean => has(save, startFlag(q));
export const isFinished = (q: QuestDef, save: SaveData): boolean => has(save, finishFlag(q));

const taskFlag = (q: QuestDef, t: QuestTask, spot?: QuestSpot): string => `${base(q)}/${t.id}${spot ? `/${spot.id}` : ''}`;

function isTaskDone(q: QuestDef, t: QuestTask, save: SaveData): boolean {
  if (t.defeat) return save.defeatedNpcs.includes(t.defeat);
  if (t.find) return t.find.spots.every((s) => has(save, taskFlag(q, t, s)));
  // Os peixes saem do balde na entrega
  if (t.fish) return isFinished(q, save) || t.fish.every((id) => (save.fish[id]?.held ?? 0) > 0);
  return has(save, taskFlag(q, t));
}

function isTaskOpen(q: QuestDef, t: QuestTask, save: SaveData): boolean {
  const previous = q.tasks.find((other) => other.id === t.after);
  return !isTaskDone(q, t, save) && (!previous || isTaskDone(q, previous, save));
}

const isRunning = (q: QuestDef, save: SaveData): boolean => isStarted(q, save) && !isFinished(q, save);

export type QuestTalk =
  | { kind: 'offer'; quest: QuestDef }
  | { kind: 'task'; quest: QuestDef; lines: QuestLine[]; flag: string }
  | { kind: 'finish'; quest: QuestDef };

/** O que esta pessoa tem a dizer sobre algum pedido agora; `null` se nada mudou. */
export function getQuestTalk(personId: string, save: SaveData): QuestTalk | null {
  if (!hasDuelDisk(save)) return null;
  const running = QUESTS.filter((q) => isRunning(q, save));
  for (const quest of running) {
    if (quest.giverId === personId && quest.tasks.every((t) => isTaskDone(quest, t, save))) return { kind: 'finish', quest };
    const task = quest.tasks.find((t) => t.talk?.personId === personId && isTaskOpen(quest, t, save));
    if (task?.talk) return { kind: 'task', quest, lines: task.talk.lines, flag: taskFlag(quest, task) };
  }
  const fresh = QUESTS.find((q) => q.giverId === personId && !isStarted(q, save) && (!q.needs || has(save, q.needs)));
  return fresh ? { kind: 'offer', quest: fresh } : null;
}

/** Peixes que os pedidos abertos esperam: não são vendidos. */
export const getWantedFish = (save: SaveData): string[] => QUESTS.filter((q) => isRunning(q, save)).flatMap((q) => q.tasks.flatMap((t) => t.fish ?? []));

/** Quem pediu ainda espera a ajuda. */
export const isQuestRunning = (personId: string, save: SaveData): boolean => QUESTS.some((q) => q.giverId === personId && isRunning(q, save));

/** Fala comum que muda com o pedido: esperando ou já resolvido. */
export function getQuestQuote(personId: string, save: SaveData): string | null {
  const mine = QUESTS.filter((q) => q.giverId === personId && isStarted(q, save));
  const quest = mine.find((q) => isRunning(q, save)) ?? mine[mine.length - 1];
  if (!quest) return null;
  return isFinished(quest, save) ? quest.afterQuote : quest.waiting;
}

export interface QuestPickup {
  spot: QuestSpot;
  flag: string;
  itemName: string;
  /** Quantas já terão sido achadas ao pegar esta; sem isso, é um achado único */
  count?: number;
  total?: number;
  /** Desenho no chão; sem isso, uma carta */
  look?: 'metal' | 'brilho' | 'concha' | 'papel';
}

/** O que está caído neste mapa, só para quem aceitou o pedido. */
export function getPickups(zone: string, save: SaveData): QuestPickup[] {
  return QUESTS.filter((q) => isRunning(q, save)).flatMap((q) =>
    q.tasks.flatMap((t) => {
      if (t.find?.period && t.find.period !== save.period) return [];
      const spots = t.find?.spots ?? [];
      const left = spots.filter((s) => !has(save, taskFlag(q, t, s)));
      return left
        .filter((s) => s.zone === zone)
        .map((spot) => ({
          spot,
          flag: taskFlag(q, t, spot),
          itemName: t.find!.itemName,
          look: t.find!.look,
          count: spots.length - left.length + 1,
          total: spots.length,
        }));
    }),
  );
}

export interface QuestEntry {
  title: string;
  giverName: string;
  finished: boolean;
  steps: { text: string; done: boolean }[];
}

/** Pedidos aceitos, os abertos primeiro. */
export function getQuestLog(save: SaveData): QuestEntry[] {
  return QUESTS.filter((q) => isStarted(q, save))
    .map((q) => {
      const finished = isFinished(q, save);
      const shown = q.tasks.filter((t) => isTaskDone(q, t, save) || isTaskOpen(q, t, save));
      const steps = shown.map((t) => {
        const found = t.find?.spots.filter((s) => has(save, taskFlag(q, t, s))).length;
        const inBucket = t.fish?.filter((id) => (save.fish[id]?.held ?? 0) > 0).length;
        if (t.fish && !finished) return { text: `${t.todo} (${inBucket} de ${t.fish.length})`, done: isTaskDone(q, t, save) };
        return { text: t.find && t.find.spots.length > 1 ? `${t.todo} (${found} de ${t.find.spots.length})` : t.todo, done: isTaskDone(q, t, save) };
      });
      if (q.tasks.every((t) => isTaskDone(q, t, save))) steps.push({ text: `Volte a falar com ${q.giverName}`, done: finished });
      return { title: q.title, giverName: q.giverName, finished, steps };
    })
    .sort((a, b) => Number(a.finished) - Number(b.finished));
}
