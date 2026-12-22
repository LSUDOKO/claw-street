// Face-off arena of one cabinet: create it, delegate it to the rollup, and schedule its tick. Safe to re-run.
//   CABINET_ID=1 npx tsx scripts/arena.ts            # set up and schedule every second
//   CABINET_ID=1 npx tsx scripts/arena.ts tick       # one tick from here: it carries no price, and can only close what is overdue
import anchor from "@coral-xyz/anchor";
import { SystemProgram } from "@solana/web3.js";
import { MAGIC_PROGRAM, PROGRAM_ID, allFeeds, arenaPda, base, configPda, erConn, loadKeypair, loadState, program, saveState, sendTx, sleep } from "./lib/common.ts";

const signer = loadKeypair(process.env.AUTHORITY ?? "~/.config/solana/id.json");
const er = await erConn(signer), pe = program(er, signer), pg = program(base, signer);
const config = configPda(), arena = arenaPda(), authority = signer.publicKey;

if (process.argv[2] === "tick") {
  console.log("tick", (await sendTx(er, [await pe.methods.tickFaceoffs().accountsPartial({ config, arena, ...allFeeds }).instruction()], [signer])).sig);
  process.exit(0);
}
const st = loadState();
let info = await base.getAccountInfo(arena);
if (!info) {
  const init = await pg.methods.initArena().accountsPartial({ authority, config, arena, systemProgram: SystemProgram.programId }).instruction();
  st.initArenaSig = (await sendTx(base, [init], [signer])).sig;
  info = await base.getAccountInfo(arena);
}
if (info!.owner.equals(PROGRAM_ID)) {
  const del = await pg.methods.delegateArena().accountsPartial({ authority, config, arena }).instruction();
  st.delegateArenaSig = (await sendTx(base, [del], [signer])).sig;
}
st.arena = arena.toBase58();
saveState(st);
for (let i = 0; i < 30 && !(await er.getAccountInfo(arena)); i++) await sleep(1000);
const ix = await pe.methods.scheduleFaceoffs(new anchor.BN(1000), new anchor.BN(100_000_000)).accountsPartial({
  authority, config, arena, ...allFeeds, magicProgram: MAGIC_PROGRAM, program: PROGRAM_ID,
}).instruction();
console.log("cabinet", st.cabinetId, "arena", st.arena, "scheduled", (await sendTx(er, [ix], [signer])).sig);
process.exit(0);
