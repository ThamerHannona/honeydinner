/**
 * ChatGPT / Claude link. The app keeps a read-only copy of the kitchen (saved recipes, plan,
 * groceries, pantry, eating style) on a private link the AI connects to. Anything the AI asks
 * for (plan a dinner, add groceries) waits on the server and is applied here on the next sync.
 * Nothing is shared until the person creates a link, and "Disconnect" deletes it.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { toast, useApp } from '@/lib/store';
import { findRecipe } from '@/lib/catalog';
import { planRecipe } from '@/lib/plan';
import { autoPlanLabel } from '@/lib/auto-plan';
import type { MealSlot } from '@/lib/types';

const endpoint = () => `${process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? ''}/functions/v1/ai-link`;

async function post<T>(body: Record<string, unknown>): Promise<T> {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const res = await fetch(endpoint(), { method: 'POST', headers: { 'content-type': 'application/json', apikey: anon }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!res.ok || !json) {
    const e = new Error(json?.error ?? "Couldn't reach Honey, Dinner?. Try again.") as Error & { code?: string };
    e.code = json?.code;
    throw e;
  }
  return json;
}

function snapshot() {
  const st = useApp.getState();
  const qty = (q: number | null, unit: string) => (q === null ? '' : `${q}${unit ? ` ${unit}` : ''}`);
  return {
    updatedAt: new Date().toISOString(),
    recipes: st.recipes.slice(-300).map((r) => ({
      id: r.id, title: r.title, minutes: r.cookTime || null, servings: r.servings || null,
      source: r.source?.platform ?? null, link: r.source?.url ?? null, meal: r.meal ?? null,
      ingredients: r.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit })), steps: r.steps,
      rating: st.ratings?.[r.id] ?? null,
    })),
    plan: st.plan.map((e) => ({ date: e.date, slot: e.slot, recipeId: e.recipeId, title: e.title })),
    groceries: st.groceries.map((g) => ({ name: g.name, qty: qty(g.qty, g.unit), checked: g.checked, aisle: g.aisle })),
    pantry: st.pantry.map((p) => ({ name: p.name, location: p.location, quantity: p.quantity, expiresAt: p.expiresAt })),
    diets: st.diets,
    allergies: st.planPrefs?.allergies ?? [],
    macros: st.macroGoals ?? {},
    autoPlan: st.autoPlan?.on ? autoPlanLabel(st.autoPlan) : null,
  };
}

type InboxOp = { op: 'plan'; date: string; slot: MealSlot; recipeId: string; title: string } | { op: 'grocery'; items: string[] };

function apply(ops: InboxOp[]) {
  let planned = 0;
  let added = 0;
  for (const o of ops) {
    if (o.op === 'grocery') {
      for (const name of o.items) { useApp.getState().addGrocery(name); added += 1; }
    } else if (o.op === 'plan') {
      const st = useApp.getState();
      const r = st.recipes.find((x) => x.id === o.recipeId) ?? findRecipe(o.recipeId);
      if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) continue;
      const slot: MealSlot = (['breakfast', 'lunch', 'dinner'] as const).includes(o.slot as 'dinner') ? o.slot : 'dinner';
      if (!st.plan.some((e) => e.date === o.date && e.slot === slot && e.recipeId === r.id)) { planRecipe(r, o.date, slot); planned += 1; }
    }
  }
  if (planned || added) {
    const parts = [planned ? `planned ${planned} meal${planned === 1 ? '' : 's'}` : '', added ? `added ${added} to your list` : ''].filter(Boolean);
    toast(`Your AI ${parts.join(' and ')}. ✨`);
  }
}

let busy = false;
export async function syncAiLink(): Promise<void> {
  const link = useApp.getState().aiLink;
  if (!link || busy) return;
  busy = true;
  try {
    const { inbox } = await post<{ inbox: InboxOp[] }>({ action: 'push', token: link.token, snapshot: snapshot() });
    if (inbox?.length) {
      apply(inbox);
      // Push again so the AI sees what it just added.
      await post({ action: 'push', token: link.token, snapshot: snapshot() }).catch(() => {});
    }
  } catch (e) {
    if ((e as { code?: string }).code === 'revoked') useApp.getState().setAiLink(null);
  } finally {
    busy = false;
  }
}

export async function createAiLink(): Promise<string> {
  const { token, url } = await post<{ token: string; url: string }>({ action: 'create' });
  useApp.getState().setAiLink({ token, url, createdAt: new Date().toISOString() });
  await syncAiLink();
  return url;
}

export async function revokeAiLink(): Promise<void> {
  const link = useApp.getState().aiLink;
  useApp.getState().setAiLink(null);
  if (link) await post({ action: 'revoke', token: link.token }).catch(() => {});
}

/** Mounted once in the root layout: sync on open, when the app comes back, and shortly after changes. */
export function useAiLinkSync() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const soon = (ms = 5000) => { if (t) clearTimeout(t); t = setTimeout(() => { void syncAiLink(); }, ms); };
    soon(3000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') soon(800); });
    const unsub = useApp.subscribe((c, p) => {
      if (!c.aiLink) return;
      if (c.aiLink !== p.aiLink || c.recipes !== p.recipes || c.plan !== p.plan || c.groceries !== p.groceries || c.pantry !== p.pantry || c.diets !== p.diets || c.ratings !== p.ratings || c.macroGoals !== p.macroGoals) soon();
    });
    // While open, pick up AI requests every couple of minutes.
    const poll = setInterval(() => { if (AppState.currentState === 'active') void syncAiLink(); }, 120000);
    return () => { sub.remove(); unsub(); clearInterval(poll); if (t) clearTimeout(t); };
  }, []);
}
