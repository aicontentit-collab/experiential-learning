import * as THREE from 'three';

/**
 * Shared 3D food models used in the Mouth stage eating & chewing animations.
 */
export function createFoodMeshModels() {
  const models = {};

  // 1. Plump Glossy Red Apple (whole red apple + bite patch + stem & green leaf)
  const apple = new THREE.Group();
  const appleBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.0112, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: '#dc2626', roughness: 0.24, clearcoat: 0.55 })
  );
  appleBody.scale.set(1.06, 0.96, 1.02);
  const appleBitePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.0056, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.48 })
  );
  appleBitePatch.position.set(0.0068, 0.0005, 0.0056);
  appleBitePatch.scale.set(0.7, 0.95, 0.7);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.001, 0.0013, 0.006, 8),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
  );
  stem.position.set(0.0, 0.0115, 0.0);
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.0044, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4 })
  );
  leaf.scale.set(1.35, 0.38, 0.72);
  leaf.position.set(0.0045, 0.0128, 0.0);
  leaf.rotation.z = 0.42;
  apple.add(appleBody, appleBitePatch, stem, leaf);
  models.apple = apple;

  // 2. Whole Wheat Bread Slice (golden-brown crust + warm tan wheat interior)
  const bread = new THREE.Group();
  const crust = new THREE.Mesh(
    new THREE.BoxGeometry(0.020, 0.020, 0.0075),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72 })
  );
  const crumb = new THREE.Mesh(
    new THREE.BoxGeometry(0.0162, 0.0162, 0.0082),
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.68 })
  );
  const topArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.010, 0.010, 0.0075, 14),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72 })
  );
  topArch.rotation.x = Math.PI / 2;
  topArch.position.y = 0.008;
  const topCrumb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.0082, 14),
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.68 })
  );
  topCrumb.rotation.x = Math.PI / 2;
  topCrumb.position.y = 0.008;
  bread.add(crust, crumb, topArch, topCrumb);
  models.bread = bread;

  // 3. Boiled Egg Half (clean glossy white + bright golden yolk dome)
  const egg = new THREE.Group();
  const eggWhite = new THREE.Mesh(
    new THREE.SphereGeometry(0.0115, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 0.3 })
  );
  eggWhite.scale.set(0.92, 1.24, 0.64);
  const yolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.0064, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.2, roughness: 0.42 })
  );
  yolk.position.set(0.0, -0.001, 0.0046);
  yolk.scale.set(1.0, 1.0, 0.72);
  egg.add(eggWhite, yolk);
  models.egg = egg;

  // 4. Butter & Cheese (golden triangular cheese wedge + creamy butter cube)
  const cheese = new THREE.Group();
  const wedge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0125, 0.0125, 0.011, 3),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.42 })
  );
  wedge.rotation.x = Math.PI / 2;
  wedge.rotation.z = 0.3;
  const butterPat = new THREE.Mesh(
    new THREE.BoxGeometry(0.010, 0.006, 0.010),
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.3 })
  );
  butterPat.position.set(0.006, 0.007, 0.003);
  for (const [hx, hy, hz] of [[-0.003, -0.002, 0.0052], [0.002, 0.001, 0.0052], [-0.001, -0.004, -0.0052]]) {
    const hole = new THREE.Mesh(
      new THREE.SphereGeometry(0.002, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 })
    );
    hole.position.set(hx, hy, hz);
    cheese.add(hole);
  }
  cheese.add(wedge, butterPat);
  models.cheese = cheese;

  // 5. Fresh Garden Salad (crisp layered lettuce leaves + cherry tomato + orange carrot slice)
  const salad = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const leafCol = i % 2 === 0 ? '#22c55e' : '#4ade80';
    const leafPart = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.0082, 0),
      new THREE.MeshStandardMaterial({ color: leafCol, roughness: 0.5 })
    );
    leafPart.scale.set(1.15, 0.42, 0.95);
    leafPart.position.set(((i % 2) - 0.5) * 0.006, (Math.floor(i / 2) - 0.5) * 0.004, (i - 1.5) * 0.002);
    leafPart.rotation.set(i * 0.5, i * 0.8, 0.25);
    salad.add(leafPart);
  }
  const tomato = new THREE.Mesh(
    new THREE.SphereGeometry(0.0048, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.22, clearcoat: 0.45 })
  );
  tomato.position.set(0.004, 0.005, 0.005);
  const carrot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0044, 0.0044, 0.0026, 12),
    new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: 0.42 })
  );
  carrot.rotation.x = 0.8;
  carrot.position.set(-0.005, 0.003, 0.005);
  salad.add(tomato, carrot);
  models.salad = salad;

  return models;
}
