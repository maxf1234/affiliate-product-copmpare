# Affiliate product compare

Enter a product name, barcode (UPC) or store link and see the price at Amazon,
Walmart, Best Buy, eBay, Target and Costco, with affiliate links.

## Run it

Needs Node 22.

```bash
npm install
npm run demo     # made-up prices, no keys needed
npm run dev      # real prices for the stores whose keys are in .env
npm test
```

## How it works

1. `lib/input.js` works out what was pasted. Links are parsed, never fetched.
2. `lib/compare.js` finds the UPC, then asks each store for that exact UPC.
   Title-only matches are labelled "similar" and never win "lowest price".
3. `api/compare.js` serves that, cached for 30 minutes. It works for any
   product the stores carry, not only those in the catalog.
4. The bot (`scripts/refresh.js`, `.github/workflows/prices.yml`) prices
   `data/catalog.json` three times a day for the front page.

| Store | Price source | Needs |
|---|---|---|
| Best Buy | Products API | `BESTBUY_API_KEY` |
| eBay | Browse API, new and fixed-price | `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` |
| Walmart | Affiliate API | `WALMART_CONSUMER_ID`, `WALMART_PRIVATE_KEY` |
| Amazon, Target, Costco | none yet, link only | see [docs/PRICE-DATA.md](docs/PRICE-DATA.md) |

## Go live

1. Get keys. Best Buy and eBay first; fill in `.env` from `.env.example`.
2. `npm run seed -- 1000` grows the 120-name starter catalog with Best Buy best
   sellers and their real UPCs. Commit `data/catalog.json`.
3. Import the repo in Vercel and add the same variables there.
4. Add the retailer keys as GitHub Actions secrets, and merge to `main`.
   Run the `prices` workflow once, then set `PRICES_URL` in Vercel.

GitHub pauses scheduled workflows in public repos after 60 days without a
commit; re-enable it from the Actions tab. Vercel's free Hobby plan is for
non-commercial use only, which an affiliate site almost certainly is not, so
budget for Pro or another host before you promote the site.
