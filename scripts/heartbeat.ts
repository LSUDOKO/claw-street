// Heartbeat: ends idle turns and tilts the floor when SOL moves. Permissionless and idempotent.
//   npx tsx scripts/heartbeat.ts tick              # one direct call
//   npx tsx scripts/heartbeat.ts schedule [ms] [n] # ask the rollup's scheduler to call it (authority)
//   npx tsx scripts/heartbeat.ts loop [ms] [secs]  # call it from here
import anchor from "@coral-xyz/anchor";
import { loadKeypair, program, erConn, sendTx, sleep, configPda, cabinetPda, FEEDS, MAGIC_PROGRAM, PROGRAM_ID } from "./lib/common.ts";

const signer = loadKeypair(process.env.AUTHORITY ?? "~/.config/solana/id.json");
const er = await erConn(signer);
const pe = program(er, signer) as any;
const [cmd = "tick", a1, a2] = process.argv.slice(2);
const tick = async () => {
  const ix = await pe.methods.heartbeat().accountsPartial({ config: configPda(), cabinet: cabinetPda(), solFeed: FEEDS[1] }).instruction();
  const r = await sendTx(er, [ix], [signer]);
  const c = await pe.account.cabinetState.fetch(cabinetPda());
  console.log(new Date().toISOString(), "heartbeat", r.sig, "tilts", c.tilts.toString(), "ref", c.tiltRef.toString());
};
if (cmd === "tick") await tick();
else if (cmd === "schedule") {
  const ix = await pe.methods.scheduleCrank(new anchor.BN(a1 ?? 5000), new anchor.BN(a2 ?? 1_000_000)).accountsPartial({
    authority: signer.publicKey, config: configPda(), cabinet: cabinetPda(), solFeed: FEEDS[1], magicProgram: MAGIC_PROGRAM, program: PROGRAM_ID,
  }).instruction();
  console.log("schedule_crank accepted", (await sendTx(er, [ix], [signer])).sig);
} else if (cmd === "loop") {
  const end = Date.now() + Number(a2 ?? 60) * 1000;
  while (Date.now() < end) { await tick().catch((e) => console.log("skip", String(e.message).slice(0, 120))); await sleep(Number(a1 ?? 5000)); }
}
process.exit(0);
