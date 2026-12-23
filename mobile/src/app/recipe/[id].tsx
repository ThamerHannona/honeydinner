import { adoptCatalogRecipe, guessMeal, MEAL_TYPES, useRecipe } from '@/lib/catalog';
import { reportBrokenPhoto } from '@/lib/use-genie-photos';
import { useTheme } from '@/lib/theme-context';
import { goBack } from '@/lib/nav';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookMarked, CalendarPlus, Check, ChevronLeft, ExternalLink, Heart, Minus, Pencil, Plus, Send, Trash2, Play } from 'lucide-react-native';
import { GenieIcon } from '@/components/genie-icon';
import { ConfirmDelete } from '@/components/confirm-delete';
import { Button, PressableScale, StatusScrim, Txt } from '@/components/ui';
import { formatIngredientAmount, isBasic, isStaple, matchRecipe, namesMatch, pantryHas, todayKey } from '@/lib/kitchen';
import { dayLabel } from '@/lib/plan';
import { NutritionCard } from '@/components/nutrition-card';
import { PLATFORM_LABEL } from '@/lib/services/kitchen-ai';
import { isSampleRecipe } from '@/lib/sample-data';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { quip } from '@/lib/quips';
import { IngredientIcon } from '@/components/ingredient-icon';

export default function RecipeDetail() {
  const { C } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = useRecipe(id);
  const isOwn = useApp((s) => s.recipes.some((r) => r.id === id));
  const pantry = useApp((s) => s.pantry);
  const groceries = useApp((s) => s.groceries);
  const toggleSaved = useApp((s) => s.toggleSaved);
  const updateRecipe = useApp((s) => s.updateRecipe);
  const partnerName = useApp((s) => s.members.find((m) => !m.isMe)?.name ?? null);
  const deleteRecipe = useApp((s) => s.deleteRecipe);
  const [confirmDelete, setConfirmDelete] = React.useState<boolean>(false);
  const onSend = () => {
    if (!recipe) return;
    haptic.tap();
    router.push({ pathname: '/share-card', params: { id: recipe.id } });
  };
  const addToGroceries = useApp((s) => s.addToGroceries);
  const insets = useSafeAreaInsets();
  const [scrolledPast, setScrolledPast] = useState(false);
  const [servings, setServings] = useState<number>(recipe?.servings ?? 2);
  const [section, setSection] = useState<'ingredients' | 'steps'>('ingredients');
  const match = useMemo(() => (recipe ? matchRecipe(recipe, pantry) : null), [recipe, pantry]);
  const units = useApp((st) => st.units);
  const setUnits = useApp((st) => st.setUnits);
  const planEntry = useApp((st) => st.plan.filter((e) => e.recipeId === id && e.date >= todayKey()).sort((x, y) => x.date.localeCompare(y.date))[0]);
  const plannedOn = planEntry ? dayLabel(planEntry.date).long : null;
  const bookNames = useApp((st) => st.cookbooks.filter((c) => id && c.recipeIds.includes(id)).map((c) => c.name).join(', '));
  const inBooks = bookNames || null;

  if (!recipe || !match) {
    return (
      <View className="flex-1 items-center justify-center bg-cream px-10" testID="recipe-missing">
        <Txt display weight="bold" className="text-[22px]">Recipe not found</Txt>
        <View className="mt-5 w-full"><Button testID="recipe-missing-back" label="Go back" onPress={() => goBack()} /></View>
      </View>
    );
  }

  const scale = servings / recipe.servings;
  const missing = match.missing;
  const onList = missing.filter((m) => groceries.some((g) => !g.checked && g.recipeIds.includes(recipe.id) && namesMatch(g.name, m.name)));
  const allOnList = missing.length > 0 && onList.length === missing.length;
  const addMissing = () => {
    haptic.success();
    addToGroceries(missing.map((m) => ({
      ...m,
      qty: m.qty === null ? null : m.unit ? Math.round(m.qty * scale * 100) / 100 : Math.ceil(m.qty * scale),
    })), recipe.id);
    toast(`Added ${missing.length} thing${missing.length > 1 ? 's' : ''} to Groceries for ${recipe.title}.`);
  };

  return (
    <View className="flex-1 bg-cream" testID="recipe-detail-screen">
      <ScrollView testID="recipe-detail-scroll" contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const past = e.nativeEvent.contentOffset.y > 260; if (past !== scrolledPast) setScrolledPast(past); }}>
        <View testID="recipe-hero" style={{ height: 330 + insets.top * 0.4, backgroundColor: C.plateWheat }}>
          <Image testID="recipe-photo" accessibilityRole="image" accessibilityLabel={recipe.title} source={{ uri: recipe.image }} onError={() => reportBrokenPhoto(recipe.id, recipe.image)} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} />
                    <View className="absolute left-5 right-5 flex-row justify-between" style={{ top: insets.top + 12 }} pointerEvents="box-none">
            <PressableScale testID="recipe-back" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? goBack() : router.replace('/recipes'))}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paperOverlay }}><ChevronLeft size={24} color={C.ink} /></View>
            </PressableScale>
            <View className="flex-row" style={{ gap: 10 }}>
            <PressableScale testID="recipe-send" accessibilityRole="button" accessibilityLabel={partnerName ? `Send recipe to ${partnerName}` : 'Share recipe'} onPress={onSend}>
              <View className="h-11 flex-row items-center justify-center rounded-full px-4" style={{ backgroundColor: C.paperOverlay, gap: 6 }}><Send size={18} color={C.ink} /><Txt weight="extrabold" className="text-[13px]">{partnerName ? `Send to ${partnerName}` : 'Share'}</Txt></View>
            </PressableScale>
            <PressableScale testID="recipe-edit" accessibilityRole="button" accessibilityLabel="Edit recipe" onPress={() => { haptic.tap(); const own = isOwn ? recipe : adoptCatalogRecipe(recipe.id); if (own) router.push({ pathname: '/import-review', params: { editId: own.id } }); }}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paperOverlay }}><Pencil size={18} color={C.ink} /></View>
            </PressableScale>
            {isOwn ? (
            <PressableScale testID="recipe-delete" accessibilityRole="button" accessibilityLabel="Delete recipe" onPress={() => setConfirmDelete(true)}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paperOverlay }}><Trash2 size={19} color={C.ink} /></View>
            </PressableScale>
            ) : null}
            <PressableScale testID="recipe-save-toggle" accessibilityRole="button" accessibilityLabel={recipe.saved ? 'Unsave recipe' : 'Save recipe'} accessibilityState={{ selected: recipe.saved }} onPress={() => { haptic.success(); if (!isOwn) { adoptCatalogRecipe(recipe.id); toast('Saved to your recipes ❤️'); } else toggleSaved(recipe.id); }}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paperOverlay }}><Heart size={21} color={C.ink} fill={recipe.saved ? C.honey : 'transparent'} /></View>
            </PressableScale>
            </View>
          </View>
        </View>

        <View className="-mt-8 rounded-t-[30px] bg-cream px-6 pt-5">
          <PressableScale testID="view-original" accessibilityRole="button" accessibilityLabel="View original recipe" disabled={!recipe.source.url} onPress={() => recipe.source.url && WebBrowser.openBrowserAsync(recipe.source.url)} style={{ alignSelf: 'flex-start' }}>
            <View className="flex-row items-center" style={{ gap: 5 }}>
              <Txt label weight="extrabold" className="text-[12px] uppercase" style={{ letterSpacing: 1.4, color: C.muted }} numberOfLines={1}>{isSampleRecipe(recipe) ? 'Sample recipe · ' : ''}{PLATFORM_LABEL[recipe.source.platform]}{recipe.source.creator && recipe.source.creator !== PLATFORM_LABEL[recipe.source.platform] ? ` · ${recipe.source.creator}` : ''}{recipe.source.url ? ' · Original' : ''}</Txt>
              {recipe.source.url ? <ExternalLink size={11} color={C.muted} /> : null}
            </View>
          </PressableScale>
          <Txt display weight="bold" accessibilityRole="header" className="mb-4 mt-1.5 text-[28px] leading-[31px]" style={{ letterSpacing: -0.6 }} testID="recipe-title">{recipe.title}</Txt>
          <View className="mb-4 flex-row" style={{ gap: 8 }}>
            <PressableScale testID="recipe-plan-it" accessibilityRole="button" accessibilityLabel="Add to meal plan" style={{ flex: 1 }} onPress={() => { haptic.tap(); router.push({ pathname: '/plan-add', params: { recipeId: recipe.id } }); }}>
              <View className="h-11 flex-row items-center justify-center rounded-full" style={{ gap: 7, borderWidth: 1.5, borderColor: plannedOn ? C.honey : C.hairline, backgroundColor: plannedOn ? C.honey : 'transparent' }}>
                <CalendarPlus size={16} color={plannedOn ? C.onHoney : C.ink} />
                <Txt weight="extrabold" className="text-[14px]" style={{ color: plannedOn ? C.onHoney : C.ink }}>{plannedOn ? `Planned · ${plannedOn}` : 'Plan it'}</Txt>
              </View>
            </PressableScale>
            <PressableScale testID="recipe-cookbook" accessibilityRole="button" accessibilityLabel="Save to a cookbook" style={{ flex: 1 }} onPress={() => { haptic.tap(); router.push({ pathname: '/cookbook-pick', params: { recipeId: recipe.id } }); }}>
              <View className="h-11 flex-row items-center justify-center rounded-full" style={{ gap: 7, borderWidth: 1.5, borderColor: inBooks ? C.honey : C.hairline, backgroundColor: inBooks ? C.honey : 'transparent' }}>
                <BookMarked size={16} color={inBooks ? C.onHoney : C.ink} />
                <Txt weight="extrabold" className="text-[14px]" numberOfLines={1} style={{ color: inBooks ? C.onHoney : C.ink }}>{inBooks ? `In ${inBooks}` : 'Cookbook'}</Txt>
              </View>
            </PressableScale>
          </View>
          {/* Which meal this is for — drives the Breakfast / Lunch / Dinner tiles in Recipes and meal-plan suggestions. */}
          <ScrollView horizontal testID="recipe-meal-type" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 16 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
            <Txt weight="bold" className="mr-1 text-[12px]" style={{ color: C.inkSoft }}>Meal</Txt>
            {MEAL_TYPES.map((m) => {
              const on = guessMeal(recipe.title, recipe.meal) === m.id;
              return (
                <PressableScale key={m.id} testID={`recipe-meal-${m.id}`} accessibilityRole="radio" accessibilityLabel={`${m.label}${isOwn ? '' : ' (save the recipe to change)'}`} accessibilityState={{ checked: on }}
                  onPress={() => { if (!isOwn) { toast('Save this recipe ❤️ first, then you can change its meal.'); return; } haptic.select(); updateRecipe(recipe.id, { meal: m.id }); toast(`Moved to ${m.label}`); }}>
                  <View className="h-8 flex-row items-center rounded-full px-3" style={{ gap: 4, backgroundColor: on ? C.ink : 'transparent', borderWidth: 1, borderColor: on ? C.ink : C.hairline, opacity: !isOwn && !on ? 0.5 : 1 }}>
                    <Txt style={{ fontSize: 13 }}>{m.emoji}</Txt>
                    <Txt weight="extrabold" style={{ fontSize: 12, color: on ? C.cream : C.ink }}>{m.label}</Txt>
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>

          <View className="flex-row border-y border-cream-line py-3" testID="recipe-stats">
            <View className="flex-1 justify-center">
              <Txt display weight="bold" className="text-[22px]">{recipe.cookTime}<Txt className="text-[12px]"> min</Txt></Txt>
              <Txt label weight="extrabold" className="text-[15px] uppercase tracking-wider text-ink-soft">Time</Txt>
            </View>
            <View className="flex-1 border-l border-cream-line pl-3" testID="servings-scaler">
              <View className="flex-row items-center">
                <PressableScale testID="servings-minus" accessibilityRole="button" accessibilityLabel="Fewer servings" disabled={servings <= 1} accessibilityState={{ disabled: servings <= 1 }} onPress={() => setServings((s) => Math.max(1, s - 1))}>
                  <View className="h-11 w-11 items-center justify-center"><Minus size={14} color={servings <= 1 ? C.inkFaint : C.ink} /></View>
                </PressableScale>
                <Txt display weight="bold" className="text-[22px]" testID="servings-value">{servings}</Txt>
                <PressableScale testID="servings-plus" accessibilityRole="button" accessibilityLabel="More servings" disabled={servings >= 20} accessibilityState={{ disabled: servings >= 20 }} onPress={() => setServings((s) => Math.min(20, s + 1))}>
                  <View className="h-11 w-11 items-center justify-center"><Plus size={14} color={servings >= 20 ? C.inkFaint : C.ink} /></View>
                </PressableScale>
              </View>
              <Txt label weight="extrabold" className="text-[15px] uppercase tracking-wider text-ink-soft">Servings</Txt>
            </View>
            <View className="flex-1 justify-center border-l border-cream-line pl-3">
              <Txt display weight="bold" className="text-[22px]" style={{ color: C.leafDark }} testID="recipe-kitchen-match">{match.have}<Txt className="text-[12px]">/{match.total}</Txt></Txt>
              <Txt label weight="extrabold" className="text-[15px] uppercase tracking-wider text-ink-soft">In kitchen</Txt>
            </View>
          </View>

          {missing.length ? (
            <View testID="recipe-genie-tip" className="mt-4 flex-row items-center rounded-[20px] py-2.5 pl-2 pr-3" style={{ backgroundColor: C.selectedCard, gap: 10 }}>
              <GenieIcon size={44} />
              <Txt weight="bold" className="flex-1 text-[14px] leading-[19px]" style={{ color: C.ink }}>
                You have {match.have} of {match.total}. {missing.length <= 2 ? <>Just grab <Txt weight="extrabold" style={{ color: C.ink }}>{missing.map((m) => m.name.toLowerCase()).join(' and ')}</Txt>.</> : `${missing.length} things to grab.`}
              </Txt>
              <PressableScale testID="add-missing" accessibilityRole="button" accessibilityLabel={allOnList ? 'View grocery list' : `Add ${missing.length} to the grocery list`} onPress={allOnList ? () => router.navigate('/groceries') : addMissing}>
                <View className="h-9 items-center justify-center rounded-full px-3.5" style={{ backgroundColor: C.ink }}><Txt weight="extrabold" className="text-[13px]" style={{ color: C.cream }}>{allOnList ? 'On list' : `Add ${missing.length}`}</Txt></View>
              </PressableScale>
            </View>
          ) : null}
          <NutritionCard recipe={recipe} />

          <View className="mb-2 mt-4 flex-row rounded-full bg-cream-deep p-1" testID="recipe-segments" accessibilityRole="tablist">
            {(['ingredients', 'steps'] as const).map((tab) => (
              <PressableScale key={tab} testID={`recipe-tab-${tab}`} accessibilityRole="tab" accessibilityState={{ selected: section === tab }} accessibilityLabel={tab === 'ingredients' ? 'Ingredients' : 'Steps'} onPress={() => { haptic.select(); setSection(tab); }} style={{ flex: 1 }}>
                <View className="h-11 items-center justify-center rounded-full" style={{ backgroundColor: section === tab ? C.ink : 'transparent' }}>
                  <Txt weight="extrabold" className="text-[14px]" style={{ color: section === tab ? C.cream : C.ink }}>{tab === 'ingredients' ? 'Ingredients' : 'Steps'}</Txt>
                </View>
              </PressableScale>
            ))}
          </View>
          {section === 'ingredients' ? (
            <View testID="ingredient-list">
              <View className="mb-1 mt-1 flex-row items-center justify-end" style={{ gap: 6 }} testID="recipe-units">
                {([['original', 'As written'], ['us', 'US'], ['metric', 'Metric']] as const).map(([k, label]) => (
                  <PressableScale key={k} testID={`recipe-units-${k}`} accessibilityRole="radio" accessibilityState={{ checked: units === k }} onPress={() => { haptic.select(); setUnits(k); }}>
                    <View className="h-8 items-center justify-center rounded-full px-3" style={{ backgroundColor: units === k ? C.ink : 'transparent', borderWidth: 1, borderColor: units === k ? C.ink : C.hairline }}>
                      <Txt weight="extrabold" style={{ fontSize: 12, color: units === k ? C.cream : C.ink }}>{label}</Txt>
                    </View>
                  </PressableScale>
                ))}
              </View>
              {recipe.ingredients.map((ing, i) => {
                const basic = isBasic(ing.name);
                const staple = !basic && isStaple(ing.name);
                const tracked = !basic && pantry.some((p) => namesMatch(p.name, ing.name));
                const have = basic || tracked || pantryHas(pantry, ing.name);
                const assumed = (basic || staple) && !tracked;
                const onList = groceries.some((g) => !g.checked && namesMatch(g.name, ing.name));
                return (
                  <View key={`${ing.name}-${i}`} testID={`recipe-ingredient-${i}`} accessibilityLabel={`${ing.name}, ${formatIngredientAmount(ing, scale, units)}, ${tracked ? 'in kitchen' : basic ? 'basic ingredient' : staple ? 'kitchen staple' : 'needed'}`} className="min-h-[54px] flex-row items-center border-b border-cream-line py-3" style={{ gap: 10 }}>
                    <View className="h-[22px] w-[22px] items-center justify-center rounded-full" style={{ backgroundColor: !have ? 'transparent' : assumed ? C.creamDeep : C.forest, borderWidth: have ? 0 : 2, borderColor: C.honeyDark ?? C.honeyText }}>
                      {have ? <Check size={13} color={assumed ? C.inkSoft : '#FFFFFF'} strokeWidth={3.4} /> : null}
                    </View>
                    <View testID={`recipe-ingredient-icon-${i}`} className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
                      <IngredientIcon name={ing.name} size={19} />
                    </View>
                    <Txt weight="bold" className="flex-1 text-[15px]">{ing.name}{assumed ? <Txt className="text-[11px] text-ink-soft">{basic ? ' · basic' : ' · staple'}</Txt> : null}</Txt>
                    <Txt weight="semibold" className="text-[13px] text-ink-soft">{formatIngredientAmount(ing, scale, units)}</Txt>
                    {!have ? <Txt weight="extrabold" className="text-[12px]" style={{ color: C.honeyDark ?? C.honeyText }}>need</Txt> : null}
                    {staple && assumed ? (
                      <PressableScale testID={`recipe-ingredient-out-${i}`} accessibilityRole="button" accessibilityLabel={onList ? `${ing.name} is on your list` : `Out of ${ing.name}? Add to list`} disabled={onList} onPress={() => { haptic.tap(); addToGroceries([{ name: ing.name, qty: null, unit: '' }], recipe.id); toast(`${ing.name} added to your list`); }}>
                        <View className="rounded-full px-2.5 py-1" style={{ borderWidth: 1.2, borderColor: onList ? C.leaf : C.hairline }}>
                          <Txt weight="extrabold" className="text-[11px]" style={{ color: onList ? C.leafDark : C.inkSoft }}>{onList ? 'On list' : 'Out?'}</Txt>
                        </View>
                      </PressableScale>
                    ) : null}
                  </View>
                );
              })}
              {missing.length === 0 ? <Txt testID="recipe-all-ingredients" weight="bold" className="mt-4 text-[14px] text-leaf-dark">You have everything. Let's cook!</Txt> : null}
            </View>
          ) : (
            <View testID="recipe-steps">
              {recipe.steps.map((step, i) => (
                <View key={i} testID={`recipe-step-${i}`} className="flex-row border-b border-cream-line py-4" style={{ gap: 12 }}>
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-honey"><Txt weight="extrabold" className="text-[13px]" style={{ color: C.onHoney }}>{i + 1}</Txt></View>
                  <Txt weight="semibold" className="flex-1 text-[16px] leading-6">{step}</Txt>
                </View>
              ))}
            </View>
          )}
          <RecipeRating recipeId={recipe.id} />
        </View>
      </ScrollView>
      <StatusScrim visible={scrolledPast} />
      <View testID="recipe-footer" className="flex-row items-center border-t border-cream-line bg-cream px-6 pt-3" style={{ paddingBottom: insets.bottom + 12, gap: 10 }}>
        <PressableScale testID="start-cooking" accessibilityRole="button" accessibilityLabel="Start cooking" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })}>
          <View className="h-[54px] flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.ink, gap: 8 }}><Play size={15} color={C.honey} fill={C.honey} /><Txt weight="extrabold" className="text-[16px]" style={{ color: C.cream }}>Start cooking</Txt></View>
        </PressableScale>
        <PressableScale testID="recipe-footer-plan" accessibilityRole="button" accessibilityLabel="Add to meal plan" onPress={() => { haptic.tap(); router.push({ pathname: '/plan-add', params: { recipeId: recipe.id } }); }}>
          <View className="h-[54px] w-[54px] items-center justify-center rounded-full" style={{ borderWidth: 1.5, borderColor: C.hairline }}><CalendarPlus size={20} color={C.ink} /></View>
        </PressableScale>
      </View>
      <ConfirmDelete
        visible={confirmDelete}
        title={recipe.title}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          haptic.success();
          const t = recipe.title;
          router.replace('/recipes');
          setTimeout(() => {
            deleteRecipe(recipe.id);
            toast(quip.deleted(t));
          }, 50);
        }}
      />
    </View>
  );
}

