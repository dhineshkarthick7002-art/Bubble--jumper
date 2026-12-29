/**
 * Dedicated Collision Detection system providing reusable geometry checks
 * and placeholders for platform, bubble, hazard, and goal resolution.
 */
export class CollisionSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
  }

  init() {
    // TODO: Prepare spatial partitioning/broadphase grid if levels grow large.
  }

  /**
   * Run collision checks for the current simulation tick.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Bubble.js').Bubble[]} bubbles
   * @param {object | null} level
   */
  update(dt, player, bubbles, level) {
    // TODO: Resolve player-vs-platform, player-vs-bubble bounce/ride,
    // player-vs-hazard, player-vs-collectible, and player-vs-goal collisions.
    void dt;
    void player;
    void bubbles;
    void level;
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
