# Orientações para agentes de IA (Antigravity, Claude, Gemini, etc.)

Este arquivo é lido automaticamente pelo Antigravity (regras de workspace). Siga-o em toda tarefa neste repositório.

## Antes de qualquer coisa

1. Leia **[docs/VISAO_E_DIRECAO.md](docs/VISAO_E_DIRECAO.md)**: proposta, decisões de arquitetura abertas (Caminho A vs Caminho B), abordagem de fatia vertical e direção visual.
2. Leia **[docs/CARTAS_E_DADOS.md](docs/CARTAS_E_DADOS.md)**: de onde vêm as cartas, descrições (PT-BR/EN), imagens e como texto se separa da lógica executável do efeito.
3. Leia **[docs/ANDAMENTO.md](docs/ANDAMENTO.md)**: o que já está pronto, próximas etapas e decisões pendentes do Nathan.
4. Leia **[README.md](README.md)**: como rodar o projeto e o roteiro das fases.

## O projeto em uma linha

Jogo de cartas estilo **Yu-Gi-Oh!** com progressão **RPG estilo Pokémon** (mapa, NPCs, abertura de pacotes, deckbuilder e save), seguindo a arquitetura disciplinada do `projeto-mago`: **Vite + TypeScript estrito**, **engine separada de dados** e **páginas isoladas por fatia**.

## Regras

### Não faça sem pedido explícito
- **Não troque de motor ou stack** (nem escolha Caminho A vs B por conta própria, nem instale frameworks pesados ou `three` antes da decisão de 3D vs 2D).
- **Não consulte APIs externas de cartas em tempo de execução no jogo** (ex.: YGOPRODeck API dentro do cliente). Cartas e imagens devem ser sincronizadas por script offline para cache local.
- **Não faça `git init`, `git commit` nem `git push`** sem o Nathan pedir.
- **Não apague** protótipos antigos ou arquivos de dados sem autorização.

### Arquitetura e ordem de trabalho
- **Duelo primeiro (fatia vertical):** não comece pelo mapa estilo Pokémon, loja ou história. Primeiro prove um `/duelo.html` feio jogando uma partida completa do início ao fim sem travar em prompts.
- **Engine separada de conteúdo:** catálogo de cartas, textos, decks de NPCs, pacotes, diálogos e mapas devem ficar em **arquivos de dados**, nunca espalhados como constantes soltas na lógica de UI.
- **Contrato canônico `CardDef`:** a interface (duelo, inspetor de cartas, deckbuilder) sempre consome `CardDef` (`src/cards/types.ts`), independente de o motor atrás ser `ocgcore` (Caminho A) ou TypeScript próprio (Caminho B).
- **Páginas isoladas:** use páginas dedicadas no Vite (`duelo.html`, futuramente `deck.html`, `mapa.html`) para testar cada sistema sozinho antes de integrar tudo.

### Código
- TypeScript estrito (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **`npx tsc --noEmit` precisa passar** antes de considerar qualquer tarefa pronta.
- Comentários e documentação em **português**.
- Mantenha leve: evite dependências pesadas sem necessidade real.

### Verifique no navegador (obrigatório para mudanças de UI)
- Rode `npm run dev` e confira visualmente:
  - `http://localhost:5173/`: hub de desenvolvimento
  - `http://localhost:5173/duelo.html`: bancada feia de duelo (status, zonas, prompts, log e inspetor)
- Quando houver mudanças visuais ou de fluxo de prompt, gere screenshot ou valide via bot de teste e relate honestamente qualquer bug ou trava encontrada.

## Ambiente

- O Nathan usa **Windows e Linux**. Comandos, caminhos em scripts e instruções devem servir aos dois.
- Ambiente atual verificado (Windows): Node `v22.17.0`, npm `11.4.2`, `git`, Python `3.13`, `.NET SDK 10.0` (runtimes 8, 9 e 10). Sem compilador C++ local (`g++`, `cmake`, `cl`).
- `node_modules/`, `dist/`, `data/cache/` e `vendor/` não vão para o git.

## Estrutura

- `index.html` + `src/main.ts`: hub simples de desenvolvimento
- `duelo.html` + `src/duelMain.ts`: bancada feia de duelo (foco da Fase 1)
- `src/cards/types.ts`: contrato canônico `CardDef` e `CardCatalog`
- `src/styles/base.css`: estilos base leves e legíveis
- `docs/`: visão, dados de cartas e andamento
- `data/cache/` *(futuro, ignorado no git)*: catálogo sincronizado e imagens cacheadas
- `vendor/` *(futuro, ignorado no git)*: binários pré-compilados opcionais do Caminho A (`ocgcore`, `WindBot`, `cards.cdb`, `CardScripts`)
