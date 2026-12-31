// The price bot. Checks every catalog product and writes data/prices.json,
// which the workflow publishes. Amazon is never in here: its rules forbid
// price tracking and storing prices beyond 24 hours.
import { readFile, writeFile } from 'node:fs/promises';
import { compare } from '../lib/compare.js';
import { activeRetailers, NAMES } from '../lib/retailers/index.js';

const active = Object.keys(activeRetailers());
if (!active.length) {
  // Not a failure: the schedule runs before any keys have been added.
  console.log('No retailer keys set, so there are no prices to check. See .env.example.');
  process.exit(0);
}

const file = (name) => new URL(`../data/${name}`, import.meta.url);
const catalog = JSON.parse(await readFile(file('catalog.json'), 'utf8'));
const prices = {};
let errors = 0;

for (const item of catalog) {
  const r = await compare(item.upc ?? item.name);
  if (r.error || r.offers.some((o) => o.reason === 'error')) errors++;
  const low = r.offers?.find((o) => o.store === r.lowest);
  if (low) {
    prices[item.upc ?? item.name] = {
      low: low.total, store: NAMES[low.store], savings: r.savings, checkedAt: r.checkedAt,
    };
  }
  await new Promise((done) => setTimeout(done, 400)); // stay under 5 requests/second
}

const found = Object.keys(prices).length;
console.log(`${found}/${catalog.length} priced via ${active.join(', ')}; ${errors} with errors`);
if (!found) {
  console.error('Nothing was priced; keeping what is already published.');
  process.exit(1);
}
await writeFile(file('prices.json'), JSON.stringify({ updatedAt: new Date().toISOString(), prices }));
