import { INPUT_ACTIONS } from '../config/constants.js';
import { isTouchCapableDevice } from '../utils/viewport.js';

const KEY_BINDINGS = Object.freeze({
  ArrowLeft: INPUT_ACTIONS.LEFT,
  KeyA: INPUT_ACTIONS.LEFT,
  ArrowRight: INPUT_ACTIONS.RIGHT,
  KeyD: INPUT_ACTIONS.RIGHT,
  ArrowUp: INPUT_ACTIONS.JUMP,
  KeyW: INPUT_ACTIONS.JUMP,
  Space: INPUT_ACTIONS.JUMP,
  KeyE: INPUT_ACTIONS.BUBBLE,
  ShiftLeft: INPUT_ACTIONS.BUBBLE,
  ShiftRight: INPUT_ACTIONS.BUBBLE,
  KeyP: INPUT_ACTIONS.PAUSE,
  Escape: INPUT_ACTIONS.PAUSE,
});

/**
 * Unified player controls system supporting both desktop keyboards
 * and mobile pointer/touch button overlays.
 */
export class InputSystem {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.actions = {
      [INPUT_ACTIONS.LEFT]: false,
      [INPUT_ACTIONS.RIGHT]: false,
      [INPUT_ACTIONS.JUMP]: false,
      [INPUT_ACTIONS.BUBBLE]: false,
    };
    this.touchContainer = null;
    this.touchButtons = [];
    this.isTouchDevice = false;

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onWindowBlur = this.onWindowBlur.bind(this);
    this.pointerHandlers = [];
  }

  init() {
    this.isTouchDevice = isTouchCapableDevice();
    this.touchContainer = document.getElementById('touch-controls');

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);

    this.bindTouchControls();
  }

  /**
   * Bind pointer events so multi-touch works reliably on mobile browsers.
   */
  bindTouchControls() {
    if (!this.touchContainer) return;

    this.touchButtons = Array.from(
      this.touchContainer.querySelectorAll('[data-control]')
    );

    for (const button of this.touchButtons) {
      const action = button.getAttribute('data-control');
      if (!action || !(action in this.actions)) continue;

      const handleDown = (event) => {
        event.preventDefault();
        button.setPointerCapture?.(event.pointerId);
        this.actions[action] = true;
        button.classList.add('is-active');
      };

      const handleUp = (event) => {
        event.preventDefault();
        this.actions[action] = false;
        button.classList.remove('is-active');
      };

      button.addEventListener('pointerdown', handleDown);
      button.addEventListener('pointerup', handleUp);
      button.addEventListener('pointercancel', handleUp);
      button.addEventListener('lostpointercapture', handleUp);

      this.pointerHandlers.push({ button, handleDown, handleUp });
    }
  }

  /**
   * Show or hide on-screen touch controls depending on game state and device.
   *
   * @param {boolean} visible
   */
  setTouchControlsVisible(visible) {
    if (!this.touchContainer) return;
    const shouldShow = visible && (this.isTouchDevice || window.innerWidth <= 900);
    this.touchContainer.classList.toggle('hidden', !shouldShow);
  }

  /**
   * @param {KeyboardEvent} event
   */
  onKeyDown(event) {
    const action = KEY_BINDINGS[event.code];
    if (!action) return;

    if (action === INPUT_ACTIONS.PAUSE) {
      if (!event.repeat) {
        this.eventBus.emit('input:pause');
      }
      return;
    }

    if (event.code === 'Space' || event.code.startsWith('Arrow')) {
      event.preventDefault();
    }

    this.actions[action] = true;
  }

  /**
   * @param {KeyboardEvent} event
   */
  onKeyUp(event) {
    const action = KEY_BINDINGS[event.code];
    if (!action || action === INPUT_ACTIONS.PAUSE) return;
    this.actions[action] = false;
  }

  onWindowBlur() {
    this.clearActions();
  }

  clearActions() {
    for (const key of Object.keys(this.actions)) {
      this.actions[key] = false;
    }
    for (const button of this.touchButtons) {
      button.classList.remove('is-active');
    }
  }

  /**
   * Return an immutable snapshot of active player controls for the current tick.
   */
  getState() {
    return { ...this.actions };
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);

    for (const { button, handleDown, handleUp } of this.pointerHandlers) {
      button.removeEventListener('pointerdown', handleDown);
      button.removeEventListener('pointerup', handleUp);
      button.removeEventListener('pointercancel', handleUp);
      button.removeEventListener('lostpointercapture', handleUp);
    }
    this.pointerHandlers = [];
  }
}
