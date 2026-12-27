import { router } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { BookOpen, CalendarDays, ChefHat, Heart, List, Receipt, Refrigerator, Share2, Sparkles } from 'lucide-react-native';

/** Step-by-step "how to" guides. Each card is one short instruction with a small mock of the
 *  thing to tap, so people see exactly what to look for. */

export type GuidePhoto = 'receipt' | 'cook' | 'unpack' | 'groceries' | 'fridge' | 'dinner';

export const GUIDE_PHOTOS: Record<GuidePhoto, number> = {
  receipt: require('../../assets/guides/receipt.jpg'),
  cook: require('../../assets/guides/cook.jpg'),
  unpack: require('../../assets/guides/unpack.jpg'),
  groceries: require('../../assets/guides/groceries.jpg'),
  fridge: require('../../assets/guides/fridge.jpg'),
  dinner: require('../../assets/guides/dinner.jpg'),
};

export interface GuideStep {
  title: string;
  body: string;
  /** The button to look for in the app, shown as a black pill with a tapping finger. */
  look?: string;
  icon: LucideIcon;
  /** Real-life photo behind the step. */
  photo: GuidePhoto;
  /** Small app-style card on the photo: an emoji and a short line, like a notification. */
  chip?: { emoji: string; title: string; sub?: string };
}

export interface Guide {
  id: string;
  title: string;
  /** One line under the title in the list. */
  blurb: string;
  icon: LucideIcon;
  minutes: string;
  steps: GuideStep[];
  cta: { label: string; go: () => void };
}

