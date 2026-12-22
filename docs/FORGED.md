# Attacks on the sealed prizes (devnet)

Run 2026-12-22T14:07:18.737Z with `npx tsx tests/forged_callback.ts`. 5 passed, 0 failed. Needs no key.

A simulated transaction can skip signature checks, so an attacker can "sign" as anyone inside one. Each check uses that to try to learn what a sealed capsule holds. Error 6021 is `Unauthorized`.

| Check | Result | Detail |
|---|---|---|
| Control: the same method reads the public cabinet | pass | 1973 bytes returned |
| A forged VRF signature cannot run the callback | pass | {"InstructionError":[1,{"Custom":6021}]} |
| The failed attempt returns no sealed data | pass | nothing returned |
| A forged operator exit returns no sealed data | pass | err null, nothing returned, 0 log lines |
| A forged restock on a stocked floor is refused | pass | {"InstructionError":[1,{"Custom":6017}]} |
