import React from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronRight, Play, X } from 'lucide-react-native';
import { GenieAvatar } from '@/components/fridge-genie';
import { PressableScale, Txt } from '@/components/ui';
import { GUIDE_PHOTOS, GUIDES } from '@/lib/guides';
import { Image } from 'expo-image';
import { goBack } from '@/lib/nav';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { useTour } from '@/lib/tour';

/** "How to use Honey, Dinner?" — every feature as a short step-by-step guide, plus the tour. */
export default function GuidesScreen() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const seen = useApp((s) => s.guidesSeen);
  const retakeTour = () => {
    haptic.tap();
    router.dismissTo('/(tabs)');
    setTimeout(() => useTour.getState().start(), 500);
  };
  return (
    <View className="flex-1 bg-cream" testID="guides-screen">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: 22 }}>
        <View className="flex-row justify-end">
          <PressableScale testID="guides-close" accessibilityRole="button" accessibilityLabel="Close" onPress={goBack}>
            <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}><X size={20} color={C.ink} /></View>
          </PressableScale>
        </View>
        <View className="items-center">
          <GenieAvatar size={92} />
          <Txt label weight="extrabold" className="mt-3" style={{ fontSize: 12, letterSpacing: 1.6, color: C.muted, textTransform: 'uppercase' }}>How to use Honey, Dinner?</Txt>
          <Txt display weight="bold" className="mt-1 text-center" style={{ fontSize: 32, lineHeight: 36, letterSpacing: -0.8 }}>What do you want to do?</Txt>
          <Txt className="mt-2 text-center text-[15px]" style={{ color: C.inkSoft }}>Pick one and I’ll walk you through it, step by step.</Txt>
        </View>

        <PressableScale testID="guides-tour" accessibilityRole="button" accessibilityLabel="Take the 30-second tour" onPress={retakeTour} style={{ marginTop: 22 }}>
          <View className="flex-row items-center rounded-[22px] p-4" style={{ backgroundColor: C.selectedCard, gap: 12 }}>
            <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.ink }}><Play size={18} color={C.cream} fill={C.cream} /></View>
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[16px]">Take the 30-second tour</Txt>
              <Txt className="text-[13px]" style={{ color: C.inkSoft }}>See where everything is on the main screen</Txt>
            </View>
            <ChevronRight size={18} color={C.ink} />
          </View>
        </PressableScale>

        <View className="mt-4" style={{ gap: 10 }}>
          {GUIDES.map((g) => {
            const done = seen.includes(g.id);
            return (
              <PressableScale key={g.id} testID={`guide-row-${g.id}`} accessibilityRole="button" accessibilityLabel={g.title} onPress={() => { haptic.tap(); router.push({ pathname: '/guide/[id]', params: { id: g.id } }); }}>
                <View className="flex-row items-center rounded-[20px] px-3.5 py-3.5" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 12 }}>
                  <View style={{ width: 54, height: 54, borderRadius: 16, overflow: 'hidden', backgroundColor: C.quietFill }}>
                    <Image source={GUIDE_PHOTOS[g.steps[g.steps.length - 1].photo]} style={{ width: 54, height: 54 }} contentFit="cover" contentPosition="top" />
                    <View className="absolute bottom-1 right-1 h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.95)' }}><g.icon size={13} color="#14110D" strokeWidth={2.4} /></View>
                  </View>
                  <View className="flex-1">
                    <Txt weight="extrabold" className="text-[15px] leading-[20px]">{g.title}</Txt>
                    <Txt className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>{g.blurb}</Txt>
                  </View>
                  {done ? (
                    <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: C.forest }}><Check size={13} strokeWidth={3} color={C.onGreen} /></View>
                  ) : (
                    <Txt label weight="extrabold" style={{ fontSize: 11, letterSpacing: 1, color: C.muted, textTransform: 'uppercase' }}>{g.minutes}</Txt>
                  )}
                </View>
              </PressableScale>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
