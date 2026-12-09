export const WORLD_SIZE = 3200;
export const PLAYER_START = { x: 1600, y: 1640 };

export const BIOMES = {
  meadow: {
    id: 'meadow',
    name: 'Padang Hijau',
    subtitle: 'Zona Awal • Pengetahuan Umum & Nusantara',
    color: '#4ea854',
    accent: '#98e06c',
    groundA: '#54a957',
    groundB: '#4a984d',
    pathColor: '#d4be8d',
    relicName: 'Segel Khatulistiwa',
    relicIcon: '🌿',
  },
  forest: {
    id: 'forest',
    name: 'Hutan Kristal',
    subtitle: 'Barat Laut • Sains & Teknologi',
    color: '#237b87',
    accent: '#5ce1e6',
    groundA: '#266972',
    groundB: '#1f5a62',
    pathColor: '#6d9fa6',
    relicName: 'Kristal Aether',
    relicIcon: '💎',
  },
  desert: {
    id: 'desert',
    name: 'Gurun Matahari',
    subtitle: 'Timur Laut • Sejarah & Geografi Dunia',
    color: '#d49a45',
    accent: '#ffd166',
    groundA: '#dfb062',
    groundB: '#cfa052',
    pathColor: '#f0cf8e',
    relicName: 'Kompas Fajar',
    relicIcon: '☀️',
  },
  frost: {
    id: 'frost',
    name: 'Pegunungan Es',
    subtitle: 'Barat Daya • Matematika & Logika',
    color: '#6ca6d9',
    accent: '#b8e8ff',
    groundA: '#cbe3f5',
    groundB: '#b9d6ed',
    pathColor: '#8eb1cc',
    relicName: 'Prisma Logika',
    relicIcon: '❄️',
  },
  volcano: {
    id: 'volcano',
    name: 'Benteng Vulkanik',
    subtitle: 'Tenggara • Tantangan Master & Koding',
    color: '#9b3532',
    accent: '#ff6b4a',
    groundA: '#442b2d',
    groundB: '#382224',
    pathColor: '#6c4949',
    relicName: 'Inti Obsidian',
    relicIcon: '🔥',
  },
};

export function getBiomeAt(x, y) {
  const dx = x - 1600;
  const dy = y - 1600;
  const dist = Math.hypot(dx, dy);
  if (dist < 640) return 'meadow';
  if (dx < 0 && dy < 0) return 'forest';
  if (dx >= 0 && dy < 0) return 'desert';
  if (dx < 0 && dy >= 0) return 'frost';
  return 'volcano';
}

export const SHRINES = [
  // Meadow (3)
  { id: 'shrine_m1', biome: 'meadow', name: 'Menara Permulaan', x: 1600, y: 1410, questionCount: 2, xpReward: 90, goldReward: 60 },
  { id: 'shrine_m2', biome: 'meadow', name: 'Altar Nusantara', x: 1230, y: 1620, questionCount: 3, xpReward: 120, goldReward: 80 },
  { id: 'shrine_m3', biome: 'meadow', name: 'Monumen Pusaka', x: 1960, y: 1660, questionCount: 3, xpReward: 120, goldReward: 80 },

  // Forest (3)
  { id: 'shrine_f1', biome: 'forest', name: 'Kuil Atom', x: 1020, y: 1040, questionCount: 3, xpReward: 150, goldReward: 100 },
  { id: 'shrine_f2', biome: 'forest', name: 'Observatorium Kristal', x: 540, y: 920, questionCount: 3, xpReward: 160, goldReward: 110 },
  { id: 'shrine_f3', biome: 'forest', name: 'Sumber Kehidupan', x: 860, y: 460, questionCount: 3, xpReward: 170, goldReward: 120 },

  // Desert (3)
  { id: 'shrine_d1', biome: 'desert', name: 'Obelisk Firaun', x: 2180, y: 1030, questionCount: 3, xpReward: 150, goldReward: 100 },
  { id: 'shrine_d2', biome: 'desert', name: 'Oasis Sejarah', x: 2660, y: 880, questionCount: 3, xpReward: 160, goldReward: 110 },
  { id: 'shrine_d3', biome: 'desert', name: 'Piramida Atlas', x: 2350, y: 430, questionCount: 3, xpReward: 170, goldReward: 120 },

  // Frost (3)
  { id: 'shrine_r1', biome: 'frost', name: 'Pilar Pythagoras', x: 1030, y: 2170, questionCount: 3, xpReward: 160, goldReward: 110 },
  { id: 'shrine_r2', biome: 'frost', name: 'Gletser Paradoks', x: 510, y: 2320, questionCount: 3, xpReward: 170, goldReward: 120 },
  { id: 'shrine_r3', biome: 'frost', name: 'Puncak Fibonacci', x: 870, y: 2740, questionCount: 3, xpReward: 180, goldReward: 130 },

  // Volcano (3)
  { id: 'shrine_v1', biome: 'volcano', name: 'Gerbang Biner', x: 2170, y: 2170, questionCount: 3, xpReward: 190, goldReward: 140 },
  { id: 'shrine_v2', biome: 'volcano', name: 'Tungku Algoritma', x: 2670, y: 2300, questionCount: 3, xpReward: 210, goldReward: 160 },
  { id: 'shrine_v3', biome: 'volcano', name: 'Tahta Sang Penjaga', x: 2560, y: 2720, questionCount: 4, xpReward: 350, goldReward: 300, isBoss: true },
];

