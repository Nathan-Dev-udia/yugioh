# Andamento do projeto

> Retrato de **27/12/2026**. Atualize ao fechar cada etapa. O roteiro completo fica no [README](../README.md).

## Onde estamos

Entregamos a base completa da **Fase 2**:
- **História oficial escolhida:** **A Liga dos Duelos e as Relíquias Perdidas** ([HISTORIA.md](HISTORIA.md));
- **Save / Coleção / DP** (`src/game/progress.ts`) com recompensas pós-duelo (`+300 DP` vitória, `+100 DP` derrota);
- **4 Pacotes de Reforço** (`src/cards/packs.ts`) cobrindo **100% das 136 cartas PT-BR** com raridade;
- **Página `/deck.html`** (Deckbuilder + abertura de pacotes com revelação interativa);
- **Tabuleiro `/duelo.html` redesenhado em 2.5D**, seguindo as referências adicionadas pelo Nathan em `arq/` (HUD azul/vermelho, Inspetor à esquerda estilo *Millennium Duels*, mesa inclinada com barra de fases `DP/SP/MP1/BP/MP2/EP`, cartas em DEF giradas 90° e mão horizontal na base).

Não há instalação de `three` ainda (fica para a Fase 3).

## Próximas etapas
1. **Nathan testar** `/deck.html` (montar deck, abrir pacotes) e o novo tabuleiro 2.5D em `/duelo.html` (usando `★ Meu Deck`).
2. **Opcional antes do 3D:** mais cartas PT-BR, Fusão/Ritual ou som procedural (Web Audio, no estilo do `mago`).
3. **Fase 3 — Mapa RPG 3D (Three.js):** instalar `three`, planejar a primeira cidade/rota de *A Liga dos Duelos e as Relíquias Perdidas*, NPCs e loja de pacotes.
