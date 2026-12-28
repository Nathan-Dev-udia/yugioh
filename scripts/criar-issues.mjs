/**
 * Cria no GitHub as issues da revisão de regras de 28/12/2026.
 * Requer `gh auth login`. Pula títulos que já existem, então pode rodar de novo sem duplicar.
 *
 * Uso: node scripts/criar-issues.mjs [--dry-run]
 */
import { execFileSync } from 'node:child_process';

const ISSUES = [
  {
    title: 'Duelo: corrigir os 5 erros de regra mais graves do motor',
    body: `## Objetivo
Corrigir os erros que mudam o resultado das partidas, com um teste por regra em \`scripts/test-regras.ts\`.

## Tarefas
- [ ] Magia de Campo baixada não podia ser ativada depois
- [ ] Não havia limite de 6 cartas na mão na Fase Final
- [ ] Tributo Torrencial e Buraco Armadilha Sem Fundo não respondiam a monstros revividos ou recrutados, nem a invocações que disparam efeito (ex.: Zaborg)
- [ ] D.D. Lady Guerreira não podia banir quando um dos monstros era destruído na batalha
- [ ] Faltava o replay: se o campo do defensor muda durante o ataque, o atacante escolhe outro alvo ou desiste`,
  },
  {
    title: 'Duelo: corrigir efeitos incompletos de cartas e o empate',
    body: `## Objetivo
Fazer estes casos seguirem o texto da carta e as regras, com um teste para cada em \`scripts/test-regras.ts\`.

## Tarefas
- [ ] Capitão Saqueador: impedir ataques aos outros Guerreiros do controlador
- [ ] Força de Ataque dos Goblins: hoje pode mudar de posição no próximo turno do dono; só deveria poder depois da Fase Final desse turno
- [ ] Ceifeiro de Espíritos: destruir-se quando for alvo de qualquer efeito, não só de Equipamento
- [ ] Livro da Lua: destruir os equipamentos do monstro virado para baixo
- [ ] O Nobre de Crossout: se o alvo era de Virar, banir as cópias dos dois Decks
- [ ] Controlador de Inimigos: adicionar o segundo efeito (tributar 1 monstro para tomar o controle)
- [ ] Os dois jogadores com 0 LP: declarar empate (hoje vence o jogador do turno), inclusive na tela final, na recompensa e no save`,
  },
  {
    title: 'Duelo: permitir resposta à ativação de cartas (corrente simples)',
    body: `## Objetivo
Hoje só dá para responder a ataques e invocações. Se o oponente usa Tufão Espacial Místico em uma armadilha baixada, o dono não pode ativá-la em resposta. É a maior diferença em relação ao jogo real.

## Tarefas
- [ ] Decidir o alcance: uma única resposta ou corrente completa (a visão do projeto deixa correntes profundas fora do escopo)
- [ ] Abrir janela de resposta quando uma Magia, Armadilha ou efeito é ativado
- [ ] Resolver a resposta antes do efeito original
- [ ] Ensinar a IA a usar a nova janela
- [ ] Permitir cartas rápidas do jogador do turno durante a Fase de Batalha`,
  },
  {
    title: 'Decks: definir tamanho e lista de cartas limitadas',
    body: `## Objetivo
Decidir o formato. Hoje o deck tem de 30 a 40 cartas e aceita 3 cópias de qualquer uma, inclusive Pote da Ganância e Raigeki. No jogo oficial são de 40 a 60 cartas, com lista de limitadas.

## Tarefas
- [ ] Decidir: manter 30 a 40 cartas (partidas mais rápidas) ou adotar 40 a 60
- [ ] Decidir quais cartas ficam limitadas a 1 ou 2 cópias
- [ ] Aplicar o limite na validação e no deckbuilder, com aviso visual
- [ ] Conferir se os decks dos NPCs e os modelos respeitam a regra`,
  },
  {
    title: 'Cartas: alinhar texto exibido e efeito executado',
    body: `## Objetivo
Algumas cartas mostram o texto oficial moderno, mas funcionam como na versão clássica.

## Tarefas
- [ ] Decidir o padrão: versão clássica (ajustar o texto em \`data/ptbr-overrides.json\`) ou moderna (ajustar o motor)
- [ ] Anel da Destruição: o texto limita ao turno do oponente e a monstros dele com ATK até os PV dele
- [ ] Sangan e Bruxa da Floresta Negra: o texto limita a uma vez por turno e impede usar a carta buscada naquele turno
- [ ] Revisar as demais cartas de efeito do pool`,
  },
  {
    title: 'Campanha: escolha do deck inicial e curva de dificuldade',
    body: `## Objetivo
O deck inicial ainda não foi definido. Ideia em avaliação: o jogador escolhe entre 3 decks no começo, como em Pokémon.

## Contexto
O deck provisório atual é idêntico ao da Helena (Mestra da Torre Arcana). Em 300 duelos por NPC, com a IA nos dois lados, ele venceu:

| NPC | Vitórias do deck inicial |
| --- | --- |
| Léo | 99% |
| Renan | 66% |
| Vulto | 75% |
| Helena | 51% |
| Kaio | 64% |
| Bruno | 59% |
| Marina | 34% |
| Kael | 65% |
| Dante | 93% |
| Sofia | 45% |
| Malik | 36% |
| Órion | 36% |

Números medidos antes das correções de regra; servem como referência.

## Tarefas
- [ ] Definir se haverá escolha entre 3 decks e o tema de cada um
- [ ] Montar decks iniciais mais fracos, que deem motivo para abrir pacotes
- [ ] Criar a cena de escolha no início da história
- [ ] Reforçar o deck do Dante
- [ ] Medir de novo a taxa de vitória por NPC`,
  },
  {
    title: 'Docs: remover informações antigas e contraditórias',
    body: `## Objetivo
Deixar README, AGENTS.md e \`docs/\` descrevendo o projeto atual.

## Tarefas
- [ ] Trocar as menções a mapa 3D estilo brinquedo por 2D pixel art
- [ ] Atualizar a quantidade de partidas do \`npm run test:duel\` (alguns trechos dizem 25; são 52)
- [ ] Atualizar o tamanho do pool (alguns trechos dizem 34 cartas; são 136)`,
  },
];

const dryRun = process.argv.includes('--dry-run');
const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input });

const existing = dryRun
  ? new Set()
  : new Set(
      JSON.parse(gh(['issue', 'list', '--state', 'all', '--limit', '500', '--json', 'title'])).map((i) => i.title),
    );

for (const { title, body } of ISSUES) {
  if (existing.has(title)) {
    console.log(`Já existe: ${title}`);
  } else if (dryRun) {
    console.log(`\n### ${title}\n${body}`);
  } else {
    console.log(gh(['issue', 'create', '--title', title, '--body-file', '-'], body).trim());
  }
}
