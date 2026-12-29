import { PLAYER_CONFIG } from '../config/constants.js';

/**
 * Main Bubble Jumper player entity.
 * Holds position, velocity, jump-assist timers, and procedural character animation
 * state (idle breathing, running stride, jump stretch, fall tuck, landing squash).
 */
export class Player {
  constructor() {
    this.width = PLAYER_CONFIG.width;
    this.height = PLAYER_CONFIG.height;
    this.moveSpeed = PLAYER_CONFIG.moveSpeed;
    this.jumpForce = PLAYER_CONFIG.jumpForce;

    // Position & motion
    this.x = 0;
    this.y = 0;
    this.prevX = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;

    // Grounding & mechanic flags
    this.isGrounded = false;
    this.wasGrounded = false;
    this.groundSurface = null;
    this.airTime = 0;
    this.peakFallSpeed = 0;
    this.lastLandingImpact = 0;
    this.isInsideBubble = false;

    // Natural jump feel timers
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeldLastFrame = false;

    // Basic procedural animation state
    this.animState = 'idle';
    this.animTime = 0;
    this.runCycle = 0;
    this.blinkTimer = 3.2;
    this.isBlinking = false;
    this.squashX = 1;
    this.squashY = 1;
  }

  /**
   * Reset player position, velocity, jump timers, and animation state.
   *
   * @param {number} x
   * @param {number} y
   */
  reset(x, y) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.isGrounded = true;
    this.wasGrounded = true;
    this.groundSurface = null;
    this.airTime = 0;
    this.peakFallSpeed = 0;
    this.lastLandingImpact = 0;
    this.isInsideBubble = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeldLastFrame = false;
    this.animState = 'idle';
    this.animTime = 0;
    this.runCycle = 0;
    this.squashX = 1;
    this.squashY = 1;
  }

  /**
   * Trigger takeoff stretch animation when a jump executes.
   */
  onJump() {
    this.squashX = 0.8;
    this.squashY = 1.22;
    this.animState = 'jump';
  }

  /**
   * Trigger landing squash animation scaled subtly by impact speed.
   *
   * @param {number} impactSpeed
   */
  onLand(impactSpeed = 0) {
    const strength = Math.min(Math.max(impactSpeed / 850, 0.2), 1);
    this.squashX = 1 + 0.24 * strength;
    this.squashY = 1 - 0.2 * strength;
  }

  /**
   * Trigger a subtle puff/bounce feedback when the player creates a bubble.
   */
  onCreateBubble() {
    this.squashX = 1.12;
    this.squashY = 0.9;
  }

  /**
   * Update animation state machine, run cycle, blink timer, and squash-stretch spring.
   *
   * @param {number} dt
   */
  updateAnimation(dt) {
    this.animTime += dt;

    // Smoothly return squash-and-stretch back to neutral (1, 1)
    const recoverRate = Math.min(1, dt * 14);
    this.squashX += (1 - this.squashX) * recoverRate;
    this.squashY += (1 - this.squashY) * recoverRate;

    // Determine visual animation state
    if (!this.isGrounded) {
      this.animState = this.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(this.vx) > 20) {
      this.animState = 'run';
      const speedRatio = Math.min(Math.abs(this.vx) / this.moveSpeed, 1.3);
      this.runCycle += dt * 13 * Math.max(0.45, speedRatio);
    } else {
      this.animState = 'idle';
      this.runCycle = 0;
    }

    // Periodic friendly eye blink
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = true;
      if (this.blinkTimer <= -0.11) {
        this.isBlinking = false;
        this.blinkTimer = 2.6 + Math.random() * 2.4;
      }
    }
  }

  /**
   * Axis-aligned bounding box used by CollisionSystem.
   *
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Draw the animated Bubble Jumper character anchored at bottom-center so
   * squash-and-stretch stays planted firmly on surfaces.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const cx = this.x + this.width / 2;
    const footY = this.y + this.height;

    const isRunning = this.animState === 'run';
    const isJumping = this.animState === 'jump';
    const isFalling = this.animState === 'fall';

    const idleBob = this.animState === 'idle' ? Math.sin(this.animTime * 3.8) * 2.2 : 0;
    const runBob = isRunning ? Math.abs(Math.sin(this.runCycle)) * -3.5 : 0;
    const leanAngle = isRunning
      ? (this.vx / this.moveSpeed) * 0.1
      : isJumping
        ? this.facing * -0.05
        : isFalling
          ? this.facing * 0.04
          : 0;

    ctx.save();

    // Soft ground contact shadow beneath feet (fades slightly when moving upward)
    const shadowScale = this.isGrounded ? 1 : 0.72;
    ctx.fillStyle = this.isGrounded
      ? 'rgba(4, 15, 28, 0.36)'
      : 'rgba(4, 15, 28, 0.18)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      footY + 1,
      this.width * 0.44 * shadowScale,
      5 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Apply bottom-center transform for squash/stretch & gentle lean
    ctx.translate(cx, footY);
    ctx.rotate(leanAngle);
    ctx.scale(this.squashX, this.squashY);

    // Animated legs/feet
    const stride = isRunning ? Math.sin(this.runCycle) * 7 : 0;
    const leftLift = isRunning
      ? Math.max(0, -Math.cos(this.runCycle)) * 4
      : isJumping
        ? 4
        : isFalling
          ? 2
          : 0;
    const rightLift = isRunning
      ? Math.max(0, Math.cos(this.runCycle)) * 4
      : isJumping
        ? 2
        : isFalling
          ? 5
          : 0;

    ctx.fillStyle = '#1b6d94';
    ctx.beginPath();
    ctx.ellipse(-9 + stride, -4 - leftLift, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(9 - stride, -4 - rightLift, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso / rounded diver-jumper body
    const bodyW = this.width;
    const bodyH = this.height - 8;
    const bodyTop = -this.height + idleBob + runBob;
    const bodyLeft = -bodyW / 2;
    const radius = 16;

    const bodyGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
    bodyGrad.addColorStop(0, '#a8f8ff');
    bodyGrad.addColorStop(0.55, '#46cbe6');
    bodyGrad.addColorStop(1, '#2587b3');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(bodyLeft + radius, bodyTop);
    ctx.arcTo(bodyLeft + bodyW, bodyTop, bodyLeft + bodyW, bodyTop + bodyH, radius);
    ctx.arcTo(bodyLeft + bodyW, bodyTop + bodyH, bodyLeft, bodyTop + bodyH, radius);
    ctx.arcTo(bodyLeft, bodyTop + bodyH, bodyLeft, bodyTop, radius);
    ctx.arcTo(bodyLeft, bodyTop, bodyLeft + bodyW, bodyTop, radius);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.stroke();

    // Little bobbing arms
    const armSwing = isRunning ? Math.sin(this.runCycle) * 5 : isJumping ? -5 : 2;
    ctx.fillStyle = '#6ce2f2';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(bodyLeft - 3, bodyTop + 28 + armSwing * 0.4, 5, 8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(bodyLeft + bodyW + 3, bodyTop + 28 - armSwing * 0.4, 5, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Visor face plate shifted slightly toward facing direction
    const faceOffsetX = this.facing * 4;
    ctx.fillStyle = 'rgba(11, 37, 64, 0.22)';
    ctx.beginPath();
    ctx.ellipse(faceOffsetX, bodyTop + 21, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes (blink or widen slightly while jumping)
    const eyeY = bodyTop + 21 + (isJumping ? -1.5 : isFalling ? 1 : 0);
    ctx.fillStyle = '#0b2540';
    if (this.isBlinking) {
      ctx.fillRect(faceOffsetX - 8, eyeY, 6, 2);
      ctx.fillRect(faceOffsetX + 2, eyeY, 6, 2);
    } else {
      const eyeH = isJumping ? 4.4 : 3.8;
      ctx.beginPath();
      ctx.ellipse(faceOffsetX - 5, eyeY, 3.1, eyeH, 0, 0, Math.PI * 2);
      ctx.ellipse(faceOffsetX + 6, eyeY, 3.1, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny eye sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(faceOffsetX - 6, eyeY - 1.2, 1.1, 0, Math.PI * 2);
      ctx.arc(faceOffsetX + 5, eyeY - 1.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy bubble-helmet sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(bodyLeft + 13, bodyTop + 10, 6, 3.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Tiny signature floating crown bubble
    const crownBob = Math.sin(this.animTime * 4.6) * 2;
    ctx.beginPath();
    ctx.arc(faceOffsetX * -0.4, bodyTop - 6 + crownBob, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(180, 248, 255, 0.45)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.restore();
  }
}
