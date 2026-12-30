import { createSign } from 'node:crypto';
import { getJson, money } from '../http.js';
import { normalizeUpc } from '../input.js';

export const enabled = () => Boolean(process.env.WALMART_CONSUMER_ID && process.env.WALMART_PRIVATE_KEY);

const BASE = 'https://developer.api.walmart.com/api-proxy/service/affil/product/v2';

export function signedHeaders(now = Date.now()) {
  const id = process.env.WALMART_CONSUMER_ID;
  const version = process.env.WALMART_KEY_VERSION || '1';
  const key = process.env.WALMART_PRIVATE_KEY.replace(/\\n/g, '\n');
  const signature = createSign('RSA-SHA256').update(`${id}\n${now}\n${version}\n`).sign(key, 'base64');
  return {
    'WM_CONSUMER.ID': id,
    'WM_CONSUMER.INTIMESTAMP': String(now),
    'WM_SEC.KEY_VERSION': version,
    'WM_SEC.AUTH_SIGNATURE': signature,
  };
}

async function call(path, params = {}) {
  const q = new URLSearchParams(params);
  if (process.env.WALMART_PUBLISHER_ID) q.set('publisherId', process.env.WALMART_PUBLISHER_ID);
  try {
    return await getJson(`${BASE}/${path}?${q}`, { headers: signedHeaders() });
  } catch (err) {
    if (err.status === 404) return {}; // unknown item
    throw err;
  }
}

const offer = (i) => ({
  title: i.name,
  brand: i.brandName ?? null,
  upc: normalizeUpc(i.upc),
  price: money(i.salePrice),
  shipping: null,
  url: i.productTrackingUrl || `https://www.walmart.com/ip/${i.itemId}`,
  image: i.largeImage ?? i.mediumImage ?? null,
  inStock: i.stock !== 'Not available',
  marketplace: Boolean(i.marketplace),
});

export const byUpc = async (upc) => ((await call('items', { upc })).items ?? []).map(offer);
export const byText = async (text) => ((await call('search', { query: text, numItems: 10 })).items ?? []).map(offer);
export async function byId(id) {
  const item = await call(`items/${id}`);
  return item.name ? offer(item) : null;
}
