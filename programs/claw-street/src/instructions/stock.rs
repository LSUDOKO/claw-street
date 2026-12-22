//! Inventory and self-refill. No operator keeps the machine full: the VRF callback that empties a slot
//! also refills it, sized in USD from the oracle marks taken at the drop.
use crate::constants::*;
use crate::errors::ClawError;
use crate::events::*;
use crate::market;
use crate::math;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_spl::token::TokenAccount;

/// At most this many empty slots are refilled per callback (keeps compute bounded).
const REFILLS_PER_CALLBACK: usize = 2;

fn u16_at(r: &[u8; 32], i: usize) -> u64 {
    u16::from_le_bytes([r[i], r[i + 1]]) as u64
}

/// Tier for a dark-pool roll in 0..100.
pub fn dark_tier(roll: u16) -> (u64, u8) {
    for (cum, usd, tier) in DARK_TIERS {
        if roll < cum {
            return (usd, tier);
        }
    }
    (DARK_TIERS[0].1, DARK_TIERS[0].2)
}

/// Units of mint `m` still free in the vault: inventory - won - every live prize (open and sealed).
fn free_units(cab: &CabinetState, dark: &DarkPool, m: usize) -> u64 {
    let sealed: u64 = cab
        .capsules
        .iter()
        .zip(dark.entries.iter())
        .filter(|(c, e)| c.active && c.kind == KIND_DARK && e.set && e.mint_idx as usize == m)
        .map(|(_, e)| e.amount)
        .sum();
    cab.inventory[m].saturating_sub(cab.total_won[m]).saturating_sub(cab.open_liability(m)).saturating_sub(sealed)
}

fn place(cab: &mut CabinetState, dark: &mut DarkPool, slot: usize, x: i32, z: i32, asset: usize, usd: u64, tier: u8) -> Result<bool> {
    let amount = market::usd_to_units(asset, usd, cab.marks[asset]).ok_or(ClawError::BadPrice)?;
    // Solvency: a prize goes on the floor only when the vault can already pay it. Otherwise the slot stays empty.
    if amount == 0 || free_units(cab, dark, asset) < amount {
        return Ok(false);
    }
    let sealed = DARK_SLOTS.contains(&slot);
    let id = cab.next_capsule_id;
    cab.next_capsule_id = id.wrapping_add(1);
    cab.capsules[slot] = Capsule {
        id,
        x,
        z,
        radius: HOME[slot].2,
        active: true,
        kind: if sealed { KIND_DARK } else { KIND_OPEN },
        mint_idx: if sealed { 0 } else { asset as u8 },
        amount: if sealed { 0 } else { amount },
        usd: if sealed { 0 } else { usd },
        slip_count: 0,
    };
    dark.entries[slot] = if sealed {
        DarkEntry { set: true, mint_idx: asset as u8, amount, tier }
    } else {
        DarkEntry::default()
    };
    Ok(true)
}

/// Fill up to REFILLS_PER_CALLBACK empty slots. Bytes 0..8 drive the grip roll and the physics, so the
/// refill draws only from bytes 8..32: nothing published about a round reveals what was sealed.
pub fn refill(cab: &mut CabinetState, dark: &mut DarkPool, r: &[u8; 32]) -> Result<()> {
    if !dark.sealed {
        return Ok(());
    }
    let mut added = 0u8;
    let mut k = 0;
    for slot in 0..MAX_CAPSULES {
        if k == REFILLS_PER_CALLBACK {
            break;
        }
        if cab.capsules[slot].active {
            continue;
        }
        let o = 8 + 8 * k;
        k += 1;
        let asset = 1 + (r[o] as usize % (NUM_MINTS - 1));
        let (usd, tier) = if DARK_SLOTS.contains(&slot) {
            dark_tier((u16_at(r, o + 1) % 100) as u16)
        } else {
            (OPEN_USD_MIN + u16_at(r, o + 1) * OPEN_USD_SPAN / (u16::MAX as u64 + 1), 0)
        };
        let (hx, hz, _) = HOME[slot];
        let (x, z) = (math::clamp_grid(hx + math::nudge_offset(r[o + 3])), math::clamp_grid(hz + math::nudge_offset(r[o + 4])));
        if place(cab, dark, slot, x, z, asset, usd, tier)? {
            added += 1;
        }
    }
    if added > 0 {
        emit!(CabinetRestocked { added, active: cab.active_count() as u8 });
    }
    Ok(())
}

// ───────────────────────── open_floor (ER, authority) ─────────────────────────
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub struct SlotSpec {
    pub slot: u8,
    pub asset: u8,
    pub usd: u64,
    pub tier: u8,
}

