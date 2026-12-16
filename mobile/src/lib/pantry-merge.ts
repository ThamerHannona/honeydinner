/**
 * One Kitchen row per ingredient per storage spot.
 *
 * "eggs" (1 carton), "egg" (6) and "Eggs" (12) in the fridge become one row, "Eggs · 30".
 * Each add is kept as a lot (amount + expiry), so the row shows the soonest expiry and
 * "used up" takes away the lot that expires first instead of deleting the whole row.
 */
import type { PantryItem, PantryLot } from './types';

/** Lowercase, trim, drop punctuation and make every word singular ("Mandarins or Clementines" → "mandarin or clementine"). */
export function pantryKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map(singular)
    .join(' ');
}

function singular(w: string): string {
  if (w.length <= 3) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(tomato|potato|mango|avocado)es$/.test(w)) return w.slice(0, -2);
  if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

function plural(w: string): string {
  if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ies';
  if (/(tomato|potato|mango)$/.test(w)) return w + 'es';
  if (/(ch|sh|x|s)$/.test(w)) return w + 'es';
  return w + 's';
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ── amounts ──────────────────────────────────────────────────────────────────

type Amount = { n: number; unit: string } | { text: string };

const COUNT_WORDS = /^(x|pc|pcs|piece|pieces|each|ea|ct|count|whole|item|items)?$/;
const WEIGHT: Record<string, number> = { g: 1, gram: 1, grams: 1, kg: 1000, kilo: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6 };
const VOLUME: Record<string, number> = { ml: 1, l: 1000, liter: 1000, litre: 1000, liters: 1000, cup: 240, cups: 240, tbsp: 15, tsp: 5, 'fl oz': 29.6, gallon: 3785, gal: 3785, quart: 946, qt: 946, pint: 473, pt: 473 };
// Packs that always hold the same number of pieces.
const PACKS: { re: RegExp; per: number; only?: RegExp }[] = [
  { re: /^half dozen$/, per: 6 },
  { re: /^dozen$/, per: 12 },
  { re: /^cartons?$/, per: 12, only: /\begg\b/ },
];

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

export function parseAmount(quantity: string, key: string): Amount {
  const q = quantity.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!q) return { n: 1, unit: '' };
  const m = q.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+|[½¼¾⅓⅔])\s*(.*)$/);
  if (!m) {
    const pack = PACKS.find((p) => p.re.test(q) && (!p.only || p.only.test(key)));
    return pack ? { n: pack.per, unit: '' } : { text: quantity.trim() };
  }
  const raw = m[1];
  const n = FRACTIONS[raw] ?? raw.split(/\s+/).reduce((t, p) => t + (p.includes('/') ? Number(p.split('/')[0]) / Number(p.split('/')[1]) : Number(p)), 0);
  if (!Number.isFinite(n)) return { text: quantity.trim() };
  // "6 eggs" / "5 mandarins": the unit is just the item's own name
  let unit = m[2].replace(/\.$/, '').trim();
  if (unit && pantryKey(unit) === key) unit = '';
  if (COUNT_WORDS.test(unit)) return { n, unit: '' };
  const pack = PACKS.find((p) => p.re.test(unit) && (!p.only || p.only.test(key)));
  if (pack) return { n: n * pack.per, unit: '' };
  if (WEIGHT[unit] !== undefined) return { n: n * WEIGHT[unit], unit: 'g' };
  if (VOLUME[unit] !== undefined) return { n: n * VOLUME[unit], unit: 'ml' };
  return { n, unit: singular(unit) };
}

const round = (n: number) => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));

function formatPart(n: number, unit: string): string {
  if (unit === '') return round(n);
  if (unit === 'g') return n >= 1000 ? `${round(n / 1000)} kg` : `${round(n)} g`;
  if (unit === 'ml') return n >= 1000 ? `${round(n / 1000)} L` : `${round(n)} ml`;
  return `${round(n)} ${n > 1 ? plural(unit) : unit}`;
}

/** Totals per unit; amounts that can't be combined stay side by side ("1 tub + 200 g"). */
export function totalQuantity(lots: PantryLot[], key: string): { text: string; count: number | null } {
  const sums = new Map<string, number>();
  const texts: string[] = [];
  for (const l of lots) {
    const a = parseAmount(l.quantity, key);
    if ('text' in a) { if (!texts.includes(a.text)) texts.push(a.text); continue; }
    sums.set(a.unit, (sums.get(a.unit) ?? 0) + a.n);
  }
  const parts = [...sums].map(([u, n]) => formatPart(n, u));
  const onlyCount = sums.size === 1 && sums.has('') && !texts.length;
  return { text: [...parts, ...texts].join(' + '), count: onlyCount ? sums.get('')! : null };
}

