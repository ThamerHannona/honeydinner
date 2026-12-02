import { describe, expect, test } from 'bun:test';
import { kitchenInsight, plainBuyName, INSIGHT_MIN_PANTRY } from '../src/lib/kitchen';
import { fallbackSamples, isSampleRecipe } from '../src/lib/sample-data';
import { createMockData } from '../src/lib/mock-data';

const ing = (name) => ({ name, qty: 1, unit: '' });
const recipe = (id, names) => ({ id, title: id, image: 'x', servings: 2, cookTime: 20, ingredients: names.map(ing), steps: ['a'], source: { platform: 'genie', url: null, creator: null }, saved: false, importedAt: null, createdAt: '' });
const item = (name) => ({ id: `p-${name}`, name, emoji: '', quantity: '1', location: 'fridge', expiresAt: null, addedAt: '' });
const pool = [
  recipe('omelette-a', ['large eggs', 'butter', 'salt']),
  recipe('omelette-b', ['large eggs', 'butter', 'pepper']),
  recipe('just-ribs', ['pork ribs', 'butter', 'salt']),
  recipe('pasta-a', ['spaghetti', 'large eggs', 'parmesan', 'bacon']),
];

describe('FridgeGenie buy tip', () => {
  test('stays quiet on an empty or nearly empty kitchen', () => {
    expect(kitchenInsight(pool, [], [])).toBeNull();
    expect(kitchenInsight(pool, [item('spaghetti'), item('parmesan')], [])).toBeNull();
    expect(INSIGHT_MIN_PANTRY).toBe(3);
  });
  test('ignores one-ingredient recipes and needs 2+ unlocks', () => {
    const t = kitchenInsight([recipe('one', ['pork ribs', 'salt']), recipe('two', ['quail', 'salt'])], [item('chicken'), item('b'), item('c')], []);
    expect(t).toBeNull();
  });
  test('names the item without size words and says dinners', () => {
    const pantry = [item('spaghetti'), item('parmesan'), item('bacon'), item('lemons')];
    const t = kitchenInsight([recipe('c1', ['spaghetti', 'large eggs', 'parmesan']), recipe('c2', ['bacon', 'large eggs', 'lemons']), recipe('c3', ['pork', 'sausages'])], pantry, []);
    expect(t?.buy).toBe('eggs');
    expect(t?.text).toContain('Grab eggs and 2 more dinners open up.');
  });
  test('plainBuyName strips size words', () => {
    expect(plainBuyName('large eggs')).toBe('eggs');
    expect(plainBuyName('small yellow onions')).toBe('yellow onions');
    expect(plainBuyName('extra-large shrimp')).toBe('shrimp');
    expect(plainBuyName('large')).toBe('large');
  });
});

describe('sample recipes', () => {
  test('new kitchens start with cookbook samples, no fake social attribution', () => {
    const { recipes } = createMockData();
    expect(recipes.length).toBe(2);
    for (const r of recipes) {
      expect(isSampleRecipe(r)).toBe(true);
      expect(r.source.platform).toBe('genie');
      expect(r.source.url).toBeNull();
      expect(r.ingredients.length).toBeGreaterThan(3);
    }
    expect(fallbackSamples()[0].saved).toBe(false);
  });
  test('saving a sample makes it the user\'s own', () => {
    expect(isSampleRecipe({ ...fallbackSamples()[0], saved: true })).toBe(false);
  });
});
