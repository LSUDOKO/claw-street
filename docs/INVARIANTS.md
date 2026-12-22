# Security invariants (devnet)

Run 2026-12-22T14:08:04.592Z with `npx tsx tests/invariants.ts` on cabinet `HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`. 39 passed, 0 failed.
Each negative check submits a signed transaction and the program refuses it, in preflight or in execution.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Another player cannot move the claw during A's turn | pass | rejected with NotYourTurn |  |
| Another player cannot close the claw during A's turn | pass | rejected with NotYourTurn |  |
| An unregistered key cannot act for A | pass | rejected with SessionKeyNotAllowed |  |
| A session key cannot cash out | pass | rejected with ConstraintSeeds |  |
| A turn cannot be expired early | pass | rejected with TurnNotExpired |  |
| The player at the claw cannot take the turn's credit back | pass | rejected with InvalidParams |  |
| A waiting player can leave the line and keeps the credit | pass | 18 before and after | [39D5CVEa…](https://explorer.solana.com/tx/39D5CVEa2fcMDQSCaTPEjdqGwcKeR2mr5VWjHdNuPjRuxocU2Q9oiTZVP27DT4twjkHXFDYQzJV1RA4rGtacm1A9?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A lift must use the pinned price feeds | pass | rejected with WrongFeed |  |
| A lift cannot use a look-alike account as a feed | pass | rejected with WrongFeed |  |
| dUSDC cannot be traded in a lift | pass | rejected with InvalidParams |  |
| A lift needs a side | pass | rejected with InvalidParams |  |
| There is nothing to land before a lift | pass | rejected with NothingToLift |  |
| A lift starts at the grip that aim gives, with no price yet | pass | grip 80% | [4Tg3CtSg…](https://explorer.solana.com/tx/4Tg3CtSgwwRgSf6WT5siMyQFGxajPc7JBK5ge8HcMmbLXNFokGZGGcP9dYY8XrFSk3kbnFkQDbJRs28WpFc2HhTL?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A second lift cannot start while a prize hangs | pass | rejected with VrfPending |  |
| The claw cannot move while a prize hangs | pass | rejected with VrfPending |  |
| A prize still hanging cannot be landed | pass | rejected with NothingToLift |  |
| A player cannot cancel a losing lift for a refund | pass | rejected with VrfPending |  |
| A player's own ticks never bring a price into a lift | pass | 10 ticks landed, 0 counted | [cqWPqCAr…](https://explorer.solana.com/tx/cqWPqCArbWGnYBXiiwkDpc2MeJbdVaWvEQj1Amnisti79WmG1fhzgyg7kPvNnzeojFBdLQXSsibmaHV5mKiRJJy?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Nobody but the VRF program can resolve a drop | pass | rejected with Unauthorized |  |
| Nobody but the authority can stock the floor | pass | rejected with ConstraintHasOne |  |
| A player cannot trade more than they hold | pass | rejected with NothingToTrade |  |
| B's key cannot trade A's winnings | pass | rejected with SessionKeyNotAllowed |  |
| The entry price was published at least 2 seconds after the grab | pass | 2 s |  |
| A stranger's profile cannot take the prize | pass | rejected with NotYourTurn |  |
| The price, not a player, settles the lift | pass | grip 80% to 100% in 8 prices, outcome held |  |
| The drop transaction is readable by anyone | pass | 7 log lines without a token | [4Tg3CtSg…](https://explorer.solana.com/tx/4Tg3CtSgwwRgSf6WT5siMyQFGxajPc7JBK5ge8HcMmbLXNFokGZGGcP9dYY8XrFSk3kbnFkQDbJRs28WpFc2HhTL?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| The dark pool is unreadable with no token | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with a stranger | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with the cabinet authority | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| dUSDC: inventory covers winnings and open capsules | pass | 1000000000000 >= 4560948 + 0 |  |
| dSOL: inventory covers winnings and open capsules | pass | 20000000000000 >= 112337431 + 36355211 |  |
| dBTC: inventory covers winnings and open capsules | pass | 2500000000 >= 13054 + 6829 |  |
| dETH: inventory covers winnings and open capsules | pass | 80000000000 >= 653532 + 37541 |  |
| dUSDC: recorded inventory never exceeds vault + claimed on L1 | pass | 1000000000000 <= 1000396000000 |  |
| dSOL: recorded inventory never exceeds vault + claimed on L1 | pass | 20000000000000 <= 20000000000000 |  |
| dBTC: recorded inventory never exceeds vault + claimed on L1 | pass | 2500000000 <= 2500000000 |  |
| dETH: recorded inventory never exceeds vault + claimed on L1 | pass | 80000000000 <= 80000000000 |  |
| A prize cannot be claimed while the profile is on the rollup | pass | rejected with AccountOwnedByWrongProgram |  |
| Both profiles returned to Solana | pass |  |  |