// ── merging ─────────────────────────────────────────────────────────────────

export const lotsOf = (p: PantryItem): PantryLot[] =>
  p.lots?.length ? p.lots : [{ quantity: p.quantity, expiresAt: p.expiresAt, addedAt: p.addedAt, ...(p.id.startsWith('p-from-') ? { src: p.id } : {}) }];

const byExpiry = (a: PantryLot, b: PantryLot) =>
  (a.expiresAt ? Date.parse(a.expiresAt) : Infinity) - (b.expiresAt ? Date.parse(b.expiresAt) : Infinity) || Date.parse(a.addedAt) - Date.parse(b.addedAt);

/** Rebuild a row from its lots: total amount, soonest expiry, a name that matches the total. */
export function fromLots(base: PantryItem, lots: PantryLot[], names: string[]): PantryItem {
  if (lots.length === 1) {
    const l = lots[0];
    return { ...base, quantity: l.quantity, expiresAt: l.expiresAt, addedAt: l.addedAt, lots: undefined };
  }
  const key = pantryKey(base.name);
  const sorted = [...lots].sort(byExpiry);
  const total = totalQuantity(sorted, key);
  const many = total.count !== null && total.count > 1;
  const words = key.split(' ');
  const pick = names.find((n) => (pantryKey(n) === key) && (many ? /s$/i.test(n.trim()) : !/s$/i.test(n.trim())));
  const name = cap(pick?.trim() ?? (many ? [...words.slice(0, -1), plural(words[words.length - 1])].join(' ') : key));
  const soonest = sorted.find((l) => l.expiresAt)?.expiresAt ?? null;
  return {
    ...base,
    name,
    quantity: total.text,
    expiresAt: soonest,
    addedAt: sorted.map((l) => l.addedAt).sort()[0],
    lots: sorted,
  };
}

/** Merge every duplicate in the list (same ingredient, same storage spot) into one row. */
export function mergePantry(pantry: PantryItem[]): PantryItem[] {
  const groups = new Map<string, PantryItem[]>();
  const order: string[] = [];
  for (const p of pantry) {
    const k = `${p.location}|${pantryKey(p.name)}`;
    if (!groups.has(k)) { groups.set(k, []); order.push(k); }
    groups.get(k)!.push(p);
  }
  let changed = false;
  const out = order.map((k) => {
    const g = groups.get(k)!;
    if (g.length === 1) return g[0];
    changed = true;
    // Keep the oldest row's id so the other phone sees one update and the rest as removed.
    const base = [...g].sort((a, b) => Date.parse(a.addedAt) - Date.parse(b.addedAt))[0];
    return fromLots(base, g.flatMap(lotsOf), g.map((x) => x.name));
  });
  return changed ? out : pantry;
}

/** Add one item: into its existing row if there is one, else as a new row at the top. */
export function addToPantry(pantry: PantryItem[], item: PantryItem): PantryItem[] {
  const key = pantryKey(item.name);
  const i = pantry.findIndex((p) => p.location === item.location && pantryKey(p.name) === key);
  if (i < 0) return [item, ...pantry];
  const cur = pantry[i];
  const merged = fromLots(cur, [...lotsOf(cur), ...lotsOf(item)], [cur.name, item.name]);
  return [merged, ...pantry.slice(0, i), ...pantry.slice(i + 1)];
}

/** "Used up": take away the lot that expires first; the row goes only when nothing is left. */
export function consumeLot(pantry: PantryItem[], id: string): PantryItem[] {
  const cur = pantry.find((p) => p.id === id);
  if (!cur) return pantry;
  const lots = lotsOf(cur).sort(byExpiry);
  if (lots.length <= 1) return pantry.filter((p) => p.id !== id);
  const next = fromLots(cur, lots.slice(1), [cur.name]);
  return pantry.map((p) => (p.id === id ? next : p));
}

/** Take back one add by where it came from (unchecking a grocery item that went into a merged row). */
export function removeLotBySrc(pantry: PantryItem[], src: string): PantryItem[] {
  const out: PantryItem[] = [];
  for (const p of pantry) {
    const lots = lotsOf(p);
    if (!lots.some((l) => l.src === src)) { out.push(p); continue; }
    const rest = lots.filter((l) => l.src !== src);
    if (rest.length) out.push(fromLots(p, rest, [p.name]));
  }
  return out;
}
