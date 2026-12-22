# Latency (devnet)

Run 2026-12-22T11:52:02.165Z with `npm run latency`, from one ordinary internet connection. Each figure is the time from sending a transaction to seeing it confirmed, network round trips included. Both sides use the same method.

| Where | Sent | Fastest | Median | 9 in 10 under | Slowest | Fee |
|---|---|---|---|---|---|---|
| MagicBlock rollup, a real program call | 40 | 229 ms | 359 ms | 468 ms | 634 ms | none, from a key that never held SOL |
| Solana devnet, an empty transfer | 15 | 1121 ms | 1744 ms | 2543 ms | 2937 ms | 5,000 lamports |

Endpoints: https://devnet-tee.magicblock.app and https://rpc.magicblock.app/devnet. A bare request that does nothing takes 195 ms to the first and 450 ms to the second, and each sample needs at least two of them.
