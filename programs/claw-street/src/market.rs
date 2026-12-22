//! Oracle reads and price math. Integer only: prices are USD x 1e8, values are micro-USD.
use crate::constants::*;
use crate::errors::ClawError;
use anchor_lang::prelude::*;

/// `PriceUpdateV3` layout with Full verification: 8 discriminator + 32 write authority +
/// 1 verification tag + 32 feed id, then price i64, conf u64, exponent i32, publish_time i64.
/// The stored exponent is not trustworthy on this oracle, so the documented -8 is used instead.
const VERIFICATION: usize = 40;
const PRICE: usize = 73;
const PUBLISH_TIME: usize = 93;

/// Parse a feed account's data. `None` if it is short, not fully verified, or not positive.
pub fn parse_feed(data: &[u8]) -> Option<(u64, i64)> {
    if data.len() < PUBLISH_TIME + 8 || data[VERIFICATION] != 1 {
        return None;
    }
    let price = i64::from_le_bytes(data[PRICE..PRICE + 8].try_into().ok()?);
    let ts = i64::from_le_bytes(data[PUBLISH_TIME..PUBLISH_TIME + 8].try_into().ok()?);
    (price > 0).then_some((price as u64, ts))
}

/// Verified price of asset `m`. Cash is always $1.
pub fn read_price(feed: &AccountInfo, m: usize, now: i64) -> Result<u64> {
    if m == CASH {
        return Ok(PRICE_ONE);
    }
    Ok(read_feed(feed, m, now)?.0)
}

/// Price and publish time of asset `m`: pinned feed address, oracle owner, positive and fresh.
pub fn read_feed(feed: &AccountInfo, m: usize, now: i64) -> Result<(u64, i64)> {
    require!(m != CASH && m < NUM_MINTS, ClawError::InvalidParams);
    require_keys_eq!(*feed.key, FEEDS[m - 1], ClawError::WrongFeed);
    require_keys_eq!(*feed.owner, ORACLE_PROGRAM, ClawError::WrongFeed);
    let (price, ts) = parse_feed(&feed.try_borrow_data()?).ok_or(ClawError::BadPrice)?;
    require!((now - ts).abs() <= MAX_PRICE_AGE_SECS, ClawError::StalePrice);
    Ok((price, ts))
}

/// Token units of asset `m` to micro-USD, rounded down.
pub fn units_to_usd(m: usize, units: u64, price: u64) -> Option<u64> {
    let v = (units as u128).checked_mul(price as u128)? / (100 * 10u128.pow(DECIMALS[m]));
    u64::try_from(v).ok()
}

/// Micro-USD to token units of asset `m`, rounded down.
pub fn usd_to_units(m: usize, usd: u64, price: u64) -> Option<u64> {
    if price == 0 {
        return None;
    }
    let v = (usd as u128).checked_mul(100 * 10u128.pow(DECIMALS[m]))? / price as u128;
    u64::try_from(v).ok()
}

/// Signed move from `entry` to `now` in parts per million, clamped to i32.
pub fn move_ppm(entry: u64, now: u64) -> i32 {
    if entry == 0 {
        return 0;
    }
    let d = (now as i128 - entry as i128) * 1_000_000 / entry as i128;
    d.clamp(i32::MIN as i128, i32::MAX as i128) as i32
}

/// Grip bonus for a call: positive when the market moved the player's way, capped both ways.
pub fn boost_bps(side: i8, ppm: i32) -> i16 {
    (side as i64 * ppm as i64 * BOOST_BPS_PER_PPM).clamp(-MAX_BOOST_BPS, MAX_BOOST_BPS) as i16
}

/// Base grip from aim, plus the market boost, kept inside [GRIP_FLOOR_BPS, GRIP_CEIL_BPS].
pub fn boosted_grip(base: u16, boost: i16) -> u16 {
    (base as i64 + boost as i64).clamp(GRIP_FLOOR_BPS, GRIP_CEIL_BPS) as u16
}

/// Horizontal floor shift for a SOL move: right when it rises, left when it falls, 0 below the threshold.
pub fn tilt_step(ppm: i32) -> i32 {
    let p = ppm as i64;
    if p.abs() < TILT_MIN_PPM {
        return 0;
    }
    (p / TILT_PPM_PER_STEP).clamp(-TILT_MAX_STEP, TILT_MAX_STEP) as i32
}

/// Limit a tilt so the average displacement from home (`lean`) stays within TILT_MAX_LEAN.
/// If slips already pushed the average past the limit, the floor may only swing back.
pub fn bounded_step(step: i32, lean: i32) -> i32 {
    if step > 0 {
        step.min((TILT_MAX_LEAN - lean).max(0))
    } else {
        step.max((-TILT_MAX_LEAN - lean).min(0))
    }
}

/// Value leaving a trade after the spread.
pub fn after_spread(usd: u64) -> u64 {
    (usd as u128 * (BPS - TRADE_SPREAD_BPS) as u128 / BPS as u128) as u64
}

#[cfg(test)]
mod tests {
    use super::*;

