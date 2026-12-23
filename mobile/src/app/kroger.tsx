import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Linking, Platform, ScrollView, TextInput, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, MapPin, Minus, Plus, RefreshCw } from 'lucide-react-native';
import { SheetHeader } from '@/components/app';
import { HardShadow, PressableScale, Txt } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { toast, useApp } from '@/lib/store';
import { haptic } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import {
  clearSavedStore,
  formatKrogerPrice,
  isValidZip,
  krogerAdd,
  krogerSearch,
  krogerStartLink,
  krogerStatus,
  krogerStores,
  krogerUnlink,
  loadSavedStore,
  saveStore,
  type KrogerProductMatch,
  type KrogerSearchItem,
  type KrogerStore,
} from '@/lib/services/kroger';

WebBrowser.maybeCompleteAuthSession();

const logoBlue = require('../../assets/kroger-integrated.png');
const logoWhite = require('../../assets/kroger-integrated-white.png');

type Step = 'store' | 'link' | 'review' | 'done';

type ReviewRow = {
  id: string;
  name: string;
  quantity: number;
  matches: KrogerProductMatch[];
  selectedUpc: string | null;
  skipped: boolean;
  picking: boolean;
};

function toRows(items: KrogerSearchItem[]): ReviewRow[] {
  return items.map((it) => ({
    id: it.id,
    name: it.name,
    quantity: it.quantity || 1,
    matches: it.matches,
    selectedUpc: it.selectedUpc,
    skipped: !it.selectedUpc,
    picking: false,
  }));
}

function Logo({ light, height = 22 }: { light?: boolean; height?: number }) {
  const src = light ? logoWhite : logoBlue;
  return <Image source={src} resizeMode="contain" style={{ height, width: height * (333 / 80) }} accessibilityLabel="Integrated with Kroger Developers" />;
}

function PrimaryButton({ testID, label, onPress, disabled, busy }: { testID: string; label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  const { C } = useTheme();
  return (
    <PressableScale testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled || busy}>
      <HardShadow color={C.honey} radius={999}>
        <View className="h-14 flex-row items-center justify-center rounded-full" style={{ backgroundColor: C.ink, opacity: disabled ? 0.45 : 1, gap: 8, paddingHorizontal: 18 }}>
          <Txt weight="extrabold" style={{ fontSize: 16, color: C.cream }}>{busy ? 'One moment…' : label}</Txt>
        </View>
      </HardShadow>
    </PressableScale>
  );
}

