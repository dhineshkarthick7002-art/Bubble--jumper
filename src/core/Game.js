import {
  GAME_STATES,
  LOOP_CONFIG,
  PLAYER_CONFIG,
  VIRTUAL_VIEWPORT,
} from '../config/constants.js';
import { EventBus } from './EventBus.js';
import { GameStateManager } from './GameStateManager.js';
import { EnvironmentSystem } from '../systems/EnvironmentSystem.js';
import { InputSystem } from '../systems/InputSystem.js';
import { PhysicsSystem } from '../systems/PhysicsSystem.js';
import { BubbleSystem } from '../systems/BubbleSystem.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { LevelSystem } from '../systems/LevelSystem.js';
import { HudSystem } from '../systems/HudSystem.js';
import { Player } from '../entities/Player.js';
import { resizeCanvasToContainer } from '../utils/viewport.js';

/**
 * Central orchestrator responsible for game initialization, canvas lifecycle,
 * fixed-timestep update loop, and wiring all decoupled systems together.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.eventBus = new EventBus();
    this.stateManager = new GameStateManager(this.eventBus);

    // Modular systems
    this.environmentSystem = new EnvironmentSystem();
    this.inputSystem = new InputSystem(this.eventBus);
    this.physicsSystem = new PhysicsSystem();
    this.bubbleSystem = new BubbleSystem(this.eventBus);
    this.collisionSystem = new CollisionSystem(this.eventBus);
    this.levelSystem = new LevelSystem(this.eventBus);
    this.hudSystem = new HudSystem(this.eventBus);

    // Core session state (placeholder values for scaffold)
    this.player = new Player();
    this.session = {
      score: 0,
      lives: PLAYER_CONFIG.maxLives,
    };

    // Viewport & loop tracking
    this.viewport = {
      cssWidth: VIRTUAL_VIEWPORT.width,
      cssHeight: VIRTUAL_VIEWPORT.height,
      dpr: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      worldWidth: VIRTUAL_VIEWPORT.width,
      worldHeight: VIRTUAL_VIEWPORT.height,
      isPortrait: false,
    };
    this.rafId = null;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.isInitialized = false;

    // Optional coordinate-grid overlay (?debug=1 or toggleLayoutGrid())
    this.showLayoutGrid = new URLSearchParams(window.location.search).has('debug');

    this.handleResize = this.handleResize.bind(this);
    this.preventTouchScroll = this.preventTouchScroll.bind(this);
    this.loop = this.loop.bind(this);
  }

  /**
   * Initialize canvas, systems, events, and move from BOOT to MENU.
   */
  init() {
    if (this.isInitialized) return;

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    document.addEventListener('touchmove', this.preventTouchScroll, {
      passive: false,
    });

    // Initialize subsystems
    this.environmentSystem.init();
    this.inputSystem.init();
    this.physicsSystem.init();
    this.bubbleSystem.init();
    this.collisionSystem.init();
    this.levelSystem.init();
    this.hudSystem.init({
      onStart: () => this.startNewSession(),
      onPauseToggle: () => this.togglePause(),
      onResume: () => this.stateManager.setState(GAME_STATES.PLAYING),
      onReturnToMenu: () => this.stateManager.setState(GAME_STATES.MENU),
    });

    this.registerStateHandlers();
    this.bindEvents();

    this.levelSystem.loadLevel(0);
    this.resetPlayerToSpawn();
    this.syncHud();

    this.stateManager.setState(GAME_STATES.MENU);
    this.isInitialized = true;
    this.startLoop();
  }

  /**
   * Prevent unwanted rubber-band scrolling on mobile browsers during gameplay.
   *
   * @param {TouchEvent} event
   */
  preventTouchScroll(event) {
    event.preventDefault();
  }

  /**
   * Toggle the 1280x720 coordinate system & safe-zone guide overlay.
   *
   * @param {boolean} [force]
   */
  toggleLayoutGrid(force) {
    this.showLayoutGrid = typeof force === 'boolean' ? force : !this.showLayoutGrid;
  }

  /**
   * Wire lifecycle hooks for each game state.
   */
  registerStateHandlers() {
    this.stateManager.register(GAME_STATES.MENU, {
      onEnter: () => {
        this.inputSystem.setTouchControlsVisible(false);
        this.inputSystem.clearActions();
      },
    });

    this.stateManager.register(GAME_STATES.PLAYING, {
      onEnter: () => {
        this.inputSystem.setTouchControlsVisible(true);
      },
      onExit: () => {
        this.inputSystem.clearActions();
      },
    });

    this.stateManager.register(GAME_STATES.PAUSED, {
      onEnter: () => {
        this.inputSystem.setTouchControlsVisible(false);
      },
    });

    this.stateManager.register(GAME_STATES.LEVEL_COMPLETE, {
      onEnter: () => {
        this.inputSystem.setTouchControlsVisible(false);
      },
    });

    this.stateManager.register(GAME_STATES.GAME_OVER, {
      onEnter: () => {
        this.inputSystem.setTouchControlsVisible(false);
      },
    });
  }

  /**
   * Subscribe to cross-system events.
   */
  bindEvents() {
    this.eventBus.on('input:pause', () => {
      if (
        this.stateManager.is(GAME_STATES.PLAYING) ||
        this.stateManager.is(GAME_STATES.PAUSED)
      ) {
        this.togglePause();
      }
    });

    this.eventBus.on('level:loaded', () => {
      this.resetPlayerToSpawn();
      this.bubbleSystem.reset();
      this.syncHud();
    });

    this.eventBus.on('state:changed', ({ to }) => {
      this.hudSystem.renderStateOverlay(to);
      this.syncHud();
    });
  }

  /**
   * Reset session placeholders and transition into PLAYING.
   */
  startNewSession() {
    this.session.score = 0;
    this.session.lives = PLAYER_CONFIG.maxLives;
    this.levelSystem.loadLevel(0);
    this.resetPlayerToSpawn();
    this.bubbleSystem.reset();
    this.syncHud();
    this.stateManager.setState(GAME_STATES.PLAYING);
  }

  /**
   * Toggle between PLAYING and PAUSED states.
   */
  togglePause() {
    if (this.stateManager.is(GAME_STATES.PLAYING)) {
      this.stateManager.setState(GAME_STATES.PAUSED);
    } else if (this.stateManager.is(GAME_STATES.PAUSED)) {
      this.stateManager.setState(GAME_STATES.PLAYING);
    }
  }

  /**
   * Place player at the active level's spawn point.
   */
  resetPlayerToSpawn() {
    const level = this.levelSystem.getCurrentLevel();
    const spawn = level?.spawn || { x: 132, y: 564 };
    this.player.reset(spawn.x, spawn.y);
  }

  /**
   * Resize canvas to fit container with device pixel ratio scaling.
   */
  handleResize() {
    this.viewport = resizeCanvasToContainer(this.canvas);
  }

  /**
   * Begin the requestAnimationFrame loop.
   */
  startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Fixed-timestep update / variable-rate render loop.
   *
   * @param {number} timestamp
   */
  loop(timestamp) {
    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDelta = Math.min(Math.max(rawDelta, 0), LOOP_CONFIG.maxDeltaSeconds);

    this.accumulator += clampedDelta;
    while (this.accumulator >= LOOP_CONFIG.fixedTimeStep) {
      this.update(LOOP_CONFIG.fixedTimeStep);
      this.accumulator -= LOOP_CONFIG.fixedTimeStep;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Update ambient environment and active gameplay systems.
   *
   * @param {number} dt Fixed delta time in seconds.
   */
  update(dt) {
    // Keep background atmosphere gently alive on menu & active states (freeze when paused).
    if (!this.stateManager.is(GAME_STATES.PAUSED)) {
      this.environmentSystem.update(dt);
    }

    if (!this.stateManager.is(GAME_STATES.PLAYING)) {
      if (!this.stateManager.is(GAME_STATES.PAUSED)) {
        this.levelSystem.updateAmbient(dt);
        this.player.updateAnimation(dt);
      }
      return;
    }

    const input = this.inputSystem.getState();
    const level = this.levelSystem.getCurrentLevel();

    // Update bubbles first so newly spawned/bobbing floating platforms are
    // ready and carry a standing player smoothly before physics runs.
    this.bubbleSystem.update(dt, this.player, input, level);

    const bubblePlatforms = this.bubbleSystem.getPlatformColliders();
    const activeLevel =
      level && bubblePlatforms.length > 0
        ? { ...level, platforms: [...level.platforms, ...bubblePlatforms] }
        : level;

    this.physicsSystem.update(dt, this.player, input, activeLevel, this.collisionSystem);
    this.collisionSystem.update(
      dt,
      this.player,
      this.bubbleSystem.getBubbles(),
      activeLevel
    );
    this.player.updateAnimation(dt);
    this.levelSystem.update(dt, this.player);

    this.syncHud();
  }

  /**
   * Render the full-bleed backdrop and the canonical 1280x720 single-screen arena.
   */
  render() {
    const { dpr, cssWidth, cssHeight, scale, offsetX, offsetY } = this.viewport;
    const ctx = this.ctx;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Cohesive full-bleed backdrop behind any letterbox/pillarbox margins
    this.environmentSystem.renderOuterBackdrop(ctx, cssWidth, cssHeight);

    // 2. Transform into canonical 1280x720 world coordinates
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Clip rendering strictly to the single-screen gameplay area
    ctx.beginPath();
    ctx.rect(0, 0, VIRTUAL_VIEWPORT.width, VIRTUAL_VIEWPORT.height);
    ctx.clip();

    this.environmentSystem.renderWorldBackground(ctx);

    const level = this.levelSystem.getCurrentLevel();
    this.levelSystem.render(ctx, level);
    this.bubbleSystem.render(ctx);
    this.player.render(ctx);

    if (this.showLayoutGrid) {
      this.environmentSystem.renderLayoutGrid(ctx);
    }

    ctx.restore();

    // Crisp outer arena border drawn at exact transformed rectangle edge
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    this.environmentSystem.renderArenaFrame(ctx);
    ctx.restore();

    ctx.restore();
  }

  /**
   * Push current placeholder values to the HUD system.
   */
  syncHud() {
    this.hudSystem.update({
      state: this.stateManager.currentState,
      score: this.session.score,
      level: this.levelSystem.getCurrentLevelNumber(),
      bubbles: this.bubbleSystem.getActiveCount(),
      lives: this.session.lives,
    });
  }

  /**
   * Tear down listeners and animation loop.
   */
  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    document.removeEventListener('touchmove', this.preventTouchScroll);
    this.inputSystem.destroy();
    this.bubbleSystem.destroy();
    this.hudSystem.destroy();
    this.eventBus.clear();
    this.isInitialized = false;
  }
}
