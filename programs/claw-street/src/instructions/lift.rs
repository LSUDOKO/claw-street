//! The Lift: a trade carries the prize up, and nothing is rolled while it does.
//!
//! The player goes long or short at the drop. Aim sets the starting grip. From then on every oracle
//! price moves the grip: with the trade it rises, against it it falls. At 100% the prize is theirs, at
//! 0% it drops. The claw grows more sensitive every second, so a lift cannot hang for long.
//!
//! No step may be larger than the distance to the nearer end, so a rise and a fall of the same size
//! always change the grip by the same amount. In a market with no trend the grip is the chance to win.
//!
//! The rollup scheduler sends `tick_lift` every second and settles a loss by itself. A win needs fresh
//! randomness to refill the floor, so anyone may send `land_lift`, which asks the VRF for it.
use super::play::{authorize, emit_turn_started, geos, request_roll};
use crate::clock;
use crate::constants::*;
use crate::errors::ClawError;
use crate::events::*;
use crate::market;
use crate::math;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use ephemeral_rollups_sdk::anchor::{delegate, vrf};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::crank::{ScheduleCrankCpi, ScheduleTaskArgs};
use ephemeral_rollups_sdk::vrf as mbvrf;

impl Lift {
    /// Move the lift forward with one oracle reading (price, publish time). Returns true if it changed.
    pub fn mark(&mut self, reading: Option<(u64, i64)>, now: i64) -> bool {
        if self.status != LIFT_WAIT && self.status != LIFT_LIVE {
            return false;
        }
        let mut changed = false;
        if let Some((price, ts)) = reading {
            if self.status == LIFT_WAIT {
                // The entry is published after the drop, so the player cannot have seen it.
                let due = self.opened_at + LIFT_DELAY_SECS;
                if ts >= due && now >= due {
                    (self.entry, self.entry_at) = (price, ts);
                    self.status = LIFT_LIVE;
                    changed = true;
                }
            } else if ts > self.price_at {
                self.grip = market::lift_step(self.grip, self.side, self.price, price, ts - self.entry_at);
                changed = true;
            }
            if changed {
                (self.price, self.price_at) = (price, ts);
                self.steps += 1;
            }
        }
        if self.grip == 0 {
            self.status = LIFT_LOST;
        } else if self.grip == LIFT_FULL || now > self.opened_at + LIFT_MAX_SECS {
            // Out of time or out of prices: whatever grip is left goes to the VRF as the odds.
            self.status = LIFT_OUT;
            changed = true;
        }
        changed
    }
    pub fn grip_bps(&self) -> u16 {
        (self.grip / (LIFT_FULL / BPS as u32)) as u16
    }
    /// True while this lift is the drop the cabinet is waiting for.
    fn current(&self, cab: &CabinetState) -> bool {
        cab.pending_vrf && self.nonce == cab.vrf_nonce
    }
    fn write_result(&self, cab: &mut CabinetState, base: u16) {
        cab.drop_boost_bps = self.grip_bps() as i16 - base as i16;
        cab.drop_exit = self.price;
        cab.drop_ppm = market::move_ppm(self.entry, self.price);
        cab.call.entry = self.entry;
    }
}

// ───────────────────────── init_lift, delegate_lift (L1, authority) ─────────────────────────

pub fn init_lift(ctx: Context<InitLift>) -> Result<()> {
    let l = &mut ctx.accounts.lift;
    l.cabinet_id = ctx.accounts.config.cabinet_id;
    l.bump = ctx.bumps.lift;
    Ok(())
}

#[derive(Accounts)]
pub struct InitLift<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(init, payer = authority, space = 8 + Lift::INIT_SPACE, seeds = [SEED_LIFT, &[config.cabinet_id]], bump)]
    pub lift: Box<Account<'info, Lift>>,
    pub system_program: Program<'info, System>,
}

pub fn delegate_lift(ctx: Context<DelegateLift>) -> Result<()> {
    let id = ctx.accounts.config.cabinet_id;
    let validator = Some(ctx.accounts.config.validator);
    ctx.accounts.delegate_lift(&ctx.accounts.authority, &[SEED_LIFT, &[id]], DelegateConfig { validator, ..Default::default() })?;
    Ok(())
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateLift<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    /// CHECK: lift PDA, delegated to the ER
    #[account(mut, del, seeds = [SEED_LIFT, &[config.cabinet_id]], bump)]
    pub lift: UncheckedAccount<'info>,
}

