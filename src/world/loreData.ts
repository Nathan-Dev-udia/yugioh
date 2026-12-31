/**
 * O mistério das cartas antigas: achados no mapa, conversas da trama e registros do Diário.
 * Tudo aqui é opcional para quem só quer a Liga. Puro (sem DOM).
 * O andamento fica em `storyFlags`, com o prefixo `historia/`. História completa em `docs/HISTORIA.md`.
 */
import type { SaveData } from '../game/progress.ts';
import { BOTTLE_FLAG, CHEST_FLAG, ROD_FLAG } from './fishData.ts';
import type { QuestLine, QuestPickup, QuestSpot } from './questData.ts';

const AUREL = 'professor-aurel';
const MET_AUREL = 'historia/aurel';
const PIECE = 'historia/peca-da-areia';
const PIECE_SHOWN = 'historia/peca-da-areia/mostrada';
const JUCA_MET = 'historia/juca-na-torre';
const STONE = 'historia/pedra-do-bosque';

/** Coisas antigas caídas pelo mundo; não dependem de nenhum pedido. */
export const RELICS: { flag: string; itemName: string; spot: QuestSpot }[] = [
  {
    flag: PIECE,
    itemName: 'Peça de metal',
    spot: {
      id: 'peca',
      zone: 'porto-inicial',
      x: 7,
      y: 19,
      text: 'Estava enterrada na areia. É pesada, muito velha e tem um desenho gravado: um retângulo com uma criatura dentro. Parece… uma carta?',
    },
  },
  {
    flag: STONE,
    itemName: 'Lasca de pedra',
    spot: {
      id: 'pedra',
      zone: 'floresta-lamina',
      x: 24,
      y: 27,
      text: 'Estava na terra remexida, ao lado de um buraco recente. Tem parte de um desenho gravado: um retângulo com uma criatura dentro.',
    },
  },
];

interface LoreTalk {
  personId: string;
  /** Marcada ao conversar; a conversa acontece uma vez só */
  flag: string;
  /** Só depois destas marcas */
  needs?: string[];
  lines: QuestLine[];
  /** Item entregue no fim da conversa */
  gift?: { title: string; text: string; cardId?: number };
}

/** Na ordem em que podem acontecer. */
export const LORE_TALKS: LoreTalk[] = [
  {
    personId: 'folk-porto-4',
    flag: ROD_FLAG,
    needs: ['pedido/recado-do-mar/fim'],
    lines: [
      { speaker: 'Seu Nilo', text: 'Sabe, minhas costas já não gostam de vara comprida. Esta aqui está parada faz tempo. Quer ficar com ela?' },
      { speaker: 'Seu Nilo', text: 'É fácil: jogue a linha e espere. A boia treme? Calma. A boia afundou? Aí sim, puxa! E o que você não quiser, eu compro.' },
    ],
    gift: { title: 'Vara de Pesca', text: 'Fique de frente para o mar e aperte E para pescar. Os peixes vão para o Diário e o Seu Nilo compra o que estiver no balde.' },
  },
  {
    personId: AUREL,
    flag: MET_AUREL,
    lines: [
      { speaker: 'Professor Aurel', text: 'Bonito, não é? O mar guarda tudo, mas às vezes devolve alguma coisa. Ah, perdão! Aurel. Estudo coisas velhas que ninguém mais procura.' },
      { speaker: 'Professor Aurel', text: 'Você vai entrar para a Liga? Que maravilha! Então repare nos lugares por onde passar. As pessoas olham tanto para as cartas que esquecem de perguntar de onde elas vieram.' },
    ],
  },
  {
    personId: AUREL,
    flag: PIECE_SHOWN,
    needs: [MET_AUREL, PIECE],
    lines: [
      { speaker: 'Professor Aurel', text: 'Posso ver isso? Na areia, você disse… Este desenho é muito mais velho que a vila. Mais velho que a própria Liga!' },
      { speaker: 'Professor Aurel', text: 'Não sei o que é. E olha que faz tempo que eu não digo essa frase! Deixe-me só copiar o desenho no caderno.' },
      { speaker: 'Professor Aurel', text: 'Pronto. Fique com ela, foi você quem achou. Se encontrar outro símbolo parecido, eu adoraria saber.' },
    ],
  },
  {
    personId: 'juca-torre',
    flag: JUCA_MET,
    needs: ['pedido/mapa-do-juca/fim'],
    lines: [
      { speaker: 'Juca', text: 'Você por aqui?! Vim atrás do meu avô. Quer dizer, do nome dele. A Sara disse que a biblioteca guarda até lista de barco!' },
      { speaker: 'Juca', text: 'E achei! “Juca, pescador. Desenha mapas para quem pede com educação.” Uma página inteira só dele! Se você não tivesse cavado aquele buraco, eu nunca teria vindo.' },
    ],
    gift: { title: 'Sangan', cardId: 26202165, text: 'O Juca achou esta carta marcando a página do avô. A Sara deixou, e ele quer que fique com você.' },
  },
  {
    personId: 'aurel-cidadela',
    flag: PIECE_SHOWN,
    needs: [PIECE],
    lines: [
      { speaker: 'Professor Aurel', text: 'Espere. Isso aí na sua mão veio da praia da Vila Porto? Eu passei dias naquele píer e não achei nada!' },
      { speaker: 'Professor Aurel', text: 'Deixe-me copiar o desenho… Pronto. É sua, guarde bem. Você tem um olho melhor que o de toda a minha equipe.' },
    ],
  },
];

