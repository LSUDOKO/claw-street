# Face-off checks (devnet)

Run 2026-12-22T10:11:00.050Z with `CABINET_ID=2 npx tsx tests/faceoff.ts` on arena `9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW`. 16 passed, 0 failed.
The test never sends a tick. The rollup's scheduler recorded every entry and exit price below.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Opening a face-off stakes one play | pass | 4 to 3 | [5MHW2VJv…](https://explorer.solana.com/tx/5MHW2VJv7Y6ajd8x7eXmABT1tiCddoTXEWAvjYrMeoeyvQLTgytLDjJicL5J6zevoCqbiTuD88b1T6AbXh6kGK6v?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A player cannot join their own face-off | pass | rejected with FaceOffBusy |  |
| A player cannot hold two face-offs at once | pass | rejected with FaceOffBusy |  |
| A rival cannot cancel somebody else's offer | pass | rejected with FaceOffGone |  |
| Cancelling an offer returns the play at once | pass |  | [UFwF9P51…](https://explorer.solana.com/tx/UFwF9P51rjTn9ZYcBGBf9C45NtcekGvbmmuwEPhhj9ofsZiX2L4HLmtwEDaWU7sWrTbGZxLEdLarFYHHoe2SzZe?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A cancelled offer cannot be joined | pass | rejected with FaceOffGone |  |
| The entry price is unknown when the rival joins | pass | status matched, entry 0 | [4imVR6kC…](https://explorer.solana.com/tx/4imVR6kCfmMxhf8py1pLtuMobadyaDyRnRKDyPX93gDUDim3jFVZV39WFcBSqhHqEWwdV1RDir7iKTUfFTSKe5eM?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A matched face-off cannot be cancelled | pass | rejected with FaceOffGone |  |
| A running face-off pays nothing | pass | rejected with NothingToClaim |  |
| The scheduler recorded the entry after the delay | pass | published 2 s after the match |  |
| The oracle move alone picked the winner | pass | 57.2108 to 57.2153, 79 ppm, the long won |  |
| The winner holds both plays and none were created | pass | A 4 to 5, B 4 to 3 | [4YKMEs88…](https://explorer.solana.com/tx/4YKMEs88s8SGwL3pRgxjnHZ9u4FkD785Q1eEQvFhTZNqMs5RW3ZnunEgYFz4jDVjtpoa8sftmedJqGA1n2fh8xrL?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Winnings are paid once | pass | rejected with NothingToClaim |  |
| The loser cannot collect | pass | rejected with NothingToClaim |  |
| The house wins ties and moves of 100 ppm or less | pass | 57.2134 to 57.2211, 135 ppm | [5gK7Czea…](https://explorer.solana.com/tx/5gK7CzeaZKSb5urCuieWgLboygVUXhJxUHY3gnRHukXr2ur55hSxFXM6MdWaDokPnBYsWkqu9iaWEccqVTtxR138?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A face-off against the house pays two plays or none | pass | 5 to 6 |  |
