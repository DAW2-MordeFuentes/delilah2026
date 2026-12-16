const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const btnRotate = document.getElementById('btn-rotate');
const btnScatter = document.getElementById('btn-scatter');
const btnMagnet = document.getElementById('btn-magnet');
const magnetLabel = document.getElementById('magnet-label');
const btnSnow = document.getElementById('btn-snow');
const btnPulse = document.getElementById('btn-pulse');
const btnReset = document.getElementById('btn-reset');
const ambientGlow = document.getElementById('ambient-glow');
const statParticles = document.getElementById('stat-particles');
const statFps = document.getElementById('stat-fps');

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

let autoRotate = true;
let snowEnabled = true;
let pulseEnabled = true;
let attractMode = false;
let currentTheme = 'classic';

const camera = {
  rotY: -0.42,
  rotX: 0.14,
  velY: 0,
  velX: 0,
  zoom: 1.05,
  targetZoom: 1.05,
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
  radius: 135,
  active: false,
};

let particles = [];
let snowParticles = [];
let noseAnchor = { x: 0, y: 0, z: 0 };

// Paletas con tonos profundos (núcleo interior) y tonos brillantes (pelaje exterior)
const THEMES = {
  classic: {
    bg: '#040610',
    accent: '#ff8c38',
    glowCss: 'radial-gradient(circle, rgba(255, 130, 50, 0.2) 0%, rgba(255, 45, 80, 0.08) 42%, transparent 70%)',
    coreFur: ['#592006', '#782d0b', '#91380e'],
    fur: ['#b85016', '#d96926', '#f28738', '#ffaa5e', '#9c3e10'],
    belly: ['#fff0e0', '#ffd8b8', '#f5be93', '#ffffff'],
    muzzle: ['#fff7ed', '#ffe6cc', '#ffd4ad'],
    nose: ['#ff1438', '#ff3355', '#ff6680', '#ff002b'],
    noseFlare: 'rgba(255, 35, 65, 0.55)',
    antler: ['#fff8e1', '#ffe599', '#ffd166', '#ffffff'],
    collar: ['#d91428', '#ff2940', '#9e0b1b'],
    bell: ['#ffd700', '#ffea75', '#ffb703', '#ffffff'],
    hoof: ['#1f1715', '#382a26', '#4f3c37'],
    ground: ['#ff9c4a', '#ffd180', '#ff4d6d', '#ffffff'],
    magic: ['#ffd166', '#ff8c38', '#ffffff'],
    snow: '#dce8ff',
  },
  aurora: {
    bg: '#020912',
    accent: '#38f2ff',
    glowCss: 'radial-gradient(circle, rgba(56, 242, 255, 0.2) 0%, rgba(120, 80, 255, 0.09) 42%, transparent 70%)',
    coreFur: ['#0a2540', '#103b66', '#16528c'],
    fur: ['#1d70b8', '#29a0f5', '#38f2ff', '#72efdd', '#1b5fa3'],
    belly: ['#e0fbfc', '#caf0f8', '#90e0ef', '#ffffff'],
    muzzle: ['#ffffff', '#e0fbfc', '#ade8f4'],
    nose: ['#ff2a85', '#ff5ca8', '#ff85c0'],
    noseFlare: 'rgba(255, 42, 133, 0.55)',
    antler: ['#b8fffa', '#80ffdb', '#ffffff', '#72efdd'],
    collar: ['#6910a8', '#9d4edd', '#480ca8'],
    bell: ['#80ffdb', '#ffffff', '#48bfe3'],
    hoof: ['#071930', '#0e294d'],
    ground: ['#38f2ff', '#80ffdb', '#9d4edd', '#ffffff'],
    magic: ['#80ffdb', '#38f2ff', '#ffffff'],
    snow: '#b8f2ff',
  },
  cyber: {
    bg: '#080210',
    accent: '#ff2e93',
    glowCss: 'radial-gradient(circle, rgba(255, 46, 147, 0.22) 0%, rgba(0, 245, 212, 0.09) 42%, transparent 70%)',
    coreFur: ['#2b0548', '#440870', '#5e0b99'],
    fur: ['#7b1fa2', '#c2185b', '#f72585', '#ff4da6', '#9c27b0'],
    belly: ['#ffe5ec', '#ffc2d1', '#ffb3c6', '#ffffff'],
    muzzle: ['#fff0f3', '#ffccd5', '#ffd6ff'],
    nose: ['#00f5d4', '#00bbf9', '#72efdd'],
    noseFlare: 'rgba(0, 245, 212, 0.58)',
    antler: ['#00f5d4', '#00bbf9', '#ffffff', '#fee440'],
    collar: ['#fee440', '#ff9e00', '#ff6d00'],
    bell: ['#00f5d4', '#ffffff', '#fee440'],
    hoof: ['#1a0033', '#2e0057'],
    ground: ['#f72585', '#00f5d4', '#fee440', '#ffffff'],
    magic: ['#00f5d4', '#fee440', '#ff2e93'],
    snow: '#f5d0fe',
  },
};

