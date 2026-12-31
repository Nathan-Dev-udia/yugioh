/**
 * Duelo online sem navegador: partidas em que o convidado decide só com a cópia que recebe,
 * conferindo que ela não entrega cartas escondidas, e o repassador de mensagens da sala.
 *
 * Uso: npm run test:online
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CardCatalog } from '../src/cards/types.ts';
import { chooseAiAction } from '../src/duel/ai.ts';
import { ALL_DECKS, FREE_DECKS } from '../src/duel/decks.ts';
import { DuelEngine } from '../src/duel/engine.ts';
import { ALL_NPCS } from '../src/duel/npcs.ts';
import type { DuelState } from '../src/duel/types.ts';
import { deckProblem } from '../src/online/decks.ts';
import { PROTOCOL_VERSION, relayUrl } from '../src/online/protocol.ts';
import { actorOf, createReplica, HIDDEN_CARD_ID, viewForGuest } from '../src/online/view.ts';
import { openRelay } from './online-server.ts';

const catalog = (
  JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog
).cards;

function assertSafe(state: DuelState, view: DuelState): void {
  const host = view.players.opponent;
  assert.ok([...host.hand, ...host.deck, ...host.extraDeck].every((c) => c.cardId === HIDDEN_CARD_ID), 'mão ou deck do anfitrião à mostra');
  for (const slot of host.monsters) if (slot?.position === 'SET') assert.equal(slot.card.cardId, HIDDEN_CARD_ID, 'monstro baixado à mostra');
  for (const slot of [...host.spellsTraps, host.fieldSpell]) {
    if (slot && !slot.faceUp) assert.equal(slot.card.cardId, HIDDEN_CARD_ID, 'carta baixada à mostra');
  }
  assert.equal(view.seed, 0);
  assert.ok(!view.log.some((e) => e.kind === 'prompt' || /seed \d/.test(e.text)), 'registro entrega o sorteio ou a escolha');
  const drawn = view.log.filter((e) => e.text.startsWith(`${host.name} comprou `));
  assert.ok(drawn.every((e) => e.text.endsWith('uma carta.')), 'registro entrega a compra do anfitrião');
  const prompt = view.pendingPrompt;
  if (prompt?.player === 'opponent') assert.equal(prompt.options.length, 0, 'opções do anfitrião à mostra');
  if (prompt?.player === 'player') {
    // Alvo escondido não pode vir com o nome da carta
    const secrets = [...state.players.player.monsters, ...state.players.player.spellsTraps];
    for (const option of prompt.options) {
      const slot = secrets.find((s) => s?.card.uid === option.uid);
      if (!slot || ('faceUp' in slot ? slot.faceUp : slot.position !== 'SET')) continue;
      assert.equal(option.cardId, undefined);
      assert.ok(!option.label.includes(catalog[slot.card.cardId].name), `alvo escondido nomeado: ${option.label}`);
    }
  }
}

const decks: { cards: number[]; extra?: number[] }[] = [...FREE_DECKS, ...ALL_NPCS.map((n) => ({ cards: n.deckCards, extra: n.deckExtra }))];
let guestActions = 0;
let wins = 0;
for (let game = 0; game < 40; game++) {
  const mine = decks[game % decks.length];
  const theirs = decks[(game * 7 + 3) % decks.length];
  const engine = new DuelEngine({
    catalog,
    playerDeck: mine.cards,
    opponentDeck: theirs.cards,
    playerExtra: mine.extra,
    opponentExtra: theirs.extra,
    playerName: 'Anfitrião',
    opponentName: 'Convidado',
    seed: 1000 + game,
    firstPlayer: game % 2 ? 'opponent' : 'player',
  });
  for (let step = 0; step < 900 && !engine.state.winner; step++) {
    const view = viewForGuest(engine.state);
    assertSafe(engine.state, view);
    const replica = createReplica(catalog, view);
    assert.equal(actorOf(view), actorOf(engine.state) === 'opponent' ? 'player' : 'opponent');
    assert.deepEqual(replica.getAvailableActions('player'), engine.getAvailableActions('opponent'), `jogo ${game}: jogadas diferentes`);
    const actor = actorOf(engine.state);
    const action = actor === 'opponent' ? chooseAiAction(replica, 'player') : chooseAiAction(engine, 'player');
    if (actor === 'opponent') guestActions++;
    const res = engine.dispatch(action);
    assert.ok(res.ok, `jogo ${game}: ${actor} ${JSON.stringify(action)} → ${res.error}`);
  }
  if (engine.state.winner) {
    wins++;
    const view = viewForGuest(engine.state);
    if (engine.state.winner !== 'draw') assert.notEqual(view.winner, engine.state.winner);
  }
}
assert.ok(wins >= 36, `só ${wins} de 40 partidas terminaram`);
console.log(`Cópia do convidado: 40 partidas, ${wins} terminadas, ${guestActions} jogadas decididas só pela cópia.`);

assert.equal(deckProblem(ALL_DECKS[0].cards, catalog), null);
assert.match(deckProblem([1, 2, 3], catalog)!, /não conhece/);
assert.match(deckProblem(ALL_DECKS[0].cards.slice(0, 10), catalog)!, /precisa ter/);
assert.match(deckProblem(ALL_DECKS[0].cards, catalog, {})!, /cópias suficientes/);
assert.equal(relayUrl('25.10.0.1'), 'ws://25.10.0.1:5180');
assert.equal(relayUrl(' 192.168.0.5:6000/ '), 'ws://192.168.0.5:6000');
assert.equal(relayUrl('https://abc.trycloudflare.com'), 'wss://abc.trycloudflare.com');
assert.equal(relayUrl('dois endereços'), null);

const relay = await openRelay({ port: 0 });
type Incoming = { t: string; reason?: string; data?: unknown };
function client(hello: object): Promise<{ socket: WebSocket; next: () => Promise<Incoming> }> {
  const socket = new WebSocket(`ws://127.0.0.1:${relay.port}`);
  const queue: Incoming[] = [];
  let wake: (() => void) | null = null;
  socket.onmessage = (e) => {
    queue.push(JSON.parse(String(e.data)) as Incoming);
    wake?.();
  };
  const next = async (): Promise<Incoming> => {
    while (!queue.length) await new Promise<void>((r) => (wake = r));
    return queue.shift()!;
  };
  return new Promise((resolve) => {
    socket.onopen = () => {
      socket.send(JSON.stringify(hello));
      resolve({ socket, next });
    };
  });
}
const join = { t: 'join', version: PROTOCOL_VERSION };
assert.equal((await (await client(join)).next()).reason, 'O anfitrião ainda não está na sala.');
const host = await client({ t: 'host', token: relay.token });
await new Promise((r) => setTimeout(r, 100));
assert.match((await (await client({ ...join, version: 0 })).next()).reason!, /versões/);
const guest = await client(join);
assert.equal((await guest.next()).t, 'joined');
assert.equal((await host.next()).t, 'guest-joined');
assert.equal((await (await client(join)).next()).reason, 'A sala está cheia.');
guest.socket.send(JSON.stringify({ t: 'msg', data: 'oi' }));
assert.deepEqual(await host.next(), { t: 'msg', data: 'oi' });
host.socket.send(JSON.stringify({ t: 'msg', data: 'olá' }));
assert.deepEqual(await guest.next(), { t: 'msg', data: 'olá' });
guest.socket.close();
assert.equal((await host.next()).t, 'peer-left');
await relay.close();
console.log('Sala: versão, lotação, repasse e saída conferidos.');
