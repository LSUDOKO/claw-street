// How long could a stranger run our schedule before the rollup's scheduler does? Sends nothing, needs no key.
//   CABINET_ID=1 npx tsx scripts/clock_window.ts
// Anyone may send Hydra's Trigger once a schedule is due. This copies the scheduler's last transaction, puts a new
// key in the scheduler's place and simulates it for 45 seconds. The share that passes is the share of time it is open.
import { Keypair, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { createHash } from "crypto";
import { CABINET_ID, allFeeds, cabinetPda, configPda, erPublic, liftPda, program } from "./lib/common.ts";

const HYDRA = new PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf"), me = Keypair.generate(), pg = program(erPublic, me), SECONDS = 45;
const { authority } = await pg.account.cabinetConfig.fetch(configPda());
const id = Buffer.alloc(8); id.writeBigInt64LE((liftPda().toBuffer().readBigInt64LE(0) & 0x7fffffffffffffffn) ^ 2n); // clock.rs task_id
const crank = PublicKey.findProgramAddressSync([Buffer.from("crank"), createHash("sha256").update(authority.toBuffer()).update(id).digest()], HYDRA)[0];
const trigger = new TransactionInstruction({ programId: HYDRA, data: Buffer.from([1]), keys: [{ pubkey: crank, isSigner: false, isWritable: true }, { pubkey: me.publicKey, isSigner: true, isWritable: true }, { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false }] });
const tick = await pg.methods.tickLift().accountsPartial({ config: configPda(), cabinet: cabinetPda(), lift: liftPda(), ...allFeeds }).instruction();
const { blockhash } = await erPublic.getLatestBlockhash();
const tx = new VersionedTransaction(new TransactionMessage({ payerKey: me.publicKey, recentBlockhash: blockhash, instructions: [trigger, tick] }).compileToV0Message());

let open = 0, early = 0; const other = new Map<string, number>(), t0 = Date.now();
await Promise.all(Array.from({ length: 6 }, async () => {
  while (Date.now() - t0 < SECONDS * 1000) {
    const err = await erPublic.simulateTransaction(tx, { sigVerify: false }).then((r) => JSON.stringify(r.value.err), (e) => String(e.message).slice(0, 80));
    if (err === "null") open++; else if (err === '{"InstructionError":[0,{"Custom":1}]}') early++; else other.set(err, (other.get(err) ?? 0) + 1);
  }
}));
console.log(`floor ${CABINET_ID}: open in ${open} of ${open + early} tries, about ${((open / (open + early)) * 1000).toFixed(0)} ms of every second`, other.size ? Object.fromEntries(other) : "");
process.exit(0);
