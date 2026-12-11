import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AISLES, FOODS } from './foodCatalog.js';
import { DigestiveAnatomy3D } from './DigestiveAnatomy3D.js';
import { getCanvasNDC } from '../utils/mobileOrientation.js';

function createTileFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const tile = size / 4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ddd1be' : '#cfc0aa';
      ctx.fillRect(col * tile, row * tile, tile, tile);
    }
  }
  ctx.strokeStyle = 'rgba(110, 92, 70, 0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const plankH = 64;
  const colors = ['#b9834e', '#c6915c', '#af7844', '#bf8852'];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      ctx.fillStyle = colors[(row + col + 2) % colors.length];
      ctx.fillRect(col * 256 + offset, y, 256, plankH);
      ctx.strokeStyle = 'rgba(72, 42, 18, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * 256 + offset, y, 256, plankH);
      // Subtle grain lines
      ctx.strokeStyle = 'rgba(92, 54, 22, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(col * 256 + offset + 10, y + 20);
      ctx.lineTo(col * 256 + offset + 240, y + 24);
      ctx.moveTo(col * 256 + offset + 20, y + 44);
      ctx.lineTo(col * 256 + offset + 225, y + 41);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunnerPatternTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  // Rich crimson-terracotta woven table cloth so it contrasts sharply with wood & white plates
  ctx.fillStyle = '#a83226';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 8, 512, 10);
  ctx.fillRect(0, 110, 512, 10);
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
  ctx.lineWidth = 3.5;
  for (let x = 24; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x + 18, 64);
    ctx.lineTo(x, 90);
    ctx.lineTo(x - 18, 64);
    ctx.closePath();
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRugTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eae0cf';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#1b7a53';
  ctx.lineWidth = 18;
  ctx.strokeRect(20, 20, 472, 344);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 42, 428, 300);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(title, subtitle, bgHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 140;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 128, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 40px sans-serif';
  ctx.fillText(title, 256, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '700 22px sans-serif';
  ctx.fillText(subtitle, 256, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds detailed, cute sculpted 3D food miniatures (reused for shelves, flying cart drops, and dining plates).
 */
export function buildFoodMesh3D(food, scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: food.color, roughness: 0.35, metalness: 0.05 });

  switch (food.shape) {
    case 'apple': {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 18), mat);
      body.scale.set(1, 0.92, 1);
      g.add(body);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.02, 0.1, 8),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 })
      );
      stem.position.set(0, 0.18, 0);
      g.add(stem);
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.4 })
      );
      leaf.scale.set(1.4, 0.35, 0.7);
      leaf.position.set(0.06, 0.2, 0);
      leaf.rotation.z = 0.4;
      g.add(leaf);
      break;
    }
    case 'banana': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.18, 0.02, 0),
        new THREE.Vector3(0, -0.08, 0),
        new THREE.Vector3(0.18, 0.06, 0)
      ]);
      const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.055, 10, false), mat);
      g.add(body);
      break;
    }
    case 'carrot': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 14), mat);
      cone.rotation.z = Math.PI * 0.78;
      g.add(cone);
      const tops = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: '#16a34a' })
      );
      tops.rotation.z = -Math.PI * 0.22;
      tops.position.set(-0.14, 0.12, 0);
      g.add(tops);
      break;
    }
    case 'leafy': {
      const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.45 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), leafMat);
        lf.scale.set(1.2, 0.45, 0.8);
        lf.position.set(Math.cos(a) * 0.09, 0.03 + (i % 2) * 0.04, Math.sin(a) * 0.09);
        lf.rotation.y = a;
        g.add(lf);
      }
      break;
    }
    case 'bowl': {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.12, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
      );
      g.add(bowl);
      const fill = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat);
      fill.scale.set(1, 0.45, 1);
      fill.position.set(0, 0.05, 0);
      g.add(fill);
      break;
    }
    case 'cup':
    case 'bottle': {
      const isBottle = food.shape === 'bottle';
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(isBottle ? 0.095 : 0.12, isBottle ? 0.1 : 0.09, 0.3, 18),
        new THREE.MeshPhysicalMaterial({
          color: food.color,
          roughness: 0.15,
          transmission: food.id === 'water' ? 0.55 : 0.15,
          transparent: true,
          opacity: 0.92
        })
      );
      body.position.set(0, 0.04, 0);
      g.add(body);
      if (isBottle) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.07, 14),
          new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
        );
        cap.position.set(0, 0.21, 0);
        g.add(cap);
      }
      break;
    }
    case 'burger': {
      const bunMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55 });
      const pattyMat = new THREE.MeshStandardMaterial({ color: '#5c2c16', roughness: 0.7 });
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.06, 18), bunMat);
      bot.position.y = -0.05;
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 18), pattyMat);
      const letc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.025, 18),
        new THREE.MeshStandardMaterial({ color: '#4ade80' })
      );
      letc.position.y = 0.045;
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), bunMat);
      top.position.y = 0.055;
      g.add(bot, patty, letc, top);
      break;
    }
    case 'pizza': {
      const slice = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 3), mat);
      slice.scale.set(1, 0.2, 1);
      slice.rotation.x = Math.PI / 2;
      g.add(slice);
      break;
    }
    case 'cone': {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.24, 16),
        new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.6 })
      );
      cone.rotation.x = Math.PI;
      cone.position.y = -0.04;
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), mat);
      scoop.position.y = 0.11;
      g.add(cone, scoop);
      break;
    }
    case 'egg': {
      const egg = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 14), mat);
      egg.scale.set(0.85, 1.2, 0.85);
      egg.rotation.z = 0.45;
      g.add(egg);
      break;
    }
    default: {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.18), mat);
      g.add(box);
      break;
    }
  }

  g.traverse((ch) => {
    if (ch.isMesh) {
      ch.castShadow = true;
      ch.receiveShadow = true;
    }
  });
  g.scale.setScalar(scale);
  return g;
}

