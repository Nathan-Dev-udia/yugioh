# Andamento do projeto

> Retrato de **28/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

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

### 4. Correção de regras do motor (28/12/2026)
- **Corrigido em `src/duel/engine.ts`:** ativação de Magia de Campo baixada, limite de 6 cartas na mão na Fase Final, resposta a qualquer invocação (inclusive revividos, recrutados e invocações com efeito), D.D. Lady Guerreira depois do cálculo de dano e replay de ataque.
- **`scripts/test-regras.ts`** (`npm run test:regras`, incluído no `npm run test:duel`): um cenário por regra. Toda correção de regra nova deve ganhar o seu.
- **Pendências da revisão:** `node scripts/criar-issues.mjs` cria as issues no GitHub (requer `gh auth login`); depois disso o script pode ser apagado.

### 5. Abertura + criador de personagem (28/12/2026)
- **`/inicio.html`**: conversa curta com a Lina e o Kuriboh, nome (até 12 letras), menino/menina e criador (pele, cabelo, roupa, calçado, acessórios e cores). O perfil fica em `player` no save; quem já tinha save mantém tudo e cria o personagem ao entrar no mapa pelo hub.
- **Direção de arte:** sprites LPC no mapa e retratos pixelados 96×96 nos diálogos. O jogador, os 14 NPCs, a Lina e os 12 figurantes já usam LPC.
- **Provisório:** retrato da Lina (convertido da ilustração antiga). Faltam os retratos dos demais NPCs.

### 6. Vila Porto refeita: modelo para as outras cidades (28/12/2026)
- **Cenário LPC Revised (OGA-BY 3.0)** em `public/assets/mapa/`, montado por `src/world/townScene.ts`: transições automáticas entre grama, terra, areia e mar, maré animada, casas, píer, jardim e sombras.
- **Mapa de 32×25 tiles** com câmera seguindo o jogador; cada mapa agora pode ter o próprio tamanho.
- **Janelas do mapa** no estilo da abertura, com retrato da Lina e do Kuriboh; `E`/Enter/Espaço avançam a conversa. A vendedora da vila passou a se chamar Lina, como na abertura.
- **Corrigido:** em 5 cidades (Bosque da Lâmina, Torre Arcana, Pico dos Dragões, Porto das Marés e Santuário do Eclipse) a arena murava a saída norte.
- **Som ambiente** (`src/world/ambientSound.ts`): vento em rajadas, folhagem, mar que aumenta ao se aproximar, pássaros e passos diferentes em grama, terra, areia, madeira, pedra e neve.
- **Trilha** (`src/game/musicData.ts` + `music.ts`): laço emendado no compasso e transição suave. "Before the Kingdom Wakes" na abertura; "Harbor at Daybreak" na Vila Porto; "Path Through the Clover" nas 9 rotas; "Morning in the Ironwood" no Bosque da Lâmina; nos duelos, "Three Aces at Noon" (mundo), "The Winning Hand" (Mestres de Arena) e "The Last Card Drawn" (Órion); "Crown of the Victor" ao vencer. Faltam as outras 8 cidades.
- **Para converter outra cidade:** nova grade + `scene.props` em `townMaps.ts` e `npm run test:mapas`. O repositório de origem tem as mesmas folhas em primavera, outono e inverno, úteis para outros biomas.

### 7. Primeira fase: Rota 1 e Bosque da Lâmina refeitos (28/12/2026)
- **Primeira fase** = do início até vencer o Renan (Vila Porto → Rota 1 → Bosque da Lâmina). É o trecho a caprichar antes do resto.
- **Rota 1:** trilha sinuosa com acampamento, ponte, lago com cachoeira, barranco com escada e baú atrás das árvores. Dois duelistas novos: Tito (pescador) e Nara (aprendiz do Renan).
- **Bosque da Lâmina:** ringue cercado no centro, dojô, ferraria, postes de treino e folhas caindo.
- **Dificuldade em degraus** (vitórias do Deck do Mago, IA dos dois lados, 200 partidas): Léo 99%, Tito 95%, Nara 90%, Renan 64%.
- **Peças novas do cenário:** água doce (`scene.rio`), barranco (`#`), escada (`=`) e os objetos de `PROP_WIDTH`.
- **Posição guardada:** voltar de um duelo ou da loja deixa o jogador onde estava (`sessionStorage`), inclusive nas rotas.
- **Deck inicial:** no fim da abertura a Lina oferece Mago, Dragão ou Guerreiros (`STARTER_DECKS` em `introData.ts`), com chances parecidas contra o Renan. Quem já tinha progresso não passa pela escolha e mantém as cartas.
- **Faltam:** as 9 cidades restantes e as 9 rotas, que seguem no visual antigo.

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
