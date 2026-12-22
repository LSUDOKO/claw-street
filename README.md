<p align="center">
  <img src="assets/brand/logo.png" alt="Claw Street logo" width="260">
</p>

<p align="center"><b>A claw machine where your trade powers the claw, live on Solana.</b><br>
Call the market. Work the claw. Own what you grab.</p>

<p align="center">
  <a href="https://claw-street.adoranto737.workers.dev"><b>Play now</b></a> ·
  <a href="#see-it-work"><b>See it work</b></a> ·
  <a href="JUDGES.md"><b>Judges' guide</b></a> ·
  <a href="docs/ARCHITECTURE.md"><b>Architecture</b></a> ·
  <a href="docs/ROUNDS.md"><b>Real rounds on chain</b></a>
</p>

<p align="center">
  <a href="https://github.com/LSUDOKO/claw-street/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LSUDOKO/claw-street/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-9945FF?logo=solana&logoColor=white">
  <img alt="MagicBlock" src="https://img.shields.io/badge/MagicBlock-Ephemeral%20Rollup-FF2EA6">
  <img alt="VRF" src="https://img.shields.io/badge/VRF-verifiable%20rolls-9BFF2E">
  <img alt="Anchor" src="https://img.shields.io/badge/Anchor-1.0.2-blue">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-black?logo=next.js">
  <img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-green">
</p>

![Claw Street: call the market, work the claw, own what you grab](assets/brand/banner.jpg)

## About

Go long or short on SOL, BTC or ETH. The call buys nothing: it is a prediction at the live oracle price. While you aim, the live price move becomes your grip. Drop at the right moment and the claw holds. The prize is a position you own: watch it move, trade it for something else, or send it to your wallet.

Waiting for the claw, or sure about the next 20 seconds? **Face off** against another player: opposite sides of the same price, one play each, and the winner takes both to the machine.

There are three live machines on Solana devnet, all run by the same program, and everyone at a machine shares it. Every call, step, drop and trade is a transaction, and the odds of each drop are fixed on chain before the random roll exists.

