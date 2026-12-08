import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Plus } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { PressableScale, Txt } from '@/components/ui';
import { adoptCatalogRecipe, isCatalogId, useRecipe } from '@/lib/catalog';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

import { COOKBOOK_EMOJIS } from '@/lib/cookbooks';

const MEALS = [
  { name: 'Breakfast', emoji: '🍳' },
  { name: 'Lunch', emoji: '🥪' },
  { name: 'Dinner', emoji: '🍽️' },
  { name: 'Snacks', emoji: '🍪' },
];

/** Save one recipe to any of your cookbooks (or a new one). */
export default function CookbookPick() {
  const { C, inputStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  const recipe = useRecipe(recipeId);
  const cookbooks = useApp((s) => s.cookbooks);
  const toggleInCookbook = useApp((s) => s.toggleInCookbook);
  const createCookbook = useApp((s) => s.createCookbook);
  const [name, setName] = useState<string>('');
  const [emoji, setEmoji] = useState<string>('📒');

  const ownId = () => {
    if (!recipe) return null;
    return isCatalogId(recipe.id) ? adoptCatalogRecipe(recipe.id)?.id ?? recipe.id : recipe.id;
  };
  const toggle = (cookbookId: string, cookbookName: string) => {
    const id = ownId();
    if (!id) return;
    const added = toggleInCookbook(cookbookId, id);
    haptic.select();
    toast(added ? `Saved to ${cookbookName}` : `Removed from ${cookbookName}`);
  };
  const quickMeal = (mealName: string, mealEmoji: string) => {
    const existing = cookbooks.find((c) => c.name.trim().toLowerCase() === mealName.toLowerCase());
    if (existing) { toggle(existing.id, existing.name); return; }
    const cb = createCookbook(mealName, mealEmoji);
    toggle(cb, mealName);
  };
  const create = () => {
    if (!name.trim()) return;
    const cb = createCookbook(name, emoji);
    toggle(cb, name.trim());
    setName('');
    haptic.success();
  };

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="cookbook-pick-screen">
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <SheetHeader title="Save to cookbook" subtitle={recipe?.title} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
        <Txt label weight="extrabold" className="text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>WHICH MEAL?</Txt>
        <View className="flex-row" style={{ gap: 8 }}>
          {MEALS.map((m) => {
            const cb = cookbooks.find((c) => c.name.trim().toLowerCase() === m.name.toLowerCase());
            const on = !!recipe && !!cb && cb.recipeIds.includes(recipe.id);
            return (
              <PressableScale key={m.name} testID={`cookbook-meal-${m.name}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flex: 1 }} onPress={() => quickMeal(m.name, m.emoji)}>
                <View className="h-16 items-center justify-center rounded-2xl" style={{ backgroundColor: on ? C.honey : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
                  <Txt className="text-[20px]">{m.emoji}</Txt>
                  <Txt weight="extrabold" className="text-[12px]" style={{ color: on ? C.onHoney : C.ink }}>{m.name}</Txt>
                </View>
              </PressableScale>
            );
          })}
        </View>
        {cookbooks.some((c) => !MEALS.some((m) => m.name.toLowerCase() === c.name.trim().toLowerCase())) ? (
          <Txt label weight="extrabold" className="mt-3 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>YOUR COOKBOOKS</Txt>
        ) : null}
        {cookbooks.filter((c) => !MEALS.some((m) => m.name.toLowerCase() === c.name.trim().toLowerCase())).map((cb) => {
          const on = !!recipe && cb.recipeIds.includes(recipe.id);
          return (
            <PressableScale key={cb.id} testID={`cookbook-pick-${cb.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(cb.id, cb.name)}>
              <View className="flex-row items-center rounded-2xl px-4 py-3.5" style={{ gap: 12, backgroundColor: on ? C.honey : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
                <Txt className="text-[24px]">{cb.emoji}</Txt>
                <View className="flex-1">
                  <Txt weight="extrabold" className="text-[16px]" style={{ color: on ? C.onHoney : C.ink }}>{cb.name}</Txt>
                  <Txt weight="semibold" className="text-[12px]" style={{ color: on ? C.onHoney : C.inkSoft }}>{cb.recipeIds.length} recipe{cb.recipeIds.length === 1 ? '' : 's'}</Txt>
                </View>
                {on ? <Check size={20} color={C.onHoney} strokeWidth={3} /> : null}
              </View>
            </PressableScale>
          );
        })}

        <View className="mt-2 rounded-3xl p-4" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
          <Txt label weight="extrabold" className="mb-2 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>NEW COOKBOOK</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingBottom: 10 }}>
            {COOKBOOK_EMOJIS.map((e) => (
              <PressableScale key={e} testID={`cookbook-emoji-${e}`} accessibilityLabel={`Icon ${e}`} onPress={() => { haptic.select(); setEmoji(e); }}>
                <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: emoji === e ? C.honey : C.cream, borderWidth: emoji === e ? 1.5 : 0, borderColor: C.ink }}><Txt className="text-[20px]">{e}</Txt></View>
              </PressableScale>
            ))}
          </ScrollView>
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <TextInput testID="cookbook-new-name" value={name} onChangeText={setName} placeholder="e.g. Weeknight winners" placeholderTextColor={C.inkFaint} returnKeyType="done" onSubmitEditing={create} style={[inputStyle, { flex: 1 }]} />
            <PressableScale testID="cookbook-create" accessibilityRole="button" accessibilityLabel="Create cookbook" disabled={!name.trim()} onPress={create}>
              <View className="h-[50px] w-[50px] items-center justify-center rounded-2xl" style={{ backgroundColor: name.trim() ? C.ink : C.creamDeep }}><Plus size={22} color={name.trim() ? C.cream : C.inkFaint} /></View>
            </PressableScale>
          </View>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}
