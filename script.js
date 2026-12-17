const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const bgMusic = document.getElementById('bg-music');
const audioFileInput = document.getElementById('audio-file-input');
const trackTitle = document.getElementById('track-title');

const btnAudio = document.getElementById('btn-audio');
const audioLabel = document.getElementById('audio-label');
const btnLoadAudio = document.getElementById('btn-load-audio');
const btnTurbo = document.getElementById('btn-turbo');
const btnScatter = document.getElementById('btn-scatter');
const btnMagnet = document.getElementById('btn-magnet');
const magnetLabel = document.getElementById('magnet-label');
const btnRotate = document.getElementById('btn-rotate');
const btnReset = document.getElementById('btn-reset');
const ambientGlow = document.getElementById('ambient-glow');
const statParticles = document.getElementById('stat-particles');
const statState = document.getElementById('stat-state');
const statFps = document.getElementById('stat-fps');
const badge67 = document.getElementById('badge-67');

let width = window.innerWidth;
let height = window.innerHeight;

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}
resizeCanvas();

// Estado
let autoRotate = true;
let attractMode = false;
let turboMode = false;
let currentTheme = 'classic';
let standBlend = 0; // 0 = 4 patas, 1 = de pie haciendo el 67

const camera = {
  rotY: -0.55,
  rotX: 0.12,
  velY: 0,
  velX: 0,
  zoom: 1.0,
  targetZoom: 1.0,
  shake: 0,
  dragging: false,
  lastX: 0,
  lastY: 0,
};

let time = 0;
let lastFrameTime = performance.now();
let frameCount = 0;

const mouse = {
  x: -9999,
  y: -9999,
  normX: 0,
  normY: 0,
  radius: 130,
  active: false,
};

let particles = [];
let colorBuckets = new Map();
let snowParticles = [];
let shockwaves = [];
let noseAnchor = { x: 0, y: 0, z: 0 };
let unitScale = 1;

// ==========================================
// AUDIO + BEAT SYNC
// ==========================================
let audioCtx = null;
let analyser = null;
let freqData = null;
let bassEnergy = 0;
let lastBeatTime = 0;

function initAudioAnalyser() {
  if (audioCtx) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContextClass();
  const source = audioCtx.createMediaElementSource(bgMusic);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  analyser.smoothingTimeConstant = 0.8;
  source.connect(analyser);
  analyser.connect(audioCtx.destination);
  freqData = new Uint8Array(analyser.frequencyBinCount);
}

function updateMusicUI(isPlaying) {
  btnAudio.classList.toggle('active', isPlaying);
  audioLabel.textContent = isPlaying ? 'Pausar' : 'Play Música';
  statState.textContent = isPlaying ? 'DE PIE · 67' : 'REPOSO';
  badge67.classList.toggle('visible', isPlaying);
}

async function toggleMusic() {
  try {
    initAudioAnalyser();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (bgMusic.paused) {
      await bgMusic.play();
      updateMusicUI(true);
    } else {
      bgMusic.pause();
      updateMusicUI(false);
    }
  } catch (err) {
    audioFileInput.click();
  }
}

btnLoadAudio.addEventListener('click', () => audioFileInput.click());

audioFileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  bgMusic.src = URL.createObjectURL(file);
  trackTitle.textContent = file.name.replace(/\.[^/.]+$/, '');
  initAudioAnalyser();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  await bgMusic.play();
  updateMusicUI(true);
});

