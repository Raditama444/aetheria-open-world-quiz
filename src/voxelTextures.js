import * as THREE from 'three';

function makeRng(seed) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function createPixelTexture(size, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createVoxelTexturePack() {
  const rng = makeRng(90909);

  // 1. Night Grass / Mossy Village Ground (32x32 HD voxel)
  const grass = createPixelTexture(
    32,
    (ctx, s) => {
      const palette = ['#1d2b1f', '#243627', '#172319', '#2b402e', '#212b1d'];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    34,
    34
  );

  // 2. Cobblestone / Stone Brick (32x32)
  const cobble = createPixelTexture(
    32,
    (ctx, s) => {
      ctx.fillStyle = '#252930';
      ctx.fillRect(0, 0, s, s);
      const stones = [
        [1, 1, 13, 6], [16, 1, 15, 6],
        [0, 9, 8, 6], [10, 9, 13, 6], [25, 9, 7, 6],
        [1, 17, 14, 6], [17, 17, 14, 6],
        [0, 25, 10, 6], [12, 25, 11, 6], [25, 25, 7, 6],
      ];
      for (const [bx, by, bw, bh] of stones) {
        const shade = 62 + Math.floor(rng() * 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = `rgb(${shade + 18}, ${shade + 20}, ${shade + 24})`;
        ctx.fillRect(bx, by, bw, 1);
        ctx.fillRect(bx, by, 1, bh);
        ctx.fillStyle = `rgb(${shade - 16}, ${shade - 14}, ${shade - 12})`;
        ctx.fillRect(bx, by + bh - 1, bw, 1);
      }
    },
    1,
    1
  );

  // 3. Dark Oak Planks (32x32)
  const woodPlanks = createPixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#3b2618';
    ctx.fillRect(0, 0, s, s);
    for (let row = 0; row < 4; row++) {
      const y = row * 8;
      ctx.fillStyle = row % 2 === 0 ? '#4d3221' : '#432b1c';
      ctx.fillRect(0, y + 1, s, 6);
      ctx.fillStyle = '#26170e';
      ctx.fillRect(0, y, s, 1);
      // Plank seams & grain
      const seamX = (row * 11 + 6) % s;
      ctx.fillRect(seamX, y, 1, 8);
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = '#5c3d29';
        ctx.fillRect(Math.floor(rng() * 28), y + 2 + Math.floor(rng() * 4), 4, 1);
      }
    }
  });

  // 4. Timber Log Bark (32x32)
  const logBark = createPixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#2b1c12';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? '#3a2619' : '#22150d';
      ctx.fillRect(x, 0, 2, s);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = '#180f09';
        ctx.fillRect(x, Math.floor(rng() * s), 1, 3);
      }
    }
  });

  // 5. Roof Shingles (32x32)
  const roof = createPixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#1d1619';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const offset = (y / 4) % 2 === 0 ? 0 : 2;
        const v = 32 + Math.floor(rng() * 18);
        ctx.fillStyle = `rgb(${v + 8}, ${v}, ${v + 4})`;
        ctx.fillRect((x + offset) % s, y, 3, 3);
      }
    }
  });

  // 6. Glowing / Boarded House Window (32x32)
  const windowLit = createPixelTexture(32, (ctx, s) => {
    ctx.fillStyle = '#2b1b12';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(4, 4, 10, 10);
    ctx.fillRect(18, 4, 10, 10);
    ctx.fillRect(4, 18, 10, 10);
    ctx.fillRect(18, 18, 10, 10);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillRect(20, 19, 4, 4);
  });

  // 7. Voxel Leaves (32x32)
  const leaves = createPixelTexture(32, (ctx, s) => {
    const greens = ['#15251a', '#1b3021', '#101d14', '#223b29'];
    for (let y = 0; y < s; y += 2) {
      for (let x = 0; x < s; x += 2) {
        ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
        ctx.fillRect(x, y, 2, 2);
      }
    }
  });

  // 8. Shimmering Night River Water (32x32)
  const water = createPixelTexture(
    32,
    (ctx, s) => {
      ctx.fillStyle = '#0c273b';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 4) {
          const v = rng();
          ctx.fillStyle = v > 0.78 ? '#1e5273' : v > 0.4 ? '#11344d' : '#091f30';
          ctx.fillRect(x, y, 4, 2);
        }
      }
    },
    14,
    2
  );

  // 9. Dirt Path (32x32)
  const dirtPath = createPixelTexture(
    32,
    (ctx, s) => {
      const browns = ['#382b20', '#2e231a', '#423326', '#261d15'];
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          ctx.fillStyle = browns[Math.floor(rng() * browns.length)];
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    10,
    2
  );

  return { grass, cobble, woodPlanks, logBark, roof, windowLit, leaves, water, dirtPath };
}
