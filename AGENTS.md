# Orientações para agentes de IA (Antigravity, Claude, Gemini, etc.)

Este arquivo é lido automaticamente pelo Antigravity (regras de workspace). Siga-o em toda tarefa neste repositório.

## Antes de qualquer coisa

1. Leia **[docs/VISAO_E_DIRECAO.md](docs/VISAO_E_DIRECAO.md)**: proposta, decisões fechadas (Caminho B em TypeScript, 100% PT-BR, 3D estilo brinquedo na Fase 3), abordagem de fatia vertical e direção visual.
2. Leia **[docs/CARTAS_E_DADOS.md](docs/CARTAS_E_DADOS.md)**: de onde vêm as cartas, descrições 100% PT-BR, imagens em cache local e como os efeitos funcionam em TypeScript data-driven.
3. Leia **[docs/ANDAMENTO.md](docs/ANDAMENTO.md)**: o que já está pronto e próximas etapas.
4. Leia **[README.md](README.md)**: como rodar o projeto, sincronizar cartas, testar o duelo e o roteiro das fases.

## O projeto em uma linha

Jogo de cartas estilo **Yu-Gi-Oh!** com progressão **RPG estilo Pokémon** (mapa 3D estilo brinquedo na Fase 3, NPCs, abertura de pacotes, deckbuilder e save), **100% em PT-BR**, seguindo a arquitetura disciplinada do `projeto-mago`: **Vite + TypeScript estrito**, **engine separada de dados** e **páginas isoladas por fatia**.

## Decisões arquiteturais fechadas

- **Motor de duelo (Caminho B):** motor próprio 100% em TypeScript (`src/duel/`), regras clássicas/enxutas (sem teto de cartas; cresce um deck por vez, fechando cada um antes do próximo) e IA heurística genérica que pilota qualquer deck de NPC.
- **Idioma (100% PT-BR):** apenas cartas com tradução oficial PT-BR na YGOPRODeck API (ou override manual em `data/ptbr-overrides.json`) entram no catálogo. Todos os rótulos da interface (fases, atributos, tipos, posições, logs, prompts) ficam em português.
- **Visual do mapa RPG (Fase 3):** **2D Pixel Art estilo Pokémon HeartGold/SoulSilver (DS)** em Canvas 2D puro (`src/world/`) + Mapa da Região 2D (`[M]`, inspirado em `arq/map.jfif`). **Não usar Three.js** no mapa.

## Regras

### Não faça sem pedido explícito
- **Não troque de motor ou stack** (nem instale `three` ou frameworks pesados antes da Fase 3).
- **Não consulte APIs externas de cartas em tempo de execução no jogo** (ex.: YGOPRODeck API dentro do cliente). Cartas e imagens são sincronizadas via `npm run sync:cards` para cache local (`public/data/` e `public/cards/`).
- **Não faça `git init`, `git commit` nem `git push`** sem o Nathan pedir.
- **Não apague** protótipos antigos ou arquivos de dados sem autorização.

### Arquitetura e ordem de trabalho
- **Duelo primeiro (fatia vertical):** valide e refine `/duelo.html` jogando partidas completas sem travar em prompts antes de iniciar deckbuilder ou mapa 3D.
- **Engine separada de conteúdo:** catálogo de cartas (`data/pool-fase1.json` → `public/data/cards-fase1.json`), decks de NPCs (`src/duel/decks.ts`), rótulos PT-BR (`src/cards/labelsPt.ts`), pacotes, diálogos e mapas devem ficar em arquivos de dados/módulos próprios.
- **Motor puro sem DOM:** tudo dentro de `src/duel/` deve rodar igual no navegador e no Node (`npm run test:duel`). Não use `enum` nem parameter properties em arquivos importados por scripts Node com `--experimental-strip-types`.
- **Contrato canônico `CardDef`:** a interface (duelo, inspetor de cartas, deckbuilder) sempre consome `CardDef` (`src/cards/types.ts`).
- **Páginas isoladas:** use páginas dedicadas no Vite (`duelo.html`, `deck.html`, futuramente `mapa.html`) para testar cada sistema sozinho antes de integrar tudo.

