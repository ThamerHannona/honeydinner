import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { Button, PressableScale, Txt } from '@/components/ui';
import { daysFromNow, daysLeft, guessEmoji } from '@/lib/kitchen';
import { goBack } from '@/lib/nav';
import { PANTRY_LOCATIONS } from '@/lib/pantry';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { Aisle, StorageLocation } from '@/lib/types';

const AISLES: Aisle[] = ['Produce', 'Meat & Fish', 'Dairy', 'Pantry', 'Frozen', 'Other'];
const EXPIRY: { label: string; days: number | null }[] = [
  { label: 'Today', days: 0 }, { label: 'Tomorrow', days: 1 }, { label: '3 days', days: 3 }, { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 }, { label: '1 month', days: 30 }, { label: '3 months', days: 90 }, { label: 'Doesn’t expire', days: null },
];

/** Edit or delete one kitchen item (kind=pantry) or grocery list item (kind=grocery). */
export default function ItemEdit() {
  const { C, inputStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  const isPantry = kind !== 'grocery';
  const pantryItem = useApp((s) => (isPantry ? s.pantry.find((p) => p.id === id) : undefined));
  const grocery = useApp((s) => (!isPantry ? s.groceries.find((g) => g.id === id) : undefined));
  const updatePantryItem = useApp((s) => s.updatePantryItem);
  const deletePantryItem = useApp((s) => s.deletePantryItem);
  const updateGrocery = useApp((s) => s.updateGrocery);
  const deleteGrocery = useApp((s) => s.deleteGrocery);

  const [name, setName] = useState<string>(pantryItem?.name ?? grocery?.name ?? '');
  const [quantity, setQuantity] = useState<string>(pantryItem?.quantity ?? '');
  const [location, setLocation] = useState<StorageLocation>(pantryItem?.location ?? 'fridge');
  const startDays = pantryItem ? daysLeft(pantryItem.expiresAt) : null;
  const [days, setDays] = useState<number | null | undefined>(undefined); // undefined = unchanged
  const [qty, setQty] = useState<string>(grocery?.qty != null ? String(grocery.qty) : '');
  const [unit, setUnit] = useState<string>(grocery?.unit ?? '');
  const [aisle, setAisle] = useState<Aisle>(grocery?.aisle ?? 'Other');
  const [confirm, setConfirm] = useState<boolean>(false);

  if (!pantryItem && !grocery) {
    return (
      <View className="flex-1" style={{ backgroundColor: C.cream }} testID="item-edit-missing">
        <SheetHeader title="Item not found" subtitle="It may have just been used up or removed." />
      </View>
    );
  }

  const save = () => {
    const n = name.trim();
    if (!n) return;
    if (pantryItem) {
      updatePantryItem(pantryItem.id, {
        name: n,
        emoji: n !== pantryItem.name ? guessEmoji(n) : pantryItem.emoji,
        quantity: quantity.trim() || '1',
        location,
        ...(days === undefined ? {} : { expiresAt: days === null ? null : daysFromNow(days) }),
      });
    } else if (grocery) {
      const q = Number(qty.replace(',', '.'));
      updateGrocery(grocery.id, { name: n, qty: qty.trim() && Number.isFinite(q) && q > 0 ? q : null, unit: unit.trim(), aisle });
    }
    haptic.success();
    toast('Saved');
    goBack();
  };
  const remove = () => {
    if (!confirm) { haptic.medium(); setConfirm(true); return; }
    if (pantryItem) deletePantryItem(pantryItem.id);
    if (grocery) deleteGrocery(grocery.id);
    haptic.success();
    toast(`Removed ${name.trim() || 'item'}`);
    goBack();
  };

  const chip = (label: string, on: boolean, onPress: () => void, testID: string) => (
    <PressableScale key={testID} testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { haptic.select(); onPress(); }}>
      <View className="h-10 items-center justify-center rounded-full px-3.5" style={{ backgroundColor: on ? C.ink : C.paper, borderWidth: 1.5, borderColor: on ? C.ink : C.hairline }}>
        <Txt weight="extrabold" style={{ fontSize: 13, color: on ? C.cream : C.ink }}>{label}</Txt>
      </View>
    </PressableScale>
  );
  const label = (t: string) => <Txt label weight="extrabold" className="mb-2 mt-5 text-[12px]" style={{ color: C.leafDark, letterSpacing: 1 }}>{t}</Txt>;
  const shownDays = days === undefined ? startDays : days;

  return (
    <View className="flex-1" style={{ backgroundColor: C.cream }} testID="item-edit-screen">
      <ScrollView style={{ flex: 1 }} stickyHeaderIndices={[0]} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={{ backgroundColor: C.cream }}><SheetHeader title={isPantry ? 'Edit kitchen item' : 'Edit list item'} /></View>
        <View style={{ paddingHorizontal: 20 }}>
        {label('NAME')}
        <TextInput testID="item-edit-name" value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={C.inkFaint} style={inputStyle} returnKeyType="done" />

        {pantryItem ? (
          <>
            {label('HOW MUCH')}
            <TextInput testID="item-edit-quantity" value={quantity} onChangeText={setQuantity} placeholder="e.g. 2, half a bag, 1 lb" placeholderTextColor={C.inkFaint} style={inputStyle} returnKeyType="done" />
            {label('WHERE')}
            <View className="flex-row" style={{ gap: 8 }}>{PANTRY_LOCATIONS.map((l) => chip(l.label, location === l.key, () => setLocation(l.key), `item-edit-loc-${l.key}`))}</View>
            {label(shownDays === null ? 'USE BY · DOESN’T EXPIRE' : shownDays !== undefined && shownDays < 0 ? 'USE BY · EXPIRED' : `USE BY · ${shownDays === 0 ? 'TODAY' : `${shownDays} DAY${shownDays === 1 ? '' : 'S'} LEFT`}`)}
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>{EXPIRY.map((e) => chip(e.label, days !== undefined && days === e.days, () => setDays(e.days), `item-edit-exp-${e.days ?? 'none'}`))}</View>
          </>
        ) : (
          <>
            {label('AMOUNT')}
            <View className="flex-row" style={{ gap: 8 }}>
              <TextInput testID="item-edit-qty" value={qty} onChangeText={setQty} placeholder="2" keyboardType="decimal-pad" placeholderTextColor={C.inkFaint} style={[inputStyle, { flex: 1 }]} />
              <TextInput testID="item-edit-unit" value={unit} onChangeText={setUnit} placeholder="lb, cup, can…" placeholderTextColor={C.inkFaint} style={[inputStyle, { flex: 2 }]} autoCapitalize="none" />
            </View>
            {label('AISLE')}
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>{AISLES.map((a) => chip(a, aisle === a, () => setAisle(a), `item-edit-aisle-${a}`))}</View>
          </>
        )}

        <View className="mt-7"><Button testID="item-edit-save" label="Save changes" onPress={save} disabled={!name.trim()} /></View>
        <PressableScale testID="item-edit-delete" accessibilityRole="button" onPress={remove} style={{ alignSelf: 'center', marginTop: 8 }}>
          <View className="h-12 flex-row items-center px-4" style={{ gap: 7 }}>
            <Trash2 size={17} color={C.berry} />
            <Txt weight="extrabold" style={{ fontSize: 15, color: C.berry }}>{confirm ? 'Tap again to delete' : isPantry ? 'Delete from kitchen' : 'Delete from list'}</Txt>
          </View>
        </PressableScale>
        </View>
      </ScrollView>
    </View>
  );
}
