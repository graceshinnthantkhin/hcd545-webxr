import { set } from './settings.js';

// Platform adaptations:
// 1. Automatic code adaptations based on device capability queries (coarse pointer, screen size, WebXR compositor features).
//    Pass ?adapt=0 in the URL to disable automatic adaptations for Before vs. After benchmarking on the same device.
// 2. Manual URL overrides (?pr=, ?fb=, ?fov=) still work on top for testing specific values.
const num = (params, key, lo, hi) => {
  if (!params.has(key)) return null;
  const v = parseFloat(params.get(key));
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;
};

export function applyAdaptations({ renderer }) {
  const params = new URLSearchParams(window.location.search);
  const autoEnabled = params.get('adapt') !== '0';
  const applied = {};

  // Detect mobile / coarse-pointer handheld screens via standard CSS media queries (not userAgent guessing)
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? (navigator.maxTouchPoints > 0);
  const isSmallViewport = Math.min(window.innerWidth, window.innerHeight) < 820;
  const isHandheld = isCoarsePointer && isSmallViewport;

  if (autoEnabled) {
    // Adaptation 1: Cap pixelRatio at 1.25 on high-DPI handheld devices (instead of 2.0) to protect stereo 30+ FPS
    if (isHandheld && window.devicePixelRatio > 1.25) {
      renderer.setPixelRatio(1.25);
      applied.autoMobilePixelRatio = 1.25;
    }

    // Adaptation 2: Disable expensive real-time shadow maps by default on handheld GPUs unless user explicitly overrides
    if (isHandheld && !params.has('shadows')) {
      set('shadows', false);
      applied.autoMobileShadowsOff = true;
    }

    // Adaptation 3: Enable maximum fixed foveated rendering (1.0) and 0.9x eye-buffer scale for WebXR headsets
    if (renderer.xr?.setFoveation) {
      renderer.xr.setFoveation(1.0);
      applied.autoXrFoveation = 1.0;
    }
    if (isHandheld && renderer.xr?.setFramebufferScaleFactor) {
      renderer.xr.setFramebufferScaleFactor(0.9);
      applied.autoXrFramebufferScale = 0.9;
    }
  }

  // URL parameter overrides (?pr=, ?fb=, ?fov=) for manual A/B testing
  const pr = num(params, 'pr', 0.5, 3);
  if (pr !== null) { renderer.setPixelRatio(pr); applied.pixelRatio = pr; }
  const fb = num(params, 'fb', 0.5, 2);
  if (fb !== null && renderer.xr?.setFramebufferScaleFactor) { renderer.xr.setFramebufferScaleFactor(fb); applied.framebufferScale = fb; }
  const fov = num(params, 'fov', 0, 1);
  if (fov !== null && renderer.xr?.setFoveation) { renderer.xr.setFoveation(fov); applied.foveation = fov; }

  const pixelRatio = renderer.getPixelRatio();
  const text = Object.keys(applied).length
    ? 'applied: ' + Object.entries(applied).map(([k, v]) => `${k}=${v}`).join(', ')
    : 'none (baseline defaults)';
  console.info(`[adapt] ${text}; renderer pixel ratio now ${pixelRatio} (devicePixelRatio ${window.devicePixelRatio})`);
  return { applied, pixelRatio, isHandheld, autoEnabled };
}