export default function KrogerScreen() {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const groceries = useApp((s) => s.groceries);
  const unchecked = useMemo(() => groceries.filter((g) => !g.checked), [groceries]);

  const [step, setStep] = useState<Step>('store');
  const [store, setStore] = useState<KrogerStore | null>(null);
  const chainName = (() => { const c = (store?.chain ?? '').trim(); return c && c.length < 25 ? c.charAt(0).toUpperCase() + c.slice(1).toLowerCase() : 'Kroger'; })();
  const [zip, setZip] = useState('');
  const [stores, setStores] = useState<KrogerStore[]>([]);
  const [searching, setSearching] = useState(false);
  const [linking, setLinking] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [adding, setAdding] = useState(false);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [checkout, setCheckout] = useState<string | null>(null);
  const [added, setAdded] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const runSearch = useCallback(async (picked: KrogerStore) => {
    setLoadingList(true);
    setError(null);
    try {
      const items = await krogerSearch(picked.locationId, unchecked);
      setRows(toRows(items));
      setStep('review');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingList(false);
    }
  }, [unchecked]);

  const afterLinked = useCallback(async (picked: KrogerStore) => {
    await runSearch(picked);
  }, [runSearch]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSavedStore();
      if (cancelled) return;
      if (saved) {
        setStore(saved);
        setZip(saved.zip);
        try {
          const st = await krogerStatus();
          if (cancelled) return;
          if (st.linked) await afterLinked(saved);
          else setStep('link');
        } catch (e) {
          if (!cancelled) setError((e as Error).message);
        }
      }
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, [afterLinked]);

  const findStores = async () => {
    Keyboard.dismiss();
    if (!isValidZip(zip)) { toast('Enter a 5-digit ZIP code.'); return; }
    setSearching(true);
    setError(null);
    setStores([]);
    try {
      const list = await krogerStores(zip.trim());
      setStores(list);
      if (!list.length) setError("No Kroger family stores within 15 miles of that ZIP.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const pickStore = async (s: KrogerStore) => {
    haptic.success();
    await saveStore(s);
    setStore(s);
    try {
      const st = await krogerStatus();
      if (st.linked) await afterLinked(s);
      else setStep('link');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const linkAccount = async () => {
    setLinking(true);
    setError(null);
    try {
      // Already linked from a previous attempt the in-app browser didn't return to the app.
      if ((await krogerStatus()).linked) {
        haptic.success();
        if (store) await afterLinked(store);
        return;
      }
      const url = await krogerStartLink();
      const result = await WebBrowser.openAuthSessionAsync(url, 'honeydinner://kroger');
      const href = 'url' in result && typeof result.url === 'string' ? result.url : '';
      const linked = href.includes('linked=1') || (await krogerStatus()).linked;
      if (!linked) {
        if (result.type === 'cancel' || result.type === 'dismiss') setError(null);
        else {
          try {
            const err = href ? new URL(href).searchParams.get('error') : null;
            setError(err || "Kroger sign-in didn't finish.");
          } catch {
            setError("Kroger sign-in didn't finish.");
          }
        }
        return;
      }
      haptic.success();
      if (store) await afterLinked(store);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLinking(false);
    }
  };

  const selected = rows.filter((r) => !r.skipped && r.selectedUpc);
  const addCart = async () => {
    if (!store || !selected.length) return;
    setAdding(true);
    setError(null);
    try {
      const res = await krogerAdd(selected.map((r) => ({ upc: r.selectedUpc as string, quantity: r.quantity })), store.domain);
      setAdded(res.added);
      setCheckout(res.checkout);
      setStep('done');
      haptic.success();
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code === 'reauth') {
        setStep('link');
        setError('Please link your Kroger account again.');
      } else {
        setError(err.message);
      }
    } finally {
      setAdding(false);
    }
  };

  const changeStore = async () => {
    await clearSavedStore();
    setStore(null);
    setRows([]);
    setCheckout(null);
    setStep('store');
  };

  const title = step === 'store' ? 'Pick a store' : step === 'link' ? 'Link Kroger' : step === 'done' ? 'Added to your cart' : 'Review your items';
  const subtitle = step === 'store'
    ? 'Find a nearby Kroger family store'
    : step === 'link'
      ? 'Sign in so we can add items to your Kroger cart'
      : step === 'done'
        ? 'Finish checkout in the Kroger app or site'
        : store ? `Adding to your cart at ${store.name}` : 'Confirm each match before we add it';

  if (!ready && !store && step === 'store') {
    return (
      <View className="flex-1" style={{ backgroundColor: C.cream }} testID="kroger-screen">
        <SheetHeader title="Your Kroger cart" subtitle="One moment…" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView className="flex-1" style={{ backgroundColor: C.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} testID="kroger-screen">
      <SheetHeader title={title} subtitle={subtitle} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 140 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View className="mb-4 items-center py-1"><Logo /></View>

        {error ? (
          <View testID="kroger-error" className="mb-4 rounded-2xl p-3.5" style={{ backgroundColor: C.plateRose, borderWidth: 1, borderColor: C.hairline }}>
            <Txt weight="semibold" style={{ color: C.ink, fontSize: 14 }}>{error}</Txt>
          </View>
        ) : null}

        {step === 'store' ? (
          <View>
            <Txt weight="semibold" className="mb-2 text-[15px]" style={{ color: C.inkSoft }}>ZIP code</Txt>
            <View className="mb-3 flex-row" style={{ gap: 10 }}>
              <TextInput
                testID="kroger-zip"
                value={zip}
                onChangeText={setZip}
                keyboardType="number-pad"
                maxLength={5}
                placeholder="94110"
                placeholderTextColor={C.muted}
                accessibilityLabel="ZIP code"
                onSubmitEditing={() => void findStores()}
                style={{ flex: 1, height: 52, borderRadius: 16, borderWidth: 1, borderColor: C.hairline, backgroundColor: C.paper, paddingHorizontal: 16, fontSize: 18, color: C.ink, fontWeight: '700' }}
              />
              <PressableScale testID="kroger-find-stores" accessibilityRole="button" accessibilityLabel="Find stores" onPress={() => void findStores()} disabled={searching}>
                <View className="h-[52px] items-center justify-center rounded-2xl px-4" style={{ backgroundColor: C.ink }}>
                  <Txt weight="extrabold" style={{ color: C.cream }}>{searching ? 'Finding…' : 'Find'}</Txt>
                </View>
              </PressableScale>
            </View>
            {stores.map((s) => (
              <PressableScale key={s.locationId} testID={`kroger-store-${s.locationId}`} accessibilityRole="button" accessibilityLabel={`${s.name}, ${s.address}`} onPress={() => void pickStore(s)}>
                <View className="mb-2.5 flex-row items-center rounded-2xl p-3.5" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, gap: 12 }}>
                  <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: C.plateSage }}>
                    <MapPin size={18} color={C.leafDark} />
                  </View>
                  <View className="flex-1">
                    <Txt weight="extrabold" className="text-[15px]">{s.name}</Txt>
                    <Txt weight="semibold" className="mt-0.5 text-[13px]" style={{ color: C.inkSoft }}>{s.address}{s.chain ? ` · ${s.chain}` : ''}</Txt>
                  </View>
                </View>
              </PressableScale>
            ))}
          </View>
        ) : null}

        {step === 'link' ? (
          <View>
            {store ? (
              <Txt weight="semibold" className="mb-4 text-[15px]" style={{ color: C.inkSoft }}>
                Store: {store.name}. You'll sign in with your Kroger account, then confirm each item before anything is added to your cart.
              </Txt>
            ) : null}
            <PrimaryButton testID="kroger-link" label={linking ? 'Opening Kroger…' : 'Link your Kroger account'} onPress={() => void linkAccount()} busy={linking} />
            <PressableScale testID="kroger-change-store" accessibilityRole="button" accessibilityLabel="Choose a different store" onPress={() => void changeStore()}>
              <Txt weight="extrabold" className="mt-4 text-center text-[14px]" style={{ color: C.inkSoft }}>Choose a different store</Txt>
            </PressableScale>
          </View>
        ) : null}

        {step === 'review' ? (
          <View>
            {loadingList ? (
              <Txt weight="semibold" className="mb-3 text-center text-[15px]" style={{ color: C.inkSoft }}>Matching your list at this store…</Txt>
            ) : null}
            {rows.map((row) => {
              const pick = row.matches.find((m) => m.upc === row.selectedUpc) ?? row.matches[0];
              return (
                <View key={row.id} testID={`kroger-item-${row.id}`} className="mb-3 rounded-2xl p-3" style={{ backgroundColor: C.paper, borderWidth: 1, borderColor: C.hairline, opacity: row.skipped ? 0.55 : 1 }}>
                  <Txt weight="semibold" className="mb-1.5 text-[12px]" style={{ color: C.inkSoft }}>On your list: {row.name}</Txt>
                  {pick && !row.skipped ? (
                    <View className="flex-row" style={{ gap: 12 }}>
                      {pick.image ? <Image source={{ uri: pick.image }} style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: C.quietFill }} /> : <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: C.quietFill }} />}
                      <View className="flex-1">
                        <Txt weight="extrabold" className="text-[15px]">{pick.description}</Txt>
                        <Txt weight="semibold" className="mt-0.5 text-[12px]" style={{ color: C.inkSoft }}>
                          {[pick.brand, pick.size, formatKrogerPrice(pick.price)].filter(Boolean).join(' · ')}
                        </Txt>
                      </View>
                    </View>
                  ) : (
                    <Txt weight="semibold" style={{ color: C.inkSoft }}>{row.matches.length ? 'Skipped' : "No match at this store"}</Txt>
                  )}
                  <View className="mt-2.5 flex-row items-center justify-between">
                    {!row.skipped && pick ? (
                      <View className="flex-row items-center" style={{ gap: 8 }}>
                        <PressableScale testID={`kroger-qty-dec-${row.id}`} accessibilityLabel="Decrease quantity" onPress={() => setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, quantity: Math.max(1, r.quantity - 1) } : r))}>
                          <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: C.quietFill }}><Minus size={14} color={C.ink} /></View>
                        </PressableScale>
                        <Txt weight="extrabold">{row.quantity}</Txt>
                        <PressableScale testID={`kroger-qty-inc-${row.id}`} accessibilityLabel="Increase quantity" onPress={() => setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, quantity: Math.min(99, r.quantity + 1) } : r))}>
                          <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: C.quietFill }}><Plus size={14} color={C.ink} /></View>
                        </PressableScale>
                      </View>
                    ) : <View />}
                    <View className="flex-row" style={{ gap: 12 }}>
                      {row.matches.length > 1 ? (
                        <PressableScale testID={`kroger-swap-${row.id}`} accessibilityLabel="Pick a different product" onPress={() => setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, picking: !r.picking, skipped: false } : r))}>
                          <View className="flex-row items-center" style={{ gap: 2 }}>
                            <Txt weight="extrabold" className="text-[13px]">Swap</Txt>
                            <ChevronDown size={14} color={C.ink} />
                          </View>
                        </PressableScale>
                      ) : null}
                      <PressableScale testID={`kroger-skip-${row.id}`} accessibilityLabel={row.skipped ? 'Include this item' : 'Skip this item'} onPress={() => setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, skipped: !r.skipped, picking: false, selectedUpc: r.selectedUpc ?? r.matches[0]?.upc ?? null } : r))}>
                        <Txt weight="extrabold" className="text-[13px]" style={{ color: row.skipped ? C.leafDark : C.inkSoft }}>{row.skipped ? 'Include' : 'Skip'}</Txt>
                      </PressableScale>
                    </View>
                  </View>
                  {row.picking ? (
                    <View className="mt-2">
                      {row.matches.map((m) => {
                        const on = m.upc === row.selectedUpc;
                        return (
                          <PressableScale key={m.upc} testID={`kroger-alt-${row.id}-${m.upc}`} accessibilityRole="button" accessibilityLabel={m.description} onPress={() => setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, selectedUpc: m.upc, skipped: false, picking: false } : r))}>
                            <View className="mb-1.5 flex-row items-center rounded-xl p-2" style={{ backgroundColor: on ? C.selectedCard : C.quietFill, gap: 8 }}>
                              {on ? <Check size={16} color={C.ink} /> : <View style={{ width: 16 }} />}
                              <Txt weight="semibold" className="flex-1 text-[13px]">{m.description}{m.size ? ` · ${m.size}` : ''}{formatKrogerPrice(m.price) ? ` · ${formatKrogerPrice(m.price)}` : ''}</Txt>
                            </View>
                          </PressableScale>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
            <PressableScale testID="kroger-change-store-review" accessibilityRole="button" accessibilityLabel="Choose a different store" onPress={() => void changeStore()}>
              <View className="mt-1 mb-2 flex-row items-center justify-center" style={{ gap: 6 }}>
                <RefreshCw size={14} color={C.inkSoft} />
                <Txt weight="extrabold" className="text-[13px]" style={{ color: C.inkSoft }}>Choose a different store</Txt>
              </View>
            </PressableScale>
            <PressableScale testID="kroger-unlink" accessibilityRole="button" accessibilityLabel="Unlink Kroger account" onPress={() => { void krogerUnlink(); setStep('link'); toast('Unlinked your Kroger account.'); }}>
              <Txt weight="semibold" className="text-center text-[12px]" style={{ color: C.muted }}>Unlink Kroger account</Txt>
            </PressableScale>
          </View>
        ) : null}

        {step === 'done' ? (
          <View className="items-center pt-2">
            <Txt weight="semibold" className="mb-5 text-center text-[16px]" style={{ color: C.inkSoft }}>
              Added {added} item{added === 1 ? '' : 's'} to your {chainName} cart. Open {chainName} signed in with the same account you just linked, and they'll be waiting in your cart.
            </Txt>
            <PrimaryButton testID="kroger-checkout" label={`Open my ${chainName} cart`} onPress={() => { if (checkout) void Linking.openURL(checkout).catch(() => WebBrowser.openBrowserAsync(checkout)); }} />
            <PressableScale testID="kroger-done-close" accessibilityRole="button" accessibilityLabel="Back to the list" onPress={() => goBack()}>
              <Txt weight="extrabold" className="mt-5 text-[15px]">Back to the list</Txt>
            </PressableScale>
          </View>
        ) : null}
      </ScrollView>

      {step === 'review' && !loadingList ? (
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: insets.bottom + 16 }}>
          <PrimaryButton
            testID="kroger-add"
            label={selected.length ? `Add ${selected.length} item${selected.length === 1 ? '' : 's'} to your Kroger cart` : 'Pick at least one item'}
            onPress={() => void addCart()}
            disabled={!selected.length}
            busy={adding}
          />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