### Código
- TypeScript estrito (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **`npx tsc --noEmit` e `npm run test:duel` precisam passar** antes de considerar mudanças no motor/duelo prontas.
- Comentários, logs e documentação em **português**.
- Mantenha leve: evite dependências pesadas sem necessidade real.

### Verifique no navegador (obrigatório para mudanças de UI)
- Rode `npm run dev` e confira visualmente:
  - `http://localhost:5173/`: menu principal
  - `http://localhost:5173/duelo.html`: bancada de duelo (status, zonas, artes PT-BR, prompts, log e inspetor)
  - `http://localhost:5173/duelo.html?bot=auto`: execução automática de teste na própria UI
- Quando houver mudanças visuais ou de fluxo de prompt, valide via bot de teste e conferência visual, relatando honestamente qualquer bug encontrado.

## Ambiente

- O Nathan usa **Windows e Linux**. Comandos, caminhos em scripts e instruções devem servir aos dois.
- Ambiente atual verificado (Windows): Node `v22.17.0`, npm `11.4.2`, `git`, Python `3.13`, `.NET SDK 10.0`.
- `node_modules/`, `dist/`, `data/cache/`, `public/cards/` e `vendor/` não vão para o git.

## Estrutura

- `index.html` + `src/main.ts`: menu principal (capa, lista, resumo do save e Novo jogo); fundo em `src/game/titleScene.ts`
- `src/game/options.ts`: painel de opções do menu e do mapa; volumes em `src/duel/sound.ts` (`volumeGain`)
- `src/character/duelDisk.ts`: Disco de Duelo no braço dos bonecos e o desenho do item
- `inicio.html` + `src/inicioMain.ts`: abertura (falas em `src/world/introData.ts`) e criador de personagem (`?editar=1`)
- `src/character/`: catálogo de peças LPC e cores (`appearance.ts`, sem DOM) e montagem dos sprites (`characterSprite.ts`)
- `src/character/spriteRetouch.ts`: retoques do jogo sobre as peças LPC (rosto, calçados e largura do corpo), aplicados ao montar os sprites
- `src/world/npcAppearances.ts`: visual LPC dos NPCs e figurantes
- `src/world/townScene.ts` + `sceneAssets.ts`: cenário LPC (chão com transições automáticas, casas, árvores) das cidades com `scene` em `townMaps.ts`; as demais ainda usam `pixelTiles.ts`
- `src/world/interiorArt.ts`: chão, paredes e miudezas dos interiores (mapas com `scene.interior`, como `loja-porto`)
- `src/world/ambientSound.ts`: som ambiente gerado por código (vento, água, pássaros e passos por tipo de chão; volumes em `VOLUME`)
- `src/game/musicData.ts` + `music.ts`: trilha sonora (faixas, volumes e onde cada uma toca) e o tocador; MP3 em `public/assets/musicas/`
- `src/game/packOpening.ts`: abertura de pacote em tela cheia (só apresentação; sorteio em `packs.ts`, compra em `deckMain.ts`)
- `src/game/curtain.ts`: cortina entre as páginas; toda página nova precisa chamar `openCurtain()`, e troca de página por código usa `leaveTo()`
- `src/world/loreData.ts`: mistério da história (achados, conversas da trama e registros do Diário); roteiro em `docs/HISTORIA.md`
- `src/world/fishData.ts` + `fishArt.ts` e `src/game/fishing.ts`: pesca (peixes e raridades, desenhos e minijogo)
- `src/world/sparkleData.ts`: brilhos no chão (lugares por mapa, sorteio do dia e prêmios)
- `src/world/caveArt.ts`: porta selada, pedra gravada e desenhos da gruta; passagens fechadas usam `seal` nas saídas de `townMaps.ts`
- `src/world/questData.ts`: pedidos dos moradores (etapas, falas e recompensas)
- `src/world/timeData.ts`: horário do dia (dia, tarde e noite; só passa na cama ou no café) e a cor da luz; quem aparece quando está em `periods`, em `townMaps.ts`
- `src/world/areaData.ts` + `areaMapCanvas.ts`: mapa ilustrado da vila e arredores (`[M]`), montado a partir das grades de `townMaps.ts`; lugares e textos em `AREA_PLACES`. `minimapCanvas.ts` usa o mesmo desenho
- `src/world/regionArt.ts` + `regionMapCanvas.ts`: continente da aba "Região" (biomas, estradas e marcos desenhados por código)
- `src/world/rumorData.ts`: boatos do Café Maresia, por progresso
- `src/world/friendData.ts`: amizade com os moradores (laços lidos do save, conversa e presente)
- `src/duel/entrances.ts` + `summonScene.ts` + `summonSprites.ts`: entrada e golpe de cada tipo de monstro, cenas em canvas e animações em pixel art (`public/assets/sprites/`)
- `src/game/duelBackdrop.ts`: cenário do lugar atrás do tabuleiro e rostos do placar
- `src/world/newsData.ts`: notícias do computador de casa, por progresso
- `src/game/duelEndScene.ts`: cena de vitória/derrota no lugar do mapa onde o duelo aconteceu
- `scripts/test-mapas.ts`: confere se tudo em cada mapa é alcançável (`npm run test:mapas`, rodar ao mexer em `townMaps.ts`)
- `src/duel/tournament.ts` + `src/game/bracket.ts`: copas da quadra (regras, participantes, chave e prêmios) e o painel da chave; conferir com `npm run test:torneio`
- `src/duel/deckRules.ts`: tamanho do deck e lista de cartas limitadas
- `src/duel/puzzles.ts` + `puzzleSolver.ts`: desafios de um turno (mesa montada, dicas e prêmios) e a busca de solução; conferir com `npm run test:desafios`
- `src/world/tradeData.ts` + `src/game/tradePanel.ts`: trocas com moradores, repetidas e coleções do Nico; conferir com `npm run test:trocas`
- `src/world/reactionData.ts`: falas dos moradores por etapa da jornada (0 a 8 insígnias e campeão); `npm run test:mapas -- --falas` lista todas
- `scripts/sync-lpc.ts`: baixa as peças e o cenário LPC, recusa licenças não livres e gera `public/assets/lpc/creditos.html` (manter o link de créditos no menu)
- `scripts/retrato-pixel.py`: converte ilustração em retrato pixelado 96×96 para diálogos (requer Pillow)
- `scripts/extract-sprites.py`: recorta spritesheets com transparência para `public/assets/sprites/` a partir das sheets em `public/` (requer Pillow)
- `mapa.html` + `src/mapMain.ts`: overworld 2D Pixel Art estilo Pokémon HGSS (Canvas 2D) com 10 cidades, Mapa da Região `[M]` e 16 NPCs da campanha
- `src/online/` + `scripts/online-server.ts`: duelo online (`duelo.html?online`): sala, mesa vista pelo convidado (`view.ts`) e repassador de mensagens; conferir com `npm run test:online` ao mexer no estado do motor ou em textos do registro
- `duelo.html` + `src/duelMain.ts`: tabuleiro de duelo 2.5D (inspirado em `arq/`) + modo campanha (`?npc=<id>&from=mapa`)
- `deck.html` + `src/deckMain.ts`: Deckbuilder e abertura de pacotes estilo Millennium Duels (Fase 2)
- `src/world/`: dados das regiões (`worldData.ts`), tiles pixel art (`pixelTiles.ts`), sprites (`pixelSprites.ts`), 10 cidades (`townMaps.ts`), mapa regional (`regionMapCanvas.ts`) e engine 2D (`overworldEngine.ts`)
- `src/cards/types.ts`: contrato canônico `CardDef` e `CardCatalog`
- `src/cards/labelsPt.ts`: tradutores PT-BR de atributos, tipos, raças, fases e posições
- `src/cards/packs.ts`: 4 pacotes temáticos cobrindo 100% das 136 cartas + sistema de raridade
- `src/game/progress.ts`: save em `localStorage` em 3 espaços (`DP`, coleção, deck customizado, insígnias, vitórias/derrotas); todo acesso ao save passa por aqui
- `src/duel/fusions.ts`: receitas de Fusão; `src/cards/freeOnly.ts`: cartas que ainda não entram na história (pacotes e editor dela)
- `src/duel/`: motor puro (`engine.ts`), tipos (`types.ts`), decks (`decks.ts`), NPCs (`npcs.ts`) e IA heurística (`ai.ts`)
- `src/styles/`: `base.css`, `duelBoard.css` (arena 2.5D), `deck.css` (deckbuilder/pacotes) e `worldmap.css` (mapa 3D)
- `data/pool-fase1.json`: definição do pool de 136 cartas e seus `effectId`
- `scripts/sync-cards.mjs`: sincronizador offline YGOPRODeck → `public/data/cards-fase1.json` + `public/cards/*.jpg`
- `scripts/test-duel.ts`: bateria de 56 partidas Bot vs Bot (4 presets + 16 NPCs) + validação de cobertura dos pacotes
- `public/data/cards-fase1.json`: catálogo gerado 100% PT-BR
- `public/cards/` *(ignorado no git)*: cache local de miniaturas das cartas
- `arq/` *(ignorado no git)*: referências visuais adicionadas pelo Nathan
- `docs/`: visão, dados de cartas, história, andamento e ideias de mundo (`IDEIAS_DE_MUNDO.md`)