const has = (save: SaveData, flag: string): boolean => save.storyFlags.includes(flag);

export function getLoreTalk(personId: string, save: SaveData): LoreTalk | null {
  return LORE_TALKS.find((t) => t.personId === personId && !has(save, t.flag) && (t.needs ?? []).every((f) => has(save, f))) ?? null;
}

/** Depois de achar o tesouro, o Juca passa um tempo na Torre Arcana. */
export const isJucaAway = (s: Pick<SaveData, 'storyFlags' | 'badges'>): boolean =>
  s.storyFlags.includes('pedido/mapa-do-juca/fim') && s.badges.length >= 1 && s.badges.length <= 2;

/** Fala comum que muda com o que já aconteceu; a primeira que valer. */
const QUOTES: { personId: string; when: (save: SaveData) => boolean; text: string }[] = [
  { personId: AUREL, when: (s) => has(s, 'historia/camara'), text: 'Uma câmara embaixo da vila? E eu aqui, olhando para o mar! Não mexa em nada. Quer dizer… você já mexeu, não foi?' },
  { personId: 'folk-porto-3', when: isJucaAway, text: 'O Juca foi atrás da história do avô, lá na Torre Arcana. Levou o mapa, dois sanduíches e esqueceu o sapato.' },
  { personId: 'folk-porto-2', when: (s) => has(s, JUCA_MET), text: 'Copiei da biblioteca a página que fala do meu avô. Está na parede do quarto, do lado do mapa.' },
  { personId: 'juca-torre', when: (s) => has(s, JUCA_MET), text: 'Vou ficar mais uns dias copiando a página. Minha letra é feia, então vai demorar.' },
  { personId: 'folk-vizinha-2', when: (s) => s.defeatedNpcs.includes('folk-vizinha-1'), text: 'Você ganhou da vovó?! Ela passou o jantar inteiro refazendo a última jogada com as batatas.' },
  { personId: 'folk-vizinha-2', when: (s) => has(s, 'torneio/iniciantes'), text: 'Você ganhou a copa! Ano que vem eu treino com você e ganho de você. Combinado?' },
  { personId: 'folk-porto-3', when: (s) => has(s, 'torneio/iniciantes'), text: 'Eu vi a final da copa em pé no banco! Quase derrubei a barraca de flores.' },
  { personId: 'folk-porto-6', when: (s) => has(s, 'historia/porta-da-gruta'), text: 'A porta abriu?! Eu ouvi o barulho daqui! Vou ter que pedir desculpas para o meu irmão.' },
  { personId: 'folk-porto-2', when: (s) => s.defeatedNpcs.includes('heroi-icaro'), text: 'Você ganhou do Ícaro?! Ele treina a pose de herói no espelho da loja. Eu vi. Duas vezes.' },
  { personId: 'folk-porto-1', when: (s) => s.defeatedNpcs.includes('novato-leo'), text: 'Viu um brilhinho no chão? Pode pegar! Todo dia aparece alguma coisa nova pelos cantos.' },
  { personId: AUREL, when: (s) => has(s, PIECE_SHOWN), text: 'Já virei a noite comparando o seu desenho com os meus livros. Nada! Não é maravilhoso?' },
  { personId: AUREL, when: (s) => has(s, MET_AUREL), text: 'Vou ficar mais uns dias. Na maré baixa, esta praia vive mostrando coisas novas.' },
  { personId: 'folk-porto-4', when: (s) => has(s, CHEST_FLAG), text: 'J e N? Juca e Nilo! O velho jurava que tinha perdido o nosso baú no mar. Fica com o que tinha dentro. Só me deixa olhar a tampa de vez em quando.' },
  { personId: 'folk-porto-4', when: (s) => has(s, ROD_FLAG), text: 'E aí, o mar está de bom humor hoje? Se o balde pesar, traz para cá que eu compro.' },
  { personId: 'folk-torre-1', when: (s) => s.defeatedNpcs.includes('cacador-vulto'), text: 'Os documentos voltaram para a estante, em ordem alfabética! Se quiser ler, é só lavar as mãos antes.' },
  { personId: 'folk-santuario-1', when: (s) => s.defeatedNpcs.includes('aurel-santuario'), text: 'Agora a gente sabe para que servem as oito marcas. E vai escrever bem grande, para ninguém esquecer de novo.' },
  { personId: 'folk-santuario-1', when: (s) => s.badges.length >= 8, text: 'As oito marcas acenderam todas de uma vez! Eu só guardo a parede, não sei apagar isso. Ajude o Professor, por favor!' },
  { personId: 'novato-leo', when: (s) => has(s, 'torneio/iniciantes') && s.badges.length === 0, text: 'Campeão da quadra e ainda vem me procurar? Tá querendo humilhar! Bora, mais uma.' },
  { personId: 'novato-leo', when: (s) => s.badges.includes('lamina'), text: 'Você ganhou do Mestre Renan?! E veio me contar mesmo! Tá, agora eu preciso alcançar você. Mais um duelo, vai!' },
];

