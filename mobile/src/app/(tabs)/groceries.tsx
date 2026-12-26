import { useKitchenRefresh } from '@/lib/use-kitchen-refresh';
import { useTheme } from '@/lib/theme-context';
import React, { useMemo, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, RefreshControl, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, MessageCircle, Pencil, Plus, ShoppingBasket } from 'lucide-react-native';
import { addPlanToGroceries } from '@/lib/plan';
import { namesMatch, pantryHas, todayKey } from '@/lib/kitchen';
import { findRecipe } from '@/lib/catalog';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import * as Clipboard from 'expo-clipboard';
import { instacartLink, instacartReady } from '@/lib/services/instacart';
import { krogerReady } from '@/lib/services/kroger';
import { ScreenHeader } from '@/components/app';
import { PressableScale, Txt } from '@/components/ui';
import { AnimatedFridgeGenie } from '@/components/fridge-genie';
import { formatQty, kitchenInsight } from '@/lib/kitchen';
import { catalogForDiets, useCatalog } from '@/lib/catalog';
import { GenieIcon } from '@/components/genie-icon';
import { toast, useApp } from '@/lib/store';
import { fonts, haptic, shape } from '@/lib/theme';
import type { Aisle, Member } from '@/lib/types';
import { quip } from '@/lib/quips';
import { IngredientIcon } from '@/components/ingredient-icon';

const AISLES: Aisle[] = ['Produce', 'Meat & Fish', 'Pantry', 'Dairy', 'Frozen', 'Other'];

function MemberInitial({ member, testID, size = 27 }: { member?: Member; testID: string; size?: number }) {
  const { C } = useTheme();
  return (
    <View testID={testID} accessibilityLabel={member?.name ?? 'Household'} className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: member?.isMe ? C.selectedCard : C.plateSage }}>
      <Txt weight="extrabold" style={{ fontSize: size * 0.4, color: member?.isMe ? C.honeyText : C.leafDark }}>{member?.initials ?? '?'}</Txt>
    </View>
  );
}

