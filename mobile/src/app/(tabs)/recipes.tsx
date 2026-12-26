import { reportBrokenPhoto } from '@/lib/use-genie-photos';
import { useKitchenRefresh } from '@/lib/use-kitchen-refresh';
import { useTheme } from '@/lib/theme-context';
import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { RecipeImage as Image } from '@/components/recipe-image';
import { router } from 'expo-router';
import { CalendarDays, Plus as PlusIcon, Search, X } from 'lucide-react-native';
import { ScreenHeader } from '@/components/app';
import { IconButton, PressableScale, Txt, SlidingSegments } from '@/components/ui';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { GenieIcon } from '@/components/genie-icon';
import { INSIGHT_MIN_PANTRY, matchRecipe } from '@/lib/kitchen';
import { isSampleRecipe } from '@/lib/sample-data';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { WebPicks } from '@/components/WebPicks';
import { ConfirmDelete } from '@/components/confirm-delete';

import type { Diet, SourcePlatform } from '@/lib/types';
import { quip } from '@/lib/quips';
import { catalogToRecipe, guessMeal, hasPhoto, MEAL_TYPES, mealOf, newestCatalog, refreshCatalog, useCatalog, type CatalogCategory, type CatalogItem, type MealType } from '@/lib/catalog';
import { DIETS } from '@/lib/services/genie-recipes';
import { Sparkles } from 'lucide-react-native';

const SOURCES: { id: SourcePlatform; label: string }[] = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'snapchat', label: 'Snapchat' },
  { id: 'photo', label: 'Photos' },
  { id: 'web', label: 'Web' },
];

type MatchFilter = 'ready' | 'missing' | null;
type DiscoverCategory = CatalogCategory | 'forYou' | 'all' | 'new' | 'web';

