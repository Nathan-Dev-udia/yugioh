/**
 * Cortina entre as telas: escurece antes de sair e só clareia quando a tela nova está pronta.
 * Ela já nasce fechada no HTML (ver `cortina` em `vite.config.ts`), senão a página apareceria se montando.
 */

/** Tem que bater com a transição do CSS em `vite.config.ts` */
const CLOSE_MS = 380;
/** Se algo demorar demais, é melhor mostrar a tela incompleta do que ficar no escuro */
const MAX_WAIT_MS = 6000;

let leaving = false;

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));
const curtain = (): HTMLElement | null => document.getElementById('cortina');

/** Imagens que já estão na página (as de carregamento tardio ficam de fora). */
function pageImages(): Promise<unknown> {
  const pending = [...document.images].filter((img) => !img.complete && img.loading !== 'lazy');
  return Promise.all(
    pending.map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        }),
    ),
  );
}

export function preloadImage(src: string): Promise<void> {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => undefined);
}

/** Termina no instante em que a cortina começa a abrir. */
export async function openCurtain(ready?: Promise<unknown>): Promise<void> {
  const font = document.fonts.load('20px "Jersey 15"').catch(() => undefined);
  await Promise.race([Promise.allSettled([ready, font]).then(pageImages), wait(MAX_WAIT_MS)]);
  // Com a aba escondida não há quadros: não dá para depender deles
  await Promise.race([new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))), wait(200)]);
  const el = curtain();
  if (!el || leaving) return;
  el.style.animation = 'none';
  el.classList.add('aberta');
}

export function isLeaving(): boolean {
  return leaving;
}

/** Escurece e vai para outra página. */
export function leaveTo(href: string): void {
  if (leaving) return;
  leaving = true;
  curtain()?.classList.remove('aberta');
  window.setTimeout(() => {
    window.location.href = href;
  }, CLOSE_MS);
}

// Todo link comum do jogo passa pela cortina
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!link || link.target || link.hasAttribute('download') || link.origin !== window.location.origin) return;
  if (link.hash && link.pathname === window.location.pathname && link.search === window.location.search) return;
  e.preventDefault();
  leaveTo(link.href);
});

// No escuro ninguém anda nem aperta nada
for (const type of ['keydown', 'pointerdown'] as const) {
  window.addEventListener(
    type,
    (e) => {
      if (leaving) e.stopImmediatePropagation();
    },
    true,
  );
}

// Voltar pelo navegador pode trazer a página congelada, ainda no escuro
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  leaving = false;
  curtain()?.classList.add('aberta');
});
