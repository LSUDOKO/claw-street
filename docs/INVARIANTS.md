# Security invariants (devnet)

Run 2026-12-22T12:55:29.070Z with `npx tsx tests/invariants.ts` on cabinet `HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`. 38 passed, 0 failed.
Each negative check submits a signed transaction and the program refuses it, in preflight or in execution.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Another player cannot move the claw during A's turn | pass | rejected with NotYourTurn |  |
| Another player cannot close the claw during A's turn | pass | rejected with NotYourTurn |  |
| An unregistered key cannot act for A | pass | rejected with SessionKeyNotAllowed |  |
| A session key cannot cash out | pass | rejected with ConstraintSeeds |  |
| A turn cannot be expired early | pass | rejected with TurnNotExpired |  |
| The player at the claw cannot take the turn's credit back | pass | rejected with InvalidParams |  |
| A waiting player can leave the line and keeps the credit | pass | 17 before and after | [23KsTvY1…](https://explorer.solana.com/tx/23KsTvY1ZHCfVu9dAk7J7bMV2wFCrVs9krVdSxiMpk27ydDNaRW9YsCpNuD32fP6J5mL5LnFfxXV5di4KAXz4yve?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A lift must use the pinned price feeds | pass | rejected with WrongFeed |  |
| A lift cannot use a look-alike account as a feed | pass | rejected with WrongFeed |  |
| dUSDC cannot be traded in a lift | pass | rejected with InvalidParams |  |
| A lift needs a side | pass | rejected with InvalidParams |  |
| There is nothing to land before a lift | pass | rejected with NothingToLift |  |
| A lift starts at the grip that aim gives, with no price yet | pass | grip 80% | [31GJN9Xj…](https://explorer.solana.com/tx/31GJN9XjaVXnbGkPg3Qh5L4HXTy6j6SrDgA1QWuQyHeLAkoPapTd7vwVE4P9b4DeWRBgfm79hKKCQPv3VKwRf6Rr?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A second lift cannot start while a prize hangs | pass | rejected with VrfPending |  |
| The claw cannot move while a prize hangs | pass | rejected with VrfPending |  |
| A prize still hanging cannot be landed | pass | rejected with NothingToLift |  |
| A player cannot cancel a losing lift for a refund | pass | rejected with VrfPending |  |
| Nobody but the VRF program can resolve a drop | pass | rejected with Unauthorized |  |
| Nobody but the authority can stock the floor | pass | rejected with ConstraintHasOne |  |
| A player cannot trade more than they hold | pass | rejected with NothingToTrade |  |
| B's key cannot trade A's winnings | pass | rejected with SessionKeyNotAllowed |  |
| The entry price was published at least 2 seconds after the grab | pass | 2 s |  |
| A stranger's profile cannot take the prize | pass | rejected with NotYourTurn |  |
| The price, not a player, settles the lift | pass | grip 80% to 100% in 8 prices, outcome held |  |
| The drop transaction is readable by anyone | pass | 7 log lines without a token | [31GJN9Xj…](https://explorer.solana.com/tx/31GJN9XjaVXnbGkPg3Qh5L4HXTy6j6SrDgA1QWuQyHeLAkoPapTd7vwVE4P9b4DeWRBgfm79hKKCQPv3VKwRf6Rr?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| The dark pool is unreadable with no token | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with a stranger | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with the cabinet authority | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| dUSDC: inventory covers winnings and open capsules | pass | 1000000000000 >= 4560948 + 0 |  |
| dSOL: inventory covers winnings and open capsules | pass | 20000000000000 >= 88516092 + 35624160 |  |
| dBTC: inventory covers winnings and open capsules | pass | 2500000000 >= 11226 + 4738 |  |
| dETH: inventory covers winnings and open capsules | pass | 80000000000 >= 429948 + 104204 |  |
| dUSDC: recorded inventory never exceeds vault + claimed on L1 | pass | 1000000000000 <= 1000302000000 |  |
| dSOL: recorded inventory never exceeds vault + claimed on L1 | pass | 20000000000000 <= 20000000000000 |  |
| dBTC: recorded inventory never exceeds vault + claimed on L1 | pass | 2500000000 <= 2500000000 |  |
| dETH: recorded inventory never exceeds vault + claimed on L1 | pass | 80000000000 <= 80000000000 |  |
| A prize cannot be claimed while the profile is on the rollup | pass | rejected with AccountOwnedByWrongProgram |  |
| Both profiles returned to Solana | pass |  |  |
