// The Lift account of one floor: create it, delegate it to the rollup, and schedule its tick. Safe to re-run.
//   CABINET_ID=1 npx tsx scripts/lift.ts            # set up and schedule every second
//   CABINET_ID=1 npx tsx scripts/lift.ts tick       # one tick from here: it carries no price, and can only end a lift that ran out of time
import anchor from "@coral-xyz/anchor";
import { SystemProgram } from "@solana/web3.js";
import { MAGIC_PROGRAM, PROGRAM_ID, allFeeds, base, cabinetPda, configPda, erConn, liftPda, loadKeypair, loadState, program, saveState, sendTx, sleep } from "./lib/common.ts";

const signer = loadKeypair(process.env.AUTHORITY ?? "~/.config/solana/id.json");
const er = await erConn(signer), pe = program(er, signer), pg = program(base, signer);
const config = configPda(), cabinet = cabinetPda(), lift = liftPda(), authority = signer.publicKey;

if (process.argv[2] === "tick") {
  console.log("tick", (await sendTx(er, [await pe.methods.tickLift().accountsPartial({ config, cabinet, lift, ...allFeeds }).instruction()], [signer])).sig);
  process.exit(0);
}
const st = loadState();
const info = await base.getAccountInfo(lift);
if (!info) {
  const init = await pg.methods.initLift().accountsPartial({ authority, config, lift, systemProgram: SystemProgram.programId }).instruction();
  const del = await pg.methods.delegateLift().accountsPartial({ authority, config, lift }).instruction();
  st.initLiftSig = st.delegateLiftSig = (await sendTx(base, [init, del], [signer], { cu: 400_000 })).sig;
} else if (info.owner.equals(PROGRAM_ID)) {
  const del = await pg.methods.delegateLift().accountsPartial({ authority, config, lift }).instruction();
  st.delegateLiftSig = (await sendTx(base, [del], [signer])).sig;
}
st.lift = lift.toBase58();
saveState(st);
for (let i = 0; i < 30 && !(await er.getAccountInfo(lift)); i++) await sleep(1000);
const ix = await pe.methods.scheduleLift(new anchor.BN(1000), new anchor.BN(100_000_000)).accountsPartial({
  authority, config, cabinet, lift, ...allFeeds, magicProgram: MAGIC_PROGRAM, program: PROGRAM_ID,
}).instruction();
console.log("cabinet", st.cabinetId, "lift", st.lift, "scheduled", (await sendTx(er, [ix], [signer])).sig);
process.exit(0);
