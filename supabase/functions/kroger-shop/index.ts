// kroger-shop — find nearby Kroger-family stores, match grocery items, add confirmed
// products to the shopper's Kroger cart. Checkout always happens on the Kroger site/app.
//
// POST { action: "stores", zip }
// POST { action: "search", locationId, items: [{ id, name, qty, unit }] }
// POST { action: "add", items: [{ upc, quantity }], domain }
//
// Secrets: KROGER_CLIENT_ID, KROGER_CLIENT_SECRET. Cart writes use the user token stored
// per app user id in hd_kroger_auth. We only add items the client already confirmed.

import {
  KROGER_API,
  PRODUCT_SCOPE,
  appUserIdFrom,
  checkoutUrl,
  clientCredentialsToken,
  configured,
  cors,
  json,
  userAccessToken,
} from "../_shared/kroger.ts";

const clean = (s: unknown, n = 80) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

type KrogerProduct = {
  productId?: string;
  upc?: string;
  description?: string;
  brand?: string;
  images?: { perspective?: string; sizes?: { size?: string; url?: string }[] }[];
  items?: { itemId?: string; size?: string; price?: { regular?: number; promo?: number }; fulfillment?: { curbside?: boolean; delivery?: boolean; instore?: boolean } }[];
};

function productImage(p: KrogerProduct): string | null {
  const imgs = p.images ?? [];
  const front = imgs.find((i) => i.perspective === "front") ?? imgs[0];
  const sizes = front?.sizes ?? [];
  const mid = sizes.find((s) => (s.size ?? "").toLowerCase() === "medium") ?? sizes.find((s) => (s.size ?? "").toLowerCase() === "small") ?? sizes[0];
  return mid?.url ?? null;
}

function compactProduct(p: KrogerProduct) {
  const item = p.items?.[0];
  const price = item?.price;
  return {
    upc: clean(p.upc || p.productId || item?.itemId, 32),
    description: clean(p.description, 160),
    brand: clean(p.brand, 80),
    size: clean(item?.size, 40),
    image: productImage(p),
    price: typeof price?.promo === "number" && price.promo > 0 ? price.promo : (typeof price?.regular === "number" ? price.regular : null),
    regularPrice: typeof price?.regular === "number" ? price.regular : null,
  };
}