export const NPCS = [
  {
    id: 'npc_elder',
    name: 'Tetua Arka',
    title: 'Penjaga Padang Hijau',
    biome: 'meadow',
    x: 1520,
    y: 1560,
    color: '#f5d061',
    robe: '#2f6b47',
    greeting: 'Selamat datang di Aetheria, Pengembara! Aktifkan Menara Pengetahuan di seluruh 5 wilayah. Gunakan [E] untuk berinteraksi, [M] untuk Peta Dunia, dan [Shift] untuk berlari!',
    hasDuel: true,
  },
  {
    id: 'npc_alchemist',
    name: 'Alkemis Lyra',
    title: 'Peneliti Hutan Kristal',
    biome: 'forest',
    x: 1120,
    y: 1160,
    color: '#7ef9ff',
    robe: '#1b5f7a',
    greeting: 'Kristal di hutan ini beresonansi dengan ilmu Sains dan Teknologi. Uji pemahamanmu atau buka peti harta untuk mendapat Lensa 50:50!',
    hasDuel: true,
  },
  {
    id: 'npc_nomad',
    name: 'Musafir Tariq',
    title: 'Sejarawan Gurun',
    biome: 'desert',
    x: 2060,
    y: 1130,
    color: '#ffe08a',
    robe: '#a65e2e',
    greeting: 'Pasir gurun menyimpan kisah kerajaan kuno dan geografi dunia. Hati-hati dengan Roh Kuis yang berkeliaran di sekitar bukit pasir!',
    hasDuel: true,
  },
  {
    id: 'npc_sage',
    name: 'Resi Boreas',
    title: 'Ahli Logika Es',
    biome: 'frost',
    x: 1140,
    y: 2040,
    color: '#d2f0ff',
    robe: '#3d6999',
    greeting: 'Di Pegunungan Es, ketajaman logika dan matematika adalah senjatamu. Jangan terburu-buru—gunakan Jam Pasir jika waktu terasa sempit!',
    hasDuel: true,
  },
  {
    id: 'npc_warden',
    name: 'Ksatria Ignis',
    title: 'Pengawas Benteng Vulkanik',
    biome: 'volcano',
    x: 2060,
    y: 2040,
    color: '#ff9b70',
    robe: '#7a2020',
    greeting: 'Di tenggara berdiri Tahta Sang Penjaga. Kalahkan ujian koding dan algoritma di sini untuk menaklukkan dunia Aetheria!',
    hasDuel: true,
  },
];