// ==========================================
// PALETAS MATE / PROFESIONALES
// ==========================================
const THEMES = {
  classic: {
    bg: '#050812',
    accent: '#e8772e',
    lineColor: 'rgba(232, 140, 75, ',
    glowCss: 'radial-gradient(circle, rgba(232, 119, 46, 0.14) 0%, rgba(200, 40, 65, 0.05) 45%, transparent 70%)',
    coreFur: ['#451a07', '#5c240b'],
    fur: ['#914217', '#b55720', '#d46f2b'],
    belly: ['#decab6', '#c9b097'],
    muzzle: ['#eadbce', '#d6c0aa'],
    nose: ['#d91a38', '#f02b48'],
    noseFlare: 'rgba(220, 30, 55, 0.4)',
    antler: ['#decba4', '#bfa777'],
    collar: ['#b01526', '#cf1f32'],
    bell: ['#d9ad2b', '#e8c454'],
    hoof: ['#211916', '#332722'],
    ground: ['#c96828', '#8f4419', '#a6384a'],
    magic: ['#d99b43', '#c96828'],
    snow: '#9db1cf',
  },
  aurora: {
    bg: '#030812',
    accent: '#38d6e8',
    lineColor: 'rgba(56, 214, 232, ',
    glowCss: 'radial-gradient(circle, rgba(56, 214, 232, 0.13) 0%, rgba(90, 70, 190, 0.05) 45%, transparent 70%)',
    coreFur: ['#0c2238', '#133454'],
    fur: ['#206396', '#2b86bf', '#3aa8d4'],
    belly: ['#c6dfe3', '#a6c8cf'],
    muzzle: ['#e0f0f2', '#bdd8de'],
    nose: ['#d12c74', '#e8438a'],
    noseFlare: 'rgba(224, 62, 132, 0.4)',
    antler: ['#b4dedb', '#87bfbb'],
    collar: ['#5a1c8c', '#772ab5'],
    bell: ['#78c9ba', '#b8e8df'],
    hoof: ['#0c1c2e', '#152d4a'],
    ground: ['#2b86bf', '#5a1c8c', '#38d6e8'],
    magic: ['#78c9ba', '#38d6e8'],
    snow: '#95bcc9',
  },
  cyber: {
    bg: '#080310',
    accent: '#e03a8c',
    lineColor: 'rgba(224, 58, 140, ',
    glowCss: 'radial-gradient(circle, rgba(224, 58, 140, 0.14) 0%, rgba(0, 180, 170, 0.05) 45%, transparent 70%)',
    coreFur: ['#240a36', '#380f54'],
    fur: ['#70248f', '#a62660', '#cc3578'],
    belly: ['#dec7ce', '#c4a3af'],
    muzzle: ['#ebd8de', '#d4b6c1'],
    nose: ['#18b8a8', '#29cfc0'],
    noseFlare: 'rgba(41, 207, 192, 0.4)',
    antler: ['#38bdb0', '#2e9ec4'],
    collar: ['#c9a928', '#d9851e'],
    bell: ['#38bdb0', '#c9b33a'],
    hoof: ['#1c072b', '#2c0d45'],
    ground: ['#cc3578', '#18b8a8', '#c9a928'],
    magic: ['#38bdb0', '#e03a8c'],
    snow: '#bfa6c9',
  },
  emerald: {
    bg: '#030b08',
    accent: '#1ed17e',
    lineColor: 'rgba(30, 209, 126, ',
    glowCss: 'radial-gradient(circle, rgba(30, 209, 126, 0.12) 0%, rgba(0, 120, 80, 0.05) 45%, transparent 70%)',
    coreFur: ['#082618', '#0d3d27'],
    fur: ['#177348', '#1f945d', '#28b372'],
    belly: ['#c6e0d4', '#a2c7b5'],
    muzzle: ['#dcebe4', '#bed6ca'],
    nose: ['#cfa63a', '#e0932b'],
    noseFlare: 'rgba(219, 142, 39, 0.4)',
    antler: ['#d9e8e1', '#8cc9ab'],
    collar: ['#bd2a4e', '#d64568'],
    bell: ['#cfa63a', '#e3cb7d'],
    hoof: ['#061c11', '#0c301e'],
    ground: ['#1f945d', '#cfa63a', '#28b372'],
    magic: ['#28b372', '#cfa63a'],
    snow: '#a3c9b7',
  },
};

class Particle3D {
  constructor(x, y, z, color, size, tag = 'body', phaseOffset = 0, side = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;

    this.dx = (Math.random() - 0.5) * 180;
    this.dy = (Math.random() - 0.5) * 180;
    this.dz = (Math.random() - 0.5) * 180;

    this.vx = 0;
    this.vy = 0;
    this.vz = 0;

    this.color = color;
    this.size = size;
    this.tag = tag;
    this.phaseOffset = phaseOffset;
    this.side = side;

    this.orbitAngle = Math.atan2(z, x);
    this.orbitRadius = Math.hypot(x, z);
    this.orbitSpeed = (0.012 + Math.random() * 0.01) * (Math.random() < 0.5 ? 1 : -1);
    this.phase = Math.random() * Math.PI * 2;

    this.sx = 0;
    this.sy = 0;
    this.scale = 1;
    this.visible = true;
  }
}

