import { catalogForDiets, useCatalog } from '@/lib/catalog';
import { reportBrokenPhoto } from '@/lib/use-genie-photos';
import { useKitchenRefresh } from '@/lib/use-kitchen-refresh';
import { useTheme } from '@/lib/theme-context';
import { signature, typography } from '@/lib/theme';
import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { RecipeImage as Image } from '@/components/recipe-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Heart, Plus, Sparkles } from 'lucide-react-native';
import { WeekStrip } from '@/components/week-strip';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { Logo } from '@/components/brand';
import { Avatar, Card, PressableScale, SectionHeader, Txt, StatusDot } from '@/components/ui';
import { expiryLabel, freshness, kitchenInsight, matchRecipe, pickTonight, todayKey } from '@/lib/kitchen';
import { toast } from '@/lib/store';
import { TonightCard } from '@/components/tonight-card';
import { DayOneChecklist } from '@/components/day-one';
import { useApp } from '@/lib/store';
import { pendingRequestForMe } from '@/lib/vote-events';

/** Tonight heading only — Caveat Brush; other screens keep Fraunces. */
const TONIGHT_SCRIPT = {
  fontFamily: 'Fraunces_600SemiBold',
  fontSize: 40,
  lineHeight: 46,
  letterSpacing: -1.4,
} as const;


