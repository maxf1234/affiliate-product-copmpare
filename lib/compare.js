import { parseInput } from './input.js';
import { score, isAccessory, MIN_SCORE } from './match.js';
import { storeLink, amazonLink } from './links.js';
import { NAMES, activeRetailers } from './retailers/index.js';

export const total = (o) => Math.round((o.price + (o.shipping ?? 0)) * 100) / 100;

// One store failing must not take down the others.
async function askAll(retailers, fn) {
  const failed = [];
  const found = {};
  await Promise.all(
    Object.entries(retailers).map(async ([key, r]) => {
      try {
        found[key] = await fn(r, key);
      } catch (err) {
        console.warn(`[${key}] ${err.message}`);
        failed.push(key);
      }
    }),
  );
  return { found, failed };
}

const cheapest = (offers) =>
  offers.filter((o) => o.price != null && o.inStock).sort((a, b) => total(a) - total(b))[0];

export async function compare(raw, { retailers = activeRetailers() } = {}) {
  const input = parseInput(raw);
  if (input.error) return { error: input.error };

  let { text, upc } = input;
  let image = null;
  let title = null;
  const failed = new Set();

  // A store link or item number: ask that store what the product is.
  if (input.id && retailers[input.store]) {
    try {
      const item = await retailers[input.store].byId(input.id);
      if (item) {
        ({ image, title } = item);
        upc = item.upc ?? upc;
        text = item.title;
      }
    } catch (err) {
      console.warn(`[${input.store}] ${err.message}`);
    }
  }

  const best = {};

  // Name only: search by name, and let the best hit with a barcode tell us
  // the UPC, so that the other stores can be matched exactly.
  if (!upc && text) {
    const { found, failed: f } = await askAll(retailers, (r) => r.byText(text));
    f.forEach((k) => failed.add(k));
    const hits = Object.entries(found).flatMap(([key, offers]) =>
      offers.map((o) => ({ key, o, s: score(text, o.title) })).filter((h) => h.s >= MIN_SCORE));
    const anchor = hits.filter((h) => h.o.upc).sort((a, b) => b.s - a.s)[0];
    if (anchor) {
      upc = anchor.o.upc;
      title = anchor.o.title;
      image = anchor.o.image;
    }
    for (const key of Object.keys(found)) {
      const mine = hits.filter((h) => h.key === key);
      const exact = cheapest(mine.filter((h) => upc && h.o.upc === upc).map((h) => h.o));
      const top = Math.max(...mine.map((h) => h.s));
      const similar = cheapest(mine.filter((h) => h.s === top).map((h) => h.o));
      if (exact) best[key] = { ...exact, match: 'exact' };
      else if (similar) best[key] = { ...similar, match: 'similar' };
    }
  }

  if (upc) {
    const todo = Object.fromEntries(Object.entries(retailers).filter(([k]) => best[k]?.match !== 'exact'));
    const { found, failed: f } = await askAll(todo, (r) => r.byUpc(upc));
    f.forEach((k) => failed.add(k));
    for (const [key, offers] of Object.entries(found)) {
      // Sellers do list accessories under the main product's barcode.
      const sane = title ? offers.filter((o) => !isAccessory(title, o.title)) : offers;
      const o = cheapest(sane);
      if (o) best[key] = { ...o, match: 'exact' };
    }
    const named = Object.values(best).find((o) => o.match === 'exact');
    title ??= named?.title ?? null;
    image ??= named?.image ?? null;
  }

  const query = title ?? text ?? upc;
  if (!query) {
    // An Amazon or Target number on its own: nothing to search other stores by.
    return {
      error: 'We can’t look up that item number yet. Paste the product’s name instead.',
      link: input.store === 'amazon' ? amazonLink({ asin: input.id }) : null,
    };
  }

  const offers = Object.keys(NAMES).map((store) => {
    const o = best[store];
    if (o) {
      return {
        store, name: NAMES[store], title: o.title, price: o.price, shipping: o.shipping,
        total: total(o), url: o.url, match: o.match,
      };
    }
    const url = store === 'amazon' && input.store === 'amazon' && input.id
      ? amazonLink({ asin: input.id })
      : storeLink(store, text ?? query);
    const reason = failed.has(store) ? 'error' : retailers[store] ? 'not_found' : 'no_api';
    return { store, name: NAMES[store], price: null, total: null, url, reason };
  });
  offers.sort((a, b) => (a.total ?? Infinity) - (b.total ?? Infinity));

  // Savings are claimed only between listings of the identical product.
  const exact = offers.filter((o) => o.match === 'exact');
  const savings = exact.length > 1 ? Math.round((exact.at(-1).total - exact[0].total) * 100) / 100 : null;

  return {
    product: { title: query, upc: upc ?? null, image },
    offers,
    lowest: exact[0]?.store ?? null,
    savings,
    checkedAt: new Date().toISOString(),
    demo: process.env.DEMO === '1',
  };
}