export default function GroceriesScreen() {
  const { C } = useTheme();
  const { refreshing, onRefresh } = useKitchenRefresh();
  const groceries = useApp((s) => s.groceries);
  const instacart = useQuery({ queryKey: ['instacart-ready'], queryFn: instacartReady, staleTime: 6 * 60 * 60 * 1000 });
  const kroger = useQuery({ queryKey: ['kroger-ready'], queryFn: krogerReady, staleTime: 6 * 60 * 60 * 1000 });
  const order = useMutation({
    mutationFn: () => instacartLink(groceries.filter((g) => !g.checked), 'Honey, Dinner? list'),
    onSuccess: (url) => { haptic.success(); void Linking.openURL(url).catch(() => WebBrowser.openBrowserAsync(url)); },
    onError: (e) => toast((e as Error).message),
  });
  const shopsWalmart = useApp((s) => !!s.planPrefs?.stores.includes('walmart'));
  const planAll = useApp((s) => s.plan);
  const pantryNow = useApp((s) => s.pantry);
  const upcomingPlan = useMemo(() => {
    const end = todayKey(new Date(Date.now() + 7 * 86400000));
    return planAll.filter((e) => e.date >= todayKey() && e.date <= end);
  }, [planAll]);
  const planNeeds = useMemo(() => upcomingPlan.some((e) => {
    const r = findRecipe(e.recipeId);
    return !!r && r.ingredients.some((i) => i.name.trim() && !pantryHas(pantryNow, i.name) && !groceries.some((g) => !g.checked && namesMatch(g.name, i.name)));
  }), [upcomingPlan, pantryNow, groceries]);
  const recipes = useApp((s) => s.recipes);
  const members = useApp((s) => s.members);
  const toggleGrocery = useApp((s) => s.toggleGrocery);
  // The existing manual-add store action also handles aisle guessing and duplicates.
  const addManualGrocery = useApp((s) => s.addGrocery);
  const pantryAll = useApp((s) => s.pantry);
  const dietsAll = useApp((s) => s.diets);
  const catalogItems = useCatalog((s) => s.items);
  // Empty list? FridgeGenie suggests the one buy that opens up the most dinners.
  const suggestion = useMemo(() => {
    if (groceries.some((g) => !g.checked)) return null;
    const own = new Set(recipes.map((r) => r.title.toLowerCase()));
    return kitchenInsight([...recipes, ...catalogForDiets(catalogItems, dietsAll).filter((r) => !own.has(r.title.toLowerCase()))], pantryAll, dietsAll);
  }, [groceries, recipes, catalogItems, dietsAll, pantryAll]);
  const requestPickup = useApp((s) => s.requestPickup);
  const partnerInKitchen = useApp((s) => (s.household ? s.household.members.find((m) => m.memberId !== s.household?.memberId)?.name ?? null : null));
  const partnerName = members.find((m) => !m.isMe)?.name ?? partnerInKitchen;
  const [newItem, setNewItem] = useState<string>('');
  const [storeMode, setStoreMode] = useState<boolean>(false);
  const remaining = groceries.filter((item) => !item.checked).length;
  const done = groceries.length - remaining;
  const addItem = () => {
    const name = newItem.trim();
    if (!name) return;
    addManualGrocery(name);
    setNewItem('');
    Keyboard.dismiss();
    toast(quip.addedToList(name));
  };

  const openItems = groceries.filter((g) => !g.checked);
  const textList = async () => {
    if (!openItems.length) return;
    const lines: string[] = [`🛒 Can you grab these?`];
    for (const aisle of AISLES) {
      const rows = openItems.filter((g) => g.aisle === aisle);
      if (!rows.length) continue;
      lines.push('', aisle);
      for (const g of rows) lines.push(`◻️ ${g.name}${g.qty !== null || g.unit ? ` — ${[g.qty === null ? '' : formatQty(g.qty), g.unit].filter(Boolean).join(' ')}` : ''}`);
    }
    lines.push('', 'Thank you! 🙏  — Honey, Dinner?');
    haptic.tap();
    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      /* dismissed */
    }
  };
  const askPartner = () => {
    if (requestPickup(openItems.map((g) => g.name))) {
      haptic.success();
      toast(`Asked ${partnerInKitchen ?? 'your partner'} to grab ${openItems.length} thing${openItems.length === 1 ? '' : 's'} 🛒`);
    }
  };

  return (
    <KeyboardAvoidingView testID="groceries-screen" className="flex-1 bg-cream" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View testID="groceries-summary">
        <ScreenHeader title="Our list" eyebrow={`${remaining} to get · ${done} done`} right={
          <PressableScale testID="groceries-shared-household" accessibilityRole="button" accessibilityLabel={`Shared list with ${members.map((member) => member.name).join(' and ')}`} onPress={() => router.push('/profile')}>
            <View className="flex-row items-center rounded-full px-1.5 py-1.5" style={{ gap: 5, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
              {members.slice(0, 2).map((member) => <MemberInitial key={member.id} member={member} testID={`groceries-shared-avatar-${member.id}`} size={29} />)}
              <Txt weight="bold" style={{ fontSize: 13, marginHorizontal: 5, color: C.muted }}>Shared</Txt>
            </View>
          </PressableScale>
        } />
      </View>
      {storeMode && groceries.length > 0 ? (
        <View testID="groceries-store-mode" className="mx-6 mb-3 rounded-[20px] px-4 py-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
          <Txt weight="extrabold" style={{ fontSize: 15 }}>Shopping · {remaining} left</Txt>
        </View>
      ) : null}
      <View className="mx-6 mb-3 mt-1 flex-row items-center rounded-full" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }} testID="groceries-add-container">
        <PressableScale testID="groceries-add-button" accessibilityRole="button" accessibilityLabel="Add item to list" accessibilityState={{ disabled: !newItem.trim() }} disabled={!newItem.trim()} onPress={addItem} style={{ width: 50, height: 52, alignItems: 'center', justifyContent: 'center' }}>
          <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: newItem.trim() ? C.honey : C.quietFill }}><Plus size={17} color={newItem.trim() ? C.onHoney : C.muted} /></View>
        </PressableScale>
        <TextInput testID="groceries-add-input" accessibilityLabel="New grocery item" value={newItem} onChangeText={setNewItem} onSubmitEditing={addItem} placeholder="Add an item…" placeholderTextColor={C.inkSoft} returnKeyType="done" style={{ flex: 1, height: 52, paddingRight: 18, fontFamily: fonts.semibold, fontSize: 16, color: C.ink }} />
      </View>
      {planNeeds ? (
        <PressableScale testID="groceries-add-plan" accessibilityRole="button" accessibilityLabel="Add what this week's planned meals need" onPress={() => { const { added, meals } = addPlanToGroceries(upcomingPlan); haptic.success(); toast(added ? `Added ${added} item${added === 1 ? '' : 's'} for ${meals} planned meal${meals === 1 ? '' : 's'}.` : 'Everything for your plan is already on your list or in your kitchen.'); }}>
          <View className="mx-6 mb-3 flex-row items-center rounded-[22px] px-3.5 py-3" style={{ backgroundColor: C.selectedCard, gap: 12 }}>
            <GenieIcon size={40} />
            <View className="flex-1"><Txt weight="extrabold" className="text-[15px]">Your plan needs a few things</Txt><Txt className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>Add what {upcomingPlan.length} planned meal{upcomingPlan.length === 1 ? '' : 's'} still need{upcomingPlan.length === 1 ? 's' : ''}</Txt></View>
            <View className="h-9 flex-row items-center rounded-full px-3.5" style={{ backgroundColor: C.ink, gap: 4 }}><Plus size={15} color={C.cream} /><Txt weight="extrabold" style={{ fontSize: 13, color: C.cream }}>Add</Txt></View>
          </View>
        </PressableScale>
      ) : null}
      <ScrollView testID="groceries-data" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.inkSoft} colors={[C.forest]} />} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 5, paddingBottom: 20 }}>
        {AISLES.map((aisle) => {
          const items = groceries.filter((item) => item.aisle === aisle).sort((a, b) => Number(a.checked) - Number(b.checked));
          if (items.length === 0) return null;
          const aisleId = aisle.toLowerCase().replace(/[^a-z]+/g, '-');
          return (
            <View key={aisle} testID={`groceries-aisle-${aisleId}`} className="mb-5">
              <Txt label weight="extrabold" accessibilityRole="header" style={{ fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 2, color: C.muted }}>{aisle} · {items.filter((i) => !i.checked).length || 'done'}</Txt>
              {items.map((item, index) => {
                const member = members.find((person) => person.id === item.addedBy);
                const recipeNames = item.recipeIds.map((id) => recipes.find((recipe) => recipe.id === id)?.title).filter((title): title is string => !!title);
                const quantity = [item.qty === null ? null : formatQty(item.qty), item.unit].filter(Boolean).join(' ');
                const context = recipeNames.length ? `For ${recipeNames.join(' & ')}` : '';
                const attribution = member && !member.isMe ? `${context ? ' · ' : ''}Added by ${member.name}` : '';
                return (
                  <PressableScale key={item.id} revealIndex={index} testID={`grocery-item-${item.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }} accessibilityLabel={`${item.name}${quantity ? `, ${quantity}` : ''}${context ? `, ${context}` : ''}`} haptics={false} onPress={() => { if (item.checked) haptic.soft(); else if (remaining === 1) haptic.celebrate(); else haptic.check(); toggleGrocery(item.id); }} onLongPress={() => { haptic.medium(); router.push({ pathname: '/item-edit', params: { kind: 'grocery', id: item.id } }); }} accessibilityHint="Long press to edit or delete" scaleTo={0.99}>
                    <View className="flex-row items-center py-3" style={{ gap: 13, minHeight: storeMode ? 79 : 68, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.hairline }}>
                      <View testID={`grocery-checkbox-${item.id}`} className="items-center justify-center rounded-full" style={{ width: storeMode ? 32 : shape.checkbox, height: storeMode ? 32 : shape.checkbox, borderWidth: item.checked ? 0 : 1.5, borderColor: C.checkboxBorder, backgroundColor: item.checked ? C.forest : C.transparent }}>
                        {item.checked ? <Check size={16} color={C.onGreen} strokeWidth={3} /> : null}
                      </View>
                      <IngredientIcon testID={`grocery-icon-${item.id}`} name={item.name} size={storeMode ? 24 : 20} dim={item.checked} />
                      <View className="flex-1">
                        <Txt testID={`grocery-name-${item.id}`} weight="bold" style={{ fontSize: storeMode ? 19 : 16, lineHeight: storeMode ? 25 : 21, color: item.checked ? C.inkSoft : C.ink, textDecorationLine: item.checked ? 'line-through' : 'none' }}>{item.name}{quantity ? ` × ${quantity}` : null}</Txt>
                        {context || attribution ? <Txt testID={`grocery-context-${item.id}`} numberOfLines={1} style={{ marginTop: 1, fontSize: 13, lineHeight: 17, color: C.inkSoft }}>{context}{attribution}</Txt> : null}
                      </View>
                      <MemberInitial member={member} testID={`grocery-member-${item.id}`} />
                      {!storeMode ? (
                        <PressableScale testID={`grocery-edit-${item.id}`} accessibilityRole="button" accessibilityLabel={`Edit or delete ${item.name}`} onPress={() => { haptic.tap(); router.push({ pathname: '/item-edit', params: { kind: 'grocery', id: item.id } }); }} hitSlop={8}>
                          <View className="h-9 w-9 items-center justify-center rounded-full"><Pencil size={16} color={C.inkSoft} /></View>
                        </PressableScale>
                      ) : null}
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          );
        })}
        {groceries.length === 0 ? (
          <View testID="groceries-empty-state" className="py-10">
            <AnimatedFridgeGenie size={88} mood="idle" testID="groceries-empty-genie" />
            <Txt display weight="bold" style={{ fontSize: 27, marginTop: 12 }}>A little room on the list.</Txt>
            <Txt className="mt-2" style={{ color: C.inkSoft }}>Add an item above, or add missing ingredients from a recipe.</Txt>
            {suggestion?.buy ? (
              <View testID="groceries-genie-suggestion" className="mt-5 rounded-[24px] p-4" style={{ backgroundColor: C.selectedCard }}>
                <View className="flex-row items-center" style={{ gap: 12 }}>
                  <GenieIcon size={44} />
                  <Txt weight="semibold" className="flex-1" style={{ color: C.ink, fontSize: 15 }}>{suggestion.text}</Txt>
                </View>
                <PressableScale testID="groceries-genie-add" accessibilityRole="button" accessibilityLabel={`Add ${suggestion.buy} to the list`} onPress={() => { haptic.success(); addManualGrocery(suggestion.buy!); }} className="mt-3 self-start">
                  <View className="h-10 flex-row items-center rounded-full px-4" style={{ backgroundColor: C.ink, gap: 6 }}>
                    <Plus size={16} color={C.cream} />
                    <Txt weight="extrabold" style={{ fontSize: 14, color: C.cream }}>Add {suggestion.buy}</Txt>
                  </View>
                </PressableScale>
              </View>
            ) : null}
          </View>
        ) : remaining === 0 ? (
          <View testID="groceries-all-done" className="pb-5">
            <Txt display weight="bold" style={{ fontSize: 25 }}>Everything's in the bag.</Txt>
            <Txt className="mt-1" style={{ color: C.inkSoft, fontSize: 13 }}>Your checked items are already in your kitchen.</Txt>
          </View>
        ) : null}
      </ScrollView>
      <View className="px-6 pb-4 pt-3" testID="groceries-shopping-actions" style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.hairline }}>
        {remaining > 0 && !storeMode ? (
          <View className="mb-3 flex-row" style={{ gap: 10 }}>
            <PressableScale testID="groceries-text-list" accessibilityRole="button" accessibilityLabel="Text the list" style={{ flex: 1 }} onPress={() => void textList()}>
              <View className="h-12 flex-row items-center justify-center rounded-full" style={{ gap: 7, borderWidth: 1, borderColor: C.hairline, backgroundColor: C.paper }}>
                <MessageCircle size={17} color={C.ink} />
                <Txt weight="extrabold" style={{ fontSize: 14 }}>Text the list</Txt>
              </View>
            </PressableScale>
            {partnerInKitchen ? (
              <PressableScale testID="groceries-ask-partner" accessibilityRole="button" accessibilityLabel={`Ask ${partnerInKitchen} to grab these`} style={{ flex: 1.2 }} onPress={askPartner}>
                <View className="h-12 flex-row items-center justify-center rounded-full" style={{ gap: 7, backgroundColor: C.honey }}>
                  <ShoppingBasket size={17} color={C.onHoney} />
                  <Txt weight="extrabold" style={{ fontSize: 14, color: C.onHoney }} numberOfLines={1}>Ask {partnerName ?? partnerInKitchen} to grab</Txt>
                </View>
              </PressableScale>
            ) : null}
          </View>
        ) : null}
        {remaining > 0 && !storeMode && instacart.data ? (
          <PressableScale testID="groceries-instacart" accessibilityRole="button" accessibilityLabel="Order these on Instacart" onPress={() => order.mutate()} disabled={order.isPending}>
            <View className="mb-3 h-12 flex-row items-center justify-center rounded-full" style={{ gap: 8, backgroundColor: '#0AAD0A' }}>
              <Txt style={{ fontSize: 16 }}>🥕</Txt>
              <Txt weight="extrabold" style={{ fontSize: 15, color: '#FFFFFF' }}>{order.isPending ? 'Building your cart…' : `Get ${remaining} item${remaining === 1 ? '' : 's'} delivered with Instacart`}</Txt>
            </View>
          </PressableScale>
        ) : null}
        {remaining > 0 && !storeMode && shopsWalmart ? (
          <PressableScale testID="groceries-walmart" accessibilityRole="button" accessibilityLabel="Copy the list and open Walmart" onPress={async () => {
            const lines = groceries.filter((g) => !g.checked).map((g) => `${g.qty ? `${g.qty}${g.unit ? ` ${g.unit}` : ''} ` : ''}${g.name}`).join('\n');
            await Clipboard.setStringAsync(lines);
            haptic.success();
            toast('List copied. Search Walmart for each item, or paste the list in a note.');
            const first = groceries.find((g) => !g.checked)?.name ?? 'groceries';
            void Linking.openURL(`https://www.walmart.com/search?q=${encodeURIComponent(first)}`).catch(() => {});
          }}>
            <View className="mb-3 h-12 flex-row items-center justify-center rounded-full" style={{ gap: 8, backgroundColor: '#0071DC' }}>
              <Txt style={{ fontSize: 16 }}>🛒</Txt>
              <Txt weight="extrabold" style={{ fontSize: 15, color: '#FFFFFF' }}>Find {remaining} item{remaining === 1 ? '' : 's'} at Walmart</Txt>
            </View>
            <Txt className="-mt-1 mb-3 text-center text-[12px]" style={{ color: C.inkSoft }}>Copies your list and opens Walmart search. Walmart doesn't let apps fill your cart yet.</Txt>
          </PressableScale>
        ) : null}
        {remaining > 0 && !storeMode && kroger.data ? (
          <PressableScale testID="groceries-kroger" accessibilityRole="button" accessibilityLabel="Add these to your Kroger cart" onPress={() => router.push('/kroger')}>
            <View className="mb-3 h-12 flex-row items-center justify-center rounded-full" style={{ gap: 8, backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline }}>
              <Txt weight="extrabold" style={{ fontSize: 15, color: C.ink }}>{`Add ${remaining} item${remaining === 1 ? '' : 's'} to your Kroger cart`}</Txt>
            </View>
          </PressableScale>
        ) : null}
{groceries.length > 0 ? (
        <PressableScale testID={storeMode ? 'groceries-done-shopping' : 'groceries-start-shopping'} accessibilityRole="button" accessibilityLabel={storeMode ? 'Done shopping' : "I'm at the store"} onPress={() => { setStoreMode(!storeMode); Keyboard.dismiss(); if (storeMode) toast(quip.shoppingDone()); }}>
          <View className="flex-row items-center justify-center rounded-full" style={{ height: 56, backgroundColor: C.ink, gap: 8 }}>
            {storeMode ? <Check size={18} color={C.cream} strokeWidth={3} /> : <ShoppingBasket size={18} color={C.cream} />}
            <Txt weight="extrabold" style={{ fontSize: 16, color: C.cream }}>{storeMode ? 'Done shopping' : "I'm at the store"}</Txt>
          </View>
        </PressableScale>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}
