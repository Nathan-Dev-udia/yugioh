/**
 * O mistério das cartas antigas: achados no mapa, conversas da trama e registros do Diário.
 * Tudo aqui é opcional para quem só quer a Liga. Puro (sem DOM).
 * O andamento fica em `storyFlags`, com o prefixo `historia/`. História completa em `docs/HISTORIA.md`.
 */
import type { SaveData } from '../game/progress.ts';
import type { QuestLine, QuestPickup, QuestSpot } from './questData.ts';

const AUREL = 'professor-aurel';
const MET_AUREL = 'historia/aurel';
const PIECE = 'historia/peca-da-areia';
const PIECE_SHOWN = 'historia/peca-da-areia/mostrada';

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
];

interface LoreTalk {
  personId: string;
  /** Marcada ao conversar; a conversa acontece uma vez só */
  flag: string;
  /** Só depois destas marcas */
  needs?: string[];
  lines: QuestLine[];
}

/** Na ordem em que podem acontecer. */
export const LORE_TALKS: LoreTalk[] = [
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
];

const has = (save: SaveData, flag: string): boolean => save.storyFlags.includes(flag);

export function getLoreTalk(personId: string, save: SaveData): LoreTalk | null {
  return LORE_TALKS.find((t) => t.personId === personId && !has(save, t.flag) && (t.needs ?? []).every((f) => has(save, f))) ?? null;
}

/** Fala comum que muda com o que já aconteceu; a primeira que valer. */
const QUOTES: { personId: string; when: (save: SaveData) => boolean; text: string }[] = [
  { personId: AUREL, when: (s) => has(s, PIECE_SHOWN), text: 'Já virei a noite comparando o seu desenho com os meus livros. Nada! Não é maravilhoso?' },
  { personId: AUREL, when: (s) => has(s, MET_AUREL), text: 'Vou ficar mais uns dias. Na maré baixa, esta praia vive mostrando coisas novas.' },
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
];

/** Registros já encontrados, na ordem da viagem. */
export function getRecords(save: SaveData): RecordDef[] {
  return RECORDS.filter((r) => has(save, r.flag));
}
