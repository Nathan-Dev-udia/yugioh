/**
 * Aparência LPC dos personagens do mapa. Puro (sem DOM).
 */
import { DEFAULT_APPEARANCE, type Appearance } from '../character/appearance.ts';

const look = (parts: Partial<Appearance>): Appearance => ({ ...DEFAULT_APPEARANCE, jacket: 'nenhum', ...parts });

// Quem aparece em mais de uma cidade usa um id por lugar
const LEO = look({ skin: 'rosada', hair: 'baguncado', hairColor: 'castanho', top: 'camiseta', topColor: 'verde', legs: 'bermuda', legsColor: 'marrom', shoesColor: 'branco' });
const AUREL = look({ skin: 'clara', hair: 'cortina', hairColor: 'prata', top: 'camisa', topColor: 'branco', jacket: 'jaqueta', jacketColor: 'marrom', legsColor: 'cinza', shoes: 'botas', shoesColor: 'marrom', accessory: 'oculos' });

const JUCA = look({ skin: 'dourada', hair: 'baguncado', hairColor: 'preto', top: 'camiseta', topColor: 'vermelho', legs: 'bermuda', legsColor: 'azul', shoesColor: 'branco' });
const TONHO = look({ skin: 'marrom', hair: 'cacheado', hairColor: 'cinza', top: 'camiseta', topColor: 'branco', jacket: 'colete', jacketColor: 'laranja', legsColor: 'azul', shoes: 'botas', shoesColor: 'marrom' });

