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
 * Physics system responsible for responsive horizontal movement,
 * natural jumping (coyote time, jump buffering, variable jump height),
 * gravity with snappy fall arc, velocity integration, and buoyancy hooks.
 */
export class PhysicsSystem {
  constructor() {
    this.config = { ...PHYSICS_CONFIG };
  }

  init() {
    this.config = { ...PHYSICS_CONFIG };
  }

  /**
   * Advance player movement, jump logic, gravity, and position integration.
   * CollisionSystem runs immediately after to resolve platform contacts & bounds.
   *
   * @param {number} dt Fixed delta time in seconds.
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input Current input snapshot.
   */
  update(dt, player, input) {
    // Store previous position so CollisionSystem can perform swept checks (one-way ledges).
    player.prevX = player.x;
    player.prevY = player.y;

    // 1. Horizontal movement with crisp acceleration & deceleration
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

    // 2. Coyote time & jump buffer timers for natural-feeling jumps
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

    // Execute jump if buffered and still within grounded/coyote grace window
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = -player.jumpForce;
      player.isGrounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.onJump();
    }

    // Variable jump height: releasing jump early while ascending cuts upward velocity
    if (jumpReleased && player.vy < 0) {
      player.vy *= this.config.jumpCutMultiplier;
    }

    // 3. Gravity integration (slightly stronger when falling for a responsive arc)
    const gravityMultiplier = player.vy > 0 ? this.config.fallGravityMultiplier : 1;
    player.vy += this.config.gravity * gravityMultiplier * dt;
    if (player.vy > this.config.maxFallSpeed) {
      player.vy = this.config.maxFallSpeed;
    }

    // 4. Integrate position; CollisionSystem will resolve grounding & bounds
    player.wasGrounded = player.isGrounded;
    player.isGrounded = false;

    player.x += player.vx * dt;
    player.y += player.vy * dt;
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