/// First stocking of an empty cabinet. After this the VRF callback keeps it full.
/// Obeys the same value caps and solvency rule as a refill.
pub fn open_floor(ctx: Context<OpenFloor>, specs: Vec<SlotSpec>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = ctx.accounts;
    require!(a.dark.sealed, ClawError::NotSealed);
    require!(a.cabinet.active_count() == 0, ClawError::NoFreeSlot);
    a.cabinet.marks = [
        PRICE_ONE,
        market::read_price(&a.sol_feed, 1, now)?,
        market::read_price(&a.btc_feed, 2, now)?,
        market::read_price(&a.eth_feed, 3, now)?,
    ];
    let mut added = 0u8;
    for s in specs.iter() {
        let slot = s.slot as usize;
        require!(slot < MAX_CAPSULES && s.asset as usize != CASH && (s.asset as usize) < NUM_MINTS, ClawError::InvalidCapsule);
        require!(!a.cabinet.capsules[slot].active, ClawError::NoFreeSlot);
        let cap = if DARK_SLOTS.contains(&slot) { DARK_MAX_USD } else { OPEN_USD_MIN + OPEN_USD_SPAN };
        require!(s.usd > 0 && s.usd <= cap, ClawError::PayoutTooLarge);
        let (x, z, _) = HOME[slot];
        require!(place(&mut a.cabinet, &mut a.dark, slot, x, z, s.asset as usize, s.usd, s.tier)?, ClawError::VaultInsolvent);
        added += 1;
    }
    emit!(CabinetRestocked { added, active: a.cabinet.active_count() as u8 });
    Ok(())
}

#[derive(Accounts)]
pub struct OpenFloor<'info> {
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_DARK, &[config.cabinet_id]], bump = dark.bump)]
    pub dark: Box<Account<'info, DarkPool>>,
    /// CHECK: SOL/USD, verified by market::read_price
    pub sol_feed: UncheckedAccount<'info>,
    /// CHECK: BTC/USD, verified by market::read_price
    pub btc_feed: UncheckedAccount<'info>,
    /// CHECK: ETH/USD, verified by market::read_price
    pub eth_feed: UncheckedAccount<'info>,
}

// ───────────────────────── sync_inventory (ER, permissionless) ─────────────────────────
/// Record vault + claimed per mint. That sum never falls when prizes are paid out (the vault drops by
/// exactly what `total_claimed` gains). A clone of L1 state can be mid-update, so this always takes the
/// latest reading and never a maximum: a wrong reading is corrected by the next sync.
pub fn sync_inventory(ctx: Context<SyncInventory>) -> Result<()> {
    let a = ctx.accounts;
    let v = [a.vault0.amount, a.vault1.amount, a.vault2.amount, a.vault3.amount];
    for m in 0..NUM_MINTS {
        let total = v[m].checked_add(a.config.total_claimed[m]).ok_or(ClawError::Overflow)?;
        a.cabinet.inventory[m] = total;
    }
    emit!(InventorySynced { inventory: a.cabinet.inventory });
    Ok(())
}

#[derive(Accounts)]
pub struct SyncInventory<'info> {
    #[account(seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    /// CHECK: vault authority PDA
    #[account(seeds = [SEED_VAULT, &[config.cabinet_id]], bump = config.vault_bump)]
    pub vault: UncheckedAccount<'info>,
    #[account(token::mint = config.mints[0], token::authority = vault)]
    pub vault0: Box<Account<'info, TokenAccount>>,
    #[account(token::mint = config.mints[1], token::authority = vault)]
    pub vault1: Box<Account<'info, TokenAccount>>,
    #[account(token::mint = config.mints[2], token::authority = vault)]
    pub vault2: Box<Account<'info, TokenAccount>>,
    #[account(token::mint = config.mints[3], token::authority = vault)]
    pub vault3: Box<Account<'info, TokenAccount>>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dark_tiers_cover_every_roll_and_cost_about_one_play() {
        let ev: u64 = (0..100).map(|r| dark_tier(r).0).sum::<u64>() / 100;
        assert!((900_000..1_050_000).contains(&ev), "ev={ev}");
        assert_eq!(dark_tier(0).1, 1);
        assert_eq!(dark_tier(99), (DARK_MAX_USD, 3));
    }

    #[test]
    fn even_perfect_aim_and_a_good_read_of_the_market_do_not_beat_the_house() {
        let dark_ev: u64 = (0..100).map(|r| dark_tier(r).0).sum::<u64>() / 100;
        let best = dark_ev.max(OPEN_USD_MIN + OPEN_USD_SPAN);
        // Aim gives 80% at most on Floors 1 and 2. Following momentum added 3 points on real prices; allow 15.
        assert!(best * 9_500 / BPS < 1_000_000, "best={best}");
    }
}
