# Security invariants (devnet)

Run 2026-12-22T12:14:16.211Z with `npx tsx tests/invariants.ts` on cabinet `HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`. 30 passed, 0 failed.
Each negative check submits a signed transaction and the program refuses it, in preflight or in execution.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Another player cannot move the claw during A's turn | pass | rejected with NotYourTurn |  |
| Another player cannot open a call during A's turn | pass | rejected with NotYourTurn |  |
| An unregistered key cannot act for A | pass | rejected with SessionKeyNotAllowed |  |
| A session key cannot cash out | pass | rejected with ConstraintSeeds |  |
| A turn cannot be expired early | pass | rejected with TurnNotExpired |  |
| The player at the claw cannot take the turn's credit back | pass | rejected with InvalidParams |  |
| A waiting player can leave the line and keeps the credit | pass | 16 before and after | [5NCjvu1p…](https://explorer.solana.com/tx/5NCjvu1pXt4YSkrm6HZhVhcro9E2pxjkP3b2NwPW8Kx4h2HfUXWPh8TnUh8vVqkxB6xDHuWtwqs9pbrUc6RSGHvZ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A call must use the pinned feed of its asset | pass | rejected with WrongFeed |  |
| A call cannot use a look-alike account as a feed | pass | rejected with WrongFeed |  |
| dUSDC cannot be called | pass | rejected with InvalidParams |  |
| A valid call locks the oracle entry price | pass | entry 5738400632 | [pFVaTpX7…](https://explorer.solana.com/tx/pFVaTpX7dqJP45NqZvR2NmNTn3XP45bNcjfnfjMAy1jEatzW4VQqJ8Ecd2XznKuPNL3dbCoGYfbaCFAkMSqBi3W?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A losing call cannot be reopened in the same turn | pass | rejected with CallAlreadyOpen |  |
| Nobody but the VRF program can resolve a drop | pass | rejected with Unauthorized |  |
| Nobody but the authority can stock the floor | pass | rejected with ConstraintHasOne |  |
| A player cannot trade more than they hold | pass | rejected with NothingToTrade |  |
| B's key cannot trade A's winnings | pass | rejected with SessionKeyNotAllowed |  |
| The drop transaction is readable by anyone | pass | 11 log lines without a token | [4jmMDg44…](https://explorer.solana.com/tx/4jmMDg44JJ42itHJKRuNS7KTXZFknBKXcVSez4k4Zk7Bt1bFiJb78XkppVVA5t6ZKZG5VtANTW4mh75L7BXSvdyi?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| The dark pool is unreadable with no token | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with a stranger | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| The dark pool is unreadable with the cabinet authority | pass | nothing returned, while the cabinet returns 1973 bytes |  |
| dUSDC: inventory covers winnings and open capsules | pass | 1000000000000 >= 4560948 + 0 |  |
| dSOL: inventory covers winnings and open capsules | pass | 20000000000000 >= 88516092 + 35624160 |  |
| dBTC: inventory covers winnings and open capsules | pass | 2500000000 >= 11226 + 4738 |  |
| dETH: inventory covers winnings and open capsules | pass | 80000000000 >= 379350 + 99887 |  |
| dUSDC: recorded inventory never exceeds vault + claimed on L1 | pass | 1000000000000 <= 1000298000000 |  |
| dSOL: recorded inventory never exceeds vault + claimed on L1 | pass | 20000000000000 <= 20000000000000 |  |
| dBTC: recorded inventory never exceeds vault + claimed on L1 | pass | 2500000000 <= 2500000000 |  |
| dETH: recorded inventory never exceeds vault + claimed on L1 | pass | 80000000000 <= 80000000000 |  |
| A prize cannot be claimed while the profile is on the rollup | pass | rejected with AccountOwnedByWrongProgram |  |
| Both profiles returned to Solana | pass |  |  |
