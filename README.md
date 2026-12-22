<p align="center">
  <img src="assets/brand/logo.png" alt="Claw Street logo" width="260">
</p>

<p align="center"><b>A claw machine where a live trade lifts the prize, on Solana.</b><br>
Grab it. Trade it up. Own it.</p>

<p align="center">
  <a href="https://claw-street.adoranto737.workers.dev"><b>Play now</b></a> ·
  <a href="#one-real-lift-second-by-second"><b>One real lift, second by second</b></a> ·
  <a href="JUDGES.md"><b>Judges' guide</b></a> ·
  <a href="docs/ARCHITECTURE.md"><b>Architecture</b></a> ·
  <a href="docs/AUDIT.md"><b>Every game, replayed</b></a>
</p>

<p align="center">
  <a href="https://github.com/LSUDOKO/claw-street/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LSUDOKO/claw-street/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-9945FF?logo=solana&logoColor=white">
  <img alt="MagicBlock" src="https://img.shields.io/badge/MagicBlock-Ephemeral%20Rollup-FF2EA6">
  <img alt="VRF" src="https://img.shields.io/badge/VRF-verifiable%20refills-9BFF2E">
  <img alt="Anchor" src="https://img.shields.io/badge/Anchor-1.0.2-blue">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-black?logo=next.js">
  <img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-green">
</p>

![Claw Street](assets/brand/banner.jpg)

## The idea: the price is the claw

Steer the claw over a prize. Go long or short on SOL, BTC or ETH, and drop. The claw closes, and now **the market carries the prize**: every second the program reads a new oracle price and moves your grip. Up when the price moves your way, down when it moves against you.

- **100% grip:** the prize is yours.
- **0% grip:** it falls, and slides a little closer to the chute for the next player.

Your aim sets where the grip starts, up to 80%. After that the price decides. Only a prize still hanging after 32 seconds, about one in twenty, goes to a single dice roll at the odds on the meter. The prize is a live position in dSOL, dBTC or dETH. Trade it, or send it to your wallet with one signature.

| The price carries it up | On a phone |
|---|---|
| <img src="assets/gifs/lift.gif" width="560" alt="A prize hangs from the claw while the live price moves the grip up to 100 percent"> | <img src="assets/gifs/lift-phone.gif" width="230" alt="The same game on a phone-size screen"> |

