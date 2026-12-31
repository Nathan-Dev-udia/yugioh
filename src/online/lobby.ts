/**
 * Duelo online: tela de criar ou entrar na sala, a sala (personagem, deck, pronto) e a troca de
 * mensagens durante a partida. Fica na mesma página do duelo, senão a conexão cairia.
 * Nada daqui grava no save: duelo online não dá prêmio.
 */

import '../styles/online.css';
import {
  DEFAULT_LOOKS,
  MAX_NAME_LENGTH,
  normalizeAppearance,
  normalizeName,
  randomAppearance,
  type Appearance,
} from '../character/appearance.ts';
import { composeSheet, drawFrame } from '../character/characterSprite.ts';
import type { CardDef } from '../cards/types.ts';
import { maxCopies, MAX_DECK_SIZE } from '../duel/deckRules.ts';
import { FREE_DECKS } from '../duel/decks.ts';
import { isFusionCard, MAX_EXTRA_DECK } from '../duel/fusions.ts';
import { DuelEngine } from '../duel/engine.ts';
import { playClick } from '../duel/sound.ts';
import type { DuelAction } from '../duel/types.ts';
import { leaveTo } from '../game/curtain.ts';
import { getActiveSlot, readSlot, SAVE_SLOTS, type SaveData } from '../game/progress.ts';
import { deckProblem } from './decks.ts';
import { PROTOCOL_VERSION, relayUrl, type PeerMessage, type RelayMessage, type Seat } from './protocol.ts';
import { actorOf, createReplica, viewForGuest } from './view.ts';

/** O que a sala pede à tela de duelo */
export interface Arena {
  catalog: Record<number, CardDef>;
  root: HTMLElement;
  engine: () => DuelEngine | null;
  start: (engine: DuelEngine, look: Appearance, rivalLook: Appearance) => void;
  /** Muda a mesa e mostra o que mudou, com as animações */
  commit: (change: () => boolean | void) => void;
  leaveTable: () => void;
}

export interface OnlineSession {
  role: () => 'host' | 'guest';
  look: () => Appearance;
  /** Convidado: manda a jogada para o anfitrião aplicar */
  sendAction: (action: DuelAction) => void;
  /** Anfitrião: manda a mesa atualizada */
  broadcast: () => void;
  backToRoom: () => void;
}

interface CustomDeck {
  id: string;
  name: string;
  /** Cartas de um jogo salvo, ou todas */
  pool: number | 'all';
  cards: number[];
  extra?: number[];
}

interface DeckOption {
  key: string;
  group: string;
  name: string;
  cards: number[];
  extra: number[];
  pool: number | 'all';
}

const DECKS_KEY = 'projeto-yugi-online-decks';
const NAME_KEY = 'projeto-yugi-online-nome';

const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function store(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // sem storage, só não fica guardado
  }
}

