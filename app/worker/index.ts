// Edge worker in front of the static app. Two jobs, both optional for the game itself:
//   GET  /api/market  CoinGecko 24h change + 7d sparkline (key stays here, cached 60 s)
//   POST /api/drip    sends a new guest wallet 0.02 devnet SOL so it can open its first session
import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";

interface Env {
  ASSETS: { fetch(r: Request): Promise<Response> };
  COINGECKO_API_KEY?: string;
  DRIP_SECRET?: string;
  DRIP_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}
const RPC = "https://rpc.magicblock.app/devnet";
const DRIP_LAMPORTS = 20_000_000;
const MARKET = "https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=solana,bitcoin,ethereum&sparkline=true&price_change_percentage=1h,24h";
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

async function market(env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
  const cache = (globalThis as unknown as { caches: { default: Cache } }).caches.default;
  const key = new Request("https://claw-street.internal/market");
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await fetch(MARKET, { headers: { accept: "application/json", "user-agent": "claw-street", ...(env.COINGECKO_API_KEY ? { "x-cg-pro-api-key": env.COINGECKO_API_KEY } : {}) } });
  if (!r.ok) return json({ error: `CoinGecko answered ${r.status}` }, 502);
  const rows = (await r.json()) as Record<string, unknown>[];
  const keep = ["id", "symbol", "current_price", "price_change_percentage_24h", "price_change_percentage_1h_in_currency", "sparkline_in_7d"];
  const res = json(rows.map((x) => Object.fromEntries(keep.map((k) => [k, x[k]]))), 200, { "cache-control": "public, max-age=60" });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function drip(req: Request, env: Env) {
  if (!env.DRIP_SECRET) return json({ ok: false, error: "The drip is not configured. Use https://faucet.solana.com" }, 503);
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.DRIP_LIMIT && !(await env.DRIP_LIMIT.limit({ key: ip })).success) return json({ ok: false, error: "Too many requests. Try again in a minute." }, 429);
  let to: PublicKey;
  try {
    const { wallet } = (await req.json()) as { wallet?: unknown };
    to = new PublicKey(String(wallet));
    if (!PublicKey.isOnCurve(to.toBytes())) throw new Error();
  } catch {
    return json({ ok: false, error: "Send {\"wallet\": \"<base58 address>\"}" }, 400);
  }
  const conn = new Connection(RPC, "confirmed");
  if ((await conn.getBalance(to)) >= DRIP_LAMPORTS) return json({ ok: false, error: "This wallet already has enough devnet SOL." }, 409);
  const from = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(env.DRIP_SECRET)));
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to, lamports: DRIP_LAMPORTS }));
  tx.feePayer = from.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  tx.sign(from);
  try {
    return json({ ok: true, sig: await conn.sendRawTransaction(tx.serialize()) });
  } catch {
    return json({ ok: false, error: "The drip wallet is empty. Use https://faucet.solana.com" }, 503);
  }
}

const worker = {
  async fetch(req: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const { pathname } = new URL(req.url);
    try {
      if (pathname === "/api/market" && req.method === "GET") return await market(env, ctx);
      if (pathname === "/api/drip" && req.method === "POST") return await drip(req, env);
    } catch (e) {
      console.error(pathname, e instanceof Error ? e.message : e);
      return json({ ok: false, error: "Upstream error. Try again." }, 502);
    }
    if (pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(req);
  },
};
export default worker;
