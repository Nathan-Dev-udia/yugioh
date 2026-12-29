/**
 * Acessórios cosméticos da Loja (Capas/Versos de Carta e Tapetes de Duelo).
 * Puro (sem dependência de DOM) — compatível com `node --experimental-strip-types`.
 */

export interface CardSleeveDef {
  id: string;
  name: string;
  description: string;
  priceDp: number;
  accentColor: string;
  previewGradient: string;
  badgeIcon: string;
  usesDefaultBack?: boolean;
  /** Não se compra: diz onde se ganha */
  prizeOf?: string;
}

export interface PlaymatDef {
  id: string;
  name: string;
  description: string;
  priceDp: number;
  accentColor: string;
  previewGradient: string;
  badgeIcon: string;
  /** Não se compra: diz onde se ganha */
  prizeOf?: string;
}

export const CARD_SLEEVES: CardSleeveDef[] = [
  {
    id: 'classic',
    name: 'Verso Clássico',
    description: 'O tradicional verso espiral marrom e dourado dos duelistas clássicos.',
    priceDp: 0,
    accentColor: '#c4962c',
    previewGradient: 'linear-gradient(145deg, #5d3d28 0%, #28170d 55%, #7a5230 100%)',
    badgeIcon: '✦',
    usesDefaultBack: true,
  },
  {
    id: 'dark-magician',
    name: 'Selo do Mago Negro',
    description: 'Capa roxa arcana selada com runas douradas e brilho violeta místico.',
    priceDp: 350,
    accentColor: '#c084fc',
    previewGradient: 'linear-gradient(145deg, #3b1368 0%, #1c0838 55%, #7e22ce 100%)',
    badgeIcon: '◈',
  },
  {
    id: 'blue-eyes',
    name: 'Escamas do Dragão Branco',
    description: 'Acabamento azul gélido prateado inspirado na lendária fúria dos dragões.',
    priceDp: 400,
    accentColor: '#93c5fd',
    previewGradient: 'linear-gradient(145deg, #1d4ed8 0%, #0f172a 55%, #60a5fa 100%)',
    badgeIcon: '❖',
  },
  {
    id: 'red-eyes',
    name: 'Chama do Dragão Negro',
    description: 'Borda carmesim ardente sobre obsidiana para duelistas de espírito ofensivo.',
    priceDp: 400,
    accentColor: '#f87171',
    previewGradient: 'linear-gradient(145deg, #7f1d1d 0%, #140808 55%, #dc2626 100%)',
    badgeIcon: '▲',
  },
  {
    id: 'millennium',
    name: 'Relíquia do Milênio',
    description: 'Capa dourada solar forjada com o brilho ancestral das Relíquias Perdidas.',
    priceDp: 600,
    accentColor: '#fcd34d',
    previewGradient: 'linear-gradient(145deg, #92400e 0%, #271a05 52%, #f59e0b 100%)',
    badgeIcon: '☼',
  },
  {
    id: 'onda-do-pier',
    name: 'Onda do Píer',
    description: 'As listras do mar da Vila Porto. Só quem já venceu na quadra usa uma destas.',
    priceDp: 0,
    accentColor: '#8fe0e8',
    previewGradient: 'repeating-linear-gradient(0deg, #17476b 0 10px, #2a849b 10px 20px, #a9dcdf 20px 23px)',
    badgeIcon: '≈',
    prizeOf: 'da Copa dos Iniciantes, na quadra da vila',
  },
  {
    id: 'pagina-de-album',
    name: 'Página de Álbum',
    description: 'Papel creme com cantoneiras de couro. O Nico só entrega a quem juntou meio álbum.',
    priceDp: 0,
    accentColor: '#b0673c',
    previewGradient: 'repeating-linear-gradient(90deg, #f3e3c0 0 14px, #d9c08e 14px 16px)',
    badgeIcon: '▣',
    prizeOf: 'da coleção Meio álbum, do Nico',
  },
];

export const PLAYMATS: PlaymatDef[] = [
  {
    id: 'cyber-teal',
    name: 'Arena Cibernética',
    description: 'O tabuleiro padrão da Liga com grade holográfica azul-esverdeada.',
    priceDp: 0,
    accentColor: '#38bdf8',
    previewGradient:
      'radial-gradient(ellipse at 50% 45%, rgba(28, 128, 118, 0.72), rgba(12, 32, 48, 0.95) 65%, #070d16 100%)',
    badgeIcon: '⬡',
  },
  {
    id: 'arcane-sanctum',
    name: 'Santuário Arcano',
    description: 'Tapete violeta místico emanando a energia antiga dos grandes magos.',
    priceDp: 500,
    accentColor: '#c084fc',
    previewGradient:
      'radial-gradient(ellipse at 50% 45%, rgba(126, 34, 206, 0.68), rgba(40, 12, 68, 0.94) 65%, #0c0618 100%)',
    badgeIcon: '◈',
  },
  {
    id: 'dragon-peak',
    name: 'Pico dos Dragões',
    description: 'Contraste de azul-aço glacial e brasas nas bordas da arena.',
    priceDp: 500,
    accentColor: '#fb923c',
    previewGradient:
      'radial-gradient(ellipse at 50% 45%, rgba(29, 78, 216, 0.62), rgba(124, 45, 18, 0.72) 68%, #0a0f1a 100%)',
    badgeIcon: '❖',
  },
  {
    id: 'golden-temple',
    name: 'Templo das Relíquias',
    description: 'Mármore azul lápis-lazúli iluminado por molduras de ouro solar.',
    priceDp: 750,
    accentColor: '#facc15',
    previewGradient:
      'radial-gradient(ellipse at 50% 45%, rgba(202, 138, 4, 0.62), rgba(23, 37, 84, 0.94) 66%, #0c0b05 100%)',
    badgeIcon: '☼',
  },
  {
    id: 'shadow-domain',
    name: 'Domínio das Sombras',
    description: 'Esmeralda sombrio sobre obsidiana para intimidar qualquer oponente.',
    priceDp: 650,
    accentColor: '#34d399',
    previewGradient:
      'radial-gradient(ellipse at 50% 45%, rgba(5, 150, 105, 0.62), rgba(6, 32, 26, 0.96) 66%, #040a08 100%)',
    badgeIcon: '◆',
  },
  {
    id: 'quadra-da-vila',
    name: 'Quadra da Vila',
    description: 'Terra batida e giz, igual à quadra onde tudo começou.',
    priceDp: 0,
    accentColor: '#e8d3a6',
    previewGradient: 'linear-gradient(0deg, #8a5d36 0 48%, #fff6e2 48% 52%, #8a5d36 52% 100%)',
    badgeIcon: '◎',
    prizeOf: 'da Copa Peito Aberto, na quadra da vila',
  },
];

export function getCardSleeveById(id: string): CardSleeveDef {
  return CARD_SLEEVES.find((s) => s.id === id) ?? CARD_SLEEVES[0];
}

export function getPlaymatById(id: string): PlaymatDef {
  return PLAYMATS.find((p) => p.id === id) ?? PLAYMATS[0];
}
