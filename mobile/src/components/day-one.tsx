import React from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Check, ChevronRight, X } from 'lucide-react-native';
import { Card, PressableScale, Txt } from '@/components/ui';
import { useTheme } from '@/lib/theme-context';
import { haptic } from '@/lib/theme';
import { useApp } from '@/lib/store';
import { STARTER_RECIPE_IDS } from '@/lib/mock-data';

/** "Day 1" checklist on Tonight: whatever onboarding skipped, with a genie badge per finished item. */
export function DayOneChecklist() {
  const { C } = useTheme();
  const savedOwn = useApp((s) => s.recipes.some((r) => !(STARTER_RECIPE_IDS as readonly string[]).includes(r.id) && !r.id.startsWith('sample-')));
  const scanned = useApp((s) => s.pantry.length > 0);
  const genie = useApp((s) => s.genieUsed);
  const shared = useApp((s) => !!s.household);
  const dismissed = useApp((s) => s.checklistDismissed);
  const items = [
    { id: 'save', done: savedOwn, label: 'Save a recipe from TikTok or IG', go: () => router.push('/add-sheet') },
    { id: 'scan', done: scanned, label: 'Scan your fridge', go: () => router.push('/scan') },
    { id: 'genie', done: genie, label: 'Ask FridgeGenie what to make', go: () => router.push('/genie-chef') },
    { id: 'share', done: shared, label: 'Invite your partner', go: () => router.push('/invite') },
  ];
  const doneCount = items.filter((i) => i.done).length;
  if (dismissed || doneCount === items.length) return null;
  return (
    <Card testID="day-one-checklist" style={{ marginBottom: 24 }}>
      <View className="mb-2 flex-row items-center" style={{ gap: 10 }}>
        <Txt weight="extrabold" className="flex-1 text-[16px]">Get started</Txt>
        <Txt className="text-[13px]" style={{ color: C.inkSoft }}>{doneCount} of {items.length}</Txt>
        <PressableScale testID="day-one-dismiss" accessibilityRole="button" accessibilityLabel="Hide checklist" onPress={() => { haptic.tap(); useApp.getState().dismissChecklist(); }}>
          <X size={18} color={C.inkSoft} />
        </PressableScale>
      </View>
      <View className="mb-2 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: C.hairline }}>
        <View style={{ width: `${(doneCount / items.length) * 100}%`, height: '100%', backgroundColor: C.honey }} />
      </View>
      {items.map((i) => (
        <PressableScale key={i.id} testID={`day-one-${i.id}`} accessibilityRole="button" accessibilityLabel={i.label} disabled={i.done} onPress={i.go}>
          <View className="flex-row items-center py-2" style={{ gap: 10, opacity: i.done ? 0.55 : 1 }}>
            {i.done ? (
              <Animated.View entering={ZoomIn.springify().damping(9)} className="items-center justify-center rounded-full bg-honey" style={{ width: 24, height: 24, borderWidth: 1, borderColor: C.hairline }}>
                <Check size={13} strokeWidth={3} color={C.onHoney} />
              </Animated.View>
            ) : (
              <View className="rounded-full" style={{ width: 24, height: 24, borderWidth: 1, borderColor: C.hairline }} />
            )}
            <View className="flex-1">
              <Txt weight="bold" className="text-[15px]" style={{ textDecorationLine: i.done ? 'line-through' : 'none' }}>{i.label}</Txt>
            </View>
            {!i.done ? <ChevronRight size={16} color={C.inkSoft} /> : null}
          </View>
        </PressableScale>
      ))}
    </Card>
  );
}
