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
- **Faltam:** as 8 cidades e 8 rotas restantes (`rota-2`..`rota-9`), que seguem no visual antigo.

### 8. Fim de duelo refeito (29/12/2026)
- **`src/game/duelEndScene.ts` + `src/styles/duelEnd.css`:** vitória e derrota acontecem no lugar do mapa onde o NPC fica, com o jogador e o oponente em cena, fala do NPC, DP somando no total e insígnia nova. Duelo livre usa o último mapa visitado.
- **Removido** o botão "Abrir Loja" do fim de duelo (item 4 de [PENDENCIAS](PENDENCIAS.md)) e também o atalho da barra superior do duelo (seção 12).

### 9. Abertura de pacotes (29/12/2026, issues #18 e #20)
- **`src/game/packOpening.ts` + `src/styles/packOpening.css`:** tela cheia no balcão da Lina. Rasgar arrastando (ou clique/Enter), virar uma a uma ou todas, suspense e efeitos na Super e na Ultra Rara, e leitura completa da carta em PT-BR com Anterior/Próxima.
- **Sons por código** em `src/duel/sound.ts` (`playPackTear`, `playCardFlip`, `playRarityCharge`, `playRarityReveal`); respeita o mudo e `prefers-reduced-motion`.
- **Música na Loja:** "The Cardboard Counter" (faixa `loja` em `musicData.ts`); botão de som no topo.

### 10. Bonecos retocados (29/12/2026)
- **`src/character/spriteRetouch.ts`:** olhos novos (o LPC deixava as pupilas para fora), boca, tênis com sola e cadarço, botas com sola e corpo mais estreito. Vale para o jogador e todos os NPCs, em todos os quadros; as peças originais continuam intactas.
- **Corrigido:** botões do mapa ficavam ilegíveis com o mouse em cima.

### 11. Kuriboh fora do mapa (29/12/2026)
- **Ninguém mais segue o jogador:** monstros existem nas cartas, não andando pelo mundo. O Kuriboh continua nos diálogos como a voz da carta, e a fala da abertura foi ajustada.

### 12. Interior da Loja da Lina (29/12/2026, parte da issue #3)
- **Loja da Vila Porto por dentro** (mapa `loja-porto` em `townMaps.ts`): entra andando pela porta; a Lina atende por cima do balcão; a freguesia ganhou o Colecionador Nico. A música da loja toca lá dentro, com passos de madeira e sem vento nem pássaros.
- **Modelo para os próximos interiores:** `scene.interior` liga o chão e as paredes de `src/world/interiorArt.ts`; os móveis são `props` como os da rua. Uma saída cadastrada em cima da porta (`b`, `d` ou `D`) faz a porta abrir.
- **Sem atalhos no jogo:** saiu o botão "Loja" do mapa e do duelo. O deck se edita no computador de casa (seção 13), que abre só o editor (`/deck.html?from=mapa`, sem a aba Loja), ou na aba Meus Decks da loja. O "Voltar" leva ao mapa, no mesmo lugar. O cartão "Loja" do menu inicial continua.
- **Falta na #3:** as arenas dos Mestres e as lojas das outras cidades (nelas a vendedora ainda atende na rua).

### 13. Conversa depois do duelo e casa do jogador (29/12/2026)
- **Os 14 duelistas reagem à derrota** (item 3 de [PENDENCIAS](PENDENCIAS.md)): na volta ao mapa, quem perdeu comenta o duelo, com os DP e a insígnia ganhos (`quoteReturn`); dali em diante a conversa muda (`quoteRematch`). Só acontece na primeira vitória. Eventos de história esperam essa conversa acabar.
- **Sua casa na Vila Porto** (mapa `casa-jogador`): a casa de tijolo abre, com uma placa com o nome do jogador na frente. O computador abre o editor de deck e substitui o botão "Deck" do mapa. Cama, televisão, estante, criado-mudo e mesa respondem ao apertar E.
- **Para reaproveitar:** `things` em `townMaps.ts` são objetos que respondem ao E; `scene.interior` agora escolhe o acabamento (`loja` ou `casa`).
- **Prioridade combinada:** fechar a Vila Porto antes de mexer em outra cidade.

