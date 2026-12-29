export const GAME_META = Object.freeze({
  id: 'G0047',
  title: 'Bubble Jumper',
  version: '0.1.0-scaffold',
});

/**
 * Logical design resolution used to keep gameplay consistent across
 * desktop and mobile screen sizes.
 */
export const VIRTUAL_VIEWPORT = Object.freeze({
  width: 1280,
  height: 720,
});

/**
 * Canonical single-screen layout zones inside VIRTUAL_VIEWPORT.
 * All levels, platforms, HUD clearances, and spawn points reference these bounds.
 */
export const WORLD_LAYOUT = Object.freeze({
  left: 0,
  right: VIRTUAL_VIEWPORT.width,
  top: 0,
  bottom: VIRTUAL_VIEWPORT.height,
  /** Top band reserved for the HUD overlay so key platforms stay unobstructed. */
  hudSafeTop: 92,
  /** Horizontal inner margin for interactive ledges and goal elements. */
  sideMargin: 48,
  /** Top Y coordinate of the primary ground surface. */
  groundY: 620,
  /** Thickness of the ground strip extending to the bottom edge. */
  groundHeight: 100,
});

export const LOOP_CONFIG = Object.freeze({
  fixedTimeStep: 1 / 60,
  maxDeltaSeconds: 0.05,
});

export const GAME_STATES = Object.freeze({
  BOOT: 'boot',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_COMPLETE: 'level_complete',
  GAME_OVER: 'game_over',
});

/**
 * Physics tuning constants for crisp, natural platformer feel.
 */
export const PHYSICS_CONFIG = Object.freeze({
  gravity: 1480,
  fallGravityMultiplier: 1.32,
  maxFallSpeed: 920,
  groundAcceleration: 2400,
  groundDeceleration: 2800,
  airAcceleration: 1550,
  airDeceleration: 650,
  jumpCutMultiplier: 0.48,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  buoyancyForce: -420,
  /** Maximum travel distance per physics sub-step (prevents tunneling through thin surfaces). */
  maxSubStepDistance: 8,
  /** Safety cap on sub-steps per fixed tick. */
  maxSubSteps: 12,
  /** Epsilon strip beneath player feet used for stable ground detection. */
  groundProbeDistance: 2,
  /** Tolerance for swept one-way platform landing detection. */
  oneWayTolerance: 4,
  /** Minimum downward velocity (px/s) treated as a true landing impact. */
  minLandingSpeed: 40,
});

/**
 * Player dimensions and base movement defaults.
 */
export const PLAYER_CONFIG = Object.freeze({
  width: 44,
  height: 56,
  moveSpeed: 340,
  jumpForce: 680,
  maxLives: 3,
});

/**
 * Bubble creation & floating-platform mechanic tuning constants.
 */
export const BUBBLE_CONFIG = Object.freeze({
  defaultRadius: 24,
  platformWidth: 88,
  platformHeight: 30,
  maxActiveBubbles: 6,
  inflateDuration: 0.16,
  defaultLifetimeSeconds: 4.5,
  warningDuration: 1.1,
  popDuration: 0.22,
  spawnCooldown: 0.22,
  inputBufferTime: 0.1,
  initialRiseSpeed: 95,
  riseDuration: 0.55,
  hoverBobAmplitude: 5,
  hoverBobSpeed: 2.6,
  bounceMultiplier: 1.25,
});

/**
 * Unified input action names shared across keyboard and touch inputs.
 */
export const INPUT_ACTIONS = Object.freeze({
  LEFT: 'left',
  RIGHT: 'right',
  JUMP: 'jump',
  BUBBLE: 'bubble',
  PAUSE: 'pause',
});
