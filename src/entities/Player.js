import { PLAYER_CONFIG } from '../config/constants.js';

/**
 * Player entity data model with a clean placeholder character silhouette.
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
   * Clean placeholder silhouette resting clearly on the spawn surface.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const cx = this.x + this.width / 2;
    const radius = 14;

    ctx.save();

    // Soft contact shadow directly underneath feet
    ctx.fillStyle = 'rgba(4, 15, 28, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, this.y + this.height + 1, this.width * 0.44, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rounded capsule body
    const bodyGrad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
    bodyGrad.addColorStop(0, '#9bf6ff');
    bodyGrad.addColorStop(1, '#36b5d8');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(this.x + radius, this.y);
    ctx.arcTo(this.x + this.width, this.y, this.x + this.width, this.y + this.height, radius);
    ctx.arcTo(this.x + this.width, this.y + this.height, this.x, this.y + this.height, radius);
    ctx.arcTo(this.x, this.y + this.height, this.x, this.y, radius);
    ctx.arcTo(this.x, this.y, this.x + this.width, this.y, radius);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // Simple directional visor/eyes
    const eyeOffset = this.facing >= 0 ? 5 : -5;
    ctx.fillStyle = '#0b2540';
    ctx.beginPath();
    ctx.arc(cx - 5 + eyeOffset, this.y + 20, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 6 + eyeOffset, this.y + 20, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Tiny gloss highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(this.x + 12, this.y + 11, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
