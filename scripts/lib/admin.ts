import anchor from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { program, erConn, sendTx, configPda, cabinetPda, darkPda, vaultPda, allFeeds } from "./common.ts";
import { specFor } from "./stock.ts";

/** Tell the rollup what the L1 vault holds. Permissionless; run it after adding inventory. */
export async function syncInventory(signer: Keypair, st: any) {
  const er = await erConn(signer);
  const v = (k: string) => new PublicKey(st.vaultAtas[k]);
  const ix = await (program(er, signer) as any).methods.syncInventory().accountsPartial({
    config: configPda(), cabinet: cabinetPda(), vault: vaultPda(), vault0: v("dUSDC"), vault1: v("dSOL"), vault2: v("dBTC"), vault3: v("dETH"),
  }).instruction();
  return sendTx(er, [ix], [signer]);
}

/** Stock every empty slot once (authority). Returns null when the floor is already full. */
export async function openFloor(authority: Keypair) {
  const er = await erConn(authority);
  const pe = program(er, authority) as any;
  const cab = await pe.account.cabinetState.fetch(cabinetPda());
  const specs = cab.capsules.map((c: any, i: number) => (c.active ? -1 : i)).filter((i: number) => i >= 0).map((i: number) => specFor(i));
  if (!specs.length) return null;
  const ix = await pe.methods.openFloor(specs.map((s: any) => ({ ...s, usd: new anchor.BN(s.usd) }))).accountsPartial({
    authority: authority.publicKey, config: configPda(), cabinet: cabinetPda(), dark: darkPda(), ...allFeeds,
  }).instruction();
  return { sig: (await sendTx(er, [ix], [authority], { cu: 600_000 })).sig, added: specs.length };
}
