use crate::constants::*;
use crate::errors::ClawError;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use ephemeral_rollups_sdk::access_control::instructions::{
    CloseEphemeralPermissionCpi, CreateEphemeralPermissionCpi,
};
use ephemeral_rollups_sdk::access_control::structs::{EphemeralMembersArgs, EphemeralPermission, PERMISSION_SEED};
use ephemeral_rollups_sdk::anchor::{commit, delegate};
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID, PERMISSION_PROGRAM_ID};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CabinetParams {
    pub validator: Pubkey,
    pub play_price: u64,
    pub turn_secs: u16,
    pub grip_max_bps: u16,
    pub grip_min_bps: u16,
    pub mints: [Pubkey; NUM_MINTS],
}

// ───────────────────────── init_cabinet (L1) ─────────────────────────

pub fn init_cabinet(ctx: Context<InitCabinet>, cabinet_id: u8, p: CabinetParams) -> Result<()> {
    require!(p.turn_secs >= 5 && p.turn_secs <= 120, ClawError::InvalidParams);
    require!(p.grip_max_bps as u64 <= BPS && p.grip_min_bps <= p.grip_max_bps, ClawError::InvalidParams);
    require!(p.play_price > 0, ClawError::InvalidParams);
    let cfg = &mut ctx.accounts.config;
    cfg.authority = ctx.accounts.authority.key();
    cfg.cabinet_id = cabinet_id;
    cfg.bump = ctx.bumps.config;
    cfg.vault_bump = ctx.bumps.vault;
    cfg.validator = p.validator;
    cfg.play_price = p.play_price;
    cfg.turn_secs = p.turn_secs;
    cfg.grip_max_bps = p.grip_max_bps;
    cfg.grip_min_bps = p.grip_min_bps;
    cfg.mints = p.mints;
    cfg.total_claimed = [0; NUM_MINTS];

    let cab = &mut ctx.accounts.cabinet;
    cab.cabinet_id = cabinet_id;
    cab.bump = ctx.bumps.cabinet;
    cab.claw_x = CLAW_HOME_X;
    cab.claw_z = CLAW_HOME_Z;
    cab.drop_capsule = NO_CAPSULE;
    cab.marks[CASH] = PRICE_ONE;

    let m = &mut ctx.accounts.dark;
    m.cabinet_id = cabinet_id;
    m.bump = ctx.bumps.dark;

    // Pre-fund the dark PDA so it can pay its own EphemeralPermission rent on the ER.
    transfer(
        CpiContext::new(
            ctx.accounts.system_program.key(),
            Transfer {
                from: ctx.accounts.authority.to_account_info(),
                to: ctx.accounts.dark.to_account_info(),
            },
        ),
        ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(1) as u32) * 2,
    )?;
    Ok(())
}

#[derive(Accounts)]
#[instruction(cabinet_id: u8)]
pub struct InitCabinet<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init, payer = authority, space = 8 + CabinetConfig::INIT_SPACE, seeds = [SEED_CONFIG, &[cabinet_id]], bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(init, payer = authority, space = 8 + CabinetState::INIT_SPACE, seeds = [SEED_CABINET, &[cabinet_id]], bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(init, payer = authority, space = 8 + DarkPool::INIT_SPACE, seeds = [SEED_DARK, &[cabinet_id]], bump)]
    pub dark: Box<Account<'info, DarkPool>>,
    /// CHECK: vault authority PDA (owns the prize token accounts); holds no data.
    #[account(seeds = [SEED_VAULT, &[cabinet_id]], bump)]
    pub vault: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ───────────────────────── delegate_cabinet (L1) ─────────────────────────

pub fn delegate_cabinet(ctx: Context<DelegateCabinet>) -> Result<()> {
    let id = ctx.accounts.config.cabinet_id;
    let validator = Some(ctx.accounts.config.validator);
    ctx.accounts.delegate_cabinet(
        &ctx.accounts.authority,
        &[SEED_CABINET, &[id]],
        DelegateConfig { validator, ..Default::default() },
    )?;
    ctx.accounts.delegate_dark(
        &ctx.accounts.authority,
        &[SEED_DARK, &[id]],
        DelegateConfig { validator, ..Default::default() },
    )?;
    Ok(())
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateCabinet<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    /// CHECK: cabinet state PDA, delegated to the ER
    #[account(mut, del, seeds = [SEED_CABINET, &[config.cabinet_id]], bump)]
    pub cabinet: UncheckedAccount<'info>,
    /// CHECK: dark pool PDA, delegated to the ER (made private there by seal_dark_pool)
    #[account(mut, del, seeds = [SEED_DARK, &[config.cabinet_id]], bump)]
    pub dark: UncheckedAccount<'info>,
}

