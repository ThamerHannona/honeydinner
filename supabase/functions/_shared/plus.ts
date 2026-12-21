// Shared Plus entitlement + usage gates for Honey, Dinner? edge functions.
//
// Spending guardrails (free users):
// - Every AI request must carry the app's x-hd-app-user-id; requests without it are refused
//   (no more "legacy unlimited" — the anon key is public, so that was an open door).
// - Weekly limits per user (imports / scans / FridgeGenie rounds), one free cook, and a cap on
//   FridgeGenie dish photos.
// - A daily ceiling across ALL free users (HD_DAILY_FREE_CAP, default 500 AI actions/day). If a
//   flood of users or an abuser hits it, free AI pauses until tomorrow; Plus keeps working.
// - No RevenueCat secret set: cannot verify Plus, so enforce free limits.
// - Entitlement id is "plus".
//
// Table: public.hd_usage (service role only).

const RC_ENTITLEMENT = "plus";
export const APP_USER_HEADER = "x-hd-app-user-id";

export type Feature = "import" | "scan" | "cook" | "genie";

const LIMITS = { import: 3, scan: 2, genie: 3 } as const;
const COVERS_PER_WEEK = 10;
const GLOBAL = "__all_free__";
const dailyCap = () => Math.max(100, Number(Deno.env.get("HD_DAILY_FREE_CAP") ?? 500) || 500);
const today = () => new Date().toISOString().slice(0, 10);
const COL = { import: "imports", scan: "scans", genie: "genies" } as const;

