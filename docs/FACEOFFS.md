# Face-off checks (devnet)

Run 2026-12-22T13:02:09.151Z with `CABINET_ID=2 npx tsx tests/faceoff.ts` on arena `9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW`. 16 passed, 0 failed.
The test never sends a tick. The rollup's scheduler recorded every entry and exit price below.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Opening a face-off stakes one play | pass | 16 to 15 | [3D9VNrbK…](https://explorer.solana.com/tx/3D9VNrbKJpLfPkrqUPfuibwBARh1RjBrorqfd9c2CzpsLAvUkM2EyEYQpJgWeJw9x5pAJ1YJCzW6raXLAk8naqtV?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A player cannot join their own face-off | pass | rejected with FaceOffBusy |  |
| A player cannot hold two face-offs at once | pass | rejected with FaceOffBusy |  |
| A rival cannot cancel somebody else's offer | pass | rejected with FaceOffGone |  |
| Cancelling an offer returns the play at once | pass |  | [3RmRvytq…](https://explorer.solana.com/tx/3RmRvytqxixrkxrhV2YQL3K5wuLj19EFxRUmEvkucDRTxcf2XfovKCAPm2kCUfadBJhqTvyCADkbBDuVtiMTSJuD?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A cancelled offer cannot be joined | pass | rejected with FaceOffGone |  |
| The entry price is unknown when the rival joins | pass | status matched, entry 0 | [5VYxuFEY…](https://explorer.solana.com/tx/5VYxuFEYWVUboNJvjhATF9Wa3i6jsqM7PFX85V8MeQtkNHDNTtNKoaPHXAZAa76ofy7P6CYr6yBbmZxjSam4RxPa?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A matched face-off cannot be cancelled | pass | rejected with FaceOffGone |  |
| A running face-off pays nothing | pass | rejected with NothingToClaim |  |
| The scheduler recorded the entry after the delay | pass | published 2 s after the match |  |
| The oracle move alone picked the winner | pass | 57.2075 to 57.1929, -255 ppm, the short won |  |
| The winner holds both plays and none were created | pass | A 16 to 15, B 15 to 16 | [2kWVnvPN…](https://explorer.solana.com/tx/2kWVnvPNR9t7BMW1qmdzSb9e1jRiKCXYUeVL8HbXVTztzTMEAQzi258xjFoD4r2iJG6KeT2X5fDDdxjngqZAaybu?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Winnings are paid once | pass | rejected with NothingToClaim |  |
| The loser cannot collect | pass | rejected with NothingToClaim |  |
| The house wins ties and moves of 100 ppm or less | pass | 57.1714 to 57.1971, 450 ppm | [3LGQRu9R…](https://explorer.solana.com/tx/3LGQRu9RMPA6uTPmxY1wYVQtpp4xxT18JX8JjaKLf9ewGvTRfGMJ4466G7c3YVM6j9msheTogYE1vWkkZohcu6oU?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A face-off against the house pays two plays or none | pass | 15 to 16 |  |
