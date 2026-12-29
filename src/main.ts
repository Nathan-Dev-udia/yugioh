import './styles/base.css';
import './styles/menu.css';
import { openCurtain } from './game/curtain.ts';
import { countUniqueOwned, loadProgress } from './game/progress.ts';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em index.html');
}
document.body.classList.add('menu-body');

const save = loadProgress();
const uniqueOwned = countUniqueOwned(save);

app.innerHTML = `
  <main class="menu-shell">
    <header class="menu-header">
      <h1 class="menu-title">A Liga dos Duelos</h1>
      <p class="menu-subtitle">e as Relíquias Perdidas • 100% PT-BR</p>
      <div class="menu-stats">
        <span class="badge badge-warn">Insígnias: ${save.badges.length} / 8</span>
        <span class="badge badge-ok">${save.dp} DP</span>
        <span class="badge">Coleção: ${uniqueOwned} / 136</span>
        <span class="badge">${save.wins}V / ${save.losses}D</span>
      </div>
    </header>

    <section class="menu-grid" aria-label="Menu Principal">
      <a class="menu-card play" href="/duelo.html">
        <span class="menu-card-icon" aria-hidden="true">⚔️</span>
        <span class="menu-card-title">Jogar</span>
        <p class="menu-card-desc">Duelo rápido no tabuleiro 2.5D contra a IA com o seu deck ou decks temáticos.</p>
        <span class="menu-card-cta">Iniciar duelo →</span>
      </a>

      <a class="menu-card map" href="${save.player ? '/mapa.html' : '/inicio.html'}">
        <span class="menu-card-icon" aria-hidden="true">🗺️</span>
        <span class="menu-card-title">Ver Mapa</span>
        <p class="menu-card-desc">Explore as 10 cidades em 2D Pixel Art, fale com NPCs e conquiste as 8 Insígnias.</p>
        <span class="menu-card-cta">Explorar região →</span>
      </a>

      <a class="menu-card shop" href="/deck.html?tab=shop">
        <span class="menu-card-icon" aria-hidden="true">🛒</span>
        <span class="menu-card-title">Loja</span>
        <p class="menu-card-desc">Abra pacotes temáticos com seus DP e monte seu deck personalizado.</p>
        <span class="menu-card-cta">Abrir loja de pacotes →</span>
      </a>

      <a class="menu-card tutorial" href="/duelo.html?tutorial=select">
        <span class="menu-card-icon" aria-hidden="true">🎓</span>
        <span class="menu-card-title">Como Jogar</span>
        <p class="menu-card-desc">3 tutoriais práticos: Tabuleiro e Cemitério, Cartas/Estrelas (★) e Combate/Defesa.</p>
        <span class="menu-card-cta">Escolher tutorial →</span>
      </a>
    </section>

    <footer class="menu-footer">
      <a class="btn btn-sm" href="/deck.html">Montar Deck</a>
      <a class="btn btn-sm" href="${save.player ? '/inicio.html?editar=1' : '/inicio.html'}">${save.player ? 'Mudar visual' : 'Criar personagem'}</a>
      <a class="btn btn-sm" href="/assets/lpc/creditos.html">Créditos</a>
      <a class="btn btn-sm" href="/duelo.html?bot=auto">Teste Automático (Bot)</a>
    </footer>
  </main>
`;

void openCurtain();
