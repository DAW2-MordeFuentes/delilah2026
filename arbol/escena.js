/*
 * Escena 3D generativa de Navidad con tipografia en HTML5 Canvas
 * Desarrollo Web en Entorno Cliente - Nivel DAW2
 */

// Parametros principales del arbol
var TIERS = 8;
var LETTERS = "CHRISTMA";

// Dimension interna fija en proporcion 5:4 (900x720)
var ANCHO_BASE = 900;
var ALTO_BASE = 720;

// Parametros de camara, perspectiva y animacion
var ANGULO_PICADO = 0.34;
var DISTANCIA_CAMARA = 7.2;
var ESCALA_PROYECCION = 130;
var CENTRO_X = 450;
var CENTRO_Y = 390;
var VELOCIDAD_GIRO = 14.0; // grados por segundo
var DURACION_INTRO = 24000; // milisegundos hasta el 100%

// Configuracion de profundidad (algoritmo del pintor por cubetas)
var NUM_CAPAS_Z = 72;
var PROF_MIN = 4.6;
var PROF_MAX = 9.8;

// Tamano de celda en el atlas unico de letras
var CELDA_W = 36;
var CELDA_H = 26;

// Paleta de colores principal
var COLORES_ELEMENTOS = {
    leafD: "#062c16",
    leafM: "#0f5a30",
    leafL: "#26a65b",
    snow: "#e8f4ff",
    trunk: "#6d3f22",
    trunkOscuro: "#5c351e",
    regMorado: "#8b3dff",
    regAmarillo: "#f5c528",
    regAmarilloLazo: "#ffe047",
    regAzul: "#1d84ff",
    regRojo: "#e62946",
    regRojoLazo: "#ff2e4c",
    regRosa: "#f23ca6",
    regVerde: "#18bd5e",
    regNaranja: "#ff7b1c",
    regCianAzul: "#16b3e8",
    regBlanco: "#ffffff",
    regDorado: "#ffd65c",
    regCrema: "#fff3cc"
};

var COLORES_LUCES = [
    "#ff3b4e",
    "#2ad4ff",
    "#ffd65c",
    "#ff52b8",
    "#ff8c2b",
    "#fff4d2"
];

var COLORES_BOLAS = [
    "#e62946",
    "#1d84ff",
    "#ffd65c",
    "#f23ca6",
    "#18bd5e"
];

// Referencias al DOM y contextos 2D
var canvasSky = null;
var canvasTree = null;
var canvasSnow = null;
var ctxSky = null;
var ctxTree = null;
var ctxSnow = null;
var capaMsg = null;
var capaHud = null;

// Atlas y sprites pre-renderizados (pocas texturas para maxima fluidez)
var atlasLetras = null;
var atlasLuces = null;
var atlasBolas = null;
var atlasGuirnalda = null;
var lienzoCieloFijo = null;
var spriteEstrellaDestello = null;
var spriteHaloEstrella = null;

// Mapeo de perfiles del atlas de letras
var indicePerfilAtlas = {};
var anchoPerfilAtlas = [];
var altoPerfilAtlas = [];

// Colecciones de elementos de la escena
var estrellasDestacadas = [];
var coposPorNivel = [[], [], []];
var particulasEstela = [];
var puntosTipograficos = [];
var puntosGuirnalda = [];
var bolasArbol = [];
var lucesArbol = [];
var capasZ = [];
var filasCasillas = [];

// Control temporal y estado
var tiempoInicio = 0;
var ultimoFrameMs = 0;
var ultimoHudMs = 0;
var temporizadorAnimacion = null;
var lineasMensaje = ["MERRY CHRISTMAS", "MODESTO VUELVE"];
var ultimasLetrasReveladas = -1;
var ultimoTextoHud = "";
var proximoCruceExtra = 32;

// Formula de radio escalonado para los 8 pisos del arbol
function tier(t) {
    var u = (t * TIERS) % 1;
    return 1.3 * (1 - t * 0.87) * (0.55 + 0.45 * Math.pow(1 - u, 0.8));
}

// ---------- Constructores de objetos (Tema 4) ----------

function EstrellaDestacada(x, y, tamano, alphaBase, velocidad, fase) {
    this.x = x;
    this.y = y;
    this.tamano = tamano;
    this.alphaBase = alphaBase;
    this.velocidad = velocidad;
    this.fase = fase;
}

function CopoNieve(x, y, radio, velocidadY, amplitudX, fase) {
    this.x = x;
    this.y = y;
    this.radio = radio;
    this.velocidadY = velocidadY;
    this.amplitudX = amplitudX;
    this.fase = fase;
}

function ParticulaEstela(x, y, vx, vy, radio, vidaTotal) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radio = radio;
    this.vida = vidaTotal;
    this.vidaTotal = vidaTotal;
}

function PuntoLetra(x, y, z, clavePerfil, numLetras, aparicion) {
    this.tipoObjeto = 0;
    this.x = x;
    this.y = y;
    this.z = z;
    this.filaAtlas = indicePerfilAtlas[clavePerfil];
    this.numLetras = numLetras;
    this.aparicion = aparicion;
    this.variante = Math.floor(Math.random() * 3);
    this.px = 0;
    this.py = 0;
    this.nivel = 1;
}

function BolaArbol(x, y, z, indiceColor, radioBase, aparicion) {
    this.tipoObjeto = 1;
    this.x = x;
    this.y = y;
    this.z = z;
    this.indiceColor = indiceColor;
    this.radioBase = radioBase;
    this.aparicion = aparicion;
    this.px = 0;
    this.py = 0;
    this.escala = 130;
}

function PuntoGuirnalda(x, y, z, indiceColor, aparicion) {
    this.tipoObjeto = 2;
    this.x = x;
    this.y = y;
    this.z = z;
    this.indiceColor = indiceColor;
    this.aparicion = aparicion;
    this.px = 0;
    this.py = 0;
    this.escala = 130;
}

function LuzArbol(x, y, z, indiceColor, fase, velocidad, aparicion) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.indiceColor = indiceColor;
    this.fase = fase;
    this.velocidad = velocidad;
    this.aparicion = aparicion;
    this.px = 0;
    this.py = 0;
    this.escala = 130;
    this.atenuacion = 1;
}

// ---------- Utilidades generales ----------

function letraAleatoria() {
    var indice = Math.floor(Math.random() * LETTERS.length);
    return LETTERS.charAt(indice);
}

function formatearMiles(numero) {
    var texto = String(Math.floor(numero));
    var resultado = "";
    var contador = 0;
    var i;

    for (i = texto.length - 1; i >= 0; i--) {
        if (contador > 0 && contador % 3 === 0) {
            resultado = "," + resultado;
        }
        resultado = texto.charAt(i) + resultado;
        contador++;
    }
    return resultado;
}

