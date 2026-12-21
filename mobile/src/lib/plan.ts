/**
 * Weekly meal plan helpers: week math, "add the week to my list", and FridgeGenie's "plan my week"
 * (fills empty dinners with the best matches for what's in the kitchen, no repeats, varied proteins).
 */
import { adoptCatalogRecipe, catalogForDiets, findRecipe, isCatalogId, useCatalog } from './catalog';
import { isProtein, matchRecipe, normalizeName, pantryHas, todayKey } from './kitchen';
import { useApp } from './store';
import type { MealSlot, PlanEntry, Recipe } from './types';

export const SLOTS: { id: MealSlot; label: string; emoji: string }[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { id: 'lunch', label: 'Lunch', emoji: '🥪' },
  { id: 'dinner', label: 'Dinner', emoji: '🍽️' },
  { id: 'snack', label: 'Snack', emoji: '🍪' },
];

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};

/** 7 day keys (Mon → Sun) for the week `offset` weeks from this one. */
export function weekDays(offset = 0): string[] {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => todayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
}

export function dayLabel(key: string): { short: string; long: string; date: string; isToday: boolean; isPast: boolean } {
  const d = fromKey(key);
  const today = todayKey();
  return {
    short: DOW[d.getDay()]!,
    long: key === today ? 'Today' : DOW_LONG[d.getDay()]!,
    date: `${MON[d.getMonth()]} ${d.getDate()}`,
    isToday: key === today,
    isPast: key < today,
  };
}

export function weekTitle(offset: number): string {
  if (offset === 0) return 'This week';
  if (offset === 1) return 'Next week';
  if (offset === -1) return 'Last week';
  const days = weekDays(offset);
  return `${dayLabel(days[0]!).date} – ${dayLabel(days[6]!).date}`;
}

/** Plan a recipe. Cookbook recipes are copied into the user's recipes first, so the plan never loses them. */
export function planRecipe(recipe: Recipe, date: string, slot: MealSlot): string {
  const own = isCatalogId(recipe.id) ? adoptCatalogRecipe(recipe.id) ?? recipe : recipe;
  return useApp.getState().addToPlan(own.id, own.title, date, slot);
}

/** Add everything the planned meals still need (not already in the kitchen) to the grocery list. */
export function addPlanToGroceries(entries: PlanEntry[]): { added: number; meals: number } {
  const st = useApp.getState();
  let added = 0;
  let meals = 0;
  for (const e of entries) {
    const r = findRecipe(e.recipeId);
    if (!r) continue;
    // Shop for the household size from the Magic Meal Plan answers, not the recipe's default servings.
    const people = st.planPrefs?.people;
    const k = people && r.servings ? people / r.servings : 1;
    const need = r.ingredients
      .filter((i) => i.name.trim() && !pantryHas(st.pantry, i.name))
      .map((i) => {
        if (k === 1 || i.qty == null) return i;
        const q = i.qty * k;
        // Things you buy whole (cloves, cans, fillets, eggs…) round up; measured amounts round to a quarter.
        const whole = !i.unit || /^(clove|cloves|can|cans|piece|pieces|fillet|fillets|slice|slices|head|heads|bunch|bunches|egg|eggs|pack|packs|jar|jars|large|medium|small|whole|stalk|stalks|sprig|sprigs)$/i.test(i.unit.trim());
        return { ...i, qty: whole ? Math.ceil(q - 0.05) : Math.round(q * 4) / 4 };
      });
    if (!need.length) continue;
    meals += 1;
    added += useApp.getState().addToGroceries(need, r.id);
  }
  return { added, meals };
}

const mainProtein = (r: Recipe) => {
  const p = r.ingredients.find((i) => isProtein(i.name));
  return p ? normalizeName(p.name).split(' ').pop() ?? '' : '';
};

/**
 * FridgeGenie plans the empty dinners of a week: own recipes and cookbook recipes for your eating style,
 * best kitchen matches first, nothing repeated from the last two weeks, and no same protein two nights running.
 */
export function autoPlanWeek(days: string[]): number {
  const st = useApp.getState();
  const today = todayKey();
  const empty = days.filter((d) => d >= today && !st.plan.some((e) => e.date === d && e.slot === 'dinner'));
  if (!empty.length) return 0;
  const recent = new Set(st.plan.filter((e) => e.date >= todayKey(new Date(Date.now() - 14 * 86400000))).map((e) => e.recipeId));
  const pool = [...st.recipes, ...catalogForDiets(useCatalog.getState().items, st.diets)]
    .filter((r, i, a) => a.findIndex((x) => x.title.toLowerCase() === r.title.toLowerCase()) === i)
    .filter((r) => !recent.has(r.id) && r.ingredients.length >= 3 && st.ratings?.[r.id] !== -1);
  const ranked = pool
    .map((r) => ({ r, score: matchRecipe(r, st.pantry).score + (st.recipes.includes(r) ? 0.25 : 0) + (st.ratings?.[r.id] === 1 ? 0.4 : 0) + Math.random() * 0.35 }))
    .sort((a, b) => b.score - a.score);
  let placed = 0;
  let lastProtein = '';
  const used = new Set<string>();
  for (const day of empty) {
    const pick = ranked.find(({ r }) => !used.has(r.id) && !recent.has(r.id) && (mainProtein(r) === '' || mainProtein(r) !== lastProtein))
      ?? ranked.find(({ r }) => !used.has(r.id));
    if (!pick) break;
    used.add(pick.r.id);
    lastProtein = mainProtein(pick.r);
    planRecipe(pick.r, day, 'dinner');
    placed += 1;
  }
  return placed;
}
