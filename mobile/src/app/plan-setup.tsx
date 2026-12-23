import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInDown, FadeInRight, FadeOut, FadeOutLeft, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ArrowLeft, Check, Minus, Plus, RefreshCw, X } from 'lucide-react-native';
import { Confetti } from '@/components/confetti';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { RecipeImage } from '@/components/recipe-image';
import { HardShadow, PressableScale, Txt } from '@/components/ui';
import { DIETS } from '@/lib/services/genie-recipes';
import {
  DEFAULT_PREFS, buildMagicWeek, swapFor,
  type Allergy, type Appliance, type Cuisine, type MealType, type PlanPrefs, type ProteinPick, type StoreId,
} from '@/lib/magic-plan';
import { goBack } from '@/lib/nav';
import { addPlanToGroceries, dayLabel, planRecipe } from '@/lib/plan';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { Diet, Recipe } from '@/lib/types';

type Opt<T extends string> = { id: T; label: string; emoji: string };
const STORES: Opt<StoreId>[] = [
  { id: 'instacart', label: 'Instacart', emoji: '🥕' }, { id: 'walmart', label: 'Walmart', emoji: '🛒' }, { id: 'kroger', label: 'Kroger', emoji: '🏪' },
  { id: 'costco', label: 'Costco', emoji: '📦' }, { id: 'target', label: 'Target', emoji: '🎯' }, { id: 'wholefoods', label: 'Whole Foods', emoji: '🥬' }, { id: 'other', label: 'Somewhere else', emoji: '🧺' },
];
const MEALS: Opt<MealType>[] = [
  { id: 'quick', label: 'Quick (30 min)', emoji: '⚡' }, { id: 'family', label: 'Family favs', emoji: '👨‍👩‍👧' }, { id: 'comfort', label: 'Healthy comfort', emoji: '🥘' },
  { id: 'fakeaway', label: 'Fakeaway', emoji: '🥡' }, { id: 'protein', label: 'High protein', emoji: '💪' }, { id: 'batch', label: 'Batch cooking', emoji: '🍲' },
  { id: 'lowcal', label: 'Low calorie', emoji: '🥗' }, { id: 'gut', label: 'Gut friendly', emoji: '🌿' },
];
const ALLERGIES: Opt<Allergy>[] = [
  { id: 'gluten', label: 'Gluten', emoji: '🌾' }, { id: 'dairy', label: 'Dairy', emoji: '🥛' }, { id: 'peanut', label: 'Peanuts', emoji: '🥜' },
  { id: 'treenut', label: 'Tree nuts', emoji: '🌰' }, { id: 'egg', label: 'Eggs', emoji: '🥚' }, { id: 'shellfish', label: 'Shellfish', emoji: '🦐' },
  { id: 'fish', label: 'Fish', emoji: '🐟' }, { id: 'soy', label: 'Soy', emoji: '🫘' }, { id: 'sesame', label: 'Sesame', emoji: '🌱' },
];
const PROTEINS: Opt<ProteinPick>[] = [
  { id: 'chicken', label: 'Chicken', emoji: '🍗' }, { id: 'beef', label: 'Beef', emoji: '🥩' }, { id: 'pork', label: 'Pork', emoji: '🥓' },
  { id: 'fish', label: 'Fish', emoji: '🐟' }, { id: 'seafood', label: 'Seafood', emoji: '🦐' }, { id: 'lamb', label: 'Lamb', emoji: '🍖' },
  { id: 'turkey', label: 'Turkey', emoji: '🦃' }, { id: 'legumes', label: 'Beans & lentils', emoji: '🫘' }, { id: 'tofu', label: 'Tofu', emoji: '🧈' }, { id: 'eggs', label: 'Eggs', emoji: '🍳' },
];
const CUISINES: Opt<Cuisine>[] = [
  { id: 'italian', label: 'Italian', emoji: '🍝' }, { id: 'mexican', label: 'Mexican', emoji: '🌮' }, { id: 'chinese', label: 'Chinese', emoji: '🥢' },
  { id: 'japanese', label: 'Japanese', emoji: '🍱' }, { id: 'indian', label: 'Indian', emoji: '🍛' }, { id: 'thai', label: 'Thai', emoji: '🌶️' },
  { id: 'korean', label: 'Korean', emoji: '🇰🇷' }, { id: 'mediterranean', label: 'Mediterranean', emoji: '🫒' }, { id: 'middleeastern', label: 'Middle Eastern', emoji: '🧆' },
  { id: 'american', label: 'American', emoji: '🍔' }, { id: 'greek', label: 'Greek', emoji: '🥙' }, { id: 'french', label: 'French', emoji: '🥖' },
];
const APPLIANCES: Opt<Appliance>[] = [
  { id: 'oven', label: 'Oven', emoji: '🔥' }, { id: 'stove', label: 'Stove', emoji: '🍳' }, { id: 'microwave', label: 'Microwave', emoji: '📡' },
  { id: 'airfryer', label: 'Air fryer', emoji: '💨' }, { id: 'slowcooker', label: 'Slow cooker', emoji: '🍲' }, { id: 'instantpot', label: 'Instant Pot', emoji: '⏱️' },
  { id: 'grill', label: 'Grill', emoji: '♨️' }, { id: 'blender', label: 'Blender', emoji: '🥤' }, { id: 'ricecooker', label: 'Rice cooker', emoji: '🍚' },
];
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Step = 'store' | 'people' | 'days' | 'budget' | 'meals' | 'diet' | 'allergies' | 'proteins' | 'cuisines' | 'appliances';
const STEPS: Step[] = ['store', 'people', 'days', 'budget', 'meals', 'diet', 'allergies', 'proteins', 'cuisines', 'appliances'];
const COPY: Record<Step, { q: string; sub?: string }> = {
  store: { q: 'Where do you grocery shop?', sub: 'Pick up to 3' },
  people: { q: 'How many people are you usually cooking for?' },
  days: { q: 'What days do you want to cook this week?', sub: 'Pick all that apply' },
  budget: { q: 'How much do you spend on food each week?', sub: 'Groceries and eating out' },
  meals: { q: 'What are you looking for?', sub: 'Pick all that apply' },
  diet: { q: 'Any eating style?', sub: 'Every dinner will follow it' },
  allergies: { q: 'Any allergies?', sub: 'We’ll leave these out completely' },
  proteins: { q: 'What proteins do you like?', sub: 'Pick all that apply' },
  cuisines: { q: 'What cuisines do you enjoy?', sub: 'Pick all that apply' },
  appliances: { q: 'What do you have in your kitchen?', sub: 'So every recipe is one you can make' },
};