// ───────────────────────── lift_claw (ER, player or session key) ─────────────────────────

/// Close the claw on the capsule below it and go long or short on SOL, BTC or ETH.
pub fn lift_claw(ctx: Context<LiftClaw>, asset: u8, side: i8) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = ctx.accounts;
    let (p, cab, cfg) = (&a.profile, &mut a.cabinet, &a.config);
    authorize(p, &a.signer.key(), now)?;
    require!(side == 1 || side == -1, ClawError::InvalidParams);
    require!(asset as usize != CASH && (asset as usize) < NUM_MINTS, ClawError::InvalidParams);
    require_keys_eq!(cab.turn_owner, p.authority, ClawError::NotYourTurn);
    require!(now <= cab.turn_expires_at, ClawError::TurnExpired);
    require!(!cab.pending_vrf, ClawError::VrfPending);
    cab.marks = [
        PRICE_ONE,
        market::read_price(&a.sol_feed, 1, now)?,
        market::read_price(&a.btc_feed, 2, now)?,
        market::read_price(&a.eth_feed, 3, now)?,
    ];
    let g = geos(cab);
    let (i, dist) = math::nearest(&g, cab.claw_x, cab.claw_z).ok_or(ClawError::NothingToLift)?;
    let align = math::align_err_bps(dist, g[i].radius);
    require!((align as u64) < BPS, ClawError::NothingToLift);
    let grip = math::grip_bps(align, cfg.grip_max_bps, cfg.grip_min_bps);

    cab.pending_vrf = true;
    cab.vrf_nonce = cab.vrf_nonce.wrapping_add(1);
    // `expire_turn` refunds a drop the VRF never answered. A lift has not asked it anything yet, and a
    // player who sees the grip fall must not be able to wait for that refund.
    cab.drop_at = LIFT_NO_REFUND;
    cab.drop_capsule = i as u8;
    cab.drop_align_bps = align;
    (cab.drop_boost_bps, cab.drop_ppm, cab.drop_exit) = (0, 0, 0);
    cab.call = Call { asset, side, entry: 0, opened_at: now };
    let (cabinet_id, bump) = (a.lift.cabinet_id, a.lift.bump);
    a.lift.set_inner(Lift {
        cabinet_id,
        bump,
        status: LIFT_WAIT,
        asset,
        side,
        nonce: cab.vrf_nonce,
        opened_at: now,
        start: grip as u32 * (LIFT_FULL / BPS as u32),
        grip: grip as u32 * (LIFT_FULL / BPS as u32),
        ..Default::default()
    });
    emit!(LiftStarted {
        player: p.authority,
        round: cab.round,
        nonce: cab.vrf_nonce,
        capsule_id: cab.capsules[i].id,
        x: cab.claw_x,
        z: cab.claw_z,
        align_err_bps: align,
        grip_bps: grip,
        asset,
        side,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct LiftClaw<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [SEED_PLAYER, &[profile.cabinet_id], profile.authority.as_ref()], bump = profile.bump, constraint = profile.cabinet_id == config.cabinet_id @ ClawError::WrongCabinet)]
    pub profile: Box<Account<'info, PlayerProfile>>,
    #[account(seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_LIFT, &[config.cabinet_id]], bump = lift.bump)]
    pub lift: Box<Account<'info, Lift>>,
    /// CHECK: SOL/USD, verified by market::read_price
    pub sol_feed: UncheckedAccount<'info>,
    /// CHECK: BTC/USD, verified by market::read_price
    pub btc_feed: UncheckedAccount<'info>,
    /// CHECK: ETH/USD, verified by market::read_price
    pub eth_feed: UncheckedAccount<'info>,
}

// ───────────────────────── tick_lift (ER, scheduler or anyone) ─────────────────────────