// Caché de sprites pre-renderizados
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

class Particle3D {
  constructor(x, y, z, color, size, glow = false, tag = 'body', legPhase = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;

    // Dispersión inicial en vórtice
    const ang = Math.random() * Math.PI * 2;
    const rad = 200 + Math.random() * 260;
    this.dx = Math.cos(ang) * rad;
    this.dy = (Math.random() - 0.5) * 380;
    this.dz = Math.sin(ang) * rad;

    this.vx = 0;
    this.vy = 0;
    this.vz = 0;

    this.sprite = getSprite(color, glow);
    this.tag = tag;
    this.legPhase = legPhase;
    this.size = glow ? size * 3.1 : size * 2.25;
    this.phase = Math.random() * Math.PI * 2;
    this.speed = 0.03 + Math.random() * 0.04;

    // Para partículas de polvo mágico orbital
    this.orbitAngle = Math.atan2(z, x);
    this.orbitRadius = Math.hypot(x, z);
    this.orbitSpeed = (0.008 + Math.random() * 0.012) * (Math.random() < 0.5 ? 1 : -1);

    this.sx = 0;
    this.sy = 0;
    this.prevSx = null;
    this.prevSy = null;
    this.scale = 1;
    this.rz = 0;
  }

  update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, t) {
    let animX = this.ox;
    let animY = this.oy;
    let animZ = this.oz;

    if (this.tag === 'ground') {
      const dist = Math.hypot(this.ox, this.oz);
      animY += Math.sin(dist * 0.07 - t * 2.6) * 3.8;
    } else if (this.tag === 'magic') {
      // Espiral ascendente mágica alrededor del reno
      this.orbitAngle += this.orbitSpeed;
      animX = Math.cos(this.orbitAngle) * this.orbitRadius;
      animZ = Math.sin(this.orbitAngle) * this.orbitRadius;
      animY = this.oy + Math.sin(t * 1.4 + this.phase) * 26;
    } else {
      animY += floatY;
      // Sutil movimiento de trote elegante en las patas
      if (this.tag === 'leg') {
        const swing = Math.sin(t * 2.4 + this.legPhase);
        animZ += swing * 6;
        animY -= Math.max(0, swing) * 4;
      }
    }

    const spring = 0.068;
    const friction = 0.85;
    this.vx = (this.vx - this.dx * spring) * friction;
    this.vy = (this.vy - this.dy * spring) * friction;
    this.vz = (this.vz - this.dz * spring) * friction;

    this.dx += this.vx;
    this.dy += this.vy;
    this.dz += this.vz;

    const px = animX + this.dx;
    const py = animY + this.dy;
    const pz = animZ + this.dz;

    const x1 = px * cosY - pz * sinY;
    const z1 = pz * cosY + px * sinY;

    const y2 = py * cosX - z1 * sinX;
    const z2 = z1 * cosX + py * sinX;

    this.rz = z2;
    const depth = fov + z2;
    this.scale = depth > 20 ? fov / depth : 0.01;

    this.prevSx = this.sx || null;
    this.prevSy = this.sy || null;
    this.sx = centerX + x1 * this.scale;
    this.sy = centerY + y2 * this.scale;

    if (mouse.active && !camera.dragging) {
      const mdx = this.sx - mouse.x;
      const mdy = this.sy - mouse.y;
      const distSq = mdx * mdx + mdy * mdy;
      if (distSq < mouse.radius * mouse.radius && distSq > 0.5) {
        const dist = Math.sqrt(distSq);
        const dir = attractMode ? -0.68 : 1;
        const force = ((mouse.radius - dist) / mouse.radius) * 8.5 * dir;
        const inv = 1 / dist;
        this.vx += mdx * inv * force;
        this.vy += mdy * inv * force;
        this.vz += (Math.random() - 0.5) * Math.abs(force) * 0.7;
      }
    }

    this.phase += this.speed;
  }

  draw() {
    if (this.scale <= 0.05) return;

    const twinkle = pulseEnabled ? 0.72 + 0.28 * Math.sin(this.phase) : 0.94;
    const depthAlpha = Math.max(0.24, Math.min(1, 0.8 + this.rz / -280));
    const alpha = twinkle * depthAlpha;

    // Estela luminosa en movimientos rápidos
    if (this.prevSx !== null) {
      const moveX = this.sx - this.prevSx;
      const moveY = this.sy - this.prevSy;
      const speedSq = moveX * moveX + moveY * moveY;
      if (speedSq > 20 && speedSq < 4200) {
        ctx.globalAlpha = alpha * 0.25;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.7, this.size * this.scale * 0.2);
        ctx.beginPath();
        ctx.moveTo(this.prevSx, this.prevSy);
        ctx.lineTo(this.sx, this.sy);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = alpha;
    const drawSize = this.size * this.scale;
    const half = drawSize * 0.5;
    ctx.drawImage(this.sprite, this.sx - half, this.sy - half, drawSize, drawSize);
  }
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

// Generador volumétrico: combina relleno interior macizo + capa exterior luminosa
function addVolumetricEllipsoid(
  cx, cy, cz, rx, ry, rz,
  count, outerColors, innerColors,
  sizeRange, glow = false, shellRatio = 0.52, tag = 'body'
) {
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2.0 * Math.random() - 1.0);
    const isShell = Math.random() < shellRatio;

    // Relleno uniforme por todo el volumen (cbrt) o superficie con grosor de pelaje
    const r = isShell
      ? 0.86 + Math.random() * 0.16
      : Math.cbrt(Math.random()) * 0.88;

    const x = cx + r * rx * Math.sin(phi) * Math.cos(theta);
    const y = cy + r * ry * Math.sin(phi) * Math.sin(theta);
    const z = cz + r * rz * Math.cos(phi);

    const palette = isShell || !innerColors ? outerColors : innerColors;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const size = (sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0])) * (isShell ? 1 : 1.15);
    particles.push(new Particle3D(x, y, z, color, size, isShell ? glow : false, tag));
  }
}