export const GUIDES: Guide[] = [
  {
    id: 'share',
    title: 'Save a recipe from TikTok or Instagram',
    blurb: 'Turn any recipe video into a real recipe.',
    icon: Share2,
    minutes: '30 sec',
    steps: [
      { title: 'Find a recipe video', body: 'On TikTok or Instagram, open any cooking video you like.', icon: Share2, photo: 'groceries', chip: { emoji: '📱', title: 'Scrolling TikTok', sub: 'That pasta looks good…' } },
      { title: 'Tap Share', body: 'Tap the Share arrow on the video. On Instagram it’s the paper airplane.', look: 'Share', icon: Share2, photo: 'groceries' },
      { title: 'Pick Honey, Dinner?', body: 'Choose Honey, Dinner? from the apps. Don’t see it? Scroll right and tap More, then turn it on.', look: 'Honey, Dinner?', icon: Sparkles, photo: 'groceries' },
      { title: 'That’s it!', body: 'In a few seconds it’s a full recipe with ingredients and steps, saved in Recipes.', icon: BookOpen, photo: 'cook', chip: { emoji: '✅', title: 'Recipe saved', sub: 'Ingredients and steps, ready to cook' } },
    ],
    cta: { label: 'Watch how', go: () => router.push('/how-to-share') },
  },
  {
    id: 'receipt',
    title: 'Scan a grocery receipt',
    blurb: 'Everything you bought goes into your kitchen.',
    icon: Receipt,
    minutes: '20 sec',
    steps: [
      { title: 'After you shop', body: 'Grab your paper receipt. Flatten it on the counter in good light.', icon: Receipt, photo: 'unpack', chip: { emoji: '🧾', title: 'Back from the store', sub: 'Keep the receipt handy' } },
      { title: 'Tap +, then Scan a receipt', body: 'Tap the honey + button at the bottom, then Scan a receipt.', look: '+  →  Scan a receipt', icon: Receipt, photo: 'receipt' },
      { title: 'Snap the whole receipt', body: 'Fit the entire receipt in the frame and take the photo. Long receipt? Fold it in half.', icon: Receipt, photo: 'receipt', chip: { emoji: '📸', title: 'Fit it all in the frame', sub: 'Long receipt? Fold it in half' } },
      { title: 'Check the list and save', body: 'Remove anything that isn’t food, then tap Add items to kitchen. Your kitchen fills up, with use-by dates.', look: 'Add items to kitchen', icon: Refrigerator, photo: 'unpack', chip: { emoji: '🥬', title: '18 items found', sub: 'Spinach · Lemons · Feta · +15' } },
    ],
    cta: { label: 'Scan a receipt', go: () => router.push({ pathname: '/scan', params: { mode: 'receipt' } }) },
  },
  {
    id: 'fridge',
    title: 'Scan your fridge',
    blurb: 'One photo and FridgeGenie knows what you have.',
    icon: Refrigerator,
    minutes: '20 sec',
    steps: [
      { title: 'Open your fridge', body: 'Stand back a little so all the shelves are in view.', icon: Refrigerator, photo: 'fridge', chip: { emoji: '🧊', title: 'Fridge open', sub: 'Stand back so every shelf shows' } },
      { title: 'Tap +, then Snap the fridge', body: 'Tap the honey + button, then Snap the fridge.', look: '+  →  Snap the fridge', icon: Refrigerator, photo: 'fridge' },
      { title: 'Take one clear photo', body: 'One wide photo is enough. Do the pantry or freezer next if you like.', icon: Refrigerator, photo: 'fridge', chip: { emoji: '📸', title: 'One wide photo', sub: 'Pantry and freezer too, if you like' } },
      { title: 'Check and save', body: 'Fix anything FridgeGenie got wrong, then tap Add items to kitchen. Now “What can I make?” uses what you really have.', look: 'Add items to kitchen', icon: Sparkles, photo: 'fridge', chip: { emoji: '✨', title: '12 items found', sub: 'Eggs · Yogurt · Carrots · +9' } },
    ],
    cta: { label: 'Scan my fridge', go: () => router.push({ pathname: '/scan', params: { mode: 'fridge' } }) },
  },
  {
    id: 'genie',
    title: 'Ask “What can I make?”',
    blurb: 'Dinner ideas from what’s already in your kitchen.',
    icon: Sparkles,
    minutes: '15 sec',
    steps: [
      { title: 'Tap What can I make?', body: 'It’s the tile with FridgeGenie on the Tonight screen.', look: 'What can I make?', icon: Sparkles, photo: 'fridge' },
      { title: 'Use things up first', body: 'FridgeGenie starts with what’s about to go bad, so less food gets thrown out.', icon: Refrigerator, photo: 'unpack', chip: { emoji: '⏰', title: 'Spinach expires tomorrow', sub: '3 dinners use it up' } },
      { title: 'Pick a dinner', body: 'Each idea shows what you have and what’s missing. Tap one to open the full recipe.', icon: BookOpen, photo: 'cook', chip: { emoji: '🍳', title: 'You have 7 of 9', sub: 'Just grab feta and a lemon' } },
    ],
    cta: { label: 'What can I make?', go: () => router.push('/genie-chef') },
  },
  {
    id: 'plan',
    title: 'Plan your week',
    blurb: 'Dinner for every night, and a list to match.',
    icon: CalendarDays,
    minutes: '1 min',
    steps: [
      { title: 'Open This week', body: 'On Tonight, tap the This week tile with the little day bars.', look: 'This week', icon: CalendarDays, photo: 'groceries' },
      { title: 'Fill the open nights', body: 'Tap Fill and FridgeGenie picks dinners for you. Or tap Add dinner on any day to choose yourself.', look: 'Fill', icon: Sparkles, photo: 'unpack' },
      { title: 'Turn on Auto-Plan', body: 'Flip Auto-Plan on and FridgeGenie plans the whole week for you every Sunday.', look: 'Auto-Plan', icon: CalendarDays, photo: 'dinner' },
      { title: 'Add it to your list', body: 'Tap “Add meals to my list” and everything you’re missing goes on your grocery list.', look: 'Add meals to my list', icon: List, photo: 'groceries' },
    ],
    cta: { label: 'Plan my week', go: () => router.push('/plan') },
  },
  {
    id: 'list',
    title: 'Use the shared grocery list',
    blurb: 'One list for both of you, sorted by aisle.',
    icon: List,
    minutes: '30 sec',
    steps: [
      { title: 'It fills itself', body: 'Anything your recipes and meal plan need lands on the List tab, sorted by aisle.', look: 'List', icon: List, photo: 'groceries', chip: { emoji: '🛒', title: '16 things to get', sub: 'Sorted by aisle' } },
      { title: 'Add your own items', body: 'Type in the Add an item bar for anything else, like paper towels.', look: 'Add an item…', icon: List, photo: 'unpack' },
      { title: 'At the store', body: 'Tap I’m at the store and check things off. What you buy moves into your kitchen.', look: 'I’m at the store', icon: Refrigerator, photo: 'groceries' },
      { title: 'Share or send it', body: 'Text the list to anyone, or send it to your Kroger cart.', look: 'Text the list', icon: Share2, photo: 'groceries' },
    ],
    cta: { label: 'Open my list', go: () => router.push('/(tabs)/groceries') },
  },
  {
    id: 'cook',
    title: 'Cook step by step',
    blurb: 'Big steps, timers, and it reads them to you.',
    icon: ChefHat,
    minutes: '20 sec',
    steps: [
      { title: 'Open any recipe', body: 'Tap a recipe in Recipes, or Let’s make this on Tonight.', icon: BookOpen, photo: 'cook', chip: { emoji: '📖', title: 'Tuscan Garlic Chicken', sub: '25 min · you have it all' } },
      { title: 'Tap Start cooking', body: 'One step at a time, in big text. Swipe or tap Next to move on.', look: 'Start cooking', icon: ChefHat, photo: 'cook' },
      { title: 'Hands-free', body: 'Tap the speaker and each step is read out loud. Timers start right from the step.', look: 'Read steps aloud', icon: ChefHat, photo: 'cook' },
      { title: 'Tell us how it went', body: 'Tap Loved it or Not again at the end, and your suggestions get better.', look: 'Loved it', icon: Heart, photo: 'dinner' },
    ],
    cta: { label: 'Find a recipe', go: () => router.push('/(tabs)/recipes') },
  },
  {
    id: 'partner',
    title: 'Invite your partner and vote',
    blurb: 'Share one kitchen, one plan, one list.',
    icon: Heart,
    minutes: '30 sec',
    steps: [
      { title: 'Send an invite', body: 'Tap your picture on Tonight, then Invite your partner. Text them the link.', look: 'Invite your partner', icon: Heart, photo: 'dinner' },
      { title: 'Everything syncs', body: 'Once they join, you share recipes, the meal plan and the grocery list.', icon: List, photo: 'groceries', chip: { emoji: '💛', title: 'Your honey added limes', sub: 'One list, always in sync' } },
      { title: 'Let Honey vote', body: 'Can’t decide? On Tonight, tap the heart next to Let’s make this. Send a few options and your partner picks one from their phone.', look: '♥  Let Honey vote', icon: Heart, photo: 'dinner' },
    ],
    cta: { label: 'Invite my partner', go: () => router.push('/invite') },
  },
];

export const guideById = (id: string) => GUIDES.find((g) => g.id === id);
