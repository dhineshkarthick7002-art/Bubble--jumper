import { LEVEL_MANIFEST } from '../levels/index.js';
import { WORLD_LAYOUT } from '../config/constants.js';

/**
 * Draws a rounded rectangle path compatible with all modern mobile & desktop browsers.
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
 * Level management system responsible for loading level data, tracking
 * progression, resetting stages, and rendering the single-screen ground,
 * platforms, spawn pad, and goal portal.
 */
export class LevelSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.levels = [];
    this.currentIndex = 0;
    this.currentLevel = null;
    this.elapsed = 0;
  }

  init() {
    this.levels = [...LEVEL_MANIFEST];
    this.currentIndex = 0;
    this.currentLevel = null;
    this.elapsed = 0;
  }

  /**
   * Load a level by zero-based index.
   *
   * @param {number} index
   * @returns {object | null}
   */
  loadLevel(index) {
    if (index < 0 || index >= this.levels.length) {
      console.warn(`[LevelSystem] Invalid level index: ${index}`);
      return null;
    }

    this.currentIndex = index;
    this.currentLevel = structuredClone(this.levels[index]);
    this.eventBus.emit('level:loaded', {
      index: this.currentIndex,
      level: this.currentLevel,
    });

    return this.currentLevel;
  }

  /**
   * Advance to the next level if available.
   *
   * @returns {boolean} True if another level was loaded.
   */
  loadNextLevel() {
    const nextIndex = this.currentIndex + 1;
    if (nextIndex >= this.levels.length) {
      this.eventBus.emit('level:allCompleted');
      return false;
    }
    this.loadLevel(nextIndex);
    return true;
  }

  /**
   * Update subtle visual timers for level landmarks (goal pulse).
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   */
  update(dt, player) {
    this.elapsed += dt;
    // TODO: Update moving platforms, bubble emitters, and level completion triggers.
    void player;
  }

  /**
   * Advance decorative landmark time even when previewing the menu screen.
   *
   * @param {number} dt
   */
  updateAmbient(dt) {
    this.elapsed += dt;
  }

  /**
   * Render ground surface, tiered platforms, spawn pad, and goal portal.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object | null} level
   */
  render(ctx, level) {
    if (!level) return;

    ctx.save();

    for (const platform of level.platforms || []) {
      if (platform.type === 'ground') {
        this.renderGround(ctx, platform);
      } else if (platform.type === 'oneway') {
        this.renderOneWayPlatform(ctx, platform);
      } else {
        this.renderSolidPlatform(ctx, platform);
      }
    }

    if (level.spawn) {
      this.renderSpawnPad(ctx, level.spawn);
    }

    if (level.goal) {
      this.renderGoalPortal(ctx, level.goal);
    }

    ctx.restore();
  }

  /**
   * Layered lagoon seabed ground surface spanning the bottom of the screen.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, width: number, height: number }} ground
   */
  renderGround(ctx, ground) {
    const { x, y, width, height } = ground;

    // Main soil / reef stone body
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + height);
    bodyGrad.addColorStop(0, '#184b68');
    bodyGrad.addColorStop(0.28, '#11344d');
    bodyGrad.addColorStop(1, '#091d30');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, y, width, height);

    // Subtle stratified stone band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, y + 30, width, 16);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(x, y + 58, width, height - 58);

    // Top turf / teal-sand lip so ground plane reads immediately
    const rimGrad = ctx.createLinearGradient(x, y, x, y + 16);
    rimGrad.addColorStop(0, '#49c6cf');
    rimGrad.addColorStop(0.45, '#2b93a8');
    rimGrad.addColorStop(1, '#185e78');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(x, y, width, 14);

    // Crisp sunlit top highlight line
    ctx.fillStyle = 'rgba(210, 252, 255, 0.65)';
    ctx.fillRect(x, y, width, 2);

    // Deterministic pebbles / seam details
    ctx.fillStyle = 'rgba(130, 224, 240, 0.12)';
    for (let px = 36; px < width; px += 96) {
      const py = y + 36 + ((px * 7) % 24);
      ctx.beginPath();
      ctx.ellipse(px, py, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(px + 38, py + 24, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Solid stone/reef platform with soft drop shadow and bright beveled cap.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, width: number, height: number }} p
   */
  renderSolidPlatform(ctx, p) {
    // Contact shadow
    ctx.fillStyle = 'rgba(4, 15, 28, 0.34)';
    traceRoundedRect(ctx, p.x + 4, p.y + 8, p.width, p.height, 10);
    ctx.fill();

    // Platform base
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.height);
    grad.addColorStop(0, '#2a6f97');
    grad.addColorStop(1, '#143c59');
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 10);
    ctx.fill();

    // Top landing cap
    ctx.save();
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 10);
    ctx.clip();
    const capGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 11);
    capGrad.addColorStop(0, '#6ce6ee');
    capGrad.addColorStop(1, '#2ca1b8');
    ctx.fillStyle = capGrad;
    ctx.fillRect(p.x, p.y, p.width, 10);

    // Subtle stone segment notches
    ctx.fillStyle = 'rgba(8, 28, 46, 0.25)';
    for (let sx = p.x + 48; sx < p.x + p.width - 24; sx += 56) {
      ctx.fillRect(sx, p.y + 12, 2, p.height - 16);
    }
    ctx.restore();

    // Border outline
    ctx.strokeStyle = 'rgba(180, 248, 255, 0.45)';
    ctx.lineWidth = 1.5;
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 10);
    ctx.stroke();
  }

  /**
   * Lighter, pass-through one-way ledge visually distinct from solid blocks.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, width: number, height: number }} p
   */
  renderOneWayPlatform(ctx, p) {
    // Soft underside shadow
    ctx.fillStyle = 'rgba(4, 15, 28, 0.24)';
    traceRoundedRect(ctx, p.x + 2, p.y + 6, p.width, p.height, 12);
    ctx.fill();

    // Semi-translucent shelf body
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.height);
    grad.addColorStop(0, '#3899b8');
    grad.addColorStop(1, '#1b5878');
    ctx.fillStyle = grad;
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 12);
    ctx.fill();

    // Bright top lip signaling jump-through landability
    ctx.save();
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 12);
    ctx.clip();
    ctx.fillStyle = '#8ef0f5';
    ctx.fillRect(p.x, p.y, p.width, 6);

    // Subtle diagonal grip ticks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let sx = p.x + 18; sx < p.x + p.width - 18; sx += 34) {
      ctx.fillRect(sx, p.y + 12, 16, 4);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(195, 252, 255, 0.5)';
    ctx.lineWidth = 1.5;
    traceRoundedRect(ctx, p.x, p.y, p.width, p.height, 12);
    ctx.stroke();
  }

  /**
   * Subtle floor pad indicating the player spawn zone.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} spawn
   */
  renderSpawnPad(ctx, spawn) {
    const centerX = spawn.x + 22;
    const padY = WORLD_LAYOUT.groundY;

    ctx.fillStyle = 'rgba(142, 240, 245, 0.25)';
    traceRoundedRect(ctx, centerX - 36, padY - 4, 72, 6, 3);
    ctx.fill();

    ctx.fillStyle = 'rgba(195, 252, 255, 0.65)';
    traceRoundedRect(ctx, centerX - 24, padY - 5, 48, 3, 2);
    ctx.fill();
  }

  /**
   * Visually distinct pulsing bubble-arch landmark marking the level goal area.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, width: number, height: number }} goal
   */
  renderGoalPortal(ctx, goal) {
    const cx = goal.x + goal.width / 2;
    const cy = goal.y + goal.height / 2;
    const pulse = 1 + Math.sin(this.elapsed * 2.4) * 0.06;

    // Outer soft beacon halo
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 52 * pulse);
    halo.addColorStop(0, 'rgba(255, 224, 130, 0.42)');
    halo.addColorStop(0.55, 'rgba(92, 225, 230, 0.16)');
    halo.addColorStop(1, 'rgba(92, 225, 230, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 52 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Inner goal ring
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      (goal.width / 2) * pulse,
      (goal.height / 2) * pulse,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Core pearl glow
    ctx.fillStyle = 'rgba(255, 240, 190, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, goal.width * 0.3, goal.height * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular accent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  getCurrentLevel() {
    return this.currentLevel;
  }

  getCurrentLevelNumber() {
    return this.currentIndex + 1;
  }
}