function addVolumetricLimb(
  x1, y1, z1, x2, y2, z2, r1, r2,
  count, outerColors, innerColors,
  sizeRange, glow = false, tag = 'body', legPhase = 0
) {
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const ang = Math.random() * Math.PI * 2;
    const radius = r1 + (r2 - r1) * t;
    const isShell = Math.random() < 0.55;
    const rad = (isShell ? 0.78 + 0.24 * Math.random() : Math.sqrt(Math.random()) * 0.82) * radius;

    const x = x1 + (x2 - x1) * t + Math.cos(ang) * rad;
    const y = y1 + (y2 - y1) * t;
    const z = z1 + (z2 - z1) * t + Math.sin(ang) * rad;

    const palette = isShell || !innerColors ? outerColors : innerColors;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const size = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
    particles.push(new Particle3D(x, y, z, color, size, isShell ? glow : false, tag, legPhase));
  }
}

function addAntlerBranch(points, baseRadius, countPerSeg, colors) {
  for (let s = 0; s < points.length - 1; s++) {
    const [x1, y1, z1] = points[s];
    const [x2, y2, z2] = points[s + 1];
    const rStart = baseRadius * (1 - s * 0.2);
    const rEnd = baseRadius * (1 - (s + 1) * 0.2);
    addVolumetricLimb(x1, y1, z1, x2, y2, z2, rStart, rEnd, countPerSeg, colors, colors, [1.5, 2.7], true);
  }
}