export function weekPeriod(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function serviceHeaders(): Record<string, string> | null {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  if (!key || !url) return null;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" };
}

export function plusCorsHeaders(base: Record<string, string>): Record<string, string> {
  const cur = base["access-control-allow-headers"] ?? "authorization, x-client-info, apikey, content-type";
  if (/\bx-hd-app-user-id\b/i.test(cur)) return base;
  return { ...base, "access-control-allow-headers": `${cur}, x-hd-app-user-id` };
}

export function appUserIdFrom(req: Request): string | null {
  const raw = req.headers.get(APP_USER_HEADER)?.trim() ?? "";
  if (!raw || raw.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(raw)) return null;
  return raw;
}

// Honey, Dinner? moved to its own RevenueCat project (Dec 2026). New builds buy through it
// (REVENUECAT_SECRET_KEY_HD); people still on the older App Store build buy through the old shared
// project (REVENUECAT_SECRET_KEY). Plus in either one counts.
const rcSecrets = () => [Deno.env.get("REVENUECAT_SECRET_KEY_HD"), Deno.env.get("REVENUECAT_SECRET_KEY")]
  .map((s) => s?.trim() ?? "").filter(Boolean);

async function plusIn(secret: string, appUserId: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`, {
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    });
    if (!res.ok) return false;
    const body = await res.json() as {
      subscriber?: { entitlements?: Record<string, { expires_date?: string | null; unsubscribe_detected_at?: string | null }> };
    };
    const ent = body.subscriber?.entitlements?.[RC_ENTITLEMENT];
    if (!ent) return false;
    if (!ent.expires_date) return true; // lifetime / non-expiring
    return Date.parse(ent.expires_date) > Date.now();
  } catch {
    return false;
  }
}

async function hasPlus(appUserId: string): Promise<boolean> {
  const secrets = rcSecrets();
  if (!secrets.length) return false;
  const results = await Promise.all(secrets.map((s) => plusIn(s, appUserId)));
  return results.some(Boolean);
}

type Row = { imports: number; scans: number; genies: number; free_cook_recipe_id: string | null };
const EMPTY: Row = { imports: 0, scans: 0, genies: 0, free_cook_recipe_id: null };

async function loadRow(appUserId: string, period: string): Promise<Row | null> {
  const h = serviceHeaders();
  const base = Deno.env.get("SUPABASE_URL");
  if (!h || !base) return null;
  const url = `${base}/rest/v1/hd_usage?select=imports,scans,genies,free_cook_recipe_id&app_user_id=eq.${encodeURIComponent(appUserId)}&period=eq.${encodeURIComponent(period)}&limit=1`;
  const res = await fetch(url, { headers: h });
  if (!res.ok) return null;
  const rows = await res.json() as { imports?: number; scans?: number; genies?: number; free_cook_recipe_id?: string | null }[];
  const row = rows[0];
  if (!row) return { ...EMPTY };
  return {
    imports: Number(row.imports) || 0,
    scans: Number(row.scans) || 0,
    genies: Number(row.genies) || 0,
    free_cook_recipe_id: row.free_cook_recipe_id ?? null,
  };
}

async function upsert(appUserId: string, period: string, patch: Record<string, unknown>) {
  const h = serviceHeaders();
  const base = Deno.env.get("SUPABASE_URL");
  if (!h || !base) return;
  await fetch(`${base}/rest/v1/hd_usage?on_conflict=app_user_id,period`, {
    method: "POST",
    headers: { ...h, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ app_user_id: appUserId, period, ...patch, updated_at: new Date().toISOString() }),
  });
}

async function bump(appUserId: string, period: string, col: "imports" | "scans" | "genies" | "covers" | "total", by = 1): Promise<number> {
  const h = serviceHeaders();
  const base = Deno.env.get("SUPABASE_URL");
  if (!h || !base) return 0;
  const res = await fetch(`${base}/rest/v1/rpc/hd_usage_bump`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ p_user: appUserId, p_period: period, p_col: col, p_by: by }),
  }).catch(() => null);
  if (!res?.ok) return 0;
  return Number(await res.json().catch(() => 0)) || 0;
}

async function globalUsedToday(): Promise<number> {
  const h = serviceHeaders();
  const base = Deno.env.get("SUPABASE_URL");
  if (!h || !base) return 0;
  const res = await fetch(`${base}/rest/v1/hd_usage?select=total&app_user_id=eq.${GLOBAL}&period=eq.${today()}&limit=1`, { headers: h }).catch(() => null);
  if (!res?.ok) return 0;
  const rows = await res.json().catch(() => []) as { total?: number }[];
  return Number(rows[0]?.total) || 0;
}

function json402(cors: Record<string, string>, body: unknown, status = 402): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...cors } });
}

/**
 * FridgeGenie dish photos (recipe covers) are free, but capped per user per week and counted toward
 * the daily ceiling. Returns a Response to send when blocked, or null.
 */
export async function gateCover(req: Request, cors: Record<string, string> = {}): Promise<Response | null> {
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return null;
  if (await hasPlus(appUserId)) return null;
  if ((await globalUsedToday()) >= dailyCap()) return json402(cors, { error: "Photos are taking a break, back soon.", code: "busy" }, 429);
  const used = await bump(appUserId, weekPeriod(), "covers");
  if (used > COVERS_PER_WEEK) return json402(cors, { error: "Photo limit reached for this week.", code: "cover_limit" }, 429);
  await bump(GLOBAL, today(), "total");
  return null;
}

/** Undo gateCover's count when the photo couldn't be made. */
export async function refundCover(req: Request): Promise<void> {
  const appUserId = appUserIdFrom(req);
  if (!appUserId || await hasPlus(appUserId)) return;
  await bump(appUserId, weekPeriod(), "covers", -1);
  await bump(GLOBAL, today(), "total", -1);
}

/** The onboarding FridgeGenie demo is free once per user; after that it counts like any other round. */
export async function claimOnboardingDemo(req: Request): Promise<boolean> {
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return false;
  return (await bump(appUserId, "lifetime", "genies")) <= 1;
}

export function plusRequiredPayload(feature: Feature, used?: number, limit?: number) {
  return {
    error: feature === "cook"
      ? "Voice and step pictures are part of Honey, Dinner? Plus."
      : feature === "scan"
        ? "You've used this week's free fridge and receipt scans."
        : feature === "genie"
        ? "You've used this week's free FridgeGenie ideas."
        : "You've used this week's free imports.",
    code: "plus_required",
    feature,
    used: used ?? null,
    limit: limit ?? null,
  };
}

function blocked(cors: Record<string, string>, feature: Feature, used?: number, limit?: number): Response {
  return new Response(JSON.stringify(plusRequiredPayload(feature, used, limit)), {
    status: 402,
    headers: { "content-type": "application/json; charset=utf-8", ...cors },
  });
}

/**
 * Returns a Response to send immediately when the request should be blocked,
 * or null when the call may proceed. Requests without the app user id are refused.
 */
export async function gateUsage(req: Request, feature: Feature, opts?: { recipeId?: string | null; cors?: Record<string, string> }): Promise<Response | null> {
  const cors = opts?.cors ?? {};
  const recipeId = opts?.recipeId;
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return json402(cors, { error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
  if (await hasPlus(appUserId)) return null;
  if ((await globalUsedToday()) >= dailyCap()) {
    return json402(cors, { error: "FridgeGenie is extra busy today. Try again tomorrow, or go Plus for no limits.", code: "plus_required", feature }, 402);
  }

  if (feature === "cook") {
    const period = "lifetime";
    const row = await loadRow(appUserId, period) ?? { ...EMPTY };
    const id = (recipeId ?? "").trim();
    if (row.free_cook_recipe_id && id && row.free_cook_recipe_id === id) return null;
    if (!row.free_cook_recipe_id) return null; // first full cook is free; consume after success
    return blocked(cors, "cook");
  }

  const period = weekPeriod();
  const row = await loadRow(appUserId, period) ?? { ...EMPTY };
  const used = row[COL[feature]];
  const limit = LIMITS[feature];
  if (used >= limit) return blocked(cors, feature, used, limit);
  return null;
}

/** Record a successful use. No-op for Plus subscribers. */
export async function consumeUsage(req: Request, feature: Feature, opts?: { recipeId?: string | null }): Promise<void> {
  const recipeId = opts?.recipeId;
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return;
  if (await hasPlus(appUserId)) return;
  if (feature === "cook") {
    const id = (recipeId ?? "").trim();
    if (!id) return;
    const period = "lifetime";
    const row = await loadRow(appUserId, period) ?? { ...EMPTY };
    if (row.free_cook_recipe_id) return;
    await upsert(appUserId, period, { free_cook_recipe_id: id, imports: row.imports, scans: row.scans });
    await bump(GLOBAL, today(), "total", 10); // a full cook ≈ 10 AI actions (voice + step pictures)
    return;
  }
  await bump(GLOBAL, today(), "total");
  const period = weekPeriod();
  const row = await loadRow(appUserId, period) ?? { ...EMPTY };
  const used = row[COL[feature]];
  const limit = LIMITS[feature];
  if (used >= limit) return;
  await upsert(appUserId, period, { [COL[feature]]: used + 1 });
}

