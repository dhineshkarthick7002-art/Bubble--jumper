import {
  BUBBLE_CONFIG,
  INPUT_ACTIONS,
  VIRTUAL_VIEWPORT,
  WORLD_LAYOUT,
} from '../config/constants.js';
import { Bubble } from '../entities/Bubble.js';

/**
 * Dedicated Bubble Mechanic system managing:
 * - Responsive player-triggered bubble creation (edge detection + input buffer + cooldown)
 * - Smart positioning relative to player (ahead-step when grounded, beneath-feet when airborne)
 * - Transformation into temporary floating one-way platforms
 * - Automatic FIFO pop when maxActiveBubbles is reached so action never stalls
 * - Smooth vertical riding when the player stands on a bobbing/rising bubble
 * - Popping warning, burst animation, and cleanup
 */
export class BubbleSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.config = { ...BUBBLE_CONFIG };
    /** @type {Bubble[]} */
    this.bubbles = [];
    this.cooldownTimer = 0;
    this.inputBufferTimer = 0;
    this.actionHeldLastFrame = false;
    this.unsubscribeLanded = null;
  }

  init() {
    this.bubbles = [];
    this.cooldownTimer = 0;
    this.inputBufferTimer = 0;
    this.actionHeldLastFrame = false;

    this.unsubscribeLanded?.();
    this.unsubscribeLanded = this.eventBus.on(
      'player:landed',
      ({ surface, impactSpeed }) => {
        if (surface?.bubble) {
          surface.bubble.triggerBounce(impactSpeed);
        }
      }
    );
  }

  /**
   * Reset all active bubbles and timers (e.g. on level load or restart).
   */
  reset() {
    this.bubbles = [];
    this.cooldownTimer = 0;
    this.inputBufferTimer = 0;
    this.actionHeldLastFrame = false;
  }

  /**
   * Compute a useful, collision-safe spawn location relative to the player.
   * - Grounded: slightly ahead and slightly above feet to act as an immediate stepping stone.
   * - Airborne: beneath/slightly ahead of the player's feet to catch a jump naturally.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   * @returns {{ x: number, y: number }}
   */
  computeSpawnPosition(player, level = null) {
    const halfW = this.config.platformWidth / 2;
    const halfH = this.config.platformHeight / 2;
    const playerCenterX = player.x + player.width / 2;
    const playerBottom = player.y + player.height;
    const facing = player.facing >= 0 ? 1 : -1;

    let spawnX;
    let spawnY;

    if (player.isGrounded) {
      spawnX = playerCenterX + facing * (player.width / 2 + halfW + 14);
      spawnY = playerBottom - halfH - 22;
    } else {
      spawnX = playerCenterX + facing * 16;
      spawnY = playerBottom + halfH + 6;
    }

    // Clamp cleanly inside single-screen arena walls and safe height band
    const worldWidth = level?.bounds?.width ?? VIRTUAL_VIEWPORT.width;
    const minX = halfW + 12;
    const maxX = worldWidth - halfW - 12;
    const minY = WORLD_LAYOUT.hudSafeTop + halfH + 14;
    const maxY = WORLD_LAYOUT.groundY - halfH - 6;

    // If grounded right against a wall, flip placement inward so bubble stays useful
    if (player.isGrounded && (spawnX < minX || spawnX > maxX)) {
      spawnX = playerCenterX - facing * (player.width / 2 + halfW + 14);
    }

    spawnX = Math.max(minX, Math.min(maxX, spawnX));
    spawnY = Math.max(minY, Math.min(maxY, spawnY));

    // Gently nudge above any solid platform that would overlap the new bubble
    if (level?.platforms) {
      for (const p of level.platforms) {
        if (p.type !== 'solid') continue;
        const rect = {
          x: spawnX - halfW,
          y: spawnY - halfH,
          width: this.config.platformWidth,
          height: this.config.platformHeight,
        };
        const overlaps =
          rect.x < p.x + p.width &&
          rect.x + rect.width > p.x &&
          rect.y < p.y + p.height &&
          rect.y + rect.height > p.y;
        if (overlaps) {
          spawnY = Math.max(minY, p.y - halfH - 12);
        }
      }
    }

    return { x: spawnX, y: spawnY };
  }

  /**
   * Spawn a new bubble that inflates into a temporary floating platform.
   * Pops the oldest active bubble if at capacity so creation never fails silently.
   *
   * @param {{ x: number, y: number, radius?: number, width?: number, height?: number, type?: string, lifetime?: number }} options
   * @returns {Bubble}
   */
  spawnBubble(options) {
    const liveBubbles = this.bubbles.filter(
      (b) => b.active && b.phase !== 'popping'
    );
    if (liveBubbles.length >= this.config.maxActiveBubbles) {
      this.popBubble(liveBubbles[0]);
    }

    const bubble = new Bubble(options);
    this.bubbles.push(bubble);
    this.eventBus.emit('bubble:spawned', { bubble });
    return bubble;
  }

  /**
   * Convenience helper to create a bubble at a useful location relative to player.
   *
   * @param {import('../entities/Player.js').Player} player
   * @param {object | null} level
   * @returns {Bubble}
   */
  createBubbleForPlayer(player, level = null) {
    const pos = this.computeSpawnPosition(player, level);
    const bubble = this.spawnBubble({
      x: pos.x,
      y: pos.y,
      type: 'platform',
    });
    player.onCreateBubble?.();
    this.eventBus.emit('player:bubbleCreated', { player, bubble });
    return bubble;
  }

  /**
   * Pop a bubble with burst animation and notify listeners.
   *
   * @param {Bubble} bubble
   */
  popBubble(bubble) {
    if (!bubble || !bubble.active || bubble.phase === 'popping') return;
    bubble.startPop();
    this.eventBus.emit('bubble:popped', { bubble });
  }

  /**
   * Update input buffering/cooldown, spawn bubbles on action press, advance
   * bubble animations/lifetimes, and carry the player smoothly if riding one.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input
   * @param {object | null} [level=null]
   */
  update(dt, player, input, level = null) {
    // 1. Track bubble action edge & buffer for responsive feel
    this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);

    const actionHeld = Boolean(input?.[INPUT_ACTIONS.BUBBLE]);
    const actionPressed = actionHeld && !this.actionHeldLastFrame;
    this.actionHeldLastFrame = actionHeld;

    if (actionPressed) {
      this.inputBufferTimer = this.config.inputBufferTime;
    } else {
      this.inputBufferTimer = Math.max(0, this.inputBufferTimer - dt);
    }

    if (this.inputBufferTimer > 0 && this.cooldownTimer <= 0) {
      this.createBubbleForPlayer(player, level);
      this.cooldownTimer = this.config.spawnCooldown;
      this.inputBufferTimer = 0;
    }

    // 2. Advance every active bubble and collect state events
    const ridingBubble = player.groundSurface?.bubble || null;

    for (const bubble of this.bubbles) {
      const outcome = bubble.update(dt);
      if (outcome === 'transformed') {
        this.eventBus.emit('bubble:transformed', { bubble });
      } else if (outcome === 'expired') {
        this.popBubble(bubble);
      }

      // Carry the player vertically if standing on this rising/bobbing bubble
      if (
        ridingBubble === bubble &&
        player.isGrounded &&
        player.vy >= 0 &&
        bubble.isSolidPlatform() &&
        bubble.deltaY !== 0
      ) {
        player.y += bubble.deltaY;
      }
    }

    // 3. Prune completely finished popping bubbles
    this.bubbles = this.bubbles.filter((bubble) => bubble.active);
  }

  /**
   * Return active floating-platform colliders so PhysicsSystem/CollisionSystem
   * let the player stand on, walk across, and jump from bubbles seamlessly.
   *
   * @returns {Array<{ id: string, x: number, y: number, width: number, height: number, type: 'oneway', bubble: Bubble }>}
   */
  getPlatformColliders() {
    const colliders = [];
    for (const bubble of this.bubbles) {
      if (bubble.isSolidPlatform()) {
        colliders.push(bubble.getPlatformCollider());
      }
    }
    return colliders;
  }

  /**
   * Render all active bubbles and pop bursts.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    for (const bubble of this.bubbles) {
      bubble.render(ctx);
    }
  }

  /**
   * @returns {Bubble[]}
   */
  getBubbles() {
    return this.bubbles;
  }

  /**
   * Count live non-popping bubble platforms.
   *
   * @returns {number}
   */
  getActiveCount() {
    return this.bubbles.filter(
      (bubble) => bubble.active && bubble.phase !== 'popping'
    ).length;
  }

  destroy() {
    this.unsubscribeLanded?.();
    this.unsubscribeLanded = null;
  }
}
