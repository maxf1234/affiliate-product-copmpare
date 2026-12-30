import { getJson, money } from '../http.js';
import { normalizeUpc } from '../input.js';
import { tokens } from '../match.js';

export const enabled = () => Boolean(process.env.BESTBUY_API_KEY);

const SHOW = 'sku,name,upc,manufacturer,modelNumber,salePrice,url,affiliateUrl,image,onlineAvailability,condition';

// Also used by scripts/seed.js, which asks for the best sellers.
export async function products(filter, extra = {}) {
  const u = new URL(`https://api.bestbuy.com/v1/products(${filter})`);
  const params = { apiKey: process.env.BESTBUY_API_KEY, format: 'json', show: SHOW, pageSize: 10, ...extra };
  if (process.env.BESTBUY_IPID) params.IPID = process.env.BESTBUY_IPID;
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return (await getJson(u.href)).products ?? [];
}

const offer = (p) => ({
  title: p.name,
  brand: p.manufacturer ?? null,
  upc: normalizeUpc(p.upc),
  price: money(p.salePrice),
  shipping: null,
  url: p.affiliateUrl || p.url,
  image: p.image ?? null,
  inStock: p.onlineAvailability !== false,
});

const isNew = (p) => !p.condition || p.condition.toLowerCase() === 'new';

export const byUpc = async (upc) => (await products(`upc=${upc}`)).filter(isNew).map(offer);

export async function byText(text) {
  // Tokens are [a-z0-9.] only, so nothing typed can alter the filter syntax.
  const words = tokens(text).slice(0, 8);
  if (!words.length) return [];
  return (await products(words.map((w) => `search=${w}`).join('&'))).filter(isNew).map(offer);
}

export const byId = async (id) => (await products(`sku=${id}`)).map(offer)[0] ?? null;
