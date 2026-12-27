import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { GenieAvatar } from '@/components/fridge-genie';
import { PressableScale, Txt } from '@/components/ui';
import { guideById, type GuideStep } from '@/lib/guides';
import { goBack } from '@/lib/nav';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

/** One step: a big friendly picture (icon + FridgeGenie + the button to look for), then the words. */
function StepCard({ step, index, total, width }: { step: GuideStep; index: number; total: number; width: number }) {
  const { C } = useTheme();
  const bob = useSharedValue(0);
  useEffect(() => { bob.value = withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1); }, [bob]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * bob.value }] }));
  const tap = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.05 * bob.value }] }));
  return (
    <View style={{ width, paddingHorizontal: 22 }} testID={`guide-step-${index}`}>
      <View className="items-center justify-center rounded-[32px]" style={{ height: 300, backgroundColor: C.selectedCard, overflow: 'hidden' }}>
        <View className="items-center justify-center rounded-full" style={{ width: 150, height: 150, backgroundColor: C.paper }}>
          <step.icon size={64} color={C.ink} strokeWidth={1.6} />
        </View>
        {step.look ? (
          <Animated.View style={[{ position: 'absolute', bottom: 26 }, tap]}>
            <View className="flex-row items-center rounded-full px-5" style={{ height: 46, backgroundColor: C.ink, gap: 8 }}>
              <Txt weight="extrabold" style={{ color: C.cream, fontSize: 15 }}>{step.look}</Txt>
            </View>
          </Animated.View>
        ) : null}
        <Animated.View style={[{ position: 'absolute', top: 18, right: 18 }, bobStyle]}><GenieAvatar size={64} /></Animated.View>
        <View className="absolute left-5 top-5 h-9 items-center justify-center rounded-full px-3" style={{ backgroundColor: C.paper }}>
          <Txt label weight="extrabold" style={{ fontSize: 12, letterSpacing: 1.2, color: C.ink, textTransform: 'uppercase' }}>Step {index + 1} of {total}</Txt>
        </View>
      </View>
      <Txt display weight="bold" className="mt-6" style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.6 }}>{step.title}</Txt>
      <Txt className="mt-2 text-[17px] leading-[25px]" style={{ color: C.inkSoft }}>{step.body}</Txt>
    </View>
  );
}

export default function GuideScreen() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const guide = guideById(String(id));
  const scroller = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  useEffect(() => { if (guide) useApp.getState().markGuideSeen(guide.id); }, [guide]);
  if (!guide) return null;
  const last = page === guide.steps.length - 1;
  const goTo = (p: number) => { scroller.current?.scrollTo({ x: p * width, animated: true }); setPage(p); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) { setPage(p); haptic.select(); }
  };
  const tryIt = () => { haptic.success(); router.dismissTo('/(tabs)'); setTimeout(() => guide.cta.go(), 350); };

  return (
    <View className="flex-1 bg-cream" testID={`guide-screen-${guide.id}`}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 22 }} className="flex-row items-center" >
        <PressableScale testID="guide-back" accessibilityRole="button" accessibilityLabel="Back" onPress={goBack}>
          <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}><ArrowLeft size={20} color={C.ink} /></View>
        </PressableScale>
        <Txt weight="extrabold" numberOfLines={1} className="ml-3 flex-1 text-[15px]">{guide.title}</Txt>
      </View>

      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} style={{ flexGrow: 0, marginTop: 18 }} testID="guide-pager">
        {guide.steps.map((s, i) => <StepCard key={s.title} step={s} index={i} total={guide.steps.length} width={width} />)}
      </ScrollView>

      <View className="flex-1" />
      <View style={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 16 }}>
        <View className="mb-4 flex-row justify-center" style={{ gap: 6 }}>
          {guide.steps.map((s, i) => (
            <PressableScale key={s.title} testID={`guide-dot-${i}`} accessibilityRole="button" accessibilityLabel={`Step ${i + 1}`} onPress={() => goTo(i)} haptics={false}>
              <View style={{ width: i === page ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === page ? C.ink : C.hairline }} />
            </PressableScale>
          ))}
        </View>
        {last ? (
          <Animated.View entering={FadeInDown.duration(260)}>
            <PressableScale testID="guide-try" accessibilityRole="button" accessibilityLabel={guide.cta.label} onPress={tryIt}>
              <View className="h-14 flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.honey, gap: 8 }}>
                <Txt weight="extrabold" style={{ fontSize: 17, color: C.onHoney }}>Try it now: {guide.cta.label}</Txt>
              </View>
            </PressableScale>
          </Animated.View>
        ) : (
          <PressableScale testID="guide-next" accessibilityRole="button" accessibilityLabel="Next step" onPress={() => goTo(page + 1)}>
            <View className="h-14 flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.ink, gap: 8 }}>
              <Txt weight="extrabold" style={{ fontSize: 17, color: C.cream }}>Next</Txt>
              <ArrowRight size={18} color={C.cream} />
            </View>
          </PressableScale>
        )}
      </View>
    </View>
  );
}
