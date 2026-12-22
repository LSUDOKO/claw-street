# Architecture

Claw Street runs on two layers. Solana holds the money. A MagicBlock Private Ephemeral Rollup (a TEE validator) holds the machine while people play.

```mermaid
flowchart TD
  W[Wallet or guest key] -->|"one L1 tx: credits, session key, delegate"| P[Player profile]
  P -->|delegated| ER[Rollup session]
  ER -->|move_claw| A[Aim]
  A -->|"lift_claw: long or short"| H["Prize hangs, grip = aim"]
  O[MagicBlock Pricing Oracle] -->|a price every second| T[tick_lift]
  C[Rollup scheduler] -->|every second| T
  T -->|moves the grip| H
  H -->|"0%"| S[Capsule falls and slides]
  H -->|"100%, or out of time"| V["land_lift asks the VRF"]
  V -->|vrf_grip_callback| R["Prize credited, slot refilled"]
  R -->|trade| X[Swap at the oracle price]
  X -->|cash_out_and_settle| L["Solana: commit, undelegate, pay out"]
  R -->|cash_out_and_settle| L
```

## Accounts

| Account | Home | While playing | Who can read it |
|---|---|---|---|
| `CabinetConfig` | Solana | stays on Solana, cloned read-only | anyone |
| `CabinetState` | Solana | delegated to the rollup | anyone |
| `DarkPool` | Solana | delegated, private permission with no members | reads are refused for everyone, including the operator's key |
| `PlayerProfile` | Solana | delegated for the session | anyone |
| `Lift` | Solana | delegated to the rollup, the prize now hanging from the claw | anyone |
| `Arena` | Solana | delegated to the rollup, eight face-off slots | anyone |
| Vault token accounts | Solana | never delegated | anyone |

## One turn

1. **`move_claw(dx, dz, seq)`** moves the claw at most 80 grid units per transaction. A session key signs, so there are no popups.
2. **`lift_claw(asset, side)`** closes the claw on the capsule below it and opens a trade. Aim sets the starting grip: 80% dead centre and 25% at the edge on Floors 1 and 2, 40% and 10% in the Pit.
3. **`tick_lift`** feeds the next oracle price to the lift. The rollup's scheduler sends it every second. A price from any other sender is ignored.
4. **At 0%** the same tick settles the loss: the capsule slides 30% of the way to the chute and the turn passes on. **At 100%** anyone may send **`land_lift`**, which asks the VRF for randomness.
5. **`vrf_grip_callback`** credits the prize, updates the leaderboard, refills the empty slot and starts the next turn. It runs only when the VRF program is the top-level caller, signs with its scoped identity and answers the current nonce.

## The rule of the lift

Every new oracle price moves the grip by

`step = side × (price - previous) / previous / width`

- **The entry price cannot be known in advance.** It is the first one published at least 2 seconds after the grab.
- **The claw grows more sensitive.** `width` starts at 1,200 parts per million and shrinks to 60 over 20 seconds. Early on a 0.012% move is worth 10 points. At the end the same move is worth up to 50.
- **No step may be larger than the distance to the nearer end.** At 80% a price can add at most 20 points and take at most 20. A rise and a fall of the same size therefore always cancel, and in a market with no trend the grip *is* the chance to win. `market.rs` tests this with 80,000 lifts on coin-flip prices, and [ODDS.md](ODDS.md) measures it on real ones.
- **One step per second at most.** Extra ticks change nothing, because a price has to carry a newer publish time than the last one used.
- **Within 0.5% of an end** the grip snaps to it.
- **32 seconds after the grab it is over.** Whatever grip is left becomes the odds of one VRF roll. The same happens if the price feed dies.

There is no refund to wait for. `expire_turn` returns the credit of a drop the VRF never answered, so a player watching the grip fall could have tried to reach it. While a prize hangs, the program sets that deadline out of reach, and `land_lift` restores it.

`drop_claw` is the older path: no trade, one VRF roll against the aim. The app uses it only when there is no capsule under the claw.

