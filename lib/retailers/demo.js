// DEMO=1 only: invented prices for working on the page without keys.
// The page shows a banner whenever this is on.
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

const store = (name) => {
  const make = (title) => {
    const base = 30 + (hash(title) % 300);
    return [{
      title,
      brand: null,
      upc: '012345678905',
      price: Math.round(base * (0.88 + (hash(title + name) % 25) / 100)) - 0.01,
      shipping: name === 'ebay' ? 4.99 : null,
      url: `https://www.${name}.com/`,
      image: null,
      inStock: true,
    }];
  };
  return {
    byUpc: async () => [],
    byText: async (t) => make(t),
    byId: async (id) => make(`Demo product ${id}`)[0],
  };
};

export const demo = { bestbuy: store('bestbuy'), ebay: store('ebay'), walmart: store('walmart') };
