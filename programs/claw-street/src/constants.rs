//! Shared game constants. Mirrored in `scripts/lib/math.ts` and `app/src/lib/math.ts`.
use anchor_lang::prelude::*;

/// Cabinet floor is a GRID x GRID square in integer grid units.
pub const GRID: i32 = 1000;
/// Prize chute (front-right corner). Capsules that slip move toward this point.
pub const CHUTE_X: i32 = 900;
pub const CHUTE_Z: i32 = 900;
/// Capsules never slip closer than this to the chute centre (they stay on the floor).
pub const CHUTE_KEEP_OUT: i32 = 90;
/// Max claw travel per `move_claw` tx, per axis.
pub const MAX_STEP: i32 = 80;
/// Claw parks here at the start of each turn.
pub const CLAW_HOME_X: i32 = 120;
pub const CLAW_HOME_Z: i32 = 120;

pub const MAX_CAPSULES: usize = 12;
pub const QUEUE_LEN: usize = 16;
pub const RECENT_WINS: usize = 5;
pub const BOARD_LEN: usize = 8;

pub const BPS: u64 = 10_000;
/// Slip pulls the capsule this fraction of the way to the chute: [SLIP_MIN_BPS, SLIP_MIN_BPS + SLIP_SPAN_BPS).
pub const SLIP_MIN_BPS: u64 = 1_500;
pub const SLIP_SPAN_BPS: u64 = 5_000;
/// A miss nudges capsules whose centre lies within NUDGE_RADIUS_BPS of their radius from the claw.
pub const NUDGE_RADIUS_BPS: u64 = 15_000;
pub const NUDGE_MAX: i32 = 40;
pub const MAX_NUDGED: usize = 2;
pub const MIN_RADIUS: u16 = 30;
pub const MAX_RADIUS: u16 = 120;

/// If the VRF callback has not landed this many seconds after a drop, anyone may cancel the drop.
pub const VRF_TIMEOUT_SECS: i64 = 30;
/// Session keys may live at most this long.
pub const MAX_SESSION_SECS: i64 = 24 * 60 * 60;
/// Demo faucet: amount (base units of dUSDC) and cooldown.
pub const FAUCET_AMOUNT: u64 = 20_000_000;
pub const FAUCET_COOLDOWN_SECS: i64 = 60 * 60;
pub const MAX_CREDITS_PER_BUY: u32 = 50;

// ───────────── Assets ─────────────
/// Slot 0 is the cash leg (dUSDC, fixed at $1); 1 dSOL, 2 dBTC, 3 dETH are priced by the oracle.
pub const NUM_MINTS: usize = 4;
pub const CASH: usize = 0;
pub const DECIMALS: [u32; NUM_MINTS] = [6, 9, 8, 8];
/// Oracle prices are USD with 8 decimals; USD amounts in this program use 6 decimals (micro-USD).
pub const PRICE_ONE: u64 = 100_000_000;

/// MagicBlock Pricing Oracle (Pyth Lazer feeds republished on the Ephemeral Rollup).
pub const ORACLE_PROGRAM: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
/// FEEDS[i] prices asset i + 1.
pub const FEEDS: [Pubkey; NUM_MINTS - 1] = [
    pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"), // SOL/USD
    pubkey!("71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr"), // BTC/USD
    pubkey!("5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG"), // ETH/USD
];
pub const MAX_PRICE_AGE_SECS: i64 = 20;

// ───────────── The Lift: a trade carries the prize up ─────────────
/// Grip runs from 0 to this.
pub const LIFT_FULL: u32 = 1_000_000;
/// The entry price is the first one published this long after the drop, so the player cannot know it.
pub const LIFT_DELAY_SECS: i64 = 2;
/// A price move of this many ppm is worth the whole grip range when a lift starts.
pub const LIFT_WIDTH_PPM: i64 = 1_200;
/// That width shrinks evenly to its minimum over this long, so the claw grows more sensitive.
pub const LIFT_CLOSE_SECS: i64 = 20;
pub const LIFT_MIN_WIDTH_PPM: i64 = 60;
/// Closer than this to either end counts as reaching it.
pub const LIFT_SNAP: u32 = 5_000;
/// A lift still open this long after the drop is rolled against the grip it has left.
pub const LIFT_MAX_SECS: i64 = 32;
/// How far a dropped capsule slides toward the chute.
pub const LIFT_SLIP_BPS: u16 = 3_000;
/// `drop_at` while a lift hangs: far enough ahead that `expire_turn` cannot refund it.
pub const LIFT_NO_REFUND: i64 = i64::MAX / 2;

