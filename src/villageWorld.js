import * as THREE from 'three';
import { createHorrorGhostTextures } from './ghostTextures.js';
import { createHDTexturePack } from './hdTextures.js';

let cachedGhostTextures = null;
function getGhostTextures() {
  if (!cachedGhostTextures) {
    cachedGhostTextures = createHorrorGhostTextures();
  }
  return cachedGhostTextures;
}

export const VILLAGE_BOUNDS = 108;

function mulberry32(seed) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function terrainHeightAt(x, z) {
  // Subtle natural shoreline meander outside bridge/road crossings
  const mainBridgeMask =
    Math.min(1, Math.abs(x) / 9) *
    Math.min(1, Math.abs(x + 52) / 9) *
    Math.min(1, Math.abs(x - 52) / 9) *
    Math.min(1, Math.abs(x - 34) / 9);
  const branchBridgeMask =
    Math.min(1, Math.abs(z - 18) / 9) *
    Math.min(1, Math.abs(z - 64) / 9) *
    Math.min(1, Math.max(0, z + 5) / 8);

  const mainCenterZ = -12 + (Math.sin(x * 0.085) * 0.55 + Math.cos(x * 0.19) * 0.25) * mainBridgeMask;
  const branchCenterX = 34 + (Math.sin(z * 0.09) * 0.5 + Math.cos(z * 0.21) * 0.22) * branchBridgeMask;

  const distMain = Math.abs(z - mainCenterZ);
  const distBranch = z >= -12 ? Math.abs(x - branchCenterX) : 999;

  let riverDepth = 0;
  if (distMain < 6.4) {
    const t = Math.max(0, Math.min(1, (distMain - 2.6) / 3.8));
    riverDepth = Math.min(riverDepth, -1.18 * (1 - t * t * (3 - 2 * t)));
  }
  if (distBranch < 5.2) {
    const t = Math.max(0, Math.min(1, (distBranch - 1.9) / 3.3));
    riverDepth = Math.min(riverDepth, -1.12 * (1 - t * t * (3 - 2 * t)));
  }
  if (riverDepth < -0.01) return riverDepth;

  const nearRoad = Math.abs(x) < 7 || Math.abs(z - 18) < 7 || Math.abs(z + 46) < 5.5;
  if (nearRoad) return 0;
  return Math.sin(x * 0.055) * Math.cos(z * 0.055) * 0.24;
}

