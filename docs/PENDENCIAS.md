# Pendências de Playtest (28/12/2026)

Lista de bugs, ajustes de UX e melhorias levantados durante os testes do jogo pelo Nathan.

> **Situação em 31/12/2026:** resolvidos os itens 1, 2, 3, 5, 6, 7, 8, 10, 11, 12 e 13. No 4, falta só o interior das lojas das outras cidades (#3). Em aberto: 9 (cartas dos Mestres na loja, #17). Os textos abaixo ficam como registro do relato original.

---

## 1. Equipamento: *Poder de Mago* em monstro baixado + cancelamento de alvo
- **Relato:** Ao tentar ativar *Poder de Mago* (`83746708`) para equipar na *Bruxa da Floresta Negra* (`78010363`), não funcionou; o jogo só deixou escolher o monstro do oponente e não permitiu cancelar a carta.
- **Causa identificada no código (`src/duel/engine.ts`):**
  - Pela regra, Magias de Equipamento só podem equipar monstros **virados para cima** (`position !== 'SET'`), por isso a *Bruxa* baixada não apareceu como alvo válido.
  - Porém `canActivateSpell` (`engine.ts:1387`) verifica `this.getAllMonsters().some((m) => m.slot.position !== 'SET')` — ou seja, se houver **qualquer monstro virado para cima do oponente**, permite ativar o Equipamento mesmo sem nenhum monstro próprio virado para cima.
  - Ao abrir o prompt `EQUIP_TARGET` (`engine.ts:1577`), `canCancel` está `false`, prendendo o jogador a buffar o monstro do oponente.
- **O que fazer:**
  - Explicar claramente na descrição/aviso (e incluir no tutorial `src/duel/tutorial.ts`) que Equipamentos só funcionam em monstros **virados para cima** (não baixados).
  - Permitir cancelar (`canCancel: true` quando veio da mão ou devolver à posição anterior/mão — ou ao menos alertar antes de ativar quando só há monstros do oponente virados para cima).

---

## 2. Remover aviso redundante ao escolher alvo de ataque
- **Relato:** Não precisa exibir o aviso *"Escolha o alvo de ataque de Caveira Invocada — clique em um alvo iluminado!"* na hora de atacar.
- **Onde está (`src/duelMain.ts` / `src/duel/engine.ts`):**
  - `targetingBanner` em `src/duelMain.ts:1540-1544` mostra a faixa para `targetMap.kind === 'attack'` com o título vindo de `src/duel/engine.ts:2128` (`Escolha o alvo de ataque de ${atkDef.name}`).
- **O que fazer:**
  - Ocultar (ou simplificar bastante) o `targetingBanner` quando `targetMap.kind === 'attack'`, deixando apenas o destaque visual nos alvos iluminados / painel de LP e a tecla `ESC` (ou botão discreto de cancelar).

---

## 3. Pós-duelo no mapa: fala de derrota do NPC, recompensa visível e diálogo pós-vitória
- **Relato:** Ao vencer o *Tito — Pescador do Lago*, apareceu a tela de vitória no duelo, mas ao voltar ao mapa o jogador apenas reapareceu na frente dele sem o NPC falar nada, sem mostrar que ganhou os pontos (DP) no mapa e mantendo o mesmo diálogo inicial ao falar com ele de novo.
- **Onde está (`src/duelMain.ts`, `src/mapMain.ts`, `src/duel/npcs.ts`):**
  - `activeNpc.quotePlayerWin` existe em `src/duel/npcs.ts`, mas só aparece na tela de fim de duelo (`src/duelMain.ts:1464`), não ao retornar ao mapa.
  - Em `src/mapMain.ts:241-260`, ao interagir com um NPC já derrotado (`defeated === true`), ele ainda exibe sempre `npc.quoteIntro`.
- **O que fazer:**
  - Ao voltar de uma vitória no duelo (`?npc=...` / retorno ao `/mapa.html`), disparar um diálogo curto do NPC derrotado com a fala pós-derrota (`quotePlayerWin`) e feedback claro dos DP ganhos / insígnia conquistada.
  - Adicionar diálogo alternativo pós-vitória (ex.: `quoteAfterWin` ou usar um texto específico para `defeatedNpcs.includes(npc.id)`) quando o jogador voltar a conversar com um NPC já vencido.

---

## 4. Acesso à Loja apenas dentro do mapa (espaço físico)
- **Relato:** Não faz sentido abrir a loja direto pela tela de pós-duelo; a loja deveria ser acessível apenas indo até ela no mapa e entrando em um espaço físico próprio.
- **Onde está:**
  - Botão `<a class="btn btn-primary" href="/deck.html?tab=shop">Abrir Loja</a>` na tela de fim de duelo (`src/duelMain.ts:1473`) e atalho `Loja` na barra superior do duelo (`src/duelMain.ts:1575`).
  - Espaço físico da loja faz parte da **Issue #3** (*Mundo Aberto: Interiores jogáveis — Loja de Cartas e Arenas dos Mestres*).
- **O que fazer:**
  - Remover o botão *"Abrir Loja"* da tela de fim de duelo (e avaliar remover/ocultar da barra de duelo no modo campanha).
  - Implementar os interiores jogáveis da Loja de Cartas na **Issue #3** (entrando pela porta da loja no mapa até o balcão da atendente).

---

## 5. Transição de cena mais sutil entre telas (sem "piscar" o carregamento)
- **Relato:** Quando uma página carrega (ou troca de tela entre abertura, mapa, duelo e loja), dá para ver os elementos aparecendo de uma vez antes de estabilizar.
- **Onde está:**
  - Hoje apenas a troca entre cidades dentro de `mapa.html` usa `#map-fade` (`src/mapMain.ts:344` / `src/styles/worldmap.css:325`), e `inicio.html` tem `.intro-fade` (`src/styles/inicio.css:70`), mas na navegação entre páginas (`inicio.html` → `mapa.html` → `duelo.html` → `deck.html`) a página nova nasce visível durante o carregamento de fontes, imagens e scripts.
- **O que fazer:**
  - Iniciar as páginas com uma cortina/fade-in suave (ex.: overlay escuro no HTML/CSS inicial que só some após o primeiro render + carregamento mínimo dos assets/canvas, e fade-out antes de navegar).

---

## 6. Fundo dinâmico do tabuleiro por local do duelo
- **Relato:** Mudar o fundo do tabuleiro para se adaptar ao local onde o duelo está acontecendo (Vila Porto, Bosque da Lâmina, Torre Arcana, etc.).
- **Relação:** Já registrado na **Issue #6** (*Campo de Batalha: Fundo dinâmico por bioma da cidade e retratos dos duelistas*).

---

## 7. *Maga da Fé* (`31560081`) — confusão ao "virar para defesa"
- **Relato:** *"Maga da Fé [Mago / Monstro de Efeito (Virar)] VIRE: Escolha 1 Magia no seu Cemitério; adicione o alvo à sua mão."* — ao "virar para defesa", nada aconteceu.
- **Causa identificada no código (`src/duel/engine.ts` e `src/duelMain.ts`):**
  - No motor, `FLIP` só dispara quando uma carta **baixada (virada para baixo, `SET`)** é revelada: por ataque do oponente ou por **Invocação-Virar** (`FLIP_SUMMON`, que na UI aparece como `"Inv. Virar (ATK)"` em `src/duelMain.ts:1244`).
  - Se o jogador usa `"Mudar p/ DEF"` (`CHANGE_POSITION`, de ATK para DEF virado para cima), isso **não é Virar (Flip)** e não ativa efeito de Virar.
  - Se o jogador baixou a carta (`Baixar (DEF)`), ela entra virada para baixo e só ativa no turno seguinte (ou ao ser atacada).
  - Além disso, se ela for virada quando **não há nenhuma Magia no Cemitério**, `engine.ts:2589` apenas grava no log silencioso (`...não há Magias no Cemitério`), sem aviso visual/toast para o jogador.
- **O que fazer:**
  - Deixar mais claro na UI a diferença entre **Baixar (virado para baixo)**, **Invocação-Virar (revelar)** e **Mudar para Defesa (já virado para cima)**.
  - Exibir um aviso/feedback visual claro (banner/toast) quando um efeito `FLIP` (como *Maga da Fé*) ativa mas não encontra alvos válidos (ex.: nenhuma Magia no Cemitério).
  - Revisar o texto/dica de monstros `VIRE` no tutorial.

---

## 8. Trilha sonora da Loja
- **Relato:** Criar uma música própria para a Loja de Cartas.
- **Relação:** Adicionado à **Issue #15** (*Áudio: adicionar trilha sonora das 8 cidades restantes e da loja*).
- **O que fazer:** Adicionar faixa em `public/assets/musicas/`, cadastrar em `TRACKS` (`src/game/musicData.ts`) e tocar em `src/deckMain.ts` (e no futuro interior da loja da Issue #3).

---

## 9. Liberar cartas/pacotes de Líderes e Chefes derrotados na Loja
- **Relato:** Ao derrotar um Mestre de Arena (`isGymLeader`) ou Chefe (`isBoss`), liberar na Loja a compra das cartas dele.
- **Relação:** **Issue #17** (*Loja: liberar cartas/pacotes de Líderes e Chefes ao derrotá-los*).
- **O que fazer:** Integrar `save.defeatedNpcs` (`src/game/progress.ts`) e `ALL_NPCS` (`src/duel/npcs.ts`) em `src/deckMain.ts` / `src/cards/packs.ts` (seja via pacote do Mestre ou compra de cartas do deck dele), mostrando o que falta derrotar para liberar.

---

## 10. Animação e efeitos ao abrir pacotes (destaque para Super/Ultra Rara)
- **Relato:** Colocar animação e efeitos na abertura de pacotes, especialmente quando sai uma carta Super Rara (e Ultra Rara).
- **Relação:** **Issue #18** (*Loja: animação e efeitos na abertura de pacotes (destaque para Super/Ultra Rara)*).
- **O que fazer:** Animar o pacote abrindo em `src/deckMain.ts` / `src/styles/deck.css` e destacar a revelação de cartas `super` e `ultra` (`src/cards/packs.ts`) com brilho, partículas e áudio.

---

## 11. Escolha de deck inicial não apareceu no início
- **Relato:** Ao começar o jogo, não apareceu a escolha das cartas/deck inicial.
- **Relação:** **Issue #19** (*Abertura: escolha de deck inicial para saves antigos e opção de Novo Jogo*).
- **Causa identificada (`src/game/progress.ts`, `src/inicioMain.ts`):**
  - `canChooseStarter` (`progress.ts:227-232`) só libera a escolha quando `player === null` e **todas** as chaves do save (`dp`, `collection`, `savedDecks`, `wins`, `losses`, `packsOpened`, `defeatedNpcs`, `openedChests`) estão idênticas a `createDefaultSave()`. Qualquer progresso prévio no `localStorage` pula silenciosamente a etapa `deck` na abertura.
  - Também não há opção explícita de **Novo Jogo** no menu (`src/main.ts`) para resetar e jogar a abertura completa com escolha do starter.
- **O que fazer:** Criar fluxo de **Novo Jogo** (com confirmação) e revisar `canChooseStarter` / feedback quando o jogador já tinha save antigo.

---

## 12. Loja: ler o efeito completo ao clicar em cartas abertas do pacote
- **Relato:** Ao abrir um pacote e clicar em uma carta revelada, não dá para ler direito o que ela faz.
- **Relação:** **Issue #20** (*Loja: inspetor completo ao clicar em cartas reveladas no pacote*).
- **Causa identificada (`src/deckMain.ts:1113-1121`):** Clicar em `[data-inspect-only]` apenas atualiza `inspectedId` e coloca uma prévia truncada (`card.desc.slice(0, 125)`) no balão da Lina, sem abrir o painel inspetor completo na aba da Loja.
- **O que fazer:** Exibir um inspetor/modal completo ao clicar em qualquer carta revelada (com nome, atributo, estrelas/nível, tipo, ATK/DEF, raridade e texto completo).

---

## 13. Deckbuilder confuso (clique altera a lista, Coleção vs Deck Principal e deck ativo)
- **Relato:** Na aba *Meus Decks*, clicar em uma carta muda a lista de forma confusa; não fica claro quais cartas estão ativas no deck nem a diferença visual entre o quadro de Coleção e o de Deck Principal.
- **Relação:** **Issue #21** (*Deckbuilder: UX de seleção, diferenciação entre Coleção e Deck Principal e destaque do deck ativo*).
- **Causa identificada (`src/deckMain.ts:439-534`, `1028-1047`):**
  - Clicar em um card do Deck Principal (`[data-deck-remove]`) já remove 1 cópia imediatamente e clicar em um card da Coleção (`[data-pool-add]`) já adiciona imediatamente — deslocando a grade quando o usuário clicou só para ver/selecionar a carta.
  - Ambos os painéis compartilham quase o mesmo estilo (`con-card-grid` / `deck-card-tile`) lado a lado, com pouca separação visual entre o **Deck Principal** (e se ele é o deck ativo nos duelos) e a **Coleção**.
- **O que fazer:** Separar clique de seleção/inspeção da ação de adicionar/remover, diferenciar bem os dois painéis visualmente e deixar explícito qual deck e quais cartas estão ativas para duelo.