## Why the machine needs no operator

The callback that empties a slot also refills it. It draws an asset and a USD value from unused VRF bytes, then converts them to tokens with the oracle marks from the grab. The capsule is placed only if

`inventory ≥ won + every live prize + this prize`

for that mint. If not, the slot stays empty until the vault can pay. `sync_inventory` is permissionless and records the latest `vault + claimed`, so a reading taken in the middle of a payout is corrected by the next sync.

## Dark-pool capsules

Four slots hold sealed capsules. Their contents live in `DarkPool`, whose rollup permission has no members, so the RPC returns nothing to anyone. A transaction that lists a private account is hidden by the TEE. `land_lift` and `drop_claw` therefore derive that address on chain and hand it only to the VRF callback, which keeps every grab and every price step public and only the reveal private. The prize becomes public the moment it is won.

Refusing reads is not enough on its own. An RPC node can simulate a transaction without checking signatures, so an attacker could simulate a forged drop result, pretend to win a sealed capsule, and learn its contents from which trades succeed afterwards. The callback therefore checks the instructions sysvar: the runtime, not a signature, must say that the VRF program is the caller, and the VRF program only calls after verifying its own proof. `tests/forged_callback.ts` runs this attack.

The first four sealed capsules were drawn by the setup script on the operator's machine and sent straight to the rollup without being logged. Every later one is drawn from the VRF inside the TEE.

## Trading

`trade(from, to, amount, min_out)` converts pending winnings at the oracle price minus 0.5%. It moves `pending` and `total_won` together, so solvency accounting stays exact. Buying an asset also reserves $20 of it for each sealed capsule, at the lower of the current price and the last recorded one, without reading what the capsules hold.

## The clock is the only way in

The oracle account carries a publish time in whole seconds, but its price moves faster. In 45 seconds of listening on 22 December we counted 19 updates a second, with 7 to 12 different prices sharing one publish time. They were 28 to 37 ppm apart on average and 199 at most. The claw is 60 ppm wide at its most sensitive, so whoever chooses the instant chooses the result.

`tick_lift` and `tick_faceoffs` therefore ask who is calling ([`clock.rs`](../programs/claw-street/src/clock.rs)). The rollup runs a schedule as two top-level instructions: the `Trigger` of Hydra, the scheduler program, and then the stored instruction. `Trigger` fails unless its schedule is due and the next instruction is byte for byte the stored one. The program reads the instruction before its own from the instructions sysvar and compares the schedule account in it with the address derived from the cabinet's authority and a fixed number. Only then does it read the oracle.

A tick from anybody else runs without a price. It can end a lift that is past its 32 seconds, void an overdue match or close an old offer, and nothing else. So a stopped scheduler costs players the trade, never the prize: a hanging lift goes to the VRF at the grip it has.

One gap is left. Hydra lets anyone send the `Trigger` of a schedule that is due, so a stranger can run our tick in the moment before the scheduler does. We simulated that 5,880 times over 45 seconds on all three floors, and 66 tries passed: the schedule is open for about 11 ms of every second (`scripts/clock_window.ts`). The oracle changes about every 52 ms, so that moment usually holds the same price the scheduler reads next. Somebody very fast could still pick between two prices in some seconds. Accepting only the scheduler's own key would close the gap, but the game would then stop working if MagicBlock changed that key.

## The heartbeat

`heartbeat` is permissionless and idempotent. It does two things:

- It ends a turn that ran out of time.
- When nobody is playing and SOL has moved at least 0.03% since the last tilt, it slides every capsule: right if SOL rose, left if it fell. The average lean is capped at 120 grid units, so a long trend cannot pile the prizes against a wall.

The rollup's own scheduler calls it every 5 seconds (`schedule_crank`). Any client can call it too, so the machine keeps moving if the scheduler stops. Each floor has three such clocks: this one, `tick_lift` and `tick_faceoffs`, both every second.

## Face-offs

A slot moves through `open`, `matched`, `live` and `done`.

