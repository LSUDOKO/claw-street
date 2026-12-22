# Every game, replayed

`npm run audit -- --scan` reads the whole public rollup history of all three floors, with no key, and works every result out again. `npm run audit` fetches only the transactions that carry a game and checks those again, in about a minute. This is the full scan of 2026-12-22 14:20 UTC: **73,635 transactions, 187 lifts with 3,073 price steps, 78 drops from before the lift, 24 face-offs, 19 trades. 16,798 checks, 0 failed.**

| What is checked | Checked | Failed |
|---|---|---|
| A turn opens one call at most | 82 | 0 |
| Each claw step is at most 80 grid units each way | 3,200 | 0 |
| The price move of a drop recomputes from its entry and exit | 78 | 0 |
| The grip added or taken recomputes from that move | 78 | 0 |
| The entry price is the one locked by the call transaction | 75 | 0 |
| The claw drops where its last step left it | 256 | 0 |
| The drop comes from the player whose turn it is, before the clock runs out | 265 | 0 |
| No VRF request number is used twice | 265 | 0 |
| Each trade pays the oracle price less 0.5%, to the unit | 19 | 0 |
| Each floor tilt recomputes from the SOL price of the tilt before it | 2,190 | 0 |
| A new lift starts only when the last one is settled | 187 | 0 |
| Every price of a lift was brought by the rollup's scheduler | 3,073 | 0 |
| A lift's entry price was published at least 2 seconds after the grab | 187 | 0 |
| The entry does not move the grip | 187 | 0 |
| A lift ends at 0%, at 100% or out of time, and nowhere else | 3,073 | 0 |
| The grip after every price recomputes from the grip before it | 2,886 | 0 |
| A drop without a call carries no price and no boost | 3 | 0 |
| No turn is missing from the numbered series | 282 | 0 |
| No drop or lift is missing from the numbered series | 265 | 0 |
| No face-off is missing from the numbered series | 31 | 0 |
| The entry price was published 2 to 8 seconds after both sides were in | 24 | 0 |
| Both prices of a face-off were brought by the rollup's scheduler | 24 | 0 |
| The winner of a face-off recomputes from its two prices | 24 | 0 |
| The exit price came 20 to 26 seconds after the entry price | 24 | 0 |
| Every payout is exactly what that player was owed, once | 20 | 0 |

## What the lifts show

| Starting grip | Lifts | Average start | Reached 100% | Fell to 0% | Ran out of time | One standard error |
|---|---|---|---|---|---|---|
| 0% to 25% | 34 | 20.4% | 15 (44.1%) | 18 | 1 | 6.9% |
| 25% to 45% | 71 | 33.6% | 25 (35.2%) | 45 | 1 | 5.6% |
| 45% to 65% | 45 | 56.4% | 26 (57.8%) | 19 | 0 | 7.3% |
| 65% to 80% | 37 | 73.7% | 25 (67.6%) | 12 | 0 | 7.2% |
| All | 187 | 44.6% | 91 (48.7%) | 94 | 2 | 3.3% |

Half of the lifts were over within 16 seconds of their entry price. 2 of 187 ran out of time, and one VRF roll against the grip that was left decided them. In 17 of the others the market had moved the other way in total between entry and end: later moves count for more than earlier ones. 187 of 187 lifts got every price from one sender, the rollup's scheduler. Most were played by our own robots (`npm run robots`), which pick the market and the side at random.

## The clocks

Nobody presses a button to keep the floors alive. These are the transactions the rollup's scheduler sent, and the longest silence between two of them while it was running.

| Floor | Clock | Ticks | From | To | Longest gap |
|---|---|---|---|---|---|
| Floor 1 | Face-off clock, every second | 13,916 | 2026-12-22 10:09 | 2026-12-22 14:19 | 2 s |
| Floor 1 | Heartbeat, every 5 seconds | 4,938 | 2026-12-22 07:09 | 2026-12-22 14:19 | 6 s |
| Floor 1 | Lift clock, every second | 5,142 | 2026-12-22 12:53 | 2026-12-22 14:20 | 2 s |
| Floor 2 | Face-off clock, every second | 13,842 | 2026-12-22 10:09 | 2026-12-22 14:19 | 2 s |
| Floor 2 | Heartbeat, every 5 seconds | 3,442 | 2026-12-22 09:13 | 2026-12-22 14:19 | 6 s |
| Floor 2 | Lift clock, every second | 5,146 | 2026-12-22 12:53 | 2026-12-22 14:20 | 3 s |
| The Pit | Face-off clock, every second | 13,827 | 2026-12-22 10:09 | 2026-12-22 14:19 | 2 s |
| The Pit | Heartbeat, every 5 seconds | 3,423 | 2026-12-22 09:15 | 2026-12-22 14:19 | 7 s |
| The Pit | Lift clock, every second | 5,147 | 2026-12-22 12:53 | 2026-12-22 14:20 | 2 s |

