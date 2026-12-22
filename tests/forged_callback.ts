// Simulation can skip signature checks, so an attacker can "sign" as anyone inside a simulated transaction.
// This tries to use that to learn what a sealed capsule holds. Nothing is sent. Run: npx tsx tests/forged_callback.ts
import anchor from "@coral-xyz/anchor";
import fs from "fs";
import { ComputeBudgetProgram, Keypair, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction, SYSVAR_INSTRUCTIONS_PUBKEY } from "@solana/web3.js";
import { EPHEMERAL_VAULT, MAGIC_CONTEXT, MAGIC_PROGRAM, PERMISSION_PROGRAM, allFeeds, cabinetPda, configPda, darkPda, erPublic, idl, permissionPda, program } from "../scripts/lib/common.ts";

const attacker = Keypair.generate();
const pg = program(erPublic, attacker);
const PROGRAM = new PublicKey(idl.address);
const VRF_PROGRAM = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const vrfIdentity = PublicKey.findProgramAddressSync([Buffer.from("identity"), PROGRAM.toBuffer()], VRF_PROGRAM)[0];
const cfg = await pg.account.cabinetConfig.fetch(configPda());

async function forge(ixs: TransactionInstruction[], payer: PublicKey, watch: PublicKey[] = []) {
  const { blockhash } = await erPublic.getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 }), ...ixs] }).compileToV0Message();
  const r = await erPublic.simulateTransaction(new VersionedTransaction(msg), { sigVerify: false, accounts: watch.length ? { encoding: "base64", addresses: watch.map(String) } : undefined });
  return r.value;
}

let failed = 0;
const rows: string[] = [];
const rec = (name: string, ok: boolean, detail: string) => { if (!ok) failed++; rows.push(`| ${name} | ${ok ? "pass" : "fail"} | ${detail} |`); console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${detail}`); };

// 0. Control: the same kind of simulation does return the bytes of a public account, so an empty answer below means refusal.
const beat = await pg.methods.heartbeat().accountsPartial({ config: configPda(), cabinet: cabinetPda(), solFeed: allFeeds.solFeed }).instruction();
const open = await forge([beat], attacker.publicKey, [cabinetPda()]);
const bytes = Buffer.from(open.accounts?.[0]?.data?.[0] ?? "", "base64").length;
rec("Control: the same method reads the public cabinet", bytes > 1000, `${bytes} bytes returned`);

// 1. Forge the VRF identity's signature and call the callback directly.
const profiles = await pg.account.playerProfile.all().catch(() => []);
// The profile has to be from this floor, or the call is refused for that and never reaches the caller check.
const profile = profiles.find((p: any) => p.account.cabinetId === cfg.cabinetId)?.publicKey ?? PublicKey.findProgramAddressSync([Buffer.from("player"), Buffer.from([cfg.cabinetId]), attacker.publicKey.toBuffer()], PROGRAM)[0];
const callback = await pg.methods.vrfGripCallback(Array(32).fill(0), new anchor.BN(0)).accountsPartial({
  vrfProgramIdentity: vrfIdentity, config: configPda(), cabinet: cabinetPda(), profile, dark: darkPda(), instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
}).instruction();
const a = await forge([callback], attacker.publicKey, [darkPda()]);
const unauthorized = idl.errors.find((e: any) => e.name === "Unauthorized").code;
rec("A forged VRF signature cannot run the callback", JSON.stringify(a.err).includes(`${unauthorized}`), JSON.stringify(a.err));
rec("The failed attempt returns no sealed data", !a.accounts?.[0]?.data?.[0], a.accounts?.[0] ? "returned data" : "nothing returned");

// 2. Forge the operator's signature and pull the pool out of the rollup, asking for its bytes.
const undelegate = await pg.methods.adminUndelegate().accountsPartial({
  authority: cfg.authority, config: configPda(), cabinet: cabinetPda(), dark: darkPda(), permission: permissionPda(darkPda()),
  permissionProgram: PERMISSION_PROGRAM, ephemeralVault: EPHEMERAL_VAULT, magicProgram: MAGIC_PROGRAM, magicContext: MAGIC_CONTEXT,
}).instruction();
const b = await forge([undelegate], cfg.authority, [darkPda()]);
rec("A forged operator exit returns no sealed data", !b.accounts?.[0]?.data?.[0], `err ${JSON.stringify(b.err)}, ${b.accounts?.[0] ? "returned data" : "nothing returned"}, ${b.logs?.length ?? 0} log lines`);

// 3. Forge the operator's signature and restock: the solvency check must not become a probe.
const restock = await pg.methods.openFloor([{ slot: 0, asset: 1, usd: new anchor.BN(500_000), tier: 0 }]).accountsPartial({ authority: cfg.authority, config: configPda(), cabinet: cabinetPda(), dark: darkPda(), ...allFeeds }).instruction();
const c = await forge([restock], cfg.authority);
rec("A forged restock on a stocked floor is refused", c.err !== null, JSON.stringify(c.err));

fs.writeFileSync(new URL("../docs/FORGED.md", import.meta.url), `# Attacks on the sealed prizes (devnet)

Run ${new Date().toISOString()} with \`npx tsx tests/forged_callback.ts\`. ${rows.length - failed} passed, ${failed} failed. Needs no key.

A simulated transaction can skip signature checks, so an attacker can "sign" as anyone inside one. Each check uses that to try to learn what a sealed capsule holds. Error 6021 is \`Unauthorized\`.

| Check | Result | Detail |
|---|---|---|
${rows.join("\n")}
`);
console.log(`\n${failed ? `${failed} failed` : "all passed"}`);
process.exit(failed ? 1 : 0);
