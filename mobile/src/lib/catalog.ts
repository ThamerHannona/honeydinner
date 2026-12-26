/**
 * The built-in cookbook: hundreds of ready-made recipes per eating style plus desserts,
 * kept on the server (hd_catalog) and cached on the phone. Users browse it in Recipes → Discover,
 * and Tonight / FridgeGenie pick from it alongside the user's own recipes.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useApp } from '@/lib/store';
import type { Diet, Ingredient, Nutrition, Recipe } from '@/lib/types';

export type CatalogCategory = Diet | 'dessert';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'side' | 'snack' | 'dessert';
export const MEAL_TYPES: { id: MealType; label: string; emoji: string }[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { id: 'lunch', label: 'Lunch', emoji: '🥪' },
  { id: 'dinner', label: 'Dinner', emoji: '🍲' },
  { id: 'side', label: 'Sides', emoji: '🥗' },
  { id: 'snack', label: 'Snacks', emoji: '🍿' },
  { id: 'dessert', label: 'Dessert', emoji: '🍰' },
];

/** Which meal a recipe is for. Cookbook recipes carry it; for the user's own recipes we read the title. */
export function guessMeal(title: string, hint?: string | null): MealType {
  if (hint && MEAL_TYPES.some((m) => m.id === hint)) return hint as MealType;
  const t = title.toLowerCase();
  if (/(cake|cookie|brownie|pudding|\bpie\b|\btart\b|cheesecake|ice cream|sorbet|mousse|crumble|cobbler|cupcake|truffle|fudge|tiramisu|blondie|donut|doughnut|dessert)/.test(t)) return 'dessert';
  if (/(pancake|waffle|omelet|frittata|oatmeal|\boats\b|granola|breakfast|french toast|shakshuka|scramble|parfait|smoothie|crepe|egg bites|benedict)/.test(t)) return 'breakfast';
  if (/(salad|sandwich|\bwraps?\b|pita|\btoast\b|quesadilla|panini|lettuce cups)/.test(t)) return 'lunch';
  if (/(popcorn|trail mix|energy ball|\bdip\b|crackers)/.test(t)) return 'snack';
  return 'dinner';
}
export const mealOf = (c: CatalogItem): MealType => guessMeal(c.title, c.data?.meal ?? (c.category === 'dessert' ? 'dessert' : null));
export interface CatalogItem {
  id: string;
  category: CatalogCategory;
  title: string;
  image: string | null;
  created_at?: string;
  data: { meal?: MealType; blurb?: string; servings: number; cookTime: number; cuisine?: string; tags?: string[]; ingredients: Ingredient[]; steps: string[]; nutrition?: Nutrition | null };
}

const FALLBACK_IMAGE = 'https://rzacuyrcbujcnkpoktyg.supabase.co/storage/v1/object/public/step-images/app/genie-plating-v1.png';
const DAY = 3 * 60 * 60 * 1000; // refresh every few hours (new photos and recipes keep arriving)
const SOON = 5 * 60 * 1000; // …or every 5 minutes while some dish photos are still being made

interface CatalogState {
  items: CatalogItem[];
  fetchedAt: number;
  loading: boolean;
  setItems: (items: CatalogItem[]) => void;
}

export const useCatalog = create<CatalogState>()(
  persist(
    (set) => ({
      items: [],
      fetchedAt: 0,
      loading: false,
      setItems: (items) => set({ items, fetchedAt: Date.now(), loading: false }),
    }),
    { name: 'hd-catalog-v3', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ items: s.items, fetchedAt: s.fetchedAt }) },
  ),
);

export async function refreshCatalog(force = false): Promise<void> {
  const st = useCatalog.getState();
  if (st.loading) return;
  const missing = st.items.some((c) => !c.image);
  if (!force && st.items.length && Date.now() - st.fetchedAt < (missing ? SOON : DAY)) return;
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '');
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  if (!base) return;
  useCatalog.setState({ loading: true });
  try {
    const all: CatalogItem[] = [];
    for (let from = 0; from < 5000; from += 1000) {
      const res = await fetch(`${base}/rest/v1/hd_catalog?select=id,category,title,image,created_at,data&order=category.asc,title.asc`, {
        headers: { apikey: anon, authorization: `Bearer ${anon}`, Range: `${from}-${from + 999}` },
      });
      if (!res.ok) break;
      const page = (await res.json()) as CatalogItem[];
      all.push(...page);
      if (page.length < 1000) break;
    }
    if (all.length) useCatalog.getState().setItems(all);
    else useCatalog.setState({ loading: false });
  } catch {
    useCatalog.setState({ loading: false });
  }
}

