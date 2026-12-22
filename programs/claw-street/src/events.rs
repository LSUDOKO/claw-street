use anchor_lang::prelude::*;

#[event]
pub struct QueueJoined { pub player: Pubkey, pub position: u8, pub credits_left: u32 }
#[event]
pub struct TurnStarted { pub player: Pubkey, pub round: u64, pub expires_at: i64 }
#[event]
pub struct ClawMoved { pub player: Pubkey, pub x: i32, pub z: i32, pub seq: u32 }
#[event]
pub struct DropInitiated { pub player: Pubkey, pub round: u64, pub x: i32, pub z: i32, pub capsule_id: u16, pub align_err_bps: u16, pub call_asset: u8, pub call_side: i8, pub entry: u64, pub exit: u64, pub move_ppm: i32, pub boost_bps: i16, pub vrf_nonce: u64 }
#[event]
pub struct GripResolved { pub player: Pubkey, pub round: u64, pub capsule_id: u16, pub align_err_bps: u16, pub grip_bps: u16, pub boost_bps: i16, pub roll_bps: u16, pub outcome: u8 }
#[event]
pub struct CapsuleSlipped { pub capsule_id: u16, pub x: i32, pub z: i32, pub slip_count: u8 }
#[event]
pub struct CapsuleWon { pub player: Pubkey, pub capsule_id: u16, pub kind: u8, pub mint_idx: u8, pub amount: u64, pub usd: u64 }
#[event]
pub struct DarkPoolRevealed { pub capsule_id: u16, pub mint_idx: u8, pub amount: u64, pub tier: u8 }
#[event]
pub struct PrizeSettled { pub winner: Pubkey, pub mint: Pubkey, pub amount: u64 }
#[event]
pub struct TurnExpired { pub player: Pubkey, pub round: u64, pub vrf_cancelled: bool }
#[event]
pub struct CabinetRestocked { pub added: u8, pub active: u8 }
/// A capsule was grabbed and the player went long or short. `grip_bps` comes from aim.
#[event]
pub struct LiftStarted { pub player: Pubkey, pub round: u64, pub nonce: u64, pub capsule_id: u16, pub x: i32, pub z: i32, pub align_err_bps: u16, pub grip_bps: u16, pub asset: u8, pub side: i8 }
/// One oracle price and the grip after it, in millionths. The first one is the entry.
#[event]
pub struct LiftStep { pub nonce: u64, pub price: u64, pub at: i64, pub grip: u32, pub status: u8 }
#[event]
pub struct Traded { pub player: Pubkey, pub from: u8, pub to: u8, pub amount_in: u64, pub amount_out: u64, pub usd: u64, pub price_from: u64, pub price_to: u64 }
/// SOL moved far enough to tilt the floor.
#[event]
pub struct FloorTilted { pub price: u64, pub move_ppm: i32, pub step: i32 }
#[event]
pub struct InventorySynced { pub inventory: [u64; 4] }
#[event]
pub struct FaceOffOpened { pub player: Pubkey, pub id: u32, pub asset: u8, pub side: i8, pub house: bool }
#[event]
pub struct FaceOffMatched { pub id: u32, pub long: Pubkey, pub short: Pubkey, pub asset: u8 }
#[event]
pub struct FaceOffStarted { pub id: u32, pub asset: u8, pub entry: u64, pub entry_at: i64 }
#[event]
pub struct FaceOffDone { pub id: u32, pub asset: u8, pub entry: u64, pub exit: u64, pub move_ppm: i32, pub outcome: u8 }
#[event]
pub struct FaceOffPaid { pub player: Pubkey, pub plays: u32 }
#[event]
pub struct QueueLeft { pub player: Pubkey, pub credits_left: u32 }
