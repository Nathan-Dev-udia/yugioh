# Projeto Yugi *(título provisório)*

Um jogo de cartas estilo **Yu-Gi-Oh!** combinado com uma progressão de **RPG estilo Pokémon** (mapa 3D estilo brinquedo, duelistas/NPCs, abertura de pacotes, deckbuilder e save), **100% em PT-BR**, construído sobre a disciplina de arquitetura do `projeto-mago`: **Vite + TypeScript estrito**, **engine separada de dados**, **páginas isoladas por fatia** e **verificação automatizada**.

📌 **Proposta, pilares e decisões fechadas:** [docs/VISAO_E_DIRECAO.md](docs/VISAO_E_DIRECAO.md)

🃏 **Como obter cartas 100% PT-BR, imagens e efeitos data-driven:** [docs/CARTAS_E_DADOS.md](docs/CARTAS_E_DADOS.md)

📖 **História oficial:** [docs/HISTORIA.md](docs/HISTORIA.md) — *A Liga dos Duelos e as Relíquias Perdidas*

📊 **Situação atual e próximos passos:** [docs/ANDAMENTO.md](docs/ANDAMENTO.md)

🤖 **Regras para agentes de IA (Antigravity etc.):** [AGENTS.md](AGENTS.md)

> **Momento atual (Fase 2):** motor próprio em TypeScript (**Caminho B**), **136 cartas 100% PT-BR**, **Save/DP/Coleção**, **4 Pacotes de Reforço**, **`/deck.html` (Deckbuilder + Pacotes)** e **`/duelo.html` redesenhado em 2.5D** inspirado nas referências de `arq/`.

---

## Como rodar

Funciona igual no **Windows** e no **Linux**. Precisa de **Node.js** (22+) e **git**.

```bash
npm install
npm run sync:cards   # baixa catálogo 100% PT-BR e cache local de imagens
npm run dev
```

As peças dos personagens e do cenário (LPC) já vêm no repositório; `npm run sync:lpc` só é preciso ao adicionar peças em `src/character/appearance.ts` ou `src/world/sceneAssets.ts`.

Endereços locais (porta padrão `5173`):

- `http://localhost:5173/`: **Hub de desenvolvimento** (resumo vivo do save, insígnias + links para as páginas)
- `http://localhost:5173/inicio.html`: **Abertura** (conversa com a Lina, nome e criador de personagem; `?editar=1` muda o visual depois)
- `http://localhost:5173/mapa.html`: **Mapa RPG 2D Pixel Art (A Liga dos Duelos)** — 10 cidades estilo Pokémon DS, Mapa da Região `[M]` e 14 NPCs
- `http://localhost:5173/duelo.html`: **Tabuleiro de duelo 2.5D** (Duelo Livre ou Campanha via `?npc=<id>&from=mapa`)
- `http://localhost:5173/deck.html`: **Deckbuilder & Loja de Pacotes** (estilo Millennium Duels, 4 pacotes temáticos)
- `http://localhost:5173/duelo.html?bot=auto`: **Teste automático na UI** (roda bateria de partidas e mostra o resumo na tela e no console)

Verificações:

```bash
npm run typecheck    # tsc --noEmit (obrigatório)
npm run test:duel    # 40 partidas completas Bot vs Bot + validação dos pacotes + testes de regra
npm run test:mapas   # confere se tudo em cada mapa é alcançável
npm run test:torneio # confere os decks e as chaves das copas
npm run test:trocas  # confere trocas de cartas e coleções
npm run test:desafios # confere se cada desafio de um turno tem solução
npm run build        # tsc --noEmit + vite build
```

---

## Roteiro por fases

A regra central deste projeto é **validar o combate antes de construir o RPG**.

### Fase 0 — Base, documentação e decisões *(concluída)*
- [x] Configuração Vite + TypeScript estrito multipágina
- [x] `AGENTS.md`, `docs/VISAO_E_DIRECAO.md`, `docs/CARTAS_E_DADOS.md` e `docs/ANDAMENTO.md`
- [x] Contrato canônico de cartas (`src/cards/types.ts`)
- [x] Decisões fechadas: **Caminho B (TS próprio)**, **100% PT-BR**, **3D estilo brinquedo (Three.js) na Fase 3**

### Fase 1 — Duelo jogável de ponta a ponta *(concluída)*
- [x] Pipeline offline `npm run sync:cards` em lotes (**136 cartas clássicas 100% PT-BR** + imagens locais em `public/cards/`)
- [x] Tradutores PT-BR de rótulos (`src/cards/labelsPt.ts`)
- [x] Motor puro em TypeScript (`src/duel/engine.ts`) com regras clássicas, Campo, Banidas, equipamentos, flips, triggers, ignição, Invocação-Especial, Jinzo, perfurante, indestrutíveis e janelas de resposta
- [x] IA heurística genérica (`src/duel/ai.ts`) que pilota qualquer deck
- [x] Quatro decks temáticos de 30 cartas (`Mago`, `Dragão`, `Guerreiros` e `Controle` em `src/duel/decks.ts`)
- [x] Teste automatizado de 40 partidas Bot vs Bot (`npm run test:duel`) e `?bot=auto` na UI