**Outages.** Floor 1, face-off clock: 2026-12-22 11:11 UTC for 11 min 40 s; Floor 1, face-off clock: 2026-12-22 14:05 UTC for 0 min 51 s; Floor 1, heartbeat: 2026-12-22 11:11 UTC for 12 min 58 s; Floor 1, lift clock: 2026-12-22 14:05 UTC for 0 min 51 s; Floor 2, face-off clock: 2026-12-22 11:11 UTC for 13 min 6 s; Floor 2, face-off clock: 2026-12-22 14:05 UTC for 0 min 51 s; Floor 2, heartbeat: 2026-12-22 11:11 UTC for 12 min 56 s; Floor 2, lift clock: 2026-12-22 14:05 UTC for 0 min 50 s; The Pit, face-off clock: 2026-12-22 11:11 UTC for 13 min 3 s; The Pit, face-off clock: 2026-12-22 14:05 UTC for 0 min 51 s; The Pit, heartbeat: 2026-12-22 11:11 UTC for 12 min 48 s; The Pit, lift clock: 2026-12-22 14:05 UTC for 0 min 51 s. At 11:11 UTC all six schedules of that time stopped within three seconds of each other, most likely because the rollup was restarted. No face-off was running. At 14:05 UTC we upgraded the program and replaced the lift and face-off schedules, which paused them for less than a minute. We scheduled them again, and the app now sends the tick itself when the scheduler goes quiet.

## What real play looks like

- **Before the lift.** In the first program the price only moved the grip and a roll decided. 75 of those 78 drops had a trade open. The price moved the grip by 5.6 points in the median drop, and 44 of 75 moved it by 5 points or more, out of a possible 15.
- **Face-offs.** 24 were decided by price and 0 were returned. Players won 9 of 15 against the house.

| Face-off | Floor | Asset | Entry | Exit | Move | Winner | Settled |
|---|---|---|---|---|---|---|---|
| 3 | The Pit | SOL | 57.6283 | 57.6342 | 0.010% | player | [tx](https://explorer.solana.com/tx/5NXvowYnJeRB8RdUZEr6KJfVAMZwXgn5zxPDxDh2yH4mHPaqESQLBRmfKDo6w8qtKqEATyVQrbBEALBk5Tetv6nC?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 1 | The Pit | SOL | 57.2565 | 57.2411 | -0.027% | short | [tx](https://explorer.solana.com/tx/3yrejnGbuh4gTHneQnNfJVVtfWuT3a2z7RCn6nvq9rgLF9gtHuDsWd7EZEn6Th7hJ4R8WoLLubgHtih34ATFFLQG?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 27 | Floor 2 | SOL | 57.4725 | 57.4805 | 0.014% | player | [tx](https://explorer.solana.com/tx/2PjEoPDnQTmhg1Gic3ghaF37hdrHwarHDGN7Uc3ZKpRpwfjJsLCvnsQuifNe2eWKKRnH25bbJjqXAzvsmDLeVwyv?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 26 | Floor 2 | SOL | 57.4741 | 57.4698 | -0.007% | short | [tx](https://explorer.solana.com/tx/SrYnuM2NGoakq24Rvf9rX4hJUBVovpmw9nvSqa1mQ3fzUz8S9FNFAAAZpv1wnS8vgRqkyG7mCT6eaT62NNaHjCr?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 24 | Floor 2 | SOL | 57.1714 | 57.1971 | 0.045% | player | [tx](https://explorer.solana.com/tx/5yED1LmWHgPxKmC4Jzrq1YX6SyeqdH3NzsPu4DwCd5L3NmyVowN6ue7bG9wapg9uFfgaSCwMkKef9FALz29fYpu?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 23 | Floor 2 | SOL | 57.2075 | 57.1929 | -0.025% | short | [tx](https://explorer.solana.com/tx/5yHexadDBwCiw5L9LhfrUYtvN8WGLAmEyYiMPmEKjGLxdfPHpxTTgwu7L7buh4B7Z4k24RZV82u9wrsaCJ2KqyrD?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 21 | Floor 2 | SOL | 57.2245 | 57.2269 | 0.004% | house | [tx](https://explorer.solana.com/tx/MLLvF4CUPwwYKj4hx3yGNYhLaXCp1oLgn5df7SCKapsjqerBmAGRExETy6NTJ62qgRYAPrDgT1YXYkKJjfwzh6z?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| 20 | Floor 2 | SOL | 57.2498 | 57.2217 | -0.049% | short | [tx](https://explorer.solana.com/tx/WJbn9NgwZhXLyTwRUZ1MfBRV82mUhWgHTYFaNxQ877zerU3febdCLwDJUPCY4aasnCVZzkJh11qJAYZCTsV12uV?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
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

- **The landing.** The transaction that delivers a prize opens the sealed ones, so the TEE hides it. For a lift that reached 100% there is nothing left to decide by then. Its result is public on the cabinet until the next drop, and the Proof tab recomputes it then. MagicBlock's VRF program checks the randomness on chain.
- **Independent players.** Nearly all of these games were played by us, our test browsers and our robots.
- **The oracle.** The prices are what MagicBlock's feed said at that moment. The audit does not compare them with an exchange.

A second verifier in plain Python, `python3 scripts/verify.py`, shares no code with this one and works the same results out again. To see the checks fail, run `npm run audit -- --tamper`: it changes six numbers in the fetched records and has to report each one.

Raw data: [`evidence/audit.json`](evidence/audit.json). The transactions themselves: [`evidence/transactions.json`](evidence/transactions.json).
