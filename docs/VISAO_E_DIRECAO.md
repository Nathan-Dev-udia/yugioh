# Visão, direção e arquitetura do projeto

> Documento de referência para pessoas e agentes de IA.
> Leia antes de propor mudanças de engine, escopo ou estrutura.
> Última revisão: 27/12/2026.

---

## 1. A proposta

Um jogo **100% em PT-BR** que junta **duelos estilo Yu-Gi-Oh!** com a **progressão de RPG estilo Pokémon**: explorar rotas/áreas em 3D estilo brinquedo, enfrentar duelistas de dificuldade crescente, ganhar pontos/moedas, abrir pacotes de reforço, montar decks e salvar o progresso.

O maior risco desse tipo de projeto não é o mapa RPG — é o **sistema de duelo** e o efeito 80/20 (os primeiros 70% ficam prontos rápido, e os últimos 30% viram travamentos em prompts, estados dessincronizados e cola técnica difícil de manter).

Por isso, este projeto adota a disciplina que funcionou no `projeto-mago`:

1. **Duelo primeiro (teste de fogo):** antes de desenhar mapa, diálogos ou loja, colocamos de pé uma bancada `/duelo.html` feia (botões, zonas, prompts e log) capaz de jogar partidas completas do começo ao fim sem congelar.
2. **Páginas isoladas por fatia:** o Vite é configurado em modo multipágina (`index.html`, `duelo.html`, futuramente `deck.html`, `mapa.html`). Cada sistema é testado sozinho antes de integrar.
3. **Engine separada de conteúdo (dados):** cartas, textos, decks de NPCs, pacotes, diálogos e mapas vivem em arquivos de dados, separados da lógica de interface e de renderização.
4. **Contrato canônico desacoplado:** a UI de duelo, o inspetor de carta e o deckbuilder falam sempre com `CardDef` (`src/cards/types.ts`).
5. **Verificação automática:** `npx tsc --noEmit` obrigatório, bateria `npm run test:duel` (25 partidas Bot vs Bot validando invariantes) e conferência visual no navegador em mudanças de UI.
6. **Leveza e portabilidade:** roda bem em máquina modesta, tanto no **Windows** quanto no **Linux**.

---

## 2. Por que `/duelo.html` nasce feio e isolado

Fazer o mapa primeiro gera sensação falsa de progresso porque é a parte mais fácil e gostosa. Se o motor de duelo travar depois, semanas de RPG ficam reféns de um combate quebrado.

A bancada `/duelo.html` da Fase 1 existe para provar que:

> *"Conseguimos jogar partidas inteiras (jogador vs bot e bot vs bot) sem travar em nenhum prompt, com estado consistente e todos os textos em português."*

---

## 3. Decisões arquiteturais fechadas (27/12/2026)

### Decisão #1 — Motor de duelo: **Caminho B (Motor próprio em TypeScript)**
- **100% TypeScript puro**, sem compilação C++, sem binários externos e sem servidor/ponte local — idêntico à simplicidade do `projeto-mago`.
- **Regras clássicas/enxutas:** 8000 LP, 5 zonas de Monstro, 5 zonas de Magia/Armadilha, tributos (0/1/2), posição de batalha, Flip, Equipamento, janelas de resposta simples (armadilhas/magias rápidas/handtraps).
- **Escopo de cartas:** sem teto; cresce um deck por vez, porque cada efeito é programado e testado à mão. A Fase 1 começou com um **pool curado de 34 cartas clássicas** que exercita todos os tipos de prompt.
- **IA heurística genérica (`src/duel/ai.ts`):** sabe pilotar qualquer deck (inclusive decks simples de NPCs da Rota 1), sem scripts hardcoded por deck.
- **Por que descartamos o Caminho A (`ocgcore` + `WindBot`) agora:** evitamos cola binária C++/C#/WebSocket, compilação/binários pré-compilados em `vendor/`, complexidade de prompts modernos e a limitação do WindBot só jogar bem com decks pré-programados.

### Decisão #2 — Idioma: **100% PT-BR**
- Apenas cartas com **tradução oficial em português** na YGOPRODeck API (`?language=pt`) entram no pool (ou com tradução manual explícita em `data/ptbr-overrides.json`).
- Todos os rótulos da interface que vêm em inglês da API (`type`, `frameType`, `race`, `attribute`) são traduzidos por `src/cards/labelsPt.ts`.
- Fases, posições, botões, prompts, banners e logs são 100% em português.

### Decisão #3 — Visual do mapa RPG (Fase 3): **2D Pixel Art estilo Pokémon HeartGold/SoulSilver (DS)**
- Atualizada em 27/12/2026 após feedback visual do Nathan sobre o protótipo 3D (substituído pelas referências de Pokémon DS em `arq/`).
- Implementado em **Canvas 2D puro** (zero Three.js, muito mais leve): 10 cidades/biomas em tiles `22×15`, sprite pixel art do duelista em 4 direções, caixa de diálogo estilo DS e **Mapa da Região 2D (`[M]`)** inspirado em `arq/map.jfif`.

---

## 4. Fora de escopo por enquanto

- Multiplayer online (planejado para depois: issue #22).
- Mecânicas modernas complexas (Pêndulo, Link, Chains múltiplas em cascata profunda).
- Animações 3D cinematográficas de monstros saindo das cartas.
- Construir mapa, loja, diálogos ou história antes de fechar o ciclo de duelo e deckbuilder.
- Instalar `three` antes da Fase 3.
