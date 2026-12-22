use crate::constants::*;
use anchor_lang::prelude::*;

/// L1, never delegated. Cabinet parameters + mint registry + claimed totals.
#[account]
#[derive(InitSpace)]
pub struct CabinetConfig {
    pub authority: Pubkey,
    pub cabinet_id: u8,
    pub bump: u8,
    pub vault_bump: u8,
    /// ER validator the cabinet is delegated to (TEE validator for the sealed dark pool).
    pub validator: Pubkey,
    /// Credit price in base units of mints[0] (dUSDC).
    pub play_price: u64,
    pub turn_secs: u16,
    pub grip_max_bps: u16,
    pub grip_min_bps: u16,
    /// dUSDC, dSOL, dBTC, dETH. mints[0] is also the payment mint.
    pub mints: [Pubkey; NUM_MINTS],
    /// Monotonic total paid out on L1, per mint. Used in the solvency rule.
    pub total_claimed: [u64; NUM_MINTS],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug, PartialEq, Eq)]
pub struct Capsule {
    pub id: u16,
    pub x: i32,
    pub z: i32,
    pub radius: u16,
    pub active: bool,
    pub kind: u8,
    /// Index into config.mints. For sealed capsules this and `amount` stay 0 until revealed.
    pub mint_idx: u8,
    pub amount: u64,
    /// Micro-USD value when it was stocked (0 while sealed). The live value moves with the oracle.
    pub usd: u64,
    pub slip_count: u8,
}

