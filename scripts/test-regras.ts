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
const CAPITAO = 2460565;
const GOBLINS = 78658564;
const CEIFEIRO = 23205979;
const LIVRO = 14087893;
const CROSSOUT = 71044499;
const CONTROLADOR = 98045062;
const MACHADO = 40619825;
const ENTERRO = 70828912;
const IMPULSO = 70046172;
const CILINDRO = 62279055;
const NEGATIVACAO = 14315573;
const INSETO = 54652250;
const DRAGAO_LANCA = 31553716;
const MUDANCA = 4031928;
const MARSHMALLON = 31305911;
const FOGO = 46918794;
const JINZO7 = 32809211;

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
  ['Capitão Saqueador protege os outros Guerreiros, mas não ele mesmo nem as outras raças', (c) => {
    c.monstro('player', 0, DRAGAO_BRANCO);
    const capitao = c.monstro('opponent', 0, CAPITAO);
    c.monstro('opponent', 1, GUARDIAO);
    const elfos = c.monstro('opponent', 2, ELFOS);
    const baixado = c.monstro('opponent', 3, GUARDIAO, 'SET');
    c.ataca(0);
    assert.deepEqual(c.engine.state.pendingPrompt?.options.map((o) => o.id), [capitao, elfos, baixado]);
    c.responde(capitao);
    assert.equal(c.engine.getAttackTargets('player').length, 3);
  }],
  ['Dois Capitães se protegem: não há ataque possível', (c) => {
    c.monstro('player', 0, DRAGAO_BRANCO);
    c.monstro('opponent', 0, CAPITAO);
    c.monstro('opponent', 1, CAPITAO);
    c.faz({ type: 'TO_BATTLE' });
    assert.deepEqual(c.engine.getAvailableActions('player').canAttack, []);
  }],
  ['Goblins: Defesa só no fim da batalha, travados até passar o próximo turno do dono', (c) => {
    c.monstro('player', 0, GOBLINS);
    c.ataca(0);
    const goblins = c.lado('player').monsters[0]!;
    assert.equal(goblins.position, 'ATK');
    c.faz({ type: 'TO_MAIN2' });
    assert.equal(goblins.position, 'DEF');
    c.faz({ type: 'END_TURN' });
    c.faz({ type: 'END_TURN' });
    assert.equal(c.engine.state.turn, 7);
    assert.deepEqual(c.engine.getAvailableActions('player').canChangePosition, []);
    c.faz({ type: 'END_TURN' });
    c.faz({ type: 'END_TURN' });
    assert.deepEqual(c.engine.getAvailableActions('player').canChangePosition, [0]);
  }],
  ['Goblins: encerrar o turno na batalha ou ter o ataque negado também os vira', (c) => {
    c.monstro('player', 0, GOBLINS);
    const trap = c.baixada('opponent', 0, NEGATIVACAO);
    c.ataca(0);
    c.responde(trap);
    assert.equal(c.lado('player').monsters[0]?.position, 'DEF');
    const outro = new Cenario();
    outro.monstro('player', 0, GOBLINS);
    outro.ataca(0);
    outro.faz({ type: 'END_TURN' });
    assert.equal(outro.lado('player').monsters[0]?.position, 'DEF');
  }],
  ['Ceifeiro: ser alvo de Magia que não é Equipamento o destrói', (c) => {
    const ceifeiro = c.monstro('player', 0, CEIFEIRO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', IMPULSO) });
    c.responde(ceifeiro);
    assert.deepEqual(c.campo('player'), []);
  }],
  ['Ceifeiro: Equipamento e Mudança de Opinião também o destroem, no Cemitério do dono', (c) => {
    const meu = c.monstro('player', 0, CEIFEIRO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', MACHADO) });
    c.responde(meu);
    assert.deepEqual(c.campo('player'), []);
    assert.equal(c.lado('player').graveyard.length, 2);
    const dele = c.monstro('opponent', 0, CEIFEIRO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', MUDANCA) });
    c.responde(dele);
    assert.deepEqual([...c.campo('player'), ...c.campo('opponent')], []);
    assert.equal(c.lado('opponent').graveyard[0].uid, dele);
  }],
  ['Ceifeiro: Cilindro Mágico escolhe o atacante e o destrói', (c) => {
    c.monstro('player', 0, CEIFEIRO);
    const trap = c.baixada('opponent', 0, CILINDRO);
    c.ataca(0);
    c.responde(trap);
    assert.equal(c.lado('player').lp, 7700);
    assert.deepEqual(c.campo('player'), []);
  }],
  ['Ceifeiro: o Livro da Lua o vira para baixo antes, e ele fica', (c) => {
    const ceifeiro = c.monstro('player', 0, CEIFEIRO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', LIVRO) });
    c.responde(ceifeiro);
    assert.equal(c.lado('player').monsters[0]?.position, 'SET');
  }],
  ['Livro da Lua destrói os equipamentos e limpa os bônus', (c) => {
    const elfos = c.monstro('player', 0, ELFOS);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', MACHADO) });
    c.responde(elfos);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', IMPULSO) });
    c.responde(elfos);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', LIVRO) });
    c.responde(elfos);
    const slot = c.lado('player').monsters[0]!;
    assert.deepEqual([slot.position, slot.equippedUids.length, slot.tempAtkMod], ['SET', 0, 0]);
    assert.ok(c.lado('player').spellsTraps.every((s) => s === null));
  }],
  ['Livro da Lua destrói o Enterro Precoce sem levar o monstro junto', (c) => {
    const revivido = c.cemiterio('player', ELFOS);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', ENTERRO) });
    c.responde(revivido);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', LIVRO) });
    c.responde(revivido);
    assert.deepEqual(c.campo('player'), [ELFOS]);
    assert.ok(c.lado('player').spellsTraps.every((s) => s === null));
  }],
  ['Crossout: monstro de Virar leva as cópias dos dois Decks', (c) => {
    const alvo = c.monstro('opponent', 0, INSETO, 'SET');
    c.lado('player').deck.push({ uid: 'copia1', cardId: INSETO, owner: 'player' });
    c.lado('opponent').deck.push({ uid: 'copia2', cardId: INSETO, owner: 'opponent' }, { uid: 'copia3', cardId: INSETO, owner: 'opponent' });
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', CROSSOUT) });
    c.responde(alvo);
    assert.deepEqual([c.lado('player').banished.length, c.lado('opponent').banished.length], [1, 3]);
    assert.ok([...c.lado('player').deck, ...c.lado('opponent').deck].every((d) => d.cardId !== INSETO));
    assert.equal(c.prompt(), null);
  }],
  ['Crossout: monstro comum não mexe nos Decks', (c) => {
    const alvo = c.monstro('opponent', 0, ELFOS, 'SET');
    const antes = c.lado('opponent').deck.length;
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', CROSSOUT) });
    c.responde(alvo);
    assert.equal(c.lado('opponent').deck.length, antes);
    assert.equal(c.lado('opponent').banished.length, 1);
  }],
  ['Controlador: com Tributo, toma o monstro, ataca com ele e devolve no fim do turno', (c) => {
    const tributo = c.monstro('player', 0, SANGAN);
    c.lado('player').deck.push({ uid: 'busca', cardId: INSETO, owner: 'player' });
    const dragao = c.monstro('opponent', 0, DRAGAO_BRANCO);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', CONTROLADOR) });
    c.responde('CONTROL');
    c.responde(tributo);
    c.responde(dragao);
    // O efeito do Sangan tributado vem depois
    assert.equal(c.prompt(), 'SEARCH_DECK_TO_HAND');
    c.responde(c.engine.state.pendingPrompt!.options[0].id);
    assert.deepEqual(c.campo('player'), [DRAGAO_BRANCO]);
    c.ataca(0);
    assert.equal(c.lado('opponent').lp, 5000);
    c.faz({ type: 'END_TURN' });
    assert.deepEqual([c.campo('player'), c.campo('opponent')], [[], [DRAGAO_BRANCO]]);
  }],
  ['Controlador: sem monstro para oferecer, só muda a posição', (c) => {
    const alvo = c.monstro('opponent', 0, ELFOS);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', CONTROLADOR) });
    assert.equal(c.prompt(), 'ENEMY_CONTROLLER_TARGET');
    c.responde(alvo);
    assert.equal(c.lado('opponent').monsters[0]?.position, 'DEF');
  }],
  ['Controlador: tomar o atacante no meio do ataque interrompe a batalha', (c) => {
    const atacante = c.monstro('player', 0, DRAGAO_BRANCO);
    const defensor = c.monstro('opponent', 0, ELFOS);
    const magia = c.baixada('opponent', 0, CONTROLADOR);
    c.ataca(0);
    c.responde(defensor);
    c.responde(magia);
    c.responde('CONTROL');
    c.responde(defensor);
    c.responde(atacante);
    assert.equal(c.prompt(), null);
    assert.deepEqual([c.lado('player').lp, c.lado('opponent').lp], [8000, 8000]);
    assert.deepEqual([c.campo('player'), c.campo('opponent')], [[], [DRAGAO_BRANCO]]);
    c.faz({ type: 'END_TURN' });
    assert.deepEqual(c.campo('player'), [DRAGAO_BRANCO]);
  }],
  ['Controlador: recuperar um monstro emprestado o deixa em casa', (c) => {
    const dragao = c.monstro('opponent', 0, DRAGAO_BRANCO);
    const elfos = c.monstro('opponent', 1, ELFOS);
    const magia = c.baixada('opponent', 0, CONTROLADOR);
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', MUDANCA) });
    c.responde(dragao);
    c.ataca(0);
    c.responde(elfos);
    c.responde(magia);
    c.responde('CONTROL');
    c.responde(elfos);
    c.responde(dragao);
    c.faz({ type: 'END_TURN' });
    assert.deepEqual([c.campo('player'), c.campo('opponent')], [[], [DRAGAO_BRANCO]]);
  }],
  ['Os dois com 0 LP é empate', (c) => {
    c.lado('player').lp = 500;
    c.lado('opponent').lp = 1000;
    c.faz({ type: 'ACTIVATE_SPELL_HAND', handUid: c.mao('player', FOGO) });
    assert.equal(c.engine.state.winner, 'draw');
  }],
  ['Dano de batalha letal vence antes do dano do Marshmallon', (c) => {
    c.lado('player').lp = 800;
    c.lado('opponent').lp = 100;
    c.monstro('player', 0, DRAGAO_LANCA);
    const alvo = c.monstro('opponent', 0, MARSHMALLON, 'SET');
    c.ataca(0);
    c.responde(alvo);
    assert.equal(c.engine.state.winner, 'player');
  }],
  ['Atacante direto passa pela proteção de dois Capitães', (c) => {
    c.monstro('player', 0, JINZO7);
    c.monstro('opponent', 0, CAPITAO);
    c.monstro('opponent', 1, CAPITAO);
    c.ataca(0);
    c.responde('DIRECT');
    assert.equal(c.lado('opponent').lp, 7500);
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
