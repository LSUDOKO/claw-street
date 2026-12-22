// How long one confirmed transaction takes on the rollup and on Solana, from this machine. Writes docs/LATENCY.md.
//   WALLET=keys/me.json npm run latency     (the wallet pays 15 devnet base fees; the rollup side needs no funds at all)
import { Connection, Keypair, SystemProgram, Transaction, type TransactionInstruction } from "@solana/web3.js";
import fs from "fs";
import path from "path";
import { ER_URL, FEEDS, ROOT, cabinetPda, configPda, erConn, erPublic, loadKeypair, program } from "./lib/common.ts";

const payer = loadKeypair(process.env.WALLET ?? "keys/playerA.json"), guest = Keypair.generate(); // never held any SOL
// The public devnet endpoint limits polling, and its retries would count as latency. This one does not, and a 429 stops the run.
const BASE = process.env.BASE_URL ?? "https://rpc.magicblock.app/devnet", base = new Connection(BASE, { commitment: "confirmed", disableRetryOnRateLimit: true });
const beat = await (program(erPublic, guest) as any).methods.heartbeat().accountsPartial({ config: configPda(), cabinet: cabinetPda(), solFeed: FEEDS[1] }).instruction();
const self = SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: payer.publicKey, lamports: 0 });

/** Send, then ask for the status every 25 ms until it is confirmed. The same method on both sides. */
async function measure(c: Connection, ix: TransactionInstruction, signer: Keypair, n: number) {
  const ms: number[] = [];
  for (let i = 0; i < n; i++) {
    const tx = new Transaction().add(ix); tx.feePayer = signer.publicKey; tx.recentBlockhash = (await c.getLatestBlockhash("confirmed")).blockhash; tx.sign(signer);
    const t = performance.now(), sig = await c.sendRawTransaction(tx.serialize(), { skipPreflight: true });
    for (;;) {
      const s = (await c.getSignatureStatus(sig)).value;
      if (s?.err) throw new Error(`${sig} failed: ${JSON.stringify(s.err)}`);
      if (s?.confirmationStatus === "confirmed" || s?.confirmationStatus === "finalized") break;
      if (performance.now() - t > 30_000) throw new Error(`${sig} not confirmed in 30 s`);
      await new Promise((r) => setTimeout(r, 25));
    }
    ms.push(Math.round(performance.now() - t));
  }
  return ms.sort((a, b) => a - b);
}
const er = await measure(await erConn(guest), beat, guest, 40), sol = await measure(base, self, payer, 15);
const trip = async (url: string) => { const a: number[] = []; for (let i = 0; i < 9; i++) { const t = performance.now(); await (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' })).text(); a.push(Math.round(performance.now() - t)); } return a.sort((x, y) => x - y)[4]; };
const [erTrip, solTrip] = [await trip(ER_URL), await trip(BASE)];
const row = (name: string, a: number[], fee: string) => `| ${name} | ${a.length} | ${a[0]} ms | ${a[a.length >> 1]} ms | ${a[Math.ceil(a.length * 0.9) - 1]} ms | ${a.at(-1)} ms | ${fee} |`;
const doc = `# Latency (devnet)

Run ${new Date().toISOString()} with \`npm run latency\`, from one ordinary internet connection. Each figure is the time from sending a transaction to seeing it confirmed, network round trips included. Both sides use the same method.

| Where | Sent | Fastest | Median | 9 in 10 under | Slowest | Fee |
|---|---|---|---|---|---|---|
${row("MagicBlock rollup, a real program call", er, "none, from a key that never held SOL")}
${row("Solana devnet, an empty transfer", sol, "5,000 lamports")}

Endpoints: ${ER_URL} and ${BASE}. A bare request that does nothing takes ${erTrip} ms to the first and ${solTrip} ms to the second, and each sample needs at least two of them.
`;
fs.writeFileSync(path.join(ROOT, "docs/LATENCY.md"), doc);
console.log(doc); process.exit(0);
