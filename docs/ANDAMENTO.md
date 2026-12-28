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

### 3. Overworld 2D Pixel Art + História Principal (`/mapa.html`)
- **19 mapas jogáveis em tiles `22×15`** (`src/world/townMaps.ts`): todas as **10 cidades** conectadas pelas **9 rotas intermediárias** (`rota-1` a `rota-9`), com spawns direcionais, transições suaves, placas, `WASD`/Setas e corrida (`Shift`).
- **Baús de DP e NPCs figurantes em todas as 10 cidades e 9 rotas** (`src/world/overworldEngine.ts`): dicas práticas de combate e lore sobre a *Ordem das Sombras*.
- **História principal — *A Liga dos Duelos e as Relíquias Perdidas*** (`src/world/storyData.ts`, `src/game/progress.ts`):
  - **6 eventos sequenciais** (`intro-porto`, `act1-torre`, `act2-cidadela`, `act3-cratera`, `act4-ilha` com recompensa de `+500 DP` + *Mago Negro* + *Dragão Branco de Olhos Azuis*, e `epilogue-campeao`).
  - **8 Fragmentos da Relíquia Milenar** mapeados 1-para-1 com os 8 Mestres de Arena.
  - **Objetivo atual** visível no HUD superior e **Diário da Liga & Relíquias (`[J]`)** no mapa.
- **Minimapa ao vivo** (`src/world/minimapCanvas.ts`) + **Mapa da Região 2D (`[M]`)** (`src/world/regionMapCanvas.ts`) + link da loja corrigido para `/deck.html?tab=shop`.

## Issues no GitHub (Roadmap)
- ✅ **#1** Loja estilo Tag Force GX + Aba de Acessórios (Capas e Tapetes) *(fechada)*
- ✅ **#2** Mundo Aberto: Rotas caminháveis restantes (Rota 3 até a Ilha da Liga) *(fechada)*
- ⏳ **#3** Mundo Aberto: Interiores jogáveis (Loja de Cartas e Arenas dos Mestres)
- ✅ **#4** Mundo Aberto: História principal — A Liga dos Duelos e as Relíquias Perdidas *(fechada)*
- ✅ **#5** Mundo Aberto: NPCs figurantes, dicas de duelo e baús nas 10 cidades *(fechada)*
- ⏳ **#6** Campo de Batalha: Fundo dinâmico por bioma da cidade e retratos dos duelistas
- ✅ **#7** Animações 2.5D de Invocação de Monstros Chefes + Splash DUELO! *(fechada)*

## Próximas etapas
1. **Nathan testar** as rotas `rota-1`..`rota-9`, os figurantes, baús, eventos de história e o Diário das Relíquias (`[J]`) em `/mapa.html`.
2. **Issues abertas restantes:** **#3** (interiores jogáveis de Loja e Arenas) e **#6** (fundo dinâmico por bioma da cidade e retratos dos duelistas no HUD do duelo).
