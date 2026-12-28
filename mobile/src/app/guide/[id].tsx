import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { GenieAvatar } from '@/components/fridge-genie';
import { PressableScale, Txt } from '@/components/ui';
import { GUIDE_PHOTOS, guideById, type GuideStep } from '@/lib/guides';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { goBack } from '@/lib/nav';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

/** One step: a real-life photo with a piece of the app on top (the button to tap, or a little
 *  notification-style card), FridgeGenie peeking in, then the words. */
function StepCard({ step, index, total, width }: { step: GuideStep; index: number; total: number; width: number }) {
  const { C } = useTheme();
  const bob = useSharedValue(0);
  useEffect(() => { bob.value = withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0, { duration: 1100 })), -1); }, [bob]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * bob.value }] }));
  // A finger that taps the button: down, press, up.
  const tapV = useSharedValue(0);
  useEffect(() => { tapV.value = withRepeat(withSequence(withTiming(0, { duration: 500 }), withTiming(1, { duration: 220 }), withTiming(0, { duration: 260 }), withTiming(0, { duration: 700 })), -1); }, [tapV]);
  const pill = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * tapV.value }] }));
  const finger = useAnimatedStyle(() => ({ transform: [{ translateY: 10 - 10 * tapV.value }, { translateX: 6 - 6 * tapV.value }, { scale: 1 - 0.08 * tapV.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: tapV.value * 0.9, transform: [{ scale: 0.6 + 0.6 * tapV.value }] }));
  return (
    <View style={{ width, paddingHorizontal: 22 }} testID={`guide-step-${index}`}>
      <View style={{ height: 380, borderRadius: 32, overflow: 'hidden', backgroundColor: C.selectedCard }}>
        <Image source={GUIDE_PHOTOS[step.photo]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition="top" transition={200} />
        <LinearGradient colors={['rgba(20,17,13,0)', 'rgba(20,17,13,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 190 }} />
        <View className="absolute left-4 top-4 h-9 items-center justify-center rounded-full px-3" style={{ backgroundColor: 'rgba(255,255,255,0.92)' }}>
          <Txt label weight="extrabold" style={{ fontSize: 12, letterSpacing: 1.2, color: C.ink, textTransform: 'uppercase' }}>Step {index + 1} of {total}</Txt>
        </View>
        <Animated.View style={[{ position: 'absolute', top: 12, right: 14 }, bobStyle]}><GenieAvatar size={60} /></Animated.View>

        {step.look ? (
          <Animated.View entering={FadeInDown.duration(380).delay(150)} style={{ position: 'absolute', left: 0, right: 0, bottom: 18, alignItems: 'center' }}>
            <View className="items-center rounded-[24px] px-5 pb-5 pt-3" style={{ backgroundColor: 'rgba(255,255,255,0.94)', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
              <Txt label weight="extrabold" style={{ fontSize: 11, letterSpacing: 1.4, color: '#6B6358', textTransform: 'uppercase' }}>On your screen, tap</Txt>
              {/* The finger and ripple sit on the button itself, so the tip always lands on it. */}
              <View style={{ marginTop: 10 }}>
                <Animated.View style={pill}>
                  <View className="flex-row items-center rounded-full px-6" style={{ height: 50, backgroundColor: '#14110D' }}>
                    <Txt weight="extrabold" style={{ color: '#F4EDE0', fontSize: 17 }}>{step.look}</Txt>
                  </View>
                </Animated.View>
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 6, bottom: 2, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: '#F4AA22' }, ring]} />
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: -6, bottom: -30 }, finger]}>
                  <Txt style={{ fontSize: 38, lineHeight: 44 }}>👆</Txt>
                </Animated.View>
              </View>
            </View>
          </Animated.View>
        ) : step.chip ? (
          <Animated.View entering={FadeInDown.duration(380).delay(150)} style={{ position: 'absolute', left: 16, right: 16, bottom: 18 }}>
            <View className="flex-row items-center rounded-[22px] p-3" style={{ backgroundColor: 'rgba(255,255,255,0.94)', gap: 12, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
              <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: '#FFE7B0' }}><Txt style={{ fontSize: 24 }}>{step.chip.emoji}</Txt></View>
              <View className="flex-1">
                <Txt weight="extrabold" style={{ fontSize: 16, color: '#14110D' }}>{step.chip.title}</Txt>
                {step.chip.sub ? <Txt weight="semibold" style={{ fontSize: 13, color: '#6B6358', marginTop: 1 }}>{step.chip.sub}</Txt> : null}
              </View>
            </View>
          </Animated.View>
        ) : null}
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
