# Claw Street

**Call the market. Work the claw. Own what you grab.**

Claw Street is a claw machine where your trade powers the claw. Go long or short on SOL, BTC or ETH, and while you aim, the live price move becomes your grip. Drop at the right moment and the claw holds. The prize is a position you own: watch it move, trade it for something else, or send it to your wallet.

**Play now:** https://claw-street.adoranto737.workers.dev (press *Play as guest*, no wallet needed)

Solana devnet · MagicBlock Ephemeral Rollup, VRF, Pricing Oracle, TEE privacy and Magic Actions · demo tokens with no real value

| | |
|---|---|
| Program | [`8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF`](https://explorer.solana.com/address/8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF?cluster=devnet) |
| Live cabinet | [`HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o`](https://explorer.solana.com/address/HqmqrfoxsXGCQMBTHiHFjyW1WkLaP784nRQsewB4iA1o?cluster=devnet) |
| Delegated to the rollup | [transaction](https://explorer.solana.com/tx/2avjwJ3J14v5RKJmxDELzoVLfcaNCzp5e9N2GSBrQP2gZErNQdEJWYWfNdRhaYQffNxbn9qMFwKWh2GagSKSh7LJ?cluster=devnet) |
| A prize paid out by Magic Action | [transaction](https://explorer.solana.com/tx/3fEh2ixHpuimJCHVDri1VciKmwGt5Hj3TJExNPkVjz5td4VYuYyT6scwg3bkKXT1hH3JmLYawTPyx4Vpg5KW6E4f?cluster=devnet) |
| Verify every claim | [JUDGES.md](JUDGES.md) |

## How a turn works

1. **Call.** Pick an asset and a side. The program locks the oracle price on chain.
2. **Aim.** Move the claw. Every step is a gasless transaction signed by a session key.
3. **Time it.** Your open call gains or loses grip as the price moves, up to 15 points either way.
4. **Drop.** The program closes your call at the live price, adds the move to your aim, and asks the VRF for a roll. Roll under your grip and you hold the capsule.
5. **Own it.** The capsule's dSOL, dBTC or dETH is yours. Trade between assets at the oracle price, or cash out everything with one signature.

Holding on longer gives your call more room to run, but the clock is 25 seconds and the market can turn. Aim is skill, timing is judgement, and the last roll is luck you can verify.

## Creativity

- **A trade you play with your hands.** Most market games ask for up or down and pay a multiplier. Here the trade has no payout of its own. It changes the strength of a physical machine you are controlling at that moment.
- **The market moves the machine.** Between turns, a 0.03% move in SOL tilts the floor and the prizes slide. SOL up slides right, SOL down slides left.
- **Prizes are positions.** A capsule is an amount of an asset, so its dollar value changes while it sits on the floor and after you win it.
- **Dark-pool capsules.** Four capsules are sealed inside a TEE. Their contents stay hidden until someone wins one: the rollup refuses to show them to anyone who asks, our own key included.

## Technical depth

- **One drop, three jobs.** `drop_claw` verifies three live oracle feeds, turns the price move into grip, and requests randomness in a single rollup transaction.
- **The machine restocks itself.** The VRF callback that pays a winner also fills the empty slot, sized in dollars from the oracle prices taken at the drop. There is no restocking server.
- **It cannot promise what it does not hold.** A capsule reaches the floor only when the vault already covers every prize won and every prize on display.
- **Private and provable together.** Sealed contents stay private, while each drop stays publicly readable with its price, boost and nonce. A drop result is accepted only when the VRF program itself is the caller, so forging one in a simulation reveals nothing.
- **No server in the game loop.** The rollup's scheduler ends idle turns and tilts the floor. Anyone can call the same instruction.
- **Tested against real infrastructure.** 31 Rust unit tests, a TypeScript port checked with the same vectors, and [28 security checks on devnet](docs/INVARIANTS.md), plus a [test that attacks the sealed capsules](tests/forged_callback.ts) with forged signatures.

Full design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Payout maths: [docs/EV.md](docs/EV.md).

## What this shows about Solana

| What the player feels | What makes it possible |
|---|---|
| The claw answers instantly, with no popups | Ephemeral Rollup transactions signed by a session key |
| Grip follows the live market | Pricing Oracle feeds read by the program inside the rollup |
| A roll nobody can fake | VRF callback, [normally back in under a second](docs/ROUNDS.md) |
| Capsules nobody can peek into | A private permission inside the TEE rollup |
| The machine moves on its own | The rollup's scheduler calling a permissionless heartbeat |
| Winnings reach the wallet with one signature | Commit, undelegate and a Magic Action payout on Solana |

Take the rollup away and the game stops working. Reading prices, moving and rolling many times inside a 25-second turn needs fast, free transactions on shared state that still settles to Solana.

## The economics

A play costs 1 dUSDC. Open capsules are filled with $0.50 to $0.95 of an asset. Sealed ones average about $1.01 and can hold $20. In [simulation](docs/EV.md) a skilled player gets back about 68 cents per dollar played, and a flawless one who always calls the market correctly gets back about 90. That margin and a 0.5% trading spread fund the vault.

## Run it

```bash
git clone https://github.com/LSUDOKO/claw-street && cd claw-street
npm ci && npm test                 # shared math vectors
cargo test -p claw-street --lib    # program unit tests
npm run ev                         # payout simulation

cd app && npm ci && npm run dev    # web app against the live devnet cabinet
```

Play a full round from the terminal, with your own funded devnet key:

```bash
WALLET=keys/me.json npm run round
```

To deploy your own cabinet, build the program with `cargo build-sbf --arch v3`, deploy it, then run `npm run setup && npm run export`.

## Repository

| Path | What it holds |
|---|---|
| `programs/claw-street` | Anchor program: market, turns, stock, trade, settlement |
| `app` | Next.js app with the 3D cabinet, plus a small edge worker |
| `scripts` | Setup, round runner, heartbeat, payout simulation |
| `tests/invariants.ts` | Security checks that run on devnet |

CoinGecko supplies the 24-hour change and 7-day line on the price tape. It never affects a result: every price that matters comes from the on-chain oracle.

## Status

Live on devnet with demo tokens. Not audited, not on mainnet, and no real money is involved. Known limits are listed in [the architecture notes](docs/ARCHITECTURE.md#known-limits).

Apache-2.0
