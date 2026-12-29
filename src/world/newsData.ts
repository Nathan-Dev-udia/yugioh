/**
 * Notícias do computador de casa: mudam conforme o jogador avança. Puro (sem DOM).
 */
import { ALL_NPCS } from '../duel/npcs.ts';
import type { SaveData } from '../game/progress.ts';

export interface NewsItem {
  section: string;
  title: string;
  text: string;
}

interface NewsRule extends NewsItem {
  /** Sem isso, vale desde o começo */
  when?: (save: SaveData) => boolean;
}

const beat = (npcId: string) => (save: SaveData): boolean => save.defeatedNpcs.includes(npcId);

/** Da mais nova para a mais antiga; `{nome}` vira o nome do jogador. */
const NEWS: NewsRule[] = [
  { section: 'Liga', title: '{nome} vence Órion e a Liga tem novo título', text: 'A Ilha do Grande Torneio parou para ver. Na Vila Porto teve buzina até tarde.', when: beat('campeao-orion') },
  { section: 'Liga', title: 'Oito insígnias: a Vila Porto vai ao Grande Torneio', text: 'Fazia muito tempo que ninguém daqui reunia as oito. A praça já escolheu onde pôr o telão.', when: (s) => s.badges.length >= 8 },
  { section: 'Região', title: 'Encapuzados são vistos na Cratera Rubra', text: 'Moradores contam que o grupo perguntava por fragmentos. A Liga pede atenção nas estradas.', when: (s) => s.badges.length >= 5 },
  { section: 'Região', title: 'Mais cartas raras somem no interior', text: 'Já são três cidades com o mesmo relato. Quem tiver pistas deve procurar um Mestre de Arena.', when: (s) => s.badges.length >= 2 },
  { section: 'Liga', title: 'Mestre Renan entrega a Insígnia da Lâmina a {nome}', text: '“Técnica limpa”, resumiu o Mestre. É a primeira insígnia da temporada para a Vila Porto.', when: beat('mestre-renan') },
  { section: 'Vila', title: 'Léo garante: “Eu estava só aquecendo”', text: 'Depois de perder para {nome}, ele foi visto treinando sozinho perto da praça.', when: beat('novato-leo') },
  { section: 'Vila', title: 'Loja da Lina ganha mesa de duelo', text: 'O tapete é novo e a disputa pelas cadeiras já começou. Os pacotes ficam nas estantes da entrada.' },
  { section: 'Vila', title: 'Pesquisador passa uns dias na Vila Porto', text: 'O Professor Aurel, conhecido por estudar ruínas, trocou os livros pelo píer. “Vim pelo mar e pelo peixe frito”, brincou.' },
  { section: 'Liga', title: 'Abertas as inscrições para a Liga dos Duelos', text: 'São oito Mestres e oito insígnias. O primeiro desafio fica no Bosque da Lâmina, ao norte pela Rota 1.' },
  { section: 'Tempo', title: 'Sol na Vila e vento bom no píer', text: 'Mar calmo o dia todo. Na Trilha da Brisa, leve água e um deck de confiança.' },
];

export function getNews(save: SaveData, max = 4): NewsItem[] {
  const name = save.player?.name ?? 'Duelista';
  return NEWS.filter((n) => !n.when || n.when(save))
    .slice(0, max)
    .map(({ section, title, text }) => ({
      section,
      title: title.replaceAll('{nome}', name),
      text: text.replaceAll('{nome}', name),
    }));
}

/** Linha de placar no rodapé do jornal */
export function getStandings(save: SaveData): string {
  const beaten = ALL_NPCS.filter((n) => save.defeatedNpcs.includes(n.id)).length;
  return `Sua campanha: ${save.wins} vitórias, ${save.losses} derrotas, ${beaten} de ${ALL_NPCS.length} duelistas vencidos.`;
}