### Fase 2 — Deckbuilder, Pacotes, Save e Tabuleiro 2.5D *(atual)*
- [x] Sistema de Save em `localStorage` (`src/game/progress.ts`): DP, coleção, deck customizado, vitórias/derrotas e recompensas pós-duelo
- [x] 4 Pacotes temáticos (`src/cards/packs.ts`) cobrindo **100% das 136 cartas** com raridade (`Comum`, `Rara`, `Super Rara`, `Ultra Rara`)
- [x] Página isolada `/deck.html` (montagem/validação de deck + abertura de pacotes com revelação de cartas)
- [x] Redesign do tabuleiro `/duelo.html` inspirado nas referências visuais de `arq/`
- [x] História oficial escolhida em [docs/HISTORIA.md](docs/HISTORIA.md) (*A Liga dos Duelos e as Relíquias Perdidas*)
- [ ] Expandir catálogo para ~200+ cartas (incluindo Fusão/Ritual se desejado) e mais decks de NPCs

### Fase 3 — Mapa RPG 2D Pixel Art estilo Pokémon DS *(atual)*
- [x] História oficial (*A Liga dos Duelos e as Relíquias Perdidas*)
- [x] Overworld 2D Pixel Art em Canvas puro (sem Three.js), seguindo referências de Pokémon HeartGold/SoulSilver em `arq/`
- [x] 10 cidades/biomas em tiles (`src/world/townMaps.ts`), 14 NPCs, 8 Mestres de Arena, Grande Torneio e lojas de pacotes
- [x] Mapa da Região 2D (`[M]`, inspirado em `arq/map.jfif`) com viagem rápida
- [ ] Áudio procedural (Web Audio) e interiores das Arenas/Lojas se desejado

---

## Estrutura do projeto

```text
yugi/
├── AGENTS.md                   # Regras do workspace para agentes de IA
├── README.md                   # Este arquivo
├── index.html                  # Hub de desenvolvimento (/)
├── duelo.html                  # Tabuleiro de duelo 2.5D (/duelo.html)
├── deck.html                   # Deckbuilder & Loja de Pacotes (/deck.html)
├── vite.config.ts              # Configuração multipágina do Vite
├── tsconfig.json               # TypeScript estrito
├── package.json
├── data/
│   └── pool-fase1.json         # Pool de 136 cartas e mapeamento de effectId
├── scripts/
│   ├── sync-cards.mjs          # Sincronizador offline YGOPRODeck PT-BR + imagens
│   └── test-duel.ts            # 40 partidas Bot vs Bot + cobertura dos pacotes
├── public/
│   ├── data/cards-fase1.json   # Catálogo gerado 100% PT-BR
│   └── cards/                  # Cache local de miniaturas (.jpg, ignorado no git)
├── arq/                        # Referências visuais (ignorado no git)
├── docs/
│   ├── VISAO_E_DIRECAO.md      # Arquitetura, pilares e decisões fechadas
│   ├── CARTAS_E_DADOS.md       # Estratégia de cartas 100% PT-BR, imagens e efeitos
│   ├── HISTORIA.md             # 3 ideias de história estilo Pokémon
│   └── ANDAMENTO.md            # Estado atual e próximas etapas
└── src/
    ├── main.ts                 # Menu principal
    ├── duelMain.ts             # Entrada do tabuleiro 2.5D
    ├── deckMain.ts             # Entrada do deckbuilder & loja de pacotes
    ├── cards/
    │   ├── types.ts            # Contrato canônico CardDef e CardCatalog
    │   ├── labelsPt.ts         # Rótulos PT-BR (atributos, raças, fases, posições)
    │   └── packs.ts            # 4 pacotes temáticos e raridade
    ├── game/
    │   └── progress.ts         # Save localStorage (DP, coleção, deck, placar)
    ├── duel/
    │   ├── types.ts            # Tipos de estado, ações e prompts do duelo
    │   ├── decks.ts            # 4 decks temáticos de teste
    │   ├── engine.ts           # Motor puro de regras em TypeScript
    │   └── ai.ts               # IA heurística genérica
    └── styles/
        ├── base.css            # Estilos base compartilhados
        ├── duelBoard.css       # Tabuleiro 2.5D inspirado em arq/
        └── deck.css            # Deckbuilder e revelação de pacotes
```
