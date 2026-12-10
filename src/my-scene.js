import * as THREE from 'three';
import { settings } from './settings.js';

// Decorative Solar System centerpiece: a 0.9 m observatory pedestal (human-scale cue)
// supporting a glowing, real-textured rotating Sun in the background so it frames the Planet Tour cleanly.
export function addMyContent(scene) {
  const mine = new THREE.Group();
  mine.position.set(-2.3, 0, -4.6);

  const loader = new THREE.TextureLoader();
  const sunTex = loader.load(`${import.meta.env.BASE_URL}textures/sun.jpg`);
  sunTex.colorSpace = THREE.SRGBColorSpace;
  sunTex.anisotropy = 4;

  // Pedestal base (0.9 m tall: waist-high scale reference cue)
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.30, 0.9, 24),
    new THREE.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.65, metalness: 0.2 })
  );
  pedestal.position.y = 0.45;
  pedestal.castShadow = pedestal.receiveShadow = true;
  mine.add(pedestal);

  // Real-textured Sun sphere floating above the pedestal
  const sunSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 48, 32),
    new THREE.MeshStandardMaterial({
      map: sunTex,
      emissiveMap: sunTex,
      emissive: new THREE.Color(0xffb74d),
      emissiveIntensity: 0.85,
      roughness: 0.4,
    })
  );
  sunSphere.position.y = 1.55;
  sunSphere.castShadow = true;
  mine.add(sunSphere);

  // Warm solar glow light
  const light = new THREE.PointLight(0xffdca8, 10, 12);
  light.position.set(0, 1.55, 0);
  mine.add(light);

  scene.add(mine);

  return {
    mine,
    update(t) {
      // Respect the Reduced Motion accessibility setting
      if (!settings.reducedMotion) {
        sunSphere.rotation.y = t * 0.25;
      }
    },
  };
}
