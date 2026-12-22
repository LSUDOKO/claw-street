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

/// Grip after the price goes from `prev` to `price`, `elapsed` seconds into a lift. The step is never
/// larger than the distance to the nearer end, which keeps rises and falls of one size equal.
pub fn lift_step(grip: u32, side: i8, prev: u64, price: u64, elapsed: i64) -> u32 {
    if prev == 0 {
        return grip;
    }
    let width = (LIFT_WIDTH_PPM * (LIFT_CLOSE_SECS - elapsed) / LIFT_CLOSE_SECS).max(LIFT_MIN_WIDTH_PPM);
    let d = side as i128 * (price as i128 - prev as i128) * 1_000_000 * LIFT_FULL as i128 / (prev as i128 * width as i128);
    let cap = grip.min(LIFT_FULL - grip) as i128;
    let g = (grip as i128 + d.clamp(-cap, cap)) as u32;
    if g <= LIFT_SNAP {
        0
    } else if g >= LIFT_FULL - LIFT_SNAP {
        LIFT_FULL
    } else {
        g
    }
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
    fn a_rise_and_a_fall_of_one_size_move_the_grip_equally() {
        for grip in [50_000u32, 200_000, 500_000, 800_000, 950_000] {
            for ppm in [1i64, 40, 300, 5_000, 200_000] {
                for elapsed in [0, 7, 19, 40] {
                    let at = |p: i64, side: i8| lift_step(grip, side, 1_000_000_000, (1_000_000_000 + p * 1_000) as u64, elapsed) as i64;
                    let (up, down) = (at(ppm, 1), at(-ppm, 1));
                    assert!((up + down - 2 * grip as i64).abs() <= LIFT_SNAP as i64, "{grip} {ppm} {elapsed}: {up} {down}");
                    assert_eq!((at(-ppm, -1), at(ppm, -1)), (up, down)); // short mirrors long
                }
            }
        }
        assert_eq!(lift_step(500_000, 1, 0, SOL, 0), 500_000);
        assert_eq!(move_ppm(0, SOL), 0);
    }

    #[test]
    fn the_claw_grows_more_sensitive() {
        let step = |t| lift_step(500_000, 1, 1_000_000_000, 1_000_020_000, t);
        assert!(step(0) < step(10) && step(10) < step(19));
        assert_eq!(step(20), step(500));
    }

    /// Fair coin-flip prices, many lifts: the grip a lift starts with is how often it wins.
    #[test]
    fn grip_is_the_chance_to_win_when_the_market_has_no_trend() {
        let mut s = 7u64;
        let mut flip = || { s ^= s << 13; s ^= s >> 7; s ^= s << 17; s };
        for start in [200_000u32, 350_000, 500_000, 800_000] {
            let mut won = 0u64;
            for _ in 0..20_000 {
                let (mut grip, mut price) = (start, 1_000_000_000i64);
                for t in 1.. {
                    let next = price + (flip() % 201) as i64 * 1_000 * if flip() & 8 == 0 { 1 } else { -1 };
                    grip = lift_step(grip, 1, price as u64, next as u64, t);
                    price = next;
                    if grip == 0 || grip == LIFT_FULL { break; }
                }
                won += (grip == LIFT_FULL) as u64;
            }
            let rate = won as i64 * 1_000_000 / 20_000;
            assert!((rate - start as i64).abs() < 15_000, "start {start} won {rate}");
        }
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
