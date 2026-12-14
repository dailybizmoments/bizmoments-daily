// Cloudflare Worker: proxy aman ke Claude API.
// Secrets (wrangler secret put): ANTHROPIC_API_KEY, OWNER_KEY
// Var opsional: MODEL (default claude-sonnet-5-5), ALLOWED_ORIGIN
const MAX_INPUT = 60000;

export default {
  async fetch(req, env) {
    const origin = env.ALLOWED_ORIGIN || "*";
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Owner-Key",
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    const key = req.headers.get("X-Owner-Key") || "";
    if (!env.OWNER_KEY || key !== env.OWNER_KEY) return json({ error: "Kunci Owner salah." }, 401);

    const url = new URL(req.url);
    if (url.pathname === "/ping") return json({ ok: true });

    if (url.pathname === "/run" && req.method === "POST") {
      let body;
      try { body = await req.json(); } catch { return json({ error: "JSON tidak valid." }, 400); }
      const { system, input } = body;
      if (typeof system !== "string" || typeof input !== "string" || !input.trim())
        return json({ error: "system dan input wajib diisi." }, 400);
      if (input.length > MAX_INPUT) return json({ error: "Bahan terlalu panjang." }, 413);

      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: env.MODEL || "claude-sonnet-5-5",
          max_tokens: 4000,
          system,
          messages: [{ role: "user", content: input }],
        }),
      });
      const data = await r.json();
      if (!r.ok) return json({ error: data?.error?.message || "Gagal memanggil Claude API." }, r.status);
      const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
      return json({ text });
    }
    return json({ error: "Tidak ditemukan." }, 404);
  },
};
