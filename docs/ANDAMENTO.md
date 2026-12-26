# Andamento do projeto

> Retrato de **26/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

## Onde estamos

A **Fase 0** (base do projeto, documentação e esqueleto compilável) foi montada em `F:\projetos\jogo\yugi` seguindo a arquitetura do `projeto-mago`: Vite + TypeScript estrito multipágina, engine separada de dados e documentação clara antes do primeiro código de motor.

Não há `git init`, `git commit` nem instalação de `three` ainda — aguardando as decisões abaixo.

### Pronto
- Configuração do projeto (`package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`)
- Regras para agentes de IA ([AGENTS.md](../AGENTS.md))
- Documentação de visão, arquitetura e comparação Caminho A vs B ([VISAO_E_DIRECAO.md](VISAO_E_DIRECAO.md))
- Documentação de obtenção de cartas, PT-BR/EN, imagens e efeitos ([CARTAS_E_DADOS.md](CARTAS_E_DADOS.md))
- Contrato canônico `CardDef` e `CardCatalog` (`src/cards/types.ts`)
- Hub de desenvolvimento (`/`) e esqueleto visual da bancada feia de duelo (`/duelo.html`) com inspetor de carta e dados de exemplo em memória

## Ambiente verificado (Windows)
- **Presentes:** Node `v22.17.0`, npm `11.4.2`, `git`, Python `3.13`, `.NET SDK 10.0` (runtimes 8, 9 e 10).
- **Ausentes:** compiladores C++ (`g++`, `cmake`, `cl`).
- Implicação: se escolhermos o **Caminho A**, o `ocgcore` deverá ser usado como binário pré-compilado em `vendor/`, e a ponte local / `WindBot` pode rodar via `.NET` ou `Node`.

## Próximas etapas (após as decisões do Nathan)
1. **Sincronizador offline de cartas** (`scripts/sync-cards`): baixar o catálogo da YGOPRODeck API (com merge de idioma e cache local de imagens do pool escolhido).
2. **Protótipo do motor na Fase 1** conectado à bancada `/duelo.html`:
   - Caminho A: ponte local WebSocket + `ocgcore` pré-compilado + `WindBot` + tratadores de prompts.
   - Caminho B: motor enxuto em TypeScript + IA heurística para decks simples + pool inicial de cartas.
3. **Teste de fogo:** jogar uma partida inteira (jogador vs bot) do início ao fim sem congelar + modo bot de verificação automática.
4. **Deckbuilder e abertura de pacotes** em página isolada (`/deck.html`).
5. **Mapa RPG estilo Pokémon e Save.**

## Decisões do Nathan
1. **Motor de duelo:** **Caminho A** (`ocgcore` + `WindBot` via ponte local) ou **Caminho B** (motor próprio em TypeScript, escopo enxuto de ~150–250 cartas — e qual formato: clássico/GOAT, Speed Duel ou simplificado)?
2. **Idioma do catálogo de cartas:** **PT-BR com fallback EN** (recomendado) ou **apenas EN**?
3. **Visual futuro do mapa RPG:** **3D estilo brinquedo / câmera alta com Three.js** (padrão `projeto-mago`) ou **2D top-down** (estilo Pokémon GBA/DS / Tag Force)?
