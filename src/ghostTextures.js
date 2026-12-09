import * as THREE from 'three';

function makeCanvasTex(width, height, drawFn, isSRGB = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addCorpseSkinPoresAndVeins(ctx, w, h, seed = 42, pale = false) {
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  // Fine organic skin pores, mottling & livor mortis blotches
  for (let i = 0; i < 950; i++) {
    ctx.fillStyle = rand() > 0.45
      ? `rgba(28, 22, 34, ${pale ? 0.06 : 0.09})`
      : `rgba(232, 236, 244, ${pale ? 0.07 : 0.05})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 0.8 + rand() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subdermal necrotic veins along cheeks, forehead & temples
  ctx.strokeStyle = pale ? 'rgba(42, 34, 58, 0.25)' : 'rgba(68, 14, 22, 0.24)';
  ctx.lineWidth = 1.05;
  for (let v = 0; v < 26; v++) {
    let x = w * (0.3 + rand() * 0.4);
    let y = h * (0.24 + rand() * 0.52);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 6; step++) {
      x += (rand() - 0.5) * 14;
      y += (rand() - 0.5) * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function makeHairTexture(baseRgb, highlightRgb, seed = 77) {
  return makeCanvasTex(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let s = seed;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    // Draw hundreds of tapered natural hair strands with wispy ragged bottom tips
    for (let i = 0; i < 360; i++) {
      const startX = (0.04 + rand() * 0.92) * w;
      const tipY = h * (0.64 + rand() * 0.35);
      const wave1 = (rand() - 0.5) * 16;
      const wave2 = (rand() - 0.5) * 20;
      const bright = rand();
      const col = bright > 0.72 ? highlightRgb : baseRgb;
      const alpha = 0.45 + rand() * 0.5;

      const grad = ctx.createLinearGradient(0, 0, 0, tipY);
      grad.addColorStop(0, `rgba(${col}, ${alpha})`);
      grad.addColorStop(0.7, `rgba(${col}, ${alpha * 0.88})`);
      grad.addColorStop(1, `rgba(${col}, 0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2 + rand() * 2.8;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.bezierCurveTo(startX + wave1, tipY * 0.35, startX + wave2, tipY * 0.7, startX + wave1 * 0.5, tipY);
      ctx.stroke();
    }
  });
}

