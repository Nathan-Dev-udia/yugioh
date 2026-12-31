/** Mensagens do duelo online. O repassador (`scripts/online-server.ts`) só conhece as de sala. */

import type { Appearance } from '../character/appearance.ts';
import type { DuelAction, DuelState } from '../duel/types.ts';

/** Sobe quando as mensagens ou as regras mudam: os dois precisam estar na mesma versão */
export const PROTOCOL_VERSION = 2;
export const RELAY_PORT = 5180;

/** O que os dois veem um do outro na sala (o deck fica escondido) */
export interface Seat {
  name: string;
  appearance: Appearance;
  ready: boolean;
}

export type PeerMessage =
  /** Convidado → anfitrião: o que ele escolheu */
  | { k: 'me'; seat: Seat; deck: number[]; extra: number[] }
  /** Anfitrião → convidado: como está a sala */
  | { k: 'room'; host: Seat; guestError: string | null }
  | { k: 'start'; view: DuelState }
  | { k: 'view'; view: DuelState }
  | { k: 'action'; action: DuelAction };

export type RelayMessage =
  | { t: 'joined' }
  | { t: 'refused'; reason: string }
  | { t: 'guest-joined' }
  | { t: 'peer-left' }
  | { t: 'msg'; data: PeerMessage };

/** Aceita o que o anfitrião mandar: IP, IP:porta ou um link de túnel. `null` se não dá para usar. */
export function relayUrl(input: string): string | null {
  const text = input.trim().replace(/\/+$/, '');
  if (!text || /\s/.test(text)) return null;
  try {
    const scheme = /^(\w+):\/\//.exec(text)?.[1]?.toLowerCase();
    const secure = scheme === 'https' || scheme === 'wss';
    const url = new URL(`http://${scheme ? text.slice(scheme.length + 3) : text}`);
    const port = url.port || (scheme ? '' : String(RELAY_PORT));
    return `${secure ? 'wss' : 'ws'}://${url.hostname}${port ? `:${port}` : ''}`;
  } catch {
    return null;
  }
}
