import React from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { SheetHeader } from '@/components/app';
import { Button, Txt } from '@/components/ui';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { DAY_NAMES, autoPlanLabel, scheduleAutoPlan } from '@/lib/auto-plan';
import { DEFAULT_PREFS, buildMagicWeek } from '@/lib/magic-plan';
import { addPlanToGroceries, planRecipe } from '@/lib/plan';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

const TIMES: { hour: number; minute: number; label: string }[] = [
  { hour: 7, minute: 0, label: '7 AM' }, { hour: 8, minute: 0, label: '8 AM' }, { hour: 9, minute: 0, label: '9 AM' },
  { hour: 10, minute: 0, label: '10 AM' }, { hour: 12, minute: 0, label: 'Noon' }, { hour: 17, minute: 0, label: '5 PM' }, { hour: 19, minute: 0, label: '7 PM' },
];

function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }} onPressIn={onPress}>
      <View className="rounded-full px-4 py-2.5" style={{ backgroundColor: on ? C.ink : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
        <Txt weight="extrabold" className="text-[14px]" style={{ color: on ? C.cream : C.ink }}>{label}</Txt>
      </View>
    </Pressable>
  );
}

export default function AutoPlanScreen() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const a = useApp((s) => s.autoPlan);
  const days = useApp((s) => (s.planPrefs ?? DEFAULT_PREFS).days.length);
  const set = (next: Partial<typeof a>) => {
    haptic.tap();
    const st = useApp.getState();
    const merged = { ...a, ...next };
    // Turning it on (or moving it) waits for the next scheduled time rather than firing at once.
    st.setAutoPlanLast(new Date().toISOString());
    st.setAutoPlan(merged);
    void scheduleAutoPlan().then((ok) => { if (!ok) toast('Turn on notifications for Honey, Dinner? in Settings to get the heads-up.'); });
  };
  const planNow = () => {
    haptic.medium();
    const prefs = useApp.getState().planPrefs ?? DEFAULT_PREFS;
    const week = buildMagicWeek(prefs).filter(({ date }) => !useApp.getState().plan.some((e) => e.date === date && e.slot === 'dinner'));
    if (!week.length) { toast('Your coming dinners are already planned.'); router.replace('/plan'); return; }
    for (const { date, recipe } of week) planRecipe(recipe, date, 'dinner');
    const entries = useApp.getState().plan.filter((e) => week.some((w) => w.date === e.date) && e.slot === 'dinner');
    const { added } = addPlanToGroceries(entries);
    haptic.celebrate();
    toast(`Planned ${week.length} dinners${added ? ` · ${added} items on your list` : ''}.`);
    router.replace('/plan');
  };

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="auto-plan-screen">
      <SheetHeader title="Auto-Plan" subtitle="FridgeGenie plans your week for you, every week." />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 110 }}>
        <View className="items-center py-2"><AnimatedFridgeGenie size={96} mood="idle" testID="auto-plan-genie" /></View>

        <Pressable testID="auto-plan-toggle" accessibilityRole="switch" accessibilityState={{ checked: a.on }} onPress={() => set({ on: !a.on })}>
          <View className="mt-3 flex-row items-center rounded-2xl p-4" style={{ gap: 12, backgroundColor: a.on ? C.forest : C.paper, borderWidth: 1.5, borderColor: a.on ? C.forest : C.hairline }}>
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[17px]" style={{ color: a.on ? '#FFFFFF' : C.ink }}>{a.on ? `On · ${autoPlanLabel(a)}` : 'Plan my week automatically'}</Txt>
              <Txt weight="semibold" className="mt-0.5 text-[13px]" style={{ color: a.on ? '#FFFFFFCC' : C.inkSoft }}>{days} dinners + your grocery list, ready and waiting.</Txt>
            </View>
            <Switch accessible={false} value={a.on} onValueChange={(v) => set({ on: v })} trackColor={{ true: C.honey, false: C.line }} />
          </View>
        </Pressable>

        <View style={{ opacity: a.on ? 1 : 0.45 }} pointerEvents={a.on ? 'auto' : 'none'}>
          <Txt label weight="extrabold" className="mb-3 mt-7 text-[13px] uppercase tracking-widest" style={{ color: C.inkSoft }}>Which day</Txt>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {DAY_NAMES.map((d, i) => <Chip key={d} testID={`auto-plan-day-${i}`} label={d.slice(0, 3)} on={a.day === i} onPress={() => set({ day: i })} />)}
          </View>
          <Txt label weight="extrabold" className="mb-3 mt-6 text-[13px] uppercase tracking-widest" style={{ color: C.inkSoft }}>What time</Txt>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {TIMES.map((t) => <Chip key={t.label} testID={`auto-plan-time-${t.hour}`} label={t.label} on={a.hour === t.hour && a.minute === t.minute} onPress={() => set({ hour: t.hour, minute: t.minute })} />)}
          </View>
        </View>

        <View className="mt-7 rounded-2xl p-4" style={{ backgroundColor: C.paper, gap: 6 }}>
          <Txt weight="extrabold" className="text-[15px]">How it picks</Txt>
          <Txt weight="semibold" className="text-[14px] leading-5" style={{ color: C.inkSoft }}>Your eating style and allergies, what's in your kitchen, the days and stores from your plan setup, and the dinners you marked “Loved it”. Anything marked “Not again” stays out.</Txt>
          <Pressable testID="auto-plan-edit-setup" onPress={() => router.push('/plan-setup')}><Txt weight="extrabold" className="mt-1 text-[14px]" style={{ color: C.leafDark }}>Change days and preferences ›</Txt></Pressable>
        </View>
      </ScrollView>
      <View className="absolute bottom-0 left-0 right-0 px-5 pt-3" style={{ paddingBottom: Math.max(16, insets.bottom), backgroundColor: C.cream }}>
        <Button testID="auto-plan-now" label="Plan this week now" onPress={planNow} />
      </View>
    </View>
  );
}
