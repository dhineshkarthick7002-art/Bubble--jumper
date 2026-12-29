import { VIRTUAL_VIEWPORT } from '../config/constants.js';

/**
 * Computes responsive DPR-aware canvas dimensions and an aspect-preserving
 * transform from virtual game coordinates to the display canvas.
 *
 * @param {HTMLCanvasElement} canvas
 * @returns {{
 *   cssWidth: number,
 *   cssHeight: number,
 *   dpr: number,
 *   scale: number,
 *   offsetX: number,
 *   offsetY: number
 * }}
 */
export function resizeCanvasToContainer(canvas) {
  const parent = canvas.parentElement;
  const cssWidth = parent ? parent.clientWidth : window.innerWidth;
  const cssHeight = parent ? parent.clientHeight : window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));

  const scaleX = cssWidth / VIRTUAL_VIEWPORT.width;
  const scaleY = cssHeight / VIRTUAL_VIEWPORT.height;
  const scale = Math.min(scaleX, scaleY);

  const offsetX = (cssWidth - VIRTUAL_VIEWPORT.width * scale) / 2;
  const offsetY = (cssHeight - VIRTUAL_VIEWPORT.height * scale) / 2;

  return { cssWidth, cssHeight, dpr, scale, offsetX, offsetY };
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
