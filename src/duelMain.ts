import './styles/base.css';
import type { CardDef } from './cards/types.ts';

/**
 * Cartas de exemplo apenas em memória para validar o contrato `CardDef`
 * e o layout da bancada antes de rodar o sincronizador offline de cartas.
 */
const SAMPLE_CARDS: CardDef[] = [
  {
    id: 46986414,
    name: 'Mago Negro',
    originalName: 'Dark Magician',
    desc: 'O mago definitivo em termos de ataque e defesa.',
    lang: 'pt',
    type: 'Normal Monster',
    frameType: 'normal',
    race: 'Spellcaster',
    attribute: 'DARK',
    atk: 2500,
    def: 2100,
    level: 7,
    archetype: 'Dark Magician',
    images: {},
    effectId: 'vanilla',
  },
  {
    id: 44095762,
    name: 'Força do Espelho',
    originalName: 'Mirror Force',
    desc: 'Quando um monstro do oponente declarar um ataque: destrua todos os monstros em Posição de Ataque do seu oponente.',
    lang: 'pt',
    type: 'Trap Card',
    frameType: 'trap',
    race: 'Normal',
    images: {},
    effectId: 'mirror_force_example',
  },
];

interface DuelZoneState {
  label: string;
  card?: CardDef;
}

const OPP_MONSTERS: DuelZoneState[] = [
  { label: 'Deck Extra' },
  { label: 'M1' },
  { label: 'M2' },
  { label: 'M3' },
  { label: 'M4' },
  { label: 'M5' },
  { label: 'Cemitério' },
];

const OPP_SPELLS: DuelZoneState[] = [
  { label: 'Banidas' },
  { label: 'S1' },
  { label: 'S2' },
  { label: 'S3' },
  { label: 'S4' },
  { label: 'S5' },
  { label: 'Deck' },
];

const PLAYER_MONSTERS: DuelZoneState[] = [
  { label: 'Campo' },
  { label: 'M1', card: SAMPLE_CARDS[0] },
  { label: 'M2' },
  { label: 'M3' },
  { label: 'M4' },
  { label: 'M5' },
  { label: 'Cemitério' },
];

const PLAYER_SPELLS: DuelZoneState[] = [
  { label: 'Deck Extra' },
  { label: 'S1', card: SAMPLE_CARDS[1] },
  { label: 'S2' },
  { label: 'S3' },
  { label: 'S4' },
  { label: 'S5' },
  { label: 'Deck' },
];

let selectedCard: CardDef = SAMPLE_CARDS[0];
const eventLog: string[] = [
  '[00:00] Bancada /duelo.html carregada (modo esqueleto, sem motor conectado).',
  '[00:00] 2 cartas mock carregadas para validar o contrato CardDef.',
  '[00:00] Aguardando decisão: Caminho A (ocgcore + WindBot) ou Caminho B (TS próprio).',
];

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('Elemento #app não encontrado em duelo.html');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function appendLog(line: string): void {
  const now = new Date();
  const stamp = now.toTimeString().slice(0, 8);
  eventLog.push(`[${stamp}] ${line}`);
  render();
}

function renderZones(zones: DuelZoneState[], sidePrefix: string): string {
  return zones
    .map((zone, idx) => {
      if (zone.card) {
        return `
          <button
            type="button"
            class="zone zone-btn zone-occupied"
            data-inspect-id="${zone.card.id}"
            aria-label="${sidePrefix} ${escapeHtml(zone.label)}: ${escapeHtml(zone.card.name)}"
          >
            <span class="zone-title">${escapeHtml(zone.label)}</span>
            <span class="zone-card">${escapeHtml(zone.card.name)}</span>
          </button>
        `;
      }
      return `
        <div class="zone" data-zone="${sidePrefix}-${idx}">
          <span class="zone-title">${escapeHtml(zone.label)}</span>
          <span>—</span>
        </div>
      `;
    })
    .join('');
}

function renderInspector(card: CardDef): string {
  const statsParts: string[] = [
    `ID: ${card.id}`,
    `Lang: ${card.lang.toUpperCase()}`,
    `Frame: ${card.frameType}`,
    `Race: ${card.race}`,
  ];
  if (card.attribute) statsParts.push(`Attr: ${card.attribute}`);
  if (card.level !== undefined) statsParts.push(`LV: ${card.level}`);
  if (card.atk !== undefined && card.def !== undefined) {
    statsParts.push(`ATK ${card.atk} / DEF ${card.def}`);
  }
  if (card.linkVal !== undefined) statsParts.push(`LINK-${card.linkVal}`);
  if (card.effectId) statsParts.push(`effectId: ${card.effectId}`);

  return `
    <h2>Inspetor de carta (<code>CardDef</code>)</h2>
    <div style="font-size: 1.05rem; font-weight: 700;">${escapeHtml(card.name)}</div>
    <div style="font-size: 0.8rem; color: var(--muted);">
      ${escapeHtml(card.originalName)} • ${escapeHtml(card.type)}
    </div>
    <div class="inspector-meta">
      ${statsParts.map((part) => `<span class="badge">${escapeHtml(part)}</span>`).join('')}
    </div>
    <p class="inspector-desc">${escapeHtml(card.desc)}</p>
  `;
}