export const NPC_APPEARANCES: Record<string, Appearance> = {
  // Lina
  shop: look({ body: 'female', skin: 'clara', hair: 'chanel', hairColor: 'castanho', top: 'camisa', topColor: 'branco', jacket: 'colete', jacketColor: 'azul', legs: 'saia', legsColor: 'marinho', shoesColor: 'marrom' }),
  'novato-leo': LEO,
  'heroi-icaro': look({ skin: 'dourada', hair: 'espetado', hairColor: 'castanho', top: 'camiseta', topColor: 'amarelo', jacket: 'jaqueta', jacketColor: 'vermelho', legs: 'calca', legsColor: 'marinho', shoes: 'botas', shoesColor: 'vermelho', accessory: 'faixa', accessoryColor: 'azul' }),
  'leo-semifinal': LEO,
  'pescador-tito': look({ skin: 'morena', hair: 'dread-curto', hairColor: 'preto', top: 'camiseta', topColor: 'amarelo', jacket: 'colete', jacketColor: 'marrom', legs: 'dobrada', legsColor: 'azul', shoes: 'botas', shoesColor: 'preto' }),
  'aprendiz-nara': look({ body: 'female', skin: 'dourada', hair: 'rabo', hairColor: 'ruivo', top: 'gola-v', topColor: 'branco', legs: 'calca', legsColor: 'verde', shoes: 'botas', shoesColor: 'marrom', accessory: 'faixa', accessoryColor: 'verde' }),
  'mestre-renan': look({ skin: 'dourada', hair: 'cortina', hairColor: 'verde', top: 'gola-v', topColor: 'verde', legsColor: 'marrom', shoes: 'botas', shoesColor: 'marrom', accessory: 'faixa', accessoryColor: 'amarelo' }),
  'cacador-vulto': look({ skin: 'clara', hair: 'raspado', hairColor: 'roxo', top: 'manga-longa', topColor: 'preto', legsColor: 'preto', shoes: 'botas', shoesColor: 'preto', accessory: 'bandana', accessoryColor: 'roxo' }),
  'mestre-helena': look({ body: 'female', skin: 'rosada', hair: 'longo', hairColor: 'roxo', top: 'gola-v', topColor: 'roxo', legs: 'saia', legsColor: 'preto', shoes: 'botas', shoesColor: 'roxo', accessory: 'oculos' }),
  'mestre-kaio': look({ skin: 'morena', hair: 'espetado', hairColor: 'ruivo', topColor: 'preto', jacket: 'jaqueta', jacketColor: 'laranja', legsColor: 'preto', shoes: 'botas', shoesColor: 'marrom' }),
  'mestre-bruno': look({ skin: 'marrom', hair: 'raspado', hairColor: 'preto', top: 'camisa', topColor: 'cinza', legs: 'dobrada', legsColor: 'marinho', shoes: 'botas', shoesColor: 'preto', accessory: 'oculos' }),
  'mestre-marina': look({ body: 'female', skin: 'morena', hair: 'ondulado', hairColor: 'azul', top: 'camiseta', topColor: 'branco', jacket: 'colete', jacketColor: 'azul', legs: 'bermuda', legsColor: 'azul', shoesColor: 'branco' }),
  'cacador-elite': look({ skin: 'clara', hair: 'cortina', hairColor: 'vermelho', topColor: 'vermelho', jacket: 'jaqueta', jacketColor: 'preto', legsColor: 'preto', shoes: 'botas', shoesColor: 'vermelho' }),
  'mestre-dante': look({ skin: 'escura', hair: 'dread-longo', hairColor: 'vermelho', top: 'gola-v', topColor: 'vermelho', legsColor: 'preto', shoes: 'botas', shoesColor: 'laranja' }),
  'mestre-sofia': look({ body: 'female', skin: 'dourada', hair: 'meio-preso', hairColor: 'loiro', top: 'manga-longa', topColor: 'amarelo', legs: 'saia', legsColor: 'branco', shoesColor: 'amarelo' }),
  'mestre-malik': look({ skin: 'marrom', hair: 'trancado', hairColor: 'preto', topColor: 'amarelo', jacket: 'jaqueta', jacketColor: 'roxo', legsColor: 'preto', shoes: 'botas', shoesColor: 'roxo' }),
  'campeao-orion': look({ skin: 'clara', hair: 'espetado', hairColor: 'prata', top: 'camisa', topColor: 'branco', jacket: 'jaqueta', jacketColor: 'marinho', legsColor: 'marinho', shoes: 'botas', shoesColor: 'amarelo' }),

  'professor-aurel': AUREL,
  'aurel-cidadela': AUREL,
  'aurel-santuario': AUREL,

  // Figurantes das cidades (id do morador em townMaps.ts)
  'folk-porto-1': look({ body: 'female', skin: 'marrom', hair: 'cachos-longos', hairColor: 'preto', top: 'camiseta', topColor: 'amarelo', legs: 'bermuda', legsColor: 'marinho', shoesColor: 'branco' }),
  'folk-porto-2': JUCA,
  'juca-torre': JUCA,
  'folk-porto-7': TONHO,
  'folk-mirante-1': TONHO,
  'folk-porto-3': look({ body: 'female', skin: 'morena', hair: 'rabo', hairColor: 'castanho', top: 'camisa', topColor: 'branco', jacket: 'colete', jacketColor: 'verde', legs: 'dobrada', legsColor: 'marrom', shoes: 'botas', shoesColor: 'marrom', accessory: 'bandana', accessoryColor: 'amarelo' }),
  'folk-porto-4': look({ skin: 'marrom', hair: 'raspado', hairColor: 'prata', top: 'manga-longa', topColor: 'marinho', legs: 'dobrada', legsColor: 'cinza', shoes: 'botas', shoesColor: 'preto' }),
  'folk-porto-5': look({ skin: 'dourada', hair: 'raspado', hairColor: 'prata', top: 'camisa', topColor: 'verde', legsColor: 'marrom', shoes: 'botas', shoesColor: 'preto' }),
  'folk-porto-6': look({ body: 'female', skin: 'morena', hair: 'ondulado', hairColor: 'preto', top: 'camiseta', topColor: 'laranja', legs: 'bermuda', legsColor: 'azul', shoesColor: 'branco', accessory: 'faixa', accessoryColor: 'amarelo' }),
  'folk-vizinha-1': look({ body: 'female', skin: 'rosada', hair: 'meio-preso', hairColor: 'prata', top: 'manga-longa', topColor: 'roxo', legs: 'saia', legsColor: 'marrom', shoesColor: 'preto', accessory: 'oculos' }),
  'folk-vizinha-2': look({ body: 'female', skin: 'rosada', hair: 'cachos-longos', hairColor: 'ruivo', top: 'camiseta', topColor: 'laranja', legs: 'bermuda', legsColor: 'marinho', shoesColor: 'vermelho' }),
  'folk-cafe-1': look({ skin: 'morena', hair: 'cortina', hairColor: 'prata', top: 'camisa', topColor: 'branco', jacket: 'colete', jacketColor: 'marrom', legsColor: 'preto', shoesColor: 'marrom' }),
  'folk-cafe-2': look({ skin: 'escura', hair: 'dread-curto', hairColor: 'preto', top: 'gola-v', topColor: 'azul', legs: 'dobrada', legsColor: 'cinza', shoesColor: 'branco' }),
  'folk-cafe-3': look({ body: 'female', skin: 'clara', hair: 'chanel', hairColor: 'vermelho', top: 'camiseta', topColor: 'preto', jacket: 'colete', jacketColor: 'roxo', legs: 'calca', legsColor: 'marinho', shoes: 'botas', shoesColor: 'preto' }),
  'folk-cafe-4': look({ skin: 'marrom', hair: 'longo', hairColor: 'prata', top: 'manga-longa', topColor: 'cinza', jacket: 'jaqueta', jacketColor: 'marinho', legsColor: 'preto', shoes: 'botas', shoesColor: 'preto' }),
  'folk-praia-1': look({ body: 'female', skin: 'dourada', hair: 'meio-preso', hairColor: 'preto', top: 'camisa', topColor: 'azul', legs: 'saia', legsColor: 'vermelho', shoesColor: 'marrom' }),
  'folk-loja-1': look({ skin: 'dourada', hair: 'cacheado', hairColor: 'preto', top: 'camiseta', topColor: 'vermelho', jacket: 'colete', jacketColor: 'marinho', legs: 'dobrada', legsColor: 'cinza', shoesColor: 'branco', accessory: 'oculos' }),
  'folk-floresta-1': look({ skin: 'clara', hair: 'cacheado', hairColor: 'loiro', top: 'camisa', topColor: 'marrom', legs: 'bermuda', legsColor: 'verde', shoes: 'botas', shoesColor: 'marrom', accessory: 'faixa', accessoryColor: 'vermelho' }),
  'folk-floresta-2': look({ body: 'female', skin: 'escura', hair: 'meio-preso', hairColor: 'preto', top: 'camiseta', topColor: 'cinza', jacket: 'colete', jacketColor: 'marrom', legs: 'calca', legsColor: 'preto', shoes: 'botas', shoesColor: 'marrom', accessory: 'bandana', accessoryColor: 'vermelho' }),
  'folk-rota-1': look({ skin: 'rosada', hair: 'baguncado', hairColor: 'loiro', top: 'manga-longa', topColor: 'laranja', legs: 'dobrada', legsColor: 'marrom', shoes: 'botas', shoesColor: 'marrom' }),
  'folk-torre-1': look({ body: 'female', skin: 'rosada', hair: 'medio', hairColor: 'preto', top: 'manga-longa', topColor: 'roxo', legs: 'saia', legsColor: 'cinza', shoesColor: 'preto' }),
  'folk-pico-1': look({ skin: 'morena', hair: 'raspado', hairColor: 'castanho', top: 'gola-v', topColor: 'laranja', legsColor: 'cinza', shoes: 'botas', shoesColor: 'marrom', accessory: 'bandana', accessoryColor: 'azul' }),
  'folk-cidadela-1': look({ body: 'female', skin: 'escura', hair: 'trancado', hairColor: 'preto', top: 'polo', topColor: 'laranja', legs: 'dobrada', legsColor: 'cinza', shoes: 'botas', shoesColor: 'preto', accessory: 'oculos' }),
  'folk-mares-1': look({ skin: 'dourada', hair: 'dread-curto', hairColor: 'castanho', top: 'manga-longa', topColor: 'branco', legs: 'dobrada', legsColor: 'azul', shoesColor: 'marrom', accessory: 'bandana', accessoryColor: 'marinho' }),
  'folk-cratera-1': look({ body: 'female', skin: 'dourada', hair: 'meio-preso', hairColor: 'ruivo', top: 'camisa', topColor: 'cinza', legsColor: 'marrom', shoes: 'botas', shoesColor: 'marrom' }),
  'folk-ruinas-1': look({ skin: 'rosada', hair: 'cortina', hairColor: 'castanho', top: 'camisa', topColor: 'branco', jacket: 'colete', jacketColor: 'marrom', legsColor: 'marrom', shoes: 'botas', shoesColor: 'preto', accessory: 'oculos' }),
  'folk-santuario-1': look({ skin: 'escura', hair: 'nenhum', top: 'manga-longa', topColor: 'amarelo', legsColor: 'branco', shoes: 'botas', shoesColor: 'marrom' }),
  'folk-ilha-1': look({ body: 'female', skin: 'clara', hair: 'longo', hairColor: 'prata', top: 'camisa', topColor: 'branco', jacket: 'jaqueta', jacketColor: 'preto', legs: 'saia', legsColor: 'preto', shoesColor: 'preto' }),
};
