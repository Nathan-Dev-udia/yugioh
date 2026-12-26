# Projeto Yugi *(título provisório)*

Um jogo de cartas estilo **Yu-Gi-Oh!** combinado com uma progressão de **RPG estilo Pokémon** (mapa, duelistas/NPCs, abertura de pacotes, deckbuilder e save), construído sobre a mesma disciplina de arquitetura do `projeto-mago`: **Vite + TypeScript estrito**, **engine separada de dados**, **páginas isoladas por fatia** e **verificação automatizada**.

📌 **Proposta, pilares e decisões de arquitetura (Caminho A vs Caminho B):** [docs/VISAO_E_DIRECAO.md](docs/VISAO_E_DIRECAO.md)

🃏 **Como obter cartas, descrições (PT-BR/EN), imagens e efeitos:** [docs/CARTAS_E_DADOS.md](docs/CARTAS_E_DADOS.md)

📊 **Situação atual, próximos passos e decisões abertas:** [docs/ANDAMENTO.md](docs/ANDAMENTO.md)

🤖 **Regras para agentes de IA (Antigravity etc.):** [AGENTS.md](AGENTS.md)

> **Momento atual (Fase 0):** base do repositório, documentação, contrato `CardDef` e esqueleto da bancada `/duelo.html` prontos e compilando. As decisões de motor de duelo e visual do mapa seguem abertas para o Nathan.

---

## Como rodar

Funciona igual no **Windows** e no **Linux**. Precisa de **Node.js** (20+) e **git**.

```bash
npm install
npm run dev
```

Endereços locais (porta padrão `5173`):

- `http://localhost:5173/`: **Hub de desenvolvimento** (links para as bancadas e resumo das fases)
- `http://localhost:5173/duelo.html`: **Bancada de duelo** (esqueleto feio e isolado — zonas, status, prompts do motor, log de eventos e inspetor de carta via `CardDef`)

Verificação de tipos e build de produção:

```bash
npm run typecheck
npm run build
```

---

## Roteiro por fases

A regra central deste projeto é **validar o combate antes de construir o RPG**.

### Fase 0 — Base, documentação e decisões *(atual)*
- [x] Configuração Vite + TypeScript estrito multipágina
- [x] `AGENTS.md`, `docs/VISAO_E_DIRECAO.md`, `docs/CARTAS_E_DADOS.md` e `docs/ANDAMENTO.md`
- [x] Contrato canônico de cartas (`src/cards/types.ts`)
- [x] Esqueleto inicial da bancada `/duelo.html`
- [ ] Decidir **Caminho A (`ocgcore` + `WindBot`)** vs **Caminho B (motor próprio em TypeScript)**
- [ ] Decidir idioma do catálogo (**PT-BR com fallback EN** vs **só EN**)
- [ ] Decidir visual futuro do mapa RPG (**3D estilo brinquedo com Three.js** vs **2D**)

### Fase 1 — Teste de fogo: duelo feio de ponta a ponta
- [ ] Conectar o motor escolhido à bancada `/duelo.html`
- [ ] Tratar todos os prompts necessários sem congelar a partida
- [ ] Jogar uma partida inteira (jogador vs bot) do primeiro turno até a tela de vitória/derrota
- [ ] Criar modo de bot/teste automático para detectar travamentos e regressões

### Fase 2 — Catálogo de cartas, Deckbuilder e pacotes
- [ ] Script offline `scripts/sync-cards` (YGOPRODeck API + fallback + cache local de imagens)
- [ ] Integração com `cards.cdb` / `CardScripts` (caso Caminho A) ou biblioteca de efeitos data-driven em TS (caso Caminho B)
- [ ] Página isolada de Deckbuilder e abertura de pacotes

### Fase 3 — Mapa RPG estilo Pokémon e Save
- [ ] Mapa inicial com NPCs e progressão de decks/recompensas
- [ ] Save persistente (coleção, decks, pacotes abertos, progresso no mapa)
- [ ] Polimento visual, áudio e conferência automática por screenshot

---

## Estrutura do projeto

```text
yugi/
├── AGENTS.md                  # Regras do workspace para agentes de IA
├── README.md                  # Este arquivo
├── index.html                 # Hub de desenvolvimento (/)
├── duelo.html                 # Bancada isolada de duelo (/duelo.html)
├── vite.config.ts             # Configuração multipágina do Vite
├── tsconfig.json              # TypeScript estrito
├── package.json
├── docs/
│   ├── VISAO_E_DIRECAO.md     # Arquitetura, pilares e Caminho A vs B
│   ├── CARTAS_E_DADOS.md      # Estratégia de cartas, PT-BR/EN, imagens e efeitos
│   └── ANDAMENTO.md           # Estado atual e decisões abertas
└── src/
    ├── main.ts                # Entrada do hub
    ├── duelMain.ts            # Entrada da bancada de duelo
    ├── cards/
    │   └── types.ts           # Contrato canônico CardDef e CardCatalog
    └── styles/
        └── base.css           # Estilos base compartilhados
```