const withCommas = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const idHash = (str: string) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** A varied mix: one from each eating style in turn (stable order), instead of "whatever has the fewest ingredients". */
function variedMix(items: CatalogItem[]): CatalogItem[] {
  const groups = new Map<string, CatalogItem[]>();
  for (const c of items) groups.set(c.category, [...(groups.get(c.category) ?? []), c]);
  const lists = [...groups.values()].map((g) => g.sort((a, b) => idHash(a.id) - idHash(b.id)));
  const out: CatalogItem[] = [];
  for (let i = 0; out.length < items.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

export default function RecipesScreen() {
  const { C, inputStyle } = useTheme();
  const { refreshing, onRefresh, revision } = useKitchenRefresh();
  const recipes = useApp((s) => s.recipes);
  const pantry = useApp((s) => s.pantry);
  const deleteRecipe = useApp((s) => s.deleteRecipe);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [source, setSource] = useState<SourcePlatform | null>(null);
  const [matchFilter, setMatchFilter] = useState<MatchFilter>(null);
  const [quickOnly, setQuickOnly] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const searchRef = useRef<TextInput>(null);
  const [mode, setMode] = useState<'mine' | 'discover'>('mine');
  const cookbooks = useApp((s) => s.cookbooks);
  const [bookId, setBookId] = useState<string | null>(null);
  const book = cookbooks.find((c) => c.id === bookId) ?? null;
  const diets = useApp((s) => s.diets);
  const catalogItems = useCatalog((s) => s.items);
  const [category, setCategory] = useState<DiscoverCategory>('forYou');
  const [limit, setLimit] = useState<number>(40);
  const [meal, setMeal] = useState<MealType | 'all'>('all');
  const photoItems = useMemo(() => catalogItems.filter(hasPhoto), [catalogItems]);
  const forYouItems = useMemo(() => (diets.length ? photoItems.filter((c) => diets.includes(c.category as Diet)) : photoItems.filter((c) => c.category !== 'dessert')), [photoItems, diets]);
  const firstSeenAt = useApp((s) => s.firstSeenAt);
  const newItems = useMemo(() => newestCatalog(photoItems, firstSeenAt), [photoItems, firstSeenAt]);
  const discoverItems = useMemo(() => {
    if (mode !== 'discover') return [];
    let pool = category === 'web' ? [] : category === 'new' ? newItems : category === 'forYou' ? forYouItems : category === 'all' ? photoItems : photoItems.filter((c) => c.category === category);
    if (meal !== 'all') pool = (meal === 'dessert' && category === 'forYou' ? photoItems : pool).filter((c) => mealOf(c) === meal);
    const seen = new Set<string>();
    return pool.filter((c) => { const k = c.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  }, [mode, category, meal, photoItems, forYouItems, newItems]);
  // With an empty kitchen "what you can make" means nothing, so mix the styles instead of leading with the shortest recipes.
  const emptyKitchen = pantry.length < INSIGHT_MIN_PANTRY;
  const discoverList = useMemo(() => (mode === 'discover' ? (emptyKitchen && category !== 'new' ? variedMix(discoverItems) : discoverItems).map(catalogToRecipe) : []), [mode, discoverItems, emptyKitchen, category]);
  const ownMatches = useMemo(() => recipes.map((recipe) => ({ recipe, match: matchRecipe(recipe, pantry) })), [recipes, pantry, revision]);
  // Discover is sorted for YOUR kitchen: what you can make (and have the protein for) first; it re-sorts as you add food.
  const matches = useMemo(() => {
    if (mode !== 'discover') return ownMatches;
    const list = discoverList.map((recipe) => ({ recipe, match: matchRecipe(recipe, pantry) }));
    return emptyKitchen || category === 'new' ? list : list.sort((a, b) => b.match.score - a.match.score);
  }, [mode, discoverList, ownMatches, pantry, emptyKitchen, category]);
  const visibleAll = matches.filter(({ recipe, match }) => {
    if (mode === 'mine' && source && recipe.source.platform !== source) return false;
    if (mode === 'mine' && book && !book.recipeIds.includes(recipe.id)) return false;
    if (mode === 'mine' && meal !== 'all' && guessMeal(recipe.title, recipe.meal) !== meal) return false;
    if (matchFilter === 'ready' && match.missing.length !== 0) return false;
    if (matchFilter === 'missing' && (match.missing.length < 1 || match.missing.length > 2)) return false;
    if (quickOnly && recipe.cookTime >= 30) return false;
    const search = query.trim().toLowerCase();
    return !search || [recipe.title, recipe.source.creator ?? '', ...recipe.ingredients.map((ingredient) => ingredient.name)].some((text) => text.toLowerCase().includes(search));
  });
  const visible = mode === 'discover' ? visibleAll.slice(0, limit) : visibleAll;
  const webMode = mode === 'discover' && category === 'web';
  const CATEGORIES: { id: DiscoverCategory; label: string }[] = [
    { id: 'forYou', label: diets.length ? 'For your style' : 'All recipes' },
    ...(newItems.length ? [{ id: 'new' as const, label: `✨ New · ${withCommas(newItems.length)}` }] : []),
    { id: 'web', label: '🌐 From the web' },
    ...(diets.length ? [{ id: 'all' as const, label: 'All' }] : []),
    { id: 'dessert', label: '🍰 Desserts' },
    ...DIETS.map((d) => ({ id: d.id as CatalogCategory, label: `${d.emoji} ${d.label}` })),
  ];
  const catLabel = category === 'dessert' ? 'desserts' : (DIETS.find((d) => d.id === category)?.label ?? '');
  const mealLabel = MEAL_TYPES.find((m) => m.id === meal)?.label.toLowerCase();
  const discoverCountLabel = mealLabel
    ? `${withCommas(discoverItems.length)} ${mealLabel} ${mealLabel.endsWith('s') ? '' : 'recipes '}· ${withCommas(photoItems.length)} in the cookbook`.replace('  ', ' ')
    : category === 'new'
    ? `${withCommas(newItems.length)} new this month · newest first`
    : category === 'forYou'
    ? `${withCommas(forYouItems.length)} ${diets.length ? 'for your style' : 'recipes'} · ${withCommas(photoItems.length)} in the cookbook`
    : category === 'all'
      ? `${withCommas(photoItems.length)} in the cookbook`
      : `${withCommas(discoverItems.length)} ${catLabel} · ${withCommas(photoItems.length)} in the cookbook`;
  const filtersActive = !!source || !!matchFilter || quickOnly || !!query.trim() || !!book || meal !== 'all';
  const clearFilters = () => { setMeal('all'); setSource(null); setMatchFilter(null); setQuickOnly(false); setQuery(''); setBookId(null); };
  const filterChip = (label: string, active: boolean, id: string, onPress: () => void) => (
    <PressableScale testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress}>
      <View className="h-10 items-center justify-center rounded-full px-4" style={{ backgroundColor: active ? C.ink : 'transparent', borderWidth: 1, borderColor: active ? C.ink : C.hairline }}>
        <Txt weight="extrabold" style={{ fontSize: 14, color: active ? C.cream : C.ink }}>{label}</Txt>
      </View>
    </PressableScale>
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-cream" testID="recipes-screen" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScreenHeader title="Recipes" eyebrow={`${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`} right={
        <View className="flex-row" style={{ gap: 8 }}>
          <IconButton testID="recipes-open-plan" label="Meal plan" onPress={() => { haptic.tap(); router.push('/plan'); }}>
            <CalendarDays size={21} color={C.ink} />
          </IconButton>
          <IconButton testID="recipes-search-toggle" label={searchOpen ? 'Close recipe search' : 'Search recipes'} onPress={() => { setSearchOpen(!searchOpen); if (searchOpen) setQuery(''); }}>
            {searchOpen ? <X size={21} color={C.ink} /> : <Search size={21} color={C.ink} />}
          </IconButton>
        </View>
      } />
      <ScrollView testID="recipes-data" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); void refreshCatalog(true); }} tintColor={C.inkSoft} colors={[C.forest]} />} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: 28 }}>
        {/* Always rendered (empty when closed) so the sticky controls below are always child #1, on web and native. */}
        <View testID="recipes-search-container">
          {searchOpen ? (
            <View className="mb-4 px-5" style={{ paddingTop: 8 }}>
              <TextInput ref={searchRef} testID="recipes-search-input" accessibilityLabel="Search recipes or ingredients" value={query} onChangeText={setQuery} placeholder="Search recipes or ingredients…" placeholderTextColor={C.inkFaint} autoFocus returnKeyType="search" onSubmitEditing={() => searchRef.current?.blur()} style={inputStyle} />
            </View>
          ) : null}
        </View>
        <View testID="recipes-sticky-controls" style={{ backgroundColor: C.cream, paddingTop: 8 }}>
        <SlidingSegments testIDPrefix="recipes-mode-" height={40} options={[{ key: 'mine', label: 'My recipes' }, { key: 'discover', label: 'Discover', icon: (on: boolean) => <Sparkles size={15} color={on ? C.honey : C.ink} /> }] as const} value={mode} onChange={(k) => { setMode(k); setLimit(40); }} track={{ marginHorizontal: 20, marginBottom: 16, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} />
        {mode === 'discover' ? (
          <ScrollView horizontal testID="recipes-categories" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingBottom: 14 }}>
            {CATEGORIES.map((c) => {
              const on = category === c.id;
              return (
                <PressableScale key={c.id} testID={`recipes-cat-${c.id}`} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { haptic.select(); setCategory(c.id); setLimit(40); }}>
                  <View className="h-10 items-center justify-center rounded-full px-4" style={{ backgroundColor: on ? C.ink : 'transparent', borderWidth: 1, borderColor: on ? C.ink : C.hairline }}>
                    <Txt weight="extrabold" style={{ fontSize: 14, color: on ? C.cream : C.ink }}>{c.label}</Txt>
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
        {mode === 'mine' ? (
          <ScrollView horizontal testID="recipes-cookbooks" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingBottom: 10 }}>
            {cookbooks.map((cb) => {
              const on = bookId === cb.id;
              return (
                <PressableScale key={cb.id} testID={`recipes-cookbook-${cb.id}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${cb.name}, ${cb.recipeIds.length} recipes`} accessibilityHint="Long press to rename or delete"
                  onPress={() => { haptic.select(); setBookId(on ? null : cb.id); }} onLongPress={() => router.push({ pathname: '/cookbook-edit', params: { id: cb.id } })}>
                  <View className="h-11 flex-row items-center rounded-full px-4" style={{ gap: 6, backgroundColor: on ? C.ink : C.paper, borderWidth: 1, borderColor: on ? C.ink : C.hairline }}>
                    <Txt style={{ fontSize: 15 }}>{cb.emoji}</Txt>
                    <Txt weight="extrabold" numberOfLines={1} style={{ fontSize: 14, color: on ? C.cream : C.ink, maxWidth: 140 }}>{cb.name}</Txt>
                    <Txt style={{ fontSize: 13, color: on ? C.cream : C.inkSoft }}>{cb.recipeIds.length}</Txt>
                  </View>
                </PressableScale>
              );
            })}
            <PressableScale testID="recipes-cookbook-new" accessibilityRole="button" accessibilityLabel="New cookbook" onPress={() => { haptic.tap(); router.push('/cookbook-edit'); }}>
              <View className="h-11 flex-row items-center rounded-full px-4" style={{ gap: 5, borderWidth: 1, borderStyle: 'dashed', borderColor: C.checkboxBorder }}>
                <PlusIcon size={15} color={C.inkSoft} />
                <Txt weight="extrabold" style={{ fontSize: 14, color: C.inkSoft }}>{cookbooks.length ? 'Cookbook' : 'New cookbook'}</Txt>
              </View>
            </PressableScale>
          </ScrollView>
        ) : null}
        <ScrollView horizontal testID="recipes-match-filters" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingBottom: 16 }}>
          {filterChip('Can make now', matchFilter === 'ready', 'recipes-filter-ready', () => setMatchFilter(matchFilter === 'ready' ? null : 'ready'))}
          {filterChip('Missing 1–2', matchFilter === 'missing', 'recipes-filter-missing', () => setMatchFilter(matchFilter === 'missing' ? null : 'missing'))}
          {filterChip('Under 30 min', quickOnly, 'recipes-filter-quick', () => setQuickOnly(!quickOnly))}
          {mode === 'mine' ? SOURCES.map((item) => {
            const count = recipes.filter((recipe) => recipe.source.platform === item.id).length;
            if (!count && source !== item.id) return null;
            return <React.Fragment key={item.id}>{filterChip(`${item.label} · ${count}`, source === item.id, `recipes-source-${item.id}`, () => setSource(source === item.id ? null : item.id))}</React.Fragment>;
          }) : null}
        </ScrollView>
        </View>
        <ScrollView horizontal testID="recipes-meals" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10, paddingBottom: 16 }}>
          {[{ id: 'all' as const, label: 'All', emoji: '🍽️' }, ...MEAL_TYPES.filter((m) => m.id !== 'snack' || meal === 'snack')].map((m) => {
            const on = meal === m.id;
            return (
              <PressableScale key={m.id} testID={`recipes-meal-${m.id}`} accessibilityRole="button" accessibilityLabel={m.id === 'all' ? 'All meals' : m.label} accessibilityState={{ selected: on }} onPress={() => { haptic.select(); setMeal(on && m.id !== 'all' ? 'all' : m.id); setLimit(40); }}>
                <View className="items-center justify-center rounded-2xl" style={{ width: 76, height: 72, gap: 3, backgroundColor: on ? C.ink : C.paper, borderWidth: 1, borderColor: on ? C.ink : C.hairline }}>
                  <Txt style={{ fontSize: 24 }}>{m.emoji}</Txt>
                  <Txt weight="extrabold" style={{ fontSize: 12, color: on ? C.cream : C.ink }}>{m.label}</Txt>
                </View>
              </PressableScale>
            );
          })}
        </ScrollView>
        {mode === 'discover' && !webMode && photoItems.length ? (
          <Txt testID="recipes-discover-count" weight="bold" className="mb-3 px-5" style={{ color: C.inkSoft, fontSize: 13 }}>{discoverCountLabel}</Txt>
        ) : null}
        {filtersActive ? (
          <View className="mb-3 flex-row items-center justify-between px-5">
            <Txt testID="recipes-results-count" weight="bold" style={{ color: C.inkSoft, fontSize: 13 }}>{visible.length} {visible.length === 1 ? 'recipe' : 'recipes'}</Txt>
            <PressableScale testID="recipes-clear-filters" accessibilityRole="button" accessibilityLabel="Clear all recipe filters" onPress={clearFilters} style={{ minHeight: 44, justifyContent: 'center' }}><Txt weight="extrabold" style={{ fontSize: 13, textDecorationLine: 'underline' }}>Clear filters</Txt></PressableScale>
          </View>
        ) : null}
        <View testID="recipes-grid" className="flex-row px-5" style={{ gap: 12 }}>
          {[0, 1].map((column) => (
            <View key={column} className="flex-1" style={{ gap: 18 }}>
              {visible.filter((_, index) => index % 2 === column).map(({ recipe, match }, index) => {
                const missing = match.missing.length;
                return (
                  <PressableScale key={recipe.id} revealIndex={index} testID={`recipe-card-${recipe.id}`} accessibilityRole="button" accessibilityLabel={`Open ${recipe.title}, ${recipe.cookTime} minutes, ${missing === 0 ? 'can make now' : `missing ${missing} ingredients`}`} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={mode === 'mine' ? () => { haptic.tap(); setPendingDelete({ id: recipe.id, title: recipe.title }); } : undefined} delayLongPress={350}>
                    <View className="overflow-hidden" style={{ height: (index + column) % 2 === 0 ? 210 : 168, borderRadius: 20, backgroundColor: C.plateWheat }}>
                      <Image testID={`recipe-photo-${recipe.id}`} source={{ uri: recipe.image }} onError={() => reportBrokenPhoto(recipe.id, recipe.image)} contentFit="cover" accessibilityLabel={recipe.title} style={{ flex: 1 }} transition={180} />
                      {mode === 'mine' ? (
                        <View className="absolute left-2.5 top-2.5 flex-row items-center rounded-full py-1 pl-1.5 pr-2.5" style={{ gap: 4, backgroundColor: '#FBF6EA' }}>
                          {!isSampleRecipe(recipe) && !SOURCES.find((item) => item.id === recipe.source.platform) ? <GenieIcon size={16} face={false} /> : null}
                          <Txt label weight="extrabold" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: '#14110D' }}>{isSampleRecipe(recipe) ? 'Sample' : SOURCES.find((item) => item.id === recipe.source.platform)?.label ?? 'FridgeGenie'}</Txt>
                        </View>
                      ) : null}
                      {missing === 0 ? (
                        <View testID={`recipe-match-${recipe.id}`} className="absolute bottom-2.5 right-2.5 rounded-full px-2.5 py-1" style={{ backgroundColor: C.honey }}>
                          <Txt label weight="extrabold" style={{ fontSize: 11, color: '#14110D' }}>Ready</Txt>
                        </View>
                      ) : null}
                    </View>
                    <Txt display weight="bold" className="mt-2" style={{ fontSize: 17, lineHeight: 21, letterSpacing: -0.2 }} numberOfLines={3}>{recipe.title}</Txt>
                    <Txt testID={`recipe-meta-${recipe.id}`} weight="bold" className="mt-1" style={{ fontSize: 12, color: C.muted }}>{recipe.cookTime} min{missing ? ` · need ${missing}` : ''}</Txt>
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </View>
        {webMode ? <WebPicks meal={meal} query={query} /> : null}
        {mode === 'discover' && visibleAll.length > visible.length ? (
          <PressableScale testID="recipes-show-more" accessibilityRole="button" onPress={() => setLimit(limit + 40)} style={{ marginHorizontal: 20, marginTop: 20 }}>
            <View className="h-12 items-center justify-center rounded-full" style={{ borderWidth: 1, borderColor: C.hairline }}><Txt weight="extrabold" style={{ fontSize: 15 }}>Show more ({visibleAll.length - visible.length})</Txt></View>
          </PressableScale>
        ) : null}
        {visible.length === 0 && !webMode ? (
          <View testID="recipes-empty-state" className="px-5 py-10">
            <AnimatedFridgeGenie size={88} mood="idle" testID="recipes-empty-genie" />
            <Txt display weight="bold" style={{ fontSize: 25, marginTop: 12 }}>{mode === 'discover' && !catalogItems.length ? 'Loading the cookbook…' : recipes.length ? 'Nothing quite matches.' : 'Your next keeper awaits.'}</Txt>
            <Txt className="mt-2" style={{ color: C.inkSoft }}>{mode === 'mine' && matchFilter ? 'None of your saved recipes fit yet, but the cookbook has plenty.' : recipes.length ? 'Try another source, ingredient or filter.' : 'Add a recipe with the + button to start your collection.'}</Txt>
            {mode === 'mine' && catalogItems.length ? (
              <PressableScale testID="recipes-empty-discover" accessibilityRole="button" accessibilityLabel="See cookbook recipes" onPress={() => { setMode('discover'); setSource(null); }} className="mt-4 self-start">
                <View className="h-11 flex-row items-center rounded-full px-5" style={{ backgroundColor: C.ink, gap: 6 }}>
                  <Sparkles size={16} color={C.honey} />
                  <Txt weight="extrabold" className="text-[14px]" style={{ color: C.cream }}>{matchFilter === 'ready' ? 'See what the cookbook can make now' : 'Browse the cookbook'}</Txt>
                </View>
              </PressableScale>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <ConfirmDelete
        visible={!!pendingDelete}
        title={pendingDelete?.title ?? null}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteRecipe(pendingDelete.id);
            haptic.success();
            toast(quip.deleted(pendingDelete.title));
          }
          setPendingDelete(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}