function render(): void {
  const root = app!;
  root.innerHTML = `
    <div class="duel-shell">
      <header class="duel-header">
        <div>
          <h1>Bancada de Duelo <span class="badge badge-warn">Esqueleto sem motor</span></h1>
          <p class="subtitle">
            Fase 1: duelo feio (botões, zonas, prompts e log) antes de qualquer animação ou mapa RPG.
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <a class="btn" href="/">← Voltar ao Hub</a>
          <button type="button" class="btn" id="btn-clear-log">Limpar log</button>
        </div>
      </header>

      <section class="duel-status">
        <div class="player-bar">
          <div>
            <strong>Oponente (Bot)</strong>
            <div class="subtitle">Mão: 5 • Deck: 35 • GY: 0</div>
          </div>
          <span class="lp">8000 LP</span>
        </div>

        <div class="turn-pill">
          TURNO 1 • FASE: PRINCIPAL 1
        </div>

        <div class="player-bar">
          <div>
            <strong>Jogador</strong>
            <div class="subtitle">Mão: ${SAMPLE_CARDS.length} (mock) • Deck: 38 • GY: 0</div>
          </div>
          <span class="lp">8000 LP</span>
        </div>
      </section>

      <div class="duel-layout">
        <main class="board">
          <section class="panel field-side">
            <div class="field-side-label">Campo do Oponente</div>
            <div class="zone-row">${renderZones(OPP_SPELLS, 'opp-s')}</div>
            <div class="zone-row">${renderZones(OPP_MONSTERS, 'opp-m')}</div>
          </section>

          <section class="panel field-side">
            <div class="field-side-label">Seu Campo</div>
            <div class="zone-row">${renderZones(PLAYER_MONSTERS, 'ply-m')}</div>
            <div class="zone-row">${renderZones(PLAYER_SPELLS, 'ply-s')}</div>
          </section>

          <section class="panel">
            <h2>Mão (cartas mock — clique para inspecionar)</h2>
            <div class="hand-row">
              ${SAMPLE_CARDS.map((card) => {
                const isSelected = card.id === selectedCard.id;
                const extra =
                  card.atk !== undefined && card.def !== undefined
                    ? `ATK ${card.atk} / DEF ${card.def}`
                    : card.type;
                return `
                  <button
                    type="button"
                    class="hand-card ${isSelected ? 'selected' : ''}"
                    data-inspect-id="${card.id}"
                  >
                    ${escapeHtml(card.name)}
                    <small>${escapeHtml(extra)}</small>
                  </button>
                `;
              }).join('')}
            </div>
          </section>

          <section class="panel">
            <h2>Prompts do Motor</h2>
            <p class="subtitle">
              Aqui aparecerão todas as decisões pedidas pelo motor (<code>SELECT_CHAIN</code>,
              <code>SELECT_CARD</code>, <code>SELECT_PLACE</code>, <code>SELECT_POSITION</code>, etc.).
            </p>
            <div class="prompt-actions">
              <button type="button" class="btn btn-primary" data-mock-prompt="SELECT_IDLECMD: Invocar">
                Simular prompt: Invocar
              </button>
              <button type="button" class="btn" data-mock-prompt="SELECT_CHAIN: Ativar Força do Espelho?">
                Simular prompt: Chain
              </button>
              <button type="button" class="btn" data-mock-prompt="SELECT_PLACE: Escolher zona">
                Simular prompt: Zona
              </button>
              <button type="button" class="btn" data-mock-prompt="Passar fase">
                Simular: Passar fase
              </button>
            </div>
          </section>
        </main>

        <aside class="sidebar">
          <section class="panel">
            ${renderInspector(selectedCard)}
          </section>

          <section class="panel">
            <h2>Log de Eventos / Protocolo</h2>
            <pre class="log-box" id="event-log">${escapeHtml(eventLog.join('\n'))}</pre>
          </section>
        </aside>
      </div>
    </div>
  `;

  root.querySelectorAll<HTMLElement>('[data-inspect-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = Number(el.dataset.inspectId);
      const found = SAMPLE_CARDS.find((card) => card.id === id);
      if (found) {
        selectedCard = found;
        appendLog(`Inspetor focado em: ${found.name} (${found.id}).`);
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-mock-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const label = btn.dataset.mockPrompt ?? 'ação';
      appendLog(`Prompt simulado clicado → ${label} (motor ainda não conectado).`);
    });
  });

  root.querySelector<HTMLButtonElement>('#btn-clear-log')?.addEventListener('click', () => {
    eventLog.length = 0;
    appendLog('Log limpo.');
  });

  const logEl = root.querySelector<HTMLPreElement>('#event-log');
  if (logEl) {
    logEl.scrollTop = logEl.scrollHeight;
  }
}

render();
