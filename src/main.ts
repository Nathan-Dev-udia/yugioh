import './styles/base.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}

app.innerHTML = `
  <main class="page">
    <header class="hub-header">
      <div>
        <h1>Projeto Yugi <span class="badge badge-ok">Fase 1 — Duelo Jogável</span></h1>
        <p class="subtitle">
          100% PT-BR • Motor próprio em TypeScript (Caminho B) • Mapa 3D estilo brinquedo previsto na Fase 3
        </p>
      </div>
      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
        <a class="btn btn-primary" href="/duelo.html">Abrir /duelo.html →</a>
        <a class="btn" href="/duelo.html?bot=auto">Rodar teste automático</a>
      </div>
    </header>

    <section class="grid-2">
      <article class="panel">
        <h2>Bancadas isoladas</h2>
        <p class="subtitle" style="margin-bottom: 0.75rem;">
          Cada sistema é construído e validado em uma página própria antes de integrar tudo no jogo.
        </p>
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <a class="btn btn-primary" href="/duelo.html">/duelo.html — Duelo jogável vs IA (Fase 1)</a>
          <a class="btn" href="/duelo.html?bot=auto">/duelo.html?bot=auto — Bot de teste na UI</a>
          <button class="btn" disabled>/deck.html — Deckbuilder &amp; pacotes (Fase 2)</button>
          <button class="btn" disabled>/mapa.html — Mapa RPG 3D estilo Pokémon (Fase 3)</button>
        </div>
      </article>

      <article class="panel">
        <h2>Roteiro resumido</h2>
        <ol class="phase-list">
          <li><strong>Fase 0 (concluída):</strong> base Vite + TS estrito, docs e decisões fechadas (Caminho B, 100% PT-BR, 3D na Fase 3).</li>
          <li><strong>Fase 1 (atual):</strong> 34 cartas PT-BR em cache local, motor TS puro, IA genérica e bancada <code>/duelo.html</code> jogável.</li>
          <li><strong>Fase 2:</strong> expandir pool para ~150–250 cartas PT-BR, deckbuilder e abertura de pacotes.</li>
          <li><strong>Fase 3:</strong> instalar <code>three</code>, mapa 3D estilo brinquedo, NPCs, progressão e save.</li>
        </ol>
      </article>
    </section>

    <section class="panel" style="margin-top: 1rem;">
      <h2>Documentação do repositório</h2>
      <ul class="phase-list">
        <li><code>AGENTS.md</code> — regras do workspace para agentes de IA.</li>
        <li><code>docs/VISAO_E_DIRECAO.md</code> — proposta, pilares e decisões fechadas (27/12/2026).</li>
        <li><code>docs/CARTAS_E_DADOS.md</code> — sincronizador offline 100% PT-BR, imagens locais e efeitos data-driven.</li>
        <li><code>docs/ANDAMENTO.md</code> — retrato atual e próximas etapas.</li>
      </ul>
    </section>
  </main>
`;
