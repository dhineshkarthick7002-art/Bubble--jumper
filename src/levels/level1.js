import { PLAYER_CONFIG, VIRTUAL_VIEWPORT, WORLD_LAYOUT } from '../config/constants.js';

/**
 * Single-screen layout for Level 1 (Starter Basin).
 * Every coordinate is defined in the canonical 1280x720 world space
 * and respects WORLD_LAYOUT safe zones (HUD clearance at top, solid ground below).
 */
export const level1 = {
  id: 'level-1',
  name: 'Starter Basin',
  bounds: {
    width: VIRTUAL_VIEWPORT.width,
    height: VIRTUAL_VIEWPORT.height,
  },
  spawn: {
    x: 132,
    y: WORLD_LAYOUT.groundY - PLAYER_CONFIG.height,
  },
  goal: {
    x: 1094,
    y: 196,
    width: 58,
    height: 68,
  },
  platforms: [
    // Primary full-width ground surface
    {
      id: 'ground-main',
      x: 0,
      y: WORLD_LAYOUT.groundY,
      width: VIRTUAL_VIEWPORT.width,
      height: WORLD_LAYOUT.groundHeight,
      type: 'ground',
    },
    // Tier 1 — lower stepping ledges
    {
      id: 'ledge-lower-left',
      x: 84,
      y: 500,
      width: 220,
      height: 28,
      type: 'oneway',
    },
    {
      id: 'ledge-lower-right',
      x: 960,
      y: 500,
      width: 236,
      height: 28,
      type: 'oneway',
    },
    // Tier 2 — central bridge island
    {
      id: 'platform-center',
      x: 456,
      y: 430,
      width: 368,
      height: 32,
      type: 'solid',
    },
    // Tier 3 — mid-upper flanking ledges
    {
      id: 'ledge-mid-left',
      x: 196,
      y: 332,
      width: 212,
      height: 26,
      type: 'oneway',
    },
    {
      id: 'ledge-mid-right',
      x: 736,
      y: 324,
      width: 192,
      height: 26,
      type: 'oneway',
    },
    // Tier 4 — high vantage ledge & goal sanctuary (kept below hudSafeTop)
    {
      id: 'ledge-high-center',
      x: 430,
      y: 238,
      width: 214,
      height: 24,
      type: 'oneway',
    },
    {
      id: 'platform-goal',
      x: 1004,
      y: 264,
      width: 220,
      height: 32,
      type: 'solid',
    },
  ],
  bubbleEmitters: [
    // Placeholder emitter markers for upcoming BubbleSystem integration
    // { x: 380, y: WORLD_LAYOUT.groundY - 12, interval: 2.6, type: 'standard' },
    // { x: 900, y: WORLD_LAYOUT.groundY - 12, interval: 2.8, type: 'standard' },
  ],
  hazards: [],
  collectibles: [],
};
