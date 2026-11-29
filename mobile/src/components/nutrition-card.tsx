import React from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Skeleton, Txt } from '@/components/ui';
import { loadNutrition } from '@/lib/services/nutrition';
import { useTheme } from '@/lib/theme-context';
import type { Recipe } from '@/lib/types';

/** Calories and macros per serving. Estimated from the ingredient amounts. */
export function NutritionCard({ recipe }: { recipe: Recipe }) {
  const { C } = useTheme();
  const q = useQuery({
    queryKey: ['nutrition', recipe.id, recipe.ingredients.length, recipe.servings],
    queryFn: () => loadNutrition(recipe),
    initialData: recipe.nutrition ?? undefined,
    staleTime: Infinity,
    retry: 1,
  });
  const n = q.data;
  if (!n && !q.isFetching) return null;
  const cell = (label: string, value: string, strong = false) => (
    <View className="flex-1 items-center py-2.5" key={label}>
      <Txt display weight="bold" style={{ fontSize: strong ? 22 : 18, color: C.ink }}>{value}</Txt>
      <Txt label weight="extrabold" style={{ fontSize: 11, color: C.inkSoft, letterSpacing: 0.6 }}>{label}</Txt>
    </View>
  );
  return (
    <View className="mt-4 rounded-3xl px-2 pb-2 pt-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID="recipe-nutrition">
      <Txt label weight="extrabold" className="px-2 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>NUTRITION PER SERVING</Txt>
      {n ? (
        <>
          <View className="flex-row">
            {cell('CALORIES', `${n.calories}`, true)}
            {cell('PROTEIN', `${n.protein}g`)}
            {cell('CARBS', `${n.carbs}g`)}
            {cell('FAT', `${n.fat}g`)}
          </View>
          {n.fiber != null || n.sugar != null || n.sodium != null ? (
            <Txt weight="semibold" className="px-2 text-center text-[12px]" style={{ color: C.inkSoft }}>
              {[n.fiber != null ? `Fiber ${n.fiber}g` : '', n.sugar != null ? `Sugar ${n.sugar}g` : '', n.sodium != null ? `Sodium ${n.sodium}mg` : ''].filter(Boolean).join(' · ')}
            </Txt>
          ) : null}
          <Txt className="mt-1 px-2 text-center text-[11px]" style={{ color: C.inkFaint }}>Estimated from the ingredients. Not medical advice.</Txt>
        </>
      ) : (
        <View className="flex-row px-2 py-3" style={{ gap: 10 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={34} borderRadius={10} style={{ flex: 1 }} testID={`nutrition-loading-${i}`} />)}
        </View>
      )}
    </View>
  );
}
