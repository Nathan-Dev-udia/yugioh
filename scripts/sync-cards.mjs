/**
 * Sincronizador offline de cartas 100% PT-BR.
 *
 * Lê `data/pool-fase1.json`, busca metadados oficiais em PT-BR na YGOPRODeck API v7
 * em lotes de 45 IDs, valida que TODAS as cartas têm tradução PT-BR (ou override em
 * `data/ptbr-overrides.json`), grava `public/data/cards-fase1.json` e baixa as miniaturas
 * em `public/cards/<id>.jpg`.
 *
 * Uso:
 *   node scripts/sync-cards.mjs
 *   node scripts/sync-cards.mjs --no-images
 *   node scripts/sync-cards.mjs --offline   (sem internet: só reaplica efeitos e textos corrigidos ao catálogo atual)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const POOL_PATH = path.join(ROOT, 'data', 'pool-fase1.json');
const OVERRIDES_PATH = path.join(ROOT, 'data', 'ptbr-overrides.json');
const OUTPUT_CATALOG_PATH = path.join(ROOT, 'public', 'data', 'cards-fase1.json');
const OUTPUT_IMAGES_DIR = path.join(ROOT, 'public', 'cards');

const API_BASE = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const CHUNK_SIZE = 45;
const skipImages = process.argv.includes('--no-images');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fileExists(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > 0;
  } catch {
    return false;
  }
}

async function readOptionalJson(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Falha HTTP ${res.status} em ${url}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchCardsInChunks(ids, language) {
  const all = [];
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const slice = ids.slice(i, i + CHUNK_SIZE);
    const langParam = language ? `language=${language}&` : '';
    const url = `${API_BASE}?${langParam}id=${slice.join(',')}`;
    const res = await fetchJson(url);
    if (Array.isArray(res.data)) {
      all.push(...res.data);
    }
    if (i + CHUNK_SIZE < ids.length) {
      await sleep(150);
    }
  }
  return all;
}

async function downloadImage(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha HTTP ${res.status} ao baixar imagem ${url}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 512) {
    throw new Error(`Imagem baixada parece inválida (${buffer.length} bytes): ${url}`);
  }
  await fs.writeFile(destPath, buffer);
}

/** Reaplica `effectId`, `effectParams` e os textos corrigidos ao catálogo que já existe. */
async function applyOffline(pool, overrides) {
  const catalog = JSON.parse(await fs.readFile(OUTPUT_CATALOG_PATH, 'utf8'));
  const missing = pool.filter((entry) => !catalog.cards[entry.id]);
  if (missing.length > 0) throw new Error(`Cartas novas precisam da internet: ${missing.map((e) => e.id).join(', ')}`);
  for (const { id, effectId, effectParams } of pool) {
    const card = catalog.cards[id];
    Object.assign(card, overrides[String(id)], { effectId });
    if (effectParams) card.effectParams = effectParams;
    else delete card.effectParams;
  }
  await fs.writeFile(OUTPUT_CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
  console.log('Catálogo atualizado sem internet.');
}

async function main() {
  const poolRaw = await fs.readFile(POOL_PATH, 'utf8');
  const pool = JSON.parse(poolRaw);
  const overrides = await readOptionalJson(OVERRIDES_PATH);

  if (!Array.isArray(pool) || pool.length === 0) {
    throw new Error('data/pool-fase1.json está vazio ou inválido.');
  }

  // Checa IDs duplicados no pool
  const seen = new Set();
  for (const entry of pool) {
    if (seen.has(entry.id)) {
      throw new Error(`ID duplicado em data/pool-fase1.json: ${entry.id}`);
    }
    seen.add(entry.id);
  }

  if (process.argv.includes('--offline')) {
    await applyOffline(pool, overrides);
    return;
  }

  const ids = pool.map((entry) => entry.id);

  console.log(`Consultando ${ids.length} cartas na YGOPRODeck API (PT-BR e EN) em lotes de ${CHUNK_SIZE}...`);
  const ptData = await fetchCardsInChunks(ids, 'pt');
  await sleep(150);
  const enData = await fetchCardsInChunks(ids, null);

  const ptMap = new Map(ptData.map((c) => [c.id, c]));
  const enMap = new Map(enData.map((c) => [c.id, c]));

  const missingPt = [];
  const missingAny = [];
  const cards = {};
  const imageJobs = [];

  for (const entry of pool) {
    const pt = ptMap.get(entry.id);
    const en = enMap.get(entry.id);
    const override = overrides[String(entry.id)];

    if (!pt && !en) {
      missingAny.push(entry.id);
      continue;
    }

    const base = pt ?? en;
    const name = override?.name ?? pt?.name;
    const desc = override?.desc ?? pt?.desc;

    if (!name || !desc) {
      missingPt.push({ id: entry.id, enName: en?.name ?? 'DESCONHECIDO' });
      continue;
    }

    const imageInfo = en?.card_images?.[0] ?? pt?.card_images?.[0];
    const smallUrl = imageInfo?.image_url_small;

    const cardDef = {
      id: entry.id,
      name,
      originalName: en?.name ?? name,
      desc,
      lang: 'pt',
      type: base.type,
      frameType: base.frameType,
      race: base.race,
      images: {
        small: `/cards/${entry.id}.jpg`,
      },
      effectId: entry.effectId,
    };

    if (base.attribute) cardDef.attribute = base.attribute;
    if (typeof base.atk === 'number') cardDef.atk = base.atk;
    if (typeof base.def === 'number') cardDef.def = base.def;
    if (typeof base.level === 'number') cardDef.level = base.level;
    if (typeof base.scale === 'number') cardDef.scale = base.scale;
    if (typeof base.linkval === 'number') cardDef.linkVal = base.linkval;
    if (Array.isArray(base.linkmarkers)) cardDef.linkMarkers = base.linkmarkers;
    if (base.archetype) cardDef.archetype = base.archetype;
    if (entry.effectParams && Object.keys(entry.effectParams).length > 0) {
      cardDef.effectParams = entry.effectParams;
    }

    cards[entry.id] = cardDef;

    if (smallUrl) {
      imageJobs.push({ id: entry.id, url: smallUrl });
    }
  }

  if (missingAny.length > 0 || missingPt.length > 0) {
    console.error('Erro: política 100% PT-BR violada.');
    if (missingAny.length > 0) {
      console.error('IDs não encontrados na API:', missingAny.join(', '));
    }
    if (missingPt.length > 0) {
      console.error(
        'Cartas sem tradução PT-BR oficial (nem override em data/ptbr-overrides.json):',
        missingPt.map((m) => `${m.id} (${m.enName})`).join(', ')
      );
    }
    process.exit(1);
  }

  const catalog = {
    version: 'fase1-v2',
    generatedAt: new Date().toISOString(),
    source: 'ygoprodeck',
    cards,
  };

  await fs.mkdir(path.dirname(OUTPUT_CATALOG_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(`Catálogo 100% PT-BR salvo em public/data/cards-fase1.json (${Object.keys(cards).length} cartas).`);

  if (skipImages) {
    console.log('Download de imagens ignorado (--no-images).');
    return;
  }

  await fs.mkdir(OUTPUT_IMAGES_DIR, { recursive: true });
  let downloaded = 0;
  let skipped = 0;

  for (const job of imageJobs) {
    const dest = path.join(OUTPUT_IMAGES_DIR, `${job.id}.jpg`);
    if (await fileExists(dest)) {
      skipped += 1;
      continue;
    }
    await downloadImage(job.url, dest);
    downloaded += 1;
    await sleep(90);
  }

  console.log(`Imagens em public/cards/: ${downloaded} baixadas, ${skipped} já em cache.`);
}

main().catch((err) => {
  console.error('Erro no sync-cards:', err);
  process.exit(1);
});
