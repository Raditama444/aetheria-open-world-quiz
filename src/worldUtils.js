import * as THREE from 'three';

/**
 * Metadata configuration for all selectable 3D maps.
 */
export const MAP_CONFIGS = {
  village: {
    id: 'village',
    title: 'Map Desa',
    subtitle: 'Desa Terkutuk',
    badge: '🏚️ Map Desa',
    shortDesc: 'Desa tua 216×216m, 18 bangunan bisa dimasuki, 2 sungai berombak & 5 jembatan lengkung.',
    buttonText: '🕯️ Masuk ke Desa Tua',
    lanternLabel: 'Lentera Rumah',
    lanternIcon: '🏠',
    searchVerb: 'Periksa Meja di',
    victoryTitle: 'FAJAR MENYINGSING DI DESA TUA!',
    victoryPlace: 'Desa Tua',
    spawn: { x: 0, z: 18, yaw: 0 },
    bounds: 108,
    hasRiver: true,
    levelNames: [
      'Malam Pertama: Pinggiran Desa',
      'Jembatan Berkabut',
      'Lorong Sumur Tua',
      'Pemakaman Lembap',
      'Tengah Malam Desa Mati',
      'Hutan Sungai Hitam',
      'Kutukan Menara Tua',
      'Kabut Darah Desa',
      'Ambang Neraka IoT',
      'Klimaks Raja Iblis Desa Tua',
    ],
  },
  city: {
    id: 'city',
    title: 'Map Perkotaan',
    subtitle: 'Kota Mati Neon',
    badge: '🏙️ Map Perkotaan',
    shortDesc: 'Distrik kota malam 216×216m: gedung pencakar langit, minimarket 24 jam, stasiun, rumah sakit kota & lampu jalan.',
    buttonText: '🌆 Masuk ke Kota Mati',
    lanternLabel: 'Lampu Jalan',
    lanternIcon: '🚨',
    searchVerb: 'Periksa Kasir/Meja di',
    victoryTitle: 'FAJAR MENYINGSING DI KOTA NEON!',
    victoryPlace: 'Kota Mati Neon',
    spawn: { x: 0, z: 18, yaw: 0 },
    bounds: 108,
    hasRiver: false,
    levelNames: [
      'Malam Pertama: Bundaran Kota',
      'Gang Neon Berkabut',
      'Halte Stasiun Terbengkalai',
      'Parkiran Bawah Lampu Merah',
      'Tengah Malam Kota Mati',
      'Koridor Rumah Sakit Kota',
      'Menara Perkantoran Gelap',
      'Simpang Darah IoT',
      'Distrik Pemadaman Total',
      'Klimaks Raja Iblis Kota Neon',
    ],
  },
  school: {
    id: 'school',
    title: 'Map Gedung Sekolah',
    subtitle: 'Sekolah Berhantu (Indoor)',
    badge: '🏫 Map Sekolah',
    shortDesc: 'Full di dalam gedung sekolah: koridor gelap, ruang kelas, Lab IoT, Perpustakaan, UKS, Kantin & Aula!',
    buttonText: '🔦 Masuk ke Gedung Sekolah',
    lanternLabel: 'Lampu Koridor',
    lanternIcon: '💡',
    searchVerb: 'Periksa Meja/Loker di',
    victoryTitle: 'KELUAR SELAMAT DARI GEDUNG SEKOLAH!',
    victoryPlace: 'Gedung Sekolah Berhantu',
    spawn: { x: 0, z: 42, yaw: 0 },
    bounds: 78,
    hasRiver: false,
    levelNames: [
      'Bel Tengah Malam: Lobi Utama',
      'Koridor Kelas Terkunci',
      'Bayangan di Ruang UKS',
      'Bisikan Rak Perpustakaan',
      'Lab IoT Tanpa Listrik',
      'Kantin Dingin Berkabut',
      'Lorong Loker Berderit',
      'Laboratorium IPA Terlarang',
      'Panggung Aula Terkutuk',
      'Klimaks Raja Iblis Gedung Sekolah',
    ],
  },
};

/**
 * Deterministic PRNG for procedural map layouts and textures.
 */
export function mulberry32(seed) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a wrapped CanvasTexture from a 2D drawing callback.
 */
export function createCanvasTex(size, drawFn, repeatX = 1, repeatY = 1, isSRGB = true) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Build axis-aligned and local-rotated box collider helpers backed by an array.
 */
export function createColliderHelper(colliders) {
  function addBoxCollider(cx, cz, w, d) {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  }

  function addLocalCollider(bx, bz, rot, lx, lz, w, d) {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const wx = bx + lx * cos + lz * sin;
    const wz = bz - lx * sin + lz * cos;
    const rot90 = Math.abs(sin) > 0.7;
    addBoxCollider(wx, wz, rot90 ? d : w, rot90 ? w : d);
  }

  return { addBoxCollider, addLocalCollider };
}

/**
 * Build a procedural night sky dome, moon, and starfield.
 */
export function createNightSky(scene, tex, rand, {
  topColor = 0x02040a,
  midColor = 0x070f22,
  horizonColor = 0x132038,
  starCount = 650,
} = {}) {
  const moonDirVec = new THREE.Vector3(-95, 95, -95).normalize();
  const skyUniforms = {
    uTime: { value: 0 },
    uMoonDir: { value: moonDirVec },
    topColor: { value: new THREE.Color(topColor) },
    midColor: { value: new THREE.Color(midColor) },
    horizonColor: { value: new THREE.Color(horizonColor) },
  };

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);

  const skyGeo = new THREE.SphereGeometry(560, 48, 32);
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
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vSkyDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));

        float moonDot = max(dot(dir, uMoonDir), 0.0);
        col += vec3(0.18, 0.28, 0.48) * pow(moonDot, 6.0) * 0.5;
        col += vec3(0.45, 0.62, 0.90) * pow(moonDot, 42.0) * 0.35;

        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22);
          float c1 = fbm(cloudUv * 1.35 + vec2(uTime * 0.014, uTime * 0.006));
          float c2 = fbm(cloudUv * 2.8 - vec2(uTime * 0.022, 0.0));
          float cloudDensity = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.35);
          float horizonFade = smoothstep(0.02, 0.24, dir.y);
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

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(18, 32, 32),
    new THREE.MeshBasicMaterial({ map: tex.moonTex, color: 0xeaf4ff, fog: false })
  );
  moon.position.set(-240, 240, -240);
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -1;
  skyGroup.add(moon);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.mistSprite,
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.copy(moon.position);
  moonHalo.scale.set(112, 112, 1);
  moonHalo.renderOrder = -1;
  skyGroup.add(moonHalo);

  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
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
      size: 3.2,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  starPoints.renderOrder = -2;
  skyGroup.add(starPoints);

  return { skyGroup, skyUniforms };
}
