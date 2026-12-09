import * as THREE from 'three';
import { createHDTexturePack } from './hdTextures.js';
import { createCanvasTex, createNightSky, mulberry32 } from './worldUtils.js';

export const CITY_BOUNDS = 108;

/**
 * Ground elevation at (x, z) for the City map.
 */
export function cityTerrainHeightAt() {
  return 0;
}

/**
 * Build the upgraded haunted night city map with realistic 2-floor Hospital,
 * enterable up-to-4-floor office towers, walkable stairs, realistic vehicles,
 * ambulance, traffic lights, and urban props.
 */
export function buildHauntedCity(scene) {
  const tex = createHDTexturePack();
  const colliders = [];
  const walkSurfaces = [];
  const stairs = [];
  const houseLanterns = [];
  const interiorLights = [];
  const housesMeta = [];
  const searchableHouses = [];
  const interiorSpots = [];
  const rand = mulberry32(20261209);

  function addBoxCollider(cx, cz, w, d, minY, maxY) {
    const box = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    };
    if (minY !== undefined && maxY !== undefined) {
      box.minY = minY;
      box.maxY = maxY;
    }
    colliders.push(box);
  }

  function localToWorld(bx, bz, rot, lx, lz) {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    return {
      x: bx + lx * cos + lz * sin,
      z: bz - lx * sin + lz * cos,
    };
  }

  function localRectToWorld(bx, bz, rot, lx1, lz1, lx2, lz2) {
    const p1 = localToWorld(bx, bz, rot, lx1, lz1);
    const p2 = localToWorld(bx, bz, rot, lx2, lz2);
    return {
      minX: Math.min(p1.x, p2.x),
      maxX: Math.max(p1.x, p2.x),
      minZ: Math.min(p1.z, p2.z),
      maxZ: Math.max(p1.z, p2.z),
    };
  }

  function addLocalCollider(bx, bz, rot, lx, lz, w, d, minY, maxY) {
    const wp = localToWorld(bx, bz, rot, lx, lz);
    const rot90 = Math.abs(Math.sin(rot)) > 0.7;
    addBoxCollider(wp.x, wp.z, rot90 ? d : w, rot90 ? w : d, minY, maxY);
  }

  scene.background = new THREE.Color(0x040712);
  scene.fog = new THREE.FogExp2(0x080d1b, 0.0145);

  const { skyGroup, skyUniforms } = createNightSky(scene, tex, rand, {
    topColor: 0x02040a,
    midColor: 0x0a1126,
    horizonColor: 0x1a223b,
  });

  const ambient = new THREE.AmbientLight(0x4b6294, 0.34);
  scene.add(ambient);

  const moonLight = new THREE.DirectionalLight(0x9fc2ff, 0.65);
  moonLight.position.set(-60, 95, -55);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.camera.near = 10;
  moonLight.shadow.camera.far = 230;
  moonLight.shadow.camera.left = -115;
  moonLight.shadow.camera.right = 115;
  moonLight.shadow.camera.top = 115;
  moonLight.shadow.camera.bottom = -115;
  scene.add(moonLight);

  // City Procedural Textures
  const asphaltTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#191d26';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 3500; i++) {
      const v = 20 + Math.floor(rand() * 22);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      ctx.fillRect(rand() * s, rand() * s, 2, 2);
    }
  }, 24, 24);

  const concreteTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#383e4a';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= s; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
  }, 24, 24);

  const facadeTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#1f2636';
    ctx.fillRect(0, 0, s, s);
    const cols = 4;
    const rows = 8;
    const cw = s / cols;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = rand() > 0.56;
        ctx.fillStyle = lit
          ? rand() > 0.4
            ? 'rgba(253, 224, 71, 0.65)'
            : 'rgba(125, 211, 252, 0.58)'
          : '#0f172a';
        ctx.fillRect(c * cw + 8, r * rh + 6, cw - 16, rh - 12);
      }
    }
  }, 2, 4);

  const cityTileTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#333b4a';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#19202c';
    ctx.lineWidth = 2;
    for (let i = 0; i <= s; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
  }, 4, 4);

  const hospTileTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    for (let i = 0; i <= s; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
  }, 4, 4);

  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88, metalness: 0.08 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86, metalness: 0.06 });
  const hospWallMat = new THREE.MeshStandardMaterial({ color: 0xdce4ed, roughness: 0.82, metalness: 0.05 });
  const hospFloorMat = new THREE.MeshStandardMaterial({ map: hospTileTex, roughness: 0.45, metalness: 0.08 });
  const officeWallMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: 0.82, metalness: 0.1, color: 0x64748b });
  const darkBrickMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: 0.88, metalness: 0.06, color: 0x3b4454 });
  const floorTileMat = new THREE.MeshStandardMaterial({ map: cityTileTex, roughness: 0.55, metalness: 0.14 });
  const towerMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.52,
    metalness: 0.35,
    emissive: new THREE.Color(0x1e293b),
    emissiveMap: facadeTex,
    emissiveIntensity: 0.5,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 });
  const snackPalette = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })
  );
  const drinkPalette = [0xdc2626, 0x0284c7, 0x16a34a, 0xf59e0b, 0xf8fafc, 0x06b6d4].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.2 })
  );
  const fridgeGlowMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, fog: false });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.8, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.34 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.88 });
  const redCrossMat = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false });
  const policeBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false });
  const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, fog: false });
  const grassMat = new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.92, metalness: 0.02 });
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.9, metalness: 0.02 });
  const foliageMat = new THREE.MeshStandardMaterial({ map: tex.foliage, roughness: 0.9, metalness: 0.02 });

  // Ground Base (Concrete City Sidewalks)
  const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(CITY_BOUNDS * 2 + 40, CITY_BOUNDS * 2 + 40), sidewalkMat);
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // Roads Definition
  const roads = [
    { x: 0, z: 0, w: 14, d: 214, axis: 'z' },
    { x: -50, z: 0, w: 11, d: 214, axis: 'z' },
    { x: 50, z: 0, w: 11, d: 214, axis: 'z' },
    { x: 0, z: 18, w: 214, d: 14, axis: 'x' },
    { x: 0, z: -36, w: 214, d: 14, axis: 'x' },
    { x: 0, z: 72, w: 214, d: 11, axis: 'x' },
    { x: 0, z: -78, w: 214, d: 11, axis: 'x' },
  ];

  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  for (const r of roads) {
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), asphaltMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(r.x, 0.02, r.z);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    const count = 22;
    for (let i = -count; i <= count; i++) {
      if (i % 2 !== 0) continue;
      const offset = i * 4.5;
      if (r.axis === 'z') {
        if (Math.abs(offset - 18) < 8 || Math.abs(offset + 36) < 8 || Math.abs(offset - 72) < 7 || Math.abs(offset + 78) < 7) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.4), yellowLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(r.x, 0.03, offset);
        scene.add(dash);
      } else {
        if (Math.abs(offset) < 8 || Math.abs(offset + 50) < 7 || Math.abs(offset - 50) < 7) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.28), yellowLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(offset, 0.03, r.z);
        scene.add(dash);
      }
    }
  }

  // Zebra Crossings & Traffic Lights at main intersections
  const trafficRedMats = [];
  const trafficGreenMats = [];
  for (const ix of [-50, 0, 50]) {
    for (const iz of [-36, 18]) {
      for (let s = -4; s <= 4; s += 1.6) {
        const zBar = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.8), stripeMat);
        zBar.rotation.x = -Math.PI / 2;
        zBar.position.set(ix + s, 0.035, iz + 8.5);
        const zBarN = zBar.clone();
        zBarN.position.z = iz - 8.5;
        scene.add(zBar, zBarN);
      }
      // Corner Traffic Light Pole
      const tx = ix + 8.2;
      const tz = iz + 8.2;
      const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 8), metalMat);
      tPole.position.set(tx, 2.3, tz);
      const tArm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), metalMat);
      tArm.position.set(tx - 1.1, 4.5, tz);
      const tBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.35), metalMat);
      tBox.position.set(tx - 2.1, 4.15, tz);
      const rLens = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false });
      const gLens = new THREE.MeshBasicMaterial({ color: 0x14532d, fog: false });
      const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), rLens);
      rBulb.position.set(tx - 2.1, 4.42, tz + 0.18);
      const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), gLens);
      gBulb.position.set(tx - 2.1, 3.88, tz + 0.18);
      scene.add(tPole, tArm, tBox, rBulb, gBulb);
      addBoxCollider(tx, tz, 0.55, 0.55);
      trafficRedMats.push(rLens);
      trafficGreenMats.push(gLens);
    }
  }

  // Central City Park (SE-Inner Block: x=10..42, z=28..64)
  {
    const parkGrass = new THREE.Mesh(new THREE.BoxGeometry(30, 0.14, 32), grassMat);
    parkGrass.position.set(26, 0.07, 46);
    parkGrass.receiveShadow = true;
    scene.add(parkGrass);

    const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.7, 16), hospWallMat);
    fountainBase.position.set(26, 0.45, 46);
    const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 2.6, 12), hospWallMat);
    fountainPillar.position.set(26, 1.7, 46);
    scene.add(fountainBase, fountainPillar);
    addBoxCollider(26, 46, 6.6, 6.6);

    for (const [bx, bz] of [[20, 46], [32, 46], [26, 38], [26, 54]]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.7), woodMat);
      bench.position.set(bx, 0.25, bz);
      scene.add(bench);
      addBoxCollider(bx, bz, 2.3, 0.8);
    }

    for (const [tx, tz] of [[15, 34], [37, 34], [15, 58], [37, 58]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.4, 8), barkMat);
      trunk.position.set(tx, 1.8, tz);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), foliageMat);
      crown.position.set(tx, 4.1, tz);
      scene.add(trunk, crown);
      addBoxCollider(tx, tz, 1.2, 1.2);
    }
  }

  // Streetlights (Safe Relight Points along sidewalk corners, clear of building entrances!)
  const streetLightSpots = [
    { id: 'sl_center_nw', name: 'Lampu Bundaran Barat', x: -8.5, z: 10.5 },
    { id: 'sl_center_ne', name: 'Lampu Bundaran Timur', x: 8.5, z: 10.5 },
    { id: 'sl_hosp', name: 'Lampu Depan RS Kota', x: -36.5, z: -2.0 },
    { id: 'sl_police', name: 'Lampu Kantor Polisi', x: 35.5, z: -2.0 },
    { id: 'sl_mini', name: 'Lampu Minimarket 24H', x: -32.5, z: 27.0 },
    { id: 'sl_park', name: 'Lampu Taman Kota', x: 16, z: 46 },
    { id: 'sl_station', name: 'Lampu Stasiun Metro', x: -35.5, z: -46.5 },
    { id: 'sl_office', name: 'Lampu Menara Perkantoran', x: 36.5, z: -46.5 },
    { id: 'sl_west_n', name: 'Lampu Jalan Barat Utara', x: -57, z: -27.5 },
    { id: 'sl_west_s', name: 'Lampu Jalan Barat Selatan', x: -57, z: 33.5 },
    { id: 'sl_east_n', name: 'Lampu Jalan Timur Utara', x: 57, z: -21.5 },
    { id: 'sl_east_s', name: 'Lampu Jalan Timur Selatan', x: 57, z: 33.5 },
    { id: 'sl_south', name: 'Lampu Distrik Selatan', x: -8.5, z: 80.0 },
    { id: 'sl_north', name: 'Lampu Distrik Utara', x: 8.5, z: -85.0 },
  ];

  for (const sl of streetLightSpots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.2, 8), metalMat);
    pole.position.set(sl.x, 2.6, sl.z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.14), metalMat);
    arm.position.set(sl.x + (sl.x < 0 ? 0.6 : -0.6), 5.1, sl.z);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffcc66, fog: false });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.34), coreMat);
    bulb.position.set(sl.x + (sl.x < 0 ? 1.1 : -1.1), 4.98, sl.z);
    const sLight = new THREE.PointLight(0xffb85c, 7.5, 22, 1.25);
    sLight.position.set(sl.x + (sl.x < 0 ? 1.1 : -1.1), 4.6, sl.z);
    scene.add(pole, arm, bulb, sLight);
    addBoxCollider(sl.x, sl.z, 0.6, 0.6);

    houseLanterns.push({
      id: sl.id,
      name: sl.name,
      x: sl.x,
      z: sl.z,
      light: sLight,
      coreMat,
      baseIntensity: 7.5,
      lit: true,
      cooldown: 0,
    });
  }

  // ============================================================================
  // REALISTIC INTERIOR FURNITURE HELPERS FOR MULTI-FLOOR CITY BUILDINGS
  // ============================================================================
  function addOfficeDeskSet(parent, lx, lz, yBase, bx, bz, rot, minY, maxY, hasPc = true) {
    // Desk Top, Modesty Panel & 4 Legs
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.8), woodMat);
    top.position.set(lx, yBase + 0.75, lz);
    const mod = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 0.04), metalMat);
    mod.position.set(lx, yBase + 0.56, lz - 0.34);
    parent.add(top, mod);
    for (const dx of [-0.66, 0.66]) {
      for (const dz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), metalMat);
        leg.position.set(lx + dx, yBase + 0.37, lz + dz);
        parent.add(leg);
      }
    }
    // Realistic Office Chair (base, stem, seat, backrest)
    const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 8), metalMat);
    cBase.position.set(lx, yBase + 0.03, lz + 0.68);
    const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 6), chromeMat);
    cStem.position.set(lx, yBase + 0.24, lz + 0.68);
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.46), metalMat);
    cSeat.position.set(lx, yBase + 0.46, lz + 0.68);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.07), metalMat);
    cBack.position.set(lx, yBase + 0.72, lz + 0.9);
    parent.add(cBase, cStem, cSeat, cBack);
    if (hasPc) {
      // Monitor Stand + Frame + Screen + Keyboard + Mouse + PC Tower
      const mStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.14), metalMat);
      mStand.position.set(lx - 0.08, yBase + 0.79, lz - 0.18);
      const mNeck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.04), metalMat);
      mNeck.position.set(lx - 0.08, yBase + 0.88, lz - 0.2);
      const mFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.04), metalMat);
      mFrame.position.set(lx - 0.08, yBase + 1.04, lz - 0.19);
      const mon = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), screenMat);
      mon.position.set(lx - 0.08, yBase + 1.04, lz - 0.165);
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.14), metalMat);
      kb.position.set(lx - 0.08, yBase + 0.79, lz + 0.08);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.09), metalMat);
      mouse.position.set(lx + 0.2, yBase + 0.79, lz + 0.08);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.38), metalMat);
      tower.position.set(lx + 0.48, yBase + 0.98, lz - 0.1);
      const pLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), greenLedMat);
      pLed.position.set(lx + 0.48, yBase + 1.06, lz + 0.095);
      parent.add(mStand, mNeck, mFrame, mon, kb, mouse, tower, pLed);
    }
    addLocalCollider(bx, bz, rot, lx, lz + 0.2, 1.5, 1.35, minY, maxY);
  }

  function addDrinkFridgeLocal(parent, lx, lz, yBase, rotLocalY, bx, bz, rot, minY, maxY) {
    const fg = new THREE.Group();
    fg.position.set(lx, yBase, lz);
    fg.rotation.y = rotLocalY;
    const fw = 2.5;
    const fh = 2.25;
    const fd = 0.68;
    const back = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.06), fridgeGlowMat);
    back.position.set(0, fh / 2, -fd / 2 + 0.04);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.14, fd), metalMat);
    frameTop.position.set(0, fh - 0.07, 0);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.18, fd), metalMat);
    frameBot.position.set(0, 0.09, 0);
    fg.add(back, frameTop, frameBot);
    for (const sx of [-fw / 2 + 0.05, fw / 2 - 0.05]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, fh, fd), metalMat);
      side.position.set(sx, fh / 2, 0);
      fg.add(side);
    }
    // 2 Glass Doors & Center Mullion
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, fh - 0.2, 0.06), chromeMat);
    mullion.position.set(0, fh / 2, fd / 2 - 0.03);
    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.2, fh - 0.32, 0.03), glassMat);
    glassFront.position.set(0, fh / 2, fd / 2 - 0.02);
    fg.add(mullion, glassFront);
    for (const hx of [-0.14, 0.14]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.45, 0.06), chromeMat);
      handle.position.set(hx, 1.15, fd / 2 + 0.02);
      fg.add(handle);
    }
    // Shelves packed with colorful cold drink bottles & cans
    for (const sy of [0.35, 0.78, 1.22, 1.66]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.2, 0.04, fd - 0.12), chromeMat);
      shelf.position.set(0, sy, 0);
      fg.add(shelf);
      for (let mx = -1.02; mx <= 1.02; mx += 0.22) {
        if (Math.abs(mx) < 0.08) continue;
        const dMat = drinkPalette[Math.floor(rand() * drinkPalette.length)];
        const isCan = rand() > 0.55;
        const drink = isCan
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), dMat)
          : new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.24, 8), dMat);
        drink.position.set(mx, sy + (isCan ? 0.1 : 0.14), 0.04);
        fg.add(drink);
      }
    }
    parent.add(fg);
    const r90 = Math.abs(Math.sin(rotLocalY)) > 0.7;
    addLocalCollider(bx, bz, rot, lx, lz, r90 ? fd + 0.1 : fw + 0.1, r90 ? fw + 0.1 : fd + 0.1, minY, maxY);
  }

  function addSnackRackLocal(parent, lx, lz, yBase, rotLocalY, length, doubleSided, bx, bz, rot, minY, maxY) {
    const rg = new THREE.Group();
    rg.position.set(lx, yBase, lz);
    rg.rotation.y = rotLocalY;
    const rh = 1.75;
    const rd = doubleSided ? 0.85 : 0.48;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(length, rh, 0.06), hospWallMat);
    spine.position.set(0, rh / 2, doubleSided ? 0 : -rd / 2 + 0.03);
    const base = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, rd), metalMat);
    base.position.set(0, 0.07, 0);
    rg.add(spine, base);
    for (const sy of [0.32, 0.72, 1.12, 1.52]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(length - 0.06, 0.04, rd), hospWallMat);
      plank.position.set(0, sy, 0);
      rg.add(plank);
      const zRows = doubleSided ? [-0.22, 0.22] : [0.05];
      for (const zr of zRows) {
        for (let sx = -length / 2 + 0.25; sx <= length / 2 - 0.25; sx += 0.28) {
          const sMat = snackPalette[Math.floor(rand() * snackPalette.length)];
          const isBox = rand() > 0.45;
          const item = isBox
            ? new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.14), sMat)
            : new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 8), sMat);
          item.position.set(sx, sy + 0.13, zr);
          rg.add(item);
        }
      }
    }
    parent.add(rg);
    const r90 = Math.abs(Math.sin(rotLocalY)) > 0.7;
    addLocalCollider(bx, bz, rot, lx, lz, r90 ? rd + 0.1 : length + 0.1, r90 ? length + 0.1 : rd + 0.1, minY, maxY);
  }

  function addHospitalBedLocal(parent, lx, lz, yBase, bx, bz, rot, minY, maxY) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 2.2), chromeMat);
    frame.position.set(lx, yBase + 0.42, lz);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.7, 0.08), chromeMat);
    head.position.set(lx, yBase + 0.7, lz - 1.06);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 2.04), mattressMat);
    mattress.position.set(lx, yBase + 0.56, lz);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.4), hospWallMat);
    pillow.position.set(lx, yBase + 0.71, lz - 0.74);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.12), blanketMat);
    blanket.position.set(lx, yBase + 0.66, lz + 0.42);
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), chromeMat);
    ivPole.position.set(lx - 0.78, yBase + 0.95, lz - 0.75);
    const ivBag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.07), glassMat);
    ivBag.position.set(lx - 0.7, yBase + 1.72, lz - 0.75);
    parent.add(frame, head, mattress, pillow, blanket, ivPole, ivBag);
    addLocalCollider(bx, bz, rot, lx, lz, 1.45, 2.3, minY, maxY);
  }

  function addMedicineCabinetLocal(parent, lx, lz, yBase, rotLocalY, bx, bz, rot, minY, maxY) {
    const cg = new THREE.Group();
    cg.position.set(lx, yBase, lz);
    cg.rotation.y = rotLocalY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 0.52), hospWallMat);
    body.position.y = 1.05;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.92, 0.04), glassMat);
    door.position.set(0, 1.05, 0.27);
    const cH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.04), redCrossMat);
    cH.position.set(0, 2.25, 0);
    const cV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.04), redCrossMat);
    cV.position.set(0, 2.25, 0);
    cg.add(body, door, cH, cV);
    parent.add(cg);
    const r90 = Math.abs(Math.sin(rotLocalY)) > 0.7;
    addLocalCollider(bx, bz, rot, lx, lz, r90 ? 0.6 : 2.1, r90 ? 2.1 : 0.6, minY, maxY);
  }

  function addServerRackLocal(parent, lx, lz, yBase, bx, bz, rot, minY, maxY) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.9), metalMat);
    rack.position.set(lx, yBase + 1.125, lz);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.03), greenLedMat);
    led.position.set(lx + 0.25, yBase + 1.15, lz + 0.46);
    parent.add(rack, led);
    addLocalCollider(bx, bz, rot, lx, lz, 1.05, 1.0, minY, maxY);
  }

  // ============================================================================
  // MULTI-FLOOR ENTERABLE CITY BUILDINGS (1 TO 4 WALKABLE FLOORS WITH STAIRS!)
  // ============================================================================
  function addMultiFloorBuilding({
    id,
    name,
    x,
    z,
    rot,
    w,
    d,
    floors = 1,
    towerFloors = 0,
    style = 'shop',
    neonColor = 0x38bdf8,
  }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;

    const FL_H = 3.6;
    const BASE_Y = 0.24;
    const wallT = 0.34;
    const doorW = 3.4;
    const doorH = 2.85;
    const isHosp = style === 'hospital';
    const isOffice = style === 'office' || style === 'server';
    const wallMat = isHosp ? hospWallMat : isOffice ? officeWallMat : darkBrickMat;
    const fMat = isHosp ? hospFloorMat : floorTileMat;

    // Stairwell geometry on West/Left interior edge if floors > 1
    const hasStairs = floors > 1;
    const laneA_minX = -w / 2 + 0.55;
    const laneA_maxX = -w / 2 + 2.75;
    const laneB_minX = -w / 2 + 2.85;
    const laneB_maxX = -w / 2 + 5.05;
    const stairZ1 = -Math.min(3.4, d / 2 - 2.6);
    const stairZ2 = Math.min(3.4, d / 2 - 2.6);

    function addFloorSlabRect(lx1, lz1, lx2, lz2, yLevel) {
      const rw = lx2 - lx1;
      const rd = lz2 - lz1;
      if (rw < 0.05 || rd < 0.05) return;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.22, rd), fMat);
      slab.position.set((lx1 + lx2) / 2, yLevel - 0.11, (lz1 + lz2) / 2);
      slab.receiveShadow = true;
      g.add(slab);
      const rect = localRectToWorld(x, z, rot, lx1, lz1, lx2, lz2);
      walkSurfaces.push({ ...rect, y: yLevel });
    }

    for (let f = 0; f < floors; f++) {
      const yFloor = BASE_Y + f * FL_H;
      const minY = yFloor;
      const maxY = yFloor + FL_H;

      // 1. Floor Slab (with stairwell cutout on upper floors)
      if (f === 0 || !hasStairs) {
        addFloorSlabRect(-w / 2, -d / 2, w / 2, d / 2, yFloor);
      } else {
        // Right main floor area
        addFloorSlabRect(laneB_maxX, -d / 2, w / 2, d / 2, yFloor);
        // Back & Front landings
        addFloorSlabRect(-w / 2, -d / 2, laneB_maxX, stairZ1, yFloor);
        addFloorSlabRect(-w / 2, stairZ2, laneB_maxX, d / 2, yFloor);
        // Cover whichever stair lane is NOT coming up from floor f-1
        const openLaneA = f % 2 === 1;
        if (openLaneA) {
          addFloorSlabRect(laneB_minX, stairZ1, laneB_maxX, stairZ2, yFloor);
        } else {
          addFloorSlabRect(laneA_minX, stairZ1, laneA_maxX, stairZ2, yFloor);
        }
        // Divider rail between stairwell and main floor
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, stairZ2 - stairZ1), chromeMat);
        rail.position.set(laneB_maxX + 0.05, yFloor + 0.5, 0);
        g.add(rail);
        addLocalCollider(x, z, rot, laneB_maxX + 0.05, 0, 0.2, stairZ2 - stairZ1, minY, maxY);
      }

      // 2. Exterior Perimeter Walls for this Floor
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, FL_H, wallT), wallMat);
      backWall.position.set(0, yFloor + FL_H / 2, -d / 2 + wallT / 2);
      backWall.castShadow = true;
      g.add(backWall);
      addLocalCollider(x, z, rot, 0, -d / 2 + wallT / 2, w, wallT, minY, maxY);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, FL_H, d), wallMat);
      leftWall.position.set(-w / 2 + wallT / 2, yFloor + FL_H / 2, 0);
      leftWall.castShadow = true;
      g.add(leftWall);
      addLocalCollider(x, z, rot, -w / 2 + wallT / 2, 0, wallT, d, minY, maxY);

      const rightWall = leftWall.clone();
      rightWall.position.x = w / 2 - wallT / 2;
      g.add(rightWall);
      addLocalCollider(x, z, rot, w / 2 - wallT / 2, 0, wallT, d, minY, maxY);

      if (f === 0) {
        // Ground Floor Front Entrance (split around wide doorway)
        const segW = (w - doorW) / 2;
        const frontL = new THREE.Mesh(new THREE.BoxGeometry(segW, FL_H, wallT), wallMat);
        frontL.position.set(-doorW / 2 - segW / 2, yFloor + FL_H / 2, d / 2 - wallT / 2);
        frontL.castShadow = true;
        g.add(frontL);
        addLocalCollider(x, z, rot, -doorW / 2 - segW / 2, d / 2 - wallT / 2, segW, wallT, minY, maxY);

        const frontR = frontL.clone();
        frontR.position.x = doorW / 2 + segW / 2;
        g.add(frontR);
        addLocalCollider(x, z, rot, doorW / 2 + segW / 2, d / 2 - wallT / 2, segW, wallT, minY, maxY);

        const lintelH = FL_H - doorH;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, lintelH, wallT), wallMat);
        lintel.position.set(0, yFloor + doorH + lintelH / 2, d / 2 - wallT / 2);
        g.add(lintel);

        // Neon Canopy Sign & Entrance Glass Windows
        const neonBar = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(w - 1.5, 6.8), 0.34, 0.26),
          new THREE.MeshBasicMaterial({ color: neonColor, fog: false })
        );
        neonBar.position.set(0, yFloor + doorH + 0.45, d / 2 + 0.16);
        g.add(neonBar);
      } else {
        // Upper Floor Front Wall with Panoramic Glass Windows
        const frontSolid = new THREE.Mesh(new THREE.BoxGeometry(w, FL_H, wallT), wallMat);
        frontSolid.position.set(0, yFloor + FL_H / 2, d / 2 - wallT / 2);
        frontSolid.castShadow = true;
        g.add(frontSolid);
        addLocalCollider(x, z, rot, 0, d / 2 - wallT / 2, w, wallT, minY, maxY);

        for (const wx of [-w * 0.28, 0, w * 0.28]) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8), glassMat);
          win.position.set(wx, yFloor + 1.9, d / 2 + 0.04);
          g.add(win);
        }
      }

      // 3. Staircase up to Floor f + 1
      if (hasStairs && f < floors - 1) {
        const useLaneA = f % 2 === 0;
        const lxMin = useLaneA ? laneA_minX : laneB_minX;
        const lxMax = useLaneA ? laneA_maxX : laneB_maxX;
        const stairW = lxMax - lxMin;
        const stairCenterX = (lxMin + lxMax) / 2;
        const stepsCount = 12;
        const spanZ = stairZ2 - stairZ1;
        const stepDepth = spanZ / stepsCount;
        const stepRise = FL_H / stepsCount;

        for (let s = 0; s < stepsCount; s++) {
          // Lane A climbs from +stairZ2 -> -stairZ1; Lane B climbs from -stairZ1 -> +stairZ2
          const t = (s + 0.5) / stepsCount;
          const sz = useLaneA ? stairZ2 - t * spanZ : stairZ1 + t * spanZ;
          const sy = yFloor + (s + 0.5) * stepRise;
          const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.1, stepRise, stepDepth + 0.06), chromeMat);
          stepMesh.position.set(stairCenterX, sy, sz);
          g.add(stepMesh);
        }

        const pStart = localToWorld(x, z, rot, stairCenterX, useLaneA ? stairZ2 : stairZ1);
        const pEnd = localToWorld(x, z, rot, stairCenterX, useLaneA ? stairZ1 : stairZ2);
        const sRect = localRectToWorld(x, z, rot, lxMin, stairZ1, lxMax, stairZ2);
        const alongX = Math.abs(pEnd.x - pStart.x) > Math.abs(pEnd.z - pStart.z);
        stairs.push({
          ...sRect,
          axis: alongX ? 'x' : 'z',
          dir: alongX ? (pEnd.x > pStart.x ? 1 : -1) : pEnd.z > pStart.z ? 1 : -1,
          yLow: yFloor,
          yHigh: yFloor + FL_H,
        });
      }

      // 4. Floor Interior Props (Room-appropriate & clear of stairwell!)
      const contentMinX = hasStairs ? laneB_maxX + 1.2 : -w / 2 + 1.5;
      const contentCenterX = (contentMinX + (w / 2 - 1.2)) / 2;
      let lootLocalX = contentCenterX;
      let lootLocalZ = -d * 0.18;

      if (style === 'hospital') {
        if (f === 0) {
          // Lantai 1: UGD Reception, Waiting Chairs, 3 Emergency Beds & Medicine Cabinet
          addOfficeDeskSet(g, contentMinX + 1.8, d * 0.15, yFloor, x, z, rot, minY, maxY, true);
          addHospitalBedLocal(g, w / 2 - 2.0, -d * 0.25, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 5.2, -d * 0.25, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 2.0, d * 0.2, yFloor, x, z, rot, minY, maxY);
          addMedicineCabinetLocal(g, contentCenterX, -d / 2 + 0.6, yFloor, 0, x, z, rot, minY, maxY);
          lootLocalX = contentMinX + 1.8;
          lootLocalZ = d * 0.15;
        } else {
          // Lantai 2: Ruang Rawat Inap (5 beds, Nurse Desk, 2 Medicine Cabinets)
          addHospitalBedLocal(g, w / 2 - 2.0, -d * 0.26, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 5.2, -d * 0.26, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 8.4, -d * 0.26, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 2.0, d * 0.24, yFloor, x, z, rot, minY, maxY);
          addHospitalBedLocal(g, w / 2 - 5.2, d * 0.24, yFloor, x, z, rot, minY, maxY);
          addOfficeDeskSet(g, contentMinX + 1.6, d * 0.24, yFloor, x, z, rot, minY, maxY, true);
          addMedicineCabinetLocal(g, w / 2 - 0.6, 0, yFloor, -Math.PI / 2, x, z, rot, minY, maxY);
          lootLocalX = contentMinX + 1.6;
          lootLocalZ = d * 0.24;
        }
      } else if (style === 'office') {
        const usableW = (w / 2 - 1.2) - contentMinX;
        const xCols = usableW >= 9.0
          ? [contentMinX + 1.4, contentCenterX, w / 2 - 1.8]
          : [contentMinX + 1.5, w / 2 - 1.9];
        const zRows = d >= 13.5 ? [-3.6, -0.3, 3.0] : [-2.8, 1.8];
        if (f === 0) {
          // Lantai 1: Lobi Resepsionis + Meja Kerja Staf Komputer
          const recCounter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.9), woodMat);
          recCounter.position.set(contentCenterX, yFloor + 0.5, d * 0.18);
          g.add(recCounter);
          addLocalCollider(x, z, rot, contentCenterX, d * 0.18, 4.3, 1.0, minY, maxY);
          for (const ox of xCols.slice(0, 2)) {
            addOfficeDeskSet(g, ox, -d * 0.24, yFloor, x, z, rot, minY, maxY, true);
          }
          lootLocalZ = -0.4;
        } else if (f === 1) {
          // Lantai 2: Ruang Kubikel Penuh Meja, Kursi & Komputer
          for (const ox of xCols) {
            for (const oz of zRows) {
              addOfficeDeskSet(g, ox, oz, yFloor, x, z, rot, minY, maxY, true);
            }
          }
          lootLocalX = contentCenterX;
          lootLocalZ = zRows[0] + 0.5;
        } else if (f === 2) {
          // Lantai 3: Ruang Rapat + Barisan Meja Komputer
          const mTable = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.82, 1.6), woodMat);
          mTable.position.set(contentCenterX + 1.2, yFloor + 0.41, 1.4);
          g.add(mTable);
          addLocalCollider(x, z, rot, contentCenterX + 1.2, 1.4, 4.8, 1.8, minY, maxY);
          for (const ox of xCols) {
            addOfficeDeskSet(g, ox, -d * 0.26, yFloor, x, z, rot, minY, maxY, true);
          }
          lootLocalZ = 0.0;
        } else {
          // Lantai 4: Ruang Direksi, Komputer Analis & Rak Server
          for (const ox of xCols) {
            addOfficeDeskSet(g, ox, -d * 0.25, yFloor, x, z, rot, minY, maxY, true);
          }
          addOfficeDeskSet(g, contentCenterX - 1.2, d * 0.2, yFloor, x, z, rot, minY, maxY, true);
          addServerRackLocal(g, w / 2 - 1.2, d * 0.15, yFloor, x, z, rot, minY, maxY);
          addServerRackLocal(g, w / 2 - 1.2, d * 0.32, yFloor, x, z, rot, minY, maxY);
          lootLocalX = contentCenterX - 1.2;
          lootLocalZ = d * 0.05;
        }
      } else if (style === 'minimarket') {
        // Back wall packed with Glowing Cold Drink Fridges (Lemari Es Minuman)
        for (const fx of [-5.2, -2.6, 0.0, 2.6, 5.2]) {
          addDrinkFridgeLocal(g, fx, -d / 2 + 0.68, yFloor, 0, x, z, rot, minY, maxY);
        }
        // Left & Right Wall Snack Racks
        addSnackRackLocal(g, -w / 2 + 0.58, -0.6, yFloor, Math.PI / 2, 5.2, false, x, z, rot, minY, maxY);
        addSnackRackLocal(g, w / 2 - 0.58, -1.0, yFloor, -Math.PI / 2, 4.6, false, x, z, rot, minY, maxY);
        // 3 Center Double-Sided Gondola Food/Snack Aisles (walkable aisles!)
        for (const rx of [-4.2, -0.4, 3.4]) {
          addSnackRackLocal(g, rx, -0.6, yFloor, Math.PI / 2, 4.0, true, x, z, rot, minY, maxY);
        }
        // Checkout Cashier Counter & POS Monitor near front-right
        const kasir = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 0.9), woodMat);
        kasir.position.set(w / 2 - 2.6, yFloor + 0.48, d / 2 - 2.2);
        const posMon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.06), screenMat);
        posMon.position.set(w / 2 - 2.2, yFloor + 1.15, d / 2 - 2.2);
        g.add(kasir, posMon);
        addLocalCollider(x, z, rot, w / 2 - 2.6, d / 2 - 2.2, 2.9, 1.0, minY, maxY);
        lootLocalX = w / 2 - 2.6;
        lootLocalZ = d / 2 - 3.6;
      } else if (style === 'server') {
        addServerRackLocal(g, w / 2 - 1.4, -d * 0.25, yFloor, x, z, rot, minY, maxY);
        addServerRackLocal(g, w / 2 - 1.4, d * 0.25, yFloor, x, z, rot, minY, maxY);
        addOfficeDeskSet(g, contentCenterX - 1.5, 0, yFloor, x, z, rot, minY, maxY, true);
        lootLocalX = contentCenterX - 1.5;
        lootLocalZ = 1.2;
      } else if (style === 'hotel') {
        if (f === 0) {
          addOfficeDeskSet(g, contentCenterX, -d * 0.2, yFloor, x, z, rot, minY, maxY, true);
        } else {
          addHospitalBedLocal(g, w / 2 - 2.4, -d * 0.15, yFloor, x, z, rot, minY, maxY);
          addOfficeDeskSet(g, contentMinX + 2.0, d * 0.2, yFloor, x, z, rot, minY, maxY, false);
        }
      } else if (style === 'police') {
        addOfficeDeskSet(g, contentCenterX, -d * 0.15, yFloor, x, z, rot, minY, maxY, true);
        if (f === 0) {
          const badge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 0.2), policeBlueMat);
          badge.position.set(0, yFloor + FL_H + 1.0, d / 2 - 0.05);
          g.add(badge);
        }
      } else {
        addOfficeDeskSet(g, contentCenterX, -d * 0.18, yFloor, x, z, rot, minY, maxY, true);
      }

      // Interior Floor Light (distance-culled)
      const intLight = new THREE.PointLight(neonColor, 0, Math.max(w, d) * 1.1, 1.3);
      intLight.position.set(contentCenterX, yFloor + FL_H - 0.45, 0);
      g.add(intLight);
      const lWorld = localToWorld(x, z, rot, contentCenterX, 0);
      interiorLights.push({ light: intLight, x: lWorld.x, z: lWorld.z, baseIntensity: 3.4 });

      // Searchable / Quiz Spot for THIS floor!
      const spotLocalZ = style === 'minimarket' ? lootLocalZ : style === 'hospital' && f === 0 ? 0.5 : lootLocalZ + 1.2;
      const spotWorld = localToWorld(x, z, rot, lootLocalX, Math.min(d / 2 - 1.5, spotLocalZ));
      const floorSuffix = floors > 1 ? ` Lt. ${f + 1}` : '';
      searchableHouses.push({
        id: `${id}_f${f + 1}`,
        name: `${name}${floorSuffix}`,
        x: spotWorld.x,
        y: yFloor,
        z: spotWorld.z,
        searched: false,
        loot: null,
      });

      const ghostSpotWorld = localToWorld(x, z, rot, contentCenterX, d * 0.18);
      interiorSpots.push({
        x: ghostSpotWorld.x,
        y: yFloor,
        z: ghostSpotWorld.z,
        buildingName: `${name}${floorSuffix}`,
      });
    }

    // Roof Slab + Decorative Skyscraper Upper Crown
    const roofY = BASE_Y + floors * FL_H;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), metalMat);
    roof.position.y = roofY + 0.15;
    g.add(roof);

    if (isHosp) {
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.2), redCrossMat);
      crossH.position.set(0, roofY - 1.2, d / 2 + 0.12);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.2), redCrossMat);
      crossV.position.set(0, roofY - 1.2, d / 2 + 0.12);
      g.add(crossH, crossV);
    }

    if (towerFloors > 0) {
      const towerH = towerFloors * 3.6;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, towerH, d - 0.6), towerMat);
      tower.position.y = roofY + 0.3 + towerH / 2;
      tower.castShadow = true;
      g.add(tower);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false })
      );
      beacon.position.set(0, roofY + towerH + 0.8, 0);
      g.add(beacon);
    }

    scene.add(g);
    const rot90 = Math.abs(Math.sin(rot)) > 0.7;
    housesMeta.push({ x, z, w: rot90 ? d : w, d: rot90 ? w : d, name, style, floorY: BASE_Y });
  }

  // Place City Buildings (2-floor Hospital, 4-floor Office Towers, 3-floor Hotel/DataCenter, 2-floor Mall/Police, plus shops!)
  const cityBuildings = [
    { id: 'c_hosp', name: 'Rumah Sakit Kota', x: -26, z: -13, rot: 0, w: 20, d: 15, floors: 2, towerFloors: 0, style: 'hospital', neonColor: 0x2dd4bf },
    { id: 'c_police', name: 'Kantor Polisi Pusat', x: 26, z: -13, rot: 0, w: 18, d: 13, floors: 2, towerFloors: 1, style: 'police', neonColor: 0x38bdf8 },
    { id: 'c_mini', name: 'Minimarket 24 Jam', x: -24, z: 38, rot: Math.PI, w: 16, d: 12, floors: 1, towerFloors: 1, style: 'minimarket', neonColor: 0xfbbf24 },
    { id: 'c_apt_s', name: 'Menara Bisnis Selatan', x: -26, z: 56, rot: 0, w: 18, d: 12, floors: 4, towerFloors: 2, style: 'office', neonColor: 0xf472b6 },
    { id: 'c_metro', name: 'Stasiun Metro Pusat', x: -26, z: -58, rot: 0, w: 18, d: 12, floors: 1, towerFloors: 1, style: 'station', neonColor: 0x60a5fa },
    { id: 'c_office_n', name: 'Gedung Perkantoran IoT', x: 26, z: -58, rot: 0, w: 20, d: 14, floors: 4, towerFloors: 3, style: 'office', neonColor: 0xa78bfa },
    { id: 'c_cafe_w', name: 'Warnet & Cyber Cafe', x: -74, z: -12, rot: Math.PI / 2, w: 14, d: 11, floors: 1, towerFloors: 1, style: 'shop', neonColor: 0x22d3ee },
    { id: 'c_warehouse', name: 'Gudang Logistik Kota', x: -76, z: 42, rot: Math.PI / 2, w: 16, d: 12, floors: 1, towerFloors: 0, style: 'shop', neonColor: 0xf97316 },
    { id: 'c_office_w', name: 'Menara Perkantoran Barat', x: -76, z: -58, rot: Math.PI / 2, w: 18, d: 14, floors: 4, towerFloors: 2, style: 'office', neonColor: 0xfb7185 },
    { id: 'c_mall', name: 'Mal & Bioskop Tua', x: 76, z: -12, rot: -Math.PI / 2, w: 18, d: 13, floors: 2, towerFloors: 2, style: 'mall', neonColor: 0xe879f9 },
    { id: 'c_workshop', name: 'Bengkel Otomasi', x: 76, z: 42, rot: -Math.PI / 2, w: 15, d: 11, floors: 1, towerFloors: 0, style: 'shop', neonColor: 0xfacc15 },
    { id: 'c_server', name: 'Gedung Data Center', x: 76, z: -58, rot: -Math.PI / 2, w: 17, d: 13, floors: 3, towerFloors: 3, style: 'server', neonColor: 0x34d399 },
    { id: 'c_south_cafe', name: 'Kafe Neon Selatan', x: -28, z: 89, rot: Math.PI, w: 14, d: 10, floors: 1, towerFloors: 1, style: 'shop', neonColor: 0xf43f5e },
    { id: 'c_iot_shop', name: 'Toko Elektronika IoT', x: 28, z: 89, rot: Math.PI, w: 14, d: 10, floors: 1, towerFloors: 2, style: 'shop', neonColor: 0x38bdf8 },
    { id: 'c_fire', name: 'Pos Pemadam Kota', x: -28, z: -94, rot: 0, w: 15, d: 10, floors: 1, towerFloors: 1, style: 'shop', neonColor: 0xef4444 },
    { id: 'c_hotel', name: 'Hotel Malam Utara', x: 28, z: -94, rot: 0, w: 18, d: 12, floors: 3, towerFloors: 3, style: 'hotel', neonColor: 0xfbbf24 },
  ];

  for (const b of cityBuildings) {
    addMultiFloorBuilding(b);
  }

  // Ambulance outside Hospital + Realistic Parked Cars
  const hazardLights = [];
  const sirenLights = [];

  function addVehicle({ x, z, rot, color, isAmbulance = false }) {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rot;
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: isAmbulance ? 0.25 : 0.55 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(isAmbulance ? 4.8 : 4.2, isAmbulance ? 1.35 : 0.85, 2.0), bodyMat);
    chassis.position.y = isAmbulance ? 0.92 : 0.65;
    cg.add(chassis);
    if (!isAmbulance) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 1.75), metalMat);
      cabin.position.set(-0.2, 1.35, 0);
      cg.add(cabin);
    } else {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.84, 0.2, 2.04), redCrossMat);
      stripe.position.y = 0.88;
      const sirenRed = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false });
      const sirenBlue = new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false });
      const sR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), sirenRed);
      sR.position.set(1.2, 1.68, -0.32);
      const sB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), sirenBlue);
      sB.position.set(1.2, 1.68, 0.32);
      cg.add(stripe, sR, sB);
      sirenLights.push({ r: sirenRed, b: sirenBlue });
    }
    // 4 Wheels
    for (const wx of [-1.35, 1.35]) {
      for (const wz of [-0.95, 0.95]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), metalMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.32, wz);
        cg.add(wheel);
      }
    }
    const hazMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, fog: false });
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.32), hazMat);
    hl1.position.set(isAmbulance ? 2.42 : 2.12, 0.65, -0.65);
    const hl2 = hl1.clone();
    hl2.position.z = 0.65;
    cg.add(hl1, hl2);
    scene.add(cg);
    hazardLights.push(hazMat);

    const rot90 = Math.abs(Math.sin(rot)) > 0.7;
    addBoxCollider(x, z, rot90 ? 2.1 : 4.6, rot90 ? 4.6 : 2.1);
  }

  addVehicle({ x: -16, z: 3, rot: 0, color: 0xf8fafc, isAmbulance: true });
  addVehicle({ x: -12, z: 22, rot: 0, color: 0x991b1b });
  addVehicle({ x: 14, z: 14, rot: Math.PI, color: 0x1e3a8a });
  addVehicle({ x: -46, z: -18, rot: Math.PI / 2, color: 0xca8a04 });
  addVehicle({ x: 46, z: 32, rot: -Math.PI / 2, color: 0x334155 });
  addVehicle({ x: 12, z: -40, rot: Math.PI, color: 0x0f766e });

  // City Perimeter Barriers
  const bN = new THREE.Mesh(new THREE.BoxGeometry(CITY_BOUNDS * 2, 3.0, 0.6), darkBrickMat);
  bN.position.set(0, 1.5, -CITY_BOUNDS);
  const bS = bN.clone();
  bS.position.z = CITY_BOUNDS;
  const bW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.0, CITY_BOUNDS * 2), darkBrickMat);
  bW.position.set(-CITY_BOUNDS, 1.5, 0);
  const bE = bW.clone();
  bE.position.x = CITY_BOUNDS;
  scene.add(bN, bS, bW, bE);

  // Urban Ground Mist
  const mistSprites = [];
  for (let i = 0; i < 14; i++) {
    const mMat = new THREE.SpriteMaterial({
      map: tex.mistSprite,
      color: 0x64748b,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mMat);
    const mx = (rand() - 0.5) * 180;
    const mz = (rand() - 0.5) * 180;
    sp.position.set(mx, 0.6, mz);
    const sz = 12 + rand() * 8;
    sp.scale.set(sz, sz * 0.38, 1);
    scene.add(sp);
    mistSprites.push({ sprite: sp, baseX: mx, phase: rand() * Math.PI * 2, speed: 0.2 + rand() * 0.2 });
  }

  const outdoorZones = [
    { x: 0, z: -36 },
    { x: -50, z: 18 },
    { x: 50, z: 18 },
    { x: 0, z: 72 },
    { x: -50, z: -36 },
    { x: 50, z: -36 },
    { x: 26, z: 58 },
    { x: 0, z: -78 },
    { x: -50, z: 72 },
    { x: 50, z: 72 },
  ];

  return {
    mapId: 'city',
    bounds: CITY_BOUNDS,
    hasRiver: false,
    terrainHeightAt: cityTerrainHeightAt,
    colliders,
    walkSurfaces,
    stairs,
    housesMeta,
    houseLanterns,
    interiorLights,
    searchableHouses,
    interiorSpots,
    outdoorZones,
    roads,
    mistSprites,
    fireflies: [],
    bridges: [],
    ambient,
    moonLight,
    skyUniforms,
    skyGroup,
    litLighting: { ambient: 0.34, moon: 0.65, env: 0.24 },
    darkLighting: { ambient: 0.10, moon: 0.18, env: 0.09 },
    update(dt, tSec) {
      const blink = Math.sin(tSec * 5.2) > 0;
      for (const hm of hazardLights) {
        hm.color.setHex(blink ? 0xf59e0b : 0x451a03);
      }
      for (const sr of sirenLights) {
        sr.r.color.setHex(blink ? 0xef4444 : 0x450a0a);
        sr.b.color.setHex(blink ? 0x0c4a6e : 0x38bdf8);
      }
      const greenPhase = Math.floor(tSec / 5) % 2 === 0;
      for (const rm of trafficRedMats) rm.color.setHex(greenPhase ? 0x450a0a : 0xef4444);
      for (const gm of trafficGreenMats) gm.color.setHex(greenPhase ? 0x22c55e : 0x052e16);
    },
  };
}
