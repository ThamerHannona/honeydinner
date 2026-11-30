/**
 * Onboarding "Can I give you a little nudge?" preview: a mini iPhone lock screen at 4:30 pm with the
 * expiry nudge exactly as `planExpiryNudges` (src/lib/expiry-nudges.ts) schedules it — same title and
 * body format — plus the secondary caption and a small playful note.
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Txt } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

const APP_ICON = require('../../assets/icon.png');

/* Sample matches the real nudge: title `Use your ${items} today 🥬`, body `FridgeGenie: “${recipe}” uses it up. Tap to see dinner ideas.` */
const SAMPLE = {
  title: 'Use your spinach today 🥬',
  body: 'FridgeGenie: “Spinach Omelette” uses it up. Tap to see dinner ideas.',
};

// Lock-screen surfaces stay light-on-dark in both app themes, like a real iPhone. The front card is
// opaque so the older nudge stacked behind it only shows below its edge.
const GLASS = '#FBF6EA';
const GLASS_BACK = 'rgba(251,246,234,0.55)';

function Backdrop() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="np-sky" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#1C8A35" />
          <Stop offset="0.55" stopColor={colors.forest} />
          <Stop offset="1" stopColor="#0B3A16" />
        </LinearGradient>
        <RadialGradient id="np-glow" cx="0.85" cy="0.1" r="0.6">
          <Stop offset="0" stopColor={colors.honey} stopOpacity="0.55" />
          <Stop offset="1" stopColor={colors.honey} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#np-sky)" />
      <Circle cx="85" cy="10" r="60" fill="url(#np-glow)" />
    </Svg>
    </View>
  );
}

function NotificationCard({ title, body }: { title: string; body: string }) {
  return (
    <View
      style={{
        flexDirection: 'row', gap: 10, padding: 12, borderRadius: 20,
        backgroundColor: GLASS,
        shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
      }}
    >
      <Image source={APP_ICON} style={{ width: 38, height: 38, borderRadius: 9 }} contentFit="cover" accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt label style={{ fontSize: 12, lineHeight: 15, letterSpacing: 0.9, color: colors.muted }}>Honey, Dinner?</Txt>
          <Txt style={{ fontSize: 12, lineHeight: 15, color: colors.muted }}>now</Txt>
        </View>
        <Txt weight="extrabold" numberOfLines={1} style={{ marginTop: 2, fontSize: 16, lineHeight: 21, color: colors.ink }}>{title}</Txt>
        <Txt numberOfLines={2} style={{ marginTop: 1, fontSize: 14, lineHeight: 19, color: colors.inkSoft }}>{body}</Txt>
      </View>
    </View>
  );
}

export function NudgePreview({ quip, testID = 'onboarding-nudge-preview' }: { quip: string; testID?: string }) {
  const { C } = useTheme();
  const reduced = useReducedMotion();
  const date = useMemo(() => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), []);

  return (
    <View className="w-full" testID={testID}>
      {/* Mini lock screen */}
      <View
        accessible
        accessibilityLabel={`Example notification at 4:30 pm. ${SAMPLE.title.replace(' 🥬', '')}. ${SAMPLE.body}`}
        style={{ marginTop: 6, borderRadius: 30, overflow: 'hidden', paddingHorizontal: 14, paddingTop: 16, paddingBottom: 16, borderWidth: 1.5, borderColor: colors.ink }}
      >
        <Backdrop />
        <Txt weight="semibold" className="text-center" style={{ fontSize: 14, lineHeight: 18, color: colors.onGreen, opacity: 0.85 }}>{date}</Txt>
        <Txt display className="text-center" style={{ fontSize: 64, lineHeight: 72, letterSpacing: -2, color: colors.onGreen, fontFamily: fonts.display }}>4:30</Txt>

        <View style={{ marginTop: 10, marginBottom: 10 }}>
          {/* A second, older nudge peeking out underneath for depth */}
          <Animated.View entering={reduced ? undefined : FadeIn.delay(650).duration(300)} style={{ position: 'absolute', left: 12, right: 12, bottom: -10, height: 40, borderRadius: 16, backgroundColor: GLASS_BACK }} />
          <Animated.View entering={reduced ? undefined : FadeInDown.delay(350).springify().damping(16)}>
            <NotificationCard title={SAMPLE.title} body={SAMPLE.body} />
          </Animated.View>
        </View>
      </View>

      {/* Secondary caption */}
      <Txt className="mt-4 text-center" style={{ fontSize: 13, lineHeight: 19, color: C.muted }}>
        One gentle note at <Txt weight="extrabold" style={{ fontSize: 13, lineHeight: 19, color: C.ink }}>4:30 pm</Txt> when food is about to go off.{'\n'}No spam. Pinky promise.
      </Txt>

      {/* Playful aside from FridgeGenie, smaller than the preview */}
      <Animated.View entering={reduced ? undefined : FadeIn.delay(900).duration(300)} style={{ alignSelf: 'center', marginTop: 14, transform: [{ rotate: '-2deg' }] }}>
        <View testID="onboarding-genie-says" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: C.selectedCard, borderWidth: 1, borderColor: C.honey }}>
          <Txt style={{ fontSize: 12, lineHeight: 16, color: C.honeyText }}>✦</Txt>
          <Txt weight="bold" style={{ fontSize: 13, lineHeight: 17, color: C.honeyText }}>{quip}</Txt>
        </View>
      </Animated.View>
    </View>
  );
}