function addEllipsoid(cx, cy, cz, rx, ry, rz, count, outerColors, innerColors, size, shellRatio = 0.65, tag = 'body', phaseOffset = 0, side = 0) {
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2.0 * Math.random() - 1.0);
    const isShell = Math.random() < shellRatio;
    const r = isShell ? 0.9 + Math.random() * 0.12 : Math.cbrt(Math.random()) * 0.85;

    const x = cx + r * rx * Math.sin(phi) * Math.cos(theta);
    const y = cy + r * ry * Math.sin(phi) * Math.sin(theta);
    const z = cz + r * rz * Math.cos(phi);

    const palette = isShell || !innerColors ? outerColors : innerColors;
    const color = palette[(Math.random() * palette.length) | 0];
    particles.push(new Particle3D(x, y, z, color, size, tag, phaseOffset, side));
  }
}

function addLimb(x1, y1, z1, x2, y2, z2, r1, r2, count, outerColors, innerColors, size, tag = 'body', phaseOffset = 0, side = 0) {
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const ang = Math.random() * Math.PI * 2;
    const radius = r1 + (r2 - r1) * t;
    const rad = (0.65 + 0.35 * Math.random()) * radius;

    const x = x1 + (x2 - x1) * t + Math.cos(ang) * rad;
    const y = y1 + (y2 - y1) * t;
    const z = z1 + (z2 - z1) * t + Math.sin(ang) * rad;

    const palette = Math.random() < 0.7 || !innerColors ? outerColors : innerColors;
    const color = palette[(Math.random() * palette.length) | 0];
    particles.push(new Particle3D(x, y, z, color, size, tag, phaseOffset, side));
  }
}

function addAntlerBranch(points, baseRadius, countPerSeg, colors) {
  for (let s = 0; s < points.length - 1; s++) {
    const [x1, y1, z1] = points[s];
    const [x2, y2, z2] = points[s + 1];
    addLimb(x1, y1, z1, x2, y2, z2, baseRadius * (1 - s * 0.2), baseRadius * (1 - (s + 1) * 0.2), countPerSeg, colors, colors, 2.3, 'head');
  }
}