/** Keep the cookbook fresh: load once a day (and on first launch). */
export function useCatalogSync() {
  useEffect(() => {
    void refreshCatalog();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refreshCatalog();
    });
    return () => sub.remove();
  }, []);
}

/** Recipes added to the cookbook in the last 30 days, newest first. */
/** Recipes added in the last 30 days, and only ones added after this user started (to a new user the whole cookbook is new). */
export function newestCatalog(items: CatalogItem[], since?: string | null): CatalogItem[] {
  const cutoff = Math.max(Date.now() - 30 * 24 * 60 * 60 * 1000, since ? Date.parse(since) || 0 : 0);
  return items
    .filter((c) => c.image && c.created_at && Date.parse(c.created_at) > cutoff)
    .sort((a, b) => Date.parse(b.created_at ?? '') - Date.parse(a.created_at ?? ''));
}

/** Only show cookbook recipes once their own dish photo exists — never a stand-in picture. */
export const hasPhoto = (c: CatalogItem) => !!c.image;

const toRecipeCache = new Map<string, Recipe>();
export function catalogToRecipe(c: CatalogItem): Recipe {
  const key = `${c.id}|${c.image ?? ''}`;
  const hit = toRecipeCache.get(key);
  if (hit) return hit;
  const r: Recipe = {
    id: c.id,
    title: c.title,
    image: c.image ?? FALLBACK_IMAGE,
    servings: c.data.servings || 4,
    cookTime: c.data.cookTime || 30,
    ingredients: c.data.ingredients ?? [],
    steps: c.data.steps ?? [],
    nutrition: c.data.nutrition ?? null,
    source: { platform: 'genie', url: null, creator: 'Honey, Dinner? cookbook' },
    saved: false,
    importedAt: null,
    createdAt: '2026-11-23T00:00:00.000Z',
    meal: mealOf(c),
  };
  toRecipeCache.set(key, r);
  return r;
}

export const isCatalogId = (id: string) => /^c2?-/.test(id);

/** A recipe by id: the user's own first, then the cookbook. */
export function useRecipe(id: string | undefined): Recipe | undefined {
  const own = useApp((s) => (id ? s.recipes.find((r) => r.id === id) : undefined));
  const item = useCatalog((s) => (id && !own ? s.items.find((c) => c.id === id) : undefined));
  return own ?? (item ? catalogToRecipe(item) : undefined);
}

export function findRecipe(id: string): Recipe | undefined {
  const own = useApp.getState().recipes.find((r) => r.id === id);
  if (own) return own;
  const item = useCatalog.getState().items.find((c) => c.id === id);
  return item ? catalogToRecipe(item) : undefined;
}

/** Copy a cookbook recipe into the user's (shared) recipes, keeping its id. */
export function adoptCatalogRecipe(id: string): Recipe | undefined {
  const st = useApp.getState();
  const own = st.recipes.find((r) => r.id === id);
  if (own) return own;
  const item = useCatalog.getState().items.find((c) => c.id === id);
  if (!item) return undefined;
  const r = { ...catalogToRecipe(item), saved: true, createdAt: new Date().toISOString() };
  useApp.setState((s) => ({ recipes: [r, ...s.recipes] }));
  return r;
}

/** Cookbook recipes that suit the user's eating style (all non-desserts when none is set).
 *  Main dishes only by default, so breakfasts, sides and desserts never get suggested as dinner. */
export const ALL_MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'side', 'snack', 'dessert'];
export function catalogForDiets(items: CatalogItem[], diets: Diet[], meals: MealType[] = ['dinner', 'lunch']): Recipe[] {
  const withPhotos = items.filter((c) => hasPhoto(c) && meals.includes(mealOf(c)));
  const pool = diets.length ? withPhotos.filter((c) => diets.includes(c.category as Diet)) : withPhotos.filter((c) => c.category !== 'dessert');
  const seen = new Set<string>();
  const out: Recipe[] = [];
  for (const c of pool) {
    const k = c.title.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(catalogToRecipe(c));
  }
  return out;
}
