import { useKitchenRefresh } from '@/lib/use-kitchen-refresh';
import { IngredientIcon } from '@/components/ingredient-icon';
import { useTheme } from '@/lib/theme-context';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Camera, Check, ChevronRight, Plus, Search, X } from 'lucide-react-native';
import { GenieIcon } from '@/components/genie-icon';
import { ScreenHeader } from '@/components/app';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { Card, ListReveal, PressableScale, Txt, StatusDot, SlidingSegments } from '@/components/ui';
import { expiryLabel, freshness, matchRecipe } from '@/lib/kitchen';
import { filterPantry, PANTRY_LOCATIONS } from '@/lib/pantry';
import { useApp } from '@/lib/store';
import { catalogForDiets, catalogToRecipe, useCatalog } from '@/lib/catalog';
import { haptic, fonts } from '@/lib/theme';
import type { PantryItem, StorageLocation } from '@/lib/types';



export default function PantryScreen() {
  const { C } = useTheme();
  const { refreshing, onRefresh, revision } = useKitchenRefresh();
  const pantry = useApp((s) => s.pantry);
  const recipes = useApp((s) => s.recipes);
  const markUsed = useApp((s) => s.markUsed);
  const restorePantryItem = useApp((s) => s.restorePantryItem);
  const params = useLocalSearchParams<{ location?: string; stocked?: string }>();
  const [location, setLocation] = useState<StorageLocation>('fridge');
  useEffect(() => {
    const next = params.location;
    if (next === 'fridge' || next === 'freezer' || next === 'pantry') setLocation(next);
  }, [params.location, params.stocked]);
  const [query, setQuery] = useState<string>('');
  const [removed, setRemoved] = useState<PantryItem | null>(null);
  const items = useMemo(() => filterPantry(pantry, location, query), [pantry, location, query, revision]);
  const expiring = pantry.filter((item) => freshness(item.expiresAt) === 'soon');
  const diets = useApp((s) => s.diets);
  const catalogItems = useCatalog((s) => s.items);
  // Count your recipes AND the cookbook, so "N recipes use them up" isn't stuck at 0.
  const usefulRecipes = useMemo(() => {
    if (!expiring.length) return 0;
    const own = new Set(recipes.map((r) => r.title.toLowerCase()));
    const cookbook = [...catalogForDiets(catalogItems, diets, ['breakfast', 'lunch', 'dinner', 'side', 'snack']), ...catalogItems.filter((c) => c.category === 'dessert' && c.image).map(catalogToRecipe)];
    const pool = [...recipes, ...cookbook.filter((r) => !own.has(r.title.toLowerCase()))];
    return pool.filter((recipe) => matchRecipe(recipe, pantry).usesExpiring > 0).length;
  }, [recipes, catalogItems, diets, pantry, expiring.length]);
  const usedUp = (id: string) => { const item = markUsed(id); if (item) { haptic.check(); setRemoved(item); } };
  return (
    <KeyboardAvoidingView className="flex-1 bg-cream" testID="pantry-screen" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScreenHeader title="Kitchen" eyebrow={`${pantry.length} items`} right={<PressableScale testID="kitchen-scan" accessibilityRole="button" accessibilityLabel="Scan your fridge" onPress={() => router.push({ pathname: '/scan', params: { mode: 'fridge' } })}><View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}><Camera size={19} color={C.ink} /></View></PressableScale>} />
      <View className="px-6 pt-1">
        <PressableScale testID="kitchen-expiring-recipes" accessibilityRole="button" accessibilityLabel="See recipes that use expiring items" onPress={() => router.push(expiring.length ? { pathname: '/genie-chef', params: { use: expiring.map((e) => e.name).join('|') } } : '/genie-chef')}>
          <Card flat style={{ marginBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 14, backgroundColor: expiring.length ? C.selectedCard : C.paper, borderColor: expiring.length ? C.selectedCard : C.hairline }}>
            <GenieIcon size={44} />
            <View className="flex-1"><Txt weight="extrabold" className="text-[16px]">{expiring.length ? `${expiring.length} ${expiring.length === 1 ? 'thing needs' : 'things need'} using soon` : 'Dinner ideas from your kitchen'}</Txt>{expiring.length && usefulRecipes ? <Txt className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>{usefulRecipes} recipe{usefulRecipes === 1 ? '' : 's'} use{usefulRecipes === 1 ? 's' : ''} {expiring.length === 1 ? 'it' : 'them'} up</Txt> : null}</View>
            <ChevronRight size={18} color={C.inkSoft} />
          </Card>
        </PressableScale>
        <SlidingSegments testID="pantry-segments" testIDPrefix="segment-" height={40} options={PANTRY_LOCATIONS.map((p) => ({ key: p.key, label: p.label }))} value={location} onChange={(k) => setLocation(k)} track={{ backgroundColor: C.quietFill }} />
        <View className="mb-3 mt-4 h-11 flex-row items-center rounded-full px-3" style={{ gap: 8, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
          <Search size={17} color={C.inkSoft} />
          <TextInput testID="pantry-search" accessibilityLabel="Search pantry items" placeholder={`Search your ${location}…`} placeholderTextColor={C.inkFaint} value={query} onChangeText={setQuery} style={{ flex: 1, height: 44, fontFamily: fonts.semibold, fontSize: 14, color: C.ink }} returnKeyType="search" />
          {query ? <PressableScale testID="pantry-search-clear" accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={18} color={C.inkSoft} /></PressableScale> : null}
        </View>
        <View className="mb-1 flex-row items-center justify-between">
          <Txt testID="pantry-item-count" label weight="extrabold" style={{ fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: C.muted }}>{items.length} item{items.length === 1 ? '' : 's'}{items.length ? ' · swipe left when used' : ''}</Txt>
          <PressableScale testID="pantry-add-button" accessibilityRole="button" accessibilityLabel="Add item" onPress={() => router.push({ pathname: '/pantry-add', params: { location } })}><View className="h-11 flex-row items-center" style={{ gap: 4 }}><Plus size={15} color={C.honeyText} /><Txt weight="extrabold" className="text-[13px]" style={{ color: C.honeyText }}>Add item</Txt></View></PressableScale>
        </View>
      </View>
      {removed ? <View testID="pantry-used-up-banner" className="mx-6 mb-2 flex-row items-center rounded-2xl bg-leaf-soft px-3" style={{ gap: 8 }} accessibilityLiveRegion="polite"><Check size={16} color={C.leafDark} /><Txt weight="bold" className="flex-1 text-[13px] text-leaf-dark">{removed.lots && removed.lots.length > 1 ? `Used ${removed.lots[0].quantity} of ${removed.name}` : `${removed.name} used up`}</Txt><PressableScale testID="pantry-undo" accessibilityRole="button" onPress={() => { restorePantryItem(removed); setRemoved(null); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Txt weight="extrabold" className="text-[14px] text-leaf-dark">Undo</Txt></PressableScale></View> : null}
      <FlatList testID="pantry-list" data={items} refreshing={refreshing} onRefresh={onRefresh} keyExtractor={(item) => item.id} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }} showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" ListEmptyComponent={<View testID="pantry-empty" className="items-center px-6 py-12"><AnimatedFridgeGenie size={88} mood="idle" testID="pantry-empty-genie" /><Txt display weight="bold" className="mt-3 text-center text-[23px]">{query.trim() ? 'No matching ingredients' : `Your ${location} is empty`}</Txt><Txt className="mt-2 text-center text-[15px] text-ink-soft">{query.trim() ? 'Try another search or choose a different location.' : 'Add an item to get your kitchen started.'}</Txt></View>} renderItem={({ item, index }) => {
        const f = freshness(item.expiresAt);
        const color = f === 'expired' ? C.berry : f === 'soon' ? C.honeyDark : f === 'fresh' ? C.leafDark : C.inkSoft;
        return <ListReveal index={index}><ReanimatedSwipeable friction={2} rightThreshold={64} overshootRight={false} onSwipeableWillOpen={() => haptic.rigid()} onSwipeableOpen={() => usedUp(item.id)} renderRightActions={() => <View className="w-24 items-center justify-center rounded-2xl bg-leaf" style={{ gap: 3 }}><Check size={23} color={C.white} /><Txt weight="extrabold" className="text-[12px] text-white">Used up</Txt></View>}>
          <PressableScale testID={`pantry-item-${item.id}`} accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.quantity}. Tap to edit, swipe left when used up.`} accessibilityActions={[{ name: 'activate', label: 'Edit' }, { name: 'magicTap', label: 'Mark used up' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'magicTap' ? usedUp(item.id) : router.push({ pathname: '/item-edit', params: { kind: 'pantry', id: item.id } }))} onPress={() => { haptic.tap(); router.push({ pathname: '/item-edit', params: { kind: 'pantry', id: item.id } }); }} scaleTo={0.99}>
          <View className="min-h-[66px] flex-row items-center bg-cream py-2.5" style={{ gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.hairline }}>
            <View className="h-11 w-11 items-center justify-center rounded-2xl" style={{ backgroundColor: C.paper }}><IngredientIcon testID={`pantry-icon-${item.id}`} name={item.name} /></View>
            <View className="flex-1"><Txt weight="bold" className="text-[16px] leading-5">{item.name}</Txt><Txt className="mt-0.5 text-[13px] text-ink-soft">{item.quantity}</Txt></View>
            <View testID={`pantry-expiry-${item.id}`} accessibilityLabel={`${f}: ${expiryLabel(item.expiresAt)}`} className="flex-row items-center" style={{ gap: 5 }}>{f === 'none' ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.muted }} /> : <StatusDot status={f === 'expired' ? 'today' : f} />}<Txt label weight="extrabold" style={{ fontSize: 13, color: f === 'expired' ? C.ink : color }}>{expiryLabel(item.expiresAt)}</Txt></View>
            <ChevronRight size={16} color={C.inkFaint} />
          </View>
          </PressableScale>
        </ReanimatedSwipeable></ListReveal>;
      }} />
    </KeyboardAvoidingView>
  );
}
