// Copy one floor's public devnet addresses + IDL into the app (no keys, only public data).
//   CABINET_ID=3 npx tsx scripts/export_app_config.ts
import fs from "fs";
import path from "path";
import { ROOT, loadState, idl } from "./lib/common.ts";
const st = loadState();
const pub = {
  cabinetId: st.cabinetId, programId: st.programId, validator: st.validator, mints: st.mints, config: st.config,
  cabinet: st.cabinet, dark: st.dark, vault: st.vault, vaultAtas: st.vaultAtas, faucet: st.faucet,
  darkPermission: st.darkPermission, initCabinetSig: st.initCabinetSig, delegateCabinetSig: st.delegateCabinetSig, sealSig: st.sealSig, openFloorSig: st.openFloorSig,
};
const dir = path.join(ROOT, "app", "src", "lib");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, st.cabinetId === 1 ? "devnet.json" : `devnet.${st.cabinetId}.json`), JSON.stringify(pub, null, 2) + "\n");
fs.writeFileSync(path.join(dir, "idl.json"), JSON.stringify(idl, null, 2) + "\n");
console.log("wrote the app config of cabinet", st.cabinetId);
