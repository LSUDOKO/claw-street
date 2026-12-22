//! Trade desk: swap winnings between dUSDC, dSOL, dBTC and dETH at the oracle price, on the ER, gasless.
use super::play::authorize;
use crate::constants::*;
use crate::errors::ClawError;
use crate::events::*;
use crate::market;
use crate::state::*;
use anchor_lang::prelude::*;

/// Convert `amount` of pending asset `from` into asset `to`, minus the spread.
/// `total_won` moves with it, so the per-mint solvency rule keeps holding, and the trade is refused
/// unless the vault still covers every open capsule plus a worst-case reserve for the sealed ones
/// (their contents are private, so the check never reads or reveals them).
pub fn trade(ctx: Context<Trade>, from: u8, to: u8, amount: u64, min_out: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let p = &mut ctx.accounts.profile;
    authorize(p, &ctx.accounts.signer.key(), now)?;
    let (f, t) = (from as usize, to as usize);
    require!(f < NUM_MINTS && t < NUM_MINTS && f != t, ClawError::InvalidParams);
    require!(amount > 0 && amount <= p.pending[f], ClawError::NothingToTrade);
    let price_from = market::read_price(&ctx.accounts.from_feed, f, now)?;
    let price_to = market::read_price(&ctx.accounts.to_feed, t, now)?;
    let usd = market::after_spread(market::units_to_usd(f, amount, price_from).ok_or(ClawError::Overflow)?);
    let out = market::usd_to_units(t, usd, price_to).ok_or(ClawError::Overflow)?;
    require!(out > 0 && out >= min_out, ClawError::Slippage);

    let cab = &mut ctx.accounts.cabinet;
    p.pending[f] -= amount;
    p.pending[t] = p.pending[t].checked_add(out).ok_or(ClawError::Overflow)?;
    p.trades = p.trades.saturating_add(1);
    cab.total_won[f] = cab.total_won[f].checked_sub(amount).ok_or(ClawError::Overflow)?;
    cab.total_won[t] = cab.total_won[t].checked_add(out).ok_or(ClawError::Overflow)?;
    let reserve = if t == CASH {
        0
    } else {
        let worst = market::usd_to_units(t, DARK_MAX_USD, price_to.min(cab.marks[t])).ok_or(ClawError::Overflow)?;
        cab.dark_count().checked_mul(worst).and_then(|d| d.checked_add(cab.open_liability(t))).ok_or(ClawError::Overflow)?
    };
    let owed = cab.total_won[t].checked_add(reserve).ok_or(ClawError::Overflow)?;
    require!(cab.inventory[t] >= owed, ClawError::VaultInsolvent);
    emit!(Traded { player: p.authority, from, to, amount_in: amount, amount_out: out, usd, price_from, price_to });
    Ok(())
}

#[derive(Accounts)]
pub struct Trade<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [SEED_PLAYER, &[profile.cabinet_id], profile.authority.as_ref()], bump = profile.bump, constraint = profile.cabinet_id == cabinet.cabinet_id @ ClawError::WrongCabinet)]
    pub profile: Box<Account<'info, PlayerProfile>>,
    #[account(mut, seeds = [SEED_CABINET, &[cabinet.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    /// CHECK: feed of asset `from` (ignored for dUSDC), verified by market::read_price
    pub from_feed: UncheckedAccount<'info>,
    /// CHECK: feed of asset `to` (ignored for dUSDC), verified by market::read_price
    pub to_feed: UncheckedAccount<'info>,
}
