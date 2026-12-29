import { BUBBLE_CONFIG } from '../config/constants.js';

let nextBubbleId = 1;

/**
 * Draws a rounded pill/rectangle path compatible with all modern browsers.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function traceRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Bubble entity with a full lifecycle:
 *  - 'inflating' -> swells quickly into view after creation
 *  - 'platform'  -> stable, glowing floating one-way platform with gentle hover bob
 *  - 'popping'   -> brief splash/ring burst before cleanup
 */
export class Bubble {
  /**
   * @param {{
   *   x: number,
   *   y: number,
   *   radius?: number,
   *   width?: number,
   *   height?: number,
   *   type?: string,
   *   lifetime?: number
   * }} options
   */
  constructor({
    x,
    y,
    radius = BUBBLE_CONFIG.defaultRadius,
    width = BUBBLE_CONFIG.platformWidth,
    height = BUBBLE_CONFIG.platformHeight,
    type = 'platform',
    lifetime = BUBBLE_CONFIG.defaultLifetimeSeconds,
  }) {
    this.id = `bubble-${nextBubbleId++}`;
    this.x = x;
    this.y = y;
    this.anchorY = y;
    this.prevY = y;
    this.deltaY = 0;

    this.radius = radius;
    this.targetWidth = width;
    this.targetHeight = height;
    this.width = width * 0.4;
    this.height = height * 0.4;

    this.type = type;
    this.lifetime = lifetime;
    this.age = 0;
    this.phase = 'inflating';
    this.popTimer = 0;
    this.active = true;

    // Gentle buoyant hover & springy landing squish
    this.bobPhase = Math.random() * Math.PI * 2;
    this.bounceOffset = 0;
    this.bounceVelocity = 0;
    this.squish = 0;
  }

  /**
   * Whether this bubble currently acts as a solid-top floating platform.
   *
   * @returns {boolean}
   */
  isSolidPlatform() {
    return this.active && this.phase !== 'popping';
  }

  /**
   * Remaining lifetime ratio in [0..1].
   *
   * @returns {number}
   */
  getLifeRatio() {
    return Math.max(0, Math.min(1, 1 - this.age / this.lifetime));
  }

  /**
   * Whether the bubble is in its final warning pulse before popping.
   *
   * @returns {boolean}
   */
  isWarning() {
    return (
      this.phase === 'platform' &&
      this.lifetime - this.age <= BUBBLE_CONFIG.warningDuration
    );
  }

  /**
   * Trigger a brief bouncy depression when the player lands on this bubble.
   *
   * @param {number} impactSpeed
   */
  triggerBounce(impactSpeed = 300) {
    const strength = Math.min(Math.max(impactSpeed / 700, 0.3), 1);
    this.bounceVelocity = 110 * strength;
    this.squish = 0.24 * strength;
  }

  /**
   * Begin popping burst animation.
   */
  startPop() {
    if (this.phase === 'popping' || !this.active) return;
    this.phase = 'popping';
    this.popTimer = 0;
    this.deltaY = 0;
  }

  /**
   * Advance bubble inflation, gentle rise/hover, spring bounce, and pop timer.
   *
   * @param {number} dt
   * @returns {'none' | 'transformed' | 'expired' | 'removed'}
   */
  update(dt) {
    if (!this.active) return 'removed';

    this.prevY = this.y;

    if (this.phase === 'popping') {
      this.popTimer += dt;
      if (this.popTimer >= BUBBLE_CONFIG.popDuration) {
        this.active = false;
        this.deltaY = 0;
        return 'removed';
      }
      return 'none';
    }

    this.age += dt;
    let event = 'none';

    // Springy landing dip recovery
    this.bounceVelocity += (-this.bounceOffset * 180 - this.bounceVelocity * 14) * dt;
    this.bounceOffset += this.bounceVelocity * dt;
    this.squish *= Math.max(0, 1 - dt * 12);

    // Phase 1: rapid in-place inflation so the bubble never rises past falling feet
    if (this.phase === 'inflating') {
      const t = Math.min(1, this.age / BUBBLE_CONFIG.inflateDuration);
      // Slight overshoot ease for juicy bubble pop-in
      const easeOutBack = 1 + 1.35 * Math.pow(t - 1, 3) + 0.35 * Math.pow(t - 1, 2);
      const scale = Math.max(0.45, 0.45 + 0.55 * easeOutBack);
      this.width = this.targetWidth * scale;
      this.height = this.targetHeight * scale;

      this.y = this.anchorY + this.bounceOffset;

      if (t >= 1) {
        this.phase = 'platform';
        this.width = this.targetWidth;
        this.height = this.targetHeight;
        event = 'transformed';
      }
    } else {
      // Phase 2: gentle initial rise slowing into a steady floating hover
      const platformAge = this.age - BUBBLE_CONFIG.inflateDuration;
      if (platformAge < BUBBLE_CONFIG.riseDuration) {
        const remainRatio = 1 - platformAge / BUBBLE_CONFIG.riseDuration;
        this.anchorY -= BUBBLE_CONFIG.initialRiseSpeed * remainRatio * dt;
      }

      const hoverOffset =
        Math.sin(platformAge * BUBBLE_CONFIG.hoverBobSpeed + this.bobPhase) *
        BUBBLE_CONFIG.hoverBobAmplitude;
      this.y = this.anchorY + hoverOffset + this.bounceOffset;
    }

    // Never drift above the safe ceiling band
    if (this.y < 108) {
      this.y = 108;
      this.anchorY = Math.max(this.anchorY, 108);
    }

    this.deltaY = this.y - this.prevY;

    if (this.age >= this.lifetime) {
      event = 'expired';
    }

    return event;
  }