function buildReindeer() {
  particles = [];
  const pal = THEMES[currentTheme];
  const s = Math.min(width, height) / 740;

  // 1. TORSO VOLUMÉTRICO DENSO (núcleo macizo + pelaje + pecho + ancas + lomo)
  // Cuerpo central
  addVolumetricEllipsoid(0, 72 * s, -22 * s, 48 * s, 46 * s, 76 * s, 1150, pal.fur, pal.coreFur, [1.5, 2.5], false, 0.48);
  // Pecho delantero musculoso y esponjoso
  addVolumetricEllipsoid(0, 68 * s, 32 * s, 40 * s, 42 * s, 36 * s, 420, pal.belly, pal.fur, [1.5, 2.6], true, 0.55);
  // Ancas traseras redondeadas
  addVolumetricEllipsoid(0, 66 * s, -72 * s, 42 * s, 40 * s, 34 * s, 380, pal.fur, pal.coreFur, [1.5, 2.4], false, 0.5);
  // Vientre claro
  addVolumetricEllipsoid(0, 96 * s, -16 * s, 34 * s, 22 * s, 58 * s, 320, pal.belly, pal.fur, [1.4, 2.2], false, 0.55);
  // Cola esponjosa levantada
  addVolumetricEllipsoid(0, 44 * s, -100 * s, 15 * s, 18 * s, 17 * s, 140, pal.muzzle, pal.belly, [1.5, 2.6], true, 0.65);

  // 2. CUATRO PATAS ARTICULADAS CON MUSLOS, CANILLAS Y PEZUÑAS
  const legs = [
    // [xTop, yTop, zTop, xKnee, yKnee, zKnee, xHoof, yHoof, zHoof, phase]
    [-25 * s, 96 * s, 24 * s, -26 * s, 140 * s, 30 * s, -26 * s, 182 * s, 26 * s, 0],
    [25 * s, 96 * s, 24 * s, 26 * s, 140 * s, 30 * s, 26 * s, 182 * s, 26 * s, Math.PI],
    [-26 * s, 94 * s, -64 * s, -29 * s, 140 * s, -74 * s, -27 * s, 182 * s, -66 * s, Math.PI],
    [26 * s, 94 * s, -64 * s, 29 * s, 140 * s, -74 * s, 27 * s, 182 * s, -66 * s, 0],
  ];
  for (const [x1, y1, z1, xk, yk, zk, x2, y2, z2, ph] of legs) {
    // Parte superior (muslo/hombro)
    addVolumetricLimb(x1, y1, z1, xk, yk, zk, 15 * s, 10 * s, 130, pal.fur, pal.coreFur, [1.4, 2.2], false, 'leg', ph);
    // Parte inferior (caña)
    addVolumetricLimb(xk, yk, zk, x2, y2, z2, 9.5 * s, 7 * s, 110, pal.fur, pal.coreFur, [1.3, 2.1], false, 'leg', ph);
    // Pezuña sólida
    addVolumetricEllipsoid(x2, y2 + 5 * s, z2 + 3 * s, 9 * s, 7 * s, 11 * s, 65, pal.hoof, pal.hoof, [1.3, 2.1], false, 0.7, 'leg');
  }

  // 3. CUELLO ERGUIDO Y COLLAR FESTIVO CON CASCABEL 3D
  addVolumetricLimb(0, 48 * s, 34 * s, 0, -16 * s, 48 * s, 36 * s, 27 * s, 520, pal.fur, pal.coreFur, [1.5, 2.4], false);
  // Collar rojo/neón grueso
  addVolumetricEllipsoid(0, 22 * s, 43 * s, 36 * s, 9 * s, 36 * s, 240, pal.collar, pal.collar, [1.7, 2.8], true, 0.78);
  // Cascabel dorado brillante con halo
  addVolumetricEllipsoid(0, 38 * s, 77 * s, 12 * s, 12 * s, 12 * s, 120, pal.bell, pal.bell, [1.9, 3.3], true, 0.7);

  // 4. CABEZA ESCULPIDA, OREJAS Y MEJILLAS
  addVolumetricEllipsoid(0, -50 * s, 53 * s, 48 * s, 52 * s, 46 * s, 1050, pal.fur, pal.coreFur, [1.5, 2.6], false, 0.52);
  // Frente y mejillas suaves
  addVolumetricEllipsoid(-24 * s, -36 * s, 74 * s, 18 * s, 16 * s, 16 * s, 95, pal.belly, pal.fur, [1.4, 2.2], true, 0.6);
  addVolumetricEllipsoid(24 * s, -36 * s, 74 * s, 18 * s, 16 * s, 16 * s, 95, pal.belly, pal.fur, [1.4, 2.2], true, 0.6);

  // Orejas expresivas con interior iluminado
  for (const side of [-1, 1]) {
    addVolumetricEllipsoid(side * 55 * s, -78 * s, 42 * s, 25 * s, 11 * s, 10 * s, 110, pal.fur, pal.coreFur, [1.4, 2.2], false, 0.65);
    addVolumetricEllipsoid(side * 55 * s, -78 * s, 46 * s, 16 * s, 6 * s, 5 * s, 55, pal.muzzle, pal.muzzle, [1.4, 2.1], true, 0.7);
  }

  // 5. HOCICO CREMOSO Y NARIZ DE RUDOLPH ULTRA-BRILLANTE
  addVolumetricEllipsoid(0, -24 * s, 88 * s, 30 * s, 21 * s, 24 * s, 390, pal.muzzle, pal.belly, [1.5, 2.5], true, 0.55);
  addVolumetricEllipsoid(0, -31 * s, 110 * s, 14.5 * s, 11.5 * s, 12.5 * s, 220, pal.nose, pal.nose, [2.0, 3.6], true, 0.6);
  noseAnchor = { x: 0, y: -31 * s, z: 112 * s };

  // 6. OJOS EXPRESIVOS Y CEJAS
  for (const side of [-1, 1]) {
    addVolumetricEllipsoid(side * 21 * s, -57 * s, 90 * s, 6.5 * s, 8.5 * s, 5.5 * s, 55, ['#ffffff', '#e0f7ff'], ['#ffffff'], [1.7, 2.8], true, 0.7);
    addVolumetricEllipsoid(side * 21 * s, -71 * s, 87 * s, 11 * s, 3.5 * s, 4 * s, 32, pal.muzzle, pal.muzzle, [1.4, 2.1], true, 0.7);
  }

  // 7. CORNAMENTA MAJESTUOSA DE 4 PUNTAS POR LADO
  for (const side of [-1, 1]) {
    // Tronco principal
    addAntlerBranch(
      [
        [side * 18 * s, -94 * s, 46 * s],
        [side * 35 * s, -138 * s, 40 * s],
        [side * 48 * s, -184 * s, 31 * s],
        [side * 38 * s, -220 * s, 22 * s],
      ],
      6.2 * s,
      85,
      pal.antler
    );
    // Punta frontal baja
    addAntlerBranch(
      [
        [side * 27 * s, -118 * s, 43 * s],
        [side * 44 * s, -132 * s, 70 * s],
        [side * 34 * s, -152 * s, 86 * s],
      ],
      4.5 * s,
      55,
      pal.antler
    );
    // Punta lateral media
    addAntlerBranch(
      [
        [side * 38 * s, -150 * s, 37 * s],
        [side * 72 * s, -168 * s, 33 * s],
        [side * 86 * s, -194 * s, 26 * s],
      ],
      4.3 * s,
      55,
      pal.antler
    );
    // Punta trasera alta
    addAntlerBranch(
      [
        [side * 45 * s, -174 * s, 33 * s],
        [side * 62 * s, -202 * s, 16 * s],
      ],
      3.6 * s,
      42,
      pal.antler
    );
  }

  // 8. PLATAFORMA DE ENERGÍA Y ONDAS CONCÉNTRICAS EN EL SUELO
  const groundCount = 680;
  for (let i = 0; i < groundCount; i++) {
    const ring = i % 4;
    const radius = (85 + ring * 34 + Math.random() * 10) * s;
    const angle = (i / groundCount) * Math.PI * 2 * 5 + Math.random() * 0.25;
    const gx = Math.cos(angle) * radius;
    const gz = Math.sin(angle) * radius - 18 * s;
    const gy = 192 * s;
    const color = pal.ground[i % pal.ground.length];
    particles.push(new Particle3D(gx, gy, gz, color, 1.55, true, 'ground'));
  }

  // 9. ESPIRAL DE POLVO ESTELAR FLOTANDO ALREDEDOR DEL RENO
  const magicCount = 260;
  for (let i = 0; i < magicCount; i++) {
    const t = i / magicCount;
    const angle = t * Math.PI * 6;
    const radius = (115 + Math.sin(t * Math.PI) * 55 + (Math.random() - 0.5) * 30) * s;
    const mx = Math.cos(angle) * radius;
    const mz = Math.sin(angle) * radius - 15 * s;
    const my = (175 - t * 380) * s;
    const color = pal.magic[i % pal.magic.length];
    particles.push(new Particle3D(mx, my, mz, color, 1.7 + Math.random() * 1.1, true, 'magic'));
  }

  statParticles.textContent = `${particles.length.toLocaleString('es-ES')} PTS`;
}