// ───────────────────────── seal_dark_pool (ER) ─────────────────────────
/// Creates a private EphemeralPermission with no members on the dark pool.
/// From here on the TEE RPC refuses to return its data to anyone.
pub fn seal_dark_pool(ctx: Context<SealDarkPool>) -> Result<()> {
    if ctx.accounts.permission.owner == &PERMISSION_PROGRAM_ID && !ctx.accounts.permission.data_is_empty() {
        ctx.accounts.dark.sealed = true;
        return Ok(());
    }
    let id = ctx.accounts.config.cabinet_id;
    let bump = ctx.accounts.dark.bump;
    let seeds: &[&[u8]] = &[SEED_DARK, &[id], &[bump]];
    CreateEphemeralPermissionCpi {
        payer: ctx.accounts.dark.to_account_info(),
        permissioned_account: ctx.accounts.dark.to_account_info(),
        permission: ctx.accounts.permission.to_account_info(),
        vault: ctx.accounts.ephemeral_vault.to_account_info(),
        magic_program: ctx.accounts.magic_program.to_account_info(),
        permission_program: ctx.accounts.permission_program.to_account_info(),
        args: EphemeralMembersArgs { is_private: true, members: vec![] },
    }
    .invoke_signed(&[seeds])?;
    ctx.accounts.dark.sealed = true;
    Ok(())
}

#[derive(Accounts)]
pub struct SealDarkPool<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_DARK, &[config.cabinet_id]], bump = dark.bump)]
    pub dark: Box<Account<'info, DarkPool>>,
    /// CHECK: derived under the Permission Program
    #[account(mut, seeds = [PERMISSION_SEED, dark.key().as_ref()], bump, seeds::program = PERMISSION_PROGRAM_ID)]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: address-checked
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: address-checked
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: address-checked
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

// ───────────────────────── admin_undelegate (ER) ─────────────────────────
/// Recovery path: close the dark permission and return cabinet + dark to L1.
pub fn admin_undelegate(ctx: Context<AdminUndelegate>) -> Result<()> {
    let id = ctx.accounts.config.cabinet_id;
    if ctx.accounts.permission.owner == &PERMISSION_PROGRAM_ID && !ctx.accounts.permission.data_is_empty() {
        let bump = ctx.accounts.dark.bump;
        let seeds: &[&[u8]] = &[SEED_DARK, &[id], &[bump]];
        CloseEphemeralPermissionCpi {
            payer: ctx.accounts.dark.to_account_info(),
            permissioned_account: ctx.accounts.dark.to_account_info(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            authority: ctx.accounts.dark.to_account_info(),
            authority_is_signer: false,
        }
        .invoke_signed(&[seeds])?;
    }
    ctx.accounts.dark.sealed = false;
    ctx.accounts.dark.exit(&crate::ID)?;
    ctx.accounts.cabinet.exit(&crate::ID)?;
    MagicIntentBundleBuilder::new(
        ctx.accounts.authority.to_account_info(),
        ctx.accounts.magic_context.to_account_info(),
        ctx.accounts.magic_program.to_account_info(),
    )
    .commit_and_undelegate(&[ctx.accounts.cabinet.to_account_info(), ctx.accounts.dark.to_account_info()])
    .build_and_invoke()?;
    Ok(())
}

#[commit]
#[derive(Accounts)]
pub struct AdminUndelegate<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(has_one = authority, seeds = [SEED_CONFIG, &[config.cabinet_id]], bump = config.bump)]
    pub config: Box<Account<'info, CabinetConfig>>,
    #[account(mut, seeds = [SEED_CABINET, &[config.cabinet_id]], bump = cabinet.bump)]
    pub cabinet: Box<Account<'info, CabinetState>>,
    #[account(mut, seeds = [SEED_DARK, &[config.cabinet_id]], bump = dark.bump)]
    pub dark: Box<Account<'info, DarkPool>>,
    /// CHECK: derived under the Permission Program
    #[account(mut, seeds = [PERMISSION_SEED, dark.key().as_ref()], bump, seeds::program = PERMISSION_PROGRAM_ID)]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: address-checked
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: address-checked
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
}