### 14. Cortina entre as telas, computador e vila mais viva (29/12/2026)
- **Cortina** (item 5 de [PENDENCIAS](PENDENCIAS.md)): `src/game/curtain.ts` escurece antes de sair e só clareia com cenário, bonecos, imagens e fonte prontos. Ela nasce fechada no HTML de todas as páginas (plugin `cortina` em `vite.config.ts`). Links comuns já passam por ela; em código, usar `leaveTo()`. Página nova precisa chamar `openCurtain()`. A troca de mapas também espera a cena.
- **Computador de casa:** além do deck, abre a "Gazeta do Porto" (notícias em `src/world/newsData.ts`, que mudam com o progresso) e os tutoriais, que voltam para o mapa. Setas ◀ ▶ escolhem os botões das conversas.
- **Jogo novo começa no quarto**, com um evento curto que aponta o computador.
- **Casa da Dona Cida** (mapa `casa-vizinha`), com a neta Duda, objetos e um baú de 100 DP.
- **Moradores que andam** (`wander` em `townsfolk`): Juca e Rosa passeiam; Seu Nilo e a luneta ficam no píer. Quem é chamado vira para o jogador.

### 15. Disco de Duelo, menu principal e opções (29/12/2026)
- **Disco de Duelo:** a Lina entrega na primeira conversa do jogo novo; antes disso os duelistas do mapa não aceitam desafio e o objetivo aponta a loja. Aparece no braço do jogador e dos duelistas, no mapa e na cena de vitória/derrota (`src/character/duelDisk.ts`). Saves antigos já contam como tendo o disco (`hasDuelDisk` em `progress.ts`).
- **Menu principal** (`src/main.ts`, `src/game/titleScene.ts`): capa com a Vila Porto ao vivo e lista por teclado, mouse ou toque, com sons de passar, confirmar e voltar. A loja saiu do menu: pacotes só com a Lina, dentro do mundo.
- **Novo jogo** (#19): pede confirmação mostrando o que será apagado. Volumes são mantidos. A outra metade da #19 (deck inicial para saves antigos) continua aberta.
- **Opções** (`src/game/options.ts`): volumes de música, efeitos e ambiente, som geral e controles. Abre pelo menu e no mapa com `[O]`. O volume 7 é o da mixagem original.
- **Música do menu:** "Before the Great Journey" (`menu.mp3`, faixa `menu` em `musicData.ts`).

### 16. Fundo do duelo pelo lugar e pedidos dos moradores (29/12/2026)
- **Fundo do duelo** (#6): atrás do tabuleiro aparece o lugar do mapa onde o duelista está (`src/game/duelBackdrop.ts`). Cidades sem cenário LPC usam os tiles antigos. O tapete comprado agora colore o próprio tapete.
- **Rostos no placar:** o jogador e o duelista aparecem ao lado dos LP; sem personagem definido, ficam as iniciais.
- **Pedidos dos moradores** (`src/world/questData.ts`): "As encomendas da Lina", "O recado do mar" (Seu Nilo e Tito) e "As cartas da Duda". Balão verde com carta marca quem tem algo a tratar; o andamento fica na barra do topo e no Diário `[J]`.
- **Para criar outro pedido:** incluir em `QUESTS`, com etapas de conversar, vencer alguém ou achar itens. O progresso usa `storyFlags` (prefixo `pedido/`), e `npm run test:mapas` confere pessoas e lugares.
- **Próximos passos combinados:** brilhos no chão para explorar, pesca no píer, amizade com moradores e desafio do dia.

### 17. Entradas e ataques dos monstros
- **Entradas (`src/duel/entrances.ts` + `summonScene.ts`):** monstro comum entra direto no tabuleiro; monstro de tributo (nível 5 ou mais) aparece grande no centro; os 8 emblemáticos de `bossSummons.ts` têm a cena mais longa, com raios antes, cor e frase próprias. O tipo do monstro define o movimento (12 entradas), o atributo define as cores e o id varia lado e ângulo.
- **Ataque (tributo e emblemáticos):** a carta avança e solta corte, feixe ou rajada; o monstro destruído se parte em pedaços. No golpe final entra direto a tela de fim de duelo.
- **Pular:** clique, Enter, Espaço ou Esc.

### 18. História nova na Vila Porto (29/12/2026, parte da issue #35)
- **Prólogo calmo**, sem a Ordem das Sombras, e o Léo como amigo e rival. Ele comenta quando o jogador volta com a insígnia do Renan.
- **Professor Aurel** no píer e uma **peça de metal** na praia a oeste. Os dois são opcionais e têm conversa própria quando se juntam.
- **Registros antigos** no Diário; a seção só aparece depois do primeiro achado.
- Dados em `src/world/loreData.ts`; `npm run test:mapas` confere achados, pessoas e marcas do save.

### 19. Pesca no píer (29/12/2026, parte da issue #24)
- **Vara de Pesca** com o Seu Nilo, depois de "O recado do mar". De frente para o mar, `E` ou clique joga a linha; a boia treme, afunda e o jogador acerta a faixa na hora certa.
- **8 peixes do mar** com raridade e tamanho, página própria no Diário e venda para o Seu Nilo. Uma garrafa com bilhete pode aparecer.
- Arquivos: `src/world/fishData.ts` (dados), `src/world/fishArt.ts` (desenhos), `src/game/fishing.ts` (minijogo).
- **Falta:** lago e rio, iscas, vara melhor, baú submerso e uso de peixes em pedidos.

### 20. História nova nas outras cidades (29/12/2026, issue #35)
- **Falas, cenas, placas, notícias e objetivos** seguem `docs/HISTORIA.md`. A Ordem das Sombras não aparece mais.
- **Dois duelos novos:** Professor Aurel (`aurel-santuario`) e a semifinal com o Léo (`leo-semifinal`). `needs` em `npcs.ts` define quem precisa ser vencido antes.
- **Personagens que mudam de cidade:** `minBadges` e `maxBadges` em `townMaps.ts`.
- **Quatro registros novos** no Diário (Bosque, Torre, Ruínas e Santuário) e uma luz no Santuário enquanto a passagem está aberta.
- **Corrigido:** o Atendente Lucas oferecia os pedidos da Lina.
- `npm run test:mapas` confere também as cenas e a ordem dos duelos.

### 21. Vila Porto maior: quadra, enseada e gruta (29/12/2026, parte da issue #25)
- **Mapa 16 tiles mais largo para leste**, sem mudar nenhuma posição antiga.
- **Quadra da Vila:** lugar de duelo da primeira cidade. O Léo fica nela e o objetivo inicial aponta para lá. É o local previsto para o torneio de iniciantes (#27).
- **Regra para as cidades:** duelo casual acontece ao ar livre, onde a pessoa estiver; duelo importante acontece em lugar próprio (quadra, ringue ou arena).
- **Gruta da Maré:** baú, desenhos na parede, pesca e uma porta selada que abre com a peça de metal da praia. Atrás dela fica a Câmara antiga, com dois registros no Diário e uma carta.
- **O mapa do Juca:** pedido com enigma e tesouro enterrado (`hidden` em `questData.ts`; sai com `E`).
- **Brilhos no chão:** mudam a cada dia na vila, na Rota 1, no Bosque e na gruta. Dão DP ou uma carta comum.
- `npm run test:mapas` confere brilhos, passagens fechadas e tesouros.

### 22. Copas na Quadra da Vila (29/12/2026, issue #27)
- **Chave de 4 duelistas** com o Seu Otto, na quadra. Só se inscreve quem já venceu o Léo. Participam Duda, Nara, Tito e Léo (três sorteados por copa); os duelos entre eles são jogados de verdade pela IA.
- **Três copas:** Iniciantes (monstros até Nível 4; prêmio: capa Onda do Píer), Peito Aberto (sem Armadilhas; tapete Quadra da Vila) e Pequenos Valentes (monstros até 1500 de ATK; Cilindro Mágico). Abre uma de cada vez; depois das três vencidas, elas se revezam por dia.
- **Deck fora da regra:** o Otto diz quais cartas não valem e oferece trocar só para a copa, sem mexer no deck salvo.
- **Sair no meio:** a chave fica guardada e a partida atual recomeça com as mesmas cartas. Perder ou desistir elimina, e a inscrição é livre de novo.
- **DP:** 100 na semifinal, 300 no título e 50 na derrota. Capa e tapete de prêmio aparecem na loja, mas não estão à venda.
- Dados e regras em `src/duel/tournament.ts`, painel em `src/game/bracket.ts`. `npm run test:torneio` confere decks e chaves.

### 23. Trocas e coleções (29/12/2026, issue #26)
- **Trocas com moradores:** Duda, Dona Cida, Rosa, Juca, Seu Nilo e Campista Davi, 9 trocas ao todo, cada uma acontece uma vez. A primeira oferta dá uma carta rara; a melhor, uma super rara, só abre depois do pedido da pessoa. O balão verde aparece quando há cópia sobrando.
- **Carta em deck salvo:** o painel avisa em qual deck ela está e o que entra no lugar (a recebida ou outra parecida). Um deck nunca fica com cartas que o jogador não tem. Carta do deck de uma copa em andamento não pode ser trocada.
- **Colecionador Nico, na loja:** três repetidas por uma rara, uma vez por dia (só cópias que nenhum deck usa), e 7 coleções com prêmios. As cartas mostradas continuam com o jogador.
- **Diário:** progresso das coleções, depois da primeira conversa sobre elas.
- Dados e regras em `src/world/tradeData.ts`, painéis em `src/game/tradePanel.ts`. `npm run test:trocas` confere tudo.

### 24. O mundo reage ao jogador (29/12/2026, issue #28)
- **Falas por etapa:** a cada Mestre vencido, e depois do título, alguém da Vila Porto e alguém da cidade do Mestre muda de assunto. Quem espera ajuda em um pedido continua dando a dica do pedido.
- **Dona Cida volta a duelar:** depois da 1ª insígnia ela aceita duelo, na quadra. Moradores que duelam usam `resident` em `npcs.ts`.
- **Juca na Torre Arcana:** com o tesouro achado, ele passa a 1ª e a 2ª insígnia lá, com uma carta de presente. Depois volta para a vila.
- **Mirante do Vigia:** mapa novo a leste da praia, interditado até a 1ª insígnia (o ferro do corrimão vem do Bosque). Tem baú, brilhos e um registro antigo.
- Falas em `src/world/reactionData.ts`. `npm run test:mapas` confere a jornada; com `-- --falas`, mostra o que cada morador diz em cada etapa.

## 25. Vida nas cidades: café, casa da Teresa, horário e amizade (29/12/2026)

Issue #29, começando pela Vila Porto.

- **Rua da praia:** o **Café Maresia** e a **casa da Teresa** ficam entre o píer e a enseada. As duas usam o prédio da loja com outras cores (`repaint` em `townScene.ts`). O jardim da Rosa agora abre pelo lado da praça, e o Baú da Praia mudou de lugar.
- **Decisão sobre o horário:** existe dia, tarde e noite, mas **o tempo só passa quando o jogador quer**, dormindo em casa ou no café. Nada depende do relógio de verdade. Dados em `src/world/timeData.ts`; o campo `period` fica no save.
- **Moradores com horário:** campo `periods` em `townMaps.ts`. A mesma pessoa pode estar em outro mapa em outro horário, com o mesmo id, e pedidos, trocas e duelos vão junto. O Seu Nilo passa a noite no café, o Juca e a Ana voltam para casa, a Duda brinca na praça de tarde.
- **Noite:** luz em degraus nos postes, portas e fogueiras, janelas acesas e grilos no lugar dos pássaros. Vale em todos os mapas ao ar livre.
- **Boatos:** o Bento conta 14, conforme o progresso (`src/world/rumorData.ts`). Cada um aponta para algo que existe no jogo.
- **Três pedidos novos:** o convite de trinta anos (Bento e Dona Cida), as conchas da lua (Ana, só de noite) e o último mapa (Teresa, depois do tesouro do Juca). Depois do convite, a Dona Cida passa as tardes no café.
- **Amizade:** oito moradores, em `src/world/friendData.ts`. Não há pontos nem visita diária: cada laço é algo já feito com a pessoa. Com todos, ela conta uma história e dá um presente. Aparece no Diário só para quem já tem algum laço.
- **Testes:** `npm run test:mapas` confere os 27 mapas, se ninguém está em dois lugares no mesmo horário, itens com horário, boatos e amizades.
- **Falta conferir jogando:** o som dos grilos e o ritmo das conversas.

## 26. Desafios de quebra-cabeça (29/12/2026)

Issue #30. Um duelo já em andamento, um turno para vencer, sem sorte envolvida.

- **Onde:** na Mesa de desafios do Café Maresia, ou falando com Zeca, Malu ou o Viajante (cada desafio é de uma dessas pessoas). O Bento comenta a mesa num boato.
- **Os três primeiros:** A porta trancada (fácil, 100 DP), A carta virada (médio, 200 DP) e Oito mil de uma vez (difícil, 400 DP e um Soldado Canhão). O prêmio sai só na primeira vez; dá para jogar de novo à vontade.
- **Regras da tela:** o texto conta tudo o que o adversário tem, inclusive a carta baixada. Encerrar o turno é não resolver, sem perder nada nem contar derrota. Há Recomeçar e três dicas; a última é a solução.
- **Criar outro desafio:** acrescentar um item em `src/duel/puzzles.ts`. A página abre em `/duelo.html?desafio=<id>&from=mapa`.
- **Teste:** `npm run test:desafios` procura uma solução que funcione contra qualquer resposta do adversário (`src/duel/puzzleSolver.ts`) e confere se o texto avisa de tudo e se nenhuma carta sobra sem ser despiste declarado. Com `-- --solucoes`, mostra o passo a passo.

## 27. Efeitos corrigidos e empate (29/12/2026)

Issue #8. Cada caso tem teste em `scripts/test-regras.ts` (33 ao fim desta etapa).

- **Capitão Saqueador:** protege de ataques os outros Guerreiros com a face para cima do mesmo lado. Dois Capitães se protegem e travam os ataques. A regra fica em `getAttackTargets`, usada pelo motor e pela IA.
- **Força de Ataque dos Goblins:** vai para Defesa no fim da Fase de Batalha (antes era logo após o ataque) e fica travada até passar o próximo turno de quem atacou.
- **Ceifeiro de Espíritos:** é destruído por qualquer efeito que o escolha como alvo com a face para cima, inclusive Cilindro Mágico e Negativação de Ataque. Com o Livro da Lua ele fica, porque já está virado para baixo.
- **Livro da Lua:** destrói os equipamentos e zera contadores, bônus e travas do monstro.
- **O Nobre de Crossout:** se o alvo era de Virar, bane as cópias dos dois Decks e os embaralha.
- **Controlador de Inimigos:** os dois efeitos, com escolha na hora. A IA só usa o de mudar a posição.
- **Empate:** `winner` pode ser `'draw'`. Vale 200 DP, entra em `draws` no save e tem cena própria. Na copa, a rodada é jogada de novo com outras cartas. Num desafio, não conta como resolvido.
- **Ordem do dano:** o dano de batalha é conferido antes do efeito do Marshmallon e das compras por dano, então quem já venceu não perde nem empata por eles.

## 28. Texto e efeito iguais (29/12/2026)

Issue #11. As 93 cartas de efeito foram comparadas, uma a uma, com o motor.

- **Decisão:** vale o texto exibido, e o motor segue o texto. O texto só muda em `data/ptbr-overrides.json` quando a tradução tem erro ou palavra em inglês (11 cartas). `npm run sync:cards -- --offline` reaplica textos e efeitos sem internet.
- **Anel da Destruição:** só no turno do oponente, contra monstro dele com ATK até os LP dele, uma vez por turno. O dano é o ATK original, primeiro em quem ativou, então ele não empata mais.
- **Sangan e Bruxa:** uma busca por turno cada, e a carta buscada não usa efeitos até o fim do turno (`lockedThisTurn`).
- **Dom Zaloog:** escolhe entre descartar da mão ou enviar 2 cartas do Deck.
- **Tornado de Pó:** só cartas do oponente e, depois, pode Baixar 1 da mão.
- **Equipamentos que voltam ao topo do Deck:** Chifre do Unicórnio sozinho, Nuzzler por 500 LP, Machado por um Tributo (`returnToDeck` no pool).
- **Dano causado na defesa** também ativa Parshath, Feiticeiro Mascarado e Dom Zaloog.
- **Kuriboh** vale só para a batalha em que foi descartado.
- **Chamado dos Assombrados** fica em campo, sem efeito, se o monstro sai sem ser destruído.
- **Diferenças que ficaram:** Dragão Cibernético e Capitão Saqueador sempre invocam em Ataque, sem deixar escolher Defesa.

## 29. Resposta à ativação de cartas (29/12/2026)

Issue #9. Quando uma Magia, Armadilha ou efeito com alvo é ativado, o outro jogador pode responder.

- **Alcance:** uma resposta por ativação, sem corrente completa. Quem responde já vê o alvo; a resposta resolve primeiro e o efeito original depois.
- **O que serve de resposta:** Magias Rápidas e Armadilhas livres baixadas em turno anterior. No próprio turno, também Magias Rápidas da mão.
- **Alvo que mudou:** o efeito original confere o alvo de novo ao resolver. Carta que fica em campo e é destruída antes de resolver não faz nada; Equipamento sem alvo vai para o Cemitério.
- **Sem janela:** Armadilhas de Resposta (Negativação de Ataque), a própria resposta, monstros virados por um ataque e efeitos sem alvo que buscam ou invocam (Sangan, recrutadores).
- **Tributo Torrencial** responde também à invocação do próprio dono, depois que o oponente passa.
- **Fase de Batalha:** o jogador do turno pode usar Magias Rápidas e Armadilhas livres entre os ataques.
- **IA:** gasta a carta que seria destruída, tira de cena o monstro que receberia um Equipamento e usa Impulso Precipitado quando ele vira uma luta.
- **Interface:** o botão "Responder" na barra do duelo alterna entre "quando me afeta" (padrão) e "sempre". No padrão, ativações que não atingem o jogador passam sozinhas.
- **No motor:** o efeito em espera fica em `held`, só com dados, para o buscador dos desafios poder copiar a partida.

## 30. Tamanho do deck e cartas limitadas (29/12/2026)

Issue #10. As regras ficam em `src/duel/deckRules.ts`, usadas pelo editor, duelos, copas e trocas.

- **Tamanho:** continua de 30 a 40 cartas, uma adaptação do jogo (o oficial é de 40 a 60). Com 136 cartas no total e 44 na coleção inicial, 40 no mínimo deixaria pouca escolha no começo.
- **Limitadas:** a lista oficial do TCG de abril de 2005. São 24 cartas com 1 cópia, 3 semilimitadas com 2 cópias e 3 cópias do resto.
- **Diferença da lista oficial:** Raigeki, Buraco Negro, Reviver Monstro, Mudança de Opinião e Bruxa da Floresta Negra eram proibidas. Aqui valem 1 cópia.
- **Editor de decks:** selo com o limite na carta, filtro "Limitadas", borda vermelha no que passa do limite e o motivo no rodapé.
- **Deck salvo antes da regra:** não é alterado. No duelo, as cópias a mais são trocadas só naquela partida, com aviso.
- **NPCs:** Bruno trocou o 2º Jinzo por um 3º Dragão Cibernético, e Sofia trocou a 2ª D.D. Lady por Neo. `npm run test:duel` recusa decks de NPC fora da regra.
- **Fora da regra de propósito:** tutoriais e desafios, que têm mesa montada.

## 31. Animações em pixel art dos monstros principais e cartas clássicas (29–30/12/2026)

- **Extração (`scripts/extract-sprites.py`):** remove o fundo verde (`#006600`) das sprite sheets JUS em `public/` (`kaibaasset.png`, `yami_yugi_atem_sprites_jus_sheet_by_xmaygrrr_dbwfsws.png`, `MAISDOYUGI.png`, `cartasaleatorias.png` e `maisaleatorios.png`) e gera faixas horizontais alinhadas com transparência em `public/assets/sprites/` (requer Python + Pillow).
- **Configuração e cena (`src/duel/summonSprites.ts`, `src/duel/summonScene.ts`, `src/duel/entrances.ts`, `src/duel/fx.ts`):** **33 cartas** com animação dedicada em pixel art, com exibição lado a lado da carta oficial e do sprite ao final da cena.
- **Ativos no catálogo atual (21 cartas):**
  - *Chefes e tributos (7):* Dragão Branco de Olhos Azuis, Mago Negro, Pequena Maga Negra, Caveira Invocada, Maldição do Dragão, Dragão Negro de Olhos Vermelhos e Blader Notável.
  - *Monstros clássicos (9):* Kuriboh, Maga da Fé, Ceifeiro de Espíritos, Marshmallon, Escudo do Milênio, Soldado Pinguim, Elfa Mística, Guardião Celta e La Jinn, o Gênio Místico da Lâmpada (com gatilhos em invocação, Virar/Flip, ataque e descarte do Kuriboh).
  - *Magias e Armadilhas icônicas (5):* Força do Espelho, Espadas da Luz Reveladora, Tufão Espacial Místico, Reviver Monstro e Anel da Destruição (disparadas ao ativar da mão ou do campo).
- **Prontos para expansão futura (12 cartas, testáveis via `/duelo.html?cena=<id>`):** Dragão Definitivo de Olhos Azuis, Slifer, Obelisco, Rá, Exodia (montagem das 5 peças oficiais no pentagrama dourado + feixe *Obliterar*), Mago do Caos Negro, Paladino Negro, Dragão Brilhante de Olhos Azuis, Soldado do Lustro Negro, Gaia, Dragão Milenar e Mago do Tempo (com cartas oficiais em `public/assets/sprites/cards/*.jpg`).
- **Polimentos aplicados:** afastamento da base/poeira do Obelisco da borda da carta, centralização do Soldado do Lustro Negro no anel ritual dourado e aumento de escala do Dragão Milenar na pose final.
- **Faltando na #36:** Jinzo e Dragão Cibernético (sem sprites nas sheets atuais) e integração dos 12 lendários ao catálogo/motor.

## 32. Mapa ilustrado e minimapa novos (30/12/2026)

- **Mapa `[M]`, aba "Vila e arredores":** Vila Porto, Rota 1, Bosque da Lâmina e Mirante num mundo contínuo, com a arte do jogo. Arrastar move, roda e botões aproximam, e cada lugar mostra descrição e quem está lá no horário atual. A estrela marca o objetivo, e nuvens cobrem o que ainda não abriu.
- **Sempre atualizado:** `src/world/areaData.ts` junta as grades de `townMaps.ts`; mudar a vila muda o mapa. `npm run test:mapas` confere encaixe das saídas e portas.
- **Minimapa:** aro de latão com o chão real em volta do jogador, moradores (verde = pedido, vermelho = desafio), portas, direção do objetivo e sol/lua do horário. Some durante os diálogos e, na gruta, só mostra o que a luz alcança.
- **Aba "Região":** continente em pixel art com o bioma e o marco de cada cidade (`regionArt.ts`), viagem rápida no painel, névoa e cadeado nas cidades bloqueadas e o jogador andando pela rota em que está.

## 33. Ordem do menu e vários jogos salvos (30/12/2026)
- **Ordem do menu:** Continuar, Novo jogo, Carregar jogo, Duelo livre, Meus decks, Aprender a jogar, Opções e Créditos.
- **3 jogos salvos:** o save que já existia virou o Jogo 1, sem conversão. "Novo jogo" usa o primeiro espaço vazio e só pede para substituir um quando os três estão cheios; "Carregar jogo" abre ou apaga (com confirmação).
- Cada aba guarda o jogo em uso, para um duelo aberto não gravar em outro save. Volumes e opções valem para todos.

## 34. Duelo online (31/12/2026, issue #22)
- **Menu → Duelo online:** quem cria a sala vira o servidor e passa o endereço, sem nome de sala nem senha. Pela internet, por enquanto, via Hamachi ou parecido.
- **Sala:** personagem (dos jogos salvos ou avulso), deck (pronto, de um jogo salvo ou montado na hora, com as cartas de um jogo ou com todas) e "Estou pronto"; o anfitrião inicia. Tem revanche.
- **Partida:** o motor roda no anfitrião; o convidado recebe a mesa sem a mão, as cartas viradas e a ordem dos decks. Não dá DP, cartas nem vitórias.
- **Como funciona:** `scripts/online-server.ts` (porta 5180, só repassa mensagens) e `src/online/`. Testes em `npm run test:online`.
- **Falta:** link por túnel (dispensar o Hamachi), reconexão se a conexão cair, tempo por jogada e instalador (Tauri ou Wails; o repassador terá de ser refeito nele).

## 35. Fusão e Heróis do Elemento (31/12/2026)
- **Fusão:** Deck Adicional (até 15), Polimerização, escolha das matérias na mão ou no campo, e a IA sabe fundir. Fusão devolvida do campo volta ao Deck Adicional.
- **16 cartas novas:** quatro Heróis, Homem-Alado das Chamas, Gigante do Trovão, E - Chamada de Emergência, Arranha-Céu e as Fusões clássicas (Caveira Negro, Gaia Matador de Dragões, Espadachim das Chamas, Dragão Final Cibernético).
- **Onde jogar:** deck pronto "Heróis do Elemento" no duelo livre e no online; o editor do online monta o Deck Adicional.
- **Falta:** levar para a história (save, editor de deck, pacotes e um NPC), animações das novas cartas, Dragão Gêmeo Cibernético (ataque duplo) e o deck Engrenagem Antiga.

## 36. Fusão no modo história (31/12/2026)
- **Ícaro, o Herói da Praça:** duelista novo na Vila Porto, com o deck de Heróis. A primeira vitória dá Polimerização, Aviário, Burstinatrix e o Homem-Alado.
- **Pacote "Alma dos Heróis":** as cartas de Fusão e dos Heróis passam a sair na loja.
- **Deck Adicional na história:** fica no save junto de cada deck, aparece no editor (com o modelo dos Heróis) e vale nas copas, nas regras de repetidas e no online. A lista de cartas só do duelo livre deixou de existir.
- **Falta:** animações das novas cartas, Dragão Gêmeo Cibernético e o deck Engrenagem Antiga.

## 37. Fechamento da Vila Porto (31/12/2026)
- **Rostos nas conversas:** todo morador e duelista aparece ao falar, com o rosto do próprio boneco (`drawFace` em `duelBackdrop.ts`). Vale para todas as cidades; retratos ilustrados (#16) podem substituir depois.
- **Pesca:** pedido "O ensopado da Dona Cida" (uma corvina e uma tainha; o Seu Nilo não compra os peixes do pedido) e o baú do mar, que vem no anzol uma vez. Pedidos aceitam `fish` nas etapas de `questData.ts`.
- **Ícaro na vila:** boato do Bento, fala do Juca e notícia na Gazeta.
- **Duelo:** carta baixada fica de verso para os dois lados; escolher o alvo de um Equipamento pode ser cancelado, e a carta volta para onde estava; saiu o aviso repetido no ataque; aparece um aviso quando um efeito de Virar não tem o que fazer.
- **Editor de deck:** um clique mostra a carta, dois cliques colocam ou tiram uma cópia.

## Issues no GitHub (Roadmap)
- ✅ **#1** Loja estilo Tag Force GX + Aba de Acessórios (Capas e Tapetes) *(fechada)*
- ✅ **#2** Mundo Aberto: Rotas caminháveis restantes (Rota 3 até a Ilha da Liga) *(fechada)*
- ⏳ **#3** Mundo Aberto: Interiores jogáveis (Loja de Cartas e Arenas dos Mestres) *(loja da Vila Porto pronta)*
- ✅ **#4** Mundo Aberto: História principal — A Liga dos Duelos e as Relíquias Perdidas *(fechada)*
- ✅ **#5** Mundo Aberto: NPCs figurantes, dicas de duelo e baús nas 10 cidades *(fechada)*
- ⏳ **#6** Campo de Batalha: Fundo dinâmico por bioma da cidade e retratos dos duelistas
- ✅ **#7** Animações 2.5D de Invocação de Monstros Chefes + Splash DUELO! *(fechada)*
- ⏳ **#8** Duelo: corrigir efeitos incompletos de cartas e o empate
- ⏳ **#9** Duelo: permitir resposta à ativação de cartas (corrente simples)
- ⏳ **#10** Decks: definir tamanho e lista de cartas limitadas
- ⏳ **#11** Cartas: alinhar texto exibido e efeito executado
- ⏳ **#12** Campanha: balanceamento dos decks iniciais e curva de dificuldade
- ⏳ **#13** Docs: remover informações antigas e contraditórias
- ⏳ **#14** Mundo Aberto: converter as 8 cidades e 8 rotas restantes para o cenário LPC
- ⏳ **#15** Áudio: adicionar trilha sonora das 8 cidades restantes e da loja
- ⏳ **#16** Arte: gerar retratos pixelados 96×96 dos NPCs para diálogos e duelo
- ⏳ **#17** Loja: liberar cartas/pacotes de Líderes e Chefes ao derrotá-los
- ⏳ **#18** Loja: animação e efeitos na abertura de pacotes (destaque para Super/Ultra Rara)
- ⏳ **#19** Abertura: escolha de deck inicial para saves antigos e opção de Novo Jogo
- ⏳ **#20** Loja: inspetor completo ao clicar em cartas reveladas no pacote
- ⏳ **#21** Deckbuilder: UX de seleção, diferenciação entre Coleção e Deck Principal e destaque do deck ativo
- ⏳ **#22** Modo online: duelos entre jogadores
- ⏳ **#23** Arte: duelistas em estilo Mugen nos duelos
- ⏳ **#24** Mundo: pescaria, começando pela Vila Porto
- ⏳ **#25** Mundo: brilhos no chão, áreas secretas e caça ao tesouro
- ⏳ **#26** Mundo: troca de cartas e colecionadores
- ⏳ **#27** Mundo: torneios locais
- ⏳ **#28** Mundo: cidades que reagem ao que o jogador fez
- ⏳ **#29** Mundo: vida nas cidades (pedidos, cafés, casas e horários)
- ⏳ **#30** Duelo: desafios de quebra-cabeça
- ⏳ **#31** Mundo: arqueologia nas Ruínas Douradas
- ⏳ **#32** Mundo: uma atividade característica por cidade
- ⏳ **#33** Mundo: transporte entre as regiões
- ⏳ **#34** Mundo: estoque rotativo, coleta e casas de jogos
- ⏳ **#35** História: trocar a Ordem das Sombras pela versão nova
- ⏳ **#36** Arte: animar cartas restantes em pixel art (chefes, clássicas e magias/armadilhas)

## Próximas etapas
1. **Nathan testar** a primeira fase completa (`/inicio.html` → Vila Porto → Rota 1 → Bosque da Lâmina) e as demais rotas/eventos em `/mapa.html`.
2. **Pendências de playtest:** registradas em [docs/PENDENCIAS.md](PENDENCIAS.md) (13 itens levantados nos testes de 28/12/2026).
3. **Issues abertas restantes:** **#3**, **#6** e **#8** a **#23** (regras/efeitos de duelo, formato de deck, alinhamento de texto de cartas, balanceamento pós-Fase 1, docs, 16 mapas LPC, trilhas, retratos 96×96, melhorias da loja/deckbuilder e fluxo de abertura/Novo Jogo).
4. *(Opcional)* Remover `scripts/criar-issues.mjs`, já substituído pelas issues criadas no GitHub.
