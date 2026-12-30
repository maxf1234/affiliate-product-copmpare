import { getJson, money } from '../http.js';
import { normalizeUpc } from '../input.js';

export const enabled = () => Boolean(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);

const API = 'https://api.ebay.com';
let token = null;

async function accessToken() {
  if (token && token.expires > Date.now()) return token.value;
  const basic = Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString('base64');
  const data = await getJson(`${API}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
  });
  token = { value: data.access_token, expires: Date.now() + (data.expires_in - 120) * 1000 };
  return token.value;
}

async function call(path, params) {
  const headers = {
    authorization: `Bearer ${await accessToken()}`,
    'x-ebay-c-marketplace-id': 'EBAY_US',
  };
  // With this header eBay returns ready-made affiliate links.
  if (process.env.EBAY_CAMPAIGN_ID) {
    headers['x-ebay-c-enduserctx'] = `affiliateCampaignId=${process.env.EBAY_CAMPAIGN_ID}`;
  }
  return getJson(`${API}/buy/browse/v1/${path}?${new URLSearchParams(params)}`, { headers });
}

const offer = (i, upc = null) => ({
  title: i.title,
  brand: i.brand ?? null,
  upc: normalizeUpc(i.gtin) ?? upc,
  price: i.price?.currency === 'USD' ? money(i.price.value) : null,
  shipping: i.shippingOptions?.[0]?.shippingCost ? Number(i.shippingOptions[0].shippingCost.value) : null,
  url: i.itemAffiliateWebUrl || i.itemWebUrl,
  image: i.image?.imageUrl ?? null,
  inStock: true,
});

const FILTER = 'conditions:{NEW},buyingOptions:{FIXED_PRICE},priceCurrency:USD,itemLocationCountry:US';

export async function byUpc(upc) {
  const d = await call('item_summary/search', { gtin: upc, filter: FILTER, sort: 'price', limit: 20 });
  return (d.itemSummaries ?? []).map((i) => offer(i, upc));
}

export async function byText(text) {
  const d = await call('item_summary/search', { q: text.slice(0, 100), filter: FILTER, limit: 20 });
  return (d.itemSummaries ?? []).map((i) => offer(i));
}

export async function byId(id) {
  return offer(await call('item/get_item_by_legacy_id', { legacy_item_id: id }));
}
