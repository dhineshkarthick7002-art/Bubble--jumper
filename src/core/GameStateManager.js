import { GAME_STATES } from '../config/constants.js';

/**
 * Valid transitions between game states.
 * Keep this map explicit so invalid state jumps fail loudly during development.
 */
const ALLOWED_TRANSITIONS = Object.freeze({
  [GAME_STATES.BOOT]: [GAME_STATES.MENU],
  [GAME_STATES.MENU]: [GAME_STATES.PLAYING],
  [GAME_STATES.PLAYING]: [
    GAME_STATES.PAUSED,
    GAME_STATES.LEVEL_COMPLETE,
    GAME_STATES.GAME_OVER,
    GAME_STATES.MENU,
  ],
  [GAME_STATES.PAUSED]: [GAME_STATES.PLAYING, GAME_STATES.MENU],
  [GAME_STATES.LEVEL_COMPLETE]: [GAME_STATES.PLAYING, GAME_STATES.MENU],
  [GAME_STATES.GAME_OVER]: [GAME_STATES.PLAYING, GAME_STATES.MENU],
});

/**
 * Dedicated Game State Manager handling state lifecycle and transitions.
 */
export class GameStateManager {
  /**
   * @param {import('./EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.currentState = GAME_STATES.BOOT;
    this.previousState = null;
    /** @type {Map<string, { onEnter?: Function, onExit?: Function }>} */
    this.handlers = new Map();
  }

  /**
   * Register optional enter/exit lifecycle hooks for a state.
   *
   * @param {string} state
   * @param {{ onEnter?: Function, onExit?: Function }} lifecycle
   */
  register(state, lifecycle) {
    this.handlers.set(state, lifecycle);
  }

  /**
   * Attempt to transition to a new game state.
   *
   * @param {string} nextState
   * @param {object} [context]
   * @returns {boolean} True if transition succeeded.
   */
  setState(nextState, context = {}) {
    if (nextState === this.currentState) return false;

    const allowed = ALLOWED_TRANSITIONS[this.currentState] || [];
    if (!allowed.includes(nextState)) {
      console.warn(
        `[GameStateManager] Invalid transition: ${this.currentState} -> ${nextState}`
      );
      return false;
    }

    const prevHandler = this.handlers.get(this.currentState);
    if (prevHandler?.onExit) {
      prevHandler.onExit(nextState, context);
    }

    this.previousState = this.currentState;
    this.currentState = nextState;

    const nextHandler = this.handlers.get(nextState);
    if (nextHandler?.onEnter) {
      nextHandler.onEnter(this.previousState, context);
    }

    this.eventBus.emit('state:changed', {
      from: this.previousState,
      to: this.currentState,
      context,
    });

    return true;
  }

  /**
   * Check whether the game is currently in the given state.
   *
   * @param {string} state
   * @returns {boolean}
   */
  is(state) {
    return this.currentState === state;
  }
}
