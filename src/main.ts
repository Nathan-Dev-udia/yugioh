import './styles/base.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}

app.innerHTML = `
  <main class="page">
    <header class="hub-header">
      <div>
        <h1>Projeto Yugi <span class="badge badge-warn">Fase 0 — Base</span></h1>
        <p class="subtitle">
          Yu-Gi-Oh! + progressão RPG estilo Pokémon • Arquitetura multipágina inspirada no <code>projeto-mago</code>
        </p>
      </div>
      <a class="btn btn-primary" href="/duelo.html">Abrir bancada /duelo.html →</a>
    </header>

    <section class="grid-2">
      <article class="panel">
        <h2>Bancadas isoladas</h2>
        <p class="subtitle" style="margin-bottom: 0.75rem;">
          Cada sistema é construído e validado em uma página própria antes de integrar tudo no jogo.
        </p>
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <a class="btn btn-primary" href="/duelo.html">/duelo.html — Bancada feia de duelo (Fase 1)</a>
          <button class="btn" disabled>/deck.html — Deckbuilder &amp; pacotes (Fase 2)</button>
          <button class="btn" disabled>/mapa.html — Mapa RPG estilo Pokémon (Fase 3)</button>
        </div>
      </article>

      <article class="panel">
        <h2>Roteiro resumido</h2>
        <ol class="phase-list">
          <li><strong>Fase 0 (atual):</strong> base Vite + TS estrito, documentação, contrato <code>CardDef</code> e esqueleto da bancada.</li>
          <li><strong>Fase 1 (teste de fogo):</strong> duelo feio de ponta a ponta sem travar em prompts + bot de teste.</li>
          <li><strong>Fase 2:</strong> script offline de cartas (PT-BR/EN + imagens locais), deckbuilder e pacotes.</li>
          <li><strong>Fase 3:</strong> mapa estilo Pokémon, NPCs, progressão e save.</li>
        </ol>
      </article>
    </section>

    <section class="panel" style="margin-top: 1rem;">
      <h2>Documentação do repositório</h2>
      <ul class="phase-list">
        <li><code>AGENTS.md</code> — regras do workspace para agentes de IA.</li>
        <li><code>docs/VISAO_E_DIRECAO.md</code> — proposta, comparação Caminho A (<code>ocgcore</code> + <code>WindBot</code>) vs Caminho B (TS próprio) e decisão 3D vs 2D.</li>
        <li><code>docs/CARTAS_E_DADOS.md</code> — YGOPRODeck API v7, fallback PT-BR/EN, cache offline, <code>cards.cdb</code> / <code>CardScripts</code> e separação texto vs lógica.</li>
        <li><code>docs/ANDAMENTO.md</code> — retrato atual e decisões abertas do Nathan.</li>
      </ul>
    </section>
  </main>
`;
