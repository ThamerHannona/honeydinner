// Shared Kroger API helpers for Honey, Dinner? edge functions.
// Tokens are stored per app user id (never a Kroger profile id). Refresh tokens are single-use.

export const APP_USER_HEADER = "x-hd-app-user-id";
export const KROGER_API = "https://api.kroger.com/v1";
export const TOKEN_URL = `${KROGER_API}/connect/oauth2/token`;
export const AUTHORIZE_URL = `${KROGER_API}/connect/oauth2/authorize`;
export const APP_DEEP_LINK = "honeydinner://kroger";
export const USER_SCOPES = "cart.basic:write";
export const PRODUCT_SCOPE = "product.compact";

export const cors: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type, x-hd-app-user-id",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

export const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", ...cors } });

export function configured(): boolean {
  return !!(Deno.env.get("KROGER_CLIENT_ID")?.trim() && Deno.env.get("KROGER_CLIENT_SECRET")?.trim());
}

export function redirectUri(): string {
  const base = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
  return `${base}/functions/v1/kroger-oauth`;
}

export function appUserIdFrom(req: Request): string | null {
  const raw = req.headers.get(APP_USER_HEADER)?.trim() ?? "";
  if (!raw || raw.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(raw)) return null;
  return raw;
}

export function clientId(): string {
  return Deno.env.get("KROGER_CLIENT_ID")?.trim() ?? "";
}

export function basicAuth(): string {
  const id = Deno.env.get("KROGER_CLIENT_ID")?.trim() ?? "";
  const secret = Deno.env.get("KROGER_CLIENT_SECRET")?.trim() ?? "";
  return `Basic ${btoa(`${id}:${secret}`)}`;
}

function serviceHeaders(): Record<string, string> | null {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  if (!key || !url) return null;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" };
}

function restBase(): string | null {
  const url = Deno.env.get("SUPABASE_URL");
  return url ? url.replace(/\/+$/, "") : null;
}

export type AuthRow = {
  app_user_id: string;
  refresh_token: string;
  access_token: string | null;
  access_expires_at: string | null;
};

export async function loadAuth(appUserId: string): Promise<AuthRow | null> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return null;
  const res = await fetch(
    `${base}/rest/v1/hd_kroger_auth?select=app_user_id,refresh_token,access_token,access_expires_at&app_user_id=eq.${encodeURIComponent(appUserId)}&limit=1`,
    { headers: h },
  );
  if (!res.ok) return null;
  const rows = await res.json() as AuthRow[];
  return rows[0] ?? null;
}

export async function saveAuth(row: AuthRow): Promise<boolean> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return false;
  const res = await fetch(`${base}/rest/v1/hd_kroger_auth?on_conflict=app_user_id`, {
    method: "POST",
    headers: { ...h, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  });
  return res.ok;
}

export async function deleteAuth(appUserId: string): Promise<void> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return;
  await fetch(`${base}/rest/v1/hd_kroger_auth?app_user_id=eq.${encodeURIComponent(appUserId)}`, {
    method: "DELETE",
    headers: { ...h, Prefer: "return=minimal" },
  });
}

export async function savePending(state: string, appUserId: string, codeVerifier: string): Promise<boolean> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return false;
  const res = await fetch(`${base}/rest/v1/hd_kroger_oauth_pending`, {
    method: "POST",
    headers: { ...h, Prefer: "return=minimal" },
    body: JSON.stringify({ state, app_user_id: appUserId, code_verifier: codeVerifier }),
  });
  return res.ok;
}

