import { INPUT_ACTIONS, PHYSICS_CONFIG } from '../config/constants.js';

/**
 * Moves a numeric value toward a target by at most `maxDelta`.
 *
 * @param {number} current
 * @param {number} target
 * @param {number} maxDelta
 * @returns {number}
 */
function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}

/**
 * Complete player physics system implementing:
 * - Responsive horizontal movement (acceleration & deceleration on ground vs air)
 * - Natural jumping (coyote time, jump buffering, variable jump height)
 * - Gravity with snappy fall multiplier & terminal velocity clamping
 * - Sub-stepped, axis-separated motion & collision integration so the player
 *   never tunnels through solid platforms or snags on corners
 * - Reliable ground & landing telemetry tracking
 * - Buoyancy force hook for future bubble mechanics
 */
export class PhysicsSystem {
  constructor() {
    this.config = { ...PHYSICS_CONFIG };
  }

  init() {
    this.config = { ...PHYSICS_CONFIG };
  }

  /**
   * Advance forces, velocity, sub-stepped axis-separated integration, and
   * terrain collision resolution for a fixed-timestep tick.
   *
   * @param {number} dt Fixed delta time in seconds.
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input Current input snapshot.
   * @param {object | null} [level=null] Active level geometry.
   * @param {import('./CollisionSystem.js').CollisionSystem | null} [collisionSystem=null]
   */
  update(dt, player, input, level = null, collisionSystem = null) {
    player.prevX = player.x;
    player.prevY = player.y;
    player.wasGrounded = player.isGrounded;

    // 1. Horizontal movement velocity update
    this.applyHorizontalMovement(dt, player, input);

    // 2. Jump timers & execution (coyote time, jump buffer, variable jump cut)
    const jumpedThisTick = this.applyJumpLogic(dt, player, input);

    // 3. Gravity & vertical velocity clamp
    this.applyGravity(dt, player);

    // Track peak downward speed & airtime before sub-stepping zeroes vy on contact
    if (!player.isGrounded && !jumpedThisTick) {
      player.airTime += dt;
    } else if (jumpedThisTick) {
      player.airTime = dt;
      player.peakFallSpeed = 0;
    }
    if (player.vy > player.peakFallSpeed) {
      player.peakFallSpeed = player.vy;
    }

    // 4. Integrate position using dynamic sub-stepping + axis-separated collision
    if (collisionSystem) {
      this.integrateWithCollisions(dt, player, level, collisionSystem);
    } else {
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.isGrounded = false;
    }
  }

  /**
   * Update horizontal velocity with crisp ground traction and responsive air control.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input
   */
  applyHorizontalMovement(dt, player, input) {
    const moveDir =
      (input[INPUT_ACTIONS.RIGHT] ? 1 : 0) -
      (input[INPUT_ACTIONS.LEFT] ? 1 : 0);

    if (moveDir !== 0) {
      player.facing = moveDir;
      const accel = player.isGrounded
        ? this.config.groundAcceleration
        : this.config.airAcceleration;
      player.vx = moveToward(player.vx, moveDir * player.moveSpeed, accel * dt);
    } else {
      const decel = player.isGrounded
        ? this.config.groundDeceleration
        : this.config.airDeceleration;
      player.vx = moveToward(player.vx, 0, decel * dt);
    }

    // Avoid microscopic floating-point velocity drift when coming to a stop
    if (Math.abs(player.vx) < 0.01) {
      player.vx = 0;
    }
  }

  /**
   * Manage coyote time, jump buffering, takeoff impulse, and early-release jump cut.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input
   * @returns {boolean} True if a jump launched during this tick.
   */
  applyJumpLogic(dt, player, input) {
    if (player.isGrounded) {
      player.coyoteTimer = this.config.coyoteTime;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    const jumpHeld = Boolean(input[INPUT_ACTIONS.JUMP]);
    const jumpPressed = jumpHeld && !player.jumpHeldLastFrame;
    const jumpReleased = !jumpHeld && player.jumpHeldLastFrame;
    player.jumpHeldLastFrame = jumpHeld;

    if (jumpPressed) {
      player.jumpBufferTimer = this.config.jumpBufferTime;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    let jumped = false;
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = -player.jumpForce;
      player.isGrounded = false;
      player.groundSurface = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.onJump();
      jumped = true;
    }

    // Variable jump height for crisp short hops vs full jumps
    if (jumpReleased && player.vy < 0) {
      player.vy *= this.config.jumpCutMultiplier;
    }

    return jumped;
  }

  /**
   * Apply gravity (slightly heavier while descending) and cap terminal fall velocity.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   */
  applyGravity(dt, player) {
    const gravityMultiplier = player.vy > 0 ? this.config.fallGravityMultiplier : 1;
    player.vy += this.config.gravity * gravityMultiplier * dt;
    if (player.vy > this.config.maxFallSpeed) {
      player.vy = this.config.maxFallSpeed;
    }
  }

  /**
   * Move player in small axis-separated sub-steps so fast horizontal or vertical
   * motion never tunnels through solid surfaces or snags on corners.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   * @param {import('./CollisionSystem.js').CollisionSystem} collisionSystem
   */
  integrateWithCollisions(dt, player, level, collisionSystem) {
    const totalDx = player.vx * dt;
    const totalDy = player.vy * dt;
    const maxDisplacement = Math.max(Math.abs(totalDx), Math.abs(totalDy));

    const steps = Math.min(
      this.config.maxSubSteps,
      Math.max(1, Math.ceil(maxDisplacement / this.config.maxSubStepDistance))
    );
    const subDt = dt / steps;

    let landedSurface = null;

    for (let i = 0; i < steps; i += 1) {
      // Horizontal pass first
      if (player.vx !== 0) {
        player.x += player.vx * subDt;
        collisionSystem.resolveHorizontal(player, level);
      }

      // Vertical pass second
      const stepStartY = player.y;
      if (player.vy !== 0) {
        player.y += player.vy * subDt;
      }
      const verticalResult = collisionSystem.resolveVertical(
        player,
        level,
        stepStartY
      );
      if (verticalResult.landedSurface) {
        landedSurface = verticalResult.landedSurface;
      }

      // Stop extra sub-steps once both velocities are completely zeroed
      if (player.vx === 0 && player.vy === 0) {
        break;
      }
    }

    // Final ground probe handles resting seamlessly on platforms between frames
    if (landedSurface) {
      player.isGrounded = true;
      player.groundSurface = landedSurface;
    } else {
      const probed = collisionSystem.detectGround(player, level);
      if (probed && player.vy >= 0) {
        player.y = probed.y - player.height;
        player.vy = 0;
        player.isGrounded = true;
        player.groundSurface = probed;
      } else {
        player.isGrounded = false;
        player.groundSurface = null;
      }
    }
  }

  /**
   * Helper hook for applying vertical buoyancy when riding/inside a bubble.
   *
   * @param {object} body Entity with velocity properties.
   * @param {number} dt
   */
  applyBuoyancy(body, dt) {
    body.vy += this.config.buoyancyForce * dt;
  }
}
