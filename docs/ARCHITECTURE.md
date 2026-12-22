# Architecture

Claw Street runs on two layers. Solana holds the money. A MagicBlock Private Ephemeral Rollup (a TEE validator) holds the machine while people play.

```mermaid
flowchart TD
  W[Wallet or guest key] -->|"one L1 tx: credits, session key, delegate"| P[Player profile]
  P -->|delegated| ER[Rollup session]
  O[MagicBlock Pricing Oracle] -->|SOL BTC ETH| ER
  ER -->|call_market| C[Entry price locked]
  C -->|move_claw| A[Aim]
  A -->|"drop_claw: price move becomes grip"| V[VRF request]
  V -->|vrf_grip_callback| R{Roll under grip?}
  R -->|yes| H["Prize credited, slot refilled"]
  R -->|no| S[Capsule slips or neighbours nudge]
  H -->|trade| T[Swap at the oracle price]
  T -->|cash_out_and_settle| L["Solana: commit, undelegate, pay out"]
  H -->|cash_out_and_settle| L
```

## Accounts

| Account | Home | While playing | Who can read it |
|---|---|---|---|
| `CabinetConfig` | Solana | stays on Solana, cloned read-only | anyone |
| `CabinetState` | Solana | delegated to the rollup | anyone |
| `DarkPool` | Solana | delegated, private permission with no members | reads are refused for everyone, including the operator's key |
| `PlayerProfile` | Solana | delegated for the session | anyone |
| `Arena` | Solana | delegated to the rollup, eight face-off slots | anyone |
| Vault token accounts | Solana | never delegated | anyone |

## One turn

1. **`call_market(asset, side)`** reads the pinned oracle feed and locks the entry price. One call per turn.
2. **`move_claw(dx, dz, seq)`** moves the claw at most 80 grid units per transaction. A session key signs, so there are no popups.
3. **`drop_claw(seed)`** reads all three feeds, closes the call, stores the boost and the marks, and requests randomness.
   - `move_ppm = (exit - entry) / entry`
   - `boost = clamp(side × move_ppm × 3, ±1500 bps)`
   - `grip = clamp(aim + boost, 500, 9500)`
4. **`vrf_grip_callback`** runs only when the VRF program is the top-level caller, signs with its scoped identity and answers the current nonce. It rolls against the grip, credits the prize, updates the leaderboard, refills the empty slot and starts the next turn.

The boost is fixed in the drop transaction, before the randomness exists, so nobody can change the odds after seeing the roll.

The factor of 3 comes from measurement. Over about 18 seconds on the live feeds, typical moves were between 100 and 350 parts per million, which is worth 3 to 10 points of grip. The cap is 15 points.

## Why the machine needs no operator

The callback that empties a slot also refills it. It draws an asset and a USD value from unused VRF bytes, then converts them to tokens with the oracle marks from the drop. The capsule is placed only if

`inventory ≥ won + every live prize + this prize`

for that mint. If not, the slot stays empty until the vault can pay. `sync_inventory` is permissionless and records the latest `vault + claimed`, so a reading taken in the middle of a payout is corrected by the next sync.

## Dark-pool capsules

Four slots hold sealed capsules. Their contents live in `DarkPool`, whose rollup permission has no members, so the RPC returns nothing to anyone. A transaction that lists a private account is hidden by the TEE. `drop_claw` therefore derives that address on chain and hands it only to the VRF callback, which keeps every drop public and only the reveal private. The prize becomes public the moment it is won.

Refusing reads is not enough on its own. An RPC node can simulate a transaction without checking signatures, so an attacker could simulate a forged drop result, pretend to win a sealed capsule, and learn its contents from which trades succeed afterwards. The callback therefore checks the instructions sysvar: the runtime, not a signature, must say that the VRF program is the caller, and the VRF program only calls after verifying its own proof. `tests/forged_callback.ts` runs this attack.

The first four sealed capsules were drawn by the setup script on the operator's machine and sent straight to the rollup without being logged. Every later one is drawn from the VRF inside the TEE.

## Trading

