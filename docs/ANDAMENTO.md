# Andamento do projeto

> Retrato de **27/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

## Onde estamos

### 1. Loja estilo Tag Force GX + Deckbuilder com Múltiplos Decks (`/deck.html`)
- **Topo estilo jogo de console** (`src/deckMain.ts`, `src/styles/deck.css`, inspirado em `arq/yug/loja/loja.png`): botão destacado **`← Voltar`**, abas limpas **`Loja`** | **`Meus Decks`**, contador **`DP`** e botão dourado **`Salvar`** / **`Duelo →`** (sem `+1000 DP`/`Resetar` poluindo o topo).
- **Múltiplos decks salvos** (`src/game/progress.ts`): `savedDecks` + `activeDeckId` (criar, renomear, alternar, definir ativo e excluir decks, mantendo `customDeck` sincronizado com o deck ativo para o duelo).
- **Deckbuilder 3 colunas estilo *Edit Deck***: Inspetor com faixa amarela e botões `+1`/`−1`, grade de Deck Principal e aba direita **`Coleção`** + **`Modelos de Deck`** (Mago, Dragão, Guerreiros, Controle com progresso `X/30` e preenchimento rápido com cartas possuídas).
- **Vitrine de pacotes metalizados + Lina + Aba de Acessórios** (`src/cards/accessories.ts`): 4 boosters com arte de capa, retrato anime (`public/assets/shopkeeper.png`), 5 capas de carta (sleeves) e 5 tapetes de duelo (playmats) equipáveis no duelo.

### 2. Animações 2.5D de Chefes + Splash "DUELO!" + Ajustes de UX (`/duelo.html`)
- **8 monstros icônicos** configurados em `src/duel/bossSummons.ts` com cut-in 2.5D (`src/duel/fx.ts`, `src/styles/duelBoard.css`) e sons Web Audio (`playBossSummon()` / `playDuelStart()`).
- **Splash `"DUELO!"`** ampliado para ~2,15s para dar tempo confortável de leitura (pulado em `?bot=auto`).
- **Ajustes de jogabilidade:** removida a faixa redundante de ações para cartas da mão, rolagem preservada ao selecionar opções em prompts, ataques diretos do oponente direcionados para o campo/área do jogador e cancelamento habilitado em *Chamado dos Assombrados* (volta virada para baixo).

### 3. Overworld 2D Pixel Art (`/mapa.html`)
- **Tiles e sprites procedurais pixel art** (`src/world/pixelTiles.ts`, `src/world/pixelSprites.ts`): 10 biomas distintos, água e flores animadas, prédios estilo HGSS (casas, loja azul, arenas temáticas), duelista em 4 direções com animação de caminhada, **Kuriboh parceiro** seguindo 1 tile atrás (com balãozinho de emoção!) e sprites próprios para os 12 NPCs + vendedoras;
- **10 cidades jogáveis em tiles `22×15` + Rotas 1 e 2** (`src/world/townMaps.ts`) com `WASD`/Setas, corrida (`Shift`), baús de DP, colisão, placas, NPCs e saídas entre cidades;
- **Minimapa ao vivo** (`src/world/minimapCanvas.ts`) + **Mapa da Região 2D (`[M]`)** (`src/world/regionMapCanvas.ts`) no estilo de `arq/map.jfif` com viagem rápida;
- **Caixa de diálogo estilo Pokémon DS** (`src/mapMain.ts`) integrada ao duelo de campanha (`/duelo.html?npc=<id>&from=mapa`) e à loja (`/deck.html`).

## Issues criadas no GitHub (Roadmap)
- **#1** Loja estilo Tag Force GX + Aba de Acessórios (Capas e Tapetes)
- **#2** Mundo Aberto: Rotas caminháveis restantes (Rota 3 até a Ilha da Liga)
- **#3** Mundo Aberto: Interiores jogáveis (Loja de Cartas e Arenas dos Mestres)
- **#4** Mundo Aberto: História principal — A Liga dos Duelos e as Relíquias Perdidas
- **#5** Mundo Aberto: NPCs figurantes, dicas de duelo e baús nas 10 cidades
- **#6** Campo de Batalha: Fundo dinâmico por bioma da cidade e retratos dos duelistas
- **#7** Animações 2.5D de Invocação de Monstros Chefes + Splash DUELO!

## Próximas etapas
1. **Nathan testar** a nova Loja + Acessórios (`/deck.html?tab=shop`), o splash `"DUELO!"` e as invocações 2.5D dos monstros chefes (`/duelo.html`).
2. **Mundo Aberto:** seguir com as Issues **#2** (rotas restantes), **#3** (interiores), **#4** (história das Relíquias) e **#5** (NPCs e baús).
3. **Quando aprovar:** fazer commit/push e fechar as issues concluídas (**#1** e **#7**).
