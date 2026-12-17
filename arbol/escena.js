/*
 * Motor 3D de particulas para Arbol de Navidad (8 niveles)
 * Desarrollo Web en Entorno Cliente - Nivel DAW2
 */

var TIERS = 8;

var canvas = null;
var ctx = null;

var btnTurbo = null;
var btnScatter = null;
var btnMagnet = null;
var magnetLabel = null;
var btnRotate = null;
var btnReset = null;
var ambientGlow = null;
var statParticles = null;
var statState = null;
var statFps = null;

var ancho = 1280;
var alto = 720;

// Estado de la escena e interaccion
var autoRotar = true;
var modoAtraer = false;
var modoTurbo = false;
var temaActual = "navidad";

var camara = {
    rotY: -0.55,
    rotX: 0.14,
    velY: 0,
    velX: 0,
    zoom: 1.0,
    zoomObjetivo: 1.0,
    temblor: 0,
    arrastrando: false,
    ultimoX: 0,
    ultimoY: 0
};

var tiempo = 0;
var ultimoFrameMs = 0;
var ultimoFpsMs = 0;
var contadorFrames = 0;
var temporizadorAnimacion = null;

var raton = {
    x: -9999,
    y: -9999,
    normX: 0,
    normY: 0,
    radio: 130,
    activo: false
};

var particulas = [];
var gruposColor = {};
var listaColores = [];
var coposNieve = [];
var ondasExpansivas = [];
var anclaEstrella = { x: 0, y: 0, z: 0 };
var unidadEscala = 1;

// Paletas de color estilo mate / neon
var TEMAS = {
    navidad: {
        bg: "#030b08",
        accent: "#1ed17e",
        accentGlow: "rgba(30, 209, 126, 0.28)",
        lineColor: "rgba(30, 209, 126, ",
        glowCss: "radial-gradient(circle, rgba(30, 209, 126, 0.14) 0%, rgba(0, 120, 80, 0.05) 45%, transparent 70%)",
        hojasInt: ["#062414", "#0a3820"],
        hojasExt: ["#126338", "#1b8a4e", "#27b366"],
        nieveRamas: ["#d8f0ff", "#a7d8c9"],
        tronco: ["#4d2814", "#6e3b1e", "#8a4d28"],
        guirnalda: ["#e8c454", "#fff0b3"],
        luces: ["#ff3b52", "#ffd65c", "#38d6ff", "#ff5cb8", "#fff4d2"],
        estrella: ["#ffd65c", "#fff3b8"],
        starFlare: "rgba(255, 214, 92, 0.48)",
        suelo: ["#1f945d", "#cfa63a", "#28b372"],
        magia: ["#ffd65c", "#28b372"],
        nieve: "#a3c9b7"
    },
    aurora: {
        bg: "#030812",
        accent: "#38d6e8",
        accentGlow: "rgba(56, 214, 232, 0.28)",
        lineColor: "rgba(56, 214, 232, ",
        glowCss: "radial-gradient(circle, rgba(56, 214, 232, 0.13) 0%, rgba(90, 70, 190, 0.05) 45%, transparent 70%)",
        hojasInt: ["#0c2238", "#133454"],
        hojasExt: ["#206396", "#2b86bf", "#3aa8d4"],
        nieveRamas: ["#e0f2f7", "#b4dedb"],
        tronco: ["#1b2c42", "#263f5c"],
        guirnalda: ["#b8e8df", "#78c9ba"],
        luces: ["#38d6e8", "#e8438a", "#b8e8df", "#7a66ff", "#ffffff"],
        estrella: ["#e8fbff", "#78e3f5"],
        starFlare: "rgba(56, 214, 232, 0.48)",
        suelo: ["#2b86bf", "#5a1c8c", "#38d6e8"],
        magia: ["#78c9ba", "#38d6e8"],
        nieve: "#95bcc9"
    },
    fuego: {
        bg: "#050812",
        accent: "#e8772e",
        accentGlow: "rgba(232, 119, 46, 0.28)",
        lineColor: "rgba(232, 140, 75, ",
        glowCss: "radial-gradient(circle, rgba(232, 119, 46, 0.14) 0%, rgba(200, 40, 65, 0.05) 45%, transparent 70%)",
        hojasInt: ["#3b1607", "#59220b"],
        hojasExt: ["#914217", "#b55720", "#d46f2b"],
        nieveRamas: ["#eadbce", "#decab6"],
        tronco: ["#211916", "#3b2820"],
        guirnalda: ["#e8c454", "#d9ad2b"],
        luces: ["#f02b48", "#ffd166", "#ff8c2b", "#fff2e0", "#d91a38"],
        estrella: ["#ffd65c", "#fff0c2"],
        starFlare: "rgba(232, 119, 46, 0.48)",
        suelo: ["#c96828", "#8f4419", "#a6384a"],
        magia: ["#d99b43", "#c96828"],
        nieve: "#9db1cf"
    },
    cyber: {
        bg: "#080310",
        accent: "#e03a8c",
        accentGlow: "rgba(224, 58, 140, 0.28)",
        lineColor: "rgba(224, 58, 140, ",
        glowCss: "radial-gradient(circle, rgba(224, 58, 140, 0.14) 0%, rgba(0, 180, 170, 0.05) 45%, transparent 70%)",
        hojasInt: ["#240a36", "#380f54"],
        hojasExt: ["#70248f", "#a62660", "#cc3578"],
        nieveRamas: ["#ebd8de", "#38bdb0"],
        tronco: ["#1c072b", "#2c0d45"],
        guirnalda: ["#38bdb0", "#c9b33a"],
        luces: ["#29cfc0", "#e03a8c", "#ffd65c", "#8f4fff", "#ffffff"],
        estrella: ["#29cfc0", "#e8fffc"],
        starFlare: "rgba(41, 207, 192, 0.48)",
        suelo: ["#cc3578", "#18b8a8", "#c9a928"],
        magia: ["#38bdb0", "#e03a8c"],
        nieve: "#bfa6c9"
    }
};

