import { pantryKey } from './pantry-merge';

/** Words that describe a variety, size or label, not the food itself. */
const DESCRIPTORS = new Set([
  'organic', 'large', 'small', 'medium', 'mini', 'baby', 'fresh', 'whole', 'ripe', 'raw', 'bunch', 'bunche', 'head', 'herb', 'loose',
  'english', 'persian', 'hothouse', 'seedless', 'portabella', 'portobello', 'cremini', 'baby bella', 'white', 'button', 'roma', 'vine',
  'heirloom', 'cherry', 'grape', 'iceberg', 'romaine', 'pack', 'package', 'bag', 'of', 'the', 'and', 'local', 'jumbo', 'extra',
]);
/** Words that stay even though they look like descriptors ("red bell pepper" ≠ "pepper"). */
const KEEP_PAIRS = ['bell pepper', 'green onion', 'sweet potato', 'iceberg lettuce', 'romaine lettuce', 'cherry tomato', 'grape tomato'];

/** "Cucumbers Persian organic", "large English cucumber" → "cucumber". */
export function foodKey(name: string): string {
  const k = pantryKey(name);
  const pair = KEEP_PAIRS.find((p) => k.includes(p));
  const words = k.split(' ').filter((w) => w && (!DESCRIPTORS.has(w) || (pair?.split(' ').includes(w) ?? false)));
  return words.join(' ') || k;
}

/** Collapse a list of item names into one entry per food, in first-seen order. */
export function groupFoodNames(names: string[]): string[] {
  const groups = new Map<string, number>();
  for (const n of names) groups.set(foodKey(n), (groups.get(foodKey(n)) ?? 0) + 1);
  return [...groups.entries()].map(([key, count]) => {
    const plural = count > 1 && !/s$/.test(key) ? `${key}s` : key;
    return plural.charAt(0).toUpperCase() + plural.slice(1);
  });
}