  /**
   * Return the one-way platform collider box used by PhysicsSystem/CollisionSystem.
   *
   * @returns {{ id: string, x: number, y: number, width: number, height: number, type: 'oneway', bubble: Bubble }}
   */
  getPlatformCollider() {
    // Use full target top/width during fast pop-in so mid-air catches feel instantaneous
    const colliderWidth =
      this.phase === 'inflating' ? this.targetWidth : this.width;
    const colliderHeight =
      this.phase === 'inflating' ? this.targetHeight : this.height;
    return {
      id: this.id,
      x: this.x - colliderWidth / 2,
      y: this.y - colliderHeight / 2,
      width: colliderWidth,
      height: colliderHeight,
      type: 'oneway',
      bubble: this,
    };
  }

  /**
   * Render bubble inflation orb, glowing floating platform, warning pulse,
   * countdown bar, or popping splash burst.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.active) return;

    if (this.phase === 'popping') {
      this.renderPopBurst(ctx);
      return;
    }

    const warning = this.isWarning();
    const warningBlink = warning ? 0.55 + 0.45 * Math.sin(this.age * 24) : 1;

    const w = this.width * (1 + this.squish * 0.45);
    const h = this.height * (1 - this.squish * 0.4);
    const left = this.x - w / 2;
    const top = this.y - h / 2;
    const lifeRatio = this.getLifeRatio();

    ctx.save();
    ctx.globalAlpha = warning ? warningBlink : 1;

    // Soft outer halo so bubble-platforms pop clearly against the lagoon backdrop
    const halo = ctx.createRadialGradient(
      this.x,
      this.y,
      h * 0.25,
      this.x,
      this.y,
      w * 0.68
    );
    halo.addColorStop(
      0,
      warning ? 'rgba(255, 198, 125, 0.34)' : 'rgba(130, 245, 255, 0.28)'
    );
    halo.addColorStop(1, 'rgba(92, 225, 230, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, w * 0.68, h * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main translucent iridescent bubble-platform cushion
    const bodyGrad = ctx.createLinearGradient(this.x, top, this.x, top + h);
    if (warning) {
      bodyGrad.addColorStop(0, 'rgba(255, 242, 200, 0.68)');
      bodyGrad.addColorStop(0.5, 'rgba(120, 224, 245, 0.32)');
      bodyGrad.addColorStop(1, 'rgba(255, 180, 120, 0.48)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(220, 253, 255, 0.62)');
      bodyGrad.addColorStop(0.45, 'rgba(92, 225, 230, 0.28)');
      bodyGrad.addColorStop(1, 'rgba(56, 153, 214, 0.48)');
    }
    ctx.fillStyle = bodyGrad;
    traceRoundedRect(ctx, left, top, w, h, h * 0.5);
    ctx.fill();

    // Crisp rim outline
    ctx.lineWidth = 2;
    ctx.strokeStyle = warning
      ? 'rgba(255, 226, 150, 0.92)'
      : 'rgba(210, 252, 255, 0.88)';
    traceRoundedRect(ctx, left, top, w, h, h * 0.5);
    ctx.stroke();

    // Distinct bright flat-ish top deck signaling "you can stand here"
    if (this.phase === 'platform') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      traceRoundedRect(ctx, left + 12, top + 3, w - 24, 4.5, 2.5);
      ctx.fill();
    }

    // Specular bubble sheen dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.ellipse(left + w * 0.2, top + h * 0.44, 5, 2.6, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tiny remaining-lifetime bar tucked inside bottom curve
    if (this.phase === 'platform' && w > 40) {
      const barW = w - 30;
      const barX = this.x - barW / 2;
      const barY = top + h - 6;
      ctx.fillStyle = 'rgba(7, 30, 52, 0.35)';
      traceRoundedRect(ctx, barX, barY, barW, 3, 1.5);
      ctx.fill();

      ctx.fillStyle = warning ? '#ffd166' : '#a8f8ff';
      traceRoundedRect(ctx, barX, barY, barW * lifeRatio, 3, 1.5);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Quick expanding ring + radial splash droplets when a bubble pops.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  renderPopBurst(ctx) {
    const t = Math.min(1, this.popTimer / BUBBLE_CONFIG.popDuration);
    const alpha = 1 - t;
    const expand = 1 + t * 0.55;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#c8f9ff';
    ctx.lineWidth = Math.max(1, 3 * (1 - t));
    ctx.beginPath();
    ctx.ellipse(
      this.x,
      this.y,
      (this.targetWidth / 2) * expand,
      (this.targetHeight / 2) * expand * 1.15,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // 6 splash droplets
    ctx.fillStyle = '#e6fcff';
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + 0.3;
      const dist = 16 + t * 34;
      const dx = Math.cos(angle) * dist * 1.2;
      const dy = Math.sin(angle) * dist * 0.85;
      ctx.beginPath();
      ctx.arc(this.x + dx, this.y + dy, Math.max(1, 3.5 * (1 - t)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
