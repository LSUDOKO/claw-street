# Every game, replayed

`npm run audit -- --scan` reads the whole public rollup history of all three floors, with no key, and works every result out again. `npm run audit` fetches only the transactions that carry a game and checks those again, in about a minute. This is the full scan of 2026-12-22 12:15 UTC: **29,146 transactions, 77 drops, 18 face-offs, 17 trades. 4,023 checks, 0 failed.**

| What is checked | Checked | Failed |
|---|---|---|
| A turn opens one call at most | 82 | 0 |
| Each claw step is at most 80 grid units each way | 1,792 | 0 |
| The price move of a drop recomputes from its entry and exit | 77 | 0 |
| The grip added or taken recomputes from that move | 77 | 0 |
| The entry price is the one locked by the call transaction | 75 | 0 |
| The claw drops where its last step left it | 68 | 0 |
| The drop comes from the player whose turn it is, before the clock runs out | 77 | 0 |
| No VRF request number is used twice | 77 | 0 |
| Each trade pays the oracle price less 0.5%, to the unit | 17 | 0 |
| Each floor tilt recomputes from the SOL price of the tilt before it | 1,422 | 0 |
| No turn is missing from the numbered series | 89 | 0 |
| No drop is missing from the numbered series | 77 | 0 |
| No face-off is missing from the numbered series | 22 | 0 |
| The entry price was published 2 to 8 seconds after both sides were in | 18 | 0 |
| The winner of a face-off recomputes from its two prices | 18 | 0 |
| The exit price came 20 to 26 seconds after the entry price | 18 | 0 |
| Every payout is exactly what that player was owed, once | 15 | 0 |
| A drop without a call carries no price and no boost | 2 | 0 |

## The clocks

Nobody presses a button to keep the floors alive. These are the transactions the rollup's scheduler sent, and the longest silence between two of them while it was running.

| Floor | Clock | Ticks | From | To | Longest gap |
|---|---|---|---|---|---|
| Floor 1 | Face-off clock, every second | 6,496 | 2026-12-22 10:09 | 2026-12-22 12:15 | 2 s |
| Floor 1 | Heartbeat, every 5 seconds | 3,444 | 2026-12-22 07:09 | 2026-12-22 12:15 | 6 s |
| Floor 2 | Face-off clock, every second | 6,422 | 2026-12-22 10:09 | 2026-12-22 12:15 | 2 s |
| Floor 2 | Heartbeat, every 5 seconds | 1,948 | 2026-12-22 09:13 | 2026-12-22 12:15 | 6 s |
| The Pit | Face-off clock, every second | 6,407 | 2026-12-22 10:09 | 2026-12-22 12:15 | 2 s |
| The Pit | Heartbeat, every 5 seconds | 1,929 | 2026-12-22 09:15 | 2026-12-22 12:15 | 6 s |

**Outages.** Floor 1, face-off clock: 2026-12-22 11:11 UTC for 11 min 40 s; Floor 1, heartbeat: 2026-12-22 11:11 UTC for 12 min 58 s; Floor 2, face-off clock: 2026-12-22 11:11 UTC for 13 min 6 s; Floor 2, heartbeat: 2026-12-22 11:11 UTC for 12 min 56 s; The Pit, face-off clock: 2026-12-22 11:11 UTC for 13 min 3 s; The Pit, heartbeat: 2026-12-22 11:11 UTC for 12 min 48 s. All six schedules stopped within three seconds of each other, most likely because the rollup was restarted. No face-off was running. We scheduled them again, and the app now sends the tick itself when the scheduler goes quiet.

## What real play looks like

- **The market is felt in every open call.** 75 of 77 drops had a call open. The price moved the grip by 5.6 points in the median drop, and 44 of 75 moved it by 5 points or more, out of a possible 15.
- **Face-offs.** 18 were decided by price and 0 were returned. Players won 7 of 12 against the house.

