export type SourcePlatform = 'tiktok' | 'instagram' | 'facebook' | 'snapchat' | 'web' | 'photo' | 'genie';

/** Language imported / generated recipes are written in. */
export type RecipeLanguage = 'en' | 'ar' | 'es' | 'original';

/** Eating styles FridgeGenie cooks for. */
export type Diet =
  | 'carnivore' | 'keto' | 'atkins' | 'paleo' | 'mediterranean' | 'low-fat' | 'low-carb' | 'high-protein' | 'whole30'
  | 'vegan' | 'plant-based' | 'vegetarian' | 'pescatarian'
  | 'gluten-free' | 'dairy-free' | 'nut-free' | 'low-sugar' | 'low-sodium' | 'halal' | 'kosher';
export type StorageLocation = 'fridge' | 'freezer' | 'pantry';
export type Aisle = 'Produce' | 'Dairy' | 'Meat & Fish' | 'Pantry' | 'Frozen' | 'Other';

export interface Member {
  id: string;
  name: string;
  initials: string;
  color: string;
  isMe: boolean;
}

export interface PantryItem {
  id: string;
  name: string;
  emoji: string;
  quantity: string;
  location: StorageLocation;
  /** ISO date, or null when it doesn't really expire */
  expiresAt: string | null;
  addedAt: string;
  /** When the same ingredient was added more than once: each add, soonest expiry first. */
  lots?: PantryLot[];
}

/** One add of an ingredient (a carton of eggs, a bag of spinach) inside a merged Kitchen row. */
export interface PantryLot {
  quantity: string;
  expiresAt: string | null;
  addedAt: string;
  /** Where it came from, e.g. the grocery item it was checked off from. */
  src?: string;
}

export interface Ingredient {
  name: string;
  qty: number | null;
  unit: string;
}

export interface RecipeSource {
  platform: SourcePlatform;
  /** Link to the original post. We only ever store the link, never the creator's video. */
  url: string | null;
  creator: string | null;
}

export interface Recipe {
  id: string;
  title: string;
  image: string;
  servings: number;
  cookTime: number;
  ingredients: Ingredient[];
  steps: string[];
  source: RecipeSource;
  /** Set by the importer when it had to fill gaps the post didn't state (e.g. amounts). */
  note?: string;
  /** Per-serving nutrition estimate (kcal, grams; sodium in mg). */
  nutrition?: Nutrition | null;
  /** Illustrations for each step, filled in lazily by cooking mode. */
  stepImages?: (string | null)[];
  saved: boolean;
  importedAt: string | null;
  createdAt: string;
  /** Which meal it's for (Recipes → meal tiles, meal-plan suggestions). Guessed from the title when unset. */
  meal?: 'breakfast' | 'lunch' | 'dinner' | 'side' | 'snack' | 'dessert';
}

export interface GroceryItem {
  id: string;
  name: string;
  qty: number | null;
  unit: string;
  aisle: Aisle;
  addedBy: string;
  recipeIds: string[];
  checked: boolean;
  checkedAt: string | null;
}

export interface VoteSession {
  optionIds: string[];
  status: 'pending' | 'picked';
  pickedId: string | null;
  sentAt: string;
  /** Household member id + name of whoever asked (shared kitchens). */
  fromMemberId?: string | null;
  fromName?: string | null;
  /** Household member id + name of whoever picked. */
  pickedBy?: string | null;
  pickedByName?: string | null;
}

/** A recipe draft that hasn't been saved yet (from import or "type it in"). */
export type RecipeDraft = Omit<Recipe, 'id' | 'saved' | 'importedAt' | 'createdAt'>;

export interface DetectedItem {
  id: string;
  name: string;
  emoji: string;
  quantity: string;
  location: StorageLocation;
  expiresInDays: number | null;
}

/** Shared kitchen (you + partner), synced through the `household` server function. */
export interface HouseholdMember {
  memberId: string;
  name: string;
}
export interface SentRecipe {
  id: string;
  /** 'recipe' (default) or a 'pickup' request for grocery items. */
  type?: 'recipe' | 'pickup' | 'tonight' | 'tonight-ok';
  items?: string[];
  recipeId: string;
  title: string;
  from: string;
  fromMemberId: string;
  to: string | null;
  at: string;
}
export interface Household {
  code: string;
  token: string;
  /** This phone's member id inside the household. */
  memberId: string;
  members: HouseholdMember[];
  /** Server cursor: last change we've seen. */
  since: number;
  /** Last-synced JSON of every shared record, keyed "kind:id" — used to find local edits. */
  shadow: Record<string, string>;
  /** Recipes sent to the partner, waiting to go up with the next sync. */
  outbox: SentRecipe[];
}

/** Tonight's dinner decision, reset each day. */
export interface TonightPlan {
  /** Local day key, YYYY-MM-DD. */
  date: string;
  /** Locked-in recipe for tonight (null = still deciding). */
  recipeId: string | null;
  lockedBy: string | null;
  /** Partner's thumbs-up. */
  okBy: string | null;
  /** Recipes passed on today ("Not tonight"). */
  passes: string[];
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** One recipe placed on a day of the weekly meal plan (shared with the kitchen). */
export interface PlanEntry {
  id: string;
  /** Local day key, YYYY-MM-DD. */
  date: string;
  slot: MealSlot;
  recipeId: string;
  /** Snapshot so the plan still reads well if the recipe is removed. */
  title: string;
  addedBy: string;
  createdAt: string;
}

/** A user-made collection of recipes ("Weekend dinners", "Mom's recipes"). */
export interface Cookbook {
  id: string;
  name: string;
  emoji: string;
  recipeIds: string[];
  createdAt: string;
}

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  sodium?: number;
}
