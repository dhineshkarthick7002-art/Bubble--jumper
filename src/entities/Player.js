import { PLAYER_CONFIG } from '../config/constants.js';

/**
 * Player entity data model with a minimal placeholder renderer.
 * Movement, jumping, and animation logic live in dedicated systems.
 */
export class Player {
  constructor() {
    this.width = PLAYER_CONFIG.width;
    this.height = PLAYER_CONFIG.height;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.isGrounded = false;
    this.isInsideBubble = false;
  }

  /**
   * Reset player position and motion flags.
   *
   * @param {number} x
   * @param {number} y
   */
  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.isGrounded = false;
    this.isInsideBubble = false;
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
   * Placeholder silhouette renderer for the scaffold stage.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    ctx.fillStyle = '#5ce1e6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeRect(this.x, this.y, this.width, this.height);
    ctx.restore();
  }
}
