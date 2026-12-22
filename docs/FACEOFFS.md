# Face-off checks (devnet)

Run 2026-12-22T12:14:55.269Z with `CABINET_ID=2 npx tsx tests/faceoff.ts` on arena `9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW`. 16 passed, 0 failed.
The test never sends a tick. The rollup's scheduler recorded every entry and exit price below.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Opening a face-off stakes one play | pass | 10 to 9 | [4n2aCMFv…](https://explorer.solana.com/tx/4n2aCMFvJLGA11eeCwDLCxEB1GxGzSydwHQrgnN9hvCBWLRJrecLg9p8h4k7Gfi8snPUeuUeF7qgrG7DffBLYZHb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A player cannot join their own face-off | pass | rejected with FaceOffBusy |  |
| A player cannot hold two face-offs at once | pass | rejected with FaceOffBusy |  |
| A rival cannot cancel somebody else's offer | pass | rejected with FaceOffGone |  |
| Cancelling an offer returns the play at once | pass |  | [pmUvYYBW…](https://explorer.solana.com/tx/pmUvYYBWHVAaRBqQzhuEpr8auSHa7NfX8uHt7VCL5Pt6zpDvujhRyDH2rJvfcB1waW7S4sRVC11b65wWrNh8xNG?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A cancelled offer cannot be joined | pass | rejected with FaceOffGone |  |
| The entry price is unknown when the rival joins | pass | status matched, entry 0 | [4c18TYPi…](https://explorer.solana.com/tx/4c18TYPi4QbjmnqmigX5SkWDNzzZtCQPjxi9gm2dWYsB8HydF6RMPqXsgVpnEeaGfZocHMcuC3JcVKFjiMqfadz5?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A matched face-off cannot be cancelled | pass | rejected with FaceOffGone |  |
| A running face-off pays nothing | pass | rejected with NothingToClaim |  |
| The scheduler recorded the entry after the delay | pass | published 3 s after the match |  |
| The oracle move alone picked the winner | pass | 57.3839 to 57.4083, 425 ppm, the long won |  |
| The winner holds both plays and none were created | pass | A 10 to 11, B 7 to 6 | [4x8izqUB…](https://explorer.solana.com/tx/4x8izqUBZKDWPLaPGDFvgR9UYdHdhtHXujvbSNunRr4vAsNXXKS6uuSBd1zLeFh1uexx8ZdEY29DQFT6wZWGy5jk?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Winnings are paid once | pass | rejected with NothingToClaim |  |
| The loser cannot collect | pass | rejected with NothingToClaim |  |
| The house wins ties and moves of 100 ppm or less | pass | 57.3994 to 57.3734, -453 ppm | [28ZhG9ud…](https://explorer.solana.com/tx/28ZhG9udwZy8MALP7TTJsDmn9DQ3upUCS53sG9p6Saf15eDJ4PJnYS36w9c1CjNjuzefHr3TA9h59rAU4pPuuQ7H?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A face-off against the house pays two plays or none | pass | 11 to 10 |  |
