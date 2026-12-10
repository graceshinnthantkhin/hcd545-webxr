import * as THREE from 'three';
import { settings } from './settings.js';

// Clean Space Observatory environment for Planet Explorer Tour.
// All Lab 1/2/3 starter clutter (sofa, car, geometric solids, grey torus knot) has been removed
// so only the Planet Explorer Tour, observatory floor/sky, 3D menu, teleport pads, speaker beacon, and safe harbor remain.
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Deterministic pseudo-random stars so the starfield looks crisp and consistent across reloads.
function drawStarfield(g, w, h) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#040712');
  grad.addColorStop(0.45, '#0b132b');
  grad.addColorStop(0.55, '#131d3b');
  grad.addColorStop(1.0, '#05070e');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.62;
    const r = rand() < 0.15 ? 1.8 : (rand() < 0.5 ? 1.1 : 0.7);
    const alpha = 0.45 + rand() * 0.55;
    const tint = rand() < 0.2 ? '#b8d8ff' : (rand() < 0.3 ? '#ffe8b8' : '#ffffff');
    g.fillStyle = tint;
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

const skyTextures = {
  gradient: () => canvasTexture(1024, 512, drawStarfield),
  checker: () => canvasTexture(1024, 512, (g, w, h) => {
    const n = 32, sw = w / n, sh = h / (n / 2);
    for (let y = 0; y < n / 2; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#f2f2f2' : '#202020';
      g.fillRect(x * sw, y * sh, sw, sh);
    }
  }),
  dark: () => canvasTexture(8, 8, (g, w, h) => { g.fillStyle = '#030408'; g.fillRect(0, 0, w, h); }),
};

export function createEnvironment(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // Soft ambient light + directional sunlight so real planet textures are clearly lit and cast shadows when Shadows is ON.
  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x263248, 1.5));
  const sun = new THREE.DirectionalLight(0xfff5e4, 2.2);
  sun.position.set(-4, 7, 3);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 28 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // Observatory floor and 1 m reference grid (gives stable horizon & real-world scale without visual clutter).
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x182032, roughness: 0.95 }));
  floor.receiveShadow = true;
  root.add(floor);

  const grid = new THREE.GridHelper(60, 60, 0x6b88b8, 0x2c3c5c);
  grid.position.y = 0.005;
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  root.add(grid);

  // Space sky dome.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(90, 32, 16),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -1;
  root.add(sky);

  let skyMap = null;
  function setSky(kind) {
    skyMap?.dispose();
    skyMap = (skyTextures[kind] || skyTextures.gradient)();
    sky.material.map = skyMap;
    sky.material.needsUpdate = true;
  }

  // Kept for compatibility with settings.js (no starter clutter props exist anymore).
  function setCues() {}
  function setShadows(on) { sun.castShadow = on; }

  // High contrast mode: pitch-black floor with a bright, opaque grid.
  function setContrast(on) {
    floor.material.color.setHex(on ? 0x050505 : 0x182032);
    grid.material.opacity = on ? 0.9 : 0.35;
  }

  setSky(settings.sky);
  setShadows(settings.shadows);
  setContrast(settings.contrast);

  return {
    root, floor, setSky, setCues, setShadows, setContrast,
    update() {},
  };
}
