import { sfx } from './audio.js';
import { BIOME_TOPICS, DEFAULT_QUESTIONS } from './data/questions.js';
import {
  BIOMES,
  CHESTS,
  INITIAL_SPIRITS,
  NPCS,
  PLAYER_START,
  SHRINES,
  WORLD_SIZE,
  generateWorldProps,
  getBiomeAt,
} from './data/worldData.js';
import { WorldRenderer } from './renderer.js';

const SAVE_KEY = 'aetheria_quiz_save_v1';
const CUSTOM_Q_KEY = 'aetheria_custom_questions_v1';

class AetheriaGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.minimapCanvas = document.getElementById('minimapCanvas');
    this.worldMapCanvas = document.getElementById('worldMapCanvas');
    this.renderer = new WorldRenderer(this.canvas, this.minimapCanvas);

    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.lastTime = performance.now();
    this.activeModal = 'title'; // 'title' | 'none' | 'quiz' | 'npc' | 'map' | 'journal' | 'victory'
    this.spiritCooldown = 0;

    this.customQuestions = this.loadCustomQuestions();
    this.state = this.createInitialState();
    this.loadSave();

    this.quizSession = null;
    this.currentNpc = null;

    this.bindUI();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    this.updateHUD();
    requestAnimationFrame((t) => this.loop(t));
  }

  createInitialState() {
    return {
      player: {
        x: PLAYER_START.x,
        y: PLAYER_START.y,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        hp: 5,
        maxHp: 5,
        stamina: 100,
        maxStamina: 100,
        level: 1,
        xp: 0,
        nextXp: 120,
        gold: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        totalAnswered: 0,
        sprinting: false,
        dashTimer: 0,
        dashCooldown: 0,
      },
      inventory: {
        potion: 2,
        fifty: 2,
        hourglass: 2,
      },
      solvedShrines: [],
      openedChests: [],
      dueledNpcs: [],
      defeatedSpirits: [],
      victoryShown: false,
      spirits: INITIAL_SPIRITS.map((s) => ({
        ...s,
        angle: Math.random() * Math.PI * 2,
        defeated: false,
      })),
      world: generateWorldProps(),
      camera: { x: 0, y: 0 },
      nearestInteractable: null,
      floatingTexts: [],
      burstParticles: [],
      shake: 0,
      currentBiome: 'meadow',
    };
  }

  loadCustomQuestions() {
    try {
      const raw = localStorage.getItem(CUSTOM_Q_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  saveCustomQuestions() {
    try {
      localStorage.setItem(CUSTOM_Q_KEY, JSON.stringify(this.customQuestions));
    } catch {
      // Ignore storage quota errors
    }
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.player) Object.assign(this.state.player, saved.player);
      if (saved.inventory) Object.assign(this.state.inventory, saved.inventory);
      if (Array.isArray(saved.solvedShrines)) this.state.solvedShrines = saved.solvedShrines;
      if (Array.isArray(saved.openedChests)) this.state.openedChests = saved.openedChests;
      if (Array.isArray(saved.dueledNpcs)) this.state.dueledNpcs = saved.dueledNpcs;
      if (Array.isArray(saved.defeatedSpirits)) {
        this.state.defeatedSpirits = saved.defeatedSpirits;
        for (const sp of this.state.spirits) {
          sp.defeated = saved.defeatedSpirits.includes(sp.id);
        }
      }
      this.state.victoryShown = Boolean(saved.victoryShown);
      document.getElementById('continueBtn').classList.remove('hidden');
    } catch {
      // Ignore malformed save
    }
  }

  saveProgress() {
    try {
      const payload = {
        player: {
          x: Math.round(this.state.player.x),
          y: Math.round(this.state.player.y),
          hp: this.state.player.hp,
          maxHp: this.state.player.maxHp,
          level: this.state.player.level,
          xp: this.state.player.xp,
          nextXp: this.state.player.nextXp,
          gold: this.state.player.gold,
          streak: this.state.player.streak,
          bestStreak: this.state.player.bestStreak,
          correctCount: this.state.player.correctCount,
          totalAnswered: this.state.player.totalAnswered,
        },
        inventory: this.state.inventory,
        solvedShrines: this.state.solvedShrines,
        openedChests: this.state.openedChests,
        dueledNpcs: this.state.dueledNpcs,
        defeatedSpirits: this.state.defeatedSpirits,
        victoryShown: this.state.victoryShown,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  resetGame() {
    localStorage.removeItem(SAVE_KEY);
    this.state = this.createInitialState();
    this.updateHUD();
    this.showToast('Petualangan baru dimulai dari Alun-Alun Aetheria!');
  }

  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  bindUI() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      this.keys.add(key);

      if (this.activeModal === 'title') {
        if (key === 'enter') this.startGame();
        return;
      }

      if (this.activeModal === 'quiz') {
        if (['1', '2', '3', '4'].includes(key)) {
          this.selectQuizOption(Number(key) - 1);
        } else if (key === 'enter' || key === ' ') {
          e.preventDefault();
          if (this.quizSession?.answered) this.nextQuizQuestion();
        }
        return;
      }

      if (key === 'escape') {
        if (this.activeModal !== 'none' && this.activeModal !== 'title') {
          this.closeModals();
        }
        return;
      }

      if (key === 'm') {
        if (this.activeModal === 'map') this.closeModals();
        else if (this.activeModal === 'none') this.openWorldMap();
        return;
      }

      if (key === 'q') {
        if (this.activeModal === 'journal') this.closeModals();
        else if (this.activeModal === 'none') this.openJournal('progress');
        return;
      }

      if (key === 'e' && this.activeModal === 'none') {
        this.interactWithNearest();
      } else if (key === ' ' && this.activeModal === 'none') {
        e.preventDefault();
        this.triggerDash();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    // Title buttons
    document.getElementById('startNewBtn').addEventListener('click', () => {
      if (localStorage.getItem(SAVE_KEY)) {
        this.resetGame();
      }
      this.startGame();
    });
    document.getElementById('continueBtn').addEventListener('click', () => this.startGame());

    // HUD buttons
    document.getElementById('btnMap').addEventListener('click', () => this.openWorldMap());
    document.getElementById('btnJournal').addEventListener('click', () => this.openJournal('progress'));
    document.getElementById('btnEditor').addEventListener('click', () => this.openJournal('editor'));
    document.getElementById('btnMute').addEventListener('click', () => {
      const muted = sfx.toggleMute();
      document.getElementById('btnMute').textContent = muted ? '🔇' : '🔊';
    });

    // Prompt button (clickable for mouse/touch)
    document.getElementById('interactPrompt').addEventListener('click', () => {
      if (this.activeModal === 'none') this.interactWithNearest();
    });

    // Mobile controls
    const dpadBtns = document.querySelectorAll('[data-dir]');
    dpadBtns.forEach((btn) => {
      const dir = btn.dataset.dir;
      const setDir = (active) => {
        if (!active) {
          this.touchMove.x = 0;
          this.touchMove.y = 0;
          return;
        }
        this.touchMove.x = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        this.touchMove.y = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        setDir(true);
      });
      btn.addEventListener('pointerup', () => setDir(false));
      btn.addEventListener('pointerleave', () => setDir(false));
    });
    document.getElementById('mobileInteractBtn').addEventListener('click', () => {
      if (this.activeModal === 'none') this.interactWithNearest();
    });

    // Quiz buttons
    document.getElementById('quizNextBtn').addEventListener('click', () => this.nextQuizQuestion());
    document.getElementById('quizRetreatBtn').addEventListener('click', () => this.retreatFromQuiz());
    document.getElementById('itemPotionBtn').addEventListener('click', () => this.useQuizItem('potion'));
    document.getElementById('itemFiftyBtn').addEventListener('click', () => this.useQuizItem('fifty'));
    document.getElementById('itemHourglassBtn').addEventListener('click', () => this.useQuizItem('hourglass'));

    // NPC modal buttons
    document.getElementById('npcDuelBtn').addEventListener('click', () => {
      if (!this.currentNpc) return;
      const npc = this.currentNpc;
      this.closeModals();
      this.startQuiz({
        type: 'npc',
        id: npc.id,
        biome: npc.biome,
        title: `Duel Pengetahuan: ${npc.name}`,
        subtitle: BIOME_TOPICS[npc.biome],
        count: 2,
        xpReward: 100,
        goldReward: 75,
        timePerQuestion: 25,
      });
    });
    document.getElementById('npcCloseBtn').addEventListener('click', () => this.closeModals());

    // Map modal & Fast Travel
    document.getElementById('closeMapBtn').addEventListener('click', () => this.closeModals());
    this.worldMapCanvas.addEventListener('click', (e) => this.handleWorldMapClick(e));

    // Journal modal tabs
    document.getElementById('closeJournalBtn').addEventListener('click', () => this.closeModals());
    document.getElementById('tabProgressBtn').addEventListener('click', () => this.switchJournalTab('progress'));
    document.getElementById('tabEditorBtn').addEventListener('click', () => this.switchJournalTab('editor'));
    document.getElementById('customQuestionForm').addEventListener('submit', (e) => this.handleAddCustomQuestion(e));
    document.getElementById('resetSaveBtn').addEventListener('click', () => {
      this.resetGame();
      this.closeModals();
    });

    // Victory modal
    document.getElementById('victoryExploreBtn').addEventListener('click', () => this.closeModals());
  }

  startGame() {
    sfx.ensureCtx();
    sfx.playInteract();
    document.getElementById('titleScreen').classList.add('hidden');
    this.activeModal = 'none';
    this.updateHUD();
    this.showToast('Jelajahi Aetheria! Dekati Menara & tekan [E] untuk memulai kuis.');
  }

  closeModals() {
    document.getElementById('quizModal').classList.add('hidden');
    document.getElementById('npcModal').classList.add('hidden');
    document.getElementById('mapModal').classList.add('hidden');
    document.getElementById('journalModal').classList.add('hidden');
    document.getElementById('victoryModal').classList.add('hidden');
    this.activeModal = 'none';
    this.quizSession = null;
    this.currentNpc = null;
  }

  triggerDash() {
    const p = this.state.player;
    if (p.dashCooldown > 0 || p.stamina < 25) return;
    p.stamina -= 25;
    p.dashTimer = 0.18;
    p.dashCooldown = 0.65;
    sfx.playDash();
    this.spawnBurst(p.x, p.y, '#7ef9ff', 10);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const timeSec = now / 1000;

    if (this.activeModal === 'none') {
      this.updateWorld(dt);
    } else if (this.activeModal === 'quiz' && this.quizSession && !this.quizSession.answered) {
      this.updateQuizTimer(dt);
    }

    this.updateEffects(dt);
    this.renderer.render(this.state, timeSec);
    requestAnimationFrame((t) => this.loop(t));
  }

  updateWorld(dt) {
    const p = this.state.player;
    if (this.spiritCooldown > 0) this.spiritCooldown = Math.max(0, this.spiritCooldown - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

    let ix = this.touchMove.x;
    let iy = this.touchMove.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      p.facingX = ix;
      p.facingY = iy;
    }

    const wantsSprint = this.keys.has('shift') && len > 0 && p.stamina > 2;
    p.sprinting = wantsSprint;

    if (wantsSprint) {
      p.stamina = Math.max(0, p.stamina - 28 * dt);
    } else {
      p.stamina = Math.min(p.maxStamina, p.stamina + 20 * dt);
    }

    const baseSpeed = p.dashTimer > 0 ? 520 : wantsSprint ? 295 : 195;
    p.vx = ix * baseSpeed;
    p.vy = iy * baseSpeed;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // World bounds
    p.x = Math.max(36, Math.min(WORLD_SIZE - 36, p.x));
    p.y = Math.max(36, Math.min(WORLD_SIZE - 36, p.y));

    // Circle collision with obstacles
    const playerRadius = 15;
    for (const obs of this.state.world.obstacles) {
      const dx = p.x - obs.x;
      const dy = p.y - obs.y;
      const dist = Math.hypot(dx, dy);
      const minDist = playerRadius + obs.radius;
      if (dist < minDist && dist > 0.001) {
        const push = minDist - dist;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      }
    }

    // Update camera smoothly
    const targetCamX = Math.max(0, Math.min(WORLD_SIZE - this.canvas.width, p.x - this.canvas.width / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_SIZE - this.canvas.height, p.y - this.canvas.height / 2));
    this.state.camera.x += (targetCamX - this.state.camera.x) * Math.min(1, dt * 10);
    this.state.camera.y += (targetCamY - this.state.camera.y) * Math.min(1, dt * 10);

    // Biome detection
    const newBiome = getBiomeAt(p.x, p.y);
    if (newBiome !== this.state.currentBiome) {
      this.state.currentBiome = newBiome;
      const b = BIOMES[newBiome];
      this.showToast(`Memasuki ${b.name} (${b.subtitle})`);
      this.updateHUD();
    }

    // Update stamina bar smoothly
    document.getElementById('staminaFill').style.width = `${(p.stamina / p.maxStamina) * 100}%`;

    // Find nearest interactable
    let nearest = null;
    let bestDist = 76;

    for (const shrine of SHRINES) {
      const d = Math.hypot(p.x - shrine.x, p.y - shrine.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = { kind: 'shrine', data: shrine, id: shrine.id };
      }
    }
    for (const npc of NPCS) {
      const d = Math.hypot(p.x - npc.x, p.y - npc.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = { kind: 'npc', data: npc, id: npc.id };
      }
    }
    for (const chest of CHESTS) {
      if (this.state.openedChests.includes(chest.id)) continue;
      const d = Math.hypot(p.x - chest.x, p.y - chest.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = { kind: 'chest', data: chest, id: chest.id };
      }
    }

    this.state.nearestInteractable = nearest;
    const promptEl = document.getElementById('interactPrompt');
    if (nearest) {
      promptEl.classList.remove('hidden');
      if (nearest.kind === 'shrine') {
        const solved = this.state.solvedShrines.includes(nearest.id);
        promptEl.textContent = solved
          ? `[E] Latihan Ulang: ${nearest.data.name}`
          : `[E] Aktifkan ${nearest.data.name}`;
      } else if (nearest.kind === 'npc') {
        promptEl.textContent = `[E] Bicara dengan ${nearest.data.name}`;
      } else {
        promptEl.textContent = `[E] Buka Peti Harta Karun`;
      }
    } else {
      promptEl.classList.add('hidden');
    }

    // Roaming Quiz Spirits patrol & encounter
    for (const sp of this.state.spirits) {
      if (sp.defeated) continue;
      sp.angle += dt * (sp.speed / sp.radius);
      sp.x = sp.homeX + Math.cos(sp.angle) * sp.radius;
      sp.y = sp.homeY + Math.sin(sp.angle * 1.3) * (sp.radius * 0.7);

      if (this.spiritCooldown <= 0 && Math.hypot(p.x - sp.x, p.y - sp.y) < 30) {
        this.spiritCooldown = 4;
        sfx.playInteract();
        this.startQuiz({
          type: 'spirit',
          id: sp.id,
          biome: sp.biome,
          title: `Pertarungan Roh: ${sp.name}`,
          subtitle: `Wilayah ${BIOMES[sp.biome].name}`,
          count: 2,
          xpReward: 85,
          goldReward: 65,
          timePerQuestion: 22,
        });
        break;
      }
    }
  }

  updateEffects(dt) {
    if (this.state.shake > 0) this.state.shake = Math.max(0, this.state.shake - dt * 3.5);

    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt * 0.9;
      if (ft.life <= 0) this.state.floatingTexts.splice(i, 1);
    }

    for (let i = this.state.burstParticles.length - 1; i >= 0; i--) {
      const bp = this.state.burstParticles[i];
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.life -= dt * 1.6;
      if (bp.life <= 0) this.state.burstParticles.splice(i, 1);
    }
  }

  spawnFloatingText(x, y, text, color = '#fde047') {
    this.state.floatingTexts.push({ x, y, text, color, life: 1.2 });
  }

  spawnBurst(x, y, color = '#7ef9ff', count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.state.burstParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 3,
        color,
        life: 1,
      });
    }
  }

  interactWithNearest() {
    const item = this.state.nearestInteractable;
    if (!item) return;
    sfx.playInteract();

    if (item.kind === 'shrine') {
      const s = item.data;
      this.startQuiz({
        type: 'shrine',
        id: s.id,
        biome: s.biome,
        title: s.isBoss ? `⚔️ Ujian Akhir: ${s.name}` : `⛩️ ${s.name}`,
        subtitle: `${BIOMES[s.biome].name} • ${BIOME_TOPICS[s.biome]}`,
        count: s.questionCount,
        xpReward: s.xpReward,
        goldReward: s.goldReward,
        timePerQuestion: s.isBoss ? 30 : 25,
        isBoss: Boolean(s.isBoss),
      });
    } else if (item.kind === 'chest') {
      const c = item.data;
      this.startQuiz({
        type: 'chest',
        id: c.id,
        biome: c.biome,
        title: '🪙 Teka-Teki Peti Harta',
        subtitle: `Hadiah: ${c.rewardLabel} + 40 Koin`,
        count: 1,
        xpReward: 50,
        goldReward: 40,
        rewardType: c.rewardType,
        rewardLabel: c.rewardLabel,
        timePerQuestion: 25,
      });
    } else if (item.kind === 'npc') {
      this.openNpcDialog(item.data);
    }
  }

  openNpcDialog(npc) {
    this.currentNpc = npc;
    this.activeModal = 'npc';
    document.getElementById('npcName').textContent = npc.name;
    document.getElementById('npcTitle').textContent = `${npc.title} • ${BIOME_TOPICS[npc.biome]}`;
    document.getElementById('npcGreeting').textContent = npc.greeting;
    const dueled = this.state.dueledNpcs.includes(npc.id);
    document.getElementById('npcDuelBtn').textContent = dueled
      ? '⚔️ Tantang Duel Ulang (2 Soal)'
      : '⚔️ Terima Tantangan Duel (2 Soal)';
    document.getElementById('npcModal').classList.remove('hidden');
  }

  getQuestionPool(biome) {
    const base = DEFAULT_QUESTIONS[biome] || [];
    const custom = this.customQuestions[biome] || [];
    return [...custom, ...base];
  }

  pickQuestions(biome, count) {
    const pool = [...this.getQuestionPool(biome)];
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  startQuiz(config) {
    const questions = this.pickQuestions(config.biome, config.count);
    this.quizSession = {
      ...config,
      questions,
      index: 0,
      correctInSession: 0,
      answered: false,
      timeLeft: config.timePerQuestion,
      maxTime: config.timePerQuestion,
      eliminatedOptions: [],
    };
    this.activeModal = 'quiz';
    document.getElementById('quizModal').classList.remove('hidden');
    this.renderQuizQuestion();
  }

  renderQuizQuestion() {
    const qSess = this.quizSession;
    const q = qSess.questions[qSess.index];

    document.getElementById('quizTitle').textContent = qSess.title;
    document.getElementById('quizSubtitle').textContent = qSess.subtitle;
    document.getElementById('quizCounter').textContent = `Soal ${qSess.index + 1}/${qSess.questions.length}`;
    document.getElementById('quizDifficulty').textContent = q.difficulty || 'Sedang';
    document.getElementById('quizQuestion').textContent = q.question;

    const feedbackEl = document.getElementById('quizFeedback');
    feedbackEl.classList.add('hidden');
    feedbackEl.className = 'quiz-feedback hidden';
    document.getElementById('quizNextBtn').classList.add('hidden');

    qSess.answered = false;
    qSess.timeLeft = qSess.maxTime;
    qSess.eliminatedOptions = [];

    const optionsEl = document.getElementById('quizOptions');
    optionsEl.innerHTML = '';
    q.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option-btn';
      btn.innerHTML = `<span class="opt-key">${idx + 1}</span><span>${optText}</span>`;
      btn.addEventListener('click', () => this.selectQuizOption(idx));
      optionsEl.appendChild(btn);
    });

    this.updateQuizItemButtons();
    this.updateQuizTimerUI();
  }

  updateQuizItemButtons() {
    const inv = this.state.inventory;
    const p = this.state.player;
    const qSess = this.quizSession;

    const potionBtn = document.getElementById('itemPotionBtn');
    const fiftyBtn = document.getElementById('itemFiftyBtn');
    const hourBtn = document.getElementById('itemHourglassBtn');

    potionBtn.textContent = `❤️ Ramuan (${inv.potion})`;
    potionBtn.disabled = inv.potion <= 0 || p.hp >= p.maxHp || qSess.answered;

    fiftyBtn.textContent = `🔍 50:50 (${inv.fifty})`;
    fiftyBtn.disabled = inv.fifty <= 0 || qSess.answered || qSess.eliminatedOptions.length > 0;

    hourBtn.textContent = `⏳ +15d (${inv.hourglass})`;
    hourBtn.disabled = inv.hourglass <= 0 || qSess.answered;
  }

  useQuizItem(type) {
    const qSess = this.quizSession;
    if (!qSess || qSess.answered) return;
    const inv = this.state.inventory;
    const p = this.state.player;

    if (type === 'potion' && inv.potion > 0 && p.hp < p.maxHp) {
      inv.potion -= 1;
      p.hp = Math.min(p.maxHp, p.hp + 1);
      sfx.playChest();
      this.updateHUD();
      this.updateQuizItemButtons();
    } else if (type === 'fifty' && inv.fifty > 0 && qSess.eliminatedOptions.length === 0) {
      const q = qSess.questions[qSess.index];
      const wrongIndices = [0, 1, 2, 3].filter((i) => i !== q.answer);
      wrongIndices.sort(() => Math.random() - 0.5);
      qSess.eliminatedOptions = wrongIndices.slice(0, 2);
      inv.fifty -= 1;
      sfx.playInteract();

      const btns = document.querySelectorAll('#quizOptions .quiz-option-btn');
      qSess.eliminatedOptions.forEach((idx) => {
        if (btns[idx]) {
          btns[idx].disabled = true;
          btns[idx].classList.add('eliminated');
        }
      });
      this.updateQuizItemButtons();
    } else if (type === 'hourglass' && inv.hourglass > 0) {
      inv.hourglass -= 1;
      qSess.timeLeft = Math.min(qSess.maxTime + 15, qSess.timeLeft + 15);
      qSess.maxTime = Math.max(qSess.maxTime, qSess.timeLeft);
      sfx.playInteract();
      this.updateQuizTimerUI();
      this.updateQuizItemButtons();
    }
  }

  updateQuizTimer(dt) {
    const qSess = this.quizSession;
    qSess.timeLeft -= dt;
    if (qSess.timeLeft <= 0) {
      qSess.timeLeft = 0;
      this.selectQuizOption(-1, true);
    } else {
      this.updateQuizTimerUI();
    }
  }

  updateQuizTimerUI() {
    const qSess = this.quizSession;
    const pct = Math.max(0, (qSess.timeLeft / qSess.maxTime) * 100);
    const bar = document.getElementById('quizTimerFill');
    bar.style.width = `${pct}%`;
    bar.style.background = pct < 25 ? '#ef4444' : pct < 55 ? '#f59e0b' : '#22c55e';
    document.getElementById('quizTimerText').textContent = `${Math.ceil(qSess.timeLeft)}d`;
  }

  selectQuizOption(selectedIdx, timedOut = false) {
    const qSess = this.quizSession;
    if (!qSess || qSess.answered) return;
    if (qSess.eliminatedOptions.includes(selectedIdx)) return;

    qSess.answered = true;
    const q = qSess.questions[qSess.index];
    const isCorrect = selectedIdx === q.answer;
    const p = this.state.player;
    p.totalAnswered += 1;

    const btns = document.querySelectorAll('#quizOptions .quiz-option-btn');
    btns.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.answer) btn.classList.add('correct');
      else if (idx === selectedIdx) btn.classList.add('wrong');
    });

    const feedbackEl = document.getElementById('quizFeedback');
    feedbackEl.classList.remove('hidden');

    if (isCorrect) {
      sfx.playCorrect();
      qSess.correctInSession += 1;
      p.correctCount += 1;
      p.streak += 1;
      p.bestStreak = Math.max(p.bestStreak, p.streak);
      const bonusXp = 15 + Math.min(25, p.streak * 5);
      this.grantXpAndGold(bonusXp, 15);
      feedbackEl.classList.add('success');
      feedbackEl.innerHTML = `<strong>✅ Benar! (+${bonusXp} XP, Combo x${p.streak})</strong><p>${q.explanation}</p>`;
    } else {
      sfx.playWrong();
      p.streak = 0;
      p.hp = Math.max(0, p.hp - 1);
      this.state.shake = 1;
      feedbackEl.classList.add('error');
      const reason = timedOut ? '⏰ Waktu habis!' : '❌ Kurang tepat (-1 ❤️ Nyawa)!';
      feedbackEl.innerHTML = `<strong>${reason}</strong><p>${q.explanation}</p>`;
    }

    this.updateHUD();
    this.updateQuizItemButtons();

    const nextBtn = document.getElementById('quizNextBtn');
    nextBtn.classList.remove('hidden');
    if (p.hp <= 0) {
      nextBtn.textContent = 'Kembali ke Alun-Alun';
    } else if (qSess.index + 1 < qSess.questions.length) {
      nextBtn.textContent = 'Soal Berikutnya →';
    } else {
      nextBtn.textContent = 'Selesaikan Ujian ✓';
    }
  }

  nextQuizQuestion() {
    const qSess = this.quizSession;
    const p = this.state.player;
    if (!qSess) return;

    if (p.hp <= 0) {
      this.handlePlayerDefeat();
      return;
    }

    if (qSess.index + 1 < qSess.questions.length) {
      qSess.index += 1;
      this.renderQuizQuestion();
    } else {
      this.completeQuizSession();
    }
  }

  retreatFromQuiz() {
    this.closeModals();
    this.spiritCooldown = 2.5;
    this.showToast('Mundur dari tantangan.');
  }

  handlePlayerDefeat() {
    const p = this.state.player;
    p.hp = p.maxHp;
    p.x = PLAYER_START.x;
    p.y = PLAYER_START.y;
    this.closeModals();
    this.updateHUD();
    this.saveProgress();
    this.showToast('Nyawamu habis! Kamu dipulihkan kembali di Alun-Alun Aetheria.');
  }

  completeQuizSession() {
    const qSess = this.quizSession;
    const p = this.state.player;
    const passed = qSess.correctInSession >= Math.ceil(qSess.questions.length * 0.6);

    if (passed) {
      if (qSess.type === 'shrine') {
        const firstTime = !this.state.solvedShrines.includes(qSess.id);
        if (firstTime) {
          this.state.solvedShrines.push(qSess.id);
          this.grantXpAndGold(qSess.xpReward, qSess.goldReward);
          sfx.playShrineActivate();
          this.spawnBurst(p.x, p.y, '#5ce1e6', 28);
          this.spawnFloatingText(p.x, p.y - 30, `MENARA AKTIF! +${qSess.xpReward} XP`, '#5ce1e6');
          p.hp = Math.min(p.maxHp, p.hp + 1);
        } else {
          this.grantXpAndGold(35, 25);
          this.showToast('Latihan Menara selesai! (+35 XP)');
        }
      } else if (qSess.type === 'chest') {
        if (!this.state.openedChests.includes(qSess.id)) {
          this.state.openedChests.push(qSess.id);
          this.state.inventory[qSess.rewardType] += 1;
          this.grantXpAndGold(qSess.xpReward, qSess.goldReward);
          sfx.playChest();
          this.spawnBurst(p.x, p.y, '#ffd166', 24);
          this.showToast(`Peti terbuka! Mendapat ${qSess.rewardLabel} + ${qSess.goldReward} Koin!`);
        }
      } else if (qSess.type === 'npc') {
        if (!this.state.dueledNpcs.includes(qSess.id)) {
          this.state.dueledNpcs.push(qSess.id);
        }
        this.grantXpAndGold(qSess.xpReward, qSess.goldReward);
        sfx.playShrineActivate();
        this.showToast(`Menang Duel! +${qSess.xpReward} XP & +${qSess.goldReward} Koin!`);
      } else if (qSess.type === 'spirit') {
        const sp = this.state.spirits.find((s) => s.id === qSess.id);
        if (sp) sp.defeated = true;
        if (!this.state.defeatedSpirits.includes(qSess.id)) {
          this.state.defeatedSpirits.push(qSess.id);
        }
        this.grantXpAndGold(qSess.xpReward, qSess.goldReward);
        sfx.playChest();
        this.spawnBurst(p.x, p.y, '#a5ff78', 22);
        this.showToast(`Roh Kuis dikalahkan! +${qSess.xpReward} XP & +${qSess.goldReward} Koin!`);
      }
    } else {
      this.showToast(`Skor ${qSess.correctInSession}/${qSess.questions.length} belum cukup untuk mengaktifkan target. Coba lagi!`);
    }

    this.closeModals();
    this.updateHUD();
    this.saveProgress();

    // Check full conquest (all 15 shrines)
    if (!this.state.victoryShown && this.state.solvedShrines.length >= SHRINES.length) {
      this.state.victoryShown = true;
      this.saveProgress();
      this.openVictoryModal();
    }
  }

  grantXpAndGold(xpGain, goldGain) {
    const p = this.state.player;
    p.xp += xpGain;
    p.gold += goldGain;

    let leveledUp = false;
    while (p.xp >= p.nextXp) {
      p.xp -= p.nextXp;
      p.level += 1;
      p.nextXp = Math.round(p.nextXp * 1.35);
      p.maxHp = Math.min(8, p.maxHp + 1);
      p.hp = p.maxHp;
      leveledUp = true;
    }

    if (leveledUp) {
      sfx.playLevelUp();
      this.spawnFloatingText(p.x, p.y - 45, `LEVEL UP! Lv.${p.level}`, '#fde047');
      this.showToast(`Naik ke Level ${p.level}! Nyawa Maksimal bertambah!`);
    }
  }

  updateHUD() {
    const p = this.state.player;
    const biome = BIOMES[this.state.currentBiome];

    document.getElementById('hudLevel').textContent = `Lv.${p.level}`;
    document.getElementById('hudXpText').textContent = `${p.xp}/${p.nextXp} XP`;
    document.getElementById('xpFill').style.width = `${Math.min(100, (p.xp / p.nextXp) * 100)}%`;

    document.getElementById('hudHearts').textContent = '❤️'.repeat(p.hp) + '🖤'.repeat(Math.max(0, p.maxHp - p.hp));
    document.getElementById('hudGold').textContent = `🪙 ${p.gold}`;
    document.getElementById('hudStreak').textContent = `🔥 ${p.streak}`;
    document.getElementById('hudShrines').textContent = `⛩️ ${this.state.solvedShrines.length}/${SHRINES.length}`;

    document.getElementById('hudBiomeName').textContent = biome.name;
    document.getElementById('hudBiomeTopic').textContent = biome.subtitle;
    document.getElementById('hudBiomeBadge').style.borderColor = biome.accent;
  }

  openWorldMap() {
    this.activeModal = 'map';
    document.getElementById('mapModal').classList.remove('hidden');
    this.drawWorldMap();
  }

  drawWorldMap() {
    const canvas = this.worldMapCanvas;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const scale = size / WORLD_SIZE;
    const half = size / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = BIOMES.forest.color;
    ctx.fillRect(0, 0, half, half);
    ctx.fillStyle = BIOMES.desert.color;
    ctx.fillRect(half, 0, half, half);
    ctx.fillStyle = BIOMES.frost.color;
    ctx.fillRect(0, half, half, half);
    ctx.fillStyle = BIOMES.volcano.color;
    ctx.fillRect(half, half, half, half);

    ctx.fillStyle = BIOMES.meadow.color;
    ctx.beginPath();
    ctx.arc(half, half, 640 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Biome labels
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Hutan Kristal (Sains)', size * 0.25, 28);
    ctx.fillText('Gurun Matahari (Sejarah)', size * 0.75, 28);
    ctx.fillText('Pegunungan Es (Logika)', size * 0.25, size - 16);
    ctx.fillText('Benteng Vulkanik (Master)', size * 0.75, size - 16);
    ctx.fillText('Padang Hijau', half, half + 65);

    // Shrines
    for (const s of SHRINES) {
      const solved = this.state.solvedShrines.includes(s.id);
      const sx = s.x * scale;
      const sy = s.y * scale;
      ctx.fillStyle = solved ? '#5ce1e6' : s.isBoss ? '#ff4d4d' : '#ffd166';
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(s.name, sx, sy - 12);
    }

    // Player marker
    const px = this.state.player.x * scale;
    const py = this.state.player.y * scale;
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  handleWorldMapClick(e) {
    const rect = this.worldMapCanvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * this.worldMapCanvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * this.worldMapCanvas.height;
    const scale = this.worldMapCanvas.width / WORLD_SIZE;

    for (const s of SHRINES) {
      if (!this.state.solvedShrines.includes(s.id)) continue;
      const sx = s.x * scale;
      const sy = s.y * scale;
      if (Math.hypot(mx - sx, my - sy) < 16) {
        this.state.player.x = s.x;
        this.state.player.y = s.y + 42;
        sfx.playShrineActivate();
        this.closeModals();
        this.spawnBurst(this.state.player.x, this.state.player.y, '#5ce1e6', 20);
        this.showToast(`Fast Travel ke ${s.name}!`);
        this.saveProgress();
        return;
      }
    }
  }

  openJournal(tab = 'progress') {
    this.activeModal = 'journal';
    document.getElementById('journalModal').classList.remove('hidden');
    this.switchJournalTab(tab);
  }

  switchJournalTab(tab) {
    const progPane = document.getElementById('journalProgressPane');
    const editPane = document.getElementById('journalEditorPane');
    const tabProg = document.getElementById('tabProgressBtn');
    const tabEdit = document.getElementById('tabEditorBtn');

    if (tab === 'progress') {
      progPane.classList.remove('hidden');
      editPane.classList.add('hidden');
      tabProg.classList.add('active');
      tabEdit.classList.remove('active');
      this.renderJournalProgress();
    } else {
      progPane.classList.add('hidden');
      editPane.classList.remove('hidden');
      tabProg.classList.remove('active');
      tabEdit.classList.add('active');
      this.renderCustomQuestionsList();
    }
  }

  renderJournalProgress() {
    const p = this.state.player;
    const acc = p.totalAnswered > 0 ? Math.round((p.correctCount / p.totalAnswered) * 100) : 0;

    document.getElementById('journalStats').innerHTML = `
      <div class="stat-pill"><span>Akurasi</span><strong>${acc}% (${p.correctCount}/${p.totalAnswered})</strong></div>
      <div class="stat-pill"><span>Combo Terbaik</span><strong>${p.bestStreak}x</strong></div>
      <div class="stat-pill"><span>Peti Terbuka</span><strong>${this.state.openedChests.length}/${CHESTS.length}</strong></div>
      <div class="stat-pill"><span>Roh Dikalahkan</span><strong>${this.state.defeatedSpirits.length}/${INITIAL_SPIRITS.length}</strong></div>
    `;

    const grid = document.getElementById('biomeRelicGrid');
    grid.innerHTML = '';
    Object.values(BIOMES).forEach((b) => {
      const biomeShrines = SHRINES.filter((s) => s.biome === b.id);
      const solvedCount = biomeShrines.filter((s) => this.state.solvedShrines.includes(s.id)).length;
      const unlocked = solvedCount === biomeShrines.length;
      const card = document.createElement('div');
      card.className = `relic-card ${unlocked ? 'unlocked' : ''}`;
      card.innerHTML = `
        <div class="relic-icon">${b.relicIcon}</div>
        <div>
          <h4>${b.name}</h4>
          <p class="muted">${BIOME_TOPICS[b.id]}</p>
          <p class="relic-status">${unlocked ? `Relik Diperoleh: ${b.relicName}` : `Menara Aktif: ${solvedCount}/${biomeShrines.length}`}</p>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  renderCustomQuestionsList() {
    const listEl = document.getElementById('customQuestionsList');
    const items = [];
    for (const [biome, qs] of Object.entries(this.customQuestions)) {
      qs.forEach((q, idx) => items.push({ biome, idx, q }));
    }
    if (items.length === 0) {
      listEl.innerHTML = '<p class="muted">Belum ada soal kustom. Tambahkan soalmu di formulir di atas!</p>';
      return;
    }
    listEl.innerHTML = '';
    items.forEach(({ biome, idx, q }) => {
      const row = document.createElement('div');
      row.className = 'custom-q-item';
      row.innerHTML = `
        <div>
          <strong>[${BIOMES[biome]?.name || biome}]</strong> ${q.question}
        </div>
        <button class="btn-danger-sm" type="button">Hapus</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        this.customQuestions[biome].splice(idx, 1);
        this.saveCustomQuestions();
        this.renderCustomQuestionsList();
      });
      listEl.appendChild(row);
    });
  }

  handleAddCustomQuestion(e) {
    e.preventDefault();
    const biome = document.getElementById('cqBiome').value;
    const question = document.getElementById('cqQuestion').value.trim();
    const opt0 = document.getElementById('cqOpt0').value.trim();
    const opt1 = document.getElementById('cqOpt1').value.trim();
    const opt2 = document.getElementById('cqOpt2').value.trim();
    const opt3 = document.getElementById('cqOpt3').value.trim();
    const answer = Number(document.getElementById('cqAnswer').value);
    const explanation = document.getElementById('cqExplanation').value.trim() || 'Soal buatan pengembara.';

    if (!question || !opt0 || !opt1 || !opt2 || !opt3) return;

    if (!this.customQuestions[biome]) this.customQuestions[biome] = [];
    this.customQuestions[biome].unshift({
      id: `custom_${Date.now()}`,
      difficulty: 'Kustom',
      question,
      options: [opt0, opt1, opt2, opt3],
      answer,
      explanation,
    });
    this.saveCustomQuestions();
    e.target.reset();
    this.renderCustomQuestionsList();
    this.showToast(`Soal kustom ditambahkan ke ${BIOMES[biome].name}!`);
  }

  openVictoryModal() {
    this.activeModal = 'victory';
    const p = this.state.player;
    document.getElementById('victorySummary').textContent =
      `Luar biasa! Seluruh ${SHRINES.length} Menara Pengetahuan di Aetheria telah diaktifkan! Level ${p.level} • ${p.gold} Koin • Combo Terbaik ${p.bestStreak}x.`;
    document.getElementById('victoryModal').classList.remove('hidden');
  }

  showToast(msg) {
    const toast = document.getElementById('toastBanner');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3600);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AetheriaGame();
});
