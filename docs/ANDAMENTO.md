# Andamento do projeto

> Retrato de **27/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

## Onde estamos

O mapa RPG da **Fase 3** foi **refeito em 2D Pixel Art estilo Pokémon HeartGold/SoulSilver (DS)** em Canvas 2D puro, removendo completamente o `three` após feedback visual do Nathan e seguindo as referências adicionadas em `arq/`:
- **Tiles e sprites procedurais pixel art** (`src/world/pixelTiles.ts`, `src/world/pixelSprites.ts`): 10 biomas distintos, água e flores animadas, prédios estilo HGSS (casas, loja azul, arenas temáticas), duelista em 4 direções com animação de caminhada, **Kuriboh parceiro** seguindo 1 tile atrás (com balãozinho de emoção!) e sprites próprios para os 12 NPCs + vendedoras;
- **10 cidades jogáveis em tiles `22×15`** (`src/world/townMaps.ts`) com `WASD`/Setas, colisão, placas, NPCs e saídas entre cidades;
- **Mapa da Região 2D (`[M]`)** (`src/world/regionMapCanvas.ts`) no estilo de `arq/map.jfif` com viagem rápida;
- **Caixa de diálogo estilo Pokémon DS** (`src/mapMain.ts`) integrada ao duelo de campanha (`/duelo.html?npc=<id>&from=mapa`) e à loja (`/deck.html`).

## Próximas etapas
1. **Nathan testar** o novo overworld 2D pixel art em `/mapa.html` (andar pela Vila Porto das Cartas, falar com o Kuriboh, abrir `[M]`, falar com a vendedora e desafiar o Léo e o Mestre Renan).
2. **Melhorias opcionais:** interiores das lojas/arenas, som procedural (Web Audio), mais detalhes/NPCs figurantes nas cidades ou mais cartas PT-BR (Fusão/Ritual).
3. **Quando aprovar:** fazer commit.