// Formula escalonada de los 8 pisos del arbol
function tier(t) {
    var u = (t * TIERS) % 1;
    return 1.3 * (1 - t * 0.87) * (0.55 + 0.45 * Math.pow(1 - u, 0.8));
}

// ---------- Constructores (Tema 4) ----------

function Particula3D(x, y, z, color, tamano, tipo, alturaNorm) {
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
    this.tamano = tamano;
    this.tipo = tipo;
    this.alturaNorm = alturaNorm;

    this.anguloOrbita = Math.atan2(z, x);
    this.radioOrbita = Math.sqrt(x * x + z * z);
    this.velOrbita = (0.012 + Math.random() * 0.01) * (Math.random() < 0.5 ? 1 : -1);
    this.fase = Math.random() * Math.PI * 2;

    this.sx = 0;
    this.sy = 0;
    this.escala = 1;
    this.visible = true;
}

function CopoNieve(x, y, tamano, vy, vx, fase) {
    this.x = x;
    this.y = y;
    this.tamano = tamano;
    this.vy = vy;
    this.vx = vx;
    this.fase = fase;
}

function OndaExpansiva(x, y, radioMax, alpha) {
    this.x = x;
    this.y = y;
    this.radio = 10;
    this.radioMax = radioMax;
    this.alpha = alpha;
}

// ---------- Utilidades ----------

function formatearMiles(numero) {
    var texto = String(Math.floor(numero));
    var resultado = "";
    var contador = 0;
    var i;

    for (i = texto.length - 1; i >= 0; i--) {
        if (contador > 0 && contador % 3 === 0) {
            resultado = "." + resultado;
        }
        resultado = texto.charAt(i) + resultado;
        contador++;
    }
    return resultado;
}

function colorAleatorio(paleta) {
    var idx = Math.floor(Math.random() * paleta.length);
    return paleta[idx];
}

