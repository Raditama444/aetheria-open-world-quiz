import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { sfx } from './audio.js';
import { GHOST_TYPES, LEVEL_CONFIGS, pickQuestionForLevel } from './data/iotQuestions.js';
import { buildHauntedCity } from './cityWorld.js?v=3';
import { buildHauntedSchool } from './schoolWorld.js?v=3';
import {
  VILLAGE_BOUNDS,
  buildHauntedVillage,
  createGhostMesh,
  createLanternRig,
  terrainHeightAt as villageTerrainHeightAt,
} from './villageWorld.js';
import { MAP_CONFIGS } from './worldUtils.js';

const DEFAULT_VILLAGE_OUTDOOR_ZONES = [
  { x: -34, z: -38 },
  { x: 34, z: -42 },
  { x: -38, z: 38 },
  { x: 58, z: 24 },
  { x: -74, z: -58 },
  { x: 74, z: -56 },
  { x: -72, z: 54 },
  { x: 64, z: 74 },
  { x: 0, z: -76 },
  { x: -24, z: 78 },
];

const WORLD_BUILDERS = {
  village: (target) => ({
    ...buildHauntedVillage(target),
    mapId: 'village',
    bounds: VILLAGE_BOUNDS,
    hasRiver: true,
    terrainHeightAt: villageTerrainHeightAt,
    outdoorZones: DEFAULT_VILLAGE_OUTDOOR_ZONES,
    litLighting: { ambient: 0.45, moon: 0.82, env: 0.30 },
    darkLighting: { ambient: 0.10, moon: 0.18, env: 0.08 },
  }),
  city: buildHauntedCity,
  school: buildHauntedSchool,
};

const GHOST_NAMES = {
  normal: ['Arwah Penutup Mata', 'Roh Perban Berdarah', 'Sosok Perak', 'Penunggu Lorong'],
  abnormal: ['Nenek Air Mata Darah', 'Roh Penjerit Desa', 'Penunggu Rumah Tua', 'Bayangan Kerudung'],
  boss: ['Ratu Kuntilanak Desa Tua'],
};

const LOOT_LABELS = {
  hint: '💡 Bantuan Soal (Petunjuk)',
  elimOne: '✂️ Hapus 1 Opsi Salah',
  freezeTime: '⏸️ Pemberenti Waktu Soal',
  extraMatch: '🔥 +1 Korek Api Langka',
};

class HorrorIoTGame {
  constructor() {
    this.canvasContainer = document.getElementById('viewport3d');
    this.radarCanvas = document.getElementById('radarCanvas');
    this.rctx = this.radarCanvas.getContext('2d');

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.camera.rotation.order = 'YXZ';

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.canvasContainer.appendChild(this.renderer.domElement);

    // Generate Night Sky & Moonlight PMREM Environment Map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b152b);
    const moonBounce = new THREE.DirectionalLight(0x8bb8ff, 1.8);
    moonBounce.position.set(-1, 2, -1);
    const groundBounce = new THREE.HemisphereLight(0x28406e, 0x101812, 1.2);
    envScene.add(moonBounce, groundBounce);
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.selectedMapId = 'village';
    this.mapCfg = MAP_CONFIGS.village;
    this.world = null;

    this.lantern = createLanternRig();
    this.lantern.rig.position.set(0.42, -0.36, -0.52);
    this.camera.add(this.lantern.rig);
    this.scene.add(this.camera);

    // Photorealistic Post-Processing Pipeline (Render + Subtle HDR Bloom + Film Lens + ACES Output)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.18, // subtle natural bloom only
      0.42, // radius
      1.35  // high threshold so ghost faces/hair/grass never blow out into white!
    );
    this.composer.addPass(this.bloomPass);

