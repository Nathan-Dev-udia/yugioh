/**
 * Horário do dia. Puro (sem DOM).
 * Decisão: o tempo só passa quando o jogador quer (dormindo em casa ou sentando no café).
 * Nada depende do relógio de verdade, e nada se perde por jogar sempre no mesmo horário.
 */
export type Period = 'dia' | 'tarde' | 'noite';

export const PERIODS: { id: Period; label: string; until: string; arrival: string }[] = [
  { id: 'dia', label: 'Dia', until: 'Até de manhã', arrival: 'Bom dia! O sol já está alto e a vila acordou.' },
  { id: 'tarde', label: 'Tarde', until: 'Até a tarde', arrival: 'O sol começou a descer. É a hora em que todo mundo sai um pouco.' },
  { id: 'noite', label: 'Noite', until: 'Até a noite', arrival: 'Escureceu. Os postes acenderam e só se ouve o mar.' },
];

export const isPeriod = (v: unknown): v is Period => PERIODS.some((p) => p.id === v);
export const getPeriod = (id: Period): (typeof PERIODS)[number] => PERIODS.find((p) => p.id === id)!;

/** Cor que multiplica a cena ao ar livre; de dia, nada muda. */
export const OUTDOOR_LIGHT: Record<Period, string | null> = { dia: null, tarde: '#ffd9b0', noite: '#5866a8' };