export function getLoreQuote(personId: string, save: SaveData): string | null {
  return QUOTES.find((q) => q.personId === personId && q.when(save))?.text ?? null;
}

export function getRelicPickups(zone: string, save: SaveData): QuestPickup[] {
  return RELICS.filter((r) => r.spot.zone === zone && !has(save, r.flag)).map((r) => ({ ...r, look: 'metal' }));
}

interface RecordDef {
  flag: string;
  region: string;
  title: string;
  text: string;
}

export const RECORDS: RecordDef[] = [
  {
    flag: PIECE,
    region: 'Vila Porto',
    title: 'A peça da areia',
    text: 'Metal escuro, do tamanho da palma da mão. Um dos lados está quebrado, como se faltasse um pedaço. A criatura gravada não lembra nenhuma carta conhecida.',
  },
  {
    flag: PIECE_SHOWN,
    region: 'Vila Porto',
    title: 'Anotação do Professor Aurel',
    text: '“Praia da Vila Porto. Traço firme, sem erro: quem gravou isto já tinha feito muitos outros. Onde estão os outros?”',
  },
  {
    flag: BOTTLE_FLAG,
    region: 'Vila Porto',
    title: 'Bilhete na garrafa',
    text: '“Terceira noite sem estrela. Uma luz andou na frente do barco até a praia, e ninguém remava nela. Meu avô a chamava pelo nome. Eu esqueci o nome, e ela não veio mais.”',
  },
  {
    flag: 'pedido/ultimo-mapa/fim',
    region: 'Vila Porto',
    title: 'O último mapa do velho Juca',
    text: '“Ela parou aqui e esperou. Não tive coragem de ir junto.” A linha sai da praia e termina em mar aberto, onde nenhum outro mapa mostra coisa alguma.',
  },
  {
    flag: 'historia/gruta',
    region: 'Vila Porto',
    title: 'Os desenhos da gruta',
    text: 'Uma ave e um barco, cada um no seu retângulo. O barco leva oito pessoas, e nenhuma delas olha para trás.',
  },
  {
    flag: 'historia/camara',
    region: 'Vila Porto',
    title: 'A pedra da câmara',
    text: 'Oito marcas no chão apontam para fora, como caminhos. Alguém abriu esta sala há pouco tempo, deixou uma carta e fechou tudo de novo.',
  },
  {
    flag: 'historia/mirante',
    region: 'Vila Porto',
    title: 'A pedra do vigia',
    text: '“Noite sem estrela, fogo aceso. Três vezes a luz respondeu, lá do mar. Na quarta, veio até a praia.” As marcas de fuligem são tão velhas quanto as letras.',
  },
  {
    flag: STONE,
    region: 'Bosque da Lâmina',
    title: 'A lasca do bosque',
    text: 'Pedra comum, desenho incomum: um retângulo com uma criatura dentro. Quem cavou ali procurava isto ou deixou para trás por pressa.',
  },
  {
    flag: 'torre-simbolos',
    region: 'Torre Arcana',
    title: 'Cópias da biblioteca',
    text: '“Deserto, montanha e mar. Três povos que nunca se viram gravaram o mesmo retângulo. Só a criatura muda.” Anotação da Mestra Helena.',
  },
  {
    flag: 'ruinas-povo-antigo',
    region: 'Ruínas Douradas',
    title: 'A parede da chave',
    text: '“Fechamos por fora. Oito mãos levaram oito pedaços para oito caminhos.” A última linha está riscada, como se alguém tivesse mudado de ideia.',
  },
  {
    flag: 'santuario-fim',
    region: 'Santuário do Eclipse',
    title: 'Inscrição do Santuário',
    text: '“Quando o último duelista esquecer nossos nomes, as portas permanecerão fechadas.” Ninguém sabe se é uma promessa ou um aviso.',
  },
];

/** Registros já encontrados, na ordem da viagem. */
export function getRecords(save: SaveData): RecordDef[] {
  return RECORDS.filter((r) => has(save, r.flag));
}