function buildSnow() {
  snowParticles = [];
  const pal = THEMES[currentTheme];
  const snowSprite = getSprite(pal.snow, true);
  const count = Math.min(180, Math.floor((width * height) / 9500));
  for (let i = 0; i < count; i++) {
    snowParticles.push(new SnowFlake(snowSprite));
  }
}

function scatterParticles() {
  for (const pt of particles) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const force = (pt.tag === 'ground' ? 9 : 18) + Math.random() * 28;
    pt.vx += Math.sin(phi) * Math.cos(theta) * force;
    pt.vy += Math.sin(phi) * Math.sin(theta) * force;
    pt.vz += Math.cos(phi) * force;
  }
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
  buildSnow();
}

function animate(now) {
  frameCount++;
  if (now - lastFrameTime >= 500) {
    const fps = Math.round((frameCount * 1000) / (now - lastFrameTime));
    statFps.textContent = `${fps} FPS`;
    frameCount = 0;
    lastFrameTime = now;
  }

  const pal = THEMES[currentTheme];
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  time += 0.022;

  if (!camera.dragging) {
    camera.rotY += camera.velY;
    camera.rotX += camera.velX;
    camera.velY *= 0.93;
    camera.velX *= 0.93;

    if (autoRotate && Math.abs(camera.velY) < 0.002) {
      camera.rotY += 0.0085;
    }
  }
  camera.rotX = Math.max(-0.65, Math.min(0.65, camera.rotX));
  camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

  const wobbleX = camera.rotX + Math.sin(time * 0.55) * 0.035;
  const floatY = Math.cos(time * 1.1) * 6.5;

  const cosY = Math.cos(camera.rotY);
  const sinY = Math.sin(camera.rotY);
  const cosX = Math.cos(wobbleX);
  const sinX = Math.sin(wobbleX);

  const fov = 620 * camera.zoom;
  const centerX = width / 2;
  const centerY = height / 2 - 12;

  // Renderizado aditivo global (nieve + 7.500 partículas 3D)
  ctx.globalCompositeOperation = 'lighter';

  if (snowEnabled) {
    for (let i = 0; i < snowParticles.length; i++) {
      snowParticles[i].update();
      snowParticles[i].draw();
    }
  }

  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    pt.update(cosY, sinY, cosX, sinX, floatY, fov, centerX, centerY, time);
    pt.draw();
  }

  // Destello óptico volumétrico en la nariz de Rudolph
  const nx1 = noseAnchor.x * cosY - noseAnchor.z * sinY;
  const nz1 = noseAnchor.z * cosY + noseAnchor.x * sinY;
  const ny2 = (noseAnchor.y + floatY) * cosX - nz1 * sinX;
  const nz2 = nz1 * cosX + (noseAnchor.y + floatY) * sinX;
  const nDepth = fov + nz2;

  if (nDepth > 20 && nz2 < 55) {
    const nScale = fov / nDepth;
    const nsx = centerX + nx1 * nScale;
    const nsy = centerY + ny2 * nScale;
    const pulseR = (pulseEnabled ? 54 + Math.sin(time * 3.2) * 12 : 52) * nScale;

    const flare = ctx.createRadialGradient(nsx, nsy, 0, nsx, nsy, pulseR);
    flare.addColorStop(0, '#ffffff');
    flare.addColorStop(0.22, pal.noseFlare);
    flare.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(nsx, nsy, pulseR, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(animate);
}

// Eventos de cámara orbital y ratón
canvas.addEventListener('mousedown', (e) => {
  camera.dragging = true;
  camera.lastX = e.clientX;
  camera.lastY = e.clientY;
});

window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;

  if (camera.dragging) {
    const dx = e.clientX - camera.lastX;
    const dy = e.clientY - camera.lastY;
    camera.velY = dx * 0.0065;
    camera.velX = dy * 0.005;
    camera.rotY += camera.velY;
    camera.rotX += camera.velX;
    camera.lastX = e.clientX;
    camera.lastY = e.clientY;
  }
});

