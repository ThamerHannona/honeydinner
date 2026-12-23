import { catalogForDiets, useCatalog } from '@/lib/catalog';
import { useKitchenRefresh } from '@/lib/use-kitchen-refresh';
import { useTheme } from '@/lib/theme-context';
import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart } from 'lucide-react-native';
import { QuickTiles } from '@/components/week-strip';
import { Logo } from '@/components/brand';
import { Avatar, Card, PressableScale, Txt } from '@/components/ui';
import { freshness, matchRecipe, pickTonight, todayKey } from '@/lib/kitchen';
import { TonightCard } from '@/components/tonight-card';
import { DayOneChecklist } from '@/components/day-one';
import { useApp } from '@/lib/store';
import { pendingRequestForMe } from '@/lib/vote-events';

/** Tonight heading only — Caveat Brush; other screens keep Fraunces. */
const TONIGHT_SCRIPT = {
  fontFamily: 'Fraunces_600SemiBold',
  fontSize: 36,
  lineHeight: 40,
  letterSpacing: -1,
} as const;


export default function TonightScreen() {
  const { C, isDark } = useTheme();
  const { refreshing, onRefresh, revision } = useKitchenRefresh();
  const recipes = useApp((s) => s.recipes);
  const pantry = useApp((s) => s.pantry);
  const members = useApp((s) => s.members);
  const diets = useApp((s) => s.diets);
  const insets = useSafeAreaInsets();
  const soon = useMemo(() => pantry.filter((item) => freshness(item.expiresAt) === 'soon').sort((a, b) => (a.expiresAt ?? '').localeCompare(b.expiresAt ?? '')), [pantry, revision]);
  const tonight = useApp((s) => s.tonight);
  const cookLog = useApp((s) => s.cookLog);
  const partner = useApp((s) => (s.household ? s.household.members.find((m) => m.memberId !== s.household?.memberId)?.name ?? null : null));
  const today = todayKey();
  const plan = tonight?.date === today ? tonight : null;
  const catalogItems = useCatalog((s) => s.items);
  // Your recipes plus the built-in cookbook for your eating style (yours win on a tie).
  const pool = useMemo(() => {
    const own = new Set(recipes.map((r) => r.title.toLowerCase()));
    return [...recipes, ...catalogForDiets(catalogItems, diets).filter((r) => !own.has(r.title.toLowerCase()))];
  }, [recipes, catalogItems, diets]);
  const ranked = useMemo(() => pickTonight(pool, pantry, { passes: plan?.passes ?? [], cookLog, today }), [pool, pantry, plan?.passes, cookLog, today, revision]);
  const voteForMe = useApp((s) => pendingRequestForMe(s.vote, s.household?.memberId));
  const voteFrom = useApp((s) => s.vote?.fromName ?? null);
  const lockedRecipe = plan?.recipeId ? pool.find((r) => r.id === plan.recipeId) : undefined;
  const day = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).replace(',', ' ·');
  const hero = lockedRecipe ? { recipe: lockedRecipe, match: matchRecipe(lockedRecipe, pantry) } : ranked[0];

  return (
    <View className="flex-1 bg-cream" testID="tonight-screen">
      <ScrollView testID="tonight-data" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.inkSoft} colors={[C.forest]} />} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 28 }}>
        <View className="mx-6 mb-4 flex-row items-center justify-between">
          <Logo size="sm" />
          <PressableScale testID="tonight-profile-button" accessibilityRole="button" accessibilityLabel="Profile and household" onPress={() => router.push('/profile')}>
            <View className="flex-row">
              {members.slice(0, 2).map((member, index) => <View key={member.id} style={{ marginLeft: index ? -9 : 0, borderWidth: 2, borderColor: C.cream, borderRadius: 22 }}><Avatar member={member} size={34} /></View>)}
            </View>
          </PressableScale>
        </View>
        <View className="px-6">
          <Txt label weight="extrabold" style={{ fontSize: 12, letterSpacing: 1.6, color: C.muted, textTransform: 'uppercase' }}>{day}</Txt>
          <Text accessibilityRole="header" style={[TONIGHT_SCRIPT, { color: C.ink, marginTop: 6, marginBottom: 18 }]}>
            What’s for dinner, <Text style={{ fontFamily: 'Fraunces_600SemiBold_Italic', color: isDark ? C.honeyText : '#B5770B' }}>honey?</Text>
          </Text>
          {voteForMe ? (
            <PressableScale testID="tonight-vote-request" accessibilityRole="button" accessibilityLabel={`${voteFrom ?? 'Your partner'} wants your vote for dinner`} onPress={() => router.push('/partner-vote')} style={{ marginBottom: 14 }}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Heart size={20} color={C.ink} fill={C.honey} />
                <Txt weight="extrabold" className="flex-1 text-[15px]">{voteFrom ?? 'Your partner'} wants your vote</Txt>
                <View className="h-9 items-center justify-center rounded-full px-4" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" className="text-[13px]" style={{ color: C.cream }}>Vote</Txt></View>
              </Card>
            </PressableScale>
          ) : null}
          {hero ? (
            <TonightCard hero={hero} plan={plan} partner={partner} />
          ) : <Txt testID="empty-suggestions" className="mb-6 text-[15px] text-ink-soft">No recipes yet. Add one with the + button.</Txt>}
          <QuickTiles useUpCount={soon.length} />
          <DayOneChecklist />
        </View>
      </ScrollView>
    </View>
  );
}
