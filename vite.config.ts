import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // Várias páginas: Hub (/), Tabuleiro 2.5D (/duelo.html) e Deckbuilder/Pacotes (/deck.html)
    rollupOptions: {
      input: {
        main: 'index.html',
        duelo: 'duelo.html',
        deck: 'deck.html',
      },
    },
  },
});
