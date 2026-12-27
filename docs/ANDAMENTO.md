# Andamento do projeto

> Retrato de **27/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

## Onde estamos

A **Fase 1** foi expandida para **136 cartas clássicas 100% PT-BR**, **4 decks temáticos** (`Deck do Mago`, `Deck do Dragão`, `Deck dos Guerreiros` e `Deck de Controle`), motor de regras ampliado (Campo, Banidas, Contínuas, Equipamentos avançados, Rápidas, Ignição, Invocação-Especial, Jinzo, perfurante, indestrutíveis, recrutadores elementais e respostas completas) e bateria automatizada de **40 partidas Bot vs Bot**.

Não há `git init`, `git commit` nem instalação de `three` (fica para a Fase 3).

### Pronto nesta entrega
- `scripts/sync-cards.mjs` com consulta em lotes de 45 IDs
- `data/pool-fase1.json` + `public/data/cards-fase1.json` + `public/cards/` com **136 cartas 100% PT-BR**
- Motor puro `src/duel/engine.ts` e tipos `src/duel/types.ts` expandidos
- IA heurística genérica `src/duel/ai.ts` cobrindo todas as novas cartas e prompts
- 4 decks temáticos de 30 cartas em `src/duel/decks.ts`
- `scripts/test-duel.ts` rodando 40 partidas completas entre todos os confrontos
- `/duelo.html` atualizado com seletor de ambos os decks, Zona de Campo, visualizador de Banidas, botões de Invocação-Especial / Ativar Efeito, favicon SVG inline e ajustes visuais

## Próximas etapas
1. **Nathan testar jogando** os 4 decks em `/duelo.html`.
2. **Fase 2 — Deckbuilder e Pacotes:** página `/deck.html` para montar/validar decks com as 136+ cartas e abrir boosters (além de adicionar mais cartas PT-BR se desejar).
3. **Fase 3 — Mapa RPG 3D (Three.js):** instalar `three`, construir primeira rota estilo brinquedo com NPCs e save persistente.