function mezclarLista(lista) {
    var i;
    var j;
    var temporal;

    for (i = lista.length - 1; i > 0; i--) {
        j = Math.floor(Math.random() * (i + 1));
        temporal = lista[i];
        lista[i] = lista[j];
        lista[j] = temporal;
    }
}

// ---------- Construccion de atlas unicos pre-renderizados ----------

function prepararAtlasLetras() {
    var perfiles = [
        { clave: "snow_suelo", color: COLORES_ELEMENTOS.snow, forma: 0, w: 26, h: 14, n: 15 },
        { clave: "trunk_0", color: COLORES_ELEMENTOS.trunk, forma: 1, w: 16, h: 16, n: 16 },
        { clave: "trunkOscuro_0", color: COLORES_ELEMENTOS.trunkOscuro, forma: 1, w: 16, h: 16, n: 16 },
        { clave: "leafD_int", color: COLORES_ELEMENTOS.leafD, forma: 2, w: 34, h: 24, n: 60 },
        { clave: "leafM_int", color: COLORES_ELEMENTOS.leafM, forma: 2, w: 34, h: 24, n: 60 },
        { clave: "leafL_int", color: COLORES_ELEMENTOS.leafL, forma: 2, w: 34, h: 24, n: 60 },
        { clave: "snow_ext", color: COLORES_ELEMENTOS.snow, forma: 3, w: 22, h: 16, n: 22 },
        { clave: "leafL_ext", color: COLORES_ELEMENTOS.leafL, forma: 3, w: 22, h: 16, n: 22 },
        { clave: "regMorado", color: COLORES_ELEMENTOS.regMorado, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regAmarilloLazo", color: COLORES_ELEMENTOS.regAmarilloLazo, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regAmarillo", color: COLORES_ELEMENTOS.regAmarillo, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regRojoLazo", color: COLORES_ELEMENTOS.regRojoLazo, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regAzul", color: COLORES_ELEMENTOS.regAzul, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regBlanco", color: COLORES_ELEMENTOS.regBlanco, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regRojo", color: COLORES_ELEMENTOS.regRojo, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regDorado", color: COLORES_ELEMENTOS.regDorado, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regRosa", color: COLORES_ELEMENTOS.regRosa, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regVerde", color: COLORES_ELEMENTOS.regVerde, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regNaranja", color: COLORES_ELEMENTOS.regNaranja, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regCrema", color: COLORES_ELEMENTOS.regCrema, forma: 4, w: 16, h: 14, n: 18 },
        { clave: "regCianAzul", color: COLORES_ELEMENTOS.regCianAzul, forma: 4, w: 16, h: 14, n: 18 }
    ];

    var f;
    var nivel;
    var variante;
    var k;
    var perf;
    var ox;
    var oy;
    var tamFuente;
    var alpha;
    var rx;
    var ry;
    var ang;
    var rad;
    var px;
    var py;

    atlasLetras = document.createElement("canvas");
    atlasLetras.width = 9 * CELDA_W;
    atlasLetras.height = perfiles.length * CELDA_H;
    var ctx = atlasLetras.getContext("2d");

    indicePerfilAtlas = {};
    anchoPerfilAtlas = new Array(perfiles.length);
    altoPerfilAtlas = new Array(perfiles.length);

    for (f = 0; f < perfiles.length; f++) {
        perf = perfiles[f];
        indicePerfilAtlas[perf.clave] = f;
        anchoPerfilAtlas[f] = perf.w;
        altoPerfilAtlas[f] = perf.h;

        if (!ctx) {
            continue;
        }

        for (nivel = 0; nivel < 3; nivel++) {
            if (nivel === 0) {
                tamFuente = perf.forma === 4 ? 6.5 : 7;
                alpha = perf.forma === 4 ? 0.84 : 0.48;
            } else if (nivel === 1) {
                tamFuente = perf.forma === 4 ? 7 : 8;
                alpha = perf.forma === 4 ? 0.94 : 0.78;
            } else {
                tamFuente = perf.forma === 4 ? 7.5 : 8.5;
                alpha = 1.0;
            }

            ctx.fillStyle = perf.color;
            ctx.font = "bold " + tamFuente + "px 'JetBrains Mono', monospace";
            ctx.textBaseline = "middle";
            ctx.textAlign = "center";

            for (variante = 0; variante < 3; variante++) {
                ox = (nivel * 3 + variante) * CELDA_W;
                oy = f * CELDA_H;
                rx = perf.w * 0.42;
                ry = perf.h * 0.40;

                for (k = 0; k < perf.n; k++) {
                    if (perf.forma === 4) {
                        // Racimo compacto para caras de regalos
                        px = ox + 3 + Math.random() * (perf.w - 6);
                        py = oy + 3 + Math.random() * (perf.h - 6);
                    } else {
                        // Distribucion eliptica organica sin bordes cuadrados
                        ang = Math.random() * Math.PI * 2;
                        rad = Math.sqrt(Math.random());
                        px = ox + perf.w * 0.5 + Math.cos(ang) * rx * rad;
                        py = oy + perf.h * 0.5 + Math.sin(ang) * ry * rad;
                    }
                    ctx.globalAlpha = alpha * (0.65 + 0.35 * Math.random());
                    ctx.fillText(letraAleatoria(), px, py);
                }
            }
        }
    }
}

function prepararAtlasDecoracion() {
    var i;
    var ctx;
    var cx;
    var grad;

    // 1. Atlas de las 6 luces LED (144x24)
    atlasLuces = document.createElement("canvas");
    atlasLuces.width = COLORES_LUCES.length * 24;
    atlasLuces.height = 24;
    ctx = atlasLuces.getContext("2d");
    if (ctx) {
        for (i = 0; i < COLORES_LUCES.length; i++) {
            cx = i * 24 + 12;
            grad = ctx.createRadialGradient(cx, 12, 0.8, cx, 12, 11.5);
            grad.addColorStop(0, "#ffffff");
            grad.addColorStop(0.28, COLORES_LUCES[i]);
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, 12, 11.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 2. Atlas de las 5 bolas navidenas (100x20)
    atlasBolas = document.createElement("canvas");
    atlasBolas.width = COLORES_BOLAS.length * 20;
    atlasBolas.height = 20;
    ctx = atlasBolas.getContext("2d");
    if (ctx) {
        for (i = 0; i < COLORES_BOLAS.length; i++) {
            cx = i * 20 + 10;
            ctx.fillStyle = COLORES_BOLAS[i];
            ctx.beginPath();
            ctx.arc(cx, 10, 8.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
            ctx.beginPath();
            ctx.arc(cx + 2, 12, 6.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
            ctx.beginPath();
            ctx.arc(cx - 2.8, 7.2, 2.4, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 3. Atlas de guirnaldas (16x8: dorada y blanco calido)
    atlasGuirnalda = document.createElement("canvas");
    atlasGuirnalda.width = 16;
    atlasGuirnalda.height = 8;
    ctx = atlasGuirnalda.getContext("2d");
    if (ctx) {
        ctx.fillStyle = "#ffd65c";
        ctx.beginPath();
        ctx.arc(4, 4, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff4d2";
        ctx.beginPath();
        ctx.arc(12, 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4. Sprite de destello estelar (24x24)
    spriteEstrellaDestello = document.createElement("canvas");
    spriteEstrellaDestello.width = 24;
    spriteEstrellaDestello.height = 24;
    ctx = spriteEstrellaDestello.getContext("2d");
    if (ctx) {
        grad = ctx.createRadialGradient(12, 12, 0.5, 12, 12, 11);
        grad.addColorStop(0, "rgba(232, 244, 255, 0.95)");
        grad.addColorStop(0.35, "rgba(232, 244, 255, 0.25)");
        grad.addColorStop(1, "rgba(232, 244, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(12, 12, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(232, 244, 255, 0.72)";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(4, 12);
        ctx.lineTo(20, 12);
        ctx.moveTo(12, 4);
        ctx.lineTo(12, 20);
        ctx.stroke();
    }

    // 5. Sprite del halo de la estrella superior (200x200)
    spriteHaloEstrella = document.createElement("canvas");
    spriteHaloEstrella.width = 200;
    spriteHaloEstrella.height = 200;
    ctx = spriteHaloEstrella.getContext("2d");
    if (ctx) {
        grad = ctx.createRadialGradient(100, 100, 3, 100, 100, 96);
        grad.addColorStop(0, "rgba(255, 232, 140, 0.95)");
        grad.addColorStop(0.32, "rgba(255, 214, 92, 0.42)");
        grad.addColorStop(1, "rgba(255, 214, 92, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(100, 100, 96, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 245, 200, 0.65)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(44, 100);
        ctx.lineTo(156, 100);
        ctx.moveTo(100, 44);
        ctx.lineTo(100, 156);
        ctx.stroke();
    }
}

function prepararCieloFijo() {
    var ctx;
    var gradFondo;
    var i;
    var lx = 796;
    var ly = 117;
    var radio = 41;
    var halo;
    var disco;
    var crateres;

    lienzoCieloFijo = document.createElement("canvas");
    lienzoCieloFijo.width = ANCHO_BASE;
    lienzoCieloFijo.height = ALTO_BASE;
    ctx = lienzoCieloFijo.getContext("2d");
    if (!ctx) {
        return;
    }

    // Degradado radial nocturno basado en #03090c
    gradFondo = ctx.createRadialGradient(665, 188, 35, 450, 360, 648);
    gradFondo.addColorStop(0, "#0b1f29");
    gradFondo.addColorStop(0.52, "#051117");
    gradFondo.addColorStop(1, "#020507");
    ctx.fillStyle = gradFondo;
    ctx.fillRect(0, 0, ANCHO_BASE, ALTO_BASE);

    // 165 estrellas tenues de fondo (fijas)
    for (i = 0; i < 165; i++) {
        ctx.fillStyle = "rgba(232, 244, 255, " + (0.22 + Math.random() * 0.56) + ")";
        ctx.beginPath();
        ctx.arc(Math.random() * ANCHO_BASE, Math.random() * (ALTO_BASE * 0.8), 0.55 + Math.random() * 1.1, 0, Math.PI * 2);
        ctx.fill();
    }

    // Halo difuso azulado de la luna
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    halo = ctx.createRadialGradient(lx, ly, radio * 0.45, lx, ly, 166);
    halo.addColorStop(0, "rgba(225, 240, 255, 0.38)");
    halo.addColorStop(0.32, "rgba(170, 205, 245, 0.14)");
    halo.addColorStop(0.68, "rgba(110, 155, 210, 0.04)");
    halo.addColorStop(1, "rgba(3, 9, 12, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, 166, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Disco lunar
    disco = ctx.createRadialGradient(lx - 12, ly - 13, 4, lx, ly, radio);
    disco.addColorStop(0, "#ffffff");
    disco.addColorStop(0.55, "#e8f2fc");
    disco.addColorStop(0.85, "#c8d9eb");
    disco.addColorStop(1, "#a7bdd4");
    ctx.fillStyle = disco;
    ctx.beginPath();
    ctx.arc(lx, ly, radio, 0, Math.PI * 2);
    ctx.fill();

    // Mares y crateres realistas dentro de la luna
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, radio, 0, Math.PI * 2);
    ctx.clip();

    crateres = [
        { dx: -13, dy: -8, r: 13, a: 0.14 },
        { dx: 12, dy: 10, r: 16, a: 0.12 },
        { dx: 15, dy: -14, r: 9, a: 0.15 },
        { dx: -6, dy: 19, r: 10, a: 0.11 },
        { dx: -22, dy: 11, r: 7, a: 0.13 },
        { dx: 3, dy: -3, r: 6, a: 0.10 },
        { dx: -4, dy: -19, r: 8, a: 0.09 },
        { dx: 21, dy: 2, r: 7, a: 0.11 }
    ];

    for (i = 0; i < crateres.length; i++) {
        ctx.fillStyle = "rgba(88, 112, 138, " + crateres[i].a + ")";
        ctx.beginPath();
        ctx.arc(lx + crateres[i].dx, ly + crateres[i].dy, crateres[i].r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

// ---------- Inicializacion de estructuras ----------

function inicializarCapasZ() {
    var i;
    capasZ = new Array(NUM_CAPAS_Z);
    for (i = 0; i < NUM_CAPAS_Z; i++) {
        capasZ[i] = [];
    }
}

function vaciarCapasZ() {
    var i;
    for (i = 0; i < NUM_CAPAS_Z; i++) {
        capasZ[i].length = 0;
    }
}

function construirEstrellasYNieve() {
    var i;
    var nivel;

    estrellasDestacadas = [];
    for (i = 0; i < 24; i++) {
        estrellasDestacadas.push(new EstrellaDestacada(
            Math.random() * ANCHO_BASE,
            Math.random() * (ALTO_BASE * 0.72),
            12 + Math.random() * 10,
            0.55 + Math.random() * 0.4,
            1.4 + Math.random() * 2.4,
            Math.random() * Math.PI * 2
        ));
    }

    coposPorNivel = [[], [], []];
    for (i = 0; i < 140; i++) {
        nivel = i % 3;
        coposPorNivel[nivel].push(new CopoNieve(
            Math.random() * ANCHO_BASE,
            Math.random() * ALTO_BASE,
            0.9 + nivel * 0.6 + Math.random() * 0.5,
            24 + nivel * 12 + Math.random() * 16,
            9 + Math.random() * 16,
            Math.random() * Math.PI * 2
        ));
    }
}

function agregarRegalo3D(cx, cz, ancho, alto, fondo, angLocal, perfilCaja, perfilLazo, inicioApp, finApp) {
    var cosL = Math.cos(angLocal);
    var sinL = Math.sin(angLocal);
    var pasosX = 4;
    var pasosY = 5;
    var pasosZ = 4;
    var ix;
    var iy;
    var iz;
    var lx;
    var ly;
    var lz;
    var rx;
    var rz;
    var esLazo;
    var perfil;
    var progreso;
    var angOnda;
    var radOnda;
    var k;

    // 4 caras laterales + tapa superior (114 puntos)
    for (iy = 0; iy <= pasosY; iy++) {
        ly = (iy / pasosY) * alto;
        for (ix = 0; ix <= pasosX; ix++) {
            lx = (ix / pasosX - 0.5) * ancho;
            for (iz = 0; iz <= pasosZ; iz++) {
                if (iy < pasosY && ix > 0 && ix < pasosX && iz > 0 && iz < pasosZ) {
                    continue;
                }
                lz = (iz / pasosZ - 0.5) * fondo;

                esLazo = false;
                if (iy === pasosY) {
                    if (ix === 2 || iz === 2) {
                        esLazo = true;
                    }
                } else {
                    if ((iz === 0 || iz === pasosZ) && ix === 2) {
                        esLazo = true;
                    }
                    if ((ix === 0 || ix === pasosX) && iz === 2) {
                        esLazo = true;
                    }
                }

                perfil = esLazo ? perfilLazo : perfilCaja;
                rx = cx + lx * cosL - lz * sinL;
                rz = cz + lx * sinL + lz * cosL;
                progreso = inicioApp + (iy / pasosY) * (finApp - inicioApp);

                puntosTipograficos.push(new PuntoLetra(
                    rx + (Math.random() - 0.5) * 0.012,
                    ly + (Math.random() - 0.5) * 0.01,
                    rz + (Math.random() - 0.5) * 0.012,
                    perfil,
                    18,
                    progreso
                ));
            }
        }
    }

    // Lazo superior en 3D con dos bucles visibles (16 puntos -> total 130 por regalo)
    for (k = 0; k < 8; k++) {
        angOnda = (k / 8) * Math.PI * 2;
        radOnda = 0.06 * Math.sin(angOnda);

        lx = Math.cos(angOnda) * 0.09;
        ly = alto + 0.03 + Math.abs(radOnda);
        lz = Math.sin(angOnda) * 0.025;
        rx = cx + lx * cosL - lz * sinL;
        rz = cz + lx * sinL + lz * cosL;
        puntosTipograficos.push(new PuntoLetra(rx, ly, rz, perfilLazo, 18, finApp));

        lx = Math.sin(angOnda) * 0.025;
        lz = Math.cos(angOnda) * 0.09;
        rx = cx + lx * cosL - lz * sinL;
        rz = cz + lx * sinL + lz * cosL;
        puntosTipograficos.push(new PuntoLetra(rx, ly, rz, perfilLazo, 18, finApp));
    }
}

function construirGeometriaArbol() {
    var i;
    var t;
    var u;
    var rMax;
    var r;
    var a;
    var y;
    var perfil;
    var nLetras;
    var aparicion;
    var proporcionR;

    puntosTipograficos = [];
    puntosGuirnalda = [];
    bolasArbol = [];
    lucesArbol = [];

    // 1. Disco de nieve en la base (750 puntos x 15 letras = 11,250 letras)
    for (i = 0; i < 750; i++) {
        a = Math.random() * Math.PI * 2;
        if (i < 160) {
            r = 1.66 + Math.random() * 0.08;
        } else if (i % 5 === 0) {
            r = (0.34 + 0.30 * (i % 5)) * (0.95 + Math.random() * 0.1);
            if (r > 1.72) {
                r = 1.72;
            }
        } else {
            r = Math.sqrt(Math.random()) * 1.74;
        }
        aparicion = 0.005 + (r / 1.74) * 0.055;
        puntosTipograficos.push(new PuntoLetra(
            r * Math.cos(a),
            (Math.random() - 0.5) * 0.022,
            r * Math.sin(a),
            "snow_suelo",
            15,
            aparicion
        ));
    }

    // 2. Tronco central (180 puntos x 16 letras = 2,880 letras)
    for (i = 0; i < 180; i++) {
        a = Math.random() * Math.PI * 2;
        r = 0.03 + Math.random() * 0.10;
        if (i < 110) {
            t = Math.random() * 0.42;
            y = t * 2.1;
            perfil = Math.random() < 0.65 ? "trunk_0" : "trunkOscuro_0";
        } else {
            t = 0.42 + Math.random() * 0.58;
            y = t * 2.1;
            perfil = "trunkOscuro_0";
        }
        aparicion = 0.002 + (y / 2.1) * 0.048;
        puntosTipograficos.push(new PuntoLetra(
            r * Math.cos(a),
            y,
            r * Math.sin(a),
            perfil,
            16,
            aparicion
        ));
    }

    // 3. Copa escalonada de 8 pisos (3,000 puntos -> 138,200 letras)
    for (i = 0; i < 3000; i++) {
        t = Math.random() * 0.996;
        u = (t * TIERS) % 1;
        rMax = tier(t);
        a = Math.random() * Math.PI * 2;

        if (i < 1900) {
            r = rMax * Math.random();
            proporcionR = rMax > 0 ? r / rMax : 0;
            if (proporcionR < 0.44) {
                perfil = "leafD_int";
            } else if (proporcionR < 0.78) {
                perfil = "leafM_int";
            } else {
                perfil = "leafL_int";
            }
            nLetras = 60;
        } else {
            r = rMax * (0.78 + 0.22 * Math.random());
            if (u < 0.26 || Math.random() < 0.45) {
                perfil = "snow_ext";
            } else {
                perfil = "leafL_ext";
            }
            nLetras = 22;
        }

        y = 0.16 + t * 2.75;
        aparicion = 0.06 + t * 0.26;

        puntosTipograficos.push(new PuntoLetra(
            r * Math.cos(a),
            y,
            r * Math.sin(a),
            perfil,
            nLetras,
            aparicion
        ));
    }

    // 4. Guirnaldas en espiral (2 espirales continuas, 440 cuentas)
    for (i = 0; i < 440; i++) {
        t = (i % 220) / 220;
        if (t > 0.985) {
            t = 0.985;
        }
        a = t * Math.PI * 2 * 5.6 + (i >= 220 ? Math.PI : 0);
        r = tier(t) * 1.00;
        y = 0.16 + t * 2.75;
        aparicion = 0.32 + t * 0.20;

        puntosGuirnalda.push(new PuntoGuirnalda(
            r * Math.cos(a),
            y,
            r * Math.sin(a),
            (i % 3 === 0) ? 1 : 0,
            aparicion
        ));
    }

    // 5. Bolas navidenas (85 esferas con brillo especular)
    for (i = 0; i < 85; i++) {
        t = 0.04 + Math.random() * 0.89;
        a = Math.random() * Math.PI * 2;
        r = tier(t) * (0.85 + Math.random() * 0.16);
        y = 0.16 + t * 2.75;
        aparicion = 0.33 + Math.random() * 0.22;

        bolasArbol.push(new BolaArbol(
            r * Math.cos(a),
            y,
            r * Math.sin(a),
            i % COLORES_BOLAS.length,
            0.042 + Math.random() * 0.015,
            aparicion
        ));
    }

    // 6. Luces LED (exactamente 900 entre 32% y 58%)
    var umbralesLuces = [];
    for (i = 0; i < 900; i++) {
        umbralesLuces.push(0.32 + (i / 899) * 0.26);
    }
    mezclarLista(umbralesLuces);

    for (i = 0; i < 900; i++) {
        t = Math.random() * 0.97;
        a = Math.random() * Math.PI * 2;
        r = tier(t) * (0.78 + Math.random() * 0.26);
        y = 0.16 + t * 2.75;

        lucesArbol.push(new LuzArbol(
            r * Math.cos(a),
            y,
            r * Math.sin(a),
            i % COLORES_LUCES.length,
            Math.random() * Math.PI * 2,
            2.4 + Math.random() * 3.8,
            umbralesLuces[i]
        ));
    }

    // 7. Regalos 3D vibrantes rodeando la base (8 cajas entre 58% y 84%)
    var configuracionRegalos = [
        { ang: 0.22, rad: 1.32, w: 0.44, h: 0.38, d: 0.40, rot: 0.35, caja: "regMorado", lazo: "regAmarilloLazo" },
        { ang: 1.00, rad: 1.44, w: 0.38, h: 0.46, d: 0.36, rot: 0.92, caja: "regAmarillo", lazo: "regRojoLazo" },
        { ang: 1.78, rad: 1.30, w: 0.48, h: 0.36, d: 0.42, rot: 0.18, caja: "regAzul", lazo: "regBlanco" },
        { ang: 2.56, rad: 1.48, w: 0.40, h: 0.44, d: 0.40, rot: 1.10, caja: "regRojo", lazo: "regDorado" },
        { ang: 3.34, rad: 1.28, w: 0.38, h: 0.36, d: 0.38, rot: 0.52, caja: "regRosa", lazo: "regBlanco" },
        { ang: 4.12, rad: 1.46, w: 0.46, h: 0.40, d: 0.38, rot: 0.78, caja: "regVerde", lazo: "regRojoLazo" },
        { ang: 4.90, rad: 1.32, w: 0.42, h: 0.37, d: 0.42, rot: 0.28, caja: "regNaranja", lazo: "regCrema" },
        { ang: 5.66, rad: 1.50, w: 0.38, h: 0.48, d: 0.36, rot: 1.24, caja: "regCianAzul", lazo: "regDorado" }
    ];

    var reg;
    var iniReg;
    var finReg;
    for (i = 0; i < configuracionRegalos.length; i++) {
        reg = configuracionRegalos[i];
        iniReg = 0.58 + i * 0.032;
        finReg = iniReg + 0.028;
        agregarRegalo3D(
            reg.rad * Math.cos(reg.ang),
            reg.rad * Math.sin(reg.ang),
            reg.w,
            reg.h,
            reg.d,
            reg.rot,
            reg.caja,
            reg.lazo,
            iniReg,
            finReg
        );
    }
}

function construirMensajeSuperior() {
    var f;
    var textoLinea;
    var fila;
    var casillasFila;
    var i;
    var letra;
    var span;
    var claseColor;
    var indiceColor = 0;
    var clasesColores = ["letra-roja", "letra-verde", "letra-dorada"];

    capaMsg.innerHTML = "";
    filasCasillas = [];
    ultimasLetrasReveladas = -1;

    for (f = 0; f < lineasMensaje.length; f++) {
        textoLinea = lineasMensaje[f];
        fila = document.createElement("div");
        fila.className = "fila-msg";
        casillasFila = [];

        for (i = 0; i < textoLinea.length; i++) {
            letra = textoLinea.charAt(i);
            span = document.createElement("span");

            if (letra === " ") {
                span.className = "espacio-msg";
                casillasFila.push({ nodo: span, esEspacio: true, claseColor: "" });
            } else {
                claseColor = clasesColores[indiceColor % clasesColores.length];
                indiceColor++;
                span.className = "casilla-msg bloque-apagado";
                span.textContent = letra;
                casillasFila.push({ nodo: span, esEspacio: false, claseColor: claseColor });
            }

            fila.appendChild(span);
        }

        filasCasillas.push(casillasFila);
        capaMsg.appendChild(fila);
    }
}

// ---------- Dibujo de cielo, trineo y nieve ----------

function dibujarTrineoYEstela(ctx, progresoIntro, tSeg, dt) {
    var fraccion = -1;
    var sx;
    var sy;
    var i;
    var rx;
    var ry;
    var pasoGalope;
    var p;
    var alpha;
    var narizX;
    var narizY;
    var brilloNariz;

    if (progresoIntro >= 0.06 && progresoIntro <= 0.58) {
        fraccion = (progresoIntro - 0.06) / 0.52;
    } else if (tSeg >= proximoCruceExtra) {
        fraccion = (tSeg - proximoCruceExtra) / 13;
        if (fraccion > 1) {
            proximoCruceExtra = tSeg + 24;
            fraccion = -1;
        }
    }

    for (i = particulasEstela.length - 1; i >= 0; i--) {
        p = particulasEstela[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vida -= dt;
        if (p.vida <= 0) {
            particulasEstela.splice(i, 1);
        }
    }

    if (fraccion >= 0 && fraccion <= 1) {
        sx = -170 + fraccion * (ANCHO_BASE + 340);
        sy = 270 + fraccion * 36 - Math.sin(fraccion * Math.PI) * 50 + Math.sin(tSeg * 3.0) * 3.5;

        for (i = 0; i < 4; i++) {
            particulasEstela.push(new ParticulaEstela(
                sx - 22 + (Math.random() - 0.5) * 12,
                sy + 4 + (Math.random() - 0.5) * 10,
                -32 - Math.random() * 44,
                (Math.random() - 0.5) * 18,
                1.0 + Math.random() * 2.2,
                0.7 + Math.random() * 0.75
            ));
        }

        // Estela dorada en una sola pasada aditiva
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (i = 0; i < particulasEstela.length; i++) {
            p = particulasEstela[i];
            alpha = Math.max(0, p.vida / p.vidaTotal) * 0.9;
            ctx.fillStyle = "rgba(255, 224, 120, " + alpha + ")";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radio, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // Riendas doradas
        ctx.strokeStyle = "rgba(255, 214, 92, 0.65)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy - 5);
        ctx.lineTo(sx + 126, sy - 6);
        ctx.stroke();

        // 4 renos galopando
        for (i = 0; i < 4; i++) {
            rx = sx + 47 + i * 26;
            ry = sy - 5 + Math.sin(tSeg * 6 + i * 0.85) * 2.5;
            pasoGalope = Math.sin(tSeg * 11 + i * 1.1) * 4;

            ctx.fillStyle = "#8a5a36";
            ctx.beginPath();
            ctx.ellipse(rx, ry, 8, 4, -0.1, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(rx + 3.5, ry - 2);
            ctx.lineTo(rx + 9, ry - 9);
            ctx.lineTo(rx + 12.5, ry - 7);
            ctx.lineTo(rx + 6, ry);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = "#7a4e2e";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(rx - 4.5, ry + 2);
            ctx.lineTo(rx - 7 - pasoGalope, ry + 10);
            ctx.moveTo(rx + 4.5, ry + 2);
            ctx.lineTo(rx + 7 + pasoGalope, ry + 10);
            ctx.stroke();

            ctx.strokeStyle = "#ffd65c";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(rx + 9, ry - 9);
            ctx.lineTo(rx + 7, ry - 14);
            ctx.moveTo(rx + 8, ry - 11.5);
            ctx.lineTo(rx + 12.5, ry - 13.5);
            ctx.stroke();

            if (i === 3) {
                narizX = rx + 13.5;
                narizY = ry - 7;
                ctx.save();
                ctx.globalCompositeOperation = "lighter";
                brilloNariz = ctx.createRadialGradient(narizX, narizY, 0.5, narizX, narizY, 13);
                brilloNariz.addColorStop(0, "rgba(255, 60, 60, 0.98)");
                brilloNariz.addColorStop(0.4, "rgba(255, 45, 45, 0.35)");
                brilloNariz.addColorStop(1, "rgba(255, 40, 40, 0)");
                ctx.fillStyle = brilloNariz;
                ctx.beginPath();
                ctx.arc(narizX, narizY, 13, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                ctx.fillStyle = "#ff2e3b";
                ctx.beginPath();
                ctx.arc(narizX, narizY, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Patines dorados del trineo
        ctx.strokeStyle = "#ffd65c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 23, sy + 9);
        ctx.lineTo(sx + 20, sy + 9);
        ctx.quadraticCurveTo(sx + 29, sy + 9, sx + 31, sy + 1);
        ctx.stroke();

        // Cuerpo rojo y dorado del trineo
        ctx.fillStyle = "#c92434";
        ctx.beginPath();
        ctx.moveTo(sx - 22, sy + 6);
        ctx.lineTo(sx - 27, sy - 10);
        ctx.quadraticCurveTo(sx - 11, sy - 4, sx + 8, sy - 4);
        ctx.lineTo(sx + 22, sy - 8);
        ctx.quadraticCurveTo(sx + 23, sy + 6, sx + 12, sy + 6);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#ffd65c";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Saco y Papa Noel
        ctx.fillStyle = "#8d2b2b";
        ctx.beginPath();
        ctx.arc(sx - 12, sy - 9, 6.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#e02b3c";
        ctx.beginPath();
        ctx.arc(sx + 2, sy - 9, 5.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f4e8dc";
        ctx.beginPath();
        ctx.arc(sx + 4.5, sy - 10, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#e02b3c";
        ctx.beginPath();
        ctx.moveTo(sx - 2, sy - 14);
        ctx.lineTo(sx + 5, sy - 21);
        ctx.lineTo(sx + 7, sy - 13);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#e8f4ff";
        ctx.beginPath();
        ctx.arc(sx - 3, sy - 20, 2, 0, Math.PI * 2);
        ctx.fill();
    } else if (particulasEstela.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (i = 0; i < particulasEstela.length; i++) {
            p = particulasEstela[i];
            alpha = Math.max(0, p.vida / p.vidaTotal) * 0.9;
            ctx.fillStyle = "rgba(255, 224, 120, " + alpha + ")";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radio, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

function dibujarCielo(progresoIntro, tSeg, dt) {
    var i;
    var est;
    var parpadeo;
    var tam;

    if (!ctxSky || !lienzoCieloFijo) {
        return;
    }

    // 1 unica llamada para cielo, fondo estelar tenue y luna llena
    ctxSky.drawImage(lienzoCieloFijo, 0, 0);

    // Parpadeo de 24 estrellas destacadas con sprite pre-renderizado
    ctxSky.save();
    ctxSky.globalCompositeOperation = "lighter";
    for (i = 0; i < estrellasDestacadas.length; i++) {
        est = estrellasDestacadas[i];
        parpadeo = 0.45 + 0.55 * Math.sin(tSeg * est.velocidad + est.fase);
        tam = est.tamano * (0.8 + 0.35 * parpadeo);
        ctxSky.globalAlpha = est.alphaBase * parpadeo;
        ctxSky.drawImage(
            spriteEstrellaDestello,
            est.x - tam * 0.5,
            est.y - tam * 0.5,
            tam,
            tam
        );
    }
    ctxSky.restore();

    dibujarTrineoYEstela(ctxSky, progresoIntro, tSeg, dt);
}

function dibujarNievePrimerPlano(tSeg, dt) {
    var opacidades = [0.35, 0.60, 0.85];
    var nivel;
    var lista;
    var i;
    var copo;
    var xActual;

    if (!ctxSnow) {
        return;
    }

    ctxSnow.clearRect(0, 0, ANCHO_BASE, ALTO_BASE);

    // 3 llamadas fill() en total (una por nivel de opacidad)
    for (nivel = 0; nivel < 3; nivel++) {
        lista = coposPorNivel[nivel];
        ctxSnow.fillStyle = "rgba(232, 244, 255, " + opacidades[nivel] + ")";
        ctxSnow.beginPath();

        for (i = 0; i < lista.length; i++) {
            copo = lista[i];
            copo.y += copo.velocidadY * dt;
            if (copo.y > ALTO_BASE + 8) {
                copo.y = -8;
                copo.x = Math.random() * ANCHO_BASE;
            }
            xActual = copo.x + Math.sin(tSeg * 1.1 + copo.fase) * copo.amplitudX;
            ctxSnow.moveTo(xActual + copo.radio, copo.y);
            ctxSnow.arc(xActual, copo.y, copo.radio, 0, Math.PI * 2);
        }

        ctxSnow.fill();
    }
}

// ---------- Dibujo de estrella y escena 3D ----------

function dibujarEstrellaSuperior(ctx, x, y, intensidad, tSeg) {
    var pulso = 0.90 + 0.10 * Math.sin(tSeg * 3.4);
    var radioExt = 34 * (0.75 + 0.25 * intensidad);
    var radioInt = 14.5 * (0.75 + 0.25 * intensidad);
    var tamHalo = 200 * pulso;
    var i;
    var ang;
    var r;

    ctx.save();
    ctx.globalAlpha = intensidad;
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(spriteHaloEstrella, x - tamHalo * 0.5, y - tamHalo * 0.5, tamHalo, tamHalo);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = intensidad;
    ctx.fillStyle = "#ffd65c";
    ctx.beginPath();
    for (i = 0; i < 10; i++) {
        ang = -Math.PI / 2 + (i * Math.PI) / 5;
        r = (i % 2 === 0) ? radioExt : radioInt;
        if (i === 0) {
            ctx.moveTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
        } else {
            ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
        }
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(x, y, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function proyectarYGuardar(x, y, z, cosY, sinY, cosP, sinP, elemento) {
    var xr = x * cosY - z * sinY;
    var zr = x * sinY + z * cosY;
    var yr = y - 1.35;

    var yCam = yr * cosP - zr * sinP;
    var zCam = yr * sinP + zr * cosP;
    var profundidad = DISTANCIA_CAMARA - zCam;

    if (profundidad <= 0.6) {
        return;
    }

    var factor = (ESCALA_PROYECCION * DISTANCIA_CAMARA) / profundidad;
    elemento.px = CENTRO_X + xr * factor;
    elemento.py = CENTRO_Y - yCam * factor;
    elemento.escala = factor;

    var idx = Math.floor(((PROF_MAX - profundidad) / (PROF_MAX - PROF_MIN)) * (NUM_CAPAS_Z - 1));
    if (idx < 0) {
        idx = 0;
    } else if (idx >= NUM_CAPAS_Z) {
        idx = NUM_CAPAS_Z - 1;
    }

    if (elemento.tipoObjeto === 0) {
        if (idx < NUM_CAPAS_Z * 0.34) {
            elemento.nivel = 0;
        } else if (idx < NUM_CAPAS_Z * 0.68) {
            elemento.nivel = 1;
        } else {
            elemento.nivel = 2;
        }
    }

    capasZ[idx].push(elemento);
}

function dibujarEscena3D(progresoIntro, tSeg, anguloGrados) {
    var radY = (anguloGrados * Math.PI) / 180;
    var cosY = Math.cos(radY);
    var sinY = Math.sin(radY);
    var cosP = Math.cos(ANGULO_PICADO);
    var sinP = Math.sin(ANGULO_PICADO);

    var i;
    var j;
    var punto;
    var guirnalda;
    var bola;
    var luz;
    var cubeta;
    var item;
    var w;
    var h;
    var sx;
    var sy;
    var diamBola;
    var diamCuenta;
    var lucesActivas = 0;
    var letrasActivas = 0;

    // Variables para las luces LED en una sola pasada aditiva
    var lucesVisibles = [];
    var xr;
    var zr;
    var yr;
    var yCam;
    var zCam;
    var profundidad;
    var factor;
    var normProf;
    var diamLuz;
    var parpadeoLuz;

    if (!ctxTree) {
        return { lights: 0, letters: 0 };
    }

    ctxTree.clearRect(0, 0, ANCHO_BASE, ALTO_BASE);
    vaciarCapasZ();

    // Proyectar letras activas
    for (i = 0; i < puntosTipograficos.length; i++) {
        punto = puntosTipograficos[i];
        if (progresoIntro >= punto.aparicion) {
            letrasActivas += punto.numLetras;
            proyectarYGuardar(punto.x, punto.y, punto.z, cosY, sinY, cosP, sinP, punto);
        }
    }

    // Proyectar guirnaldas
    for (i = 0; i < puntosGuirnalda.length; i++) {
        guirnalda = puntosGuirnalda[i];
        if (progresoIntro >= guirnalda.aparicion) {
            proyectarYGuardar(guirnalda.x, guirnalda.y, guirnalda.z, cosY, sinY, cosP, sinP, guirnalda);
        }
    }

    // Proyectar bolas navidenas
    for (i = 0; i < bolasArbol.length; i++) {
        bola = bolasArbol[i];
        if (progresoIntro >= bola.aparicion) {
            proyectarYGuardar(bola.x, bola.y, bola.z, cosY, sinY, cosP, sinP, bola);
        }
    }

    // Pintado ordenado de atras hacia delante (letras, bolas y guirnaldas)
    for (i = 0; i < NUM_CAPAS_Z; i++) {
        cubeta = capasZ[i];
        for (j = 0; j < cubeta.length; j++) {
            item = cubeta[j];

            if (item.tipoObjeto === 0) {
                w = anchoPerfilAtlas[item.filaAtlas];
                h = altoPerfilAtlas[item.filaAtlas];
                sx = (item.nivel * 3 + item.variante) * CELDA_W;
                sy = item.filaAtlas * CELDA_H;
                ctxTree.drawImage(
                    atlasLetras,
                    sx,
                    sy,
                    w,
                    h,
                    Math.floor(item.px - w * 0.5),
                    Math.floor(item.py - h * 0.5),
                    w,
                    h
                );
            } else if (item.tipoObjeto === 1) {
                diamBola = Math.max(7, item.radioBase * item.escala * 2);
                ctxTree.drawImage(
                    atlasBolas,
                    item.indiceColor * 20,
                    0,
                    20,
                    20,
                    item.px - diamBola * 0.5,
                    item.py - diamBola * 0.5,
                    diamBola,
                    diamBola
                );
            } else {
                diamCuenta = Math.max(3.2, item.escala * 0.032);
                ctxTree.drawImage(
                    atlasGuirnalda,
                    item.indiceColor * 8,
                    0,
                    8,
                    8,
                    item.px - diamCuenta * 0.5,
                    item.py - diamCuenta * 0.5,
                    diamCuenta,
                    diamCuenta
                );
            }
        }
    }

    // Proyectar las 900 luces LED y pintarlas en UNA sola pasada aditiva
    for (i = 0; i < lucesArbol.length; i++) {
        luz = lucesArbol[i];
        if (progresoIntro >= luz.aparicion) {
            lucesActivas++;
            xr = luz.x * cosY - luz.z * sinY;
            zr = luz.x * sinY + luz.z * cosY;
            yr = luz.y - 1.35;
            yCam = yr * cosP - zr * sinP;
            zCam = yr * sinP + zr * cosP;
            profundidad = DISTANCIA_CAMARA - zCam;

            if (profundidad > 0.6) {
                factor = (ESCALA_PROYECCION * DISTANCIA_CAMARA) / profundidad;
                luz.px = CENTRO_X + xr * factor;
                luz.py = CENTRO_Y - yCam * factor;
                luz.escala = factor;
                normProf = (PROF_MAX - profundidad) / (PROF_MAX - PROF_MIN);
                if (normProf < 0) {
                    normProf = 0;
                } else if (normProf > 1) {
                    normProf = 1;
                }
                luz.atenuacion = normProf < 0.45 ? 0.28 : (0.55 + 0.45 * normProf);
                lucesVisibles.push(luz);
            }
        }
    }

    if (lucesVisibles.length > 0) {
        ctxTree.globalCompositeOperation = "lighter";
        for (i = 0; i < lucesVisibles.length; i++) {
            luz = lucesVisibles[i];
            parpadeoLuz = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(tSeg * luz.velocidad + luz.fase));
            diamLuz = Math.max(10, luz.escala * 0.135);
            ctxTree.globalAlpha = parpadeoLuz * luz.atenuacion;
            ctxTree.drawImage(
                atlasLuces,
                luz.indiceColor * 24,
                0,
                24,
                24,
                luz.px - diamLuz * 0.5,
                luz.py - diamLuz * 0.5,
                diamLuz,
                diamLuz
            );
        }
        ctxTree.globalAlpha = 1;
        ctxTree.globalCompositeOperation = "source-over";
    }

    // Estrella superior dorada a partir del 58%
    if (progresoIntro >= 0.58) {
        var yrEst = 3.06 - 1.35;
        var yCamEst = yrEst * cosP;
        var zCamEst = yrEst * sinP;
        var profEst = DISTANCIA_CAMARA - zCamEst;
        var factorEst = (ESCALA_PROYECCION * DISTANCIA_CAMARA) / profEst;
        var pxEst = CENTRO_X;
        var pyEst = CENTRO_Y - yCamEst * factorEst;
        var intEstrella = Math.min(1, (progresoIntro - 0.58) / 0.06);

        dibujarEstrellaSuperior(ctxTree, pxEst, pyEst, intEstrella, tSeg);
    }

    return {
        lights: lucesActivas,
        letters: letrasActivas
    };
}

// ---------- Actualizacion de mensaje superior y HUD ----------

function actualizarMensaje(progresoIntro) {
    var fraccionMsg = 0;
    var maxLongitud = 0;
    var letrasVisibles = 0;
    var f;
    var casillasFila;
    var i;
    var casilla;

    for (f = 0; f < filasCasillas.length; f++) {
        if (filasCasillas[f].length > maxLongitud) {
            maxLongitud = filasCasillas[f].length;
        }
    }

    if (progresoIntro >= 0.85) {
        fraccionMsg = Math.min(1, (progresoIntro - 0.85) / 0.13);
        letrasVisibles = Math.floor(fraccionMsg * maxLongitud);
    }

    if (letrasVisibles === ultimasLetrasReveladas) {
        return;
    }
    ultimasLetrasReveladas = letrasVisibles;

    for (f = 0; f < filasCasillas.length; f++) {
        casillasFila = filasCasillas[f];
        for (i = 0; i < casillasFila.length; i++) {
            casilla = casillasFila[i];
            if (casilla.esEspacio) {
                continue;
            }
            if (i < letrasVisibles) {
                casilla.nodo.className = "casilla-msg " + casilla.claseColor;
            } else {
                casilla.nodo.className = "casilla-msg bloque-apagado";
            }
        }
    }
}

function actualizarHud(ahora, anguloGrados, luces, letras, forzar) {
    if (!forzar && (ahora - ultimoHudMs) < 100) {
        return;
    }
    ultimoHudMs = ahora;

    var rotTexto = (anguloGrados % 360).toFixed(1) + "\u00B0";
    var nuevoHtml =
        "rotation: " + rotTexto + "<br>" +
        "lights: " + luces + "<br>" +
        "letters: " + formatearMiles(letras);

    if (nuevoHtml !== ultimoTextoHud) {
        capaHud.innerHTML = nuevoHtml;
        ultimoTextoHud = nuevoHtml;
    }
}

// ---------- Bucle principal y control de eventos ----------

function ajustarTamano() {
    var lienzos = [canvasSky, canvasTree, canvasSnow];
    var i;

    for (i = 0; i < lienzos.length; i++) {
        if (lienzos[i]) {
            lienzos[i].width = ANCHO_BASE;
            lienzos[i].height = ALTO_BASE;
        }
    }
}

function actualizarEscena(ahoraOpcional) {
    var ahora = ahoraOpcional || new Date().getTime();
    var dt = (ahora - ultimoFrameMs) / 1000;
    if (dt > 0.1) {
        dt = 0.033;
    }
    ultimoFrameMs = ahora;

    var tSeg = (ahora - tiempoInicio) / 1000;
    var progresoIntro = Math.min(1, (ahora - tiempoInicio) / DURACION_INTRO);
    var anguloGrados = tSeg * VELOCIDAD_GIRO;

    dibujarCielo(progresoIntro, tSeg, dt);
    var contadores = dibujarEscena3D(progresoIntro, tSeg, anguloGrados);
    dibujarNievePrimerPlano(tSeg, dt);
    actualizarMensaje(progresoIntro);
    actualizarHud(ahora, anguloGrados, contadores.lights, contadores.letters, Boolean(ahoraOpcional === undefined));
}

function cicloAnimacion() {
    var inicioFrame = new Date().getTime();
    actualizarEscena(inicioFrame);
    var duracion = new Date().getTime() - inicioFrame;
    var espera = 33 - duracion;
    if (espera < 16) {
        espera = 16;
    }
    temporizadorAnimacion = setTimeout(cicloAnimacion, espera);
}

function iniciar() {
    canvasSky = document.getElementById("sky");
    canvasTree = document.getElementById("tree");
    canvasSnow = document.getElementById("snow");
    capaMsg = document.getElementById("msg");
    capaHud = document.getElementById("hud");

    if (!canvasSky || !canvasTree || !canvasSnow) {
        return;
    }

    ctxSky = canvasSky.getContext("2d");
    ctxTree = canvasTree.getContext("2d");
    ctxSnow = canvasSnow.getContext("2d");

    ajustarTamano();
    prepararAtlasLetras();
    prepararAtlasDecoracion();
    prepararCieloFijo();
    inicializarCapasZ();
    construirEstrellasYNieve();
    construirGeometriaArbol();
    construirMensajeSuperior();

    tiempoInicio = new Date().getTime();
    ultimoFrameMs = tiempoInicio;
    ultimoHudMs = 0;

    window.addEventListener("resize", ajustarTamano, false);

    if (temporizadorAnimacion !== null) {
        clearTimeout(temporizadorAnimacion);
    }
    cicloAnimacion();
}

window.onload = iniciar;