function buildReindeer() {
  particles = [];
  colorBuckets.clear();
  const pal = THEMES[currentTheme];
  const s = Math.min(width, height) / 720;
  unitScale = s;

  // Cuerpo
  addEllipsoid(0, 72 * s, -22 * s, 49 * s, 47 * s, 78 * s, 680, pal.fur, pal.coreFur, 2.6, 0.6);
  addEllipsoid(0, 68 * s, 34 * s, 41 * s, 43 * s, 37 * s, 260, pal.belly, pal.fur, 2.6, 0.65);
  addEllipsoid(0, 66 * s, -74 * s, 43 * s, 41 * s, 35 * s, 220, pal.fur, pal.coreFur, 2.5, 0.6);
  addEllipsoid(0, 97 * s, -16 * s, 35 * s, 23 * s, 60 * s, 160, pal.belly, pal.fur, 2.4, 0.65);
  addEllipsoid(0, 42 * s, -103 * s, 16 * s, 19 * s, 18 * s, 85, pal.muzzle, pal.belly, 2.5, 0.7, 'tail');

  // Patas delanteras (front_leg) y traseras (back_leg)
  const legs = [
    [-25 * s, 96 * s, 24 * s, -26 * s, 140 * s, 32 * s, -26 * s, 182 * s, 26 * s, 0, 'front_leg', -1],
    [25 * s, 96 * s, 24 * s, 26 * s, 140 * s, 32 * s, 26 * s, 182 * s, 26 * s, 0.7, 'front_leg', 1],
    [-26 * s, 94 * s, -64 * s, -29 * s, 140 * s, -76 * s, -27 * s, 182 * s, -66 * s, Math.PI, 'back_leg', -1],
    [26 * s, 94 * s, -64 * s, 29 * s, 140 * s, -76 * s, 27 * s, 182 * s, -66 * s, Math.PI + 0.7, 'back_leg', 1],
  ];
  for (const [x1, y1, z1, xk, yk, zk, x2, y2, z2, ph, tag, side] of legs) {
    addLimb(x1, y1, z1, xk, yk, zk, 15.5 * s, 10.5 * s, 95, pal.fur, pal.coreFur, 2.4, tag, ph, side);
    addLimb(xk, yk, zk, x2, y2, z2, 9.8 * s, 7.2 * s, 80, pal.fur, pal.coreFur, 2.3, tag, ph, side);
    addEllipsoid(x2, y2 + 5 * s, z2 + 3 * s, 9.5 * s, 7 * s, 11.5 * s, 40, pal.hoof, pal.hoof, 2.4, 0.75, tag, ph, side);
  }

  // Cuello, collar y cascabel
  addLimb(0, 48 * s, 34 * s, 0, -16 * s, 48 * s, 37 * s, 28 * s, 290, pal.fur, pal.coreFur, 2.5, 'head');
  addEllipsoid(0, 22 * s, 43 * s, 37 * s, 9.5 * s, 37 * s, 140, pal.collar, pal.collar, 2.7, 0.85, 'head');
  addEllipsoid(0, 39 * s, 78 * s, 12.5 * s, 12.5 * s, 12.5 * s, 75, pal.bell, pal.bell, 2.9, 0.8, 'head');

  // Cabeza y orejas
  addEllipsoid(0, -50 * s, 53 * s, 49 * s, 53 * s, 47 * s, 580, pal.fur, pal.coreFur, 2.6, 0.65, 'head');
  addEllipsoid(-24 * s, -36 * s, 75 * s, 18 * s, 16 * s, 16 * s, 55, pal.belly, pal.fur, 2.4, 0.7, 'head');
  addEllipsoid(24 * s, -36 * s, 75 * s, 18 * s, 16 * s, 16 * s, 55, pal.belly, pal.fur, 2.4, 0.7, 'head');

  for (const side of [-1, 1]) {
    addEllipsoid(side * 56 * s, -78 * s, 42 * s, 26 * s, 11.5 * s, 10.5 * s, 65, pal.fur, pal.coreFur, 2.3, 0.7, 'head');
    addEllipsoid(side * 56 * s, -78 * s, 46 * s, 16.5 * s, 6 * s, 5 * s, 35, pal.muzzle, pal.muzzle, 2.2, 0.75, 'head');
  }

  // Hocico y nariz
  addEllipsoid(0, -24 * s, 89 * s, 31 * s, 21.5 * s, 24.5 * s, 200, pal.muzzle, pal.belly, 2.5, 0.7, 'head');
  addEllipsoid(0, -31 * s, 111 * s, 15 * s, 12 * s, 13 * s, 110, pal.nose, pal.nose, 3.1, 0.7, 'head');
  noseAnchor = { x: 0, y: -31 * s, z: 113 * s };

  // Ojos
  for (const side of [-1, 1]) {
    addEllipsoid(side * 21 * s, -57 * s, 91 * s, 6.8 * s, 8.8 * s, 5.5 * s, 32, ['#edf5ff'], ['#d0e4f7'], 2.6, 0.85, 'head');
    addEllipsoid(side * 21 * s, -72 * s, 88 * s, 11.5 * s, 3.5 * s, 4 * s, 18, pal.muzzle, pal.muzzle, 2.2, 0.8, 'head');
  }

  // Astas
  for (const side of [-1, 1]) {
    addAntlerBranch([[side * 18 * s, -94 * s, 46 * s], [side * 35 * s, -138 * s, 40 * s], [side * 48 * s, -184 * s, 31 * s], [side * 38 * s, -222 * s, 22 * s]], 6.4 * s, 45, pal.antler);
    addAntlerBranch([[side * 27 * s, -118 * s, 43 * s], [side * 44 * s, -132 * s, 70 * s], [side * 34 * s, -152 * s, 86 * s]], 4.6 * s, 28, pal.antler);
    addAntlerBranch([[side * 38 * s, -150 * s, 37 * s], [side * 72 * s, -168 * s, 33 * s], [side * 86 * s, -196 * s, 26 * s]], 4.4 * s, 28, pal.antler);
    addAntlerBranch([[side * 45 * s, -174 * s, 33 * s], [side * 62 * s, -204 * s, 16 * s]], 3.8 * s, 24, pal.antler);
  }

  // Suelo
  const groundCount = 340;
  for (let i = 0; i < groundCount; i++) {
    const ring = i % 4;
    const radius = (82 + ring * 36 + Math.random() * 8) * s;
    const angle = (i / groundCount) * Math.PI * 2 * 5;
    particles.push(new Particle3D(Math.cos(angle) * radius, 192 * s, Math.sin(angle) * radius - 18 * s, pal.ground[i % pal.ground.length], 2.2, 'ground'));
  }

  // Espiral mágica
  const magicCount = 90;
  for (let i = 0; i < magicCount; i++) {
    const t = i / magicCount;
    const angle = t * Math.PI * 7;
    const radius = (118 + Math.sin(t * Math.PI) * 52) * s;
    particles.push(new Particle3D(Math.cos(angle) * radius, (180 - t * 395) * s, Math.sin(angle) * radius - 15 * s, pal.magic[i % pal.magic.length], 2.5, 'magic'));
  }

  for (const pt of particles) {
    if (!colorBuckets.has(pt.color)) colorBuckets.set(pt.color, []);
    colorBuckets.get(pt.color).push(pt);
  }

  statParticles.textContent = particles.length.toLocaleString('es-ES');
}

