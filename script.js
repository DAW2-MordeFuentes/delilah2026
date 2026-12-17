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
const btnSnow = document.getElementById('btn-snow');
const btnReset = document.getElementById('btn-reset');
const ambientGlow = document.getElementById('ambient-glow');
const statParticles = document.getElementById('stat-particles');
const statState = document.getElementById('stat-state');
const statFps = document.getElementById('stat-fps');
const badge67 = document.getElementById('badge-67');

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();

// Estado
let autoRotate = true;
let snowEnabled = true;
let pulseEnabled = true;
let attractMode = false;
let turboMode = false;
let currentTheme = 'classic';
let standBlend = 0; // 0 = 4 patas, 1 = de pie haciendo el 67
let currentTrackTitle = trackTitle ? trackTitle.textContent : 'Sleigh Ride (Indian Christmas Remix)';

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
let renoSnowParticles = [];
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

function isMusicPlaying() {
  return Boolean(bgMusic && !bgMusic.paused);
}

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

  const inNavidad = Boolean(window.NavidadTransition && window.NavidadTransition.isActive());
  badge67.classList.toggle('visible', isPlaying && !inNavidad);
  if (!inNavidad) {
    statState.textContent = isPlaying ? 'DE PIE · 67' : 'REPOSO';
  } else if (window.NavidadTransition.syncStateLabel) {
    window.NavidadTransition.syncStateLabel();
  }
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
  currentTrackTitle = file.name.replace(/\.[^/.]+$/, '');
  if (!(window.NavidadTransition && window.NavidadTransition.isActive())) {
    trackTitle.textContent = currentTrackTitle;
  }
  initAudioAnalyser();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  try {
    await bgMusic.play();
    updateMusicUI(true);
  } catch (err) {
    updateMusicUI(false);
  }
});

bgMusic.addEventListener('play', () => updateMusicUI(true));
bgMusic.addEventListener('pause', () => updateMusicUI(false));

function updateAudioEnergy(now) {
  const playing = analyser && !bgMusic.paused;
  if (playing) {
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
  return playing;
}

// ==========================================
// PALETAS MATE / PROFESIONALES
// ==========================================
const THEMES = {
  classic: {
    bg: '#050812',
    accent: '#e8772e',
    accentGlow: 'rgba(232, 119, 46, 0.28)',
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
    accentGlow: 'rgba(56, 214, 232, 0.28)',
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
    accentGlow: 'rgba(224, 58, 140, 0.3)',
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
    accentGlow: 'rgba(30, 209, 126, 0.28)',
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

// Caché de sprites pre-renderizados (usado por el árbol, Feliz Navidad y morph)
const spriteCache = new Map();
function getSprite(color, glow) {
  const key = color + (glow ? '_g' : '_s');
  if (spriteCache.has(key)) return spriteCache.get(key);

  const size = glow ? 28 : 14;
  const half = size / 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');

  if (glow) {
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.24, color);
    grad.addColorStop(0.58, color + '55');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
  } else {
    const grad = octx.createRadialGradient(half, half, 0, half, half, half * 0.85);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(0.8, color + 'aa');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
  }

  spriteCache.set(key, off);
  return off;
}

class SnowFlake {
  constructor(sprite) {
    this.sprite = sprite;
    this.reset(true);
  }

  reset(randomY = false) {
    this.x = Math.random() * width;
    this.y = randomY ? Math.random() * height : -14;
    this.z = 0.35 + Math.random() * 1.05;
    this.size = (3.5 + Math.random() * 5.5) * this.z;
    this.vy = (0.55 + Math.random() * 1.35) * this.z;
    this.vx = (Math.random() - 0.5) * 0.65;
    this.alpha = 0.22 + Math.random() * 0.55;
    this.phase = Math.random() * Math.PI * 2;
  }

  update() {
    this.phase += 0.022;
    this.x += this.vx + Math.sin(this.phase) * 0.48 + camera.velY * 20 * this.z;
    this.y += this.vy;

    if (this.y > height + 14) this.reset(false);
    if (this.x < -14) this.x = width + 14;
    if (this.x > width + 14) this.x = -14;
  }

  draw() {
    ctx.globalAlpha = this.alpha;
    const half = this.size * 0.5;
    ctx.drawImage(this.sprite, this.x - half, this.y - half, this.size, this.size);
  }
}

class Particle3D {
  constructor(x, y, z, color, size, tag = 'body', phaseOffset = 0, side = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;

    this.wx = x;
    this.wy = y;
    this.wz = z;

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
  renoSnowParticles = [];
  for (let i = 0; i < 90; i++) {
    renoSnowParticles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.5 + Math.random() * 2.2,
      vy: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * Math.PI * 2,
    });
  }

  snowParticles = [];
  const pal = THEMES[currentTheme];
  const snowSprite = getSprite(pal.snow, true);
  const count = Math.min(180, Math.floor((width * height) / 9500));
  for (let i = 0; i < count; i++) {
    snowParticles.push(new SnowFlake(snowSprite));
  }
}

function drawShockwaves(pal) {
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
}

function triggerShockwave(cx = width / 2, cy = height / 2) {
  camera.shake = 8;
  shockwaves.push({ x: cx, y: cy, radius: 10, maxRadius: Math.max(width, height) * 0.55, alpha: 0.65 });
  if (window.NavidadTransition && window.NavidadTransition.isActive()) {
    window.NavidadTransition.scatter();
    return;
  }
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
  const pal = THEMES[themeKey] || THEMES.classic;
  currentTheme = THEMES[themeKey] ? themeKey : 'classic';
  document.documentElement.style.setProperty('--accent', pal.accent);
  document.documentElement.style.setProperty('--accent-glow', pal.accentGlow);
  ambientGlow.style.background = pal.glowCss;
  document.querySelectorAll('.theme-dot').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === currentTheme);
  });

  if (window.NavidadTransition && window.NavidadTransition.isActive()) {
    window.NavidadTransition.applyTheme(currentTheme);
    buildSnow();
    return;
  }

  buildReindeer();
  buildSnow();
}

