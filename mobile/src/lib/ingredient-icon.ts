/**
 * A small picture for every ingredient ("2 cloves garlic" → 🧄), shown next to ingredient
 * and grocery rows so a list can be scanned at a glance. First matching rule wins, so
 * specific words ("sweet potato", "coconut milk") come before general ones ("potato", "milk").
 */
const RULES: [RegExp, string][] = [
  [/sweet potato|yam/, '🍠'],
  [/coconut milk|coconut cream|coconut/, '🥥'],
  [/peanut butter|peanut/, '🥜'],
  [/almond|walnut|pecan|cashew|pistachio|hazelnut|pine nut|\bnuts?\b/, '🥜'],
  [/chocolate|cocoa|cacao/, '🍫'],
  [/maple|honey|agave|syrup|molasses/, '🍯'],
  [/garlic/, '🧄'],
  [/onion|shallot|scallion|leek|chive/, '🧅'],
  [/potato/, '🥔'],
  [/tomato|passata|marinara|ketchup/, '🍅'],
  [/eggplant|aubergine/, '🍆'],
  [/avocado|guacamole/, '🥑'],
  [/broccoli|broccolini|cauliflower/, '🥦'],
  [/carrot/, '🥕'],
  [/corn\b|cornmeal|polenta|masa/, '🌽'],
  [/cucumber|pickle|zucchini|courgette/, '🥒'],
  [/chili|chile|jalape|serrano|habanero|chipotle|cayenne|sriracha|gochujang|harissa|red pepper flake/, '🌶️'],
  [/black pepper|white pepper|peppercorn|salt and pepper|salt & pepper/, '🧂'],
  [/bell pepper|\bpeppers?\b|capsicum/, '🫑'],
  [/mushroom/, '🍄'],
  [/spinach|kale|lettuce|arugula|chard|cabbage|bok choy|greens|romaine|collard|brussels/, '🥬'],
  [/basil|parsley|cilantro|coriander leaves|mint|dill|thyme|rosemary|oregano|sage|herb|tarragon|bay lea/, '🌿'],
  [/ginger|turmeric root/, '🫚'],
  [/lemon|lime|yuzu/, '🍋'],
  [/orange|clementine|mandarin/, '🍊'],
  [/apple/, '🍎'],
  [/banana/, '🍌'],
  [/strawberr|raspberr|cranberr|cherr/, '🍓'],
  [/blueberr|blackberr|grape/, '🫐'],
  [/peach|apricot|nectarine/, '🍑'],
  [/pineapple/, '🍍'],
  [/mango/, '🥭'],
  [/olive(?! oil)/, '🫒'],
  [/\bpeas?\b|edamame|snap pea|green bean/, '🫛'],
  [/bean|chickpea|lentil|hummus|tahini/, '🫘'],
  [/shrimp|prawn|lobster|crab/, '🦐'],
  [/salmon|tuna|cod|fish|tilapia|halibut|trout|anchov|sardine|mackerel|sea bass|snapper/, '🐟'],
  [/squid|calamari|octopus/, '🦑'],
  [/mussel|clam|oyster|scallop/, '🦪'],
  [/chicken|turkey|duck|poultry/, '🍗'],
  [/bacon|pancetta|prosciutto|ham\b|pork|sausage|chorizo/, '🥓'],
  [/beef|steak|sirloin|brisket|lamb|veal|mince|ground meat|short rib|chuck/, '🥩'],
  [/egg/, '🥚'],
  [/butter|ghee/, '🧈'],
  [/cheese|parmesan|parmigiano|feta|mozzarella|cheddar|ricotta|halloumi|paneer|gruyere|pecorino/, '🧀'],
  [/milk|cream|yogurt|yoghurt|kefir|buttermilk|sour cream|labneh/, '🥛'],
  [/tofu|tempeh|seitan/, '🧊'],
  [/rice|risotto|arborio|quinoa|couscous|bulgur|farro|barley/, '🍚'],
  [/noodle|ramen|udon|soba/, '🍜'],
  [/pasta|spaghetti|penne|linguine|fettuccine|macaroni|orzo|lasagna|rigatoni|gnocchi/, '🍝'],
  [/bread|bun|baguette|pita|tortilla|naan|toast|breadcrumb|panko|wrap/, '🍞'],
  [/flour|baking powder|baking soda|yeast|oats|oatmeal/, '🌾'],
  [/sugar|sweetener/, '🍬'],
  [/oil/, '🫗'],
  [/wine|vinegar|mirin|sake/, '🍷'],
  [/broth|stock|bouillon/, '🍲'],
  [/soy sauce|tamari|fish sauce|worcestershire|sauce|mustard|mayo|miso/, '🥫'],
  [/salt/, '🧂'],
  [/pepper|cumin|paprika|cinnamon|nutmeg|spice|seasoning|curry|garam|za'?atar|sumac|cardamom|clove|allspice|seed/, '🫙'],
  [/water|ice/, '💧'],
];

/** Generic food icon for anything no rule knows. */
export const FALLBACK_ICON = '🍽️';

/** Case-insensitive; rules match word stems, so plurals ("eggs", "mandarins") match too. */
export function ingredientIcon(name: string): string {
  const n = name.toLowerCase();
  for (const [re, icon] of RULES) if (re.test(n)) return icon;
  return FALLBACK_ICON;
}
