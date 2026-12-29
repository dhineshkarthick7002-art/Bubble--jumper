import { LEVEL_MANIFEST } from '../levels/index.js';

/**
 * Level management system responsible for loading level data, tracking
 * progression, resetting stages, and rendering level geometry placeholders.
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
  }

  init() {
    this.levels = [...LEVEL_MANIFEST];
    this.currentIndex = 0;
    this.currentLevel = null;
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
   * Update dynamic level elements (moving platforms, emitters, goal checks).
   *
   * @param {number} dt
   * @param {import('../entities/Player.js').Player} player
   */
  update(dt, player) {
    // TODO: Update moving platforms, bubble emitters, and level completion triggers.
    void dt;
    void player;
  }

  /**
   * Minimal placeholder renderer for level platforms and goal marker.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object | null} level
   */
  render(ctx, level) {
    if (!level) return;

    ctx.save();

    // Render placeholder platforms
    for (const platform of level.platforms || []) {
      ctx.fillStyle = '#1f4f78';
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.4)';
      ctx.lineWidth = 2;
      ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
      ctx.strokeRect(platform.x, platform.y, platform.width, platform.height);
    }

    // Render placeholder goal marker
    if (level.goal) {
      ctx.strokeStyle = '#ffd166';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(
        level.goal.x,
        level.goal.y,
        level.goal.width,
        level.goal.height
      );
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  getCurrentLevel() {
    return this.currentLevel;
  }

  getCurrentLevelNumber() {
    return this.currentIndex + 1;
  }
}