/// Feed the next oracle price to the lift. At 0% the capsule slides back and the turn passes on.
pub fn tick_lift(ctx: Context<TickLift>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = ctx.accounts;
    let (l, cab) = (&mut *a.lift, &mut *a.cabinet);
    if !l.current(cab) {
        return Ok(());
    }
    let feed = [&a.sol_feed, &a.btc_feed, &a.eth_feed][l.asset as usize - 1];
    // A tick from anyone else carries no price. It can only end a lift that has run out of time.
    let ours = clock::is_ours(&a.instructions, &a.config.authority, &l.key());
    let reading = if ours { market::read_feed(feed, l.asset as usize, now).ok() } else { None };
    if !l.mark(reading, now) {
        return Ok(());
    }
    emit!(LiftStep { nonce: l.nonce, price: l.price, at: l.price_at, grip: l.grip, status: l.status });
    if l.status != LIFT_LOST {
        return Ok(());
    }
    let i = cab.drop_capsule as usize;
    let base = math::grip_bps(cab.drop_align_bps, a.config.grip_max_bps, a.config.grip_min_bps);
    l.write_result(cab, base);
    let (x, z) = math::slip_toward_chute(cab.capsules[i].x, cab.capsules[i].z, LIFT_SLIP_BPS);
    let c = &mut cab.capsules[i];
    (c.x, c.z) = (x, z);
    c.slip_count = c.slip_count.saturating_add(1);
    let (capsule_id, kind, slip_count) = (c.id, c.kind, c.slip_count);
    cab.slips += 1;
    cab.plays += 1;
    cab.last = LastResult {
        round: cab.round,
        player: cab.turn_owner,
        capsule_id,
        kind,
        claw_x: cab.claw_x,
        claw_z: cab.claw_z,
        align_err_bps: cab.drop_align_bps,
        grip_bps: 0,
        boost_bps: cab.drop_boost_bps,
        call: cab.call,
        exit: cab.drop_exit,
        move_ppm: cab.drop_ppm,
        outcome: OUTCOME_SLIP,
        ts: now,
        ..Default::default()
    };
    emit!(CapsuleSlipped { capsule_id, x, z, slip_count });
    cab.advance(now, a.config.turn_secs);
    emit_turn_started(cab);
    Ok(())
}

#[derive(Accounts)]
pub struct TickLift<'info> {
    #[account(seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_LIFT, &[config.cabinet_id]], bump = lift.bump)]
    pub lift: Box<Account<'info, Lift>>,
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

// ───────────────────────── land_lift (ER, anyone) ─────────────────────────

/// Ask the VRF to land a finished lift. At 100% every roll holds, and the randomness only refills the
/// floor. A lift that ran out of time is rolled against the grip it had left.
pub fn land_lift(mut ctx: Context<LandLift>, client_seed: u8) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = &mut ctx.accounts;
    let (l, cab) = (&mut a.lift, &mut a.cabinet);
    require!(l.status == LIFT_OUT && l.current(cab), ClawError::NothingToLift);
    require_keys_eq!(cab.turn_owner, a.profile.authority, ClawError::NotYourTurn);
    let base = math::grip_bps(cab.drop_align_bps, a.config.grip_max_bps, a.config.grip_min_bps);
    l.write_result(cab, base);
    l.status = LIFT_LANDED;
    cab.drop_at = now;
    let ix = request_roll(a.signer.key(), a.config.key(), a.config.cabinet_id, cab.key(), a.profile.key(), a.oracle_queue.key(), cab.vrf_nonce, client_seed);
    ctx.accounts.invoke_signed_vrf(&ctx.accounts.signer.to_account_info(), &ix)?;
    Ok(())
}

#[vrf]
#[derive(Accounts)]
pub struct LandLift<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,
    #[account(seeds = [SEED_PLAYER, &[profile.cabinet_id], profile.authority.as_ref()], bump = profile.bump, constraint = profile.cabinet_id == config.cabinet_id @ ClawError::WrongCabinet)]
    pub profile: Box<Account<'info, PlayerProfile>>,
    #[account(seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_LIFT, &[config.cabinet_id]], bump = lift.bump)]
    pub lift: Box<Account<'info, Lift>>,
    /// CHECK: MagicBlock VRF oracle queue, pinned
    #[account(mut, constraint = oracle_queue.key() == mbvrf::consts::DEFAULT_EPHEMERAL_QUEUE @ ClawError::InvalidParams)]
    pub oracle_queue: UncheckedAccount<'info>,
}

// ───────────────────────── schedule_lift (ER, authority) ─────────────────────────