window.addEventListener('mouseup', () => {
  camera.dragging = false;
});

canvas.addEventListener('mouseleave', () => {
  mouse.active = false;
});

canvas.addEventListener('dblclick', scatterParticles);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    camera.targetZoom -= e.deltaY * 0.0008;
    camera.targetZoom = Math.max(0.55, Math.min(1.9, camera.targetZoom));
  },
  { passive: false }
);

canvas.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length === 1) {
      camera.dragging = true;
      camera.lastX = e.touches[0].clientX;
      camera.lastY = e.touches[0].clientY;
      mouse.x = e.touches[0].clientX;
      mouse.y = e.touches[0].clientY;
      mouse.active = true;
    }
  },
  { passive: true }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length === 1 && camera.dragging) {
      const tx = e.touches[0].clientX;
      const ty = e.touches[0].clientY;
      const dx = tx - camera.lastX;
      const dy = ty - camera.lastY;
      camera.velY = dx * 0.0075;
      camera.velX = dy * 0.006;
      camera.rotY += camera.velY;
      camera.rotX += camera.velX;
      camera.lastX = tx;
      camera.lastY = ty;
      mouse.x = tx;
      mouse.y = ty;
    }
  },
  { passive: true }
);

canvas.addEventListener('touchend', () => {
  camera.dragging = false;
  mouse.active = false;
});

btnRotate.addEventListener('click', () => {
  autoRotate = !autoRotate;
  btnRotate.classList.toggle('active', autoRotate);
});

btnScatter.addEventListener('click', scatterParticles);

btnMagnet.addEventListener('click', () => {
  attractMode = !attractMode;
  btnMagnet.classList.toggle('active', attractMode);
  magnetLabel.textContent = attractMode ? 'Atraer' : 'Repeler';
});

btnSnow.addEventListener('click', () => {
  snowEnabled = !snowEnabled;
  btnSnow.classList.toggle('active', snowEnabled);
});

btnPulse.addEventListener('click', () => {
  pulseEnabled = !pulseEnabled;
  btnPulse.classList.toggle('active', pulseEnabled);
});

btnReset.addEventListener('click', () => {
  camera.rotY = -0.42;
  camera.rotX = 0.14;
  camera.velY = 0;
  camera.velX = 0;
  camera.targetZoom = 1.05;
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