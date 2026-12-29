import { VIRTUAL_VIEWPORT } from '../config/constants.js';

/**
 * Computes responsive DPR-aware canvas dimensions and an aspect-preserving
 * transform from canonical virtual coordinates (1280x720) to display pixels.
 * Uses visualViewport when available to stay locked inside mobile browser chrome.
 *
 * @param {HTMLCanvasElement} canvas
 * @returns {{
 *   cssWidth: number,
 *   cssHeight: number,
 *   dpr: number,
 *   scale: number,
 *   offsetX: number,
 *   offsetY: number,
 *   worldWidth: number,
 *   worldHeight: number,
 *   isPortrait: boolean
 * }}
 */
export function resizeCanvasToContainer(canvas) {
  const parent = canvas.parentElement;
  const vv = window.visualViewport;
  const cssWidth = Math.max(
    1,
    Math.round(parent ? parent.clientWidth : vv?.width || window.innerWidth)
  );
  const cssHeight = Math.max(
    1,
    Math.round(parent ? parent.clientHeight : vv?.height || window.innerHeight)
  );
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));

  const scaleX = cssWidth / VIRTUAL_VIEWPORT.width;
  const scaleY = cssHeight / VIRTUAL_VIEWPORT.height;
  const scale = Math.min(scaleX, scaleY);

  const offsetX = (cssWidth - VIRTUAL_VIEWPORT.width * scale) / 2;
  const offsetY = (cssHeight - VIRTUAL_VIEWPORT.height * scale) / 2;

  return {
    cssWidth,
    cssHeight,
    dpr,
    scale,
    offsetX,
    offsetY,
    worldWidth: VIRTUAL_VIEWPORT.width,
    worldHeight: VIRTUAL_VIEWPORT.height,
    isPortrait: cssHeight > cssWidth,
  };
}

/**
 * Converts client/screen pixel coordinates into canonical world coordinates.
 *
 * @param {number} clientX
 * @param {number} clientY
 * @param {DOMRect} canvasRect
 * @param {{ scale: number, offsetX: number, offsetY: number }} viewport
 * @returns {{ x: number, y: number }}
 */
export function screenToWorld(clientX, clientY, canvasRect, viewport) {
  const localX = clientX - canvasRect.left;
  const localY = clientY - canvasRect.top;
  return {
    x: (localX - viewport.offsetX) / viewport.scale,
    y: (localY - viewport.offsetY) / viewport.scale,
  };
}

/**
 * Converts canonical world coordinates into canvas CSS pixel coordinates.
 *
 * @param {number} worldX
 * @param {number} worldY
 * @param {{ scale: number, offsetX: number, offsetY: number }} viewport
 * @returns {{ x: number, y: number }}
 */
export function worldToScreen(worldX, worldY, viewport) {
  return {
    x: worldX * viewport.scale + viewport.offsetX,
    y: worldY * viewport.scale + viewport.offsetY,
  };
}

/**
 * Detects whether the current device likely benefits from on-screen touch controls.
 *
 * @returns {boolean}
 */
export function isTouchCapableDevice() {
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}
