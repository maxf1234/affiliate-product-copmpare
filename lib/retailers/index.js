import * as bestbuy from './bestbuy.js';
import * as ebay from './ebay.js';
import * as walmart from './walmart.js';
import { demo } from './demo.js';

export const NAMES = {
  amazon: 'Amazon',
  walmart: 'Walmart',
  bestbuy: 'Best Buy',
  ebay: 'eBay',
  target: 'Target',
  costco: 'Costco',
};

// Stores with an official price API and a key configured. The others
// (Amazon, Target, Costco for now) are shown as links without a price.
export function activeRetailers() {
  if (process.env.DEMO === '1') return demo;
  return Object.fromEntries(
    Object.entries({ bestbuy, ebay, walmart }).filter(([, r]) => r.enabled()),
  );
}
