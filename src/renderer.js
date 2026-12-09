import { BIOMES, CHESTS, NPCS, ROADS, SHRINES, WORLD_SIZE, getBiomeAt } from './data/worldData.js';

export class WorldRenderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.ambientParticles = [];
    this.initAmbientParticles();
  }

  initAmbientParticles() {
    for (let i = 0; i < 90; i++) {
      this.ambientParticles.push({
        x: Math.random() * WORLD_SIZE,
        y: Math.random() * WORLD_SIZE,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        size: 1.5 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  render(state, timeSec) {
    const { ctx, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;
    const camX = state.camera.x + (state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0);
    const camY = state.camera.y + (state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0);

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(-camX, -camY);

    this.drawTerrain(ctx, camX, camY, width, height, timeSec);
    this.drawRoadsAndPlaza(ctx, camX, camY, width, height, timeSec);
    this.drawDecor(ctx, state.world.decor, camX, camY, width, height, timeSec);

    // Collect Y-sorted drawable entities in view
    const drawables = [];
    const pad = 140;

    for (const obs of state.world.obstacles) {
      if (obs.x < camX - pad || obs.x > camX + width + pad || obs.y < camY - pad || obs.y > camY + height + pad) continue;
      drawables.push({ y: obs.y, draw: () => this.drawObstacle(ctx, obs, timeSec) });
    }

    for (const chest of CHESTS) {
      if (chest.x < camX - pad || chest.x > camX + width + pad || chest.y < camY - pad || chest.y > camY + height + pad) continue;
      const opened = state.openedChests.includes(chest.id);
      drawables.push({
        y: chest.y,
        draw: () => this.drawChest(ctx, chest, opened, state.nearestInteractable?.id === chest.id, timeSec),
      });
    }

    for (const shrine of SHRINES) {
      if (shrine.x < camX - pad || shrine.x > camX + width + pad || shrine.y < camY - pad || shrine.y > camY + height + pad) continue;
      const solved = state.solvedShrines.includes(shrine.id);
      drawables.push({
        y: shrine.y,
        draw: () => this.drawShrine(ctx, shrine, solved, state.nearestInteractable?.id === shrine.id, timeSec),
      });
    }

    for (const npc of NPCS) {
      if (npc.x < camX - pad || npc.x > camX + width + pad || npc.y < camY - pad || npc.y > camY + height + pad) continue;
      const dueled = state.dueledNpcs.includes(npc.id);
      drawables.push({
        y: npc.y,
        draw: () => this.drawNPC(ctx, npc, dueled, state.nearestInteractable?.id === npc.id, timeSec),
      });
    }

    for (const spirit of state.spirits) {
      if (spirit.defeated) continue;
      if (spirit.x < camX - pad || spirit.x > camX + width + pad || spirit.y < camY - pad || spirit.y > camY + height + pad) continue;
      drawables.push({ y: spirit.y, draw: () => this.drawSpirit(ctx, spirit, timeSec) });
    }

    drawables.push({ y: state.player.y, draw: () => this.drawPlayer(ctx, state.player, timeSec) });

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();

    this.drawAmbientParticles(ctx, camX, camY, width, height, timeSec);
    this.drawEffects(ctx, state.floatingTexts, state.burstParticles);
    this.drawWorldBorder(ctx);

    ctx.restore();

    // Subtle atmospheric lighting overlay (day/dusk cycle)
    this.drawAtmosphereOverlay(ctx, width, height, state.player, timeSec);
    this.drawMinimap(state, timeSec);
  }

  drawTerrain(ctx, camX, camY, width, height) {
    const tileSize = 80;
    const startCol = Math.max(0, Math.floor(camX / tileSize));
    const endCol = Math.min(WORLD_SIZE / tileSize - 1, Math.ceil((camX + width) / tileSize));
    const startRow = Math.max(0, Math.floor(camY / tileSize));
    const endRow = Math.min(WORLD_SIZE / tileSize - 1, Math.ceil((camY + height) / tileSize));

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const tx = col * tileSize;
        const ty = row * tileSize;
        const biomeId = getBiomeAt(tx + tileSize / 2, ty + tileSize / 2);
        const biome = BIOMES[biomeId];
        ctx.fillStyle = (row + col) % 2 === 0 ? biome.groundA : biome.groundB;
        ctx.fillRect(tx, ty, tileSize + 0.5, tileSize + 0.5);
      }
    }

    // Sanctuary ring border around Meadow
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.28)';
    ctx.lineWidth = 8;
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    ctx.arc(1600, 1600, 640, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawRoadsAndPlaza(ctx, camX, camY, width, height, timeSec) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw road borders first
    for (const r of ROADS) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = r.width + 10;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();
    }

    for (const r of ROADS) {
      const midBiome = BIOMES[getBiomeAt((r.x1 + r.x2) / 2, (r.y1 + r.y2) / 2)];
      ctx.strokeStyle = midBiome.pathColor;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();
    }

    // Central Sanctuary Stone Plaza
    if (1600 > camX - 240 && 1600 < camX + width + 240 && 1600 > camY - 240 && 1600 < camY + height + 240) {
      ctx.fillStyle = '#d7cab0';
      ctx.beginPath();
      ctx.arc(1600, 1600, 145, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#9c8f76';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Compass rune ring
      ctx.strokeStyle = `rgba(92, 225, 230, ${0.35 + Math.sin(timeSec * 2) * 0.15})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(1600, 1600, 92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(70, 62, 50, 0.32)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ALUN-ALUN AETHERIA', 1600, 1604);
    }

    ctx.restore();
  }

  drawDecor(ctx, decor, camX, camY, width, height, timeSec) {
    for (const d of decor) {
      if (d.x < camX - 20 || d.x > camX + width + 20 || d.y < camY - 20 || d.y > camY + height + 20) continue;

      if (d.biome === 'meadow') {
        ctx.fillStyle = d.variant % 2 === 0 ? '#ffe066' : '#ff8fab';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.biome === 'forest') {
        const pulse = 0.4 + 0.4 * Math.sin(timeSec * 3 + d.phase);
        ctx.fillStyle = `rgba(92, 225, 230, ${pulse})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.biome === 'desert') {
        ctx.strokeStyle = 'rgba(179, 126, 48, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - d.size, d.y);
        ctx.quadraticCurveTo(d.x, d.y - 4, d.x + d.size, d.y);
        ctx.stroke();
      } else if (d.biome === 'frost') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.biome === 'volcano') {
        const glow = 0.35 + 0.35 * Math.sin(timeSec * 4 + d.phase);
        ctx.fillStyle = `rgba(255, 107, 74, ${glow})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawObstacle(ctx, obs, timeSec) {
    const { x, y, kind, scale } = obs;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'tree') {
      ctx.fillStyle = '#6e472b';
      ctx.fillRect(-6, -12, 12, 22);
      ctx.fillStyle = '#2d7a36';
      ctx.beginPath();
      ctx.arc(0, -24, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3da348';
      ctx.beginPath();
      ctx.arc(-5, -28, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'crystalTree') {
      ctx.fillStyle = '#395566';
      ctx.fillRect(-5, -12, 10, 22);
      ctx.fillStyle = '#1d9aa8';
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(22, -14);
      ctx.lineTo(-22, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(126, 249, 255, ${0.55 + Math.sin(timeSec * 2.5 + x) * 0.2})`;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(10, -18);
      ctx.lineTo(-6, -18);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'crystal') {
      ctx.fillStyle = '#5ce1e6';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(13, 0);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9fbff';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(5, -4);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'cactus') {
      ctx.fillStyle = '#378f4e';
      ctx.fillRect(-6, -32, 12, 38);
      ctx.fillRect(-16, -24, 10, 8);
      ctx.fillRect(-16, -32, 6, 12);
      ctx.fillRect(6, -19, 10, 8);
      ctx.fillRect(10, -28, 6, 14);
    } else if (kind === 'palm') {
      ctx.fillStyle = '#8b5e34';
      ctx.fillRect(-5, -30, 10, 36);
      ctx.fillStyle = '#4ea854';
      for (let a = 0; a < 5; a++) {
        ctx.save();
        ctx.translate(0, -30);
        ctx.rotate((a * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(14, 0, 15, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (kind === 'ruin') {
      ctx.fillStyle = '#b8945c';
      ctx.fillRect(-18, -22, 36, 26);
      ctx.fillStyle = '#d4b179';
      ctx.fillRect(-21, -26, 42, 8);
      ctx.fillStyle = '#7c5d32';
      ctx.fillRect(-8, -14, 16, 18);
    } else if (kind === 'pine') {
      ctx.fillStyle = '#5a4332';
      ctx.fillRect(-5, -10, 10, 18);
      ctx.fillStyle = '#37677e';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(20, -14);
      ctx.lineTo(-20, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#eef8ff';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(10, -31);
      ctx.lineTo(-10, -31);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'obsidian') {
      ctx.fillStyle = '#241a24';
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(15, 4);
      ctx.lineTo(-15, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff6b4a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(4, -10);
      ctx.lineTo(-3, 2);
      ctx.stroke();
    } else {
      // rock / iceRock / lavaRock
      ctx.fillStyle = kind === 'iceRock' ? '#86b8db' : kind === 'lavaRock' ? '#4a3133' : '#7b848c';
      ctx.beginPath();
      ctx.arc(0, -6, 18, Math.PI, 0);
      ctx.lineTo(18, 6);
      ctx.lineTo(-18, 6);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  drawShrine(ctx, shrine, solved, isNear, timeSec) {
    ctx.save();
    ctx.translate(shrine.x, shrine.y);

    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.2);
    const glowColor = solved ? '92, 225, 230' : shrine.isBoss ? '255, 82, 82' : '255, 209, 102';

    // Aura ring
    ctx.fillStyle = `rgba(${glowColor}, ${0.18 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(0, 0, isNear ? 56 : 46, 0, Math.PI * 2);
    ctx.fill();

    if (isNear) {
      ctx.strokeStyle = `rgba(${glowColor}, 0.9)`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pedestal base
    ctx.fillStyle = '#444b57';
    ctx.beginPath();
    ctx.ellipse(0, 8, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#687385';
    ctx.fillRect(-16, -24, 32, 30);

    // Floating crystal
    const floatY = -42 + Math.sin(timeSec * 3 + shrine.x) * 5;
    ctx.fillStyle = solved ? '#5ce1e6' : shrine.isBoss ? '#ff4d4d' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, floatY - 16);
    ctx.lineTo(12, floatY);
    ctx.lineTo(0, floatY + 16);
    ctx.lineTo(-12, floatY);
    ctx.closePath();
    ctx.fill();

    // Label
    ctx.fillStyle = 'rgba(15, 20, 30, 0.78)';
    ctx.fillRect(-70, 24, 140, 20);
    ctx.fillStyle = solved ? '#7ef9ff' : '#fff3c4';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(solved ? `✓ ${shrine.name}` : shrine.name, 0, 38);

    ctx.restore();
  }

  drawChest(ctx, chest, opened, isNear, timeSec) {
    ctx.save();
    ctx.translate(chest.x, chest.y);

    if (isNear && !opened) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opened ? '#6a4b30' : '#9c622b';
    ctx.fillRect(-14, -10, 28, 18);
    ctx.fillStyle = opened ? '#422c18' : '#d49b38';
    ctx.fillRect(-15, -14, 30, 7);

    if (!opened) {
      ctx.fillStyle = '#ffe66d';
      ctx.fillRect(-3, -6, 6, 7);
      const glint = 0.5 + 0.5 * Math.sin(timeSec * 5 + chest.x);
      ctx.fillStyle = `rgba(255, 245, 160, ${glint})`;
      ctx.beginPath();
      ctx.arc(9, -14, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawNPC(ctx, npc, dueled, isNear, timeSec) {
    ctx.save();
    ctx.translate(npc.x, npc.y);

    if (isNear) {
      ctx.strokeStyle = '#98e06c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Robe
    ctx.fillStyle = npc.robe;
    ctx.beginPath();
    ctx.moveTo(-12, 10);
    ctx.lineTo(-8, -14);
    ctx.lineTo(8, -14);
    ctx.lineTo(12, 10);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#f5cfa0';
    ctx.beginPath();
    ctx.arc(0, -21, 9, 0, Math.PI * 2);
    ctx.fill();

    // Hat / aura
    ctx.fillStyle = npc.color;
    ctx.beginPath();
    ctx.arc(0, -25, 10, Math.PI, 0);
    ctx.fill();

    // Quest/Duel marker
    if (!dueled) {
      const bob = Math.sin(timeSec * 4) * 3;
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -39 + bob);
    }

    ctx.fillStyle = 'rgba(15, 20, 30, 0.78)';
    ctx.fillRect(-54, 16, 108, 17);
    ctx.fillStyle = '#e8f1f5';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, 0, 28);

    ctx.restore();
  }

  drawSpirit(ctx, spirit, timeSec) {
    ctx.save();
    const bob = Math.sin(timeSec * 4 + spirit.homeX) * 4;
    ctx.translate(spirit.x, spirit.y + bob);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 18 - bob, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spirit.color;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = '#181824';
    ctx.beginPath();
    ctx.arc(-4, -2, 2.3, 0, Math.PI * 2);
    ctx.arc(4, -2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20, 12, 16, 0.72)';
    ctx.fillRect(-42, -32, 84, 15);
    ctx.fillStyle = '#ffccd5';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spirit.name, 0, -21);

    ctx.restore();
  }

  drawPlayer(ctx, player, timeSec) {
    ctx.save();
    ctx.translate(player.x, player.y);

    const isMoving = Math.hypot(player.vx, player.vy) > 10;
    const walkBob = isMoving ? Math.abs(Math.sin(timeSec * 12)) * 3.5 : 0;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprint / dash aura
    if (player.sprinting || player.dashTimer > 0) {
      ctx.strokeStyle = 'rgba(126, 249, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, -walkBob);

    // Cloak/body
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(-12, 10);
    ctx.lineTo(-9, -13);
    ctx.lineTo(9, -13);
    ctx.lineTo(12, 10);
    ctx.closePath();
    ctx.fill();

    // Scarf
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-9, -15, 18, 5);

    // Head
    ctx.fillStyle = '#fbd4a8';
    ctx.beginPath();
    ctx.arc(0, -22, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair/hood
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -25, 10, Math.PI, 0);
    ctx.fill();

    // Directional eyes
    const ex = player.facingX * 3;
    const ey = player.facingY * 2;
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-3 + ex, -21 + ey, 1.6, 0, Math.PI * 2);
    ctx.arc(3 + ex, -21 + ey, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawAmbientParticles(ctx, camX, camY, width, height, timeSec) {
    for (const p of this.ambientParticles) {
      p.x += p.vx * 0.016;
      p.y += p.vy * 0.016;
      if (p.y < 0) p.y = WORLD_SIZE;
      if (p.x < 0) p.x = WORLD_SIZE;
      if (p.x > WORLD_SIZE) p.x = 0;

      if (p.x < camX || p.x > camX + width || p.y < camY || p.y > camY + height) continue;

      const biome = getBiomeAt(p.x, p.y);
      ctx.fillStyle =
        biome === 'volcano'
          ? 'rgba(255, 120, 60, 0.7)'
          : biome === 'frost'
            ? 'rgba(240, 250, 255, 0.8)'
            : biome === 'forest'
              ? `rgba(126, 249, 255, ${0.4 + 0.4 * Math.sin(timeSec * 3 + p.phase)})`
              : 'rgba(255, 244, 179, 0.55)';

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEffects(ctx, floatingTexts, burstParticles) {
    for (const bp of burstParticles) {
      ctx.fillStyle = bp.color;
      ctx.globalAlpha = Math.max(0, bp.life);
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  drawWorldBorder(ctx) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, WORLD_SIZE - 10, WORLD_SIZE - 10);
  }

  drawAtmosphereOverlay(ctx, width, height) {
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.75
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(8, 12, 24, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  drawMinimap(state, timeSec) {
    const { mctx, minimapCanvas } = this;
    const size = minimapCanvas.width;
    const scale = size / WORLD_SIZE;

    mctx.clearRect(0, 0, size, size);

    // Draw 4 outer quadrants + center meadow circle
    const half = size / 2;
    mctx.fillStyle = BIOMES.forest.color;
    mctx.fillRect(0, 0, half, half);
    mctx.fillStyle = BIOMES.desert.color;
    mctx.fillRect(half, 0, half, half);
    mctx.fillStyle = BIOMES.frost.color;
    mctx.fillRect(0, half, half, half);
    mctx.fillStyle = BIOMES.volcano.color;
    mctx.fillRect(half, half, half, half);

    mctx.fillStyle = BIOMES.meadow.color;
    mctx.beginPath();
    mctx.arc(half, half, 640 * scale, 0, Math.PI * 2);
    mctx.fill();

    // Roads
    mctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    mctx.lineWidth = 2;
    for (const r of ROADS) {
      mctx.beginPath();
      mctx.moveTo(r.x1 * scale, r.y1 * scale);
      mctx.lineTo(r.x2 * scale, r.y2 * scale);
      mctx.stroke();
    }

    // Chests
    for (const c of CHESTS) {
      if (state.openedChests.includes(c.id)) continue;
      mctx.fillStyle = '#fde047';
      mctx.fillRect(c.x * scale - 1.5, c.y * scale - 1.5, 3, 3);
    }

    // Shrines
    for (const s of SHRINES) {
      const solved = state.solvedShrines.includes(s.id);
      mctx.fillStyle = solved ? '#5ce1e6' : s.isBoss ? '#ff4d4d' : '#ffd166';
      mctx.beginPath();
      mctx.arc(s.x * scale, s.y * scale, solved ? 3.2 : 3.8 + Math.sin(timeSec * 4) * 0.6, 0, Math.PI * 2);
      mctx.fill();
    }

    // Player dot
    mctx.fillStyle = '#ffffff';
    mctx.beginPath();
    mctx.arc(state.player.x * scale, state.player.y * scale, 4.5, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = '#1d4ed8';
    mctx.lineWidth = 2;
    mctx.stroke();
  }
}
