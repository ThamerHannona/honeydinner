import { adoptCatalogRecipe, isCatalogId } from '@/lib/catalog';
import { reportBrokenPhoto } from '@/lib/use-genie-photos';
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Heart, Lock, Play, Repeat, ShoppingBasket, ThumbsUp, Wand2 } from 'lucide-react-native';
import { GenieIcon } from '@/components/genie-icon';
import { RecipeImage as Image } from '@/components/recipe-image';
import { PressableScale, Txt } from '@/components/ui';
import { useTheme } from '@/lib/theme-context';
import { haptic } from '@/lib/theme';
import { quip } from '@/lib/quips';
import { toast, useApp } from '@/lib/store';
import type { Recipe, TonightPlan } from '@/lib/types';
import type { RecipeMatch } from '@/lib/kitchen';

export function TonightCard({
  hero,
  plan,
  partner,
}: {
  hero: { recipe: Recipe; match: RecipeMatch };
  plan: TonightPlan | null;
  partner: string | null;
}) {
  const { C } = useTheme();
  const me = useApp((s) => s.members.find((m) => m.isMe)?.name ?? 'You');
  const [line, setLine] = useState<string | null>(null);
  const locked = !!plan?.recipeId && plan.recipeId === hero.recipe.id;
  const passes = plan?.passes.length ?? 0;
  const { recipe, match } = hero;
  const missing = match.missing.map((i) => i.name);
  const pickedByMe = plan?.lockedBy === me;
  const open = () => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } });

  const pass = () => {
    haptic.tap();
    useApp.getState().passTonight(recipe.id);
    setLine(quip.passed(passes + 1));
  };
  const lock = () => {
    haptic.success();
    if (isCatalogId(recipe.id)) adoptCatalogRecipe(recipe.id); // so your partner gets it too
    useApp.getState().lockTonight(recipe.id);
    setLine(null);
    toast(quip.locked(recipe.title, partner));
  };

  const circle = { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.hairline, alignItems: 'center' as const, justifyContent: 'center' as const };
  const cook = () => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(recipe.servings) } });
  const addMissing = () => {
    haptic.tap();
    const s = useApp.getState();
    missing.forEach((n) => s.addGrocery(n));
    if (partner && s.requestPickup(missing)) toast(`Asked ${partner} to grab ${missing.length} thing${missing.length === 1 ? '' : 's'}`);
    else toast(`${missing.length} added to your list`);
  };

  return (
    <View style={{ marginBottom: 20 }}>
      <Animated.View key={`${recipe.id}-${locked}`} entering={FadeIn.duration(260)}>
        <View testID="tonight-featured-card">
          {/* Final design: one calm photo, the words underneath, three clear actions. */}
          <PressableScale testID="suggestion-0" accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}`} onPress={open} scaleTo={0.985}>
            <View style={{ height: 236, borderRadius: 28, overflow: 'hidden', backgroundColor: C.plateWheat }}>
              <Image testID="suggestion-photo-0" source={{ uri: recipe.image }} onError={() => reportBrokenPhoto(recipe.id, recipe.image)} accessibilityLabel={recipe.title} contentFit="cover" style={{ width: '100%', height: '100%' }} transition={200} />
              <View className="absolute left-3 top-3 flex-row items-center rounded-full" style={{ gap: 6, backgroundColor: locked ? C.ink : '#FBF6EA', paddingVertical: 4, paddingLeft: locked ? 10 : 6, paddingRight: 12 }}>
                {locked ? <Lock size={12} color={C.cream} /> : <GenieIcon size={22} face={false} />}
                <Txt weight="extrabold" style={{ fontSize: 12, color: locked ? C.cream : '#14110D' }}>
                  {locked ? (pickedByMe ? 'Tonight · you picked it' : `Tonight · ${plan?.lockedBy ?? ''} picked it`) : 'FridgeGenie’s pick'}
                </Txt>
              </View>
              {locked && plan?.okBy ? (
                <View className="absolute bottom-3 left-3 flex-row items-center rounded-full px-3 py-1.5" style={{ gap: 5, backgroundColor: '#FBF6EA' }}>
                  <ThumbsUp size={12} color="#14110D" />
                  <Txt weight="extrabold" style={{ fontSize: 12, color: '#14110D' }}>{plan.okBy === me ? 'You’re in' : `${plan.okBy}’s in`}</Txt>
                </View>
              ) : null}
            </View>
          </PressableScale>
          <Txt label weight="extrabold" className="mt-4 text-[12px] uppercase" style={{ letterSpacing: 1.4, color: C.muted }}>
            {recipe.cookTime} min · {match.missing.length ? `You have ${match.have} of ${match.total}` : 'You have it all'}
          </Txt>
          <PressableScale testID="tonight-featured-title" accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}`} onPress={open}>
            <Txt display weight="bold" className="mt-1.5 text-[26px] leading-[29px]" style={{ letterSpacing: -0.5 }}>{recipe.title}</Txt>
          </PressableScale>

          {locked ? (
            <View style={{ gap: 10, marginTop: 16 }}>
              <View className="flex-row" style={{ gap: 10 }}>
                <PressableScale testID="tonight-cook" accessibilityRole="button" accessibilityLabel="Start cooking" style={{ flex: 1 }} onPress={cook}>
                  <View className="h-[52px] flex-row items-center justify-center rounded-full bg-ink" style={{ gap: 8 }}><Play size={15} color={C.honey} fill={C.honey} /><Txt weight="extrabold" className="text-[16px] text-cream">Start cooking</Txt></View>
                </PressableScale>
                {missing.length ? (
                  <PressableScale testID="tonight-missing" accessibilityRole="button" accessibilityLabel={partner ? `Ask ${partner} to grab ${missing.length} missing items` : `Add ${missing.length} missing items to the list`} onPress={addMissing}>
                    <View style={circle}><ShoppingBasket size={20} color={C.ink} /></View>
                  </PressableScale>
                ) : null}
                {!pickedByMe && !plan?.okBy ? (
                  <PressableScale testID="tonight-ok" accessibilityRole="button" accessibilityLabel="I'm in" onPress={() => { haptic.success(); useApp.getState().okTonight(); toast(`Told ${plan?.lockedBy ?? 'them'} you’re in`); }}>
                    <View style={circle}><ThumbsUp size={20} color={C.ink} /></View>
                  </PressableScale>
                ) : null}
              </View>
              <PressableScale testID="tonight-change" accessibilityRole="button" accessibilityLabel="Change tonight's dinner" onPress={() => { haptic.tap(); useApp.getState().unlockTonight(); }}>
                <Txt weight="bold" className="text-center text-[13px]" style={{ color: C.muted }}>Change of plans</Txt>
              </PressableScale>
            </View>
          ) : (
            <View className="flex-row" style={{ gap: 10, marginTop: 16 }}>
              <PressableScale testID="tonight-lock" accessibilityRole="button" accessibilityLabel="Let's make this tonight" style={{ flex: 1 }} onPress={lock}>
                <View className="h-[52px] flex-row items-center justify-center rounded-full bg-ink" style={{ gap: 8 }}><Play size={15} color={C.honey} fill={C.honey} /><Txt weight="extrabold" className="text-[16px] text-cream">Let’s make this</Txt></View>
              </PressableScale>
              <PressableScale testID="tonight-pass" accessibilityRole="button" accessibilityLabel="Not tonight, show another" onPress={pass}>
                <View style={circle}><Repeat size={20} color={C.ink} /></View>
              </PressableScale>
              <PressableScale testID="tonight-ask-honey" accessibilityRole="button" accessibilityLabel={`Let ${partner ?? 'your partner'} vote`} onPress={() => router.push('/ask-honey')}>
                <View style={circle}><Heart size={20} color={C.ink} /></View>
              </PressableScale>
            </View>
          )}
        </View>
      </Animated.View>
      {!locked && line ? (
        <Animated.View key={line} entering={ZoomIn.springify().damping(14)} className="mt-3 flex-row items-center rounded-[20px] px-4 py-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 10 }}>
          <Txt className="flex-1" style={{ color: C.inkSoft, fontSize: 14, lineHeight: 19 }}>{line}</Txt>
          {passes >= 3 ? (
            <PressableScale testID="tonight-invent" accessibilityRole="button" accessibilityLabel="Ask FridgeGenie for a new idea" onPress={() => router.push('/genie-chef')}>
              <View className="flex-row items-center rounded-full bg-honey px-3 py-2" style={{ gap: 5 }}><Wand2 size={14} color={C.onHoney} /><Txt weight="extrabold" style={{ fontSize: 13, color: C.onHoney }}>Invent</Txt></View>
            </PressableScale>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}
