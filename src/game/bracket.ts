/** Chave do torneio, mostrada no mapa antes e depois de cada partida. */
import { NPC_APPEARANCES } from '../world/npcAppearances.ts';
import { DEFAULT_APPEARANCE } from '../character/appearance.ts';
import { getCup, getEntrant, getRivalId, type TournamentRun } from '../duel/tournament.ts';
import { drawFace } from './duelBackdrop.ts';
import type { SaveData } from './progress.ts';

const YOU = 'jogador';
const faces = new Map<string, string>();

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

interface Slot {
  /** `null` enquanto não se sabe quem é */
  id: string | null;
  score?: string;
  won?: boolean;
  lost?: boolean;
}

export interface BracketOptions {
  host: HTMLElement;
  save: SaveData;
  run: TournamentRun;
  onPlay: () => void;
  onLater: () => void;
  onQuit: () => void;
  onFinish: () => void;
}

export async function showBracket({ host, save, run, onPlay, onLater, onQuit, onFinish }: BracketOptions): Promise<void> {
  const you = save.player?.name ?? 'Você';
  const name = (id: string): string => (id === YOU ? you : getEntrant(id).name);
  const looks = [[YOU, save.player?.appearance ?? DEFAULT_APPEARANCE], ...run.rivals.map((id) => [id, NPC_APPEARANCES[id]])] as const;
  await Promise.all(
    looks.map(async ([id, look]) => {
      try {
        faces.set(id as string, await drawFace(look as typeof DEFAULT_APPEARANCE));
      } catch (err) {
        console.warn(err);
      }
    }),
  );

  const slot = ({ id, score, won, lost }: Slot): HTMLElement => {
    const row = el('div', `cup-slot${won ? ' won' : ''}${lost ? ' lost' : ''}${id === YOU ? ' you' : ''}`);
    if (id && faces.has(id)) {
      const img = el('img', '');
      img.src = faces.get(id)!;
      img.alt = '';
      row.append(img);
    } else {
      row.append(el('span', 'cup-unknown', '?'));
    }
    row.append(el('strong', '', id ? name(id) : 'A definir'), el('span', 'cup-score', score ?? ''));
    return row;
  };
  const match = (title: string, a: Slot, b: Slot, className: string): HTMLElement => {
    const box = el('section', `cup-match ${className}`);
    box.append(el('h3', '', title), slot(a), slot(b));
    return box;
  };

  const outInSemi = run.status === 'eliminado' && run.round === 0;
  const passed = run.round === 1;
  const [rival] = run.rivals;
  const { otherSemi, otherFinal } = run;
  // A outra semifinal só é anunciada depois da sua
  const known = passed || outInSemi;
  const lp = (n: number): string => `${n} LP`;
  const side = (id: string): Slot =>
    known ? { id, won: id === otherSemi.winner, lost: id === otherSemi.loser, score: id === otherSemi.winner ? lp(otherSemi.lp) : 'fora' } : { id };

  const semi1 = match(
    'Semifinal',
    { id: YOU, won: passed, lost: outInSemi, score: passed ? lp(run.scores[0]) : outInSemi ? 'fora' : '' },
    { id: rival, won: outInSemi, lost: passed, score: outInSemi ? lp(run.lostLp) : passed ? 'fora' : '' },
    'semi-a',
  );
  const semi2 = match('Semifinal', side(run.rivals[1]), side(run.rivals[2]), 'semi-b');
  const champion = run.status === 'campeao' ? YOU : outInSemi ? otherFinal.winner : run.status === 'eliminado' ? otherSemi.winner : null;
  const finalist = passed ? YOU : outInSemi ? rival : null;
  const finalLp = run.status === 'campeao' ? run.scores[1] : outInSemi ? otherFinal.lp : run.lostLp;
  const finalSlot = (id: string | null): Slot =>
    champion && id ? { id, won: id === champion, lost: id !== champion, score: id === champion ? lp(finalLp) : 'vice' } : { id };
  const final = match('Final', finalSlot(finalist), finalSlot(known ? otherSemi.winner : null), 'final');

  const cup = getCup(run.cupId);
  const message = {
    aberto: passed
      ? `Você está na final! ${getEntrant(getRivalId(run)).name} venceu a outra semifinal e já espera na quadra.`
      : `Você enfrenta ${getEntrant(rival).name} na semifinal. Quem perde está fora. Se sair no meio, a partida recomeça do início.`,
    campeao: `A copa é sua! A quadra inteira está gritando “${you}”!`,
    eliminado: `Não foi desta vez. ${name(champion ?? rival)} ficou com o título. As inscrições já estão abertas de novo.`,
  }[run.status];

  const root = el('div', 'region-modal-backdrop');
  const panel = el('div', 'cup-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', cup.name);
  const head = el('header', '');
  head.append(el('h2', '', cup.name), el('p', '', cup.rule));
  const board = el('div', 'cup-board');
  board.append(semi1, semi2, final);
  const foot = el('footer', '');
  foot.append(el('p', '', message));
  const actions = el('div', 'cup-actions');
  const button = (label: string, main: boolean, onClick: () => void): HTMLButtonElement => {
    const b = el('button', `btn${main ? ' btn-primary' : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    actions.append(b);
    return b;
  };
  let main: HTMLButtonElement;
  if (run.status === 'aberto') {
    button('Desistir da copa', false, onQuit);
    button('Voltar depois', false, onLater);
    main = button(passed ? 'Jogar a final' : 'Jogar a semifinal', true, onPlay);
  } else {
    main = button('Fechar', true, onFinish);
  }
  foot.append(actions);
  panel.append(head, board, foot);
  root.append(panel);
  host.replaceChildren(root);
  main.focus({ preventScroll: true });
}
