// recipe-nutrition — honest per-serving nutrition estimate for a recipe, cached forever by content.
// App:    POST { title, servings, ingredients: [{ name, qty, unit }] }  (needs x-hd-app-user-id)
//         → { nutrition: { calories, protein, carbs, fat, fiber, sugar, sodium } }
// Server: POST { catalog: true, limit } (scheduler) → fills hd_catalog.data.nutrition in batches.
// Free users: 60 new estimates a week (cached ones are free). Cost ≈ $0.0005 each.

const cors: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type, x-hd-app-user-id",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", ...cors } });

const BASE = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };
const FREE_PER_WEEK = 60;

type Ing = { name: string; qty: number | null; unit: string };
type Nut = { calories: number; protein: number; carbs: number; fat: number; fiber: number; sugar: number; sodium: number };

function weekPeriod(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return `${d.getUTCFullYear()}-W${String(Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)).padStart(2, "0")}`;
}
async function sha(text: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
async function hasPlus(id: string) {
  const secret = Deno.env.get("REVENUECAT_SECRET_KEY")?.trim();
  if (!secret) return false;
  try {
    const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${secret}` } });
    if (!r.ok) return false;
    const ent = (await r.json())?.subscriber?.entitlements?.plus;
    return !!ent && (!ent.expires_date || Date.parse(ent.expires_date) > Date.now());
  } catch { return false; }
}
async function bump(user: string): Promise<number> {
  const r = await fetch(`${BASE}/rest/v1/rpc/hd_usage_bump`, { method: "POST", headers: H, body: JSON.stringify({ p_user: user, p_period: weekPeriod(), p_col: "nutrition", p_by: 1 }) }).catch(() => null);
  return r?.ok ? Number(await r.json().catch(() => 0)) || 0 : 0;
}

const clean = (s: unknown, n = 80) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v: unknown, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= hi ? n : 0; };

async function estimate(title: string, servings: number, ings: Ing[]): Promise<Nut | null> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return null;
  const list = ings.map((i) => `- ${i.qty ?? ""} ${i.unit ?? ""} ${i.name}`.replace(/\s+/g, " ").trim()).join("\n");
  const prompt =
    `Estimate nutrition PER SERVING for this home recipe, using standard USDA values for the listed amounts. ` +
    `The recipe makes ${servings} serving(s). If an amount is missing, assume a typical home-cook amount. ` +
    `Count cooking fat as listed. Return ONLY JSON {"calories":n,"protein":g,"carbs":g,"fat":g,"fiber":g,"sugar":g,"sodium":mg}.\n\n` +
    `Recipe: ${title}\nIngredients:\n${list}`;
  for (const model of ["gpt-4.1-mini", "gpt-4o-mini"]) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] }),
    });
    if (!r.ok) { console.log("[nutrition]", model, r.status); continue; }
    try {
      const j = JSON.parse((await r.json())?.choices?.[0]?.message?.content ?? "{}");
      const n: Nut = { calories: num(j.calories, 5000), protein: num(j.protein, 500), carbs: num(j.carbs, 800), fat: num(j.fat, 500), fiber: num(j.fiber, 200), sugar: num(j.sugar, 500), sodium: num(j.sodium, 20000) };
      if (n.calories > 0) return n;
    } catch { /* next model */ }
  }
  return null;
}

async function cached(k: string): Promise<Nut | null> {
  const r = await fetch(`${BASE}/rest/v1/hd_nutrition?select=data&key=eq.${k}&limit=1`, { headers: H }).catch(() => null);
  if (!r?.ok) return null;
  return ((await r.json()) as { data: Nut }[])[0]?.data ?? null;
}
async function store(k: string, data: Nut) {
  await fetch(`${BASE}/rest/v1/hd_nutrition?on_conflict=key`, { method: "POST", headers: { ...H, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ key: k, data }) }).catch(() => {});
}

async function forRecipe(title: string, servings: number, ings: Ing[]) {
  const k = await sha(`v1|${servings}|${ings.map((i) => `${i.qty ?? ""}${i.unit}${i.name}`.toLowerCase()).join("|")}`);
  const hit = await cached(k);
  if (hit) return { nutrition: hit, cached: true, key: k };
  return { nutrition: null, cached: false, key: k };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({})) as Record<string, any>;

    // Server batch: fill the built-in cookbook.
    if (body.catalog === true) {
      // Safe to call from the scheduler with the public key: it only fills rows that have no nutrition yet, then does nothing.
      const limit = Math.min(40, Math.max(1, Number(body.limit) || 20));
      const rows = await (await fetch(`${BASE}/rest/v1/hd_catalog?select=id,title,data&data->nutrition=is.null&limit=${limit}`, { headers: H })).json() as { id: string; title: string; data: any }[];
      let done = 0;
      await Promise.all(rows.map(async (row) => {
        const ings: Ing[] = (row.data?.ingredients ?? []).map((i: any) => ({ name: clean(i?.name), qty: typeof i?.qty === "number" ? i.qty : null, unit: clean(i?.unit, 12) })).filter((i: Ing) => i.name);
        const servings = Math.max(1, Number(row.data?.servings) || 2);
        const n = await estimate(row.title, servings, ings);
        if (!n) return;
        await fetch(`${BASE}/rest/v1/hd_catalog?id=eq.${encodeURIComponent(row.id)}`, { method: "PATCH", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify({ data: { ...row.data, nutrition: n } }) });
        done += 1;
      }));
      return json({ done, remaining: rows.length === limit ? "more" : 0 });
    }

    const user = String(req.headers.get("x-hd-app-user-id") ?? "").trim();
    if (!user || user.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(user)) return json({ error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
    const title = clean(body.title, 120);
    const servings = Math.min(20, Math.max(1, Math.round(Number(body.servings) || 2)));
    const ings: Ing[] = (Array.isArray(body.ingredients) ? body.ingredients : []).slice(0, 40)
      .map((i: any) => ({ name: clean(i?.name), qty: typeof i?.qty === "number" && Number.isFinite(i.qty) ? i.qty : null, unit: clean(i?.unit, 12) }))
      .filter((i: Ing) => i.name);
    if (!title || ings.length < 1) return json({ error: "Missing recipe" }, 400);

    const hit = await forRecipe(title, servings, ings);
    if (hit.nutrition) return json({ nutrition: hit.nutrition, cached: true });
    if (!(await hasPlus(user)) && (await bump(user)) > FREE_PER_WEEK) return json({ error: "Nutrition limit reached for this week.", code: "nutrition_limit" }, 429);
    const n = await estimate(title, servings, ings);
    if (!n) return json({ error: "Couldn't estimate nutrition" }, 502);
    await store(hit.key, n);
    return json({ nutrition: n, cached: false });
  } catch (e) {
    console.log("[nutrition] error", String(e));
    return json({ error: "Failed" }, 500);
  }
});
