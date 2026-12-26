# Visão, direção e arquitetura do projeto

> Documento de referência para pessoas e agentes de IA.
> Leia antes de propor mudanças de engine, escopo ou estrutura.
> Última revisão: 26/12/2026.

---

## 1. A proposta

Um jogo que junta **duelos estilo Yu-Gi-Oh!** com a **progressão de RPG estilo Pokémon**: explorar rotas/áreas, enfrentar duelistas de dificuldade crescente, ganhar moedas/pontos, abrir pacotes de reforço, montar decks e salvar o progresso.

O maior risco desse tipo de projeto não é o mapa RPG — é o **sistema de duelo** e o efeito 80/20 (os primeiros 70% ficam prontos rápido, e os últimos 30% viram travamentos em prompts, estados dessincronizados e cola técnica difícil de manter).

Por isso, este projeto adota a disciplina que funcionou no `projeto-mago`:

1. **Duelo primeiro (teste de fogo):** antes de desenhar mapa, diálogos ou loja, colocamos de pé uma bancada `/duelo.html` feia (só botões, zonas e log) capaz de jogar uma partida completa do começo ao fim sem congelar.
2. **Páginas isoladas por fatia:** o Vite é configurado em modo multipágina (`index.html`, `duelo.html`, futuramente `deck.html`, `mapa.html`). Cada sistema é testado sozinho antes de integrar.
3. **Engine separada de conteúdo (dados):** cartas, textos, decks de NPCs, pacotes, diálogos e mapas vivem em arquivos de dados, separados da lógica de interface e de renderização.
4. **Contrato canônico desacoplado:** a UI de duelo, o inspetor de carta e o deckbuilder falam sempre com `CardDef` (`src/cards/types.ts`), independente de qual motor roda por trás.
5. **Verificação automática:** `npx tsc --noEmit` obrigatório, modo bot para simular duelos e detectar travamentos, e conferência visual no navegador/screenshots em mudanças de UI.
6. **Leveza e portabilidade:** roda bem em máquina modesta, tanto no **Windows** quanto no **Linux**.

---

## 2. Por que `/duelo.html` nasce feio e isolado

Fazer o mapa primeiro gera sensação falsa de progresso porque é a parte mais fácil e gostosa. Se o motor de duelo travar depois, semanas de RPG ficam reféns de um combate quebrado.

A bancada `/duelo.html` da Fase 1 existe exclusivamente para responder, em poucos dias, uma pergunta binária:

> *"Conseguimos jogar uma partida inteira (jogador vs bot) sem travar em nenhum prompt e com o estado sincronizado do primeiro turno ao fim?"*

Sem animações, sem efeitos de partícula, sem 3D. Só:
- painel de LP, turno e fase;
- zonas do campo em grade simples;
- área dedicada de **prompts do motor** (onde toda decisão vira botão claro);
- **log de eventos/protocolo** para debugar qualquer estado na hora;
- **inspetor de carta** lendo `CardDef`.

---

## 3. Decisão arquitetural aberta #1 — Motor de duelo

Esta é a decisão mais importante do projeto. O ambiente local atual do Nathan já foi verificado:

- **Instalado:** Node `v22.17.0`, npm `11.4.2`, `git`, Python `3.13`, `.NET SDK 10.0` (runtimes 8, 9 e 10).
- **Não instalado:** compiladores C++ (`g++`, `cmake`, `cl`).

Abaixo estão os dois caminhos viáveis:

| Critério | Caminho A — `ocgcore` + `WindBot` (ponte local) | Caminho B — Motor próprio em TypeScript |
| --- | --- | --- |
| Fidelidade de regras | Completa (nível *Link Evolution* / *EDOPro*), milhares de cartas já prontas em Lua | Escopo enxuto (ex.: clássico, GOAT ou Speed Duel), ~150–250 cartas iniciais |
| Infraestrutura local | Precisa de **binário pré-compilado** do `ocgcore` (ex.: release oficial do ProjectIgnis/EDOPro, evitando compilar C++) + ponte local em `.NET` ou `Node` expondo WebSocket para o navegador | **Zero infraestrutura nativa** — 100% TypeScript puro no navegador, igual ao `projeto-mago` |
| Prompts de duelo | Todos os prompts do protocolo (`SELECT_CHAIN`, `SELECT_CARD`, `SELECT_PLACE`, `SELECT_POSITION`, `SORT_CARD`, etc.) precisam ser tratados sem falhas | Somente os prompts que o próprio motor enxuto criar |
| IA / Decks de NPCs | `WindBot` joga muito bem, mas **só com os decks que já têm script em C#**. Decks aleatórios de "Rota 1" exigem escrever comportamento novo ou usar decks suportados | IA heurística em TS que pilota qualquer deck simples de NPC da Rota 1 |
| Risco de loop de debug | Médio-alto (cola binária/processo/protocolo) | Baixo (uma única linguagem, depuração direta no navegador) |
| Velocidade para chegar ao jogo completo | Mais lenta no início (barreira de integração), mas escala para milhares de cartas depois | Muito rápida no início; o custo cresce se quiser centenas de cartas com interações complexas |

### Como cada caminho encaixa na arquitetura do `mago`
- **Caminho A:** o frontend continua Vite + TypeScript estrito, mas conversa via WebSocket local com um processo auxiliar (em `.NET` ou `Node` — ambos já instalados) que gerencia `ocgcore` + `WindBot`. **Observação:** como não há compilador C++ local, o `ocgcore` deve entrar como binário pré-compilado dentro de `vendor/` (ignorado no git).
- **Caminho B:** 100% fiel ao `projeto-mago`. Tudo em um único repositório TypeScript, fácil de evoluir, testar com bot e hospedar estático se desejar no futuro.

---

## 4. Decisão arquitetural aberta #2 — Visual do mapa RPG (futuro)

Esta decisão **não bloqueia** a Fase 1, mas fica registrada para orientar escolhas futuras (como instalar ou não `three`):

| Opção | Referência | Prós | Contras |
| --- | --- | --- | --- |
| **3D estilo brinquedo / câmera alta (Three.js)** | Igual ao `projeto-mago` (*Zelda: Link's Awakening* / *Death's Door*) | Reaproveita know-how e fábrica de personagens/cenário em código do `mago` | Mais trabalho de câmera, iluminação e colisão do que um grid 2D |
| **2D em tiles / top-down** | *Pokémon* GBA/DS ou *Tag Force* | Produção de mapas e NPCs muito rápida, combina naturalmente com menus de cartas | Estética diferente do `mago` |

---

## 5. Fora de escopo por enquanto

- Multiplayer online.
- Animações 3D cinematográficas de monstros saindo das cartas.
- Construir mapa, loja, diálogos ou história antes de vencer a Fase 1 (duelo completo sem travar).
- Instalar `three` ou bibliotecas pesadas de UI antes de fechar as decisões acima.
