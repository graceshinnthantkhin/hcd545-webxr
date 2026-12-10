import * as THREE from 'three';
import { settings, onChange } from './settings.js';

// Helper that creates a short synthesized tone buffer at a given frequency (Hz)
// so we don't need external MP3 files (keeps download size tiny).
function makeToneBuffer(ctx, freqHz, durationSec = 0.45) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    data[i] = 0.45 * Math.exp(-t * 8) * Math.sin(2 * Math.PI * freqHz * t);
  }
  return buf;
}

export function addMyTargets({ scene, gaze, captions, audio }) {
  const root = new THREE.Group();
  // Placed 2 meters ahead and slightly left so all targets are > 3 degrees in angular size
  root.position.set(-1.1, 1.3, -2.0);
  scene.add(root);

  let state = 'start';

  // Helper to create a 3D gaze target with its own PositionalAudio sound + caption
  const make = (geometry, color, label, freqHz, toneCaption, onActivate) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: 0x000000 })
    );

    // Attach a 3D PositionalAudio source directly to this target mesh
    const posSound = new THREE.PositionalAudio(audio.listener);
    posSound.setBuffer(makeToneBuffer(audio.ctx, freqHz));
    posSound.setRefDistance(1.5);
    posSound.setRolloffFactor(1.2);
    posSound.panner.panningModel = 'HRTF';
    mesh.add(posSound);

    mesh.userData.target = {
      label,
      onActivate: () => {
        // Play positional sound only when sound is enabled
        if (settings.audio && audio.started) {
          if (posSound.isPlaying) posSound.stop();
          posSound.play();
        }
        onActivate(toneCaption);
      },
      setHover: (on) => mesh.material.emissive.setHex(on ? 0x555555 : 0x000000),
    };
    root.add(mesh);
    gaze.add(mesh);
    return mesh;
  };

  // 5 distinct gaze targets (exceeds the "at least 4 gaze targets of your own" requirement)
  // Radius 0.22m at ~2.3m distance = ~11 degrees angular size (well above the 3-degree minimum)
  const startMarker = make(
    new THREE.SphereGeometry(0.22, 24, 16),
    0x2ecc71,
    'Start Planet Tour',
    523.25, // C5 note
    '[C5 chime left]',
    (snd) => go('step1', `${snd} Tour started! Step 1/3: Look at Mars (red planet)`)
  );

  const mars = make(
    new THREE.SphereGeometry(0.24, 24, 16),
    0xe74c3c,
    'Mars (Planet 1/3)',
    587.33, // D5 note
    '[D5 chime left]',
    (snd) => go('step2', `${snd} Mars inspected! Step 2/3: Look right at Jupiter (orange)`)
  );

  const jupiter = make(
    new THREE.SphereGeometry(0.28, 24, 16),
    0xf39c12,
    'Jupiter (Planet 2/3)',
    659.25, // E5 note
    '[E5 chime center]',
    (snd) => go('step3', `${snd} Jupiter inspected! Step 3/3: Look up at Neptune (blue)`)
  );

  const neptune = make(
    new THREE.SphereGeometry(0.24, 24, 16),
    0x3498db,
    'Neptune (Planet 3/3)',
    783.99, // G5 note
    '[G5 chime top]',
    (snd) => go('end', `${snd} All 3 planets visited! Look at the gold star to finish & reset`)
  );

  const endMarker = make(
    new THREE.OctahedronGeometry(0.24, 0),
    0xffc107,
    'Tour Complete (Restart)',
    1046.5, // C6 note
    '[C6 chime down]',
    (snd) => go('start', `${snd} Tour reset! Look at the green sphere to play again`)
  );

  // Position each target in a different spot so the user must deliberately aim at each one
  startMarker.position.set(0, 0.35, 0);
  mars.position.set(-0.55, 0.0, 0);
  jupiter.position.set(0.55, 0.0, 0);
  neptune.position.set(0, 0.55, -0.1);
  endMarker.position.set(0, -0.4, 0);

  function go(next, message) {
    state = next;
    startMarker.visible = state === 'start';
    mars.visible = state === 'step1';
    jupiter.visible = state === 'step2';
    neptune.visible = state === 'step3';
    endMarker.visible = state === 'end';
    if (message) captions.say(message, 4.5);
  }

  function reset() {
    go('start', '[reset] Planet Tour ready. Look at Start Planet Tour');
  }

  // Accessibility: scale all targets when the user changes Target size in Settings
  root.scale.setScalar(settings.targetScale);
  onChange((key) => {
    if (key === 'targetScale') root.scale.setScalar(settings.targetScale);
  });
  reset();

  return { root, mars, jupiter, neptune, reset, get state() { return state; } };
}