**Try it in a minute:** open [the site](https://claw-street.adoranto737.workers.dev) and press *Play as guest*. No wallet, no signup. Everything uses demo tokens with no real value.

## See it work

**One full round, then a trade and a cash-out.** Real devnet footage at phone size, sped up 2x and 2.5x.

| A full round | A trade, then the cash-out |
|---|---|
| <img src="assets/gifs/round.gif" width="300" alt="A round: LONG SOL, the price rises, the claw drops and holds an ETH capsule"> | <img src="assets/gifs/cashout.gif" width="300" alt="Selling half of the BTC position for dUSDC, then cashing out"> |

On the left, SOL rose 0.129% during the call, which added the full 15 points: aim 75% became a 90.4% grip, the roll was 11.8, and the claw held $0.75 of ETH ([the drop on chain](https://explorer.solana.com/tx/5TnfW5L6qfr6nWvXcsQZb9Jrkzu5aX2FeaYcbJJuKhoVqHKxfDDtsBz13ynkQgKP5hoR6g4ZJLF1KxdHbB69HFLT?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app)). On the right, half of a BTC position is sold for dUSDC, and one signature sends everything to the wallet.

| Title screen | Aiming with an open call | The result, recomputed |
|---|---|---|
| <img src="assets/screenshots/phone-title.jpg" width="230" alt="Title screen with live prices and counters"> | <img src="assets/screenshots/phone-aiming.jpg" width="230" alt="Aiming at a capsule while a LONG SOL call is open"> | <img src="assets/screenshots/phone-result.jpg" width="230" alt="Held: aim plus market equals grip, with the roll"> |

**On desktop: a LONG SOL call has just opened with the claw over a capsule worth $0.77.** The order slip on the left shows aim + market = grip, and the wall behind the prizes is the live chart. The move time under the clock is measured in this session.

<img src="assets/screenshots/aiming.jpg" width="820" alt="Desktop view while aiming, with the order slip, the cabinet and the leaderboard">

**Held.** Same turn, a moment later. Aim 60%, market +5.0, grip 64.8%, roll 10.6. The capsule's dSOL is now a position in the portfolio, and the Face-off panel is open for the next bet.

<img src="assets/screenshots/result.jpg" width="820" alt="A held capsule with its grip breakdown">

**Your actions leave receipts.** The Proof tab lists your latest transactions of this visit with explorer links, and the browser recomputes the drop from chain data.

<img src="assets/screenshots/proof.jpg" width="820" alt="The proof tab on Floor 2, with moves averaging 182 ms">

## How a turn works

1. **Call.** Pick an asset and a side. The program locks the oracle price on chain.
2. **Aim.** Move the claw. Every step is a gasless transaction signed by a session key.
3. **Time it.** Your open call gains or loses grip as the price moves, up to 15 points either way.
4. **Drop.** The program closes your call at the live price, adds the move to your aim, and asks the VRF for a roll. Roll under your grip and you hold the capsule.
5. **Own it.** The capsule's dSOL, dBTC or dETH is yours. Trade between assets at the oracle price, or cash out everything with one signature.

Holding on longer gives your call more room to run, but the clock is 25 seconds and the market can turn. Aim is skill, reading the market is judgement, and the last roll comes from the VRF, not from us.

**Does the market really matter in 25 seconds?** Yes, and it cuts both ways. We played eight rounds in a row, each holding the call for about ten seconds, and [published all of them](docs/ROUNDS.md): the call moved grip by 7 to 15 points every time, five times for the player and three times against. In round 37 it decided the result: the [roll was 82.5](https://explorer.solana.com/tx/4R8fFVyequFawe7RCyKQ2TirAGvpadFC8rYCeSpMWUHNzfmBqi52UAb238Kg5j3GnBoNNNXRUCbyNhBRKA9beoeC?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app), aim alone gave 80.0, and the call lifted grip to 87.1. After each drop, the result card shows the grip you needed without your call and says so when the call won or cost you the grab. For a longer sample, see [three hours of price moves](docs/MOVES.md) from Binance.

## Face-off: two players, one price

The claw takes one player at a time. A face-off needs no claw, so the whole floor can play at once, up to eight face-offs side by side.

| A rival's offer | Twenty seconds, one price |
|---|---|
| <img src="assets/screenshots/faceoff-offer.jpg" width="260" alt="The face-off panel on a phone: another player is long SOL and the button says Go short"> | <img src="assets/screenshots/faceoff-live.jpg" width="260" alt="A live face-off: SOL is down 0.022 percent, so the marker sits on the short player's side, with 10 seconds left"> |

1. **Stake a play.** Pick SOL, BTC or ETH and a side. Your offer stays open for up to two minutes.
2. **Someone takes the other side** and stakes a play too.
3. **The entry price comes two seconds later.** Neither player knows it when they commit, so a faster price feed gives no head start.
4. **Twenty seconds later the price decides.** No aim and no dice. The winner holds both plays, and a tie returns them.

In the match on the right, two guests played in two browsers on the public site. SOL fell 0.027%, and the short player went from 9 plays to 11.

- **Nobody holds the clock.** The rollup's scheduler records both prices, once a second, and the program has no instruction to cancel it. A price that arrives more than six seconds late voids the match and returns both stakes, so waiting for a better price does not work.
- **It costs the vault nothing.** Both stakes are plays that were already paid for. The winner's two are the ones the players put in.
- **Nobody around?** Take on the house. It wins ties and any move of 0.01% or less, and that is its whole edge. Over three hours of real prices, a side beat it [38% to 42% of the time](docs/MOVES.md#face-offs).

[Joining a face-off](https://explorer.solana.com/tx/4imVR6kCfmMxhf8py1pLtuMobadyaDyRnRKDyPX93gDUDim3jFVZV39WFcBSqhHqEWwdV1RDir7iKTUfFTSKe5eM?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) and [collecting both plays](https://explorer.solana.com/tx/4YKMEs88s8SGwL3pRgxjnHZ9u4FkD785Q1eEQvFhTZNqMs5RW3ZnunEgYFz4jDVjtpoa8sftmedJqGA1n2fh8xrL?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) on chain, from the [16 devnet checks](docs/FACEOFFS.md).

## Three floors, one program

The rules of a machine live in its config account, so new machines need no new code. Three are open now, so three claws can run at the same moment:

| | [Floor 1](https://claw-street.adoranto737.workers.dev) and [Floor 2](https://claw-street.adoranto737.workers.dev/?floor=2) | [The Pit](https://claw-street.adoranto737.workers.dev/?floor=3) |
|---|---|---|
| Best grip from aim alone | 80% | **40%** |
| Best grip with a right call | 95% | **55%** |
| Same aim with a wrong call | 65% | **25%** |
| Turn | 25 seconds | 60 seconds |
| Price of a play | 1 dUSDC | 0.6 dUSDC |
| Good for | learning the claw | **reading the market** |

These are the extremes, with the full 15 points added or taken away. In the Pit, reading the market right can give more than twice the chance of reading it wrong. In [simulation](docs/EV.md), the call changes 11% of Pit results and about 9% on the other floors. Each floor has its own vault, queue, sealed capsules and heartbeat. If someone is at your machine, the app points you to a free one.

We played [five Pit rounds in a row](docs/ROUNDS.md) and published them all, with the claw close to dead centre each time:

| Pit round | Call | Market | Grip | Roll | Result |
|---|---|---|---|---|---|
| 3 | long BTC | -15.0 | 25.0 | 80.2 | slipped |
| 4 | short ETH | -15.0 | 25.0 | 81.4 | slipped |
| 5 | long SOL | +10.4 | 50.4 | 79.7 | slipped |
| **6** | **short BTC** | **+13.6** | **53.6** | **41.4** | **held, only because of the call** |
| 7 | long ETH | +5.6 | 45.6 | 25.9 | held |

Round 6 is [on chain here](https://explorer.solana.com/tx/4QbWP4Lh27RJTULjC7VQzRNFTrNjR5QPS1qFWDwRgvQ4aGMr7SnRBinRuJNeiBH99ZRSG6JgzG6J1iMFFFoDJHYK?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app). Aim alone gave 40.0, so a roll of 41.4 would have slipped. Half of the next prize was then traded, and everything was [paid to the wallet on Solana](https://explorer.solana.com/tx/2ETKfVqA7d4QPPNdhq6HD6T3k2bjKG6zm2qF168kyoRY4m1Utwj2MnLk16Jc34VaVVZvLJeh5P1BUibVKXe2qHRc?cluster=devnet).

While you play, the drop button shows your live chance, and the line above the clock shows what your call has done to it, for example *38% to 43%*.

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
| Face-off arenas | [Floor 1](https://explorer.solana.com/address/6K8WeZb6PRgvcY9cU5nmuZp9EALCFiC6V1dKrNExXjnK?cluster=devnet) · [Floor 2](https://explorer.solana.com/address/9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW?cluster=devnet) · [The Pit](https://explorer.solana.com/address/5A8sQm4wYLBbaFsPC7gKcunuPMGneDiaxRCBnDaaGVWD?cluster=devnet) |
| Prize mints | [dSOL](https://explorer.solana.com/address/74Gxcttw1a6r1LFg49aRqcZDuzd3VpXfXH5ssB5eP4sv?cluster=devnet) · [dBTC](https://explorer.solana.com/address/4KKkJnGmiKebGM5ucaJJrbzpwR1mjmz92dx46S7ZeNhN?cluster=devnet) · [dETH](https://explorer.solana.com/address/4TTEaERWb3rWWgsxXVyXBtzsbcpupMxr4CKk5v8ivhj1?cluster=devnet) · [dUSDC](https://explorer.solana.com/address/8SFWySiVtr7SpXJ4nJiekkzezySCJHwxjpM1AhiRPrft?cluster=devnet) |

**Two transactions that prove the integration**

- The cabinet [delegated to the MagicBlock rollup](https://explorer.solana.com/tx/2avjwJ3J14v5RKJmxDELzoVLfcaNCzp5e9N2GSBrQP2gZErNQdEJWYWfNdRhaYQffNxbn9qMFwKWh2GagSKSh7LJ?cluster=devnet).
- A session [returning to Solana and paying two prizes in the same transaction](https://explorer.solana.com/tx/2M83R5rJX1NZBaNoUSrRi5yibJVLPcsHqL6ZDP7RMACya55Gqyzj6794oUs768XuRGdjEwpztJN45cmzTTh1yo6f?cluster=devnet).

## Creativity

- **A trade you play with your hands.** Most market games ask for up or down and pay a multiplier. Here the trade has no payout of its own. It changes the strength of a physical machine you are controlling at that moment.
- **The market moves the machine.** Between turns, a 0.03% move in SOL tilts the floor and the prizes slide. SOL up slides right, SOL down slides left.
- **Win your next turn from another player.** A face-off is a pure market read between two people, and what it pays is time at the claw.
- **Prizes are positions.** A capsule is an amount of an asset, so its dollar value changes while it sits on the floor and after you win it.
- **Dark-pool capsules.** Four capsules are sealed inside a TEE. Their contents stay hidden until someone wins one: the rollup refuses to show them to anyone who asks, our own key included.

| | Up-or-down prediction game | Online claw machine | **Claw Street** |
|---|---|---|---|
| What the market does | sets the payout | nothing | **changes your grip while you aim** |
| What decides the result | the price alone | settings you cannot see | **aim + timing + a VRF roll** |
| What you win | a multiplier | a fixed prize | **a position you can hold or trade** |
| Who restocks it | not applicable | an operator | **the program, from its own randomness** |

## Technical depth

- **Rules are data.** Aim odds, turn length and price are read from each cabinet's config account. The Pit was opened on a program that was already deployed, with no upgrade.
- **One drop, three jobs.** `drop_claw` verifies three live oracle feeds, turns the price move into grip, and requests randomness in a single rollup transaction.
- **The machine restocks itself.** The VRF callback that pays a winner also fills the empty slot, sized in dollars from the oracle prices taken at the drop. There is no restocking server.
- **It checks the vault before it promises.** A capsule reaches the floor only when the vault already covers every prize won and every prize on display.
- **A deadline, not a chosen moment.** A face-off uses the first oracle price recorded after its deadline. It checks the publish time, not only the clock, and one stale feed cannot stop matches on the other two. What is left to a fast player is [under a second](docs/ARCHITECTURE.md#face-offs).
- **Private and provable together.** Sealed contents stay private, while each drop stays publicly readable with its price, boost and nonce. A drop result is accepted only when the VRF program itself is the caller, so forging one in a simulation reveals nothing.
- **No server in the game loop.** The rollup's scheduler, set once per floor, ends idle turns and tilts the floor, and a second schedule runs the face-offs. Anyone can call the same instructions.
- **Tested against real infrastructure.** 38 Rust unit tests, a TypeScript port checked with the same vectors, [30 security checks](docs/INVARIANTS.md) and [16 face-off checks](docs/FACEOFFS.md) on devnet, plus a [test that attacks the sealed capsules](tests/forged_callback.ts) with forged signatures.

## What this shows about Solana

| What the player feels | What makes it possible |
|---|---|
| The claw follows your hand, with no popups and no fees | Ephemeral Rollup transactions signed by a session key. The app draws each step at once and the rollup confirms it. Moves averaged 181 to 639 ms in six test sessions on the public site, most of them under 400 |
| Grip follows the live market | Pricing Oracle feeds read by the program inside the rollup |
| A roll nobody can fake | VRF callback, back in 0.2 to 1.7 seconds over [ten timed rounds](docs/ROUNDS.md), half of them under 0.4 |
| Capsules nobody can peek into | A private permission inside the TEE rollup |
| Two strangers settle a bet on a 20-second price, with no referee | The scheduler reading the oracle every second inside the rollup, for free |
| The machine moves on its own | The rollup's scheduler calling a permissionless heartbeat |
| Winnings reach the wallet with one signature | Commit, undelegate and a Magic Action payout on Solana |

Take the rollup away and the game stops working. Reading prices, moving and rolling many times inside one short turn needs fast, free transactions on shared state that still settles to Solana.

## MagicBlock integration at a glance

| Piece | What Claw Street does with it | Code |
|---|---|---|
| **Ephemeral Rollup** | Holds the shared cabinet and every session: calls, moves, drops and trades | [`instructions/play.rs`](programs/claw-street/src/instructions/play.rs) |
| **VRF** | Decides every grip and draws every new capsule | [`play.rs`](programs/claw-street/src/instructions/play.rs), [`stock.rs`](programs/claw-street/src/instructions/stock.rs) |
| **Pricing Oracle** | Entry and exit of each call, prize sizing, trade prices | [`market.rs`](programs/claw-street/src/market.rs) |
| **Private rollup (TEE)** | Hides the contents of sealed capsules | [`admin.rs`](programs/claw-street/src/instructions/admin.rs) |
| **Scheduler** | Ends idle turns, tilts the floor, and records both prices of every face-off | [`auto.rs`](programs/claw-street/src/instructions/auto.rs), [`faceoff.rs`](programs/claw-street/src/instructions/faceoff.rs) |
| **Magic Actions** | Pays every prize inside the settlement transaction | [`auto.rs`](programs/claw-street/src/instructions/auto.rs) |

## Architecture

```mermaid
flowchart LR
  P["Player<br/>wallet or guest key"] -- "credits, session key, delegate" --> S["Solana devnet<br/>program and prize vault"]
  S -- "delegated accounts" --> ER["MagicBlock rollup<br/>live cabinet"]
  P -- "call, move, drop, trade" --> ER
  O["Pricing Oracle<br/>SOL, BTC, ETH"] --> ER
  ER -- "request a roll" --> V["VRF"]
  V -- "result and refill" --> ER
  C["Rollup scheduler"] -- "heartbeat, face-off prices" --> ER
  ER -- "settle and pay prizes" --> S
```

```mermaid
sequenceDiagram
  participant You
  participant Cabinet as Cabinet (rollup)
  participant VRF
  participant Solana
  You->>Cabinet: call_market (LONG SOL)
  Cabinet-->>You: entry price locked
  You->>Cabinet: move_claw, many times
  You->>Cabinet: drop_claw
  Note over Cabinet: aim + price move = grip, fixed now
  Cabinet->>VRF: request randomness
  VRF-->>Cabinet: roll, pay the winner, refill the slot
  You->>Cabinet: trade (optional)
  You->>Cabinet: cash_out_and_settle, one signature
  Cabinet->>Solana: commit, undelegate, pay every prize
```

Accounts, formulas, solvency and known limits: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## The economics

A play costs 1 dUSDC on Floors 1 and 2 and 0.6 in the Pit. Open capsules are filled with $0.50 to $0.95 of an asset. Sealed ones average about $1.01 and can hold $20 ([full odds](docs/EV.md#what-sealed-capsules-hold)).

| 100,000 simulated turns each | Floors 1 and 2: grabs | Return per dollar | The Pit: grabs | Return per dollar |
|---|---|---|---|---|
| Beginner, no call | 33.2% | 27.1% | 15.5% | 21.1% |
| Skilled aim, no call | 67.5% | 67.9% | 33.1% | 57.0% |
| Skilled aim, coin-flip call | 67.4% | 68.5% | 33.3% | 55.5% |
| Perfect aim, always-right call | 88.7% | 89.9% | 51.1% | 86.1% |

Guessing the market gains nothing. Reading it does.

The rest, plus a 0.5% trading spread, funds the vault. Method and full table: [docs/EV.md](docs/EV.md).

## Tech stack

| Layer | Tech |
|---|---|
| On-chain program | Rust, `anchor-lang` and `anchor-spl` 1.0.2, `ephemeral-rollups-sdk` 0.18 (delegation, VRF, access control, crank) |
| Web app | Next.js 15 static export, React 19, three.js cabinet, Tailwind 4, `@solana/web3.js`, `@coral-xyz/anchor`, Solana wallet adapter |
| Edge worker | Cloudflare Worker: guest wallet drip and cached market context |
| Scripts and tests | TypeScript with the same SDKs: setup, real rounds, payout simulation, devnet security checks |

CoinGecko supplies the 24-hour change and 7-day line on the price tape. It never affects a result: every price that matters comes from the on-chain oracle.

## Quickstart

```bash
git clone https://github.com/LSUDOKO/claw-street && cd claw-street
npm ci && npm test                 # shared math vectors
cargo test -p claw-street --lib    # program unit tests
npm run ev                         # payout simulation
npm run moves                      # real price moves over one call

cd app && npm ci && npm run dev    # web app against the live devnet cabinet
```

Play a full round from the terminal, with your own funded devnet key:

```bash
WALLET=keys/me.json npm run round
```

To deploy your own cabinet, build the program with `cargo build-sbf --arch v3`, deploy it, then run `npm run setup && npm run export && npm run arena`. `CABINET_ID` picks the floor, and its rules are at the top of [`setup_devnet.ts`](scripts/setup_devnet.ts).

## Repository

| Path | What it holds |
|---|---|
| [`programs/claw-street`](programs/claw-street/src) | Anchor program: market, turns, face-offs, stock, trade, settlement |
| [`app`](app/src) | Next.js app with the 3D cabinet, plus a small edge worker |
| [`scripts`](scripts) | Setup, round runner, heartbeat, payout simulation |
| [`tests`](tests) | Security checks that run on devnet |

| Doc | For |
|---|---|
| [JUDGES.md](JUDGES.md) | Every claim mapped to code and a command |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Accounts, turn flow, solvency, privacy, limits |
| [docs/INVARIANTS.md](docs/INVARIANTS.md) | Latest devnet security run |
| [docs/FACEOFFS.md](docs/FACEOFFS.md) | Latest devnet run of the face-off checks |
| [docs/ROUNDS.md](docs/ROUNDS.md) | Real rounds with explorer links |
| [docs/EV.md](docs/EV.md) | Payout simulation and sealed-capsule odds |
| [docs/MOVES.md](docs/MOVES.md) | How far prices move during a call |

## Status

Live on devnet with demo tokens. Not audited, not on mainnet, and no real money is involved. Known limits are listed in [the architecture notes](docs/ARCHITECTURE.md#known-limits).

The version at the hackathon deadline is tagged [`blitz-v11-submission`](https://github.com/LSUDOKO/claw-street/tree/blitz-v11-submission). Face-offs and leaving the line were added after it, on the same day.

## License

[Apache-2.0](LICENSE)
