// The dUSDC mint belongs to the program's faucet, so a new floor's cash reserve is filled through it:
// each throwaway wallet claims 20 dUSDC once and sends it to the floor's vault. Then the rollup is told.
//   CABINET_ID=3 N=8 npx tsx scripts/fund_cash.ts
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { createTransferInstruction, getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { base, loadKeypair, loadState, sendTx } from "./lib/common.ts";
import { syncInventory } from "./lib/admin.ts";
import { Player } from "./lib/client.ts";

const authority = loadKeypair(process.env.AUTHORITY ?? "~/.config/solana/id.json");
const st = loadState(), usdc = new PublicKey(st.mints.dUSDC), vault = new PublicKey(st.vaultAtas.dUSDC);
const kps = Array.from({ length: Number(process.env.N ?? 8) }, () => Keypair.generate());
await sendTx(base, kps.map((k) => SystemProgram.transfer({ fromPubkey: authority.publicKey, toPubkey: k.publicKey, lamports: 0.015 * LAMPORTS_PER_SOL })), [authority]);
for (const k of kps) {
  const p = new Player(k, st);
  await p.ensureProfile(); await p.ensureAtas(); await p.faucet();
  await sendTx(base, [createTransferInstruction(getAssociatedTokenAddressSync(usdc, k.publicKey), vault, k.publicKey, 20_000_000n)], [k]);
}
await syncInventory(authority, st);
console.log("vault dUSDC", Number((await getAccount(base, vault)).amount) / 1e6);
process.exit(0);
