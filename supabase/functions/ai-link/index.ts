// ai-link — connects ChatGPT / Claude to a Honey, Dinner? kitchen.
//
// Two doors on one function:
//  1. The app (POST /ai-link, JSON {action}):
//       create            → { token, url }            new secret link
//       push {token, snapshot} → { inbox }           upload what the AI may see; get its queued requests
//       revoke {token}     → { ok }
//  2. The AI (POST /ai-link/mcp/<token>): a Model Context Protocol server (streamable HTTP, JSON replies).
//     Reads come from the last snapshot the app pushed. Writes (plan a dinner, add groceries) are queued
//     in `inbox` and the app applies them the next time it syncs — the phone stays the source of truth.
//
// The token in the URL is the only key, so it's long and random, and revoking deletes the row.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-hd-app-user-id, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};
const json = (d: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", ...cors, ...extra } });

const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const PUBLIC_BASE = "https://rzacuyrcbujcnkpoktyg.supabase.co/functions/v1/ai-link/mcp/";

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const validToken = (t: unknown) => typeof t === "string" && /^[a-f0-9]{48}$/.test(t);
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");

type Ing = { name: string; qty?: number | null; unit?: string };
type Recipe = { id: string; title: string; minutes?: number | null; servings?: number | null; tags?: string[]; source?: string | null; ingredients: Ing[]; steps: string[]; rating?: 1 | -1 | null };
type Snapshot = {
  name?: string;
  updatedAt?: string;
  recipes?: Recipe[];
  plan?: { date: string; slot: string; recipeId: string; title: string }[];
  groceries?: { name: string; qty?: string; checked?: boolean; aisle?: string }[];
  pantry?: { name: string; location: string; quantity?: string; expiresAt?: string | null }[];
  diets?: string[];
  allergies?: string[];
  macros?: Record<string, number>;
  autoPlan?: string | null;
};

async function loadLink(token: string): Promise<{ snapshot: Snapshot; inbox: unknown[] } | null> {
  const rows = await rest(`hd_ai_links?select=snapshot,inbox&token=eq.${token}&limit=1`);
  return (rows as { snapshot: Snapshot; inbox: unknown[] }[])[0] ?? null;
}

// ---------- app door ----------
async function appAction(body: Record<string, unknown>) {
  const action = String(body.action ?? "");
  if (action === "create") {
    const token = newToken();
    await rest("hd_ai_links", { method: "POST", body: JSON.stringify({ token }) });
    return json({ token, url: PUBLIC_BASE + token });
  }
  const token = body.token;
  if (!validToken(token)) return json({ error: "Unknown link" }, 400);
  if (action === "revoke") {
    await rest(`hd_ai_links?token=eq.${token}`, { method: "DELETE" });
    return json({ ok: true });
  }
  if (action === "push") {
    const snap = body.snapshot;
    const size = JSON.stringify(snap ?? {}).length;
    if (!snap || typeof snap !== "object" || size > 900_000) return json({ error: "Snapshot too large" }, 413);
    const link = await loadLink(token as string);
    if (!link) return json({ error: "This link was turned off", code: "revoked" }, 404);
    await rest(`hd_ai_links?token=eq.${token}`, {
      method: "PATCH",
      body: JSON.stringify({ snapshot: snap, inbox: [], updated_at: new Date().toISOString() }),
    });
    return json({ inbox: link.inbox ?? [] });
  }
  return json({ error: "Unknown action" }, 400);
}

// ---------- MCP door ----------
const TOOLS = [
  {
    name: "search_recipes",
    description: "Search the recipes this person saved in Honey, Dinner? (from Instagram, TikTok, websites or FridgeGenie) by dish, ingredient or tag, e.g. 'salmon', 'tacos', 'keto'. Leave query empty to list recent saves. Also searches the Honey, Dinner? cookbook when include_cookbook is true.",
    inputSchema: { type: "object", properties: { query: { type: "string" }, include_cookbook: { type: "boolean" }, limit: { type: "number" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_recipe",
    description: "Full recipe (ingredients with amounts and steps) by id from search_recipes, get_meal_plan or find_dinners_i_can_make.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_meal_plan",
    description: "The planned meals for the coming days (date, slot, recipe).",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_grocery_list",
    description: "The current grocery list, with what's already checked off.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_kitchen",
    description: "What's in the fridge, freezer and pantry, with expiry dates. Use it to suggest dinners that use food before it goes off.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_preferences",
    description: "Eating style (diets), allergies, macro targets, and the dishes this household loved or didn't like. Respect these in every suggestion.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "find_dinners_i_can_make",
    description: "Saved recipes ranked by how much of each is already in the kitchen right now.",
    inputSchema: { type: "object", properties: { limit: { type: "number" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "plan_dinner",
    description: "Put a recipe on the Honey, Dinner? meal plan for a date (YYYY-MM-DD). Use a recipe id from search_recipes or the cookbook. The app adds it the next time it opens.",
    inputSchema: { type: "object", properties: { date: { type: "string" }, recipe_id: { type: "string" }, slot: { type: "string", enum: ["breakfast", "lunch", "dinner"] } }, required: ["date", "recipe_id"] },
  },
  {
    name: "add_to_grocery_list",
    description: "Add items to the Honey, Dinner? grocery list, e.g. ['2 lb chicken thighs', 'limes']. The app adds them the next time it opens.",
    inputSchema: { type: "object", properties: { items: { type: "array", items: { type: "string" } } }, required: ["items"] },
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(es|s)$/, "");
const words = (s: string) => norm(s).split(" ").filter((w) => w.length > 2).map(stem);
const brief = (r: Recipe) => ({ id: r.id, title: r.title, minutes: r.minutes ?? null, tags: (r.tags ?? []).slice(0, 4), source: r.source ?? null, loved: r.rating === 1 ? true : undefined });

async function catalogSearch(q: string, limit: number) {
  const pat = encodeURIComponent(`*${q.replace(/[*,()]/g, " ").trim()}*`);
  const rows = await rest(`hd_catalog?select=id,title,data&title=ilike.${pat}&limit=${limit}`).catch(() => []);
  return (rows as { id: string; title: string; data: any }[]).map((r) => ({ id: r.id, title: r.title, minutes: r.data?.cookTime ?? null, meal: r.data?.meal ?? null, source: "Honey, Dinner? cookbook" }));
}

async function catalogRecipe(id: string) {
  const rows = await rest(`hd_catalog?select=id,title,image,data&id=eq.${encodeURIComponent(id)}&limit=1`).catch(() => []);
  const r = (rows as { id: string; title: string; image: string; data: any }[])[0];
  if (!r) return null;
  return { id: r.id, title: r.title, minutes: r.data?.cookTime ?? null, servings: r.data?.servings ?? null, photo: r.image || null, ingredients: r.data?.ingredients ?? [], steps: r.data?.steps ?? [], source: "Honey, Dinner? cookbook" };
}

async function callTool(token: string, name: string, args: Record<string, any>) {
  const link = await loadLink(token);
  if (!link) throw new Error("This Honey, Dinner? link was turned off in the app.");
  const s = link.snapshot ?? {};
  const recipes = s.recipes ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const stale = s.updatedAt ? `Kitchen last synced ${s.updatedAt}.` : "The app hasn't synced yet — open Honey, Dinner? once.";

  switch (name) {
    case "search_recipes": {
      const q = String(args.query ?? "").trim();
      const limit = Math.min(25, Math.max(1, Number(args.limit) || 10));
      const qw = words(q);
      const hits = (qw.length
        ? recipes.map((r) => {
            const hay = new Set(words(`${r.title} ${(r.tags ?? []).join(" ")} ${r.ingredients.map((i) => i.name).join(" ")}`));
            const t = new Set(words(r.title));
            const score = qw.reduce((n, w) => n + (t.has(w) ? 3 : hay.has(w) ? 1 : 0), 0);
            return { r, score };
          }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.r)
        : recipes.slice(-limit).reverse()).slice(0, limit).map(brief);
      const cookbook = q && (args.include_cookbook || hits.length < 3) ? await catalogSearch(q, Math.max(3, limit - hits.length)) : [];
      return { saved: hits, cookbook, note: hits.length ? undefined : `No saved recipe matches "${q}".` };
    }
    case "get_recipe": {
      const id = String(args.id ?? "");
      const r = recipes.find((x) => x.id === id) ?? recipes.find((x) => norm(x.title) === norm(id));
      if (r) return r;
      const c = await catalogRecipe(id);
      if (c) return c;
      throw new Error(`No recipe with id "${id}". Use search_recipes first.`);
    }
    case "get_meal_plan":
      return { today, plan: (s.plan ?? []).filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), autoPlan: s.autoPlan ?? "off", note: stale };
    case "get_grocery_list":
      return { toBuy: (s.groceries ?? []).filter((g) => !g.checked), checkedOff: (s.groceries ?? []).filter((g) => g.checked).map((g) => g.name), note: stale };
    case "get_kitchen":
      return { today, items: s.pantry ?? [], note: stale };
    case "get_preferences": {
      const loved = recipes.filter((r) => r.rating === 1).map((r) => r.title);
      const disliked = recipes.filter((r) => r.rating === -1).map((r) => r.title);
      return { diets: s.diets ?? [], allergies: s.allergies ?? [], macroTargetsPerServing: s.macros ?? {}, loved, didNotLike: disliked };
    }
    case "find_dinners_i_can_make": {
      const have = (s.pantry ?? []).map((p) => new Set(words(p.name)));
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 8));
      const ranked = recipes.filter((r) => r.rating !== -1 && r.ingredients.length >= 3).map((r) => {
        const matched = r.ingredients.filter((i) => { const w = words(i.name); return have.some((h) => w.some((x) => h.has(x))); });
        return { ...brief(r), have: matched.length, total: r.ingredients.length, missing: r.ingredients.filter((i) => !matched.includes(i)).map((i) => i.name).slice(0, 6) };
      }).sort((a, b) => b.have / b.total - a.have / a.total).slice(0, limit);
      return { dinners: ranked, note: stale };
    }
    case "plan_dinner": {
      const date = String(args.date ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD");
      const id = String(args.recipe_id ?? "");
      const r = recipes.find((x) => x.id === id) ?? (await catalogRecipe(id));
      if (!r) throw new Error(`No recipe with id "${id}". Use search_recipes first.`);
      const slot = ["breakfast", "lunch", "dinner"].includes(args.slot) ? args.slot : "dinner";
      await queue(token, link.inbox, { op: "plan", date, slot, recipeId: r.id, title: r.title, at: new Date().toISOString() });
      return { ok: true, message: `"${r.title}" will be on the plan for ${date} (${slot}) next time Honey, Dinner? opens.` };
    }
    case "add_to_grocery_list": {
      const items = (Array.isArray(args.items) ? args.items : []).map((x: unknown) => String(x ?? "").trim().slice(0, 80)).filter(Boolean).slice(0, 40);
      if (!items.length) throw new Error("items is empty");
      await queue(token, link.inbox, { op: "grocery", items, at: new Date().toISOString() });
      return { ok: true, message: `Added ${items.length} item${items.length === 1 ? "" : "s"}. They'll show in the grocery list next time Honey, Dinner? opens.` };
    }
  }
  throw new Error(`Unknown tool ${name}`);
}

async function queue(token: string, inbox: unknown[], op: unknown) {
  const next = [...(Array.isArray(inbox) ? inbox : []), op].slice(-100);
  await rest(`hd_ai_links?token=eq.${token}`, { method: "PATCH", body: JSON.stringify({ inbox: next, last_used_at: new Date().toISOString() }) });
}

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

async function rpc(token: string, msg: any): Promise<any | null> {
  const id = msg?.id;
  const isNote = id === undefined || id === null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
  try {
    switch (msg?.method) {
      case "initialize": {
        const want = String(msg.params?.protocolVersion ?? "");
        return ok({
          protocolVersion: VERSIONS.includes(want) ? want : VERSIONS[1],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "honey-dinner", title: "Honey, Dinner?", version: "1.0.0" },
          instructions: "Honey, Dinner? is this household's dinner app. Use it to find recipes they saved, see what's in their kitchen, check the meal plan and grocery list, and plan dinners. Always respect get_preferences (diets, allergies).",
        });
      }
      case "ping": return ok({});
      case "tools/list": return ok({ tools: TOOLS });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        try {
          const out = await callTool(token, name, msg.params?.arguments ?? {});
          return ok({ content: [{ type: "text", text: JSON.stringify(out, null, 1) }], structuredContent: out, isError: false });
        } catch (e) {
          return ok({ content: [{ type: "text", text: String((e as Error).message ?? e) }], isError: true });
        }
      }
      case "resources/list": return ok({ resources: [] });
      case "prompts/list": return ok({ prompts: [] });
      default:
        if (isNote) return null; // notifications/initialized etc.
        return err(-32601, `Method not found: ${msg?.method}`);
    }
  } catch (e) {
    return isNote ? null : err(-32603, String((e as Error).message ?? e));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const m = url.pathname.match(/\/mcp\/([a-f0-9]{48})\/?$/);
  try {
    if (m) {
      const token = m[1];
      if (req.method === "GET") return new Response("Honey, Dinner? MCP server. Use POST.", { status: 405, headers: { ...cors, Allow: "POST" } });
      if (req.method === "DELETE") return new Response(null, { status: 204, headers: cors });
      if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!(await loadLink(token))) return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "This Honey, Dinner? link was turned off. Make a new one in the app." } }, 404);
      const body = await req.json().catch(() => null);
      if (body === null) return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
      const batch = Array.isArray(body);
      const outs = (await Promise.all((batch ? body : [body]).map((b) => rpc(token, b)))).filter(Boolean);
      if (!outs.length) return new Response(null, { status: 202, headers: cors });
      return json(batch ? outs : outs[0]);
    }
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    return await appAction((await req.json().catch(() => ({}))) as Record<string, unknown>);
  } catch (e) {
    console.error("[ai-link]", e);
    return json({ error: "Something went wrong" }, 500);
  }
});
