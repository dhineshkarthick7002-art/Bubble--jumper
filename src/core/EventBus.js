/**
 * Lightweight publish/subscribe bus to keep game systems decoupled.
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.listeners = new Map();
  }

  /**
   * Subscribe to an event.
   *
   * @param {string} eventName
   * @param {Function} handler
   * @returns {() => void} Unsubscribe callback.
   */
  on(eventName, handler) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName).add(handler);
    return () => this.off(eventName, handler);
  }

  /**
   * Unsubscribe from an event.
   *
   * @param {string} eventName
   * @param {Function} handler
   */
  off(eventName, handler) {
    const handlers = this.listeners.get(eventName);
    if (!handlers) return;
    handlers.delete(handler);
    if (handlers.size === 0) {
      this.listeners.delete(eventName);
    }
  }

  /**
   * Emit an event to all registered listeners.
   *
   * @param {string} eventName
   * @param {*} payload
   */
  emit(eventName, payload) {
    const handlers = this.listeners.get(eventName);
    if (!handlers) return;
    for (const handler of handlers) {
      handler(payload);
    }
  }

  /**
   * Remove all listeners.
   */
  clear() {
    this.listeners.clear();
  }
}
