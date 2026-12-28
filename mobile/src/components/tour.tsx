import React, { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GenieAvatar } from '@/components/fridge-genie';
import { PressableScale, Txt } from '@/components/ui';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { measureTarget, TOUR_STEPS, tourTargets, useTour, type Rect } from '@/lib/tour';

/** Wrap any part of the screen the tour should be able to point at. */
export function TourTarget({ id, style, children }: { id: string; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    tourTargets.set(id, ref);
    return () => { if (tourTargets.get(id) === ref) tourTargets.delete(id); };
  }, [id]);
  return (
    <View
      ref={ref}
      collapsable={false}
      style={style}
      onLayout={() => useTour.getState().bump()}
      // The spotlight leaves this part uncovered, so a tap reaches the real button. When it's the
      // part being shown, move the tour on; it carries on when the person comes back.
      onTouchEnd={() => advanceIfShowing(id)}
      onPointerUp={() => advanceIfShowing(id)}
    >
      {children}
    </View>
  );
}

const PAD = 8;

/** A tap on the part being shown moves the tour on (once, even if touch and pointer both fire). */
let lastAdvance = 0;
function advanceIfShowing(id: string) {
  const t = useTour.getState();
  if (t.step === null || TOUR_STEPS[t.step]?.target !== id) return;
  const now = Date.now();
  if (now - lastAdvance < 700) return;
  lastAdvance = now;
  const at = t.step;
  setTimeout(() => { if (useTour.getState().step === at) useTour.getState().next(); }, 250);
}

/** Starts the tour once, the first time a person lands on Tonight after onboarding. */
export function useAutoStartTour() {
  const hydrated = useApp((s) => s.hydrated);
  const onboarded = useApp((s) => s.onboarded);
  const seen = useApp((s) => s.tourSeen);
  useEffect(() => {
    if (!hydrated || !onboarded || seen) return;
    const t = setTimeout(() => {
      if (!useApp.getState().tourSeen && useTour.getState().step === null) useTour.getState().start();
    }, 1200);
    return () => clearTimeout(t);
  }, [hydrated, onboarded, seen]);
}

