# Security invariants (devnet)

Run 2026-12-22T07:29:01.631Z with `npx tsx tests/invariants.ts` on cabinet `HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`. 28 passed, 0 failed.
Each negative check submits a signed transaction and the program refuses it, in preflight or in execution.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Another player cannot move the claw during A's turn | pass | rejected with NotYourTurn |  |
| Another player cannot open a call during A's turn | pass | rejected with NotYourTurn |  |
| An unregistered key cannot act for A | pass | rejected with SessionKeyNotAllowed |  |
| A session key cannot cash out | pass | rejected with ConstraintSeeds |  |
| A turn cannot be expired early | pass | rejected with TurnNotExpired |  |
| A call must use the pinned feed of its asset | pass | rejected with WrongFeed |  |
| A call cannot use a look-alike account as a feed | pass | rejected with WrongFeed |  |
| dUSDC cannot be called | pass | rejected with InvalidParams |  |
| A valid call locks the oracle entry price | pass | entry 5680904940 | [b7borMQi…](https://explorer.solana.com/tx/b7borMQiDwMdvqE719QmFaHGMpYGdSLEYxhJLnzWa6W3XJqCX6JPQjrepUA8EQrcbFnFwGjqAfFe4HbTVAmcWK5?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A losing call cannot be reopened in the same turn | pass | rejected with CallAlreadyOpen |  |
| Nobody but the VRF program can resolve a drop | pass | rejected with Unauthorized |  |
| Nobody but the authority can stock the floor | pass | rejected with ConstraintHasOne |  |
| A player cannot trade more than they hold | pass | rejected with NothingToTrade |  |
| B's key cannot trade A's winnings | pass | rejected with SessionKeyNotAllowed |  |
| The drop transaction is readable by anyone | pass | 11 log lines without a token | [4Toshee4…](https://explorer.solana.com/tx/4Toshee4458E56kBkN3Wdi4QjWWNCZUHK12tYaQxEk8yjr6qKbALkvMzPHq6FBzE9knXsYMTq4AGHeEFJJjeT51W?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| The dark pool is unreadable with no token | pass | RPC returns null |  |
| The dark pool is unreadable with a stranger | pass | RPC returns null |  |
| The dark pool is unreadable with the cabinet authority | pass | RPC returns null |  |
| dUSDC: inventory covers winnings and open capsules | pass | 1000000000000 >= 1256407 + 0 |  |
| dSOL: inventory covers winnings and open capsules | pass | 20000000000000 >= 20561378 + 37042746 |  |
| dBTC: inventory covers winnings and open capsules | pass | 2500000000 >= 0 + 3759 |  |
| dETH: inventory covers winnings and open capsules | pass | 80000000000 >= 55741 + 149994 |  |
| dUSDC: recorded inventory never exceeds vault + claimed on L1 | pass | 1000000000000 <= 1000078000000 |  |
| dSOL: recorded inventory never exceeds vault + claimed on L1 | pass | 20000000000000 <= 20000000000000 |  |
| dBTC: recorded inventory never exceeds vault + claimed on L1 | pass | 2500000000 <= 2500000000 |  |
| dETH: recorded inventory never exceeds vault + claimed on L1 | pass | 80000000000 <= 80000000000 |  |
| A prize cannot be claimed while the profile is on the rollup | pass | rejected with AccountOwnedByWrongProgram |  |
| Both profiles returned to Solana | pass |  |  |