| Step | Who | What happens |
|---|---|---|
| `open_faceoff(asset, side, house)` | player | One play is staked. Against the house the slot is matched at once |
| `join_faceoff(id)` | rival | The other side is staked. `id` pins the offer the rival saw, because slots are reused |
| `tick_faceoffs` | scheduler, every second. Anyone may close what is overdue | Entry: the first tick that sees a price published at least 2 s after the match. Exit: the first one that sees a price published at least 20 s after the entry |
| `claim_faceoff` | anyone | Pays the plays a player is owed, only to that player |

- Both the rollup clock and the price's own publish time must have passed the deadline, so a price from before it is never used.
- Prices come only through [our own schedule](#the-clock-is-the-only-way-in), so neither player can choose the instant, apart from the 11 ms described there.
- If the scheduler stops, a running face-off is void after six more seconds and both stakes go back. On 22 December at 11:11 UTC all six schedules of that time stopped within three seconds of each other, most likely because the rollup was restarted, and stayed off for 12 to 13 minutes until we scheduled them again. No face-off was running.
- A mark more than 6 s late voids the match and returns both stakes. The same rule frees stakes when a feed goes down.
- An offer nobody takes comes back after two minutes, or at once with `cancel_faceoff`.
- A player can be in one face-off at a time. Winnings nobody collects hold their slot for an hour, then the slot can be reused and those plays are lost. The app collects its own player's winnings at once and delivers other players' after 30 seconds.
- `undelegate_arena` is refused while a stake is in play or unpaid. `schedule_faceoffs` starts the clock, and no instruction stops it. The authority could still upgrade the program.

Between players the stakes only change hands. Against the house a win adds one play, and the house wins every move of 100 ppm or less, which left a side winning 38% to 42% of the time in [six hours of real prices](ODDS.md#face-offs).

## Settlement

`cash_out_and_settle` commits and undelegates the profile, and attaches a Magic Action that calls `settle_prizes` on Solana in the same settlement. One wallet signature pays every prize. If the action fails, the profile still returns with its balances and `claim_prize` pays each mint. Both paths zero the balance as they pay.

## Known limits

- If an oracle feed is older than 20 seconds, new lifts and trades are refused. A turn that runs out this way costs its credit. A lift already in the air gets no steps from it and ends in the VRF roll.
- The scheduler cannot ask the VRF for randomness, so a won prize waits for somebody to send `land_lift`. The winner's page does it at once, and any other open page does it after four seconds. If nobody is there, the prize hangs until the next player arrives, and is then paid to its winner.
- Real prices have short trends, so the odds of a lift are close to its starting grip but not equal to it. [ODDS.md](ODDS.md) has the measured table.
- The price of a second is the one the oracle account holds when the scheduler's tick runs, one of about 19 in that second. It is a sample, not an average, and [about 11 ms of each second](#the-clock-is-the-only-way-in) are open to a stranger who runs our schedule first.
- The address of a schedule is derived from our key and a number, and the rollup lets whoever comes first create an account there. Ours exist. If one ever disappeared, somebody else could in theory create it before we do.
- A VRF request that never returns can be cancelled by anyone after 30 seconds. The credit is refunded.
- The first stocking of the empty cabinet is done by the authority (`open_floor`), under the same value caps and solvency rule. After that, every prize comes from the VRF.
- A trade keeps $20 per sealed capsule in reserve, priced at the latest oracle reading. If an asset has risen since a $20 capsule was sealed, that reserve is short by the size of the rise. `place` checks the exact amounts when a prize goes on the floor.
- Each claw serves one player at a time. Others queue, 16 at most, watch, or face off. A player can leave the line and keep the credit. Three machines are open, and each new one is only a config account and its vault. Credits and winnings belong to the floor where they were bought or won.
- The authority key can undelegate the cabinet for recovery, which publishes the sealed capsules of that moment, and can upgrade the program.
- All assets are demo tokens on devnet. The program has not been audited.
