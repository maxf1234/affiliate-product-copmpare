// Decides whether a store's listing is the product that was asked for.
// Same UPC = exact. Otherwise compare titles, and stay strict: showing the
// price of a phone case as the price of the phone is worse than no price.

const NOISE = new Set(['the', 'a', 'an', 'of', 'for', 'with', 'and', 'in', 'by', 'new', 'to']);
const ACCESSORY = [
  'case', 'cover', 'protector', 'replacement', 'compatible', 'strap', 'skin', 'charger',
  'cable', 'mount', 'stand', 'holder', 'parts', 'filter', 'filters', 'refurbished', 'renewed',
  'used', 'broken', 'box', 'manual', 'sticker', 'adapter', 'bundle',
];

export const MIN_SCORE = 0.7;

export function tokens(title) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/[®™©'’]/g, '')
    .replace(/(\d)[\s-]+(gb|tb|oz|qt|quart|inch|in|ct|count|pack|mm|lb|w)\b/g, '$1$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .split(' ')
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t && !NOISE.has(t));
}

// "AirPods with charging case" is the product; "case for AirPods" is not. So
// only look at what comes before "with" or "includes".
export function isAccessory(wanted, candidate) {
  const asked = tokens(wanted);
  const main = new Set(tokens(String(candidate ?? '').split(/\b(?:with|includes?|including)\b|\bw\//i)[0]));
  return ACCESSORY.some((w) => main.has(w) && !asked.includes(w));
}

export function score(wanted, candidate) {
  const a = [...new Set(tokens(wanted))];
  const b = new Set(tokens(candidate));
  if (!a.length || !b.size) return 0;
  // Numbers carry the model or size: "iPhone 16" must not match "iPhone 15".
  if (a.some((t) => /\d/.test(t) && !b.has(t))) return 0;
  if (isAccessory(wanted, candidate)) return 0;
  return a.filter((t) => b.has(t)).length / a.length;
}
