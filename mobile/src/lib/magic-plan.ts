/**
 * Magic Meal Plan: answers from the setup questions → a full week of dinners in a second,
 * picked locally from your recipes + the cookbook (no AI cost), ranked for your kitchen.
 */
import { catalogForDiets, useCatalog } from './catalog';
import { isProtein, matchRecipe, normalizeName, todayKey } from './kitchen';
import { useApp } from './store';
import type { Recipe } from './types';

export type StoreId = 'instacart' | 'walmart' | 'kroger' | 'costco' | 'target' | 'wholefoods' | 'other';
export type MealType = 'quick' | 'family' | 'comfort' | 'fakeaway' | 'protein' | 'batch' | 'lowcal' | 'gut';
export type Allergy = 'gluten' | 'dairy' | 'peanut' | 'treenut' | 'egg' | 'shellfish' | 'fish' | 'soy' | 'sesame';
export type ProteinPick = 'beef' | 'chicken' | 'pork' | 'fish' | 'seafood' | 'lamb' | 'turkey' | 'legumes' | 'tofu' | 'eggs';
export type Cuisine = 'italian' | 'mexican' | 'chinese' | 'japanese' | 'indian' | 'thai' | 'korean' | 'mediterranean' | 'middleeastern' | 'american' | 'french' | 'greek';
export type Appliance = 'oven' | 'stove' | 'microwave' | 'airfryer' | 'slowcooker' | 'instantpot' | 'grill' | 'blender' | 'ricecooker';

export interface PlanPrefs {
  stores: StoreId[];
  people: number;
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  budget: number;
  mealTypes: MealType[];
  allergies: Allergy[];
  proteins: ProteinPick[];
  cuisines: Cuisine[];
  appliances: Appliance[];
}

export const DEFAULT_PREFS: PlanPrefs = { stores: [], people: 2, days: [1, 2, 3, 4, 5], budget: 150, mealTypes: [], allergies: [], proteins: [], cuisines: [], appliances: ['oven', 'stove', 'microwave'] };

const ALLERGY_RE: Record<Allergy, RegExp> = {
  gluten: /\b(flour|bread|breadcrumbs?|panko|pasta|spaghetti|penne|noodles?|couscous|barley|wheat|soy sauce|tortillas?|pita|naan|buns?|crackers?)\b/i,
  dairy: /\b(milk|butter|cheese|parmesan|cheddar|mozzarella|feta|cream|yogurt|yoghurt|ghee|ricotta)\b/i,
  peanut: /\bpeanuts?\b|peanut butter/i,
  treenut: /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|pine nuts|macadamia)\b/i,
  egg: /\beggs?\b|mayonnaise|\bmayo\b/i,
  shellfish: /\b(shrimp|prawns?|crab|lobster|scallops?|mussels?|clams?|oysters?)\b/i,
  fish: /\b(salmon|tuna|cod|tilapia|halibut|sardines?|anchov\w*|fish|trout|mackerel|swordfish|sea bass)\b/i,
  soy: /\b(soy|tofu|tempeh|edamame|miso)\b/i,
  sesame: /\bsesame|tahini\b/i,
};
const ALLERGY_OK: Partial<Record<Allergy, RegExp>> = {
  gluten: /gluten-free|rice noodles|corn tortillas?|almond flour|coconut flour|tamari|cauliflower/i,
  dairy: /coconut (milk|cream|yogurt)|almond milk|oat milk|dairy-free|vegan (butter|cheese)|peanut butter|nut butter/i,
};

const PROTEIN_RE: Record<ProteinPick, RegExp> = {
  beef: /\b(beef|steak|brisket|short ribs?|sirloin|ribeye|picanha|oxtail|veal)\b/i,
  chicken: /\bchicken\b/i,
  pork: /\b(pork|bacon|ham|sausage|chorizo|prosciutto|pancetta)\b/i,
  fish: ALLERGY_RE.fish,
  seafood: ALLERGY_RE.shellfish,
  lamb: /\blamb\b/i,
  turkey: /\bturkey\b/i,
  legumes: /\b(beans?|lentils?|chickpeas?|black beans|kidney beans)\b/i,
  tofu: /\b(tofu|tempeh)\b/i,
  eggs: /\beggs?\b/i,
};

