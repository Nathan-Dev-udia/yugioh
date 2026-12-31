import { defineConfig, type Plugin } from 'vite';
import { onlineRoom } from './scripts/online-server.ts';

/**
 * Cortina que já nasce fechada em todas as páginas, antes de qualquer script ou CSS (ver `src/game/curtain.ts`).
 * A animação de socorro abre sozinha se o script da página falhar.
 */
const cortina: Plugin = {
  name: 'cortina',
  transformIndexHtml: (html) => ({
    html: html.replace(/<body([^>]*)>/, '<body$1>\n    <div id="cortina" aria-hidden="true"></div>'),
    tags: [
      {
        tag: 'style',
        injectTo: 'head-prepend',
        children: `
html { background: #0b0b1c; }
#cortina { position: fixed; inset: 0; z-index: 9999; background: #0b0b1c; transition: opacity 0.38s ease; animation: cortina-socorro 0.4s 9s forwards; }
#cortina.aberta { opacity: 0; pointer-events: none; }
@keyframes cortina-socorro { to { opacity: 0; visibility: hidden; } }`,
      },
    ],
  }),
};

export default defineConfig({
  plugins: [cortina, onlineRoom()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // Várias páginas: Hub (/), Tabuleiro 2.5D (/duelo.html), Deckbuilder/Pacotes (/deck.html) e Mapa 3D (/mapa.html)
    rollupOptions: {
      input: {
        main: 'index.html',
        duelo: 'duelo.html',
        deck: 'deck.html',
        mapa: 'mapa.html',
        inicio: 'inicio.html',
      },
    },
  },
});
