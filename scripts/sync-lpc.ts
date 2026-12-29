/**
 * Baixa as peças LPC usadas em `src/character/appearance.ts` para `public/assets/lpc/`,
 * o cenário de `src/world/sceneAssets.ts` para `public/assets/mapa/`
 * e gera a página de créditos exigida pelas licenças.
 *
 * Uso: npm run sync:lpc
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listAllPaths, pieceFileName } from '../src/character/appearance.ts';
import { SCENE_SHEETS } from '../src/world/sceneAssets.ts';

const REPO = 'https://raw.githubusercontent.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator/master';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'lpc');
const OUT_MAPA = path.resolve(OUT, '..', 'mapa');
/** Commit fixo: a arte e os créditos conferidos não mudam sozinhos */
const REPO_MAPA = 'https://raw.githubusercontent.com/ElizaWy/LPC/f07f7f5892e67c932c68f70bb04472f2c64e46bc';
/** Pastas cujos créditos valem para o cenário; as casas prontas usam peças de várias delas */
const PASTAS_MAPA = [
  'Terrain',
  'Structure/Structures',
  'Structure/Floor',
  'Structure/Walls',
  'Structure/Roofing',
  'Structure/Windows',
  'Structure/Stairs',
  'Structure/Doors',
  'Structure/Fences',
  'Structure/Signs',
  'Structure/Bridges',
  'Objects/Furniture',
  'Objects/Furniture/Smithing',
  'Objects/Furniture/Seating',
  'Objects/Furniture/Rugs',
  'Objects/Furniture/Beds',
  'Objects/Small Items',
  'Objects/Wall Items',
];
const LICENCA_LIVRE = /^(OGA-BY|CC0|CC-BY(?!-))/i;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length > 0) rows.push([...row, cell]);
  return rows;
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const [header, ...rows] = parseCsv((await download(`${REPO}/CREDITS.csv`)).toString('utf8'));
const col = (name: string): number => header.indexOf(name);
const credits = new Map(rows.map((r) => [r[col('filename')], r]));

const paths = listAllPaths();
const problems: string[] = [];
const items: string[] = [];
for (const p of paths) {
  const row = credits.get(`${p}/walk.png`);
  const licenses = (row?.[col('licenses')] ?? '').split(',').map((l) => l.trim()).filter(Boolean);
  if (!row || !licenses.some((l) => LICENCA_LIVRE.test(l))) {
    problems.push(`${p}: ${licenses.join(', ') || 'sem registro de crédito'}`);
    continue;
  }
  const links = row[col('urls')].split(',').map((u) => u.trim()).filter((u) => /^https?:\/\//.test(u));
  items.push(
    `<li><strong>${esc(p)}</strong><br>Autores: ${esc(row[col('authors')])}<br>Licenças: ${esc(licenses.join(', '))}<br>${links
      .map((u) => `<a href="${esc(u)}">${esc(u)}</a>`)
      .join('<br>')}</li>`,
  );
}
if (problems.length > 0) {
  throw new Error(`Peças sem licença OGA-BY, CC0 ou CC-BY:\n${problems.join('\n')}`);
}

const mapaUrl = (p: string): string => `${REPO_MAPA}/${p.split('/').map(encodeURIComponent).join('/')}`;
const mapaCredits = await Promise.all(
  PASTAS_MAPA.map(async (dir) => {
    const text = (await download(mapaUrl(`${dir}/Credits.txt`))).toString('utf8').trim();
    const licenses = [...text.matchAll(/LICENSE:\s*(.+)/g)].map((m) => m[1].trim());
    if (licenses.length === 0 || licenses.some((l) => !l.split(',').some((x) => LICENCA_LIVRE.test(x.trim())))) {
      throw new Error(`Cenário com licença não livre em ${dir}`);
    }
    return `<h3>${esc(dir)}</h3>\n<pre>${esc(text)}</pre>`;
  }),
);
const sceneSheets = Object.entries(SCENE_SHEETS);

await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(OUT_MAPA, { recursive: true });
await Promise.all(sceneSheets.map(async ([name, p]) => fs.writeFile(path.join(OUT_MAPA, `${name}.png`), await download(mapaUrl(p)))));
await Promise.all(
  paths.map(async (p) => fs.writeFile(path.join(OUT, pieceFileName(p)), await download(`${REPO}/spritesheets/${p}/walk.png`))),
);
await fs.writeFile(
  path.join(OUT, 'creditos.html'),
  `<!doctype html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Créditos da arte</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;background:#12162a;color:#e8ecf8}a{color:#8fc7ff;overflow-wrap:anywhere}li{margin-bottom:1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem}</style></head>
<body>
<p><a href="/">← Voltar ao menu</a></p>
<h1>Créditos da arte</h1>
<h2>Personagens</h2>
<p>Sprites do projeto <a href="https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator">Liberated Pixel Cup (LPC)</a>, recoloridos e retocados pelo jogo (rosto, calçados e largura do corpo). Licenças: <a href="https://static.opengameart.org/OGA-BY-3.0.txt">OGA-BY 3.0</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC-BY</a> e <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>; algumas peças também estão disponíveis em outras licenças, listadas abaixo.</p>
<p>Fonte Jersey 15, sob a <a href="/assets/fontes/OFL.txt">SIL Open Font License 1.1</a>.</p>
<ul>
${items.join('\n')}
</ul>
<h2>Cenário do mapa</h2>
<p>Arte do projeto <a href="https://github.com/ElizaWy/LPC">LPC Revised</a>, sob <a href="https://static.opengameart.org/OGA-BY-3.0.txt">OGA-BY 3.0</a>. Abaixo, os créditos originais das pastas usadas.</p>
${mapaCredits.join('\n')}
</body></html>
`,
);
console.log(`${paths.length} peças LPC, ${sceneSheets.length} folhas de cenário e créditos salvos em public/assets/.`);