async function krogerGet(path: string, token: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  const res = await fetch(`${KROGER_API}${path}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

type Chain = { name?: string; domain?: string };
const chainCache: { at: number; map: Record<string, string> } = { at: 0, map: {} };

async function chainDomain(token: string, chain: string): Promise<string | null> {
  if (Date.now() - chainCache.at > 6 * 60 * 60 * 1000) {
    const r = await krogerGet("/chains?filter.limit=200", token);
    const rows = (r.data as { data?: Chain[] } | null)?.data ?? [];
    const map: Record<string, string> = {};
    for (const c of rows) {
      if (c.name && c.domain) map[c.name.toUpperCase()] = c.domain;
    }
    chainCache.at = Date.now();
    chainCache.map = map;
  }
  return chainCache.map[chain.toUpperCase()] ?? null;
}

type Loc = {
  locationId?: string;
  name?: string;
  chain?: string;
  address?: { addressLine1?: string; city?: string; state?: string; zipCode?: string };
};

async function stores(zip: string): Promise<Response> {
  const token = await clientCredentialsToken() ?? await clientCredentialsToken(PRODUCT_SCOPE);
  if (!token) return json({ error: "Couldn't reach Kroger right now. Try again in a moment." }, 502);
  const qs = `filter.zipCode.near=${encodeURIComponent(zip)}&filter.radiusInMiles=15&filter.limit=20`;
  const r = await krogerGet(`/locations?${qs}`, token);
  if (!r.ok) {
    console.log("[kroger-shop] locations", r.status);
    return json({ error: "Couldn't find stores for that ZIP. Check it and try again." }, 502);
  }
  const rows = (r.data as { data?: Loc[] } | null)?.data ?? [];
  const out = [];
  for (const loc of rows) {
    const locationId = clean(loc.locationId, 16);
    if (!locationId) continue;
    const chain = clean(loc.chain, 40);
    const domain = (await chainDomain(token, chain)) ?? "kroger.com";
    const addr = [loc.address?.addressLine1, loc.address?.city, loc.address?.state].filter(Boolean).join(", ");
    out.push({
      locationId,
      name: clean(loc.name, 80) || "Kroger family store",
      address: clean(addr, 120),
      city: clean(loc.address?.city, 40),
      state: clean(loc.address?.state, 8),
      zip: clean(loc.address?.zipCode || zip, 10),
      chain,
      domain,
    });
  }
  return json({ stores: out });
}

async function searchProducts(locationId: string, items: { id?: string; name?: string; qty?: unknown; unit?: string }[]): Promise<Response> {
  const token = await clientCredentialsToken(PRODUCT_SCOPE);
  if (!token) return json({ error: "Couldn't reach Kroger right now. Try again in a moment." }, 502);
  const loc = clean(locationId, 16);
  if (!/^[A-Za-z0-9]{3,16}$/.test(loc)) return json({ error: "Pick a store first." }, 400);

  const jobs = items.slice(0, 100).map(async (it) => {
    const name = clean(it.name, 80);
    const id = clean(it.id, 64) || name;
    const qtyRaw = typeof it.qty === "number" && Number.isFinite(it.qty) && it.qty > 0 ? it.qty : null;
    const unit = clean(it.unit, 16).toLowerCase();
    const each = !unit || ["each", "ct", "count", "can", "cans", "clove", "cloves", "bunch", "bunches", "bag", "bags"].includes(unit);
    const quantity = each && qtyRaw ? Math.max(1, Math.ceil(qtyRaw)) : 1;
    if (!name) return null;
    const path = `/products?filter.term=${encodeURIComponent(name)}&filter.locationId=${encodeURIComponent(loc)}&filter.limit=5`;
    const r = await krogerGet(path, token);
    const data = (r.data as { data?: KrogerProduct[] } | null)?.data ?? [];
    const matches = data.map(compactProduct).filter((p) => p.upc && p.description);
    return { id, name, quantity, matches, selectedUpc: matches[0]?.upc ?? null };
  });

  const results = (await Promise.all(jobs)).filter(Boolean);
  return json({ items: results });
}

async function addToCart(req: Request, items: { upc?: string; quantity?: unknown }[], domain: string): Promise<Response> {
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return json({ error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
  const auth = await userAccessToken(appUserId);
  if ("reauth" in auth) return json({ error: "Please link your Kroger account again.", code: "reauth" }, 401);

  const payload = {
    items: items.slice(0, 100).map((it) => {
      const upc = clean(it.upc, 32).replace(/\s/g, "");
      const quantity = typeof it.quantity === "number" && Number.isFinite(it.quantity) && it.quantity > 0 ? Math.min(99, Math.ceil(it.quantity)) : 1;
      return upc ? { upc, quantity, modality: "PICKUP" } : null;
    }).filter(Boolean),
  };
  if (!payload.items.length) return json({ error: "Pick at least one item to add." }, 400);

  const res = await fetch(`${KROGER_API}/cart/add`, {
    method: "PUT",
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    console.log("[kroger-shop] cart add", res.status);
    if (res.status === 401) return json({ error: "Please link your Kroger account again.", code: "reauth" }, 401);
    return json({ error: "Kroger didn't accept the cart just now. Try again in a moment." }, 502);
  }
  const checkout = checkoutUrl(domain) ?? "https://www.kroger.com/checkout";
  return json({ ok: true, added: payload.items.length, checkout });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!configured()) return json({ error: "Kroger isn't set up yet.", code: "not_configured" }, 503);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = clean(body.action, 16);
  if (action === "stores") {
    const zip = clean(body.zip, 10).replace(/\s/g, "");
    if (!/^\d{5}$/.test(zip)) return json({ error: "Enter a 5-digit ZIP code." }, 400);
    return stores(zip);
  }
  if (action === "search") {
    const locationId = clean(body.locationId, 16);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return json({ error: "The list is empty." }, 400);
    return searchProducts(locationId, items as { id?: string; name?: string; qty?: unknown; unit?: string }[]);
  }
  if (action === "add") {
    const items = Array.isArray(body.items) ? body.items : [];
    return addToCart(req, items as { upc?: string; quantity?: unknown }[], clean(body.domain, 80));
  }
  return json({ error: "Unknown request." }, 400);
});