export function openOnline(arena: Arena): OnlineSession {
  const { catalog, root } = arena;
  const saves = Array.from({ length: SAVE_SLOTS }, (_, i) => ({ slot: i + 1, data: readSlot(i + 1) })).filter(
    (s): s is { slot: number; data: SaveData } => s.data !== null,
  );
  const active = saves.find((s) => s.slot === getActiveSlot()) ?? saves[0];

  let screen: 'entry' | 'room' | 'editor' | 'table' = 'entry';
  let role: 'host' | 'guest' = 'host';
  let socket: WebSocket | null = null;
  let notice = '';
  let busy = false;
  let addresses: { name: string; address: string }[] = [];

  let myName = window.localStorage.getItem(NAME_KEY) ?? active?.data.player?.name ?? 'Duelista';
  let lookKey = active?.data.player ? `save:${active.slot}` : 'male';
  const randomLook = randomAppearance('male');
  let ready = false;

  /** O outro jogador, como o anfitrião ou o convidado o conhece */
  let rival: Seat | null = null;
  let rivalDeck: number[] = [];
  let rivalExtra: number[] = [];
  let guestError: string | null = null;
  let waitingHost = false;

  // ---------- Personagem e deck ----------

  const looks = (): { key: string; label: string; appearance: Appearance }[] => [
    ...saves.flatMap(({ slot, data }) =>
      data.player ? [{ key: `save:${slot}`, label: `${data.player.name} (Jogo ${slot})`, appearance: data.player.appearance }] : [],
    ),
    { key: 'male', label: 'Duelista', appearance: DEFAULT_LOOKS.male },
    { key: 'female', label: 'Duelista (mulher)', appearance: DEFAULT_LOOKS.female },
    { key: 'random', label: 'Surpresa', appearance: randomLook },
  ];
  const myLook = (): Appearance => (looks().find((l) => l.key === lookKey) ?? looks()[0]).appearance;

  function customDecks(): CustomDeck[] {
    try {
      const list = JSON.parse(window.localStorage.getItem(DECKS_KEY) ?? '[]') as CustomDeck[];
      return Array.isArray(list) ? list.filter((d) => d && Array.isArray(d.cards) && typeof d.name === 'string') : [];
    } catch {
      return [];
    }
  }

  const collectionOf = (pool: number | 'all'): Record<number, number> | undefined =>
    pool === 'all' ? undefined : (saves.find((s) => s.slot === pool)?.data.collection ?? {});

  function deckOptions(): DeckOption[] {
    const options: DeckOption[] = [
      ...FREE_DECKS.map((d) => ({ key: `preset:${d.id}`, group: 'Decks prontos', name: d.name, cards: d.cards, extra: d.extra ?? [], pool: 'all' as const })),
      ...saves.flatMap(({ slot, data }) =>
        data.savedDecks.map((d) => ({
          key: `save:${slot}:${d.id}`,
          group: `Jogo ${slot}: ${data.player?.name ?? 'sem personagem'}`,
          name: d.name,
          cards: d.cards,
          extra: d.extra,
          pool: slot,
        })),
      ),
      ...customDecks().map((d) => ({ key: `custom:${d.id}`, group: 'Montados para o online', name: d.name, cards: d.cards, extra: d.extra ?? [], pool: d.pool })),
    ];
    return options.filter((o) => !deckProblem(o.cards, catalog, collectionOf(o.pool), o.extra));
  }

  let deckKey =
    deckOptions().find((o) => active && o.key === `save:${active.slot}:${active.data.activeDeckId}`)?.key ?? `preset:${FREE_DECKS[0].id}`;
  const myDeck = (): DeckOption => deckOptions().find((o) => o.key === deckKey) ?? deckOptions()[0];

  const mySeat = (): Seat => ({ name: myName, appearance: myLook(), ready });

  // ---------- Conexão ----------

  const send = (data: PeerMessage): void => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ t: 'msg', data }));
  };

  /** Conta ao outro lado o que mudou na sala. */
  function shareRoom(): void {
    if (role === 'host') send({ k: 'room', host: mySeat(), guestError });
    else send({ k: 'me', seat: mySeat(), deck: myDeck().cards, extra: myDeck().extra });
  }

  function disconnect(message: string): void {
    const old = socket;
    socket = null;
    old?.close();
    rival = null;
    ready = false;
    busy = false;
    notice = message;
    if (screen === 'table') arena.leaveTable();
    screen = 'entry';
    render();
  }

  function listen(ws: WebSocket, hello: object): void {
    socket = ws;
    const giveUp = window.setTimeout(() => {
      if (ws === socket && ws.readyState !== WebSocket.OPEN) disconnect('Não deu para chegar nesse endereço.');
    }, 8000);
    ws.onopen = () => {
      window.clearTimeout(giveUp);
      ws.send(JSON.stringify(hello));
      if (role === 'host') {
        busy = false;
        screen = 'room';
        render();
      }
    };
    ws.onclose = () => {
      window.clearTimeout(giveUp);
      if (ws === socket) disconnect(screen === 'entry' ? 'Não deu para chegar nesse endereço.' : 'A conexão caiu.');
    };
    ws.onmessage = (event) => {
      if (ws !== socket) return;
      try {
        receive(JSON.parse(String(event.data)) as RelayMessage);
      } catch (err) {
        console.error('Mensagem online com problema', err);
      }
    };
  }

  function receive(message: RelayMessage): void {
    if (message.t === 'refused') disconnect(message.reason);
    else if (message.t === 'joined') {
      busy = false;
      screen = 'room';
      shareRoom();
      render();
    } else if (message.t === 'guest-joined') shareRoom();
    else if (message.t === 'peer-left') {
      if (role === 'guest') return disconnect('O anfitrião fechou a sala.');
      notice = `${rival?.name ?? 'O outro jogador'} saiu da sala.`;
      rival = null;
      ready = false;
      if (screen === 'table') {
        arena.leaveTable();
        screen = 'room';
      }
      render();
    } else if (message.t === 'msg') receivePeer(message.data);
  }

  const readSeat = (seat: Seat): Seat => ({
    name: normalizeName(seat.name) || 'Duelista',
    appearance: normalizeAppearance(seat.appearance),
    ready: seat.ready === true,
  });

  function receivePeer(data: PeerMessage): void {
    if (role === 'host' && data.k === 'me') {
      guestError = deckProblem(data.deck, catalog, undefined, data.extra);
      rival = readSeat(data.seat);
      rival.ready &&= !guestError;
      rivalDeck = guestError ? [] : [...data.deck];
      rivalExtra = guestError ? [] : [...data.extra];
      notice = '';
      shareRoom();
      if (screen === 'room') render();
    } else if (role === 'host' && data.k === 'action') {
      const engine = arena.engine();
      if (screen !== 'table' || !engine) return;
      if (!engine.state.winner && actorOf(engine.state) === 'opponent') {
        arena.commit(() => {
          const res = engine.dispatch(data.action);
          if (!res.ok) console.warn('Jogada do convidado recusada', res.error, data.action);
        });
      }
      // Mesmo recusada, o convidado precisa da mesa de volta para jogar de novo
      broadcast();
    } else if (role === 'guest' && data.k === 'room') {
      rival = readSeat(data.host);
      guestError = data.guestError;
      if (guestError) ready = false;
      if (screen === 'room') render();
    } else if (role === 'guest' && data.k === 'start') {
      screen = 'table';
      ready = false;
      waitingHost = false;
      arena.start(createReplica(catalog, data.view), myLook(), rival?.appearance ?? DEFAULT_LOOKS.male);
    } else if (role === 'guest' && data.k === 'view') {
      const engine = arena.engine();
      if (screen !== 'table' || !engine) return;
      waitingHost = false;
      arena.commit(() => void Object.assign(engine.state, data.view));
    }
  }

  function broadcast(): void {
    const engine = arena.engine();
    if (role === 'host' && engine) send({ k: 'view', view: viewForGuest(engine.state) });
  }

  async function createRoom(): Promise<void> {
    role = 'host';
    busy = true;
    notice = '';
    render();
    try {
      const res = await fetch('/__online/abrir', { method: 'POST', headers: { 'x-yugi-online': '1' } });
      const body = (await res.json()) as { token?: string; port?: number; addresses?: typeof addresses; error?: string };
      if (!res.ok || !body.token) throw new Error(body.error ?? 'Não deu para abrir a sala.');
      addresses = body.addresses ?? [];
      listen(new WebSocket(`ws://127.0.0.1:${body.port}`), { t: 'host', token: body.token });
    } catch (err) {
      busy = false;
      notice = err instanceof Error ? err.message : 'Não deu para abrir a sala.';
      render();
    }
  }

  function joinRoom(address: string): void {
    const url = relayUrl(address);
    if (!url) {
      notice = 'Digite o endereço que o anfitrião passou.';
      return render();
    }
    role = 'guest';
    busy = true;
    notice = '';
    render();
    try {
      listen(new WebSocket(url), { t: 'join', version: PROTOCOL_VERSION });
    } catch {
      disconnect('Não deu para chegar nesse endereço.');
    }
  }

  function startMatch(): void {
    if (!rival || !ready || !rival.ready) return;
    const shuffled = (cards: number[]): number[] => {
      const list = [...cards];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    // Embaralha antes: a identificação de cada carta não pode entregar a posição dela na lista
    const engine = new DuelEngine({
      catalog,
      playerDeck: shuffled(myDeck().cards),
      opponentDeck: shuffled(rivalDeck),
      playerExtra: myDeck().extra,
      opponentExtra: rivalExtra,
      playerName: myName,
      opponentName: rival.name === myName ? `${rival.name} (2)` : rival.name,
      seed: Math.floor(Math.random() * 0xffffffff),
      firstPlayer: Math.random() < 0.5 ? 'player' : 'opponent',
    });
    screen = 'table';
    ready = false;
    rival.ready = false;
    send({ k: 'start', view: viewForGuest(engine.state) });
    arena.start(engine, myLook(), rival.appearance);
  }

  // ---------- Telas ----------

  function render(): void {
    if (screen === 'table') return;
    if (screen === 'editor') return renderEditor();
    root.innerHTML = `<main class="online">
      <header><h1>Duelo online</h1><button type="button" data-leave>${screen === 'room' ? 'Sair da sala' : 'Voltar ao menu'}</button></header>
      ${notice ? `<p class="online-notice">${esc(notice)}</p>` : ''}
      ${screen === 'room' ? roomHtml() : entryHtml()}
    </main>`;
    root.querySelector('[data-leave]')!.addEventListener('click', () => {
      playClick();
      if (screen === 'room') disconnect('');
      else leaveTo('/');
    });
    if (screen === 'room') bindRoom();
    else bindEntry();
  }

  function entryHtml(): string {
    return `
      <label class="online-field">Seu nome <input id="on-name" maxlength="${MAX_NAME_LENGTH}" value="${esc(myName)}" /></label>
      <div class="online-columns">
        <div class="online-box">
          <h2>Criar sala</h2>
          <p>Seu computador vira o servidor.</p>
          <button type="button" class="main" id="on-create" ${busy ? 'disabled' : ''}>Criar</button>
        </div>
        <form class="online-box" id="on-join">
          <h2>Entrar em sala</h2>
          <p>Peça o endereço a quem criou a sala.</p>
          <label class="online-field">Endereço <input name="address" placeholder="25.10.20.30" autocomplete="off" /></label>
          <button type="submit" class="main" ${busy ? 'disabled' : ''}>${busy && role === 'guest' ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </div>`;
  }

  function bindEntry(): void {
    const name = root.querySelector<HTMLInputElement>('#on-name')!;
    name.addEventListener('input', () => {
      myName = normalizeName(name.value) || 'Duelista';
      store(NAME_KEY, myName);
    });
    root.querySelector('#on-create')!.addEventListener('click', () => {
      playClick();
      void createRoom();
    });
    const form = root.querySelector<HTMLFormElement>('#on-join')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy) return;
      playClick();
      joinRoom(String(new FormData(form).get('address') ?? ''));
    });
  }

  function seatHtml(seat: Seat | null, title: string): string {
    if (!seat) return `<div class="online-seat empty"><h2>${title}</h2><p>Esperando alguém entrar…</p></div>`;
    return `<div class="online-seat ${seat.ready ? 'ready' : ''}">
      <h2>${esc(seat.name)}</h2>
      <canvas width="40" height="52" data-seat="${title}"></canvas>
      <p>${title} · ${seat.ready ? 'Pronto!' : 'Escolhendo…'}</p>
    </div>`;
  }

  function roomHtml(): string {
    const decks = deckOptions();
    const groups = [...new Set(decks.map((d) => d.group))];
    const me = mySeat();
    const host = role === 'host' ? me : rival;
    const guest = role === 'host' ? rival : me;
    const share =
      role === 'host'
        ? `<div class="online-share"><p>Passe um destes endereços para quem vai entrar:</p>
            ${addresses.map((a) => `<button type="button" data-copy="${esc(a.address)}"><strong>${esc(a.address)}</strong> <span>${esc(a.name)}</span></button>`).join('') || '<p>Nenhuma rede encontrada neste computador.</p>'}
            <p class="hint">Pela internet, use o endereço do Hamachi (começa com 25). Se o Windows perguntar pelo firewall, permita.</p></div>`
        : '';
    return `
      ${share}
      <div class="online-columns">${seatHtml(host, 'Anfitrião')}${seatHtml(guest, 'Convidado')}</div>
      ${guestError && role === 'guest' ? `<p class="online-notice">${esc(guestError)}</p>` : ''}
      <div class="online-box online-mine">
        <label class="online-field">Personagem
          <select id="on-look">${looks().map((l) => `<option value="${l.key}" ${l.key === lookKey ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}</select>
        </label>
        <label class="online-field">Deck
          <select id="on-deck">${groups
            .map(
              (g) =>
                `<optgroup label="${esc(g)}">${decks
                  .filter((d) => d.group === g)
                  .map((d) => `<option value="${d.key}" ${d.key === myDeck().key ? 'selected' : ''}>${esc(d.name)} (${d.cards.length})</option>`)
                  .join('')}</optgroup>`,
            )
            .join('')}</select>
        </label>
        <button type="button" id="on-edit">Editar deck</button>
        <button type="button" id="on-ready" class="${ready ? '' : 'main'}">${ready ? 'Mudar de ideia' : 'Estou pronto'}</button>
        ${role === 'host' ? `<button type="button" id="on-start" class="main" ${ready && rival?.ready ? '' : 'disabled'}>Iniciar duelo</button>` : ''}
      </div>`;
  }

  async function drawSeat(canvas: HTMLCanvasElement, appearance: Appearance): Promise<void> {
    const sheet = await composeSheet(appearance, true);
    drawFrame(canvas.getContext('2d')!, sheet, 'down', null, -12, -11, 64);
  }

  function changed(): void {
    playClick();
    shareRoom();
    render();
  }

  function bindRoom(): void {
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('[data-seat]')) {
      const mine = (canvas.dataset.seat === 'Anfitrião') === (role === 'host');
      void drawSeat(canvas, mine ? myLook() : rival!.appearance).catch((err: unknown) => console.warn(err));
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
      button.addEventListener('click', () => {
        playClick();
        void navigator.clipboard?.writeText(button.dataset.copy!).then(() => (button.querySelector('span')!.textContent = 'copiado!'));
      });
    }
    const look = root.querySelector<HTMLSelectElement>('#on-look')!;
    look.addEventListener('change', () => {
      lookKey = look.value;
      changed();
    });
    const deck = root.querySelector<HTMLSelectElement>('#on-deck')!;
    deck.addEventListener('change', () => {
      deckKey = deck.value;
      ready = false;
      changed();
    });
    root.querySelector('#on-edit')!.addEventListener('click', () => {
      ready = false;
      openEditor();
      shareRoom();
    });
    root.querySelector('#on-ready')!.addEventListener('click', () => {
      ready = !ready;
      changed();
    });
    root.querySelector('#on-start')?.addEventListener('click', startMatch);
  }

  // ---------- Editor de deck ----------

  let draft: CustomDeck & { extra: number[] } = { id: '', name: '', pool: 'all', cards: [], extra: [] };

  /** Deixa no rascunho só o que o conjunto de cartas permite. */
  function fitToPool(cards: number[], pool: number | 'all'): number[] {
    const owned = collectionOf(pool);
    const used: Record<number, number> = {};
    return cards.filter((id) => (used[id] = (used[id] ?? 0) + 1) <= Math.min(maxCopies(id), owned ? (owned[id] ?? 0) : 3));
  }

  function openEditor(): void {
    playClick();
    const from = myDeck();
    const own = from.key.startsWith('custom:');
    draft = {
      id: own ? from.key.slice('custom:'.length) : `d${Date.now()}`,
      name: own ? from.name : `${from.name} (online)`.slice(0, 30),
      pool: from.pool,
      cards: fitToPool(from.cards, from.pool),
      extra: fitToPool(from.extra, from.pool),
    };
    screen = 'editor';
    renderEditor();
  }

  function renderEditor(): void {
    const owned = collectionOf(draft.pool);
    const inDeck = (id: number): number => [...draft.cards, ...draft.extra].filter((c) => c === id).length;
    const full = (id: number): boolean => (isFusionCard(id) ? draft.extra.length >= MAX_EXTRA_DECK : draft.cards.length >= MAX_DECK_SIZE);
    const limit = (id: number): number => Math.min(maxCopies(id), owned ? (owned[id] ?? 0) : 3);
    const order = (c: CardDef): string => `${c.type.includes('Spell') ? 1 : c.type.includes('Trap') ? 2 : 0}${c.name}`;
    const all = Object.values(catalog).sort((a, b) => order(a).localeCompare(order(b), 'pt-BR'));
    const problem = deckProblem(draft.cards, catalog, owned, draft.extra);
    const keep = [...root.querySelectorAll<HTMLElement>('[data-scroll]')].map((el) => el.scrollTop);
    const isSaved = customDecks().some((d) => d.id === draft.id);
    root.innerHTML = `<main class="online editor">
      <header><h1>Editar deck</h1><button type="button" id="ed-cancel">Voltar à sala</button></header>
      <div class="online-box editor-bar">
        <label class="online-field">Nome <input id="ed-name" maxlength="30" value="${esc(draft.name)}" /></label>
        <label class="online-field">Cartas
          <select id="ed-pool">
            <option value="all" ${draft.pool === 'all' ? 'selected' : ''}>Todas as cartas do jogo</option>
            ${saves.map(({ slot, data }) => `<option value="${slot}" ${draft.pool === slot ? 'selected' : ''}>Só as do Jogo ${slot}: ${esc(data.player?.name ?? 'sem personagem')}</option>`).join('')}
          </select>
        </label>
        <p>${esc(problem ?? `${draft.cards.length} cartas e ${draft.extra.length} no Deck Adicional. Pronto para salvar.`)}</p>
        <button type="button" id="ed-save" class="main" ${problem ? 'disabled' : ''}>Salvar e usar</button>
        ${isSaved ? '<button type="button" id="ed-delete">Apagar deck</button>' : ''}
      </div>
      <div class="editor-body">
        <div class="editor-cards" data-scroll>${all
          .filter((c) => limit(c.id) > 0)
          .map(
            (c) => `<button type="button" data-add="${c.id}" title="${esc(`${c.name}\n${c.desc}`)}" ${inDeck(c.id) >= limit(c.id) || full(c.id) ? 'disabled' : ''}>
              <img loading="lazy" src="${esc(c.images.small ?? '')}" alt="${esc(c.name)}" /><span>${inDeck(c.id)}/${limit(c.id)}</span></button>`,
          )
          .join('')}</div>
        <ul class="editor-deck" data-scroll>${[draft.cards, draft.extra]
          .map(
            (list, part) =>
              (part === 1 && list.length > 0 ? '<li class="editor-extra">Deck Adicional</li>' : '') +
              [...new Set(list)]
                .sort((a, b) => order(catalog[a]).localeCompare(order(catalog[b]), 'pt-BR'))
                .map((id) => `<li><button type="button" data-remove="${id}" title="Tirar do deck">${inDeck(id)}× ${esc(catalog[id].name)}</button></li>`)
                .join(''),
          )
          .join('')}</ul>
      </div>
    </main>`;
    [...root.querySelectorAll<HTMLElement>('[data-scroll]')].forEach((el, i) => (el.scrollTop = keep[i] ?? 0));

    const name = root.querySelector<HTMLInputElement>('#ed-name')!;
    name.addEventListener('input', () => (draft.name = name.value));
    const pool = root.querySelector<HTMLSelectElement>('#ed-pool')!;
    pool.addEventListener('change', () => {
      draft.pool = pool.value === 'all' ? 'all' : Number(pool.value);
      draft.cards = fitToPool(draft.cards, draft.pool);
      draft.extra = fitToPool(draft.extra, draft.pool);
      renderEditor();
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-add]')) {
      button.addEventListener('click', () => {
        const id = Number(button.dataset.add);
        (isFusionCard(id) ? draft.extra : draft.cards).push(id);
        playClick();
        renderEditor();
      });
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-remove]')) {
      button.addEventListener('click', () => {
        const id = Number(button.dataset.remove);
        const list = isFusionCard(id) ? draft.extra : draft.cards;
        list.splice(list.indexOf(id), 1);
        playClick();
        renderEditor();
      });
    }
    const leave = (): void => {
      screen = 'room';
      changed();
    };
    root.querySelector('#ed-cancel')!.addEventListener('click', leave);
    root.querySelector('#ed-save')!.addEventListener('click', () => {
      const deck = { ...draft, name: draft.name.trim() || 'Deck online' };
      store(DECKS_KEY, JSON.stringify([...customDecks().filter((d) => d.id !== deck.id), deck]));
      deckKey = `custom:${deck.id}`;
      leave();
    });
    root.querySelector('#ed-delete')?.addEventListener('click', () => {
      if (!window.confirm(`Apagar o deck "${draft.name}"?`)) return;
      store(DECKS_KEY, JSON.stringify(customDecks().filter((d) => d.id !== draft.id)));
      deckKey = `preset:${FREE_DECKS[0].id}`;
      leave();
    });
  }

  render();

  return {
    role: () => role,
    look: myLook,
    sendAction(action) {
      if (waitingHost) return;
      waitingHost = true;
      send({ k: 'action', action });
    },
    broadcast,
    backToRoom() {
      if (screen !== 'table') return;
      arena.leaveTable();
      screen = 'room';
      changed();
    },
  };
}