`trade(from, to, amount, min_out)` converts pending winnings at the oracle price minus 0.5%. It moves `pending` and `total_won` together, so solvency accounting stays exact. Buying an asset also reserves $20 of it for each sealed capsule, at the lower of the current price and the last recorded one, without reading what the capsules hold.

## The heartbeat

`heartbeat` is permissionless and idempotent. It does two things:

- It ends a turn that ran out of time.
- When nobody is playing and SOL has moved at least 0.03% since the last tilt, it slides every capsule: right if SOL rose, left if it fell. The average lean is capped at 120 grid units, so a long trend cannot pile the prizes against a wall.

The rollup's own scheduler calls it every 5 seconds (`schedule_crank`). Any client can call it too, so the machine keeps moving if the scheduler stops.

## Face-offs

A slot moves through `open`, `matched`, `live` and `done`.

| Step | Who | What happens |
|---|---|---|
| `open_faceoff(asset, side, house)` | player | One play is staked. Against the house the slot is matched at once |
| `join_faceoff(id)` | rival | The other side is staked. `id` pins the offer the rival saw, because slots are reused |
| `tick_faceoffs` | scheduler, every second, or anyone | Entry: the first tick that sees a price published at least 2 s after the match. Exit: the first one that sees a price published at least 20 s after the entry |
| `claim_faceoff` | anyone | Pays the plays a player is owed, only to that player |

- Both the rollup clock and the price's own publish time must have passed the deadline, so a price from before it is never used.
- The tick is open to anyone, so a player can send one between the deadline and the scheduler's next tick, when the price at that instant suits them. That window is normally about a second. If the scheduler is late it can be longer, but never more than six seconds, because a later mark voids the match. The cure would be to average several prices, which this version does not do.
- If the scheduler is more than 2.5 s late, the open page of any player sends the tick itself. On 22 December at 11:11 UTC all six schedules stopped within three seconds of each other, most likely because the rollup was restarted, and stayed off for 12 to 13 minutes until we scheduled them again. No face-off was running.
- A mark more than 6 s late voids the match and returns both stakes. The same rule frees stakes when a feed goes down.
- An offer nobody takes comes back after two minutes, or at once with `cancel_faceoff`.
- A player can be in one face-off at a time. Winnings nobody collects hold their slot for an hour, then the slot can be reused and those plays are lost. The app collects its own player's winnings at once and delivers other players' after 30 seconds.
- `undelegate_arena` is refused while a stake is in play or unpaid. `schedule_faceoffs` starts the clock, and no instruction stops it. The authority could still upgrade the program.

Between players the stakes only change hands. Against the house a win adds one play, and the house wins every move of 100 ppm or less, which left a side winning 38% to 42% of the time in [three hours of real prices](MOVES.md#face-offs).

## Settlement

`cash_out_and_settle` commits and undelegates the profile, and attaches a Magic Action that calls `settle_prizes` on Solana in the same settlement. One wallet signature pays every prize. If the action fails, the profile still returns with its balances and `claim_prize` pays each mint. Both paths zero the balance as they pay.

## Known limits

- If an oracle feed is older than 20 seconds, calls, drops and trades are refused. A turn that runs out this way costs its credit.
- A VRF request that never returns can be cancelled by anyone after 30 seconds. The credit is refunded.
- The first stocking of the empty cabinet is done by the authority (`open_floor`), under the same value caps and solvency rule. After that, every prize comes from the VRF.
- A trade keeps $20 per sealed capsule in reserve, priced at the latest oracle reading. If an asset has risen since a $20 capsule was sealed, that reserve is short by the size of the rise. `place` checks the exact amounts when a prize goes on the floor.
- Each claw serves one player at a time. Others queue, 16 at most, watch, or face off. A player can leave the line and keep the credit. Three machines are open, and each new one is only a config account and its vault. Credits and winnings belong to the floor where they were bought or won.
- The authority key can undelegate the cabinet for recovery, which publishes the sealed capsules of that moment, and can upgrade the program.
- All assets are demo tokens on devnet. The program has not been audited.
