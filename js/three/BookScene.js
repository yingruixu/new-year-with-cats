import * as THREE from 'three';
import { PaperBook, BOOK_METRICS } from './Book.js';
import { CHAPTERS } from '../data/chapters.js';
import { LanternGateChapter } from './chapters/chapter1.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  C,
  makeCanvas,
  canvasTexture,
  makeDeskTexture,
  makePaperMaterial,
  makeMesh,
  makeStar,
} from './lib.js';

const CHAPTER_CLASSES = [LanternGateChapter];

const INTERACTION_LABELS = {
  bell: '点击 · 黄铜铃',
  ribbon: '拖动 · 红色丝带',
  envelope: '点击 · 火漆纸页',
  windmill: '拖动 · 风车叶片',
  lever: '向上拖动 · 红色灯杆',
  lamp: '点击 · 灯塔灯室',
  fox: '点击 · 和 Pip 说话',
  guide: '点击 · 和向导说话',
  cat: '点击 · 和黑糖说话',
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

class CameraRig {
  constructor(camera) {

    this.camera = camera;
    this.baseTarget = new THREE.Vector3(0.2, 0.8, 0);
    this.baseRadius = 11.7;
    this.basePhi = 0.89;
    this.baseYaw = 0.025;
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.radius = this.baseRadius;
    this.targetRadius = this.baseRadius;
    this.phi = this.basePhi;
    this.currentTarget = this.baseTarget.clone();
    this.desiredTarget = this.baseTarget.clone();
    this.lookTarget = this.baseTarget.clone();
    this.position = new THREE.Vector3();
  }

  setLayout(width) {
    if (width < 720) {
      this.baseTarget.set(0, 0.78, -0.02);
      this.baseRadius = 13.45;
      this.basePhi = 0.94;
      this.baseYaw = 0;
    } else if (width < 1024) {
      this.baseTarget.set(0, 0.84, 0.06);
      this.baseRadius = 12.15;
      this.basePhi = 0.965;
      this.baseYaw = 0.01;
    } else {
      this.baseTarget.set(0, 0.8, 0.15);
      this.baseRadius = 12.3;
      this.basePhi = 0.96;
      this.baseYaw = 0;
    }
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.targetRadius = this.baseRadius;
    this.desiredTarget.copy(this.baseTarget);
    this.update(1, true);
  }

  drag(dx, dy) {
    this.targetYaw = clamp(this.targetYaw - dx * 0.0022, -0.24, 0.24);
    this.targetPitch = clamp(this.targetPitch + dy * 0.00125, -0.075, 0.075);
  }

  reset() {
    this.targetYaw = 0;
    this.targetPitch = 0;
  }

  finishDrag() {
    // A tiny spring keeps the book readable while allowing a tactile overshoot.
    this.targetYaw = clamp(this.targetYaw, -0.24, 0.24);
    this.targetPitch = clamp(this.targetPitch, -0.075, 0.075);
  }

  update(dt, immediate = false) {
    const k = immediate ? 1 : 1 - Math.exp(-dt * 7.6);
    this.yawOffset += (this.targetYaw - this.yawOffset) * k;
    this.pitchOffset += (this.targetPitch - this.pitchOffset) * k;
    this.radius += (this.targetRadius - this.radius) * k;
    this.currentTarget.lerp(this.baseTarget, k);
    this.desiredTarget.lerp(this.baseTarget, k);
    this.phi = this.basePhi + this.pitchOffset;
    const theta = this.baseYaw + this.yawOffset;
    const r = this.radius;
    this.position.set(
      this.currentTarget.x + Math.sin(this.phi) * Math.sin(theta) * r,
      this.currentTarget.y + Math.cos(this.phi) * r,
      this.currentTarget.z + Math.sin(this.phi) * Math.cos(theta) * r,
    );
    this.camera.position.copy(this.position);
    this.lookTarget.copy(this.currentTarget);
    this.camera.lookAt(this.lookTarget);
  }
}

export class BookScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.data = CHAPTERS;
    this.stamps = new Set(options.stamps || []);
    this.initialIndex = clamp(options.initialIndex || 0, 0, CHAPTERS.length - 1);
    this.callbacks = {
      onChapterChange: () => { },
      onTurnState: () => { },
      onComplete: () => { },
      onToast: () => { },
      onHover: () => { },
      onSpeak: () => { },
      onTaskRequest: () => { },
      onPrompt: () => { },
      ...options,
    };
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.mediaQuery.addEventListener?.('change', (event) => {
      this.reducedMotion = event.matches;
    });
    this.isLowPower = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.chapterIndex = this.initialIndex;
    this.turn = null;
    this.pointer = {
      active: false,
      id: null,
      mode: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      pageSide: null,
      initialProgress: 0,
      startTurn: 0,
    };
    this.hoveredId = null;
    this.hoverRoots = new Map();
    this.mutedHoverRoot = null;
    this.hoverTween = null;
    this.lastTurnEmit = -1;
    this.lastTurnPhase = '';
    this.isPaused = false;
    this.frameIndex = 0;

    this.initRenderer();
    this.initScene();
    this.initLights();
    this.initDesk();
    this.initBookAndChapters();
    this.initCamera();
    this.initPostProcessing();
    this.initParticles();
    this.bindEvents();
    this.resize();
    this.showChapter(this.initialIndex, { initial: true, silent: true });
    this.emitTurnState(true);
    this.start();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setClearAlpha(0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  initPostProcessing() {
    // Render directly to the alpha-enabled canvas. This preserves the CSS
    // storybook background behind the 3D book instead of compositing an opaque
    // post-processing buffer over it.
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.outputPass = null;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = null;
    this.scene.background = null;

    // 恢复射线检测
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.pagePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOOK_METRICS.topY + 0.04));
    this.scenePlanePoint = new THREE.Vector3();

    // 环境反射：让 PBR 木纹、绒毯、面包靠垫有真实高光
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = envRT.texture;
    pmrem.dispose();
  }

  initLights() {
    const hemi = new THREE.HemisphereLight('#9FC2FF', '#2A2018', 0.58);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFD39A', 1.18);
    key.position.set(-5.8, 10.5, 6.8);
    key.target.position.set(0.2, 0, -0.2);
    key.castShadow = !this.isLowPower;
    key.shadow.mapSize.set(this.isLowPower ? 1024 : 2048, this.isLowPower ? 1024 : 2048);
    key.shadow.camera.left = -7.5;
    key.shadow.camera.right = 7.5;
    key.shadow.camera.top = 7.5;
    key.shadow.camera.bottom = -7.5;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.026;
    key.shadow.radius = 4;
    this.scene.add(key, key.target);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight('#7FA8E0', 0.24);
    fill.position.set(7, 5, 3.4);
    fill.target.position.set(0, 0.6, 0);
    this.scene.add(fill, fill.target);

    const frontFill = new THREE.DirectionalLight('#F5D9B2', 0.14);
    frontFill.position.set(-1, 2.4, 9);
    frontFill.target.position.set(0, 0.3, 0);
    this.scene.add(frontFill, frontFill.target);

    const rim = new THREE.DirectionalLight('#FFB66E', 0.22);
    rim.position.set(1, 3.5, -8);
    rim.target.position.set(0, 0.8, 0);
    this.scene.add(rim, rim.target);

    const ambient = new THREE.AmbientLight('#33405F', 0.12);
    this.scene.add(ambient);
  }

  initDesk() {
    const texture = makeDeskTexture();
    texture.repeat.set(5.5, 4.4);
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const deskMaterial = new THREE.MeshStandardMaterial({
      map: texture,
      color: '#DDE3D7',
      roughness: 0.94,
      metalness: 0,
    });
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(65, 65), deskMaterial);
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.018;
    desk.receiveShadow = true;
    this.scene.add(desk);
    this.desk = desk;

    // A few quiet paper keepsakes around the edges of the stage.
    const keepsake = new THREE.Group();
    const leftStar = makeStar(0.12, C.gold, 0.02);
    leftStar.position.set(-5.4, 0.015, 2.9);
    leftStar.rotation.z = 0.3;
    keepsake.add(leftStar);
    const rightStar = makeStar(0.08, '#D8B57A', 0.015);
    rightStar.position.set(5.3, 0.015, -2.1);
    rightStar.rotation.z = -0.5;
    keepsake.add(rightStar);
    const pressedLeaf = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.24),
      makePaperMaterial('#8B9F78', { side: THREE.DoubleSide }),
    );
    pressedLeaf.rotation.set(-Math.PI / 2, 0, 0.55);
    pressedLeaf.position.set(-5.0, 0.006, -2.8);
    keepsake.add(pressedLeaf);
    const leafStem = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.02),
      makePaperMaterial('#6C7E5B', { side: THREE.DoubleSide }),
    );
    leafStem.rotation.set(-Math.PI / 2, 0, 0.55);
    leafStem.position.set(-4.64, 0.006, -2.83);
    keepsake.add(leafStem);
    this.scene.add(keepsake);
    this.keepsake = keepsake;

    this.desk.visible = false;
    this.keepsake.visible = false;
  }

  initBookAndChapters() {
    this.book = new PaperBook({ chapters: this.data, stamps: [...this.stamps], showBook: false });
    this.scene.add(this.book.group);

    const ctx = {
      isBookless: !this.book.hasPages,
      sound: this.createSoundProxy(),
      isCompleted: (id) => this.stamps.has(id),
      toast: (message) => this.callbacks.onToast(message),
      setPrompt: (message) => this.callbacks.onPrompt(message, this.chapterIndex),
      openTask: (chapter) => this.callbacks.onTaskRequest(chapter),
      complete: (chapter) => this.handleChapterComplete(chapter),
      speak: (object, text) => this.speakAtObject(object, text),
      getCamera: () => this.camera,
    };
    this.chapterCtx = ctx;
    this.chapters = CHAPTER_CLASSES.map((Cls, index) => {
      const chapter = new Cls(this.data[index], index, ctx);
      chapter.init();
      chapter.group.position.y = 0;
      chapter.group.visible = false;
      this.book.group.add(chapter.group);
      return chapter;
    });

    // Helpful visual roots for invisible hit meshes.
    const chapter1 = this.chapters[0];
    if (chapter1.bellInteractive) chapter1.bellInteractive.userData.hoverTarget = chapter1.bellInteractive;

  }

  createSoundProxy() {
    const audio = this.callbacks.audio;
    const noop = () => { };
    return {
      playPage: (...args) => audio?.pageTurn?.(...args) || noop(),
      playPaper: (...args) => audio?.paperRustle?.(...args) || noop(),
      playClick: (...args) => audio?.click?.(...args) || noop(),
      playBell: (...args) => audio?.bell?.(...args) || noop(),
      playChime: (...args) => audio?.chime?.(...args) || noop(),
      playComplete: (...args) => audio?.complete?.(...args) || noop(),
      playError: (...args) => audio?.error?.(...args) || noop(),
      playClunk: (...args) => audio?.lever?.(...args) || noop(),
      playSpark: (...args) => audio?.sparkle?.(...args) || noop(),
      playFlash: (...args) => audio?.flash?.(...args) || noop(),
      playLighthouseSequence: (...args) => audio?.lighthouseSequence?.(...args) || noop(),
    };
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    this.cameraRig = new CameraRig(this.camera);
    this.cameraRig.setLayout(window.innerWidth);
  }

  initParticles() {
    const canvas = makeCanvas(64, 64);
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, 'rgba(249, 231, 195, .9)');
    g.addColorStop(0.3, 'rgba(243, 199, 128, .45)');
    g.addColorStop(1, 'rgba(243, 199, 128, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const texture = canvasTexture(canvas);
    const count = this.isLowPower ? 28 : 58;
    const positions = new Float32Array(count * 3);
    this.particleSeeds = [];
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = -5 + Math.random() * 10;
      positions[i * 3 + 1] = 0.4 + Math.random() * 4.2;
      positions[i * 3 + 2] = -4 + Math.random() * 8;
      this.particleSeeds.push({
        baseY: positions[i * 3 + 1],
        phase: Math.random() * 10,
        speed: 0.08 + Math.random() * 0.16,
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: texture,
      color: '#F2C98C',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      size: this.isLowPower ? 0.035 : 0.045,
      sizeAttenuation: true,
    });
    this.particles = new THREE.Points(geometry, material);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  bindEvents() {
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onPointerCancel = this.handlePointerUp.bind(this);
    this.onLeave = this.handlePointerLeave.bind(this);
    this.onResize = this.resize.bind(this);
    this.onVisibility = () => {
      this.isPaused = document.hidden;
      if (!document.hidden) this.clock.getDelta();
    };
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;

    this.viewport = { width, height };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isLowPower ? 1.35 : 1.8));
    this.renderer.setSize(width, height, false);

    this.camera.aspect = width / Math.max(1, height);
    this.camera.fov = width < 720 ? 38 : 31.5;
    this.camera.updateProjectionMatrix();

    this.cameraRig.setLayout(width);

    if (this.composer) {
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  getViewport() {
    return this.viewport;
  }

  start() {
    this.isPaused = false;
    this.clock.start();
    const loop = () => {
      this.animationFrame = requestAnimationFrame(loop);
      if (this.isPaused) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += dt;
      this.update(dt);
      this.frameIndex = (this.frameIndex + 1) % 2;
      // On lower-power devices, render quiet frames at ~30fps while keeping
      // interactions and page turns at full speed.
      if (this.isLowPower && this.frameIndex === 1 && !this.pointer.active && !this.turn && !this.hoveredId) {
        return;
      }
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    };
    this.animationFrame = requestAnimationFrame(loop);
  }

  update(dt) {
    this.cameraRig.update(dt);
    this.book.update(dt, this.elapsed, this.reducedMotion);
    this.updateAmbient();
    this.updateTurn(dt);
    this.updateHoverTween(dt);
    this.updateChapters(dt);
    this.updateParticles();
  }

  updateAmbient() {
    if (this.keepsake && !this.reducedMotion) {
      this.keepsake.rotation.y = Math.sin(this.elapsed * 0.08) * 0.002;
    }
  }

  updateChapters(dt) {
    const active = new Set([this.chapterIndex]);
    if (this.turn) active.add(this.turn.from), active.add(this.turn.to);
    for (const index of active) {
      const chapter = this.chapters[index];
      if (!chapter) continue;
      chapter.update(this.elapsed, dt, this.reducedMotion);
    }
  }

  updateParticles() {
    if (!this.particles || this.reducedMotion) return;
    const positions = this.particles.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      const seed = this.particleSeeds[i];
      const y = seed.baseY + Math.sin(this.elapsed * seed.speed + seed.phase) * 0.34;
      positions.setY(i, y);
      positions.setX(i, positions.getX(i) + Math.sin(this.elapsed * 0.15 + seed.phase) * 0.0007);
    }
    positions.needsUpdate = true;
  }

  showChapter(index, { initial = false, silent = false, source = 'init' } = {}) {
    this.chapterIndex = clamp(index, 0, this.data.length - 1);
    this.book.setIdleSpread(this.chapterIndex);
    this.turn = null;
    this.chapters.forEach((chapter, i) => {
      chapter.group.visible = i === this.chapterIndex;
      chapter.setFold(i === this.chapterIndex ? 0 : 1);
    });
    if (!initial) {
      this.callbacks.onChapterChange(this.chapterIndex, { source });
    }
    if (!silent) this.callbacks.onPrompt?.(this.data[this.chapterIndex].prompt, this.chapterIndex);
    this.emitTurnState(true);
  }

  goToChapter(index, { source = 'map' } = {}) {
    const target = clamp(index, 0, this.data.length - 1);
    if (this.turn) {
      this.book.cancelTurn();
      this.turn = null;
      this.chapters.forEach((chapter, i) => {
        chapter.group.visible = i === this.chapterIndex;
        chapter.setFold(i === this.chapterIndex ? 0 : 1);
      });
    }
    if (target === this.chapterIndex) {
      this.emitTurnState(true);
      return false;
    }
    this.callbacks.audio?.pageTurn?.(0.7);
    this.showChapter(target, { source });
    return true;
  }

  nextPage() {
    if (this.turn) {
      if (this.turn.mode === 'forward') {
        this.turn.target = 1;
        this.turn.phase = 'auto';
        this.emitTurnState(true);
      } else {
        this.turn.target = 0;
        this.turn.phase = 'auto';
        this.emitTurnState(true);
      }
      return;
    }
    if (this.chapterIndex >= this.data.length - 1) {
      this.callbacks.onToast('已经是最后一页了。合上地图，再看一会儿海吧。');
      return;
    }
    this.beginTurn(1, { phase: 'auto', target: 1 });
  }

  prevPage() {
    if (this.turn) {
      if (this.turn.mode === 'backward') {
        this.turn.target = 1;
        this.turn.phase = 'auto';
        this.emitTurnState(true);
      } else {
        this.turn.target = 0;
        this.turn.phase = 'auto';
        this.emitTurnState(true);
      }
      return;
    }
    if (this.chapterIndex <= 0) {
      this.callbacks.onToast('这里是地图的第一页。再向前就只有封面了。');
      return;
    }
    this.beginTurn(-1, { phase: 'auto', target: 1 });
  }

  beginTurn(direction, { phase = 'drag', target = 0 } = {}) {
    if (this.turn) return this.turn;
    if (this.chapters[this.chapterIndex]?.completionPending) {
      this.callbacks.onToast('这一页的机关还在落印，稍等一下再翻。');
      this.emitTurnState(true);
      return null;
    }
    const to = this.chapterIndex + direction;
    if (to < 0 || to >= this.data.length) {
      this.callbacks.onToast(direction > 0 ? '已经是最后一页了。' : '已经回到第一页了。');
      return null;
    }
    const mode = direction > 0 ? 'forward' : 'backward';
    this.book.startTurn(this.chapterIndex, to, mode);
    this.turn = {
      from: this.chapterIndex,
      to,
      mode,
      progress: 0,
      phase,
      target,
      lastSettledSound: false,
    };
    // Establish the starting page state.
    this.chapters.forEach((chapter, i) => {
      try { chapter.setFold(1); } catch (e) { /* ignore */ }
      chapter.group.visible = i === this.chapterIndex;
    });
    this.chapters[this.chapterIndex].setFold(0);
    this.chapters[this.chapterIndex].group.visible = true;
    this.chapters[to].group.visible = false;
    this.chapters[to].setFold(1);
    this.applyTurnVisuals(0);
    this.book.setTurnProgress(0);
    this.emitTurnState(true);
    this.callbacks.audio?.pageTurn?.(0.35);
    return this.turn;
  }

  applyTurnVisuals(progress) {
    if (!this.turn) return;
    const fromChapter = this.chapters[this.turn.from];
    const toChapter = this.chapters[this.turn.to];
    const foldOut = smooth(clamp(progress / 0.34, 0, 1));
    const foldIn = 1 - smooth(clamp((progress - 0.34) / 0.62, 0, 1));
    fromChapter.setFold(foldOut);
    toChapter.setFold(foldIn);
    fromChapter.group.visible = progress < 0.48;
    toChapter.group.visible = progress > 0.3;
    this.book.setTurnProgress(progress);
  }

  setTurnProgress(progress) {
    if (!this.turn) return;
    const p = clamp(progress, 0, 1);
    this.turn.progress = p;
    this.applyTurnVisuals(p);
    this.emitTurnState();
  }

  settleTurn(target, phase = 'auto') {
    if (!this.turn) return;
    this.turn.target = target;
    this.turn.phase = phase;
    this.emitTurnState(true);
  }

  updateTurn(dt) {
    if (!this.turn) return;
    if (this.turn.phase === 'auto') {
      const speed = this.reducedMotion ? 4.4 : 2.15;
      const direction = Math.sign(this.turn.target - this.turn.progress);
      let progress = this.turn.progress + direction * dt * speed;
      if ((direction > 0 && progress >= this.turn.target) || (direction < 0 && progress <= this.turn.target)) {
        progress = this.turn.target;
      }
      this.turn.progress = clamp(progress, 0, 1);
      this.applyTurnVisuals(this.turn.progress);
      this.emitTurnState();
      if (this.turn.progress === this.turn.target) {
        if (this.turn.target >= 0.999) this.finishTurn();
        else if (this.turn.target <= 0.001) this.cancelTurn();
      }
    }
  }

  finishTurn() {
    if (!this.turn) return;
    const to = this.turn.to;
    const from = this.turn.from;
    this.book.completeTurn();
    this.chapterIndex = to;
    this.chapters.forEach((chapter, i) => {
      chapter.group.visible = i === to;
      chapter.setFold(i === to ? 0 : 1);
    });
    this.turn = null;
    this.chapters[to].group.visible = true;
    this.chapters[from].group.visible = false;
    this.callbacks.onChapterChange(to, { source: 'page-turn' });
    this.emitTurnState(true);
    this.hideHover();
    this.callbacks.audio?.pageTurn?.(0.6);
  }

  cancelTurn() {
    if (!this.turn) return;
    const from = this.turn.from;
    this.book.cancelTurn();
    this.turn = null;
    this.chapterIndex = from;
    this.chapters.forEach((chapter, i) => {
      chapter.group.visible = i === from;
      chapter.setFold(i === from ? 0 : 1);
    });
    this.emitTurnState(true);
  }

  scrubTurn(signedProgress) {
    const value = clamp(signedProgress, -1, 1);
    if (!this.turn) {
      if (Math.abs(value) < 0.005) return;
      const direction = value > 0 ? 1 : -1;
      if ((direction > 0 && this.chapterIndex >= this.data.length - 1) ||
        (direction < 0 && this.chapterIndex <= 0)) {
        this.callbacks.onToast(direction > 0 ? '已经是最后一页了。' : '已经回到第一页了。');
        this.emitTurnState(true);
        return;
      }
      this.beginTurn(direction, { phase: 'scrub', target: 0 });
    }
    if (!this.turn) return;
    if ((value > 0 && this.turn.mode !== 'forward') || (value < 0 && this.turn.mode !== 'backward')) {
      return;
    }
    this.turn.phase = 'scrub';
    this.setTurnProgress(Math.abs(value));
  }

  releaseSlider() {
    if (!this.turn) return;
    const p = this.turn.progress;
    if (p < 0.055) {
      this.settleTurn(0);
    } else if (p > 0.82) {
      this.settleTurn(1);
    } else {
      this.turn.phase = 'held';
      this.emitTurnState(true);
      this.callbacks.onToast('纸页停在半空，可以继续拖动，或点击翻页箭头完成。');
    }
  }

  finishOrCancelActive(direction) {
    // Dedicated controls for use while a manually-held page is open.
    if (!this.turn) return;
    if (direction === 'forward') {
      if (this.turn.mode === 'forward') this.settleTurn(1);
      else this.settleTurn(0);
    } else if (this.turn.mode === 'backward') {
      this.settleTurn(1);
    } else {
      this.settleTurn(0);
    }
  }

  emitTurnState(force = false) {
    const snap = this.turn
      ? {
        active: true,
        progress: this.turn.progress,
        signed: this.turn.mode === 'forward' ? this.turn.progress : -this.turn.progress,
        phase: this.turn.phase,
        mode: this.turn.mode,
        from: this.turn.from,
        to: this.turn.to,
      }
      : { active: false, progress: 0, signed: 0, phase: 'idle', mode: null, from: this.chapterIndex, to: this.chapterIndex };
    if (!force && Math.abs(snap.signed - this.lastTurnEmit) < 0.003 && snap.phase === this.lastTurnPhase) return;
    this.lastTurnEmit = snap.signed;
    this.lastTurnPhase = snap.phase;
    this.callbacks.onTurnState(snap);
  }

  handleChapterComplete(data) {
    if (!this.stamps.has(data.id)) {
      this.stamps.add(data.id);
      this.book.refreshStampTextures([...this.stamps]);
      this.callbacks.onComplete(data);
    }
  }

  refreshStamps(stamps) {
    this.stamps = new Set(stamps);
    this.book.refreshStampTextures([...this.stamps]);
  }

  setPrompt(message) {
    this.callbacks.onPrompt?.(message, this.chapterIndex);
  }

  speakAtObject(object, text) {
    if (!object) return;
    object.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object);
    const pos = box.getCenter(new THREE.Vector3());
    pos.y = Math.max(pos.y, box.max.y + 0.15);
    pos.project(this.camera);
    const x = (pos.x * 0.5 + 0.5) * this.viewport.width;
    const y = (-pos.y * 0.5 + 0.5) * this.viewport.height;
    this.callbacks.onSpeak({
      text,
      x: clamp(x, 90, this.viewport.width - 90),
      y: clamp(y, 85, this.viewport.height - 190),
    });
  }

  showHoverLabel(interaction, event) {
    const id = interaction?.id || '';
    let label = INTERACTION_LABELS[id];
    if (!label && id.startsWith('cloud')) label = '点击 · 碰一下云';
    if (!label && id.startsWith('star')) label = '点击 · 碰亮一颗星';
    if (!label && id.startsWith('sun')) label = '点击 · 碰一下太阳';
    if (!label && id.startsWith('moon')) label = '点击 · 碰一下月亮';
    if (!label) return;
    this.callbacks.onHover({
      visible: true,
      label,
      x: event.clientX,
      y: event.clientY,
    });
  }

  hideHover() {
    this.hoveredId = null;
    this.callbacks.onHover({ visible: false });
    this.clearHoverTween();
    this.canvas.classList.remove('is-pointing');
  }

  clearHoverTween() {
    for (const [, value] of this.hoverRoots) {
      value.hovered = false;
    }
  }

  getHoverEntry(interaction) {
    const root = interaction?.visualRoot || interaction?.root;
    if (!root) return null;
    let entry = this.hoverRoots.get(root.uuid);
    if (!entry) {
      // factor 是相对原始大小的倍数
      entry = {
        root, base: root.scale.x, factor: 1,
        zoom: interaction.pinScale || interaction.hoverScale || 1.022, hovered: false, pinned: false,
      };
      this.hoverRoots.set(root.uuid, entry);
    }
    return entry;
  }

  setHoverInteraction(interaction) {
    const entry = this.getHoverEntry(interaction);
    if (!entry) return;
    this.clearHoverTween();
    entry.hovered = entry.root !== this.mutedHoverRoot;
    this.canvas.classList.add('is-pointing');
  }

  togglePin(interaction) {
    const entry = this.getHoverEntry(interaction);
    if (!entry) return false;
    entry.pinned = !entry.pinned;
    // 点击缩回后，鼠标移开前不再因悬停放大
    this.mutedHoverRoot = entry.pinned ? null : entry.root;
    return entry.pinned;
  }

  updateHoverTween(dt) {
    for (const [key, value] of this.hoverRoots) {
      const target = value.hovered || value.pinned ? value.zoom : 1;
      value.factor += (target - value.factor) * Math.min(1, dt * 12);
      value.root.scale.setScalar(value.base * value.factor);
      if (Math.abs(value.factor - 1) < 0.0005 && target === 1) {
        value.root.scale.setScalar(value.base);
        this.hoverRoots.delete(key);
      }
    }
  }

  getPointerNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    return this.pointerNdc;
  }

  getInteractionAt(clientX, clientY) {
    if (this.turn) return null;
    const chapter = this.chapters[this.chapterIndex];
    if (!chapter || !chapter.group.visible) return null;
    chapter.group.updateMatrixWorld(true);
    const targets = [];
    chapter.group.traverse((child) => {
      if (child.isMesh && child.userData.interaction) targets.push(child);
    });
    if (targets.length === 0) return null;
    this.raycaster.setFromCamera(this.getPointerNdc(clientX, clientY), this.camera);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    for (const hit of hits) {
      const interaction = hit.object.userData.interaction;
      if (interaction) return { hit, interaction };
    }
    return null;
  }

  getPageHit(clientX, clientY) {
    if (!this.book.hasPages) return null;
    this.raycaster.setFromCamera(this.getPointerNdc(clientX, clientY), this.camera);
    const pages = [this.book.leftPage, this.book.rightPage];
    const hits = this.raycaster.intersectObjects(pages, false);
    if (!hits.length) return null;
    return hits[0];
  }

  getLocalPagePoint(clientX, clientY) {
    this.raycaster.setFromCamera(this.getPointerNdc(clientX, clientY), this.camera);
    const world = new THREE.Vector3();
    const bookTopY = this.book.group.position.y + (this.book.hasPages ? BOOK_METRICS.topY : 0.002);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -bookTopY);
    if (!this.raycaster.ray.intersectPlane(plane, world)) return null;
    this.book.group.updateMatrixWorld(true);
    const local = this.book.group.worldToLocal(world.clone());
    return local;
  }

  handlePointerDown(event) {
    if (this.pointer.active) return;
    if (document.querySelector('.overlay.is-open')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.pointer.active = true;
    this.pointer.id = event.pointerId;
    this.pointer.startX = event.clientX;
    this.pointer.startY = event.clientY;
    this.pointer.lastX = event.clientX;
    this.pointer.lastY = event.clientY;
    this.pointer.moved = false;
    this.pointer.mode = null;
    this.pointer.startProgress = this.turn?.progress || 0;
    this.pointer.startTurn = this.turn ? 1 : 0;
    this.pointer.pageSide = null;
    this.hideHover();
    this.canvas.classList.add('is-grabbing');

    const interactionHit = this.getInteractionAt(event.clientX, event.clientY);
    if (interactionHit && !this.turn) {
      const chapter = this.chapters[this.chapterIndex];
      const id = interactionHit.interaction.id;
      const payload = {
        x: event.clientX,
        y: event.clientY,
        camera: this.camera,
        viewport: this.viewport,
        localPoint: this.getLocalPagePoint(event.clientX, event.clientY),
        target: interactionHit.interaction.visualRoot,
      };
      const started = chapter.beginDrag(id, payload);
      if (started) {
        this.pointer.mode = 'mechanic';
        this.pointer.chapter = chapter;
        this.pointer.interaction = interactionHit.interaction;
        this.canvas.setPointerCapture?.(event.pointerId);
        this.canvas.classList.add('is-mechanic');
        this.hideHover();
        return;
      }
      const { interaction } = interactionHit;
      interaction.onDown?.(interaction.pinScale ? this.togglePin(interaction) : undefined);
      this.pointer.mode = 'click';
      return;
    }

    const pageHit = this.getPageHit(event.clientX, event.clientY);
    if (pageHit) {
      this.pointer.pageSide = pageHit.object === this.book.leftPage ? 'left' : 'right';
      this.pointer.mode = 'page-pending';
      this.canvas.classList.add('is-page-grabbing');
      return;
    }

    this.pointer.mode = 'orbit';
    this.orbitStartYaw = this.cameraRig.targetYaw;
    this.orbitStartPitch = this.cameraRig.targetPitch;
    this.canvas.style.cursor = 'grabbing';
  }

  handlePointerMove(event) {
    if (!this.pointer.active) {
      if (!this.turn && event.pointerType !== 'touch') {
        // 鼠标在弹窗或按钮上时不算悬停
        const hit = event.target === this.canvas
          ? this.getInteractionAt(event.clientX, event.clientY)
          : null;
        if (this.mutedHoverRoot && hit?.interaction.visualRoot !== this.mutedHoverRoot) {
          this.mutedHoverRoot = null;
        }
        if (hit) {
          this.hoveredId = hit.interaction.id;
          this.setHoverInteraction(hit.interaction);
          this.showHoverLabel(hit.interaction, event);
        } else if (this.hoveredId) {
          this.hideHover();
        }
      }
      return;
    }

    if (event.pointerId !== this.pointer.id) return;
    const dx = event.clientX - this.pointer.startX;
    const dy = event.clientY - this.pointer.startY;

    if (this.pointer.mode === 'page-pending') {
      if (Math.abs(dx) < 6) return;
      if (!this.pageGestureStarted) {
        const direction = this.pointer.pageSide === 'right' ? (dx < 0 ? 1 : -1) : (dx > 0 ? -1 : 1);
        if ((direction > 0 && this.chapterIndex >= this.data.length - 1) ||
          (direction < 0 && this.chapterIndex <= 0)) {
          this.canvas.style.cursor = 'grab';
          this.pointer.mode = 'page-blocked';
          return;
        }
        if (this.turn) {
          this.pointer.pageTurnMode = this.turn.mode;
          this.pageGestureStarted = true;
          this.pointer.initialProgress = this.turn.progress;
        } else {
          const invalidDirection = (this.pointer.pageSide === 'right' && dx > 0) || (this.pointer.pageSide === 'left' && dx < 0);
          if (invalidDirection) {
            this.pointer.mode = 'page-blocked';
            return;
          }
          const started = this.beginTurn(direction, { phase: 'drag', target: 0 });
          if (!started) {
            this.pointer.mode = 'page-blocked';
            return;
          }
          this.pageGestureStarted = true;
          this.pointer.pageTurnMode = direction > 0 ? 'forward' : 'backward';
          this.pointer.initialProgress = 0;
        }
        this.pointer.mode = 'page';
      }
      if (this.pointer.mode !== 'page') return;
    }

    if (this.pointer.mode === 'page') {
      const span = clamp(this.viewport.width * 0.44, 190, 520);
      const signed = this.pointer.pageTurnMode === 'forward' ? -dx : dx;
      const p = clamp(this.pointer.initialProgress + signed / span, 0, 1);
      this.setTurnProgress(p);
      this.pointer.moved = true;
      if (p > 0.04 && !this.turn?.soundPlayed) {
        this.callbacks.audio?.pageTurn?.(0.5);
        if (this.turn) this.turn.soundPlayed = true;
      }
      return;
    }

    if (this.pointer.mode === 'mechanic') {
      const payload = {
        x: event.clientX,
        y: event.clientY,
        dx,
        dy,
        camera: this.camera,
        viewport: this.viewport,
        localPoint: this.getLocalPagePoint(event.clientX, event.clientY),
      };
      this.pointer.chapter?.moveDrag(payload);
      this.pointer.moved = true;
      return;
    }

    if (this.pointer.mode === 'orbit') {
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        this.cameraRig.targetYaw = clamp(this.orbitStartYaw - dx * 0.0022, -0.24, 0.24);
        this.cameraRig.targetPitch = clamp(this.orbitStartPitch + dy * 0.00125, -0.075, 0.075);
        this.pointer.moved = true;
      }
    }
  }

  handlePointerUp(event) {
    if (!this.pointer.active) return;
    if (this.pointer.id !== null && event.pointerId !== this.pointer.id) return;
    const mode = this.pointer.mode;
    this.pointer.active = false;
    this.canvas.classList.remove('is-grabbing', 'is-page-grabbing', 'is-mechanic');
    this.canvas.style.cursor = '';
    try {
      if (this.canvas.hasPointerCapture?.(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
    } catch (error) {
      // The browser may have released capture when a modal opened.
    }
    this.pageGestureStarted = false;
    this.pointer.moved = false;

    if (mode === 'mechanic') {
      const cancelled = event.type === 'pointercancel';
      const result = this.pointer.chapter?.endDrag?.({
        x: event.clientX, y: event.clientY, camera: this.camera, viewport: this.viewport, cancelled,
      });
      // 可拖动的东西只点了一下：照常当作点击
      const { interaction } = this.pointer;
      if (result === 'tap' && !cancelled) {
        interaction?.onDown?.(interaction.pinScale ? this.togglePin(interaction) : undefined);
      }
    } else if (mode === 'page') {
      if (!this.turn) return;
      const p = this.turn.progress;
      if (p < 0.055) {
        this.settleTurn(0);
      } else if (p > 0.82) {
        this.settleTurn(1);
      } else {
        this.turn.phase = 'held';
        this.emitTurnState(true);
        this.callbacks.onToast('纸页停在了半空。继续拖动，或用箭头把它翻完。');
      }
    } else if (mode === 'orbit') {
      this.cameraRig.finishDrag();
    }
    this.pointer.mode = null;
    this.pointer.chapter = null;
  }

  handlePointerLeave() {
    if (!this.pointer.active) {
      this.hideHover();
    }
  }

  handleResetView() {
    this.cameraRig.reset();
  }

  resetView() {
    this.cameraRig.reset();
    this.callbacks.audio?.click?.();
    this.callbacks.onToast('视角已归位。');
  }

  get currentChapter() {
    return this.data[this.chapterIndex];
  }

  get canGoNext() {
    return this.chapterIndex < this.data.length - 1;
  }

  get canGoPrev() {
    return this.chapterIndex > 0;
  }

  playObjectHintForChapter(index) {
    const chapter = this.chapters[index];
    if (!chapter) return;
    this.callbacks.onPrompt?.(this.data[index].prompt, index);
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer?.dispose();
  }
}