export const CHESTS = [
  { id: 'chest_1', biome: 'meadow', x: 1790, y: 1460, rewardType: 'potion', rewardLabel: 'Ramuan Penyembuh' },
  { id: 'chest_2', biome: 'meadow', x: 1410, y: 1850, rewardType: 'fifty', rewardLabel: 'Lensa 50:50' },
  { id: 'chest_3', biome: 'forest', x: 740, y: 1180, rewardType: 'hourglass', rewardLabel: 'Jam Pasir (+15d)' },
  { id: 'chest_4', biome: 'forest', x: 430, y: 580, rewardType: 'fifty', rewardLabel: 'Lensa 50:50' },
  { id: 'chest_5', biome: 'desert', x: 2450, y: 1150, rewardType: 'potion', rewardLabel: 'Ramuan Penyembuh' },
  { id: 'chest_6', biome: 'desert', x: 2790, y: 520, rewardType: 'hourglass', rewardLabel: 'Jam Pasir (+15d)' },
  { id: 'chest_7', biome: 'frost', x: 750, y: 2020, rewardType: 'fifty', rewardLabel: 'Lensa 50:50' },
  { id: 'chest_8', biome: 'frost', x: 420, y: 2660, rewardType: 'potion', rewardLabel: 'Ramuan Penyembuh' },
  { id: 'chest_9', biome: 'volcano', x: 2450, y: 2020, rewardType: 'hourglass', rewardLabel: 'Jam Pasir (+15d)' },
  { id: 'chest_10', biome: 'volcano', x: 2820, y: 2560, rewardType: 'potion', rewardLabel: 'Ramuan Penyembuh' },
];

export const INITIAL_SPIRITS = [
  { id: 'sp_1', biome: 'meadow', name: 'Roh Rumput', x: 1380, y: 1380, homeX: 1380, homeY: 1380, radius: 110, speed: 55, color: '#a5ff78' },
  { id: 'sp_2', biome: 'forest', name: 'Roh Kristal', x: 820, y: 840, homeX: 820, homeY: 840, radius: 140, speed: 68, color: '#5ce1e6' },
  { id: 'sp_3', biome: 'forest', name: 'Roh Cahaya', x: 560, y: 650, homeX: 560, homeY: 650, radius: 130, speed: 72, color: '#99f6ff' },
  { id: 'sp_4', biome: 'desert', name: 'Roh Fatamorgana', x: 2380, y: 840, homeX: 2380, homeY: 840, radius: 140, speed: 70, color: '#ffd166' },
  { id: 'sp_5', biome: 'desert', name: 'Roh Sphinx', x: 2620, y: 620, homeX: 2620, homeY: 620, radius: 130, speed: 75, color: '#ff9f43' },
  { id: 'sp_6', biome: 'frost', name: 'Roh Salju', x: 810, y: 2380, homeX: 810, homeY: 2380, radius: 140, speed: 68, color: '#b8e8ff' },
  { id: 'sp_7', biome: 'frost', name: 'Roh Logika', x: 590, y: 2590, homeX: 590, homeY: 2590, radius: 130, speed: 74, color: '#8ab4ff' },
  { id: 'sp_8', biome: 'volcano', name: 'Roh Magma', x: 2360, y: 2380, homeX: 2360, homeY: 2380, radius: 140, speed: 80, color: '#ff6b4a' },
  { id: 'sp_9', biome: 'volcano', name: 'Golem Obsidian', x: 2480, y: 2560, homeX: 2480, homeY: 2560, radius: 130, speed: 85, color: '#ff3b30' },
];

