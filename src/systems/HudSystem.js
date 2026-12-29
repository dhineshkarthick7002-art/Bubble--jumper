import { GAME_META, GAME_STATES } from '../config/constants.js';

/**
 * HUD and state overlay system responsible for syncing DOM indicators
 * and presenting Menu / Pause / Level Complete / Game Over screens.
 */
export class HudSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.elements = {};
    this.callbacks = {};
    this.currentState = GAME_STATES.BOOT;
    this.boundListeners = [];
  }

  /**
   * Cache DOM elements and wire UI button actions.
   *
   * @param {{
   *   onStart?: Function,
   *   onPauseToggle?: Function,
   *   onResume?: Function,
   *   onReturnToMenu?: Function
   * }} callbacks
   */
  init(callbacks = {}) {
    this.callbacks = callbacks;
    this.elements = {
      hud: document.getElementById('hud'),
      score: document.getElementById('hud-score'),
      level: document.getElementById('hud-level'),
      bubbles: document.getElementById('hud-bubbles'),
      lives: document.getElementById('hud-lives'),
      pauseBtn: document.getElementById('btn-pause'),
      overlay: document.getElementById('state-overlay'),
      overlayTitle: document.getElementById('overlay-title'),
      overlayMessage: document.getElementById('overlay-message'),
      primaryBtn: document.getElementById('btn-primary-action'),
      secondaryBtn: document.getElementById('btn-secondary-action'),
    };

    this.addListener(this.elements.pauseBtn, 'click', () => {
      this.callbacks.onPauseToggle?.();
    });

    this.addListener(this.elements.primaryBtn, 'click', () => {
      if (this.currentState === GAME_STATES.PAUSED) {
        this.callbacks.onResume?.();
      } else {
        this.callbacks.onStart?.();
      }
    });

    this.addListener(this.elements.secondaryBtn, 'click', () => {
      this.callbacks.onReturnToMenu?.();
    });
  }

  addListener(el, type, handler) {
    if (!el) return;
    el.addEventListener(type, handler);
    this.boundListeners.push({ el, type, handler });
  }

  /**
   * Update HUD numeric readouts and HUD bar visibility.
   *
   * @param {{ state: string, score: number, level: number, bubbles: number, lives: number }} snapshot
   */
  update({ state, score, level, bubbles, lives }) {
    this.currentState = state;

    const showHud =
      state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;
    this.elements.hud?.classList.toggle('hidden', !showHud);

    if (this.elements.score) this.elements.score.textContent = String(score);
    if (this.elements.level) this.elements.level.textContent = String(level);
    if (this.elements.bubbles) {
      this.elements.bubbles.textContent = String(bubbles);
    }
    if (this.elements.lives) this.elements.lives.textContent = String(lives);
  }

  /**
   * Display the appropriate overlay copy for non-playing states.
   *
   * @param {string} state
   */
  renderStateOverlay(state) {
    this.currentState = state;
    const { overlay, overlayTitle, overlayMessage, primaryBtn, secondaryBtn } =
      this.elements;
    if (!overlay) return;

    if (state === GAME_STATES.PLAYING) {
      overlay.classList.add('hidden');
      return;
    }

    overlay.classList.remove('hidden');

    switch (state) {
      case GAME_STATES.MENU:
        overlayTitle.textContent = GAME_META.title;
        overlayMessage.textContent =
          'Initial modular architecture ready. Press Start to preview the responsive canvas shell.';
        primaryBtn.textContent = 'Start';
        secondaryBtn?.classList.add('hidden');
        break;
      case GAME_STATES.PAUSED:
        overlayTitle.textContent = 'Paused';
        overlayMessage.textContent = 'Game state paused.';
        primaryBtn.textContent = 'Resume';
        secondaryBtn?.classList.remove('hidden');
        break;
      case GAME_STATES.LEVEL_COMPLETE:
        overlayTitle.textContent = 'Level Complete';
        overlayMessage.textContent =
          'Placeholder completion screen. Next-level flow will connect here.';
        primaryBtn.textContent = 'Play Again';
        secondaryBtn?.classList.remove('hidden');
        break;
      case GAME_STATES.GAME_OVER:
        overlayTitle.textContent = 'Game Over';
        overlayMessage.textContent =
          'Placeholder game over screen. Retry flow will connect here.';
        primaryBtn.textContent = 'Retry';
        secondaryBtn?.classList.remove('hidden');
        break;
      default:
        overlay.classList.add('hidden');
        break;
    }
  }

  destroy() {
    for (const { el, type, handler } of this.boundListeners) {
      el.removeEventListener(type, handler);
    }
    this.boundListeners = [];
  }
}
