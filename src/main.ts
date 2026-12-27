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
        <h1>Projeto Yugi <span class="badge badge-ok">Fase 2 — Deckbuilder, Pacotes &amp; Arena 2.5D</span></h1>
        <p class="subtitle">
          100% PT-BR • 136 cartas em cache local • Motor próprio em TypeScript (Caminho B)
        </p>
      </div>
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
        <span class="badge badge-warn">${save.dp} DP</span>
        <span class="badge">Coleção: ${uniqueOwned} / 136</span>
        <span class="badge">${save.wins}V / ${save.losses}D</span>
      </div>
    </header>

    <section class="grid-2">
      <article class="panel">
        <h2>Bancadas isoladas</h2>
        <p class="subtitle" style="margin-bottom: 0.75rem;">
          Cada sistema é construído e validado em uma página própria antes de integrar tudo no mapa 3D.
        </p>
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <a class="btn btn-primary" href="/duelo.html">/duelo.html — Tabuleiro 2.5D vs IA</a>
          <a class="btn btn-ok" href="/deck.html">/deck.html — Deckbuilder &amp; Loja de Pacotes</a>
          <a class="btn" href="/duelo.html?bot=auto">/duelo.html?bot=auto — Bot de teste na UI</a>
          <button class="btn" disabled>/mapa.html — Mapa RPG 3D estilo Pokémon (Fase 3)</button>
        </div>
      </article>

      <article class="panel">
        <h2>Roteiro resumido</h2>
        <ol class="phase-list">
          <li><strong>Fase 0 (concluída):</strong> base Vite + TS estrito, docs e decisões fechadas.</li>
          <li><strong>Fase 1 (concluída):</strong> 136 cartas PT-BR, motor TS puro, IA genérica e 4 decks temáticos.</li>
          <li><strong>Fase 2 (atual):</strong> Save/DP/Coleção, 4 pacotes de reforço, <code>/deck.html</code> e arena 2.5D inspirada em <code>arq/</code>.</li>
          <li><strong>Fase 3:</strong> escolher história em <code>docs/HISTORIA.md</code>, instalar <code>three</code> e criar mapa 3D estilo brinquedo.</li>
        </ol>
      </article>
    </section>

    <section class="panel" style="margin-top: 1rem;">
      <h2>Documentação do repositório</h2>
      <ul class="phase-list">
        <li><code>AGENTS.md</code> — regras do workspace para agentes de IA.</li>
        <li><code>docs/VISAO_E_DIRECAO.md</code> — proposta, pilares e decisões fechadas.</li>
        <li><code>docs/CARTAS_E_DADOS.md</code> — catálogo 100% PT-BR, sincronizador offline e efeitos data-driven.</li>
        <li><code>docs/HISTORIA.md</code> — as 3 ideias de história estilo Pokémon enviadas pelo Nathan.</li>
        <li><code>docs/ANDAMENTO.md</code> — retrato atual e próximas etapas.</li>
      </ul>
    </section>
  </main>
`;