/// The trade a lift hangs on. `asset == 0` means the drop was a plain roll.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct Call {
    pub asset: u8,
    /// +1 long, -1 short.
    pub side: i8,
    /// Oracle price the trade started from (USD x 1e8).
    pub entry: u64,
    pub opened_at: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct BoardEntry {
    pub player: Pubkey,
    /// Micro-USD value of every prize at the moment it was grabbed.
    pub won_usd: u64,
    pub wins: u32,
    /// Best market call that ended in a grab, in ppm.
    pub best_ppm: i32,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct LastResult {
    pub round: u64,
    pub player: Pubkey,
    pub capsule_id: u16,
    pub kind: u8,
    pub claw_x: i32,
    pub claw_z: i32,
    pub align_err_bps: u16,
    /// Final grip: aim plus what the market added or took.
    pub grip_bps: u16,
    pub boost_bps: i16,
    pub call: Call,
    /// Oracle price at the drop and the raw move since the call's entry.
    pub exit: u64,
    pub move_ppm: i32,
    pub roll_bps: u16,
    pub outcome: u8,
    pub mint_idx: u8,
    pub amount: u64,
    pub usd: u64,
    pub tier: u8,
    pub ts: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct WinRecord {
    pub player: Pubkey,
    pub mint_idx: u8,
    pub amount: u64,
    pub usd: u64,
    pub kind: u8,
    pub ts: i64,
}

/// Delegated to the ER. Everything here is public: claw, capsules, turn, call, queue, marks, board.
#[account]
#[derive(InitSpace)]
pub struct CabinetState {
    pub cabinet_id: u8,
    pub bump: u8,
    pub claw_x: i32,
    pub claw_z: i32,
    /// Last client move sequence number (makes otherwise identical move txs unique).
    pub move_seq: u32,
    pub capsules: [Capsule; MAX_CAPSULES],
    pub next_capsule_id: u16,
    /// Pubkey::default() when no turn is active.
    pub turn_owner: Pubkey,
    pub turn_started_at: i64,
    pub turn_expires_at: i64,
    pub round: u64,
    pub pending_vrf: bool,
    /// Incremented on every drop; the callback must echo it back.
    pub vrf_nonce: u64,
    pub drop_at: i64,
    pub drop_capsule: u8,
    pub drop_align_bps: u16,
    pub drop_boost_bps: i16,
    pub drop_ppm: i32,
    pub drop_exit: u64,
    pub call: Call,
    /// Oracle marks (USD x 1e8) taken at the last drop; they size refills and value wins.
    pub marks: [u64; NUM_MINTS],
    /// vault + claimed, per mint, as last seen by `sync_inventory`. Only ever grows.
    pub inventory: [u64; NUM_MINTS],
    /// SOL price at the last floor tilt.
    pub tilt_ref: u64,
    pub tilts: u64,
    pub queue: [Pubkey; QUEUE_LEN],
    pub q_head: u8,
    pub q_len: u8,
    /// Monotonic total won on the ER, per mint (claimed or not).
    pub total_won: [u64; NUM_MINTS],
    pub plays: u64,
    pub wins: u64,
    pub slips: u64,
    pub misses: u64,
    pub expired: u64,
    pub last: LastResult,
    pub recent_wins: [WinRecord; RECENT_WINS],
    pub recent_head: u8,
    pub board: [BoardEntry; BOARD_LEN],
}

impl CabinetState {
    pub fn active_count(&self) -> usize {
        self.capsules.iter().filter(|c| c.active).count()
    }
    pub fn queue_push(&mut self, k: Pubkey) -> bool {
        if self.q_len as usize >= QUEUE_LEN {
            return false;
        }
        let idx = (self.q_head as usize + self.q_len as usize) % QUEUE_LEN;
        self.queue[idx] = k;
        self.q_len += 1;
        true
    }
    pub fn queue_pop(&mut self) -> Option<Pubkey> {
        if self.q_len == 0 {
            return None;
        }
        let k = self.queue[self.q_head as usize];
        self.queue[self.q_head as usize] = Pubkey::default();
        self.q_head = ((self.q_head as usize + 1) % QUEUE_LEN) as u8;
        self.q_len -= 1;
        Some(k)
    }
    /// Take a waiting player out of the queue, keeping everyone else's order.
    pub fn queue_remove(&mut self, k: &Pubkey) -> bool {
        let mut found = false;
        for _ in 0..self.q_len {
            let next = self.queue_pop().unwrap_or_default();
            if next == *k && !found {
                found = true;
            } else {
                self.queue_push(next);
            }
        }
        found
    }
    pub fn has_turn(&self) -> bool {
        self.turn_owner != Pubkey::default()
    }
    /// End the current turn and start the next queued one (if any).
    pub fn advance(&mut self, now: i64, turn_secs: u16) {
        self.pending_vrf = false;
        self.call = Call::default();
        self.claw_x = CLAW_HOME_X;
        self.claw_z = CLAW_HOME_Z;
        match self.queue_pop() {
            Some(next) => {
                self.turn_owner = next;
                self.turn_started_at = now;
                self.turn_expires_at = now + turn_secs as i64;
                self.round += 1;
            }
            None => {
                self.turn_owner = Pubkey::default();
                self.turn_started_at = 0;
                self.turn_expires_at = 0;
            }
        }
    }
    /// Keep the board sorted by value won; a player holds at most one row.
    pub fn rank(&mut self, e: BoardEntry) {
        rank(&mut self.board, e)
    }
    /// Units of mint `m` promised to open capsules.
    pub fn open_liability(&self, m: usize) -> u64 {
        self.capsules.iter().filter(|c| c.active && c.kind == KIND_OPEN && c.mint_idx as usize == m).map(|c| c.amount).sum()
    }
    pub fn dark_count(&self) -> u64 {
        self.capsules.iter().filter(|c| c.active && c.kind == KIND_DARK).count() as u64
    }
    pub fn push_win(&mut self, w: WinRecord) {
        self.recent_wins[self.recent_head as usize] = w;
        self.recent_head = ((self.recent_head as usize + 1) % RECENT_WINS) as u8;
    }
}

fn rank(board: &mut [BoardEntry; BOARD_LEN], e: BoardEntry) {
    let at = board.iter().position(|b| b.player == e.player).unwrap_or(BOARD_LEN - 1);
    if board[at].player != e.player && board[at].won_usd >= e.won_usd {
        return;
    }
    board[at] = e;
    let mut i = at;
    while i > 0 && board[i - 1].won_usd < board[i].won_usd {
        board.swap(i - 1, i);
        i -= 1;
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct DarkEntry {
    pub set: bool,
    pub mint_idx: u8,
    pub amount: u64,
    pub tier: u8,
}

/// Delegated to the TEE ER with a private EphemeralPermission (no members): nobody can read it
/// through the RPC, only program instructions executing inside the TEE.
/// entries[i] belongs to cabinet.capsules[i] when that capsule is a dark-pool capsule.
#[account]
#[derive(InitSpace)]
pub struct DarkPool {
    pub cabinet_id: u8,
    pub bump: u8,
    pub sealed: bool,
    pub entries: [DarkEntry; MAX_CAPSULES],
}

/// L1 home; delegated to the ER while the player is playing, undelegated to cash out.
#[account]
#[derive(InitSpace)]
pub struct PlayerProfile {
    pub authority: Pubkey,
    /// Profiles are per cabinet: credits and pending prizes belong to one cabinet's mints and vault.
    pub cabinet_id: u8,
    pub bump: u8,
    pub credits: u32,
    pub plays: u32,
    pub wins: u32,
    /// Scoped session key: may play and trade, never cash out.
    pub session_key: Pubkey,
    pub session_expires_at: i64,
    pub in_queue: bool,
    /// Won but not yet claimed on L1, per mint index.
    pub pending: [u64; NUM_MINTS],
    pub faucet_last: i64,
    pub last_round: u64,
    pub won_usd: u64,
    pub best_ppm: i32,
    pub trades: u32,
}

/// The capsule hanging from the claw. One per cabinet, public, delegated to the ER.
#[account]
#[derive(Default, InitSpace)]
pub struct Lift {
    pub cabinet_id: u8,
    pub bump: u8,
    pub status: u8,
    pub asset: u8,
    /// +1 long, -1 short.
    pub side: i8,
    /// The drop this lift belongs to (`CabinetState::vrf_nonce`).
    pub nonce: u64,
    pub opened_at: i64,
    pub entry: u64,
    pub entry_at: i64,
    /// Last price used, and when the oracle published it.
    pub price: u64,
    pub price_at: i64,
    /// Grip from aim, and grip now, in millionths.
    pub start: u32,
    pub grip: u32,
    pub steps: u32,
}

/// One face-off. `at` is when it was opened, then matched, then the publish time of its entry price.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace, Debug)]
pub struct FaceOff {
    pub id: u32,
    pub status: u8,
    pub asset: u8,
    /// Side of `a`: +1 long, -1 short. `b` holds the other one.
    pub side: i8,
    pub house: bool,
    pub a: Pubkey,
    pub b: Pubkey,
    pub at: i64,
    pub entry: u64,
    pub exit: u64,
    pub move_ppm: i32,
    pub outcome: u8,
    /// Plays not yet paid to each side.
    pub owed_a: u8,
    pub owed_b: u8,
    pub done_at: i64,
}

/// Delegated to the ER, public, one per cabinet.
#[account]
#[derive(InitSpace)]
pub struct Arena {
    pub cabinet_id: u8,
    pub bump: u8,
    pub next_id: u32,
    pub slots: [FaceOff; FACEOFF_SLOTS],
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaving_the_queue_keeps_everyone_elses_order() {
        let mut cab: CabinetState = AnchorDeserialize::deserialize(&mut &vec![0u8; CabinetState::INIT_SPACE][..]).unwrap();
        let k = |n: u8| Pubkey::new_from_array([n; 32]);
        cab.q_head = QUEUE_LEN as u8 - 2; // wraps around the ring
        (1..=5).for_each(|n| assert!(cab.queue_push(k(n))));
        assert!(cab.queue_remove(&k(3)));
        assert!(!cab.queue_remove(&k(3)));
        assert_eq!((0..4).map(|_| cab.queue_pop().unwrap()).collect::<Vec<_>>(), [k(1), k(2), k(4), k(5)]);
        assert_eq!(cab.queue_pop(), None);
    }

    #[test]
    fn board_stays_sorted_and_unique() {
        let mut board = [BoardEntry::default(); BOARD_LEN];
        let k = |n: u8| Pubkey::new_from_array([n; 32]);
        for n in 1..=10u8 {
            rank(&mut board, BoardEntry { player: k(n), won_usd: n as u64 * 10, wins: 1, best_ppm: 0 });
        }
        rank(&mut board, BoardEntry { player: k(5), won_usd: 500, wins: 2, best_ppm: 0 });
        assert_eq!(board[0].player, k(5));
        assert!(board.windows(2).all(|w| w[0].won_usd >= w[1].won_usd));
        assert_eq!(board.iter().filter(|b| b.player == k(5)).count(), 1);
        assert!(!board.iter().any(|b| b.player == k(1)));
    }
}
