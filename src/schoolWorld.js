import * as THREE from 'three';
import { createHDTexturePack } from './hdTextures.js';
import { createCanvasTex, createColliderHelper, mulberry32 } from './worldUtils.js';

export const SCHOOL_BOUNDS = 60;

/**
 * Flat indoor floor elevation for the School map.
 */
export function schoolTerrainHeightAt() {
  return 0;
}

/**
 * Build the full-indoor haunted school building (corridors, classrooms, labs, UKS, library, cafeteria, auditorium).
 */
export function buildHauntedSchool(scene) {
  const tex = createHDTexturePack();
  const colliders = [];
  const { addBoxCollider } = createColliderHelper(colliders);
  const houseLanterns = [];
  const interiorLights = [];
  const housesMeta = [];
  const searchableHouses = [];
  const interiorSpots = [];
  const rand = mulberry32(20261208);

  scene.background = new THREE.Color(0x010206);
  scene.fog = new THREE.FogExp2(0x040710, 0.026);

  const ambient = new THREE.AmbientLight(0x324260, 0.24);
  scene.add(ambient);

  const moonLight = new THREE.DirectionalLight(0x7090c8, 0.14);
  moonLight.position.set(-20, 45, 20);
  scene.add(moonLight);

  // School Procedural Textures
  const tileFloorTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#64748b';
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
    for (let i = 0; i < 900; i++) {
      const v = 130 + Math.floor(rand() * 55);
      ctx.fillStyle = `rgba(${v},${v + 5},${v + 10},0.18)`;
      ctx.fillRect(rand() * s, rand() * s, 2, 2);
    }
  }, 36, 36);

  const gymFloorTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#855836';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(45, 25, 10, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  }, 14, 10);

  const wallPaintTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, s, s * 0.62);
    ctx.fillStyle = '#3f5a4d';
    ctx.fillRect(0, s * 0.62, s, s * 0.38);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, s * 0.60, s, 6);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.fillRect(rand() * s, rand() * s, 3, 3);
    }
  }, 2, 1);

  const ceilingTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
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
  }, 28, 28);

  const boardTex = createCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#143326';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let i = 0; i < 400; i++) {
      ctx.fillRect(rand() * s, rand() * s, 6, 2);
    }
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('MATERI IoT: SENSOR & MQTT', 28, 74);
    ctx.font = '20px monospace';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.fillText('1. DHT22  -> Suhu & Kelembapan', 32, 132);
    ctx.fillText('2. PIR    -> Deteksi Gerakan', 32, 174);
    ctx.fillText('3. ESP32  -> Wi-Fi / BLE MCU', 32, 216);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.68)';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('JANGAN KELUAR SAAT GELAP...', 36, 305);
  }, 1, 1);

  const ipaBoardTex = createCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#143326';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    for (let i = 0; i < 350; i++) {
      ctx.fillRect(rand() * s, rand() * s, 6, 2);
    }
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('LAB IPA: KIMIA & FISIKA', 32, 68);
    ctx.font = '20px monospace';
    ctx.fillStyle = 'rgba(167, 243, 208, 0.78)';
    ctx.fillText('2H2 + O2 -> 2H2O   |   pH = -log[H+]', 32, 128);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.fillText('F = m . a    |    V = I . R', 32, 174);
    ctx.fillText('Ek = 1/2 m v^2   |   E = m g h', 32, 218);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 255, 110, 75);
    ctx.beginPath();
    ctx.moveTo(190, 320);
    ctx.lineTo(255, 250);
    ctx.lineTo(310, 320);
    ctx.closePath();
    ctx.stroke();
  }, 1, 1);

  const osisBoardTex = createCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('RAPAT KERJA OSIS & KLUB', 32, 64);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, 82);
    ctx.lineTo(480, 82);
    ctx.stroke();
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.fillText('1. Agenda Pensi & Lomba IoT', 34, 132);
    ctx.fillText('2. Jadwal Piket & Mading', 34, 174);
    ctx.fillText('3. Inventaris Sound & Tenda', 34, 216);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('DEADLINE: TENGAH MALAM!', 34, 290);
  }, 1, 1);

  const floorMat = new THREE.MeshStandardMaterial({ map: tileFloorTex, roughness: 0.45, metalness: 0.08 });
  const gymFloorMat = new THREE.MeshStandardMaterial({ map: gymFloorTex, roughness: 0.5, metalness: 0.05 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallPaintTex, roughness: 0.85, metalness: 0.04 });
  const ceilingMat = new THREE.MeshStandardMaterial({ map: ceilingTex, roughness: 0.9, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.78, metalness: 0.05 });
  const lightWoodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0xd6b084, roughness: 0.74, metalness: 0.05 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  const labBenchMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 });
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.88 });
  const ipaBoardMat = new THREE.MeshStandardMaterial({ map: ipaBoardTex, roughness: 0.88 });
  const osisBoardMat = new THREE.MeshStandardMaterial({ map: osisBoardTex, roughness: 0.42 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.68, metalness: 0.04 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.38 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.88 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.94 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.25 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const redCrossMat = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false });
  const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, fog: false });
  const bookPalette = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xb45309, 0x6d28d9, 0x0f766e].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })
  );
  const medBottlePalette = [0x92400e, 0x38bdf8, 0x22c55e, 0xf8fafc, 0xef4444].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.1 })
  );

  const WALL_H = 4.2;
  const WALL_T = 0.34;
  const DOOR_W = 3.0;
  const DOOR_H = 2.75;

  // Main School Floor & Ceiling Slab (x: -58..58, z: -62..54 -> 116 x 116)
  const schoolFloor = new THREE.Mesh(new THREE.PlaneGeometry(118, 118), floorMat);
  schoolFloor.rotation.x = -Math.PI / 2;
  schoolFloor.position.set(0, 0, -4);
  schoolFloor.receiveShadow = true;
  scene.add(schoolFloor);

  const mainCeiling = new THREE.Mesh(new THREE.PlaneGeometry(118, 86), ceilingMat);
  mainCeiling.rotation.x = Math.PI / 2;
  mainCeiling.position.set(0, WALL_H, 12);
  scene.add(mainCeiling);

  // High Ceiling over Aula & North Wing (z: -62..-22)
  const northCeiling = new THREE.Mesh(new THREE.PlaneGeometry(118, 42), ceilingMat);
  northCeiling.rotation.x = Math.PI / 2;
  northCeiling.position.set(0, 6.8, -42);
  scene.add(northCeiling);

  // Helper to add a solid wall segment with collider
  function addWallSegment(x1, z1, x2, z2, height = WALL_H) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const horizontal = Math.abs(dx) >= Math.abs(dz);
    const w = horizontal ? len : WALL_T;
    const d = horizontal ? WALL_T : len;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat);
    mesh.position.set(cx, height / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addBoxCollider(cx, cz, w, d);
  }

  // Helper to add a wall with an open doorway centered at doorCenter (along X or Z)
  function addWallWithDoor(x1, z1, x2, z2, doorCenter, doorW = DOOR_W, height = WALL_H) {
    const horizontal = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    if (horizontal) {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const z = z1;
      const dL = doorCenter - doorW / 2;
      const dR = doorCenter + doorW / 2;
      if (dL - minX > 0.1) addWallSegment(minX, z, dL, z, height);
      if (maxX - dR > 0.1) addWallSegment(dR, z, maxX, z, height);
      const lintelH = height - DOOR_H;
      if (lintelH > 0.1) {
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, lintelH, WALL_T), wallMat);
        lintel.position.set(doorCenter, DOOR_H + lintelH / 2, z);
        scene.add(lintel);
      }
      for (const sx of [dL, dR]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, DOOR_H, WALL_T + 0.08), darkMetalMat);
        jamb.position.set(sx, DOOR_H / 2, z);
        scene.add(jamb);
      }
    } else {
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      const x = x1;
      const dT = doorCenter - doorW / 2;
      const dB = doorCenter + doorW / 2;
      if (dT - minZ > 0.1) addWallSegment(x, minZ, x, dT, height);
      if (maxZ - dB > 0.1) addWallSegment(x, dB, x, maxZ, height);
      const lintelH = height - DOOR_H;
      if (lintelH > 0.1) {
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, lintelH, doorW), wallMat);
        lintel.position.set(x, DOOR_H + lintelH / 2, doorCenter);
        scene.add(lintel);
      }
      for (const sz of [dT, dB]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(WALL_T + 0.08, DOOR_H, 0.14), darkMetalMat);
        jamb.position.set(x, DOOR_H / 2, sz);
        scene.add(jamb);
      }
    }
  }

  // Outer Perimeter School Walls (x: -58..58, z: -62..54)
  addWallSegment(-58, -62, 58, -62, 6.8);
  addWallSegment(-58, 54, 58, 54, WALL_H);
  addWallSegment(-58, -62, -58, 54, WALL_H);
  addWallSegment(58, -62, 58, 54, WALL_H);

  // Reusable Realistic School Furniture Helpers
  function addChair(px, pz, rotY = 0, mat = lightWoodMat) {
    const cg = new THREE.Group();
    cg.position.set(px, 0, pz);
    cg.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), mat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.46), mat);
    back.position.set(0.2, 0.67, 0);
    cg.add(seat, back);
    for (const lx of [-0.19, 0.19]) {
      for (const lz of [-0.19, 0.19]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.04), darkMetalMat);
        leg.position.set(lx, 0.22, lz);
        cg.add(leg);
      }
    }
    scene.add(cg);
  }

  function addStudentDeskSet(px, pz) {
    // Desk facing -X (toward chalkboard on West wall)
    const dg = new THREE.Group();
    dg.position.set(px, 0, pz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 1.08), lightWoodMat);
    top.position.y = 0.74;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.96), lightWoodMat);
    shelf.position.y = 0.56;
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.98), woodMat);
    frontPanel.position.set(-0.32, 0.55, 0);
    dg.add(top, shelf, frontPanel);
    for (const lx of [-0.31, 0.31]) {
      for (const lz of [-0.48, 0.48]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), darkMetalMat);
        leg.position.set(lx, 0.37, lz);
        dg.add(leg);
      }
    }
    scene.add(dg);
    addChair(px + 0.62, pz, 0, lightWoodMat);
    addBoxCollider(px + 0.24, pz, 1.32, 1.12);
  }

  function addTeacherDeskSet(px, pz, facingX = 1) {
    // facingX = 1 means teacher faces +X (toward students)
    const tg = new THREE.Group();
    tg.position.set(px, 0, pz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 1.9), woodMat);
    top.position.y = 0.78;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 1.72), woodMat);
    body.position.set(0, 0.36, 0);
    const bookStack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.36), bookPalette[1]);
    bookStack.position.set(0.1, 0.87, -0.45);
    const bookTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.32), bookPalette[0]);
    bookTop.position.set(0.08, 0.97, -0.43);
    tg.add(top, body, bookStack, bookTop);
    scene.add(tg);
    addChair(px - facingX * 0.75, pz, facingX > 0 ? Math.PI : 0, woodMat);
    addBoxCollider(px, pz, 1.15, 1.95);
  }

  function addClassroomBookshelf(px, pz, rotY = 0) {
    const bg = new THREE.Group();
    bg.position.set(px, 0, pz);
    bg.rotation.y = rotY;
    const frameW = 2.6;
    const frameH = 2.15;
    const frameD = 0.52;
    const back = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.06), woodMat);
    back.position.set(0, frameH / 2, -frameD / 2 + 0.03);
    bg.add(back);
    for (const sx of [-frameW / 2 + 0.04, frameW / 2 - 0.04]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, frameH, frameD), woodMat);
      side.position.set(sx, frameH / 2, 0);
      bg.add(side);
    }
    const shelfYs = [0.12, 0.62, 1.12, 1.62, 2.1];
    for (let i = 0; i < shelfYs.length; i++) {
      const sy = shelfYs[i];
      const plank = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.08, 0.06, frameD), woodMat);
      plank.position.set(0, sy, 0);
      bg.add(plank);
      if (i < shelfYs.length - 1) {
        for (let bx = -1.05; bx <= 1.05; bx += 0.24) {
          if (rand() < 0.16) continue;
          const bh = 0.26 + rand() * 0.14;
          const bMat = bookPalette[Math.floor(rand() * bookPalette.length)];
          const book = new THREE.Mesh(new THREE.BoxGeometry(0.16, bh, 0.28), bMat);
          book.position.set(bx, sy + 0.03 + bh / 2, 0.04);
          bg.add(book);
        }
      }
    }
    scene.add(bg);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(px, pz, rot90 ? frameD + 0.1 : frameW + 0.1, rot90 ? frameW + 0.1 : frameD + 0.1);
  }

  function addDoubleBookshelf(px, pz, rotY = 0) {
    const bg = new THREE.Group();
    bg.position.set(px, 0, pz);
    bg.rotation.y = rotY;
    const frameW = 3.6;
    const frameH = 2.25;
    const frameD = 0.76;
    const midWall = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.05), woodMat);
    midWall.position.set(0, frameH / 2, 0);
    bg.add(midWall);
    for (const sx of [-frameW / 2 + 0.04, 0, frameW / 2 - 0.04]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, frameH, frameD), woodMat);
      post.position.set(sx, frameH / 2, 0);
      bg.add(post);
    }
    const shelfYs = [0.12, 0.64, 1.16, 1.68, 2.2];
    for (let i = 0; i < shelfYs.length; i++) {
      const sy = shelfYs[i];
      const plank = new THREE.Mesh(new THREE.BoxGeometry(frameW - 0.06, 0.06, frameD), woodMat);
      plank.position.set(0, sy, 0);
      bg.add(plank);
      if (i < shelfYs.length - 1) {
        for (const zSide of [-0.19, 0.19]) {
          for (let bx = -1.55; bx <= 1.55; bx += 0.23) {
            if (Math.abs(bx) < 0.12 || rand() < 0.14) continue;
            const bh = 0.26 + rand() * 0.15;
            const bMat = bookPalette[Math.floor(rand() * bookPalette.length)];
            const book = new THREE.Mesh(new THREE.BoxGeometry(0.15, bh, 0.24), bMat);
            book.position.set(bx, sy + 0.03 + bh / 2, zSide);
            bg.add(book);
          }
        }
      }
    }
    scene.add(bg);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(px, pz, rot90 ? frameD + 0.12 : frameW + 0.12, rot90 ? frameW + 0.12 : frameD + 0.12);
  }

  function addReadingTableSet(px, pz) {
    const rg = new THREE.Group();
    rg.position.set(px, 0, pz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.07, 1.35), lightWoodMat);
    top.position.y = 0.76;
    rg.add(top);
    for (const lx of [-1.35, 1.35]) {
      for (const lz of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), darkMetalMat);
        leg.position.set(lx, 0.38, lz);
        rg.add(leg);
      }
    }
    // Stacked books + open reading book + small green reading lamp
    for (const bx of [-0.85, 0.75]) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.24), bookPalette[Math.floor(rand() * bookPalette.length)]);
      b1.position.set(bx, 0.825, 0.15);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.21), bookPalette[Math.floor(rand() * bookPalette.length)]);
      b2.position.set(bx + 0.02, 0.88, 0.15);
      rg.add(b1, b2);
    }
    const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.11, 0.34, 8), darkMetalMat);
    lampStand.position.set(0, 0.96, 0);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 10), bookPalette[2]);
    lampShade.position.set(0, 1.15, 0);
    rg.add(lampStand, lampShade);
    scene.add(rg);
    for (const cxOff of [-0.75, 0.75]) {
      addChair(px + cxOff, pz - 0.98, Math.PI / 2, woodMat);
      addChair(px + cxOff, pz + 0.98, -Math.PI / 2, woodMat);
    }
    addBoxCollider(px, pz, 3.1, 2.35);
  }

  function addRoundDiningSet(px, pz) {
    const dg = new THREE.Group();
    dg.position.set(px, 0, pz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 18), plasterMat);
    top.position.y = 0.76;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.74, 10), chromeMat);
    pole.position.y = 0.37;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.05, 14), chromeMat);
    base.position.y = 0.025;
    // Plates & Drinks on Table
    for (const [tx, tz, cIdx] of [[-0.36, -0.25, 0], [0.35, 0.25, 2]]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.025, 12), mattressMat);
      plate.position.set(tx, 0.8, tz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 8), medBottlePalette[cIdx]);
      cup.position.set(tx + 0.22, 0.86, tz - 0.08);
      dg.add(plate, cup);
    }
    dg.add(top, pole, base);
    scene.add(dg);
    addChair(px - 1.22, pz, Math.PI, lightWoodMat);
    addChair(px + 1.22, pz, 0, lightWoodMat);
    addChair(px, pz - 1.22, Math.PI / 2, lightWoodMat);
    addChair(px, pz + 1.22, -Math.PI / 2, lightWoodMat);
    addBoxCollider(px, pz, 2.85, 2.85);
  }

  function addCanteenStall(px, pz, canopyColor) {
    const sg = new THREE.Group();
    sg.position.set(px, 0, pz);
    const stallMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.65 });
    // Front Serving Counter + Back Prep Counter
    const frontCounter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.0, 0.92), woodMat);
    frontCounter.position.set(0, 0.5, 0.9);
    const backCounter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 0.72), darkMetalMat);
    backCounter.position.set(0, 0.425, -1.2);
    // Glass Food Vitrine on Left Half + Food Trays/Pots on Right Half
    const vitrine = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 0.68), glassMat);
    vitrine.position.set(-1.1, 1.32, 0.9);
    sg.add(frontCounter, backCounter, vitrine);
    for (let sx = -1.75; sx <= -0.45; sx += 0.42) {
      const snack = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.16, 0.26),
        bookPalette[Math.floor(rand() * bookPalette.length)]
      );
      snack.position.set(sx, 1.09, 0.9);
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8),
        medBottlePalette[Math.floor(rand() * medBottlePalette.length)]
      );
      bottle.position.set(sx, 1.4, 0.9);
      sg.add(snack, bottle);
    }
    // Soup Pot, Rice Steamer & Meal Trays on Right Half
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.34, 14), chromeMat);
    pot.position.set(0.65, 1.17, 0.88);
    const tray1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.44), chromeMat);
    tray1.position.set(1.48, 1.04, 0.88);
    const foodPile = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.32), bookPalette[3]);
    foodPile.position.set(1.48, 1.12, 0.88);
    // Stacked Supply Crates / Jars on Back Prep Table
    for (let bx = -1.5; bx <= 1.5; bx += 0.75) {
      const jar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.42), medBottlePalette[Math.floor(rand() * medBottlePalette.length)]);
      jar.position.set(bx, 1.04, -1.2);
      sg.add(jar);
    }
    // Canopy Posts & Colorful Merchant Awning Signboard
    for (const cxPost of [-2.15, 2.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.85, 8), darkMetalMat);
      post.position.set(cxPost, 1.425, 1.22);
      sg.add(post);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.55, 1.1), stallMat);
    canopy.position.set(0, 2.95, 0.88);
    const signStrip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 0.08), plasterMat);
    signStrip.position.set(0, 2.95, 1.44);
    sg.add(pot, tray1, foodPile, canopy, signStrip);
    scene.add(sg);
    addBoxCollider(px, pz + 0.9, 4.7, 1.0);
    addBoxCollider(px, pz - 1.2, 4.5, 0.8);
  }

  function addUksBed(px, pz, rotY = 0) {
    const ug = new THREE.Group();
    ug.position.set(px, 0, pz);
    ug.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 2.25), chromeMat);
    frame.position.y = 0.42;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.7, 0.08), chromeMat);
    headboard.position.set(0, 0.7, -1.08);
    const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.45, 0.08), chromeMat);
    footboard.position.set(0, 0.52, 1.08);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 2.08), mattressMat);
    mattress.position.y = 0.56;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.4), plasterMat);
    pillow.position.set(0, 0.71, -0.76);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.15), blanketMat);
    blanket.position.set(0, 0.66, 0.44);
    // Side rail & IV Pole with Saline Bag
    const ivBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 8), chromeMat);
    ivBase.position.set(-0.82, 0.025, -0.82);
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.95, 6), chromeMat);
    ivPole.position.set(-0.82, 0.98, -0.82);
    const ivBag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.07), glassMat);
    ivBag.position.set(-0.74, 1.78, -0.82);
    // Bedside cabinet (nakas)
    const nakas = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.44), plasterMat);
    nakas.position.set(0.92, 0.31, -0.82);
    ug.add(frame, headboard, footboard, mattress, pillow, blanket, ivBase, ivPole, ivBag, nakas);
    for (const lx of [-0.56, 0.56]) {
      for (const lz of [-1.04, 1.04]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), chromeMat);
        leg.position.set(lx, 0.21, lz);
        ug.add(leg);
      }
    }
    scene.add(ug);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(px, pz, rot90 ? 2.3 : 1.5, rot90 ? 1.5 : 2.3);
  }

  function addMedicineCabinet(px, pz, rotY = 0) {
    const mg = new THREE.Group();
    mg.position.set(px, 0, pz);
    mg.rotation.y = rotY;
    const rackW = 2.2;
    const rackH = 2.25;
    const rackD = 0.55;
    const back = new THREE.Mesh(new THREE.BoxGeometry(rackW, rackH, 0.06), plasterMat);
    back.position.set(0, rackH / 2, -rackD / 2 + 0.03);
    mg.add(back);
    for (const sx of [-rackW / 2 + 0.04, rackW / 2 - 0.04]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, rackH, rackD), chromeMat);
      side.position.set(sx, rackH / 2, 0);
      mg.add(side);
    }
    // Front Glass Doors
    const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.14, rackH - 0.18, 0.03), glassMat);
    glassDoor.position.set(0, rackH / 2, rackD / 2 - 0.02);
    mg.add(glassDoor);

    const medCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.04), redCrossMat);
    medCrossH.position.set(0, rackH + 0.18, 0);
    const medCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.04), redCrossMat);
    medCrossV.position.set(0, rackH + 0.18, 0);
    mg.add(medCrossH, medCrossV);

    const shelfYs = [0.15, 0.68, 1.2, 1.72, 2.2];
    for (let i = 0; i < shelfYs.length; i++) {
      const sy = shelfYs[i];
      const plank = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.08, 0.05, rackD), plasterMat);
      plank.position.set(0, sy, 0);
      mg.add(plank);
      if (i < shelfYs.length - 1) {
        for (let mx = -0.85; mx <= 0.85; mx += 0.3) {
          const isBox = rand() > 0.55;
          const mMat = medBottlePalette[Math.floor(rand() * medBottlePalette.length)];
          const item = isBox
            ? new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.2), mMat)
            : new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), mMat);
          item.position.set(mx, sy + 0.13, 0.02);
          mg.add(item);
        }
      }
    }
    scene.add(mg);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(px, pz, rot90 ? rackD + 0.1 : rackW + 0.1, rot90 ? rackW + 0.1 : rackD + 0.1);
  }

  function addComputerWorkstation(px, pz) {
    const wg = new THREE.Group();
    wg.position.set(px, 0, pz);
    // Desk Top & Legs
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 1.38), lightWoodMat);
    top.position.y = 0.75;
    const modPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 1.26), darkMetalMat);
    modPanel.position.set(-0.34, 0.55, 0);
    wg.add(top, modPanel);
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.62, 0.62]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), darkMetalMat);
        leg.position.set(lx, 0.375, lz);
        wg.add(leg);
      }
    }
    // Widescreen LCD Monitor (facing +X student)
    const monBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.24), darkMetalMat);
    monBase.position.set(-0.18, 0.795, -0.1);
    const monNeck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), darkMetalMat);
    monNeck.position.set(-0.2, 0.89, -0.1);
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.68), darkMetalMat);
    monFrame.position.set(-0.18, 1.08, -0.1);
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), screenMat);
    monScreen.rotation.y = Math.PI / 2;
    monScreen.position.set(-0.15, 1.08, -0.1);
    // Keyboard & Mouse
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.42), darkMetalMat);
    kb.position.set(0.12, 0.79, -0.1);
    const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.06), darkMetalMat);
    mouse.position.set(0.12, 0.792, 0.24);
    // Desktop PC Tower Casing with glowing power LED
    const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.2), darkMetalMat);
    pcTower.position.set(-0.12, 0.99, 0.46);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.03), greenLedMat);
    led.position.set(0.095, 1.06, 0.46);
    wg.add(monBase, monNeck, monFrame, monScreen, kb, mouse, pcTower, led);
    scene.add(wg);
    addChair(px + 0.66, pz, 0, darkMetalMat);
    addBoxCollider(px + 0.25, pz, 1.4, 1.4);
  }

  function addServerRack(px, pz) {
    const sg = new THREE.Group();
    sg.position.set(px, 0, pz);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.9), darkMetalMat);
    cab.position.y = 1.125;
    sg.add(cab);
    for (let y = 0.35; y <= 1.95; y += 0.26) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.04), chromeMat);
      slot.position.set(0, y, 0.46);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), y % 0.52 < 0.2 ? screenMat : greenLedMat);
      led.position.set(0.28, y, 0.48);
      sg.add(slot, led);
    }
    scene.add(sg);
    addBoxCollider(px, pz, 1.05, 1.0);
  }

  function addTechBench(px, pz) {
    const tg = new THREE.Group();
    tg.position.set(px, 0, pz);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.85), darkMetalMat);
    bench.position.y = 0.425;
    // Wi-Fi Router with 2 antennas
    const router = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.22), plasterMat);
    router.position.set(-0.75, 0.88, 0);
    const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), darkMetalMat);
    ant1.position.set(-0.85, 0.99, -0.05);
    const ant2 = ant1.clone();
    ant2.position.x = -0.65;
    // 3D Printer Frame
    const printerBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), darkMetalMat);
    printerBase.position.set(0.05, 0.89, 0);
    const printerGantry = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.06), chromeMat);
    printerGantry.position.set(0.05, 1.15, -0.14);
    // Oscilloscope / IoT Test Unit
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.3), plasterMat);
    scope.position.set(0.85, 0.99, 0);
    const scopeScr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.16), greenLedMat);
    scopeScr.position.set(0.8, 1.0, 0.155);
    tg.add(bench, router, ant1, ant2, printerBase, printerGantry, scope, scopeScr);
    scene.add(tg);
    addBoxCollider(px, pz, 2.7, 0.95);
  }

  function addChemistryBench(px, pz) {
    const cg = new THREE.Group();
    cg.position.set(px, 0, pz);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.88, 1.2), labBenchMat);
    bench.position.y = 0.44;
    cg.add(bench);
    // Test Tube Rack with colorful liquids
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.12), woodMat);
    rack.position.set(-0.55, 0.95, 0.1);
    cg.add(rack);
    const liqColors = [0x38bdf8, 0x22c55e, 0xef4444, 0xfacc15];
    for (let i = 0; i < 4; i++) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8),
        new THREE.MeshBasicMaterial({ color: liqColors[i] })
      );
      tube.position.set(-0.7 + i * 0.1, 1.04, 0.1);
      cg.add(tube);
    }
    // Erlenmeyer Flask & Beaker
    const flask = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), glassMat);
    flask.position.set(0.15, 1.0, -0.15);
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), glassMat);
    beaker.position.set(0.45, 0.98, 0.15);
    // Microscope
    const micBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.24), darkMetalMat);
    micBase.position.set(0.8, 0.9, -0.1);
    const micArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.06), chromeMat);
    micArm.position.set(0.84, 1.05, -0.18);
    const micTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.24, 8), chromeMat);
    micTube.rotation.z = 0.25;
    micTube.position.set(0.78, 1.15, -0.1);
    cg.add(flask, beaker, micBase, micArm, micTube);
    scene.add(cg);
    // 2 Lab Stools
    for (const sx of [-0.55, 0.55]) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.52, 10), darkMetalMat);
      stool.position.set(px + sx, 0.26, pz + 0.9);
      scene.add(stool);
    }
    addBoxCollider(px, pz, 2.5, 1.5);
  }

  function addPhysicsBench(px, pz) {
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.9), woodMat);
    bench.position.y = 0.425;
    // Newton Pendulum Frame & Spheres
    const pFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.04), chromeMat);
    pFrameL.position.set(-1.1, 1.04, 0);
    const pFrameR = pFrameL.clone();
    pFrameR.position.x = -0.6;
    const pBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.04), chromeMat);
    pBar.position.set(-0.85, 1.23, 0);
    pg.add(bench, pFrameL, pFrameR, pBar);
    for (let i = 0; i < 4; i++) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), chromeMat);
      ball.position.set(-1.0 + i * 0.1, 0.98, 0);
      pg.add(ball);
    }
    // Optics Prism Stand & Magnet Coil + Power Supply
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 3), glassMat);
    prism.position.set(0, 0.96, 0);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7, roughness: 0.3 }));
    coil.position.set(0.7, 1.0, 0);
    const psu = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.28), darkMetalMat);
    psu.position.set(1.2, 0.98, 0);
    pg.add(prism, coil, psu);
    scene.add(pg);
    addBoxCollider(px, pz, 3.3, 1.0);
  }

  function addSkeletonModel(px, pz) {
    const sk = new THREE.Group();
    sk.position.set(px, 0, pz);
    sk.rotation.y = -Math.PI / 2;
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 12), chromeMat);
    standBase.position.y = 0.03;
    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 8), chromeMat);
    standPole.position.set(0, 0.85, -0.1);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), boneMat);
    cranium.position.set(0, 1.78, 0.02);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.14), boneMat);
    jaw.position.set(0, 1.64, 0.05);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
    for (const ex of [-0.05, 0.05]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
      eye.position.set(ex, 1.77, 0.14);
      sk.add(eye);
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.62, 8), boneMat);
    spine.position.set(0, 1.28, -0.02);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 12, Math.PI * 1.4), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = Math.PI * 0.8;
      rib.position.set(0, 1.48 - r * 0.08, 0);
      sk.add(rib);
    }
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.14), boneMat);
    pelvis.position.set(0, 0.94, 0);
    for (const sx of [-0.18, 0.18]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.56, 6), boneMat);
      arm.position.set(sx, 1.24, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.72, 6), boneMat);
      leg.position.set(sx * 0.55, 0.54, 0);
      sk.add(arm, leg);
    }
    sk.add(standBase, standPole, cranium, jaw, spine, pelvis);
    scene.add(sk);
    addBoxCollider(px, pz, 0.75, 0.75);
  }

  // Build Enterable Classroom/Facility Rooms aligned on the corridor grid
  function addSchoolRoom({ id, name, x1, z1, x2, z2, doorSide, style = 'classroom', wallH = WALL_H, buildWallN = true, buildWallS = true, buildWallW = true, buildWallE = true }) {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const w = x2 - x1;
    const d = z2 - z1;

    if (buildWallN) {
      if (doorSide === 'north') addWallWithDoor(x1, z1, x2, z1, cx, DOOR_W, wallH);
      else addWallSegment(x1, z1, x2, z1, wallH);
    }
    if (buildWallS) {
      if (doorSide === 'south') addWallWithDoor(x1, z2, x2, z2, cx, DOOR_W, wallH);
      else addWallSegment(x1, z2, x2, z2, wallH);
    }
    if (buildWallW) {
      if (doorSide === 'west') addWallWithDoor(x1, z1, x1, z2, cz, DOOR_W, wallH);
      else addWallSegment(x1, z1, x1, z2, wallH);
    }
    if (buildWallE) {
      if (doorSide === 'east') addWallWithDoor(x2, z1, x2, z2, cz, DOOR_W, wallH);
      else addWallSegment(x2, z1, x2, z2, wallH);
    }

    let lootX = cx;
    let lootZ = cz;
    let spawnX = cx;
    let spawnZ = cz;

    // Room Interior Furniture
    if (style === 'classroom') {
      // Framed Chalkboard on front (West) wall
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 5.2), woodMat);
      boardFrame.position.set(x1 + 0.22, 2.05, cz);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.5, 4.9), boardMat);
      board.position.set(x1 + 0.25, 2.05, cz);
      const chalkLedge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 4.9), woodMat);
      chalkLedge.position.set(x1 + 0.32, 1.26, cz);
      scene.add(boardFrame, board, chalkLedge);

      // Teacher Desk & Chair in front-left of classroom
      const tDeskX = x1 + 2.6;
      const tDeskZ = cz - d * 0.27;
      addTeacherDeskSet(tDeskX, tDeskZ, 1);

      // Bookshelves in front-right & back-left corners
      addClassroomBookshelf(x1 + 3.2, z2 - 0.55, Math.PI);
      addClassroomBookshelf(cx + 2.5, z1 + 0.55, 0);

      // Realistic Grid of Student Desks & Chairs (3x4 or 4x4 with walkable aisles)
      const colsX = [x1 + 6.2, x1 + 9.6, x1 + 13.0, x1 + 16.4].filter((dx) => dx < x2 - 4.2);
      const rowsZ = d >= 16
        ? [cz - 5.2, cz - 1.75, cz + 1.75, cz + 5.2]
        : [cz - 3.6, cz, cz + 3.6];
      for (const dx of colsX) {
        for (const dz of rowsZ) {
          addStudentDeskSet(dx, dz);
        }
      }

      // Loot point at Teacher Desk, ghost spawn in clear rear aisle near door
      lootX = tDeskX + 1.3;
      lootZ = tDeskZ;
      spawnX = x2 - 2.6;
      spawnZ = cz;
    } else if (style === 'compLab') {
      // Front Whiteboard / Projection Screen + Instructor Desk
      const projFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 5.4), darkMetalMat);
      projFrame.position.set(x1 + 0.24, 2.1, cz);
      const projScreen = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 5.0), boardMat);
      projScreen.position.set(x1 + 0.27, 2.1, cz);
      scene.add(projFrame, projScreen);

      const instX = x1 + 2.6;
      const instZ = cz - 3.4;
      addTeacherDeskSet(instX, instZ, 1);

      // Server Rack & Tech Equipment (Router, 3D Printer, Oscilloscope)
      addServerRack(x1 + 1.2, z2 - 1.2);
      addTechBench(cx - 1.5, z2 - 0.85);
      addTechBench(cx + 2.5, z1 + 0.85);

      // 9 Realistic Computer Workstations (Monitor, PC Tower, Keyboard, Mouse, Chair)
      for (const wx of [x1 + 6.8, x1 + 11.8, x1 + 16.8]) {
        for (const wz of [cz - 3.3, cz, cz + 3.3]) {
          addComputerWorkstation(wx, wz);
        }
      }

      lootX = instX + 1.3;
      lootZ = instZ;
      spawnX = x2 - 2.8;
      spawnZ = cz;
    } else if (style === 'sciLab') {
      // Chalkboard on East Front Wall + Lab Teacher Desk + Anatomical Skeleton Model
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 5.2), woodMat);
      boardFrame.position.set(x2 - 0.22, 2.05, cz);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.5, 4.9), ipaBoardMat);
      board.position.set(x2 - 0.25, 2.05, cz);
      const chalkLedge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 4.9), woodMat);
      chalkLedge.position.set(x2 - 0.32, 1.26, cz);
      scene.add(boardFrame, board, chalkLedge);

      const labTeacherX = x2 - 2.6;
      const labTeacherZ = cz - 3.4;
      addTeacherDeskSet(labTeacherX, labTeacherZ, -1);
      addSkeletonModel(x2 - 2.2, cz + 3.8);

      // 4 Chemistry & Biology Lab Benches (Test tubes, Flasks, Beakers, Microscopes, Stools)
      for (const bx of [x1 + 8.5, x1 + 15.8]) {
        for (const bz of [cz - 2.8, cz + 2.8]) {
          addChemistryBench(bx, bz);
        }
      }

      // Physics Equipment Bench & Chemical Storage Cabinet
      addPhysicsBench(cx - 1.2, z1 + 0.85);
      addMedicineCabinet(cx + 2.0, z2 - 0.55, Math.PI);

      lootX = labTeacherX - 1.3;
      lootZ = labTeacherZ;
      spawnX = x1 + 2.8;
      spawnZ = cz;
    } else if (style === 'uks') {
      // Red Cross Emblem on wall
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 1.35), redCrossMat);
      crossH.position.set(x2 - 0.24, 2.4, cz);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.36), redCrossMat);
      crossV.position.set(x2 - 0.24, 2.4, cz);
      scene.add(crossH, crossV);

      // 5 Realistic UKS Beds with IV Poles, Pillows, Blankets & Curtain Dividers
      addUksBed(x1 + 10.8, z1 + 1.6, 0);
      addUksBed(x1 + 16.0, z1 + 1.6, 0);
      addUksBed(x1 + 21.2, z1 + 1.6, 0);
      addUksBed(x1 + 16.0, z2 - 1.6, Math.PI);
      addUksBed(x1 + 21.2, z2 - 1.6, Math.PI);

      // Curtain Divider between beds
      for (const cxDiv of [x1 + 13.4, x1 + 18.6]) {
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), curtainMat);
        curtain.rotation.y = Math.PI / 2;
        curtain.position.set(cxDiv, 1.45, z1 + 1.6);
        scene.add(curtain);
      }

      // Meja & Kursi Perawat UKS near entrance
      const guardX = x1 + 5.2;
      const guardZ = z2 - 2.4;
      addTeacherDeskSet(guardX, guardZ, 1);
      const aidBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.35), plasterMat);
      aidBox.position.set(guardX + 0.1, 0.94, guardZ + 0.35);
      const aidCross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.08), redCrossMat);
      aidCross.position.set(guardX + 0.1, 1.08, guardZ + 0.35);
      scene.add(aidBox, aidCross);

      // 4 Lemari Obat-Obatan (glass-door medicine cabinets)
      addMedicineCabinet(x2 - 0.55, cz - 1.6, -Math.PI / 2);
      addMedicineCabinet(x2 - 0.55, cz + 1.6, -Math.PI / 2);
      addMedicineCabinet(x1 + 4.4, z1 + 0.55, 0);
      addMedicineCabinet(x1 + 7.2, z1 + 0.55, 0);

      lootX = guardX + 1.3;
      lootZ = guardZ;
      spawnX = cx + 1.5;
      spawnZ = cz;
    } else if (style === 'library') {
      // 12 Tall Double-Sided Book-Filled Racks with wide walkable aisles
      for (const bx of [-9.5, -5.0, 5.0, 9.5]) {
        for (const bz of [-11.5, -4.5, 2.5]) {
          addDoubleBookshelf(cx + bx, cz + bz, Math.PI / 2);
        }
      }
      // Wall Bookshelves along West, East & North Walls
      for (const wz of [-12, -5, 2, 9]) {
        addClassroomBookshelf(x1 + 0.55, cz + wz, Math.PI / 2);
        addClassroomBookshelf(x2 - 0.55, cz + wz, -Math.PI / 2);
      }
      addClassroomBookshelf(cx - 5.0, z1 + 0.55, 0);
      addClassroomBookshelf(cx + 5.0, z1 + 0.55, 0);

      // 4 Reading Tables (16 Chairs + Books + Desk Lamps) in South & North Reading Zones
      addReadingTableSet(cx - 7.2, cz + 8.5);
      addReadingTableSet(cx + 7.2, cz + 8.5);
      addReadingTableSet(cx - 5.5, cz - 16.5);
      addReadingTableSet(cx + 5.5, cz - 16.5);

      // Librarian Counter & PC near South-West corner
      addTeacherDeskSet(cx - 8.5, cz + 14.8, 1);
      addComputerWorkstation(cx + 8.5, cz + 14.8);
      lootX = cx;
      lootZ = cz - 1.5;
      spawnX = cx;
      spawnZ = cz + 14.5;
    } else if (style === 'canteen') {
      // 4 Realistic Merchant Food Stalls along North Side ("dagangan pedagang untuk jualan")
      const stallPalette = [0xea580c, 0x16a34a, 0x0284c7, 0xdc2626];
      const stallXs = [cx - 9.6, cx - 3.2, cx + 3.2, cx + 9.6];
      for (let i = 0; i < stallXs.length; i++) {
        addCanteenStall(stallXs[i], z1 + 3.2, stallPalette[i]);
      }

      // 2 Beverage Refrigerator Coolers & Snack Rack on West/East Walls
      for (const czOff of [-7.5, -3.0]) {
        const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.25, 2.4), chromeMat);
        cooler.position.set(x1 + 0.7, 1.125, cz + czOff);
        const coolerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 2.1), screenMat);
        coolerGlass.position.set(x1 + 1.12, 1.15, cz + czOff);
        scene.add(cooler, coolerGlass);
        addBoxCollider(x1 + 0.7, cz + czOff, 0.9, 2.5);
      }
      addClassroomBookshelf(x2 - 0.55, cz - 5.5, -Math.PI / 2);

      // 11 Round Dining Table Sets with 4 Chairs each (44 chairs total, keeping entry clear!)
      for (const ox of [-7.8, 0, 7.8]) {
        for (const oz of [-8.5, -2.0, 6.5]) {
          addRoundDiningSet(cx + ox, cz + oz);
        }
      }
      addRoundDiningSet(cx - 7.8, cz + 13.5);
      addRoundDiningSet(cx + 7.8, cz + 13.5);
      lootX = cx;
      lootZ = cz + 2.2;
      spawnX = cx;
      spawnZ = cz + 14.0;
    } else if (style === 'osis') {
      // Ruang OSIS & Klub: Whiteboard, Mading, Conference Meeting Table + 8 Chairs, 4 Racks & Equipment
      // 1. Papan Tulis Putih (Whiteboard) on East Head Wall + Marker Ledge
      const wbFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 5.2), darkMetalMat);
      wbFrame.position.set(x2 - 0.22, 2.05, cz);
      const wbBoard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.5, 4.9), osisBoardMat);
      wbBoard.position.set(x2 - 0.25, 2.05, cz);
      const wbLedge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 4.9), chromeMat);
      wbLedge.position.set(x2 - 0.32, 1.26, cz);
      scene.add(wbFrame, wbBoard, wbLedge);

      // 2. Papan Mading / Jadwal Proker OSIS on North Wall
      const mading = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.55, 0.12), boardMat);
      mading.position.set(cx - 3.8, 2.0, z1 + 0.24);
      scene.add(mading);

      // 3. Meja & Kursi Ruang Rapat (Long Conference Table + 8 Chairs + Laptops & Proposal Stacks)
      const mTable = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.78, 1.7), woodMat);
      mTable.position.set(cx + 3.2, 0.39, cz);
      scene.add(mTable);
      // Laptops, Proposal Folders & Water Bottles on Conference Table
      for (const lxOff of [-1.4, 1.4]) {
        const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), darkMetalMat);
        lapBase.position.set(cx + 3.2 + lxOff, 0.8, cz - 0.35);
        const lapScr = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.03), screenMat);
        lapScr.position.set(cx + 3.2 + lxOff, 0.94, cz - 0.5);
        const folder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.24), bookPalette[0]);
        folder.position.set(cx + 3.2 - lxOff * 0.6, 0.82, cz + 0.32);
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 8), medBottlePalette[1]);
        bottle.position.set(cx + 3.2 + lxOff * 0.4, 0.88, cz + 0.1);
        scene.add(lapBase, lapScr, folder, bottle);
      }
      addBoxCollider(cx + 3.2, cz, 5.7, 1.8);
      for (const sx of [cx + 1.4, cx + 3.2, cx + 5.0]) {
        addChair(sx, cz - 1.15, Math.PI / 2, lightWoodMat);
        addChair(sx, cz + 1.15, -Math.PI / 2, lightWoodMat);
      }
      addChair(cx + 6.45, cz, 0, sofaMat); // Chairperson seat facing whiteboard/west
      addChair(cx - 0.05, cz, Math.PI, lightWoodMat);

      // 4. Beberapa Rak (4 Racks: 3 Bookshelves/Archive Racks + Glass Trophy Case + 2 Filing Cabinets)
      addClassroomBookshelf(cx + 1.5, z1 + 0.55, 0);
      addClassroomBookshelf(cx + 5.2, z1 + 0.55, 0);
      addClassroomBookshelf(cx + 1.5, z2 - 0.55, Math.PI);
      const osisTrophy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.15, 0.65), woodMat);
      osisTrophy.position.set(cx + 5.2, 1.075, z2 - 0.55);
      const osisGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.75, 0.05), glassMat);
      osisGlass.position.set(cx + 5.2, 1.12, z2 - 0.9);
      const osisCup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.4, 10), goldMat);
      osisCup.position.set(cx + 5.2, 1.25, z2 - 0.55);
      scene.add(osisTrophy, osisGlass, osisCup);
      addBoxCollider(cx + 5.2, z2 - 0.55, 2.7, 0.75);

      for (const fx of [x2 - 2.6, x2 - 1.4]) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.65), lockerMat);
        cab.position.set(fx, 0.975, z1 + 0.65);
        scene.add(cab);
        addBoxCollider(fx, z1 + 0.65, 1.0, 0.75);
      }

      // 5. Peralatan Lainnya: 2 Computer Workstations, Sound/Printer Rack, Sofa & Corner Flagpole
      addComputerWorkstation(x1 + 2.6, z1 + 2.4);
      addComputerWorkstation(x1 + 2.6, z2 - 2.4);
      // Audio / Printer & Event Gear Bench on South Wall
      const gearBench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.82, 0.85), darkMetalMat);
      gearBench.position.set(cx - 3.6, 0.41, z2 - 0.95);
      const printer = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 0.5), plasterMat);
      printer.position.set(cx - 4.3, 1.0, z2 - 0.95);
      const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.44), darkMetalMat);
      speaker.position.set(cx - 2.9, 1.21, z2 - 0.95);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.52), lightWoodMat);
      crate.position.set(cx - 3.6, 1.04, z2 - 0.95);
      scene.add(gearBench, printer, speaker, crate);
      addBoxCollider(cx - 3.6, z2 - 0.95, 2.9, 0.95);

      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.95), sofaMat);
      sofa.position.set(cx - 3.8, 0.425, z1 + 1.25);
      scene.add(sofa);
      addBoxCollider(cx - 3.8, z1 + 1.25, 2.9, 1.05);

      const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 8), goldMat);
      fPole.position.set(x2 - 1.0, 1.35, z2 - 1.0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 1.0), bookPalette[1]);
      flag.position.set(x2 - 1.0, 2.35, z2 - 1.5);
      scene.add(fPole, flag);

      lootX = cx - 0.8;
      lootZ = cz;
      spawnX = x1 + 2.4;
      spawnZ = cz;
    } else if (style === 'kepsek') {
      // Ruang Kepala Sekolah: Red Carpet, Executive Desk + Chair, Guest Sofa, Flagpole & Trophy Shelves
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), rugMat);
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(cx + 3.2, 0.02, cz);
      scene.add(rug);
      addTeacherDeskSet(cx + 4.2, cz, -1);
      addChair(cx + 2.3, cz - 0.6, Math.PI, sofaMat);
      addChair(cx + 2.3, cz + 0.6, Math.PI, sofaMat);
      // Guest Sofa + Coffee Table
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.95), sofaMat);
      sofa.position.set(cx - 2.2, 0.425, z2 - 1.2);
      const cTable = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.8), woodMat);
      cTable.position.set(cx - 2.2, 0.225, z2 - 2.4);
      scene.add(sofa, cTable);
      addBoxCollider(cx - 2.2, z2 - 1.8, 2.9, 2.1);
      // Corner Flagpole & Bookshelves
      const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 8), goldMat);
      fPole.position.set(x2 - 1.0, 1.4, z1 + 1.0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 1.1), redCrossMat);
      flag.position.set(x2 - 1.0, 2.4, z1 + 1.55);
      scene.add(fPole, flag);
      addClassroomBookshelf(cx + 1.5, z1 + 0.55, 0);
      addClassroomBookshelf(cx - 2.5, z1 + 0.55, 0);
      lootX = cx + 2.6;
      lootZ = cz;
      spawnX = cx - 4.5;
      spawnZ = cz;
    } else if (style === 'guru') {
      // Ruang Guru: 6 Teacher Desks with Books & Chairs + Filing Shelves + Schedule Board
      for (const gx of [cx - 2.5, cx + 3.8]) {
        for (const gz of [cz - 3.6, cz, cz + 3.6]) {
          addTeacherDeskSet(gx, gz, -1);
        }
      }
      addClassroomBookshelf(cx, z1 + 0.55, 0);
      addClassroomBookshelf(cx, z2 - 0.55, Math.PI);
      const sched = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 4.2), boardMat);
      sched.position.set(x2 - 0.22, 2.0, cz);
      scene.add(sched);
      lootX = cx - 5.2;
      lootZ = cz;
      spawnX = cx - 6.8;
      spawnZ = cz;
    } else if (style === 'tu') {
      // Ruang Tata Usaha: Service Counter, 3 Staff PC Desks, 4 Tall Filing Cabinets & Printer Table
      const loket = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 5.2), woodMat);
      loket.position.set(x1 + 3.2, 0.525, cz);
      scene.add(loket);
      addBoxCollider(x1 + 3.2, cz, 1.1, 5.3);
      for (const tz of [cz - 4.2, cz, cz + 4.2]) {
        addComputerWorkstation(cx + 2.2, tz);
      }
      for (const fx of [cx - 1.2, cx + 1.6, cx + 4.4]) {
        const fileCab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.65), lockerMat);
        fileCab.position.set(fx, 0.95, z1 + 0.65);
        scene.add(fileCab);
        addBoxCollider(fx, z1 + 0.65, 1.05, 0.75);
      }
      addClassroomBookshelf(cx + 1.5, z2 - 0.55, Math.PI);
      lootX = x1 + 4.5;
      lootZ = cz;
      spawnX = cx - 3.2;
      spawnZ = cz;
    } else if (style === 'lockers') {
      // Ruang Loker Barat: Rows of Lockers + Changing Benches + Desk
      for (const lx of [x1 + 0.7, x2 - 0.7]) {
        for (const lz of [cz - 3.2, cz, cz + 3.2]) {
          const lk = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.6), lockerMat);
          lk.position.set(lx, 1.05, lz);
          scene.add(lk);
          addBoxCollider(lx, lz, 0.75, 2.7);
        }
      }
      for (const bx of [cx - 3.5, cx + 3.5]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.48, 5.2), lightWoodMat);
        bench.position.set(bx, 0.24, cz);
        scene.add(bench);
        addBoxCollider(bx, cz, 1.2, 5.3);
      }
      addTeacherDeskSet(cx, z2 - 2.0, 1);
      lootX = cx;
      lootZ = cz;
      spawnX = cx;
      spawnZ = cz - 2.5;
    } else if (style === 'satpam') {
      // Pos Piket & Satpam: Guard Desk + 3 CCTV Monitors + Key Rack + Guard Sofa
      addTeacherDeskSet(cx - 2.5, cz, 1);
      const cctvRack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.9), darkMetalMat);
      cctvRack.position.set(cx + 3.2, 0.425, z2 - 1.5);
      scene.add(cctvRack);
      addBoxCollider(cx + 3.2, z2 - 1.5, 2.9, 1.0);
      for (const mx of [-0.85, 0, 0.85]) {
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.44, 0.1), screenMat);
        mon.position.set(cx + 3.2 + mx, 1.12, z2 - 1.5);
        scene.add(mon);
      }
      const guardSofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.95), sofaMat);
      guardSofa.position.set(x2 - 2.0, 0.375, cz);
      scene.add(guardSofa);
      addBoxCollider(x2 - 2.0, cz, 2.7, 1.05);
      addClassroomBookshelf(cx - 3.5, z2 - 0.55, Math.PI);
      lootX = cx - 1.1;
      lootZ = cz;
      spawnX = cx + 1.5;
      spawnZ = cz;
    } else {
      addTeacherDeskSet(cx, cz, doorSide === 'west' ? -1 : 1);
      if (doorSide === 'north') {
        addClassroomBookshelf(cx - 3.5, z2 - 0.55, Math.PI);
        lootX = cx + 1.4;
        lootZ = cz;
        spawnX = cx + 3.2;
        spawnZ = cz;
      } else {
        addClassroomBookshelf(cx, z1 + 0.55, 0);
        lootX = cx + (doorSide === 'west' ? -1.4 : 1.4);
        lootZ = cz;
        spawnX = cx + (doorSide === 'west' ? -2.8 : 2.8);
        spawnZ = cz;
      }
    }

    // Balanced Dim Room Ceiling Lights (extra light for wide 28x40m halls!)
    const isLab = style === 'lab' || style === 'compLab' || style === 'sciLab';
    const lightColor = isLab ? 0x7dd3fc : style === 'uks' ? 0x99f6e4 : 0xfef3c7;
    if (d >= 30) {
      for (const lzOff of [-9, 9]) {
        const rLight = new THREE.PointLight(lightColor, 0, 24, 1.2);
        rLight.position.set(cx, wallH - 0.4, cz + lzOff);
        scene.add(rLight);
        interiorLights.push({ light: rLight, x: cx, z: cz + lzOff, baseIntensity: 3.0 });
      }
    } else {
      const rLight = new THREE.PointLight(lightColor, 0, 19, 1.25);
      rLight.position.set(cx, WALL_H - 0.4, cz);
      scene.add(rLight);
      interiorLights.push({ light: rLight, x: cx, z: cz, baseIntensity: 2.6 });
    }

    searchableHouses.push({
      id,
      name,
      x: lootX,
      z: lootZ,
      searched: false,
      loot: null,
    });
    interiorSpots.push({ x: spawnX, z: spawnZ, buildingName: name });
    housesMeta.push({ x: cx, z: cz, w, d, name, style, floorY: 0 });
  }

  // Place 14 Enterable School Rooms (no overlapping shared walls!)
  // Far-West Wing (x: -58..-36, doors face East into West Corridor x: -36..-30)
  addSchoolRoom({ id: 'sr_11a', name: 'Ruang Kelas XI-A', x1: -58, z1: -16, x2: -36, z2: -3, doorSide: 'east', style: 'classroom', buildWallW: false });
  addSchoolRoom({ id: 'sr_11b', name: 'Ruang Kelas XI-B', x1: -58, z1: -3, x2: -36, z2: 10, doorSide: 'east', style: 'classroom', buildWallW: false, buildWallN: false });
  addSchoolRoom({ id: 'sr_10a', name: 'Ruang Kelas X-A', x1: -58, z1: 16, x2: -36, z2: 34, doorSide: 'east', style: 'classroom', buildWallW: false });
  addSchoolRoom({ id: 'sr_locker_w', name: 'Ruang Loker Barat', x1: -58, z1: 40, x2: -36, z2: 54, doorSide: 'north', style: 'lockers', buildWallW: false, buildWallS: false });

  // Mid-West Wing (x: -30..-4, doors face East into Center Corridor x: -4..4)
  addSchoolRoom({ id: 'sr_iot_lab', name: 'Lab Komputer & IoT', x1: -30, z1: -16, x2: -4, z2: -3, doorSide: 'east', style: 'compLab' });
  addSchoolRoom({ id: 'sr_12a', name: 'Ruang Kelas XII-A', x1: -30, z1: -3, x2: -4, z2: 10, doorSide: 'east', style: 'classroom', buildWallN: false });
  addSchoolRoom({ id: 'sr_10b', name: 'Ruang Kelas X-B', x1: -30, z1: 16, x2: -4, z2: 34, doorSide: 'east', style: 'classroom' });

  // Mid-East Wing (x: 4..30, doors face West into Center Corridor x: -4..4)
  addSchoolRoom({ id: 'sr_ipa_lab', name: 'Laboratorium IPA', x1: 4, z1: -16, x2: 30, z2: -3, doorSide: 'west', style: 'sciLab' });
  addSchoolRoom({ id: 'sr_uks', name: 'Ruang UKS Sekolah', x1: 4, z1: -3, x2: 30, z2: 10, doorSide: 'west', style: 'uks', buildWallN: false });
  addSchoolRoom({ id: 'sr_osis', name: 'Ruang OSIS & Klub', x1: 4, z1: 16, x2: 30, z2: 34, doorSide: 'west', style: 'osis' });

  // Far-East Wing (x: 36..58, doors face West into East Corridor x: 30..36)
  addSchoolRoom({ id: 'sr_guru', name: 'Ruang Guru', x1: 36, z1: -16, x2: 58, z2: -3, doorSide: 'west', style: 'guru', buildWallE: false });
  addSchoolRoom({ id: 'sr_kepsek', name: 'Ruang Kepala Sekolah', x1: 36, z1: -3, x2: 58, z2: 10, doorSide: 'west', style: 'kepsek', buildWallE: false, buildWallN: false });
  addSchoolRoom({ id: 'sr_tu', name: 'Ruang Tata Usaha', x1: 36, z1: 16, x2: 58, z2: 34, doorSide: 'west', style: 'tu', buildWallE: false });
  addSchoolRoom({ id: 'sr_satpam', name: 'Pos Piket & Satpam', x1: 36, z1: 40, x2: 58, z2: 54, doorSide: 'north', style: 'satpam', buildWallE: false, buildWallS: false });

  // North Wing: Kantin (x: -58..-30, z: -62..-22), Aula Besar (x: -30..30, z: -62..-22), Perpustakaan (x: 30..58, z: -62..-22)
  addSchoolRoom({ id: 'sr_kantin', name: 'Kantin Sekolah', x1: -58, z1: -62, x2: -30, z2: -22, doorSide: 'south', style: 'canteen', wallH: 6.8, buildWallN: false, buildWallW: false, buildWallE: false });
  addSchoolRoom({ id: 'sr_perpus', name: 'Perpustakaan Sekolah', x1: 30, z1: -62, x2: 58, z2: -22, doorSide: 'south', style: 'library', wallH: 6.8, buildWallN: false, buildWallE: false, buildWallW: false });

  // Aula Besar / Gymnasium Walls (south wall has wide double-entry at x=0 into North Corridor!)
  addWallWithDoor(-30, -22, 30, -22, 0, 5.2, 6.8);
  addWallWithDoor(-30, -62, -30, -22, -42, 3.6, 6.8);
  addWallWithDoor(30, -62, 30, -22, -42, 3.6, 6.8);

  const gymFloor = new THREE.Mesh(new THREE.PlaneGeometry(59.4, 39.4), gymFloorMat);
  gymFloor.rotation.x = -Math.PI / 2;
  gymFloor.position.set(0, 0.01, -42);
  gymFloor.receiveShadow = true;
  scene.add(gymFloor);

  // Aula Stage, Podium, Speakers, Sound Mixer, Scoreboard, Bleachers & Basketball Hoops
  const stage = new THREE.Mesh(new THREE.BoxGeometry(24, 0.65, 6), woodMat);
  stage.position.set(0, 0.325, -58.5);
  scene.add(stage);
  addBoxCollider(0, -58.5, 24, 6);

  // Stage Steps
  for (const sx of [-9.5, 9.5]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 1.2), woodMat);
    step.position.set(sx, 0.16, -54.9);
    scene.add(step);
  }

  // Stage Curtain & Digital Scoreboard
  const curtainBack = new THREE.Mesh(
    new THREE.BoxGeometry(22, 4.8, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 })
  );
  curtainBack.position.set(0, 3.05, -61.3);
  const scoreboard = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 0.22), darkMetalMat);
  scoreboard.position.set(0, 5.1, -61.5);
  const scoreLed = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.0), redCrossMat);
  scoreLed.position.set(0, 5.1, -61.38);
  scene.add(curtainBack, scoreboard, scoreLed);

  // Wooden Podium with Microphone on Stage Center
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.8), woodMat);
  podiumBase.position.set(0, 0.65 + 0.575, -56.4);
  const podiumTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.95), lightWoodMat);
  podiumTop.position.set(0, 0.65 + 1.18, -56.4);
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), chromeMat);
  micStem.position.set(0, 0.65 + 1.38, -56.25);
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), darkMetalMat);
  micHead.position.set(0, 0.65 + 1.56, -56.2);
  scene.add(podiumBase, podiumTop, micStem, micHead);

  // Speaker Towers Flanking Stage & Sound Mixer Desk
  for (const spx of [-10.5, 10.5]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.95), darkMetalMat);
    spk.position.set(spx, 0.65 + 1.1, -57.2);
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 12), chromeMat);
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(spx, 0.65 + 0.75, -56.7);
    const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), chromeMat);
    tweeter.rotation.x = Math.PI / 2;
    tweeter.position.set(spx, 0.65 + 1.55, -56.7);
    scene.add(spk, woofer, tweeter);
  }
  const mixerDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.1), darkMetalMat);
  mixerDesk.position.set(-15.5, 0.45, -56.5);
  const mixerConsole = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.7), chromeMat);
  mixerConsole.position.set(-15.5, 0.96, -56.5);
  scene.add(mixerDesk, mixerConsole);
  addBoxCollider(-15.5, -56.5, 2.5, 1.2);

  // Side Bleacher Benches & Sports Equipment Rack
  for (const bx of [-22.5, 22.5]) {
    for (const bz of [-49, -35]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 6.2), lightWoodMat);
      bench.position.set(bx, 0.275, bz);
      scene.add(bench);
      addBoxCollider(bx, bz, 1.7, 6.3);
    }
  }
  const ballRack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.7), darkMetalMat);
  ballRack.position.set(15.5, 0.6, -56.5);
  scene.add(ballRack);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75 });
  for (const bx of [14.9, 15.5, 16.1]) {
    const bball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), ballMat);
    bball.position.set(bx, 1.38, -56.5);
    scene.add(bball);
  }
  addBoxCollider(15.5, -56.5, 2.3, 0.8);

  for (const hx of [-26, 26]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), darkMetalMat);
    pole.position.set(hx, 1.8, -42);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 1.8), plasterMat);
    board.position.set(hx + (hx < 0 ? 0.4 : -0.4), 3.3, -42);
    scene.add(pole, board);
    addBoxCollider(hx, -42, 0.8, 0.8);
  }

  housesMeta.push({ x: 0, z: -42, w: 60, d: 40, name: 'Aula Besar Sekolah', style: 'hall', floorY: 0 });
  housesMeta.push({ x: 0, z: 44, w: 60, d: 20, name: 'Lobi Utama Sekolah', style: 'hall', floorY: 0 });

  // Lobby Reception Desk, Waiting Area, Trophy Cabinets & Notice Board
  const lobbyDesk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.0, 1.2), woodMat);
  lobbyDesk.position.set(-14, 0.5, 46);
  const lobbyPc = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.1), screenMat);
  lobbyPc.position.set(-14, 1.22, 46);
  scene.add(lobbyDesk, lobbyPc);
  addChair(-14, 47.1, Math.PI, darkMetalMat);
  addBoxCollider(-14, 46, 5.3, 1.3);

  // Lobby Waiting Area (Sofa + Coffee Table) & Trophy Cases
  const waitSofa = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.0), sofaMat);
  waitSofa.position.set(14, 0.425, 48.5);
  const waitTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.9), woodMat);
  waitTable.position.set(14, 0.24, 46.5);
  scene.add(waitSofa, waitTable);
  addBoxCollider(14, 47.5, 4.3, 3.0);

  for (const tx of [-22, 22]) {
    const trophyCab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.7), woodMat);
    trophyCab.position.set(tx, 1.1, 53.0);
    const tGlass = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.8, 0.05), glassMat);
    tGlass.position.set(tx, 1.15, 52.62);
    const trophy = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.45, 10), goldMat);
    trophy.position.set(tx, 1.35, 53.0);
    scene.add(trophyCab, tGlass, trophy);
    addBoxCollider(tx, 53.0, 3.3, 0.8);
  }

  // Lobby Mading Board on South Wall
  const lobbyMading = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.7, 0.14), boardMat);
  lobbyMading.position.set(0, 2.1, 53.6);
  scene.add(lobbyMading);

  // Balanced Dim Ceiling Lights for Aula (60x40m) and Lobi Utama (60x20m)
  const largeHallLights = [
    { x: -16, y: 6.4, z: -33, intensity: 3.6, dist: 28 },
    { x: 16, y: 6.4, z: -33, intensity: 3.6, dist: 28 },
    { x: -16, y: 6.4, z: -51, intensity: 3.6, dist: 28 },
    { x: 16, y: 6.4, z: -51, intensity: 3.6, dist: 28 },
    { x: -16, y: WALL_H - 0.35, z: 44, intensity: 2.8, dist: 24 },
    { x: 16, y: WALL_H - 0.35, z: 44, intensity: 2.8, dist: 24 },
  ];
  for (const hl of largeHallLights) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.42), darkMetalMat);
    fixture.position.set(hl.x, hl.y + 0.15, hl.z);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.28), new THREE.MeshBasicMaterial({ color: 0xfef3c7, fog: false }));
    bulb.position.set(hl.x, hl.y + 0.06, hl.z);
    const pt = new THREE.PointLight(0xfef3c7, 0, hl.dist, 1.15);
    pt.position.set(hl.x, hl.y - 0.2, hl.z);
    scene.add(fixture, bulb, pt);
    interiorLights.push({ light: pt, x: hl.x, z: hl.z, baseIntensity: hl.intensity });
  }

  // School Corridor Lockers along Center & Cross Corridors (clear of doorways!)
  for (const lx of [-3.6, 3.6]) {
    for (const lz of [20, 30, 8, -14]) {
      const locker = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.0, 2.2), lockerMat);
      locker.position.set(lx, 1.0, lz);
      scene.add(locker);
      addBoxCollider(lx, lz, 0.6, 2.25);
    }
  }

  // Corridor Emergency Lights (Safe Relight Points!)
  const corridorLights = [
    { id: 'sc_lobby', name: 'Lampu Lobi Utama', x: 0, z: 37 },
    { id: 'sc_mid_c', name: 'Lampu Koridor Tengah', x: 0, z: 13 },
    { id: 'sc_north_c', name: 'Lampu Koridor Utara', x: 0, z: -19 },
    { id: 'sc_aula', name: 'Lampu Tengah Aula', x: 0, z: -42 },
    { id: 'sc_west_s', name: 'Lampu Koridor Barat Selatan', x: -33, z: 24 },
    { id: 'sc_west_n', name: 'Lampu Koridor Barat Utara', x: -33, z: -8 },
    { id: 'sc_east_s', name: 'Lampu Koridor Timur Selatan', x: 33, z: 24 },
    { id: 'sc_east_n', name: 'Lampu Koridor Timur Utara', x: 33, z: -8 },
    { id: 'sc_kantin', name: 'Lampu Pintu Kantin', x: -44, z: -19 },
    { id: 'sc_perpus', name: 'Lampu Pintu Perpustakaan', x: 44, z: -19 },
  ];

  const flickerTubes = [];
  for (const cl of corridorLights) {
    const mountY = cl.id === 'sc_aula' ? 6.65 : WALL_H - 0.12;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.36), darkMetalMat);
    housing.position.set(cl.x, mountY, cl.z);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffcc66, fog: false });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.24), coreMat);
    tube.position.set(cl.x, mountY - 0.08, cl.z);
    const sLight = new THREE.PointLight(0xffd27d, 5.0, cl.id === 'sc_aula' ? 24 : 16, 1.35);
    sLight.position.set(cl.x, mountY - 0.35, cl.z);
    scene.add(housing, tube, sLight);

    houseLanterns.push({
      id: cl.id,
      name: cl.name,
      x: cl.x,
      z: cl.z,
      light: sLight,
      coreMat,
      baseIntensity: 5.0,
      lit: true,
      cooldown: 0,
    });
    flickerTubes.push({ tube, phase: rand() * Math.PI * 2 });
  }

  // Subtle Floating Dust Motes inside School Corridors
  const mistSprites = [];
  for (let i = 0; i < 14; i++) {
    const mMat = new THREE.SpriteMaterial({
      map: tex.mistSprite,
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mMat);
    const mx = (rand() - 0.5) * 90;
    const mz = -50 + rand() * 94;
    sp.position.set(mx, 1.2 + rand() * 1.4, mz);
    const sz = 7 + rand() * 6;
    sp.scale.set(sz, sz * 0.4, 1);
    scene.add(sp);
    mistSprites.push({ sprite: sp, baseX: mx, phase: rand() * Math.PI * 2, speed: 0.16 + rand() * 0.2 });
  }

  // Corridor Ghost Spawn Zones (away from player spawn (0, 42))
  const outdoorZones = [
    { x: 0, z: -42 }, // Aula
    { x: -16, z: -38 }, // Aula West
    { x: 16, z: -38 }, // Aula East
    { x: 0, z: -19 }, // Koridor Utara
    { x: -33, z: 13 }, // Persimpangan Barat
    { x: 33, z: 13 }, // Persimpangan Timur
    { x: 0, z: 13 }, // Koridor Tengah
    { x: -33, z: -19 }, // Barat Utara
    { x: 33, z: -19 }, // Timur Utara
    { x: -44, z: -38 }, // Kantin
  ];

  return {
    mapId: 'school',
    bounds: SCHOOL_BOUNDS,
    hasRiver: false,
    terrainHeightAt: schoolTerrainHeightAt,
    colliders,
    housesMeta,
    houseLanterns,
    interiorLights,
    searchableHouses,
    interiorSpots,
    outdoorZones,
    mistSprites,
    fireflies: [],
    bridges: [],
    ambient,
    moonLight,
    skyUniforms: null,
    skyGroup: null,
    litLighting: { ambient: 0.24, moon: 0.14, env: 0.14 },
    darkLighting: { ambient: 0.04, moon: 0.02, env: 0.03 },
    update(dt, tSec) {
      for (const ft of flickerTubes) {
        const s = Math.sin(tSec * 28 + ft.phase);
        ft.tube.visible = s > -0.88;
      }
    },
  };
}
