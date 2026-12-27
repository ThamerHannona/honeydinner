import { useTheme } from '@/lib/theme-context';
import React, { useEffect, useRef } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Redirect, Tabs, router } from 'expo-router';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Book, Home, List, Plus, Refrigerator } from 'lucide-react-native';
import { PressableScale, StatusScrim, Txt } from '@/components/ui';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { TourOverlay, TourTarget } from '@/components/tour';

const ITEMS = [
  { name: 'index', title: 'Tonight', testID: 'tab-tonight', Icon: Home },
  { name: 'recipes', title: 'Recipes', testID: 'tab-recipes', Icon: Book },
  { name: 'pantry', title: 'Kitchen', testID: 'tab-pantry', Icon: Refrigerator },
  { name: 'groceries', title: 'List', testID: 'tab-groceries', Icon: List },
];

// Crisp motion: a single honey pill glides between tabs. The leading edge moves first and the trailing
// edge catches up, so it stretches like a drop of honey, then settles with no wobble.
const lead = { damping: 30, stiffness: 520, mass: 0.7 };
const trail = { damping: 30, stiffness: 300, mass: 0.8 };
const crisp = { duration: 170, easing: Easing.out(Easing.cubic) };

function TabItem({ item, active, onPress, onLayout }: { item: (typeof ITEMS)[number]; active: boolean; onPress: () => void; onLayout: (x: number, w: number) => void }) {
  const { C } = useTheme();
  const on = useSharedValue(active ? 1 : 0);
  const press = useSharedValue(1);
  const pop = useSharedValue(1);
  useEffect(() => {
    on.value = withTiming(active ? 1 : 0, crisp);
    if (active) pop.value = withSequence(withTiming(1.16, { duration: 110, easing: Easing.out(Easing.quad) }), withSpring(1, { damping: 12, stiffness: 260, mass: 0.6 }));
  }, [active, on, pop]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * on.value }, { scale: press.value * pop.value * (1 + 0.06 * on.value) }, { rotate: `${(pop.value - 1) * -40}deg` }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: 0.72 + 0.28 * on.value }));
  return (
    <Pressable
      testID={item.testID}
      accessibilityRole="tab"
      accessibilityLabel={item.title}
      accessibilityState={{ selected: active }}
      className="flex-1 items-center justify-center"
      style={{ minHeight: 44 }}
      onLayout={(e) => onLayout(e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
      onPressIn={() => { press.value = withTiming(0.88, { duration: 90, easing: Easing.out(Easing.quad) }); }}
      onPressOut={() => { press.value = withSpring(1, lead); }}
      onPress={() => { if (!active) haptic.soft(); else haptic.select(); onPress(); }}
    >
      <View style={{ alignItems: 'center', gap: 3 }}>
        <Animated.View style={[{ width: 48, height: 30, alignItems: 'center', justifyContent: 'center' }, iconStyle]}>
          <item.Icon size={22} strokeWidth={active ? 2.3 : 1.9} color={active ? C.ink : C.muted} />
        </Animated.View>
        <Animated.View style={labelStyle}>
          <Txt weight={active ? 'extrabold' : 'semibold'} style={{ fontSize: 11, color: active ? C.ink : C.muted }}>{item.title}</Txt>
        </Animated.View>
      </View>
    </Pressable>
  );
}

function DinnerTabBar({ state, navigation }: BottomTabBarProps) {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 8);
  const slots = useRef<Record<string, { x: number; w: number }>>({});
  const left = useSharedValue(-1);
  const right = useSharedValue(-1);
  const fab = useSharedValue(0);
  const activeName = state.routes[state.index]?.name ?? 'index';
  const PILL = 48;
  const place = (name: string, animate: boolean) => {
    const slot = slots.current[name];
    if (!slot) return;
    const l = slot.x + (slot.w - PILL) / 2;
    const r = l + PILL;
    if (!animate || left.value < 0) { left.value = l; right.value = r; return; }
    const forward = l > left.value;
    left.value = withSpring(l, forward ? trail : lead);
    right.value = withSpring(r, forward ? lead : trail);
  };
  useEffect(() => { place(activeName, true); }, [activeName]); // eslint-disable-line react-hooks/exhaustive-deps
  const pillStyle = useAnimatedStyle(() => ({ opacity: left.value < 0 ? 0 : 1, transform: [{ translateX: left.value }], width: Math.max(PILL * 0.6, right.value - left.value) }));
  const fabStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${fab.value * 90}deg` }, { scale: 1 - fab.value * 0.06 }] }));

  return (
    // Floating cream pill (Final design): hairline border, soft shadow, calm honey + in the middle.
    <View testID="dinner-tab-bar" style={{ backgroundColor: C.cream, paddingLeft: Math.max(16, insets.left), paddingRight: Math.max(16, insets.right), paddingBottom: bottom, paddingTop: 6 }}>
      <View className="flex-row items-center" style={{ height: 64, borderRadius: 32, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, paddingHorizontal: 6, shadowColor: '#14110D', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 7, left: 0, height: 32, borderRadius: 16, backgroundColor: C.quietFill }, pillStyle]} />
        {ITEMS.map((item, index) => {
          const route = state.routes.find((r) => r.name === item.name);
          if (!route) return null;
          const active = state.routes[state.index]?.key === route.key;
          return (
            <React.Fragment key={item.name}>
              {index === 2 ? (
                <TourTarget id="fab" style={{ width: 64, alignItems: 'center' }}>
                  <PressableScale testID="fab-add" accessibilityRole="button" accessibilityLabel="Add recipe or scan your kitchen" haptics={false} scaleTo={0.9}
                    onPress={() => {
                      haptic.medium();
                      fab.value = withSequence(withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) }), withTiming(0, { duration: 260, easing: Easing.inOut(Easing.cubic) }));
                      router.push('/add-sheet');
                    }}>
                    <View className="items-center justify-center rounded-full bg-honey" style={{ width: 50, height: 50 }}>
                      <Animated.View style={fabStyle}><Plus size={26} strokeWidth={2.6} color={C.onHoney} /></Animated.View>
                    </View>
                  </PressableScale>
                </TourTarget>
              ) : null}
              <TourTarget id={`tab-${item.name}`} style={{ flex: 1 }}>
              <TabItem
                item={item}
                active={active}
                onLayout={(x, w) => { slots.current[item.name] = { x, w }; if (item.name === activeName) place(item.name, false); }}
                onPress={() => {
                  const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!active && !event.defaultPrevented) navigation.navigate(route.name, route.params);
                }}
              />
              </TourTarget>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

/** Each tab settles in when you arrive: a quick rise + fade from 55%, never from blank,
 *  so a stalled animation can't hide the screen (what the old built-in transition did). */
function TabSettle({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const t = useSharedValue(1);
  useEffect(() => {
    if (focused && !reduced) { t.value = 0; t.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }); }
  }, [focused, reduced, t]);
  const style = useAnimatedStyle(() => ({ flex: 1, opacity: 0.55 + 0.45 * t.value, transform: [{ translateY: 10 * (1 - t.value) }, { scale: 0.992 + 0.008 * t.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export default function TabLayout() {
  const { C } = useTheme();
  const onboarded = useApp((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    // No built-in scene animation: the 'shift' transition left tabs blank for seconds on some
    // switches (build 76–79 videos). Tabs are pre-rendered (lazy: false) so switching is instant;
    // the gliding pill + haptic in DinnerTabBar carries the motion.
    <View style={{ flex: 1, backgroundColor: C.cream }}>
    <Tabs tabBar={(props) => <DinnerTabBar {...props} />} screenLayout={({ children }) => <TabSettle>{children}</TabSettle>} screenOptions={{ headerShown: false, animation: 'none', lazy: false, sceneStyle: { backgroundColor: C.cream } }}>
      <Tabs.Screen name="index" options={{ title: 'Tonight' }} />
      <Tabs.Screen name="recipes" options={{ title: 'Recipes' }} />
      <Tabs.Screen name="pantry" options={{ title: 'Kitchen' }} />
      <Tabs.Screen name="groceries" options={{ title: 'List' }} />
    </Tabs>
    <StatusScrim />
    <TourOverlay />
    </View>
  );
}
