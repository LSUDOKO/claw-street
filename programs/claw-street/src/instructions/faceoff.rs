//! Face-off: two players take opposite sides of SOL, BTC or ETH and stake one play each. The oracle
//! alone decides, and the winner takes both plays to the claw. Up to `FACEOFF_SLOTS` run side by side
//! while somebody else holds the claw.
//!
//! Neither player picks a price. The entry is the first oracle price a tick sees that was published
//! `FACEOFF_DELAY_SECS` after the match; the exit, `FACEOFF_SECS` after the entry. The rollup
//! scheduler ticks every second; nobody can cancel it, and anyone can send the same tick.
//!
//! The stakes are plays that were already paid for, so a face-off adds nothing the vault must cover.
//! The one exception is a face-off against the house, which wins ties and small moves.
use super::play::authorize;
use crate::clock;
use crate::constants::*;
use crate::errors::ClawError;
use crate::events::*;
use crate::market;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use ephemeral_rollups_sdk::anchor::{commit, delegate};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::crank::{ScheduleCrankCpi, ScheduleTaskArgs};
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

impl FaceOff {
    fn finish(&mut self, now: i64, outcome: u8) {
        self.status = FACE_DONE;
        self.done_at = now;
        self.outcome = outcome;
        (self.owed_a, self.owed_b) = match outcome {
            FACE_A_WINS => (2, 0),
            FACE_B_WINS if self.house => (0, 0),
            FACE_B_WINS => (0, 2),
            _ => (1, (self.b != Pubkey::default()) as u8),
        };
    }

    /// Move the face-off forward with one oracle reading (price, publish time). Returns true if it changed.
    /// A mark that comes too late voids the face-off and both stakes go back: a late price is one
    /// somebody could have waited for.
    pub fn mark(&mut self, reading: Option<(u64, i64)>, now: i64) -> bool {
        let due = match self.status {
            FACE_OPEN => {
                if now > self.at + FACEOFF_OPEN_SECS {
                    self.finish(now, FACE_VOID);
                    return true;
                }
                return false;
            }
            FACE_MATCHED => self.at + FACEOFF_DELAY_SECS,
            FACE_LIVE => self.at + FACEOFF_SECS,
            _ => return false,
        };
        if now > due + FACEOFF_GRACE_SECS {
            self.finish(now, FACE_VOID);
            return true;
        }
        let Some((price, ts)) = reading else { return false };
        if now < due || ts < due {
            return false;
        }
        if self.status == FACE_MATCHED {
            self.entry = price;
            self.at = ts;
            self.status = FACE_LIVE;
            return true;
        }
        self.exit = price;
        self.move_ppm = market::move_ppm(self.entry, price);
        let for_a = self.side as i64 * self.move_ppm as i64;
        let outcome = if self.house {
            if for_a > FACEOFF_HOUSE_EDGE_PPM { FACE_A_WINS } else { FACE_B_WINS }
        } else {
            match (price as i128 - self.entry as i128) * self.side as i128 {
                d if d > 0 => FACE_A_WINS,
                d if d < 0 => FACE_B_WINS,
                _ => FACE_VOID,
            }
        };
        self.finish(now, outcome);
        true
    }

    /// Plays still owed to `k`, cleared as they are taken.
    pub fn take(&mut self, k: &Pubkey) -> u32 {
        let mut n = 0;
        if self.status == FACE_DONE {
            if self.a == *k {
                n += std::mem::take(&mut self.owed_a);
            }
            if self.b == *k {
                n += std::mem::take(&mut self.owed_b);
            }
        }
        n as u32
    }

    fn running(&self) -> bool {
        matches!(self.status, FACE_OPEN | FACE_MATCHED | FACE_LIVE)
    }
    /// Empty, paid out, or left unclaimed so long that it may no longer block the arena.
    fn reusable(&self, now: i64) -> bool {
        self.status == FACE_EMPTY
            || (self.status == FACE_DONE && (self.owed_a + self.owed_b == 0 || now > self.done_at + FACEOFF_KEEP_SECS))
    }
}