    this.lensPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        varying vec2 vUv;
        float rand(vec2 co) {
          return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }
        void main() {
          vec2 dir = vUv - vec2(0.5);
          float dist = length(dir);
          // Ultra-subtle optical edge chromatic aberration
          vec2 offset = dir * dist * 0.0032;
          float r = texture2D(tDiffuse, vUv + offset).r;
          float g = texture2D(tDiffuse, vUv).g;
          float b = texture2D(tDiffuse, vUv - offset).b;
          vec3 col = vec3(r, g, b);
          // Subtle cinematic night film grain
          float grain = (rand(vUv + fract(uTime)) - 0.5) * 0.022;
          col += grain;
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }
      `,
    });
    this.composer.addPass(this.lensPass);
    this.composer.addPass(new OutputPass());

    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.touchMove = { x: 0, z: 0 };
    this.touchSprint = false;
    this.lookTouchId = null;
    this.lastTouchLook = { x: 0, y: 0 };

    this.mode = 'title';
    this.ghosts = [];
    this.quizNodes = [];
    this.usedQuestionIds = new Set();
    this.activeQuizNode = null;
    this.quizSession = null;
    this.nearestTarget = null; // { kind: 'quiz' | 'house', item }
    this.blackoutReason = '';
    this.huntHeartbeatAccum = 0;

    this.player = {
      x: 0,
      y: 1.7,
      z: 18,
      floorY: 0,
      stamina: 100,
      maxStamina: 100,
      exhausted: false,
      lanternLit: true,
      matches: 3,
      maxMatches: 5,
      level: 1,
      solvedRoomsTotal: 0,
      correctCount: 0,
      totalAnswered: 0,
      score: 0,
      items: {
        hint: 1,
        elimOne: 1,
        freezeTime: 0,
      },
    };

    this.relightTimer = 0;
    this.staminaRegenDelay = 0;
    this.jumpscareState = null;
    this.heartbeatAccum = 0;
    this.walkBobPhase = 0;
    this.lastFootstepHalf = 0;
    this.lastTime = performance.now();

    this.loadMap('village');
    this.bindEvents();
    this.selectMap('village', false);
    this.resetPlayerTransform();
    this.updateHUD();
    requestAnimationFrame((t) => this.loop(t));
  }

  loadMap(mapId) {
    const id = MAP_CONFIGS[mapId] ? mapId : 'village';
    this.selectedMapId = id;
    this.mapCfg = MAP_CONFIGS[id];

    this.clearGhosts();
    this.clearQuizNodes();
    this.worldGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.worldGroup.clear();

    const realScene = this.scene;
    const wg = this.worldGroup;
    const worldTarget = {
      add: (...objs) => wg.add(...objs),
      remove: (...objs) => wg.remove(...objs),
      set background(v) {
        realScene.background = v;
      },
      get background() {
        return realScene.background;
      },
      set fog(v) {
        realScene.fog = v;
      },
      get fog() {
        return realScene.fog;
      },
    };

    this.world = WORLD_BUILDERS[id](worldTarget);
    this.resetPlayerTransform();
    if (this.player) {
      this.setLanternVisual(true);
    }
  }

  selectMap(mapId, rebuild = true) {
    const cfg = MAP_CONFIGS[mapId] || MAP_CONFIGS.village;
    document.querySelectorAll('#mapSelector .map-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.map === cfg.id);
    });
    document.getElementById('selectedMapDesc').textContent = cfg.shortDesc;
    document.getElementById('startBtn').textContent = cfg.buttonText;
    if (rebuild && this.selectedMapId !== cfg.id) {
      this.loadMap(cfg.id);
      this.updateHUD();
    } else {
      this.selectedMapId = cfg.id;
      this.mapCfg = cfg;
    }
  }

  openMapMenu() {
    this.keys.clear();
    this.isDragging = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
    this.clearGhosts();
    this.clearQuizNodes();
    this.cleanupJumpscare();
    this.mode = 'title';
    this.activeQuizNode = null;
    this.quizSession = null;
    this.nearestTarget = null;
    this.setLanternVisual(true);

    document.getElementById('quizModal').classList.add('hidden');
    document.getElementById('darknessBanner').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('victoryScreen').classList.add('hidden');
    document.getElementById('confrontPrompt').classList.add('hidden');
    document.getElementById('titleScreen').classList.remove('hidden');
    this.resetPlayerTransform();
    this.updateHUD();
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDragging = false;
    });

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      this.keys.add(key);

      if (this.mode === 'playing') {
        if (key === 'e') {
          this.interactNearest();
        }
      } else if (this.mode === 'darkness') {
        if (key === 'f') {
          this.tryStrikeMatch();
        } else if (key === 'e') {
          this.tryRelightFromNearbyHouseLantern(true);
        }
      } else if (this.mode === 'quiz') {
        if (['1', '2', '3', '4'].includes(key)) {
          this.selectQuizAnswer(Number(key) - 1);
        } else if ((key === 'enter' || key === ' ') && this.quizSession?.waitingNext) {
          e.preventDefault();
          this.advanceQuiz();
        } else if (key === 'escape') {
          e.preventDefault();
          this.fleeQuiz();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    const dom = this.renderer.domElement;
    const isTouchEnv = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    dom.addEventListener('click', () => {
      if (this.mode === 'playing' || this.mode === 'darkness') {
        sfx.ensureCtx();
        if (!isTouchEnv() && document.pointerLockElement !== dom && dom.requestPointerLock) {
          try {
            Promise.resolve(dom.requestPointerLock())?.catch(() => {});
          } catch {
            // Drag and arrow keys remain available
          }
        }
      }
    });

    dom.addEventListener('touchstart', (e) => {
      if (this.mode !== 'playing' && this.mode !== 'darkness') return;
      sfx.ensureCtx();
      if (this.lookTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        this.lookTouchId = t.identifier;
        this.lastTouchLook = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });

    dom.addEventListener('touchmove', (e) => {
      if ((this.mode !== 'playing' && this.mode !== 'darkness') || this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.lookTouchId) {
          const dx = t.clientX - this.lastTouchLook.x;
          const dy = t.clientY - this.lastTouchLook.y;
          this.lastTouchLook = { x: t.clientX, y: t.clientY };
          this.yaw -= dx * 0.0052;
          this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - dy * 0.0048));
          e.preventDefault();
          break;
        }
      }
    }, { passive: false });

    const endTouchLook = (e) => {
      if (this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };
    dom.addEventListener('touchend', endTouchLook, { passive: true });
    dom.addEventListener('touchcancel', endTouchLook, { passive: true });

    dom.addEventListener('mousedown', (e) => {
      if (this.mode === 'playing' || this.mode === 'darkness') {
        this.isDragging = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.mode !== 'playing' && this.mode !== 'darkness') return;
      if (document.pointerLockElement === dom) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - e.movementY * 0.0022));
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * 0.004;
        this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - dy * 0.004));
      }
    });

    document.querySelectorAll('#mapSelector .map-card').forEach((card) => {
      card.addEventListener('click', () => this.selectMap(card.dataset.map, true));
    });
    document.getElementById('startBtn').addEventListener('click', () => this.startNewRun());
    document.getElementById('restartBtn').addEventListener('click', () => this.startNewRun());
    document.getElementById('victoryRestartBtn').addEventListener('click', () => this.startNewRun());
    document.getElementById('btnMapMenu').addEventListener('click', () => this.openMapMenu());
    document.getElementById('gameOverMapBtn').addEventListener('click', () => this.openMapMenu());
    document.getElementById('victoryMapBtn').addEventListener('click', () => this.openMapMenu());
    document.getElementById('relightMatchBtn').addEventListener('click', () => this.tryStrikeMatch());
    document.getElementById('confrontPrompt').addEventListener('click', () => this.interactNearest());
    document.getElementById('quizNextBtn').addEventListener('click', () => this.advanceQuiz());
    document.getElementById('quizFleeBtn').addEventListener('click', () => this.fleeQuiz());

    // Quiz Item Buttons
    document.getElementById('itemHintBtn').addEventListener('click', () => this.useQuizItem('hint'));
    document.getElementById('itemElimBtn').addEventListener('click', () => this.useQuizItem('elimOne'));
    document.getElementById('itemFreezeBtn').addEventListener('click', () => this.useQuizItem('freezeTime'));

    document.getElementById('btnMute').addEventListener('click', () => {
      const muted = sfx.toggleMute();
      document.getElementById('btnMute').textContent = muted ? '🔇' : '🔊';
    });

    document.querySelectorAll('[data-move]').forEach((btn) => {
      const dir = btn.dataset.move;
      const setMove = (active) => {
        if (!active) {
          this.touchMove.x = 0;
          this.touchMove.z = 0;
          return;
        }
        this.touchMove.x = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        this.touchMove.z = dir === 'forward' ? -1 : dir === 'back' ? 1 : 0;
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        setMove(true);
      });
      btn.addEventListener('pointerup', () => setMove(false));
      btn.addEventListener('pointercancel', () => setMove(false));
      btn.addEventListener('pointerleave', () => setMove(false));
    });

    const sprintBtn = document.getElementById('btnMobileSprint');
    if (sprintBtn) {
      const setSprint = (on) => {
        this.touchSprint = on;
        sprintBtn.classList.toggle('active', on);
      };
      sprintBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        setSprint(true);
      });
      sprintBtn.addEventListener('pointerup', () => setSprint(false));
      sprintBtn.addEventListener('pointercancel', () => setSprint(false));
      sprintBtn.addEventListener('pointerleave', () => setSprint(false));
    }

    const matchBtn = document.getElementById('btnMobileMatch');
    if (matchBtn) {
      matchBtn.addEventListener('click', () => {
        sfx.ensureCtx();
        this.tryStrikeMatch();
      });
    }
  }

  resetPlayerTransform() {
    const sp = this.mapCfg?.spawn || { x: 0, z: 18, yaw: 0 };
    this.player.x = sp.x;
    this.player.z = sp.z;
    this.player.floorY = 0;
    this.yaw = sp.yaw ?? 0;
    this.pitch = 0;
    this.camera.position.set(this.player.x, this.player.y, this.player.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  resetHouseLanterns() {
    for (const hl of this.world.houseLanterns) {
      hl.lit = true;
      hl.cooldown = 0;
      hl.light.intensity = 22;
      hl.coreMat.color.setHex(0xffcc66);
    }
  }

  distributeRareHouseLoot() {
    // Only non-quiz rooms can hold rare items!
    const houses = this.world.searchableHouses.filter((h) => !h.hasQuizNode);
    for (const h of this.world.searchableHouses) {
      h.searched = false;
      h.loot = null;
    }

    // Shuffle
    for (let i = houses.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [houses[i], houses[j]] = [houses[j], houses[i]];
    }

    const rarePool = ['hint', 'elimOne', 'freezeTime', 'hint', 'elimOne', 'freezeTime', 'extraMatch'];
    for (let i = 0; i < rarePool.length && i < houses.length; i++) {
      houses[i].loot = rarePool[i];
    }
  }

  startNewRun() {
    sfx.ensureCtx();
    this.clearGhosts();
    this.clearQuizNodes();
    this.cleanupJumpscare();
    this.usedQuestionIds.clear();
    this.resetHouseLanterns();

    this.player.level = 1;
    this.player.matches = 3;
    this.player.lanternLit = true;
    this.player.stamina = 100;
    this.player.exhausted = false;
    this.staminaRegenDelay = 0;
    this.player.solvedRoomsTotal = 0;
    this.player.correctCount = 0;
    this.player.totalAnswered = 0;
    this.player.score = 0;
    this.player.items = { hint: 1, elimOne: 1, freezeTime: 0 };

    this.relightTimer = 0;
    this.blackoutReason = '';
    this.activeQuizNode = null;
    this.quizSession = null;

    this.resetPlayerTransform();
    this.setLanternVisual(true);

    document.getElementById('titleScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('victoryScreen').classList.add('hidden');
    document.getElementById('quizModal').classList.add('hidden');
    document.getElementById('darknessBanner').classList.add('hidden');

    this.mode = 'playing';
    this.spawnLevelQuizNodes(1);
    this.distributeRareHouseLoot();
    this.spawnLevelGhosts(1);
    this.updateHUD();
    this.showBanner(`Level 1 di ${this.mapCfg.subtitle}! Cari titik soal (🟩 di radar) di ruangan & hindari Hantu Pemburu!`);
  }

  clearGhosts() {
    for (const g of this.ghosts || []) {
      this.scene.remove(g.mesh);
    }
    this.ghosts = [];
  }

  clearQuizNodes() {
    for (const qn of this.quizNodes || []) {
      if (qn.mesh) this.scene.remove(qn.mesh);
    }
    this.quizNodes = [];
  }

  createQuizNodeMesh(isMajor = false) {
    const group = new THREE.Group();
    const mainColor = isMajor ? 0x34d399 : 0x22d3ee;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: mainColor, fog: false })
    );
    crystal.position.y = 1.48;

    const wire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45, fog: false })
    );
    wire.position.y = 1.48;

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 24),
      new THREE.MeshBasicMaterial({ color: mainColor, side: THREE.DoubleSide, transparent: true, opacity: 0.8, fog: false })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.08;

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.32, 2.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: mainColor, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false })
    );
    beam.position.y = 1.1;

    group.add(crystal, wire, floorRing, beam);
    group.userData = { crystal, wire, floorRing };
    return group;
  }

  spawnLevelQuizNodes(level) {
    this.clearQuizNodes();
    for (const h of this.world.searchableHouses) {
      h.hasQuizNode = false;
    }

    const candidates = this.world.searchableHouses.filter(
      (h) => Math.hypot(h.x - this.player.x, h.z - this.player.z) > 12
    );
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const stationCount = Math.min(candidates.length, Math.min(7, 3 + Math.floor((level - 1) / 2)));
    const floorOffset = this.selectedMapId === 'village' ? 0.28 : this.selectedMapId === 'city' ? 0.24 : 0;

    for (let i = 0; i < stationCount; i++) {
      const room = candidates[i];
      room.hasQuizNode = true;
      const isMajor = i === stationCount - 1;
      const qCount = isMajor ? (level >= 5 ? 3 : 2) : level >= 7 ? 2 : 1;
      const questions = [];
      for (let q = 0; q < qCount; q++) {
        questions.push(pickQuestionForLevel(level, this.usedQuestionIds));
      }

      const floorOffset = room.y ?? (this.selectedMapId === 'village' ? 0.28 : this.selectedMapId === 'city' ? 0.24 : 0);
      const mesh = this.createQuizNodeMesh(isMajor);
      mesh.position.set(room.x, floorOffset, room.z);
      this.scene.add(mesh);

      this.quizNodes.push({
        id: `qn_${level}_${i}`,
        name: room.name,
        x: room.x,
        y: floorOffset,
        z: room.z,
        isMajor,
        badge: isMajor ? `👑 Soal Utama (${qCount} Soal)` : `📝 Soal Ruangan (${qCount} Soal)`,
        questions,
        progressIndex: 0,
        solved: false,
        mesh,
      });
    }
  }

  spawnLevelGhosts(level) {
    this.clearGhosts();
    const cfg = LEVEL_CONFIGS[level - 1];
    const baseFog = this.selectedMapId === 'school' ? 0.021 : 0.015;
    this.scene.fog.density = baseFog + (level - 1) * 0.0011;

    const outdoorZones = (this.world.outdoorZones || DEFAULT_VILLAGE_OUTDOOR_ZONES).filter(
      (sp) => Math.hypot(sp.x - this.player.x, sp.z - this.player.z) > 22
    );
    const fallbackZones = this.world.outdoorZones || DEFAULT_VILLAGE_OUTDOOR_ZONES;
    const activeOutdoor = outdoorZones.length > 0 ? outdoorZones : fallbackZones;

    const sortedOutdoor = [...activeOutdoor].sort(
      (a, b) =>
        Math.hypot(b.x - this.player.x, b.z - this.player.z) -
        Math.hypot(a.x - this.player.x, a.z - this.player.z)
    );

    const indoorPool = [...this.world.interiorSpots].filter(
      (sp) => Math.hypot(sp.x - this.player.x, sp.z - this.player.z) > 24
    );
    for (let i = indoorPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indoorPool[i], indoorPool[j]] = [indoorPool[j], indoorPool[i]];
    }

    cfg.ghosts.forEach((ghostType, i) => {
      const useIndoor = i % 2 === 1 && indoorPool.length > 0 && ghostType !== 'boss';
      const spot = useIndoor ? indoorPool.pop() : sortedOutdoor[i % sortedOutdoor.length];
      const { group } = createGhostMesh(ghostType);

      const gx = useIndoor ? spot.x : spot.x + (Math.random() - 0.5) * 4;
      const gz = useIndoor ? spot.z : spot.z + (Math.random() - 0.5) * 4;
      const indoorFloor = spot.y ?? (this.selectedMapId === 'village' ? 0.28 : this.selectedMapId === 'city' ? 0.24 : 0);
      const gy = useIndoor ? indoorFloor : 0;
      group.position.set(gx, gy, gz);
      this.scene.add(group);

      const typeSpec = GHOST_TYPES[ghostType];
      const namePool = GHOST_NAMES[ghostType];
      const ghostName = namePool[(level + i) % namePool.length];

      this.ghosts.push({
        id: `g_${level}_${i}`,
        type: ghostType,
        typeBadge: typeSpec.badge,
        name: ghostName,
        isBoss: ghostType === 'boss',
        level,
        mesh: group,
        x: gx,
        y: gy,
        z: gz,
        homeX: gx,
        homeZ: gz,
        targetX: gx,
        targetZ: gz,
        retargetTimer: 0.8 + Math.random() * 2.0,
        stuckSide: Math.random() < 0.5 ? 1 : -1,
        stuckTimer: 0,
        indoor: useIndoor,
        patrolAngle: Math.random() * Math.PI * 2,
        speed: ghostType === 'boss' ? cfg.ghostSpeed * 1.08 : ghostType === 'abnormal' ? cfg.ghostSpeed * 1.04 : cfg.ghostSpeed,
        detectRadius: ghostType === 'boss' ? cfg.detectRadius + 12 : cfg.detectRadius + 3,
        cooldown: 2.0,
      });
    });
  }

  setLanternVisual(lit) {
    this.player.lanternLit = lit;
    const litL = this.world?.litLighting || { ambient: 0.65, moon: 1.15, env: 0.45 };
    const darkL = this.world?.darkLighting || { ambient: 0.14, moon: 0.25, env: 0.12 };
    if (lit) {
      this.lantern.pointLight.intensity = 6.2;
      this.lantern.spotLight.intensity = 10.5;
      this.lantern.coreMat.color.setHex(0xff9d3b);
      if (this.world?.ambient) this.world.ambient.intensity = litL.ambient;
      if (this.world?.moonLight) this.world.moonLight.intensity = litL.moon;
      this.scene.environmentIntensity = litL.env;
      document.getElementById('darknessBanner').classList.add('hidden');
      document.body.classList.remove('blackout-mode');
    } else {
      this.lantern.pointLight.intensity = 0;
      this.lantern.spotLight.intensity = 0;
      this.lantern.coreMat.color.setHex(0x14141b);
      if (this.world?.ambient) this.world.ambient.intensity = darkL.ambient;
      if (this.world?.moonLight) this.world.moonLight.intensity = darkL.moon;
      this.scene.environmentIntensity = darkL.env;
      document.getElementById('darknessBanner').classList.remove('hidden');
      document.body.classList.add('blackout-mode');
    }
    this.updateHUD();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const tSec = now / 1000;

    if (this.mode === 'playing') {
      this.updatePlayerMovement(dt, tSec);
      this.updateGhostsAndInteractions(dt, tSec);
      this.updateHouseLanterns(dt, tSec);
    } else if (this.mode === 'darkness') {
      this.updatePlayerMovement(dt, tSec);
      this.updateGhostMovement(dt, tSec, 1.18);
      this.updateHouseLanterns(dt, tSec);
      this.updateDarknessSurvival(dt);
    } else if (this.mode === 'quiz' && this.quizSession) {
      const { closestGhostDist } = this.updateGhostMovement(dt, tSec, 0.25);
      if (this.mode === 'quiz') {
        this.updateQuizDangerUI(closestGhostDist);
        if (!this.quizSession.waitingNext && !this.quizSession.frozen) {
          this.updateQuizTimer(dt);
        }
      }
    } else if (this.mode === 'jumpscare') {
      this.updateJumpscare(dt, tSec);
    }

    this.animateWorldEnvironment(dt, tSec);
    this.lensPass.uniforms.uTime.value = tSec;
    this.composer.render();
    this.renderRadar();

    requestAnimationFrame((t) => this.loop(t));
  }

  animateWorldEnvironment(dt, tSec) {
    if (this.player.lanternLit) {
      const flicker = 6.2 + Math.sin(tSec * 14) * 0.4 + Math.cos(tSec * 25) * 0.22;
      this.lantern.pointLight.intensity = flicker;
      this.lantern.spotLight.intensity = flicker * 1.7;
    }

    for (const ms of this.world.mistSprites || []) {
      ms.sprite.position.x = ms.baseX + Math.sin(tSec * ms.speed + ms.phase) * 4.5;
    }

    if (this.world.grassUniforms) this.world.grassUniforms.uTime.value = tSec;
    if (this.world.waterUniforms) this.world.waterUniforms.uTime.value = tSec;
    if (this.world.skyUniforms) this.world.skyUniforms.uTime.value = tSec;
    if (this.world.skyGroup) {
      this.world.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
    if (this.world.waterMat) {
      this.world.waterMat.map.offset.x -= dt * 0.08;
      this.world.waterMat.map.offset.y += dt * 0.025;
      if (this.world.waterMat.normalMap) {
        this.world.waterMat.normalMap.offset.x -= dt * 0.06;
        this.world.waterMat.normalMap.offset.y += dt * 0.035;
      }
    }
    if (this.world.update) {
      this.world.update(dt, tSec);
    }

    if (this.world.riverFish) {
      for (const f of this.world.riverFish) {
        f.posAlong += f.dir * f.speed * dt;
        if (f.posAlong >= f.maxPos) {
          f.posAlong = f.maxPos;
          f.dir = -1;
        } else if (f.posAlong <= f.minPos) {
          f.posAlong = f.minPos;
          f.dir = 1;
        }
        const wave = Math.sin(tSec * 1.4 + f.phase) * 0.55;
        const bob = Math.sin(tSec * 2.1 + f.phase * 1.3) * 0.05;
        const vy = f.baseY + bob;
        if (f.axis === 'x') {
          const vx = f.posAlong;
          const vz = f.laneBase + wave;
          const dz = Math.cos(tSec * 1.4 + f.phase) * 0.55 * 1.4;
          f.mesh.position.set(vx, vy, vz);
          f.mesh.rotation.y = Math.atan2(f.dir * f.speed, dz);
        } else {
          const vx = f.laneBase + wave;
          const vz = f.posAlong;
          const dx = Math.cos(tSec * 1.4 + f.phase) * 0.55 * 1.4;
          f.mesh.position.set(vx, vy, vz);
          f.mesh.rotation.y = Math.atan2(dx, f.dir * f.speed);
        }
        // Tail & fin swimming wiggle
        const wag = Math.sin(tSec * (6.5 + f.speed * 2.2) + f.phase);
        f.tail.rotation.y = wag * 0.44;
        f.finL.rotation.z = -0.35 + wag * 0.18;
        f.finR.rotation.z = 0.35 - wag * 0.18;
      }
    }

    if (this.world.waterRings && this.world.riverFish) {
      for (const ring of this.world.waterRings) {
        ring.age += dt * 0.55;
        if (ring.age >= 1.0) {
          ring.age = 0;
          const srcFish = this.world.riverFish[ring.fishIdx % this.world.riverFish.length];
          ring.mesh.position.x = srcFish.mesh.position.x;
          ring.mesh.position.z = srcFish.mesh.position.z;
        }
        const sc = 0.6 + ring.age * 3.4;
        ring.mesh.scale.set(sc, sc, 1);
        ring.mesh.material.opacity = (1 - ring.age) * 0.28;
      }
    }

    for (const ff of this.world.fireflies) {
      const t = tSec * ff.speed + ff.phase;
      ff.mesh.position.x = ff.homeX + Math.sin(t) * 1.3;
      ff.mesh.position.y = ff.homeY + Math.sin(t * 1.7) * 0.45;
      ff.mesh.position.z = ff.homeZ + Math.cos(t * 0.9) * 1.3;
      ff.mat.opacity = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.1));
    }

    for (const qn of this.quizNodes || []) {
      if (qn.solved || !qn.mesh) continue;
      const { crystal, wire, floorRing } = qn.mesh.userData;
      if (crystal) {
        crystal.rotation.y += dt * 1.8;
        crystal.position.y = 1.48 + Math.sin(tSec * 2.8 + qn.x) * 0.14;
      }
      if (wire) {
        wire.rotation.y -= dt * 1.1;
        wire.position.y = 1.48 + Math.sin(tSec * 2.8 + qn.x) * 0.14;
      }
      if (floorRing) {
        const sc = 0.92 + Math.sin(tSec * 3.5 + qn.z) * 0.1;
        floorRing.scale.set(sc, sc, 1);
      }
    }

    for (const g of this.ghosts) {
      if (this.mode === 'darkness') {
        g.mesh.position.y = Math.sin(tSec * 2.8 + g.homeX) * 0.25;
      }
      if (g.mesh.userData.headGroup) {
        // Creepy horror-movie unnatural head twitching
        const twitch = Math.sin(tSec * 19 + g.homeZ) > 0.93 ? (Math.random() - 0.5) * 0.24 : 0;
        const baseTilt = g.type === 'normal' ? 0.08 : 0;
        g.mesh.userData.headGroup.rotation.z = baseTilt + Math.sin(tSec * 3.5 + g.homeX) * 0.05 + twitch;
      }
      if (g.mesh.userData.magmaHeart) {
        const pulse = 1 + Math.sin(tSec * 6) * 0.16;
        g.mesh.userData.magmaHeart.scale.set(pulse, pulse, pulse);
      }
      if (g.mesh.userData.runeRing) {
        g.mesh.userData.runeRing.rotation.y += dt * 1.5;
      }
      if (g.mesh.userData.limbs) {
        const limbs = g.mesh.userData.limbs;
        for (let i = 0; i < limbs.length; i++) {
          const baseX = limbs[i].userData.baseRotX ?? 0;
          const amp = baseX !== 0 ? 0.55 : 0.85;
          const swing = Math.sin(tSec * 5 + g.homeX + i * 1.5) * 0.22 * amp;
          limbs[i].rotation.x = baseX + (i % 2 === 0 ? swing : -swing);
        }
      }
      if (g.mesh.userData.hairCurtains) {
        const curtains = g.mesh.userData.hairCurtains;
        for (let i = 0; i < curtains.length; i++) {
          curtains[i].rotation.z = Math.sin(tSec * 2.4 + g.homeZ + i * 1.1) * 0.06;
        }
      }
      if (g.mesh.userData.wings) {
        const [wL, wR] = g.mesh.userData.wings;
        const flap = Math.sin(tSec * 6 + g.homeZ) * 0.24;
        wL.rotation.y = Math.PI - 0.35 - flap;
        wR.rotation.y = 0.35 + flap;
      }
    }
  }

  updateHouseLanterns(dt, tSec) {
    // Distance-cull dynamic PointLights so only nearest 5 house lanterns + 3 interiors stay active (high FPS!)
    const litCandidates = [];
    for (const hl of this.world.houseLanterns) {
      if (!hl.lit) {
        hl.cooldown -= dt;
        if (hl.cooldown <= 0) {
          hl.lit = true;
          hl.coreMat.color.setHex(0xffa73b);
        }
      }
      if (hl.lit) {
        const d = Math.hypot(hl.x - this.player.x, hl.z - this.player.z);
        litCandidates.push({ hl, d });
      } else {
        hl.light.intensity = 0;
      }
    }
    litCandidates.sort((a, b) => a.d - b.d);
    for (let i = 0; i < litCandidates.length; i++) {
      const { hl, d } = litCandidates[i];
      const baseInt = hl.baseIntensity ?? 8.5;
      hl.light.intensity = i < 5 && d < 36 ? baseInt + Math.sin(tSec * 9 + hl.x) * 0.9 : 0;
    }

    const intSorted = this.world.interiorLights
      .map((il) => ({ il, d: Math.hypot(il.x - this.player.x, il.z - this.player.z) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < intSorted.length; i++) {
      const { il, d } = intSorted[i];
      il.light.intensity = i < 5 && d < 36 ? il.baseIntensity : 0;
    }
  }

  getSideOfRiver(x, z) {
    if (z < -12) return 'north';
    return x < 34 ? 'southwest' : 'southeast';
  }

  getNearestLitHouseLantern(preferSameSide = true) {
    const checkRiver = Boolean(this.world?.hasRiver) && preferSameSide;
    const playerSide = checkRiver ? this.getSideOfRiver(this.player.x, this.player.z) : null;
    let bestSame = null;
    let bestSameDist = Infinity;
    let bestAny = null;
    let bestAnyDist = Infinity;

    for (const hl of this.world.houseLanterns) {
      if (!hl.lit) continue;
      const d = Math.hypot(hl.x - this.player.x, hl.z - this.player.z);
      if (d < bestAnyDist) {
        bestAnyDist = d;
        bestAny = { ...hl, dist: d, ref: hl };
      }
      if (checkRiver && this.getSideOfRiver(hl.x, hl.z) === playerSide && d < bestSameDist) {
        bestSameDist = d;
        bestSame = { ...hl, dist: d, ref: hl };
      }
    }
    return bestSame || bestAny;
  }

  updatePlayerMovement(dt, tSec) {
    if (this.keys.has('arrowleft')) this.yaw += 2.1 * dt;
    if (this.keys.has('arrowright')) this.yaw -= 2.1 * dt;

    let fwd = -this.touchMove.z;
    let strafe = this.touchMove.x;
    if (this.keys.has('w') || this.keys.has('arrowup')) fwd += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) fwd -= 1;
    if (this.keys.has('a')) strafe -= 1;
    if (this.keys.has('d')) strafe += 1;

    const moving = fwd !== 0 || strafe !== 0;
    const wantsSprint = (this.keys.has('shift') || this.touchSprint) && moving && !this.player.exhausted && this.player.stamina > 0;
    if (wantsSprint) {
      this.player.stamina = Math.max(0, this.player.stamina - 30 * dt);
      this.staminaRegenDelay = 0.65;
      if (this.player.stamina <= 0) {
        this.player.exhausted = true;
      }
    } else {
      if (this.staminaRegenDelay > 0) {
        this.staminaRegenDelay = Math.max(0, this.staminaRegenDelay - dt);
      } else {
        const regenRate = moving ? 10 : 18;
        this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + regenRate * dt);
      }
      if (this.player.exhausted && this.player.stamina >= 32) {
        this.player.exhausted = false;
      }
    }
    const staminaEl = document.getElementById('staminaFill');
    staminaEl.style.width = `${this.player.stamina}%`;
    staminaEl.classList.toggle('exhausted', this.player.exhausted);
    const staminaLabel = document.querySelector('.stamina-label');
    if (staminaLabel) {
      staminaLabel.textContent = this.player.exhausted ? '🥵 Kelelahan! Tunggu pulih...' : 'Stamina Lari [Shift]';
    }

    const speed = wantsSprint ? 10.2 : 6.0;

    if (moving) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      let vx = -sin * fwd + cos * strafe;
      let vz = -cos * fwd - sin * strafe;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed;
      vz = (vz / len) * speed;

      this.player.x += vx * dt;
      this.player.z += vz * dt;
      this.resolveVillageCollisions();

      this.walkBobPhase += dt * (wantsSprint ? 13 : 9);
      const halfSteps = Math.floor(this.walkBobPhase / Math.PI);
      if (halfSteps !== this.lastFootstepHalf) {
        this.lastFootstepHalf = halfSteps;
        sfx.playFootstep(wantsSprint);
      }
    }

    const floorElevation = this.computeEntityElevation(this.player.x, this.player.z, this.player.floorY);
    this.player.floorY = floorElevation;

    const bobY = moving ? Math.sin(this.walkBobPhase) * 0.065 : Math.sin(tSec * 2) * 0.015;
    this.camera.position.set(this.player.x, this.player.y + floorElevation + bobY, this.player.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    this.lantern.rig.position.y = -0.36 + Math.sin(this.walkBobPhase * 0.5) * 0.02;
    this.lantern.rig.position.x = 0.42 + Math.cos(this.walkBobPhase * 0.5) * 0.015;
  }

  computeEntityElevation(x, z, currentFloorY = 0) {
    // 1. Walkable Stairs
    for (const st of this.world.stairs || []) {
      if (x >= st.minX && x <= st.maxX && z >= st.minZ && z <= st.maxZ) {
        if (currentFloorY >= st.yLow - 0.9 && currentFloorY <= st.yHigh + 0.9) {
          const span = st.axis === 'x' ? st.maxX - st.minX : st.maxZ - st.minZ;
          const pos = st.axis === 'x' ? x - st.minX : z - st.minZ;
          const t = Math.max(0, Math.min(1, pos / (span || 1)));
          return st.dir > 0
            ? st.yLow + (st.yHigh - st.yLow) * t
            : st.yHigh - (st.yHigh - st.yLow) * t;
        }
      }
    }

    // 2. Multi-floor Slabs (highest surface not above player's head)
    let bestSurface = null;
    for (const ws of this.world.walkSurfaces || []) {
      if (x >= ws.minX && x <= ws.maxX && z >= ws.minZ && z <= ws.maxZ) {
        if (ws.y <= currentFloorY + 0.95 && (bestSurface === null || ws.y > bestSurface)) {
          bestSurface = ws.y;
        }
      }
    }
    if (bestSurface !== null) return bestSurface;

    // 3. Legacy single-story buildings & bridges
    let floorElevation = this.world.terrainHeightAt(x, z);
    for (const hm of this.world.housesMeta) {
      if (Math.abs(x - hm.x) < hm.w / 2 && Math.abs(z - hm.z) < hm.d / 2) {
        floorElevation = hm.floorY ?? 0.28;
        break;
      }
    }
    for (const b of this.world.bridges || []) {
      const halfW = (b.horizontal ? b.length : b.width) / 2;
      const halfD = (b.horizontal ? b.width : b.length) / 2;
      if (Math.abs(x - b.x) < halfW && Math.abs(z - b.z) < halfD) {
        const axisRatio = b.horizontal ? (x - b.x) / halfW : (z - b.z) / halfD;
        floorElevation = 0.06 + Math.cos(axisRatio * (Math.PI / 2)) * 0.22;
        break;
      }
    }
    return floorElevation;
  }

  resolveEntityBoxCollisions(entity, radius, boxes, entityY = 0) {
    for (const c of boxes) {
      if (c.minY !== undefined && c.maxY !== undefined) {
        if (entityY + 1.55 <= c.minY || entityY + 0.25 >= c.maxY) continue;
      }
      const closestX = Math.max(c.minX, Math.min(entity.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(entity.z, c.maxZ));
      const dx = entity.x - closestX;
      const dz = entity.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          entity.x += (dx / dist) * push;
          entity.z += (dz / dist) * push;
        } else {
          entity.z += radius;
        }
      }
    }
  }

  resolveVillageCollisions() {
    const limit = (this.world?.bounds || VILLAGE_BOUNDS) - 1.5;
    this.player.x = Math.max(-limit, Math.min(limit, this.player.x));
    this.player.z = Math.max(-limit, Math.min(limit, this.player.z));
    this.resolveEntityBoxCollisions(this.player, 0.72, this.world.colliders, this.player.floorY);
  }

  pickGhostSearchTarget(g) {
    const limit = (this.world?.bounds || VILLAGE_BOUNDS) - 4;
    if (Math.random() < 0.68) {
      // Hunt toward player's general region so ghosts actively search for the player!
      const spread = this.mode === 'darkness' ? 10 : 24;
      return {
        x: Math.max(-limit, Math.min(limit, this.player.x + (Math.random() - 0.5) * spread)),
        z: Math.max(-limit, Math.min(limit, this.player.z + (Math.random() - 0.5) * spread)),
      };
    }
    const pool = [
      ...(this.world.outdoorZones || DEFAULT_VILLAGE_OUTDOOR_ZONES),
      ...(this.world.interiorSpots || []),
    ];
    if (pool.length > 0) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { x: pick.x, z: pick.z };
    }
    return {
      x: Math.max(-limit, Math.min(limit, g.homeX + (Math.random() - 0.5) * 16)),
      z: Math.max(-limit, Math.min(limit, g.homeZ + (Math.random() - 0.5) * 16)),
    };
  }

  segmentIntersectsBox2D(x1, z1, x2, z2, box) {
    let tMin = 0;
    let tMax = 1;
    const dx = x2 - x1;
    const dz = z2 - z1;
    if (Math.abs(dx) < 1e-6) {
      if (x1 < box.minX || x1 > box.maxX) return false;
    } else {
      const invD = 1 / dx;
      let t1 = (box.minX - x1) * invD;
      let t2 = (box.maxX - x1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
    if (Math.abs(dz) < 1e-6) {
      if (z1 < box.minZ || z1 > box.maxZ) return false;
    } else {
      const invD = 1 / dz;
      let t1 = (box.minZ - z1) * invD;
      let t2 = (box.maxZ - z1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
    return tMin <= tMax;
  }

  hasLineOfSight(x1, z1, x2, z2, yLevel = 0) {
    for (const c of this.world.colliders) {
      if (c.minY !== undefined && c.maxY !== undefined) {
        if (yLevel + 0.9 < c.minY || yLevel + 0.9 > c.maxY) continue;
      }
      if (this.segmentIntersectsBox2D(x1, z1, x2, z2, c)) {
        return false;
      }
    }
    return true;
  }

  updateGhostMovement(dt, tSec, speedMult = 1.0) {
    let closestGhost = null;
    let closestGhostDist = Infinity;

    for (const g of this.ghosts) {
      if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);

      const dx = this.player.x - g.x;
      const dz = this.player.z - g.z;
      const dist = Math.hypot(dx, dz);

      if (dist < closestGhostDist) {
        closestGhostDist = dist;
        closestGhost = g;
      }

      const vertDist = Math.abs((g.y ?? 0) - (this.player.floorY ?? 0));
      const los = vertDist < 2.2 && this.hasLineOfSight(g.x, g.z, this.player.x, this.player.z, this.player.floorY ?? 0);
      const effectiveDetect = this.mode === 'darkness' ? g.detectRadius + 14 : g.detectRadius;
      const isChasing = dist < effectiveDetect && g.cooldown <= 0 && (los || dist > 4.5);

      let tx = this.player.x;
      let tz = this.player.z;
      let moveSpeed = g.speed * speedMult;

      if (!isChasing) {
        g.retargetTimer = (g.retargetTimer ?? 0) - dt;
        const distTarget = Math.hypot((g.targetX ?? g.x) - g.x, (g.targetZ ?? g.z) - g.z);
        if (g.retargetTimer <= 0 || distTarget < 2.2) {
          const nextTarget = this.pickGhostSearchTarget(g);
          g.targetX = nextTarget.x;
          g.targetZ = nextTarget.z;
          g.retargetTimer = 2.6 + Math.random() * 2.4;
        }
        tx = g.targetX;
        tz = g.targetZ;
        moveSpeed = g.speed * 0.72 * speedMult;
      }

      const mdx = tx - g.x;
      const mdz = tz - g.z;
      const mdist = Math.hypot(mdx, mdz) || 1;
      const nx = mdx / mdist;
      const nz = mdz / mdist;

      const prevX = g.x;
      const prevZ = g.z;
      const step = moveSpeed * dt;

      if (g.stuckTimer > 0) {
        g.stuckTimer -= dt;
        // Slide tangentially around walls/corners to keep hunting smoothly
        g.x += (-nz * g.stuckSide * 0.85 + nx * 0.35) * step;
        g.z += (nx * g.stuckSide * 0.85 + nz * 0.35) * step;
      } else {
        g.x += nx * step;
        g.z += nz * step;
      }

      this.resolveEntityBoxCollisions(g, 0.78, this.world.colliders, g.y ?? 0);
      const moved = Math.hypot(g.x - prevX, g.z - prevZ);
      if (step > 0.01 && moved < step * 0.25) {
        g.stuckTimer = 0.85;
        if (Math.random() < 0.25) g.stuckSide *= -1;
      }

      g.mesh.lookAt(tx, g.mesh.position.y, tz);

      const gFloor = this.computeEntityElevation(g.x, g.z, g.y ?? 0);
      g.y = gFloor;

      g.mesh.position.x = g.x;
      g.mesh.position.z = g.z;
      g.mesh.position.y = gFloor + Math.sin(tSec * 2.8 + g.homeX) * 0.22;

      const catchDist = this.mode === 'quiz' ? 1.75 : g.isBoss ? 2.2 : 1.95;
      if (g.cooldown <= 0 && dist < catchDist && vertDist < 2.2 && los) {
        if (this.mode === 'quiz') {
          document.getElementById('quizModal').classList.add('hidden');
          this.activeQuizNode = null;
          this.quizSession = null;
          this.triggerJumpscare(g, `${g.name} menemukan dan menangkapmu saat mengerjakan soal!`);
        } else {
          this.triggerJumpscare(g, `${g.name} berhasil menemukan dan menangkapmu sebelum semua soal selesai!`);
        }
        return { closestGhost, closestGhostDist };
      }
    }

    return { closestGhost, closestGhostDist };
  }

  updateGhostsAndInteractions(dt, tSec) {
    const { closestGhostDist } = this.updateGhostMovement(dt, tSec, 1.0);
    if (this.mode !== 'playing') return;

    const nearestEl = document.getElementById('hudNearestGhost');
    if (closestGhostDist < 12) {
      nearestEl.textContent = `👣 Pemburu: ⚠️ ${closestGhostDist.toFixed(1)}m!`;
      nearestEl.style.color = '#f87171';
      this.huntHeartbeatAccum += dt;
      if (this.huntHeartbeatAccum >= 0.85) {
        this.huntHeartbeatAccum = 0;
        sfx.playHeartbeat();
      }
    } else if (closestGhostDist < 24) {
      nearestEl.textContent = `👣 Pemburu: ${closestGhostDist.toFixed(0)}m`;
      nearestEl.style.color = '#fbbf24';
    } else {
      nearestEl.textContent = `👣 Pemburu: Aman (${closestGhostDist.toFixed(0)}m)`;
      nearestEl.style.color = '#94a3b8';
    }

    // Check nearby unsolved Quiz Stations in rooms (must be on same floor!)
    let closestQuizNode = null;
    let closestQuizDist = 3.8;
    for (const qn of this.quizNodes) {
      if (qn.solved) continue;
      if (Math.abs((qn.y ?? 0) - this.player.floorY) > 2.2) continue;
      const qd = Math.hypot(this.player.x - qn.x, this.player.z - qn.z);
      if (qd < closestQuizDist) {
        closestQuizDist = qd;
        closestQuizNode = qn;
      }
    }

    // Check nearby unsearched Interior Loot Tables in non-quiz rooms (must be on same floor!)
    let closestHouse = null;
    let closestHouseDist = 3.8;
    for (const h of this.world.searchableHouses) {
      if (h.searched || h.hasQuizNode) continue;
      if (Math.abs((h.y ?? 0) - this.player.floorY) > 2.2) continue;
      const hd = Math.hypot(this.player.x - h.x, this.player.z - h.z);
      if (hd < closestHouseDist) {
        closestHouseDist = hd;
        closestHouse = h;
      }
    }

    const prompt = document.getElementById('confrontPrompt');
    if (closestQuizNode) {
      this.nearestTarget = { kind: 'quiz', item: closestQuizNode };
      const rem = closestQuizNode.questions.length - closestQuizNode.progressIndex;
      prompt.textContent = `[E] Kerjakan Soal di ${closestQuizNode.name} (${rem} soal)`;
      prompt.classList.remove('hidden');
    } else if (closestHouse) {
      this.nearestTarget = { kind: 'house', item: closestHouse };
      prompt.textContent = `[E] ${this.mapCfg.searchVerb} ${closestHouse.name}`;
      prompt.classList.remove('hidden');
    } else {
      this.nearestTarget = null;
      prompt.classList.add('hidden');
    }
  }

  interactNearest() {
    if (this.mode !== 'playing' || !this.nearestTarget) return;
    if (this.nearestTarget.kind === 'quiz') {
      this.startQuizNodeEncounter(this.nearestTarget.item);
    } else if (this.nearestTarget.kind === 'house') {
      this.searchHouse(this.nearestTarget.item);
    }
  }

  searchHouse(house) {
    house.searched = true;
    if (!house.loot) {
      sfx.playFootstep(false);
      this.showBanner(`🏚️ ${house.name} kosong & berdebu... tidak ada barang tertinggal.`);
      return;
    }

    sfx.playLootItem();
    const type = house.loot;
    if (type === 'extraMatch') {
      this.player.matches = Math.min(this.player.maxMatches, this.player.matches + 1);
    } else {
      this.player.items[type] += 1;
    }
    this.updateHUD();
    this.showBanner(`✨ Harta Langka di ${house.name}! Mendapat ${LOOT_LABELS[type]}!`);
  }

  startQuizNodeEncounter(node) {
    this.keys.clear();
    this.isDragging = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }

    sfx.playLootItem();
    this.activeQuizNode = node;
    this.mode = 'quiz';
    document.getElementById('confrontPrompt').classList.add('hidden');

    const cfg = LEVEL_CONFIGS[this.player.level - 1];
    this.quizSession = {
      questions: node.questions,
      index: node.progressIndex || 0,
      timeLeft: cfg.timeLimit,
      maxTime: cfg.timeLimit,
      waitingNext: false,
      frozen: false,
      usedHint: false,
      eliminatedIdx: [],
    };

    document.getElementById('quizModal').classList.remove('hidden');
    this.renderQuizQuestion();
  }

  fleeQuiz() {
    if (this.mode !== 'quiz') return;
    if (this.activeQuizNode && this.quizSession) {
      this.activeQuizNode.progressIndex = this.quizSession.index;
    }
    const name = this.activeQuizNode?.name || 'ruangan';
    this.activeQuizNode = null;
    this.quizSession = null;
    this.mode = 'playing';
    document.getElementById('quizModal').classList.add('hidden');
    this.showBanner(`🏃 Kabur dari ${name}! Progres soal tersimpan — hati-hati hantu masih mencarimu!`);
  }

  updateQuizDangerUI(closestDist) {
    const badge = document.getElementById('quizDangerBadge');
    if (!badge) return;
    badge.textContent = `👣 Hantu: ${closestDist.toFixed(0)}m`;
    badge.classList.toggle('urgent', closestDist < 11);
  }

  renderQuizQuestion() {
    const qs = this.quizSession;
    const q = qs.questions[qs.index];
    const node = this.activeQuizNode;

    document.getElementById('quizGhostName').textContent = `${node.name} • ${node.badge}`;
    document.getElementById('quizMetaInfo').textContent =
      `Level ${this.player.level} • ${q.tier} • Pertanyaan ${qs.index + 1}/${qs.questions.length}`;
    document.getElementById('quizQuestionText').textContent = q.question;

    qs.timeLeft = qs.maxTime;
    qs.waitingNext = false;
    qs.frozen = false;
    qs.usedHint = false;
    qs.eliminatedIdx = [];

    const hintBox = document.getElementById('quizHintBox');
    hintBox.classList.add('hidden');
    hintBox.textContent = '';

    const fb = document.getElementById('quizFeedback');
    fb.className = 'quiz-feedback hidden';
    fb.textContent = '';
    document.getElementById('quizNextBtn').classList.add('hidden');

    const optsWrap = document.getElementById('quizOptions');
    optsWrap.innerHTML = '';
    q.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option-btn';

      const keySpan = document.createElement('span');
      keySpan.className = 'opt-key';
      keySpan.textContent = String(idx + 1);

      const textSpan = document.createElement('span');
      textSpan.textContent = optText;

      btn.appendChild(keySpan);
      btn.appendChild(textSpan);
      btn.addEventListener('click', () => this.selectQuizAnswer(idx));
      optsWrap.appendChild(btn);
    });

    this.updateQuizItemButtons();
    this.updateQuizTimerUI();
  }

  updateQuizItemButtons() {
    const qs = this.quizSession;
    const it = this.player.items;

    const hintBtn = document.getElementById('itemHintBtn');
    const elimBtn = document.getElementById('itemElimBtn');
    const freezeBtn = document.getElementById('itemFreezeBtn');

    hintBtn.textContent = `💡 Bantuan (${it.hint})`;
    hintBtn.disabled = !qs || qs.waitingNext || it.hint <= 0 || qs.usedHint;

    elimBtn.textContent = `✂️ Hapus 1 Opsi (${it.elimOne})`;
    elimBtn.disabled = !qs || qs.waitingNext || it.elimOne <= 0 || qs.eliminatedIdx.length > 0;

    freezeBtn.textContent = qs?.frozen ? '⏸️ Waktu Berhenti' : `⏸️ Stop Waktu (${it.freezeTime})`;
    freezeBtn.disabled = !qs || qs.waitingNext || it.freezeTime <= 0 || qs.frozen;
  }

  useQuizItem(type) {
    const qs = this.quizSession;
    if (!qs || qs.waitingNext) return;
    const q = qs.questions[qs.index];

    if (type === 'hint' && this.player.items.hint > 0 && !qs.usedHint) {
      this.player.items.hint -= 1;
      qs.usedHint = true;
      sfx.playLootItem();
      const hintBox = document.getElementById('quizHintBox');
      hintBox.textContent = `💡 Petunjuk: ${q.hint || q.explanation}`;
      hintBox.classList.remove('hidden');
    } else if (type === 'elimOne' && this.player.items.elimOne > 0 && qs.eliminatedIdx.length === 0) {
      const wrongPool = [0, 1, 2, 3].filter((i) => i !== q.answer);
      const picked = wrongPool[Math.floor(Math.random() * wrongPool.length)];
      this.player.items.elimOne -= 1;
      qs.eliminatedIdx.push(picked);
      sfx.playLootItem();

      const btns = document.querySelectorAll('#quizOptions .quiz-option-btn');
      if (btns[picked]) {
        btns[picked].disabled = true;
        btns[picked].classList.add('eliminated');
      }
    } else if (type === 'freezeTime' && this.player.items.freezeTime > 0 && !qs.frozen) {
      this.player.items.freezeTime -= 1;
      qs.frozen = true;
      sfx.playTimeFreeze();
      this.updateQuizTimerUI();
    }

    this.updateHUD();
    this.updateQuizItemButtons();
  }

  updateQuizTimer(dt) {
    const qs = this.quizSession;
    qs.timeLeft -= dt;
    if (qs.timeLeft <= 0) {
      qs.timeLeft = 0;
      this.selectQuizAnswer(-1, true);
    } else {
      this.updateQuizTimerUI();
    }
  }

  updateQuizTimerUI() {
    const qs = this.quizSession;
    const pct = Math.max(0, (qs.timeLeft / qs.maxTime) * 100);
    const bar = document.getElementById('quizTimerFill');
    bar.style.width = `${pct}%`;
    if (qs.frozen) {
      bar.style.background = '#a855f7';
      document.getElementById('quizTimerText').textContent = `⏸️ ${Math.ceil(qs.timeLeft)}d`;
    } else {
      bar.style.background = pct < 25 ? '#ef4444' : pct < 55 ? '#f59e0b' : '#38bdf8';
      document.getElementById('quizTimerText').textContent = `${Math.ceil(qs.timeLeft)}d`;
    }
  }

  selectQuizAnswer(selectedIdx, timedOut = false) {
    const qs = this.quizSession;
    if (!qs || qs.waitingNext) return;
    if (qs.eliminatedIdx.includes(selectedIdx)) return;

    qs.waitingNext = true;
    const q = qs.questions[qs.index];
    const isCorrect = selectedIdx === q.answer;
    this.player.totalAnswered += 1;

    const btns = document.querySelectorAll('#quizOptions .quiz-option-btn');
    btns.forEach((b, idx) => {
      b.disabled = true;
      if (idx === q.answer) b.classList.add('correct');
      else if (idx === selectedIdx) b.classList.add('wrong');
    });

    if (isCorrect) {
      this.player.correctCount += 1;
      this.player.score += 100 * this.player.level;
      sfx.playBanishSuccess();

      const fb = document.getElementById('quizFeedback');
      fb.className = 'quiz-feedback success';
      fb.textContent = `✅ Benar! ${q.explanation}`;

      const nextBtn = document.getElementById('quizNextBtn');
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = qs.index + 1 < qs.questions.length ? 'Lanjut Pertanyaan Berikutnya →' : 'Selesaikan Soal Ruangan! ✨';
      this.updateHUD();
      this.updateQuizItemButtons();
    } else {
      if (this.activeQuizNode && qs) {
        this.activeQuizNode.progressIndex = qs.index;
      }
      document.getElementById('quizModal').classList.add('hidden');
      this.triggerLanternBlackout(timedOut ? 'Waktu habis! ' : 'Jawaban salah! ');
    }
  }

  advanceQuiz() {
    const qs = this.quizSession;
    if (!qs) return;

    if (qs.index + 1 < qs.questions.length) {
      qs.index += 1;
      this.renderQuizQuestion();
    } else {
      document.getElementById('quizModal').classList.add('hidden');
      this.completeActiveQuizNode();
    }
  }

  completeActiveQuizNode() {
    const node = this.activeQuizNode;
    if (node) {
      node.solved = true;
      if (node.mesh) this.scene.remove(node.mesh);
      this.player.solvedRoomsTotal += 1;
      this.player.score += 150 * this.player.level;
    }
    this.activeQuizNode = null;
    this.quizSession = null;

    const remaining = this.quizNodes.filter((n) => !n.solved).length;
    if (remaining === 0) {
      if (this.player.level >= 10) {
        this.triggerVictory();
        return;
      }
      this.player.level += 1;
      sfx.playLevelUp();
      this.resetHouseLanterns();
      this.spawnLevelQuizNodes(this.player.level);
      this.distributeRareHouseLoot();
      this.spawnLevelGhosts(this.player.level);
      const nextCfg = LEVEL_CONFIGS[this.player.level - 1];
      this.mode = 'playing';
      const lvlTitle = this.mapCfg.levelNames[this.player.level - 1] || nextCfg.name;
      this.showBanner(`🔥 Level ${this.player.level}: ${lvlTitle}! Titik soal baru muncul di radar — waspada Hantu Pemburu!`);
    } else {
      this.mode = 'playing';
      this.showBanner(`✅ Soal di ${node?.name || 'ruangan'} selesai! Sisa titik soal: ${remaining}`);
    }

    this.updateHUD();
  }

  triggerLanternBlackout(reasonPrefix = '') {
    this.keys.clear();
    sfx.playLanternOut();
    this.setLanternVisual(false);

    this.activeQuizNode = null;
    this.quizSession = null;

    this.mode = 'darkness';
    this.relightTimer = 5.0;
    this.blackoutReason = reasonPrefix;
    this.heartbeatAccum = 0.6;

    const matchBtn = document.getElementById('relightMatchBtn');
    if (this.player.matches > 0) {
      matchBtn.disabled = false;
      matchBtn.textContent = `🔥 Pakai Korek Api [F] (Sisa: ${this.player.matches})`;
    } else {
      matchBtn.disabled = true;
      matchBtn.textContent = `❌ Korek Habis — Lari ke ${this.mapCfg.lanternLabel}!`;
    }

    this.updateDarknessUI();
  }

  getDirectionHint(targetX, targetZ) {
    const dx = targetX - this.player.x;
    const dz = targetZ - this.player.z;
    const angleToTarget = Math.atan2(-dx, -dz);
    let diff = angleToTarget - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) < 0.45) return '⬆️ Lurus di Depan';
    if (Math.abs(diff) > 2.65) return '⬇️ Di Belakangmu';
    return diff > 0 ? '⬅️ Serong Kiri' : '➡️ Serong Kanan';
  }

  updateDarknessSurvival(dt) {
    this.relightTimer -= dt;
    this.heartbeatAccum += dt;
    if (this.heartbeatAccum >= 0.85) {
      this.heartbeatAccum = 0;
      sfx.playHeartbeat();
    }

    this.tryRelightFromNearbyHouseLantern(false);
    if (this.mode !== 'darkness') return;

    if (this.relightTimer <= 0) {
      this.relightTimer = 0;
      this.updateDarknessUI();
      this.triggerGameOver('Lenteramu gagal dinyalakan kembali dalam 5 detik!');
      return;
    }

    this.updateDarknessUI();
  }

  tryStrikeMatch() {
    if (this.mode !== 'darkness' || this.player.lanternLit) return;
    if (this.player.matches <= 0) {
      this.showBanner(`Korek api habis! Segera lari ke ${this.mapCfg.lanternLabel} terdekat!`);
      return;
    }

    this.player.matches -= 1;
    this.completeRelight(`🔥 Lentera menyala dengan Korek Api! Sisa korek: ${this.player.matches}`);
  }

  tryRelightFromNearbyHouseLantern(manualPress) {
    if (this.mode !== 'darkness' || this.player.lanternLit) return;
    const nearest = this.getNearestLitHouseLantern(false);
    if (!nearest) return;

    if (nearest.dist <= 4.5) {
      nearest.ref.lit = false;
      nearest.ref.cooldown = 20;
      nearest.ref.light.intensity = 0;
      nearest.ref.coreMat.color.setHex(0x27272a);
      this.completeRelight(`🏮 Lentera menyala kembali dari ${nearest.name}!`);
    } else if (manualPress) {
      this.showBanner(`Terlalu jauh! Lari ke ${nearest.name} (${nearest.dist.toFixed(1)}m) atau tekan [F] pakai korek!`);
    }
  }

  completeRelight(toastMsg) {
    this.relightTimer = 0;
    this.blackoutReason = '';
    sfx.playMatchStrike();
    this.setLanternVisual(true);
    this.mode = 'playing';

    for (const g of this.ghosts) {
      if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 14) {
        g.cooldown = Math.max(g.cooldown, 4.0);
      }
    }

    this.updateHUD();
    this.showBanner(toastMsg);
  }

  updateDarknessUI() {
    const nearest = this.getNearestLitHouseLantern(true);
    document.getElementById('darknessTimer').textContent = `${Math.max(0, this.relightTimer).toFixed(1)}s`;
    document.getElementById('darknessBarFill').style.width = `${Math.max(0, (this.relightTimer / 5.0) * 100)}%`;

    const guideEl = document.getElementById('darknessGuide');
    const matchHint = this.player.matches > 0 ? `Tekan [F] pakai Korek (${this.player.matches}) ATAU ` : 'Korek Habis! ';
    if (nearest) {
      const dir = this.getDirectionHint(nearest.x, nearest.z);
      guideEl.textContent = `${this.blackoutReason}${matchHint}lari ke ${nearest.name} (${nearest.dist.toFixed(1)}m • ${dir})`;
    } else {
      guideEl.textContent = `${this.blackoutReason}${matchHint}semua ${this.mapCfg.lanternLabel} sedang padam!`;
    }
  }

  cleanupJumpscare() {
    if (this.jumpscareState) {
      if (this.jumpscareState.mesh) this.scene.remove(this.jumpscareState.mesh);
      if (this.jumpscareState.light) this.camera.remove(this.jumpscareState.light);
      this.camera.fov = this.jumpscareState.origFov || 70;
      this.camera.updateProjectionMatrix();
      this.camera.rotation.z = 0;
      this.jumpscareState = null;
    }
    document.getElementById('jumpscareOverlay')?.classList.add('hidden');
  }

  triggerJumpscare(ghost, reason) {
    this.keys.clear();
    this.isDragging = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
    document.getElementById('quizModal').classList.add('hidden');
    document.getElementById('darknessBanner').classList.add('hidden');
    document.getElementById('confrontPrompt').classList.add('hidden');
    document.body.classList.remove('blackout-mode');

    this.cleanupJumpscare();
    sfx.playJumpscare(ghost.type);

    const { group } = createGhostMesh(ghost.type);
    const jScale = ghost.type === 'boss' ? 0.92 : ghost.type === 'abnormal' ? 1.0 : 1.05;
    group.scale.set(jScale, jScale, jScale);
    this.scene.add(group);

    const jLight = new THREE.PointLight(ghost.type === 'boss' ? 0xff2222 : 0xffcccc, 22, 6, 1.0);
    jLight.position.set(0, 0.15, -0.3);
    this.camera.add(jLight);

    const titleEl = document.getElementById('jumpscareTitle');
    if (titleEl) {
      titleEl.textContent = `${ghost.name} • ${ghost.typeBadge}`;
    }
    document.getElementById('jumpscareOverlay')?.classList.remove('hidden');

    this.mode = 'jumpscare';
    this.jumpscareState = {
      ghost,
      reason,
      mesh: group,
      light: jLight,
      timer: 1.25,
      duration: 1.25,
      origFov: 70,
    };
  }

  updateJumpscare(dt, tSec) {
    const js = this.jumpscareState;
    if (!js) return;
    js.timer -= dt;
    const p = Math.min(1, Math.max(0, 1 - js.timer / js.duration));

    // Lunge ghost right into player's face along camera forward direction
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const lungeDist = 1.55 - p * 0.65;
    const headHeightOffset = js.ghost.type === 'boss' ? 1.72 : js.ghost.type === 'abnormal' ? 1.52 : 1.44;
    js.mesh.position.set(
      this.camera.position.x + forward.x * lungeDist,
      this.camera.position.y + forward.y * lungeDist - headHeightOffset + Math.sin(tSec * 42) * 0.04,
      this.camera.position.z + forward.z * lungeDist
    );
    js.mesh.lookAt(this.camera.position.x, js.mesh.position.y, this.camera.position.z);

    if (js.mesh.userData.headGroup) {
      js.mesh.userData.headGroup.rotation.z = Math.sin(tSec * 48) * 0.25;
      js.mesh.userData.headGroup.rotation.x = -0.1 + Math.cos(tSec * 36) * 0.14;
    }
    if (js.mesh.userData.limbs) {
      js.mesh.userData.limbs.forEach((limb, idx) => {
        limb.rotation.x = -1.35 + Math.sin(tSec * 35 + idx) * 0.35;
      });
    }

    // Violent camera shake & FOV zoom
    this.camera.fov = 70 - p * 20;
    this.camera.updateProjectionMatrix();
    this.camera.rotation.set(
      this.pitch + (Math.random() - 0.5) * 0.08,
      this.yaw + (Math.random() - 0.5) * 0.08,
      Math.sin(tSec * 55) * 0.09
    );

    if (js.timer <= 0) {
      const reason = js.reason;
      this.cleanupJumpscare();
      this.triggerGameOver(reason);
    }
  }

  triggerGameOver(reason) {
    this.cleanupJumpscare();
    this.keys.clear();
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
    sfx.playGameOver();
    this.mode = 'gameover';
    document.getElementById('darknessBanner').classList.add('hidden');
    document.body.classList.remove('blackout-mode');
    document.getElementById('gameOverReason').textContent = reason;
    document.getElementById('gameOverStats').textContent =
      `Level Tercapai: ${this.player.level}/10 • Ruangan Soal Selesai: ${this.player.solvedRoomsTotal} • Skor: ${this.player.score}`;
    document.getElementById('gameOverScreen').classList.remove('hidden');
  }

  triggerVictory() {
    this.keys.clear();
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
    sfx.playLevelUp();
    this.mode = 'victory';
    const acc =
      this.player.totalAnswered > 0
        ? Math.round((this.player.correctCount / this.player.totalAnswered) * 100)
        : 100;
    document.getElementById('victoryTitle').textContent = this.mapCfg.victoryTitle;
    document.getElementById('victoryStats').textContent =
      `Selamat! Semua soal di 10 Level ${this.mapCfg.victoryPlace} selesai tanpa tertangkap! Skor: ${this.player.score} • Akurasi IoT: ${acc}% • Sisa Korek: ${this.player.matches}`;
    document.getElementById('victoryScreen').classList.remove('hidden');
  }

  updateHUD() {
    const cfg = LEVEL_CONFIGS[this.player.level - 1];
    const lvlTitle = this.mapCfg?.levelNames?.[this.player.level - 1] || cfg.name;
    const totalNodes = (this.quizNodes || []).length;
    const solvedNodes = (this.quizNodes || []).filter((n) => n.solved).length;
    document.getElementById('hudLevel').textContent = `Level ${this.player.level}/10`;
    document.getElementById('hudLevelName').textContent = `${this.mapCfg?.badge || ''} • ${lvlTitle}`;
    document.getElementById('hudGhostsLeft').textContent =
      totalNodes > 0 ? `📝 Soal Ruangan: ${solvedNodes}/${totalNodes}` : '📝 Soal Ruangan: 0/0';
    document.getElementById('hudLantern').textContent = this.player.lanternLit ? '🏮 Lentera: MENYALA' : '🌑 Lentera: PADAM!';
    document.getElementById('hudMatches').textContent =
      '🔥'.repeat(Math.min(5, this.player.matches)) + (this.player.matches === 0 ? '0' : ` (${this.player.matches})`);
    document.getElementById('hudScore').textContent = `⭐ Skor: ${this.player.score}`;
    document.getElementById('hudItems').textContent =
      `💡${this.player.items.hint}  ✂️${this.player.items.elimOne}  ⏸️${this.player.items.freezeTime}`;

    const nearest = this.getNearestLitHouseLantern(true);
    const lIcon = this.mapCfg?.lanternIcon || '🏠';
    const lName = this.mapCfg?.lanternLabel || 'Lentera Rumah';
    document.getElementById('hudHouseLantern').textContent = nearest
      ? `${lIcon} ${lName}: ${nearest.dist.toFixed(0)}m`
      : `${lIcon} ${lName}: Padam`;
  }

  renderRadar() {
    const ctx = this.rctx;
    const size = this.radarCanvas.width;
    const half = size / 2;
    const bounds = this.world?.bounds || VILLAGE_BOUNDS;
    const scale = size / (bounds * 2);

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(8, 12, 22, 0.92)';
    ctx.fillRect(0, 0, size, size);

    if (this.selectedMapId === 'village') {
      // 2 Rivers on Radar
      ctx.fillStyle = 'rgba(30, 96, 136, 0.78)';
      ctx.fillRect(0, half + (-12 - 5.3) * scale, size, 10.6 * scale);
      ctx.fillRect(half + (34 - 4.1) * scale, half - 6.7 * scale, 8.2 * scale, 116 * scale);

      // Bridges
      ctx.fillStyle = '#92400e';
      for (const b of this.world.bridges) {
        const bw = (b.horizontal ? b.length : b.width) * scale;
        const bd = (b.horizontal ? b.width : b.length) * scale;
        ctx.fillRect(half + b.x * scale - bw / 2, half + b.z * scale - bd / 2, bw, bd);
      }

      // Buildings
      for (const h of this.world.housesMeta) {
        ctx.fillStyle =
          h.style === 'hospital'
            ? 'rgba(203, 213, 225, 0.85)'
            : h.style === 'hall'
              ? 'rgba(180, 120, 65, 0.85)'
              : 'rgba(120, 90, 65, 0.78)';
        ctx.fillRect(half + (h.x - h.w / 2) * scale, half + (h.z - h.d / 2) * scale, h.w * scale, h.d * scale);
      }
    } else if (this.selectedMapId === 'city') {
      // City Roads
      ctx.fillStyle = 'rgba(51, 65, 85, 0.75)';
      for (const r of this.world.roads || []) {
        ctx.fillRect(half + (r.x - r.w / 2) * scale, half + (r.z - r.d / 2) * scale, r.w * scale, r.d * scale);
      }
      // City Buildings
      for (const h of this.world.housesMeta) {
        ctx.fillStyle =
          h.style === 'hospital'
            ? 'rgba(45, 212, 191, 0.75)'
            : h.style === 'police'
              ? 'rgba(56, 189, 248, 0.75)'
              : 'rgba(148, 163, 184, 0.72)';
        ctx.fillRect(half + (h.x - h.w / 2) * scale, half + (h.z - h.d / 2) * scale, h.w * scale, h.d * scale);
      }
    } else if (this.selectedMapId === 'school') {
      // School Floorplan Rooms & Halls
      for (const h of this.world.housesMeta) {
        const rx = half + (h.x - h.w / 2) * scale;
        const rz = half + (h.z - h.d / 2) * scale;
        const rw = h.w * scale;
        const rd = h.d * scale;
        ctx.fillStyle =
          h.style === 'hall'
            ? 'rgba(180, 120, 65, 0.42)'
            : h.style === 'lab' || h.style === 'compLab' || h.style === 'sciLab'
              ? 'rgba(56, 189, 248, 0.35)'
              : h.style === 'uks'
                ? 'rgba(45, 212, 191, 0.35)'
                : 'rgba(100, 116, 139, 0.45)';
        ctx.fillRect(rx, rz, rw, rd);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, rz, rw, rd);
      }
    }

    // House Lanterns
    for (const hl of this.world.houseLanterns) {
      if (!hl.lit) continue;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(half + hl.x * scale, half + hl.z * scale, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unsolved Room Quiz Nodes on Mini-Map (pulsing emerald/cyan markers!)
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() * 0.006);
    for (const qn of this.quizNodes || []) {
      if (qn.solved) continue;
      const qx = half + qn.x * scale;
      const qz = half + qn.z * scale;
      ctx.fillStyle = `rgba(34, 211, 238, ${0.35 * pulse})`;
      ctx.beginPath();
      ctx.arc(qx, qz, qn.isMajor ? 7.5 : 6.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = qn.isMajor ? '#34d399' : '#22d3ee';
      ctx.fillRect(qx - 3.2, qz - 3.2, 6.4, 6.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(qx - 3.2, qz - 3.2, 6.4, 6.4);
    }

    // Hunter Ghosts color-coded
    for (const g of this.ghosts) {
      const gx = half + g.x * scale;
      const gz = half + g.z * scale;
      ctx.fillStyle = g.type === 'boss' ? '#facc15' : g.type === 'abnormal' ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(gx, gz, g.type === 'boss' ? 4.8 : g.type === 'abnormal' ? 3.7 : 2.9, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = half + this.player.x * scale;
    const pz = half + this.player.z * scale;

    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-this.yaw);
    ctx.fillStyle = this.player.lanternLit ? 'rgba(251, 191, 36, 0.28)' : 'rgba(148, 163, 184, 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 20, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, pz, 3.4, 0, Math.PI * 2);
    ctx.fill();

    if (this.mode === 'playing') {
      const nearest = this.getNearestLitHouseLantern(true);
      const lIcon = this.mapCfg?.lanternIcon || '🏠';
      const lName = this.mapCfg?.lanternLabel || 'Lentera Rumah';
      document.getElementById('hudHouseLantern').textContent = nearest
        ? `${lIcon} ${lName}: ${nearest.dist.toFixed(0)}m`
        : `${lIcon} ${lName}: Padam`;
    }
  }

  showBanner(msg) {
    const el = document.getElementById('toastBanner');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.add('hidden'), 4400);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new HorrorIoTGame();
});