function agregarParticula(pt) {
    particulas.push(pt);
    if (!gruposColor[pt.color]) {
        gruposColor[pt.color] = [];
        listaColores.push(pt.color);
    }
    gruposColor[pt.color].push(pt);
}

// ---------- Construccion del Arbol 3D de particulas ----------

function construirArbol() {
    var pal = TEMAS[temaActual];
    var s = Math.min(ancho, alto) / 720;
    var i;
    var t;
    var u;
    var rMax;
    var r;
    var a;
    var x;
    var y;
    var z;
    var color;
    var ang;
    var radio;
    var anillo;

    unidadEscala = s;
    particulas = [];
    gruposColor = {};
    listaColores = [];

    // 1. Copa escalonada de 8 pisos (2.900 particulas)
    for (i = 0; i < 2900; i++) {
        t = Math.random() * 0.996;
        u = (t * TIERS) % 1;
        rMax = tier(t) * 125 * s;
        a = Math.random() * Math.PI * 2;
        y = (135 - t * 330) * s;

        if (i < 930) {
            // Nucleo interior oscuro para dar volumen 3D
            r = rMax * Math.sqrt(Math.random()) * 0.72;
            color = colorAleatorio(pal.hojasInt);
            agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 2.5, "arbol", t));
        } else if (i < 2440) {
            // Carcasa exterior en 3 tonos de hoja
            r = rMax * (0.68 + 0.34 * Math.random());
            color = colorAleatorio(pal.hojasExt);
            agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 2.6, "arbol", t));
        } else {
            // Bordes nevados en las faldas de los 8 pisos
            if (u > 0.32 && Math.random() < 0.65) {
                t = (Math.floor(t * TIERS) + Math.random() * 0.24) / TIERS;
                if (t > 0.99) {
                    t = 0.99;
                }
                rMax = tier(t) * 125 * s;
                y = (135 - t * 330) * s;
            }
            r = rMax * (0.82 + 0.20 * Math.random());
            color = colorAleatorio(pal.nieveRamas);
            agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 2.4, "arbol", t));
        }
    }

    // 2. Tronco cilindrico volumetrico (260 particulas)
    for (i = 0; i < 260; i++) {
        t = Math.random();
        a = Math.random() * Math.PI * 2;
        r = (0.35 + 0.65 * Math.random()) * 23 * s;
        y = (128 + t * 58) * s;
        color = colorAleatorio(pal.tronco);
        agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 2.6, "arbol", 0));
    }

    // 3. Guirnalda doble en espiral (380 particulas)
    for (i = 0; i < 380; i++) {
        t = (i % 190) / 190;
        if (t > 0.985) {
            t = 0.985;
        }
        a = t * Math.PI * 2 * 5.5 + (i >= 190 ? Math.PI : 0);
        r = tier(t) * 127 * s;
        y = (135 - t * 330) * s;
        color = pal.guirnalda[i % pal.guirnalda.length];
        agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 2.5, "arbol", t));
    }

    // 4. Luces LED titilantes en superficie exterior (420 particulas)
    for (i = 0; i < 420; i++) {
        t = 0.03 + Math.random() * 0.94;
        a = Math.random() * Math.PI * 2;
        r = tier(t) * (0.84 + Math.random() * 0.20) * 125 * s;
        y = (135 - t * 330) * s;
        color = pal.luces[i % pal.luces.length];
        agregarParticula(new Particula3D(r * Math.cos(a), y, r * Math.sin(a), color, 3.2, "luz", t));
    }

    // 5. Estrella 3D facetada de 5 puntas en la cima (220 particulas)
    var centroEstrellaY = -216 * s;
    var radioExtEst = 34 * s;
    var radioIntEst = 14 * s;
    var vertices = [];
    var idxVert;
    var v1;
    var v2;
    var mix;
    var dzEst;

    for (i = 0; i < 10; i++) {
        ang = -Math.PI / 2 + (i * Math.PI) / 5;
        radio = (i % 2 === 0) ? radioExtEst : radioIntEst;
        vertices.push({
            x: Math.cos(ang) * radio,
            y: Math.sin(ang) * radio
        });
    }

    for (i = 0; i < 220; i++) {
        idxVert = i % 10;
        v1 = vertices[idxVert];
        v2 = vertices[(idxVert + 1) % 10];
        mix = Math.random();

        if (i < 130) {
            // Relleno hacia el centro facetado en Z
            r = Math.pow(Math.random(), 0.7);
            x = (v1.x + (v2.x - v1.x) * mix) * r;
            y = centroEstrellaY + (v1.y + (v2.y - v1.y) * mix) * r;
            dzEst = (1 - r) * 11 * s * (Math.random() < 0.5 ? 1 : -1);
        } else {
            // Aristas exteriores definidas de la estrella
            x = v1.x + (v2.x - v1.x) * mix;
            y = centroEstrellaY + (v1.y + (v2.y - v1.y) * mix);
            dzEst = (Math.random() - 0.5) * 4 * s;
        }
        color = colorAleatorio(pal.estrella);
        agregarParticula(new Particula3D(x, y, dzEst, color, 2.7, "estrella", 1));
    }
    anclaEstrella = { x: 0, y: centroEstrellaY, z: 0 };

    // 6. Anillos de suelo ondulantes (420 particulas)
    for (i = 0; i < 420; i++) {
        anillo = i % 4;
        radio = (85 + anillo * 38 + Math.random() * 8) * s;
        ang = (i / 420) * Math.PI * 2 * 5;
        color = pal.suelo[i % pal.suelo.length];
        agregarParticula(new Particula3D(
            Math.cos(ang) * radio,
            192 * s,
            Math.sin(ang) * radio,
            color,
            2.2,
            "suelo",
            0
        ));
    }

    // 7. Espiral magica orbitando (140 particulas)
    for (i = 0; i < 140; i++) {
        t = i / 140;
        ang = t * Math.PI * 7.5;
        radio = (150 * (1 - t * 0.72) + Math.sin(t * Math.PI) * 34) * s;
        y = (185 - t * 405) * s;
        color = pal.magia[i % pal.magia.length];
        agregarParticula(new Particula3D(
            Math.cos(ang) * radio,
            y,
            Math.sin(ang) * radio,
            color,
            2.5,
            "magia",
            t
        ));
    }

    if (statParticles) {
        statParticles.textContent = formatearMiles(particulas.length);
    }
}

