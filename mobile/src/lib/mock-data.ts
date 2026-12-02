import type { GroceryItem, Member, PantryItem, Recipe } from './types';
import { fallbackSamples } from './sample-data';

/** Fresh-kitchen defaults for new installs. (The old demo pantry, grocery list and fake TikTok/IG/Facebook
 * starter recipes are gone: new kitchens start with "Sample" recipes from the built-in cookbook.) */
export const MOCK_DATA_VERSION = 3;
export const ME_ID = 'm-me';
export const PARTNER_ID = 'm-partner';

/** Known seed recipe ids from earlier builds, stripped on migrate. */
export const SEED_RECIPE_IDS = [
  'r-garlic-chicken', 'r-tuscan-pasta', 'r-shrimp-rice', 'r-honey-salmon',
  'r-frittata', 'r-fajitas', 'r-chickpea-curry', 'r-beef-broccoli',
  'r-shakshuka', 'r-lemon-orzo', 'r-peanut-noodles', 'r-smash-tacos',
  'r-chicken-soup', 'r-meatballs',
] as const;

/**
 * The hard-coded starter cookbook that builds up to 73 gave every new kitchen. Existing users keep
 * these recipes (nothing is deleted); the list only lets "save your first own recipe" skip them.
 */
export const STARTER_RECIPE_IDS = [
  'r-garlic-chicken',
  'r-tuscan-pasta',
  'r-honey-salmon',
  'r-chickpea-curry',
  'r-smash-tacos',
  'r-chicken-soup',
] as const;

export const seedMembers: Member[] = [
  { id: ME_ID, name: 'You', initials: 'Y', color: '#2E9E5B', isMe: true },
];

/** Sample recipes for a new (or emptied) kitchen. Once the cookbook loads they're re-picked for the user's eating styles. */
export const starterRecipes = (): Recipe[] => fallbackSamples();

/** Fresh kitchen for new installs: one member, no demo pantry/list, a couple of sample recipes. */
export const createMockData = () => ({
  members: seedMembers.map((member) => ({ ...member })),
  pantry: [] as PantryItem[],
  recipes: starterRecipes(),
  groceries: [] as GroceryItem[],
});
