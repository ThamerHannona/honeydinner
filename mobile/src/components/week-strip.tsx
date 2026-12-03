import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, Sparkles } from 'lucide-react-native';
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
    // Same size and shape as the "Cook from my kitchen" tile beside it, so the pair reads as one row.
    return (
      <PressableScale testID="tonight-magic-plan" accessibilityRole="button" accessibilityLabel="Magic Meal Plan: plan your week in a minute" onPress={() => { haptic.medium(); router.push('/plan-setup'); }} style={{ flex: 1 }}>
        <Card style={{ flex: 1, minHeight: 120, justifyContent: 'space-between' }}>
          <View className="flex-row items-center justify-between">
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.honey, borderWidth: 1.5, borderColor: C.ink }}>
              <CalendarDays size={20} color={C.ink} />
            </View>
            <Sparkles size={18} color={C.honey} fill={C.honey} />
          </View>
          <View>
            <Txt weight="extrabold" className="mt-2 text-[15px] leading-5">Plan my week</Txt>
            <Txt className="text-[12px] leading-4" style={{ color: C.inkSoft }}>Magic Meal Plan</Txt>
          </View>
        </Card>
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
