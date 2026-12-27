# Projeto Yugi *(título provisório)*

Um jogo de cartas estilo **Yu-Gi-Oh!** combinado com uma progressão de **RPG estilo Pokémon** (mapa 3D estilo brinquedo, duelistas/NPCs, abertura de pacotes, deckbuilder e save), **100% em PT-BR**, construído sobre a disciplina de arquitetura do `projeto-mago`: **Vite + TypeScript estrito**, **engine separada de dados**, **páginas isoladas por fatia** e **verificação automatizada**.

📌 **Proposta, pilares e decisões fechadas:** [docs/VISAO_E_DIRECAO.md](docs/VISAO_E_DIRECAO.md)

🃏 **Como obter cartas 100% PT-BR, imagens e efeitos data-driven:** [docs/CARTAS_E_DADOS.md](docs/CARTAS_E_DADOS.md)

📊 **Situação atual e próximos passos:** [docs/ANDAMENTO.md](docs/ANDAMENTO.md)

🤖 **Regras para agentes de IA (Antigravity etc.):** [AGENTS.md](AGENTS.md)

> **Momento atual (Fase 1):** motor próprio em TypeScript (**Caminho B**), catálogo offline de **136 cartas 100% PT-BR** com artes em cache local, IA heurística genérica, 4 decks temáticos e bancada `/duelo.html` jogável do início ao fim.

---

## Como rodar

Funciona igual no **Windows** e no **Linux**. Precisa de **Node.js** (22+) e **git**.

```bash
npm install
npm run sync:cards   # baixa catálogo 100% PT-BR e cache local de imagens
npm run dev
```

Endereços locais (porta padrão `5173`):

- `http://localhost:5173/`: **Hub de desenvolvimento** (links para as bancadas e resumo das fases)
- `http://localhost:5173/duelo.html`: **Bancada de duelo** (jogável: Jogador vs Bot, Assistir Bot vs Bot, Bot de Teste)
- `http://localhost:5173/duelo.html?bot=auto`: **Teste automático na UI** (roda bateria de partidas e mostra o resumo na tela e no console)

Verificações:

```bash
npm run typecheck    # tsc --noEmit (obrigatório)
npm run test:duel    # 25 partidas completas Bot vs Bot com checagem de invariantes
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

### Fase 1 — Duelo jogável de ponta a ponta *(atual)*
- [x] Pipeline offline `npm run sync:cards` em lotes (**136 cartas clássicas 100% PT-BR** + imagens locais em `public/cards/`)
- [x] Tradutores PT-BR de rótulos (`src/cards/labelsPt.ts`)
- [x] Motor puro em TypeScript (`src/duel/engine.ts`) com regras clássicas, Campo, Banidas, equipamentos, flips, triggers, ignição, Invocação-Especial, Jinzo, perfurante, indestrutíveis e janelas de resposta
- [x] IA heurística genérica (`src/duel/ai.ts`) que pilota qualquer deck
- [x] Quatro decks temáticos de 30 cartas (`Mago`, `Dragão`, `Guerreiros` e `Controle` em `src/duel/decks.ts`)
- [x] Bancada `/duelo.html` jogável com prompts claros, Zona de Campo, Banidas, inspetor com imagem e log em PT-BR
- [x] Teste automatizado de 40 partidas Bot vs Bot (`npm run test:duel`) e `?bot=auto` na UI

### Fase 2 — Expansão do pool, Deckbuilder e pacotes
- [ ] Expandir catálogo 100% PT-BR para ~150–250 cartas e mais handlers de efeitos em `src/duel/`
- [ ] Página isolada `/deck.html` (montagem/validação de deck e abertura de pacotes)
- [ ] Mais decks de NPCs (Rota 1, intermediários, chefes)

### Fase 3 — Mapa RPG 3D estilo Pokémon e Save
- [ ] Instalar `three` e criar mapa 3D estilo brinquedo / câmera alta (padrão `projeto-mago`)
- [ ] NPCs, progressão, recompensas e save persistente
- [ ] Polimento visual da arena de duelo, áudio e conferência automática por screenshot

---

## Estrutura do projeto

```text
yugi/
├── AGENTS.md                   # Regras do workspace para agentes de IA
├── README.md                   # Este arquivo
├── index.html                  # Hub de desenvolvimento (/)
├── duelo.html                  # Bancada jogável de duelo (/duelo.html)
├── vite.config.ts              # Configuração multipágina do Vite
├── tsconfig.json               # TypeScript estrito
├── package.json
├── data/
│   └── pool-fase1.json         # Pool inicial de 34 cartas e mapeamento de effectId
├── scripts/
│   ├── sync-cards.mjs          # Sincronizador offline YGOPRODeck PT-BR + imagens
│   └── test-duel.ts            # Bateria de 25 partidas Bot vs Bot
├── public/
│   ├── data/cards-fase1.json   # Catálogo gerado 100% PT-BR
│   └── cards/                  # Cache local de miniaturas (.jpg, ignorado no git)
├── docs/
│   ├── VISAO_E_DIRECAO.md      # Arquitetura, pilares e decisões fechadas
│   ├── CARTAS_E_DADOS.md       # Estratégia de cartas 100% PT-BR, imagens e efeitos
│   └── ANDAMENTO.md            # Estado atual e próximas etapas
└── src/
    ├── main.ts                 # Entrada do hub
    ├── duelMain.ts             # Entrada da bancada de duelo
    ├── cards/
    │   ├── types.ts            # Contrato canônico CardDef e CardCatalog
    │   └── labelsPt.ts         # Rótulos PT-BR (atributos, raças, fases, posições)
    ├── duel/
    │   ├── types.ts            # Tipos de estado, ações e prompts do duelo
    │   ├── decks.ts            # Decks de teste (Mago e Dragão)
    │   ├── engine.ts           # Motor puro de regras em TypeScript
    │   └── ai.ts               # IA heurística genérica
    └── styles/
        └── base.css            # Estilos base compartilhados
```
