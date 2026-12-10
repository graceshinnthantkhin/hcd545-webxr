import { set } from './settings.js';

// Comfort presets chosen from testing on laptop and mobile stereo view:
// - sensitive:   Maximum vection protection. Constant peripheral vignette ('always') blocks peripheral optical flow;
//                small 30-degree discrete snap turns avoid large disorienting jumps; 0 ms added latency.
// - comfortable: Balanced default for most users. Vignette activates only during turning/teleporting ('motion')
//                so normal viewing is unobstructed; 45-degree snap turns require fewer clicks (8 snaps for 360 deg).
// - intense:     For experienced VR users who prefer continuous optical flow. Vignette off ('off') for full FOV,
//                smooth turning ('smooth') at 90 deg/s, and 60-degree snap fallback.
// In all presets, latencyMs is kept at 0 because any artificial head-tracking latency (>20 ms) causes sensory conflict.
export const presets = {
  sensitive:   { vignette: 'always', turnMode: 'snap',   snapAngle: 30, latencyMs: 0 },
  comfortable: { vignette: 'motion', turnMode: 'snap',   snapAngle: 45, latencyMs: 0 },
  intense:     { vignette: 'off',    turnMode: 'smooth', snapAngle: 60, latencyMs: 0 },
};
export const presetNames = Object.keys(presets);

export function applyPreset(name) {
  for (const [key, value] of Object.entries(presets[name])) set(key, value);
}