// Deterministic PRNG for world decoration & obstacles
function mulberry32(seed) {
  let t = seed;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const ROADS = [
  // Center cross & diagonal roads connecting meadow hub to all 4 outer biomes
  { x1: 1600, y1: 1600, x2: 1020, y2: 1040, width: 64 },
  { x1: 1020, y1: 1040, x2: 540, y2: 920, width: 52 },
  { x1: 1020, y1: 1040, x2: 860, y2: 460, width: 52 },

  { x1: 1600, y1: 1600, x2: 2180, y2: 1030, width: 64 },
  { x1: 2180, y1: 1030, x2: 2660, y2: 880, width: 52 },
  { x1: 2180, y1: 1030, x2: 2350, y2: 430, width: 52 },

  { x1: 1600, y1: 1600, x2: 1030, y2: 2170, width: 64 },
  { x1: 1030, y1: 2170, x2: 510, y2: 2320, width: 52 },
  { x1: 1030, y1: 2170, x2: 870, y2: 2740, width: 52 },

  { x1: 1600, y1: 1600, x2: 2170, y2: 2170, width: 64 },
  { x1: 2170, y1: 2170, x2: 2670, y2: 2300, width: 52 },
  { x1: 2170, y1: 2170, x2: 2560, y2: 2720, width: 56 },

  { x1: 1230, y1: 1620, x2: 1960, y2: 1660, width: 56 },
  { x1: 1600, y1: 1410, x2: 1600, y2: 1680, width: 64 },
];

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isNearInteractiveOrRoad(x, y) {
  if (Math.hypot(x - PLAYER_START.x, y - PLAYER_START.y) < 130) return true;
  if (x < 90 || y < 90 || x > WORLD_SIZE - 90 || y > WORLD_SIZE - 90) return true;
  for (const r of ROADS) {
    if (distToSegment(x, y, r.x1, r.y1, r.x2, r.y2) < r.width + 44) return true;
  }
  for (const s of SHRINES) {
    if (Math.hypot(x - s.x, y - s.y) < 120) return true;
  }
  for (const n of NPCS) {
    if (Math.hypot(x - n.x, y - n.y) < 95) return true;
  }
  for (const c of CHESTS) {
    if (Math.hypot(x - c.x, y - c.y) < 85) return true;
  }
  return false;
}

export function generateWorldProps() {
  const rand = mulberry32(20261205);
  const obstacles = [];
  const decor = [];

  // Place deterministic trees, crystals, cacti, boulders, pines, obsidian spires
  for (let i = 0; i < 480; i++) {
    const x = 110 + rand() * (WORLD_SIZE - 220);
    const y = 110 + rand() * (WORLD_SIZE - 220);
    if (isNearInteractiveOrRoad(x, y)) continue;

    // Avoid overlapping existing obstacles too tightly
    let tooClose = false;
    for (let j = obstacles.length - 1; j >= Math.max(0, obstacles.length - 30); j--) {
      if (Math.hypot(x - obstacles[j].x, y - obstacles[j].y) < 62) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const biome = getBiomeAt(x, y);
    const scale = 0.85 + rand() * 0.45;
    let kind = 'tree';
    let radius = 20 * scale;

    if (biome === 'meadow') {
      kind = rand() < 0.72 ? 'tree' : 'rock';
      radius = kind === 'tree' ? 20 * scale : 18 * scale;
    } else if (biome === 'forest') {
      kind = rand() < 0.55 ? 'crystalTree' : rand() < 0.82 ? 'crystal' : 'rock';
      radius = kind === 'crystalTree' ? 21 * scale : 17 * scale;
    } else if (biome === 'desert') {
      kind = rand() < 0.52 ? 'cactus' : rand() < 0.8 ? 'palm' : 'ruin';
      radius = kind === 'ruin' ? 24 * scale : 17 * scale;
    } else if (biome === 'frost') {
      kind = rand() < 0.7 ? 'pine' : 'iceRock';
      radius = 19 * scale;
    } else if (biome === 'volcano') {
      kind = rand() < 0.58 ? 'obsidian' : 'lavaRock';
      radius = 20 * scale;
    }

    obstacles.push({ id: `obs_${i}`, x, y, biome, kind, scale, radius });
  }

  // Non-blocking ground details (flowers, pebbles, runes, snow patches, embers)
  for (let i = 0; i < 750; i++) {
    const x = 40 + rand() * (WORLD_SIZE - 80);
    const y = 40 + rand() * (WORLD_SIZE - 80);
    const biome = getBiomeAt(x, y);
    decor.push({
      x,
      y,
      biome,
      variant: Math.floor(rand() * 4),
      size: 4 + rand() * 8,
      phase: rand() * Math.PI * 2,
    });
  }

  return { obstacles, decor };
}