function buildSnow() {
  snowParticles = [];
  for (let i = 0; i < 90; i++) {
    snowParticles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.5 + Math.random() * 2.2,
      vy: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function triggerShockwave(cx = width / 2, cy = height / 2) {
  camera.shake = 8;
  shockwaves.push({ x: cx, y: cy, radius: 10, maxRadius: Math.max(width, height) * 0.55, alpha: 0.65 });
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const force = (pt.tag === 'ground' ? 8 : 16) + Math.random() * 20;
    pt.vx += (Math.random() - 0.5) * force * 2;
    pt.vy += (Math.random() - 0.5) * force * 2;
    pt.vz += (Math.random() - 0.5) * force * 2;
  }
}

function toggleTurbo() {
  turboMode = !turboMode;
  btnTurbo.classList.toggle('active', turboMode);
  if (turboMode) camera.shake = 5;
}

function applyTheme(themeKey) {
  currentTheme = themeKey;
  const pal = THEMES[themeKey];
  document.documentElement.style.setProperty('--accent', pal.accent);
  ambientGlow.style.background = pal.glowCss;
  document.querySelectorAll('.theme-dot').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === themeKey);
  });
  buildReindeer();
}

function animate(now) {
  frameCount++;
  if (now - lastFrameTime >= 500) {
    statFps.textContent = `${Math.round((frameCount * 1000) / (now - lastFrameTime))}`;
    frameCount = 0;
    lastFrameTime = now;
  }

  const isPlaying = analyser && !bgMusic.paused;
  if (isPlaying) {
    analyser.getByteFrequencyData(freqData);
    let bassSum = 0;
    for (let i = 0; i < 8; i++) bassSum += freqData[i];
    bassEnergy = bassSum / (8 * 255);

    if (bassEnergy > 0.72 && now - lastBeatTime > 440) {
      lastBeatTime = now;
      shockwaves.push({
        x: width / 2,
        y: height / 2 + 80,
        radius: 30,
        maxRadius: Math.min(width, height) * 0.4,
        alpha: 0.35,
      });
    }
  } else {
    bassEnergy *= 0.9;
  }

  const targetStand = isPlaying ? 1 : 0;
  standBlend += (targetStand - standBlend) * 0.08;

  const pal = THEMES[currentTheme];
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  const speedMult = (turboMode ? 2.0 : 1) + bassEnergy * 0.35;
  time += 0.026 * speedMult;

  if (!camera.dragging) {
    camera.rotY += camera.velY;
    camera.rotX += camera.velX;
    camera.velY *= 0.92;
    camera.velX *= 0.92;
    if (autoRotate && Math.abs(camera.velY) < 0.002) {
      camera.rotY += 0.008 * speedMult;
    }
  }
  camera.rotX = Math.max(-0.65, Math.min(0.65, camera.rotX));
  camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

  let shakeX = 0;
  let shakeY = 0;
  if (camera.shake > 0.1) {
    shakeX = (Math.random() - 0.5) * camera.shake;
    shakeY = (Math.random() - 0.5) * camera.shake;
    camera.shake *= 0.86;
  }

  const gaitSpeed = turboMode ? 7.0 : 3.6;
  const floatY = Math.sin(time * gaitSpeed * 0.5) * (turboMode ? 9 : 5);
  const cosY = Math.cos(camera.rotY);
  const sinY = Math.sin(camera.rotY);
  const cosX = Math.cos(camera.rotX);
  const sinX = Math.sin(camera.rotX);
  // Aleja un poco la cámara al levantarse para que quepan las astas
  const fov = 600 * (camera.zoom - standBlend * 0.14 + bassEnergy * 0.03);
  const centerX = width * 0.5 + shakeX;
  const centerY = height * 0.5 + (standBlend * 42 * unitScale) + shakeY;

  // ==========================================
  // POSE DE PIE + 67 (ÁNGULO POSITIVO = CABEZA ARRIBA)
  // ==========================================
  const beatPhase = time * 7.2;
  const beatSin = Math.sin(beatPhase);
  const hipBounce = Math.abs(beatSin) * 10 * unitScale * standBlend;
  const swayX = Math.sin(beatPhase * 0.5) * 8 * unitScale * standBlend;
  const pivotY = 98 * unitScale;
  const pivotZ = -60 * unitScale;
  // POSITIVO para que +Z (cabeza/pecho) suba hacia -Y (arriba)
  const rearAngle = 1.15 * standBlend;
  const cosR = Math.cos(rearAngle);
  const sinR = Math.sin(rearAngle);

  // Posición exacta del hombro rotado para que las patas delanteras queden PEGADAS
  const shOrigY = 96 * unitScale - pivotY;
  const shOrigZ = 24 * unitScale - pivotZ;
  const shRotY = pivotY + (shOrigY * cosR - shOrigZ * sinR) - hipBounce;
  const shRotZ = pivotZ + (shOrigY * sinR + shOrigZ * cosR);

  // Nieve
  ctx.fillStyle = pal.snow;
  for (let i = 0; i < snowParticles.length; i++) {
    const sf = snowParticles[i];
    sf.y += sf.vy * (turboMode ? 3.5 : 1);
    sf.x += sf.vx + Math.sin(time + sf.phase) * 0.35;
    if (sf.y > height) { sf.y = -4; sf.x = Math.random() * width; }
    if (sf.x < 0) sf.x = width;
    if (sf.x > width) sf.x = 0;
    ctx.fillRect(sf.x, sf.y, sf.size, sf.size);
  }

  const mouseRadSq = mouse.radius * mouse.radius;
  const canMouse = mouse.active && !camera.dragging;

  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    let ax = pt.ox;
    let ay = pt.oy;
    let az = pt.oz;

    if (pt.tag === 'ground') {
      ay += Math.sin((pt.ox * 0.05) - time * 2.5) * (2.5 + bassEnergy * 6);
    } else if (pt.tag === 'magic') {
      pt.orbitAngle += pt.orbitSpeed * (turboMode ? 2.1 : 1 + bassEnergy);
      ax = Math.cos(pt.orbitAngle) * pt.orbitRadius;
      az = Math.sin(pt.orbitAngle) * pt.orbitRadius;
      ay = pt.oy + Math.sin(time * 1.6 + pt.phase) * 20;
    } else if (standBlend > 0.01) {
      if (pt.tag === 'back_leg') {
        // Patas traseras firmes en el suelo
        ay += hipBounce * 0.2;
      } else if (pt.tag === 'front_leg') {
        // Patas delanteras pegadas al hombro y haciendo el gesto 67 hacia adelante
        const armDir = pt.side < 0 ? 1 : -1;
        const gesture = beatSin * armDir * 24 * unitScale * standBlend;
        const legLen = Math.max(0, ay - 96 * unitScale);
        const legThicknessZ = az - 24 * unitScale;

        const targetY = shRotY + gesture * (legLen / (86 * unitScale + 1)) + legThicknessZ * 0.5;
        const targetZ = shRotZ + legLen * 0.92;

        ay = ay + (targetY - ay) * standBlend;
        az = az + (targetZ - az) * standBlend;
        ax += pt.side * 10 * unitScale * standBlend + swayX;
      } else {
        // Torso, cabeza, astas y cola levantados hacia ARRIBA
        const ry = ay - pivotY;
        const rz = az - pivotZ;
        ay = pivotY + (ry * cosR - rz * sinR) - hipBounce;
        az = pivotZ + (ry * sinR + rz * cosR);
        ax += swayX;

        if (pt.tag === 'head') {
          ax += Math.sin(beatPhase * 0.5) * 7 * unitScale * standBlend;
        } else if (pt.tag === 'tail') {
          ax += Math.sin(beatPhase * 2) * 8 * unitScale * standBlend;
        }
      }
    } else {
      ay += floatY;
      if (pt.tag === 'front_leg' || pt.tag === 'back_leg') {
        az += Math.sin(time * gaitSpeed + pt.phaseOffset) * (turboMode ? 14 : 7);
        ay -= Math.max(0, Math.cos(time * gaitSpeed + pt.phaseOffset)) * (turboMode ? 12 : 5);
      } else if (pt.tag === 'head') {
        ax += mouse.normX * 7;
        ay += mouse.normY * 5;
      } else if (pt.tag === 'tail') {
        ax += Math.sin(time * 6) * 5;
      }
    }

    pt.vx = (pt.vx - pt.dx * 0.08) * 0.82;
    pt.vy = (pt.vy - pt.dy * 0.08) * 0.82;
    pt.vz = (pt.vz - pt.dz * 0.08) * 0.82;
    pt.dx += pt.vx;
    pt.dy += pt.vy;
    pt.dz += pt.vz;

    const px = ax + pt.dx;
    const py = ay + pt.dy;
    const pz = az + pt.dz;

    const x1 = px * cosY - pz * sinY;
    const z1 = pz * cosY + px * sinY;
    const y2 = py * cosX - z1 * sinX;
    const z2 = z1 * cosX + py * sinX;

    const depth = fov + z2;
    if (depth > 25) {
      const sc = fov / depth;
      pt.sx = centerX + x1 * sc;
      pt.sy = centerY + y2 * sc;
      pt.scale = sc;
      pt.visible = true;

      if (canMouse) {
        const mdx = pt.sx - mouse.x;
        const mdy = pt.sy - mouse.y;
        const dSq = mdx * mdx + mdy * mdy;
        if (dSq < mouseRadSq && dSq > 1) {
          const dist = Math.sqrt(dSq);
          const f = ((mouse.radius - dist) / mouse.radius) * (attractMode ? -5.5 : 7.5) / dist;
          pt.vx += mdx * f;
          pt.vy += mdy * f;
        }
      }
    } else {
      pt.visible = false;
    }
  }

  for (const [color, list] of colorBuckets) {
    ctx.fillStyle = color;
    for (let i = 0; i < list.length; i++) {
      const pt = list[i];
      if (!pt.visible) continue;
      const sz = pt.size * pt.scale;
      ctx.fillRect(pt.sx - sz * 0.5, pt.sy - sz * 0.5, sz, sz);
    }
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.radius += 22;
    sw.alpha *= 0.93;
    if (sw.alpha < 0.03 || sw.radius > sw.maxRadius) {
      shockwaves.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = pal.lineColor + sw.alpha.toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Nariz con brillo controlado
  let nx = noseAnchor.x;
  let ny = noseAnchor.y;
  let nz = noseAnchor.z;
  if (standBlend > 0.01) {
    const ry = ny - pivotY;
    const rz = nz - pivotZ;
    ny = pivotY + (ry * cosR - rz * sinR) - hipBounce;
    nz = pivotZ + (ry * sinR + rz * cosR);
    nx += swayX + Math.sin(beatPhase * 0.5) * 7 * unitScale * standBlend;
  } else {
    nx += mouse.normX * 7;
    ny += floatY + mouse.normY * 5;
  }

  const nx1 = nx * cosY - nz * sinY;
  const nz1 = nz * cosY + nx * sinY;
  const ny2 = ny * cosX - nz1 * sinX;
  const nz2 = nz1 * cosX + ny * sinX;
  const nDepth = fov + nz2;

  if (nDepth > 25 && nz2 < 65) {
    const nScale = fov / nDepth;
    const nsx = centerX + nx1 * nScale;
    const nsy = centerY + ny2 * nScale;
    const pulseR = (28 + Math.sin(time * 3.5) * 6 + bassEnergy * 18) * nScale;
    const flare = ctx.createRadialGradient(nsx, nsy, 0, nsx, nsy, pulseR);
    flare.addColorStop(0, 'rgba(255, 220, 220, 0.85)');
    flare.addColorStop(0.35, pal.noseFlare);
    flare.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(nsx, nsy, pulseR, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(animate);
}

// Eventos
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2) { triggerShockwave(e.clientX, e.clientY); return; }
  camera.dragging = true;
  camera.lastX = e.clientX;
  camera.lastY = e.clientY;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.normX = (e.clientX / width) * 2 - 1;
  mouse.normY = (e.clientY / height) * 2 - 1;
  mouse.active = true;
  if (camera.dragging) {
    const dx = e.clientX - camera.lastX;
    const dy = e.clientY - camera.lastY;
    camera.velY = dx * 0.0068;
    camera.velX = dy * 0.0052;
    camera.rotY += camera.velY;
    camera.rotX += camera.velX;
    camera.lastX = e.clientX;
    camera.lastY = e.clientY;
  }
});

