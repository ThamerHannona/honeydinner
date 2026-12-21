import { findRecipe } from '@/lib/catalog';
import { useApp } from '@/lib/store';
import type { Diet, PantryItem, RecipeDraft } from '@/lib/types';
import { plusErrorFromResponse, plusHeaders } from '@/lib/plus';

export interface GenieIdea {
  title: string;
  blurb: string;
  servings: number;
  cookTime: number;
  tags: string[];
  uses: string[];
  /** Per-serving estimate from FridgeGenie. */
  macros?: { calories: number; protein: number; carbs: number; fat: number } | null;
  ingredients: { name: string; qty: number | null; unit: string; have: boolean }[];
  steps: string[];
}

export const DIETS: { id: Diet; label: string; emoji: string }[] = [
  { id: 'keto', label: 'Keto', emoji: '🥑' },
  { id: 'carnivore', label: 'Carnivore', emoji: '🥩' },
  { id: 'mediterranean', label: 'Mediterranean', emoji: '🫒' },
  { id: 'paleo', label: 'Paleo', emoji: '🍖' },
  { id: 'atkins', label: 'Atkins', emoji: '🥓' },
  { id: 'low-carb', label: 'Low-carb', emoji: '🥦' },
  { id: 'high-protein', label: 'High-protein', emoji: '💪' },
  { id: 'low-fat', label: 'Low-fat', emoji: '🥗' },
  { id: 'whole30', label: 'Whole30', emoji: '🍠' },
  { id: 'vegan', label: 'Vegan', emoji: '🌿' },
  { id: 'plant-based', label: 'Plant-based', emoji: '🌱' },
  { id: 'vegetarian', label: 'Vegetarian', emoji: '🥚' },
  { id: 'pescatarian', label: 'Pescatarian', emoji: '🐟' },
  { id: 'gluten-free', label: 'Gluten-free', emoji: '🌾' },
  { id: 'dairy-free', label: 'Dairy-free', emoji: '🥛' },
  { id: 'nut-free', label: 'Nut-free', emoji: '🥜' },
  { id: 'low-sugar', label: 'Low-sugar', emoji: '🍬' },
  { id: 'low-sodium', label: 'Low-sodium', emoji: '🧂' },
  { id: 'halal', label: 'Halal', emoji: '☪️' },
  { id: 'kosher', label: 'Kosher', emoji: '✡️' },
];

const base = () => process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const headers = () => {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` };
};

/** Titles this household rated after cooking, newest first. */
function tasteMemory(): { loved: string[]; disliked: string[] } {
  const st = useApp.getState();
  const title = (id: string) => st.recipes.find((r) => r.id === id)?.title ?? findRecipe(id)?.title ?? '';
  const ids = Object.keys(st.ratings ?? {});
  return {
    loved: ids.filter((id) => st.ratings[id] === 1).map(title).filter(Boolean).slice(-12),
    disliked: ids.filter((id) => st.ratings[id] === -1).map(title).filter(Boolean).slice(-12),
  };
}

const daysLeft = (iso: string | null) => (iso ? Math.round((new Date(iso).getTime() - Date.now()) / 86400000) : null);

export async function askGenieForRecipes(opts: { diets: Diet[]; pantry: PantryItem[]; servings: number; avoid: string[]; mood?: string; lang?: string; onboarding?: boolean; must?: string[]; only?: boolean; request?: string; macros?: { proteinMin?: number; carbsMax?: number; caloriesMax?: number; fatMax?: number } }): Promise<GenieIdea[]> {
  const res = await fetch(`${base()}/functions/v1/genie-recipes`, {
    method: 'POST',
    headers: plusHeaders(headers()),
    body: JSON.stringify({
      onboarding: !!opts.onboarding,
      must: opts.must ?? [],
      only: !!opts.only,
      request: [opts.request ?? '', (() => {
        const a = useApp.getState().planPrefs?.allergies ?? [];
        return a.length ? `Allergies in this household (never use these, not even as a garnish): ${a.join(', ')}.` : '';
      })()].filter(Boolean).join(' '),
      macros: opts.macros ?? {},
      ...tasteMemory(),
      diets: opts.diets,
      servings: opts.servings,
      avoid: opts.avoid.slice(0, 50),
      mood: opts.mood ?? '',
      lang: opts.lang ?? 'en',
      pantry: opts.pantry.map((p) => ({ name: p.name, location: p.location, daysLeft: daysLeft(p.expiresAt) })),
    }),
  });
  const json = (await res.json().catch(() => null)) as { recipes?: GenieIdea[]; error?: string } | null;
  const plusErr = plusErrorFromResponse(res.status, json, 'genie');
  if (plusErr) throw plusErr;
  if (!res.ok || !json?.recipes?.length) throw new Error(json?.error ?? 'FridgeGenie is stuck. Try again.');
  return json.recipes;
}

/** Shown while FridgeGenie draws the real dish photo: an empty plate, never a photo of some other dish. */
export const GENIE_PLACEHOLDER = 'https://rzacuyrcbujcnkpoktyg.supabase.co/storage/v1/object/public/step-images/app/genie-plating-v1.png';
/** The old stock salad photo older builds used as a stand-in. Treated as "no photo yet". */
export const LEGACY_PLACEHOLDER = 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=900&q=80&auto=format&fit=crop';
export const isPlaceholderPhoto = (url?: string | null) => !url || url === GENIE_PLACEHOLDER || url.includes('photo-1490645935967-10de6ba17061');

export function ideaToDraft(idea: GenieIdea, photo?: string | null): RecipeDraft {
  return {
    title: idea.title,
    image: photo || GENIE_PLACEHOLDER,
    servings: idea.servings,
    cookTime: idea.cookTime,
    ingredients: idea.ingredients.map(({ name, qty, unit }) => ({ name, qty, unit })),
    steps: idea.steps,
    source: { platform: 'genie', url: null, creator: 'FridgeGenie' },
    nutrition: idea.macros && idea.macros.calories ? { calories: idea.macros.calories, protein: idea.macros.protein, carbs: idea.macros.carbs, fat: idea.macros.fat } : null,
    note: idea.macros && idea.macros.calories ? `${idea.blurb} Per serving (est.): ${idea.macros.calories} cal · ${idea.macros.protein}g protein · ${idea.macros.carbs}g carbs · ${idea.macros.fat}g fat.` : idea.blurb,
  };
}

/** Ask the step-image function for a photo of the finished dish. */
export async function dishPhoto(idea: { title: string; ingredients: { name: string }[] }): Promise<string | null> {
  try {
    const res = await fetch(`${base()}/functions/v1/step-image`, {
      method: 'POST',
      headers: plusHeaders(headers()),
      body: JSON.stringify({
        title: idea.title,
        cover: true,
        step: 'The finished dish, beautifully plated on a ceramic plate, ready to serve.',
        ingredients: idea.ingredients.map((i) => i.name).slice(0, 12),
      }),
    });
    const json = (await res.json().catch(() => null)) as { url?: string } | null;
    return json?.url ?? null;
  } catch {
    return null;
  }
}
