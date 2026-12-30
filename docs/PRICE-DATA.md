# Getting prices without getting banned

## Why we don't scrape Amazon

Beating the bot checks (rotating home IPs, stealth browsers, CAPTCHA solving)
costs money every month, breaks often, and puts the affiliate account at risk,
which is the only thing here that earns. From the
[Associates policies](https://affiliate-program.amazon.com/help/operating/policies),
read December 2026:

- The licence excludes "any use of data mining, robots, or similar data
  gathering and extraction tools".
- "Your Site must not have price tracking and/or price alerting functionality."
  So: no Amazon price history or drop alerts.
- Price data may be stored for up to 24 hours, shown with a date/time stamp.
- Next to other stores' prices, show Amazon's lowest new price and, if they
  supply it, the lowest used price.
- Links must make it clear they go to Amazon. Hence "View at Amazon" buttons
  and no redirect of our own.

## Getting Amazon prices

1. **Now:** tagged links without a price. These earn commission.
2. **After the first sales:** Amazon's Creators API, the replacement for PA-API.
   Reported requirement: 10 qualifying sales in the last 30 days; check
   Associates Central. Add `lib/retailers/amazon.js` with the same `byUpc`,
   `byText` and `byId` as the others. Show the used price too, and keep Amazon
   out of the bot's stored file.
3. **Keepa** (paid) has Amazon prices without scraping, and
   `amazon-deal-comparison-` already has a client. But Associates sites may
   only show prices Amazon itself supplies, so use it for private research.

## Products outside the catalog

Already covered: the store APIs search their whole range live. The catalog only
feeds the front page and suggestions.

## Target and Costco

Neither has a public price API that we found. If their affiliate network
(Impact, CJ) offers an approved product feed, import that. Costco's programme
is reported to pay mainly on memberships, so expect little from product links.