/** Dim overlay with a soft spotlight hole and FridgeGenie's speech card. Lives above the tab bar. */
export function TourOverlay() {
  const { C } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const step = useTour((s) => s.step);
  const tick = useTour((s) => s.layoutTick);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(210);
  const [ready, setReady] = useState(false);
  const def = step === null ? null : TOUR_STEPS[step];

  // Measure (and scroll into view first, if needed) whenever the step changes.
  useEffect(() => {
    let alive = true;
    setReady(false);
    if (!def) return;
    if (!def.target) { setRect(null); setReady(true); return; }
    (async () => {
      let r = await measureTarget(def.target!);
      const bottomLimit = H - insets.bottom - 110;
      const scroll = useTour.getState().scrollTo;
      if (r && def.inScroll && scroll) {
        const tall = r.h > H * 0.4;
        // Tall parts (the dinner card): leave room above for the tip. Others: keep in view.
        const wantY = tall ? insets.top + 250 : insets.top + 120;
        if (tall ? Math.abs(r.y - wantY) > 24 : (r.y + r.h > bottomLimit || r.y < insets.top + 40)) {
          scroll(r.y - wantY);
          await new Promise((res) => setTimeout(res, 420));
          r = await measureTarget(def.target!);
        }
      }
      if (!alive) return;
      setRect(r);
      setReady(true);
    })();
    return () => { alive = false; };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-measure quietly if the layout shifts while a step is showing.
  useEffect(() => {
    if (!def?.target || !ready) return;
    measureTarget(def.target).then((r) => r && setRect(r));
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const pulse = useSharedValue(0);
  useEffect(() => { pulse.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })), -1); }, [pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * pulse.value, transform: [{ scale: 1 + 0.04 * pulse.value }] }));

  if (!def || !ready || step === null) return null;

  const finish = (openGuides: boolean) => {
    haptic.success();
    useTour.getState().stop();
    useApp.getState().setTourSeen(true);
    if (openGuides) router.push('/guides');
  };
  const skip = () => { haptic.tap(); useTour.getState().stop(); useApp.getState().setTourSeen(true); };
  const next = () => { haptic.select(); if (step === TOUR_STEPS.length - 1) finish(false); else useTour.getState().next(); };

  const hole = rect ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.w + PAD * 2, h: rect.h + PAD * 2 } : null;
  const radius = hole ? Math.min(28, hole.h / 2) : 0;
  const path = hole
    ? `M0 0H${W}V${H}H0Z M${hole.x + radius} ${hole.y}H${hole.x + hole.w - radius}A${radius} ${radius} 0 0 1 ${hole.x + hole.w} ${hole.y + radius}V${hole.y + hole.h - radius}A${radius} ${radius} 0 0 1 ${hole.x + hole.w - radius} ${hole.y + hole.h}H${hole.x + radius}A${radius} ${radius} 0 0 1 ${hole.x} ${hole.y + hole.h - radius}V${hole.y + radius}A${radius} ${radius} 0 0 1 ${hole.x + radius} ${hole.y}Z`
    : `M0 0H${W}V${H}H0Z`;
  // The tip goes wherever it fits whole: under the spotlight, else above it, else just under the
  // status bar (overlapping the top of a very tall spotlight rather than being cut off).
  const topMin = insets.top + 8;
  const bottomMax = H - insets.bottom - 12;
  let cardTop = H * 0.3;
  if (hole) {
    const spaceBelow = bottomMax - (hole.y + hole.h + 14);
    const spaceAbove = hole.y - 14 - topMin;
    if (spaceBelow >= cardH) cardTop = hole.y + hole.h + 14;
    else if (spaceAbove >= cardH) cardTop = hole.y - 14 - cardH;
    else cardTop = spaceBelow >= spaceAbove ? Math.max(topMin, bottomMax - cardH) : topMin;
  }
  const cardPos: ViewStyle = { top: cardTop };
  const isLast = step === TOUR_STEPS.length - 1;
  const total = TOUR_STEPS.length;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, zIndex: 1000 }} testID="tour-overlay">
      <Animated.View pointerEvents="box-none" entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
        {/* Taps on the dim area advance, so nobody gets stuck. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
          <Svg width={W} height={H}><Path d={path} fill="rgba(20,17,13,0.62)" fillRule="evenodd" /></Svg>
        </View>
        {/* Taps on the dim area go to the next tip; the spotlight itself stays tappable. */}
        {(hole
          ? [
              { left: 0, top: 0, width: W, height: Math.max(0, hole.y) },
              { left: 0, top: hole.y + hole.h, width: W, height: Math.max(0, H - hole.y - hole.h) },
              { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h },
              { left: hole.x + hole.w, top: hole.y, width: Math.max(0, W - hole.x - hole.w), height: hole.h },
            ]
          : [{ left: 0, top: 0, width: W, height: H }]
        ).map((b, i) => (
          <Pressable key={i} testID={i === 0 ? 'tour-backdrop' : undefined} accessibilityRole="button" accessibilityLabel="Next tip" onPress={next} style={[{ position: 'absolute' }, b]} />
        ))}
        {hole ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: radius, borderWidth: 3, borderColor: C.honey }, ring]} />
        ) : null}
      </Animated.View>

      <Animated.View pointerEvents="box-none" key={def.id} entering={FadeIn.duration(260).delay(80)} style={[{ position: 'absolute', left: 18, right: 18 }, cardPos]}>
        <View testID={`tour-card-${def.id}`} onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (Math.abs(h - cardH) > 2) setCardH(h); }} style={{ backgroundColor: C.paper, borderRadius: 26, padding: 18, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
          <View className="flex-row items-start" style={{ gap: 12 }}>
            <GenieAvatar size={52} />
            <View className="flex-1">
              <Txt display weight="bold" style={{ fontSize: 21, lineHeight: 25, letterSpacing: -0.4 }}>{def.title}</Txt>
              <Txt className="mt-1 text-[15px] leading-[21px]" style={{ color: C.inkSoft }}>{def.body}</Txt>
              {def.target ? <Txt weight="extrabold" className="mt-2 text-[13px]" style={{ color: C.honeyText }}>👆 Tap it to try, or tap Next</Txt> : null}
            </View>
          </View>
          <View className="mt-4 flex-row items-center" style={{ gap: 10 }}>
            {isLast ? <View className="flex-1" /> : (
              <View className="flex-1 flex-row" style={{ gap: 5 }} accessibilityLabel={`Tip ${step + 1} of ${total}`}>
                {TOUR_STEPS.map((s, i) => <View key={s.id} style={{ width: i === step ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i <= step ? C.honey : C.hairline }} />)}
              </View>
            )}
            {isLast ? (
              <>
                <PressableScale testID="tour-finish" accessibilityRole="button" accessibilityLabel="Finish the tour" onPress={() => finish(false)}>
                  <View className="h-11 justify-center px-3"><Txt weight="bold" className="text-[15px]" style={{ color: C.inkSoft }}>I’m good</Txt></View>
                </PressableScale>
                <PressableScale testID="tour-open-guides" accessibilityRole="button" accessibilityLabel="Show me the guides" onPress={() => finish(true)}>
                  <View className="h-11 justify-center rounded-full px-5" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" className="text-[15px]" style={{ color: C.cream }}>Show me the guides</Txt></View>
                </PressableScale>
              </>
            ) : (
              <>
                <PressableScale testID="tour-skip" accessibilityRole="button" accessibilityLabel="Skip the tour" onPress={skip}>
                  <View className="h-11 justify-center px-3"><Txt weight="bold" className="text-[15px]" style={{ color: C.inkSoft }}>Skip</Txt></View>
                </PressableScale>
                <PressableScale testID="tour-next" accessibilityRole="button" accessibilityLabel={step === 0 ? 'Start the tour' : 'Next tip'} onPress={next}>
                  <View className="h-11 justify-center rounded-full px-6" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" className="text-[15px]" style={{ color: C.cream }}>{step === 0 ? 'Show me' : 'Next'}</Txt></View>
                </PressableScale>
              </>
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}