export async function takePending(state: string): Promise<{ app_user_id: string; code_verifier: string } | null> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return null;
  const res = await fetch(
    `${base}/rest/v1/hd_kroger_oauth_pending?select=app_user_id,code_verifier,created_at&state=eq.${encodeURIComponent(state)}&limit=1`,
    { headers: h },
  );
  if (!res.ok) return null;
  const rows = await res.json() as { app_user_id: string; code_verifier: string; created_at: string }[];
  const row = rows[0];
  await fetch(`${base}/rest/v1/hd_kroger_oauth_pending?state=eq.${encodeURIComponent(state)}`, {
    method: "DELETE",
    headers: { ...h, Prefer: "return=minimal" },
  });
  if (!row) return null;
  const age = Date.now() - Date.parse(row.created_at);
  if (!Number.isFinite(age) || age > 15 * 60 * 1000) return null;
  return { app_user_id: row.app_user_id, code_verifier: row.code_verifier };
}

export async function sweepPending(): Promise<void> {
  const h = serviceHeaders();
  const base = restBase();
  if (!h || !base) return;
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  await fetch(`${base}/rest/v1/hd_kroger_oauth_pending?created_at=lt.${encodeURIComponent(cutoff)}`, {
    method: "DELETE",
    headers: { ...h, Prefer: "return=minimal" },
  }).catch(() => null);
}

export async function exchangeToken(body: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
} | null> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: basicAuth() },
    body,
  });
  if (!res.ok) {
    console.log("[kroger] token exchange failed", res.status);
    return null;
  }
  const j = await res.json().catch(() => null) as { access_token?: string; refresh_token?: string; expires_in?: number } | null;
  if (!j?.access_token) return null;
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_in: Number(j.expires_in) || 1800 };
}

const credCache: { token: string; exp: number; scope: string } = { token: "", exp: 0, scope: "" };

export async function clientCredentialsToken(scope = ""): Promise<string | null> {
  if (credCache.token && credCache.scope === scope && credCache.exp > Date.now() + 60_000) return credCache.token;
  const body = scope ? `grant_type=client_credentials&scope=${encodeURIComponent(scope)}` : "grant_type=client_credentials";
  const tok = await exchangeToken(body);
  if (!tok) return null;
  credCache.token = tok.access_token;
  credCache.scope = scope;
  credCache.exp = Date.now() + tok.expires_in * 1000;
  return tok.access_token;
}

const userLocks = new Map<string, Promise<unknown>>();

export async function withUserLock<T>(appUserId: string, fn: () => Promise<T>): Promise<T> {
  const prev = userLocks.get(appUserId) ?? Promise.resolve();
  let release!: () => void;
  const cur = new Promise<void>((r) => {
    release = r;
  });
  userLocks.set(appUserId, prev.then(() => cur));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (userLocks.get(appUserId) === cur) userLocks.delete(appUserId);
  }
}

export async function userAccessToken(appUserId: string): Promise<{ token: string } | { reauth: true }> {
  return withUserLock(appUserId, async () => {
    const row = await loadAuth(appUserId);
    if (!row?.refresh_token) return { reauth: true as const };
    const exp = row.access_expires_at ? Date.parse(row.access_expires_at) : 0;
    if (row.access_token && exp > Date.now() + 60_000) return { token: row.access_token };
    const tok = await exchangeToken(`grant_type=refresh_token&refresh_token=${encodeURIComponent(row.refresh_token)}`);
    if (!tok?.refresh_token) {
      // Another in-flight refresh may have already rotated the row.
      const again = await loadAuth(appUserId);
      if (again && again.refresh_token !== row.refresh_token && again.access_token) {
        const exp2 = again.access_expires_at ? Date.parse(again.access_expires_at) : 0;
        if (exp2 > Date.now() + 10_000) return { token: again.access_token };
      }
      await deleteAuth(appUserId);
      return { reauth: true as const };
    }
    const expires = new Date(Date.now() + tok.expires_in * 1000).toISOString();
    await saveAuth({
      app_user_id: appUserId,
      refresh_token: tok.refresh_token,
      access_token: tok.access_token,
      access_expires_at: expires,
    });
    return { token: tok.access_token };
  });
}

export function randomUrlToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const verifier = randomUrlToken(32);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { verifier, challenge };
}

export function checkoutUrl(domain: string): string | null {
  const host = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] ?? "";
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return null;
  return `https://www.${host}/checkout`;
}
