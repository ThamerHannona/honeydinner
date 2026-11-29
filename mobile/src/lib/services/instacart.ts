import { plusHeaders } from '@/lib/plus';
import type { GroceryItem } from '@/lib/types';

const base = () => process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const headers = () => {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` };
};

/** Is the Instacart hand-off switched on (server has an Instacart Developer Platform key)? */
export async function instacartReady(): Promise<boolean> {
  try {
    const res = await fetch(`${base()}/functions/v1/instacart-list`, { method: 'POST', headers: headers(), body: JSON.stringify({ check: true }) });
    const j = (await res.json().catch(() => null)) as { configured?: boolean } | null;
    return !!j?.configured;
  } catch {
    return false;
  }
}

/** Build an Instacart shopping-list page from the unchecked items; returns its link. */
export async function instacartLink(items: GroceryItem[], title: string): Promise<string> {
  const res = await fetch(`${base()}/functions/v1/instacart-list`, {
    method: 'POST',
    headers: plusHeaders(headers()),
    body: JSON.stringify({ title, items: items.map((g) => ({ name: g.name, qty: g.qty, unit: g.unit })) }),
  });
  const j = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !j?.url) throw new Error(j?.error ?? 'Instacart didn’t answer. Try again.');
  return j.url;
}