impl Arena {
    fn busy(&self, k: &Pubkey) -> bool {
        self.slots.iter().any(|s| s.running() && (s.a == *k || s.b == *k))
    }
    /// The free slot that finished longest ago, so recent results stay readable.
    fn free_slot(&self, now: i64) -> Option<usize> {
        (0..FACEOFF_SLOTS).filter(|&i| self.slots[i].reusable(now)).min_by_key(|&i| self.slots[i].done_at)
    }
}

// ───────────────────────── init_arena, delegate_arena (L1, authority) ─────────────────────────

pub fn init_arena(ctx: Context<InitArena>) -> Result<()> {
    let a = &mut ctx.accounts.arena;
    a.cabinet_id = ctx.accounts.config.cabinet_id;
    a.bump = ctx.bumps.arena;
    Ok(())
}

#[derive(Accounts)]
pub struct InitArena<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(init, payer = authority, space = 8 + Arena::INIT_SPACE, seeds = [SEED_ARENA, &[config.cabinet_id]], bump)]
    pub arena: Box<Account<'info, Arena>>,
    pub system_program: Program<'info, System>,
}

pub fn delegate_arena(ctx: Context<DelegateArena>) -> Result<()> {
    let id = ctx.accounts.config.cabinet_id;
    let validator = Some(ctx.accounts.config.validator);
    ctx.accounts.delegate_arena(&ctx.accounts.authority, &[SEED_ARENA, &[id]], DelegateConfig { validator, ..Default::default() })?;
    Ok(())
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateArena<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    /// CHECK: arena PDA, delegated to the ER
    #[account(mut, del, seeds = [SEED_ARENA, &[config.cabinet_id]], bump)]
    pub arena: UncheckedAccount<'info>,
}

/// Recovery path. Refused while a stake is in play or unpaid, so the authority cannot freeze one.
pub fn undelegate_arena(ctx: Context<UndelegateArena>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = &ctx.accounts;
    require!(a.arena.slots.iter().all(|s| s.reusable(now)), ClawError::FaceOffBusy);
    a.arena.exit(&crate::ID)?;
    MagicIntentBundleBuilder::new(
        a.authority.to_account_info(),
        a.magic_context.to_account_info(),
        a.magic_program.to_account_info(),
    )
    .commit_and_undelegate(&[a.arena.to_account_info()])
    .build_and_invoke()?;
    Ok(())
}

#[commit]
#[derive(Accounts)]
pub struct UndelegateArena<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_ARENA, &[config.cabinet_id]], bump = arena.bump)]
    pub arena: Box<Account<'info, Arena>>,
}

// ───────────────────────── open, join, cancel (ER, player or session key) ─────────────────────────

/// Stake a play on one side and wait for a rival, or take on the house at once.
pub fn open_faceoff(ctx: Context<PlayFaceOff>, asset: u8, side: i8, house: bool) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let (p, arena) = (&mut ctx.accounts.profile, &mut ctx.accounts.arena);
    authorize(p, &ctx.accounts.signer.key(), now)?;
    require!(side == 1 || side == -1, ClawError::InvalidParams);
    require!(asset as usize != CASH && (asset as usize) < NUM_MINTS, ClawError::InvalidParams);
    require!(!arena.busy(&p.authority), ClawError::FaceOffBusy);
    p.credits = p.credits.checked_sub(1).ok_or(ClawError::NoCredits)?;
    let i = arena.free_slot(now).ok_or(ClawError::NoFreeSlot)?;
    arena.next_id = arena.next_id.wrapping_add(1);
    arena.slots[i] = FaceOff {
        id: arena.next_id,
        status: if house { FACE_MATCHED } else { FACE_OPEN },
        asset,
        side,
        house,
        a: p.authority,
        at: now,
        ..Default::default()
    };
    emit!(FaceOffOpened { player: p.authority, id: arena.next_id, asset, side, house });
    Ok(())
}

