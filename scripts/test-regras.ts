/**
 * Testes de regra do motor de duelo: cada cenário monta o campo e confere o resultado.
 * Complementa `test-duel.ts`, que só garante que as partidas terminam com estado consistente.
 *
 * Uso: npm run test:regras (também roda dentro de `npm run test:duel`)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CardCatalog } from '../src/cards/types.ts';
import { DuelEngine } from '../src/duel/engine.ts';
import type { DuelAction, MonsterPosition, PlayerId } from '../src/duel/types.ts';

const catalog = (
  JSON.parse(fs.readFileSync(new URL('../public/data/cards-fase1.json', import.meta.url), 'utf8')) as CardCatalog
).cards;

const ELFOS = 69140098; // ATK 1900
const GUARDIAO = 91152256; // ATK 1400
const DRAGAO_BRANCO = 89631140;
const DD_LADY = 7572887;
const SANGAN = 26202165;
const ZABORG = 51945556;
const TOMATE = 83011278;
const YAMI = 59197169;
const REVIVER = 83764719;
const TORRENCIAL = 53582587;
const SEM_FUNDO = 29401950;
const CHAMADO = 97077563;
const EVACUACAO = 94192409;

let uid = 0;

class Cenario {
  readonly engine = new DuelEngine({
    catalog,
    playerDeck: Array<number>(30).fill(ELFOS),
    opponentDeck: Array<number>(30).fill(ELFOS),
    seed: 1,
  });

  constructor() {
    this.engine.state.turn = 5;
    this.engine.state.players.player.hand = [];
    this.engine.state.players.opponent.hand = [];
  }

  lado(id: PlayerId) {
    return this.engine.state.players[id];
  }

  private carta(cardId: number, owner: PlayerId) {
    return { uid: `t${++uid}`, cardId, owner };
  }

  mao(owner: PlayerId, cardId: number): string {
    const card = this.carta(cardId, owner);
    this.lado(owner).hand.push(card);
    return card.uid;
  }

  cemiterio(owner: PlayerId, cardId: number): string {
    const card = this.carta(cardId, owner);
    this.lado(owner).graveyard.push(card);
    return card.uid;
  }

  baixada(owner: PlayerId, zona: number, cardId: number): string {
    const card = this.carta(cardId, owner);
    this.lado(owner).spellsTraps[zona] = { card, faceUp: false, setTurn: 1 };
    return card.uid;
  }

  monstro(owner: PlayerId, zona: number, cardId: number, position: MonsterPosition = 'ATK'): string {
    const card = this.carta(cardId, owner);
    this.lado(owner).monsters[zona] = {
      card,
      position,
      summonedTurn: 1,
      hasAttacked: false,
      changedPositionTurn: 1,
      equippedUids: [],
      counters: 0,
      tempAtkMod: 0,
      tempDefMod: 0,
      halveOriginalAtkUntilEnd: false,
      cannotChangePosUntilTurn: 0,
      effectUsedTurn: 0,
    };
    return card.uid;
  }

  faz(action: DuelAction): void {
    const res = this.engine.dispatch(action);
    assert.ok(res.ok, `${action.type}: ${res.error}`);
  }

  responde(...optionIds: string[]): void {
    this.faz({ type: 'PROMPT_SUBMIT', optionIds });
  }

  ataca(zona: number): void {
    this.faz({ type: 'TO_BATTLE' });
    this.faz({ type: 'DECLARE_ATTACK', slotIndex: zona });
  }

  prompt(): string | null {
    return this.engine.state.pendingPrompt?.context.type ?? null;
  }

  campo(owner: PlayerId): number[] {
    return this.lado(owner).monsters.flatMap((m) => (m ? [m.card.cardId] : []));
  }
}

const testes: [string, (c: Cenario) => void][] = [
  ['Magia de Campo baixada pode ser ativada depois', (c) => {
    c.faz({ type: 'SET_SPELL_TRAP', handUid: c.mao('player', YAMI) });
    assert.equal(c.lado('player').fieldSpell?.faceUp, false);
    c.faz({ type: 'ACTIVATE_SET_ST', slotIndex: -1 });
    assert.equal(c.lado('player').fieldSpell?.faceUp, true);
    assert.deepEqual(c.engine.getAvailableActions('player').canActivateSetST, []);
  }],
  ['Fase Final obriga a descartar até 6 cartas', (c) => {
    const uids = Array.from({ length: 8 }, () => c.mao('player', ELFOS));
    c.faz({ type: 'END_TURN' });
    assert.equal(c.prompt(), 'HAND_LIMIT_DISCARD');
    assert.equal(c.engine.state.activePlayer, 'player');
    c.responde(uids[0], uids[1]);
    assert.equal(c.lado('player').hand.length, 6);
    assert.equal(c.lado('player').graveyard.length, 2);
    assert.equal(c.engine.state.activePlayer, 'opponent');
  }],
  ['Com 6 cartas na mão o turno passa direto', (c) => {
    for (let i = 0; i < 6; i++) c.mao('player', ELFOS);
    c.faz({ type: 'END_TURN' });
    assert.equal(c.engine.state.activePlayer, 'opponent');
  }],
  ['Buraco Sem Fundo responde ao Reviver Monstro', (c) => {
    const trap = c.baixada('opponent', 0, SEM_FUNDO);
    const alvo = c.cemiterio('player', DRAGAO_BRANCO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', REVIVER) });
    c.responde(alvo);
    c.responde('ATK');
    assert.equal(c.prompt(), 'SUMMON_RESPONSE');
    c.responde(trap);
    assert.deepEqual(c.campo('player'), []);
    assert.equal(c.lado('player').banished.length, 1);
  }],
  ['Tributo Torrencial responde ao Zaborg antes do efeito dele', (c) => {
    const trap = c.baixada('opponent', 0, TORRENCIAL);
    const tributo = c.monstro('player', 0, ELFOS);
    c.monstro('opponent', 0, ELFOS);
    c.faz({ type: 'NORMAL_SUMMON', handUid: c.mao('player', ZABORG) });
    c.responde(tributo);
    assert.equal(c.prompt(), 'SUMMON_RESPONSE');
    c.responde(trap);
    assert.deepEqual([...c.campo('player'), ...c.campo('opponent')], []);
    assert.equal(c.prompt(), null);
  }],
  ['Passar a resposta não perde o efeito do Zaborg', (c) => {
    c.baixada('opponent', 0, TORRENCIAL);
    const tributo = c.monstro('player', 0, ELFOS);
    const alvo = c.monstro('opponent', 0, ELFOS);
    c.faz({ type: 'NORMAL_SUMMON', handUid: c.mao('player', ZABORG) });
    c.responde(tributo);
    c.responde('PASS');
    assert.equal(c.prompt(), 'DESTROY_MONSTER_TARGET');
    c.responde(alvo);
    assert.deepEqual(c.campo('opponent'), []);
    assert.deepEqual(c.campo('player'), [ZABORG]);
  }],
  ['Torrencial responde ao monstro recrutado pelo Tomate Místico', (c) => {
    c.baixada('player', 0, TORRENCIAL);
    c.monstro('player', 0, ELFOS);
    const tomate = c.monstro('opponent', 0, TOMATE);
    const recruta = { uid: 'recruta', cardId: SANGAN, owner: 'opponent' as const };
    c.lado('opponent').deck.push(recruta);
    c.ataca(0);
    c.responde(tomate);
    c.responde(recruta.uid);
    assert.equal(c.prompt(), 'SUMMON_RESPONSE');
  }],
  ['D.D. Lady vencida em batalha ainda pode banir os dois', (c) => {
    c.monstro('player', 0, ELFOS);
    const lady = c.monstro('opponent', 0, DD_LADY);
    c.ataca(0);
    c.responde(lady);
    assert.equal(c.prompt(), 'DD_WARRIOR_LADY_CONFIRM');
    assert.equal(c.lado('opponent').lp, 7600);
    c.responde('YES');
    assert.equal(c.lado('player').banished.length, 1);
    assert.equal(c.lado('opponent').banished.length, 1);
    assert.equal(c.lado('opponent').graveyard.length, 0);
  }],
  ['D.D. Lady: recusar mantém o resultado da batalha', (c) => {
    c.monstro('player', 0, ELFOS);
    const lady = c.monstro('opponent', 0, DD_LADY);
    c.ataca(0);
    c.responde(lady);
    c.responde('PASS');
    assert.deepEqual(c.campo('player'), [ELFOS]);
    assert.equal(c.lado('opponent').graveyard.length, 1);
    assert.equal(c.prompt(), null);
  }],
  ['Monstro banido pela D.D. Lady não ativa efeito de Cemitério', (c) => {
    c.monstro('player', 0, DD_LADY);
    const sangan = c.monstro('opponent', 0, SANGAN);
    c.ataca(0);
    c.responde(sangan);
    c.responde('YES');
    assert.equal(c.prompt(), null);
    assert.equal(c.lado('opponent').banished.length, 1);
  }],
  ['Replay: monstro revivido durante ataque direto vira alvo possível', (c) => {
    c.monstro('player', 0, ELFOS);
    const trap = c.baixada('opponent', 0, CHAMADO);
    const revivido = c.cemiterio('opponent', GUARDIAO);
    c.ataca(0);
    c.responde(trap);
    c.responde(revivido);
    assert.equal(c.prompt(), 'ATTACK_TARGET');
    c.responde(revivido);
    assert.equal(c.lado('opponent').lp, 7500);
    assert.deepEqual(c.campo('opponent'), []);
    assert.deepEqual(c.engine.getAvailableActions('player').canAttack, []);
  }],
  ['Replay: atacante pode desistir', (c) => {
    c.monstro('player', 0, ELFOS);
    const trap = c.baixada('opponent', 0, CHAMADO);
    const revivido = c.cemiterio('opponent', DRAGAO_BRANCO);
    c.ataca(0);
    c.responde(trap);
    c.responde(revivido);
    c.faz({ type: 'PROMPT_CANCEL' });
    assert.equal(c.lado('player').lp, 8000);
    assert.deepEqual(c.campo('player'), [ELFOS]);
  }],
  ['Replay: se o único alvo sai do campo, o ataque vira direto', (c) => {
    c.monstro('player', 0, ELFOS);
    const alvo = c.monstro('opponent', 0, GUARDIAO);
    const trap = c.baixada('opponent', 0, EVACUACAO);
    c.ataca(0);
    c.responde(alvo);
    c.responde(trap);
    c.responde(alvo);
    assert.equal(c.lado('opponent').lp, 6100);
  }],
  ['Invocação no meio do ataque: resposta primeiro, batalha depois', (c) => {
    c.monstro('player', 0, ELFOS);
    const semFundo = c.baixada('player', 0, SEM_FUNDO);
    const trap = c.baixada('opponent', 0, CHAMADO);
    const revivido = c.cemiterio('opponent', DRAGAO_BRANCO);
    c.ataca(0);
    c.responde(trap);
    c.responde(revivido);
    assert.equal(c.prompt(), 'SUMMON_RESPONSE');
    c.responde(semFundo);
    assert.equal(c.prompt(), null);
    assert.equal(c.lado('opponent').banished.length, 1);
    assert.equal(c.lado('opponent').lp, 6100);
  }],
];

let falhas = 0;
for (const [nome, teste] of testes) {
  try {
    teste(new Cenario());
    console.log(`  ok     ${nome}`);
  } catch (err) {
    falhas += 1;
    console.error(`  FALHOU ${nome}\n         ${(err as Error).message.split('\n')[0]}`);
  }
}
console.log(`=== Testes de regra: ${testes.length - falhas}/${testes.length} ===`);
if (falhas > 0) process.exit(1);
