//! Claw Street: a claw machine powered by the market, on a MagicBlock Private Ephemeral Rollup.
//!
//! Layers:
//! - L1 (Solana devnet): config, vault token accounts, player profiles at rest, prize payouts.
//! - ER (MagicBlock TEE validator): cabinet state (public), dark pool (private permission), player
//!   profiles while playing, live oracle prices, VRF request + callback.
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::ephemeral;

pub mod clock;
pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod market;
pub mod math;
pub mod state;

use instructions::*;

declare_id!("8jhHEtXr1tyKVHp6LAz4ynrjQuJBSuqKqPSCTPNtZUsF");

#[ephemeral]
#[program]
pub mod claw_street {
    use super::*;

    // ───────────── L1: setup / admin ─────────────
    pub fn init_cabinet(ctx: Context<InitCabinet>, cabinet_id: u8, params: CabinetParams) -> Result<()> {
        admin::init_cabinet(ctx, cabinet_id, params)
    }
    pub fn delegate_cabinet(ctx: Context<DelegateCabinet>) -> Result<()> {
        admin::delegate_cabinet(ctx)
    }

    // ───────────── ER: admin ─────────────
    pub fn seal_dark_pool(ctx: Context<SealDarkPool>) -> Result<()> {
        admin::seal_dark_pool(ctx)
    }
    pub fn open_floor(ctx: Context<OpenFloor>, specs: Vec<SlotSpec>) -> Result<()> {
        stock::open_floor(ctx, specs)
    }
    pub fn sync_inventory(ctx: Context<SyncInventory>) -> Result<()> {
        stock::sync_inventory(ctx)
    }
    pub fn admin_undelegate(ctx: Context<AdminUndelegate>) -> Result<()> {
        admin::admin_undelegate(ctx)
    }

    // ───────────── L1: player ─────────────
    pub fn init_player(ctx: Context<InitPlayer>) -> Result<()> {
        player::init_player(ctx)
    }
    pub fn faucet(ctx: Context<Faucet>) -> Result<()> {
        player::faucet(ctx)
    }
    pub fn buy_credits(ctx: Context<BuyCredits>, n: u32) -> Result<()> {
        player::buy_credits(ctx, n)
    }
    pub fn register_session_key(ctx: Context<RegisterSessionKey>, key: Pubkey, expires_at: i64) -> Result<()> {
        player::register_session_key(ctx, key, expires_at)
    }
    pub fn delegate_player(ctx: Context<DelegatePlayer>) -> Result<()> {
        player::delegate_player(ctx)
    }
    pub fn claim_prize(ctx: Context<ClaimPrize>, mint_idx: u8) -> Result<()> {
        player::claim_prize(ctx, mint_idx)
    }

    // ───────────── ER: gameplay ─────────────
    pub fn join_queue(ctx: Context<JoinQueue>) -> Result<()> {
        play::join_queue(ctx)
    }
    pub fn move_claw(ctx: Context<MoveClaw>, dx: i32, dz: i32, seq: u32) -> Result<()> {
        play::move_claw(ctx, dx, dz, seq)
    }
    pub fn lift_claw(ctx: Context<LiftClaw>, asset: u8, side: i8) -> Result<()> {
        lift::lift_claw(ctx, asset, side)
    }
    pub fn tick_lift(ctx: Context<TickLift>) -> Result<()> {
        lift::tick_lift(ctx)
    }
    pub fn land_lift(ctx: Context<LandLift>, client_seed: u8) -> Result<()> {
        lift::land_lift(ctx, client_seed)
    }
    pub fn init_lift(ctx: Context<InitLift>) -> Result<()> {
        lift::init_lift(ctx)
    }
    pub fn delegate_lift(ctx: Context<DelegateLift>) -> Result<()> {
        lift::delegate_lift(ctx)
    }
    pub fn schedule_lift<'info>(ctx: Context<'info, ScheduleLift<'info>>, interval_ms: i64, iterations: i64) -> Result<()> {
        lift::schedule_lift(ctx, interval_ms, iterations)
    }
    pub fn drop_claw(ctx: Context<DropClaw>, client_seed: u8) -> Result<()> {
        play::drop_claw(ctx, client_seed)
    }
    pub fn vrf_grip_callback(ctx: Context<VrfGripCallback>, randomness: [u8; 32], nonce: u64) -> Result<()> {
        play::vrf_grip_callback(ctx, randomness, nonce)
    }
    pub fn expire_turn(ctx: Context<ExpireTurn>) -> Result<()> {
        play::expire_turn(ctx)
    }
    pub fn trade(ctx: Context<Trade>, from: u8, to: u8, amount: u64, min_out: u64) -> Result<()> {
        instructions::trade::trade(ctx, from, to, amount, min_out)
    }
    pub fn cash_out(ctx: Context<CashOut>) -> Result<()> {
        play::cash_out(ctx)
    }

    pub fn leave_queue(ctx: Context<LeaveQueue>) -> Result<()> {
        play::leave_queue(ctx)
    }

    // ───────────── Face-off: player against player ─────────────
    pub fn init_arena(ctx: Context<InitArena>) -> Result<()> {
        faceoff::init_arena(ctx)
    }
    pub fn delegate_arena(ctx: Context<DelegateArena>) -> Result<()> {
        faceoff::delegate_arena(ctx)
    }
    pub fn undelegate_arena(ctx: Context<UndelegateArena>) -> Result<()> {
        faceoff::undelegate_arena(ctx)
    }
    pub fn open_faceoff(ctx: Context<PlayFaceOff>, asset: u8, side: i8, house: bool) -> Result<()> {
        faceoff::open_faceoff(ctx, asset, side, house)
    }
    pub fn join_faceoff(ctx: Context<PlayFaceOff>, id: u32) -> Result<()> {
        faceoff::join_faceoff(ctx, id)
    }
    pub fn cancel_faceoff(ctx: Context<PlayFaceOff>, id: u32) -> Result<()> {
        faceoff::cancel_faceoff(ctx, id)
    }
    pub fn claim_faceoff(ctx: Context<PlayFaceOff>) -> Result<()> {
        faceoff::claim_faceoff(ctx)
    }
    pub fn tick_faceoffs(ctx: Context<TickFaceOffs>) -> Result<()> {
        faceoff::tick_faceoffs(ctx)
    }
    pub fn schedule_faceoffs<'info>(ctx: Context<'info, ScheduleFaceOffs<'info>>, interval_ms: i64, iterations: i64) -> Result<()> {
        faceoff::schedule_faceoffs(ctx, interval_ms, iterations)
    }

    // ───────────── MagicBlock automation (heartbeat + Magic Action) ─────────────
    pub fn heartbeat(ctx: Context<Heartbeat>) -> Result<()> {
        auto::heartbeat(ctx)
    }
    pub fn schedule_crank<'info>(ctx: Context<'info, ScheduleCrank<'info>>, interval_ms: i64, iterations: i64) -> Result<()> {
        auto::schedule_crank(ctx, interval_ms, iterations)
    }
    pub fn cash_out_and_settle(ctx: Context<CashOutAndSettle>) -> Result<()> {
        auto::cash_out_and_settle(ctx)
    }
    pub fn settle_prizes(ctx: Context<SettlePrizes>) -> Result<()> {
        auto::settle_prizes(ctx)
    }
}
