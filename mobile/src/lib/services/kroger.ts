import AsyncStorage from '@react-native-async-storage/async-storage';
import { plusHeaders } from '@/lib/plus';
import type { GroceryItem } from '@/lib/types';

const STORE_KEY = 'hd.kroger.store.v1';

const base = () => process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const headers = () => {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` };
};

export type KrogerStore = {
  locationId: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  chain: string;
  domain: string;
};

export type KrogerProductMatch = {
  upc: string;
  description: string;
  brand: string;
  size: string;
  image: string | null;
  price: number | null;
  regularPrice: number | null;
};

export type KrogerSearchItem = {
  id: string;
  name: string;
  quantity: number;
  matches: KrogerProductMatch[];
  selectedUpc: string | null;
};

async function read(res: Response): Promise<Record<string, unknown> | null> {
  return (await res.json().catch(() => null)) as Record<string, unknown> | null;
}

function fail(j: Record<string, unknown> | null, fallback: string): never {
  throw new Error(typeof j?.error === 'string' && j.error ? j.error : fallback);
}

/** Is the Kroger hand-off switched on (server has KROGER_CLIENT_ID and KROGER_CLIENT_SECRET)? */
export async function krogerReady(): Promise<boolean> {
  try {
    const res = await fetch(`${base()}/functions/v1/kroger-oauth`, { method: 'POST', headers: headers(), body: JSON.stringify({ check: true }) });
    const j = await read(res);
    return !!j?.configured;
  } catch {
    return false;
  }
}

export async function krogerStatus(): Promise<{ linked: boolean }> {
  const res = await fetch(`${base()}/functions/v1/kroger-oauth`, { method: 'POST', headers: plusHeaders(headers()), body: JSON.stringify({ status: true }) });
  const j = await read(res);
  if (!res.ok) fail(j, "Couldn't check your Kroger connection.");
  return { linked: !!j?.linked };
}

export async function krogerStartLink(): Promise<string> {
  const res = await fetch(`${base()}/functions/v1/kroger-oauth`, { method: 'POST', headers: plusHeaders(headers()), body: JSON.stringify({ start: true }) });
  const j = await read(res);
  if (!res.ok || typeof j?.url !== 'string') fail(j, "Couldn't start Kroger sign-in. Try again.");
  return j.url;
}

export async function krogerUnlink(): Promise<void> {
  const res = await fetch(`${base()}/functions/v1/kroger-oauth`, { method: 'POST', headers: plusHeaders(headers()), body: JSON.stringify({ unlink: true }) });
  if (!res.ok) fail(await read(res), "Couldn't unlink your Kroger account.");
}

export async function krogerStores(zip: string): Promise<KrogerStore[]> {
  const res = await fetch(`${base()}/functions/v1/kroger-shop`, { method: 'POST', headers: plusHeaders(headers()), body: JSON.stringify({ action: 'stores', zip }) });
  const j = await read(res);
  if (!res.ok) fail(j, "Couldn't find stores for that ZIP.");
  return Array.isArray(j?.stores) ? (j.stores as KrogerStore[]) : [];
}

export async function krogerSearch(locationId: string, items: GroceryItem[]): Promise<KrogerSearchItem[]> {
  const res = await fetch(`${base()}/functions/v1/kroger-shop`, {
    method: 'POST',
    headers: plusHeaders(headers()),
    body: JSON.stringify({
      action: 'search',
      locationId,
      items: items.map((g) => ({ id: g.id, name: g.name, qty: g.qty, unit: g.unit })),
    }),
  });
  const j = await read(res);
  if (!res.ok) fail(j, "Couldn't match your list at this store.");
  return Array.isArray(j?.items) ? (j.items as KrogerSearchItem[]) : [];
}

export async function krogerAdd(items: { upc: string; quantity: number }[], domain: string): Promise<{ checkout: string; added: number }> {
  const res = await fetch(`${base()}/functions/v1/kroger-shop`, {
    method: 'POST',
    headers: plusHeaders(headers()),
    body: JSON.stringify({ action: 'add', items, domain }),
  });
  const j = await read(res);
  if (!res.ok) {
    const err = new Error(typeof j?.error === 'string' && j.error ? j.error : "Kroger didn't accept the cart just now.") as Error & { code?: string };
    if (typeof j?.code === 'string') err.code = j.code;
    throw err;
  }
  return { checkout: typeof j?.checkout === 'string' ? j.checkout : 'https://www.kroger.com/checkout', added: Number(j?.added) || items.length };
}

export async function loadSavedStore(): Promise<KrogerStore | null> {
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as KrogerStore;
    if (!j?.locationId || !j?.name) return null;
    return j;
  } catch {
    return null;
  }
}

export async function saveStore(store: KrogerStore): Promise<void> {
  await AsyncStorage.setItem(STORE_KEY, JSON.stringify(store));
}

export async function clearSavedStore(): Promise<void> {
  await AsyncStorage.removeItem(STORE_KEY);
}

export function isValidZip(zip: string): boolean {
  return /^\d{5}$/.test(zip.trim());
}

export function formatKrogerPrice(n: number | null): string | null {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return `$${n.toFixed(2)}`;
}
