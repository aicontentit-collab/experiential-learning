/**
 * Helpers for pages that auto-rotate into horizontal Landscape mode when opened
 * on a portrait mobile viewport (`max-width: 920px` and `innerHeight > innerWidth`).
 */

export function isPortraitAutoRotated() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 920 && window.innerHeight > window.innerWidth;
}

/**
 * Maps screen-space PointerEvent coordinates onto the rotated container's local width/height
 * so Three.js drag deltas & raycasting remain 100% accurate under CSS `rotate(90deg)`.
 */
export function getLogicalPointerPos(e, element = null) {
  if (!isPortraitAutoRotated()) {
    return { x: e.clientX, y: e.clientY };
  }
  // Rotated 90deg CW around top-left moved to left: 100vw:
  // visual top-to-bottom (clientY) maps to local left-to-right (x)
  // visual right-to-left (innerWidth - clientX) maps to local top-to-bottom (y)
  if (element) {
    const rect = element.getBoundingClientRect();
    const u = (e.clientY - rect.top) / Math.max(1, rect.height);
    const v = 1 - (e.clientX - rect.left) / Math.max(1, rect.width);
    return {
      x: u * element.clientWidth,
      y: v * element.clientHeight
    };
  }
  return {
    x: e.clientY,
    y: window.innerWidth - e.clientX
  };
}

/**
 * Computes Three.js NDC (-1..1) cleanly even when a canvas sits inside CSS `rotate(90deg)`.
 */
export function getCanvasNDC(e, canvasEl) {
  const rect = canvasEl.getBoundingClientRect();
  if (!isPortraitAutoRotated()) {
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      y: -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    };
  }
  const u = (e.clientY - rect.top) / Math.max(1, rect.height);
  const v = 1 - (e.clientX - rect.left) / Math.max(1, rect.width);
  return {
    x: u * 2 - 1,
    y: -(v * 2 - 1)
  };
}