export function createHorrorGhostTextures() {
  // 1. NORMAL GHOST (Image 1: Pale gaunt corpse skin, dark scarred lips & bloody eye-area shadow)
  const normalFace = makeCanvasTex(512, 256, (ctx, w, h) => {
    const skinGrad = ctx.createRadialGradient(w * 0.5, h * 0.52, 18, w * 0.5, h * 0.52, 195);
    skinGrad.addColorStop(0, '#c4bdc8');
    skinGrad.addColorStop(0.62, '#847b8c');
    skinGrad.addColorStop(1, '#26222c');
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, w, h);
    addCorpseSkinPoresAndVeins(ctx, w, h, 101);

    // Dark recessed bruise under eye bandage & cheekbones
    for (const sx of [w * 0.42, w * 0.58]) {
      const bruise = ctx.createRadialGradient(sx, h * 0.43, 4, sx, h * 0.44, 34);
      bruise.addColorStop(0, 'rgba(32, 8, 14, 0.82)');
      bruise.addColorStop(1, 'rgba(32, 8, 14, 0)');
      ctx.fillStyle = bruise;
      ctx.beginPath();
      ctx.arc(sx, h * 0.44, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheek hollow & nose bridge shading
    ctx.fillStyle = 'rgba(26, 18, 32, 0.42)';
    ctx.beginPath();
    ctx.ellipse(w * 0.415, h * 0.62, 16, 26, 0.35, 0, Math.PI * 2);
    ctx.ellipse(w * 0.585, h * 0.62, 16, 26, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Eerie realistic dark split smile
    ctx.strokeStyle = '#12070c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.435, h * 0.725);
    ctx.quadraticCurveTo(w * 0.5, h * 0.785, w * 0.565, h * 0.715);
    ctx.stroke();

    // Stained skin blood smear peeking below bandage
    ctx.strokeStyle = 'rgba(90, 8, 12, 0.8)';
    ctx.lineWidth = 2.6;
    for (const bx of [w * 0.43, w * 0.45, w * 0.56]) {
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.46);
      ctx.quadraticCurveTo(bx - 3, h * 0.55, bx + 2, h * 0.62);
      ctx.stroke();
    }
  });

  // 2. ABNORMAL GHOST (Image 2: Sunken eye sockets, blood tears, bruised gaunt cheeks around 3D eyeballs & 3D mouth)
  const abnormalFace = makeCanvasTex(512, 256, (ctx, w, h) => {
    const skin = ctx.createRadialGradient(w * 0.5, h * 0.5, 22, w * 0.5, h * 0.5, 195);
    skin.addColorStop(0, '#c2b9b4');
    skin.addColorStop(0.58, '#877975');
    skin.addColorStop(1, '#241b1c');
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);
    addCorpseSkinPoresAndVeins(ctx, w, h, 202);

    // Deep darkened orbital sockets (3D eyeballs sit inside these!)
    for (const ex of [w * 0.425, w * 0.575]) {
      const sock = ctx.createRadialGradient(ex, h * 0.415, 6, ex, h * 0.415, 34);
      sock.addColorStop(0, '#070203');
      sock.addColorStop(0.55, 'rgba(54, 12, 14, 0.88)');
      sock.addColorStop(1, 'rgba(54, 12, 14, 0)');
      ctx.fillStyle = sock;
      ctx.beginPath();
      ctx.arc(ex, h * 0.415, 34, 0, Math.PI * 2);
      ctx.fill();

      // Viscous dark crimson blood tears streaming down sculpted cheeks
      ctx.strokeStyle = 'rgba(58, 5, 9, 0.92)';
      ctx.lineWidth = 3.2;
      for (let t = -12; t <= 12; t += 4.8) {
        ctx.beginPath();
        ctx.moveTo(ex + t * 0.8, h * 0.45);
        ctx.bezierCurveTo(ex + t - 4, h * 0.58, ex + t + 5, h * 0.72, ex + t * 0.65, h * 0.9);
        ctx.stroke();
      }
    }

    // Hollow cheek wrinkles
    ctx.strokeStyle = 'rgba(32, 14, 16, 0.45)';
    ctx.lineWidth = 2.5;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * (0.5 + sgn * 0.05), h * 0.56);
      ctx.quadraticCurveTo(w * (0.5 + sgn * 0.09), h * 0.68, w * (0.5 + sgn * 0.06), h * 0.84);
      ctx.stroke();
    }

    // Deep bloodied mouth cavity shadow (matching sculpted 3D jaw indent)
    const maw = ctx.createRadialGradient(w * 0.5, h * 0.76, 6, w * 0.5, h * 0.76, 36);
    maw.addColorStop(0, '#020001');
    maw.addColorStop(0.68, '#1a0306');
    maw.addColorStop(1, 'rgba(56, 12, 15, 0)');
    ctx.fillStyle = maw;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.76, 28, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // 3. BOSS GHOST (Image 3: Deathly chalk-white corpse skin, dark eye hollows, torn bloody lip edges around 3D teeth)
  const bossFace = makeCanvasTex(512, 256, (ctx, w, h) => {
    const skin = ctx.createRadialGradient(w * 0.5, h * 0.48, 28, w * 0.5, h * 0.48, 200);
    skin.addColorStop(0, '#eef2f7');
    skin.addColorStop(0.58, '#c2cbd6');
    skin.addColorStop(1, '#1a2230');
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);
    addCorpseSkinPoresAndVeins(ctx, w, h, 303, true);

    // Deep pitch-dark eye hollows behind 3D milky eyes
    for (const ex of [w * 0.425, w * 0.575]) {
      const hollow = ctx.createRadialGradient(ex, h * 0.4, 5, ex, h * 0.4, 30);
      hollow.addColorStop(0, '#04050a');
      hollow.addColorStop(0.65, 'rgba(14, 18, 28, 0.85)');
      hollow.addColorStop(1, 'rgba(14, 18, 28, 0)');
      ctx.fillStyle = hollow;
      ctx.beginPath();
      ctx.arc(ex, h * 0.4, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // Torn bloody flesh & cheek striations around gaping 3D maw
    const maw = ctx.createRadialGradient(w * 0.5, h * 0.76, 12, w * 0.5, h * 0.76, 46);
    maw.addColorStop(0, '#010001');
    maw.addColorStop(0.65, '#3b0410');
    maw.addColorStop(0.88, 'rgba(72, 6, 16, 0.75)');
    maw.addColorStop(1, 'rgba(72, 6, 16, 0)');
    ctx.fillStyle = maw;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.76, 38, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 4, 14, 0.85)';
    ctx.lineWidth = 2.2;
    for (let i = -30; i <= 30; i += 3.5) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i, h * 0.6);
      ctx.lineTo(w * 0.5 + i * 1.08, h * 0.68);
      ctx.stroke();
    }
  });

  // 4. Bloodied Gauze Bandage Texture (Normal Ghost)
  const bandageTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#cfc9be';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(84, 78, 70, 0.35)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    const splatters = [
      [w * 0.25, h * 0.45, 22, 'rgba(92, 8, 12, 0.88)'],
      [w * 0.32, h * 0.65, 16, 'rgba(130, 14, 20, 0.82)'],
      [w * 0.62, h * 0.38, 24, 'rgba(84, 7, 11, 0.9)'],
      [w * 0.72, h * 0.68, 15, 'rgba(58, 4, 8, 0.88)'],
      [w * 0.48, h * 0.28, 14, 'rgba(105, 12, 16, 0.78)'],
    ];
    for (const [bx, by, br, col] of splatters) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 5. Realistic Dark Woven Tattered Linen Cloth + Normal Map + Ragged Bottom Alpha
  const darkCloth = makeCanvasTex(256, 256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    let seed = 555;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    // Base cloth with tattered ragged hem at bottom (y > 0.82*s)
    ctx.fillStyle = '#19171c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.lineTo(s, s * 0.86);
    for (let x = s; x >= 0; x -= 8) {
      const tear = s * (0.82 + rand() * 0.17);
      ctx.lineTo(x, tear);
    }
    ctx.closePath();
    ctx.fill();

    // Vertical fabric weave, grime & frayed threads
    for (let i = 0; i < 420; i++) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(42, 38, 48, 0.38)' : 'rgba(6, 5, 8, 0.45)';
      ctx.lineWidth = 1 + rand() * 1.5;
      const x = rand() * s;
      const y = rand() * s * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 3, y + 18 + rand() * 34);
      ctx.stroke();
    }
    // Damp dirt blotches near bottom
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(10, 9, 12, 0.55)';
      ctx.beginPath();
      ctx.arc(rand() * s, s * (0.68 + rand() * 0.25), 6 + rand() * 16, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Blood-splattered tattered shroud/shirt texture for Boss (with ragged hem)
  const bloodShroud = makeCanvasTex(256, 256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    let seed = 888;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    ctx.fillStyle = '#aeb8c6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.lineTo(s, s * 0.88);
    for (let x = s; x >= 0; x -= 8) {
      ctx.lineTo(x, s * (0.8 + rand() * 0.19));
    }
    ctx.closePath();
    ctx.fill();

    // Dirty mold/grime & dried blood stains + vertical streaks
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rand() > 0.35 ? 'rgba(30, 38, 48, 0.28)' : 'rgba(84, 8, 14, 0.65)';
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s * 0.9, 4 + rand() * 16, 12 + rand() * 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 7. Wispy Organic Hair Textures (Silver for Normal, Jet-Black for Boss)
  const silverHairTex = makeHairTexture('152, 166, 184', '212, 224, 240', 313);
  const blackHairTex = makeHairTexture('14, 14, 18', '42, 46, 56', 414);

  // 8. Woven Cloth Bump/Normal & Skin Micro-Normal Textures
  const skinBump = makeCanvasTex(
    256,
    256,
    (ctx, s) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, s, s);
      let seed = 999;
      const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const img = ctx.getImageData(0, 0, s, s);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (r() - 0.5) * 22;
        d[i] = Math.max(0, Math.min(255, 128 + n));
        d[i + 1] = Math.max(0, Math.min(255, 128 + n));
        d[i + 2] = 248;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    },
    false
  );

  const clothNormal = makeCanvasTex(
    256,
    256,
    (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const idx = (y * s + x) * 4;
          const weaveX = Math.sin(x * 1.2) * 22 + Math.sin(x * 0.25 + y * 0.1) * 14;
          const weaveY = Math.cos(y * 1.2) * 22;
          d[idx] = Math.max(0, Math.min(255, 128 + weaveX));
          d[idx + 1] = Math.max(0, Math.min(255, 128 + weaveY));
          d[idx + 2] = 238;
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    false
  );

  return {
    normalFace,
    abnormalFace,
    bossFace,
    bandageTex,
    darkCloth,
    bloodShroud,
    silverHairTex,
    blackHairTex,
    skinBump,
    clothNormal,
  };
}