const CUISINE_RE: Record<Cuisine, RegExp> = {
  italian: /\b(italian|pasta|risotto|lasagna|parmesan|marinara|pesto|carbonara|bolognese|gnocchi|piccata|marsala|caprese|osso buco|tuscan)\b/i,
  mexican: /\b(mexican|taco|tacos|burrito|enchilada|fajita|quesadilla|salsa|carnitas|tinga|pozole|chipotle|tex-mex)\b/i,
  chinese: /\b(chinese|stir[- ]fry|kung pao|lo mein|chow mein|fried rice|szechuan|sichuan|general tso|orange chicken|mapo|char siu)\b/i,
  japanese: /\b(japanese|teriyaki|miso|ramen|udon|katsu|sushi|yakitori|donburi|tonkatsu)\b/i,
  indian: /\b(indian|curry|tikka|masala|korma|dal|biryani|tandoori|vindaloo|saag|paneer)\b/i,
  thai: /\b(thai|pad thai|green curry|red curry|basil chicken|larb|tom yum|satay)\b/i,
  korean: /\b(korean|bulgogi|bibimbap|gochujang|kimchi|galbi|japchae)\b/i,
  mediterranean: /\b(mediterranean|olive|hummus|lemon herb|za'?atar)\b/i,
  middleeastern: /\b(middle eastern|shawarma|kofta|falafel|tahini|kebab|kabob|shakshuka|maqluba|kibbeh)\b/i,
  american: /\b(burger|bbq|barbecue|meatloaf|mac and cheese|pot roast|sloppy|chili|fried chicken|wings|casserole)\b/i,
  french: /\b(french|coq au vin|ratatouille|provencal|bourguignon|béarnaise|bearnaise|confit|niçoise|nicoise)\b/i,
  greek: /\b(greek|souvlaki|gyro|moussaka|tzatziki|spanakopita|feta)\b/i,
};

const APPLIANCE_RE: Partial<Record<Appliance, RegExp>> = {
  oven: /\b(oven|bake|baked|roast|roasted|broil)\b/i,
  airfryer: /air[- ]?fry/i,
  slowcooker: /slow[- ]?cook|crock[- ]?pot/i,
  instantpot: /instant pot|pressure cook/i,
  grill: /\bgrill(ed|ing)?\b/i,
  blender: /\bblend(er)?\b/i,
  ricecooker: /rice cooker/i,
};

const PRICEY = /\b(steak|ribeye|filet|tenderloin|salmon|shrimp|prawns?|scallops?|lobster|crab|lamb|duck|halibut|swordfish|picanha|short ribs?|prosciutto|pine nuts)\b/i;
const CHEAP = /\b(chicken thighs?|ground beef|ground turkey|beans?|lentils?|chickpeas?|eggs?|rice|pasta|potatoes?|tofu|cabbage)\b/i;
const FAKEAWAY = /\b(burger|pizza|fried rice|tikka|teriyaki|orange chicken|tacos?|burrito|lo mein|pad thai|wings|kebab|shawarma|katsu|general tso|sweet and sour)\b/i;
const FAMILY = /\b(spaghetti|meatballs?|tacos?|lasagna|casserole|chicken|mac|meatloaf|pot pie|fajitas?|sheet pan|chili|burgers?)\b/i;
const COMFORT = /\b(stew|soup|braise|casserole|chili|roast|pot pie|curry|gratin|bake)\b/i;

const text = (r: Recipe) => `${r.title} ${r.ingredients.map((i) => i.name).join(' ')} ${r.steps.join(' ')}`;
const ingText = (r: Recipe) => r.ingredients.map((i) => i.name).join(' | ');

export function breaksAllergy(r: Recipe, allergies: Allergy[]): boolean {
  return allergies.some((a) => r.ingredients.some((i) => ALLERGY_RE[a].test(i.name) && !(ALLERGY_OK[a]?.test(i.name))));
}

function needsMissingAppliance(r: Recipe, have: Appliance[]): boolean {
  const steps = r.steps.join(' ');
  for (const [a, re] of Object.entries(APPLIANCE_RE) as [Appliance, RegExp][]) {
    if (!have.includes(a) && re.test(steps)) {
      // Oven recipes can usually be done another way only if an air fryer is there.
      if (a === 'oven' && have.includes('airfryer')) continue;
      return true;
    }
  }
  return false;
}

export function mainProteinOf(r: Recipe): ProteinPick | null {
  const ing = ingText(r);
  for (const p of ['beef', 'chicken', 'pork', 'lamb', 'turkey', 'seafood', 'fish', 'tofu', 'legumes', 'eggs'] as ProteinPick[]) if (PROTEIN_RE[p].test(ing)) return p;
  return null;
}
export function cuisineOf(r: Recipe): Cuisine | null {
  const t = `${r.title} ${ingText(r)}`;
  for (const c of Object.keys(CUISINE_RE) as Cuisine[]) if (CUISINE_RE[c].test(t)) return c;
  return null;
}

function score(r: Recipe, prefs: PlanPrefs, pantry: ReturnType<typeof useApp.getState>['pantry'], own: boolean): number {
  const m = matchRecipe(r, pantry);
  let s = m.score * 0.6 + (own ? 0.35 : 0);
  const p = mainProteinOf(r);
  if (prefs.proteins.length) s += p && prefs.proteins.includes(p) ? 0.7 : p ? -0.5 : -0.1;
  const c = cuisineOf(r);
  if (prefs.cuisines.length) s += c && prefs.cuisines.includes(c) ? 0.55 : -0.05;
  const t = text(r);
  const n = r.nutrition;
  for (const mt of prefs.mealTypes) {
    if (mt === 'quick' && r.cookTime <= 30) s += 0.45;
    if (mt === 'protein' && (n ? n.protein >= 30 : !!p && p !== 'legumes')) s += 0.45;
    if (mt === 'lowcal' && n && n.calories <= 500) s += 0.45;
    if (mt === 'gut' && n && (n.fiber ?? 0) >= 6) s += 0.4;
    if (mt === 'fakeaway' && FAKEAWAY.test(r.title)) s += 0.5;
    if (mt === 'family' && FAMILY.test(r.title)) s += 0.4;
    if (mt === 'comfort' && COMFORT.test(t)) s += 0.4;
    if (mt === 'batch' && (r.servings >= 6 || /stew|chili|soup|curry|casserole|bake|braise/i.test(r.title))) s += 0.4;
  }
  // Budget per person per dinner. Under ~$6 leans on thrifty proteins; over ~$15 doesn't care.
  const perMeal = prefs.budget / Math.max(1, prefs.people) / Math.max(1, prefs.days.length);
  if (perMeal < 9) { if (PRICEY.test(ingText(r))) s -= perMeal < 6 ? 0.8 : 0.4; if (CHEAP.test(ingText(r))) s += 0.2; }
  return s;
}

/** Next date (today or later, within 7 days) for each chosen weekday, in order. */
export function upcomingDates(days: number[]): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (days.includes(d.getDay())) out.push(todayKey(d));
  }
  return out;
}