function construirNieve() {
    var i;
    coposNieve = [];
    for (i = 0; i < 95; i++) {
        coposNieve.push(new CopoNieve(
            Math.random() * ancho,
            Math.random() * alto,
            1.5 + Math.random() * 2.2,
            0.7 + Math.random() * 1.4,
            (Math.random() - 0.5) * 0.5,
            Math.random() * Math.PI * 2
        ));
    }
}

// ---------- Interaccion y temas ----------

function lanzarOnda(cx, cy) {
    var xCentro = (typeof cx === "number") ? cx : (ancho * 0.5);
    var yCentro = (typeof cy === "number") ? cy : (alto * 0.5);
    var radioMax = Math.max(ancho, alto) * 0.55;
    var i;
    var pt;
    var fuerza;

    camara.temblor = 8;
    ondasExpansivas.push(new OndaExpansiva(xCentro, yCentro, radioMax, 0.65));

    for (i = 0; i < particulas.length; i++) {
        pt = particulas[i];
        fuerza = (pt.tipo === "suelo" ? 8 : 16) + Math.random() * 20;
        pt.vx += (Math.random() - 0.5) * fuerza * 2;
        pt.vy += (Math.random() - 0.5) * fuerza * 2;
        pt.vz += (Math.random() - 0.5) * fuerza * 2;
    }
}

function alternarTurbo() {
    modoTurbo = !modoTurbo;
    if (btnTurbo) {
        btnTurbo.className = modoTurbo ? "btn btn-special active" : "btn btn-special";
    }
    if (statState) {
        statState.textContent = modoTurbo ? "TURBO" : "CONTINUO";
    }
    if (modoTurbo) {
        camara.temblor = 5;
    }
}

