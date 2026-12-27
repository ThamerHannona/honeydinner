import { TourTarget } from '@/components/tour';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';
import { PressableScale, Txt } from '@/components/ui';
import { GenieIcon } from '@/components/genie-icon';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { dayLabel, weekDays } from '@/lib/plan';
import { useApp } from '@/lib/store';
import { fonts, haptic, softShadow } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

/** Tonight screen: slanted green "Cook from my kitchen" banner with FridgeGenie. */
export function CookBanner() {
  const { C, isDark } = useTheme();
  const [w, setW] = useState(0);
  const H = 96;
  const slant = 14;
  return (
    <PressableScale testID="tonight-genie-chef" accessibilityRole="button" accessibilityLabel="Cook from my kitchen: tell FridgeGenie what you have" onPress={() => { haptic.medium(); router.push('/genie-chef'); }} style={{ marginBottom: 22, marginHorizontal: -4 }}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: H, justifyContent: 'center' }, softShadow(isDark)]}>
        {w ? (
          <Svg width={w} height={H} style={{ position: 'absolute', top: 0, left: 0 }}>
            <Path d={`M ${slant * 0.6} 4 L ${w} 0 L ${w - slant} ${H} L 0 ${H - 2} Z`} fill={C.leaf} />
          </Svg>
        ) : null}
        <View className="flex-row items-center" style={{ paddingLeft: 10, paddingRight: 22, gap: 8 }}>
          <AnimatedFridgeGenie size={52} mood="idle" testID="tonight-genie-chef-mascot" />
          <View className="flex-1">
            <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: fonts.display, fontSize: 23, lineHeight: 28, letterSpacing: -0.6, color: '#FFFFFF' }}>Cook from my kitchen</Txt>
            <Txt weight="semibold" style={{ fontSize: 14, color: '#FFFFFF', opacity: 0.92 }}>Tell me what you have</Txt>
          </View>
          <View className="items-center justify-center rounded-full" style={{ width: 44, height: 44, backgroundColor: C.ink }}>
            <ArrowRight size={22} color={C.cream} strokeWidth={2.5} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

/** Tonight screen: this week's dinners at a glance. Days with a dinner planned are filled honey. */
export function WeekStrip() {
  const { C } = useTheme();
  const plan = useApp((s) => s.plan);
  const days = useMemo(() => weekDays(0), []);
  const dinners = days.map((d) => plan.find((e) => e.date === d && e.slot === 'dinner') ?? null);
  const planned = dinners.filter(Boolean).length;
  const go = () => { haptic.tap(); router.push(planned ? '/plan' : '/plan-setup'); };

  return (
    <View testID={planned ? 'tonight-week-strip' : 'tonight-magic-plan'} style={{ marginBottom: 24 }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={planned ? `Meal plan, ${planned} dinners planned this week` : 'Plan my week with Magic Meal Plan'} onPress={go}>
        <View className="flex-row items-end justify-between">
          <Txt style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.4, color: C.ink }}>THIS WEEK</Txt>
          <Txt style={{ fontFamily: fonts.display, fontSize: 16, color: C.inkSoft }}>{planned ? `${planned} meal${planned === 1 ? '' : 's'} planned` : 'Nothing planned yet'}</Txt>
        </View>
        <View className="mt-3 flex-row justify-between" style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.hairline }}>
          {days.map((d, i) => {
            const lbl = dayLabel(d);
            const has = !!dinners[i];
            return (
              <View key={d} className="items-center justify-center rounded-full" style={{ width: 36, height: 36, backgroundColor: has ? C.honey : 'transparent', borderWidth: lbl.isToday && !has ? 1.5 : 0, borderColor: C.ink, opacity: lbl.isPast && !has ? 0.45 : 1 }}>
                <Txt weight="extrabold" style={{ fontSize: 15, color: has ? C.onHoney : C.inkSoft }}>{lbl.short[0]}</Txt>
              </View>
            );
          })}
        </View>
      </PressableScale>
      <PressableScale accessibilityRole="link" accessibilityLabel={planned ? 'View meal plan' : 'Plan my week'} onPress={go} style={{ alignSelf: 'flex-start' }}>
        <View className="mt-3 flex-row items-center" style={{ gap: 6 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 17, color: C.ink, textDecorationLine: 'underline' }}>{planned ? 'View meal plan' : 'Plan my week ✨'}</Txt>
          <ArrowRight size={18} color={C.ink} />
        </View>
      </PressableScale>
    </View>
  );
}

/**
 * Tonight screen (Final design): two calm side-by-side tiles. The genie marks FridgeGenie;
 * the week tile shows seven day bars, honey where a dinner is planned.
 */
export function QuickTiles({ useUpCount }: { useUpCount: number }) {
  const { C } = useTheme();
  const plan = useApp((s) => s.plan);
  const days = useMemo(() => weekDays(0), []);
  const has = days.map((d) => plan.some((e) => e.date === d && e.slot === 'dinner'));
  const planned = has.filter(Boolean).length;
  const tile = { height: 104, borderRadius: 22, borderWidth: 1, borderColor: C.hairline, backgroundColor: C.paper, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'space-between' as const, overflow: 'hidden' as const };
  return (
    <View className="flex-row" style={{ gap: 12, marginBottom: 24 }} testID="tonight-quick-tiles">
      <TourTarget id="tile-genie" style={{ flex: 1 }}>
      <PressableScale testID="tonight-genie-chef" accessibilityRole="button" accessibilityLabel={`What can I make? Ask FridgeGenie${useUpCount ? `, ${useUpCount} to use up` : ''}`} style={{ flex: 1 }} onPress={() => { haptic.medium(); router.push('/genie-chef'); }}>
        <View style={tile}>
          <GenieIcon size={42} />
          <View>
            <Txt weight="extrabold" style={{ fontSize: 15 }}>What can I make?</Txt>
            <Txt weight="bold" style={{ fontSize: 12, marginTop: 2, color: useUpCount ? '#B03A1F' : C.muted }}>{useUpCount ? `${useUpCount} to use up` : 'From your kitchen'}</Txt>
          </View>
        </View>
      </PressableScale>
      </TourTarget>
      <TourTarget id="tile-week" style={{ flex: 1 }}>
      <PressableScale testID="tonight-week-strip" accessibilityRole="button" accessibilityLabel={`This week, ${planned} of 7 dinners planned`} style={{ flex: 1 }} onPress={() => { haptic.tap(); router.push('/plan'); }}>
        <View style={tile}>
          <View className="flex-row" style={{ gap: 4, marginTop: 4 }}>
            {days.map((d, i) => {
              const lbl = dayLabel(d);
              return <View key={d} style={{ flex: 1, height: 20, borderRadius: 6, backgroundColor: has[i] ? C.honey : C.quietFill, borderWidth: lbl.isToday ? 1.5 : 0, borderColor: C.ink, opacity: lbl.isPast && !has[i] ? 0.5 : 1 }} />;
            })}
          </View>
          <View>
            <Txt weight="extrabold" style={{ fontSize: 15 }}>This week</Txt>
            <Txt weight="bold" style={{ fontSize: 12, marginTop: 2, color: C.muted }}>{planned ? `${planned} of 7 planned` : 'Plan my week'}</Txt>
          </View>
        </View>
      </PressableScale>
      </TourTarget>
    </View>
  );
}