pub const LIFT_WAIT: u8 = 1;
pub const LIFT_LIVE: u8 = 2;
/// Full grip or out of time: waiting for `land_lift`.
pub const LIFT_OUT: u8 = 3;
pub const LIFT_LOST: u8 = 4;
pub const LIFT_LANDED: u8 = 5;

/// Spread charged on every `trade`, so oracle latency cannot be farmed.
pub const TRADE_SPREAD_BPS: u64 = 50;

/// The floor tilts when SOL has moved at least this much since the last tilt.
pub const TILT_MIN_PPM: i64 = 300;
pub const TILT_PPM_PER_STEP: i64 = 25;
pub const TILT_MAX_STEP: i64 = 40;
/// The floor leans at most this far from level, so a long trend cannot pile every capsule on one wall.
pub const TILT_MAX_LEAN: i32 = 120;

// ───────────── Self-refill ─────────────
/// Home (x, z, radius) per slot; a refill lands here plus a small VRF jitter.
pub const HOME: [(i32, i32, u16); MAX_CAPSULES] = [
    (220, 300, 60), (420, 220, 55), (640, 320, 50), (300, 560, 60),
    (560, 600, 55), (760, 520, 50), (180, 780, 50), (460, 820, 55),
    (820, 220, 55), (680, 760, 50), (120, 480, 60), (520, 420, 50),
];
/// Slots that hold sealed dark-pool capsules.
pub const DARK_SLOTS: [usize; 4] = [7, 8, 9, 11];
/// Open capsules are filled to a random value in [OPEN_USD_MIN, OPEN_USD_MIN + OPEN_USD_SPAN).
pub const OPEN_USD_MIN: u64 = 500_000;
pub const OPEN_USD_SPAN: u64 = 450_000;
/// Dark-pool tiers: (cumulative weight out of 100, micro-USD, tier).
pub const DARK_TIERS: [(u16, u64, u8); 4] = [(60, 350_000, 1), (90, 1_100_000, 2), (99, 3_000_000, 2), (100, 20_000_000, 3)];
pub const DARK_MAX_USD: u64 = 20_000_000;

// ───────────── Face-off: two players, one play each, the oracle decides ─────────────
pub const FACEOFF_SLOTS: usize = 8;
/// The entry price is the first one published this long after the match, so neither side can know it.
pub const FACEOFF_DELAY_SECS: i64 = 2;
/// Length of a face-off, from the entry price to the exit price.
pub const FACEOFF_SECS: i64 = 20;
/// A price recorded later than this after its deadline voids the face-off and returns both stakes.
pub const FACEOFF_GRACE_SECS: i64 = 6;
/// An offer nobody takes is returned after this long.
pub const FACEOFF_OPEN_SECS: i64 = 120;
/// Winnings nobody has collected hold their slot this long. Anyone can deliver them before that.
pub const FACEOFF_KEEP_SECS: i64 = 3_600;
/// Against the house the price must move more than this in the player's favour.
pub const FACEOFF_HOUSE_EDGE_PPM: i64 = 100;

pub const FACE_EMPTY: u8 = 0;
/// Waiting for a rival.
pub const FACE_OPEN: u8 = 1;
/// Both stakes in, waiting for the entry price.
pub const FACE_MATCHED: u8 = 2;
pub const FACE_LIVE: u8 = 3;
pub const FACE_DONE: u8 = 4;

pub const FACE_A_WINS: u8 = 1;
/// The rival won, or the house did.
pub const FACE_B_WINS: u8 = 2;
/// Tie, late price or no rival: stakes returned.
pub const FACE_VOID: u8 = 3;

pub const SEED_CONFIG: &[u8] = b"config";
pub const SEED_CABINET: &[u8] = b"cabinet";
pub const SEED_DARK: &[u8] = b"darkpool";
pub const SEED_VAULT: &[u8] = b"vault";
pub const SEED_PLAYER: &[u8] = b"player";
pub const SEED_ARENA: &[u8] = b"arena";
pub const SEED_LIFT: &[u8] = b"lift";
pub const SEED_FAUCET: &[u8] = b"faucet";

/// Capsule kinds.
pub const KIND_OPEN: u8 = 0;
pub const KIND_DARK: u8 = 1;

/// Outcomes.
pub const OUTCOME_NONE: u8 = 0;
pub const OUTCOME_HELD: u8 = 1;
pub const OUTCOME_SLIP: u8 = 2;
pub const OUTCOME_MISS: u8 = 3;

pub const NO_CAPSULE: u8 = 255;
