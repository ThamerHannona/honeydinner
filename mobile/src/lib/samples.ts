/**
 * Sample recipes for new kitchens. A brand-new install starts with two offline fallbacks (sample-data.ts).
 * Once the cookbook has loaded, unsaved samples are swapped for ones that match the user's eating styles.
 * Samples live only on this phone (they're not synced to a partner) until the user saves one.
 */
import { useEffect } from 'react';
import { useApp } from '@/lib/store';
import { catalogToRecipe, hasPhoto, useCatalog, type CatalogItem } from '@/lib/catalog';
import { fallbackSamples, isSampleRecipe, SAMPLE_PREFIX, SAMPLE_SOURCE } from '@/lib/sample-data';
import type { Diet, Recipe } from '@/lib/types';

const SAMPLE_COUNT = 2;

/** Quick, simple dinners first: ~30 minutes, 5–9 ingredients. Deterministic so everyone with the same style sees the same pick. */
const ease = (c: CatalogItem) => {
  const n = (c.data.ingredients ?? []).length;
  return Math.abs((c.data.cookTime || 30) - 30) + (n < 5 ? (5 - n) * 6 : n > 9 ? (n - 9) * 6 : 0);
};
const best = (items: CatalogItem[], skip: Set<string>) =>
  items.filter((c) => !skip.has(c.id)).sort((a, b) => ease(a) - ease(b) || a.title.localeCompare(b.title))[0];

/** Up to two cookbook recipes for these eating styles (one per style when several are picked). No styles → the neutral fallbacks. */
export function pickSamples(items: CatalogItem[], diets: Diet[]): Recipe[] {
  if (!diets.length) return fallbackSamples();
  const usable = items.filter((c) => hasPhoto(c) && c.category !== 'dessert');
  const picked: CatalogItem[] = [];
  const skip = new Set<string>();
  // One per style in the order they were picked; a single style gives two from that style.
  for (const diet of [...diets, ...diets]) {
    if (picked.length >= SAMPLE_COUNT) break;
    const hit = best(usable.filter((c) => c.category === diet), skip);
    if (hit) { picked.push(hit); skip.add(hit.id); }
  }
  if (!picked.length) return fallbackSamples();
  const now = new Date().toISOString();
  return picked.map((c) => ({
    ...catalogToRecipe(c),
    id: SAMPLE_PREFIX + c.id,
    source: { ...SAMPLE_SOURCE },
    saved: false,
    importedAt: null,
    createdAt: now,
  }));
}

type SampleUse = Pick<ReturnType<typeof useApp.getState>, 'plan' | 'cookbooks' | 'cookLog'>;
/** A sample the user has planned, cooked or filed in a cookbook: it's theirs now, so it stays and syncs. */
export const sampleInUse = (st: SampleUse, r: Pick<Recipe, 'id'>) =>
  st.plan.some((e) => e.recipeId === r.id) || st.cookbooks.some((b) => b.recipeIds.includes(r.id)) || !!st.cookLog?.[r.id];

/** Swap in samples that fit the user's styles. Never touches saved/own recipes, or samples that are planned, cooked or in a cookbook. */
export function syncSamples(): void {
  const st = useApp.getState();
  if (!st.onboarded) return;
  const items = useCatalog.getState().items;
  if (!items.length && st.diets.length) return; // wait for the cookbook
  // Only ever swap out samples that don't fit; never bring back one the user deleted.
  // A sample the user now has their own copy of (saved from FridgeGenie or the cookbook) is a duplicate: drop it.
  const ownTitles = new Set(st.recipes.filter((r) => !isSampleRecipe(r)).map((r) => r.title.trim().toLowerCase()));
  const dupes = st.recipes.filter((r) => isSampleRecipe(r) && ownTitles.has(r.title.trim().toLowerCase()) && !sampleInUse(st, r));
  if (dupes.length) { useApp.setState({ recipes: st.recipes.filter((r) => !dupes.includes(r)) }); return; }
  const want = pickSamples(items, st.diets);
  const wantIds = new Set(want.map((r) => r.id));
  const stale = st.recipes.filter((r) => isSampleRecipe(r) && !wantIds.has(r.id) && !sampleInUse(st, r));
  if (!stale.length) return;
  const keep = st.recipes.filter((r) => !stale.includes(r));
  const titles = new Set(keep.map((r) => r.title.trim().toLowerCase()));
  const add = want.filter((r) => !keep.some((x) => x.id === r.id) && !titles.has(r.title.trim().toLowerCase())).slice(0, stale.length);
  useApp.setState({ recipes: [...keep, ...add] });
}

/** Keep the sample recipes matched to the user's eating styles (runs after onboarding, when the cookbook or styles change). */
export function useSampleSync() {
  const onboarded = useApp((s) => s.onboarded);
  const hydrated = useApp((s) => s.hydrated);
  const diets = useApp((s) => s.diets);
  const count = useCatalog((s) => s.items.length);
  const recipeCount = useApp((s) => s.recipes.length);
  useEffect(() => {
    if (hydrated && onboarded) syncSamples();
  }, [hydrated, onboarded, diets, count, recipeCount]);
}
