// web-picks — daily "From the web" recipe picks for Discover.
// Reads public RSS feeds from well-known food sites and stores only title + link + site + date
// (no photos or recipe text: the app links out, and the user's own Save runs the normal importer).
const base = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

// keep: optional URL/title test so news/roundup posts are skipped.
const FEEDS: { site: string; url: string; keep?: RegExp }[] = [
  { site: "The Kitchn", url: "https://www.thekitchn.com/main.rss", keep: /recipe/i },
  { site: "Allrecipes", url: "https://www.allrecipes.com/feeds/rss/" },
  { site: "Food Network", url: "https://www.foodnetwork.com/fn-dish/rss.xml", keep: /recipe/i },
  { site: "Bon Appétit", url: "https://www.bonappetit.com/feed/recipes-rss-feed/rss" },
  { site: "Serious Eats", url: "https://www.seriouseats.com/rss", keep: /recipe/i },
  { site: "Simply Recipes", url: "https://www.simplyrecipes.com/rss", keep: /recipe/i },
  { site: "Budget Bytes", url: "https://www.budgetbytes.com/feed/" },
  { site: "RecipeTin Eats", url: "https://www.recipetineats.com/feed/" },
  { site: "Smitten Kitchen", url: "https://smittenkitchen.com/feed/" },
  { site: "Pinch of Yum", url: "https://pinchofyum.com/feed" },
  { site: "Minimalist Baker", url: "https://minimalistbaker.com/feed/" },
  { site: "Love and Lemons", url: "https://www.loveandlemons.com/feed/" },
  { site: "Cookie and Kate", url: "https://cookieandkate.com/feed/" },
  { site: "Delish", url: "https://www.delish.com/rss/all.xml/", keep: /recipe/i },
  { site: "Taste of Home", url: "https://www.tasteofhome.com/feed/", keep: /recipe/i },
];
// Skip listicles ("41 Winter Recipes…"), shopping/news posts, members-only promos and drinks.
const SKIP = /^\s*\d|#\d|\b(best|ways|ideas|deals|sale|review|tested|gift|giveaway|roundup|we tried|i tried|tips|guide|how to|shopping|buy|member|exclusive|my family|freezer meals|recipes|menu|cocktails?|margaritas?|cosmo|martini|spritz|punch|eggnog|sangria|mocktail|latte)\b/i;

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "’").replace(/&#8216;|&lsquo;/g, "‘").replace(/&#8220;|&ldquo;/g, "“").replace(/&#8221;|&rdquo;/g, "”")
  .replace(/&#8211;|&ndash;/g, "–").replace(/&#8212;|&mdash;/g, "—").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
const tag = (xml: string, t: string) => xml.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i"))?.[1] ?? "";

function meal(title: string): string {
  const t = title.toLowerCase();
  if (/(cake|cookie|brownie|pudding|\bpie\b|\btart\b|cheesecake|ice cream|crumble|cobbler|cupcake|fudge|dessert|bars\b|frosting|bark\b|biscotti|truffles?|candy|toffee|brittle|blondies?|fritters)/.test(t)) return "dessert";
  if (/(pancake|waffle|omelet|frittata|oatmeal|\boats\b|granola|breakfast|french toast|shakshuka|scramble|muffin|smoothie|crepe|scones?|quiche|egg bake)/.test(t)) return "breakfast";
  if (/(bites\b|\bdip\b|cheese log|crostini|appeti[sz]er|popcorn|snack|dressing|hummus)/.test(t)) return "snack";
  if (/(salad|sandwich|\bwraps?\b|pita|quesadilla|panini)/.test(t)) return "lunch";
  if (/(side|slaw|roasted (carrots|potatoes|vegetables)|mashed)/.test(t)) return "side";
  return "dinner";
}

async function read(f: typeof FEEDS[number]) {
  try {
    const r = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; HoneyDinnerBot/1.0; +https://shakeandbakelabs.com/honeydinner)" }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return { site: f.site, status: r.status, rows: [] as any[] };
    const xml = await r.text();
    const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) ?? [];
    const rows = items.map((it) => {
      const title = decode(tag(it, "title"));
      const link = decode(tag(it, "link")) || (it.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
      const date = tag(it, "pubDate") || tag(it, "published") || tag(it, "updated");
      return { url: link.trim(), site: f.site, title, meal: meal(title), published_at: date ? new Date(decode(date)).toISOString() : new Date().toISOString(), fetched_at: new Date().toISOString() };
    }).filter((x) => /^https:\/\//.test(x.url) && x.title.length > 3 && x.title.length < 140 && !SKIP.test(x.title) && (!f.keep || f.keep.test(x.url) || f.keep.test(x.title)) && !isNaN(Date.parse(x.published_at)));
    return { site: f.site, status: r.status, rows: rows.slice(0, 25) };
  } catch (e) {
    return { site: f.site, status: String(e).slice(0, 60), rows: [] as any[] };
  }
}

Deno.serve(async () => {
  const res = await Promise.all(FEEDS.map(read));
  const rows = res.flatMap((r) => r.rows);
  const seen = new Set<string>();
  const uniq = rows.filter((r) => !seen.has(r.url) && seen.add(r.url));
  if (uniq.length) {
    const up = await fetch(`${base}/rest/v1/hd_web_picks?on_conflict=url`, { method: "POST", headers: { ...H, Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(uniq) });
    if (!up.ok) return new Response(`save ${up.status} ${await up.text()}`, { status: 500 });
  }
  // Keep the list fresh: drop picks older than 90 days.
  await fetch(`${base}/rest/v1/hd_web_picks?published_at=lt.${new Date(Date.now() - 90 * 864e5).toISOString()}`, { method: "DELETE", headers: H });
  return Response.json({ saved: uniq.length, feeds: res.map((r) => ({ site: r.site, status: r.status, n: r.rows.length })) });
});