Real footage of the public site on devnet, sped up about twice. The phone player won although BTC ended 0.001% below its entry: the late rise counted for more than the early fall. **[Play it as a guest](https://claw-street.adoranto737.workers.dev)**: no wallet, no signup, about 20 seconds to the first turn.

## One real lift, second by second

Round 16 in the Pit, 22 December, [long SOL](https://explorer.solana.com/tx/2wVktumr5rboHuE6yaEqXoiQWHTqFMEbnPFjWgVkQYHPx9PvfLnfuEWfLpbt5d7tdYR6aheC5hwt3AcLe2qGg1nJ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app). Aim gave 40%, the most this floor allows. Each price below is its own rollup transaction, sent by MagicBlock's scheduler. Click one and compare.

| UTC | SOL price | Change | Grip after it | |
|---|---|---|---|---|
| 12:55:02 | [$57.1301](https://explorer.solana.com/tx/4fQDSmcNvAhJZwKx93ButVHGvyR6Vh3GXWASH52CcNQThN335WHEmCHbSgoyYUDZqs6WGmm9ssyb2iLFUUixYC2N?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | entry | `████░░░░░░` **40.0%** | Entry. A price nobody had seen when the claw closed |
| 12:55:03 | [$57.1211](https://explorer.solana.com/tx/3U6dqDGzRG9Kht8eCox8BysSZq5T67zhWjhTKJPZX7KFEQcQ9mzuVD3KnqqgiU8z3eyz4LtyKxUkiB9wYNH8f3Rt?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | -0.016% | `███░░░░░░░` **26.2%** | SOL slips, and so does the grip |
| 12:55:04 | [$57.1203](https://explorer.solana.com/tx/3R48KFrykfGrJ6FVBLbaAu66S1XqxAnFJXGnqctNaCjNMg5GvPqG3V7YTGyas4GVrQBZmjfqwBiM44okFPJek7zS?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | -0.001% | `██░░░░░░░░` **24.9%** | The low point |
| 12:55:05 | [$57.1218](https://explorer.solana.com/tx/4R6SH5abfJfFS7vXrRf8JhQdaXwPXV6JwkKPEnzANXRYhVzhGTDWkpWqtZgLSGeHTFk3uZaXSsK3sQpd5QoSUejA?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.003% | `███░░░░░░░` **27.5%** |  |
| 12:55:06 | [$57.1396](https://explorer.solana.com/tx/Ru1a6XAPAExUME772YJ8KPvmGq9kqomCQ9zepgCvSPa1NUePY2w7KgFK8hrsHtdBqVW6LdVUGZWZkrVfr6EFg1d?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.031% | `█████░░░░░` **55.0%** | SOL jumps. The claw is more sensitive by now |
| 12:55:07 | [$57.1411](https://explorer.solana.com/tx/57tFvUsdMDPk2WP4NdyyS8Rx5XJADAsqnMeuq1LpEyC4BvWpUnpk1FCn3MabQXcWzQNvhp3wHwXnxWmQHXmxtiNP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.003% | `██████░░░░` **58.0%** |  |
| 12:55:08 | [$57.1418](https://explorer.solana.com/tx/3zwfwuyozRTW2UJSxGUjHz8ADZeo93qMAbsXWjRJBUxHSRMPKwBjufVUPhut7pyBZykKtbBpkbnPnz883gCEKYny?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.001% | `██████░░░░` **59.4%** |  |
| 12:55:09 | [$57.1504](https://explorer.solana.com/tx/3VqvC1xQoCut9C6vW2QdTKT856M8TuoR2C7KUzUFiwqgLftSWCc5SJDRzGQzYy3rFma1fCxe8DBCqVEJmdJCPFiA?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.015% | `████████░░` **78.6%** | Almost there |
| 12:55:10 | [$57.1530](https://explorer.solana.com/tx/3Fw5JJuN7rWEHLPW92KevrjsJ7Nuh7RrvWMxU5GmMJab4rSwyn9HmGCAr5zLXwc3aRFMa1bEg9ZjARpQwEURcRW2?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.005% | `████████░░` **85.0%** |  |
| 12:55:11 | [$57.1601](https://explorer.solana.com/tx/VvMoZPXhD37LRXcSHc3c3JYWYKbXToLgD6QCPNoLu6fwovzN3dVPcuHvgzgxifCJu4DguUgdmyKvQSi2AXokjmP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) | +0.012% | `██████████` **100.0%** | **100%. The prize is ours, and no die was rolled** |

[`land_lift`](https://explorer.solana.com/tx/4SWJV8TNnMyZPViD8jniXf8JN6AcHfDuyVYAStVUiHXwTsmj4xyEwMBKhmTJu3CkSG56yoqChJCpSANWzyTZNtXG?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) then asked the VRF for a refill. 428 ms later the prize, $0.74 of dETH, was ours and the empty slot was full again. We [sold half of it](https://explorer.solana.com/tx/31YJzZj3pS4wSnqThDWuPZ4fjDF8iqMed63AKqztLuz3me7teW355vDoK3F4LbEFzVqjdx2H98e9e9ABpqDWp5L7?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) at the oracle price, and one signature [paid the rest to the wallet on Solana](https://explorer.solana.com/tx/22btMdofP8KUJGJ6PY9PusnPmvHoSWK2bZxXsvP7Y1UjMpvBVAJZhHRNMJNKpq91jXhzow6cPGw1smvsBvRUuuH1?cluster=devnet).

**The rule fits in one line:** `grip += side × price change ÷ width`. The width shrinks from 0.12% to 0.006% over 20 seconds, so the claw grows more nervous the longer you hang. A late move counts for more than an early one, so the order matters too. In 17 of the 187 live lifts so far the result went against the total move from entry to end. No step may be larger than the distance to the nearer end.

## Is it fair?

That last sentence is what makes it fair. At any moment, a rise and a fall of the same size move the grip by the same amount, so in a market with no trend **the grip you see is your chance to win**. We checked that three ways:

| Check | Result |
|---|---|
| Coin-flip prices, 80,000 lifts, in the program's own [unit tests](programs/claw-street/src/market.rs) | wins match the starting grip within 1.5 points |
| Six hours of real prices, 26,352 lifts per row ([ODDS.md](docs/ODDS.md)) | a 50% start wins 50.0%, a 35% start 34.5% to 38.5%, an 80% start 74.3% to 81.7% |
| Every lift on the live game so far, most of them our robots with a random market, side and aim ([audit](docs/AUDIT.md)) | 187 lifts, 44.6% average start: 91 reached 100% (48.7%), 94 fell to 0%, 2 ran out of time |

Real prices have small trends, so the match is close, not exact. Following the last ten seconds, or betting against them, won 49.6% to 50.4% from an even start in the same six hours.

Three ways to cheat a rule like this, and what stops them:

- **Know the price first.** The entry price is the first one published at least two seconds after the claw closes.
- **Wait for a better moment.** There is nothing to press. The program takes a price only from its own schedule on the rollup, once a second, and checks on chain that the schedule started it.
- **Stall when losing.** A drop that never gets an answer is refunded, so a losing player could have tried to run out the clock. While a prize hangs, that refund is out of reach. After 32 seconds, whatever grip is left becomes the odds of one VRF roll.

## Creativity

- **A trade you can see.** Most market games ask for up or down and pay a multiplier. Here the price is a physical force. You watch the thing you want rise and sink on it.
- **Two skills, one number.** Aim buys a better start, reading the market does the rest. They add up on one meter.
- **Prizes are positions.** A capsule is an amount of an asset. Its dollar value moves while it sits on the floor and after you win it.
- **The market moves the whole machine.** Between turns, a 0.03% move in SOL tilts the floor, and every prize slides.
- **Sealed capsules.** Four prizes are hidden inside a TEE, worth $0.35 to $20. While the cabinet is in play nobody can read one, and that includes our own key.
- **Face-offs.** Waiting for the claw? Stake a play against another player on 20 seconds of price. The winner takes both.

| | Up-or-down game | Online claw machine | **Claw Street** |
|---|---|---|---|
| What the market does | sets the payout at the end | nothing | **lifts or drops the prize, every second** |
| What decides the result | one price at one moment | settings you cannot see | **your aim and every price on the way** |
| What you win | a multiplier | a fixed prize | **a position you can hold or trade** |
| Who restocks it | not applicable | an operator | **the program, from VRF randomness** |

## Technical depth

- **A program that runs itself.** Each floor has three clocks on the rollup's scheduler: `tick_lift` and `tick_faceoffs` every second, `heartbeat` every five. A loss is settled inside the tick, with no player and no server involved. A win needs one more transaction, `land_lift`, which asks the VRF for the refill. The player's page sends it, or anyone else's. If the schedules ever stop, anyone can end a lift that ran out of time or return an overdue stake, but nobody can bring a price.
- **Fair by construction.** The cap on each step makes the grip a fair game between 0% and 100%. All math is integer, and Rust, TypeScript and Python versions agree on every step ever played.
- **It restocks itself.** The VRF callback that pays a winner also fills the empty slot, sized in dollars from the oracle. There is no restocking server.
- **It checks the vault before it promises.** A capsule reaches the floor only when the vault already covers every prize won and every prize on display.
- **Private and provable together.** Sealed contents stay private while every grab and every price step stays public.
- **Rules are data.** Aim odds, turn length and price live in each cabinet's config account. The Pit opened with no program upgrade.
- **Tested against the real network.** 46 Rust unit tests, [39 security checks](docs/INVARIANTS.md) and [17 face-off checks](docs/FACEOFFS.md) on devnet, and [five simulated attacks](docs/FORGED.md) on the sealed prizes.

### Two holes we found in our own design

**A player could have picked the price.** At first anyone could send `tick_lift`, in case the scheduler stopped. Then we measured the oracle account: it changes [about 19 times a second](docs/ARCHITECTURE.md#the-clock-is-the-only-way-in). Late in a lift, the usual spread inside one second is worth half the meter, so a bot that ticked at the right instants could have steered the result. Now a price counts only if the instruction before the tick is the scheduler's `Trigger` for the one schedule we created ([`clock.rs`](programs/claw-street/src/clock.rs)). A plain tick from anyone else moves nothing. One small gap is left: anyone may run a schedule that is already due, and ours stays due for [about 11 ms of every second](docs/ARCHITECTURE.md#the-clock-is-the-only-way-in) before the scheduler gets to it. None of the 187 lifts in the audit had a price from another sender.

**A sealed prize could have leaked.** A sealed prize is opened by the VRF callback, which checked the VRF's signature. But a *simulated* transaction can skip signature checks. Anyone could have simulated that callback with a forged signature and learned from what succeeded afterwards what a sealed capsule holds, without sending anything. Now the program also checks which program the runtime really started, and a caller cannot forge that ([the fix](https://github.com/LSUDOKO/claw-street/commit/0a1ce5a)). We kept the attack as a [test](tests/forged_callback.ts).

| Attempt | What happens |
|---|---|
| Forge the VRF's signature in a simulation | `Unauthorized`, and no sealed data comes back |
| Read the sealed account with a stranger's token, or with our own key | nothing comes back |
| Use another asset's price feed, or a look-alike account | `WrongFeed` |
| Cancel a losing lift for a refund, or start a second one | `VrfPending` |
| Send your own price ticks during a lift or a face-off | they land, and nothing moves |
| Land a prize that is still hanging | `NothingToLift` |
| Take someone else's prize with your own profile | `NotYourTurn` |
| Trade more than you hold, or another player's winnings | `NothingToTrade`, `SessionKeyNotAllowed` |
| Cash out with a stolen session key | refused, only the wallet can |

## What this shows about Solana

**Take the rollup away and this game cannot exist.** One lift needs an oracle price, a state change and a check for the end every single second, for everyone to see, at no cost to the player. Then it has to settle real tokens on Solana.

| What the player feels | What makes it possible |
|---|---|
| The prize rises and falls with the live price | The rollup's **scheduler** reading the **Pricing Oracle** every second, inside the program |
| The claw follows your hand, with no popups and no fees | **Ephemeral Rollup** transactions signed by a session key, confirmed in 359 ms in the median against 1,744 ms on Solana devnet ([timed the same way](docs/LATENCY.md)) |
| Prizes nobody can peek into | A private permission inside the **TEE** rollup |
| New prizes nobody can steer | **VRF** randomness in the callback that pays the winner |
| Winnings reach the wallet with one signature | Commit, undelegate and a **Magic Action** payout on Solana |

| MagicBlock piece | What Claw Street does with it | Code |
|---|---|---|
| **Ephemeral Rollup** | Holds the shared cabinet and every session: moves, lifts, trades | [`play.rs`](programs/claw-street/src/instructions/play.rs), [`lift.rs`](programs/claw-street/src/instructions/lift.rs) |
| **Scheduler** | Feeds every lift its prices, settles losses, runs face-offs, tilts the floor | [`lift.rs`](programs/claw-street/src/instructions/lift.rs), [`faceoff.rs`](programs/claw-street/src/instructions/faceoff.rs), [`auto.rs`](programs/claw-street/src/instructions/auto.rs) |
| **Pricing Oracle** | Moves the grip, sizes prizes, prices trades | [`market.rs`](programs/claw-street/src/market.rs) |
| **VRF** | Draws every new capsule, and settles a lift that ran out of time | [`play.rs`](programs/claw-street/src/instructions/play.rs), [`stock.rs`](programs/claw-street/src/instructions/stock.rs) |
| **Private rollup (TEE)** | Hides the contents of sealed capsules | [`admin.rs`](programs/claw-street/src/instructions/admin.rs) |
| **Magic Actions** | Pays every prize inside the settlement transaction | [`auto.rs`](programs/claw-street/src/instructions/auto.rs) |

```mermaid
sequenceDiagram
  participant You
  participant Cabinet as Cabinet (rollup)
  participant Clock as Scheduler
  participant Oracle
  participant VRF
  participant Solana
  You->>Cabinet: move_claw, many times
  You->>Cabinet: lift_claw (LONG SOL)
  loop every second, at most 32
    Clock->>Cabinet: tick_lift
    Oracle-->>Cabinet: new price
    Note over Cabinet: grip moves
  end
  Note over Cabinet: 0%: capsule falls inside the tick
  You->>Cabinet: 100%: land_lift (anyone may send it)
  Cabinet->>VRF: request randomness
  VRF-->>Cabinet: pay the winner, refill the slot
  You->>Cabinet: cash_out_and_settle, one signature
  Cabinet->>Solana: commit, undelegate, pay every prize
```

Accounts, formulas, solvency and known limits: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Check it yourself

Every figure comes from a saved run. The audit, the second verifier, the odds and the forged attacks need no key.

| Question | Result | Run it again |
|---|---|---|
| Does every past game recompute? | **187 lifts with 3,073 price steps, 78 older drops, 24 face-offs and 19 trades** all match, out of 73,635 transactions read ([audit](docs/AUDIT.md)) | `npm run audit` |
| Does code that shares nothing with ours agree? | Yes. A second verifier in plain Python decodes the events by hand | `python3 scripts/verify.py` |
| Could a game be missing? | No. The program numbers its turns, lifts and face-offs, and no number is missing | both verifiers |
| Would the audit notice a wrong number? | Yes. Change six numbers and it reports all six | `npm run audit -- --tamper` |
| Do the clocks run without us? | 57,020 lift and face-off ticks, never more than 3 seconds apart while they ran. On 22 December every schedule stopped once, for 12 to 13 minutes, and the lift and face-off clocks paused for under a minute while we upgraded the program. Nobody can use a stop to pick a price: a lift then goes to the VRF at the grip it has, and a face-off returns both stakes | `npm run audit -- --scan` |
| Can anyone read a sealed prize? | No: no token, a stranger's token and our own key all get nothing, while the same request reads the cabinet | **Proof** tab, *Try to read the sealed prizes* |
| What are the odds? | [ODDS.md](docs/ODDS.md), from public one-second prices | `npm run odds` |

`npm test` fails if a figure stops matching its saved run. We wrote both verifiers, so neither is an outside audit. Nearly all of these games were played by us, our test browsers and our robots.

## Face-offs and floors

**Face-off.** Pick a side and stake a play. When a rival takes the other side, the entry price comes two seconds later, so neither of you has seen it. Twenty seconds after that the price decides, and the winner holds both plays. Up to eight run side by side on each floor. If nobody is around, play the house: it wins ties and moves of 0.01% or less, which left a side winning 38% to 42% of the time in [six hours of real prices](docs/ODDS.md#face-offs).

| A rival's offer | Twenty seconds, one price |
|---|---|
| <img src="assets/screenshots/faceoff-offer.jpg" width="230" alt="The face-off panel on a phone: another player is long SOL and the button says Go short"> | <img src="assets/screenshots/faceoff-live.jpg" width="230" alt="A live face-off with 10 seconds left"> |

**Three floors, one program.** Each has its own vault, queue, sealed capsules and clocks. If someone is at your machine, the app points you to a free one.

| | [Floor 1](https://claw-street.adoranto737.workers.dev) and [Floor 2](https://claw-street.adoranto737.workers.dev/?floor=2) | [The Pit](https://claw-street.adoranto737.workers.dev/?floor=3) |
|---|---|---|
| Starting grip, dead centre to edge | 80% to 25% | **40% to 10%** |
| Time to aim | 25 seconds | 60 seconds |
| Price of a play | 1 dUSDC | 0.6 dUSDC |
| Who does the work | your hands and the market | **mostly the market** |

**What a play returns.** Open capsules hold $0.50 to $0.95, sealed ones $1.01 on average. Good aim, 15% off centre, returns 52% of the price of a play on an open capsule and 72% on a sealed one, before any skill at reading the market. The rest and a 0.5% trading spread fund the vault ([table](docs/ODDS.md#what-a-play-returns)).

## What it cannot promise

- **It is a demo.** Devnet, demo tokens, no outside audit, no mainnet.
- **The lift is new.** The version at the hackathon deadline is tagged [`blitz-v11-submission`](https://github.com/LSUDOKO/claw-street/tree/blitz-v11-submission). In it a trade moved the grip by up to 15 points and a VRF roll decided. Face-offs, the audit and the lift came after it, on the same day.
- **One player per claw.** A lift lasts about ten seconds, so the line moves, but it is a line. Three floors and the face-offs are our answer for now.
- **We can still change it.** Our key can upgrade the program. It can also pull a cabinet back to Solana for recovery, which would publish the capsules sealed at that moment.
- **You trust MagicBlock** for the oracle price, for the TEE that keeps prizes sealed and for the scheduler. Our key started the schedules and could cancel them.
- **The landing is hidden.** The TEE hides the transaction that delivers a prize, because it opens the sealed account. For a lift at 100% nothing is left to decide by then. The rare lift that ran out of time is decided there, and its result shows on the cabinet.

More: [known limits](docs/ARCHITECTURE.md#known-limits).

## Deployed on Solana devnet

| What | Address |
|---|---|
| **Claw Street program** (Rust, Anchor 1.0.2) | [`8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF`](https://explorer.solana.com/address/8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF?cluster=devnet) |
| Floor 1 cabinet | [`HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`](https://explorer.solana.com/address/HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o?cluster=devnet) |
| Floor 2 cabinet | [`9VBXrPsYRP7wjsHzSU8rFmBAgdhafp62fG433a2YT9Jn`](https://explorer.solana.com/address/9VBXrPsYRP7wjsHzSU8rFmBAgdhafp62fG433a2YT9Jn?cluster=devnet) |
| The Pit cabinet | [`25Zpr5AbQtaysvQMJjN94SnDUDwqF9hEF8n3TTJcKDM8`](https://explorer.solana.com/address/25Zpr5AbQtaysvQMJjN94SnDUDwqF9hEF8n3TTJcKDM8?cluster=devnet) |
| Floor 1 config | [`EsV6XGivNB7sKYJ9DLuKmQZnXQ8jZiVEUMnZ989euSpg`](https://explorer.solana.com/address/EsV6XGivNB7sKYJ9DLuKmQZnXQ8jZiVEUMnZ989euSpg?cluster=devnet) |
| Floor 1 dark pool (sealed prizes) | [`73W53oHtr7CExzcJNoMYsW4DZkMaEdxLWKL8EbBcZiBk`](https://explorer.solana.com/address/73W53oHtr7CExzcJNoMYsW4DZkMaEdxLWKL8EbBcZiBk?cluster=devnet) |
| Floor 1 prize vault | [`CpMrSPVf4s1zR9pxKCj4bWcCDJa2xao6HUYrX81S2DZo`](https://explorer.solana.com/address/CpMrSPVf4s1zR9pxKCj4bWcCDJa2xao6HUYrX81S2DZo?cluster=devnet) |
| Lift accounts | [Floor 1](https://explorer.solana.com/address/F65PzAVUQ8PcgJ6Y1EquokmdmNfKyisJAXavAmr5ePdS?cluster=devnet) · [Floor 2](https://explorer.solana.com/address/5ydk3EWdFJwjg3Nq3CXeCD8m3CrpBLeLo6D5GK2gMa7s?cluster=devnet) · [The Pit](https://explorer.solana.com/address/BnKN86TF8rnbxvdm6Q3A494rizPAikdRoko9z8nGbanH?cluster=devnet) |
| Face-off arenas | [Floor 1](https://explorer.solana.com/address/6K8WeZb6PRgvcY9cU5nmuZp9EALCFiC6V1dKrNExXjnK?cluster=devnet) · [Floor 2](https://explorer.solana.com/address/9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW?cluster=devnet) · [The Pit](https://explorer.solana.com/address/5A8sQm4wYLBbaFsPC7gKcunuPMGneDiaxRCBnDaaGVWD?cluster=devnet) |
| Prize mints | [dSOL](https://explorer.solana.com/address/74Gxcttw1a6r1LFg49aRqcZDuzd3VpXfXH5ssB5eP4sv?cluster=devnet) · [dBTC](https://explorer.solana.com/address/4KKkJnGmiKebGM5ucaJJrbzpwR1mjmz92dx46S7ZeNhN?cluster=devnet) · [dETH](https://explorer.solana.com/address/4TTEaERWb3rWWgsxXVyXBtzsbcpupMxr4CKk5v8ivhj1?cluster=devnet) · [dUSDC](https://explorer.solana.com/address/8SFWySiVtr7SpXJ4nJiekkzezySCJHwxjpM1AhiRPrft?cluster=devnet) |

The cabinet [delegated to the MagicBlock rollup](https://explorer.solana.com/tx/2avjwJ3J14v5RKJmxDELzoVLfcaNCzp5e9N2GSBrQP2gZErNQdEJWYWfNdRhaYQffNxbn9qMFwKWh2GagSKSh7LJ?cluster=devnet), and a session [returning to Solana and paying its prizes in the same transaction](https://explorer.solana.com/tx/22btMdofP8KUJGJ6PY9PusnPmvHoSWK2bZxXsvP7Y1UjMpvBVAJZhHRNMJNKpq91jXhzow6cPGw1smvsBvRUuuH1?cluster=devnet).

## Quickstart

```bash
git clone https://github.com/LSUDOKO/claw-street && cd claw-street
npm ci && npm test                 # shared math vectors, and every README figure
cargo test -p claw-street --lib    # program unit tests
npm run audit                      # recompute every game from public transactions
python3 scripts/verify.py          # the same, with code that shares nothing
npm run odds                       # replay the lift rule on real prices

cd app && npm ci && npm run dev    # web app against the live devnet cabinet
```

Play whole rounds from the terminal with your own funded devnet key: `WALLET=keys/me.json npm run round`.

To run your own cabinet, build with `cargo build-sbf --arch v3`, deploy, then `npm run setup && npm run export && npm run arena && npm run lift`. `CABINET_ID` picks the floor.

| Path | What it holds |
|---|---|
| [`programs/claw-street`](programs/claw-street/src) | Anchor program: turns, lifts, face-offs, stock, trade, settlement |
| [`app`](app/src) | Next.js app with the 3D cabinet, plus a small Cloudflare Worker for guest funding |
| [`scripts`](scripts) | Setup, real rounds, robots, odds, the audit and the second verifier |
| [`tests`](tests) | Security checks that run on devnet |
| [`JUDGES.md`](JUDGES.md) | Every claim mapped to code and a command |
| [`docs`](docs) | [Architecture](docs/ARCHITECTURE.md), [audit](docs/AUDIT.md), [odds](docs/ODDS.md), [rounds](docs/ROUNDS.md), [security](docs/INVARIANTS.md), [forged attacks](docs/FORGED.md), [face-offs](docs/FACEOFFS.md), [latency](docs/LATENCY.md) |

Built with Rust and Anchor 1.0.2, `ephemeral-rollups-sdk` 0.18, Next.js 15, React 19 and three.js. CoinGecko supplies the 24-hour change on the price tape and never affects a result.

## License

[Apache-2.0](LICENSE)