/**
 * Unified 3D Scene Manager for all stages of The Smart Food Shopper
 * with smooth exponential camera damping, animated cart rolling, parabolic item drops,
 * and glowing nutrient spline flow inside the Digestive System.
 */
export class Supermarket3D {
  constructor(canvas) {
    this.canvas = canvas;
    const initW = canvas.clientWidth || window.innerWidth;
    const initH = canvas.clientHeight || window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(initW, initH, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#223640');
    this.scene.fog = new THREE.FogExp2('#223640', 0.015);

    this.camera = new THREE.PerspectiveCamera(46, initW / Math.max(1, initH), 0.1, 80);

    // Smooth spherical 360-degree camera state
    this.orbitYaw = 0;
    this.orbitPitch = 0.56;
    this.orbitRadius = 9.8;
    this.orbitYawTarget = 0;
    this.orbitPitchTarget = 0.56;
    this.orbitRadiusTarget = 9.8;
    this.camLookCurrent = new THREE.Vector3(0, 1.0, 0.6);
    this.camLookTarget = new THREE.Vector3(0, 1.0, 0.6);

    this._setupLighting();

    this.shopGroup = new THREE.Group();
    this.diningGroup = new THREE.Group();
    this.digestiveGroup = new THREE.Group();
    this.reportGroup = new THREE.Group();
    this.scene.add(this.shopGroup, this.diningGroup, this.digestiveGroup, this.reportGroup);

    this.aisleHitMeshes = [];
    this.flyingItems = [];
    this.cartTargetPos = new THREE.Vector3(-2.55, 0, 0.35);
    this.cartItemsGroup = null;
    this.plateSlotGroups = {};
    this.nutrientOrbs = [];
    this.activeNutrientColor = '#1b7a53';
    this.activeOrganIndex = -1; // -1 = all pulsing softly, 0..3 = mouth..large intestine

    this._buildShopScene();
    this._buildDiningScene();
    this._buildDigestiveScene();
    this._buildReportBackdrop();

    this.setStage('shop');
  }

  _setupLighting() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const sun = new THREE.DirectionalLight('#fffdf6', 2.0);
    sun.position.set(6, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    this.scene.add(sun);

    const hemi = new THREE.HemisphereLight('#ffffff', '#d8cbb8', 0.95);
    this.scene.add(hemi);
  }

  _buildShopScene() {
    const floorTex = createTileFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(31, 26),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.shopGroup.add(floor);

    // Emerald-teal main aisle floor runner separating left/right departments
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 0.02, 2.2),
      new THREE.MeshStandardMaterial({ color: '#245c46', roughness: 0.75 })
    );
    runner.position.set(0, 0.01, -0.55);
    runner.receiveShadow = true;
    this.shopGroup.add(runner);