export function buildHauntedVillage(scene) {
  const tex = createHDTexturePack();
  const colliders = [];
  const houseLanterns = [];
  const interiorLights = [];
  const housesMeta = [];
  const searchableHouses = []; // Interior loot points inside houses, Hospital, Balai Desa, etc.
  const interiorSpots = []; // Valid indoor spawn points for ghosts!
  const rand = mulberry32(20261206);

  const grassUniforms = { uTime: { value: 0 } };
  const waterUniforms = { uTime: { value: 0 } };
  const moonDirVec = new THREE.Vector3(-95, 95, -95).normalize();
  const skyUniforms = {
    uTime: { value: 0 },
    uMoonDir: { value: moonDirVec },
    topColor: { value: new THREE.Color(0x02040a) },
    midColor: { value: new THREE.Color(0x070f22) },
    horizonColor: { value: new THREE.Color(0x132038) },
  };

  scene.background = new THREE.Color(0x040712);
  scene.fog = new THREE.FogExp2(0x070b18, 0.0135);

  // Photorealistic Procedural Night Sky Group (follows player XZ so sky never clips)
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);

  const skyGeo = new THREE.SphereGeometry(560, 64, 40);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vSkyDir;
      void main() {
        vSkyDir = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uMoonDir;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vSkyDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vSkyDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // 3-stop realistic atmospheric night sky gradient
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));

        // Atmospheric moon scattering glow
        float moonDot = max(dot(dir, uMoonDir), 0.0);
        col += vec3(0.18, 0.28, 0.48) * pow(moonDot, 6.0) * 0.55;
        col += vec3(0.45, 0.62, 0.90) * pow(moonDot, 42.0) * 0.4;

        // Subtle Milky Way stardust band across upper dome
        float band = exp(-pow((dir.x * 0.7 - dir.z * 0.5 + 0.15) * 3.2, 2.0)) * smoothstep(0.12, 0.65, h);
        float dust = fbm(dir.xz * 7.0 + vec2(1.3, 4.7));
        col += vec3(0.06, 0.09, 0.16) * band * dust;

        // Drifting multi-layered realistic night clouds (projected onto sky dome)
        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22);
          float c1 = fbm(cloudUv * 1.35 + vec2(uTime * 0.014, uTime * 0.006));
          float c2 = fbm(cloudUv * 2.8 - vec2(uTime * 0.022, 0.0));
          float cloudDensity = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.35);
          float horizonFade = smoothstep(0.02, 0.24, dir.y);

          // Silver-lit cloud edges near moon vs dark stormy cloud cores
          vec3 cloudDark = vec3(0.025, 0.035, 0.06);
          vec3 cloudLit = vec3(0.24, 0.33, 0.52) * (0.35 + pow(moonDot, 3.0) * 1.4);
          vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.35, 0.85, 1.0 - c2));
          col = mix(col, cloudCol, cloudDensity * horizonFade * 0.78);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -3;
  skyGroup.add(skyMesh);

  const ambient = new THREE.AmbientLight(0x4a6494, 0.72);
  scene.add(ambient);

  const moonLight = new THREE.DirectionalLight(0xa3c6ff, 1.35);
  moonLight.position.set(-60, 92, -55);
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

  // Cratered Realistic Full Moon (scaled at infinite-horizon distance inside skyGroup)
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(18, 40, 40),
    new THREE.MeshBasicMaterial({ map: tex.moonTex, color: 0xeaf4ff, fog: false })
  );
  moon.position.set(-240, 240, -240);
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -1;
  skyGroup.add(moon);

  // Atmospheric Moon Corona Halo
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.mistSprite,
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.copy(moon.position);
  moonHalo.scale.set(112, 112, 1);
  moonHalo.renderOrder = -1;
  skyGroup.add(moonHalo);

  // Soft Glowing Varied Starfield (Additive soft sprites instead of hard square dots)
  const starPos = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.46;
    const r = 500;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      map: tex.starSprite,
      color: 0xe0f2fe,
      size: 3.4,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  starPoints.renderOrder = -2;
  skyGroup.add(starPoints);

  // Full PBR Materials with Normal Maps & Roughness Maps
  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.grass,
    normalMap: tex.grassNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.9,
    vertexColors: true,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, normalMap: tex.stoneNormal, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, normalMap: tex.woodNormal, normalScale: new THREE.Vector2(1.25, 1.25), roughness: 0.78 });
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkNormal, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.roof, normalMap: tex.roofNormal, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.84 });
  const foliageMat = new THREE.MeshStandardMaterial({ map: tex.foliage, normalMap: tex.foliageNormal, normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.86 });
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.road,
    normalMap: tex.roadNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: tex.roadRoughness,
    roughness: 1.0,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88 });
  const hospitalFloorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
  const redCrossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9, side: THREE.DoubleSide });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.35 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.88 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x581c22, roughness: 0.95 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.38 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xa18867, roughness: 0.94 });
  const bottleMats = [0x92400e, 0x38bdf8, 0x22c55e, 0xf8fafc, 0xef4444].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })
  );
  const bookMats = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xb45309, 0x6d28d9].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 })
  );
  const winMat = new THREE.MeshStandardMaterial({
    map: tex.windowGlow,
    emissive: 0xf59e0b,
    emissiveMap: tex.windowGlow,
    emissiveIntensity: 0.9,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f242d, metalness: 0.75, roughness: 0.35 });
  const darkVoidMat = new THREE.MeshBasicMaterial({ color: 0x050508 });

  // Photorealistic Flowing Night River Material (caustic shimmer, shoreline foam & sky reflection)
  const waterMat = new THREE.MeshStandardMaterial({
    map: tex.water,
    normalMap: tex.waterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x226885,
    roughness: 0.18,
    metalness: 0.14,
    envMapIntensity: 1.55,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\nvarying vec3 vWaterWPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave1 = sin(position.x * 0.65 + position.y * 0.35 + uTime * 2.1) * 0.032;
       float wave2 = cos(position.y * 0.85 - position.x * 0.3 + uTime * 1.65) * 0.024;
       transformed.z += wave1 + wave2;
       vWaterWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );

    shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vWaterWPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       vec2 wp = vWaterWPos.xz;
       float c1 = sin(wp.x * 2.1 + uTime * 1.7 + sin(wp.y * 1.6 - uTime * 1.2));
       float c2 = cos(wp.y * 2.3 - uTime * 1.45 + cos(wp.x * 1.8 + uTime * 1.35));
       float riverCaustic = pow(max(0.0, (c1 * c2 + 1.0) * 0.5), 3.0);
       diffuseColor.rgb += vec3(0.06, 0.18, 0.25) * riverCaustic;

       float mZ = -12.0 + sin(wp.x * 0.085) * 0.45;
       float bX = 34.0 + sin(wp.y * 0.09) * 0.4;
       float dMain = abs(wp.y - mZ) / 6.0;
       float dBranch = wp.y >= -12.0 ? abs(wp.x - bX) / 4.8 : 9.0;
       float bankDist = min(dMain, dBranch);

       // Subtle frothy organic shoreline ripples & shallow-water alpha fade
       float edgeRipple = sin(wp.x * 3.8 + wp.y * 3.4 - uTime * 2.6) * 0.5 + 0.5;
       float foamMask = smoothstep(0.68, 0.90, bankDist) * smoothstep(0.98, 0.82, bankDist) * edgeRipple;
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.66, 0.72), foamMask * 0.48);
       diffuseColor.a = mix(0.24, 0.84, smoothstep(0.96, 0.40, bankDist));`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float g1 = sin(vWaterWPos.x * 3.1 + vWaterWPos.z * 2.4 + uTime * 2.7);
       float g2 = cos(vWaterWPos.x * 4.7 - vWaterWPos.z * 3.9 - uTime * 3.1);
       float glint = pow(max(0.0, g1 * g2), 8.0);
       totalEmissiveRadiance += vec3(0.22, 0.36, 0.48) * glint * 0.5 + vec3(0.04, 0.11, 0.16) * riverCaustic;`
    );
  };

  function addBoxCollider(cx, cz, w, d) {
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  }

  // Helper to transform local box collider into world axis-aligned box collider
  function addLocalCollider(originX, originZ, rotY, lx, lz, lw, ld) {
    const p = new THREE.Vector3(lx, 0, lz);
    p.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(originX + p.x, originZ + p.z, rot90 ? ld : lw, rot90 ? lw : ld);
  }

  // Terrain Mesh with High-Res Meandering Riverbeds & Mud-to-Grass Shoreline Vertex Colors
  const groundGeo = new THREE.PlaneGeometry(280, 280, 192, 192);
  const posAttr = groundGeo.attributes.position;
  const gColors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const gx = posAttr.getX(i);
    const wz = -posAttr.getY(i);
    const h = terrainHeightAt(gx, wz);
    posAttr.setZ(i, h);

    let r = 1.0;
    let g = 1.0;
    let b = 1.0;
    if (h < 0) {
      if (h > -0.24) {
        // Damp mossy mudbank transition along shallow shoreline
        const k = Math.min(1, -h / 0.24);
        r = THREE.MathUtils.lerp(1.0, 0.55, k);
        g = THREE.MathUtils.lerp(1.0, 0.42, k);
        b = THREE.MathUtils.lerp(1.0, 0.3, k);
      } else {
        // Submerged sandy/pebble riverbed visible through clear shallow water
        const k = Math.min(1, (-h - 0.24) / 0.9);
        r = THREE.MathUtils.lerp(0.55, 0.28, k);
        g = THREE.MathUtils.lerp(0.42, 0.32, k);
        b = THREE.MathUtils.lerp(0.3, 0.28, k);
      }
    }
    gColors[i * 3] = r;
    gColors[i * 3 + 1] = g;
    gColors[i * 3 + 2] = b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Village Dirt Roads (non-overlapping segments with isotropic 1:1 world-meter UV scale)
  function addRoadStrip(cx, cz, w, d) {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    const tileScale = 1 / 5.5;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * w * tileScale, uv.getY(i) * d * tileScale);
    }
    const r = new THREE.Mesh(geo, roadMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(cx, 0.035, cz);
    r.receiveShadow = true;
    scene.add(r);
  }
  addRoadStrip(0, 50.9, 6.4, 112.2);     // South N-S road (z = -5.2 to 107)
  addRoadStrip(0, -62.9, 6.4, 88.2);     // North N-S road (z = -107 to -18.8)
  addRoadStrip(-53.6, 18, 100.8, 6.4);   // West E-W road (x = -104 to -3.2)
  addRoadStrip(15.7, 18, 25.0, 6.4);     // Central-East E-W road (x = 3.2 to 28.2)
  addRoadStrip(73.4, 18, 67.2, 6.4);     // East E-W road after branch bridge (x = 39.8 to 107)
  addRoadStrip(-41.6, -46, 76.8, 5.2);   // North loop E-W West (x = -80 to -3.2)
  addRoadStrip(41.6, -46, 76.8, 5.2);    // North loop E-W East (x = 3.2 to 80)

  // ============================================================================
  // SEAMLESS SUNKEN 3D RIVERS (Non-overlapping segments, isotropic world-meter UVs)
  // ============================================================================
  const waterY = -0.18;
  function addRiverWaterStrip(cx, cz, w, d, segX, segY) {
    const geo = new THREE.PlaneGeometry(w, d, segX, segY);
    const uv = geo.attributes.uv;
    const tileScale = 1 / 6.5;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * w * tileScale, uv.getY(i) * d * tileScale);
    }
    const mesh = new THREE.Mesh(geo, waterMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, waterY, cz);
    scene.add(mesh);
    return mesh;
  }

  // Main E-W river (z = -19.5 to -4.5) + South Branch starting cleanly at z = -4.5 to +112
  addRiverWaterStrip(0, -12, 240, 15.0, 84, 10);
  addRiverWaterStrip(34, 53.75, 12.6, 116.5, 10, 56);

  // River Colliders (broken cleanly at the 5 bridges)
  addBoxCollider(-83, -12, 54, 10.2);
  addBoxCollider(-26, -12, 44, 10.2);
  addBoxCollider(26, -12, 44, 10.2);
  addBoxCollider(83, -12, 54, 10.2);

  addBoxCollider(34, 3.8, 7.6, 21.5);
  addBoxCollider(34, 41, 7.6, 39);
  addBoxCollider(34, 88, 7.6, 41);

  // Smooth Wet Riverbank Rocks & Submerged Riverbed Stones
  const wetStoneMat = new THREE.MeshStandardMaterial({
    map: tex.stone,
    normalMap: tex.stoneNormal,
    color: 0x5c6662,
    roughness: 0.42,
    metalness: 0.08,
  });
  for (let i = 0; i < 84; i++) {
    const alongMain = i < 54;
    const isSubmerged = i % 3 === 0;
    const rx = alongMain
      ? (rand() - 0.5) * 204
      : 34 + (isSubmerged ? (rand() - 0.5) * 4.5 : (rand() > 0.5 ? 1 : -1) * (4.3 + rand() * 1.2));
    const rz = alongMain
      ? -12 + (isSubmerged ? (rand() - 0.5) * 5.2 : (rand() > 0.5 ? 1 : -1) * (5.2 + rand() * 1.2))
      : -4 + rand() * 106;
    if (alongMain && (Math.abs(rx) < 6.5 || Math.abs(rx + 52) < 6.5 || Math.abs(rx - 52) < 6.5 || Math.abs(rx - 34) < 7.2)) continue;
    if (!alongMain && (Math.abs(rz - 18) < 6.5 || Math.abs(rz - 64) < 6.5)) continue;

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + rand() * 0.48, 1), wetStoneMat);
    const groundY = terrainHeightAt(rx, rz);
    rock.position.set(rx, groundY + 0.05, rz);
    rock.scale.set(1.3 + rand() * 0.4, 0.52 + rand() * 0.25, 1.0 + rand() * 0.4);
    rock.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
    scene.add(rock);
  }

  // Tall Riverside Reeds & Cattail Clusters along Muddy Banks
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x2f4d28, roughness: 0.85, side: THREE.DoubleSide });
  const cattailMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.92 });
  for (let i = 0; i < 72; i++) {
    const alongMain = i < 46;
    const sideSign = rand() > 0.5 ? 1 : -1;
    const rx = alongMain ? (rand() - 0.5) * 202 : 34 + sideSign * (4.1 + rand() * 1.1);
    const rz = alongMain ? -12 + sideSign * (5.1 + rand() * 1.2) : -3 + rand() * 104;
    if (alongMain && (Math.abs(rx) < 7 || Math.abs(rx + 52) < 7 || Math.abs(rx - 52) < 7 || Math.abs(rx - 34) < 7.5)) continue;
    if (!alongMain && (Math.abs(rz - 18) < 7 || Math.abs(rz - 64) < 7)) continue;

    const clump = new THREE.Group();
    clump.position.set(rx, terrainHeightAt(rx, rz), rz);
    const stalkCount = 3 + Math.floor(rand() * 4);
    for (let s = 0; s < stalkCount; s++) {
      const h = 0.85 + rand() * 0.75;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, h, 5), reedMat);
      stalk.position.set((rand() - 0.5) * 0.35, h * 0.5, (rand() - 0.5) * 0.35);
      stalk.rotation.set((rand() - 0.5) * 0.26, 0, (rand() - 0.5) * 0.26);
      clump.add(stalk);
      if (s === 0 && rand() > 0.35) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.18, 6), cattailMat);
        tip.position.y = h * 0.42;
        stalk.add(tip);
      }
    }
    scene.add(clump);
  }

  // Floating Water Lily Pads & Lotus Buds near Calm Riverbanks
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x244f28, roughness: 0.68, side: THREE.DoubleSide });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf4a8b8, roughness: 0.5 });
  for (let i = 0; i < 36; i++) {
    const alongMain = i < 22;
    const sideSign = rand() > 0.5 ? 1 : -1;
    const lx = alongMain ? (rand() - 0.5) * 188 : 34 + sideSign * (2.6 + rand() * 1.2);
    const lz = alongMain ? -12 + sideSign * (3.1 + rand() * 1.4) : -1 + rand() * 98;
    if (alongMain && (Math.abs(lx) < 7.5 || Math.abs(lx + 52) < 7.5 || Math.abs(lx - 52) < 7.5 || Math.abs(lx - 34) < 7.5)) continue;
    if (!alongMain && (Math.abs(lz - 18) < 7.5 || Math.abs(lz - 64) < 7.5)) continue;

    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.24 + rand() * 0.16, 16, 0.25, Math.PI * 1.85), lilyMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rand() * Math.PI * 2;
    pad.position.set(lx, waterY + 0.02, lz);
    scene.add(pad);
    if (rand() > 0.72) {
      const bud = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 7), lotusMat);
      bud.position.set(lx + 0.04, waterY + 0.07, lz);
      scene.add(bud);
    }
  }

  // ============================================================================
  // SWIMMING 3D RIVER FISH SCHOOLS & SURFACE RIPPLE RINGS
  // ============================================================================
  const riverFish = [];
  const waterRings = [];
  const fishPalettes = [
    { body: 0xea6a18, belly: 0xfbbf24, fin: 0xd97706, emissive: 0x3b1804 }, // Ikan Mas / Carp
    { body: 0x94a3b8, belly: 0xe2e8f0, fin: 0x64748b, emissive: 0x0f172a }, // Silver River Tawes
    { body: 0xf1f5f9, belly: 0xdc2626, fin: 0xb91c1c, emissive: 0x1f0a0a }, // Spotted Koi
  ];

  function createRiverFishMesh(paletteIdx = 0, scaleMul = 1.0) {
    const pal = fishPalettes[paletteIdx % fishPalettes.length];
    const fishGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: pal.body,
      emissive: pal.emissive,
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.22,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: pal.fin,
      roughness: 0.35,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: pal.belly,
      roughness: 0.28,
      metalness: 0.15,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

    // Streamlined tapered fish body oriented swimming forward along +Z
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), bodyMat);
    body.scale.set(0.56, 0.88, 2.25);
    fishGroup.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bellyMat);
    belly.scale.set(0.5, 0.55, 1.65);
    belly.position.set(0, -0.032, 0.02);
    fishGroup.add(belly);

    // Eyes on snout
    for (const ex of [-0.042, 0.042]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), eyeMat);
      eye.position.set(ex, 0.025, 0.16);
      fishGroup.add(eye);
    }

    // Dorsal ridge fin
    const dorsalGeo = new THREE.BufferGeometry();
    dorsalGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0.07, 0.06, 0, 0.16, -0.04, 0, 0.06, -0.14]), 3)
    );
    dorsalGeo.computeVertexNormals();
    fishGroup.add(new THREE.Mesh(dorsalGeo, finMat));

    // Pectoral side fins
    const finL = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.06), finMat);
    finL.position.set(-0.06, -0.025, 0.06);
    finL.rotation.set(0.4, 0.45, -0.35);
    const finR = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.06), finMat);
    finR.position.set(0.06, -0.025, 0.06);
    finR.rotation.set(0.4, -0.45, 0.35);
    fishGroup.add(finL, finR);

    // Forked Caudal Tail Fin attached to pivot at tail base
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.22);
    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          0, 0, 0,   0, 0.105, -0.16,   0, 0.015, -0.09,
          0, 0, 0,   0, 0.015, -0.09,   0, -0.105, -0.16,
        ]),
        3
      )
    );
    tailGeo.computeVertexNormals();
    tailPivot.add(new THREE.Mesh(tailGeo, finMat));
    fishGroup.add(tailPivot);

    fishGroup.scale.setScalar(scaleMul);
    return { fishGroup, tailPivot, finL, finR };
  }

  // Spawn 32 Fish Patrols in Both Rivers (concentrated around bridges so players spot them easily!)
  const fishSpots = [
    // Near Main Center Bridge (x=0, z=-12)
    ...Array.from({ length: 7 }, (_, i) => ({ axis: 'x', min: -16, max: 16, lane: -12 + (i - 3) * 0.9 })),
    // Near West & East Main Bridges (x=-52 & x=52)
    ...Array.from({ length: 4 }, (_, i) => ({ axis: 'x', min: -64, max: -40, lane: -12 + (i - 1.5) * 1.1 })),
    ...Array.from({ length: 4 }, (_, i) => ({ axis: 'x', min: 40, max: 64, lane: -12 + (i - 1.5) * 1.1 })),
    // General Main River
    ...Array.from({ length: 5 }, (_, i) => ({ axis: 'x', min: -85, max: 85, lane: -12 + (i - 2) * 1.1 })),
    // Near Branch Bridge 1 (x=34, z=18)
    ...Array.from({ length: 6 }, (_, i) => ({ axis: 'z', min: 2, max: 34, lane: 34 + (i - 2.5) * 0.85 })),
    // Near Branch Bridge 2 (x=34, z=64)
    ...Array.from({ length: 6 }, (_, i) => ({ axis: 'z', min: 48, max: 82, lane: 34 + (i - 2.5) * 0.85 })),
  ];

  fishSpots.forEach((spot, idx) => {
    const { fishGroup, tailPivot, finL, finR } = createRiverFishMesh(idx, 1.05 + rand() * 0.45);
    const startT = rand();
    const posAlong = THREE.MathUtils.lerp(spot.min, spot.max, startT);
    const baseY = waterY - 0.14 - rand() * 0.24; // Visible just under clear shimmering water!
    if (spot.axis === 'x') {
      fishGroup.position.set(posAlong, baseY, spot.lane);
    } else {
      fishGroup.position.set(spot.lane, baseY, posAlong);
    }
    scene.add(fishGroup);

    riverFish.push({
      mesh: fishGroup,
      tail: tailPivot,
      finL,
      finR,
      axis: spot.axis,
      minPos: spot.min,
      maxPos: spot.max,
      laneBase: spot.lane,
      posAlong,
      baseY,
      dir: rand() > 0.5 ? 1 : -1,
      speed: 1.0 + rand() * 1.15,
      phase: rand() * Math.PI * 2,
    });
  });

  // Expanding Surface Ripple Rings (when fish swim near surface near bridges)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 6; i++) {
    const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.23, 24), ringMat.clone());
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(0, waterY + 0.035, -12);
    scene.add(rMesh);
    waterRings.push({
      mesh: rMesh,
      fishIdx: i * 5,
      age: rand(),
    });
  }

  // Low, Grounded Arched Wooden Bridges with Stone Abutments flush to the roads!
  const bridges = [];
  function buildArchedBridge(bx, bz, horizontal = false, length = 14.4, width = 6.4) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    if (horizontal) bg.rotation.y = Math.PI / 2;

    // Solid Stone Abutment Piers at both ends anchored deep into the riverbank
    for (const endZ of [-length / 2 + 0.45, length / 2 - 0.45]) {
      const abutment = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 1.4, 1.6), stoneMat);
      abutment.position.set(0, -0.66, endZ);
      abutment.castShadow = true;
      abutment.receiveShadow = true;
      bg.add(abutment);
    }

    // Gentle low arch deck (starts flush at y=0.04m on the road, crests at +0.26m)
    const segs = 9;
    const segLen = length / segs;
    for (let i = 0; i < segs; i++) {
      const zOff = -length / 2 + segLen * (i + 0.5);
      const arch = Math.cos((zOff / (length / 2)) * (Math.PI / 2)) * 0.22;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, segLen + 0.08), woodMat);
      plank.position.set(0, -0.02 + arch, zOff);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bg.add(plank);
    }

    // Structural wooden under-beams + low handrails & pilings anchored into riverbed
    for (const sx of [-width / 2 + 0.25, width / 2 - 0.25]) {
      const underBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, length - 0.4), barkMat);
      underBeam.position.set(sx, -0.04, 0);
      bg.add(underBeam);

      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, length, 8), woodMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 0.96, 0);
      bg.add(rail);

      for (const pz of [-length / 2 + 0.5, -length * 0.17, length * 0.17, length / 2 - 0.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.3, 10), barkMat);
        post.position.set(sx, -0.05, pz);
        post.castShadow = true;
        bg.add(post);
      }
    }

    scene.add(bg);
    bridges.push({ x: bx, z: bz, horizontal, length, width });

    if (!horizontal) {
      addBoxCollider(bx - width / 2 + 0.2, bz, 0.5, length);
      addBoxCollider(bx + width / 2 - 0.2, bz, 0.5, length);
    } else {
      addBoxCollider(bx, bz - width / 2 + 0.2, length, 0.5);
      addBoxCollider(bx, bz + width / 2 - 0.2, length, 0.5);
    }
  }

  buildArchedBridge(0, -12, false, 14.4, 6.6);
  buildArchedBridge(-52, -12, false, 14.4, 6.2);
  buildArchedBridge(52, -12, false, 14.4, 6.2);
  buildArchedBridge(34, 18, true, 12.0, 6.4);
  buildArchedBridge(34, 64, true, 12.0, 6.2);

  // ============================================================================
  // HELPER: ENTERABLE BUILDING WITH REAL INTERIOR ROOMS, WALL COLLIDERS & PROPS
  // ============================================================================
  function createGabledRoof(w, d, roofHeight) {
    const hw = w / 2 + 0.6;
    const hd = d / 2 + 0.6;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(0, roofHeight);
    shape.lineTo(hw, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: hd * 2, bevelEnabled: false });
    geo.translate(0, 0, -hd);
    return geo;
  }

  function addEnterableHouse({ id, name, x, z, rot, w, d, wallH = 3.2, hasLantern = false, style = 'cottage' }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;

    const wallMat = style === 'hospital' ? plasterMat : woodMat;
    const floorMat = style === 'hospital' ? hospitalFloorMat : woodMat;
    const doorW = style === 'cottage' ? 2.4 : 3.2;
    const doorH = 2.55;
    const wallT = 0.34;

    // Raised Interior Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), floorMat);
    floor.position.y = 0.14;
    floor.receiveShadow = true;
    g.add(floor);

    // Front Porch Entry Ramp/Step
    const step = new THREE.Mesh(new THREE.BoxGeometry(doorW + 1.2, 0.2, 1.3), stoneMat);
    step.position.set(0, 0.1, d / 2 + 0.65);
    step.receiveShadow = true;
    g.add(step);

    // Back Wall (solid)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, wallT), wallMat);
    backWall.position.set(0, 0.28 + wallH / 2, -d / 2 + wallT / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    g.add(backWall);
    addLocalCollider(x, z, rot, 0, -d / 2 + wallT / 2, w, wallT);

    // Left & Right Side Walls
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, d), wallMat);
    leftWall.position.set(-w / 2 + wallT / 2, 0.28 + wallH / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    g.add(leftWall);
    addLocalCollider(x, z, rot, -w / 2 + wallT / 2, 0, wallT, d);

    const rightWall = leftWall.clone();
    rightWall.position.x = w / 2 - wallT / 2;
    g.add(rightWall);
    addLocalCollider(x, z, rot, w / 2 - wallT / 2, 0, wallT, d);

    // Front Wall Split Around Open Doorway (so you walk right inside!)
    const segW = (w - doorW) / 2;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, wallT), wallMat);
    frontL.position.set(-doorW / 2 - segW / 2, 0.28 + wallH / 2, d / 2 - wallT / 2);
    frontL.castShadow = true;
    frontL.receiveShadow = true;
    g.add(frontL);
    addLocalCollider(x, z, rot, -doorW / 2 - segW / 2, d / 2 - wallT / 2, segW, wallT);

    const frontR = frontL.clone();
    frontR.position.x = doorW / 2 + segW / 2;
    g.add(frontR);
    addLocalCollider(x, z, rot, doorW / 2 + segW / 2, d / 2 - wallT / 2, segW, wallT);

    // Lintel above doorway
    const lintelH = wallH - doorH;
    if (lintelH > 0.1) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, lintelH, wallT), wallMat);
      lintel.position.set(0, 0.28 + doorH + lintelH / 2, d / 2 - wallT / 2);
      g.add(lintel);
    }

    // Door Frame Trim
    for (const sx of [-doorW / 2, doorW / 2]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorH, wallT + 0.12), barkMat);
      jamb.position.set(sx, 0.28 + doorH / 2, d / 2 - wallT / 2);
      g.add(jamb);
    }

    // Corner Columns
    for (const cx of [-w / 2, w / 2]) {
      for (const cz of [-d / 2, d / 2]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, wallH + 0.2, 10), barkMat);
        col.position.set(cx, 0.28 + wallH / 2, cz);
        col.castShadow = true;
        g.add(col);
      }
    }

    // Sloped Roof + Chimney (for cottages)
    const roofH = style === 'hall' ? 2.8 : style === 'hospital' ? 2.4 : 2.2;
    const roofMesh = new THREE.Mesh(createGabledRoof(w, d, roofH), roofMat);
    roofMesh.position.y = 0.28 + wallH - 0.05;
    roofMesh.castShadow = true;
    g.add(roofMesh);

    // Glowing Windows on Exterior Sides & Front
    for (const wx of [-w * 0.34, w * 0.34]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), winMat);
      win.position.set(wx, 2.0, d / 2 + 0.03);
      g.add(win);
    }

    // Interior Dim Warm Light (dynamically culled by distance for high FPS!)
    const baseInteriorIntensity = style === 'hospital' ? 9 : 6;
    const interiorGlow = new THREE.PointLight(
      style === 'hospital' ? 0x99f6e4 : 0xffb347,
      0,
      Math.max(w, d) * 1.2,
      1.2
    );
    interiorGlow.position.set(0, wallH - 0.35, 0);
    g.add(interiorGlow);
    interiorLights.push({ light: interiorGlow, x, z, baseIntensity: baseInteriorIntensity });

    // Interior Props by Building Style (Detailed & Realistic, keeping doorway clear!)
    const addVillageChair = (cxPos, czPos, rotY = 0) => {
      const ch = new THREE.Group();
      ch.position.set(cxPos, 0.28, czPos);
      ch.rotation.y = rotY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), woodMat);
      seat.position.y = 0.44;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.06), woodMat);
      back.position.set(0, 0.68, -0.2);
      ch.add(seat, back);
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.18, 0.18]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), barkMat);
          leg.position.set(lx, 0.22, lz);
          ch.add(leg);
        }
      }
      g.add(ch);
    };

    const addCabinet = (cxPos, czPos, rotY = 0, isMedical = false) => {
      const cb = new THREE.Group();
      cb.position.set(cxPos, 0.28, czPos);
      cb.rotation.y = rotY;
      const cw = 1.6;
      const ch = 2.0;
      const cd = 0.5;
      const back = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.06), isMedical ? plasterMat : woodMat);
      back.position.set(0, ch / 2, -cd / 2 + 0.03);
      cb.add(back);
      for (const sx of [-cw / 2 + 0.04, cw / 2 - 0.04]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.07, ch, cd), isMedical ? chromeMat : barkMat);
        side.position.set(sx, ch / 2, 0);
        cb.add(side);
      }
      if (isMedical) {
        const glass = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.14, ch - 0.16, 0.03), glassMat);
        glass.position.set(0, ch / 2, cd / 2 - 0.02);
        cb.add(glass);
      }
      for (const sy of [0.15, 0.68, 1.22, 1.76]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.08, 0.04, cd), isMedical ? plasterMat : woodMat);
        shelf.position.set(0, sy, 0);
        cb.add(shelf);
        if (sy < 1.7) {
          for (let px = -0.58; px <= 0.58; px += 0.26) {
            const pMat = isMedical
              ? bottleMats[Math.floor(rand() * bottleMats.length)]
              : bookMats[Math.floor(rand() * bookMats.length)];
            const item = isMedical
              ? new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), pMat)
              : new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.26), pMat);
            item.position.set(px, sy + 0.14, 0.04);
            cb.add(item);
          }
        }
      }
      g.add(cb);
    };

    if (style === 'cottage') {
      // Woven Floor Rug
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.48, d * 0.42), rugMat);
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.29, 0.1);
      g.add(rug);

      // Detailed 4-legged Wooden Table + 2 Chairs + Candle/Bowl
      const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 1.05), woodMat);
      tTop.position.set(0.35, 0.28 + 0.76, -d * 0.16);
      g.add(tTop);
      for (const lx of [-0.76, 0.76]) {
        for (const lz of [-0.42, 0.42]) {
          const tLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), barkMat);
          tLeg.position.set(0.35 + lx, 0.28 + 0.37, -d * 0.16 + lz);
          g.add(tLeg);
        }
      }
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.05, 10), plasterMat);
      plate.position.set(0.15, 0.28 + 0.82, -d * 0.16);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), mattressMat);
      candle.position.set(0.65, 0.28 + 0.87, -d * 0.16);
      g.add(plate, candle);
      addVillageChair(0.35, -d * 0.16 - 0.75, 0);
      addVillageChair(0.35, -d * 0.16 + 0.75, Math.PI);

      // Realistic Wooden Bed with Headboard, Mattress, Pillow & Blanket
      const bedX = -w * 0.3;
      const bedZ = -d * 0.22;
      const bFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.26, 2.2), barkMat);
      bFrame.position.set(bedX, 0.28 + 0.22, bedZ);
      const bHead = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.88, 0.1), barkMat);
      bHead.position.set(bedX, 0.28 + 0.44, bedZ - 1.08);
      const bMatt = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 2.02), mattressMat);
      bMatt.position.set(bedX, 0.28 + 0.42, bedZ);
      const bPillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.38), plasterMat);
      bPillow.position.set(bedX, 0.28 + 0.55, bedZ - 0.76);
      const bBlanket = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 1.18), clothMat);
      bBlanket.position.set(bedX, 0.28 + 0.52, bedZ + 0.42);
      g.add(bFrame, bHead, bMatt, bPillow, bBlanket);

      // Back-Right Wooden Bookshelf/Cupboard + Wall Frame
      addCabinet(w * 0.32, -d / 2 + 0.58, 0, false);
      const wallFrame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.06), barkMat);
      wallFrame.position.set(0, 0.28 + 2.05, -d / 2 + 0.38);
      const wallArt = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.65), winMat);
      wallArt.position.set(0, 0.28 + 2.05, -d / 2 + 0.42);
      g.add(wallFrame, wallArt);

      // Extra Grain Sacks & Crates inside Lumbung Padi Tua
      if (id === 'b_barn') {
        for (const [sx, sz] of [[-w * 0.34, d * 0.22], [w * 0.34, d * 0.2], [w * 0.32, 0]]) {
          const sack = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), sackMat);
          sack.scale.set(1.0, 1.35, 0.85);
          sack.position.set(sx, 0.28 + 0.52, sz);
          g.add(sack);
        }
        const hayCrate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.1), woodMat);
        hayCrate.position.set(-w * 0.32, 0.28 + 0.45, -0.2);
        g.add(hayCrate);
      }
    } else if (style === 'hospital') {
      // Red Cross Emblem above Hospital entrance
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 0.16), redCrossMat);
      crossH.position.set(0, 0.28 + wallH + 0.85, d / 2 + 0.2);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 0.16), redCrossMat);
      crossV.position.set(0, 0.28 + wallH + 0.85, d / 2 + 0.2);
      g.add(crossH, crossV);

      // 4 Realistic Hospital Beds with Headboards, Pillows, Blankets, IV Poles & Curtains
      for (const bx of [-w * 0.32, w * 0.32]) {
        for (const bz of [-d * 0.22, d * 0.14]) {
          const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 2.25), chromeMat);
          bedFrame.position.set(bx, 0.28 + 0.42, bz);
          const head = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.68, 0.08), chromeMat);
          head.position.set(bx, 0.28 + 0.7, bz - 1.08);
          const matt = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 2.08), mattressMat);
          matt.position.set(bx, 0.28 + 0.56, bz);
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.38), plasterMat);
          pillow.position.set(bx, 0.28 + 0.7, bz - 0.75);
          const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 1.15), blanketMat);
          blanket.position.set(bx, 0.28 + 0.66, bz + 0.42);
          const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), chromeMat);
          ivPole.position.set(bx + (bx < 0 ? 0.82 : -0.82), 0.28 + 0.95, bz - 0.82);
          const ivBag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.07), glassMat);
          ivBag.position.set(bx + (bx < 0 ? 0.74 : -0.74), 0.28 + 1.72, bz - 0.82);
          g.add(bedFrame, head, matt, pillow, blanket, ivPole, ivBag);
        }
        // Privacy Curtain between front & back beds
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), curtainMat);
        curtain.position.set(bx, 0.28 + 1.4, -d * 0.04);
        g.add(curtain);
      }

      // Reception / Nurse Desk + Chair + First-Aid Box + 2 Medicine Cabinets
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.05), woodMat);
      deskTop.position.set(0, 0.28 + 0.82, -d * 0.3);
      const deskBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 0.9), plasterMat);
      deskBody.position.set(0, 0.28 + 0.39, -d * 0.3);
      const aidBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.34), mattressMat);
      aidBox.position.set(-0.5, 0.28 + 0.98, -d * 0.3);
      const aidCross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.08), redCrossMat);
      aidCross.position.set(-0.5, 0.28 + 1.11, -d * 0.3);
      g.add(deskTop, deskBody, aidBox, aidCross);
      addVillageChair(0, -d * 0.3 - 0.75, 0);
      addCabinet(-1.8, -d / 2 + 0.58, 0, true);
      addCabinet(1.8, -d / 2 + 0.58, 0, true);
    } else if (style === 'hall') {
      // Balai Desa Long Meeting Table with Legs, Chairs, Podium, Runner Rug & Cabinets
      const hallRug = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), rugMat);
      hallRug.rotation.x = -Math.PI / 2;
      hallRug.position.set(0, 0.29, -0.5);
      g.add(hallRug);

      const tTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.08, 1.8), woodMat);
      tTop.position.set(0, 0.28 + 0.82, -0.5);
      g.add(tTop);
      for (const lx of [-2.6, 2.6]) {
        for (const lz of [-0.7, 0.7]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), barkMat);
          leg.position.set(lx, 0.28 + 0.4, -0.5 + lz);
          g.add(leg);
        }
      }
      // Documents & Tea Pot on Meeting Table
      const docs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.42), mattressMat);
      docs.position.set(-0.8, 0.28 + 0.88, -0.5);
      const teapot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.26, 10), chromeMat);
      teapot.position.set(0.6, 0.28 + 0.99, -0.5);
      g.add(docs, teapot);

      // 6 Individual Chairs around Meeting Table + Head Chair
      for (const cxPos of [-1.8, 0, 1.8]) {
        addVillageChair(cxPos, -1.75, 0);
        addVillageChair(cxPos, 0.75, Math.PI);
      }
      addVillageChair(-3.35, -0.5, Math.PI / 2);

      // Podium & Back Wall Village Notice Board + Corner Cabinets
      const podium = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.7), barkMat);
      podium.position.set(3.8, 0.28 + 0.575, -2.5);
      const noticeFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 0.1), barkMat);
      noticeFrame.position.set(0, 0.28 + 2.1, -d / 2 + 0.4);
      const noticeBoard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 0.12), winMat);
      noticeBoard.position.set(0, 0.28 + 2.1, -d / 2 + 0.42);
      g.add(podium, noticeFrame, noticeBoard);
      addCabinet(-w * 0.36, -d / 2 + 0.58, 0, false);
      addCabinet(w * 0.36, -d / 2 + 0.58, 0, false);
    }

    // Loot Search Point INSIDE the building (in clear aisle beside interior table!)
    const lootZLocal = style === 'hall' ? 1.55 : style === 'hospital' ? -0.35 : 0.75;
    const lootLocal = new THREE.Vector3(0, 0, lootZLocal);
    lootLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    searchableHouses.push({
      id,
      name,
      x: x + lootLocal.x,
      z: z + lootLocal.z,
      searched: false,
      loot: null,
    });

    // Valid Indoor Ghost Spawn Spot
    interiorSpots.push({ x: x + lootLocal.x, z: z + lootLocal.z, buildingName: name });

    // Hanging Porch Lantern
    if (hasLantern) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.0, 10), barkMat);
      post.position.set(doorW / 2 + 0.9, 1.5, d / 2 + 0.9);
      g.add(post);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), ironMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(doorW / 2 + 0.9, 2.88, d / 2 + 1.2);
      g.add(arm);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffa73b, fog: false });
      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.42, 8), coreMat);
      lanternBody.position.set(doorW / 2 + 0.9, 2.58, d / 2 + 1.48);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), ironMat);
      cap.position.set(doorW / 2 + 0.9, 2.86, d / 2 + 1.48);
      g.add(lanternBody, cap);

      const hLight = new THREE.PointLight(0xff9c38, 12, 20, 1.2);
      hLight.position.set(doorW / 2 + 0.9, 2.52, d / 2 + 1.48);
      g.add(hLight);

      const localPos = new THREE.Vector3(doorW / 2 + 0.9, 2.5, d / 2 + 1.6);
      localPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      houseLanterns.push({
        id,
        name,
        x: x + localPos.x,
        z: z + localPos.z,
        light: hLight,
        coreMat,
        lit: true,
        cooldown: 0,
      });
    }

    scene.add(g);

    const rot90 = Math.abs(Math.sin(rot)) > 0.7;
    housesMeta.push({ x, z, w: rot90 ? d : w, d: rot90 ? w : d, name, style });
  }

  // ============================================================================
  // PLACE ALL ENTERABLE BUILDINGS (Hospital, Balai Desa, Lumbung, & 15 Houses)
  // ============================================================================
  const buildings = [
    // Major Landmarks!
    { id: 'b_hospital', name: 'Rumah Sakit Tua', x: -24, z: 42, rot: Math.PI, w: 14, d: 11, wallH: 3.8, hasLantern: true, style: 'hospital' },
    { id: 'b_hall', name: 'Balai Desa Lama', x: 0, z: -29, rot: 0, w: 15, d: 11, wallH: 3.8, hasLantern: true, style: 'hall' },
    { id: 'b_barn', name: 'Lumbung Padi Tua', x: 54, z: -32, rot: 0, w: 9.5, d: 8, wallH: 3.5, hasLantern: true, style: 'cottage' },

    // Villager Houses (All enterable!)
    { id: 'h_1', name: 'Rumah Tetua Desa', x: -16, z: 10, rot: Math.PI / 2, w: 8.0, d: 6.5, hasLantern: true },
    { id: 'h_2', name: 'Rumah Kayu Barat', x: -16, z: 28, rot: 0, w: 7.5, d: 6.2, hasLantern: false },
    { id: 'h_3', name: 'Gubuk Jembatan Selatan', x: 14, z: 4, rot: -Math.PI / 2, w: 7.4, d: 6.0, hasLantern: true },
    { id: 'h_4', name: 'Rumah Pengrajin', x: -46, z: 28, rot: Math.PI, w: 8.0, d: 6.5, hasLantern: true },
    { id: 'h_5', name: 'Pondok Lembah Barat', x: -78, z: 10, rot: Math.PI / 2, w: 7.5, d: 6.2, hasLantern: true },
    { id: 'h_6', name: 'Rumah Tua Selatan', x: -16, z: 68, rot: Math.PI / 2, w: 8.2, d: 6.5, hasLantern: true },
    { id: 'h_7', name: 'Gubuk Ujung Selatan', x: -48, z: 76, rot: 0, w: 7.5, d: 6.2, hasLantern: false },
    { id: 'h_8', name: 'Pondok Rawa Barat', x: -82, z: 56, rot: 0, w: 7.5, d: 6.2, hasLantern: true },
    { id: 'h_9', name: 'Rumah Tepian Timur', x: 48, z: 8, rot: -Math.PI / 2, w: 7.8, d: 6.2, hasLantern: true },
    { id: 'h_10', name: 'Rumah Penduduk Timur', x: 54, z: 36, rot: Math.PI, w: 8.4, d: 6.6, hasLantern: true },
    { id: 'h_11', name: 'Rumah Penjaga Timur', x: 84, z: 28, rot: -Math.PI / 2, w: 7.6, d: 6.2, hasLantern: false },
    { id: 'h_12', name: 'Pondok Sungai Timur', x: 56, z: 76, rot: 0, w: 7.8, d: 6.2, hasLantern: true },
    { id: 'h_13', name: 'Rumah Pemakaman', x: -24, z: -30, rot: 0, w: 7.6, d: 6.2, hasLantern: true },
    { id: 'h_14', name: 'Rumah Utara Timur', x: 22, z: -30, rot: 0, w: 8.0, d: 6.2, hasLantern: true },
    { id: 'h_15', name: 'Pondok Kabut Barat', x: -58, z: -32, rot: Math.PI / 2, w: 7.5, d: 6.2, hasLantern: true },
    { id: 'h_16', name: 'Gubuk Hutan Utara', x: -78, z: -68, rot: 0, w: 7.4, d: 6.2, hasLantern: false },
    { id: 'h_17', name: 'Pondok Timur Laut', x: 80, z: -70, rot: Math.PI, w: 7.6, d: 6.2, hasLantern: false },
  ];

  for (const b of buildings) {
    addEnterableHouse(b);
  }

  // Compute every building's doorway landing so exterior props never block entrances!
  const doorwayZones = buildings.map((b) => {
    const p = new THREE.Vector3(0, 0, b.d / 2 + 1.6);
    p.applyAxisAngle(new THREE.Vector3(0, 1, 0), b.rot || 0);
    return { x: b.x + p.x, z: b.z + p.z };
  });

  function isNearAnyDoorway(px, pz, minClear = 4.6) {
    for (const dz of doorwayZones) {
      if (Math.hypot(px - dz.x, pz - dz.z) < minClear) return true;
    }
    return false;
  }

  // ============================================================================
  // VILLAGE PROPS & LANDMARKS (Sumur, Pos Ronda, Pasar Kios, Gerobak, Tong)
  // ============================================================================
  // 1. Sumur Tua at (0, 6)
  {
    const well = new THREE.Group();
    well.position.set(0, 0, 6);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 1.15, 20), stoneMat);
    rim.position.y = 0.57;
    rim.castShadow = true;
    well.add(rim);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), darkVoidMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 1.16;
    well.add(hole);
    for (const sx of [-1.4, 1.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.7, 10), barkMat);
      p.position.set(sx, 1.9, 0);
      well.add(p);
    }
    const wRoof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.25, 4), roofMat);
    wRoof.rotation.y = Math.PI / 4;
    wRoof.position.y = 3.65;
    well.add(wRoof);
    scene.add(well);
    addBoxCollider(0, 6, 3.8, 3.8);
  }

  // 2. Pos Ronda / Gardu Desa at (6.5, 12)
  {
    const px = 6.5;
    const pz = 12;
    const gardu = new THREE.Group();
    gardu.position.set(px, 0, pz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 3.4), woodMat);
    base.position.y = 0.2;
    gardu.add(base);
    for (const gx of [-1.4, 1.4]) {
      for (const gz of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8), barkMat);
        post.position.set(gx, 1.5, gz);
        gardu.add(post);
      }
    }
    const gRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), roofMat);
    gRoof.rotation.y = Math.PI / 4;
    gRoof.position.y = 3.35;
    gardu.add(gRoof);
    // Kentongan hanging on post
    const kentongan = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.75, 10), barkMat);
    kentongan.position.set(-1.4, 1.8, 1.55);
    gardu.add(kentongan);
    scene.add(gardu);
    addBoxCollider(px, pz, 3.6, 3.6);
  }

  // 3. Old Village Market Stalls (Pasar Kios Terbengkalai) near (-9, 25) & (9, 25)
  for (const [sx, sz] of [[-9, 25], [9, 25], [-46, 10], [46, 24]]) {
    const stall = new THREE.Group();
    stall.position.set(sx, 0, sz);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.4), woodMat);
    counter.position.y = 0.45;
    stall.add(counter);
    for (const cx of [-1.7, 1.7]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 8), barkMat);
      p.position.set(cx, 1.25, -0.55);
      stall.add(p);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 2.0), clothMat);
    awning.position.set(0, 2.45, 0.1);
    awning.rotation.x = 0.25;
    stall.add(awning);
    scene.add(stall);
    addBoxCollider(sx, sz, 4.0, 1.8);
  }

  // 4. Village Wooden Crates, Barrels & Road Lantern Posts (kept clear of all doorways!)
  const barrelSpots = [
    [-25, 16], [24, 15], [-10, 46], [10, 46], [-34, 24], [28, 26], [-38, -22], [38, -22],
  ];
  for (const [bx, bz] of barrelSpots) {
    if (isNearAnyDoorway(bx, bz, 4.8)) continue;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.95, 12), woodMat);
    barrel.position.set(bx, 0.48, bz);
    barrel.castShadow = true;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), woodMat);
    crate.position.set(bx + 1.0, 0.48, bz + 0.3);
    crate.castShadow = true;
    scene.add(barrel, crate);
    addBoxCollider(bx + 0.45, bz + 0.15, 2.1, 1.4);
  }

  // Graveyard in NW
  for (let i = 0; i < 18; i++) {
    const gx = -56 + (i % 6) * 4.5 + (rand() - 0.5) * 1.1;
    const gz = -72 + Math.floor(i / 6) * 4.8 + (rand() - 0.5) * 1.1;
    const tomb = new THREE.Group();
    tomb.position.set(gx, 0, gz);
    tomb.rotation.y = (rand() - 0.5) * 0.35;
    tomb.rotation.z = (rand() - 0.5) * 0.14;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 0.32), stoneMat);
    slab.position.y = 0.62;
    slab.castShadow = true;
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.32, 12), stoneMat);
    arch.rotation.x = Math.PI / 2;
    arch.position.y = 1.25;
    tomb.add(slab, arch);
    scene.add(tomb);
    addBoxCollider(gx, gz, 1.0, 0.65);
  }

  // Organic Trees
  for (let i = 0; i < 95; i++) {
    const tx = (rand() - 0.5) * 204;
    const tz = (rand() - 0.5) * 204;
    if (Math.abs(tx) < 7 || Math.abs(tz - 18) < 7 || Math.abs(tz + 46) < 6) continue;
    if (tz > -20 && tz < -4) continue;
    if (tx > 27 && tx < 41 && tz > -12) continue;
    if (Math.hypot(tx, tz - 18) < 12 || Math.hypot(tx, tz - 6) < 9) continue;

    if (isNearAnyDoorway(tx, tz, 5.0)) continue;

    let insideBuilding = false;
    for (const hm of housesMeta) {
      if (Math.abs(tx - hm.x) < hm.w / 2 + 3.2 && Math.abs(tz - hm.z) < hm.d / 2 + 3.2) {
        insideBuilding = true;
        break;
      }
    }
    if (insideBuilding) continue;

    let blocked = false;
    for (const c of colliders) {
      if (tx > c.minX - 2.6 && tx < c.maxX + 2.6 && tz > c.minZ - 2.6 && tz < c.maxZ + 2.6) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunkH = 4.4 + rand() * 2.5;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, trunkH, 10), barkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    const crownCount = 3 + Math.floor(rand() * 2);
    for (let k = 0; k < crownCount; k++) {
      const r = 1.7 + rand() * 0.9;
      const cluster = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foliageMat);
      cluster.position.set(
        (rand() - 0.5) * 1.8,
        trunkH + (rand() - 0.2) * 1.4,
        (rand() - 0.5) * 1.8
      );
      cluster.castShadow = true;
      tree.add(cluster);
    }

    scene.add(tree);
    addBoxCollider(tx, tz, 1.3, 1.3);
  }

  // ============================================================================
  // GENSHIN-STYLE 3D SWAYING GRASS TUFTS (10,000 Slim Lush Matte Blades)
  // ============================================================================
  {
    const bladeGeo = new THREE.BufferGeometry();
    const positions = new Float32Array([
      // Blade 1 (center slim)
      -0.035, 0.0, 0.0,   0.035, 0.0, 0.0,   0.02, 0.28, 0.02,
      -0.035, 0.0, 0.0,   0.02, 0.28, 0.02, -0.02, 0.28, 0.02,
      -0.02, 0.28, 0.02,  0.02, 0.28, 0.02,  0.0, 0.56, 0.09,
      // Blade 2 (angled left)
      -0.05, 0.0, -0.03, -0.01, 0.0, 0.03,  -0.03, 0.26, 0.01,
      -0.05, 0.0, -0.03, -0.03, 0.26, 0.01, -0.06, 0.26, -0.02,
      -0.06, 0.26, -0.02,-0.03, 0.26, 0.01, -0.1, 0.5, 0.05,
      // Blade 3 (angled right)
       0.01, 0.0, -0.03,  0.05, 0.0, 0.03,   0.06, 0.26, 0.01,
       0.01, 0.0, -0.03,  0.06, 0.26, 0.01,  0.03, 0.26, -0.02,
       0.03, 0.26, -0.02, 0.06, 0.26, 0.01,  0.11, 0.48, -0.04,
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 1, 0.5,  0, 0, 1, 0.5, 0, 0.5,  0, 0.5, 1, 0.5, 0.5, 1,
      0, 0, 1, 0, 1, 0.5,  0, 0, 1, 0.5, 0, 0.5,  0, 0.5, 1, 0.5, 0.5, 1,
      0, 0, 1, 0, 1, 0.5,  0, 0, 1, 0.5, 0, 0.5,  0, 0.5, 1, 0.5, 0.5, 1,
    ]);
    bladeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    bladeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    bladeGeo.computeVertexNormals();

    const bladeMat = new THREE.MeshStandardMaterial({
      map: tex.grassBlade,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 wPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         float sway = sin(uTime * 2.2 + wPos.x * 0.35 + wPos.z * 0.28) * 0.16
                    + cos(uTime * 1.4 + wPos.x * 0.15 - wPos.z * 0.2) * 0.07;
         float tipFactor = clamp(position.y / 0.56, 0.0, 1.0);
         transformed.x += sway * tipFactor * tipFactor;
         transformed.z += sway * 0.65 * tipFactor * tipFactor;`
      );
    };

    const maxTufts = 10000;
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, maxTufts);
    grassMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let placed = 0;

    for (let attempt = 0; attempt < 28000 && placed < maxTufts; attempt++) {
      const gx = (rand() - 0.5) * 206;
      const gz = (rand() - 0.5) * 206;
      if (Math.abs(gx) < 4.5 || Math.abs(gz - 18) < 4.5 || Math.abs(gz + 46) < 3.5) continue;
      if (gz > -20.5 && gz < -3.5) continue;
      if (gx > 26.5 && gx < 41.5 && gz > -10) continue;
      if (Math.hypot(gx, gz - 6) < 2.6) continue;
      if (isNearAnyDoorway(gx, gz, 3.5)) continue;

      let insideBuilding = false;
      for (const hm of housesMeta) {
        if (Math.abs(gx - hm.x) < hm.w / 2 + 1.2 && Math.abs(gz - hm.z) < hm.d / 2 + 1.2) {
          insideBuilding = true;
          break;
        }
      }
      if (insideBuilding) continue;

      dummy.position.set(gx, terrainHeightAt(gx, gz), gz);
      dummy.rotation.y = rand() * Math.PI * 2;
      const sc = 0.75 + rand() * 0.65;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.45), sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(grassMesh);
  }

  // Perimeter Fence
  const fN = new THREE.Mesh(new THREE.BoxGeometry(VILLAGE_BOUNDS * 2, 2.2, 0.5), barkMat);
  fN.position.set(0, 1.1, -VILLAGE_BOUNDS);
  const fS = fN.clone();
  fS.position.z = VILLAGE_BOUNDS;
  const fW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, VILLAGE_BOUNDS * 2), barkMat);
  fW.position.set(-VILLAGE_BOUNDS, 1.1, 0);
  const fE = fW.clone();
  fE.position.x = VILLAGE_BOUNDS;
  scene.add(fN, fS, fW, fE);

  // 140 Fireflies
  const fireflies = [];
  const ffGeo = new THREE.SphereGeometry(0.11, 6, 6);
  for (let i = 0; i < 140; i++) {
    const ffMat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xfef08a : 0xbef264,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    const ff = new THREE.Mesh(ffGeo, ffMat);
    const homeX = (rand() - 0.5) * 195;
    const homeZ = i < 45 ? -12 + (rand() - 0.5) * 12 : (rand() - 0.5) * 195;
    const homeY = 0.8 + rand() * 2.8;
    ff.position.set(homeX, homeY, homeZ);
    scene.add(ff);
    fireflies.push({
      mesh: ff,
      mat: ffMat,
      homeX,
      homeY,
      homeZ,
      phase: rand() * Math.PI * 2,
      speed: 0.7 + rand() * 1.1,
    });
  }

  // Subtle Ground Mist Layers over Rivers & Graveyard (16 wisps for clean FPS)
  const mistSprites = [];
  for (let i = 0; i < 16; i++) {
    const mMat = new THREE.SpriteMaterial({
      map: tex.mistSprite,
      color: 0x94b8e0,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mMat);
    const overRiver = i < 12;
    const mx = overRiver ? (rand() - 0.5) * 180 : -56 + (rand() - 0.5) * 28;
    const mz = overRiver ? -12 + (rand() - 0.5) * 6 : -72 + (rand() - 0.5) * 22;
    const my = overRiver ? 0.35 : 0.9;
    sp.position.set(mx, my, mz);
    const sz = 12 + rand() * 10;
    sp.scale.set(sz, sz * 0.4, 1);
    scene.add(sp);
    mistSprites.push({ sprite: sp, baseX: mx, phase: rand() * Math.PI * 2, speed: 0.22 + rand() * 0.25 });
  }

  return {
    colliders,
    housesMeta,
    houseLanterns,
    interiorLights,
    searchableHouses,
    interiorSpots,
    fireflies,
    mistSprites,
    waterMat,
    riverFish,
    waterRings,
    bridges,
    ambient,
    moonLight,
    grassUniforms,
    waterUniforms,
    skyUniforms,
    skyGroup,
  };
}

// ============================================================================
// SCULPTED ANATOMICAL 3D HORROR GHOSTS (Organic Faces, Cloth Folds, Wispy Hair)
// ============================================================================
function createSculptedHeadGeo(r, style = 'normal') {
  const geo = new THREE.SphereGeometry(r, 56, 44);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const eyeV = style === 'boss' ? 0.6 : 0.585;

  const g2 = (du, dv, su, sv) => Math.exp(-((du * du) / (su * su) + (dv * dv) / (sv * sv)));

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const u = uv.getX(i);
    const v = uv.getY(i);

    // Base gaunt cranial-jaw proportions (tapered lower jaw, taller skull)
    let sx = 0.87;
    let sy = 1.18;
    let sz = 0.94;
    if (v < 0.44) {
      const jawT = (0.44 - v) / 0.44;
      sx -= jawT * 0.2;
    }
    x *= sx;
    y *= sy;
    z *= sz;

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // Normalize u distance smoothly around u = 0.5 (front face)
    const duCenter = u - 0.5;
    let disp = 0;

    // 1. Nose bridge & sculpted nasal tip along u=0.5, v=0.43..0.58
    const noseLine = Math.max(0, 1 - Math.abs(v - 0.49) / 0.09);
    disp += r * 0.16 * g2(duCenter, v - 0.455, 0.028, 0.042);
    disp += r * 0.095 * noseLine * Math.exp(-(duCenter * duCenter) / (0.022 * 0.022));

    // 2. Gaunt brow ridge & cheekbones
    disp += r * 0.06 * (g2(u - 0.425, v - 0.65, 0.055, 0.03) + g2(u - 0.575, v - 0.65, 0.055, 0.03));
    disp += r * 0.065 * (g2(u - 0.41, v - 0.49, 0.045, 0.04) + g2(u - 0.59, v - 0.49, 0.045, 0.04));

    // 3. Sunken corpse cheeks below cheekbones
    disp -= r * 0.085 * (g2(u - 0.41, v - 0.37, 0.05, 0.065) + g2(u - 0.59, v - 0.37, 0.05, 0.065));

    // 4. Deep sunken orbital eye sockets
    const socketDepth = style === 'normal' ? 0.09 : 0.165;
    disp -= r * socketDepth * (g2(u - 0.425, v - eyeV, 0.04, 0.042) + g2(u - 0.575, v - eyeV, 0.04, 0.042));

    // 5. Lip ridge / deeply carved screaming maw cavity
    if (style === 'normal') {
      disp += r * 0.028 * g2(duCenter, v - 0.275, 0.055, 0.022);
      disp += r * 0.065 * g2(duCenter, v - 0.17, 0.05, 0.055);
    } else {
      const mawDepth = style === 'boss' ? 0.28 : 0.23;
      const mawW = style === 'boss' ? 0.048 : 0.038;
      const mawH = style === 'boss' ? 0.092 : 0.078;
      disp -= r * mawDepth * g2(duCenter, v - 0.245, mawW, mawH);
      // Tense stretched lip rim around open mouth & pointed gaunt chin
      const rim = Math.exp(-Math.pow(Math.hypot(duCenter / (mawW * 1.45), (v - 0.245) / (mawH * 1.28)) - 1.0, 2) * 5.0);
      disp += r * 0.042 * rim;
      disp += r * 0.08 * g2(duCenter, v - 0.105, 0.045, 0.045);
      if (v < 0.24) {
        y -= r * (style === 'boss' ? 0.18 : 0.13) * ((0.24 - v) / 0.24);
      }
    }

    x += nx * disp;
    y += ny * disp;
    z += nz * disp;
    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createDrapedGarmentGeo({
  topR,
  waistR,
  hipR,
  bottomR,
  height,
  folds = 11,
  foldAmp = 0.07,
  radialSegs = 48,
  heightSegs = 28,
  hunchZ = 0,
  seed = 17,
}) {
  const geo = new THREE.CylinderGeometry(1, 1, height, radialSegs, heightSegs, true);
  const pos = geo.attributes.position;
  let s = seed;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const phase = rand() * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const angle = Math.atan2(pz, px);
    const t = Math.max(0, Math.min(1, (height / 2 - py) / height)); // 0=top, 1=bottom

    // Smooth anatomical torso -> narrow waist -> hip -> draped skirt curve
    let radius;
    if (t < 0.28) {
      const k = t / 0.28;
      radius = THREE.MathUtils.lerp(topR, waistR, k * k * (3 - 2 * k));
    } else if (t < 0.55) {
      const k = (t - 0.28) / 0.27;
      radius = THREE.MathUtils.lerp(waistR, hipR, k * k * (3 - 2 * k));
    } else {
      const k = (t - 0.55) / 0.45;
      radius = THREE.MathUtils.lerp(hipR, bottomR, Math.pow(k, 0.85));
    }

    // Natural gravity-draped vertical cloth pleats growing deeper toward bottom
    const pleat =
      (Math.sin(angle * folds + t * 1.4 + phase) * 0.65 +
        Math.cos(angle * (folds * 2 - 1) - t * 2.1) * 0.35) *
      foldAmp *
      (0.25 + 0.95 * t);

    // Subtle organic asymmetry & fluttering ragged bottom height ripple
    const swayX = Math.sin(t * 3.1 + phase) * 0.03 * t;
    const zHunch = hunchZ * (1 - t) * (1 - t);
    const finalR = Math.max(0.05, radius + pleat);
    const hemY = py - (t > 0.88 ? Math.sin(angle * 7 + phase) * 0.08 * ((t - 0.88) / 0.12) : 0);

    pos.setXYZ(i, Math.cos(angle) * finalR + swayX, hemY, Math.sin(angle) * finalR + zHunch);
  }

  geo.computeVertexNormals();
  return geo;
}

function createCurvedHairLockGeo(width, height, curveDepth, sideTilt = 0) {
  const geo = new THREE.PlaneGeometry(width, height, 10, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / width; // -0.5..0.5
    const t = (height / 2 - y) / height; // 0=root, 1=tip
    // Wrap gently in cross-section & arch naturally over temple/cheek down past shoulder
    const crossCurve = (0.25 - u * u) * width * 0.55;
    const hangArch = Math.sin(t * Math.PI * 0.85) * curveDepth;
    const tipFlare = t * t * sideTilt;
    pos.setXYZ(i, x + tipFlare, y, crossCurve + hangArch);
  }
  geo.computeVertexNormals();
  return geo;
}

function createAnatomicalArm({
  upperLen,
  foreLen,
  upperR,
  wristR,
  sleeveMat,
  skinMat,
  elbowBendX = -0.65,
  reachPitch = 0,
  shoulderRoll = 0,
  fingerColor = null,
  side = -1,
}) {
  const root = new THREE.Group();
  root.userData.baseRotX = reachPitch;

  // Deltoid shoulder spherecap blended smoothly into upper arm
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(upperR * 1.18, 16, 12), sleeveMat);
  root.add(shoulderCap);

  const upperGeo = new THREE.CylinderGeometry(upperR, upperR * 0.86, upperLen, 14, 6);
  const upper = new THREE.Mesh(upperGeo, sleeveMat);
  upper.position.y = -upperLen * 0.5;
  root.add(upper);

  // Articulated Elbow Joint
  const elbow = new THREE.Group();
  elbow.position.set(0, -upperLen, 0);
  elbow.rotation.x = elbowBendX;
  root.add(elbow);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(upperR * 0.84, 12, 10), sleeveMat);
  elbow.add(elbowCap);

  const foreGeo = new THREE.CylinderGeometry(upperR * 0.84, wristR, foreLen, 14, 6);
  const forearm = new THREE.Mesh(foreGeo, skinMat);
  forearm.position.y = -foreLen * 0.5;
  elbow.add(forearm);

  // Tattered draped cloth cuff around upper forearm if clothed
  if (sleeveMat !== skinMat) {
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(upperR * 0.92, upperR * 1.25, foreLen * 0.52, 14, 1, true), sleeveMat);
    cuff.position.y = -foreLen * 0.24;
    elbow.add(cuff);
  }

  // Sculpted Wrist & Hand + 5 Tapered Articulated Fingers
  const wrist = new THREE.Group();
  wrist.position.set(0, -foreLen, 0);
  elbow.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(wristR * 1.35, 14, 12), skinMat);
  palm.scale.set(1.15, 1.35, 0.58);
  palm.position.y = -wristR * 1.1;
  wrist.add(palm);

  const nailMat = fingerColor
    ? new THREE.MeshStandardMaterial({ color: fingerColor, roughness: 0.45 })
    : skinMat;

  const fingerSpecs = [
    { x: -side * wristR * 1.25, z: wristR * 0.35, rz: -side * 0.48, len: wristR * 2.1, r: wristR * 0.32 }, // Thumb inward
    { x: -side * wristR * 0.72, z: 0.0, rz: -side * 0.14, len: wristR * 2.75, r: wristR * 0.28 },
    { x: -side * wristR * 0.18, z: -0.01, rz: -side * 0.03, len: wristR * 3.05, r: wristR * 0.29 },
    { x: side * wristR * 0.36, z: 0.0, rz: side * 0.06, len: wristR * 2.85, r: wristR * 0.27 },
    { x: side * wristR * 0.86, z: 0.02, rz: side * 0.18, len: wristR * 2.25, r: wristR * 0.24 },
  ];

  for (const fs of fingerSpecs) {
    const fBase = new THREE.Group();
    fBase.position.set(fs.x, -wristR * 2.0, fs.z);
    fBase.rotation.z = fs.rz;
    fBase.rotation.x = 0.28;

    const phalanx1 = new THREE.Mesh(new THREE.CylinderGeometry(fs.r, fs.r * 0.78, fs.len * 0.56, 8), skinMat);
    phalanx1.position.y = -fs.len * 0.28;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(fs.r * 0.78, fs.len * 0.52, 8), nailMat);
    tip.rotation.x = Math.PI * 1.12;
    tip.position.set(0, -fs.len * 0.72, fs.len * 0.08);
    fBase.add(phalanx1, tip);
    wrist.add(fBase);
  }

  root.rotation.x = reachPitch;
  root.rotation.z = shoulderRoll;
  return root;
}

export function createGhostMesh(ghostType = 'normal') {
  const group = new THREE.Group();
  const gTex = getGhostTextures();

  if (ghostType === 'normal') {
    // WUJUD 1: NORMAL (1 Soal) — Image 1 Style: Silver-Haired Gaunt Spirit with Sculpted Bloodied Eye Bandage
    const faceMat = new THREE.MeshStandardMaterial({
      map: gTex.normalFace,
      normalMap: gTex.skinBump,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.78,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x8d8594,
      normalMap: gTex.skinBump,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.8,
    });
    const bandageMat = new THREE.MeshStandardMaterial({
      map: gTex.bandageTex,
      normalMap: gTex.clothNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const silverHairMat = new THREE.MeshStandardMaterial({
      map: gTex.silverHairTex,
      alphaTest: 0.2,
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const cloakMat = new THREE.MeshStandardMaterial({
      map: gTex.darkCloth,
      normalMap: gTex.clothNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      alphaTest: 0.35,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    // Organic folded tattered coat + waist & gaunt shoulders
    const coat = new THREE.Mesh(
      createDrapedGarmentGeo({
        topR: 0.36,
        waistR: 0.29,
        hipR: 0.42,
        bottomR: 0.78,
        height: 2.28,
        folds: 10,
        foldAmp: 0.065,
        seed: 11,
      }),
      cloakMat
    );
    coat.position.y = 1.16;

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 16), cloakMat);
    shoulders.scale.set(1.25, 0.52, 0.62);
    shoulders.position.y = 2.22;

    // Anatomical neck with clavicle tendons
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.185, 0.48, 18), skinMat);
    neck.position.set(0, 2.46, 0.02);

    // Sculpted humanoid head + 3D wrapped diagonal bloodied gauze bandage
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.88, 0.05);

    const head = new THREE.Mesh(createSculptedHeadGeo(0.42, 'normal'), faceMat);
    head.rotation.y = -Math.PI / 2;
    headGroup.add(head);

    // 3D Overlapping Wrapped Cloth Gauze Strips around eye sockets & nose bridge
    for (const [tiltZ, offY, rBand] of [[-0.14, 0.115, 0.405], [0.09, 0.09, 0.41]]) {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(rBand, rBand * 1.01, 0.14, 28, 1, true),
        bandageMat
      );
      wrap.scale.set(0.91, 1, 0.99);
      wrap.position.set(0, offY, 0.01);
      wrap.rotation.z = tiltZ;
      headGroup.add(wrap);
    }

    // Layered Curved Wispy Silver Hair Locks (crowning scalp, flowing back, & long parted bangs)
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.445, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
      silverHairMat
    );
    hairTop.scale.set(0.92, 1.12, 0.98);
    hairTop.position.y = 0.06;
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(
      createCurvedHairLockGeo(1.05, 1.75, -0.14, 0.05),
      silverHairMat
    );
    hairBack.position.set(0, -0.62, -0.34);
    hairBack.rotation.y = Math.PI;
    headGroup.add(hairBack);

    const bangR = new THREE.Mesh(createCurvedHairLockGeo(0.32, 1.52, 0.09, 0.05), silverHairMat);
    bangR.position.set(0.24, -0.45, 0.25);
    bangR.rotation.y = 0.44;
    const bangL = new THREE.Mesh(createCurvedHairLockGeo(0.28, 1.44, 0.08, -0.04), silverHairMat);
    bangL.position.set(-0.27, -0.42, 0.21);
    bangL.rotation.y = -0.48;
    const hairCurtains = [bangR, bangL, hairBack];
    headGroup.add(bangR, bangL);

    // Subtle Gaunt Articulated Arms
    const armL = createAnatomicalArm({
      upperLen: 0.56,
      foreLen: 0.52,
      upperR: 0.1,
      wristR: 0.055,
      sleeveMat: cloakMat,
      skinMat,
      elbowBendX: -0.38,
      reachPitch: -0.12,
      shoulderRoll: -0.14,
      side: -1,
    });
    armL.position.set(-0.54, 2.2, 0.02);

    const armR = createAnatomicalArm({
      upperLen: 0.56,
      foreLen: 0.52,
      upperR: 0.1,
      wristR: 0.055,
      sleeveMat: cloakMat,
      skinMat,
      elbowBendX: -0.42,
      reachPitch: -0.15,
      shoulderRoll: 0.14,
      side: 1,
    });
    armR.position.set(0.54, 2.2, 0.02);

    const faceLight = new THREE.PointLight(0x94a3b8, 1.4, 5, 1.5);
    faceLight.position.set(0, 2.68, 0.95);

    group.userData.headGroup = headGroup;
    group.userData.limbs = [armL, armR];
    group.userData.hairCurtains = hairCurtains;
    group.add(coat, shoulders, neck, headGroup, armL, armR, faceLight);
    return { group };
  }

  if (ghostType === 'abnormal') {
    // WUJUD 2: ABNORMAL (3 Soal) — Image 2 Style: Blood-Tears Screaming Woman with 3D Eyes & Reaching Hands
    const faceMat = new THREE.MeshStandardMaterial({
      map: gTex.abnormalFace,
      normalMap: gTex.skinBump,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.68,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xb0a4a0,
      normalMap: gTex.skinBump,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.72,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      map: gTex.darkCloth,
      normalMap: gTex.clothNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      alphaTest: 0.3,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const robeMat = new THREE.MeshStandardMaterial({
      map: gTex.darkCloth,
      normalMap: gTex.clothNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      alphaTest: 0.35,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });

    // Organic folded torn robe with natural waist & hunched upper back
    const dress = new THREE.Mesh(
      createDrapedGarmentGeo({
        topR: 0.42,
        waistR: 0.34,
        hipR: 0.5,
        bottomR: 0.92,
        height: 2.55,
        folds: 13,
        foldAmp: 0.085,
        hunchZ: 0.14,
        seed: 22,
      }),
      robeMat
    );
    dress.position.y = 1.28;

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.52, 22, 16), robeMat);
    torso.scale.set(1.2, 0.85, 0.74);
    torso.position.set(0, 2.34, 0.06);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.4, 16), skinMat);
    neck.position.set(0, 2.66, 0.12);
    neck.rotation.x = 0.25;

    // Sculpted Gaunt Screaming Head + Deep Eye Sockets + Wet 3D Eyeballs
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 3.04, 0.22);

    const head = new THREE.Mesh(createSculptedHeadGeo(0.46, 'abnormal'), faceMat);
    head.rotation.y = -Math.PI / 2;
    headGroup.add(head);

    // Glossy Pale Yellow-Green Corneal 3D Eyeballs seated inside sockets
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xc2be9e, roughness: 0.22, metalness: 0.05 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x4d4b32, roughness: 0.18 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
    for (const sx of [-0.14, 0.14]) {
      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.054, 16, 14), scleraMat);
      eyeBall.position.set(sx, 0.12, 0.325);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(0, 0, 0.042);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), pupilMat);
      pupil.position.set(0, 0, 0.053);
      eyeBall.add(iris, pupil);
      headGroup.add(eyeBall);
    }

    // Draped Organic Headscarf / Veil (like Image 2)
    const veilTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.49, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
      scarfMat
    );
    veilTop.scale.set(0.92, 1.15, 1.0);
    veilTop.rotation.x = -0.24;
    veilTop.position.set(0, 0.07, -0.02);

    const veilDrape = new THREE.Mesh(
      createDrapedGarmentGeo({
        topR: 0.43,
        waistR: 0.48,
        hipR: 0.54,
        bottomR: 0.62,
        height: 1.25,
        folds: 9,
        foldAmp: 0.045,
        seed: 33,
      }),
      scarfMat
    );
    veilDrape.position.set(0, -0.48, -0.14);
    headGroup.add(veilTop, veilDrape);

    // Outstretched Anatomical Lunging Arms + Articulated Grabbing Pale Fingers (Image 2!)
    const armL = createAnatomicalArm({
      upperLen: 0.62,
      foreLen: 0.58,
      upperR: 0.125,
      wristR: 0.065,
      sleeveMat: robeMat,
      skinMat,
      elbowBendX: -0.45,
      reachPitch: -1.18,
      shoulderRoll: -0.12,
      side: -1,
    });
    armL.position.set(-0.58, 2.42, 0.14);

    const armR = createAnatomicalArm({
      upperLen: 0.62,
      foreLen: 0.58,
      upperR: 0.125,
      wristR: 0.065,
      sleeveMat: robeMat,
      skinMat,
      elbowBendX: -0.45,
      reachPitch: -1.18,
      shoulderRoll: 0.12,
      side: 1,
    });
    armR.position.set(0.58, 2.42, 0.14);

    const faceLight = new THREE.PointLight(0xb91c1c, 1.25, 5.8, 1.5);
    faceLight.position.set(0, 2.95, 1.32);

    group.userData.headGroup = headGroup;
    group.userData.limbs = [armL, armR];
    group.add(dress, torso, neck, headGroup, armL, armR, faceLight);
    return { group };
  }

  // WUJUD 3: BOSS (10 Soal) — Image 3 Style: Sculpted White-Faced Maw with 3D Teeth, Collar Shirt & Layered Hair
  const faceMat = new THREE.MeshStandardMaterial({
    map: gTex.bossFace,
    normalMap: gTex.skinBump,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
  });
  const paleSkin = new THREE.MeshStandardMaterial({
    color: 0xd0d9e4,
    normalMap: gTex.skinBump,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.65,
  });
  const shroudMat = new THREE.MeshStandardMaterial({
    map: gTex.bloodShroud,
    normalMap: gTex.clothNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    alphaTest: 0.35,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const blackHairMat = new THREE.MeshStandardMaterial({
    map: gTex.blackHairTex,
    alphaTest: 0.2,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // Towering Hunched Female Horror Boss with Folded Torn Dress & Bloody Shirt Collar
  const dress = new THREE.Mesh(
    createDrapedGarmentGeo({
      topR: 0.62,
      waistR: 0.48,
      hipR: 0.72,
      bottomR: 1.24,
      height: 3.18,
      folds: 15,
      foldAmp: 0.11,
      hunchZ: 0.22,
      seed: 44,
    }),
    shroudMat
  );
  dress.position.y = 1.6;

  // Pale hunched shoulders + unbuttoned collared white bloody shirt (Image 3!)
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.88, 26, 18), shroudMat);
  shoulders.scale.set(1.3, 0.62, 0.74);
  shoulders.position.set(0, 3.06, 0.18);

  const collarMat = new THREE.MeshStandardMaterial({
    map: gTex.bloodShroud,
    normalMap: gTex.clothNormal,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  for (const sgn of [-1, 1]) {
    const lapel = new THREE.Mesh(createCurvedHairLockGeo(0.28, 0.58, 0.08, sgn * 0.04), collarMat);
    lapel.position.set(sgn * 0.22, 3.18, 0.78);
    lapel.rotation.set(0.28, sgn * 0.35, -sgn * 0.28);
    group.add(lapel);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.52, 18), paleSkin);
  neck.position.set(0, 3.44, 0.28);
  neck.rotation.x = 0.28;

  // Forward-leaning sculpted chalk-white skull face with glowing 3D milky eyes & jagged 3D teeth
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 4.02, 0.44);

  const head = new THREE.Mesh(createSculptedHeadGeo(0.66, 'boss'), faceMat);
  head.rotation.y = -Math.PI / 2;
  headGroup.add(head);

  // 3D Milky Unblinking Eyes with faint eerie inner sheen
  const bossEyeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f8,
    emissive: 0x334155,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });
  const bossIrisMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.2 });
  for (const sx of [-0.205, 0.205]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 14), bossEyeMat);
    eye.position.set(sx, 0.205, 0.465);
    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), bossIrisMat);
    ring.scale.set(1, 1, 0.4);
    ring.position.set(0, 0, 0.064);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    dot.position.set(0, 0, 0.078);
    eye.add(ring, dot);
    headGroup.add(eye);
  }

  // Real 3D Jagged Teeth + Glossy Wet Bloody Mouth Rim seated inside carved jaw cavity
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.35 });
  const gumMat = new THREE.MeshStandardMaterial({ color: 0x38030e, roughness: 0.18 });
  const mawRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 10, 24), gumMat);
  mawRim.scale.set(0.95, 1.38, 0.65);
  mawRim.position.set(0, -0.4, 0.36);
  headGroup.add(mawRim);

  for (let ti = -3; ti <= 3; ti++) {
    const uTooth = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.055, 6), toothMat);
    uTooth.rotation.x = Math.PI;
    uTooth.position.set(ti * 0.036, -0.24 - Math.abs(ti) * 0.008, 0.395 - Math.abs(ti) * 0.015);
    const lTooth = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.05, 6), toothMat);
    lTooth.position.set(ti * 0.034, -0.55 + Math.abs(ti) * 0.008, 0.38 - Math.abs(ti) * 0.015);
    headGroup.add(uTooth, lTooth);
  }

  // Layered Curved Jet-Black Hair Strands cascading around white skull face
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.69, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.46),
    blackHairMat
  );
  hairTop.scale.set(0.91, 1.15, 0.98);
  hairTop.position.set(0, 0.08, -0.02);
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(createCurvedHairLockGeo(1.75, 2.85, -0.22, 0.06), blackHairMat);
  hairBack.position.set(0, -1.08, -0.52);
  hairBack.rotation.y = Math.PI;
  const curtainL = new THREE.Mesh(createCurvedHairLockGeo(0.56, 2.65, 0.16, -0.1), blackHairMat);
  curtainL.position.set(-0.47, -0.92, 0.28);
  curtainL.rotation.y = -0.45;
  const curtainR = new THREE.Mesh(createCurvedHairLockGeo(0.56, 2.65, 0.16, 0.1), blackHairMat);
  curtainR.position.set(0.47, -0.92, 0.28);
  curtainR.rotation.y = 0.45;
  const hairCurtains = [curtainL, curtainR, hairBack];
  headGroup.add(hairBack, curtainL, curtainR);

  // Towering Hunched Lunging Anatomical Arms + Bloody Clawed Pale Hands
  const armL = createAnatomicalArm({
    upperLen: 0.95,
    foreLen: 0.88,
    upperR: 0.18,
    wristR: 0.09,
    sleeveMat: paleSkin,
    skinMat: paleSkin,
    elbowBendX: -0.52,
    reachPitch: -1.12,
    shoulderRoll: -0.16,
    fingerColor: 0x3b040c,
    side: -1,
  });
  armL.position.set(-0.96, 3.04, 0.18);

  const armR = createAnatomicalArm({
    upperLen: 0.95,
    foreLen: 0.88,
    upperR: 0.18,
    wristR: 0.09,
    sleeveMat: paleSkin,
    skinMat: paleSkin,
    elbowBendX: -0.52,
    reachPitch: -1.12,
    shoulderRoll: 0.16,
    fingerColor: 0x3b040c,
    side: 1,
  });
  armR.position.set(0.96, 3.04, 0.18);

  const faceSpot = new THREE.PointLight(0xcbd5e1, 2.6, 6.5, 1.4);
  faceSpot.position.set(0, 3.65, 1.32);
  const bossAura = new THREE.PointLight(0xb91c1c, 5.0, 14, 1.3);
  bossAura.position.set(0, 2.6, -0.4);

  group.userData.headGroup = headGroup;
  group.userData.limbs = [armL, armR];
  group.userData.hairCurtains = hairCurtains;
  group.add(dress, shoulders, neck, headGroup, armL, armR, faceSpot, bossAura);
  return { group };
}

export function createLanternRig() {
  const rig = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.78, roughness: 0.32 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff9d3b, fog: false });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.04, 12), metalMat);
  rig.add(base);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12), coreMat);
  glass.position.y = 0.11;
  rig.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.06, 12), metalMat);
  cap.position.y = 0.23;
  rig.add(cap);

  const pointLight = new THREE.PointLight(0xffa442, 6.2, 26, 1.35);
  pointLight.position.set(0, 0.12, 0);
  rig.add(pointLight);

  const spotLight = new THREE.SpotLight(0xffb866, 10.5, 40, Math.PI / 2.8, 0.9, 1.5);
  spotLight.position.set(0, 0.12, 0);
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(512, 512);
  spotLight.shadow.bias = -0.0008;
  spotLight.shadow.camera.near = 0.4;
  spotLight.shadow.camera.far = 45;
  const target = new THREE.Object3D();
  target.position.set(0, -0.05, -8);
  rig.add(target);
  spotLight.target = target;
  rig.add(spotLight);

  return { rig, coreMat, pointLight, spotLight };
}