export default function TonightScreen() {
  const { C } = useTheme();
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
  const insight = useMemo(() => kitchenInsight(pool, pantry, diets), [pool, pantry, diets, revision]);
  const voteForMe = useApp((s) => pendingRequestForMe(s.vote, s.household?.memberId));
  const voteFrom = useApp((s) => s.vote?.fromName ?? null);
  const groceries = useApp((s) => s.groceries);
  const addGrocery = useApp((s) => s.addGrocery);
  const insightOnList = !!insight?.buy && groceries.some((g) => !g.checked && g.name.toLowerCase() === insight.buy!.toLowerCase());
  const lockedRecipe = plan?.recipeId ? pool.find((r) => r.id === plan.recipeId) : undefined;
  const hero = lockedRecipe ? { recipe: lockedRecipe, match: matchRecipe(lockedRecipe, pantry) } : ranked[0];
  const suggestions = hero ? [hero, ...ranked.filter((x) => x.recipe.id !== hero.recipe.id).slice(0, 2)] : [];
  const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <View className="flex-1 bg-cream" testID="tonight-screen">
      <ScrollView testID="tonight-data" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.inkSoft} colors={[C.forest]} />} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 28 }}>
        <View className="mx-5 mb-5 flex-row items-center justify-between">
          <Logo size="sm" />
          <PressableScale testID="tonight-profile-button" accessibilityRole="button" accessibilityLabel="Profile and household" onPress={() => router.push('/profile')}>
            <View className="flex-row">
              {members.slice(0, 2).map((member, index) => <View key={member.id} style={{ marginLeft: index ? -9 : 0, borderWidth: 1.5, borderColor: C.ink, borderRadius: 22 }}><Avatar member={member} size={37} /></View>)}
            </View>
          </PressableScale>
        </View>
        <View className="px-5">
          <Txt label weight="extrabold" className="mb-1" style={{ ...typography.label, color: C.inkSoft }}>{day}</Txt>
          <Text accessibilityRole="header" style={[TONIGHT_SCRIPT, { color: C.ink }]}>What’s for dinner,</Text>
          <View className="mb-6 self-start" style={{ position: 'relative', paddingHorizontal: signature.highlight.padding }}>
            <View
              accessible={false}
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: signature.highlight.top,
                bottom: signature.highlight.bottom,
                left: 0,
                right: 0,
                borderRadius: signature.highlight.radius,
                backgroundColor: C.honey,
                transform: [{ rotate: signature.highlight.rotate }],
              }}
            />
            <Text style={[TONIGHT_SCRIPT, { color: C.onHoney, fontFamily: 'Fraunces_600SemiBold_Italic', fontSize: 40, lineHeight: 46 }]}>honey?</Text>
          </View>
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
          <View className="mb-6 flex-row" style={{ gap: 10 }}>
            <PressableScale testID="tonight-genie-chef" accessibilityRole="button" accessibilityLabel="Ask FridgeGenie to make dinner from my kitchen" onPress={() => router.push('/genie-chef')} style={{ flex: 1 }}>
              <Card style={{ flex: 1, minHeight: 120, justifyContent: 'space-between' }}>
                <AnimatedFridgeGenie size={40} mood="idle" testID="tonight-genie-chef-mascot" />
                <View>
                  <Txt weight="extrabold" className="mt-2 text-[15px] leading-5">Cook from my kitchen</Txt>
                  <Txt className="text-[12px] leading-4" style={{ color: C.inkSoft }}>Ask FridgeGenie</Txt>
                </View>
              </Card>
            </PressableScale>
            <WeekStrip />
          </View>
          {insight?.buy && !insightOnList ? (
            <Card testID="fridgegenie-insight" style={{ marginBottom: 24, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Sparkles size={18} color={C.honey} fill={C.honey} />
              <View className="flex-1">
                <Txt weight="extrabold" className="text-[15px]">Grab {insight.buy}</Txt>
                {insight.unlocks ? <Txt className="text-[13px]" style={{ color: C.inkSoft }}>Opens up {insight.unlocks} more dinner{insight.unlocks === 1 ? '' : 's'}</Txt> : null}
              </View>
              <PressableScale
                testID="fridgegenie-insight-add"
                accessibilityRole="button"
                accessibilityLabel={`Add ${insight.buy} to the list`}
                onPress={() => {
                  addGrocery(insight.buy!);
                  toast(`Added ${insight.buy} to the list`);
                }}
              >
                <View className="h-9 flex-row items-center rounded-full px-3" style={{ gap: 4, borderWidth: 1.5, borderColor: C.ink }}>
                  <Plus size={14} color={C.ink} />
                  <Txt weight="extrabold" className="text-[13px]">List</Txt>
                </View>
              </PressableScale>
            </Card>
          ) : null}
          <DayOneChecklist />
          {soon.length ? <SectionHeader>Use it up soon</SectionHeader> : null}
        </View>
        {soon.length ? (
          <ScrollView horizontal testID="expiring-strip" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 4, gap: 8 }}>
            {soon.map((item) => <PressableScale key={item.id} testID={`tonight-expiring-${item.id}`} accessibilityRole="button" accessibilityLabel={`Find ${item.name} in your kitchen`} onPress={() => router.navigate('/pantry')}>
              <View className="flex-row items-center rounded-full px-3 py-2.5" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 6 }}>
                <StatusDot status="soon" />
                <Txt weight="bold" style={{ color: C.ink, fontSize: 13 }}>{item.name}</Txt>
                <Txt style={{ color: C.inkSoft, fontSize: 13 }}>{expiryLabel(item.expiresAt)}</Txt>
              </View>
            </PressableScale>)}
          </ScrollView>
        ) : null}
        {suggestions.length > 1 ? <View className="mx-5 mt-6" testID="suggestions-list">
          <SectionHeader>More ideas</SectionHeader>
          {suggestions.slice(1).map(({ recipe, match }, i) => <PressableScale key={recipe.id} revealIndex={i} testID={`suggestion-${i + 1}`} accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}`} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}>
            <View className="flex-row items-center border-t border-cream-line py-3" style={{ gap: 12 }}>
              <Image source={{ uri: recipe.image }} onError={() => reportBrokenPhoto(recipe.id, recipe.image)} style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: C.ink }} />
              <View className="flex-1"><Txt display weight="bold" className="text-[18px] leading-[22px]">{recipe.title}</Txt><Txt className="mt-1 text-[13px] text-ink-soft">{recipe.cookTime} min · {match.have}/{match.total} in your kitchen</Txt></View>
              <ChevronRight size={18} color={C.inkSoft} />
            </View>
          </PressableScale>)}
        </View> : null}
      </ScrollView>
    </View>
  );
}