    // Rich Slate-Teal Departmental Store Walls + Warm Walnut Wainscoting (generous room bounds for 360 orbit!)
    const wallUpperMat = new THREE.MeshStandardMaterial({ color: '#2e4752', roughness: 0.8 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: '#7d4e2d', roughness: 0.52 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#f3ece0', roughness: 0.45 });

    // Back Wall (z = -10.5)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(30.4, 7.6, 0.35), wallUpperMat);
    backWall.position.set(0, 3.8, -10.5);
    backWall.receiveShadow = true;
    this.shopGroup.add(backWall);

    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(30.4, 1.4, 0.42), wainscotMat);
    backWainscot.position.set(0, 0.7, -10.42);
    this.shopGroup.add(backWainscot);

    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.14, 0.48), trimMat);
    backTrim.position.set(0, 1.44, -10.4);
    this.shopGroup.add(backTrim);

    // Front Entrance Wall (z = +13.5) so full 360-degree spin shows complete 4-walled store!
    const frontWallL = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.6, 0.35), wallUpperMat);
    frontWallL.position.set(-9.1, 3.8, 13.5);
    const frontWallR = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.6, 0.35), wallUpperMat);
    frontWallR.position.set(9.1, 3.8, 13.5);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.8, 0.35), wallUpperMat);
    frontHeader.position.set(0, 5.7, 13.5);
    const glassEntrance = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 3.8),
      new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transmission: 0.65, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    glassEntrance.position.set(0, 1.9, 13.45);
    const entranceSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.15),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('ENTRANCE • WELCOME', 'Thank You for Shopping Smart!', '#d94e34'),
        roughness: 0.35,
        side: THREE.DoubleSide
      })
    );
    entranceSign.position.set(0, 4.75, 13.28);
    entranceSign.rotation.y = Math.PI;
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.03, 1.6),
      new THREE.MeshStandardMaterial({ color: '#1b7a53', roughness: 0.85 })
    );
    welcomeMat.position.set(0, 0.015, 12.2);
    this.shopGroup.add(frontWallL, frontWallR, frontHeader, glassEntrance, entranceSign, welcomeMat);

    // Left & Right Store Side Walls (x = ±15.0)
    [-15.0, 15.0].forEach((wx) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.6, 24.4), wallUpperMat);
      sideWall.position.set(wx, 3.8, 1.5);
      this.shopGroup.add(sideWall);

      const sideWain = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 24.4), wainscotMat);
      sideWain.position.set(wx > 0 ? wx - 0.06 : wx + 0.06, 0.7, 1.5);
      this.shopGroup.add(sideWain);
    });

    // Storefront Daylight Window on Left Wall
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 3.0),
      new THREE.MeshBasicMaterial({ color: '#bae6fd' })
    );
    winGlass.rotation.y = Math.PI / 2;
    winGlass.position.set(-14.78, 3.4, -1.0);
    this.shopGroup.add(winGlass);

    // Overhead Timber Ceiling Beams & Warm Hanging Pendant Lamps (framed above signs & between aisles)
    const beamMat = new THREE.MeshStandardMaterial({ color: '#5c3820', roughness: 0.6 });
    [-4.8, -0.6].forEach((bz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.26, 0.3), beamMat);
      beam.position.set(0, 6.45, bz);
      this.shopGroup.add(beam);

      [-2.6, 2.6].forEach((lx) => {
        const cord = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8),
          new THREE.MeshStandardMaterial({ color: '#1e293b' })
        );
        cord.position.set(lx, 5.95, bz);
        const shade = new THREE.Mesh(
          new THREE.ConeGeometry(0.38, 0.28, 18, 1, true),
          new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide })
        );
        shade.position.set(lx, 5.45, bz);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 12),
          new THREE.MeshBasicMaterial({ color: '#fef08a' })
        );
        bulb.position.set(lx, 5.36, bz);
        this.shopGroup.add(cord, shade, bulb);
      });
    });

    // Illuminated Refrigerated Coolers along Back Wall (Left & Right)
    [-8.2, 8.2].forEach((cx) => {
      const coolerFrame = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.4, 0.9),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.5 })
      );
      coolerFrame.position.set(cx, 1.7, -9.8);
      const coolerGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.85, 2.85),
        new THREE.MeshBasicMaterial({ color: '#cffafe' })
      );
      coolerGlow.position.set(cx, 1.8, -9.32);
      this.shopGroup.add(coolerFrame, coolerGlow);

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          const item = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12),
            new THREE.MeshStandardMaterial({ color: ['#0284c7', '#16a34a', '#f59e0b', '#e11d48'][(r + c) % 4] })
          );
          item.position.set(cx - 0.9 + c * 0.6, 0.8 + r * 0.85, -9.18);
          this.shopGroup.add(item);
        }
      }
    });

    // Main Store Header Banner on Back Wall
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 2.2),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('THE SMART FOOD SHOPPER', 'Departmental Fresh Market • 6 Aisles', '#1b7a53'),
        roughness: 0.35
      })
    );
    banner.position.set(0, 3.85, -10.22);
    this.shopGroup.add(banner);

    // 6 High-Contrast Aisle Racks (Dark Slate Pegboard + Steel Frame + Bold Aisle Shelves)
    AISLES.forEach((aisle) => {
      const rack = new THREE.Group();
      rack.position.set(aisle.posX, 0, aisle.posZ);

      const frameMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.3 });
      const pegMat = new THREE.MeshStandardMaterial({ color: '#22303a', roughness: 0.7 });
      const accentMat = new THREE.MeshStandardMaterial({ color: aisle.color, roughness: 0.35 });

      // Dark slate backing board so shelves & 3D food items POP!
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.5, 0.16), pegMat);
      back.position.set(0, 1.25, -0.55);
      back.castShadow = true;
      back.receiveShadow = true;
      back.userData = { aisleId: aisle.id };
      rack.add(back);
      this.aisleHitMeshes.push(back);

      // Brushed steel side pillars
      [-1.72, 1.72].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.65, 0.24), frameMat);
        pillar.position.set(px, 1.32, -0.52);
        rack.add(pillar);
      });

      [0.45, 1.2, 1.95].forEach((sy) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.11, 0.98), accentMat);
        shelf.position.set(0, sy, -0.08);
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        shelf.userData = { aisleId: aisle.id };
        rack.add(shelf);
        this.aisleHitMeshes.push(shelf);
      });

      // Clean non-overlapping top sign
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.15, 0.74),
        new THREE.MeshStandardMaterial({
          map: createSignTexture(`${aisle.name}`, 'Tap to Shop & Compare', aisle.color),
          roughness: 0.35
        })
      );
      sign.position.set(0, 2.9, -0.42);
      sign.userData = { aisleId: aisle.id };
      rack.add(sign);
      this.aisleHitMeshes.push(sign);

      // Populate food items on the shelves
      const aisleFoods = FOODS.filter((f) => f.aisle === aisle.id);
      aisleFoods.forEach((food, idx) => {
        const tier = idx < 3 ? 1.95 : 1.2;
        const col = idx < 3 ? idx - 1 : idx - 4;
        const mesh = buildFoodMesh3D(food, 1.18);
        mesh.position.set(col * 0.95, tier + 0.25, 0.05);
        mesh.userData = { aisleId: aisle.id, foodId: food.id };
        mesh.traverse((c) => {
          c.userData = { aisleId: aisle.id, foodId: food.id };
        });
        rack.add(mesh);
        this.aisleHitMeshes.push(mesh);
      });

      this.shopGroup.add(rack);
    });

    // Complete Checkout Station on front-right (wood counter + dark belt + POS screen)
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.15, 1.5),
      new THREE.MeshStandardMaterial({ color: '#1b7a53', roughness: 0.4 })
    );
    counter.position.set(8.2, 0.58, 3.8);
    counter.castShadow = true;
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.06, 0.95),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })
    );
    belt.position.set(8.1, 1.18, 3.8);
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.45 })
    );
    monitor.position.set(8.7, 1.55, 3.35);
    this.shopGroup.add(counter, belt, monitor);

    // Potted Departmental Store Plants in Back Corners
    [-12.6, 12.6].forEach((px) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.34, 0.85, 16),
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.65 })
      );
      pot.position.set(px, 0.42, -9.2);
      const leaves = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 16, 14),
        new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.6 })
      );
      leaves.position.set(px, 1.35, -9.2);
      this.shopGroup.add(pot, leaves);
    });

    // Realistic Open-Top Chrome Wire Shopping Cart (you see straight inside the basket!)
    this.cartGroup = new THREE.Group();
    this.cartGroup.position.copy(this.cartTargetPos);

    const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.18 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32 });
    const darkRubberMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });

    // Lower tubular steel base frame
    const baseBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), chromeMat);
    baseBarL.rotation.z = Math.PI / 2;
    baseBarL.position.set(0, 0.22, -0.34);
    const baseBarR = baseBarL.clone();
    baseBarR.position.z = 0.34;
    const baseBarFront = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), chromeMat);
    baseBarFront.rotation.x = Math.PI / 2;
    baseBarFront.position.set(0.52, 0.22, 0);
    const lowerTray = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.62), chromeMat);
    lowerTray.position.set(0, 0.24, 0);
    this.cartGroup.add(baseBarL, baseBarR, baseBarFront, lowerTray);

    // 2 angled rear handle uprights + ergonomic red push grip
    [-0.36, 0.36].forEach((z) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.92, 10), chromeMat);
      post.position.set(-0.56, 0.66, z);
      post.rotation.z = 0.22;
      this.cartGroup.add(post);
    });
    const pushGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.82, 12), redMat);
    pushGrip.rotation.x = Math.PI / 2;
    pushGrip.position.set(-0.67, 1.08, 0);
    this.cartGroup.add(pushGrip);

    // Open-Top Chrome Wire Basket (bottom grid + 4 open wire mesh walls + top red bumper rim)
    const bw = 1.12;
    const bd = 0.78;
    const bBottom = 0.52;
    const bTop = 0.98;
    const bHeight = bTop - bBottom;

    // Bottom wire grid (open slots!)
    for (let i = -3; i <= 3; i++) {
      const rodX = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, bw, 6), chromeMat);
      rodX.rotation.z = Math.PI / 2;
      rodX.position.set(0, bBottom, (i / 3) * (bd * 0.46));
      this.cartGroup.add(rodX);
    }
    for (let j = -4; j <= 4; j++) {
      const rodZ = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, bd, 6), chromeMat);
      rodZ.rotation.x = Math.PI / 2;
      rodZ.position.set((j / 4) * (bw * 0.46), bBottom, 0);
      this.cartGroup.add(rodZ);
    }

    // 4 Corner Posts
    [
      [-bw / 2, -bd / 2],
      [bw / 2, -bd / 2],
      [-bw / 2, bd / 2],
      [bw / 2, bd / 2]
    ].forEach(([cx, cz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, bHeight, 8), chromeMat);
      post.position.set(cx, bBottom + bHeight / 2, cz);
      this.cartGroup.add(post);
    });

    // Horizontal Wire Perimeter Rails (3 tiers around open-top basket)
    [0.56, 0.74, 0.92].forEach((ry) => {
      [-bd / 2, bd / 2].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, bw, 8), chromeMat);
        rail.rotation.z = Math.PI / 2;
        rail.position.set(0, ry, rz);
        this.cartGroup.add(rail);
      });
      [-bw / 2, bw / 2].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, bd, 8), chromeMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(rx, ry, 0);
        this.cartGroup.add(rail);
      });
    });

    // Vertical Wire Slats on Front/Back/Sides (so basket looks authentically woven & open!)
    for (let i = -4; i <= 4; i++) {
      const x = (i / 4) * (bw * 0.45);
      [-bd / 2, bd / 2].forEach((z) => {
        const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, bHeight, 6), chromeMat);
        slat.position.set(x, bBottom + bHeight / 2, z);
        this.cartGroup.add(slat);
      });
    }
    for (let j = -2; j <= 2; j++) {
      const z = (j / 2) * (bd * 0.42);
      [-bw / 2, bw / 2].forEach((x) => {
        const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, bHeight, 6), chromeMat);
        slat.position.set(x, bBottom + bHeight / 2, z);
        this.cartGroup.add(slat);
      });
    }

    // Crisp Red Open-Top Rim Guard (4 perimeter edges, completely open center!)
    [-bd / 2, bd / 2].forEach((rz) => {
      const topSide = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.05, 0.04, 0.04), redMat);
      topSide.position.set(0, bTop, rz);
      this.cartGroup.add(topSide);
    });
    [-bw / 2, bw / 2].forEach((rx) => {
      const topEnd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, bd + 0.05), redMat);
      topEnd.position.set(rx, bTop, 0);
      this.cartGroup.add(topEnd);
    });

    // 4 Swivel Caster Wheels
    this.cartWheels = [];
    [
      [-0.45, -0.32],
      [0.45, -0.32],
      [-0.45, 0.32],
      [0.45, 0.32]
    ].forEach(([wx, wz]) => {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.06), chromeMat);
      fork.position.set(wx, 0.16, wz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.055, 16), darkRubberMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.10, wz);
      this.cartGroup.add(fork, wheel);
      this.cartWheels.push(wheel);
    });

    // Foods sit INSIDE the open wire basket on the bottom grid (bBottom = 0.52)
    this.cartItemsGroup = new THREE.Group();
    this.cartItemsGroup.position.set(0, 0.64, 0);
    this.cartGroup.add(this.cartItemsGroup);

    this.shopGroup.add(this.cartGroup);
  }

  _buildDiningScene() {
    // 1. Warm Hardwood Plank Floor + Patterned Area Rug
    const woodFloorTex = createWoodFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 24),
      new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.48, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.diningGroup.add(floor);

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 0.025, 6.8),
      new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 0.88 })
    );
    rug.position.set(0, 0.015, 0.1);
    rug.receiveShadow = true;
    this.diningGroup.add(rug);

    // 2. Enclosed 4-Wall Warm Cozy Family Dining Room (Warm Sunlit Apricot/Buttercream Walls + Rich Forest-Teal Wainscoting — NO grey!)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f3d7a4', roughness: 0.78 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: '#2b5f4e', roughness: 0.52 });
    const moldingMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.42 });
    const woodTrimMat = new THREE.MeshStandardMaterial({ color: '#6b3e1e', roughness: 0.45 });

    // Back Wall (z = -9.6) & Front Wall (z = +10.6) — generous room bounds so 360 orbit never hits a wall!
    [-9.6, 10.6].forEach((wz) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(26.4, 7.2, 0.35), wallMat);
      w.position.set(0, 3.6, wz);
      w.receiveShadow = true;
      const wain = new THREE.Mesh(new THREE.BoxGeometry(26.4, 1.5, 0.42), wainscotMat);
      wain.position.set(0, 0.75, wz);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.14, 0.48), moldingMat);
      rail.position.set(0, 1.54, wz);
      this.diningGroup.add(w, wain, rail);
    });

    // Left & Right Walls (x = ±13.0)
    [-13.0, 13.0].forEach((wx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.2, 20.6), wallMat);
      sw.position.set(wx, 3.6, 0.5);
      const wain = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 20.6), wainscotMat);
      wain.position.set(wx, 0.75, 0.5);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 20.6), moldingMat);
      rail.position.set(wx, 1.54, 0.5);
      this.diningGroup.add(sw, wain, rail);
    });

    // Sunlit Dining Window on Back-Left Wall with Curtains
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.7, 0.16), moldingMat);
    winFrame.position.set(-4.2, 3.6, -9.38);
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 2.3),
      new THREE.MeshBasicMaterial({ color: '#bae6fd' })
    );
    winGlass.position.set(-4.2, 3.6, -9.28);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.3, 0.05), moldingMat);
    mullionV.position.set(-4.2, 3.6, -9.25);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.09, 0.05), moldingMat);
    mullionH.position.set(-4.2, 3.6, -9.25);
    this.diningGroup.add(winFrame, winGlass, mullionV, mullionH);

    // Warm Terracotta Drapes framing the window
    [-6.1, -2.3].forEach((cx) => {
      const curtain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.32, 3.0, 14),
        new THREE.MeshStandardMaterial({ color: '#c84b31', roughness: 0.78 })
      );
      curtain.scale.set(1, 1, 0.45);
      curtain.position.set(cx, 3.45, -9.2);
      this.diningGroup.add(curtain);
    });

    // Framed "EAT A RAINBOW" Art Poster on Back-Right Wall
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.75, 0.12), woodTrimMat);
    artFrame.position.set(3.8, 3.7, -9.38);
    const artCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 1.48),
      new THREE.MeshStandardMaterial({
        map: createSignTexture('EAT A RAINBOW', 'Balanced Meals Power Your Day!', '#1b7a53'),
        roughness: 0.4
      })
    );
    artCanvas.position.set(3.8, 3.7, -9.3);
    this.diningGroup.add(artFrame, artCanvas);

    // Sideboard Buffet Cabinet against Back-Right Wall + Potted Plant
    const buffet = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.4, 0.9), woodTrimMat);
    buffet.position.set(3.9, 0.7, -8.6);
    buffet.castShadow = true;
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.19, 0.45, 14),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.25 })
    );
    vase.position.set(3.1, 1.62, -8.6);
    const cornerPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.29, 0.72, 16),
      new THREE.MeshStandardMaterial({ color: '#c26d42', roughness: 0.65 })
    );
    cornerPot.position.set(-9.2, 0.36, -8.4);
    const cornerPlant = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 14, 14),
      new THREE.MeshStandardMaterial({ color: '#1b7a53', roughness: 0.65 })
    );
    cornerPlant.position.set(-9.2, 1.25, -8.4);
    this.diningGroup.add(buffet, vase, cornerPot, cornerPlant);

    // Warm Hanging Pendant Chandelier over Dining Table
    [-1.4, 1.4].forEach((lx) => {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: '#1e293b' })
      );
      cord.position.set(lx, 5.4, 0);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.28, 18, 1, true),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide })
      );
      shade.position.set(lx, 4.7, 0);
      this.diningGroup.add(cord, shade);
    });

    // 3. Sculpted High-Contrast Rich Walnut Dining Table + Apron + Runner Cloth
    const tableMat = new THREE.MeshStandardMaterial({ color: '#5c341a', roughness: 0.42 });
    const tableApronMat = new THREE.MeshStandardMaterial({ color: '#3f220e', roughness: 0.48 });
    const tableTopMat = new THREE.MeshStandardMaterial({ map: woodFloorTex, color: '#9c6238', roughness: 0.34 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 4.1), tableTopMat);
    tableTop.position.set(0, 1.42, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    this.diningGroup.add(tableTop);

    // Beveled dark-walnut table apron frame under top so table shape pops cleanly
    const apron = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.24, 3.65), tableApronMat);
    apron.position.set(0, 1.22, 0);
    apron.castShadow = true;
    this.diningGroup.add(apron);

    // Rich crimson & gold woven runner cloth along back/center of table
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 0.022, 0.78),
      new THREE.MeshStandardMaterial({ map: createRunnerPatternTexture(), roughness: 0.78 })
    );
    runner.position.set(0, 1.54, -1.35);
    this.diningGroup.add(runner);

    // Cute miniature ceramic flower pot on runner
    const miniPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.22, 14),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })
    );
    miniPot.position.set(0, 1.65, -1.42);
    const miniFlowers = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 })
    );
    miniFlowers.position.set(0, 1.83, -1.42);
    this.diningGroup.add(miniPot, miniFlowers);

    [
      [-3.55, -1.6],
      [3.55, -1.6],
      [-3.55, 1.6],
      [3.55, 1.6]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.085, 1.4, 14), tableApronMat);
      leg.position.set(lx, 0.7, lz);
      this.diningGroup.add(leg);
    });

    // 4. Sculpted Wooden Dining Chairs with Teal Cushions (4 along back + 2 at ends)
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#1b7a53', roughness: 0.75 });
    const buildChair = (x, z, yaw) => {
      const ch = new THREE.Group();
      ch.position.set(x, 0, z);
      ch.rotation.y = yaw;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.9), tableMat);
      seat.position.y = 0.88;
      seat.castShadow = true;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.78), cushionMat);
      cushion.position.y = 0.96;

      // 4 legs
      [
        [-0.38, -0.36],
        [0.38, -0.36],
        [-0.38, 0.36],
        [0.38, 0.36]
      ].forEach(([cx, cz]) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.88, 10), tableMat);
        l.position.set(cx, 0.44, cz);
        ch.add(l);
      });

      // Backrest uprights + 2 horizontal slats
      [-0.38, 0.38].forEach((bx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.09), tableMat);
        post.position.set(bx, 1.48, -0.38);
        ch.add(post);
      });
      [1.45, 1.85].forEach((by) => {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.06), tableMat);
        slat.position.set(0, by, -0.38);
        ch.add(slat);
      });

      ch.add(seat, cushion);
      this.diningGroup.add(ch);
    };

    // 3 Chairs behind the table + 2 Chairs at Left & Right ends (so front plates remain completely visible!)
    buildChair(-2.2, -2.25, 0);
    buildChair(0, -2.25, 0);
    buildChair(2.2, -2.25, 0);
    buildChair(-4.35, 0.0, Math.PI / 2);
    buildChair(4.35, 0.0, -Math.PI / 2);

    this.diningPlatesRoot = new THREE.Group();
    this.diningPlatesRoot.position.set(0, 1.54, 0.12);
    this.diningGroup.add(this.diningPlatesRoot);
  }

  rebuildDiningPlates(plates, plateAssignments) {
    while (this.diningPlatesRoot.children.length > 0) {
      this.diningPlatesRoot.remove(this.diningPlatesRoot.children[0]);
    }
    this.plateSlotGroups = {};

    const count = plates.length;
    const spacing = count === 4 ? 1.85 : 2.38;
    const startX = -((count - 1) * spacing) / 2;
    // Bold high-contrast placemats so white ceramic plates & food pop sharply!
    const matColors = ['#155e43', '#1d4ed8', '#9a3412', '#6d28d9'];

    plates.forEach((p, idx) => {
      const px = startX + idx * spacing;
      const plateGroup = new THREE.Group();
      plateGroup.position.set(px, 0, 0.22);

      // Bold Woven Placemat under plate
      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.024, 1.32),
        new THREE.MeshStandardMaterial({ color: matColors[idx % matColors.length], roughness: 0.75 })
      );
      matMesh.receiveShadow = true;
      plateGroup.add(matMesh);

      // Crisp White Ceramic Plate with Gold/Rim Accent
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.42, 0.075, 32),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18 })
      );
      plate.position.y = 0.048;
      plate.castShadow = true;
      plate.receiveShadow = true;
      plateGroup.add(plate);

      const plateRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.49, 0.018, 10, 32),
        new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.3, metalness: 0.4 })
      );
      plateRim.rotation.x = Math.PI / 2;
      plateRim.position.y = 0.086;
      plateGroup.add(plateRim);

      // Transparent Half-Filled Water Glass on a Cork Coaster with Clear Gap from Placemat!
      const glassGroup = new THREE.Group();
      glassGroup.position.set(0.74, 0, -0.78);

      const coaster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.02, 20),
        new THREE.MeshStandardMaterial({ color: '#c4864b', roughness: 0.7 })
      );
      coaster.position.y = 0.01;
      glassGroup.add(coaster);

      // Thick glass bottom base
      const glassBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.12, 0.045, 22),
        new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.55,
          roughness: 0.08
        })
      );
      glassBase.position.y = 0.042;
      glassGroup.add(glassBase);

      // Half-filled crystal blue water cylinder inside the glass (~55% height)
      const waterFill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.122, 0.112, 0.21, 22),
        new THREE.MeshPhysicalMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.78,
          roughness: 0.08,
          ior: 1.33
        })
      );
      waterFill.position.y = 0.165;
      glassGroup.add(waterFill);

      // Water surface meniscus ring
      const waterSurface = new THREE.Mesh(
        new THREE.CircleGeometry(0.121, 22),
        new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.85 })
      );
      waterSurface.rotation.x = -Math.PI / 2;
      waterSurface.position.y = 0.272;
      glassGroup.add(waterSurface);

      // Outer transparent glass tumbler shell (open top, specular catchlight)
      const glassShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.122, 0.38, 24, 1, true),
        new THREE.MeshPhysicalMaterial({
          color: '#f0f9ff',
          transparent: true,
          opacity: 0.34,
          roughness: 0.05,
          metalness: 0.05,
          ior: 1.5,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      glassShell.position.y = 0.21;
      glassGroup.add(glassShell);

      // Crisp glass rim ring at top so glass silhouette reads unmistakably
      const glassRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.011, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#e2f2fe', roughness: 0.1, metalness: 0.2 })
      );
      glassRim.rotation.x = Math.PI / 2;
      glassRim.position.y = 0.40;
      glassGroup.add(glassRim);

      plateGroup.add(glassGroup);

      // Assigned food miniatures on this plate
      const foodSlot = new THREE.Group();
      foodSlot.position.set(0, 0.17, 0);
      const assignedIds = plateAssignments[p.id] || [];
      assignedIds.forEach((fid, fIdx) => {
        const food = FOODS.find((f) => f.id === fid);
        if (!food) return;
        const m = buildFoodMesh3D(food, 0.85);
        const angle = (fIdx / Math.max(1, assignedIds.length)) * Math.PI * 2;
        const r = assignedIds.length === 1 ? 0 : 0.22;
        m.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        foodSlot.add(m);
      });
      plateGroup.add(foodSlot);

      this.diningPlatesRoot.add(plateGroup);
      this.plateSlotGroups[p.id] = foodSlot;
    });
  }

  _buildDigestiveScene() {
    this.digestiveAnatomy = new DigestiveAnatomy3D();
    this.digestiveAnatomy.group.position.set(-1.55, 0.05, 0);
    this.digestiveAnatomy.group.scale.setScalar(1.0);
    this.digestiveGroup.add(this.digestiveAnatomy.group);
  }

  _buildReportBackdrop() {
    this.reportBokeh = [];
    const palette = ['#f59e0b', '#1b7a53', '#38bdf8', '#fb923c', '#eab308', '#34d399'];
    for (let i = 0; i < 18; i++) {
      const col = palette[i % palette.length];
      const radius = 0.22 + (i % 4) * 0.12;
      const geo = i % 3 === 0 ? new THREE.OctahedronGeometry(radius, 0) : new THREE.SphereGeometry(radius, 18, 14);
      const mat = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.25,
        metalness: 0.05,
        transparent: true,
        opacity: 0.34,
        clearcoat: 0.5
      });
      const m = new THREE.Mesh(geo, mat);
      const angle = (i / 18) * Math.PI * 2;
      const dist = 3.2 + (i % 3) * 1.4;
      const y = ((i % 5) - 2) * 1.15;
      m.position.set(Math.cos(angle) * dist, y, -2.0 + Math.sin(angle) * 1.6);
      this.reportGroup.add(m);
      this.reportBokeh.push({ mesh: m, baseY: y, phase: i * 0.7, speed: 0.4 + (i % 4) * 0.15 });
    }
  }

  setStage(stageName) {
    this.stage = stageName;
    this.shopGroup.visible = stageName === 'shop';
    this.diningGroup.visible = stageName === 'meals';
    this.digestiveGroup.visible = stageName === 'digest';
    this.reportGroup.visible = stageName === 'report';

    const narrowBoost = this.camera.aspect < 1.15 ? 2.2 : 0;
    if (stageName === 'shop') {
      this.scene.background = new THREE.Color('#223640');
      this.scene.fog = new THREE.FogExp2('#223640', 0.015);
      this.focusOverview();
    } else if (stageName === 'meals') {
      this.scene.background = new THREE.Color('#f3d7a4');
      this.scene.fog = new THREE.FogExp2('#f3d7a4', 0.015);
      this.camLookTarget.set(0, 1.4, -0.35);
      this.orbitYawTarget = 0;
      this.orbitPitchTarget = 0.42;
      this.orbitRadiusTarget = 7.4 + narrowBoost * 0.6;
    } else if (stageName === 'digest') {
      // Transparent scene so warm Eye Explorer light studio gradient renders behind organs
      this.scene.background = null;
      this.scene.fog = null;
      const isNarrow = this.camera.aspect < 1.15;
      this.camLookTarget.set(isNarrow ? -1.55 : -0.45, isNarrow ? 0.25 : 0.12, 0);
      this.orbitYawTarget = 0.12;
      this.orbitPitchTarget = 0.06;
      this.orbitRadiusTarget = isNarrow ? 7.4 : 6.1;
    } else if (stageName === 'report') {
      this.scene.background = null;
      this.scene.fog = null;
      this.camLookTarget.set(0, 0, -0.5);
      this.orbitYawTarget = 0;
      this.orbitPitchTarget = 0.08;
      this.orbitRadiusTarget = 7.2;
    }
  }

  focusOverview() {
    this.camLookTarget.set(0, 1.0, 0.4);
    this.orbitYawTarget = 0;
    this.orbitPitchTarget = 0.56;
    this.orbitRadiusTarget = 10.2;
    this.cartTargetPos.set(-2.55, 0, 0.35);
  }

  focusAisle(aisleId) {
    const aisle = AISLES.find((a) => a.id === aisleId);
    if (!aisle) return;
    this.camLookTarget.set(aisle.posX + 0.8, 1.45, aisle.posZ - 0.1);
    this.orbitYawTarget = 0.12;
    this.orbitPitchTarget = 0.32;
    this.orbitRadiusTarget = 5.1;
    this.cartTargetPos.set(aisle.posX, 0, aisle.posZ + 1.25);
  }

  syncCartItems(cartMap) {
    while (this.cartItemsGroup.children.length > 0) {
      this.cartItemsGroup.remove(this.cartItemsGroup.children[0]);
    }
    let idx = 0;
    Object.entries(cartMap).forEach(([fid, qty]) => {
      const food = FOODS.find((f) => f.id === fid);
      if (!food) return;
      for (let q = 0; q < qty; q++) {
        if (idx >= 18) break;
        const m = buildFoodMesh3D(food, 0.72);
        const col = idx % 3;
        const row = Math.floor(idx / 3) % 2;
        const layer = Math.floor(idx / 6);
        m.position.set((col - 1) * 0.28, layer * 0.2, (row - 0.5) * 0.28);
        this.cartItemsGroup.add(m);
        idx++;
      }
    });
  }

  launchFoodToCart(food) {
    const aisle = AISLES.find((a) => a.id === food.aisle);
    const start = new THREE.Vector3(aisle ? aisle.posX : 0, 1.8, aisle ? aisle.posZ : -2);
    const end = this.cartGroup.position.clone().add(new THREE.Vector3(0, 0.9, 0));
    const mesh = buildFoodMesh3D(food, 1.0);
    mesh.position.copy(start);
    this.shopGroup.add(mesh);
    this.flyingItems.push({ mesh, start, end, t: 0 });
  }

  setDigestiveHighlight(colorHex, organIdx = -1) {
    this.activeNutrientColor = colorHex;
    this.activeOrganIndex = organIdx;
    this.digestiveAnatomy?.setHighlight(colorHex, organIdx);

    if (this.stage === 'digest') {
      const isNarrow = this.camera.aspect < 1.15;
      const gx = -1.55;
      const focusTable = {
        '-1': { x: isNarrow ? gx : -0.45, y: isNarrow ? 0.25 : 0.12, r: isNarrow ? 7.4 : 6.1 },
        0: { x: gx + (isNarrow ? 0 : 0.65), y: 1.75, r: 3.1 },
        1: { x: gx + (isNarrow ? 0 : 0.72), y: 1.0, r: 3.6 },
        2: { x: gx + (isNarrow ? 0.2 : 0.85), y: 0.14, r: 3.3 },
        3: { x: gx + (isNarrow ? -0.25 : 0.55), y: 0.18, r: 3.4 },
        4: { x: gx + (isNarrow ? 0.1 : 0.78), y: -0.15, r: 3.2 },
        5: { x: gx + (isNarrow ? 0 : 0.78), y: -0.65, r: 3.7 },
        6: { x: gx + (isNarrow ? 0 : 0.82), y: -0.70, r: 4.1 }
      };
      const f = focusTable[organIdx] || focusTable['-1'];
      this.camLookTarget.set(f.x, f.y, 0);
      this.orbitRadiusTarget = f.r;
    }
  }

  pickDigestiveOrgan(clientX, clientY) {
    if (this.stage !== 'digest' || !this.digestiveAnatomy) return null;
    const c = getCanvasNDC({ clientX, clientY }, this.canvas);
    const ndc = new THREE.Vector2(c.x, c.y);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.digestiveAnatomy.interactables, false);
    if (hits.length > 0) {
      return hits[0].object.userData?.organIdx ?? null;
    }
    return null;
  }

  setOrbitDrag(dx, dy) {
    // Full 360-degree horizontal rotation (unclamped azimuth!) + smooth elevation
    this.orbitYawTarget -= dx * 0.0075;
    this.orbitPitchTarget = THREE.MathUtils.clamp(this.orbitPitchTarget + dy * 0.0055, 0.06, 1.18);
  }

  setZoomDelta(deltaY) {
    this.orbitRadiusTarget = THREE.MathUtils.clamp(this.orbitRadiusTarget + deltaY * 0.005, 3.6, 14.5);
  }

  resetOrbitDrag() {
    // Kept for compatibility when switching stages
  }

  pickAisle(clientX, clientY) {
    if (this.stage !== 'shop') return null;
    const c = getCanvasNDC({ clientX, clientY }, this.canvas);
    const ndc = new THREE.Vector2(c.x, c.y);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.aisleHitMeshes, true);
    if (hits.length > 0) {
      return hits[0].object.userData?.aisleId || null;
    }
    return null;
  }

  getDigestCallouts() {
    if (this.stage !== 'digest' || !this.digestiveAnatomy) return [];
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return this.digestiveAnatomy.getProjectedCallouts(this.camera, w, h);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  update(dt, elapsed) {
    const smoothK = 1 - Math.exp(-6.0 * dt);

    // Smooth spherical 360-degree damped camera movement
    this.orbitYaw += (this.orbitYawTarget - this.orbitYaw) * smoothK;
    this.orbitPitch += (this.orbitPitchTarget - this.orbitPitch) * smoothK;
    this.orbitRadius += (this.orbitRadiusTarget - this.orbitRadius) * smoothK;
    this.camLookCurrent.lerp(this.camLookTarget, smoothK);

    const cosP = Math.cos(this.orbitPitch);
    let camX = this.camLookCurrent.x + this.orbitRadius * cosP * Math.sin(this.orbitYaw);
    let camY = this.camLookCurrent.y + this.orbitRadius * Math.sin(this.orbitPitch);
    let camZ = this.camLookCurrent.z + this.orbitRadius * cosP * Math.cos(this.orbitYaw);

    // Strict interior wall clamping so rotating 360° NEVER lets the camera pass behind any wall!
    if (this.stage === 'shop') {
      camX = THREE.MathUtils.clamp(camX, -13.6, 13.6);
      camZ = THREE.MathUtils.clamp(camZ, -9.2, 12.1);
      camY = THREE.MathUtils.clamp(camY, 1.0, 5.8);
    } else if (this.stage === 'meals') {
      camX = THREE.MathUtils.clamp(camX, -11.6, 11.6);
      camZ = THREE.MathUtils.clamp(camZ, -8.3, 9.3);
      camY = THREE.MathUtils.clamp(camY, 1.1, 5.8);
    } else {
      camY = Math.max(-1.8, camY);
    }

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.camLookCurrent);

    // Smooth rolling shopping cart movement + wheel spin
    if (this.shopGroup.visible) {
      const dist = this.cartGroup.position.distanceTo(this.cartTargetPos);
      if (dist > 0.01) {
        const prev = this.cartGroup.position.clone();
        this.cartGroup.position.lerp(this.cartTargetPos, smoothK);
        const moveVec = this.cartGroup.position.clone().sub(prev);
        if (moveVec.lengthSq() > 0.00001) {
          const targetYaw = Math.atan2(moveVec.x, moveVec.z);
          this.cartGroup.rotation.y += (targetYaw - this.cartGroup.rotation.y) * smoothK;
          const speedSpin = moveVec.length() * 6;
          this.cartWheels.forEach((w) => {
            w.rotation.z += speedSpin;
          });
        }
      }
    }

    // Parabolic flying food-to-cart drops
    for (let i = this.flyingItems.length - 1; i >= 0; i--) {
      const item = this.flyingItems[i];
      item.t += dt * 2.1;
      if (item.t >= 1) {
        this.shopGroup.remove(item.mesh);
        this.flyingItems.splice(i, 1);
      } else {
        const p = item.t;
        item.mesh.position.lerpVectors(item.start, item.end, p);
        item.mesh.position.y += Math.sin(p * Math.PI) * 1.65;
        item.mesh.rotation.y += dt * 7;
      }
    }

    // Smooth digestive orb flow & organ pulsing on bone-free 3D organs
    if (this.digestiveGroup.visible && this.digestiveAnatomy) {
      this.digestiveAnatomy.update(elapsed);
    }

    // Gentle floating celebratory bokeh in Stage 4 Report
    if (this.reportGroup.visible && this.reportBokeh) {
      this.reportBokeh.forEach((b) => {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * b.speed + b.phase) * 0.28;
        b.mesh.rotation.x += dt * 0.35;
        b.mesh.rotation.y += dt * 0.45;
      });
    }

    this.renderer.render(this.scene, this.camera);
  }
}