/// Take the other side of an open face-off. `id` pins the one the player saw: slots are reused.
pub fn join_faceoff(ctx: Context<PlayFaceOff>, id: u32) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let (p, arena) = (&mut ctx.accounts.profile, &mut ctx.accounts.arena);
    authorize(p, &ctx.accounts.signer.key(), now)?;
    require!(!arena.busy(&p.authority), ClawError::FaceOffBusy);
    let s = arena.slots.iter_mut().find(|s| s.id == id && s.status == FACE_OPEN).ok_or(ClawError::FaceOffGone)?;
    require!(now <= s.at + FACEOFF_OPEN_SECS, ClawError::FaceOffGone);
    p.credits = p.credits.checked_sub(1).ok_or(ClawError::NoCredits)?;
    s.b = p.authority;
    s.at = now;
    s.status = FACE_MATCHED;
    emit!(FaceOffMatched { id, long: if s.side > 0 { s.a } else { s.b }, short: if s.side > 0 { s.b } else { s.a }, asset: s.asset });
    Ok(())
}

/// Withdraw a face-off nobody has joined. The stake goes straight back.
pub fn cancel_faceoff(ctx: Context<PlayFaceOff>, id: u32) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let (p, arena) = (&mut ctx.accounts.profile, &mut ctx.accounts.arena);
    authorize(p, &ctx.accounts.signer.key(), now)?;
    let s = arena.slots.iter_mut().find(|s| s.id == id && s.status == FACE_OPEN && s.a == p.authority).ok_or(ClawError::FaceOffGone)?;
    s.finish(now, FACE_VOID);
    p.credits = p.credits.checked_add(s.take(&p.authority)).ok_or(ClawError::Overflow)?;
    Ok(())
}

#[derive(Accounts)]
pub struct PlayFaceOff<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [SEED_PLAYER, &[profile.cabinet_id], profile.authority.as_ref()], bump = profile.bump, constraint = profile.cabinet_id == arena.cabinet_id @ ClawError::WrongCabinet)]
    pub profile: Box<Account<'info, PlayerProfile>>,
    #[account(mut, seeds = [SEED_ARENA, &[arena.cabinet_id]], bump = arena.bump)]
    pub arena: Box<Account<'info, Arena>>,
}

/// Pay `profile` every play its finished face-offs owe it. Permissionless: the plays can only go to
/// their owner, so a rival, a spectator or a script may send it.
pub fn claim_faceoff(ctx: Context<PlayFaceOff>) -> Result<()> {
    let (p, arena) = (&mut ctx.accounts.profile, &mut ctx.accounts.arena);
    let n: u32 = arena.slots.iter_mut().map(|s| s.take(&p.authority)).sum();
    require!(n > 0, ClawError::NothingToClaim);
    p.credits = p.credits.checked_add(n).ok_or(ClawError::Overflow)?;
    emit!(FaceOffPaid { player: p.authority, plays: n });
    Ok(())
}

// ───────────────────────── tick_faceoffs (ER, scheduler or anyone) ─────────────────────────

/// Record entries and exits that are due. A bad or stale feed skips its own face-offs only.
pub fn tick_faceoffs(ctx: Context<TickFaceOffs>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = ctx.accounts;
    // A tick from anyone else carries no price. It can only close an offer or a match that is overdue.
    let ours = clock::is_ours(&a.instructions, &a.config.authority, &a.arena.key());
    let feeds = [&a.sol_feed, &a.btc_feed, &a.eth_feed];
    let read: [_; 3] = std::array::from_fn(|i| if ours { market::read_feed(feeds[i], i + 1, now).ok() } else { None });
    for s in a.arena.slots.iter_mut().filter(|s| s.running()) {
        if s.mark(read[s.asset as usize - 1], now) {
            if s.status == FACE_LIVE {
                emit!(FaceOffStarted { id: s.id, asset: s.asset, entry: s.entry, entry_at: s.at });
            } else {
                emit!(FaceOffDone { id: s.id, asset: s.asset, entry: s.entry, exit: s.exit, move_ppm: s.move_ppm, outcome: s.outcome });
            }
        }
    }
    Ok(())
}

