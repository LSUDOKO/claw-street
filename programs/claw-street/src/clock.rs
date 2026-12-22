//! Which clock is calling? Only our own schedule may bring a price into a lift or a face-off.
//!
//! The oracle account changes about 20 times a second. If anyone could tick, a fast player would send
//! the tick at the moment that suits them. The rollup runs a schedule as two top-level instructions:
//! Hydra's `Trigger`, then the scheduled instruction. `Trigger` names the schedule's own account and
//! fails unless that schedule is due and the next instruction is exactly the one stored in it. So a
//! `Trigger` of our schedule right before us proves that nobody picked the moment.
use anchor_lang::prelude::*;
use solana_instructions_sysvar as instructions;

/// Hydra, the program that runs schedules inside the rollup.
pub const HYDRA: Pubkey = pubkey!("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
const TRIGGER: u8 = 1;

/// The schedule of one account. The number is part of the schedule's address, and version 2 is the
/// first one whose tick can prove where it came from.
pub fn task_id(of: &Pubkey) -> i64 {
    (i64::from_le_bytes(of.to_bytes()[..8].try_into().unwrap()) & i64::MAX) ^ 2
}
/// Where the rollup keeps the schedule `authority` made under `task_id`.
pub fn schedule_pda(authority: &Pubkey, task_id: i64) -> Pubkey {
    let seed = solana_sha256_hasher::hashv(&[authority.as_ref(), &task_id.to_le_bytes()]);
    Pubkey::find_program_address(&[b"crank", seed.as_ref()], &HYDRA).0
}
/// True if this instruction was started by the schedule `authority` made for the account `of`.
pub fn is_ours(ixs: &AccountInfo, authority: &Pubkey, of: &Pubkey) -> bool {
    instructions::get_instruction_relative(-1, ixs).is_ok_and(|t| {
        t.program_id == HYDRA && t.data.first() == Some(&TRIGGER) && t.accounts.first().is_some_and(|a| a.pubkey == schedule_pda(authority, task_id(of)))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_schedule_address_is_the_one_on_the_rollup() {
        // Floor 1's first lift schedule, as the live rollup stored it.
        let (authority, lift) = (pubkey!("5XPdQGRroRqUycg4rCsLV5ir7owe87jLn7vDGXjkpFqH"), pubkey!("F65PzAVUQ8PcgJ6Y1EquokmdmNfKyisJAXavAmr5ePdS"));
        assert_eq!(schedule_pda(&authority, task_id(&lift) ^ 2), pubkey!("AyAoszSQSKekCFonaSTHfaGQvg5fvR2HsvfAgV77Umqg"));
        assert_ne!(schedule_pda(&authority, task_id(&lift)), schedule_pda(&lift, task_id(&lift)));
    }
}
