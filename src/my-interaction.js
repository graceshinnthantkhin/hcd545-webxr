import * as THREE from 'three';
import { settings, onChange } from './settings.js';

// Synthesizes a clean musical chime in memory (no external audio files needed).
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

// Creates a crisp floating label above each planet so it stays readable in stereo on a phone.
function makePlanetLabel(title, subtitle) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8, 12, 24, 0.82)';
  g.fillRect(8, 8, c.width - 16, c.height - 16);
  g.strokeStyle = '#90caf9';
  g.lineWidth = 6;
  g.strokeRect(8, 8, c.width - 16, c.height - 16);

  g.fillStyle = '#ffffff';
  g.font = 'bold 54px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title, c.width / 2, 62, c.width - 36);

  g.fillStyle = '#ffd54f';
  g.font = 'bold 34px sans-serif';
  g.fillText(subtitle, c.width / 2, 118, c.width - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.27),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  mesh.raycast = () => {}; // visual label only; gaze hits the planet itself
  return mesh;
}

// Procedural concentric ring texture for Saturn's rings.
function makeSaturnRingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0.00, 'rgba(210, 185, 140, 0.0)');
  grad.addColorStop(0.15, 'rgba(210, 185, 140, 0.55)');
  grad.addColorStop(0.38, 'rgba(235, 215, 175, 0.90)');
  grad.addColorStop(0.54, 'rgba(120, 105, 85, 0.18)'); // Cassini division gap
  grad.addColorStop(0.62, 'rgba(225, 200, 155, 0.85)');
  grad.addColorStop(0.88, 'rgba(195, 170, 130, 0.45)');
  grad.addColorStop(1.00, 'rgba(195, 170, 130, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Planet Explorer Tour: 5 real-textured gaze targets front-and-center in a clean space observatory.
// Flow: Earth (Start) -> Mars (1/3) -> Jupiter (2/3) -> Neptune (3/3) -> Saturn (Done / Restart)
export function addMyTargets({ scene, gaze, captions, audio }) {
  const root = new THREE.Group();
  // Centered directly in front of the player at comfortable eye height (~2.4 m away)
  root.position.set(0, 1.45, -2.45);
  scene.add(root);

  const loader = new THREE.TextureLoader();
  const loadPlanetTex = (file) => {
    const tex = loader.load(`${import.meta.env.BASE_URL}textures/${file}`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  let state = 'start';
  const spinningPlanets = [];

  const makePlanet = ({ radius, texFile, title, subtitle, label, freqHz, toneCaption, onActivate, spinSpeed = 0.35, hasRings = false }) => {
    const group = new THREE.Group();
    const tex = loadPlanetTex(texFile);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 32),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.05,
        emissive: new THREE.Color(0x000000),
      })
    );
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    group.add(sphere);

    if (hasRings) {
      const ringGeo = new THREE.RingGeometry(radius * 1.32, radius * 2.15, 64);
      // Remap UVs radially so our 1D ring gradient wraps concentrically around Saturn
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i));
        const u = (r - radius * 1.32) / (radius * 2.15 - radius * 1.32);
        uv.setXY(i, u, 0.5);
      }
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          map: makeSaturnRingTexture(),
          side: THREE.DoubleSide,
          transparent: true,
        })
      );
      ring.rotation.x = Math.PI / 2 - 0.38;
      ring.rotation.y = 0.2;
      ring.raycast = () => {};
      group.add(ring);
    }

    const billboard = makePlanetLabel(title, subtitle);
    billboard.position.y = radius + 0.24;
    group.add(billboard);

    // 3D PositionalAudio chime attached directly to this planet's location
    const posSound = new THREE.PositionalAudio(audio.listener);
    posSound.setBuffer(makeToneBuffer(audio.ctx, freqHz));
    posSound.setRefDistance(1.5);
    posSound.setRolloffFactor(1.2);
    posSound.panner.panningModel = 'HRTF';
    group.add(posSound);

    // Attach gaze target to the planet group so hiding group.visible completely removes it from gaze picking & angularSizes
    group.userData.target = {
      label,
      onActivate: () => {
        if (settings.audio && audio.started) {
          if (posSound.isPlaying) posSound.stop();
          posSound.play();
        }
        onActivate(toneCaption);
      },
      setHover: (on) => {
        sphere.material.emissive.setHex(on ? 0x334455 : 0x000000);
        if (!settings.reducedMotion) sphere.scale.setScalar(on ? 1.07 : 1.0);
      },
    };

    root.add(group);
    gaze.add(group);
    spinningPlanets.push({ mesh: sphere, speed: spinSpeed });
    return { group, sphere };
  };

  // 5 real-textured planets positioned separately so each activation requires intentional gaze aiming
  const earth = makePlanet({
    radius: 0.30,
    texFile: 'earth.jpg',
    title: 'EARTH',
    subtitle: 'Look to Start Tour',
    label: 'Start: Earth',
    freqHz: 523.25, // C5
    toneCaption: '[C5 chime center]',
    spinSpeed: 0.30,
    onActivate: (snd) => go('step1', `${snd} Departing Earth! Step 1/3: Look left at Mars`),
  });

  const mars = makePlanet({
    radius: 0.28,
    texFile: 'mars.jpg',
    title: 'MARS (1/3)',
    subtitle: 'The Red Planet',
    label: 'Mars (1/3)',
    freqHz: 587.33, // D5
    toneCaption: '[D5 chime left]',
    spinSpeed: 0.32,
    onActivate: (snd) => go('step2', `${snd} Mars inspected! Step 2/3: Look right at Jupiter`),
  });

  const jupiter = makePlanet({
    radius: 0.36,
    texFile: 'jupiter.jpg',
    title: 'JUPITER (2/3)',
    subtitle: 'Largest Gas Giant',
    label: 'Jupiter (2/3)',
    freqHz: 659.25, // E5
    toneCaption: '[E5 chime right]',
    spinSpeed: 0.45,
    onActivate: (snd) => go('step3', `${snd} Jupiter inspected! Step 3/3: Look up at Neptune`),
  });

  const neptune = makePlanet({
    radius: 0.30,
    texFile: 'neptune.jpg',
    title: 'NEPTUNE (3/3)',
    subtitle: 'Farthest Ice Giant',
    label: 'Neptune (3/3)',
    freqHz: 783.99, // G5
    toneCaption: '[G5 chime top]',
    spinSpeed: 0.38,
    onActivate: (snd) => go('end', `${snd} All 3 planets visited! Look down at Saturn to finish & restart`),
  });

  const saturn = makePlanet({
    radius: 0.28,
    texFile: 'saturn.jpg',
    title: 'TOUR COMPLETE!',
    subtitle: 'Look at Saturn to Restart',
    label: 'Saturn (Restart)',
    freqHz: 1046.5, // C6
    toneCaption: '[C6 chime bottom]',
    spinSpeed: 0.35,
    hasRings: true,
    onActivate: (snd) => go('start', `${snd} Tour reset! Look at Earth to explore again`),
  });

  // Distinct 3D positions — Earth is offset slightly from dead-center so the initial gaze dot never auto-triggers it
  earth.group.position.set(-0.55, 0.25, 0);
  mars.group.position.set(-1.05, 0.0, 0.15);
  jupiter.group.position.set(0.95, 0.05, 0.15);
  neptune.group.position.set(0, 0.72, -0.10);
  saturn.group.position.set(0, -0.25, 0.10);

  function go(next, message) {
    state = next;
    earth.group.visible = earth.sphere.visible = state === 'start';
    mars.group.visible = mars.sphere.visible = state === 'step1';
    jupiter.group.visible = jupiter.sphere.visible = state === 'step2';
    neptune.group.visible = neptune.sphere.visible = state === 'step3';
    saturn.group.visible = saturn.sphere.visible = state === 'end';
    if (message) captions.say(message, 4.5);
  }

  function reset() {
    go('start', '[ready] Planet Explorer Tour: look at Earth to start');
  }

  // Accessibility: scale all planet targets with the Target size setting
  root.scale.setScalar(settings.targetScale);
  onChange((key) => {
    if (key === 'targetScale') root.scale.setScalar(settings.targetScale);
  });
  reset();

  return {
    root,
    earth: earth.group,
    mars: mars.group,
    jupiter: jupiter.group,
    neptune: neptune.group,
    saturn: saturn.group,
    reset,
    update(t) {
      if (settings.reducedMotion) return;
      for (const p of spinningPlanets) p.mesh.rotation.y = t * p.speed;
    },
    get state() { return state; },
  };
}
