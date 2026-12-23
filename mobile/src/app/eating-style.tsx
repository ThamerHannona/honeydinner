import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { Button, PressableScale, Txt } from '@/components/ui';
import { MacroPicker } from '@/components/genie-builder';
import type { MacroTargets } from '@/lib/use-dictation';
import { DIETS } from '@/lib/services/genie-recipes';
import { DEFAULT_PREFS, type Allergy } from '@/lib/magic-plan';
import { goBack } from '@/lib/nav';
import { useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { Diet } from '@/lib/types';

const GROUPS: { title: string; sub: string; ids: Diet[] }[] = [
  { title: 'How you eat', sub: 'Pick one, or none', ids: ['mediterranean', 'keto', 'carnivore', 'paleo', 'atkins', 'whole30', 'vegetarian', 'vegan', 'plant-based', 'pescatarian'] },
  { title: 'Goals', sub: 'Add as many as you like', ids: ['high-protein', 'low-carb', 'low-fat', 'low-sugar', 'low-sodium'] },
  { title: 'Free from', sub: '', ids: ['gluten-free', 'dairy-free', 'nut-free'] },
  { title: 'Faith', sub: '', ids: ['halal', 'kosher'] },
];
const STYLE_IDS = GROUPS[0].ids;

const ALLERGIES: { id: Allergy; label: string; emoji: string }[] = [
  { id: 'gluten', label: 'Gluten', emoji: '🌾' }, { id: 'dairy', label: 'Dairy', emoji: '🥛' }, { id: 'peanut', label: 'Peanuts', emoji: '🥜' },
  { id: 'treenut', label: 'Tree nuts', emoji: '🌰' }, { id: 'egg', label: 'Eggs', emoji: '🥚' }, { id: 'shellfish', label: 'Shellfish', emoji: '🦐' },
  { id: 'fish', label: 'Fish', emoji: '🐟' }, { id: 'soy', label: 'Soy', emoji: '🫘' }, { id: 'sesame', label: 'Sesame', emoji: '🌱' },
];

function Tile({ emoji, label, on, onPress, testID, danger }: { emoji: string; label: string; on: boolean; onPress: () => void; testID: string; danger?: boolean }) {
  const { C } = useTheme();
  const bg = on ? (danger ? '#B3261E' : C.ink) : C.paper;
  return (
    <View style={{ width: '48.5%' }}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPressIn={onPress}>
        {({ pressed }) => (
          <View className="flex-row items-center rounded-2xl px-3.5" style={{ height: 56, gap: 10, backgroundColor: bg, borderWidth: 1, borderColor: on ? bg : C.hairline, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }}>
            <Txt className="text-[20px]">{emoji}</Txt>
            <Txt weight="extrabold" className="text-[15px]" numberOfLines={1} style={{ flex: 1, color: on ? C.cream : C.ink }}>{label}</Txt>
            <View style={{ width: 16 }}>{on ? <Check size={16} color={danger ? '#FFFFFF' : C.honey} strokeWidth={3} /> : null}</View>
          </View>
        )}
      </Pressable>
    </View>
  );
}

export default function EatingStyle() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  // Edit locally (instant taps); save to the app once, when the page closes.
  const [diets, setDiets] = useState<Diet[]>(() => useApp.getState().diets);
  const [allergies, setAllergies] = useState<Allergy[]>(() => useApp.getState().planPrefs?.allergies ?? []);
  const [macros, setMacros] = useState<MacroTargets>(() => useApp.getState().macroGoals ?? {});
  const latest = useRef({ diets, allergies, macros });
  latest.current = { diets, allergies, macros };
  useEffect(() => () => {
    const st = useApp.getState();
    const { diets: d, allergies: a, macros: m } = latest.current;
    if (d.join() !== st.diets.join()) st.setDiets(d);
    if (JSON.stringify(m) !== JSON.stringify(st.macroGoals ?? {})) st.setMacroGoals(m);
    const prev = st.planPrefs?.allergies ?? [];
    if (a.join() !== prev.join()) st.setPlanPrefs({ ...(st.planPrefs ?? DEFAULT_PREFS), allergies: a });
  }, []);

  const toggleDiet = (d: Diet) => {
    haptic.tap();
    setDiets((cur) => {
      if (cur.includes(d)) return cur.filter((x) => x !== d);
      // one main style at a time: picking Keto replaces Paleo
      const rest = STYLE_IDS.includes(d) ? cur.filter((x) => !STYLE_IDS.includes(x)) : cur;
      return [...rest, d];
    });
  };
  const toggleAllergy = (a: Allergy) => {
    haptic.tap();
    setAllergies((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));
  };
  const anything = diets.length === 0 && allergies.length === 0 && Object.keys(macros).length === 0;

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="eating-style-screen">
      <SheetHeader title="Eating style" subtitle="FridgeGenie and your weekly plan follow this for every dinner." />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 110 }}>
        <PressableScale testID="eating-style-anything" accessibilityRole="button" accessibilityState={{ selected: anything }} onPress={() => { haptic.tap(); setDiets([]); setAllergies([]); setMacros({}); }}>
          <View className="mt-2 flex-row items-center rounded-2xl p-4" style={{ gap: 12, backgroundColor: anything ? C.selectedCard : C.paper, borderWidth: 1, borderColor: anything ? C.selectedCard : C.hairline }}>
            <Txt className="text-[24px]">🍽️</Txt>
            <View className="flex-1">
              <Txt weight="extrabold" className="text-[16px]" style={{ color: C.ink }}>Anything goes</Txt>
              <Txt weight="semibold" className="text-[13px]" style={{ color: C.inkSoft }}>No rules. Clears everything below.</Txt>
            </View>
            {anything ? <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: C.forest }}><Check size={14} color={C.onGreen} strokeWidth={3} /></View> : null}
          </View>
        </PressableScale>

        {GROUPS.map((g) => (
          <View key={g.title} className="mt-7">
            <View className="mb-3 flex-row items-baseline justify-between">
              <Txt label weight="extrabold" className="text-[13px] uppercase tracking-widest" style={{ color: C.inkSoft }}>{g.title}</Txt>
              {g.sub ? <Txt weight="semibold" className="text-[12px]" style={{ color: C.inkSoft }}>{g.sub}</Txt> : null}
            </View>
            <View className="flex-row flex-wrap justify-between" style={{ rowGap: 8 }}>
              {g.ids.map((id) => {
                const d = DIETS.find((x) => x.id === id);
                return d ? <Tile key={id} testID={`eating-style-${id}`} emoji={d.emoji} label={d.label} on={diets.includes(id)} onPress={() => toggleDiet(id)} /> : null;
              })}
            </View>
          </View>
        ))}

        <View style={{ marginHorizontal: -20 }} testID="eating-style-macros"><MacroPicker value={macros} onChange={setMacros} /></View>

        <View className="mt-7">
          <View className="mb-3 flex-row items-baseline justify-between">
            <Txt label weight="extrabold" className="text-[13px] uppercase tracking-widest" style={{ color: C.inkSoft }}>Allergies</Txt>
            <Txt weight="semibold" className="text-[12px]" style={{ color: C.inkSoft }}>Always left out</Txt>
          </View>
          <View className="flex-row flex-wrap justify-between" style={{ rowGap: 8 }}>
            {ALLERGIES.map((a) => <Tile key={a.id} danger testID={`eating-style-allergy-${a.id}`} emoji={a.emoji} label={a.label} on={allergies.includes(a.id)} onPress={() => toggleAllergy(a.id)} />)}
          </View>
        </View>
      </ScrollView>
      <View className="absolute bottom-0 left-0 right-0 px-5 pt-3" style={{ paddingBottom: Math.max(16, insets.bottom), backgroundColor: C.cream }}>
        <Button testID="eating-style-done" label="Done" onPress={goBack} />
      </View>
    </View>
  );
}