export function candidatePool(prefs: PlanPrefs): Recipe[] {
  const st = useApp.getState();
  const seen = new Set<string>();
  return [...st.recipes, ...catalogForDiets(useCatalog.getState().items, st.diets)].filter((r) => {
    const k = normalizeName(r.title);
    if (seen.has(k)) return false;
    seen.add(k);
    return st.ratings?.[r.id] !== -1 && r.ingredients.length >= 3 && r.steps.length >= 2 && !breaksAllergy(r, prefs.allergies) && !needsMissingAppliance(r, prefs.appliances);
  });
}

/** Build the week: best scores first, never the same protein or cuisine two nights running, nothing repeated. */
export function buildMagicWeek(prefs: PlanPrefs, exclude: Set<string> = new Set()): { date: string; recipe: Recipe }[] {
  const st = useApp.getState();
  const own = new Set(st.recipes.map((r) => r.id));
  const recent = new Set(st.plan.filter((e) => e.date >= todayKey(new Date(Date.now() - 14 * 86400000))).map((e) => e.recipeId));
  const ranked = candidatePool(prefs)
    .filter((r) => !exclude.has(r.id))
    .map((r) => ({ r, s: score(r, prefs, st.pantry, own.has(r.id)) + (st.ratings?.[r.id] === 1 ? 0.6 : 0) - (recent.has(r.id) ? 0.6 : 0) + Math.random() * 0.3 }))
    .sort((a, b) => b.s - a.s);
  const used = new Set<string>();
  const out: { date: string; recipe: Recipe }[] = [];
  let lastP: string | null = null;
  let lastC: string | null = null;
  for (const date of upcomingDates(prefs.days)) {
    const pick = ranked.find(({ r }) => !used.has(r.id) && (mainProteinOf(r) ?? 'x') !== lastP && (cuisineOf(r) ?? 'y') !== lastC)
      ?? ranked.find(({ r }) => !used.has(r.id));
    if (!pick) break;
    used.add(pick.r.id);
    lastP = mainProteinOf(pick.r);
    lastC = cuisineOf(pick.r);
    out.push({ date, recipe: pick.r });
  }
  return out;
}

/** Next-best swap for one night that isn't already in the week. */
export function swapFor(prefs: PlanPrefs, week: { recipe: Recipe }[], index: number, tried: Set<string>): Recipe | null {
  const st = useApp.getState();
  const own = new Set(st.recipes.map((r) => r.id));
  const inWeek = new Set(week.map((w) => w.recipe.id));
  const prev = week[index - 1]?.recipe;
  const next = week[index + 1]?.recipe;
  const avoidP = new Set([prev && mainProteinOf(prev), next && mainProteinOf(next)].filter(Boolean));
  const ranked = candidatePool(prefs)
    .filter((r) => !inWeek.has(r.id) && !tried.has(r.id))
    .map((r) => ({ r, s: score(r, prefs, st.pantry, own.has(r.id)) + (st.ratings?.[r.id] === 1 ? 0.5 : 0) - (avoidP.has(mainProteinOf(r)) ? 0.5 : 0) + Math.random() * 0.4 }))
    .sort((a, b) => b.s - a.s);
  return ranked[0]?.r ?? null;
}

export const isProteinName = isProtein;
