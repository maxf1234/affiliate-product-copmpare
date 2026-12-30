// Grows data/catalog.json with Best Buy's best sellers, which come with real
// UPCs. Usage: npm run seed -- 1000
import { readFile, writeFile } from 'node:fs/promises';
import { enabled, products } from '../lib/retailers/bestbuy.js';
import { normalizeUpc } from '../lib/input.js';

if (!enabled()) {
  console.error('Set BESTBUY_API_KEY first (free, developer.bestbuy.com).');
  process.exit(1);
}
const target = Number(process.argv[2] ?? 1000);
const file = new URL('../data/catalog.json', import.meta.url);
const catalog = JSON.parse(await readFile(file, 'utf8'));
const seen = new Set(catalog.map((p) => p.upc).filter(Boolean));

for (let page = 1; catalog.length < target; page++) {
  const batch = await products('bestSellingRank>0&onlineAvailability=true&condition=new', {
    show: 'name,upc,categoryPath.name', sort: 'bestSellingRank.asc', pageSize: 100, page,
  });
  if (!batch.length) break;
  for (const p of batch) {
    const upc = normalizeUpc(p.upc);
    if (!upc || seen.has(upc) || catalog.length >= target) continue;
    seen.add(upc);
    catalog.push({ name: p.name, upc, category: p.categoryPath?.[1]?.name ?? 'Other' });
  }
  await new Promise((done) => setTimeout(done, 300));
}
await writeFile(file, `[\n${catalog.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`);
console.log(`catalog.json now has ${catalog.length} products`);