#[derive(Accounts)]
pub struct TickFaceOffs<'info> {
    #[account(seeds = [SEED_CONFIG, &[arena.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_ARENA, &[arena.cabinet_id]], bump = arena.bump)]
    pub arena: Box<Account<'info, Arena>>,
    /// CHECK: SOL/USD, verified by market::read_feed
    pub sol_feed: UncheckedAccount<'info>,
    /// CHECK: BTC/USD, verified by market::read_feed
    pub btc_feed: UncheckedAccount<'info>,
    /// CHECK: ETH/USD, verified by market::read_feed
    pub eth_feed: UncheckedAccount<'info>,
    /// CHECK: instructions sysvar, read by clock::is_ours
    #[account(address = solana_instructions_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
}

/// Ask the rollup's scheduler to send `tick_faceoffs`. No instruction here cancels it.
pub fn schedule_faceoffs<'info>(ctx: Context<'info, ScheduleFaceOffs<'info>>, interval_ms: i64, iterations: i64) -> Result<()> {
    require!(interval_ms >= 500 && iterations > 0, ClawError::InvalidParams);
    let tick = Instruction {
        program_id: crate::ID,
        accounts: vec![
            AccountMeta::new_readonly(ctx.accounts.config.key(), false),
            AccountMeta::new(ctx.accounts.arena.key(), false),
            AccountMeta::new_readonly(FEEDS[0], false),
            AccountMeta::new_readonly(FEEDS[1], false),
            AccountMeta::new_readonly(FEEDS[2], false),
            AccountMeta::new_readonly(solana_instructions_sysvar::ID, false),
        ],
        data: anchor_lang::InstructionData::data(&crate::instruction::TickFaceoffs {}),
    };
    let task_id = clock::task_id(&ctx.accounts.arena.key());
    let accts = [
        ctx.accounts.authority.to_account_info(),
        ctx.accounts.config.to_account_info(),
        ctx.accounts.arena.to_account_info(),
        ctx.accounts.sol_feed.to_account_info(),
        ctx.accounts.btc_feed.to_account_info(),
        ctx.accounts.eth_feed.to_account_info(),
        ctx.accounts.instructions.to_account_info(),
    ];
    ScheduleCrankCpi {
        payer: &ctx.accounts.authority,
        magic_program: &ctx.accounts.magic_program,
        instruction_accounts: &accts,
        args: ScheduleTaskArgs { task_id, execution_interval_millis: interval_ms, iterations, instructions: vec![tick] },
    }
    .invoke()?;
    Ok(())
}

#[derive(Accounts)]
pub struct ScheduleFaceOffs<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_ARENA, &[config.cabinet_id]], bump = arena.bump)]
    pub arena: Box<Account<'info, Arena>>,
    /// CHECK: feed the scheduled tick reads
    #[account(address = FEEDS[0] @ ClawError::WrongFeed)]
    pub sol_feed: UncheckedAccount<'info>,
    /// CHECK: feed the scheduled tick reads
    #[account(address = FEEDS[1] @ ClawError::WrongFeed)]
    pub btc_feed: UncheckedAccount<'info>,
    /// CHECK: feed the scheduled tick reads
    #[account(address = FEEDS[2] @ ClawError::WrongFeed)]
    pub eth_feed: UncheckedAccount<'info>,
    /// CHECK: instructions sysvar, read by clock::is_ours
    #[account(address = solana_instructions_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
    /// CHECK: MagicBlock magic program
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: this program, the scheduled instruction's target
    #[account(address = crate::ID)]
    pub program: UncheckedAccount<'info>,
}

#[cfg(test)]
mod tests {
    use super::*;

    const P: u64 = 10_000_000_000;
    fn face(side: i8, house: bool) -> FaceOff {
        let b = if house { Pubkey::default() } else { Pubkey::new_from_array([2; 32]) };
        FaceOff { id: 1, status: FACE_MATCHED, asset: 1, side, house, a: Pubkey::new_from_array([1; 32]), b, at: 100, ..Default::default() }
    }
    /// Entry at P, exit at P + d.
    fn run(side: i8, house: bool, d: i64) -> FaceOff {
        let mut f = face(side, house);
        let start = 100 + FACEOFF_DELAY_SECS;
        assert!(f.mark(Some((P, start)), start));
        let end = start + FACEOFF_SECS;
        assert!(f.mark(Some(((P as i64 + d) as u64, end)), end));
        f
    }

