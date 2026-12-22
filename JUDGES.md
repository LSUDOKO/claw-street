# For judges

## Four minutes

1. Open https://claw-street.adoranto737.workers.dev and press **Play as guest**. It creates a devnet wallet in your browser and funds it.
2. Join, call LONG or SHORT, and watch the market half of your grip move with the price.
3. Aim at a capsule. The drop button shows your live chance. Drop. The result card shows aim, market move, roll and grip.
4. Face off: stake a play against another player, or against the house if nobody is around. For both sides at once, open the site in a second browser.
5. Won something? Trade half of it, then cash out.
6. Open the **Proof** tab and press **Try to read the sealed prizes**. Your latest 80 actions of this visit are there with explorer links. Rollup links open Solana Explorer against the MagicBlock endpoint, so Explorer asks you to connect to an unknown RPC server first. Press **Connect** to see the transaction.

## Claim, code, check

| Claim | Where | How to check |
|---|---|---|
| Every past game recomputes from public transactions | `scripts/audit.ts`, saved in [docs/AUDIT.md](docs/AUDIT.md) | `npm run audit`, or `python3 scripts/verify.py`, which shares no code with it. No key needed. `npm run audit -- --tamper` shows that it notices wrong numbers |
| The market move becomes grip | `market.rs` `boost_bps`, `play.rs` `drop_core` | `DropInitiated` event in any drop: entry, exit, `move_ppm`, `boost_bps` |
| Prices come from the on-chain oracle, pinned and fresh | `market.rs` `read_price` | `tests/invariants.ts`: wrong feed and look-alike account are refused. Staleness: unit tests in `market.rs` |
| One call per turn, so a losing call cannot be reopened | `play.rs` `call_market` | `tests/invariants.ts`: `CallAlreadyOpen` |
| Only the VRF can resolve a drop, once | `play.rs` `vrf_grip_callback`: caller, pending flag and nonce | `npx tsx tests/forged_callback.ts`: refused even with a forged signature |
| The market matters inside a 25-second turn | `market.rs` `boost_bps` | [Rounds 31 to 38](docs/ROUNDS.md): 7 to 15 points each time, and round 37 was held only because of the call. `npm run moves` samples [real price moves](docs/MOVES.md) |
| In the Pit the call is a larger share of your grip, with no program change: 55% if right and 25% if wrong at best aim, against 95% and 65% | `CabinetConfig` fields `grip_max_bps`, `grip_min_bps`, `turn_secs`, `play_price` | Open [the Pit](https://claw-street.adoranto737.workers.dev/?floor=3), or read its [config](https://explorer.solana.com/address/5waGyGEA1upkGLPAi4besHc8s4r5wPVVgXbq7EsbBAY9?cluster=devnet): 4000, 1000, 60, 600000. [Pit rounds 3 to 7](docs/ROUNDS.md): grip ran from 25.0 to 53.6 on the same aim, and [round 6](https://explorer.solana.com/tx/4QbWP4Lh27RJTULjC7VQzRNFTrNjR5QPS1qFWDwRgvQ4aGMr7SnRBinRuJNeiBH99ZRSG6JgzG6J1iMFFFoDJHYK?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) held only because of the call |
| The odds are fixed before the roll exists | `play.rs` `drop_core` stores `drop_boost_bps` | Compare the drop event with `last` on the cabinet |
| In a face-off the market alone decides, at fixed deadlines | `faceoff.rs` `mark`: entry and exit are the first prices recorded after each deadline, by a tick that runs every second | `tests/faceoff.ts`: the entry is still empty when the rival joins, and the test never sends a tick. Unit tests: early, late and tied prices |
| Face-offs create no plays between players, and winnings are paid once | `faceoff.rs` `finish`, `take` | `tests/faceoff.ts`: the total is unchanged, a second claim and a loser's claim are refused |
| The machine refills itself | `stock.rs` `refill`, called by the callback | Win a capsule: the callback that pays you also refills the slot. If the vault cannot cover a new prize, the slot stays empty |
| A prize is shown only if the vault can pay it | `stock.rs` `place` and `free_units` | `tests/invariants.ts`: inventory against winnings and open capsules |
| Sealed capsules stay hidden until won | `admin.rs` `seal_dark_pool`, `play.rs` `vrf_grip_callback` | `tests/invariants.ts` reads the account three ways, our key included, and gets nothing. `tests/forged_callback.ts` tries to leak it through simulation |
| Drops stay public anyway | `play.rs` `drop_claw` | `tests/invariants.ts` reads the drop without a token |
| Winnings trade at the oracle price, gasless | `trade.rs` `trade` | [A real trade](docs/ROUNDS.md) on the rollup |
| One signature pays every prize on Solana, once your wallet has token accounts for them (a first cash-out adds a transaction that creates them) | `auto.rs` `cash_out_and_settle`, `settle_prizes`. If the payout action ever fails, the winnings stay recorded and `claim_prize` pays them | [Settlement transaction](https://explorer.solana.com/tx/3fEh2ixHpuimJCHVDri1VciKmwGt5Hj3TJExNPkVjz5td4VYuYyT6scwg3bkKXT1hH3JmLYawTPyx4Vpg5KW6E4f?cluster=devnet) |
| The floor tilts with SOL, with no server of ours | `auto.rs` `heartbeat`, `schedule_crank` | Watch `tilts` and `tilt_ref` on the cabinet while nobody plays. The schedule is set once with `npx tsx scripts/heartbeat.ts schedule` |
| In simulation, perfect aim with an always-right call still returns less than it costs. Choosing the best moment to drop is not modelled, so this is not a proven upper bound | `scripts/ev_simulation.ts` | `npm run ev`. It draws price moves from a normal distribution (430 ppm on Floors 1 and 2, 730 in the Pit, sizes taken from [measured moves](docs/MOVES.md)) and values prizes when they are stocked. The on-chain guarantee is the solvency rule above |

## Which MagicBlock pieces are used, and what breaks without them

| Piece | Used for | Without it |
|---|---|---|
| Ephemeral Rollup | the shared cabinet, moves, calls, trades | no real-time claw |
| Pricing Oracle | grip, prize sizing, trading | no market |
| VRF | the grip roll and every refill | no fair roll and no self-restocking |
| Private rollup (TEE) | dark-pool capsules | sealed prizes could be read |
| Scheduler | idle turns, floor tilts, and the entry and exit price of every face-off | someone has to run a bot |
| Magic Actions | payout inside the settlement | extra claim transactions |

## Run the checks

```bash
npm ci && npm test                  # TypeScript port of the program math
cargo test -p claw-street --lib     # program unit tests
npm run ev                          # payout simulation, writes docs/EV.md
npm run audit                       # recompute every drop, trade and face-off from public transactions, no key needed
npx tsx tests/forged_callback.ts    # try to learn a sealed prize with forged signatures, no key needed
npm run latency                     # time the rollup against Solana (needs a funded devnet key for the Solana side)
npm run test:faceoff                # 16 face-off checks on devnet, same two player keys
npm run test:devnet                 # 30 checks on devnet (needs keys/playerA.json, keys/playerB.json and the cabinet authority)
```

Recorded results: [docs/AUDIT.md](docs/AUDIT.md), [docs/FORGED.md](docs/FORGED.md), [docs/LATENCY.md](docs/LATENCY.md), [docs/INVARIANTS.md](docs/INVARIANTS.md), [docs/FACEOFFS.md](docs/FACEOFFS.md) and [docs/ROUNDS.md](docs/ROUNDS.md).

The deployed binary comes from the `program` workflow in this repository, which prints the hash of its build. To compare it with the chain:

```bash
solana program dump -u devnet 8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF onchain.so && sha256sum onchain.so
# 562571cb3ddea53719be27c65786555e1892800bfcc24ba9282ff61e6f4da891
```

The program was [upgraded at 10:08 UTC on 22 December](https://explorer.solana.com/tx/4W8vGTaNmqG7yWRpVyxaNiyJtvcb747pptPWGdc5aF6GN4adpVSo5GgtaCMwwbXD9dLNGafPTxwJDehooCUTCPXh?cluster=devnet), eight minutes after the deadline, to add face-offs. The build at the deadline, tag `blitz-v11-submission`, had the hash `11159b88d2c8531e5c01284c3df8ae8757c353f27af1a9f69e402f6c3d8c6845`, so a check against that tag's JUDGES.md will not match the chain any more. A client built from the tag still plays, but its plain `cash_out` call fails, because that instruction now also takes the cabinet account. `cash_out_and_settle`, which the app uses, is unchanged.

## What is checked where

- **The randomness** is checked on chain. MagicBlock's VRF program delivers the roll, and our callback accepts it only from that program.
- **The result** is checked in your browser too. The Proof tab recomputes boost, grip and outcome from the inputs stored on chain. It does not re-check the VRF proof itself.
- **The callback transaction** is hidden by the TEE, because it opens the dark pool. Its result is public on the cabinet account.

## What we do not claim

- Face-offs were added after the submission deadline. The version at the deadline is tagged `blitz-v11-submission`.
- It is on devnet with demo tokens. There is no mainnet deployment and no real-money play.
- There has been no external audit.
- The operator can upgrade the program and can pull the cabinet back to Solana for recovery. That recovery step also ends the privacy of the capsules sealed at that moment.
- The operator chose the first prizes in the cabinet, sealed ones included, under the same value caps. Every refill since is drawn by the VRF.
- Rollup transactions need an explorer pointed at the MagicBlock endpoint. The links in the app do that for you.
