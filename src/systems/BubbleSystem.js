import { BUBBLE_CONFIG } from '../config/constants.js';
import { Bubble } from '../entities/Bubble.js';

/**
 * Dedicated Bubble Mechanic system managing bubble creation, lifecycle,
 * floating behavior, bouncing, and popping hooks.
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
  }

  init() {
    this.bubbles = [];
  }

  /**
   * Reset all active bubbles (e.g. on level load or restart).
   */
  reset() {
    this.bubbles = [];
  }

  /**
   * Spawn a new bubble placeholder entity if below the active cap.
   *
   * @param {{ x: number, y: number, radius?: number, type?: string, lifetime?: number }} options
   * @returns {Bubble | null}
   */
  spawnBubble(options) {
    if (this.bubbles.length >= this.config.maxActiveBubbles) {
      return null;
    }

    const bubble = new Bubble(options);
    this.bubbles.push(bubble);
    this.eventBus.emit('bubble:spawned', { bubble });
    return bubble;
  }

  /**
   * Pop a bubble and notify interested systems (HUD, audio, particles).
   *
   * @param {Bubble} bubble
   */
  popBubble(bubble) {
    if (!bubble.active) return;
    bubble.active = false;
    this.eventBus.emit('bubble:popped', { bubble });
  }

  /**
   * Update active bubbles and check player bubble-trigger input.
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input
   */
  update(dt, player, input) {
    // TODO: Implement bubble spawning cooldown, rising sway physics,
    // bubble-to-bubble merging, trap/ride mechanics, and pop timers.
    void dt;
    void player;
    void input;
  }

  /**
   * Render all active bubbles.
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
   * @returns {number}
   */
  getActiveCount() {
    return this.bubbles.filter((bubble) => bubble.active).length;
  }
}
