import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, ShoppingBasket, Sparkles, Plus, X } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { Confetti } from '@/components/confetti';
import { RecipeImage } from '@/components/recipe-image';
import { HardShadow, PressableScale, Txt } from '@/components/ui';
import { findRecipe } from '@/lib/catalog';
import { matchRecipe } from '@/lib/kitchen';
import { autoPlanLabel } from '@/lib/auto-plan';
import { SLOTS, addPlanToGroceries, autoPlanWeek, dayLabel, weekDays, weekTitle } from '@/lib/plan';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { MealSlot, PlanEntry } from '@/lib/types';

export default function PlanScreen() {
  const autoPlan = useApp((s) => s.autoPlan);
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const plan = useApp((s) => s.plan);
  const pantry = useApp((s) => s.pantry);
  const removeFromPlan = useApp((s) => s.removeFromPlan);
  const hasPrefs = useApp((s) => !!s.planPrefs);
  const [offset, setOffset] = useState<number>(() => (new Date().getDay() === 0 || new Date().getDay() === 6 ? 1 : 0)); // on weekends, plan the coming week
  const [burst, setBurst] = useState<number>(0);
  const [extraSlots, setExtraSlots] = useState<boolean>(true);
  const days = useMemo(() => weekDays(offset), [offset]);
  const weekEntries = useMemo(() => plan.filter((e) => days.includes(e.date)), [plan, days]);
  const upcoming = weekEntries.filter((e) => !dayLabel(e.date).isPast);
  const emptyDinners = days.filter((d) => !dayLabel(d).isPast && !plan.some((e) => e.date === d && e.slot === 'dinner')).length;
  const showSlots: MealSlot[] = extraSlots || weekEntries.some((e) => e.slot !== 'dinner') ? ['breakfast', 'lunch', 'dinner', 'snack'] : ['dinner'];

  const fill = () => {
    haptic.medium();
    const n = autoPlanWeek(days);
    if (n) { setBurst((b) => b + 1); haptic.success(); toast(`FridgeGenie planned ${n} dinner${n === 1 ? '' : 's'} from your kitchen.`); }
    else toast('Every dinner this week is already planned.');
  };
  const shop = () => {
    haptic.medium();
    const { added, meals } = addPlanToGroceries(upcoming);
    if (added) { haptic.success(); toast(`Added ${added} item${added === 1 ? '' : 's'} for ${meals} meal${meals === 1 ? '' : 's'} to your list.`); }
    else toast(upcoming.length ? 'You already have everything for these meals.' : 'Plan a few meals first.');
    if (upcoming.length) {
      router.dismissAll();
      router.navigate('/groceries');
    }
  };

  const card = (e: PlanEntry) => {
    const r = findRecipe(e.recipeId);
    const m = r ? matchRecipe(r, pantry) : null;
    return (
      <Animated.View key={e.id} entering={FadeIn} layout={LinearTransition} testID={`plan-entry-${e.id}`}>
        <PressableScale accessibilityRole="button" accessibilityLabel={`Open ${e.title}`} onPress={() => r && router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}>
          <View className="flex-row items-center rounded-[20px] p-2.5" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 12 }}>
            <RecipeImage source={{ uri: r?.image }} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: C.ink }} contentFit="cover" />
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[15px]" numberOfLines={2}>{e.title}</Txt>
              <Txt weight="semibold" className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>
                {!r ? 'Recipe removed' : m && m.missing.length ? `${r.cookTime} min · need ${m.missing.length}` : `${r.cookTime} min · ready`}
              </Txt>
            </View>
            <PressableScale testID={`plan-remove-${e.id}`} accessibilityLabel={`Remove ${e.title} from the plan`} onPress={() => { haptic.tap(); removeFromPlan(e.id); }}>
              <View className="h-9 w-9 items-center justify-center rounded-full"><X size={17} color={C.inkSoft} /></View>
            </PressableScale>
          </View>
        </PressableScale>
      </Animated.View>
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-screen">
      <SheetHeader title="Meal plan" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 130 }} showsVerticalScrollIndicator={false}>
        {/* week switcher */}
        <View className="mb-3 flex-row items-center justify-between">
          <PressableScale testID="plan-prev-week" accessibilityLabel="Previous week" onPress={() => { haptic.select(); setOffset(offset - 1); }}>
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><ChevronLeft size={20} color={C.ink} /></View>
          </PressableScale>
          <View className="items-center">
            <Txt display weight="bold" className="text-[22px]">{weekTitle(offset)}</Txt>
            <Txt className="text-[13px]" style={{ color: C.inkSoft }}>{dayLabel(days[0]!).date} – {dayLabel(days[6]!).date}</Txt>
          </View>
          <PressableScale testID="plan-next-week" accessibilityLabel="Next week" onPress={() => { haptic.select(); setOffset(offset + 1); }}>
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.paper }}><ChevronRight size={20} color={C.ink} /></View>
          </PressableScale>
        </View>

        <PressableScale testID="plan-magic" accessibilityRole="button" accessibilityLabel="Magic Meal Plan: answer a few questions and get a full week" onPress={() => { haptic.medium(); router.push('/plan-setup'); }}>
          <HardShadow color={C.ink} radius={26}>
            <View className="mb-3 flex-row items-center rounded-[26px] p-4" style={{ backgroundColor: C.leaf, borderWidth: 1.5, borderColor: C.ink, gap: 12 }}>
              <Txt style={{ fontSize: 28 }}>✨</Txt>
              <View className="flex-1">
                <Txt weight="extrabold" style={{ fontSize: 16, color: C.cream }}>{hasPrefs ? 'Magic Meal Plan: build my week' : 'Magic Meal Plan'}</Txt>
                <Txt weight="semibold" style={{ fontSize: 13, color: C.cream, opacity: 0.9 }}>{hasPrefs ? 'Uses your answers. Swap any night, then shop in one tap.' : 'Answer 10 quick questions. Get a whole week of dinners and the shopping list.'}</Txt>
              </View>
            </View>
          </HardShadow>
        </PressableScale>
        <PressableScale testID="plan-auto-plan" accessibilityRole="button" accessibilityLabel="Auto-Plan settings" onPress={() => { haptic.tap(); router.push('/auto-plan'); }} style={{ alignSelf: 'flex-start' }}>
          <View className="mb-4 mt-1 flex-row items-center rounded-full px-3.5 py-2" style={{ gap: 6, backgroundColor: autoPlan.on ? C.ink : C.paper, borderWidth: 1.5, borderColor: C.ink }}>
            <Txt style={{ fontSize: 14 }}>🔁</Txt>
            <Txt weight="extrabold" className="text-[13px]" style={{ color: autoPlan.on ? C.cream : C.ink }}>{autoPlan.on ? `Auto-Plan · ${autoPlanLabel(autoPlan)}` : 'Plan my week automatically'}</Txt>
          </View>
        </PressableScale>
        {emptyDinners > 0 ? (
          <PressableScale testID="plan-autofill" accessibilityRole="button" accessibilityLabel="Let FridgeGenie plan the empty dinners" onPress={fill}>
            <View className="mb-5 flex-row items-center rounded-[20px] p-4" style={{ backgroundColor: C.honey, borderWidth: 1.5, borderColor: C.ink, gap: 12 }}>
              <Sparkles size={22} color={C.onHoney} />
              <View className="flex-1">
                <Txt weight="extrabold" className="text-[16px]" style={{ color: C.onHoney }}>Plan my week</Txt>
                <Txt className="text-[13px]" style={{ color: C.onHoney }}>Fill {emptyDinners} empty dinner{emptyDinners === 1 ? '' : 's'}</Txt>
              </View>
            </View>
          </PressableScale>
        ) : null}

        {days.map((d, i) => {
          const lbl = dayLabel(d);
          const entries = weekEntries.filter((e) => e.date === d);
          return (
            <Animated.View key={d} entering={FadeInDown.delay(i * 30).duration(220)} className="py-3" style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.hairline, opacity: lbl.isPast ? 0.5 : 1 }} testID={`plan-day-${d}`}>
              {showSlots.map((slot, si) => {
                const inSlot = entries.filter((e) => e.slot === slot);
                const meta = SLOTS.find((x) => x.id === slot)!;
                return (
                  <View key={slot} style={{ gap: 8, marginTop: si ? 8 : 0 }}>
                    <View className="flex-row items-center" style={{ gap: 8, minHeight: 36 }}>
                      {si === 0 ? (
                        <>
                          <Txt display weight="bold" className="text-[18px]">{lbl.long}</Txt>
                          <Txt className="text-[13px]" style={{ color: C.inkSoft }}>{lbl.date}</Txt>
                        </>
                      ) : null}
                      {showSlots.length > 1 ? <Txt label weight="extrabold" className="text-[12px]" style={{ color: C.inkSoft, letterSpacing: 1, marginLeft: si === 0 ? 4 : 0 }}>{meta.label.toUpperCase()}</Txt> : null}
                      <View className="flex-1" />
                      {!lbl.isPast ? (
                        <PressableScale testID={`plan-add-${d}-${slot}`} accessibilityRole="button" accessibilityLabel={`Add ${meta.label.toLowerCase()} for ${lbl.long}`} onPress={() => router.push({ pathname: '/plan-add', params: { date: d, slot } })}>
                          <View className="h-9 flex-row items-center rounded-full px-3" style={{ gap: 4, borderWidth: 1, borderColor: C.hairline }}>
                            <Plus size={14} color={C.ink} />
                            <Txt weight="extrabold" className="text-[13px]">Add</Txt>
                          </View>
                        </PressableScale>
                      ) : null}
                    </View>
                    {inSlot.map(card)}
                  </View>
                );
              })}
            </Animated.View>
          );
        })}
        {!extraSlots && showSlots.length === 1 ? (
          <PressableScale testID="plan-show-all-meals" accessibilityRole="button" onPress={() => { haptic.select(); setExtraSlots(true); }} style={{ alignSelf: 'center' }}>
            <Txt weight="extrabold" className="py-3 text-[14px]" style={{ color: C.inkSoft, textDecorationLine: 'underline' }}>Add breakfast, lunch and snacks</Txt>
          </PressableScale>
        ) : null}
      </ScrollView>

      {/* shop the week */}
      <View className="absolute left-0 right-0 px-5" style={{ bottom: insets.bottom + 14, zIndex: 2, elevation: 4 }} pointerEvents="box-none">
        <PressableScale testID="plan-add-to-list" accessibilityRole="button" accessibilityLabel="Add this week's meals to the grocery list" onPress={shop}>
          <HardShadow color={C.honey} radius={32}>
            <View className="h-[58px] flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.ink, gap: 9 }}>
              <ShoppingBasket size={19} color={C.cream} />
              <Txt weight="extrabold" className="text-[16px]" style={{ color: C.cream }}>
                {upcoming.length ? `Shop for ${upcoming.length} meal${upcoming.length === 1 ? '' : 's'}` : 'Add meals to shop for them'}
              </Txt>
            </View>
          </HardShadow>
        </PressableScale>
      </View>
      <Confetti burst={burst} />
    </View>
  );
}
