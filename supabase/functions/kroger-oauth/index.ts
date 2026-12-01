// kroger-oauth — link a Kroger account (authorization code + PKCE) and report whether
// KROGER_CLIENT_ID / KROGER_CLIENT_SECRET are set.
//
// POST { check: true }   → { configured }
// POST { status: true }  → { linked }          (needs x-hd-app-user-id)
// POST { start: true }   → { url }             (needs x-hd-app-user-id)
// POST { unlink: true }  → { ok: true }        (needs x-hd-app-user-id)
// GET  ?code=&state=     → HTML that redirects back to honeydinner://kroger
//
// Secrets: KROGER_CLIENT_ID, KROGER_CLIENT_SECRET. Refresh tokens live in hd_kroger_auth,
// keyed only by our app user id — never a Kroger profile id.

import {
  APP_DEEP_LINK,
  AUTHORIZE_URL,
  USER_SCOPES,
  appUserIdFrom,
  configured,
  cors,
  deleteAuth,
  json,
  loadAuth,
  pkce,
  randomUrlToken,
  redirectUri,
  clientId,
  exchangeToken,
  saveAuth,
  savePending,
  sweepPending,
  takePending,
} from "../_shared/kroger.ts";

function html(body: string, status = 200): Response {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Honey, Dinner?</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;background:#F4EDE0;color:#14110D;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
  .card{background:#fff;border:1.5px solid #14110D;border-radius:24px;padding:28px 24px;max-width:360px;text-align:center}
  h1{font-size:22px;margin:0 0 8px}p{margin:0;color:#4E483F;line-height:1.4}
</style></head><body><div class="card">${body}</div></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", ...cors } },
  );
}

function bounce(ok: boolean, error?: string): Response {
  const params = new URLSearchParams(ok ? { linked: "1" } : { linked: "0", error: error || "We couldn't link your Kroger account. Please try again." });
  const href = `${APP_DEEP_LINK}?${params.toString()}`;
  return html(
    `<h1>${ok ? "You're linked" : "Couldn't link"}</h1>
     <p>${ok ? "Return to Honey, Dinner? to review your items and add them to your Kroger cart." : (error || "Please go back to the app and try again.")}</p>
     <script>location.replace(${JSON.stringify(href)});</script>
     <p style="margin-top:16px"><a href="${href}">Open Honey, Dinner?</a></p>`,
  );
}

async function start(req: Request): Promise<Response> {
  if (!configured()) return json({ error: "Kroger isn't set up yet.", code: "not_configured" }, 503);
  const appUserId = appUserIdFrom(req);
  if (!appUserId) return json({ error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
  await sweepPending();
  const state = randomUrlToken(24);
  const { verifier, challenge } = await pkce();
  if (!await savePending(state, appUserId, verifier)) return json({ error: "Couldn't start Kroger sign-in. Try again in a moment." }, 500);
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("scope", USER_SCOPES);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId());
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return json({ url: url.toString() });
}

async function callback(req: Request): Promise<Response> {
  const src = new URL(req.url);
  const err = src.searchParams.get("error");
  if (err) {
    console.log("[kroger-oauth] authorize error", err);
    return bounce(false, "Kroger sign-in was cancelled or didn't finish.");
  }
  const code = src.searchParams.get("code") ?? "";
  const state = src.searchParams.get("state") ?? "";
  if (!code || !state) return bounce(false, "Kroger didn't return a sign-in code.");
  const pending = await takePending(state);
  if (!pending) return bounce(false, "This sign-in link expired. Please try again from the app.");
  const tok = await exchangeToken(
    `grant_type=authorization_code&code=${encodeURIComponent(code)}&redirect_uri=${encodeURIComponent(redirectUri())}&code_verifier=${encodeURIComponent(pending.code_verifier)}`,
  );
  if (!tok?.refresh_token) return bounce(false, "We couldn't finish linking your Kroger account. Please try again.");
  const expires = new Date(Date.now() + tok.expires_in * 1000).toISOString();
  const ok = await saveAuth({
    app_user_id: pending.app_user_id,
    refresh_token: tok.refresh_token,
    access_token: tok.access_token,
    access_expires_at: expires,
  });
  if (!ok) return bounce(false, "We linked Kroger but couldn't save the connection. Please try again.");
  return bounce(true);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method === "GET") {
    const u = new URL(req.url);
    if (u.searchParams.has("code") || u.searchParams.has("state") || u.searchParams.has("error")) return callback(req);
    return html("<h1>Honey, Dinner?</h1><p>Open the app to link your Kroger account.</p>");
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (body.check === true) return json({ configured: configured() });
  if (body.status === true) {
    if (!configured()) return json({ linked: false, configured: false });
    const appUserId = appUserIdFrom(req);
    if (!appUserId) return json({ error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
    const row = await loadAuth(appUserId);
    return json({ linked: !!row?.refresh_token, configured: true });
  }
  if (body.start === true) return start(req);
  if (body.unlink === true) {
    const appUserId = appUserIdFrom(req);
    if (!appUserId) return json({ error: "Please update Honey, Dinner? to keep using this.", code: "update_required" }, 426);
    await deleteAuth(appUserId);
    return json({ ok: true });
  }
  return json({ error: "Unknown request." }, 400);
});