function aplicarTema(claveTema) {
    var pal;
    var puntosTema;
    var i;
    var temaDot;

    if (!TEMAS[claveTema]) {
        return;
    }
    temaActual = claveTema;
    pal = TEMAS[claveTema];

    if (document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
        document.documentElement.style.setProperty("--accent", pal.accent);
        document.documentElement.style.setProperty("--accent-glow", pal.accentGlow);
    }
    if (ambientGlow) {
        ambientGlow.style.background = pal.glowCss;
    }

    if (document.querySelectorAll) {
        puntosTema = document.querySelectorAll(".theme-dot");
        for (i = 0; i < puntosTema.length; i++) {
            temaDot = puntosTema[i].getAttribute("data-theme");
            puntosTema[i].className = (temaDot === claveTema) ? "theme-dot active" : "theme-dot";
        }
    }

    construirArbol();
}

function redimensionarCanvas() {
    ancho = window.innerWidth || 1280;
    alto = window.innerHeight || 720;
    if (canvas) {
        canvas.width = ancho;
        canvas.height = alto;
    }
}

// ---------- Bucle de animacion continua ----------

function actualizarEscena(ahoraOpcional) {
    var ahora = ahoraOpcional || new Date().getTime();
    var dt = (ahora - ultimoFrameMs) / 1000;
    if (dt <= 0 || dt > 0.1) {
        dt = 0.016;
    }
    ultimoFrameMs = ahora;

    contadorFrames++;
    if (ahora - ultimoFpsMs >= 500) {
        if (statFps) {
            statFps.textContent = String(Math.round((contadorFrames * 1000) / (ahora - ultimoFpsMs)));
        }
        contadorFrames = 0;
        ultimoFpsMs = ahora;
    }

    var pal = TEMAS[temaActual];
    var velMult = modoTurbo ? 2.0 : 1.0;
    tiempo += 0.026 * velMult;

    if (!ctx) {
        return;
    }

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, ancho, alto);

    if (!camara.arrastrando) {
        camara.rotY += camara.velY;
        camara.rotX += camara.velX;
        camara.velY *= 0.92;
        camara.velX *= 0.92;
        if (autoRotar && Math.abs(camara.velY) < 0.002) {
            camara.rotY += 0.008 * velMult;
        }
    }

    if (camara.rotX < -0.65) {
        camara.rotX = -0.65;
    } else if (camara.rotX > 0.65) {
        camara.rotX = 0.65;
    }
    camara.zoom += (camara.zoomObjetivo - camara.zoom) * 0.1;

    var temblorX = 0;
    var temblorY = 0;
    if (camara.temblor > 0.1) {
        temblorX = (Math.random() - 0.5) * camara.temblor;
        temblorY = (Math.random() - 0.5) * camara.temblor;
        camara.temblor *= 0.86;
    }

    var cosY = Math.cos(camara.rotY);
    var sinY = Math.sin(camara.rotY);
    var cosX = Math.cos(camara.rotX);
    var sinX = Math.sin(camara.rotX);
    var fov = 600 * camara.zoom;
    var centroX = ancho * 0.5 + temblorX;
    var centroY = alto * 0.5 + temblorY;
    var floatY = Math.sin(tiempo * 1.8) * (modoTurbo ? 8 : 4) * unidadEscala;

    var i;
    var j;
    var sf;

    // 1. Nieve continua
    ctx.fillStyle = pal.nieve;
    for (i = 0; i < coposNieve.length; i++) {
        sf = coposNieve[i];
        sf.y += sf.vy * (modoTurbo ? 3.2 : 1.0);
        sf.x += sf.vx + Math.sin(tiempo + sf.fase) * 0.35;
        if (sf.y > alto) {
            sf.y = -4;
            sf.x = Math.random() * ancho;
        }
        if (sf.x < 0) {
            sf.x = ancho;
        } else if (sf.x > ancho) {
            sf.x = 0;
        }
        ctx.fillRect(sf.x, sf.y, sf.tamano, sf.tamano);
    }

    // 2. Actualizar fisica y proyeccion 3D de todas las particulas
    var mouseRadSq = raton.radio * raton.radio;
    var puedeRaton = raton.activo && !camara.arrastrando;
    var pt;
    var ax;
    var ay;
    var az;
    var px;
    var py;
    var pz;
    var x1;
    var z1;
    var y2;
    var z2;
    var depth;
    var sc;
    var mdx;
    var mdy;
    var dSq;
    var dist;
    var f;

    for (i = 0; i < particulas.length; i++) {
        pt = particulas[i];
        ax = pt.ox;
        ay = pt.oy;
        az = pt.oz;

        if (pt.tipo === "suelo") {
            ay += Math.sin((pt.ox * 0.05) - tiempo * 2.5) * (2.5 * unidadEscala);
        } else if (pt.tipo === "magia") {
            pt.anguloOrbita += pt.velOrbita * (modoTurbo ? 2.1 : 1.0);
            ax = Math.cos(pt.anguloOrbita) * pt.radioOrbita;
            az = Math.sin(pt.anguloOrbita) * pt.radioOrbita;
            ay = pt.oy + Math.sin(tiempo * 1.6 + pt.fase) * 18 * unidadEscala;
        } else {
            ay += floatY;
            // Suave balanceo de brisa hacia la copa
            ax += Math.sin(tiempo * 1.4 + pt.alturaNorm * 3.0) * (1.2 + pt.alturaNorm * 2.6) * unidadEscala;
            if (pt.tipo === "estrella") {
                ay += Math.sin(tiempo * 2.4) * 1.5 * unidadEscala;
            }
        }

        // Fisica de muelle amortiguado (ensamblado inicial + respuesta a ondas/raton)
        pt.vx = (pt.vx - pt.dx * 0.08) * 0.82;
        pt.vy = (pt.vy - pt.dy * 0.08) * 0.82;
        pt.vz = (pt.vz - pt.dz * 0.08) * 0.82;
        pt.dx += pt.vx;
        pt.dy += pt.vy;
        pt.dz += pt.vz;

        px = ax + pt.dx;
        py = ay + pt.dy;
        pz = az + pt.dz;

        x1 = px * cosY - pz * sinY;
        z1 = pz * cosY + px * sinY;
        y2 = py * cosX - z1 * sinX;
        z2 = z1 * cosX + py * sinX;

        depth = fov + z2;
        if (depth > 25) {
            sc = fov / depth;
            pt.sx = centroX + x1 * sc;
            pt.sy = centroY + y2 * sc;
            pt.escala = sc;
            pt.visible = true;

            if (puedeRaton) {
                mdx = pt.sx - raton.x;
                mdy = pt.sy - raton.y;
                dSq = mdx * mdx + mdy * mdy;
                if (dSq < mouseRadSq && dSq > 1) {
                    dist = Math.sqrt(dSq);
                    f = ((raton.radio - dist) / raton.radio) * (modoAtraer ? -5.5 : 7.5) / dist;
                    pt.vx += mdx * f;
                    pt.vy += mdy * f;
                }
            }
        } else {
            pt.visible = false;
        }
    }

    // 3. Pintar por lotes de color con fillRect (maxima velocidad)
    var colorActual;
    var listaGrupo;
    var sz;

    for (i = 0; i < listaColores.length; i++) {
        colorActual = listaColores[i];
        listaGrupo = gruposColor[colorActual];
        ctx.fillStyle = colorActual;

        for (j = 0; j < listaGrupo.length; j++) {
            pt = listaGrupo[j];
            if (!pt.visible) {
                continue;
            }
            if (pt.tipo === "luz") {
                sz = pt.tamano * pt.escala * (0.85 + 0.35 * Math.sin(tiempo * 3.8 + pt.fase));
            } else {
                sz = pt.tamano * pt.escala;
            }
            ctx.fillRect(pt.sx - sz * 0.5, pt.sy - sz * 0.5, sz, sz);
        }
    }

    // 4. Ondas expansivas 3D
    var sw;
    for (i = ondasExpansivas.length - 1; i >= 0; i--) {
        sw = ondasExpansivas[i];
        sw.radio += 22;
        sw.alpha *= 0.93;
        if (sw.alpha < 0.03 || sw.radio > sw.radioMax) {
            ondasExpansivas.splice(i, 1);
            continue;
        }
        ctx.strokeStyle = pal.lineColor + sw.alpha.toFixed(2) + ")";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radio, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 5. Destello radial controlado en la estrella superior
    var ex = anclaEstrella.x + Math.sin(tiempo * 1.4 + 3.0) * 3.8 * unidadEscala;
    var ey = anclaEstrella.y + floatY + Math.sin(tiempo * 2.4) * 1.5 * unidadEscala;
    var ez = anclaEstrella.z;

    var ex1 = ex * cosY - ez * sinY;
    var ez1 = ez * cosY + ex * sinY;
    var ey2 = ey * cosX - ez1 * sinX;
    var ez2 = ez1 * cosX + ey * sinX;
    var eDepth = fov + ez2;

    if (eDepth > 25) {
        var eScale = fov / eDepth;
        var esx = centroX + ex1 * eScale;
        var esy = centroY + ey2 * eScale;
        var radioPulso = (52 + Math.sin(tiempo * 3.2) * 10) * eScale;
        var flare = ctx.createRadialGradient(esx, esy, 0, esx, esy, radioPulso);
        flare.addColorStop(0, "rgba(255, 245, 210, 0.85)");
        flare.addColorStop(0.32, pal.starFlare);
        flare.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(esx, esy, radioPulso, 0, Math.PI * 2);
        ctx.fill();
    }
}