/// Ask the rollup's scheduler to send `tick_lift`. No instruction here cancels it.
pub fn schedule_lift<'info>(ctx: Context<'info, ScheduleLift<'info>>, interval_ms: i64, iterations: i64) -> Result<()> {
    require!(interval_ms >= 500 && iterations > 0, ClawError::InvalidParams);
    let tick = Instruction {
        program_id: crate::ID,
        accounts: vec![
            AccountMeta::new_readonly(ctx.accounts.config.key(), false),
            AccountMeta::new(ctx.accounts.cabinet.key(), false),
            AccountMeta::new(ctx.accounts.lift.key(), false),
            AccountMeta::new_readonly(FEEDS[0], false),
            AccountMeta::new_readonly(FEEDS[1], false),
            AccountMeta::new_readonly(FEEDS[2], false),
            AccountMeta::new_readonly(solana_instructions_sysvar::ID, false),
        ],
        data: anchor_lang::InstructionData::data(&crate::instruction::TickLift {}),
    };
    let task_id = clock::task_id(&ctx.accounts.lift.key());
    let accts = [
        ctx.accounts.authority.to_account_info(),
        ctx.accounts.config.to_account_info(),
        ctx.accounts.cabinet.to_account_info(),
        ctx.accounts.lift.to_account_info(),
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
pub struct ScheduleLift<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_LIFT, &[config.cabinet_id]], bump = lift.bump)]
    pub lift: Box<Account<'info, Lift>>,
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
    fn lift(side: i8, grip: u32) -> Lift {
        Lift { status: LIFT_WAIT, asset: 1, side, nonce: 1, opened_at: 100, start: grip, grip, ..Default::default() }
    }
    /// Feed one price a second, `step` ppm apart, until the lift ends. Returns it and the seconds it took.
    fn run(side: i8, grip: u32, step: i64) -> (Lift, i64) {
        let mut l = lift(side, grip);
        for t in 0.. {
            let now = 100 + LIFT_DELAY_SECS + t;
            l.mark(Some(((P as i64 + t * step * (P as i64 / 1_000_000)) as u64, now)), now);
            if l.status > LIFT_LIVE {
                return (l, t);
            }
        }
        unreachable!()
    }

    #[test]
    fn the_market_alone_decides_a_lift() {
        for side in [1i8, -1] {
            let (won, _) = run(side, 300_000, side as i64 * 150);
            assert_eq!((won.status, won.grip), (LIFT_OUT, LIFT_FULL));
            let (lost, _) = run(side, 700_000, -side as i64 * 150);
            assert_eq!((lost.status, lost.grip), (LIFT_LOST, 0));
        }
    }

    #[test]
    fn a_flat_market_ends_at_the_time_limit_with_the_grip_it_had() {
        let (l, t) = run(1, 400_000, 0);
        assert_eq!((l.status, l.grip_bps()), (LIFT_OUT, 4_000));
        assert_eq!(t, LIFT_MAX_SECS - LIFT_DELAY_SECS + 1);
        let mut dead = lift(1, 400_000); // a feed that never answers ends the same way
        assert!(!dead.mark(None, 100 + LIFT_MAX_SECS));
        assert!(dead.mark(None, 101 + LIFT_MAX_SECS));
        assert_eq!((dead.status, dead.grip_bps()), (LIFT_OUT, 4_000));
    }

    #[test]
    fn the_entry_price_is_published_after_the_drop() {
        let mut l = lift(1, 500_000);
        let due = 100 + LIFT_DELAY_SECS;
        assert!(!l.mark(Some((P, due - 1)), due));
        assert!(!l.mark(Some((P, due)), due - 1));
        assert!(l.mark(Some((P, due)), due));
        assert_eq!((l.status, l.entry, l.grip), (LIFT_LIVE, P, 500_000));
    }

    #[test]
    fn extra_ticks_change_nothing() {
        let mut l = lift(1, 500_000);
        let t = 100 + LIFT_DELAY_SECS;
        l.mark(Some((P, t)), t);
        l.mark(Some((P + 1_000_000, t + 1)), t + 1);
        let grip = l.grip;
        assert!(grip > 500_000);
        for _ in 0..5 {
            assert!(!l.mark(Some((P + 9_000_000, t + 1)), t + 1)); // same second
            assert!(!l.mark(Some((P + 9_000_000, t)), t + 1)); // older
        }
        assert_eq!(l.grip, grip);
    }

    #[test]
    fn a_finished_lift_never_moves_again() {
        for grip in [300_000, 700_000] {
            let (mut l, t) = run(1, grip, 200);
            assert!(!l.mark(Some((P / 2, 1_000 + t)), 1_000 + t));
            assert_eq!(l.grip, LIFT_FULL);
        }
    }
}
