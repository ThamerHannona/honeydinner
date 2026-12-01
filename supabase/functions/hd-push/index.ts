// hd-push — partner alerts for Honey, Dinner? shared kitchens.
//
// Auth is the same private device token the household function hands out
// (hd_devices.token). Tables are RLS-locked; only this function touches them.
//
// POST { action: "register", token, expoToken?, voteAlerts, expiryAlerts } → { ok }
// POST { action: "notify", token, event: "vote-request" | "vote-picked", title? } → { ok, sent }
//   Pings every OTHER member of the household whose "When my partner votes"
//   switch is on and who has a push token, via the Expo push service.

const cors: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", ...cors } });

const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const EXPO_ACCESS_TOKEN = Deno.env.get("EXPO_ACCESS_TOKEN"); // optional; only needed if Expo "enhanced push security" is on

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const isExpoToken = (t: string) => /^(Exponent|Expo)PushToken\[[A-Za-z0-9_\-]+\]$/.test(t);

async function device(token: string) {
  if (!token || token.length < 40) return null;
  const rows = await rest(`hd_devices?select=household_id,member_id,name&token=eq.${encodeURIComponent(token)}&limit=1`);
  return (rows as { household_id: string; member_id: string; name: string }[])[0] ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const action = String(body.action ?? "");
    const token = String(body.token ?? "");
    const dev = await device(token);
    if (!dev) return json({ error: "Not in a kitchen", code: "no_household" }, 401);

    if (action === "register") {
      const expoToken = clean(body.expoToken, 200);
      const row: Record<string, unknown> = {
        device_token: token,
        household_id: dev.household_id,
        member_id: dev.member_id,
        vote_alerts: body.voteAlerts !== false,
        expiry_alerts: body.expiryAlerts !== false,
        updated_at: new Date().toISOString(),
      };
      if (expoToken && isExpoToken(expoToken)) row.expo_token = expoToken;
      await rest("hd_push_devices?on_conflict=device_token", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(row),
      });
      return json({ ok: true });
    }

    if (action === "notify") {
      const event = String(body.event ?? "");
      if (event !== "vote-request" && event !== "vote-picked") return json({ error: "Unknown event" }, 400);
      // Light rate limit: one alert per sending device every 10 seconds.
      const mine = await rest(`hd_push_devices?select=last_notify_at,expo_token&device_token=eq.${encodeURIComponent(token)}&limit=1`) as { last_notify_at: string | null; expo_token: string | null }[];
      const last = mine[0]?.last_notify_at ? Date.parse(mine[0].last_notify_at) : 0;
      if (Date.now() - last < 10_000) return json({ ok: true, sent: 0, throttled: true });
      if (mine.length) {
        await rest(`hd_push_devices?device_token=eq.${encodeURIComponent(token)}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_notify_at: new Date().toISOString() }),
        }).catch(() => {});
      }

      const myExpo = mine[0]?.expo_token ?? null;
      const found = await rest(
        `hd_push_devices?select=device_token,expo_token&household_id=eq.${dev.household_id}&member_id=neq.${encodeURIComponent(dev.member_id)}&vote_alerts=is.true&expo_token=not.is.null`,
      ) as { device_token: string; expo_token: string }[];
      // Never ping the sender's own phone (e.g. an old install of theirs still in the kitchen).
      const seen = new Set<string>(myExpo ? [myExpo] : []);
      const targets = found.filter((t) => !seen.has(t.expo_token) && (seen.add(t.expo_token), true));
      if (!targets.length) return json({ ok: true, sent: 0 });

      const who = clean(dev.name, 40) || "Your partner";
      const title = clean(body.title, 80);
      const msg = event === "vote-request"
        ? { title: `${who} wants your vote for dinner`, body: "Tap to pick one of their ideas.", data: { tag: "hd-vote", url: "/partner-vote" } }
        : { title: `${who} picked dinner`, body: title ? `Tonight: ${title}` : "Tap to see what's for dinner.", data: { tag: "hd-vote", url: "/" } };
      const messages = targets.map((t) => ({ to: t.expo_token, sound: "default", ...msg }));

      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", ...(EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${EXPO_ACCESS_TOKEN}` } : {}) },
        body: JSON.stringify(messages),
      });
      const out = await res.json().catch(() => null) as { data?: { status: string; details?: { error?: string } }[]; errors?: unknown } | null;
      const tickets = out?.data ?? [];
      // Forget tokens Apple says are dead (app deleted / notifications reset).
      for (let i = 0; i < tickets.length; i++) {
        if (tickets[i]?.details?.error === "DeviceNotRegistered") {
          await rest(`hd_push_devices?device_token=eq.${encodeURIComponent(targets[i].device_token)}`, {
            method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ expo_token: null }),
          }).catch(() => {});
        }
      }
      const errors = tickets.filter((t) => t?.status === "error").map((t) => t.details?.error ?? "error");
      if (errors.length || !res.ok) console.log("[hd-push] expo", res.status, JSON.stringify(errors.length ? errors : out).slice(0, 300));
      return json({ ok: true, sent: tickets.filter((t) => t?.status === "ok").length, errors });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.log("[hd-push] error", String(e));
    return json({ error: "Something went wrong. Try again." }, 500);
  }
});
