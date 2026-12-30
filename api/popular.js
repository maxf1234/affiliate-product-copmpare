import catalog from '../data/catalog.json' with { type: 'json' };

const MAX_AGE = 24 * 3600 * 1000;

async function botPrices() {
  if (!process.env.PRICES_URL) return {};
  try {
    const res = await fetch(process.env.PRICES_URL, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).prices ?? {};
  } catch (err) {
    console.warn(`[popular] ${err.message}`);
    return {};
  }
}

export async function GET() {
  const prices = await botPrices();
  const items = catalog.map((p) => {
    const row = prices[p.upc ?? p.name];
    // If the bot stops, show no price rather than an old one.
    const fresh = row && Date.now() - Date.parse(row.checkedAt) < MAX_AGE;
    return {
      name: p.name,
      upc: p.upc ?? null,
      category: p.category,
      ...(fresh && { low: row.low, store: row.store, savings: row.savings, checkedAt: row.checkedAt }),
    };
  });
  return Response.json({ items }, { headers: { 'cache-control': 'public, s-maxage=900' } });
}
