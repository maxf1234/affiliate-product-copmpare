// Turns whatever was pasted (product name, UPC, ASIN, store URL) into
// { text, upc, store, id }. Pasted URLs are only parsed, never fetched.

// GTIN check digit; stops order numbers and phone numbers passing as barcodes.
export function isGtin(s) {
  if (!/^(\d{8}|\d{12,14})$/.test(s)) return false;
  const d = [...s].map(Number).reverse();
  const sum = d.slice(1).reduce((t, n, i) => t + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === d[0];
}

// The same barcode appears as 12, 13 or 14 digits depending on the store.
export function normalizeUpc(s) {
  const digits = String(s ?? '').replace(/\D/g, '');
  if (!isGtin(digits)) return null;
  return digits.length === 8 ? digits : digits.replace(/^0+/, '').padStart(12, '0');
}

const slugText = (s) => {
  let t = s ?? '';
  try {
    t = decodeURIComponent(t);
  } catch {
    // malformed escape: use it as it is
  }
  return t.replace(/[-_+]+/g, ' ').trim() || null;
};

const STORES = [
  ['amazon', /(^|\.)amazon\.com$/, (u) => {
    const m = u.pathname.match(/^(?:\/([^/]+))?\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/i);
    return m && { id: m[2].toUpperCase(), text: slugText(m[1]) };
  }],
  ['walmart', /(^|\.)walmart\.com$/, (u) => {
    const m = u.pathname.match(/^\/ip\/(?:([^/]+)\/)?(\d+)/);
    return m && { id: m[2], text: slugText(m[1]) };
  }],
  ['bestbuy', /(^|\.)bestbuy\.com$/, (u) => {
    const sku = u.searchParams.get('skuId') ?? u.pathname.match(/\/(\d{6,})\.p/)?.[1] ??
      u.pathname.match(/\/sku\/(\d+)/)?.[1];
    const slug = u.pathname.match(/^\/(?:site|product)\/([^/]+)/)?.[1];
    return (sku || slug) && { id: /^\d+$/.test(sku ?? '') ? sku : null, text: slugText(slug) };
  }],
  ['ebay', /(^|\.)ebay\.com$/, (u) => {
    const m = u.pathname.match(/^\/itm\/(?:([^/]+)\/)?(\d+)/);
    return m && { id: m[2], text: slugText(m[1]) };
  }],
  ['target', /(^|\.)target\.com$/, (u) => {
    const m = u.pathname.match(/^\/p\/([^/]+)\/-\/A-(\d+)/);
    return m && { id: m[2], text: slugText(m[1]) };
  }],
  ['costco', /(^|\.)costco\.com$/, (u) => {
    const m = u.pathname.match(/\/([^/]+)\.product\.(\d+)\.html/) ??
      u.pathname.match(/^\/p\/-\/([^/]+)\/(\d+)/);
    return m && { id: m[2], text: slugText(m[1]) };
  }],
];

export function parseInput(raw) {
  const s = String(raw ?? '').trim().slice(0, 1000);
  const none = { text: null, upc: null, store: null, id: null };
  if (!s) return { ...none, error: 'Enter a product name, barcode or link.' };

  if (/^(https?:\/\/|www\.)/i.test(s) || /^[\w-]+(\.[\w-]+)*\.com\//i.test(s)) {
    let url;
    try {
      url = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
    } catch {
      return { ...none, error: 'That link does not look right.' };
    }
    for (const [store, host, read] of STORES) {
      if (!host.test(url.hostname)) continue;
      const hit = read(url);
      if (hit) return { ...none, ...hit, store };
    }
    return { ...none, error: 'We could not read that link. Try the product name instead.' };
  }

  const digits = s.replace(/[\s-]/g, '');
  if (isGtin(digits)) return { ...none, upc: normalizeUpc(digits) };
  if (/^B0[A-Z0-9]{8}$/i.test(s)) return { ...none, store: 'amazon', id: s.toUpperCase() };
  return { ...none, text: s.slice(0, 200) };
}
