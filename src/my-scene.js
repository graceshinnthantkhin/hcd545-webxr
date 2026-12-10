import * as THREE from 'three';
import { settings } from './settings.js';

export function addMyContent(scene) {
  // A group holding a museum pedestal + a decorative ringed planet
  const mine = new THREE.Group();
  mine.position.set(1.1, 0, -1.6);

  // Pedestal base (0.9m tall — a familiar human-scale reference height like a waist-high display stand)
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.26, 0.9, 20),
    new THREE.MeshStandardMaterial({ color: 0x546e7a, roughness: 0.6 })
  );
  pedestal.position.y = 0.45;
  pedestal.castShadow = pedestal.receiveShadow = true;
  mine.add(pedestal);

  // Decorative planet floating above the pedestal
  const planet = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.18, 0.05, 64, 12),
    new THREE.MeshStandardMaterial({ color: 0xffca28, roughness: 0.3, metalness: 0.2 })
  );
  planet.position.y = 1.25;
  planet.castShadow = planet.receiveShadow = true;
  mine.add(planet);

  scene.add(mine);

  const light = new THREE.PointLight(0xffe0a0, 8, 6);
  light.position.set(1, 2.2, -1);
  scene.add(light);

  return {
    mine,
    update(t) {
      // Respect the Reduced Motion accessibility setting
      if (!settings.reducedMotion) {
        planet.rotation.y = t * 0.8;
        planet.rotation.x = t * 0.4;
      }
    },
  };
}