| Face-off | Floor | Asset | Entry | Exit | Move | Winner | Settled |
|---|---|---|---|---|---|---|---|
| 3 | The Pit | SOL | 57.6283 | 57.6342 | 0.010% | player | [tx](https://explorer.solana.com/tx/5NXvowYnJeRB8RdUZEr6KJfVAMZwXgn5zxPDxDh2yH4mHPaqESQLBRmfKDo6w8qtKqEATyVQrbBEALBk5Tetv6nC?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 1 | The Pit | SOL | 57.2565 | 57.2411 | -0.027% | short | [tx](https://explorer.solana.com/tx/3yrejnGbuh4gTHneQnNfJVVtfWuT3a2z7RCn6nvq9rgLF9gtHuDsWd7EZEn6Th7hJ4R8WoLLubgHtih34ATFFLQG?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 18 | Floor 2 | SOL | 57.3994 | 57.3734 | -0.045% | house | [tx](https://explorer.solana.com/tx/2jSpU6UCPHwzs5zoX6Cjf6j2GtE4AuFLa5syJkm2E2rLYS7AxU1Zn3jhhx2TQvMK8RjQehYaiq9ZmDpMwdYBBy3Z?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 17 | Floor 2 | SOL | 57.3839 | 57.4083 | 0.043% | long | [tx](https://explorer.solana.com/tx/3hThKo9RQPFga2RRukMzno3fJNd14vDHLTgWfgLhKqRoQurqvfsLribi9rPwFhFf5Wc2jaz71TUYSftqikZ4jsTU?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 15 | Floor 2 | SOL | 57.3068 | 57.3019 | -0.009% | house | [tx](https://explorer.solana.com/tx/3U6VCaqodAfSt6F2p61QCQYUTzmv5UTdcvfsPqESyj7AXGJfQkyyPQ6aaz94U39aTP2gLqzMXw1ZKZfddxsCELCh?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 14 | Floor 2 | SOL | 57.3409 | 57.3373 | -0.006% | house | [tx](https://explorer.solana.com/tx/KT9yraKm9C5S5czWD4kxaioCxJnDSb2JZPjsCYxRmZuYidVRUqkqmjLKzw5BGAD5bwf2Q1vsD439sJEG2ZsmPrP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 13 | Floor 2 | SOL | 57.4513 | 57.3769 | -0.129% | house | [tx](https://explorer.solana.com/tx/7szWiy7QPitVrynsv3b7odxqe412zJUEW84WbKrEhJ2sMATUbKwMMZEyT7mvEm9RboxAxeKuMVVhkSAD2cPXUqm?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 12 | Floor 2 | SOL | 57.6780 | 57.7012 | 0.040% | player | [tx](https://explorer.solana.com/tx/5Ps5PKpUQQkG4iQTpzwgCUci5FDDwxje3LKXVdhKdedCCzKz8SvbiXsa3CUJfoKpRE27LcfMvz6Sc1wqtNbSiufb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 11 | Floor 2 | SOL | 57.7277 | 57.7176 | -0.018% | short | [tx](https://explorer.solana.com/tx/f64zv1kfNdkTnRn1CDvErKuT22PuZbHMovtMn8rVjUySQQPBXNH41USGTY8YrsS7Ygo9uJwrp5VPpizHouEAtf9?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 10 | Floor 2 | SOL | 57.6977 | 57.6879 | -0.017% | player | [tx](https://explorer.solana.com/tx/5WsW5ntrMpKQaM98NmGnvv9geG9vTzLT35AjVXmGQDXx4S63aib6s94ZMoCKcBb987ozmbrK15DbLVf2jorYNkCh?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 9 | Floor 2 | SOL | 57.7264 | 57.7167 | -0.017% | house | [tx](https://explorer.solana.com/tx/36hfRoAB89rp5NcUCCcZ3ShEY7rX5KssGJjAXvNTuTLKdiEsHUaj48YKv4f7PBRbTYPsdQy18cexi77s3TYBioCk?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 7 | Floor 2 | SOL | 57.7690 | 57.8258 | 0.098% | player | [tx](https://explorer.solana.com/tx/3SZ5fQj75BnXMWJ5nurAvK3bjV69RRQBm3iwDWS2vnBvSSGjNWYj8dmqPFiEApNCd41coy8BKee35mX6CJ6gANLC?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 6 | Floor 2 | SOL | 57.4574 | 57.4556 | -0.003% | short | [tx](https://explorer.solana.com/tx/3HSbteyVyUG22oKxqFKYPxDAA57UVct6dDSyeeKHJQzQ3TuW2ATnrKwzJBQ4rmBWzcmD7cVi6QMmXrNHbzmCTrWJ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 5 | Floor 2 | SOL | 57.2506 | 57.2789 | 0.050% | player | [tx](https://explorer.solana.com/tx/58ZSz4bC38cX4ijrFJSANH6Q9iFWqcsMmu5Cu9WUAtYhC8aGTESqfrfKqjgtdAWNSTBgkhXbnqn7FNYctUfcnQjD?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 4 | Floor 2 | SOL | 57.3710 | 57.3410 | -0.052% | short | [tx](https://explorer.solana.com/tx/P1CaFikLGh5PydB2oDRVYDpKjUZWFqj2A89Vd3CMzCatSGuC7rH1dnnPxPhvTy51PkQvQcFZFeLNmAbdTonaPjy?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 3 | Floor 2 | SOL | 57.2134 | 57.2211 | 0.013% | player | [tx](https://explorer.solana.com/tx/34xUFHLWMdX7qRohdRjnmAn5M8n2v5bbMYUvPqXQRkCB7PbvsDLe8Lxp53hixNvciq8xVoyKFp3yxg5tzikXwzzq?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 2 | Floor 2 | SOL | 57.2108 | 57.2153 | 0.008% | long | [tx](https://explorer.solana.com/tx/4BbWKtT6Ahkeqf7dbgyjWX8bYshtXccyp7oxhsBmRxAysX8b4HfQcwf6s5nJgcHpD81pfkEYvCQLG6KdUmmp17FP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 1 | Floor 1 | SOL | 57.7478 | 57.8237 | 0.131% | player | [tx](https://explorer.solana.com/tx/59j6CccJEotXAQEuMmWkacDBBFjZAjEFMFswbZfqy9PkVFtFucWsE2TTycnkZhDbFXNk89hDMcysFbw9quZrzJap?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |

## What this does not prove

- **The roll itself.** The transaction that delivers it opens the sealed prizes, so the TEE hides it. Its result is public on the cabinet until the next drop, and the Proof tab recomputes it then. MagicBlock's VRF program checks the randomness on chain.
- **Independent players.** Nearly all of these games were played by us and our test browsers during the build.
- **The oracle.** The prices are what MagicBlock's feed said at that moment. The audit does not compare them with an exchange.

A second verifier in plain Python, `python3 scripts/verify.py`, shares no code with this one and works the same results out again. To see the checks fail, run `npm run audit -- --tamper`: it changes five numbers in the fetched records and has to report each one.

Raw data: [`evidence/audit.json`](evidence/audit.json). The transactions themselves: [`evidence/transactions.json`](evidence/transactions.json).
