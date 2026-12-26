# Cartas, descrições, imagens e efeitos

> Documento de referência para a obtenção e modelagem dos dados de cartas.
> Última revisão: 26/12/2026.

---

## 1. A separação mais importante: texto vs. efeito executável

Antes de baixar qualquer base, é essencial separar dois tipos de informação que parecem iguais, mas resolvem problemas diferentes:

| Camada | O que é | De onde vem |
| --- | --- | --- |
| **Metadados e textos** | Nome, descrição para humanos, ATK/DEF, nível/rank/link, atributo, tipo/raça, frame, arquétipo, sets/boosters e imagem | **YGOPRODeck API v7** (e opcionalmente `texts` de um `cards.cdb`) |
| **Lógica executável do efeito** | O que realmente acontece nas regras quando a carta é ativada, invocada, destruída ou entra em chain | **Caminho A:** scripts Lua de `CardScripts` + `datas` do `cards.cdb` no `ocgcore`<br>**Caminho B:** blocos/handlers data-driven em TypeScript |

> **Resumo direto:** nenhuma API REST pública (como a YGOPRODeck) entrega o "código executável" das regras de Yu-Gi-Oh!. Ela entrega **todos os dados, textos e imagens**. A execução vem do `ocgcore` + `CardScripts` (Caminho A) ou do nosso próprio motor em TypeScript (Caminho B).

---

## 2. Fonte de metadados, descrições e imagens: YGOPRODeck API v7

Endpoint principal:

```text
https://db.ygoprodeck.com/api/v7/cardinfo.php
```

Características úteis:
- **Gratuita e sem chave de API.**
- Cobre praticamente todo o catálogo oficial (~13.000+ cartas).
- O campo `id` é o **passcode oficial de 8 dígitos** — exatamente a mesma chave usada pelo `ocgcore`, pelo `cards.cdb`, pelos arquivos de deck `.ydk` e pelos scripts `c<id>.lua`.
- Campos principais entregues por carta:
  - Identificação: `id`, `name`, `desc`, `archetype`
  - Classificação: `type`, `frameType`, `race`, `attribute`
  - Combate e mecânicas: `atk`, `def`, `level`, `scale`, `linkval`, `linkmarkers`
  - Coleção e pacotes: `card_sets` (ótimo para inspirar boosters no RPG)
  - Imagens: `card_images[]` com `image_url` (completa), `image_url_small` (miniatura para deckbuilder/mão) e `image_url_cropped` (apenas a arte, útil para ícones e avatares)

### Suporte a Português (PT-BR) com fallback em Inglês

A API aceita o parâmetro de idioma:

```text
https://db.ygoprodeck.com/api/v7/cardinfo.php?language=pt
```

Como nem toda carta obscura ou lançamento recente tem tradução oficial em português no TCG, a estratégia recomendada é:
1. Baixar a lista em inglês (base completa e canônica para `id`, atributos numéricos, `card_sets` e `card_images`).
2. Baixar a lista em português (`?language=pt`).
3. Fazer **merge pelo `id` de 8 dígitos**: onde existir tradução PT-BR, usar `name` e `desc` em português (mantendo `originalName` em inglês para busca/debug); onde faltar, cair em fallback para inglês e marcar a origem do idioma (`lang: 'pt' | 'en'`).

### Regra obrigatória: sincronização offline, nunca em tempo real

O jogo **nunca** deve chamar a API da YGOPRODeck enquanto o jogador está duelando ou abrindo pacotes:
- Criaremos um script offline (ex.: `scripts/sync-cards.mjs` ou `.py`) que:
  1. baixa o catálogo respeitando o limite de requisições da API;
  2. filtra apenas o **pool de cartas usado pelo jogo** (evita carregar ~13.000 cartas à toa no navegador);
  3. grava um JSON local compacto (em `data/cache/` ou `public/data/` conforme a distribuição escolhida);
  4. baixa para cache local apenas as imagens (`small` / `cropped` / normal) das cartas que realmente pertencem ao pool.

---

## 3. Ecossistema YGOPro/EDOPro (necessário no Caminho A)