/** Made it before? Thumbs up / down feeds the weekly plan and FridgeGenie. */
function RecipeRating({ recipeId }: { recipeId: string }) {
  const { C } = useTheme();
  const rating = useApp((s) => s.ratings?.[recipeId] ?? 0);
  const opt = (v: 1 | -1, emoji: string, label: string) => {
    const on = rating === v;
    return (
      <PressableScale testID={v === 1 ? 'recipe-rate-loved' : 'recipe-rate-not-again'} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} style={{ flex: 1 }}
        onPress={() => { haptic.tap(); useApp.getState().rateRecipe(recipeId, on ? 0 : v); }}>
        <View className="flex-row items-center justify-center rounded-2xl py-3" style={{ gap: 6, backgroundColor: on ? C.ink : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
          <Txt className="text-[17px]">{emoji}</Txt>
          <Txt weight="extrabold" className="text-[14px]" style={{ color: on ? C.cream : C.ink }}>{label}</Txt>
        </View>
      </PressableScale>
    );
  };
  return (
    <View className="mt-8" testID="recipe-rating">
      <Txt label weight="extrabold" className="mb-3 text-[13px] uppercase tracking-widest" style={{ color: C.inkSoft }}>Made it? How was it</Txt>
      <View className="flex-row" style={{ gap: 10 }}>
        {opt(1, '😍', 'Loved it')}
        {opt(-1, '🙅', 'Not again')}
      </View>
    </View>
  );
}
