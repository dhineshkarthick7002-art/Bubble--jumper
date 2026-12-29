import { VIRTUAL_VIEWPORT, WORLD_LAYOUT } from '../config/constants.js';

/**
 * Collision Detection & Resolution system handling:
 * - Playable area boundary clamping (prevents player from leaving the screen)
 * - Ground surface & solid platform resolution (top, bottom, sides)
 * - One-way platform landing using swept previous-frame bottom check
 * - Reusable geometry helpers for future bubble, hazard, and collectible checks
 */
export class CollisionSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
  }

  init() {
    // TODO: Prepare broadphase checks if levels add many dynamic colliders.
  }

  /**
   * Resolve collisions for the current simulation tick.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Bubble.js').Bubble[]} bubbles
   * @param {object | null} level
   */
  update(dt, player, bubbles, level) {
    const preCollisionVy = player.vy;

    if (level?.platforms) {
      this.resolvePlayerPlatforms(player, level.platforms);
    }

    this.constrainPlayerToBounds(player, level);

    // Emit landing feedback on fresh touchdown after falling
    if (!player.wasGrounded && player.isGrounded) {
      player.onLand(preCollisionVy);
      this.eventBus.emit('player:landed', { player, impactSpeed: preCollisionVy });
    }

    // TODO: Resolve player-vs-bubble bounce/ride, hazards, collectibles, and goal portal.
    void dt;
    void bubbles;
  }

  /**
   * Resolve player against ground, solid platforms, and one-way ledges.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {Array<{ x: number, y: number, width: number, height: number, type: string }>} platforms
   */
  resolvePlayerPlatforms(player, platforms) {
    const prevLeft = player.prevX;
    const prevRight = player.prevX + player.width;
    const prevTop = player.prevY;
    const prevBottom = player.prevY + player.height;
    const oneWayTolerance = 8;

    for (const p of platforms) {
      if (!this.isAABBOverlap(player.getBounds(), p)) continue;

      if (p.type === 'oneway') {
        // Land on top only when descending from above the ledge surface
        if (player.vy >= 0 && prevBottom <= p.y + oneWayTolerance) {
          player.y = p.y - player.height;
          player.vy = 0;
          player.isGrounded = true;
        }
        continue;
      }

      if (p.type === 'ground') {
        if (player.vy >= 0 || prevBottom <= p.y + oneWayTolerance) {
          player.y = p.y - player.height;
          player.vy = 0;
          player.isGrounded = true;
        }
        continue;
      }

      // Solid platform: prefer swept entry direction first, then minimum penetration fallback
      const cameFromAbove = prevBottom <= p.y + oneWayTolerance && player.vy >= 0;
      const cameFromBelow = prevTop >= p.y + p.height - oneWayTolerance && player.vy <= 0;
      const cameFromLeft = prevRight <= p.x + oneWayTolerance && player.vx >= 0;
      const cameFromRight = prevLeft >= p.x + p.width - oneWayTolerance && player.vx <= 0;

      if (cameFromAbove) {
        player.y = p.y - player.height;
        player.vy = 0;
        player.isGrounded = true;
      } else if (cameFromBelow) {
        player.y = p.y + p.height;
        player.vy = 0;
      } else if (cameFromLeft) {
        player.x = p.x - player.width;
        player.vx = 0;
      } else if (cameFromRight) {
        player.x = p.x + p.width;
        player.vx = 0;
      } else {
        // Minimum penetration axis fallback for deep/edge overlaps
        const overlapTop = player.y + player.height - p.y;
        const overlapBottom = p.y + p.height - player.y;
        const overlapLeft = player.x + player.width - p.x;
        const overlapRight = p.x + p.width - player.x;
        const minOverlap = Math.min(
          overlapTop,
          overlapBottom,
          overlapLeft,
          overlapRight
        );

        if (minOverlap === overlapTop) {
          player.y = p.y - player.height;
          if (player.vy > 0) player.vy = 0;
          player.isGrounded = true;
        } else if (minOverlap === overlapBottom) {
          player.y = p.y + p.height;
          if (player.vy < 0) player.vy = 0;
        } else if (minOverlap === overlapLeft) {
          player.x = p.x - player.width;
          if (player.vx > 0) player.vx = 0;
        } else {
          player.x = p.x + p.width;
          if (player.vx < 0) player.vx = 0;
        }
      }
    }
  }

  /**
   * Clamp player strictly inside the playable single-screen world bounds.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   */
  constrainPlayerToBounds(player, level) {
    const worldWidth = level?.bounds?.width ?? VIRTUAL_VIEWPORT.width;
    const minX = WORLD_LAYOUT.left;
    const maxX = worldWidth - player.width;
    const minY = WORLD_LAYOUT.top;
    const maxY = WORLD_LAYOUT.groundY - player.height;

    if (player.x < minX) {
      player.x = minX;
      if (player.vx < 0) player.vx = 0;
    } else if (player.x > maxX) {
      player.x = maxX;
      if (player.vx > 0) player.vx = 0;
    }

    if (player.y < minY) {
      player.y = minY;
      if (player.vy < 0) player.vy = 0;
    } else if (player.y > maxY) {
      player.y = maxY;
      if (player.vy > 0) player.vy = 0;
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
