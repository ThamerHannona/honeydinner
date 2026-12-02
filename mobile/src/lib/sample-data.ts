import type { Recipe } from './types';

/**
 * Sample recipes: what a brand-new kitchen starts with. They come from the built-in cookbook
 * (never a fake TikTok/Instagram post) and wear a "Sample" badge until the user saves one.
 * These two are the offline fallback; once the cookbook has loaded, samples are re-picked to
 * match the user's eating styles (see samples.ts).
 */
export const SAMPLE_PREFIX = 'sample-';

/** An unsaved sample recipe. Saving one makes it the user's own. */
export const isSampleRecipe = (r: Pick<Recipe, 'id' | 'saved'>) => r.id.startsWith(SAMPLE_PREFIX) && !r.saved;

export const SAMPLE_SOURCE = { platform: 'genie', url: null, creator: 'Honey, Dinner? cookbook' } as const;

interface SampleSeed {
  catalogId: string;
  title: string;
  image: string;
  servings: number;
  cookTime: number;
  ingredients: Recipe['ingredients'];
  steps: string[];
  nutrition: NonNullable<Recipe['nutrition']>;
}

const SEEDS: SampleSeed[] = [
  {
    "catalogId": "c2-high-protein-herbed-greek-yogurt-chicken-skillet",
    "title": "Herbed Greek Yogurt Chicken Skillet",
    "image": "https://rzacuyrcbujcnkpoktyg.supabase.co/storage/v1/object/public/step-images/026f64bb2803d9ccaa214c4df5408f04ae99d36c.jpg",
    "servings": 4,
    "cookTime": 30,
    "ingredients": [
      {
        "qty": 700,
        "name": "chicken breast",
        "unit": "g"
      },
      {
        "qty": 1,
        "name": "Greek yogurt (2% or nonfat)",
        "unit": "cup"
      },
      {
        "qty": 1,
        "name": "lemon",
        "unit": ""
      },
      {
        "qty": 3,
        "name": "garlic",
        "unit": "clove"
      },
      {
        "qty": 1,
        "name": "olive oil",
        "unit": "tbsp"
      },
      {
        "qty": 2,
        "name": "fresh dill",
        "unit": "tbsp"
      },
      {
        "qty": 2,
        "name": "fresh parsley",
        "unit": "tbsp"
      },
      {
        "qty": 1,
        "name": "salt",
        "unit": "tsp"
      },
      {
        "qty": 0.5,
        "name": "black pepper",
        "unit": "tsp"
      }
    ],
    "steps": [
      "Season chicken with salt and pepper.",
      "Heat olive oil in a large skillet over medium-high; sear chicken 4-5 minutes per side.",
      "Reduce to medium-low; add minced garlic and sauté 1 minute.",
      "In a bowl, mix Greek yogurt, zest and juice of lemon, dill, and parsley.",
      "Pour yogurt sauce into skillet, scraping up browned bits.",
      "Simmer gently 5 minutes until chicken is just cooked through and sauce thickens.",
      "Serve garnished with extra herbs."
    ],
    "nutrition": {
      "fat": 5,
      "carbs": 4,
      "fiber": 1,
      "sugar": 2,
      "sodium": 870,
      "protein": 46,
      "calories": 270
    }
  },
  {
    "catalogId": "c2-high-protein-spanish-garlicky-shrimp-and-white-bean-skillet",
    "title": "Spanish Garlicky Shrimp and White Bean Skillet",
    "image": "https://rzacuyrcbujcnkpoktyg.supabase.co/storage/v1/object/public/step-images/640e700c3dac9398874fc04bfa22b099ea01aef5.jpg",
    "servings": 4,
    "cookTime": 30,
    "ingredients": [
      {
        "qty": 600,
        "name": "large shrimp",
        "unit": "g"
      },
      {
        "qty": 2,
        "name": "canned white beans",
        "unit": "can"
      },
      {
        "qty": 5,
        "name": "garlic",
        "unit": "clove"
      },
      {
        "qty": 1,
        "name": "smoked paprika",
        "unit": "tsp"
      },
      {
        "qty": 3,
        "name": "olive oil",
        "unit": "tbsp"
      },
      {
        "qty": 1,
        "name": "lemon",
        "unit": ""
      },
      {
        "qty": 0.25,
        "name": "flat-leaf parsley",
        "unit": "cup"
      }
    ],
    "steps": [
      "Pat shrimp dry, season with salt and pepper.",
      "Heat oil in skillet over medium; add sliced garlic and paprika, cook 1 minute to bloom.",
      "Add shrimp, sear 2 minutes per side until just opaque; remove to plate.",
      "Add drained beans to skillet, toss in garlic oil and warm through.",
      "Return shrimp, squeeze over lemon, and toss with chopped parsley.",
      "Serve warm from the skillet."
    ],
    "nutrition": {
      "fat": 15,
      "carbs": 22,
      "fiber": 8,
      "sugar": 2,
      "sodium": 600,
      "protein": 38,
      "calories": 370
    }
  }
];

/** Neutral, quick, high-protein dinners for people who haven't picked an eating style. */
export const fallbackSamples = (): Recipe[] =>
  SEEDS.map((s) => ({
    id: SAMPLE_PREFIX + s.catalogId,
    title: s.title,
    image: s.image,
    servings: s.servings,
    cookTime: s.cookTime,
    ingredients: s.ingredients.map((i) => ({ ...i })),
    steps: [...s.steps],
    nutrition: s.nutrition,
    source: { ...SAMPLE_SOURCE },
    saved: false,
    importedAt: null,
    createdAt: new Date().toISOString(),
  }));
