import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { Card, PressableScale, Txt } from '@/components/ui';
import { dayLabel, weekDays } from '@/lib/plan';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

/** Tonight screen: this week's dinners at a glance; tap to open the meal plan. */
export function WeekStrip() {
  const { C } = useTheme();
  const plan = useApp((s) => s.plan);
  const days = useMemo(() => weekDays(0), []);
  const dinners = days.map((d) => plan.find((e) => e.date === d && e.slot === 'dinner') ?? null);
  const planned = dinners.filter(Boolean).length;

  if (!planned) {
    return (
      <PressableScale testID="tonight-magic-plan" accessibilityRole="button" accessibilityLabel="Magic Meal Plan: plan your week in a minute" onPress={() => { haptic.medium(); router.push('/plan-setup'); }} style={{ marginBottom: 20 }}>
        <View className="flex-row items-center rounded-[24px] px-4 py-4" style={{ backgroundColor: C.leaf, borderWidth: 1.5, borderColor: C.ink, gap: 12 }}>
          <Txt style={{ fontSize: 30 }}>✨</Txt>
          <View className="flex-1">
            <Txt weight="extrabold" style={{ fontSize: 16, color: C.cream }}>Magic Meal Plan</Txt>
            <Txt weight="semibold" style={{ fontSize: 13, color: C.cream, opacity: 0.92 }}>Plan the whole week in a minute, then shop in one tap.</Txt>
          </View>
          <ChevronRight size={20} color={C.cream} />
        </View>
      </PressableScale>
    );
  }
  return (
    <PressableScale testID="tonight-week-strip" accessibilityRole="button" accessibilityLabel={`Meal plan, ${planned} dinners planned this week`} onPress={() => { haptic.tap(); router.push('/plan'); }} style={{ flex: 1 }}>
      <Card style={{ flex: 1, minHeight: 120, justifyContent: 'space-between' }}>
        <View className="flex-row items-center justify-between">
          <CalendarDays size={22} color={C.ink} />
          <Txt className="text-[13px]" style={{ color: C.inkSoft }}>{planned ? `${planned} planned` : 'Nothing yet'}</Txt>
        </View>
        <View>
          <Txt weight="extrabold" className="mt-2 text-[15px] leading-5">This week</Txt>
          <View className="mt-1.5 flex-row justify-between">
            {days.map((d, i) => {
              const lbl = dayLabel(d);
              const has = !!dinners[i];
              return (
                <View key={d} className="items-center justify-center rounded-full" style={{ width: 17, height: 17, backgroundColor: has ? C.honey : 'transparent', borderWidth: lbl.isToday ? 1.5 : 0, borderColor: C.ink, opacity: lbl.isPast && !has ? 0.4 : 1 }}>
                  <Txt weight="extrabold" style={{ fontSize: 9, lineHeight: 11, color: has ? C.onHoney : C.inkSoft }}>{lbl.short[0]}</Txt>
                </View>
              );
            })}
          </View>
        </View>
      </Card>
    </PressableScale>
  );
}
