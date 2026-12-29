import {
  PHYSICS_CONFIG,
  VIRTUAL_VIEWPORT,
  WORLD_LAYOUT,
} from '../config/constants.js';

/**
 * Collision Detection & Resolution system engineered for rock-solid
 * platformer stability:
 * - Axis-separated horizontal & vertical resolution (no corner snagging or diagonal snapping)
 * - Prevents passing through solid surfaces & ground planes at any speed when paired with sub-stepping
 * - Swept one-way ledge landing (jump cleanly up through, land cleanly on top)
 * - Explicit foot-sensor ground probe (prevents isGrounded flickering)
 * - Clean landing detection using peak fall speed & previous grounded state
 * - Playable-area boundary clamping
 */
export class CollisionSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
  }

  init() {
    // TODO: Prepare broadphase checks if levels grow significantly larger.
  }

  /**
   * Resolve horizontal movement against solid platforms and left/right world walls.
   * Called per sub-step immediately after advancing player.x.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   */
  resolveHorizontal(player, level) {
    const platforms = level?.platforms || [];
    const bounds = player.getBounds();

    for (const p of platforms) {
      if (p.type !== 'solid') continue;
      if (!this.isAABBOverlap(bounds, p)) continue;

      // Use horizontal velocity direction first, falling back to minimum penetration side
      if (player.vx > 0) {
        player.x = p.x - player.width;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = p.x + p.width;
        player.vx = 0;
      } else {
        const pushLeft = bounds.x + bounds.width - p.x;
        const pushRight = p.x + p.width - bounds.x;
        if (pushLeft < pushRight) {
          player.x = p.x - player.width;
        } else {
          player.x = p.x + p.width;
        }
      }

      bounds.x = player.x;
    }

    this.constrainHorizontalBounds(player, level);
  }

  /**
   * Resolve vertical movement against ground, solid platforms, one-way ledges,
   * and top/bottom world boundaries.
   * Called per sub-step immediately after advancing player.y.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   * @param {number} prevY Player Y coordinate right before this vertical sub-step.
   * @returns {{ landedSurface: object | null, hitCeiling: boolean }}
   */
  resolveVertical(player, level, prevY) {
    const platforms = level?.platforms || [];
    const bounds = player.getBounds();
    const prevBottom = prevY + player.height;
    const prevTop = prevY;
    const tolerance = PHYSICS_CONFIG.oneWayTolerance;

    let landedSurface = null;
    let hitCeiling = false;

    for (const p of platforms) {
      if (!this.isAABBOverlap(bounds, p)) continue;

      if (p.type === 'oneway') {
        // Land only when moving downward from above the ledge surface
        if (player.vy >= 0 && prevBottom <= p.y + tolerance) {
          player.y = p.y - player.height;
          player.vy = 0;
          landedSurface = p;
          bounds.y = player.y;
        }
        continue;
      }

      if (p.type === 'ground') {
        if (player.vy >= 0 || prevBottom <= p.y + tolerance) {
          player.y = p.y - player.height;
          player.vy = 0;
          landedSurface = p;
          bounds.y = player.y;
        }
        continue;
      }

      // Solid platform vertical resolution
      if (player.vy >= 0 && prevBottom <= p.y + tolerance) {
        player.y = p.y - player.height;
        player.vy = 0;
        landedSurface = p;
      } else if (player.vy < 0 && prevTop >= p.y + p.height - tolerance) {
        player.y = p.y + p.height;
        player.vy = 0;
        hitCeiling = true;
      } else {
        // Minimum penetration fallback prevents ever remaining embedded in a solid slab
        const overlapTop = bounds.y + bounds.height - p.y;
        const overlapBottom = p.y + p.height - bounds.y;
        if (overlapTop <= overlapBottom) {
          player.y = p.y - player.height;
          if (player.vy > 0) player.vy = 0;
          landedSurface = p;
        } else {
          player.y = p.y + p.height;
          if (player.vy < 0) player.vy = 0;
          hitCeiling = true;
        }
      }

      bounds.y = player.y;
    }

    const boundResult = this.constrainVerticalBounds(player);
    if (boundResult.hitFloor && !landedSurface) {
      landedSurface = { id: 'world-floor', type: 'ground', y: WORLD_LAYOUT.groundY };
    }
    if (boundResult.hitCeiling) {
      hitCeiling = true;
    }

    return { landedSurface, hitCeiling };
  }

  /**
   * Explicit foot-sensor ground probe preventing flicker while resting or walking
   * across flat platforms and seams.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   * @returns {object | null} The surface directly beneath the player's feet, or null.
   */
  detectGround(player, level) {
    if (player.vy < 0) return null;

    const platforms = level?.platforms || [];
    const probeDist = PHYSICS_CONFIG.groundProbeDistance;
    // Slight horizontal inset (1px) avoids catching vertical walls flush with player's sides
    const footSensor = {
      x: player.x + 1,
      y: player.y + player.height,
      width: Math.max(1, player.width - 2),
      height: probeDist,
    };

    const footBottom = player.y + player.height;
    let closestSurface = null;
    let closestGap = Infinity;

    for (const p of platforms) {
      if (p.type !== 'ground' && p.type !== 'solid' && p.type !== 'oneway') {
        continue;
      }

      // Feet must be at or very slightly above the top surface (never deep inside)
      const gap = p.y - footBottom;
      if (gap < -PHYSICS_CONFIG.oneWayTolerance || gap > probeDist) {
        continue;
      }

      if (this.isAABBOverlap(footSensor, p) && gap < closestGap) {
        closestGap = gap;
        closestSurface = p;
      }
    }

    // Also guarantee the canonical ground plane acts as an unbreakable floor
    const floorGap = WORLD_LAYOUT.groundY - footBottom;
    if (floorGap >= -PHYSICS_CONFIG.oneWayTolerance && floorGap <= probeDist) {
      if (floorGap < closestGap) {
        closestSurface = { id: 'world-floor', type: 'ground', y: WORLD_LAYOUT.groundY };
      }
    }

    return closestSurface;
  }

  /**
   * Post-physics collision pass for entity-vs-entity interactions
   * (bubbles, hazards, collectibles, goal) and finalizing grounded/landing telemetry.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Bubble.js').Bubble[]} bubbles
   * @param {object | null} level
   */
  update(dt, player, bubbles, level) {
    // Re-verify ground contact when not actively moving upward
    const surface = this.detectGround(player, level);
    if (surface && player.vy >= 0) {
      player.y = surface.y - player.height;
      player.vy = 0;
      player.isGrounded = true;
      player.groundSurface = surface;
    } else if (!surface) {
      player.isGrounded = false;
      player.groundSurface = null;
    }

    // Track landing transition cleanly without phantom triggers on flat surfaces
    if (!player.wasGrounded && player.isGrounded) {
      const impactSpeed = Math.max(player.peakFallSpeed, 0);
      if (impactSpeed >= PHYSICS_CONFIG.minLandingSpeed || player.airTime > 0.05) {
        player.lastLandingImpact = impactSpeed;
        player.onLand(impactSpeed);
        this.eventBus.emit('player:landed', {
          player,
          impactSpeed,
          surface: player.groundSurface,
          airTime: player.airTime,
        });
      }
      player.airTime = 0;
      player.peakFallSpeed = 0;
    }

    // Hard final safety clamp inside playable world bounds
    this.constrainPlayerToBounds(player, level);

    // TODO: Resolve player-vs-bubble bounce/ride, hazards, collectibles, and goal portal.
    void dt;
    void bubbles;
  }

  /**
   * Clamp player X inside playable horizontal boundaries.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   */
  constrainHorizontalBounds(player, level) {
    const worldWidth = level?.bounds?.width ?? VIRTUAL_VIEWPORT.width;
    const minX = WORLD_LAYOUT.left;
    const maxX = worldWidth - player.width;

    if (player.x < minX) {
      player.x = minX;
      if (player.vx < 0) player.vx = 0;
    } else if (player.x > maxX) {
      player.x = maxX;
      if (player.vx > 0) player.vx = 0;
    }
  }

  /**
   * Clamp player Y inside playable vertical boundaries.
   *
   * @param {import('../entities/Player.js').Player} player
   * @returns {{ hitFloor: boolean, hitCeiling: boolean }}
   */
  constrainVerticalBounds(player) {
    const minY = WORLD_LAYOUT.top;
    const maxY = WORLD_LAYOUT.groundY - player.height;
    let hitFloor = false;
    let hitCeiling = false;

    if (player.y < minY) {
      player.y = minY;
      if (player.vy < 0) player.vy = 0;
      hitCeiling = true;
    } else if (player.y > maxY) {
      player.y = maxY;
      if (player.vy > 0) player.vy = 0;
      hitFloor = true;
    }

    return { hitFloor, hitCeiling };
  }

  /**
   * Clamp both axes inside playable single-screen world bounds.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   */
  constrainPlayerToBounds(player, level) {
    this.constrainHorizontalBounds(player, level);
    const { hitFloor } = this.constrainVerticalBounds(player);
    if (hitFloor) {
      player.isGrounded = true;
    }
  }

  /**
   * Axis-aligned bounding box overlap check.
   *
   * @param {{ x: number, y: number, width: number, height: number }} a
   * @param {{ x: number, y: number, width: number, height: number }} b
   * @returns {boolean}
   */
  isAABBOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  /**
   * Circle vs axis-aligned bounding box overlap check (useful for bubbles).
   *
   * @param {{ x: number, y: number, radius: number }} circle
   * @param {{ x: number, y: number, width: number, height: number }} rect
   * @returns {boolean}
   */
  isCircleRectOverlap(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }
}
