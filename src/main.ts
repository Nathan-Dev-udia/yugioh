import './styles/base.css';
import { countUniqueOwned, loadProgress } from './game/progress.ts';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}

const save = loadProgress();
const uniqueOwned = countUniqueOwned(save);

app.innerHTML = `
  <main class="page">
    <header class="hub-header">
      <div>
        <h1>Projeto Yugi <span class="badge badge-ok">Fase 3 — Mapa 2D Pixel Art &amp; Liga dos Duelos</span></h1>
        <p class="subtitle">
          A Liga dos Duelos e as Relíquias Perdidas • 100% PT-BR • Overworld estilo Pokémon HGSS (DS)
        </p>
      </div>
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
        <span class="badge badge-warn">Insígnias: ${save.badges.length} / 8</span>
        <span class="badge badge-ok">${save.dp} DP</span>
        <span class="badge">Coleção: ${uniqueOwned} / 136</span>
        <span class="badge">${save.wins}V / ${save.losses}D</span>
      </div>
    </header>

    <section class="grid-2">
      <article class="panel">
        <h2>Páginas do jogo</h2>
        <p class="subtitle" style="margin-bottom: 0.75rem;">
          Comece pelo Mapa RPG 2D para explorar as cidades, conversar com o Kuriboh e enfrentar os 8 Mestres de Arena.
        </p>
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <a class="btn btn-primary" href="/mapa.html">/mapa.html — Mapa RPG 2D (estilo Pokémon DS)</a>
          <a class="btn btn-ok" href="/duelo.html">/duelo.html — Tabuleiro 2.5D (Duelo Livre vs IA)</a>
          <a class="btn" href="/deck.html">/deck.html — Deckbuilder &amp; Loja de Pacotes</a>
          <a class="btn" href="/duelo.html?bot=auto">/duelo.html?bot=auto — Bot de teste na UI</a>
        </div>
      </article>

      <article class="panel">
        <h2>Roteiro resumido</h2>
        <ol class="phase-list">
          <li><strong>Fase 0 (concluída):</strong> base Vite + TS estrito, docs e decisões fechadas.</li>
          <li><strong>Fase 1 (concluída):</strong> 136 cartas PT-BR, motor TS puro, IA genérica e 4 decks temáticos.</li>
          <li><strong>Fase 2 (concluída):</strong> Save/DP/Coleção, 4 pacotes, <code>/deck.html</code> e arena 2.5D.</li>
          <li><strong>Fase 3 (atual):</strong> Mapa RPG 2D Pixel Art (Canvas puro, sem Three.js) com 10 cidades, parceiro Kuriboh, Mapa da Região <code>[M]</code> e 12 NPCs.</li>
        </ol>
      </article>
    </section>

    <section class="panel" style="margin-top: 1rem;">
      <h2>Documentação do repositório</h2>
      <ul class="phase-list">
        <li><code>AGENTS.md</code> — regras do workspace para agentes de IA.</li>
        <li><code>docs/VISAO_E_DIRECAO.md</code> — proposta, pilares e decisões fechadas.</li>
        <li><code>docs/CARTAS_E_DADOS.md</code> — catálogo 100% PT-BR, sincronizador offline e efeitos data-driven.</li>
        <li><code>docs/HISTORIA.md</code> — história oficial: <em>A Liga dos Duelos e as Relíquias Perdidas</em>.</li>
        <li><code>docs/ANDAMENTO.md</code> — retrato atual e próximas etapas.</li>
      </ul>
    </section>
  </main>
`;