function animate(now) {
  const playing = updateAudioEnergy(now);

  if (window.NavidadTransition && window.NavidadTransition.isActive()) {
    window.NavidadTransition.renderFrame(now);
    requestAnimationFrame(animate);
    return;
  }

  frameCount++;
  if (now - lastFrameTime >= 500) {
    statFps.textContent = `${Math.round((frameCount * 1000) / (now - lastFrameTime))}`;
    frameCount = 0;
    lastFrameTime = now;
  }

  const targetStand = playing ? 1 : 0;
  standBlend += (targetStand - standBlend) * 0.08;

  const pal = THEMES[currentTheme];
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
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
  if (snowEnabled) {
    ctx.fillStyle = pal.snow;
    for (let i = 0; i < renoSnowParticles.length; i++) {
      const sf = renoSnowParticles[i];
      sf.y += sf.vy * (turboMode ? 3.5 : 1);
      sf.x += sf.vx + Math.sin(time + sf.phase) * 0.35;
      if (sf.y > height) { sf.y = -4; sf.x = Math.random() * width; }
      if (sf.x < 0) sf.x = width;
      if (sf.x > width) sf.x = 0;
      ctx.fillRect(sf.x, sf.y, sf.size, sf.size);
    }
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
    pt.wx = px;
    pt.wy = py;
    pt.wz = pz;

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

  drawShockwaves(pal);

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
  if (e.code === 'Space') {
    if (window.NavidadTransition && window.NavidadTransition.isActive()) return;
    e.preventDefault();
    toggleTurbo();
  }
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
btnSnow.addEventListener('click', () => {
  snowEnabled = !snowEnabled;
  btnSnow.classList.toggle('active', snowEnabled);
});
btnReset.addEventListener('click', () => {
  if (window.NavidadTransition && window.NavidadTransition.isActive()) {
    window.NavidadTransition.resetCamera();
    return;
  }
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
  if (window.NavidadTransition && window.NavidadTransition.isActive()) {
    window.NavidadTransition.onResize();
    buildSnow();
    return;
  }
  buildReindeer();
  buildSnow();
});

buildReindeer();
buildSnow();
requestAnimationFrame(animate);

/* ============================================================================
 * MÓDULO TRANSICIÓN NAVIDEÑA (OPTIMIZADO):
 * RENO 3D -> MORPH AL ÁRBOL -> DESAPARICIÓN -> BOLAS -> FELIZ NAVIDAD 3D
 * ============================================================================
 * Añadido al final de script.js sin alterar el código del reno existente.
 *
 * CONTRATO PARA INTEGRAR EL ÁRBOL REAL DE TU COMPAÑERO:
 * Llama a `window.FelizNavidadScene.setTreeProvider((scale, pal) => ({ ... }))`
 * devolviendo:
 *   {
 *     treePoints: [{ x, y, z, color, size, glow, tag }],
 *     ornaments:  [{ id, x, y, z, radius, color, flareColor, points? }],
 *     starAnchor: { x, y, z }
 *   }
 * ============================================================================
 */
(function initNavidadTransitionModule(global) {
  'use strict';

  // Escena inicial: 'reindeer' arranca en el reno y con "Siguiente" pasa con morph 3D al árbol
  const DEFAULT_SCENE = 'reindeer';

  const brandTitleTextEl = document.getElementById('brand-title-text');
  const brandBadgeEl = document.getElementById('brand-badge');
  const brandSubtitleEl = document.getElementById('track-title');
  const hintEl = document.getElementById('hud-hint');
  const sceneButtons = document.querySelectorAll('.scene-btn');
  const phaseTrackerEl = document.getElementById('phase-tracker');
  const phasePills = document.querySelectorAll('.phase-step');
  const treeControlsEl = document.getElementById('tree-controls');
  const reindeerControlsEl = document.getElementById('reindeer-controls');
  const btnNextScene = document.getElementById('btn-next-scene');
  const btnPrevScene = document.getElementById('btn-prev-scene');
  const btnTransform = document.getElementById('btn-transform');
  const transformLabel = document.getElementById('transform-label');
  const btnReplay = document.getElementById('btn-replay');

  const ORIGINAL_BRAND_TITLE = brandTitleTextEl ? brandTitleTextEl.textContent : 'RUDOLPH';
  const ORIGINAL_BRAND_BADGE = brandBadgeEl ? brandBadgeEl.textContent : 'PRO 3D';
  const ORIGINAL_HINT_HTML = hintEl
    ? hintEl.innerHTML
    : 'Arrastra 360° · Rueda Zoom · Doble clic: Onda · <kbd>ESPACIO</kbd> Turbo';

  const NAVIDAD_THEMES = {
    classic: {
      bg: '#040610',
      glowCss:
        'radial-gradient(circle, rgba(255, 168, 56, 0.22) 0%, rgba(255, 45, 80, 0.08) 42%, transparent 70%)',
      titleGlowCss:
        'radial-gradient(circle, rgba(255, 200, 75, 0.26) 0%, rgba(255, 90, 50, 0.1) 46%, transparent 72%)',
      corePine: ['#072b14', '#0c401e', '#105226'],
      pine: ['#156e34', '#1d8c43', '#27a852', '#34c465', '#115c2b'],
      frost: ['#d8fff0', '#fff8e1', '#b8f2d8'],
      trunkCore: ['#2e160a', '#422110'],
      trunk: ['#5c3018', '#753f21', '#4a2511'],
      garland: ['#ffd166', '#ffea8a', '#ff9f43', '#ffffff'],
      star: ['#fff7cc', '#ffd700', '#ffb703', '#ffffff'],
      starFlare: 'rgba(255, 215, 70, 0.65)',
      ornaments: [
        {
          main: '#ff2442',
          outer: ['#ff1e3c', '#ff4763', '#e0112f'],
          inner: ['#7a0819', '#a80d24'],
          flare: 'rgba(255, 40, 72, 0.62)',
        },
        {
          main: '#ffd000',
          outer: ['#ffd000', '#ffe566', '#ffb703'],
          inner: ['#8c6200', '#b88200'],
          flare: 'rgba(255, 210, 40, 0.65)',
        },
        {
          main: '#38b6ff',
          outer: ['#38b6ff', '#70d0ff', '#1b8ce0'],
          inner: ['#0d4578', '#1562a8'],
          flare: 'rgba(56, 182, 255, 0.6)',
        },
        {
          main: '#ff5c8a',
          outer: ['#ff5c8a', '#ff85a8', '#e6396b'],
          inner: ['#7d1435', '#a61c46'],
          flare: 'rgba(255, 92, 138, 0.58)',
        },
        {
          main: '#fff0c2',
          outer: ['#fff4d4', '#ffe299', '#ffffff'],
          inner: ['#9e8347', '#c4a65e'],
          flare: 'rgba(255, 238, 180, 0.62)',
        },
      ],
      titleEdge: ['#fff8dc', '#ffe082', '#ffd166', '#ffffff'],
      titleFill: ['#ffbf3f', '#ff9f1c', '#ffd166', '#ff7b38', '#ffe28a'],
      titleAccent: ['#ff3b5c', '#ffffff', '#ffd700'],
      ground: ['#ffd166', '#2ecc71', '#ff4d6d', '#ffffff'],
      magic: ['#ffd166', '#ff8c38', '#ffffff'],
    },
    aurora: {
      bg: '#020912',
      glowCss:
        'radial-gradient(circle, rgba(56, 242, 255, 0.2) 0%, rgba(120, 80, 255, 0.09) 42%, transparent 70%)',
      titleGlowCss:
        'radial-gradient(circle, rgba(80, 250, 230, 0.25) 0%, rgba(157, 78, 221, 0.12) 48%, transparent 72%)',
      corePine: ['#052636', '#083a4f', '#0c4e66'],
      pine: ['#0f7185', '#159895', '#38d9c0', '#72efdd', '#116d85'],
      frost: ['#e0fbfc', '#ffffff', '#a8f9ff'],
      trunkCore: ['#101c36', '#182b52'],
      trunk: ['#264173', '#365894', '#1d325c'],
      garland: ['#80ffdb', '#38f2ff', '#ffffff', '#c77dff'],
      star: ['#e0fbfc', '#80ffdb', '#38f2ff', '#ffffff'],
      starFlare: 'rgba(128, 255, 219, 0.65)',
      ornaments: [
        {
          main: '#38f2ff',
          outer: ['#38f2ff', '#80f8ff', '#00c4d4'],
          inner: ['#095a69', '#0f8194'],
          flare: 'rgba(56, 242, 255, 0.65)',
        },
        {
          main: '#c77dff',
          outer: ['#c77dff', '#e0aaff', '#9d4edd'],
          inner: ['#480ca8', '#6818c7'],
          flare: 'rgba(199, 125, 255, 0.62)',
        },
        {
          main: '#ff4da6',
          outer: ['#ff4da6', '#ff85c0', '#e02482'],
          inner: ['#700d3f', '#9c1458'],
          flare: 'rgba(255, 77, 166, 0.6)',
        },
        {
          main: '#80ffdb',
          outer: ['#80ffdb', '#b8ffeb', '#48e5c2'],
          inner: ['#116e5a', '#1a997e'],
          flare: 'rgba(128, 255, 219, 0.62)',
        },
      ],
      titleEdge: ['#ffffff', '#c4fff9', '#80ffdb', '#a8e8ff'],
      titleFill: ['#38f2ff', '#72efdd', '#80ffdb', '#9d7bff', '#56cfe1'],
      titleAccent: ['#ff5ca8', '#ffffff', '#80ffdb'],
      ground: ['#38f2ff', '#80ffdb', '#9d4edd', '#ffffff'],
      magic: ['#80ffdb', '#38f2ff', '#ffffff'],
    },
    cyber: {
      bg: '#080210',
      glowCss:
        'radial-gradient(circle, rgba(255, 46, 147, 0.22) 0%, rgba(0, 245, 212, 0.09) 42%, transparent 70%)',
      titleGlowCss:
        'radial-gradient(circle, rgba(255, 46, 147, 0.28) 0%, rgba(0, 245, 212, 0.14) 48%, transparent 74%)',
      corePine: ['#1b0536', '#2e0857', '#3f0c73'],
      pine: ['#69129c', '#9d17b5', '#d926a9', '#ff4da6', '#560bad'],
      frost: ['#00f5d4', '#fee440', '#ffffff'],
      trunkCore: ['#17002b', '#260047'],
      trunk: ['#3c096c', '#5a189a', '#2c0552'],
      garland: ['#00f5d4', '#fee440', '#ff2e93', '#ffffff'],
      star: ['#fee440', '#ffffff', '#00f5d4', '#ff9e00'],
      starFlare: 'rgba(254, 228, 64, 0.68)',
      ornaments: [
        {
          main: '#ff2e93',
          outer: ['#ff2e93', '#ff6bb3', '#d90479'],
          inner: ['#69023a', '#990355'],
          flare: 'rgba(255, 46, 147, 0.68)',
        },
        {
          main: '#00f5d4',
          outer: ['#00f5d4', '#72ffec', '#00c4aa'],
          inner: ['#00594d', '#008573'],
          flare: 'rgba(0, 245, 212, 0.68)',
        },
        {
          main: '#fee440',
          outer: ['#fee440', '#fff08a', '#f7b801'],
          inner: ['#806900', '#ad8e00'],
          flare: 'rgba(254, 228, 64, 0.65)',
        },
        {
          main: '#00bbf9',
          outer: ['#00bbf9', '#66d9ff', '#008ec2'],
          inner: ['#004461', '#00648c'],
          flare: 'rgba(0, 187, 249, 0.65)',
        },
      ],
      titleEdge: ['#ffffff', '#fff299', '#72ffec', '#ff99cc'],
      titleFill: ['#ff2e93', '#ff5cb0', '#00f5d4', '#fee440', '#c77dff'],
      titleAccent: ['#fee440', '#00f5d4', '#ffffff'],
      ground: ['#f72585', '#00f5d4', '#fee440', '#ffffff'],
      magic: ['#00f5d4', '#fee440', '#ff2e93'],
    },
    emerald: {
      bg: '#030b08',
      glowCss:
        'radial-gradient(circle, rgba(30, 209, 126, 0.18) 0%, rgba(207, 166, 58, 0.08) 45%, transparent 70%)',
      titleGlowCss:
        'radial-gradient(circle, rgba(46, 232, 148, 0.24) 0%, rgba(217, 173, 43, 0.12) 48%, transparent 74%)',
      corePine: ['#052918', '#083d24', '#0c5231'],
      pine: ['#117a49', '#19a363', '#1ed17e', '#52e8a1', '#0e663d'],
      frost: ['#d9fff0', '#f7f0c8', '#a8f5d2'],
      trunkCore: ['#1c170d', '#2b2313'],
      trunk: ['#4a3b20', '#63502c', '#3b2f19'],
      garland: ['#ffd966', '#52e8a1', '#ffffff', '#e6b83c'],
      star: ['#fff8d6', '#ffd966', '#52e8a1', '#ffffff'],
      starFlare: 'rgba(232, 196, 84, 0.68)',
      ornaments: [
        {
          main: '#e8be42',
          outer: ['#f5cf58', '#ffe48a', '#cfa63a'],
          inner: ['#735814', '#9e791e'],
          flare: 'rgba(232, 190, 66, 0.65)',
        },
        {
          main: '#1ed17e',
          outer: ['#1ed17e', '#6bf2b2', '#12a862'],
          inner: ['#074f2d', '#0c7845'],
          flare: 'rgba(30, 209, 126, 0.65)',
        },
        {
          main: '#e03a5e',
          outer: ['#e03a5e', '#ff6e8d', '#bd2042'],
          inner: ['#690c20', '#941430'],
          flare: 'rgba(224, 58, 94, 0.62)',
        },
        {
          main: '#b8ffe0',
          outer: ['#d9fff0', '#9cf5cc', '#ffffff'],
          inner: ['#3c8c69', '#57b58c'],
          flare: 'rgba(160, 255, 212, 0.62)',
        },
      ],
      titleEdge: ['#ffffff', '#fff3c4', '#a8ffda', '#ffe48a'],
      titleFill: ['#1ed17e', '#3ce696', '#e8be42', '#52e8a1', '#ffd966'],
      titleAccent: ['#e03a5e', '#ffffff', '#ffd966'],
      ground: ['#1ed17e', '#e8be42', '#52e8a1', '#ffffff'],
      magic: ['#1ed17e', '#ffd966', '#ffffff'],
    },
  };

  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    const inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function easeInCubic(t) {
    return t * t * t;
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  // Caché de destellos ópticos pre-renderizados (0 createRadialGradient por frame)
  const flareSpriteCache = new Map();
  function getFlareSprite(flareColor) {
    let cached = flareSpriteCache.get(flareColor);
    if (cached) return cached;

    const size = 64;
    const half = 32;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.22, flareColor);
    grad.addColorStop(0.62, flareColor.replace(/[\d.]+\)$/, '0.16)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);

    flareSpriteCache.set(flareColor, off);
    return off;
  }

  // Buffer pre-alocado para dibujar todas las estelas luminosas en 1 solo stroke()
  const MAX_TRAIL_SEGMENTS = 1800;
  const trailBuf = new Float32Array(MAX_TRAIL_SEGMENTS * 4);
  let trailSegCount = 0;

  function queueTrailIfFast(prevSx, prevSy, sx, sy) {
    if (prevSx === null || trailSegCount >= MAX_TRAIL_SEGMENTS) return;
    const dx = sx - prevSx;
    const dy = sy - prevSy;
    const speedSq = dx * dx + dy * dy;
    if (speedSq > 26 && speedSq < 5600) {
      const idx = trailSegCount * 4;
      trailBuf[idx] = prevSx;
      trailBuf[idx + 1] = prevSy;
      trailBuf[idx + 2] = sx;
      trailBuf[idx + 3] = sy;
      trailSegCount++;
    }
  }

  function flushBatchedTrails(alpha) {
    if (trailSegCount === 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < trailSegCount; i++) {
      const idx = i * 4;
      ctx.moveTo(trailBuf[idx], trailBuf[idx + 1]);
      ctx.lineTo(trailBuf[idx + 2], trailBuf[idx + 3]);
    }
    ctx.stroke();
    trailSegCount = 0;
  }

  // -------------------- ÁRBOL DE NAVIDAD MOCK (OPTIMIZADO Y REEMPLAZABLE) --------------------
  function treeEnvelopeRadius(t, s) {
    return (8 + Math.pow(t, 0.88) * 130) * s;
  }

  function buildOrnamentSpherePoints(cx, cy, cz, radius, colorSet, s) {
    const pts = [];
    const count = 44;

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const isShell = Math.random() < 0.74;
      const r = isShell
        ? (0.86 + Math.random() * 0.16) * radius
        : Math.cbrt(Math.random()) * 0.82 * radius;

      const lx = r * Math.sin(phi) * Math.cos(theta);
      const ly = r * Math.cos(phi);
      const lz = r * Math.sin(phi) * Math.sin(theta);

      const isHighlight = isShell && ly < -radius * 0.34 && lz > radius * 0.24 && Math.random() < 0.65;
      const color = isHighlight ? '#ffffff' : isShell ? pick(colorSet.outer) : pick(colorSet.inner);

      pts.push({
        x: cx + lx,
        y: cy + ly,
        z: cz + lz,
        color,
        size: isHighlight ? 2.0 + Math.random() * 0.9 : 1.65 + Math.random() * 1.05,
        glow: isHighlight || (isShell && Math.random() < 0.45),
      });
    }

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      pts.push({
        x: cx + Math.cos(ang) * (2.2 * s),
        y: cy - radius - 1.4 * s,
        z: cz + Math.sin(ang) * (2.2 * s),
        color: '#ffe599',
        size: 1.45,
        glow: true,
      });
    }

    return pts;
  }

  function buildStarTopper(cx, cy, cz, outerR, innerR, depthZ, colors) {
    const pts = [];
    const vertices = [];
    const spikes = 5;

    for (let i = 0; i < spikes * 2; i++) {
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      vertices.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    }

    for (let i = 0; i < 190; i++) {
      const seg = i % vertices.length;
      const v1 = vertices[seg];
      const v2 = vertices[(seg + 1) % vertices.length];
      let a = Math.random();
      let b = Math.random();
      if (a + b > 1) {
        a = 1 - a;
        b = 1 - b;
      }
      const c = 1 - a - b;
      const isEdge = c < 0.25;

      pts.push({
        x: cx + v1.x * a + v2.x * b,
        y: cy + v1.y * a + v2.y * b,
        z: cz + (Math.random() - 0.5) * 2 * depthZ * Math.max(0.15, c),
        color: isEdge ? '#ffffff' : pick(colors),
        size: isEdge ? 1.95 + Math.random() * 1.1 : 1.65 + Math.random() * 1.15,
        glow: true,
        tag: 'star',
      });
    }

    return pts;
  }

  function buildMockChristmasTree(s, pal) {
    const treePoints = [];
    const ornaments = [];
    const topY = -176 * s;
    const botY = 142 * s;
    const treeH = botY - topY;

    // 1. Tronco volumétrico
    for (let i = 0; i < 220; i++) {
      const t = Math.random();
      const ang = Math.random() * Math.PI * 2;
      const maxR = (17 + t * 8) * s;
      const isShell = Math.random() < 0.65;
      const rad = (isShell ? 0.78 + Math.random() * 0.22 : Math.sqrt(Math.random()) * 0.8) * maxR;

      treePoints.push({
        x: Math.cos(ang) * rad,
        y: (132 + t * 56) * s,
        z: Math.sin(ang) * rad,
        color: isShell ? pick(pal.trunk) : pick(pal.trunkCore),
        size: 1.65 + Math.random() * 0.9,
        glow: false,
        tag: 'trunk',
      });
    }

    // 2. Follaje frondoso en 7 capas (densidad optimizada con sprites ligeramente más ricos)
    const tiers = 7;
    for (let tier = 0; tier < tiers; tier++) {
      const tStart = tier / tiers;
      const tEnd = Math.min(1, (tier + 1.22) / tiers);
      const yStart = topY + tStart * treeH;
      const yEnd = topY + tEnd * treeH;
      const rTop = treeEnvelopeRadius(Math.max(0, tStart - 0.04), s) * 0.62;
      const rBot = treeEnvelopeRadius(tEnd, s);
      const lobes = 6 + tier;
      const tierPhase = tier * 1.18;
      const tierParticles = Math.round(170 + tier * 68);

      for (let i = 0; i < tierParticles; i++) {
        const u = Math.pow(Math.random(), 0.78);
        const theta = Math.random() * Math.PI * 2;
        const lobeMod = 0.86 + 0.16 * Math.sin(theta * lobes + tierPhase);
        const maxR = (rTop + (rBot - rTop) * u) * lobeMod;
        const isShell = Math.random() < 0.68;
        const rFrac = isShell ? 0.76 + Math.random() * 0.25 : Math.sqrt(Math.random()) * 0.78;
        const rad = maxR * rFrac;
        const droop = Math.pow(rFrac, 1.8) * (7 + tier * 1.6) * s * (0.35 + 0.65 * u);

        const isFrostTip = isShell && rFrac > 0.93 && Math.random() < 0.22;
        const color = isFrostTip ? pick(pal.frost) : isShell ? pick(pal.pine) : pick(pal.corePine);

        treePoints.push({
          x: Math.cos(theta) * rad,
          y: yStart + (yEnd - yStart) * u + droop,
          z: Math.sin(theta) * rad,
          color,
          size: isFrostTip ? 1.8 + Math.random() * 0.95 : (isShell ? 1.65 : 1.85) + Math.random() * 0.95,
          glow: isFrostTip || (isShell && Math.random() < 0.15),
          tag: 'tree',
        });
      }
    }

    // 3. Guirnalda luminosa en doble espiral
    const garlandCount = 340;
    for (let strand = 0; strand < 2; strand++) {
      const strandOffset = strand * Math.PI;
      for (let i = 0; i < garlandCount / 2; i++) {
        const t = i / (garlandCount / 2);
        const angle = t * Math.PI * 2 * 4.5 + strandOffset;
        const r = treeEnvelopeRadius(t, s) * (0.97 + Math.sin(t * 28) * 0.04) + 5 * s;
        treePoints.push({
          x: Math.cos(angle) * r,
          y: topY + 12 * s + t * (treeH - 18 * s) + Math.sin(angle * 4) * 3.5 * s,
          z: Math.sin(angle) * r,
          color: pick(pal.garland),
          size: 1.55 + Math.random() * 1.0,
          glow: true,
          tag: 'garland',
        });
      }
    }

    // 4. Estrella 3D superior
    const starAnchor = { x: 0, y: topY - 22 * s, z: 0 };
    const starPts = buildStarTopper(
      starAnchor.x,
      starAnchor.y,
      starAnchor.z,
      25 * s,
      10.5 * s,
      8 * s,
      pal.star
    );
    for (let i = 0; i < starPts.length; i++) treePoints.push(starPts[i]);

    // 5. 24 bolas de Navidad 3D
    const ornamentCount = 24;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < ornamentCount; i++) {
      const frac = (i + 0.5) / ornamentCount;
      const t = 0.16 + Math.pow(frac, 0.78) * 0.77;
      const angle = i * goldenAngle * 2.1 + 0.35;
      const shellR = treeEnvelopeRadius(t, s) * 0.96 + 8 * s;
      const cx = Math.cos(angle) * shellR;
      const cz = Math.sin(angle) * shellR;
      const cy = topY + t * treeH + 4 * s;
      const radius = (9.8 + t * 5.2) * s;
      const colorSet = pal.ornaments[i % pal.ornaments.length];

      ornaments.push({
        id: i,
        x: cx,
        y: cy,
        z: cz,
        radius,
        color: colorSet.main,
        flareColor: colorSet.flare,
        points: buildOrnamentSpherePoints(cx, cy, cz, radius, colorSet, s),
      });
    }

    // 6. Anillos de suelo y polvo estelar
    const groundCount = 380;
    for (let i = 0; i < groundCount; i++) {
      const ring = i % 4;
      const radius = (88 + ring * 34 + Math.random() * 10) * s;
      const angle = (i / groundCount) * Math.PI * 2 * 5 + Math.random() * 0.25;
      treePoints.push({
        x: Math.cos(angle) * radius,
        y: 194 * s,
        z: Math.sin(angle) * radius,
        color: pal.ground[i % pal.ground.length],
        size: 1.7,
        glow: true,
        tag: 'ground',
      });
    }

    const magicCount = 140;
    for (let i = 0; i < magicCount; i++) {
      const t = i / magicCount;
      const angle = t * Math.PI * 6;
      const radius = (115 + Math.sin(t * Math.PI) * 58 + (Math.random() - 0.5) * 28) * s;
      treePoints.push({
        x: Math.cos(angle) * radius,
        y: (176 - t * 385) * s,
        z: Math.sin(angle) * radius,
        color: pal.magic[i % pal.magic.length],
        size: 1.85 + Math.random() * 1.0,
        glow: true,
        tag: 'magic',
      });
    }

    return { treePoints, ornaments, starAnchor };
  }

  global.ChristmasTreeMock = {
    build: buildMockChristmasTree,
    buildOrnamentSpherePoints,
  };

  // -------------------- MUESTREO 3D DEL TÍTULO "FELIZ NAVIDAD" --------------------
  function drawSpacedText(octx, text, cx, cy, tracking) {
    const chars = text.split('');
    const widths = chars.map((ch) => octx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
    let cursorX = cx - totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      octx.fillText(chars[i], cursorX + widths[i] / 2, cy);
      cursorX += widths[i] + tracking;
    }
  }

  function drawSmallStar(octx, cx, cy, outerR, innerR, points) {
    octx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const ang = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) octx.moveTo(px, py);
      else octx.lineTo(px, py);
    }
    octx.closePath();
    octx.fill();
  }

  function sampleTitleTargets(s, pal) {
    const offW = 1280;
    const offH = 520;
    const off = document.createElement('canvas');
    off.width = offW;
    off.height = offH;
    const octx = off.getContext('2d');

    octx.clearRect(0, 0, offW, offH);
    octx.fillStyle = '#ffffff';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    octx.font = '800 124px "Cinzel", "Playfair Display", Georgia, serif';
    drawSpacedText(octx, 'FELIZ', offW / 2, 182, 16);

    octx.font = '800 144px "Cinzel", "Playfair Display", Georgia, serif';
    drawSpacedText(octx, 'NAVIDAD', offW / 2, 344, 12);

    drawSmallStar(octx, offW / 2, 74, 24, 9.5, 4);
    drawSmallStar(octx, offW / 2 - 58, 78, 9, 3.5, 4);
    drawSmallStar(octx, offW / 2 + 58, 78, 9, 3.5, 4);

    octx.fillRect(offW / 2 - 190, 434, 145, 5);
    octx.fillRect(offW / 2 + 45, 434, 145, 5);
    drawSmallStar(octx, offW / 2, 436, 13, 5, 4);

    const img = octx.getImageData(0, 0, offW, offH).data;
    const step = 4;

    let minX = offW;
    let maxX = 0;
    let minY = offH;
    let maxY = 0;
    const rawPts = [];

    for (let y = step; y < offH - step; y += step) {
      for (let x = step; x < offW - step; x += step) {
        const idx = (y * offW + x) * 4 + 3;
        if (img[idx] > 115) {
          const isEdge =
            img[(y * offW + (x - step)) * 4 + 3] < 100 ||
            img[(y * offW + (x + step)) * 4 + 3] < 100 ||
            img[((y - step) * offW + x) * 4 + 3] < 100 ||
            img[((y + step) * offW + x) * 4 + 3] < 100;

          if (isEdge || Math.random() < 0.45) {
            rawPts.push({ x, y, isEdge });
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }

    // 2.400 partículas bien distribuidas: letras más nítidas y 25% más rápido
    const maxTargets = 2400;
    let selected = rawPts;
    if (rawPts.length > maxTargets) {
      const edges = rawPts.filter((p) => p.isEdge);
      const fills = rawPts.filter((p) => !p.isEdge);
      shuffleArray(fills);
      selected = edges.concat(fills.slice(0, Math.max(0, maxTargets - edges.length)));
    }

    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    const desiredWorldWidth = Math.min(width * 0.74, height * 1.12, 740);
    const pixelToWorld = desiredWorldWidth / spanX;

    return selected.map((pt) => {
      const isOrnamentStar = pt.y < 110 || pt.y > 415;
      const isSparkAccent = !isOrnamentStar && pt.isEdge && Math.random() < 0.08;
      const color = isOrnamentStar
        ? pick(pal.titleEdge)
        : isSparkAccent
          ? pick(pal.titleAccent)
          : pt.isEdge
            ? pick(pal.titleEdge)
            : pick(pal.titleFill);

      return {
        x: (pt.x - midX) * pixelToWorld,
        y: (pt.y - midY) * pixelToWorld,
        z: (Math.random() - 0.5) * (pt.isEdge ? 5.5 * s : 14 * s),
        normX: (pt.x - minX) / spanX,
        normY: (pt.y - minY) / spanY,
        color,
        glow: isOrnamentStar || isSparkAccent || (pt.isEdge && Math.random() < 0.2),
        size: isOrnamentStar
          ? 1.7 + Math.random() * 0.85
          : pt.isEdge
            ? 1.45 + Math.random() * 0.65
            : 1.65 + Math.random() * 0.8,
        isEdge: pt.isEdge,
      };
    });
  }

  // -------------------- MOTOR DE TRANSICIÓN Y PARTÍCULAS --------------------
  let activeScene = DEFAULT_SCENE;
  // 'morph-from-reindeer' | 'tree' | 'vanishing-tree' | 'holding-ornaments' | 'melting-ornaments' | 'title'
  let scenePhase = 'tree';
  let phaseElapsed = 0;
  let autoPlayPending = true;
  let autoPlayTimer = 0;
  const AUTO_PLAY_DELAY = 3.0;

  const DURATIONS = {
    morphFromReindeer: 1.85,
    vanishingTree: 2.55,
    holdingOrnaments: 0.8,
    meltingOrnaments: 3.1,
  };

  let treeProvider = (scale, pal) => buildMockChristmasTree(scale, pal);

  let navTime = 0;
  let navLastPerfNow = performance.now();
  let navFpsTimer = performance.now();
  let navFrameCount = 0;
  let alignActive = false;
  let alignTargetY = 0;
  let alignTargetX = 0.04;

  let treeParticles = [];
  let ornamentParticles = [];
  let ornamentCenters = [];
  let ornamentHoverY = new Float32Array(0);
  let visibleOrnamentCount = 0;
  let titleHaloParticles = [];
  let reindeerEmbers = [];
  let starAnchor = null;
  let titleRevealFlash = 0;
  let treeArriveFlash = 0;
  let sceneBuiltOnce = false;

  const mouseRadiusSq = mouse.radius * mouse.radius;
  const invMouseRadius = 1 / mouse.radius;

  function applyMouseForce(pt) {
    const mdx = pt.sx - mouse.x;
    const mdy = pt.sy - mouse.y;
    const distSq = mdx * mdx + mdy * mdy;
    if (distSq < mouseRadiusSq && distSq > 0.5) {
      const dist = Math.sqrt(distSq);
      const dir = attractMode ? -0.68 : 1;
      const force = (1 - dist * invMouseRadius) * 8.5 * dir;
      const inv = 1 / dist;
      pt.vx += mdx * inv * force;
      pt.vy += mdy * inv * force;
      pt.vz += (Math.random() - 0.5) * Math.abs(force) * 0.7;
    }
  }

  class TreeParticle {
    constructor(pt, minTreeY, maxTreeY, s) {
      this.ox = pt.x;
      this.oy = pt.y;
      this.oz = pt.z;

      const ang = Math.random() * Math.PI * 2;
      const rad = 180 + Math.random() * 240;
      this.dx = Math.cos(ang) * rad;
      this.dy = (Math.random() - 0.5) * 340;
      this.dz = Math.sin(ang) * rad;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;

      this.sprite = getSprite(pt.color, pt.glow);
      this.tag = pt.tag || 'tree';
      this.size = pt.glow ? pt.size * 3.0 : pt.size * 2.15;
      this.phase = Math.random() * Math.PI * 2;
      this.speed = 0.03 + Math.random() * 0.04;

      this.groundDist = this.tag === 'ground' ? Math.hypot(pt.x, pt.z) * 0.07 : 0;
      this.orbitAngle = Math.atan2(pt.z, pt.x);
      this.orbitRadius = Math.hypot(pt.x, pt.z);
      this.orbitSpeed = (0.007 + Math.random() * 0.011) * (Math.random() < 0.5 ? 1 : -1);

      const normFromBottom = clamp((maxTreeY - pt.y) / Math.max(1, maxTreeY - minTreeY), 0, 1);
      this.vanishDelay = normFromBottom * 1.0 + Math.random() * 0.24;
      if (this.tag === 'ground') this.vanishDelay = Math.random() * 0.4;
      if (this.tag === 'star') this.vanishDelay = 1.1 + Math.random() * 0.16;
      this.vanishDuration = 0.85 + Math.random() * 0.34;

      const driftAng = Math.atan2(pt.z, pt.x) + (Math.random() - 0.5) * 0.9;
      const driftRad = (55 + Math.random() * 145) * s;
      this.driftX = Math.cos(driftAng) * driftRad;
      this.driftZ = Math.sin(driftAng) * driftRad;
      this.driftY = -(45 + Math.random() * 135) * s;
      this.swirlDir = Math.random() < 0.5 ? 1 : -1;

      // Origen para morph fluido desde el reno
      this.hasMorphOrigin = false;
      this.srcX = pt.x;
      this.srcY = pt.y;
      this.srcZ = pt.z;
      this.srcSprite = this.sprite;
      this.srcSize = this.size;
      this.enterDelay = normFromBottom * 0.34 + Math.random() * 0.12;
      this.enterDuration = 1.15 + Math.random() * 0.24;
      this.enterLift = (22 + Math.random() * 32) * s;
      this.enterBlend = 1;

      this.opacity = 1;
      this.drawSize = this.size;
      this.wx = pt.x;
      this.wy = pt.y;
      this.wz = pt.z;
      this.sx = 0;
      this.sy = 0;
      this.prevSx = null;
      this.prevSy = null;
      this.scale = 1;
      this.rz = 0;
    }

    setReindeerOrigin(src) {
      this.hasMorphOrigin = true;
      this.srcX = src.x;
      this.srcY = src.y;
      this.srcZ = src.z;
      this.srcSprite = src.sprite;
      this.srcSize = src.size;
      this.dx = 0;
      this.dy = 0;
      this.dz = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.prevSx = null;
      this.prevSy = null;
    }

    update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, t, mouseActiveNow, recordTrails) {
      let animX = this.ox;
      let animY = this.oy;
      let animZ = this.oz;
      let sizeMult = 1;
      this.opacity = 1;
      this.enterBlend = 1;

      if (scenePhase === 'morph-from-reindeer' && this.hasMorphOrigin) {
        const localT = clamp((phaseElapsed - this.enterDelay) / this.enterDuration, 0, 1);
        const u = easeInOutCubic(localT);
        const arc = Math.sin(localT * Math.PI);
        const swirl = arc * 1.15 * this.swirlDir;

        const baseX = this.srcX + (this.ox - this.srcX) * u;
        const baseZ = this.srcZ + (this.oz - this.srcZ) * u;
        const cS = Math.cos(swirl);
        const sS = Math.sin(swirl);

        animX = baseX * cS - baseZ * sS;
        animZ = baseZ * cS + baseX * sS;
        animY = this.srcY + (this.oy + floatY - this.srcY) * u - arc * this.enterLift;
        this.enterBlend = clamp((localT - 0.28) / 0.44, 0, 1);
      } else {
        if (this.tag === 'ground') {
          animY += Math.sin(this.groundDist - t * 2.5) * 3.5;
        } else if (this.tag === 'magic') {
          this.orbitAngle += this.orbitSpeed;
          animX = Math.cos(this.orbitAngle) * this.orbitRadius;
          animZ = Math.sin(this.orbitAngle) * this.orbitRadius;
          animY = this.oy + Math.sin(t * 1.35 + this.phase) * 22;
        } else {
          animY += floatY;
        }

        if (scenePhase === 'vanishing-tree') {
          const localT = clamp((phaseElapsed - this.vanishDelay) / this.vanishDuration, 0, 1);
          if (localT > 0) {
            const e = easeInCubic(localT);
            const swirl = localT * 1.35 * this.swirlDir;
            const cS = Math.cos(swirl);
            const sS = Math.sin(swirl);
            animX += (this.driftX * cS - this.driftZ * sS) * e;
            animY += this.driftY * e;
            animZ += (this.driftZ * cS + this.driftX * sS) * e;
            this.opacity = localT < 0.16 ? 1 : Math.max(0, 1 - easeOutCubic((localT - 0.16) / 0.84));
            sizeMult = 1 - localT * 0.45;
          }
        }
      }

      if (this.opacity <= 0.01) return;

      if (this.dx !== 0 || this.dy !== 0 || this.dz !== 0 || this.vx !== 0 || this.vy !== 0 || this.vz !== 0) {
        this.vx = (this.vx - this.dx * 0.068) * 0.85;
        this.vy = (this.vy - this.dy * 0.068) * 0.85;
        this.vz = (this.vz - this.dz * 0.068) * 0.85;
        this.dx += this.vx;
        this.dy += this.vy;
        this.dz += this.vz;
        if (Math.abs(this.dx) < 0.02 && Math.abs(this.vx) < 0.02) {
          this.dx = 0;
          this.vx = 0;
        }
        if (Math.abs(this.dy) < 0.02 && Math.abs(this.vy) < 0.02) {
          this.dy = 0;
          this.vy = 0;
        }
        if (Math.abs(this.dz) < 0.02 && Math.abs(this.vz) < 0.02) {
          this.dz = 0;
          this.vz = 0;
        }
      }

      const px = animX + this.dx;
      const py = animY + this.dy;
      const pz = animZ + this.dz;
      this.wx = px;
      this.wy = py;
      this.wz = pz;

      const x1 = px * cosY - pz * sinY;
      const z1 = pz * cosY + px * sinY;
      const y2 = py * cosX - z1 * sinX;
      const z2 = z1 * cosX + py * sinX;

      this.rz = z2;
      const depth = fov + z2;
      this.scale = depth > 20 ? fov / depth : 0.01;

      const baseSz = this.enterBlend < 1
        ? this.srcSize + (this.size - this.srcSize) * this.enterBlend
        : this.size;
      this.drawSize = baseSz * sizeMult * this.scale;

      const prevSx = this.sx || null;
      const prevSy = this.sy || null;
      this.sx = centerX + x1 * this.scale;
      this.sy = centerY + y2 * this.scale;

      if (recordTrails && prevSx !== null) {
        queueTrailIfFast(prevSx, prevSy, this.sx, this.sy);
      }

      if (mouseActiveNow && scenePhase === 'tree') {
        applyMouseForce(this);
      }
      this.phase += this.speed;
    }

    draw() {
      if (this.opacity <= 0.01 || this.scale <= 0.05) return;
      const twinkle = pulseEnabled ? 0.72 + 0.28 * Math.sin(this.phase) : 0.94;
      const depthAlpha = clamp(0.8 + this.rz / -280, 0.22, 1);
      const alpha = twinkle * depthAlpha * this.opacity;
      const half = this.drawSize * 0.5;

      if (this.enterBlend >= 0.98) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.sprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      } else if (this.enterBlend <= 0.02) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.srcSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      } else {
        ctx.globalAlpha = alpha * (1 - this.enterBlend);
        ctx.drawImage(this.srcSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
        ctx.globalAlpha = alpha * this.enterBlend;
        ctx.drawImage(this.sprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      }
    }
  }

  class OrnamentMorphParticle {
    constructor(originPt, ornamentMeta, targetPt, isReserve, s, minTreeY, maxTreeY) {
      this.ornamentId = ornamentMeta.id;
      this.ballX = ornamentMeta.x;
      this.ballY = ornamentMeta.y;
      this.ballZ = ornamentMeta.z;

      this.ox = originPt.x;
      this.oy = originPt.y;
      this.oz = originPt.z;
      this.isReserve = isReserve;

      this.tx = targetPt.x;
      this.ty = targetPt.y;
      this.tz = targetPt.z;
      this.targetNormX = targetPt.normX;
      this.isTitleEdge = targetPt.isEdge;

      this.ornamentSprite = getSprite(originPt.color, originPt.glow);
      this.titleSprite = getSprite(targetPt.color, targetPt.glow);

      const mobileSizeFactor = clamp(s, 0.72, 1.15);
      this.ornamentSize = (originPt.glow ? originPt.size * 3.0 : originPt.size * 2.15) * mobileSizeFactor;
      this.titleSize = (targetPt.glow ? targetPt.size * 2.85 : targetPt.size * 2.02) * mobileSizeFactor;

      const ang = Math.random() * Math.PI * 2;
      const rad = 180 + Math.random() * 240;
      this.dx = Math.cos(ang) * rad;
      this.dy = (Math.random() - 0.5) * 340;
      this.dz = Math.sin(ang) * rad;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;

      // Origen para morph fluido desde el reno
      const normFromBottom = clamp((maxTreeY - originPt.y) / Math.max(1, maxTreeY - minTreeY), 0, 1);
      this.hasMorphOrigin = false;
      this.srcX = originPt.x;
      this.srcY = originPt.y;
      this.srcZ = originPt.z;
      this.srcSprite = this.ornamentSprite;
      this.srcSize = this.ornamentSize;
      this.enterDelay = normFromBottom * 0.34 + Math.random() * 0.12;
      this.enterDuration = 1.15 + Math.random() * 0.24;
      this.enterLift = (22 + Math.random() * 32) * s;
      this.enterSwirlDir = Math.random() < 0.5 ? 1 : -1;
      this.enterBlend = 1;

      this.morphDelay = ornamentMeta.morphDelay + Math.random() * 0.2;
      this.morphDuration = 1.75 + Math.random() * 0.55;

      const outX = originPt.x - ornamentMeta.x;
      const outY = originPt.y - ornamentMeta.y;
      const outZ = originPt.z - ornamentMeta.z;
      const outLen = Math.hypot(outX, outY, outZ) || 1;
      const burst = (38 + Math.random() * 68) * s;
      const swirlAngle = (Math.random() < 0.5 ? 1 : -1) * (0.7 + Math.random() * 1.0);

      this.c1x = this.ox + (outX / outLen) * burst + Math.cos(swirlAngle) * 45 * s;
      this.c1y = this.oy + (outY / outLen) * burst - (18 + Math.random() * 48) * s;
      this.c1z = this.oz + (outZ / outLen) * burst + Math.sin(swirlAngle) * 65 * s;

      const midX = (this.ox + this.tx) * 0.5;
      const midY = (this.oy + this.ty) * 0.5;
      const ribbonArc = (Math.random() - 0.5) * 140 * s;
      this.c2x = midX + (this.tx - midX) * 0.45 + Math.cos(swirlAngle * 2) * 36 * s;
      this.c2y = midY + (this.ty - midY) * 0.35 + ribbonArc * 0.45;
      this.c2z = (this.oz + this.tz) * 0.5 + (Math.random() - 0.5) * 155 * s;

      this.phase = Math.random() * Math.PI * 2;
      this.speed = 0.032 + Math.random() * 0.04;

      this.blend = 0;
      this.opacity = isReserve ? 0 : 1;
      this.drawSize = this.ornamentSize;
      this.wx = originPt.x;
      this.wy = originPt.y;
      this.wz = originPt.z;
      this.sx = 0;
      this.sy = 0;
      this.prevSx = null;
      this.prevSy = null;
      this.scale = 1;
      this.rz = 0;
      this.shimmerBoost = 0;
    }

    setReindeerOrigin(src) {
      this.hasMorphOrigin = true;
      this.srcX = src.x;
      this.srcY = src.y;
      this.srcZ = src.z;
      this.srcSprite = src.sprite;
      this.srcSize = src.size;
      this.dx = 0;
      this.dy = 0;
      this.dz = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.prevSx = null;
      this.prevSy = null;
    }

    update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, t, mouseActiveNow, recordTrails, holdPulse) {
      let animX = this.ox;
      let animY = this.oy;
      let animZ = this.oz;
      this.shimmerBoost = 0;
      this.enterBlend = 1;

      if (scenePhase === 'morph-from-reindeer') {
        this.blend = 0;
        this.opacity = 1;
        if (this.hasMorphOrigin) {
          const localT = clamp((phaseElapsed - this.enterDelay) / this.enterDuration, 0, 1);
          const u = easeInOutCubic(localT);
          const arc = Math.sin(localT * Math.PI);
          const swirl = arc * 1.15 * this.enterSwirlDir;
          const baseX = this.srcX + (this.ox - this.srcX) * u;
          const baseZ = this.srcZ + (this.oz - this.srcZ) * u;
          const cS = Math.cos(swirl);
          const sS = Math.sin(swirl);
          animX = baseX * cS - baseZ * sS;
          animZ = baseZ * cS + baseX * sS;
          animY = this.srcY + (this.oy + floatY - this.srcY) * u - arc * this.enterLift;
          this.enterBlend = clamp((localT - 0.28) / 0.44, 0, 1);
        } else {
          animY += floatY;
        }
      } else if (scenePhase === 'tree' || scenePhase === 'vanishing-tree') {
        this.blend = 0;
        this.opacity = 1;
        animY += floatY + (scenePhase === 'vanishing-tree' ? ornamentHoverY[this.ornamentId] : 0);
      } else if (scenePhase === 'holding-ornaments') {
        this.blend = 0;
        this.opacity = 1;
        animX = this.ballX + (this.ox - this.ballX) * holdPulse;
        animY = this.ballY + (this.oy - this.ballY) * holdPulse + floatY + ornamentHoverY[this.ornamentId];
        animZ = this.ballZ + (this.oz - this.ballZ) * holdPulse;
      } else if (scenePhase === 'melting-ornaments') {
        const rawP = clamp((phaseElapsed - this.morphDelay) / this.morphDuration, 0, 1);
        if (rawP <= 0) {
          this.blend = 0;
          this.opacity = this.isReserve ? 0 : 1;
          animY += floatY + ornamentHoverY[this.ornamentId];
        } else {
          const u = easeInOutCubic(rawP);
          const inv = 1 - u;
          const inv2 = inv * inv;
          const u2 = u * u;
          const b0 = inv2 * inv;
          const b1 = 3 * inv2 * u;
          const b2 = 3 * inv * u2;
          const b3 = u2 * u;

          animX = b0 * this.ox + b1 * this.c1x + b2 * this.c2x + b3 * this.tx;
          animY = b0 * (this.oy + floatY) + b1 * this.c1y + b2 * this.c2y + b3 * (this.ty + floatY * 0.45);
          animZ = b0 * this.oz + b1 * this.c1z + b2 * this.c2z + b3 * this.tz;

          this.opacity = this.isReserve ? easeOutCubic(clamp(rawP / 0.24, 0, 1)) : 1;
          this.blend = clamp((rawP - 0.28) / 0.44, 0, 1);

          if (rawP > 0.84) {
            this.shimmerBoost = Math.sin(((rawP - 0.84) / 0.16) * Math.PI) * 0.42;
          }
        }
      } else if (scenePhase === 'title') {
        this.blend = 1;
        this.opacity = 1;
        const wave = Math.sin(t * 1.85 - this.targetNormX * 5.2) * 3.8;
        animX = this.tx;
        animY = this.ty + floatY * 0.45 + wave;
        animZ = this.tz + Math.cos(t * 1.5 - this.targetNormX * 4.0) * 2.2;

        const sweepPos = ((t * 0.34) % 2.4) - 0.2;
        const distToSweep = Math.abs(this.targetNormX - sweepPos);
        if (distToSweep < 0.12) {
          this.shimmerBoost = (1 - distToSweep / 0.12) * 0.36;
        }
      }

      if (this.opacity <= 0.01) {
        this.prevSx = null;
        this.prevSy = null;
        return;
      }

      if (this.dx !== 0 || this.dy !== 0 || this.dz !== 0 || this.vx !== 0 || this.vy !== 0 || this.vz !== 0) {
        this.vx = (this.vx - this.dx * 0.072) * 0.85;
        this.vy = (this.vy - this.dy * 0.072) * 0.85;
        this.vz = (this.vz - this.dz * 0.072) * 0.85;
        this.dx += this.vx;
        this.dy += this.vy;
        this.dz += this.vz;
        if (Math.abs(this.dx) < 0.02 && Math.abs(this.vx) < 0.02) {
          this.dx = 0;
          this.vx = 0;
        }
        if (Math.abs(this.dy) < 0.02 && Math.abs(this.vy) < 0.02) {
          this.dy = 0;
          this.vy = 0;
        }
        if (Math.abs(this.dz) < 0.02 && Math.abs(this.vz) < 0.02) {
          this.dz = 0;
          this.vz = 0;
        }
      }

      const px = animX + this.dx;
      const py = animY + this.dy;
      const pz = animZ + this.dz;
      this.wx = px;
      this.wy = py;
      this.wz = pz;

      const x1 = px * cosY - pz * sinY;
      const z1 = pz * cosY + px * sinY;
      const y2 = py * cosX - z1 * sinX;
      const z2 = z1 * cosX + py * sinX;

      this.rz = z2;
      const depth = fov + z2;
      this.scale = depth > 20 ? fov / depth : 0.01;

      const currentSize =
        this.enterBlend < 1
          ? this.srcSize + (this.ornamentSize - this.srcSize) * this.enterBlend
          : this.ornamentSize + (this.titleSize - this.ornamentSize) * this.blend;
      this.drawSize = currentSize * (1 + this.shimmerBoost * 0.35) * this.scale;

      const prevSx = this.sx || null;
      const prevSy = this.sy || null;
      this.sx = centerX + x1 * this.scale;
      this.sy = centerY + y2 * this.scale;

      if (recordTrails && prevSx !== null) {
        queueTrailIfFast(prevSx, prevSy, this.sx, this.sy);
      }

      if (mouseActiveNow && (scenePhase === 'tree' || scenePhase === 'title')) {
        applyMouseForce(this);
      }
      this.phase += this.speed;
    }

    draw() {
      if (this.opacity <= 0.01 || this.scale <= 0.05) return;
      const twinkle = pulseEnabled ? 0.74 + 0.26 * Math.sin(this.phase) : 0.94;
      const depthAlpha = clamp(0.82 + this.rz / -300, 0.26, 1);
      const titleDensityFactor = this.blend > 0.5 && !this.isTitleEdge ? 0.8 : 0.96;
      const alpha = clamp(
        (twinkle * depthAlpha * titleDensityFactor + this.shimmerBoost) * this.opacity,
        0,
        1
      );

      const half = this.drawSize * 0.5;
      if (this.enterBlend < 0.98) {
        if (this.enterBlend <= 0.02) {
          ctx.globalAlpha = alpha;
          ctx.drawImage(this.srcSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
        } else {
          ctx.globalAlpha = alpha * (1 - this.enterBlend);
          ctx.drawImage(this.srcSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
          ctx.globalAlpha = alpha * this.enterBlend;
          ctx.drawImage(this.ornamentSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
        }
      } else if (this.blend <= 0.02) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.ornamentSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      } else if (this.blend >= 0.98) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.titleSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      } else {
        ctx.globalAlpha = alpha * (1 - this.blend);
        ctx.drawImage(this.ornamentSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
        ctx.globalAlpha = alpha * this.blend;
        ctx.drawImage(this.titleSprite, this.sx - half, this.sy - half, this.drawSize, this.drawSize);
      }
    }
  }

  // Chispas excedentes del reno que se elevan y desvanecen suavemente durante el morph
  class ReindeerEmber {
    constructor(src, s) {
      this.x = src.x;
      this.y = src.y;
      this.z = src.z;
      this.sprite = src.sprite;
      this.size = src.size;
      const ang = Math.atan2(src.z, src.x) + (Math.random() - 0.5) * 1.1;
      const rad = (50 + Math.random() * 110) * s;
      this.dx = Math.cos(ang) * rad;
      this.dz = Math.sin(ang) * rad;
      this.dy = -(65 + Math.random() * 145) * s;
      this.duration = 0.65 + Math.random() * 0.45;
      this.sx = 0;
      this.sy = 0;
      this.scale = 1;
      this.alpha = 1;
    }

    updateAndDraw(cosY, sinY, cosX, sinX, fov, centerX, centerY) {
      const p = phaseElapsed / this.duration;
      if (p >= 1) return;
      const e = easeOutCubic(p);
      const px = this.x + this.dx * e;
      const py = this.y + this.dy * e;
      const pz = this.z + this.dz * e;

      const x1 = px * cosY - pz * sinY;
      const z1 = pz * cosY + px * sinY;
      const y2 = py * cosX - z1 * sinX;
      const z2 = z1 * cosX + py * sinX;
      const depth = fov + z2;
      if (depth <= 20) return;

      const scale = fov / depth;
      const sz = this.size * (1 - p * 0.55) * scale;
      const half = sz * 0.5;
      ctx.globalAlpha = (1 - e) * 0.85;
      ctx.drawImage(this.sprite, centerX + x1 * scale - half, centerY + y2 * scale - half, sz, sz);
    }
  }

  class TitleHaloParticle {
    constructor(s, pal) {
      const ang = Math.random() * Math.PI * 2;
      this.rx = (220 + Math.random() * 145) * s;
      this.ry = (95 + Math.random() * 80) * s;
      this.oz = (Math.random() - 0.5) * 130 * s;
      this.angle = ang;
      this.orbitSpeed = (0.004 + Math.random() * 0.008) * (Math.random() < 0.5 ? 1 : -1);
      this.sprite = getSprite(pick(pal.magic), true);
      this.size = (1.5 + Math.random() * 1.4) * 2.8;
      this.phase = Math.random() * Math.PI * 2;
      this.speed = 0.03 + Math.random() * 0.035;
      this.sx = 0;
      this.sy = 0;
      this.scale = 1;
      this.alpha = 0;
    }

    update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, t) {
      const targetAlpha =
        scenePhase === 'title'
          ? 0.72
          : scenePhase === 'melting-ornaments'
            ? clamp((phaseElapsed - 1.6) / 1.4, 0, 0.65)
            : 0;
      this.alpha += (targetAlpha - this.alpha) * 0.06;
      if (this.alpha <= 0.01) return;

      this.angle += this.orbitSpeed;
      const px = Math.cos(this.angle) * this.rx;
      const py = Math.sin(this.angle) * this.ry + floatY * 0.6 + Math.sin(t * 1.3 + this.phase) * 10;
      const pz = this.oz;

      const x1 = px * cosY - pz * sinY;
      const z1 = pz * cosY + px * sinY;
      const y2 = py * cosX - z1 * sinX;
      const z2 = z1 * cosX + py * sinX;

      const depth = fov + z2;
      this.scale = depth > 20 ? fov / depth : 0.01;
      this.sx = centerX + x1 * this.scale;
      this.sy = centerY + y2 * this.scale;
      this.phase += this.speed;
    }

    draw() {
      if (this.alpha <= 0.01 || this.scale <= 0.05) return;
      const twinkle = pulseEnabled ? 0.5 + 0.5 * Math.sin(this.phase) : 0.85;
      ctx.globalAlpha = this.alpha * twinkle;
      const sz = this.size * this.scale;
      ctx.drawImage(this.sprite, this.sx - sz * 0.5, this.sy - sz * 0.5, sz, sz);
    }
  }

  function snapshotLiveReindeerParticles() {
    if (!Array.isArray(particles) || particles.length === 0) return null;
    const snap = new Array(particles.length);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      snap[i] = {
        x: p.wx,
        y: p.wy,
        z: p.wz,
        sprite: getSprite(p.color, false),
        size: p.size * 2.1,
      };
    }

    return snap;
  }

  function snapshotLiveNavidadPositions() {
    const snap = [];
    if (scenePhase === 'tree' || scenePhase === 'vanishing-tree' || scenePhase === 'morph-from-reindeer') {
      for (let i = 0; i < treeParticles.length; i++) {
        const pt = treeParticles[i];
        if (pt.opacity > 0.08) snap.push({ x: pt.wx, y: pt.wy, z: pt.wz });
      }
    }
    for (let i = 0; i < ornamentParticles.length; i++) {
      const pt = ornamentParticles[i];
      if (pt.opacity > 0.08) snap.push({ x: pt.wx, y: pt.wy, z: pt.wz });
    }
    return snap;
  }

  function bindReindeerMorphOrigins(reindeerSnapshot, s) {
    reindeerEmbers = [];
    if (!reindeerSnapshot || reindeerSnapshot.length === 0) return false;

    // Emparejamiento vertical (de arriba a abajo): cuernos -> copa/estrella, torso -> ramas/bolas, suelo -> suelo
    reindeerSnapshot.sort((a, b) => a.y - b.y + (a.x - b.x) * 0.15);

    const targets = [];
    for (let i = 0; i < treeParticles.length; i++) targets.push(treeParticles[i]);
    for (let i = 0; i < ornamentParticles.length; i++) {
      if (!ornamentParticles[i].isReserve) targets.push(ornamentParticles[i]);
    }
    targets.sort((a, b) => a.oy - b.oy + (a.ox - b.ox) * 0.15);

    const srcLen = reindeerSnapshot.length;
    const dstLen = targets.length;
    for (let i = 0; i < dstLen; i++) {
      const srcIdx = Math.min(srcLen - 1, Math.floor((i * srcLen) / dstLen));
      targets[i].setReindeerOrigin(reindeerSnapshot[srcIdx]);
    }

    // Chispas excedentes del reno para que ninguna partícula desaparezca de golpe
    if (srcLen > dstLen) {
      const emberCount = Math.min(320, srcLen - dstLen);
      for (let k = 0; k < emberCount; k++) {
        const idx = Math.floor((k * srcLen) / emberCount);
        reindeerEmbers.push(new ReindeerEmber(reindeerSnapshot[idx], s));
      }
    }

    return true;
  }

  function syncNavidadStateLabel() {
    if (activeScene !== 'navidad' || !statState) return;
    const stateLabels = {
      'morph-from-reindeer': 'MORPH 3D',
      tree: 'ÁRBOL 3D',
      'vanishing-tree': 'DESVANECER',
      'holding-ornaments': 'ESFERAS',
      'melting-ornaments': 'FUSIÓN',
      title: 'NAVIDAD',
    };
    const base = stateLabels[scenePhase] || 'NAVIDAD';
    statState.textContent = isMusicPlaying() ? `${base} · ♪` : base;
  }

  function updateNavidadStats() {
    if (activeScene !== 'navidad') return;
    const visibleCount =
      scenePhase === 'title'
        ? ornamentParticles.length + titleHaloParticles.length
        : treeParticles.length + visibleOrnamentCount;
    statParticles.textContent = visibleCount.toLocaleString('es-ES');
    syncNavidadStateLabel();
  }

  function setScenePhase(nextPhase) {
    scenePhase = nextPhase;
    phaseElapsed = 0;

    const pal = NAVIDAD_THEMES[currentTheme] || NAVIDAD_THEMES.classic;
    if (activeScene === 'navidad') {
      ambientGlow.style.background = nextPhase === 'title' ? pal.titleGlowCss : pal.glowCss;
    }

    if (nextPhase === 'holding-ornaments' || nextPhase === 'melting-ornaments') {
      const twoPi = Math.PI * 2;
      alignTargetY = Math.round(camera.rotY / twoPi) * twoPi;
      alignTargetX = 0.04;
      alignActive = true;
      camera.targetZoom = 1.04;
    } else if (nextPhase === 'title') {
      titleRevealFlash = 1;
      alignActive = false;
    } else if (nextPhase === 'tree') {
      alignActive = false;
      reindeerEmbers = [];
    } else if (nextPhase === 'morph-from-reindeer') {
      alignActive = false;
      camera.targetZoom = 1.04;
    }

    const phaseIndexMap = {
      'morph-from-reindeer': 0,
      tree: 0,
      'vanishing-tree': 1,
      'holding-ornaments': 1,
      'melting-ornaments': 2,
      title: 3,
    };
    const activeIdx = phaseIndexMap[nextPhase] ?? 0;

    phasePills.forEach((pill, idx) => {
      pill.classList.toggle('active', idx === activeIdx);
      pill.classList.toggle('done', idx < activeIdx);
    });

    if (activeScene === 'navidad' && brandSubtitleEl) {
      const labels = {
        'morph-from-reindeer': 'Transformando el reno en el árbol de Navidad...',
        tree: 'Árbol de Navidad 3D · Listo para la transformación',
        'vanishing-tree': 'Fase 1 · El árbol se desvanece en polvo estelar...',
        'holding-ornaments': 'Fase 2 · Las bolas de Navidad quedan suspendidas...',
        'melting-ornaments': 'Fase 3 · Las bolas se disuelven y se funden...',
        title: 'Fase 4 · ¡Feliz Navidad en 3D interactivo!',
      };
      brandSubtitleEl.textContent = labels[nextPhase] || '';
    }

    if (btnTransform && transformLabel) {
      if (nextPhase === 'tree') {
        transformLabel.textContent = 'Transformar';
        btnTransform.classList.add('primary-cta');
        btnTransform.disabled = false;
      } else if (nextPhase === 'title') {
        transformLabel.textContent = 'Volver al Árbol';
        btnTransform.classList.remove('primary-cta');
        btnTransform.disabled = false;
      } else {
        transformLabel.textContent = 'Transformando...';
        btnTransform.classList.add('primary-cta');
        btnTransform.disabled = true;
      }
    }

    updateNavidadStats();
  }

  function buildNavidadScene(keepPhase = false, reindeerSnapshot = null) {
    const pal = NAVIDAD_THEMES[currentTheme] || NAVIDAD_THEMES.classic;
    const s = Math.min(width, height) / 740;

    const treeData = treeProvider(s, pal);
    starAnchor = treeData.starAnchor || null;

    let minTreeY = Infinity;
    let maxTreeY = -Infinity;
    for (let i = 0; i < treeData.treePoints.length; i++) {
      const y = treeData.treePoints[i].y;
      if (y < minTreeY) minTreeY = y;
      if (y > maxTreeY) maxTreeY = y;
    }

    treeParticles = treeData.treePoints.map((pt) => new TreeParticle(pt, minTreeY, maxTreeY, s));
    const titleTargets = sampleTitleTargets(s, pal);

    const rawOrnaments = treeData.ornaments || [];
    ornamentCenters = rawOrnaments.map((orn, idx) => {
      const frac = idx / Math.max(1, rawOrnaments.length - 1);
      const morphDelay = (1 - frac) * 0.4 + (idx % 3) * 0.05;
      let pts = orn.points;
      if (!pts || pts.length === 0) {
        const fallbackSet = {
          main: orn.color || '#ffd000',
          outer: [orn.color || '#ffd000', '#ffffff'],
          inner: [orn.color || '#ffd000'],
          flare: orn.flareColor || 'rgba(255, 210, 80, 0.6)',
        };
        pts = buildOrnamentSpherePoints(orn.x, orn.y, orn.z, orn.radius || 11 * s, fallbackSet, s);
      }

      const flareColor = orn.flareColor || 'rgba(255, 210, 80, 0.6)';
      return {
        id: idx,
        x: orn.x,
        y: orn.y,
        z: orn.z,
        radius: orn.radius || 11 * s,
        color: orn.color || '#ffd000',
        flareColor,
        flareSprite: getFlareSprite(flareColor),
        morphDelay,
        points: pts,
      };
    });

    ornamentHoverY = new Float32Array(ornamentCenters.length);

    const originPool = [];
    for (let i = 0; i < ornamentCenters.length; i++) {
      const orn = ornamentCenters[i];
      for (let j = 0; j < orn.points.length; j++) {
        originPool.push({ pt: orn.points[j], ornament: orn, isReserve: false });
      }
    }
    visibleOrnamentCount = originPool.length;

    if (ornamentCenters.length > 0) {
      let idx = 0;
      while (originPool.length < titleTargets.length) {
        const orn = ornamentCenters[idx % ornamentCenters.length];
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = Math.cbrt(Math.random()) * orn.radius * 0.85;
        originPool.push({
          pt: {
            x: orn.x + r * Math.sin(phi) * Math.cos(theta),
            y: orn.y + r * Math.cos(phi),
            z: orn.z + r * Math.sin(phi) * Math.sin(theta),
            color: orn.color,
            size: 1.55 + Math.random() * 0.85,
            glow: Math.random() < 0.5,
          },
          ornament: orn,
          isReserve: true,
        });
        idx++;
      }
    }

    originPool.sort(
      (a, b) => a.ornament.x * 0.8 + a.ornament.y * 0.25 - (b.ornament.x * 0.8 + b.ornament.y * 0.25)
    );
    const sortedTargets = titleTargets
      .slice()
      .sort((a, b) => a.x * 0.85 + a.y * 0.22 - (b.x * 0.85 + b.y * 0.22));

    for (let i = 0; i < sortedTargets.length; i += 2) {
      const swapWith = Math.min(sortedTargets.length - 1, i + ((Math.random() * 36) | 0));
      const tmp = sortedTargets[i];
      sortedTargets[i] = sortedTargets[swapWith];
      sortedTargets[swapWith] = tmp;
    }

    ornamentParticles = [];
    for (let i = 0; i < originPool.length; i++) {
      const item = originPool[i];
      const target = sortedTargets[i % sortedTargets.length];
      ornamentParticles.push(
        new OrnamentMorphParticle(item.pt, item.ornament, target, item.isReserve, s, minTreeY, maxTreeY)
      );
    }

    titleHaloParticles = [];
    for (let i = 0; i < 75; i++) {
      titleHaloParticles.push(new TitleHaloParticle(s, pal));
    }

    sceneBuiltOnce = true;

    if (!keepPhase) {
      if (reindeerSnapshot && bindReindeerMorphOrigins(reindeerSnapshot, s)) {
        setScenePhase('morph-from-reindeer');
      } else {
        setScenePhase('tree');
      }
    } else {
      updateNavidadStats();
    }
  }

  function startTransition() {
    autoPlayPending = false;
    if (scenePhase === 'tree') {
      setScenePhase('vanishing-tree');
    } else if (scenePhase === 'title') {
      resetToTree(false);
    }
  }

  function resetToTree(autoReplay = false) {
    autoPlayPending = autoReplay;
    autoPlayTimer = autoReplay ? AUTO_PLAY_DELAY - 2.2 : 0;
    alignActive = false;
    buildNavidadScene(false, null);
  }

  function draw3DFlareSprite(x, y, z, radius, flareSprite, alpha, cosY, sinY, cosX, sinX, fov, centerX, centerY) {
    const x1 = x * cosY - z * sinY;
    const z1 = z * cosY + x * sinY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = z1 * cosX + y * sinX;
    const depth = fov + z2;
    if (depth <= 25) return;

    const scale = fov / depth;
    const r = radius * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(flareSprite, centerX + x1 * scale - r, centerY + y2 * scale - r, r * 2, r * 2);
  }

  function drawOpticalFlares(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, pal) {
    const starFlareSprite = getFlareSprite(pal.starFlare);

    if (
      starAnchor &&
      (scenePhase === 'morph-from-reindeer' || scenePhase === 'tree' || scenePhase === 'vanishing-tree')
    ) {
      let starAlpha = 0.92;
      if (scenePhase === 'morph-from-reindeer') {
        starAlpha = clamp((phaseElapsed - 0.95) / 0.85, 0, 0.92);
      } else if (scenePhase === 'vanishing-tree') {
        starAlpha = clamp(1 - (phaseElapsed - 1.05) / 0.85, 0, 0.92);
      }
      if (starAlpha > 0.02) {
        const starR =
          (pulseEnabled ? 62 + Math.sin(navTime * 3.4) * 14 : 58) +
          treeArriveFlash * 42 +
          bassEnergy * 24;
        draw3DFlareSprite(
          starAnchor.x,
          starAnchor.y + floatY,
          starAnchor.z,
          starR,
          starFlareSprite,
          clamp(starAlpha + treeArriveFlash * 0.25, 0, 1),
          cosY,
          sinY,
          cosX,
          sinX,
          fov,
          centerX,
          centerY
        );
      }
    }

    if (treeArriveFlash > 0.01) treeArriveFlash *= 0.92;

    if (scenePhase !== 'title') {
      const morphFade =
        scenePhase === 'morph-from-reindeer' ? clamp((phaseElapsed - 1.05) / 0.75, 0, 1) : 1;

      if (morphFade > 0.02) {
        for (let i = 0; i < ornamentCenters.length; i++) {
          const orn = ornamentCenters[i];
          let flareAlpha = 0.34 * morphFade;
          let flareRadius = orn.radius * 2.1;
          let extraY = 0;

          if (scenePhase === 'vanishing-tree') {
            const p = clamp(phaseElapsed / DURATIONS.vanishingTree, 0, 1);
            flareAlpha = 0.34 + p * 0.32;
            flareRadius = orn.radius * (2.1 + p * 0.8);
            extraY = ornamentHoverY[i];
          } else if (scenePhase === 'holding-ornaments') {
            const p = clamp(phaseElapsed / DURATIONS.holdingOrnaments, 0, 1);
            flareAlpha = 0.66 + Math.sin(p * Math.PI * 3) * 0.16 + p * 0.18;
            flareRadius = orn.radius * (2.9 + p * 1.15);
            extraY = ornamentHoverY[i];
          } else if (scenePhase === 'melting-ornaments') {
            const localP = (phaseElapsed - orn.morphDelay) / 0.56;
            if (localP < 0) {
              flareAlpha = 0.78;
              flareRadius = orn.radius * 3.5;
              extraY = ornamentHoverY[i];
            } else if (localP < 1) {
              flareAlpha = Math.sin(localP * Math.PI) * 0.92;
              flareRadius = orn.radius * (3.5 + localP * 3.2);
            } else {
              flareAlpha = 0;
            }
          }

          if (flareAlpha > 0.02) {
            draw3DFlareSprite(
              orn.x,
              orn.y + floatY + extraY,
              orn.z,
              flareRadius,
              orn.flareSprite,
              flareAlpha,
              cosY,
              sinY,
              cosX,
              sinX,
              fov,
              centerX,
              centerY
            );
          }
        }
      }
    }

    if (titleRevealFlash > 0.01) {
      const r = Math.min(width, height) * 0.46;
      ctx.globalAlpha = titleRevealFlash * 0.35;
      ctx.drawImage(starFlareSprite, centerX - r, centerY - r, r * 2, r * 2);
      titleRevealFlash *= 0.93;
    }
  }

  function renderFrame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - navLastPerfNow) / 1000));
    navLastPerfNow = now;

    navFrameCount++;
    if (now - navFpsTimer >= 500) {
      const fps = Math.round((navFrameCount * 1000) / (now - navFpsTimer));
      statFps.textContent = `${fps}`;
      navFrameCount = 0;
      navFpsTimer = now;
    }

    phaseElapsed += dt;
    if (scenePhase === 'morph-from-reindeer' && phaseElapsed >= DURATIONS.morphFromReindeer) {
      treeArriveFlash = 1;
      autoPlayTimer = 0;
      setScenePhase('tree');
    } else if (scenePhase === 'tree' && autoPlayPending) {
      autoPlayTimer += dt;
      if (autoPlayTimer >= AUTO_PLAY_DELAY) startTransition();
    } else if (scenePhase === 'vanishing-tree' && phaseElapsed >= DURATIONS.vanishingTree) {
      setScenePhase('holding-ornaments');
    } else if (scenePhase === 'holding-ornaments' && phaseElapsed >= DURATIONS.holdingOrnaments) {
      setScenePhase('melting-ornaments');
    } else if (scenePhase === 'melting-ornaments' && phaseElapsed >= DURATIONS.meltingOrnaments) {
      setScenePhase('title');
    }

    const pal = NAVIDAD_THEMES[currentTheme] || NAVIDAD_THEMES.classic;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    navTime += dt * 1.35;

    if (!camera.dragging) {
      if (alignActive) {
        camera.rotY += (alignTargetY - camera.rotY) * 0.055;
        camera.rotX += (alignTargetX - camera.rotX) * 0.055;
        camera.velY *= 0.85;
        camera.velX *= 0.85;
      } else {
        camera.rotY += camera.velY;
        camera.rotX += camera.velX;
        camera.velY *= 0.93;
        camera.velX *= 0.93;

        if (scenePhase === 'morph-from-reindeer') {
          // Acompaña suavemente el giro del reno hacia la vista ideal del árbol sin salto brusco
          camera.rotX += (0.12 - camera.rotX) * 0.04;
          camera.rotY += 0.011;
        } else if (autoRotate && Math.abs(camera.velY) < 0.002) {
          if (scenePhase === 'title') {
            const targetSwing = Math.sin(navTime * 0.42) * 0.24;
            camera.rotY += (alignTargetY + targetSwing - camera.rotY) * 0.03;
          } else {
            camera.rotY += 0.0075;
          }
        }
      }
    }

    camera.rotX = clamp(camera.rotX, -0.65, 0.65);
    camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

    const wobbleX = camera.rotX + Math.sin(navTime * 0.55) * 0.035;
    const floatY = Math.cos(navTime * 1.1) * 5.5;

    const cosY = Math.cos(camera.rotY);
    const sinY = Math.sin(camera.rotY);
    const cosX = Math.cos(wobbleX);
    const sinX = Math.sin(wobbleX);

    let shakeX = 0;
    let shakeY = 0;
    if (camera.shake > 0.1) {
      shakeX = (Math.random() - 0.5) * camera.shake;
      shakeY = (Math.random() - 0.5) * camera.shake;
      camera.shake *= 0.86;
    }

    const fov = 620 * (camera.zoom + bassEnergy * 0.025);
    const centerX = width / 2 + shakeX;
    const centerY = height / 2 - 12 + shakeY;

    const mouseActiveNow = mouse.active && !camera.dragging;
    const isDynamicMotion =
      scenePhase === 'morph-from-reindeer' || scenePhase === 'melting-ornaments';

    // Precomputar flotación de las 24 bolas 1 sola vez por frame
    if (
      scenePhase === 'vanishing-tree' ||
      scenePhase === 'holding-ornaments' ||
      scenePhase === 'melting-ornaments'
    ) {
      const hoverFreq = scenePhase === 'vanishing-tree' ? 2.2 : 2.5;
      const hoverAmp = scenePhase === 'holding-ornaments' ? 5 : 4.5;
      for (let i = 0; i < ornamentHoverY.length; i++) {
        ornamentHoverY[i] = Math.sin(navTime * hoverFreq + i) * hoverAmp;
      }
    }

    let holdPulse = 1;
    if (scenePhase === 'holding-ornaments') {
      const hp = clamp(phaseElapsed / DURATIONS.holdingOrnaments, 0, 1);
      holdPulse = 1 + Math.sin(hp * Math.PI * 3) * 0.07 * hp;
    }

    ctx.globalCompositeOperation = 'lighter';
    trailSegCount = 0;

    if (snowEnabled) {
      for (let i = 0; i < snowParticles.length; i++) {
        snowParticles[i].update();
        snowParticles[i].draw();
      }
    }

    if (scenePhase === 'morph-from-reindeer' || scenePhase === 'tree' || scenePhase === 'vanishing-tree') {
      for (let i = 0; i < treeParticles.length; i++) {
        const pt = treeParticles[i];
        pt.update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, navTime, mouseActiveNow, isDynamicMotion);
        pt.draw();
      }
    }

    if (scenePhase === 'morph-from-reindeer' && reindeerEmbers.length > 0 && phaseElapsed < 1.15) {
      for (let i = 0; i < reindeerEmbers.length; i++) {
        reindeerEmbers[i].updateAndDraw(cosY, sinY, cosX, sinX, fov, centerX, centerY);
      }
    }

    const skipReserve = scenePhase !== 'melting-ornaments' && scenePhase !== 'title';
    for (let i = 0; i < ornamentParticles.length; i++) {
      const pt = ornamentParticles[i];
      if (skipReserve && pt.isReserve) continue;
      pt.update(
        cosY,
        sinY,
        cosX,
        sinX,
        floatY,
        fov,
        centerX,
        centerY,
        navTime,
        mouseActiveNow,
        isDynamicMotion,
        holdPulse
      );
      pt.draw();
    }

    if (isDynamicMotion && trailSegCount > 0) {
      flushBatchedTrails(scenePhase === 'melting-ornaments' ? 0.24 : 0.19);
    }

    if (scenePhase === 'melting-ornaments' || scenePhase === 'title') {
      for (let i = 0; i < titleHaloParticles.length; i++) {
        const pt = titleHaloParticles[i];
        pt.update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, navTime);
        pt.draw();
      }
    }

    drawOpticalFlares(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, pal);

    if (shockwaves.length > 0) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      drawShockwaves(THEMES[currentTheme] || THEMES.classic);
    }
  }

  function setActiveScene(sceneName) {
    if (sceneName !== 'reindeer' && sceneName !== 'navidad') return;
    const prevScene = activeScene;
    activeScene = sceneName;

    sceneButtons.forEach((btn) => {
      const isCurrent = btn.dataset.scene === sceneName;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    });

    if (phaseTrackerEl) phaseTrackerEl.classList.toggle('is-hidden', sceneName !== 'navidad');
    if (treeControlsEl) treeControlsEl.classList.toggle('is-hidden', sceneName !== 'navidad');
    if (reindeerControlsEl) reindeerControlsEl.classList.toggle('is-hidden', sceneName === 'navidad');
    if (btnTurbo) btnTurbo.classList.toggle('is-hidden', sceneName === 'navidad');

    if (sceneName === 'navidad') {
      const reindeerSnapshot = prevScene === 'reindeer' ? snapshotLiveReindeerParticles() : null;

      if (brandTitleTextEl) brandTitleTextEl.textContent = 'NAVIDAD';
      if (brandBadgeEl) brandBadgeEl.textContent = 'TRANSICIÓN 3D';
      if (badge67) badge67.classList.remove('visible');
      if (hintEl) {
        hintEl.innerHTML =
          '<kbd>ESPACIO</kbd> o "Transformar" · Arrastra 360° · Rueda Zoom · Doble clic: Onda';
      }

      // Mantener cámara y fase temporal exactas del reno para transición sin ningún salto de píxel
      if (reindeerSnapshot) {
        navTime = time;
      } else {
        camera.rotY = -0.35;
        camera.rotX = 0.12;
      }
      camera.velY = 0;
      camera.velX = 0;
      camera.targetZoom = 1.04;
      alignActive = false;
      alignTargetY = Math.round(camera.rotY / (Math.PI * 2)) * Math.PI * 2;
      navLastPerfNow = performance.now();
      navFpsTimer = performance.now();
      navFrameCount = 0;

      autoPlayPending = true;
      autoPlayTimer = 0;

      // Construcción síncrona inmediata: cero frames en negro entre el reno y el árbol
      buildNavidadScene(false, reindeerSnapshot);
    } else {
      const navidadSnapshot = prevScene === 'navidad' ? snapshotLiveNavidadPositions() : null;

      if (brandTitleTextEl) brandTitleTextEl.textContent = ORIGINAL_BRAND_TITLE;
      if (brandBadgeEl) brandBadgeEl.textContent = ORIGINAL_BRAND_BADGE;
      if (brandSubtitleEl) brandSubtitleEl.textContent = currentTrackTitle;
      if (hintEl) hintEl.innerHTML = ORIGINAL_HINT_HTML;

      const pal = THEMES[currentTheme];
      ambientGlow.style.background = pal.glowCss;

      if (!navidadSnapshot) {
        camera.rotY = -0.55;
        camera.rotX = 0.12;
      }
      camera.velY = 0;
      camera.velX = 0;
      camera.targetZoom = 1.0;
      alignActive = false;

      buildReindeer();
      updateMusicUI(isMusicPlaying());

      // Morph fluido de vuelta al reno aprovechando la física dx/dy/dz existente de Particle3D
      if (navidadSnapshot && navidadSnapshot.length > 0 && particles.length > 0) {
        navidadSnapshot.sort((a, b) => a.y - b.y);
        const srcLen = navidadSnapshot.length;
        const dstLen = particles.length;
        for (let i = 0; i < dstLen; i++) {
          const pt = particles[i];
          const src = navidadSnapshot[(i * srcLen) / dstLen | 0];
          pt.dx = src.x - pt.ox;
          pt.dy = src.y - pt.oy;
          pt.dz = src.z - pt.oz;
          pt.vx = (Math.random() - 0.5) * 3.5;
          pt.vy = (Math.random() - 0.5) * 3.5;
          pt.vz = (Math.random() - 0.5) * 3.5;
        }
      }
    }
  }

  // Listeners propios sin tocar los handlers existentes del reno
  sceneButtons.forEach((btn) => {
    btn.addEventListener('click', () => setActiveScene(btn.dataset.scene));
  });

  if (btnNextScene) btnNextScene.addEventListener('click', () => setActiveScene('navidad'));
  if (btnPrevScene) btnPrevScene.addEventListener('click', () => setActiveScene('reindeer'));
  if (btnTransform) btnTransform.addEventListener('click', startTransition);
  if (btnReplay) btnReplay.addEventListener('click', () => resetToTree(true));

  canvas.addEventListener('mousedown', () => {
    if (activeScene === 'navidad') {
      alignActive = false;
      autoPlayPending = false;
    }
  });

  canvas.addEventListener(
    'touchstart',
    () => {
      if (activeScene === 'navidad') {
        alignActive = false;
        autoPlayPending = false;
      }
    },
    { passive: true }
  );

  window.addEventListener('mouseup', () => {
    if (activeScene === 'navidad') {
      alignTargetY = Math.round(camera.rotY / (Math.PI * 2)) * Math.PI * 2;
    }
  });

  window.addEventListener('keydown', (e) => {
    if (activeScene === 'navidad' && e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (scenePhase === 'tree' || scenePhase === 'title') {
        startTransition();
      }
    }
  });

  // Hooks internos usados por los 5 guardas de 1 línea en script.js
  let navResizeTimer = null;
  global.NavidadTransition = {
    isActive: () => activeScene === 'navidad',
    renderFrame,
    syncStateLabel: syncNavidadStateLabel,
    scatter() {
      if (scenePhase !== 'title') {
        for (let i = 0; i < treeParticles.length; i++) {
          const pt = treeParticles[i];
          if (pt.opacity <= 0.05) continue;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const force = (pt.tag === 'ground' ? 9 : 18) + Math.random() * 24;
          pt.vx += Math.sin(phi) * Math.cos(theta) * force;
          pt.vy += Math.sin(phi) * Math.sin(theta) * force;
          pt.vz += Math.cos(phi) * force;
        }
      }
      for (let i = 0; i < ornamentParticles.length; i++) {
        const pt = ornamentParticles[i];
        if (pt.opacity <= 0.05) continue;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const force = 18 + Math.random() * 24;
        pt.vx += Math.sin(phi) * Math.cos(theta) * force;
        pt.vy += Math.sin(phi) * Math.sin(theta) * force;
        pt.vz += Math.cos(phi) * force;
      }
    },
    applyTheme() {
      const pal = NAVIDAD_THEMES[currentTheme] || NAVIDAD_THEMES.classic;
      ambientGlow.style.background = scenePhase === 'title' ? pal.titleGlowCss : pal.glowCss;
      buildNavidadScene(true, null);
    },
    resetCamera() {
      alignActive = false;
      alignTargetY = 0;
      camera.rotY = scenePhase === 'title' ? 0 : -0.35;
      camera.rotX = scenePhase === 'title' ? 0.04 : 0.12;
      camera.velY = 0;
      camera.velX = 0;
      camera.targetZoom = 1.04;
    },
    onResize() {
      clearTimeout(navResizeTimer);
      navResizeTimer = setTimeout(() => {
        if (activeScene === 'navidad') buildNavidadScene(true, null);
      }, 120);
    },
  };

  // API pública para conectar el árbol de tu compañero y controlar la escena
  global.FelizNavidadScene = {
    setTreeProvider(fn) {
      if (typeof fn === 'function') {
        treeProvider = fn;
        if (activeScene === 'navidad') buildNavidadScene(false, null);
      }
    },
    setActiveScene,
    startTransition,
    resetToTree,
    getPhase: () => scenePhase,
  };

  // Precargar la fuente tipográfica en segundo plano mientras se ve el reno
  if (document.fonts && document.fonts.load) {
    document.fonts.load('800 124px "Cinzel"').catch(() => {});
  }

  // Soporta abrir directamente index.html#navidad o index.html#arbol
  const hash = (window.location.hash || '').toLowerCase();
  if (hash === '#navidad' || hash === '#arbol' || DEFAULT_SCENE === 'navidad') {
    const startNavidad = () => setActiveScene('navidad');
    if (document.fonts && document.fonts.ready) {
      Promise.race([document.fonts.ready, new Promise((res) => setTimeout(res, 700))]).then(startNavidad);
    } else {
      startNavidad();
    }
  }
})(window);
