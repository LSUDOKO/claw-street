# Face-off checks (devnet)

Run 2026-12-22T14:08:38.822Z with `CABINET_ID=2 npx tsx tests/faceoff.ts` on arena `9uj1Vr7RgbcRje4sUUDaYDcHoehc2bXM6mx4orwJuXFW`. 17 passed, 0 failed.
The test never sends a tick. The rollup's scheduler recorded every entry and exit price below.

| Check | Result | Detail | Tx |
|---|---|---|---|
| Opening a face-off stakes one play | pass | 20 to 19 | [4DTJhMvZ…](https://explorer.solana.com/tx/4DTJhMvZZKAs8evgQCekfeKb1oVreE2KHmzLpheUuFfHRyeKRfiodWVG5bqTs77yRwCjNNW3k4MQZvMy4qcG2nFB?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A player cannot join their own face-off | pass | rejected with FaceOffBusy |  |
| A player cannot hold two face-offs at once | pass | rejected with FaceOffBusy |  |
| A rival cannot cancel somebody else's offer | pass | rejected with FaceOffGone |  |
| Cancelling an offer returns the play at once | pass |  | [XZNmXsc4…](https://explorer.solana.com/tx/XZNmXsc4gYX3dRPo86uTHXmEiZ8AvVeH88pkF3Q5F9SiCZBUpG35sC2xx1v9sQaHE7wmGQ6puM4vmtq1R1FQ3B9?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A cancelled offer cannot be joined | pass | rejected with FaceOffGone |  |
| The entry price is unknown when the rival joins | pass | status matched, entry 0 | [4hDRioyq…](https://explorer.solana.com/tx/4hDRioyqGn7B5DYoy9eWDTKTUhmUybWBWEoeFvTnDR5EeTKEQcqtNhqjMeKy6JxkbdEnneKdSAzKAmiq7JyXK1cp?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A matched face-off cannot be cancelled | pass | rejected with FaceOffGone |  |
| A running face-off pays nothing | pass | rejected with NothingToClaim |  |
| A player's own ticks never bring a price into a face-off | pass | 9 ticks landed, 0 counted | [31Z2fjKk…](https://explorer.solana.com/tx/31Z2fjKkEAucLmzcXojtjNQKvVMJ75YEMnLEdsxuJNA1AMigt6kYQVf82ZLZZMbkMHPTNedMTHs3NTr9QRAPbgy6?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| The scheduler recorded the entry after the delay | pass | published 2 s after the match |  |
| The oracle move alone picked the winner | pass | 57.4741 to 57.4698, -75 ppm, the short won |  |
| The winner holds both plays and none were created | pass | A 20 to 19, B 20 to 21 | [5K2R7C2s…](https://explorer.solana.com/tx/5K2R7C2stbvi1vGnEqnb2pDvLxYdXHQrEc9JocDnt8WS2YL4gaBHDWUkvNgHtg5ZUNZKw3xsKStqLBoCTbRLfzeA?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Winnings are paid once | pass | rejected with NothingToClaim |  |
| The loser cannot collect | pass | rejected with NothingToClaim |  |
| The house wins ties and moves of 100 ppm or less | pass | 57.4725 to 57.4805, 139 ppm | [35MYe6Hq…](https://explorer.solana.com/tx/35MYe6HqAGvzy3hptmDaWKB8rd3yomkCcGDfu8ZQx8b4G97APpGos1UAVqFp9V4xViFXzJjNhkaZBrdXqGi9oDrt?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| A face-off against the house pays two plays or none | pass | 19 to 20 |  |