    #[test]
    fn the_winner_takes_both_plays_and_a_tie_returns_them() {
        for side in [1i8, -1] {
            let win = run(side, false, side as i64 * 5);
            assert_eq!((win.outcome, win.owed_a, win.owed_b), (FACE_A_WINS, 2, 0));
            let lose = run(side, false, -side as i64 * 5);
            assert_eq!((lose.outcome, lose.owed_a, lose.owed_b), (FACE_B_WINS, 0, 2));
            let tie = run(side, false, 0);
            assert_eq!((tie.outcome, tie.owed_a, tie.owed_b), (FACE_VOID, 1, 1));
        }
    }

    #[test]
    fn plays_are_never_created_between_players_and_are_paid_once() {
        for d in [-900, -1, 0, 1, 900] {
            let mut f = run(1, false, d);
            let (a, b) = (f.a, f.b);
            assert_eq!(f.take(&a) + f.take(&b), 2);
            assert_eq!(f.take(&a) + f.take(&b), 0);
            assert!(f.reusable(200));
        }
    }

    #[test]
    fn the_house_wins_ties_and_small_moves() {
        let edge = P as i64 / 1_000_000 * FACEOFF_HOUSE_EDGE_PPM;
        assert_eq!(run(1, true, 0).outcome, FACE_B_WINS);
        assert_eq!(run(1, true, edge).outcome, FACE_B_WINS);
        let win = run(1, true, edge + 10_000);
        assert_eq!((win.outcome, win.owed_a, win.owed_b), (FACE_A_WINS, 2, 0));
        assert!(run(-1, true, 50_000).reusable(200)); // a lost stake owes nobody anything
    }

    #[test]
    fn a_price_from_before_the_deadline_is_never_used() {
        let mut f = face(1, false);
        let start = 100 + FACEOFF_DELAY_SECS;
        assert!(!f.mark(Some((P, start)), start - 1)); // too early on the clock
        assert!(!f.mark(Some((P, start - 1)), start)); // published before the deadline
        assert!(!f.mark(None, start));
        assert_eq!(f.status, FACE_MATCHED);
        assert!(f.mark(Some((P, start)), start));
        assert!(!f.mark(Some((P + 1, start + FACEOFF_SECS - 1)), start + FACEOFF_SECS));
        assert_eq!(f.status, FACE_LIVE);
    }

    #[test]
    fn a_late_mark_returns_both_stakes() {
        let mut f = face(1, false);
        let late = 100 + FACEOFF_DELAY_SECS + FACEOFF_GRACE_SECS + 1;
        assert!(f.mark(Some((P, late)), late));
        assert_eq!((f.outcome, f.owed_a, f.owed_b), (FACE_VOID, 1, 1));
        let mut h = face(1, true);
        assert!(h.mark(None, late)); // a dead feed cannot trap a stake either
        assert_eq!((h.outcome, h.owed_a, h.owed_b), (FACE_VOID, 1, 0));
    }

    #[test]
    fn an_offer_nobody_takes_comes_back() {
        let mut f = FaceOff { status: FACE_OPEN, b: Pubkey::default(), ..face(1, false) };
        assert!(!f.mark(Some((P, 100)), 100 + FACEOFF_OPEN_SECS));
        assert!(f.mark(None, 101 + FACEOFF_OPEN_SECS));
        assert_eq!((f.owed_a, f.owed_b), (1, 0));
    }

    #[test]
    fn an_unpaid_slot_is_never_reused() {
        let mut arena = Arena { cabinet_id: 1, bump: 0, next_id: 0, slots: [run(1, false, 5); FACEOFF_SLOTS] };
        assert_eq!(arena.free_slot(200), None);
        assert!(arena.free_slot(200 + FACEOFF_KEEP_SECS).is_some()); // an owner who left cannot block it for good
        let a = arena.slots[3].a;
        arena.slots[3].take(&a);
        assert_eq!(arena.free_slot(200), Some(3));
    }
}
