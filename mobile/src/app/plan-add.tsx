import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarPlus } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { RecipeImage } from '@/components/recipe-image';
import { Button, PressableScale, Txt } from '@/components/ui';
import { ALL_MEALS, catalogForDiets, catalogToRecipe, guessMeal, hasPhoto, mealOf, useCatalog, useRecipe, type MealType } from '@/lib/catalog';
import { matchRecipe, todayKey } from '@/lib/kitchen';
import { goBack } from '@/lib/nav';
import { SLOTS, dayLabel, planRecipe } from '@/lib/plan';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { MealSlot, Recipe } from '@/lib/types';

const asSlot = (v?: string): MealSlot => (v === 'breakfast' || v === 'lunch' || v === 'snack' ? v : 'dinner');

/**
 * Two ways in:
 *  - from a recipe (recipeId): pick the day and meal
 *  - from a day in the plan (date + slot): pick the recipe
 */
export default function PlanAdd() {
  const { C, inputStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ recipeId?: string; date?: string; slot?: string }>();
  const recipe = useRecipe(params.recipeId);
  const next14 = useMemo(() => Array.from({ length: 14 }, (_, i) => todayKey(new Date(Date.now() + i * 86400000))), []);
  const [date, setDate] = useState<string>(params.date ?? next14[0]!);
  const catalogAll = useCatalog((s) => s.items);
  const [slot, setSlot] = useState<MealSlot>(() => {
    if (params.slot) return asSlot(params.slot);
    // Adding a specific recipe: start on the meal it's for (a parfait → Breakfast, a salad → Lunch).
    const item = params.recipeId ? catalogAll.find((c) => c.id === params.recipeId) : undefined;
    const m = item ? mealOf(item) : recipe ? guessMeal(recipe.title, recipe.meal) : 'dinner';
    return m === 'breakfast' || m === 'lunch' ? m : m === 'snack' || m === 'dessert' || m === 'side' ? 'snack' : 'dinner';
  });
  const [query, setQuery] = useState<string>('');
  const recipes = useApp((s) => s.recipes);
  const pantry = useApp((s) => s.pantry);
  const diets = useApp((s) => s.diets);
  const catalogItems = useCatalog((s) => s.items);

  const pickList = useMemo(() => {
    if (params.recipeId) return { mine: [] as Recipe[], book: [] as Recipe[] };
    const q = query.trim().toLowerCase();
    const hit = (r: Recipe) => !q || r.title.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.toLowerCase().includes(q));
    const byScore = (a: Recipe, b: Recipe) => matchRecipe(b, pantry).score - matchRecipe(a, pantry).score;
    const mine = recipes.filter(hit).sort(byScore);
    const ownTitles = new Set(recipes.map((r) => r.title.toLowerCase()));
    // Breakfast slot → breakfast recipes, lunch → lunches, and so on (dinner also takes mains tagged lunch).
    const want: MealType[] = slot === 'breakfast' ? ['breakfast'] : slot === 'lunch' ? ['lunch', 'dinner'] : slot === 'snack' ? ['snack', 'side', 'dessert'] : ['dinner', 'lunch'];
    const mealById = new Map(catalogItems.map((c) => [c.id, mealOf(c)] as const));
    const fits = (r: Recipe) => want.includes(mealById.get(r.id) ?? guessMeal(r.title, r.meal));
    const pool = slot === 'snack' ? catalogItems.filter(hasPhoto).map(catalogToRecipe) : catalogForDiets(catalogItems, diets, ALL_MEALS);
    const book = pool.filter((r) => !ownTitles.has(r.title.toLowerCase()) && hit(r) && (!!q || fits(r)))
      .sort((a, b) => want.indexOf(mealById.get(a.id) ?? 'dinner') - want.indexOf(mealById.get(b.id) ?? 'dinner') || byScore(a, b)).slice(0, 30);
    return { mine, book };
  }, [params.recipeId, query, recipes, catalogItems, diets, pantry, slot]);

  const add = (r: Recipe) => {
    planRecipe(r, date, slot);
    haptic.success();
    const lbl = dayLabel(date);
    toast(`${r.title} → ${lbl.long === 'Today' ? 'today' : lbl.long}${slot === 'dinner' ? '' : ` ${slot}`}`);
    goBack();
  };

  const row = (r: Recipe) => {
    const m = matchRecipe(r, pantry);
    return (
      <PressableScale key={r.id} testID={`plan-pick-${r.id}`} accessibilityRole="button" accessibilityLabel={`Plan ${r.title}`} onPress={() => add(r)}>
        <View className="flex-row items-center py-2.5" style={{ gap: 12, borderBottomWidth: 0.5, borderBottomColor: C.hairline }}>
          <RecipeImage source={{ uri: r.image }} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: C.hairline }} contentFit="cover" />
          <View className="flex-1">
            <Txt weight="extrabold" className="text-[15px]" numberOfLines={1}>{r.title}</Txt>
            <Txt weight="semibold" className="text-[12px]" style={{ color: m.missing.length ? C.inkSoft : C.leafDark }}>{r.cookTime} min · {m.missing.length ? `need ${m.missing.length}` : 'you have everything ✓'}</Txt>
          </View>
          <CalendarPlus size={19} color={C.ink} />
        </View>
      </PressableScale>
    );
  };

  const dayChips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingVertical: 4 }} testID="plan-add-days">
      {next14.map((d) => {
        const lbl = dayLabel(d);
        const on = d === date;
        return (
          <PressableScale key={d} testID={`plan-add-day-${d}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { haptic.select(); setDate(d); }}>
            <View className="items-center rounded-2xl px-3 py-2" style={{ minWidth: 58, backgroundColor: on ? C.ink : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
              <Txt weight="extrabold" className="text-[12px]" style={{ color: on ? C.honey : C.inkSoft }}>{lbl.isToday ? 'Today' : lbl.short}</Txt>
              <Txt weight="extrabold" className="text-[15px]" style={{ color: on ? C.cream : C.ink }}>{lbl.date.split(' ')[1]}</Txt>
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
  const slotChips = (
    <View className="mt-3 flex-row" style={{ gap: 8 }}>
      {SLOTS.map((s) => {
        const on = s.id === slot;
        return (
          <PressableScale key={s.id} testID={`plan-add-slot-${s.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ flex: 1 }} onPress={() => { haptic.select(); setSlot(s.id); }}>
            <View className="h-11 items-center justify-center rounded-full" style={{ backgroundColor: on ? C.honey : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
              <Txt weight="extrabold" className="text-[12px]" style={{ color: on ? C.onHoney : C.ink }}>{s.emoji} {s.label}</Txt>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );

  if (params.recipeId) {
    return (
      <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-add-screen">
        {/* Header and chips live in ONE scroll view: on iOS form sheets a separate header gets drawn over (builds 84–90). */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
          <SheetHeader title="Add to meal plan" subtitle={recipe?.title} />
          <View className="px-5" style={{ gap: 14 }}>
            {dayChips}
            {slotChips}
            <View className="mt-4">
              <Button testID="plan-add-confirm" label={`Plan ${SLOTS.find((s) => s.id === slot)?.label.toLowerCase()} for ${dayLabel(date).long === 'Today' ? 'today' : dayLabel(date).long}`} onPress={() => recipe && add(recipe)} disabled={!recipe} />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const lbl = dayLabel(date);
  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="plan-pick-screen">
      {/* One scroll view; the header + search ride inside it as a sticky first child. A separate header
          above a flex list gets overdrawn by the list when the native sheet re-lays out (iOS formSheet). */}
      <ScrollView style={{ flex: 1 }} stickyHeaderIndices={[0]} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={{ backgroundColor: C.cream }}>
          <SheetHeader title={`${SLOTS.find((s) => s.id === slot)?.label} · ${lbl.long}`} subtitle="Best matches for your kitchen first" />
          <View className="px-5 pb-2">
            <TextInput testID="plan-pick-search" value={query} onChangeText={setQuery} placeholder="Search recipes or ingredients…" placeholderTextColor={C.inkFaint} returnKeyType="search" style={inputStyle} />
          </View>
        </View>
        <View style={{ paddingHorizontal: 20 }}>
          {pickList.mine.length ? <Txt label weight="extrabold" className="mb-1 mt-2 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>YOUR RECIPES</Txt> : null}
          {pickList.mine.map(row)}
          {pickList.book.length ? <Txt label weight="extrabold" className="mb-1 mt-5 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>FROM THE COOKBOOK</Txt> : null}
          {pickList.book.map(row)}
          {!pickList.mine.length && !pickList.book.length ? <Txt weight="semibold" className="mt-6 text-center text-[14px]" style={{ color: C.inkSoft }}>Nothing matches “{query}”.</Txt> : null}
        </View>
      </ScrollView>
    </View>
  );
}
