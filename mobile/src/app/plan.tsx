import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, ShoppingBasket, Plus, X } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { Confetti } from '@/components/confetti';
import { RecipeImage } from '@/components/recipe-image';
import { PressableScale, Txt } from '@/components/ui';
import { GenieIcon } from '@/components/genie-icon';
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
  const [extraSlots, setExtraSlots] = useState<boolean>(false);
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
    else toast(upcoming.length ? 'Everything for these meals is already on your list or in your kitchen.' : 'Plan a few meals first.');
    if (upcoming.length) {
      router.dismissAll();
      router.navigate('/groceries');
    }
  };

  const card = (e: PlanEntry) => {
    const r = findRecipe(e.recipeId);
    const m = r ? matchRecipe(r, pantry) : null;
    const today = dayLabel(e.date).isToday;
    return (
      <Animated.View key={e.id} entering={FadeIn} layout={LinearTransition} testID={`plan-entry-${e.id}`}>
        <PressableScale accessibilityRole="button" accessibilityLabel={`Open ${e.title}`} onPress={() => r && router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} scaleTo={0.985}>
          <View className="flex-row items-center" style={{ gap: 12 }}>
            <RecipeImage source={{ uri: r?.image }} style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: C.plateWheat }} contentFit="cover" />
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[15px] leading-[19px]" numberOfLines={2}>{e.title}</Txt>
              <Txt weight="bold" className="mt-0.5 text-[12px]" style={{ color: today ? (C.honeyDark ?? C.honeyText) : C.muted }}>
                {!r ? 'Recipe removed' : `${today ? 'Tonight · ' : ''}${r.cookTime} min · ${m && m.missing.length ? `need ${m.missing.length}` : 'ready'}`}
              </Txt>
            </View>
            <PressableScale testID={`plan-remove-${e.id}`} accessibilityLabel={`Remove ${e.title} from the plan`} onPress={() => { haptic.tap(); removeFromPlan(e.id); }}>
              <View className="h-9 w-9 items-center justify-center rounded-full"><X size={16} color={C.muted} /></View>
            </PressableScale>
          </View>
        </PressableScale>
      </Animated.View>
    );
  };

  const plannedCount = weekEntries.filter((e) => e.slot === 'dinner').length;

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-screen">
      <SheetHeader title="This week" subtitle={`${dayLabel(days[0]!).date} – ${dayLabel(days[6]!).date} · ${plannedCount} planned${emptyDinners ? ` · ${emptyDinners} open` : ''}`} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 130 }} showsVerticalScrollIndicator={false}>
        <View className="mb-4 flex-row items-center" style={{ gap: 8 }}>
          <PressableScale testID="plan-prev-week" accessibilityLabel="Previous week" onPress={() => { haptic.select(); setOffset(offset - 1); }}>
            <View className="h-9 w-9 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><ChevronLeft size={18} color={C.ink} /></View>
          </PressableScale>
          <Txt weight="extrabold" className="flex-1 text-center text-[14px]" style={{ color: C.inkSoft }}>{weekTitle(offset)}</Txt>
          <PressableScale testID="plan-next-week" accessibilityLabel="Next week" onPress={() => { haptic.select(); setOffset(offset + 1); }}>
            <View className="h-9 w-9 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><ChevronRight size={18} color={C.ink} /></View>
          </PressableScale>
        </View>

        <PressableScale testID="plan-auto-plan" accessibilityRole="button" accessibilityLabel={`Auto-Plan, ${autoPlan.on ? `on, ${autoPlanLabel(autoPlan)}` : 'off'}`} onPress={() => { haptic.tap(); router.push('/auto-plan'); }}>
          <View className="flex-row items-center rounded-[20px] px-3.5 py-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 12 }}>
            <GenieIcon size={34} />
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[14px]">Auto-Plan</Txt>
              <Txt weight="semibold" className="text-[12px]" style={{ color: C.muted }}>{autoPlan.on ? `${autoPlanLabel(autoPlan)} · fills your list too` : 'Plan every week for me'}</Txt>
            </View>
            <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: autoPlan.on ? C.forest : C.hairline, padding: 3, alignItems: autoPlan.on ? 'flex-end' : 'flex-start' }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#FBF6EA' }} />
            </View>
          </View>
        </PressableScale>

        {emptyDinners > 0 ? (
          <PressableScale testID="plan-autofill" accessibilityRole="button" accessibilityLabel={`${emptyDinners} open nights. Let FridgeGenie fill them`} onPress={hasPrefs ? fill : () => { haptic.medium(); router.push('/plan-setup'); }}>
            <View className="mt-3 flex-row items-center rounded-[22px] py-3 pl-2.5 pr-3.5" style={{ backgroundColor: C.selectedCard, gap: 12 }}>
              <GenieIcon size={58} />
              <View className="flex-1">
                <Txt display weight="bold" className="text-[19px]" style={{ color: C.ink }}>{emptyDinners} open night{emptyDinners === 1 ? '' : 's'}</Txt>
                <Txt weight="bold" className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>{hasPrefs ? 'Want me to fill them from your kitchen?' : 'Answer a few quick questions and I’ll fill them.'}</Txt>
              </View>
              <View className="h-10 items-center justify-center rounded-full px-4" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" className="text-[14px]" style={{ color: C.cream }}>{hasPrefs ? 'Fill' : 'Start'}</Txt></View>
            </View>
          </PressableScale>
        ) : null}
        {hasPrefs ? (
          <PressableScale testID="plan-magic" accessibilityRole="button" accessibilityLabel="Change plan preferences" onPress={() => { haptic.tap(); router.push('/plan-setup'); }} style={{ alignSelf: 'flex-start' }}>
            <Txt weight="extrabold" className="mt-3 text-[13px]" style={{ color: C.muted }}>Plan preferences ›</Txt>
          </PressableScale>
        ) : null}
        <View style={{ height: 10 }} />

        {days.map((d, i) => {
          const lbl = dayLabel(d);
          const entries = weekEntries.filter((e) => e.date === d);
          return (
            <Animated.View key={d} entering={FadeInDown.delay(i * 30).duration(220)} className="flex-row py-3" style={{ borderTopWidth: 1, borderTopColor: C.hairline, gap: 14 }} testID={`plan-day-${d}`}>
              <View style={{ width: 38, alignItems: 'center', paddingTop: 4 }}>
                <Txt label weight="extrabold" style={{ fontSize: 11, color: lbl.isToday ? (C.honeyDark ?? C.honeyText) : C.muted }}>{lbl.short.toUpperCase()}</Txt>
                {lbl.isToday ? (
                  <View className="mt-0.5 h-[34px] w-[34px] items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}><Txt display weight="bold" style={{ fontSize: 17, color: C.cream }}>{lbl.date.split(' ')[1]}</Txt></View>
                ) : (
                  <Txt display weight="bold" style={{ fontSize: 20, color: lbl.isPast ? C.muted : C.ink }}>{lbl.date.split(' ')[1]}</Txt>
                )}
              </View>
              <View className="flex-1" style={{ gap: 10, opacity: lbl.isPast ? 0.6 : 1 }}>
                {showSlots.map((slot) => {
                  const inSlot = entries.filter((e) => e.slot === slot);
                  const meta = SLOTS.find((x) => x.id === slot)!;
                  if (!inSlot.length && (slot !== 'dinner' || lbl.isPast)) return null;
                  return (
                    <View key={slot} style={{ gap: 8 }}>
                      {showSlots.length > 1 && inSlot.length ? <Txt label weight="extrabold" className="text-[11px]" style={{ color: C.muted, letterSpacing: 1 }}>{meta.label.toUpperCase()}</Txt> : null}
                      {inSlot.map(card)}
                      {!inSlot.length ? (
                        <PressableScale testID={`plan-add-${d}-${slot}`} accessibilityRole="button" accessibilityLabel={`Add dinner for ${lbl.long}`} onPress={() => router.push({ pathname: '/plan-add', params: { date: d, slot } })}>
                          <View className="h-[56px] flex-row items-center justify-center rounded-[14px]" style={{ gap: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.checkboxBorder }}>
                            <Plus size={15} color={C.muted} />
                            <Txt weight="bold" className="text-[14px]" style={{ color: C.muted }}>Add dinner</Txt>
                          </View>
                        </PressableScale>
                      ) : null}
                    </View>
                  );
                })}
                {!lbl.isPast && entries.length ? (
                  <PressableScale testID={`plan-add-${d}-more`} accessibilityRole="button" accessibilityLabel={`Add another meal for ${lbl.long}`} onPress={() => router.push({ pathname: '/plan-add', params: { date: d, slot: entries.some((e) => e.slot === 'dinner') ? 'lunch' : 'dinner' } })} style={{ alignSelf: 'flex-start' }}>
                    <Txt weight="bold" className="text-[12px]" style={{ color: C.muted }}>+ Add a meal</Txt>
                  </PressableScale>
                ) : null}
              </View>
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
          <View className="h-[56px] flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.ink, gap: 9 }}>
            <ShoppingBasket size={19} color={C.honey} />
            <Txt weight="extrabold" className="text-[16px]" style={{ color: C.cream }}>
              {upcoming.length ? `Add ${upcoming.length} meal${upcoming.length === 1 ? '' : 's'} to my list` : 'Add meals to shop for them'}
            </Txt>
          </View>
        </PressableScale>
      </View>
      <Confetti burst={burst} />
    </View>
  );
}
