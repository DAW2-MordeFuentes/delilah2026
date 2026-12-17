let canvas = document.getElementById("regalo")
let ctx = canvas.getContext("2d")

let particulas = []
let nieve = []

let cantidad = 30000
let cantidadNieve = 200

let lado = 180
let mitad = lado / 2
let angulo = 0.5
let progreso = 0
let tiempo = 0

// Adaptar el canvas a la pantalla

function ajustarPantalla() {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
}

ajustarPantalla()

window.addEventListener("resize", ajustarPantalla)

// Generar números aleatorios

function aleatorio(min, max) {
  return Math.random() * (max - min) + min
}

// Crear una partícula del regalo

function crearParticula(x, y, z, dorada) {

  let particula = {
    x: x,
    y: y,
    z: z,

    inicioX: aleatorio(-600, 600),
    inicioY: aleatorio(-400, 400),
    inicioZ: aleatorio(-400, 400),

    color: "",
    tamano: aleatorio(0.45, 0.85),
    brillo: aleatorio(0.65, 1),
    fase: aleatorio(0, Math.PI * 2)
  }

  if (dorada) {
    particula.color = "255, 201, 65"
  } else {
    particula.color = "242, 20, 50"
  }

  particulas.push(particula)
}

// Crear las seis caras del regalo

function crearCaja() {

  for (let i = 0; i < cantidad; i++) {

    let x = aleatorio(-mitad, mitad)
    let y = aleatorio(-mitad, mitad)
    let z = aleatorio(-mitad, mitad)

    let cara = Math.floor(Math.random() * 6)

    let dorada = false

    // Cara frontal y trasera

    if (cara == 0 || cara == 1) {

      if (cara == 0) {
        z = mitad
      } else {
        z = -mitad
      }

      if (Math.abs(x) < 12 || Math.abs(y) < 12) {
        dorada = true
      }
    }

    // Cara izquierda y derecha

    if (cara == 2 || cara == 3) {

      if (cara == 2) {
        x = mitad
      } else {
        x = -mitad
      }

      if (Math.abs(z) < 12 || Math.abs(y) < 12) {
        dorada = true
      }
    }

    // Cara superior e inferior

    if (cara == 4 || cara == 5) {

      if (cara == 4) {
        y = -mitad
      } else {
        y = mitad
      }

      if (Math.abs(x) < 12 || Math.abs(z) < 12) {
        dorada = true
      }
    }

    crearParticula(x, y, z, dorada)
  }
}

// Crear el lazo dorado

function crearLazo() {

  for (let i = 0; i < 3000; i++) {

    let t = aleatorio(0, Math.PI * 2)

    let x = 30 * (1 - Math.cos(t))

    let y = -mitad - 15 * Math.sin(t)
                   - 23 * (1 - Math.cos(t))

    let z = aleatorio(-1, 1)

    if (i % 2 == 0) {
      x = -x
    }

    x = x + aleatorio(-1, 1)
    y = y + aleatorio(-1, 1)

    crearParticula(x, y, z, true)
  }
}

// Crear el nudo central

function crearNudo() {

  for (let i = 0; i < 500; i++) {

    let x = aleatorio(-8, 8)
    let y = aleatorio(-mitad - 9, -mitad)
    let z = aleatorio(-6, 6)

    crearParticula(x, y, z, true)
  }
}

// Crear las partículas de nieve

function crearNieve() {

  for (let i = 0; i < cantidadNieve; i++) {

    let copo = {
      x: aleatorio(0, canvas.width),
      y: aleatorio(0, canvas.height),

      tamano: aleatorio(0.4, 1.8),
      velocidad: aleatorio(0.3, 1.2),
      brillo: aleatorio(0.2, 0.8),

      fase: aleatorio(0, Math.PI * 2)
    }

    nieve.push(copo)
  }
}

// Dibujar y mover la nieve

function animarNieve() {

  for (let i = 0; i < nieve.length; i++) {

    let copo = nieve[i]

    // Movimiento hacia abajo

    copo.y = copo.y + copo.velocidad

    // Movimiento lateral suave

    copo.x = copo.x + Math.sin(tiempo + copo.fase) * 0.3

    // Volver arriba cuando sale de la pantalla

    if (copo.y > canvas.height) {

      copo.y = -5
      copo.x = aleatorio(0, canvas.width)
    }

    ctx.fillStyle = "rgba(225, 237, 255," + copo.brillo + ")"

    ctx.beginPath()

    ctx.arc(
      copo.x,
      copo.y,
      copo.tamano,
      0,
      Math.PI * 2
    )

    ctx.fill()
  }
}

// Crear todos los elementos

crearCaja()
crearLazo()
crearNudo()
crearNieve()

// Animación principal

function animar() {

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  tiempo = tiempo + 0.04

  // Dibujar la nieve

  animarNieve()

  // Formación progresiva del regalo

  if (progreso < 1) {
    progreso = Math.min(1, progreso + 0.030)
  }

  // Rotación suave

  angulo = angulo + 0.003

  let centroX = canvas.width / 2
  let centroY = canvas.height * 0.56

  let escala = Math.min(canvas.width, canvas.height) / 350

  let puntos = []

  for (let i = 0; i < particulas.length; i++) {

    let p = particulas[i]

    // Desplazamiento hacia el regalo

    let x = p.inicioX + (p.x - p.inicioX) * progreso
    let y = p.inicioY + (p.y - p.inicioY) * progreso
    let z = p.inicioZ + (p.z - p.inicioZ) * progreso

    // Vibración reducida

    x = x + Math.sin(tiempo + p.fase) * 0.2
    y = y + Math.cos(tiempo + p.fase) * 0.2

    // Rotación horizontal

    let rotX = x * Math.cos(angulo) - z * Math.sin(angulo)

    let rotZ = x * Math.sin(angulo) + z * Math.cos(angulo)

    // Inclinación vertical

    let inclinacion = 0.28

    let rotY = y * Math.cos(inclinacion)
             + rotZ * Math.sin(inclinacion)

    let profundidad = -y * Math.sin(inclinacion)
                    + rotZ * Math.cos(inclinacion)

    // Perspectiva

    let perspectiva = 700 / (700 - profundidad)

    let pantallaX = centroX + rotX * perspectiva * escala
    let pantallaY = centroY + rotY * perspectiva * escala

    // Brillo de las partículas

    let brillo = p.brillo *
      (0.85 + Math.sin(tiempo + p.fase) * 0.15)

    puntos.push({
      x: pantallaX,
      y: pantallaY,
      z: profundidad,
      tamano: p.tamano * perspectiva * escala,
      color: p.color,
      brillo: brillo
    })
  }

  // Ordenar las partículas por profundidad

  puntos.sort(function(a, b) {
    return a.z - b.z
  })

  // Dibujar el regalo

  for (let i = 0; i < puntos.length; i++) {

    let p = puntos[i]

    ctx.fillStyle = "rgba(" + p.color + "," + p.brillo + ")"

    ctx.beginPath()

    ctx.arc(
      p.x,
      p.y,
      p.tamano,
      0,
      Math.PI * 2
    )

    ctx.fill()
  }

  requestAnimationFrame(animar)
}

animar()