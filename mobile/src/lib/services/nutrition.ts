import { plusHeaders } from '@/lib/plus';
import { useApp } from '@/lib/store';
import type { Nutrition, Recipe } from '@/lib/types';

const base = () => process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const headers = () => {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` };
};

const memory = new Map<string, Nutrition>();

/** Per-serving nutrition for a recipe: stored on the recipe once estimated (server caches it for everyone). */
export async function loadNutrition(recipe: Recipe): Promise<Nutrition | null> {
  if (recipe.nutrition) return recipe.nutrition;
  const hit = memory.get(recipe.id);
  if (hit) return hit;
  if (!recipe.ingredients.some((i) => i.name.trim())) return null;
  const res = await fetch(`${base()}/functions/v1/recipe-nutrition`, {
    method: 'POST',
    headers: plusHeaders(headers()),
    body: JSON.stringify({
      title: recipe.title,
      servings: recipe.servings,
      ingredients: recipe.ingredients.map(({ name, qty, unit }) => ({ name, qty, unit })),
    }),
  });
  const json = (await res.json().catch(() => null)) as { nutrition?: Nutrition } | null;
  const n = json?.nutrition ?? null;
  if (!n) return null;
  memory.set(recipe.id, n);
  // Own recipes keep it (and it syncs to the kitchen); cookbook recipes stay in memory.
  if (useApp.getState().recipes.some((r) => r.id === recipe.id)) useApp.getState().updateRecipe(recipe.id, { nutrition: n });
  return n;
}
