import * as THREE from 'three';

export function createAnimationEffects(scene, plantRefs, envRefs) {
  const fxGroup = new THREE.Group();
  fxGroup.name = 'PlantFunctionAnimations';
  scene.add(fxGroup);

  // ------------------------------------------------------------------
  // 1. WATER ROOTS FX: Droplets flowing from soil -> roots -> stem base
  // ------------------------------------------------------------------
  const waterRootsGroup = new THREE.Group();
  waterRootsGroup.visible = false;
  fxGroup.add(waterRootsGroup);

  const dropGeo = new THREE.SphereGeometry(0.068, 12, 10);
  const waterDropMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#0EA5E9',
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });

  const rootFlowParticles = [];
  const rootCurves = plantRefs.rootCurves;
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(dropGeo, waterDropMat);
    const curveIdx = i % rootCurves.length;
    const curve = rootCurves[curveIdx];
    const tip = curve.getPointAt(1.0);
    // Start slightly outside the root tip in the soil
    const soilStart = tip.clone().add(
      new THREE.Vector3((tip.x >= 0 ? 1 : -1) * 0.42, -0.22, (tip.z >= 0 ? 1 : -1) * 0.25)
    );
    mesh.userData = {
      curve,
      soilStart,
      offset: (i / 24) + (curveIdx * 0.13),
      speed: 0.28 + (i % 4) * 0.04,
    };
    waterRootsGroup.add(mesh);
    rootFlowParticles.push(mesh);
  }

  // ------------------------------------------------------------------
  // 2. WATER STEM FX: Sparkling blue droplets & rings climbing UP stem
  // ------------------------------------------------------------------
  const waterStemGroup = new THREE.Group();
  waterStemGroup.visible = false;
  fxGroup.add(waterStemGroup);

  const stemBeadMat = new THREE.MeshStandardMaterial({
    color: '#7DD3FC',
    emissive: '#0284C7',
    emissiveIntensity: 0.9,
    roughness: 0.1,
  });

  const stemFlowBeads = [];
  for (let i = 0; i < 18; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), stemBeadMat);
    bead.userData = {
      offset: i / 18,
      speed: 0.32,
      branchIdx: i % plantRefs.branchCurves.length,
    };
    waterStemGroup.add(bead);
    stemFlowBeads.push(bead);
  }

  // Upward glowing arrow rings gliding up the stem
  const stemRings = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 20), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.userData = { offset: i / 4 };
    waterStemGroup.add(ring);
    stemRings.push(ring);
  }

  // ------------------------------------------------------------------
  // 3. SUNLIGHT LEAVES FX: Sunbeams + golden sparkles + leaf food bubbles
  // ------------------------------------------------------------------
  const sunlightGroup = new THREE.Group();
  sunlightGroup.visible = false;
  fxGroup.add(sunlightGroup);

  const sunOrigin = envRefs.sunGroup.position.clone();
  const sunbeamMat = new THREE.MeshBasicMaterial({
    color: '#FFE066',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const sunbeams = [];
  const leafTargets = plantRefs.leafAnchorPositions.slice(0, 5);
  leafTargets.forEach((target, idx) => {
    const dir = new THREE.Vector3().subVectors(target, sunOrigin);
    const len = dir.length();
    const beamGeo = new THREE.CylinderGeometry(0.16, 0.56, len, 14, 1, true);
    const beam = new THREE.Mesh(beamGeo, sunbeamMat);
    const mid = sunOrigin.clone().addScaledVector(dir, 0.5);
    beam.position.copy(mid);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    beam.userData = { phase: idx * 1.1 };
    sunlightGroup.add(beam);
    sunbeams.push(beam);
  });

  // Falling golden sunlight sparkles
  const sunSparkleMat = new THREE.MeshBasicMaterial({
    color: '#FFF59D',
  });
  const sunSparkles = [];
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), sunSparkleMat);
    const target = leafTargets[i % leafTargets.length];
    sp.userData = {
      start: sunOrigin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, 0)),
      end: target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.15, (Math.random() - 0.5) * 0.5)),
      offset: i / 24,
      speed: 0.42 + (i % 3) * 0.08,
    };
    sunlightGroup.add(sp);
    sunSparkles.push(sp);
  }

  // Rising warm green-gold "food energy" bubbles from leaves
  const foodBubbleMat = new THREE.MeshStandardMaterial({
    color: '#BEF264',
    emissive: '#84CC16',
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.88,
  });
  const foodBubbles = [];
  for (let i = 0; i < 14; i++) {
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), foodBubbleMat);
    const anchor = leafTargets[i % leafTargets.length];
    bub.userData = {
      anchor: anchor.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.1, (Math.random() - 0.5) * 0.5)),
      offset: i / 14,
      speed: 0.35 + (i % 3) * 0.06,
    };
    sunlightGroup.add(bub);
    foodBubbles.push(bub);
  }

  // ------------------------------------------------------------------
  // 4. FLOWER -> FRUIT FX: Pollination sparkles on top flower
  // ------------------------------------------------------------------
  const flowerFxGroup = new THREE.Group();
  flowerFxGroup.visible = false;
  fxGroup.add(flowerFxGroup);

  const flowerSparkles = [];
  const magicSparkleMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), magicSparkleMat);
    sp.userData = {
      angle: (i / 14) * Math.PI * 2,
      radius: 0.35 + (i % 3) * 0.22,
      phase: i * 0.6,
    };
    flowerFxGroup.add(sp);
    flowerSparkles.push(sp);
  }

  const greenFruitColor = new THREE.Color('#8BC34A');
  const orangeFruitColor = new THREE.Color('#FFA726');
  const ripeRedColor = new THREE.Color('#F43F3F');
  const tmpColor = new THREE.Color();

  let flowerAnimClock = 0;

  function resetFlowerMorph() {
    plantRefs.flowerPetals.forEach((fp) => {
      fp.petal.position.set(0, fp.baseY, fp.baseZ);
      fp.petal.rotation.set(fp.baseRotX, 0, 0);
      fp.petal.scale.setScalar(1);
      fp.petal.material.opacity = 1;
      fp.petal.material.transparent = false;
    });
    plantRefs.flowerCenter.scale.set(1.0, 0.65, 1.0);
    plantRefs.flowerCenter.visible = true;
    plantRefs.morphFruit.visible = false;
    plantRefs.morphFruit.scale.setScalar(0.001);
  }

  function update(elapsed, dt, activeAnimation, selectedPart, viewMode) {
    // 1. WATER ROOTS ANIMATION
    waterRootsGroup.visible = activeAnimation === 'waterRoots';
    if (waterRootsGroup.visible) {
      rootFlowParticles.forEach((p) => {
        const t = (elapsed * p.userData.speed + p.userData.offset) % 1;
        if (t < 0.28) {
          // Soil pocket -> root tip
          const k = t / 0.28;
          const tip = p.userData.curve.getPointAt(1.0);
          p.position.lerpVectors(p.userData.soilStart, tip, k);
          p.scale.setScalar(0.7 + k * 0.4);
        } else if (t < 0.85) {
          // Travel UP along root toward stem base
          const k = (t - 0.28) / 0.57;
          const pos = p.userData.curve.getPointAt(1.0 - k);
          p.position.copy(pos);
          p.scale.setScalar(1.05);
        } else {
          // Enter lower stem!
          const k = (t - 0.85) / 0.15;
          const stemPos = plantRefs.mainStemCurve.getPointAt(k * 0.22);
          p.position.copy(stemPos);
          p.scale.setScalar(1.05 * (1 - k * 0.5));
        }
      });
    }

    // 2. WATER UP THE STEM ANIMATION
    const isWaterStem = activeAnimation === 'waterStem';
    waterStemGroup.visible = isWaterStem;
    // Smoothly make outer stem slightly translucent so kids see water rising inside!
    const targetChannelOpacity = isWaterStem ? 0.55 : 0.0;
    plantRefs.innerWaterChannelMat.opacity = THREE.MathUtils.lerp(
      plantRefs.innerWaterChannelMat.opacity,
      targetChannelOpacity,
      Math.min(1, dt * 6)
    );
    if (isWaterStem) {
      stemFlowBeads.forEach((bead) => {
        const t = (elapsed * bead.userData.speed + bead.userData.offset) % 1;
        if (t < 0.72) {
          const k = t / 0.72;
          const pt = plantRefs.mainStemCurve.getPointAt(k);
          bead.position.copy(pt);
          bead.scale.setScalar(0.9 + Math.sin(k * Math.PI) * 0.35);
        } else {
          // Branch out toward leaves!
          const k = (t - 0.72) / 0.28;
          const br = plantRefs.branchCurves[bead.userData.branchIdx];
          const pt = br.getPointAt(k);
          bead.position.copy(pt);
          bead.scale.setScalar(0.95 * (1 - k * 0.45));
        }
      });

      stemRings.forEach((ring) => {
        const t = (elapsed * 0.36 + ring.userData.offset) % 1;
        const pt = plantRefs.mainStemCurve.getPointAt(t);
        ring.position.copy(pt);
        ring.scale.setScalar(1.0 - t * 0.32);
      });
    }

    // 3. SUNLIGHT TO LEAVES ANIMATION
    const isSunlight = activeAnimation === 'sunlightLeaves';
    sunlightGroup.visible = isSunlight;
    envRefs.sunCoreMat.emissiveIntensity = THREE.MathUtils.lerp(
      envRefs.sunCoreMat.emissiveIntensity,
      isSunlight ? 1.4 : 0.75,
      Math.min(1, dt * 5)
    );
    envRefs.sunHaloMat.opacity = THREE.MathUtils.lerp(
      envRefs.sunHaloMat.opacity,
      isSunlight ? 0.48 : 0.24,
      Math.min(1, dt * 5)
    );
    if (isSunlight) {
      sunbeams.forEach((beam) => {
        beam.material.opacity = 0.13 + Math.sin(elapsed * 3.0 + beam.userData.phase) * 0.05;
      });
      sunSparkles.forEach((sp) => {
        const t = (elapsed * sp.userData.speed + sp.userData.offset) % 1;
        sp.position.lerpVectors(sp.userData.start, sp.userData.end, t);
        sp.rotation.y = elapsed * 4;
        sp.scale.setScalar(Math.sin(t * Math.PI) * 1.15);
      });
      foodBubbles.forEach((bub) => {
        const t = (elapsed * bub.userData.speed + bub.userData.offset) % 1;
        bub.position.set(
          bub.userData.anchor.x + Math.sin(elapsed * 2.5 + bub.userData.offset * 10) * 0.14,
          bub.userData.anchor.y + t * 1.15,
          bub.userData.anchor.z
        );
        bub.scale.setScalar(Math.sin(t * Math.PI) * 1.1);
      });
    }

    // 4. FLOWER TURNS INTO FRUIT ANIMATION
    const isFlowerToFruit = activeAnimation === 'flowerToFruit';
    flowerFxGroup.visible = isFlowerToFruit;
    if (isFlowerToFruit) {
      flowerAnimClock += dt;
      const cycle = (flowerAnimClock % 7.5) / 7.5; // 0..1

      // Sparkles orbit the blooming/ripening crown
      const flowerPos = plantRefs.flowerGroup.position;
      flowerSparkles.forEach((sp) => {
        const a = sp.userData.angle + elapsed * 1.6;
        sp.position.set(
          flowerPos.x + Math.cos(a) * sp.userData.radius,
          flowerPos.y + 0.15 + Math.sin(elapsed * 3.2 + sp.userData.phase) * 0.28,
          flowerPos.z + Math.sin(a) * sp.userData.radius
        );
        sp.scale.setScalar(0.6 + 0.5 * Math.sin(elapsed * 5 + sp.userData.phase));
      });

      if (cycle < 0.22) {
        // Full bright bloom
        resetFlowerMorph();
        const pulse = 1 + Math.sin((cycle / 0.22) * Math.PI * 2) * 0.06;
        plantRefs.flowerPetals.forEach((fp) => fp.petal.scale.setScalar(pulse));
      } else if (cycle < 0.48) {
        // Petals gently droop, drift away and fade out as tiny green fruit appears
        const k = (cycle - 0.22) / 0.26;
        plantRefs.flowerPetals.forEach((fp, i) => {
          fp.petal.material.transparent = true;
          fp.petal.material.opacity = Math.max(0, 1 - k * 1.15);
          fp.petal.position.set(0, fp.baseY - k * 0.85, fp.baseZ + k * 0.52);
          fp.petal.rotation.x = fp.baseRotX + k * 0.9;
          fp.petal.rotation.z = Math.sin(k * 4 + i) * 0.4;
          fp.petal.scale.setScalar(1 - k * 0.35);
        });
        plantRefs.morphFruit.visible = true;
        plantRefs.morphFruit.scale.setScalar(0.08 + k * 0.32);
        plantRefs.morphFruitMat.color.copy(greenFruitColor);
      } else if (cycle < 0.78) {
        // Baby green fruit swells into a big glossy red fruit!
        const k = (cycle - 0.48) / 0.3;
        plantRefs.flowerPetals.forEach((fp) => {
          fp.petal.material.transparent = true;
          fp.petal.material.opacity = 0;
        });
        plantRefs.flowerCenter.visible = false;
        plantRefs.morphFruit.visible = true;
        const scale = THREE.MathUtils.lerp(0.4, 1.08, THREE.MathUtils.smoothstep(k, 0, 1));
        plantRefs.morphFruit.scale.set(scale * 1.05, scale * 0.94, scale);

        if (k < 0.5) {
          tmpColor.lerpColors(greenFruitColor, orangeFruitColor, k * 2);
        } else {
          tmpColor.lerpColors(orangeFruitColor, ripeRedColor, (k - 0.5) * 2);
        }
        plantRefs.morphFruitMat.color.copy(tmpColor);
      } else if (cycle < 0.92) {
        // Proud ripe red fruit pulse!
        plantRefs.flowerPetals.forEach((fp) => {
          fp.petal.material.transparent = true;
          fp.petal.material.opacity = 0;
        });
        plantRefs.flowerCenter.visible = false;
        plantRefs.morphFruit.visible = true;
        const pulse = 1.06 + Math.sin(elapsed * 5) * 0.04;
        plantRefs.morphFruit.scale.set(pulse * 1.05, pulse * 0.94, pulse);
        plantRefs.morphFruitMat.color.copy(ripeRedColor);
      } else {
        // Gentle transition back to fresh blooming flower
        const k = (cycle - 0.92) / 0.08;
        plantRefs.morphFruit.scale.setScalar(Math.max(0.01, 1.05 * (1 - k)));
        plantRefs.flowerCenter.visible = true;
        plantRefs.flowerPetals.forEach((fp) => {
          fp.petal.position.set(0, fp.baseY, fp.baseZ);
          fp.petal.rotation.set(fp.baseRotX, 0, 0);
          fp.petal.scale.setScalar(0.3 + k * 0.7);
          fp.petal.material.transparent = true;
          fp.petal.material.opacity = k;
        });
      }
    } else if (flowerAnimClock !== 0) {
      flowerAnimClock = 0;
      resetFlowerMorph();
    }

    // 5. FRUIT SHOWING SEEDS INSIDE ANIMATION (plus smart peek when fruit/fruitSeeds selected!)
    const isFruitSeedsAnim = activeAnimation === 'fruitSeeds';
    const shouldOpenFruitWide =
      isFruitSeedsAnim ||
      selectedPart === 'fruit' ||
      selectedPart === 'fruitSeeds' ||
      viewMode === 'fruit';

    // Hinge on outer-right: closed seamlessly by default, swings dramatically open to reveal seeds!
    const targetHingeAngle = isFruitSeedsAnim ? 2.18 : shouldOpenFruitWide ? 1.98 : 0.0;
    plantRefs.fruitHinge.rotation.y = THREE.MathUtils.lerp(
      plantRefs.fruitHinge.rotation.y,
      targetHingeAngle,
      Math.min(1, dt * 5.5)
    );

    // Pulse golden seeds inside fruit
    plantRefs.fruitSeedMeshes.forEach((sMesh, idx) => {
      const base = sMesh.userData.basePos;
      if (isFruitSeedsAnim || selectedPart === 'fruitSeeds') {
        const pulse = 1.08 + Math.sin(elapsed * 4.5 + idx * 0.6) * 0.14;
        sMesh.scale.set(pulse, pulse, pulse * 0.65);
        // Featured center seed floats gently forward to say "Plant me to grow a new plant!"
        if (idx === plantRefs.fruitSeedMeshes.length - 1 && isFruitSeedsAnim) {
          sMesh.position.set(base.x, base.y + Math.sin(elapsed * 3) * 0.025, base.z + 0.09);
        } else {
          sMesh.position.copy(base);
        }
      } else {
        sMesh.scale.set(1.0, 1.0, 0.65);
        sMesh.position.copy(base);
      }
    });

    plantRefs.seedSparkleMat.opacity = THREE.MathUtils.lerp(
      plantRefs.seedSparkleMat.opacity,
      isFruitSeedsAnim ? 0.75 + Math.sin(elapsed * 5) * 0.2 : 0.0,
      Math.min(1, dt * 6)
    );
    plantRefs.seedSparkleRing.scale.setScalar(1.0 + Math.sin(elapsed * 4) * 0.15);
  }

  return { update, resetFlowerMorph };
}
