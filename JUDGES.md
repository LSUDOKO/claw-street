# For judges

## Three minutes

1. Open https://claw-street.adoranto737.workers.dev and press **Play as guest**. It creates a devnet wallet in your browser and funds it.
2. Join, call LONG or SHORT, and watch the market half of your grip move with the price.
3. Aim at a capsule and drop. The result card shows aim, market move, roll and grip.
4. Won something? Trade half of it, then cash out.
5. Open the **Proof** tab. Every action is there with its explorer link. Rollup links open Solana Explorer against the MagicBlock endpoint, so Explorer asks you to connect to an unknown RPC server first. Press **Connect** to see the transaction.

## Claim, code, check

| Claim | Where | How to check |
|---|---|---|
| The market move becomes grip | `market.rs` `boost_bps`, `play.rs` `drop_core` | `DropInitiated` event in any drop: entry, exit, `move_ppm`, `boost_bps` |
| Prices come from the on-chain oracle, pinned and fresh | `market.rs` `read_price` | `tests/invariants.ts`: wrong feed and look-alike account are refused |
| One call per turn, so a losing call cannot be reopened | `play.rs` `call_market` | `tests/invariants.ts`: `CallAlreadyOpen` |
| Only the VRF can resolve a drop, once | `play.rs` `VrfGripCallback`, `vrf_nonce` | `tests/invariants.ts`: `Unauthorized` |
| The odds are fixed before the roll exists | `play.rs` `drop_core` stores `drop_boost_bps` | Compare the drop event with `last` on the cabinet |
| The machine refills itself | `stock.rs` `refill`, called by the callback | Win a capsule: the cabinet is back to 12 in the same moment |
| A prize is shown only if the vault can pay it | `stock.rs` `place` and `free_units` | `tests/invariants.ts`: inventory against winnings and open capsules |
| Sealed capsules are unreadable, even for us | `admin.rs` `seal_dark_pool` | `tests/invariants.ts` reads the account three ways and gets null |
| Drops stay public anyway | `play.rs` `drop_claw` | `tests/invariants.ts` reads the drop without a token |
| Winnings trade at the oracle price, gasless | `trade.rs` `trade` | [A real trade](docs/ROUNDS.md) on the rollup |
| One signature pays every prize on Solana | `auto.rs` `cash_out_and_settle`, `settle_prizes` | [Settlement transaction](https://explorer.solana.com/tx/3fEh2ixHpuimJCHVDri1VciKmwGt5Hj3TJExNPkVjz5td4VYuYyT6scwg3bkKXT1hH3JmLYawTPyx4Vpg5KW6E4f?cluster=devnet) |
| The floor tilts with SOL, with no server of ours | `auto.rs` `heartbeat`, `schedule_crank` | Watch `tilts` and `tilt_ref` on the cabinet while nobody plays |
| Even perfect play does not drain the vault | `stock.rs` tests, `scripts/ev_simulation.ts` | `npm run ev` |

## Which MagicBlock pieces are used, and what breaks without them

| Piece | Used for | Without it |
|---|---|---|
| Ephemeral Rollup | the shared cabinet, moves, calls, trades | no real-time claw |
| Pricing Oracle | grip, prize sizing, trading | no market |
| VRF | the grip roll and every refill | no fair roll and no self-restocking |
| Private rollup (TEE) | dark-pool capsules | sealed prizes could be read |
| Scheduler | idle turns and floor tilts | someone has to run a bot |
| Magic Actions | payout inside the settlement | extra claim transactions |

## Run the checks

```bash
npm ci && npm test                  # TypeScript port of the program math
cargo test -p claw-street --lib     # program unit tests
npm run ev                          # payout simulation, writes docs/EV.md
npm run test:devnet                 # 28 checks on devnet (needs two funded keys in keys/)
```

Recorded results: [docs/INVARIANTS.md](docs/INVARIANTS.md) and [docs/ROUNDS.md](docs/ROUNDS.md).

The deployed binary comes from the `program` workflow in this repository, which prints the hash of its build. To compare it with the chain:

```bash
solana program dump -u devnet 8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF onchain.so && sha256sum onchain.so
# a73d0c5ed761b78ac03a102381f79fdf6a26d717061b64e345b5088a053bd119
```

## What we do not claim

- It is on devnet with demo tokens. There is no mainnet deployment and no real-money play.
- There has been no external audit.
- The operator can upgrade the program and can pull the cabinet back to Solana for recovery.
- Rollup transactions need an explorer pointed at the MagicBlock endpoint. The links in the app do that for you.
