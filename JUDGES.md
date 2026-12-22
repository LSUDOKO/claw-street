# For judges

## Three minutes

1. Open https://claw-street.adoranto737.workers.dev and press **Play as guest**. It creates a devnet wallet in your browser and funds it.
2. Start your turn. Put the claw over a capsule: the drop button shows your starting grip.
3. Pick a market and a side, then **Drop**. The claw closes and the prize hangs. Watch the live price lift it or drop it.
4. Won something? Trade half of it, then cash out with one click.
5. Open the **Proof** tab. Every step you took is there with an explorer link, and **Try to read the sealed prizes** asks the rollup for the hidden account. Explorer asks you to connect to an unknown RPC server first, because rollup transactions live on MagicBlock's endpoint. Press **Connect**.
6. No time to play? [One real lift, second by second](README.md#one-real-lift-second-by-second), with a link for every price.

## Claim, code, check

| Claim | Where | How to check |
|---|---|---|
| Every past game recomputes from public transactions | `scripts/audit.ts`, saved in [docs/AUDIT.md](docs/AUDIT.md) | `npm run audit`, or `python3 scripts/verify.py`, which shares no code with it. No key needed. `npm run audit -- --tamper` shows that it notices wrong numbers |
| The price decides a lift, one oracle price a second. Only one still hanging after 32 seconds goes to a VRF roll | `lift.rs` `mark` and `tick_lift`, `market.rs` `lift_step` | `LiftStep` events: price, publish time and grip after every step. [Ten of them in the README](README.md#one-real-lift-second-by-second) |
| The starting grip is a fair chance to win | `market.rs` `lift_step` caps every step at the distance to the nearer end | Unit test `grip_is_the_chance_to_win_when_the_market_has_no_trend`, `npm run odds` on real prices, and the live table in [docs/AUDIT.md](docs/AUDIT.md#what-the-lifts-show) |
| A player cannot choose when a price is read, apart from about 11 ms a second | `clock.rs` `is_ours`: the instruction before the tick has to be the scheduler's `Trigger` of our own schedule | `tests/invariants.ts` and `tests/faceoff.ts`: a player sends ticks for seconds, they land and none counts. `scripts/clock_window.ts` measures the 11 ms |
| Nobody can know the entry price | `lift.rs` `mark`: the first price published 2 s or more after the grab | `tests/invariants.ts`: a new lift has no price yet |
| A losing player cannot stall, cancel or restart | `lift.rs`: `LIFT_NO_REFUND`, one lift per turn | `tests/invariants.ts`: `VrfPending`, three times |
| A loss needs no player and no server of ours | `lift.rs` `schedule_lift`: the rollup's scheduler sends `tick_lift` every second, and a loss settles inside it | The payer of the tick transactions, and `tests/invariants.ts`, which never sends one |
| Prices come from the on-chain oracle, pinned and fresh | `market.rs` `read_feed` | `tests/invariants.ts`: wrong feed and look-alike account are refused. Staleness: unit tests in `market.rs` |
| Only the VRF can deliver a prize, once | `play.rs` `vrf_grip_callback`: caller, pending flag and nonce | `npx tsx tests/forged_callback.ts`: refused even with a forged signature |
| A floor's rules need no new code | `CabinetConfig` fields `grip_max_bps`, `grip_min_bps`, `turn_secs`, `play_price` | [The Pit's config](https://explorer.solana.com/address/5waGyGEA1upkGLPAi4besHc8s4r5wPVVgXbq7EsbBAY9?cluster=devnet): 4000, 1000, 60, 600000 |
| In a face-off the market alone decides, at fixed deadlines | `faceoff.rs` `mark`: entry and exit are the first prices recorded after each deadline, by a tick that runs every second | `tests/faceoff.ts`: the entry is still empty when the rival joins, and the test never sends a tick. Unit tests: early, late and tied prices |
| Face-offs create no plays between players, and winnings are paid once | `faceoff.rs` `finish`, `take` | `tests/faceoff.ts`: the total is unchanged, a second claim and a loser's claim are refused |
| The machine refills itself | `stock.rs` `refill`, called by the callback | Win a capsule: the callback that pays you also refills the slot. If the vault cannot cover a new prize, the slot stays empty |
| A prize is shown only if the vault can pay it | `stock.rs` `place` and `free_units` | `tests/invariants.ts`: inventory against winnings and open capsules |
| Sealed capsules stay hidden until won | `admin.rs` `seal_dark_pool`, `play.rs` `vrf_grip_callback` | `tests/invariants.ts` reads the account three ways, our key included, and gets nothing. `tests/forged_callback.ts` tries to leak it through simulation |
| Grabs and prices stay public anyway | `play.rs` `request_roll` keeps the sealed address out of the request | `tests/invariants.ts` reads the lift without a token |
| Winnings trade at the oracle price, gasless | `trade.rs` `trade` | [A real trade](docs/ROUNDS.md) on the rollup |
| One signature pays every prize on Solana, once your wallet has token accounts for them (a first cash-out adds a transaction that creates them) | `auto.rs` `cash_out_and_settle`, `settle_prizes`. If the payout action ever fails, the winnings stay recorded and `claim_prize` pays them | [Settlement transaction](https://explorer.solana.com/tx/22btMdofP8KUJGJ6PY9PusnPmvHoSWK2bZxXsvP7Y1UjMpvBVAJZhHRNMJNKpq91jXhzow6cPGw1smvsBvRUuuH1?cluster=devnet) |
| The floor tilts with SOL, with no server of ours | `auto.rs` `heartbeat`, `schedule_crank` | Watch `tilts` and `tilt_ref` on the cabinet while nobody plays. The schedule is set once with `npx tsx scripts/heartbeat.ts schedule` |
| Aim alone does not beat the machine | [docs/ODDS.md](docs/ODDS.md#what-a-play-returns): dead centre on a sealed capsule returns 81% on average. A player who reads the market well enough can do better, so this is not a proven upper bound. The on-chain guarantee is the solvency rule above | `npm run odds` |

## Which MagicBlock pieces are used, and what breaks without them

| Piece | Used for | Without it |
|---|---|---|
| Ephemeral Rollup | the shared cabinet, moves, lifts, trades | no real-time claw |
| Pricing Oracle | every step of a lift, prize sizing, trading | no game |
| VRF | every refill, and the last word on a lift that ran out of time | no self-restocking |
| Private rollup (TEE) | dark-pool capsules | sealed prizes could be read |
| Scheduler | a price every second for every lift and face-off, idle turns, floor tilts | someone has to run a bot |
| Magic Actions | payout inside the settlement | extra claim transactions |

## Run the checks

```bash
npm ci && npm test                  # TypeScript port of the program math
cargo test -p claw-street --lib     # program unit tests
npm run odds                        # replay the lift rule on six hours of real prices, no key needed
python3 scripts/verify.py           # a second auditor that shares no code with the first
npm run audit                       # recompute every lift, drop, trade and face-off from public transactions, no key needed
npx tsx tests/forged_callback.ts    # try to learn a sealed prize with forged signatures, no key needed
npm run latency                     # time the rollup against Solana (needs a funded devnet key for the Solana side)
npm run test:faceoff                # 17 face-off checks on devnet, same two player keys
npm run test:devnet                 # 39 + 5 checks on devnet (needs keys/playerA.json, keys/playerB.json and the cabinet authority)
```

Recorded results: [docs/AUDIT.md](docs/AUDIT.md), [docs/FORGED.md](docs/FORGED.md), [docs/LATENCY.md](docs/LATENCY.md), [docs/INVARIANTS.md](docs/INVARIANTS.md), [docs/FACEOFFS.md](docs/FACEOFFS.md) and [docs/ROUNDS.md](docs/ROUNDS.md).

The deployed binary comes from the `program` workflow in this repository, which prints the hash of its build. To compare it with the chain:

```bash
solana program dump -u devnet 8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF onchain.so && sha256sum onchain.so
# bd742da65abb16ce495aa5b75ba6a7cdc28bc09524ddf7efd7fb84f2105cb9a5
```

The program has changed since the deadline, three times, on the same day. The build at the deadline, tag `blitz-v11-submission`, had the hash `11159b88d2c8531e5c01284c3df8ae8757c353f27af1a9f69e402f6c3d8c6845`. Face-offs came [at 10:08 UTC](https://explorer.solana.com/tx/4W8vGTaNmqG7yWRpVyxaNiyJtvcb747pptPWGdc5aF6GN4adpVSo5GgtaCMwwbXD9dLNGafPTxwJDehooCUTCPXh?cluster=devnet), the lift [at 12:50 UTC](https://explorer.solana.com/tx/2LyX4wCwnPxiQvZ7oc2JxMCsatjFpXiV7jas3zydHaLPnzj2XrikJDAsKJpXFt4VNawaX6stPksDmn9ytoxw3ntJ?cluster=devnet), and the lock on the clock [at 14:05 UTC](https://explorer.solana.com/tx/5r1R2qoyxd7AMVcxhubb57BWC86gw7NbL2qJKUX8h9DS2PwEMrkwsceYTWfpJdjxu4phrHGn1k7xT8VnQ7pLxFbu?cluster=devnet). A client built from the tag can still aim and drop, but its market call no longer exists.

## What is checked where

- **The lift** is public, step by step, and both auditors replay it.
- **The randomness** is checked on chain. MagicBlock's VRF program delivers it, and our callback accepts it only from that program.
- **The last result** is recomputed in your browser too, in the Proof tab.
- **The callback transaction** is hidden by the TEE, because it opens the dark pool. Its result is public on the cabinet account.

## What we do not claim

- The lift, the face-offs and the audit were added after the submission deadline, on the same day. The version at the deadline is tagged `blitz-v11-submission`.
- It is on devnet with demo tokens. There is no mainnet deployment and no real-money play.
- There has been no external audit.
- The operator can upgrade the program and can pull the cabinet back to Solana for recovery. That recovery step also ends the privacy of the capsules sealed at that moment.
- The operator chose the first prizes in the cabinet, sealed ones included, under the same value caps. Every refill since is drawn by the VRF.
- Rollup transactions need an explorer pointed at the MagicBlock endpoint. The links in the app do that for you.
