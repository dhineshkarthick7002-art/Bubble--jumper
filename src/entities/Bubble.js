import { BUBBLE_CONFIG } from '../config/constants.js';

/**
 * Bubble entity model representing a floating/bouncing bubble placeholder.
 */
export class Bubble {
  /**
   * @param {{ x: number, y: number, radius?: number, type?: string, lifetime?: number }} options
   */
  constructor({
    x,
    y,
    radius = BUBBLE_CONFIG.defaultRadius,
    type = 'standard',
    lifetime = BUBBLE_CONFIG.defaultLifetimeSeconds,
  }) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = -BUBBLE_CONFIG.riseSpeed;
    this.radius = radius;
    this.type = type;
    this.lifetime = lifetime;
    this.age = 0;
    this.active = true;
  }

  /**
   * Placeholder circular outline renderer.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.active) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(92, 225, 230, 0.18)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(180, 248, 255, 0.75)';
    ctx.stroke();
    ctx.restore();
  }
}