window.addEventListener('mouseup', () => { camera.dragging = false; });
canvas.addEventListener('mouseleave', () => { mouse.active = false; mouse.normX = 0; mouse.normY = 0; });
canvas.addEventListener('dblclick', (e) => triggerShockwave(e.clientX, e.clientY));
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camera.targetZoom = Math.max(0.55, Math.min(1.9, camera.targetZoom - e.deltaY * 0.0008));
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    camera.dragging = true;
    camera.lastX = e.touches[0].clientX;
    camera.lastY = e.touches[0].clientY;
    mouse.x = e.touches[0].clientX;
    mouse.y = e.touches[0].clientY;
    mouse.active = true;
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length === 1 && camera.dragging) {
    const tx = e.touches[0].clientX;
    const ty = e.touches[0].clientY;
    camera.velY = (tx - camera.lastX) * 0.007;
    camera.velX = (ty - camera.lastY) * 0.006;
    camera.rotY += camera.velY;
    camera.rotX += camera.velX;
    camera.lastX = tx;
    camera.lastY = ty;
    mouse.x = tx;
    mouse.y = ty;
  }
}, { passive: true });

canvas.addEventListener('touchend', () => { camera.dragging = false; mouse.active = false; });

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); toggleTurbo(); }
});

btnAudio.addEventListener('click', toggleMusic);
btnTurbo.addEventListener('click', toggleTurbo);
btnScatter.addEventListener('click', () => triggerShockwave(width / 2, height / 2));
btnMagnet.addEventListener('click', () => {
  attractMode = !attractMode;
  btnMagnet.classList.toggle('active', attractMode);
  magnetLabel.textContent = attractMode ? 'Atraer' : 'Repeler';
});
btnRotate.addEventListener('click', () => {
  autoRotate = !autoRotate;
  btnRotate.classList.toggle('active', autoRotate);
});
btnReset.addEventListener('click', () => {
  camera.rotY = -0.55;
  camera.rotX = 0.12;
  camera.velY = 0;
  camera.velX = 0;
  camera.targetZoom = 1.0;
});
document.querySelectorAll('.theme-dot').forEach((dot) => {
  dot.addEventListener('click', () => applyTheme(dot.dataset.theme));
});

window.addEventListener('resize', () => {
  resizeCanvas();
  buildReindeer();
  buildSnow();
});

buildReindeer();
buildSnow();
requestAnimationFrame(animate);