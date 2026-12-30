// Links for stores whose price we don't have. Always the real store URL,
// optionally wrapped by the affiliate network. No redirect of our own:
// Amazon's policies disqualify hidden or redirected links.

export function amazonLink({ asin, query }) {
  const u = asin
    ? new URL(`https://www.amazon.com/dp/${asin}`)
    : new URL('https://www.amazon.com/s');
  if (!asin) u.searchParams.set('k', query);
  if (process.env.AMAZON_TAG) u.searchParams.set('tag', process.env.AMAZON_TAG);
  return u.href;
}

const wrap = (template, url) =>
  template?.includes('{url}') ? template.replace('{url}', () => encodeURIComponent(url)) : url;

const search = {
  bestbuy: (q) => `https://www.bestbuy.com/site/searchpage.jsp?st=${q}`,
  walmart: (q) => `https://www.walmart.com/search?q=${q}`,
  ebay: (q) => `https://www.ebay.com/sch/i.html?_nkw=${q}`,
  target: (q) => `https://www.target.com/s?searchTerm=${q}`,
  costco: (q) => `https://www.costco.com/s?keyword=${q}`,
};

export function storeLink(store, query) {
  if (store === 'amazon') return amazonLink({ query });
  const url = search[store](encodeURIComponent(query));
  if (store === 'costco') return wrap(process.env.COSTCO_LINK_TEMPLATE, url);
  if (store === 'target') return wrap(process.env.TARGET_LINK_TEMPLATE, url);
  if (store === 'ebay' && process.env.EBAY_CAMPAIGN_ID) {
    const u = new URL(url);
    const params = {
      mkcid: '1', mkrid: '711-53200-19255-0', siteid: '0', toolid: '10001', mkevt: '1',
      campid: process.env.EBAY_CAMPAIGN_ID,
    };
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.href;
  }
  return url;
}