export default function PlanSetup() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = useApp((s) => s.planPrefs);
  const diets = useApp((s) => s.diets);
  const [prefs, setPrefs] = useState<PlanPrefs>(saved ?? DEFAULT_PREFS);
  const [myDiets, setMyDiets] = useState<Diet[]>(diets);
  const [phase, setPhase] = useState<'ask' | 'building' | 'review'>(saved ? 'building' : 'ask');
  const [i, setI] = useState<number>(0);
  const [week, setWeek] = useState<{ date: string; recipe: Recipe }[]>([]);
  const [tried, setTried] = useState<Set<string>>(new Set());
  const [burst, setBurst] = useState<number>(0);
  const step = STEPS[i]!;
  const progress = useSharedValue((i + 1) / STEPS.length);
  useEffect(() => { progress.value = withTiming((i + 1) / STEPS.length, { duration: 260, easing: Easing.out(Easing.cubic) }); }, [i, progress]);
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const toggle = <T extends string>(key: keyof PlanPrefs, id: T, max?: number) => {
    haptic.select();
    setPrefs((p) => {
      const list = p[key] as unknown as T[];
      const on = list.includes(id);
      if (!on && max && list.length >= max) { haptic.warning(); toast(`Pick up to ${max}. Tap one to unpick it first.`); return p; }
      return { ...p, [key]: on ? list.filter((x) => x !== id) : [...list, id] };
    });
  };

  const build = () => {
    useApp.getState().setPlanPrefs(prefs);
    useApp.getState().setDiets(myDiets);
    setPhase('building');
  };
  useEffect(() => {
    if (phase !== 'building') return;
    const t = setTimeout(() => {
      const w = buildMagicWeek(prefs);
      setWeek(w);
      setTried(new Set(w.map((x) => x.recipe.id)));
      setPhase('review');
      haptic.celebrate();
      setBurst((b) => b + 1);
    }, 1700);
    return () => clearTimeout(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    haptic.tap();
    if (i < STEPS.length - 1) setI(i + 1);
    else build();
  };
  const back = () => { haptic.tap(); if (phase === 'review') { setPhase('ask'); setI(0); return; } if (i === 0) goBack(); else setI(i - 1); };

  const canContinue = step === 'days' ? prefs.days.length > 0 : step === 'appliances' ? prefs.appliances.length > 0 : true;

  const grid = <T extends string>(opts: Opt<T>[], key: keyof PlanPrefs, max?: number, none?: () => void) => {
    const list = prefs[key] as unknown as T[];
    return (
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {none ? (
          <PressableScale testID={`setup-${key}-none`} accessibilityRole="checkbox" accessibilityState={{ checked: list.length === 0 }} onPress={() => { haptic.select(); none(); }} style={{ width: '100%' }}>
            <View className="h-12 items-center justify-center rounded-2xl" style={{ backgroundColor: list.length === 0 ? C.ink : C.paper, borderWidth: 1.5, borderColor: list.length === 0 ? C.ink : C.hairline }}>
              <Txt weight="extrabold" style={{ fontSize: 15, color: list.length === 0 ? C.cream : C.ink }}>None</Txt>
            </View>
          </PressableScale>
        ) : null}
        {opts.map((o, k) => {
          const on = list.includes(o.id);
          return (
            <Animated.View key={o.id} entering={FadeInDown.delay(k * 22).duration(200)} style={{ width: '48%' }}>
              <PressableScale testID={`setup-${key}-${o.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} haptics={false} onPress={() => toggle(key, o.id, max)}>
                <View className="h-[62px] flex-row items-center rounded-2xl px-3.5" style={{ gap: 10, backgroundColor: on ? C.honey : C.paper, borderWidth: on ? 2 : 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <Txt style={{ fontSize: 22 }}>{o.emoji}</Txt>
                  <Txt weight="extrabold" numberOfLines={2} style={{ flex: 1, fontSize: 14, color: on ? C.onHoney : C.ink }}>{o.label}</Txt>
                  {on ? <Check size={16} color={C.onHoney} strokeWidth={3} /> : null}
                </View>
              </PressableScale>
            </Animated.View>
          );
        })}
      </View>
    );
  };

  const body = (() => {
    if (step === 'store') return grid(STORES, 'stores', 3);
    if (step === 'people') {
      const set = (n: number) => { haptic.select(); setPrefs((p) => ({ ...p, people: Math.min(12, Math.max(1, n)) })); };
      return (
        <View className="flex-row items-center justify-center py-10" style={{ gap: 34 }}>
          <PressableScale testID="setup-people-minus" accessibilityLabel="Fewer people" haptics={false} onPress={() => set(prefs.people - 1)}>
            <View className="h-14 w-14 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><Minus size={22} color={C.ink} /></View>
          </PressableScale>
          <Animated.View key={prefs.people} entering={FadeIn.duration(160)} style={{ minWidth: 90, alignItems: 'center' }}>
            <Txt display weight="bold" style={{ fontSize: 84, lineHeight: 92 }} testID="setup-people-count">{prefs.people}</Txt>
          </Animated.View>
          <PressableScale testID="setup-people-plus" accessibilityLabel="More people" haptics={false} onPress={() => set(prefs.people + 1)}>
            <View className="h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}><Plus size={22} color={C.cream} /></View>
          </PressableScale>
        </View>
      );
    }
    if (step === 'days') {
      return (
        <View className="flex-row flex-wrap" style={{ gap: 10 }}>
          {DAYS.map((d) => {
            const on = prefs.days.includes(d);
            return (
              <PressableScale key={d} testID={`setup-day-${d}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} haptics={false} style={{ width: '48%' }} onPress={() => { haptic.select(); setPrefs((p) => ({ ...p, days: on ? p.days.filter((x) => x !== d) : [...p.days, d] })); }}>
                <View className="h-[54px] items-center justify-center rounded-2xl" style={{ backgroundColor: on ? C.honey : C.paper, borderWidth: on ? 2 : 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <Txt weight="extrabold" style={{ fontSize: 15, color: on ? C.onHoney : C.ink }}>{DAY_NAMES[d]}</Txt>
                </View>
              </PressableScale>
            );
          })}
        </View>
      );
    }
    if (step === 'budget') {
      return (
        <View className="items-center py-6">
          <Txt display weight="bold" style={{ fontSize: 72, lineHeight: 80 }} testID="setup-budget-value">${prefs.budget}</Txt>
          <Txt weight="semibold" style={{ fontSize: 14, color: C.inkSoft }}>a week · about ${Math.round(prefs.budget / Math.max(1, prefs.people) / 7)} per person a day</Txt>
          <Slider
            testID="setup-budget-slider"
            style={{ width: '100%', height: 48, marginTop: 18 }}
            minimumValue={40}
            maximumValue={500}
            step={10}
            value={prefs.budget}
            minimumTrackTintColor={C.ink}
            maximumTrackTintColor={C.hairline}
            thumbTintColor={C.honey}
            onValueChange={(v) => { if (v !== prefs.budget) { haptic.select(); setPrefs((p) => ({ ...p, budget: Math.round(v) })); } }}
          />
          <Txt weight="semibold" className="mt-2 text-center" style={{ fontSize: 13, color: C.inkSoft }}>Tighter budgets lean on thrifty dinners: chicken thighs, ground beef, beans, eggs.</Txt>
        </View>
      );
    }
    if (step === 'meals') return grid(MEALS, 'mealTypes');
    if (step === 'diet') {
      return (
        <View className="flex-row flex-wrap" style={{ gap: 10 }}>
          <PressableScale testID="setup-diet-none" accessibilityRole="checkbox" accessibilityState={{ checked: myDiets.length === 0 }} haptics={false} style={{ width: '100%' }} onPress={() => { haptic.select(); setMyDiets([]); }}>
            <View className="h-12 items-center justify-center rounded-2xl" style={{ backgroundColor: myDiets.length === 0 ? C.ink : C.paper, borderWidth: 1.5, borderColor: myDiets.length === 0 ? C.ink : C.hairline }}>
              <Txt weight="extrabold" style={{ fontSize: 15, color: myDiets.length === 0 ? C.cream : C.ink }}>No preference</Txt>
            </View>
          </PressableScale>
          {DIETS.map((d) => {
            const on = myDiets.includes(d.id);
            return (
              <PressableScale key={d.id} testID={`setup-diet-${d.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} haptics={false} style={{ width: '48%' }} onPress={() => { haptic.select(); setMyDiets(on ? myDiets.filter((x) => x !== d.id) : [...myDiets, d.id]); }}>
                <View className="h-[54px] flex-row items-center rounded-2xl px-3.5" style={{ gap: 8, backgroundColor: on ? C.honey : C.paper, borderWidth: on ? 2 : 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <Txt style={{ fontSize: 20 }}>{d.emoji}</Txt>
                  <Txt weight="extrabold" numberOfLines={1} style={{ flex: 1, fontSize: 14, color: on ? C.onHoney : C.ink }}>{d.label}</Txt>
                </View>
              </PressableScale>
            );
          })}
        </View>
      );
    }
    if (step === 'allergies') return grid(ALLERGIES, 'allergies', undefined, () => setPrefs((p) => ({ ...p, allergies: [] })));
    if (step === 'proteins') return grid(PROTEINS, 'proteins');
    if (step === 'cuisines') return grid(CUISINES, 'cuisines');
    return grid(APPLIANCES, 'appliances');
  })();

  if (phase === 'building') {
    return (
      <View className="flex-1 items-center justify-center px-8" style={{ backgroundColor: C.cream }} testID="plan-setup-building">
        <AnimatedFridgeGenie size={132} mood="working" testID="plan-setup-genie" />
        <Txt display weight="bold" className="mt-5 text-center" style={{ fontSize: 28, lineHeight: 32 }}>Building your week…</Txt>
        <Txt weight="semibold" className="mt-2 text-center" style={{ fontSize: 14, color: C.inkSoft }}>Matching {prefs.days.length} dinners to your kitchen, tastes and budget.</Txt>
      </View>
    );
  }

  if (phase === 'review') {
    const swap = (k: number) => {
      const r = swapFor(prefs, week, k, tried);
      if (!r) { toast('That’s every match for your answers. Try loosening a filter.'); return; }
      haptic.rigid();
      setTried((t) => new Set([...t, r.id]));
      setWeek((w) => w.map((x, j) => (j === k ? { ...x, recipe: r } : x)));
    };
    const remove = (k: number) => { haptic.tap(); setWeek((w) => w.filter((_, j) => j !== k)); };
    const redo = () => {
      haptic.medium();
      const w = buildMagicWeek(prefs, new Set(week.map((x) => x.recipe.id)));
      setWeek(w.length ? w : buildMagicWeek(prefs));
      setTried((t) => new Set([...t, ...w.map((x) => x.recipe.id)]));
    };
    const confirm = () => {
      const st = useApp.getState();
      for (const { date, recipe } of week) {
        if (!st.plan.some((e) => e.date === date && e.slot === 'dinner' && e.title === recipe.title)) planRecipe(recipe, date, 'dinner');
      }
      const entries = useApp.getState().plan.filter((e) => week.some((w) => w.date === e.date) && e.slot === 'dinner');
      const { added } = addPlanToGroceries(entries);
      haptic.celebrate();
      toast(added ? `Week planned. ${added} item${added === 1 ? '' : 's'} added to your list.` : 'Week planned. You already have everything.');
      router.replace('/plan');
    };
    return (
      <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-setup-review">
        <View className="flex-row items-center justify-between px-5" style={{ paddingTop: insets.top + 8 }}>
          <PressableScale testID="plan-review-back" accessibilityLabel="Change answers" onPress={back}>
            <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><ArrowLeft size={20} color={C.ink} /></View>
          </PressableScale>
          <PressableScale testID="plan-review-close" accessibilityLabel="Close" onPress={() => goBack()}>
            <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><X size={20} color={C.ink} /></View>
          </PressableScale>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 120 }}>
          <Txt display weight="bold" className="mt-2" style={{ fontSize: 32, lineHeight: 36 }}>Your Magic Meal Plan</Txt>
          <Txt weight="semibold" className="mb-4 mt-1" style={{ fontSize: 14, color: C.inkSoft }}>
            {week.length} dinners for {prefs.people} · tap 🔄 to swap any night
          </Txt>
          {week.map((w, k) => {
            const lbl = dayLabel(w.date);
            return (
              <Animated.View key={w.date} entering={FadeInRight.delay(k * 60).duration(260)} layout={LinearTransition.duration(220)} exiting={FadeOut.duration(150)} className="mb-3">
                <Txt label weight="extrabold" className="mb-1.5" style={{ fontSize: 12, color: C.leafDark, letterSpacing: 1 }}>{lbl.long.toUpperCase()} · {lbl.date.toUpperCase()}</Txt>
                <Animated.View key={w.recipe.id} entering={FadeIn.duration(220)}>
                  <View className="flex-row items-center rounded-2xl p-2.5" style={{ gap: 12, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID={`plan-review-${k}`}>
                    <RecipeImage source={{ uri: w.recipe.image }} style={{ width: 62, height: 62, borderRadius: 31, borderWidth: 1, borderColor: C.hairline }} contentFit="cover" />
                    <View className="flex-1">
                      <Txt weight="extrabold" numberOfLines={2} style={{ fontSize: 15 }}>{w.recipe.title}</Txt>
                      <Txt weight="semibold" style={{ fontSize: 12, color: C.inkSoft }}>
                        {w.recipe.cookTime} min{w.recipe.nutrition ? ` · ${w.recipe.nutrition.calories} kcal · ${w.recipe.nutrition.protein}g protein` : ''}
                      </Txt>
                    </View>
                    <PressableScale testID={`plan-review-swap-${k}`} accessibilityLabel={`Swap ${lbl.long}`} haptics={false} onPress={() => swap(k)}>
                      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.cream }}><RefreshCw size={17} color={C.ink} /></View>
                    </PressableScale>
                    <PressableScale testID={`plan-review-remove-${k}`} accessibilityLabel={`Remove ${lbl.long}`} haptics={false} onPress={() => remove(k)}>
                      <View className="h-10 w-10 items-center justify-center rounded-full"><X size={17} color={C.inkSoft} /></View>
                    </PressableScale>
                  </View>
                </Animated.View>
              </Animated.View>
            );
          })}
          {!week.length ? <Txt weight="semibold" className="mt-6 text-center" style={{ color: C.inkSoft }}>Nothing matched every answer. Go back and loosen a filter or two.</Txt> : null}
        </ScrollView>
        <View className="absolute left-0 right-0 flex-row px-5" style={{ bottom: insets.bottom + 14, gap: 10 }}>
          <PressableScale testID="plan-review-redo" accessibilityRole="button" haptics={false} onPress={redo} style={{ flex: 1 }}>
            <View className="h-[56px] flex-row items-center justify-center rounded-full" style={{ gap: 7, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
              <RefreshCw size={17} color={C.ink} />
              <Txt weight="extrabold" style={{ fontSize: 15 }}>Redo all</Txt>
            </View>
          </PressableScale>
          <PressableScale testID="plan-review-confirm" accessibilityRole="button" haptics={false} disabled={!week.length} onPress={confirm} style={{ flex: 1.4 }}>
            <HardShadow color={C.honey} radius={30}>
              <View className="h-[56px] items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}>
                <Txt weight="extrabold" style={{ fontSize: 16, color: C.cream }}>Confirm & shop</Txt>
              </View>
            </HardShadow>
          </PressableScale>
        </View>
        <Confetti burst={burst} />
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-setup-screen">
      <View className="px-5" style={{ paddingTop: insets.top + 8 }}>
        <View className="flex-row items-center" style={{ gap: 12 }}>
          <PressableScale testID="plan-setup-back" accessibilityLabel="Back" onPress={back}>
            <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><ArrowLeft size={20} color={C.ink} /></View>
          </PressableScale>
          <View className="h-2 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: C.creamDeep }}>
            <Animated.View style={[{ height: '100%', borderRadius: 999, backgroundColor: C.ink }, barStyle]} />
          </View>
          <Txt weight="extrabold" style={{ fontSize: 12, color: C.inkSoft, width: 34, textAlign: 'right' }}>{i + 1}/{STEPS.length}</Txt>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={FadeInRight.duration(240).easing(Easing.out(Easing.cubic))} exiting={FadeOutLeft.duration(140)}>
          <Txt display weight="bold" style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.6 }}>{COPY[step].q}</Txt>
          {COPY[step].sub ? <Txt weight="semibold" className="mb-5 mt-1.5" style={{ fontSize: 14, color: C.inkSoft }}>{COPY[step].sub}</Txt> : <View className="h-5" />}
          {body}
        </Animated.View>
      </ScrollView>
      <View className="absolute left-0 right-0 px-5" style={{ bottom: insets.bottom + 14 }}>
        <PressableScale testID="plan-setup-continue" accessibilityRole="button" haptics={false} disabled={!canContinue} onPress={next}>
          <HardShadow color={C.honey} radius={30} enabled={canContinue}>
            <View className="h-[58px] items-center justify-center rounded-full" style={{ backgroundColor: canContinue ? C.ink : C.creamDeep }}>
              <Txt weight="extrabold" style={{ fontSize: 16, color: canContinue ? C.cream : C.inkFaint }}>{i === STEPS.length - 1 ? '✨ Build my week' : 'Continue'}</Txt>
            </View>
          </HardShadow>
        </PressableScale>
      </View>
    </View>
  );
}