function cicloAnimacion() {
    var inicioFrame = new Date().getTime();
    actualizarEscena(inicioFrame);
    var duracion = new Date().getTime() - inicioFrame;
    var espera = 16 - duracion;
    if (espera < 8) {
        espera = 8;
    }
    temporizadorAnimacion = setTimeout(cicloAnimacion, espera);
}

// ---------- Eventos e inicializacion ----------

function registrarEventos() {
    var puntosTema;
    var i;

    canvas.addEventListener("mousedown", function (e) {
        if (e.button === 2) {
            lanzarOnda(e.clientX, e.clientY);
            return;
        }
        camara.arrastrando = true;
        camara.ultimoX = e.clientX;
        camara.ultimoY = e.clientY;
    }, false);

    canvas.addEventListener("contextmenu", function (e) {
        e.preventDefault();
    }, false);

    window.addEventListener("mousemove", function (e) {
        var dx;
        var dy;
        raton.x = e.clientX;
        raton.y = e.clientY;
        raton.normX = (e.clientX / ancho) * 2 - 1;
        raton.normY = (e.clientY / alto) * 2 - 1;
        raton.activo = true;

        if (camara.arrastrando) {
            dx = e.clientX - camara.ultimoX;
            dy = e.clientY - camara.ultimoY;
            camara.velY = dx * 0.0068;
            camara.velX = dy * 0.0052;
            camara.rotY += camara.velY;
            camara.rotX += camara.velX;
            camara.ultimoX = e.clientX;
            camara.ultimoY = e.clientY;
        }
    }, false);

    window.addEventListener("mouseup", function () {
        camara.arrastrando = false;
    }, false);

    canvas.addEventListener("mouseleave", function () {
        raton.activo = false;
        raton.normX = 0;
        raton.normY = 0;
    }, false);

    canvas.addEventListener("dblclick", function (e) {
        lanzarOnda(e.clientX, e.clientY);
    }, false);

    canvas.addEventListener("wheel", function (e) {
        e.preventDefault();
        camara.zoomObjetivo = Math.max(0.55, Math.min(1.9, camara.zoomObjetivo - e.deltaY * 0.0008));
    }, false);

    canvas.addEventListener("touchstart", function (e) {
        if (e.touches && e.touches.length === 1) {
            camara.arrastrando = true;
            camara.ultimoX = e.touches[0].clientX;
            camara.ultimoY = e.touches[0].clientY;
            raton.x = e.touches[0].clientX;
            raton.y = e.touches[0].clientY;
            raton.activo = true;
        }
    }, false);

    canvas.addEventListener("touchmove", function (e) {
        var tx;
        var ty;
        if (e.touches && e.touches.length === 1 && camara.arrastrando) {
            tx = e.touches[0].clientX;
            ty = e.touches[0].clientY;
            camara.velY = (tx - camara.ultimoX) * 0.007;
            camara.velX = (ty - camara.ultimoY) * 0.006;
            camara.rotY += camara.velY;
            camara.rotX += camara.velX;
            camara.ultimoX = tx;
            camara.ultimoY = ty;
            raton.x = tx;
            raton.y = ty;
        }
    }, false);

    canvas.addEventListener("touchend", function () {
        camara.arrastrando = false;
        raton.activo = false;
    }, false);

    window.addEventListener("keydown", function (e) {
        if (e.code === "Space" || e.keyCode === 32) {
            e.preventDefault();
            alternarTurbo();
        }
    }, false);

    if (btnTurbo) {
        btnTurbo.addEventListener("click", alternarTurbo, false);
    }

    if (btnScatter) {
        btnScatter.addEventListener("click", function () {
            lanzarOnda(ancho * 0.5, alto * 0.5);
        }, false);
    }

    if (btnMagnet) {
        btnMagnet.addEventListener("click", function () {
            modoAtraer = !modoAtraer;
            btnMagnet.className = modoAtraer ? "btn active" : "btn";
            if (magnetLabel) {
                magnetLabel.textContent = modoAtraer ? "Atraer" : "Repeler";
            }
        }, false);
    }

    if (btnRotate) {
        btnRotate.addEventListener("click", function () {
            autoRotar = !autoRotar;
            btnRotate.className = autoRotar ? "btn active" : "btn";
        }, false);
    }

    if (btnReset) {
        btnReset.addEventListener("click", function () {
            camara.rotY = -0.55;
            camara.rotX = 0.14;
            camara.velY = 0;
            camara.velX = 0;
            camara.zoomObjetivo = 1.0;
        }, false);
    }

    if (document.querySelectorAll) {
        puntosTema = document.querySelectorAll(".theme-dot");
        for (i = 0; i < puntosTema.length; i++) {
            puntosTema[i].addEventListener("click", function () {
                aplicarTema(this.getAttribute("data-theme"));
            }, false);
        }
    }

    window.addEventListener("resize", function () {
        redimensionarCanvas();
        construirArbol();
        construirNieve();
    }, false);
}

function iniciar() {
    canvas = document.getElementById("canvas");
    if (!canvas) {
        return;
    }

    ctx = canvas.getContext("2d");

    btnTurbo = document.getElementById("btn-turbo");
    btnScatter = document.getElementById("btn-scatter");
    btnMagnet = document.getElementById("btn-magnet");
    magnetLabel = document.getElementById("magnet-label");
    btnRotate = document.getElementById("btn-rotate");
    btnReset = document.getElementById("btn-reset");
    ambientGlow = document.getElementById("ambient-glow");
    statParticles = document.getElementById("stat-particles");
    statState = document.getElementById("stat-state");
    statFps = document.getElementById("stat-fps");

    redimensionarCanvas();
    construirArbol();
    construirNieve();
    registrarEventos();

    ultimoFrameMs = new Date().getTime();
    ultimoFpsMs = ultimoFrameMs;

    if (temporizadorAnimacion !== null) {
        clearTimeout(temporizadorAnimacion);
    }
    cicloAnimacion();
}

window.onload = iniciar;
