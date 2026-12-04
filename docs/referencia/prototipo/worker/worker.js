// Cloudflare Worker: proxy seguro entre o PWA e a Pluggy.
// Segredos (wrangler secret put): CLIENT_ID, CLIENT_SECRET, ITEM_ID, APP_TOKEN
const API = "https://api.pluggy.ai";
const cors = o => ({"Access-Control-Allow-Origin": o || "*", "Access-Control-Allow-Headers": "Authorization", "Content-Type": "application/json"});

export default {
  async fetch(req, env) {
    const h = cors(env.ALLOWED_ORIGIN);
    if (req.method === "OPTIONS") return new Response(null, {headers: h});
    if (req.headers.get("Authorization") !== `Bearer ${env.APP_TOKEN}`) return new Response('{"error":"unauthorized"}', {status: 401, headers: h});
    if (new URL(req.url).pathname !== "/transactions") return new Response('{"error":"not found"}', {status: 404, headers: h});

    const auth = await fetch(`${API}/auth`, {method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({clientId: env.CLIENT_ID, clientSecret: env.CLIENT_SECRET})});
    const {apiKey} = await auth.json();
    const H = {"X-API-KEY": apiKey};

    const accs = await (await fetch(`${API}/accounts?itemId=${env.ITEM_ID}`, {headers: H})).json();
    const from = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);
    const results = [];
    for (const a of accs.results || []) {
      for (let page = 1, total = 1; page <= total; page++) {
        const r = await (await fetch(`${API}/transactions?accountId=${a.id}&from=${from}&pageSize=500&page=${page}`, {headers: H})).json();
        total = r.totalPages || 1;
        results.push(...(r.results || []).map(t => ({...t, accountName: a.name})));
      }
    }
    return new Response(JSON.stringify({results}), {headers: h});
  }
};
