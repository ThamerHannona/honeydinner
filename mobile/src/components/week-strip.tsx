import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { PressableScale, Txt } from '@/components/ui';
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
  const todayIdx = days.findIndex((d) => dayLabel(d).isToday);
  const next = dinners.slice(Math.max(0, todayIdx)).find(Boolean) ?? null;

  return (
    <PressableScale testID="tonight-week-strip" accessibilityRole="button" accessibilityLabel={`Meal plan, ${planned} dinners planned this week`} onPress={() => { haptic.tap(); router.push('/plan'); }} style={{ marginBottom: 20 }}>
      <View className="rounded-[22px] px-4 py-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
        <View className="flex-row items-center" style={{ gap: 10 }}>
          <CalendarDays size={20} color={C.ink} />
          <View className="flex-1">
            <Txt weight="extrabold" className="text-[15px]">{planned ? `${planned} dinner${planned === 1 ? '' : 's'} planned this week` : 'Plan this week’s dinners'}</Txt>
            <Txt weight="semibold" className="text-[12px]" style={{ color: C.inkSoft }} numberOfLines={1}>
              {next ? `Next up: ${next.title}` : 'FridgeGenie can fill the week from your kitchen'}
            </Txt>
          </View>
          <ChevronRight size={18} color={C.inkSoft} />
        </View>
        <View className="mt-2.5 flex-row" style={{ gap: 5 }}>
          {days.map((d, i) => {
            const lbl = dayLabel(d);
            const has = !!dinners[i];
            return (
              <View key={d} className="flex-1 items-center rounded-xl py-1.5" style={{ backgroundColor: has ? C.honey : lbl.isToday ? C.cream : 'transparent', borderWidth: lbl.isToday ? 1.5 : 0, borderColor: C.ink, opacity: lbl.isPast && !has ? 0.45 : 1 }}>
                <Txt weight="extrabold" style={{ fontSize: 11, color: has ? C.onHoney : C.inkSoft }}>{lbl.short[0]}</Txt>
                <Txt style={{ fontSize: 11 }}>{has ? '🍽️' : '·'}</Txt>
              </View>
            );
          })}
        </View>
      </View>
    </PressableScale>
  );
}
