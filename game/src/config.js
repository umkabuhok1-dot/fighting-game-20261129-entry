// Tunables for Ashfall Clash: stage size, round rules, fighter feel.
// Everything the combat and render code shares lives here, so a balance
// tweak is one edit in one place.
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

/** Arena floor: fighters stand on this line, expressed as a share of height. */
export const GROUND_Y = 0.84;
/** How far apart the fighters start, as a share of the stage width. */
export const START_GAP = 0.30;

/** Hitstop: how many frames the world freezes when a blow lands. */
export const HITSTOP_LIGHT = 4;
export const HITSTOP_HEAVY = 7;
export const HITSTOP_SPECIAL = 9;

/** Meter gained for landing a hit, taking a hit, and blocking one. */
export const METER_ON_DEAL = 9;
export const METER_ON_TAKE = 6;
export const METER_ON_BLOCK = 4;

/** Chip damage (through a block) as a share of the move's damage. */
export const CHIP_SHARE = 0.15;

/** Walk speed is in stage-width units per second; jump and gravity in the same units. */
export const GRAVITY = 3.4;

/** Seconds a round intro ("ROUND 1" / "FIGHT!") and a round end ("K.O.!") hold. */
export const INTRO_SECONDS = 1.9;
export const ROUND_END_SECONDS = 2.4;
export const MATCH_END_HOLD = 9999;

/** Best-results key for the local win tally shown on the title screen. */
export const BEST_KEY = 'ashfall-clash-wins-v1';
