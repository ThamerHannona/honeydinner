// "From the web" — fresh recipes from well-known food sites (The Kitchn, Bon Appétit, Budget Bytes…).
// The server only keeps title + link + site; the recipe itself stays on its site. "Read" opens it in
// the in-app browser, "Save" runs the normal recipe importer on that link (the user's own save).
import { useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { View } from 'react-native';
import { PressableScale, Txt } from '@/components/ui';
import { MEAL_TYPES, type MealType } from '@/lib/catalog';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

export type WebPick = { url: string; site: string; title: string; meal: MealType | null; published_at: string | null };

const SITE_COLORS: Record<string, string> = {
  'The Kitchn': '#E4572E', 'Bon Appétit': '#111111', 'Budget Bytes': '#3A7D44', 'RecipeTin Eats': '#C2185B',
  'Smitten Kitchen': '#6D4C41', 'Pinch of Yum': '#F2A541', 'Minimalist Baker': '#2E7D9A', 'Love and Lemons': '#8BAA2B',
  'Cookie and Kate': '#D9534F', Delish: '#E91E63', 'Taste of Home': '#1E5AA8',
};

async function fetchPicks(): Promise<WebPick[]> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return [];
  const res = await fetch(`${base.replace(/\/+$/, '')}/rest/v1/hd_web_picks?select=url,site,title,meal,published_at&order=published_at.desc&limit=200`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`web picks ${res.status}`);
  return (await res.json()) as WebPick[];
}

export function useWebPicks() {
  return useQuery({ queryKey: ['web-picks'], queryFn: fetchPicks, staleTime: 3 * 60 * 60 * 1000 });
}

const ago = (iso: string | null) => {
  if (!iso) return '';
  const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : d < 30 ? `${Math.floor(d / 7)} wk ago` : '';
};

export function WebPicks({ meal, query }: { meal: MealType | 'all'; query: string }) {
  const { C } = useTheme();
  const { data, isLoading, isError, refetch } = useWebPicks();
  const q = query.trim().toLowerCase();
  const picks = (data ?? []).filter((p) => (meal === 'all' || p.meal === meal) && (!q || p.title.toLowerCase().includes(q) || p.site.toLowerCase().includes(q)));

  if (isLoading) return <Txt testID="web-picks-loading" className="px-5 py-8" style={{ color: C.inkSoft }}>Finding fresh recipes…</Txt>;
  if (isError) {
    return (
      <PressableScale testID="web-picks-retry" accessibilityRole="button" onPress={() => refetch()} style={{ marginHorizontal: 20, marginVertical: 24 }}>
        <Txt weight="bold" style={{ color: C.inkSoft }}>Couldn’t load recipes from the web. Tap to try again.</Txt>
      </PressableScale>
    );
  }

  return (
    <View testID="web-picks" style={{ paddingHorizontal: 20, gap: 12 }}>
      <Txt testID="web-picks-count" style={{ fontSize: 13, color: C.inkSoft }}>
        {picks.length} fresh from food sites · tap Save to add one to your recipes
      </Txt>
      {picks.length === 0 ? <Txt className="py-6" style={{ color: C.inkSoft }}>Nothing new here today. Try another meal.</Txt> : null}
      {picks.map((p, i) => {
        const m = MEAL_TYPES.find((x) => x.id === p.meal);
        const color = SITE_COLORS[p.site] ?? C.ink;
        return (
          <View key={p.url} testID={`web-pick-${i}`} className="rounded-3xl p-4" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 10 }}>
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: color }}>
                <Txt weight="extrabold" style={{ fontSize: 11, color: '#fff' }}>{p.site}</Txt>
              </View>
              <Txt style={{ fontSize: 12, color: C.inkSoft }}>{[m ? `${m.emoji} ${m.label}` : null, ago(p.published_at)].filter(Boolean).join(' · ')}</Txt>
            </View>
            <Txt display weight="bold" style={{ fontSize: 19, lineHeight: 23 }}>{p.title}</Txt>
            <View className="flex-row" style={{ gap: 8 }}>
              <PressableScale testID={`web-pick-read-${i}`} accessibilityRole="link" accessibilityLabel={`Read ${p.title} on ${p.site}`} style={{ flex: 1 }}
                onPress={() => { haptic.tap(); WebBrowser.openBrowserAsync(p.url).catch(() => null); }}>
                <View className="h-10 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}>
                  <Txt weight="extrabold" style={{ fontSize: 14 }}>Read</Txt>
                </View>
              </PressableScale>
              <PressableScale testID={`web-pick-save-${i}`} accessibilityRole="button" accessibilityLabel={`Save ${p.title} to my recipes`} style={{ flex: 1 }}
                onPress={() => { haptic.select(); router.push({ pathname: '/import-loading', params: { kind: 'link', url: p.url } }); }}>
                <View className="h-10 items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}>
                  <Txt weight="extrabold" style={{ fontSize: 14, color: C.cream }}>Save</Txt>
                </View>
              </PressableScale>
            </View>
          </View>
        );
      })}
      <Txt style={{ fontSize: 11, color: C.inkSoft, marginTop: 4 }}>Recipes belong to their sites. Saving imports one for your own cooking.</Txt>
    </View>
  );
}
