/**
 * Boatos do Café Maresia. Puro (sem DOM).
 * Cada um aponta para algo que existe no jogo, sem entregar tudo. Os já ouvidos ficam em
 * `storyFlags`, com o prefixo `boato/`. Para criar outro, basta incluir em `RUMORS`.
 */
import type { SaveData } from '../game/progress.ts';

export interface RumorDef {
  id: string;
  /** Só circula quando isto vale; sem isso, sempre */
  when?: (save: SaveData) => boolean;
  text: string;
}

export const BENTO_ID = 'folk-cafe-1';

const has = (flag: string) => (s: SaveData): boolean => s.storyFlags.includes(flag);
const lacks = (flag: string) => (s: SaveData): boolean => !s.storyFlags.includes(flag);

/** Os mais novos primeiro */
export const RUMORS: RumorDef[] = [
  { id: 'orion', when: (s) => s.badges.length >= 8, text: 'Dizem que o Órion toma café sem açúcar antes de cada final. Não sei se ajuda, mas ninguém ganha dele faz tempo.' },
  { id: 'escavacoes', when: (s) => s.badges.length >= 4, text: 'Um fornecedor viu buracos novos em três estradas diferentes. Todos cavados de noite, todos do mesmo tamanho.' },
  { id: 'biblioteca', when: (s) => s.badges.length >= 1, text: 'Quem vai à Torre Arcana diz que a biblioteca de lá guarda até lista de barco. Vai ver a nossa vila está em alguma estante.' },
  { id: 'mirante', when: (s) => s.badges.length >= 1 && lacks('historia/mirante')(s), text: 'O Mirante reabriu. Tem uma pedra lá em cima, lisa de tanta gente sentar. Meu avô não deixava ninguém apagar as letras dela.' },
  { id: 'camara', when: has('historia/porta-da-gruta'), text: 'Uma noite dessas, vi uma lanterna entrar na gruta. Achei que era a Ana. No outro dia, ela disse que dormiu cedo.' },
  { id: 'desafios', text: 'A mesa do canto tem uns duelos já montados. O último foi aquele freguês da noite que arrumou. Ninguém terminou até hoje.' },
  { id: 'viajante', text: 'Tem um freguês que só vem de noite. Paga certinho, não diz o nome e senta sempre olhando para o mar.' },
  { id: 'conchas', when: lacks('pedido/conchas-da-lua/fim'), text: 'De noite, tem concha que brilha na nossa praia. De dia, você passa por cima e nem vê. Pergunte para a Ana.' },
  { id: 'icaro', when: (s) => !s.defeatedNpcs.includes('heroi-icaro'), text: 'Aquele rapaz de jaqueta vermelha, o Ícaro, junta dois monstros e tira um terceiro sabe-se lá de onde. Dizem que ele ensina o truque a quem ganha dele.' },
  { id: 'bau', when: (s) => s.storyFlags.includes('vara-de-pesca') && !s.storyFlags.includes('pesca/bau'), text: 'O Nilo e o avô do Juca tinham um baú no barco. Sumiu no mar faz anos. Se a sua linha pesar demais, não solte.' },
  { id: 'garrafa', when: lacks('historia/garrafa'), text: 'O Nilo jura que já pescou uma garrafa com carta dentro. Eu ria, até o dia em que ele me mostrou a rolha.' },
  { id: 'cida', when: (s) => !s.defeatedNpcs.includes('folk-vizinha-1'), text: 'Sabe a Dona Cida, tão calminha? Já foi campeã daqui. Dizem que ela só volta à quadra por quem já tiver uma insígnia.' },
  { id: 'nico', text: 'O Nico, lá da loja, dá prêmio para quem completa coleção. E troca repetida também, uma vez por dia.' },
  { id: 'gruta', when: lacks('historia/gruta'), text: 'A gruta da enseada tem desenho na parede. Gente antiga, viu? Bem mais antiga que a vila.' },
  { id: 'brilhos', text: 'Todo dia aparece alguma coisa perdida pelos cantos: moeda, carta… Quem anda olhando para o chão às vezes sai ganhando.' },
  { id: 'copa', text: 'O Seu Otto troca a regra da copa toda hora. Se o seu deck não valer, ele mesmo ajeita as cartas para você.' },
];

export const rumorFlag = (r: RumorDef): string => `boato/${r.id}`;

/** O próximo boato: primeiro um que o jogador não ouviu; depois eles se repetem em ordem. */
export function getRumor(save: SaveData, turn: number): RumorDef {
  const now = RUMORS.filter((r) => !r.when || r.when(save));
  return now.find((r) => !save.storyFlags.includes(rumorFlag(r))) ?? now[turn % now.length];
}

export const countRumors = (save: SaveData): number => RUMORS.filter((r) => save.storyFlags.includes(rumorFlag(r))).length;