Se o Nathan escolher o **Caminho A (`ocgcore` + `WindBot`)**, duas peças extras entram em `vendor/` (ignoradas no git):

### `cards.cdb` (banco SQLite)
Contém duas tabelas principais, ligadas pelo mesmo `id` (passcode de 8 dígitos):
- **`datas`**: números e bitmasks consumidos diretamente pelo `ocgcore` (`ot`, `alias`, `setcode`, `type`, `atk`, `def`, `level`, `race`, `attribute`, `category`).
- **`texts`**: `name`, `desc` e **`str1`..`str16`**.

> **Detalhe crítico (`str1`..`str16`):** esses 16 campos são as **mensagens de prompt específicas da carta** que o `ocgcore` referencia quando pergunta algo ao jogador (por exemplo: *"Ativar efeito 1 ou efeito 2?"*, *"Aumentar ou diminuir o nível?"*). Por isso, ao traduzir para PT-BR, nunca se deve apagar ou desalinha-los.

### `CardScripts` (arquivos Lua)
Um arquivo por carta (`c<id>.lua`) que implementa as regras e efeitos reais dentro do `ocgcore`. O mesmo `id` conecta tudo:

```text
id (8 dígitos)
├── YGOPRODeck API   → nome PT-BR/EN, descrição PT-BR/EN, arquétipo, sets, imagens
├── cards.cdb        → bitmasks de regra (`datas`) + strings de prompt (`str1..str16`)
├── CardScripts      → lógica executável do efeito em Lua (`c<id>.lua`)
└── Deck (.ydk)      → lista de IDs do Main / Extra / Side Deck
```

### Estratégia recomendada de tradução no Caminho A
1. Manter a tabela `datas` e o `CardScripts` sempre vindos da versão oficial/atualizada compatível com o binário do `ocgcore` (evita dessincronia de regras).
2. Usar `str1..`str16` de um `cards.cdb` PT-BR confiável da comunidade (ou manter os originais em EN enquanto não houver tradução completa).
3. Sobrepor `name` e `desc` em PT-BR da YGOPRODeck API pelo mesmo `id` de 8 dígitos no momento de gerar nosso JSON de UI (`CardDef`).

---

## 4. Como ficam os efeitos no Caminho B (Motor próprio em TypeScript)

Se o Nathan escolher o **Caminho B**, não precisamos de `cards.cdb`, Lua nem `ocgcore`:
- A **YGOPRODeck API** fornece 100% dos metadados, textos (PT-BR com fallback EN), sets e imagens.
- Para cada carta do pool inicial (~150–250 cartas), o texto `desc` serve só para exibir ao jogador.
- O comportamento real é definido por um arquivo de dados/handlers em TypeScript (ex.: blocos reutilizáveis como `destruirMonstro`, `comprarCartas`, `modificarAtk`, `invocarDoCemiterio`, `negarAtaque`, `buscarNoDeck`).

Isso mantém tudo legível, tipado e testável em uma única linguagem — mas exige implementar/mapear manualmente cada efeito novo que entra no pool.

---

## 5. Contrato canônico `CardDef` (`src/cards/types.ts`)

Para evitar que a interface de duelo e o deckbuilder fiquem presos a um motor específico, o projeto define um formato único de carta em `src/cards/types.ts`:

- `id`: passcode numérico de 8 dígitos (chave única em todo o sistema).
- `name` e `originalName`: nome exibido (PT-BR ou EN) e nome original em inglês.
- `desc` e `lang`: texto de efeito exibido e idioma resolvido (`'pt' | 'en'`).
- `type`, `frameType`, `race`, `attribute`: classificação visual e de jogo.
- `atk`, `def`, `level`, `scale`, `linkVal`, `linkMarkers`: atributos opcionais conforme o tipo de carta.
- `archetype` e `sets`: apoio a filtros no deckbuilder e geração de pacotes.
- `images`: caminhos locais/URLs de arte (`full`, `small`, `cropped`).
- `promptStrings` (`str1`..`str16`): opcional, preenchido no Caminho A a partir do `cards.cdb`.
- `effectId`: opcional, usado no Caminho B para apontar para o handler/receita de efeito em TS.
