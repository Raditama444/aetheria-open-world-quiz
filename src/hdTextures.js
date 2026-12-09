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

function createCanvasTex(size, drawFn, repeatX = 1, repeatY = 1, isSRGB = true) {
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
  return { tex, canvas };
}

// Convert a grayscale heightmap canvas into a tangent-space Normal Map for real PBR lighting
function heightCanvasToNormalTex(heightCanvas, strength = 2.6, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      let nx = (hL - hR) * strength;
      let ny = (hU - hD) * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createHDTexturePack() {
  const rng = makeRng(771199);

  // 1. Damp Night Soil & Mossy Grass (512x512 Albedo + Normal + Roughness)
  const grassObj = createCanvasTex(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#132016';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1200; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const r = 4 + rng() * 18;
        ctx.fillStyle = rng() > 0.48 ? 'rgba(32, 54, 34, 0.32)' : 'rgba(14, 21, 16, 0.42)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 2400; i++) {
        const x = rng() * s;
        const y = rng() * s;
        ctx.strokeStyle = rng() > 0.4 ? 'rgba(56, 88, 52, 0.36)' : 'rgba(24, 38, 25, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 5, y - 5 - rng() * 7);
        ctx.stroke();
      }
    },
    36,
    36
  );
  const grassNormal = heightCanvasToNormalTex(grassObj.canvas, 3.0, 36, 36);

  // 2. Aged Weathered Wood Planks (512x512 Albedo + Normal + Roughness)
  const woodHeight = createCanvasTex(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, s, s);
      for (let p = 0; p < 8; p++) {
        const y = p * 64;
        ctx.fillStyle = '#181818';
        ctx.fillRect(0, y, s, 4);
        for (let g = 0; g < 90; g++) {
          const shade = 110 + Math.floor(rng() * 75);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.fillRect(rng() * s, y + 5 + rng() * 54, 25 + rng() * 110, 1.5 + rng() * 2);
        }
      }
    },
    1,
    1,
    false
  );
  const woodNormal = heightCanvasToNormalTex(woodHeight.canvas, 3.4, 1, 1);

  const wood = createCanvasTex(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#4f3523');
    grad.addColorStop(0.5, '#422c1d');
    grad.addColorStop(1, '#362317');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let p = 0; p < 8; p++) {
      const y = p * 64;
      ctx.fillStyle = 'rgba(14, 8, 4, 0.78)';
      ctx.fillRect(0, y, s, 4);
      for (let g = 0; g < 90; g++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(104, 72, 48, 0.28)' : 'rgba(22, 13, 8, 0.3)';
        ctx.fillRect(rng() * s, y + 5 + rng() * 54, 24 + rng() * 110, 1.8);
      }
      // Nail heads
      ctx.fillStyle = 'rgba(20, 20, 22, 0.75)';
      ctx.beginPath();
      ctx.arc(14, y + 16, 2.5, 0, Math.PI * 2);
      ctx.arc(14, y + 48, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 3. Natural Tree Bark (512x512 Albedo + Normal)
  const barkObj = createCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#2b1c14';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(15, 9, 6, 0.65)' : 'rgba(72, 49, 35, 0.4)';
      ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 6, 28 + rng() * 85);
    }
  });
  const barkNormal = heightCanvasToNormalTex(barkObj.canvas, 4.0, 1, 1);

  // 4. Aged Stone Masonry (512x512 Albedo + Normal)
  const stoneObj = createCanvasTex(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#1e2229';
      ctx.fillRect(0, 0, s, s);
      for (let row = 0; row < 8; row++) {
        const bh = s / 8;
        const offset = (row % 2) * 32;
        for (let col = -1; col < 8; col++) {
          const bx = col * 64 + offset;
          const by = row * bh;
          const shade = 70 + Math.floor(rng() * 35);
          ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
          ctx.beginPath();
          ctx.roundRect(bx + 3, by + 3, 58, bh - 6, 6);
          ctx.fill();
          // Subtle moss / mineral specks
          for (let m = 0; m < 8; m++) {
            ctx.fillStyle = rng() > 0.7 ? 'rgba(42, 66, 44, 0.35)' : 'rgba(20, 24, 30, 0.25)';
            ctx.fillRect(bx + 6 + rng() * 44, by + 6 + rng() * (bh - 14), 4 + rng() * 6, 3 + rng() * 5);
          }
        }
      }
    },
    2,
    1
  );
  const stoneNormal = heightCanvasToNormalTex(stoneObj.canvas, 3.8, 2, 1);

  // 5. Roof Shingles (512x512 Albedo + Normal)
  const roofObj = createCanvasTex(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#161114';
      ctx.fillRect(0, 0, s, s);
      for (let row = 0; row < 16; row++) {
        const y = row * (s / 16);
        const off = (row % 2) * 16;
        for (let col = -1; col < 18; col++) {
          const v = 36 + Math.floor(rng() * 24);
          ctx.fillStyle = `rgb(${v + 10}, ${v + 2}, ${v + 5})`;
          ctx.fillRect(col * 32 + off, y + 2, 30, s / 16 - 3);
        }
      }
    },
    3,
    2
  );
  const roofNormal = heightCanvasToNormalTex(roofObj.canvas, 3.2, 3, 2);

  // 6. Wet Muddy Village Road with Specular Puddles (512x512 Albedo + Normal + RoughnessMap!)
  const roadObj = createCanvasTex(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#2d2219';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(68, 51, 38, 0.34)' : 'rgba(20, 14, 10, 0.42)';
        ctx.beginPath();
        ctx.arc(rng() * s, rng() * s, 1.5 + rng() * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      // Darker damp puddle patches
      for (let p = 0; p < 14; p++) {
        ctx.fillStyle = 'rgba(15, 12, 11, 0.52)';
        ctx.beginPath();
        ctx.ellipse(rng() * s, rng() * s, 18 + rng() * 34, 10 + rng() * 20, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1
  );
  const roadNormal = heightCanvasToNormalTex(roadObj.canvas, 2.8, 1, 1);
  const roadRoughness = createCanvasTex(
    512,
    (ctx, s) => {
      // High roughness (matte dirt ~235) with glossy wet puddle zones (~35)
      ctx.fillStyle = 'rgb(235, 235, 235)';
      ctx.fillRect(0, 0, s, s);
      for (let p = 0; p < 14; p++) {
        ctx.fillStyle = 'rgb(38, 38, 38)';
        ctx.beginPath();
        ctx.ellipse(rng() * s, rng() * s, 18 + rng() * 34, 10 + rng() * 20, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1,
    false
  );

  // 7. Realistic Flowing Night Water Albedo + Isotropic Normal Map (1:1 world-meter UV)
  const waterObj = createCanvasTex(
    512,
    (ctx, s) => {
      const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 20, s * 0.5, s * 0.5, s * 0.72);
      grad.addColorStop(0, '#0f3a52');
      grad.addColorStop(0.55, '#0b2d42');
      grad.addColorStop(1, '#082334');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Subtle organic water caustics & sediment dappling (no stretched lines)
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() > 0.48 ? 'rgba(94, 175, 212, 0.08)' : 'rgba(6, 24, 38, 0.14)';
        ctx.beginPath();
        ctx.ellipse(
          rng() * s,
          rng() * s,
          6 + rng() * 18,
          4 + rng() * 14,
          rng() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      for (let i = 0; i < 160; i++) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.09)';
        ctx.lineWidth = 1.2 + rng() * 1.6;
        const wx = rng() * s;
        const wy = rng() * s;
        const ang = rng() * Math.PI;
        const len = 14 + rng() * 26;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(
          wx + Math.cos(ang + 0.4) * len * 0.5,
          wy + Math.sin(ang + 0.4) * len * 0.5,
          wx + Math.cos(ang) * len,
          wy + Math.sin(ang) * len
        );
        ctx.stroke();
      }
    },
    1,
    1
  );

  const waterNormal = createCanvasTex(
    512,
    (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      const tau = Math.PI * 2;
      // Seamless multi-directional wave octaves for natural isotropic ripples
      const waves = [
        [3, 2, 18, 0.4],
        [-2, 4, 16, 1.2],
        [5, -3, 12, 2.1],
        [-6, -4, 10, 0.7],
        [8, 5, 7, 1.9],
        [-4, 9, 6, 2.8],
      ];
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const u = (x / s) * tau;
          const v = (y / s) * tau;
          let dx = 0;
          let dy = 0;
          for (const [fx, fy, amp, ph] of waves) {
            const c = Math.cos(u * fx + v * fy + ph);
            dx += c * fx * amp * 0.28;
            dy += c * fy * amp * 0.28;
          }
          const idx = (y * s + x) * 4;
          d[idx] = Math.max(0, Math.min(255, 128 + dx));
          d[idx + 1] = Math.max(0, Math.min(255, 128 + dy));
          d[idx + 2] = 240;
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    1,
    1,
    false
  );

  // 8. Warm Cottage Window (256x256)
  const windowGlow = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#1e120a';
    ctx.fillRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s / 2, s / 2, 14, s / 2, s / 2, s * 0.52);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.55, '#f59e0b');
    g.addColorStop(1, '#78350f');
    ctx.fillStyle = g;
    ctx.fillRect(16, 16, s - 32, s - 32);
    ctx.fillStyle = '#1e120a';
    ctx.fillRect(s / 2 - 6, 12, 12, s - 24);
    ctx.fillRect(12, s / 2 - 6, s - 24, 12);
  });

  // 9. Foliage Leaf Texture (512x512 Albedo + Normal)
  const foliageObj = createCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#142619';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(34, 62, 39, 0.55)' : 'rgba(12, 24, 15, 0.58)';
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 4 + rng() * 9, 2.5 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const foliageNormal = heightCanvasToNormalTex(foliageObj.canvas, 2.6, 1, 1);

  // 10. Grass Blade Vertical Gradient
  const grassBlade = createCanvasTex(64, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, s, 0, 0);
    grad.addColorStop(0, '#0e2013');
    grad.addColorStop(0.55, '#21542c');
    grad.addColorStop(1, '#4f9959');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  // 11. Soft Volumetric Ground Mist Sprite Texture (256x256)
  const mistSprite = createCanvasTex(256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 12, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(186, 210, 240, 0.24)');
    g.addColorStop(0.45, 'rgba(148, 175, 210, 0.11)');
    g.addColorStop(1, 'rgba(148, 175, 210, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // 12. Realistic Lunar Surface Texture (256x256 Maria seas & craters)
  const moonTex = createCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d4dde8';
    ctx.fillRect(0, 0, s, s);
    // Lunar Maria (dark basaltic plains)
    for (let i = 0; i < 18; i++) {
      const mx = rng() * s;
      const my = rng() * s;
      const mr = 16 + rng() * 34;
      const g = ctx.createRadialGradient(mx, my, mr * 0.15, mx, my, mr);
      g.addColorStop(0, 'rgba(92, 104, 122, 0.55)');
      g.addColorStop(1, 'rgba(92, 104, 122, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Impact Craters
    for (let c = 0; c < 65; c++) {
      const cx = rng() * s;
      const cy = rng() * s;
      const cr = 2 + rng() * 9;
      ctx.fillStyle = 'rgba(72, 82, 98, 0.45)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(235, 242, 252, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx - 0.8, cy - 0.8, cr, 0, Math.PI);
      ctx.stroke();
    }
  });

  // 13. Soft Radial Star Point Sprite (32x32)
  const starSprite = createCanvasTex(32, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.28, 'rgba(220, 235, 255, 0.75)');
    g.addColorStop(1, 'rgba(200, 220, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  return {
    grass: grassObj.tex,
    grassNormal,
    wood: wood.tex,
    woodNormal,
    bark: barkObj.tex,
    barkNormal,
    stone: stoneObj.tex,
    stoneNormal,
    roof: roofObj.tex,
    roofNormal,
    road: roadObj.tex,
    roadNormal,
    roadRoughness: roadRoughness.tex,
    water: waterObj.tex,
    waterNormal: waterNormal.tex,
    windowGlow: windowGlow.tex,
    foliage: foliageObj.tex,
    foliageNormal,
    grassBlade: grassBlade.tex,
    mistSprite: mistSprite.tex,
    moonTex: moonTex.tex,
    starSprite: starSprite.tex,
  };
}
