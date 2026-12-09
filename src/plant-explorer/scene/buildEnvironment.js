import * as THREE from 'three';

export function buildEnvironment(scene) {
  const envGroup = new THREE.Group();
  envGroup.name = 'GardenEnvironment';
  scene.add(envGroup);

  // 1. Cheerful Storybook Sky Gradient Dome
  const skyGeo = new THREE.SphereGeometry(48, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#5AC2F5') },
      midColor: { value: new THREE.Color('#BAE8FC') },
      bottomColor: { value: new THREE.Color('#FFF7DF') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.25, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.78, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  envGroup.add(skyDome);

  // 2. Cheerful Glowing 3D Sun (positioned in clear open sky)
  const sunGroup = new THREE.Group();
  sunGroup.position.set(-2.9, 5.5, -4.6);
  envGroup.add(sunGroup);

  const sunCoreMat = new THREE.MeshStandardMaterial({
    color: '#FFD54F',
    emissive: '#FFAB00',
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 24), sunCoreMat);
  sunGroup.add(sunCore);

  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: '#FFE082',
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 20), sunHaloMat);
  sunGroup.add(sunHalo);

  const sunRaysGroup = new THREE.Group();
  const rayMat = new THREE.MeshStandardMaterial({
    color: '#FFCA28',
    emissive: '#FF9800',
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const rayGeo = new THREE.ConeGeometry(0.18, 0.62, 10);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(Math.cos(angle) * 1.28, Math.sin(angle) * 1.28, 0);
    ray.rotation.z = angle - Math.PI / 2;
    sunRaysGroup.add(ray);
  }
  sunGroup.add(sunRaysGroup);

  // 3. Soft Fluffy Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.9,
    metalness: 0.0,
  });
  const cloudSpecs = [
    { pos: [-7.5, 6.8, -8.5], scale: 1.15, speed: 0.14 },
    { pos: [6.8, 6.2, -9.2], scale: 1.35, speed: 0.1 },
    { pos: [1.5, 8.1, -11.5], scale: 1.0, speed: 0.12 },
    { pos: [-10.5, 5.2, -3.5], scale: 0.9, speed: 0.16 },
    { pos: [10.0, 5.6, -4.2], scale: 1.05, speed: 0.11 },
  ];

  cloudSpecs.forEach((spec, idx) => {
    const cloud = new THREE.Group();
    const puffs = [
      [0, 0, 0, 0.72],
      [-0.65, -0.1, 0.08, 0.56],
      [0.68, -0.08, -0.05, 0.58],
      [0.2, 0.32, 0.05, 0.52],
      [-0.28, 0.26, -0.06, 0.48],
    ];
    puffs.forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), cloudMat);
      puff.position.set(x, y, z);
      cloud.add(puff);
    });
    cloud.position.set(...spec.pos);
    cloud.scale.setScalar(spec.scale);
    cloud.userData = { baseX: spec.pos[0], speed: spec.speed, phase: idx * 1.3 };
    envGroup.add(cloud);
    clouds.push(cloud);
  });

  // 4. Surrounding Soft Garden Meadow Base (sits cleanly below the cutaway soil box)
  const meadowGroup = new THREE.Group();
  envGroup.add(meadowGroup);

  const meadowMat = new THREE.MeshStandardMaterial({
    color: '#88D46B',
    roughness: 0.92,
  });
  const meadowBase = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 16, 1.4, 48), meadowMat);
  meadowBase.position.y = -3.85;
  meadowBase.receiveShadow = true;
  meadowGroup.add(meadowBase);

  // Soft decorative hills around the far garden rim
  const hillMat = new THREE.MeshStandardMaterial({ color: '#78C85B', roughness: 0.95 });
  const hillConfigs = [
    [-7.5, -3.3, -7.2, 4.4, 1.6, 3.8],
    [7.8, -3.3, -6.5, 4.8, 1.8, 4.0],
    [0.5, -3.3, -9.8, 6.2, 1.9, 3.6],
  ];
  hillConfigs.forEach(([x, y, z, sx, sy, sz]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hillMat);
    hill.position.set(x, y, z);
    hill.scale.set(sx, sy, sz);
    hill.receiveShadow = true;
    meadowGroup.add(hill);
  });

  // Cute distant wooden picket fence behind the garden bed
  const fenceGroup = new THREE.Group();
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#FFF4E0', roughness: 0.78 });
  const postGeo = new THREE.BoxGeometry(0.24, 1.35, 0.1);
  const capGeo = new THREE.ConeGeometry(0.17, 0.26, 4);
  for (let i = -5; i <= 5; i++) {
    const angle = i * 0.14;
    const radius = 6.9;
    const px = Math.sin(angle) * radius;
    const pz = -Math.cos(angle) * radius;
    const post = new THREE.Mesh(postGeo, fenceMat);
    post.position.set(px, -2.55, pz);
    post.rotation.y = -angle;
    post.castShadow = true;
    post.receiveShadow = true;
    fenceGroup.add(post);

    const cap = new THREE.Mesh(capGeo, fenceMat);
    cap.position.set(px, -1.75, pz);
    cap.rotation.y = -angle + Math.PI / 4;
    fenceGroup.add(cap);
  }
  const railGeo = new THREE.TorusGeometry(6.9, 0.06, 8, 40, Math.PI * 0.48);
  const railTop = new THREE.Mesh(railGeo, fenceMat);
  railTop.rotation.x = Math.PI / 2;
  railTop.rotation.z = Math.PI * 0.26;
  railTop.position.y = -2.25;
  fenceGroup.add(railTop);
  const railBot = railTop.clone();
  railBot.position.y = -2.75;
  fenceGroup.add(railBot);
  meadowGroup.add(fenceGroup);

  // 5. Cutaway Garden Soil Terrarium Box (y = 0.0 down to y = -3.1)
  const soilBoxGroup = new THREE.Group();
  soilBoxGroup.name = 'SoilCutawayBox';
  envGroup.add(soilBoxGroup);

  const boxW = 4.6;
  const boxH = 3.05;
  const boxD = 3.8;

  // Back & Bottom Solid Layered Soil Backdrop (so cutaway looks rich & structured!)
  const soilBackGroup = new THREE.Group();
  soilBoxGroup.add(soilBackGroup);

  // Topsoil back band
  const topSoilBackMat = new THREE.MeshStandardMaterial({ color: '#6E452B', roughness: 0.95 });
  const topSoilBack = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.08, 0.72, 0.22), topSoilBackMat);
  topSoilBack.position.set(0, -0.36, -boxD / 2 + 0.14);
  topSoilBack.receiveShadow = true;
  soilBackGroup.add(topSoilBack);

  // Middle loam back band
  const midSoilBackMat = new THREE.MeshStandardMaterial({ color: '#8A5A3B', roughness: 0.95 });
  const midSoilBack = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.08, 1.22, 0.22), midSoilBackMat);
  midSoilBack.position.set(0, -1.33, -boxD / 2 + 0.14);
  soilBackGroup.add(midSoilBack);

  // Deep subsoil back band
  const deepSoilBackMat = new THREE.MeshStandardMaterial({ color: '#69442E', roughness: 0.96 });
  const deepSoilBack = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.08, 1.12, 0.22), deepSoilBackMat);
  deepSoilBack.position.set(0, -2.49, -boxD / 2 + 0.14);
  soilBackGroup.add(deepSoilBack);

  // Soil floor tray
  const floorTray = new THREE.Mesh(
    new THREE.BoxGeometry(boxW + 0.18, 0.18, boxD + 0.18),
    new THREE.MeshStandardMaterial({ color: '#9E6B43', roughness: 0.8 })
  );
  floorTray.position.y = -boxH - 0.05;
  floorTray.receiveShadow = true;
  soilBoxGroup.add(floorTray);

  // Translucent / Solid toggleable soil volume (front + sides)
  const soilVolumeMat = new THREE.MeshPhysicalMaterial({
    color: '#7F5033',
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const soilVolume = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.06, boxH - 0.06, boxD - 0.18), soilVolumeMat);
  soilVolume.position.set(0, -boxH / 2, 0.06);
  soilBoxGroup.add(soilVolume);

  // Subtle front glass cutaway rim sheen
  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: '#DDF4FF',
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(boxW - 0.08, boxH - 0.08), glassWallMat);
  frontGlass.position.set(0, -boxH / 2, boxD / 2 + 0.01);
  soilBoxGroup.add(frontGlass);

  // Warm wooden corner posts framing the cutaway box
  const frameMat = new THREE.MeshStandardMaterial({ color: '#B47B48', roughness: 0.72 });
  const cornerGeo = new THREE.CylinderGeometry(0.08, 0.08, boxH + 0.14, 12);
  const corners = [
    [-boxW / 2, -boxH / 2, boxD / 2],
    [boxW / 2, -boxH / 2, boxD / 2],
    [-boxW / 2, -boxH / 2, -boxD / 2],
    [boxW / 2, -boxH / 2, -boxD / 2],
  ];
  corners.forEach(([x, y, z]) => {
    const post = new THREE.Mesh(cornerGeo, frameMat);
    post.position.set(x, y, z);
    post.castShadow = true;
    soilBoxGroup.add(post);
  });

  // Top Grass Turf Cap (with clean center ring so stem emerges seamlessly)
  const grassCapMat = new THREE.MeshStandardMaterial({ color: '#5CC44E', roughness: 0.85 });
  const grassCap = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.22, 0.24, boxD + 0.22), grassCapMat);
  grassCap.position.set(0, 0.04, 0);
  grassCap.receiveShadow = true;
  grassCap.castShadow = true;
  soilBoxGroup.add(grassCap);

  // Soft soil mound right around stem base
  const stemSoilMound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.68, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: '#6E452B', roughness: 0.95 })
  );
  stemSoilMound.position.set(0, 0.16, 0);
  stemSoilMound.receiveShadow = true;
  soilBoxGroup.add(stemSoilMound);

  // Cute tufts of grass & mini garden daisies on top rim
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#4CAF50', roughness: 0.8 });
  const daisyPetalMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 });
  const daisyCenterMat = new THREE.MeshStandardMaterial({ color: '#FFD54F', roughness: 0.5 });

  const grassSpots = [
    [-1.85, 1.3], [-1.4, -1.2], [1.65, 1.25], [1.8, -1.15],
    [-0.95, 1.45], [0.9, -1.42], [-1.95, -0.2], [1.95, 0.15],
    [-1.2, 0.8], [1.35, -0.7],
  ];
  grassSpots.forEach(([gx, gz], idx) => {
    const tuft = new THREE.Group();
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 5), bladeMat);
      blade.position.set((b - 1) * 0.06, 0.15, (b % 2) * 0.04);
      blade.rotation.z = (b - 1) * 0.28;
      tuft.add(blade);
    }
    if (idx % 3 === 0) {
      const daisy = new THREE.Group();
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), daisyCenterMat);
      daisy.add(center);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), daisyPetalMat);
        pet.position.set(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08);
        pet.scale.set(1.1, 0.5, 1.1);
        daisy.add(pet);
      }
      daisy.position.set(0.06, 0.28, 0.04);
      tuft.add(daisy);
    }
    tuft.position.set(gx, 0.14, gz);
    soilBoxGroup.add(tuft);
  });

  // Underground Pebbles & Shimmering Soil Water Droplets
  const undergroundDetails = new THREE.Group();
  soilBoxGroup.add(undergroundDetails);

  const pebbleMat = new THREE.MeshStandardMaterial({ color: '#9E9086', roughness: 0.9 });
  const pebbleCoords = [
    [-1.6, -2.55, 0.8, 0.22], [1.45, -2.65, 0.5, 0.25], [-0.85, -2.72, -0.6, 0.2],
    [0.55, -2.68, 1.05, 0.18], [-1.75, -1.65, -0.8, 0.16], [1.72, -1.9, -0.45, 0.19],
    [-0.2, -2.8, 0.2, 0.21], [1.1, -2.4, -0.9, 0.17],
  ];
  pebbleCoords.forEach(([x, y, z, r]) => {
    const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), pebbleMat);
    peb.position.set(x, y, z);
    peb.scale.set(1.25, 0.72, 1.0);
    peb.rotation.set(x, y, z);
    undergroundDetails.add(peb);
  });

  // Shimmering Soil Water Pockets/Droplets (so children always see water in the soil!)
  const soilWaterDroplets = [];
  const waterDropMat = new THREE.MeshPhysicalMaterial({
    color: '#38BDF8',
    emissive: '#0284C7',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
  });

  // Custom teardrop shape for water
  const dropPoints = [
    new THREE.Vector2(0.0, -0.11),
    new THREE.Vector2(0.075, -0.07),
    new THREE.Vector2(0.088, -0.01),
    new THREE.Vector2(0.052, 0.06),
    new THREE.Vector2(0.0, 0.13),
  ];
  const dropGeo = new THREE.LatheGeometry(dropPoints, 12);

  const waterSpots = [
    [-1.35, -1.15, 0.72], [-1.65, -2.05, 0.32], [-0.82, -2.25, 0.92],
    [-0.35, -1.85, 1.05], [0.42, -2.32, 0.78], [1.15, -1.95, 0.85],
    [1.62, -1.25, 0.45], [1.38, -2.45, -0.18], [-1.15, -1.65, -0.58],
    [0.85, -1.25, -0.62], [-0.55, -1.12, 0.85], [0.68, -1.58, 0.95],
    [-1.48, -2.42, -0.25], [0.12, -2.55, -0.45], [1.55, -2.18, 0.28],
    [-0.95, -0.78, 0.45], [1.05, -0.82, 0.55], [0.18, -1.35, 1.12],
  ];
  waterSpots.forEach(([x, y, z], idx) => {
    const drop = new THREE.Mesh(dropGeo, waterDropMat);
    drop.position.set(x, y, z);
    drop.scale.setScalar(0.85 + (idx % 3) * 0.16);
    drop.userData = { baseY: y, phase: idx * 0.7 };
    undergroundDetails.add(drop);
    soilWaterDroplets.push(drop);
  });

  // 6. Buzzy the Friendly Garden Bee (animated guide character in 3D!)
  const beeGroup = new THREE.Group();
  beeGroup.name = 'BuzzyBee';
  const beeBodyMat = new THREE.MeshStandardMaterial({ color: '#FFD54F', roughness: 0.45 });
  const beeStripeMat = new THREE.MeshStandardMaterial({ color: '#3E2723', roughness: 0.6 });
  const beeWingMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });

  const beeBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), beeBodyMat);
  beeBody.scale.set(1.0, 0.92, 1.32);
  beeGroup.add(beeBody);

  // Cute dark stripes
  const stripe1 = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.025, 8, 20), beeStripeMat);
  stripe1.position.z = 0.03;
  beeGroup.add(stripe1);
  const stripe2 = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.024, 8, 20), beeStripeMat);
  stripe2.position.z = -0.07;
  beeGroup.add(stripe2);

  // Happy eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1E1B18' });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
  leftEye.position.set(-0.06, 0.04, 0.18);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.06;
  beeGroup.add(leftEye, rightEye);

  // Wings
  const wingGeo = new THREE.CircleGeometry(0.12, 14);
  const leftWing = new THREE.Mesh(wingGeo, beeWingMat);
  leftWing.position.set(-0.14, 0.13, 0.0);
  leftWing.rotation.set(-Math.PI / 2.6, -0.25, 0.3);
  const rightWing = new THREE.Mesh(wingGeo, beeWingMat);
  rightWing.position.set(0.14, 0.13, 0.0);
  rightWing.rotation.set(-Math.PI / 2.6, 0.25, -0.3);
  beeGroup.add(leftWing, rightWing);

  beeGroup.position.set(1.6, 4.1, 0.9);
  envGroup.add(beeGroup);

  return {
    envGroup,
    sunGroup,
    sunCoreMat,
    sunHalo,
    sunHaloMat,
    sunRaysGroup,
    clouds,
    soilVolumeMat,
    glassWallMat,
    undergroundDetails,
    soilWaterDroplets,
    beeGroup,
    leftWing,
    rightWing,
  };
}