    const SOL: u64 = 5_669_662_500; // $56.69
    const BTC: u64 = 4_478_303_374_793; // $44,783

    #[test]
    fn feed_parsing_rejects_bad_accounts() {
        let mut d = vec![0u8; 144];
        d[VERIFICATION] = 1;
        d[PRICE..PRICE + 8].copy_from_slice(&(SOL as i64).to_le_bytes());
        d[PUBLISH_TIME..PUBLISH_TIME + 8].copy_from_slice(&1_700_000_000i64.to_le_bytes());
        assert_eq!(parse_feed(&d), Some((SOL, 1_700_000_000)));
        assert_eq!(parse_feed(&d[..100]), None);
        d[VERIFICATION] = 0;
        assert_eq!(parse_feed(&d), None);
        d[VERIFICATION] = 1;
        d[PRICE..PRICE + 8].copy_from_slice(&(-1i64).to_le_bytes());
        assert_eq!(parse_feed(&d), None);
    }

    #[test]
    fn only_a_pinned_fresh_oracle_feed_gives_a_price() {
        let mut data = vec![0u8; 134];
        data[40] = 1;
        data[73..81].copy_from_slice(&5_669_662_500i64.to_le_bytes());
        data[93..101].copy_from_slice(&1_000i64.to_le_bytes());
        let mut read = |key: Pubkey, owner: Pubkey, now: i64| {
            let mut lamports = 1;
            let mut d = data.clone();
            read_price(&AccountInfo::new(&key, false, false, &mut lamports, &mut d, &owner, false), 1, now).ok()
        };
        assert_eq!(read(FEEDS[0], ORACLE_PROGRAM, 1_000 + MAX_PRICE_AGE_SECS), Some(5_669_662_500));
        assert_eq!(read(FEEDS[0], ORACLE_PROGRAM, 1_001 + MAX_PRICE_AGE_SECS), None); // one second too old
        assert_eq!(read(FEEDS[1], ORACLE_PROGRAM, 1_000), None); // another asset's feed
        assert_eq!(read(FEEDS[0], crate::ID, 1_000), None); // right address, wrong owner
    }

    #[test]
    fn value_round_trips_without_creating_money() {
        for (m, p) in [(0, PRICE_ONE), (1, SOL), (2, BTC), (3, 145_556_595_515)] {
            for usd in [350_000u64, 950_000, 1_100_000, 20_000_000] {
                let back = units_to_usd(m, usd_to_units(m, usd, p).unwrap(), p).unwrap();
                assert!(back <= usd && usd - back < 1_000, "m={m} usd={usd} back={back}");
            }
        }
        assert_eq!(units_to_usd(1, 1_000_000_000, SOL), Some(56_696_625));
        assert_eq!(usd_to_units(1, 1, 0), None);
    }

    #[test]
    fn boost_follows_the_call_and_is_capped() {
        let up = move_ppm(SOL, SOL + SOL / 10_000); // +1 bp
        assert!((99..=100).contains(&up));
        assert_eq!(boost_bps(1, 100), 300);
        assert_eq!(boost_bps(-1, 100), -300);
        assert_eq!(boost_bps(0, 100_000), 0);
        assert_eq!(boost_bps(1, i32::MAX), MAX_BOOST_BPS as i16);
        assert_eq!(boost_bps(-1, i32::MAX), -MAX_BOOST_BPS as i16);
        assert_eq!(move_ppm(0, SOL), 0);
    }

    #[test]
    fn grip_never_leaves_its_bounds() {
        assert_eq!(boosted_grip(8_000, 1_500), 9_500);
        assert_eq!(boosted_grip(9_000, 1_500), GRIP_CEIL_BPS as u16);
        assert_eq!(boosted_grip(1_000, -1_500), GRIP_FLOOR_BPS as u16);
        assert_eq!(boosted_grip(5_000, 0), 5_000);
    }

    #[test]
    fn tilt_has_a_threshold_and_a_cap() {
        assert_eq!(tilt_step(299), 0);
        assert_eq!(tilt_step(300), 12);
        assert_eq!(tilt_step(-300), -12);
        assert_eq!(tilt_step(1_000_000), 40);
    }

    #[test]
    fn a_long_trend_cannot_pile_capsules_on_a_wall() {
        let mut lean = 0;
        for _ in 0..1_000 {
            lean += bounded_step(40, lean);
        }
        assert_eq!(lean, TILT_MAX_LEAN);
        assert_eq!(bounded_step(-40, lean), -40);
        assert_eq!(bounded_step(40, 500), 0);
        assert_eq!(bounded_step(-40, -500), 0);
    }

    #[test]
    fn a_round_trip_trade_always_loses_the_spread() {
        let start = 1_000_000_000; // 1 dSOL
        let usd = after_spread(units_to_usd(1, start, SOL).unwrap());
        let cash = usd_to_units(0, usd, PRICE_ONE).unwrap();
        let back = usd_to_units(1, after_spread(units_to_usd(0, cash, PRICE_ONE).unwrap()), SOL).unwrap();
        assert!(back < start && back > start * 98 / 100);
    }
}
