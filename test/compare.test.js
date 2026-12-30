import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { parseInput, normalizeUpc } from '../lib/input.js';
import { score, MIN_SCORE } from '../lib/match.js';
import { compare } from '../lib/compare.js';
import { storeLink } from '../lib/links.js';
import { signedHeaders } from '../lib/retailers/walmart.js';
import * as bestbuy from '../lib/retailers/bestbuy.js';

const UPC = '012345678905';
const offer = (title, price, extra = {}) => ({
  title, price, upc: UPC, shipping: null, url: 'https://store.example/', image: null, inStock: true, ...extra,
});
const shop = (text, upc = []) => ({ byText: async () => text, byUpc: async () => upc, byId: async () => text[0] });
const at = (r, store) => r.offers.find((o) => o.store === store);

test('reads store links, barcodes and names', () => {
  const cases = [
    ['https://www.amazon.com/Ninja-NC301-CREAMi/dp/B08QXB9BH5/ref=sr_1_1?x=1', 'amazon', 'B08QXB9BH5', 'Ninja NC301 CREAMi'],
    ['amazon.com/dp/B08QXB9BH5', 'amazon', 'B08QXB9BH5', null],
    ['https://www.walmart.com/ip/Some-Thing/123456', 'walmart', '123456', 'Some Thing'],
    ['https://www.bestbuy.com/site/some-thing/6447818.p?skuId=6447818', 'bestbuy', '6447818', 'some thing'],
    ['https://www.ebay.com/itm/256012345678?hash=1', 'ebay', '256012345678', null],
    ['https://www.target.com/p/some-thing/-/A-54191097', 'target', '54191097', 'some thing'],
    ['https://www.costco.com/some-thing.product.100123.html', 'costco', '100123', 'some thing'],
  ];
  for (const [url, store, id, text] of cases) {
    const r = parseInput(url);
    assert.deepEqual([r.store, r.id, r.text], [store, id, text], url);
  }
  assert.equal(parseInput('0 12345 67890 5').upc, UPC);
  assert.equal(parseInput('012345678901').upc, null); // wrong check digit
  assert.equal(normalizeUpc('0012345678905'), UPC); // 13-digit form
  assert.ok(parseInput('https://evilamazon.com/dp/B08QXB9BH5').error);
  assert.ok(parseInput('  ').error);
});

test('title match rejects other models and accessories', () => {
  assert.ok(score('Sony WH-1000XM5', 'Sony WH-1000XM5 Wireless Noise Canceling Headphones') >= MIN_SCORE);
  assert.equal(score('Apple iPhone 16', 'Apple iPhone 15 128GB'), 0);
  assert.equal(score('Ninja Creami', 'Replacement Lids for Ninja Creami'), 0);
  assert.ok(score('Apple AirPods Pro 3', 'Apple AirPods Pro 3 with MagSafe Charging Case') >= MIN_SCORE);
  assert.equal(score('Apple AirPods Pro 3', 'Silicone Case Compatible with Apple AirPods Pro 3'), 0);
  assert.ok(score('SSD 1 TB', 'Fast SSD 1TB') >= MIN_SCORE);
});

test('a name search finds the UPC and matches other stores exactly', async () => {
  const r = await compare('Ninja Creami', {
    retailers: {
      bestbuy: shop([offer('Ninja CREAMi 7-in-1 Ice Cream Maker NC301', 199.99)]),
      ebay: shop([], [offer('Ninja CREAMi Ice Cream Maker NEW', 180, { shipping: 10 }), offer('Replacement lid for Ninja CREAMi', 9)]),
      walmart: shop([offer('Ninja Creami Deluxe', 150, { upc: null })]),
    },
  });
  assert.equal(at(r, 'ebay').total, 190); // lid ignored, shipping counted
  assert.equal(at(r, 'walmart').match, 'similar');
  assert.equal(r.lowest, 'ebay'); // a merely similar listing never wins
  assert.equal(r.savings, 9.99);
  assert.equal(at(r, 'amazon').price, null);
});

test('one store failing leaves the rest working', async () => {
  const broken = { byText: async () => { throw new Error('HTTP 500'); }, byUpc: async () => { throw new Error('HTTP 500'); } };
  const r = await compare('Ninja Creami', { retailers: { ebay: broken, bestbuy: shop([offer('Ninja Creami', 199.99)]) } });
  assert.equal(at(r, 'bestbuy').price, 199.99);
  assert.equal(at(r, 'ebay').reason, 'error');
  assert.equal(r.savings, null);
});

test('with no keys every store still gets a link', async () => {
  const r = await compare('Ninja Creami', { retailers: {} });
  assert.equal(r.offers.length, 6);
  assert.ok(r.offers.every((o) => o.price === null && o.url.startsWith('https://')));
  assert.ok((await compare('B08QXB9BH5', { retailers: {} })).link.includes('/dp/B08QXB9BH5'));
});

test('affiliate IDs land in the links', () => {
  process.env.AMAZON_TAG = 'me-20';
  process.env.COSTCO_LINK_TEMPLATE = 'https://net.example/c?url={url}';
  assert.equal(new URL(storeLink('amazon', 'a & b')).searchParams.get('tag'), 'me-20');
  assert.equal(new URL(storeLink('amazon', 'a & b')).searchParams.get('k'), 'a & b');
  assert.match(new URL(storeLink('costco', 'a & b')).searchParams.get('url'), /^https:\/\/www\.costco\.com/);
  delete process.env.AMAZON_TAG;
  delete process.env.COSTCO_LINK_TEMPLATE;
});

test('Walmart signature verifies', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.WALMART_CONSUMER_ID = 'id';
  process.env.WALMART_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\\n');
  const h = signedHeaders(1000);
  assert.ok(createVerify('RSA-SHA256').update('id\n1000\n1\n').verify(publicKey, h['WM_SEC.AUTH_SIGNATURE'], 'base64'));
  delete process.env.WALMART_CONSUMER_ID;
  delete process.env.WALMART_PRIVATE_KEY;
});

test('typed text cannot change the Best Buy filter', async (t) => {
  let url;
  t.mock.method(globalThis, 'fetch', async (u) => { url = u; return Response.json({ products: [] }); });
  await bestbuy.byText('lego)?apiKey=x&(sku=1');
  assert.match(new URL(url).pathname, /^\/v1\/products\([a-z0-9.=&]+\)$/);
});
