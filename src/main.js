import { Game } from './core/Game.js';

/**
 * Application entry point for Bubble Jumper (G0047).
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Could not find #game-canvas element.');
  }

  const game = new Game(canvas);
  game.init();

  // Expose reference for quick debugging during development.
  window.__BUBBLE_JUMPER__ = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
