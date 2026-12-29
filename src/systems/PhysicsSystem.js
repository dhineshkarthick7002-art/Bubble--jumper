import { PHYSICS_CONFIG } from '../config/constants.js';

/**
 * Physics system skeleton responsible for gravity, velocity integration,
 * friction/drag, and buoyancy forces.
 */
export class PhysicsSystem {
  constructor() {
    this.config = { ...PHYSICS_CONFIG };
  }

  init() {
    // TODO: Load per-level physics overrides (e.g. underwater/low-gravity zones) if needed.
  }

  /**
   * Apply physics step to the player entity.
   *
   * @param {number} dt Fixed delta time in seconds.
   * @param {import('../entities/Player.js').Player} player
   * @param {object} input Current input snapshot.
   */
  update(dt, player, input) {
    // TODO: Implement full horizontal acceleration, coyote time, jump buffering,
    // variable jump height, gravity integration, and terminal velocity clamping.
    void dt;
    void player;
    void input;
  }

  /**
   * Helper hook for applying vertical buoyancy when riding/inside a bubble.
   *
   * @param {object} body Entity with velocity properties.
   * @param {number} dt
   */
  applyBuoyancy(body, dt) {
    body.vy += this.config.buoyancyForce * dt;
  }
}
