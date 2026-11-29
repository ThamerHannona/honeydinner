// instacart-list — turns the grocery list into an Instacart shopping-list page (pick a store, check out).
// POST { check: true }                         → { configured }
// POST { title, items: [{ name, qty, unit }] } → { url }
// Secrets: INSTACART_API_KEY (Instacart Developer Platform), INSTACART_ENV ("production" | "development").

const cors: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type, x-hd-app-user-id",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", ...cors } });
const clean = (s: unknown, n = 80) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

const UNIT: Record<string, string> = { tsp: "teaspoon", tbsp: "tablespoon", cup: "cup", oz: "ounce", lb: "pound", g: "gram", kg: "kilogram", ml: "milliliter", l: "liter", can: "can", clove: "each", pinch: "each", "": "each" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("INSTACART_API_KEY")?.trim();
  const body = await req.json().catch(() => ({})) as Record<string, any>;
  if (body.check === true) return json({ configured: !!key });
  if (!key) return json({ error: "Instacart isn't set up yet.", code: "not_configured" }, 503);

  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 100)
    .map((i: any) => {
      const name = clean(i?.name);
      const qty = typeof i?.qty === "number" && Number.isFinite(i.qty) && i.qty > 0 ? i.qty : 1;
      const unit = UNIT[clean(i?.unit, 12).toLowerCase()] ?? "each";
      return name ? { name, display_text: name, line_item_measurements: [{ quantity: unit === "each" ? Math.ceil(qty) : qty, unit }] } : null;
    })
    .filter(Boolean);
  if (!items.length) return json({ error: "The list is empty." }, 400);

  const host = Deno.env.get("INSTACART_ENV") === "development" ? "https://connect.dev.instacart.tools" : "https://connect.instacart.com";
  try {
    const res = await fetch(`${host}/idp/v1/products/products_link`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        title: clean(body.title, 80) || "Our grocery list",
        expires_in: 30,
        line_items: items,
      }),
    });
    const j = await res.json().catch(() => null) as { products_link_url?: string } | null;
    if (!res.ok || !j?.products_link_url) {
      console.log("[instacart]", res.status, JSON.stringify(j).slice(0, 200));
      return json({ error: "Instacart didn't answer. Try again in a moment." }, 502);
    }
    return json({ url: j.products_link_url });
  } catch (e) {
    console.log("[instacart] error", String(e));
    return json({ error: "Instacart didn't answer. Try again in a moment." }, 502);
  }
});
