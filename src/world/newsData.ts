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
  { section: 'Região', title: 'Luz no Santuário do Eclipse apaga sem deixar danos', text: 'O Professor Aurel assumiu o erro e vai ajudar os Mestres a estudar as paredes. Os Fragmentos voltaram para as oito cidades.', when: beat('aurel-santuario') },
  { section: 'Liga', title: 'Oito insígnias: a Vila Porto vai ao Grande Torneio', text: 'Fazia muito tempo que ninguém daqui reunia as oito. A praça já escolheu onde pôr o telão.', when: (s) => s.badges.length >= 8 },
  { section: 'Região', title: 'Cratera Rubra treme e ninguém larga o café', text: 'Foi o terceiro tremor do mês. “Quando for sério, a gente corre”, explicou um morador.', when: (s) => s.badges.length >= 5 },
  { section: 'Região', title: 'Professor Aurel confirma: paga as escavações', text: '“É por uma boa causa”, disse ele na Cidadela de Ferro. Moradores pedem que ao menos tapem os buracos.', when: (s) => s.badges.length >= 4 },
  { section: 'Região', title: 'Biblioteca da Torre Arcana tranca os livros antigos', text: 'Um visitante tentou sair com documentos sem pedir. Para ler, agora é só com a Mestra Helena por perto.', when: (s) => s.badges.length >= 2 },
  { section: 'Vila', title: '{nome} leva a Copa dos Iniciantes', text: 'A final encheu a quadra. O Seu Otto, zelador, pediu só uma coisa: “Da próxima vez, limpem os pés”.', when: (s) => s.storyFlags.includes('torneio/iniciantes') },
  { section: 'Vila', title: 'Finalistas dividem um bolo, trinta anos depois', text: 'Dona Cida e Bento foram vistos de tarde no Café Maresia. “O bolo está quase bom”, avaliou ela.', when: (s) => s.storyFlags.includes('pedido/convite-da-final/fim') },
  { section: 'Vila', title: 'Dona Cida volta à quadra depois de trinta anos', text: 'A campeã do antigo torneio da vila perdeu para {nome} e saiu rindo. “Quero revanche antes do inverno.”', when: beat('folk-vizinha-1') },
  { section: 'Vila', title: 'Trilha do Mirante reabre com corrimão novo', text: 'O barranco cedeu no mês passado. Faltavam os ganchos de ferro, que chegaram do Bosque da Lâmina. O caminho começa na ponta leste da praia.', when: (s) => s.badges.length >= 1 },
  { section: 'Liga', title: 'Mestre Renan entrega a Insígnia da Lâmina a {nome}', text: '“Técnica limpa”, resumiu o Mestre. É a primeira insígnia da temporada para a Vila Porto.', when: beat('mestre-renan') },
  { section: 'Vila', title: 'Herói da Praça perde e promete voltar mais forte', text: 'Ícaro entregou a {nome} a carta que usa para juntar os seus Heróis. “Herói também divide”, declarou, de braços cruzados.', when: beat('heroi-icaro') },
  { section: 'Vila', title: 'Léo garante: “Eu estava só aquecendo”', text: 'Depois de perder para {nome}, ele ficou treinando sozinho na quadra até escurecer.', when: beat('novato-leo') },
  { section: 'Vila', title: 'Café Maresia serve boato quente e bolo frio', text: 'O café do Bento fica na rua da praia. Tem mesa para duelo, sofá e gente que só aparece de noite.' },
  { section: 'Vila', title: 'Loja da Lina ganha mesa de duelo', text: 'O tapete é novo e a disputa pelas cadeiras já começou. Os pacotes ficam nas estantes da entrada.' },
  { section: 'Vila', title: 'Pesquisador passa uns dias na Vila Porto', text: 'O Professor Aurel, conhecido por estudar ruínas, trocou os livros pelo píer. “Vim pelo mar e pelo peixe frito”, brincou.', when: (s) => s.badges.length < 3 },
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
  return `Sua campanha: ${save.wins} vitórias, ${save.losses} derrotas, ${save.draws > 0 ? `${save.draws} ${save.draws === 1 ? 'empate' : 'empates'}, ` : ''}${beaten} de ${ALL_NPCS.length} duelistas vencidos.`;
}
