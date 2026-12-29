/**
 * Placeholder schema for Level 1.
 * Full platform layout, hazards, collectibles, and exit goals will be added later.
 */
export const level1 = {
  id: 'level-1',
  name: 'Starter Basin (Placeholder)',
  spawn: { x: 160, y: 540 },
  goal: { x: 1120, y: 520, width: 48, height: 64 },
  platforms: [
    // Placeholder ground strip only so the scaffold renders a clear reference plane.
    { x: 0, y: 620, width: 1280, height: 100, type: 'solid' },
  ],
  bubbleEmitters: [
    // Example schema entry for future BubbleSystem integration:
    // { x: 480, y: 600, interval: 2.5, type: 'standard' },
  ],
  hazards: [],
  collectibles: [],
};
