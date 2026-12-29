# Cartas, descrições, imagens e efeitos (100% PT-BR)

> Documento de referência para a obtenção e modelagem dos dados de cartas.
> Última revisão: 27/12/2026.

---

## 1. A separação mais importante: texto vs. efeito executável

| Camada | O que é | De onde vem (Caminho B) |
| --- | --- | --- |
| **Metadados e textos (PT-BR)** | Nome, descrição para humanos, ATK/DEF, nível, atributo, tipo/raça, moldura, arquétipo, sets/boosters e miniatura | **YGOPRODeck API v7 (`?language=pt`)** via script offline `npm run sync:cards` |
| **Rótulos da interface** | Tradução de `type`, `frameType`, `race`, `attribute`, fases e posições | **`src/cards/labelsPt.ts`** |
| **Lógica executável do efeito** | O que realmente acontece nas regras quando a carta é ativada, invocada ou destruída | **`effectId` + `effectParams`** em `data/pool-fase1.json` mapeados para handlers em `src/duel/engine.ts` |

---

## 2. Sincronizador offline: `npm run sync:cards`

O jogo **nunca** consulta APIs externas durante o duelo ou navegação. Todo o catálogo é sincronizado por `scripts/sync-cards.mjs` em lotes de **45 IDs**:

1. Lê `data/pool-fase1.json` (lista curada com `{ id, effectId, effectParams? }`, sem IDs duplicados).
2. Aplica `data/ptbr-overrides.json`: textos corrigidos à mão, para cartas sem tradução oficial ou com erro nela. O padrão é o motor seguir o texto exibido; não usar o arquivo para esconder um efeito incompleto.
3. Consulta em lotes de 45 IDs na YGOPRODeck API v7 (`?language=pt&id=...` e `?id=...` para `originalName`).
4. **Validação 100% PT-BR:** se qualquer carta do pool não tiver tradução PT-BR, o script encerra com erro listando as faltantes.
5. Grava `public/data/cards-fase1.json` no formato `CardCatalog` (`version: 'fase1-v2'`) com `images.small = '/cards/<id>.jpg'`.
6. Baixa as miniaturas (`card_images[0].image_url_small`) para `public/cards/<id>.jpg` (ignorado no git), pulando arquivos já em cache.
7. Com `-- --offline`, pula a internet e só reaplica efeitos (`pool-fase1.json`) e textos corrigidos ao catálogo atual.

---

## 3. Pool atual: **136 cartas clássicas 100% PT-BR**

- **43 Monstros Normais (`vanilla`):** clássicos de baixo e alto nível (Dragão Branco, Mago Negro, Dragão Negro, Caveira Invocada, Elfos Gêmeos, Dragão de Alexandrita, Lobo de Guerra, Gelidossauro, Paredes do Labirinto, Escudo do Milênio, etc.).
- **34 Monstros de Efeito:**
  - Flip: `Inseto Devorador de Homens`, `Maga da Fé`, `Soldado Pinguim`
  - Campo/Batalha: `Jinzo` (bloqueia armadilhas), `Besta Louca da Espada`, `Touro Guerreiro Enfurecido`, `Dragão Lança`, `Força de Ataque dos Goblins`, `Cavaleiro Celeste Parshath`, `Marshmallon`, `Ceifeiro de Espíritos`, `Barreira Ilusória`, `Jinzo Nº 7`, `Feiticeiro Mascarado`, `Dom Zaloog`, `Blader Notável`, `Pequena Maga Negra`, `Dragão Cibernético` (Especial da mão), `D.D. Lady Guerreira`
  - Ignição/Invocação: `Breaker, o Guerreiro Mágico`, `Força Exilada`, `Soldado Canhão`, `Capitão Saqueador`, `Zaborg o Trovão Monarca`, `Mebius, o Monarca Frio como o Gelo`
  - Mão/Cemitério/Recrutadores: `Kuriboh`, `Sangan`, `Bruxa da Floresta Negra`, `Newdoria`, `Tomate Místico`, `Anjo Resplandecente`, `Rato Gigante`, `Mãe Ursa Parda`, `Tartaruga Disco Voador`
- **43 Magias:**
  - 11 Magias de Campo (`Yami`, `Sogen`, `Montanha`, `Floresta`, `Umi`, `Terra Árida`, `Poder de Gaia`, `Destruição por Derretimento`, `Faísca Luminosa`, `Zona de Plasma Mística`, `Umiiruka`)
  - Contínuas (`Espadas da Luz Reveladora`, `Estandarte da Coragem`)
  - Equipamentos (`Machado do Desespero`, `Nuzzler Maléfica`, `Chifre do Unicórnio`, `Pendente Negro`, `Juntos Resistiremos`, `Poder de Mago`, `Queda do Meteoro Angelical`, `Enterro Precoce`)
  - Rápidas (`Tufão Espacial Místico`, `Livro da Lua`, `Impulso Precipitado`, `Encolher`, `Controlador de Inimigos`)
  - Normais (`Pote da Ganância`, `Caridade Graciosa`, `Destruição de Cards`, `Buraco Negro`, `Raigeki`, `Fissura`, `Esmagando o Chão`, `O Nobre de Crossout`, `Tempestade Pesada`, `Reviver Monstro`, `Mudança de Opinião`, `Reforço do Exército`, `Tributo aos Condenados`, `Ookazi`, `Fogo Medonho`, `Faíscas`, `Dian Keto`)
- **16 Armadilhas:**
  - `Buraco Armadilha`, `Buraco Armadilha Sem Fundo`, `Tributo Torrencial`, `Força do Espelho`, `Cilindro Mágico`, `Armadura Sakuretsu`, `Waboku`, `Negativação de Ataque`, `Anel da Destruição`, `Aparelho de Evacuação Obrigatória`, `Tornado de Pó`, `Chamado dos Assombrados`, `Jarra da Ganância`, `Reforços`, `Muralhas do Castelo`, `Apenas Sobremesas`.
