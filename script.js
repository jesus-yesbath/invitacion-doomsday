import * as THREE from "three";

// =========================================================================
// ⚙️ CONFIGURACIÓN: cambia aquí tus datos
// =========================================================================
const CONFIG = {
  nombre: "Agente Belem",                 // ej. "Agente Sofía"
  telefono: "7201876545",         // TU WhatsApp: 52 + tus 10 dígitos, sin espacios
  fecha: "2026-12-25T00:00:00",     // cuando sepas la hora: "2026-12-25T19:30:00"
  horaTexto: "Hora por confirmar",  // ej. "7:30 pm"
  musica: "musica.mp3",             // archivo de audio en la misma carpeta (opcional)
  mensajeWhats: "¡Misión aceptada! 🍿 Nos vemos el 25 en el cine.",
};

// ¿Es celular? (pantalla chica o táctil) → menos partículas para que no se trabe
const esCelular = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

// ---- Intro ----
const intro = document.getElementById("intro");
const boton = document.getElementById("btnAceptar");
const contenido = document.getElementById("contenido");
const canvas = document.getElementById("escena");

let formarEscena = false; // empieza como vórtice y se arma al aceptar la misión

// ---- Máquina de escribir ----
const tituloIntro = document.getElementById("tituloIntro");
const textoTitulo = `${CONFIG.nombre}, tienes una misión`;

function escribir(i = 0) {
  tituloIntro.textContent = textoTitulo.slice(0, i);
  if (i < textoTitulo.length) {
    setTimeout(() => escribir(i + 1), 70 + Math.random() * 60); // ritmo irregular, como alguien tecleando
  } else {
    setTimeout(() => {
      tituloIntro.classList.remove("escribiendo");
      document.querySelectorAll(".aparece-despues").forEach((el) => el.classList.add("listo"));
    }, 500);
  }
}
setTimeout(() => escribir(), 900);

// ---- Desintegrar un texto en partículas ----
// Dibuja el texto en un canvas invisible, lo convierte en puntos
// y los hace volar hacia arriba mientras se desvanecen (de izquierda a derecha)
function desintegrar(elemento) {
  const rect = elemento.getBoundingClientRect();
  const estilo = getComputedStyle(elemento);

  // 1) Dibujar el texto igualito en un canvas invisible
  const ancho = Math.ceil(rect.width);
  const alto = Math.ceil(rect.height);
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext("2d");
  c.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  c.fillStyle = estilo.color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(elemento.textContent, ancho / 2, alto / 2);

  // 2) Cada pixel pintado se vuelve una partícula
  const datos = c.getImageData(0, 0, ancho, alto).data;
  const colores = ["#b6ff9e", "#b6ff9e", "#b6ff9e", "#6dff8f", "#ff5a66"];
  const particulas = [];
  for (let y = 0; y < alto; y += 2) {
    for (let x = 0; x < ancho; x += 2) {
      if (datos[(y * ancho + x) * 4 + 3] < 128) continue;
      particulas.push({
        x: rect.left + x,
        y: rect.top + y,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -Math.random() * 0.6,
        alfa: 1,
        retraso: (x / ancho) * 40 + Math.random() * 10, // cuadros de espera: se deshace de izq. a der.
        color: colores[Math.floor(Math.random() * colores.length)],
      });
    }
  }

  // 3) Esconder el texto real y poner un canvas encima de toda la pantalla
  elemento.style.visibility = "hidden";
  const capa = document.createElement("canvas");
  capa.width = window.innerWidth;
  capa.height = window.innerHeight;
  capa.style.cssText = "position:fixed;inset:0;z-index:3;pointer-events:none;";
  document.body.appendChild(capa);
  const ctx = capa.getContext("2d");

  // 4) Animar: esperan su turno, luego flotan hacia arriba y se apagan
  function cuadro() {
    ctx.clearRect(0, 0, capa.width, capa.height);
    let vivas = 0;
    for (const p of particulas) {
      if (p.alfa <= 0) continue;
      vivas++;
      if (p.retraso > 0) {
        p.retraso--;
      } else {
        p.vx += (Math.random() - 0.5) * 0.15; // tiembla un poquito
        p.vy -= 0.04;                          // sube cada vez más rápido
        p.x += p.vx;
        p.y += p.vy;
        p.alfa -= 0.012;
      }
      ctx.globalAlpha = Math.max(0, p.alfa);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 2, 2);
    }
    if (vivas > 0) requestAnimationFrame(cuadro);
    else capa.remove(); // limpiar cuando ya no queda ninguna
  }
  cuadro();
}

// ---- Música con efecto de "señal interceptada" ----
const musica = document.getElementById("musica");
const btnSonido = document.getElementById("btnSonido");
let hayMusica = false;

musica.src = CONFIG.musica;
musica.addEventListener("canplay", () => { hayMusica = true; });
musica.addEventListener("error", () => { hayMusica = false; }); // si no hay archivo, no pasa nada

let audioCtx, mezclaSucia, mezclaLimpia, volumenGeneral, intervaloGlitch;

// Curva que "aplasta" la onda del sonido: eso es la distorsión
function curvaDistorsion(fuerza) {
  const n = 44100;
  const curva = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curva[i] = ((3 + fuerza) * x * 20 * (Math.PI / 180)) / (Math.PI + fuerza * Math.abs(x));
  }
  return curva;
}

function prepararEfectos() {
  audioCtx = new AudioContext();
  const fuente = audioCtx.createMediaElementSource(musica);

  // Camino SUCIO: distorsión + filtro tipo radio (quita graves y agudos)
  const distorsion = audioCtx.createWaveShaper();
  distorsion.curve = curvaDistorsion(400);
  distorsion.oversample = "4x";

  const radio = audioCtx.createBiquadFilter();
  radio.type = "bandpass";
  radio.frequency.value = 1400;
  radio.Q.value = 1.4;

  mezclaSucia = audioCtx.createGain();
  mezclaLimpia = audioCtx.createGain();
  volumenGeneral = audioCtx.createGain();

  mezclaSucia.gain.value = 0;
  mezclaLimpia.gain.value = 0;
  volumenGeneral.gain.value = 0.7;

  // fuente → distorsión → radio → mezclaSucia ─┐
  // fuente → mezclaLimpia ─────────────────────┼→ volumenGeneral → bocinas
  fuente.connect(distorsion).connect(radio).connect(mezclaSucia).connect(volumenGeneral);
  fuente.connect(mezclaLimpia).connect(volumenGeneral);
  volumenGeneral.connect(audioCtx.destination);
}

// Cortes aleatorios, como señal que se pierde
function iniciarGlitch() {
  clearInterval(intervaloGlitch);
  intervaloGlitch = setInterval(() => {
    if (Math.random() < 0.45) {
      const ahora = audioCtx.currentTime;
      const corte = 0.04 + Math.random() * 0.12;
      mezclaSucia.gain.setValueAtTime(0.05, ahora);
      mezclaSucia.gain.setValueAtTime(0.5, ahora + corte);
    }
  }, 250);
}

// limpio = true → se limpia la señal; false → se distorsiona
function cambiarSenal(limpio, segundos = 2.5) {
  if (!audioCtx) return;
  const ahora = audioCtx.currentTime;
  [mezclaSucia.gain, mezclaLimpia.gain].forEach((g) => {
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(g.value, ahora);
  });
  mezclaSucia.gain.linearRampToValueAtTime(limpio ? 0 : 0.5, ahora + segundos);
  mezclaLimpia.gain.linearRampToValueAtTime(limpio ? 0.8 : 0.05, ahora + segundos);

  if (limpio) {
    setTimeout(() => clearInterval(intervaloGlitch), segundos * 1000);
  } else {
    iniciarGlitch();
  }
}

function iniciarMusica() {
  if (!hayMusica) return;
  try {
    prepararEfectos();
  } catch (e) {
    musica.play().catch(() => {}); // si el navegador no soporta efectos, suena normal
    btnSonido.classList.add("visible");
    return;
  }
  musica.play().then(() => {
    btnSonido.classList.add("visible");
    cambiarSenal(false, 1);                     // empieza distorsionada
    setTimeout(() => cambiarSenal(true, 2.8), 1200); // se limpia mientras se arma la escena
  }).catch(() => {});
}

btnSonido.addEventListener("click", () => {
  const silenciar = btnSonido.textContent === "🔊";
  btnSonido.textContent = silenciar ? "🔇" : "🔊";
  if (volumenGeneral) volumenGeneral.gain.value = silenciar ? 0 : 0.7;
  else musica.muted = silenciar;
});

boton?.addEventListener("click", () => {
  intro?.classList.add("oculta");
  contenido?.classList.add("visible");
  iniciarMusica(); // los navegadores solo dejan sonar audio después de un clic
  setTimeout(() => { formarEscena = true; }, 800);
  // cuando la escena ya se armó: aparece el botón de detalles y el título sale volando
  setTimeout(() => {
    btnDetalles.classList.add("visible");
    desintegrar(document.querySelector(".titulo"));
  }, 4500);
});

// Clic en la pantalla: desarma / arma la escena
canvas.addEventListener("click", () => {
  formarEscena = !formarEscena;
  cambiarSenal(formarEscena); // vórtice = distorsionada, escena = limpia
});

// ---- Escena, cámara y renderer ----
const escena = new THREE.Scene();
escena.background = new THREE.Color(0x030704);

const camara = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1000);

function actualizarCamara() {
  const aspect = window.innerWidth / window.innerHeight;
  camara.aspect = aspect;
  // Distancia para que quepa el ancho de la escena (~7.6 unidades).
  // En celular (pantalla vertical) la cámara se aleja sola.
  const mitadAncho = 3.9;
  const tanMitadFov = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const distancia = Math.max(7.6, mitadAncho / (tanMitadFov * aspect));
  camara.position.set(0, 0.1, distancia);
  camara.lookAt(0, 0.1, 0);
  camara.updateProjectionMatrix();
}
actualizarCamara();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
const pixelRatio = Math.min(window.devicePixelRatio, esCelular ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);

// ---- Datos de las partículas ----
const CANTIDAD = esCelular ? 24000 : 34000;
const posInicial = new Float32Array(CANTIDAD * 3); // dónde están en el vórtice
const posDestino = new Float32Array(CANTIDAD * 3); // dónde quedan en la escena
const colores = new Float32Array(CANTIDAD * 3);
const tamanos = new Float32Array(CANTIDAD);
const tipos = new Float32Array(CANTIDAD); // 0 = sólido, 1 = energía (brilla y pulsa), 2 = humo/brasas
const fases = new Float32Array(CANTIDAD);

// Paleta
const cHumoOscuro = new THREE.Color(0x06140a);
const cHumoClaro = new THREE.Color(0x1f6b35);
const cVerdeBrillo = new THREE.Color(0x9dffb0);
const cDorado = new THREE.Color(0xffd27a);
const cRojoOscuro = new THREE.Color(0x2a0507);
const cRojo = new THREE.Color(0xff2a3a);
const cRojoBrillo = new THREE.Color(0xff7a85);

// 1) Posiciones iniciales: vórtice en espiral (lo mismo que hiciste en el paso 4)
const RADIO = 6.2;
const BRAZOS = 3;
const GIRO = 1.35;

for (let i = 0; i < CANTIDAD; i++) {
  const i3 = i * 3;
  const radio = Math.pow(Math.random(), 0.75) * RADIO;
  const anguloBrazo = ((i % BRAZOS) / BRAZOS) * Math.PI * 2;
  const anguloGiro = radio * GIRO;
  const dispersion = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.65;

  posInicial[i3] = Math.cos(anguloBrazo + anguloGiro) * radio + dispersion();
  posInicial[i3 + 1] = dispersion() * 0.55;
  posInicial[i3 + 2] = Math.sin(anguloBrazo + anguloGiro) * radio + dispersion();
}

// Guarda una partícula con su destino, color, tamaño y tipo
let idx = 0;
function agregarParticula(x, y, z, color, tamano = 0.05, tipo = 0, fase = Math.random() * Math.PI * 2) {
  if (idx >= CANTIDAD) return;
  const i3 = idx * 3;
  posDestino[i3] = x;
  posDestino[i3 + 1] = y;
  posDestino[i3 + 2] = z;
  colores[i3] = color.r;
  colores[i3 + 1] = color.g;
  colores[i3 + 2] = color.b;
  tamanos[idx] = tamano;
  tipos[idx] = tipo;
  fases[idx] = fase;
  idx++;
}

// ---- La técnica estrella: dibujar en un canvas y convertirlo en partículas ----
// Dibujas EN COLOR con el canvas 2D y cada pixel pintado se vuelve una partícula de ese color.
// centroX / centroY: dónde queda el dibujo en la escena 3D
// escala: cuántas unidades 3D mide cada pixel
function dibujoAParticulas({ ancho, alto, paso, escala, centroX, centroY, z, grosor, tamano, tipo, dibujar }) {
  const c = document.createElement("canvas");
  c.width = ancho;
  c.height = alto;
  const ctx = c.getContext("2d");
  dibujar(ctx);

  const datos = ctx.getImageData(0, 0, ancho, alto).data;
  const color = new THREE.Color();

  for (let y = 0; y < alto; y += paso) {
    for (let x = 0; x < ancho; x += paso) {
      const p = (y * ancho + x) * 4;
      if (datos[p + 3] < 128) continue; // pixel vacío

      color.setRGB(datos[p] / 255, datos[p + 1] / 255, datos[p + 2] / 255, THREE.SRGBColorSpace);

      // un poquito de azar para que no se vea como cuadrícula
      const px = centroX + (x - ancho / 2 + (Math.random() - 0.5) * paso) * escala;
      const py = centroY - (y - alto / 2 + (Math.random() - 0.5) * paso) * escala;
      const pz = z + (Math.random() - 0.5) * grosor;
      agregarParticula(px, py, pz, color, tamano, tipo);
    }
  }
}

// =========================================================================
// CAPA 1 (FONDO): HUMO VERDE
// Va primero para que lo demás se dibuje encima
// =========================================================================
for (let i = 0; i < (esCelular ? 1600 : 2600); i++) {
  const x = (Math.random() - 0.5) * 11;
  const y = (Math.random() - 0.5) * 7;
  const z = -2.2 - Math.random() * 2.5;
  const cercania = Math.max(0, 1 - Math.hypot(x * 0.22, (y - 0.9) * 0.4));
  const esRojo = Math.random() < 0.35;
  const color = (esRojo ? cRojoOscuro : cHumoOscuro).clone()
    .lerp(esRojo ? cRojo : cHumoClaro, cercania * (0.4 + 0.6 * Math.random()) * (esRojo ? 0.6 : 1));
  agregarParticula(x, y, z, color, 0.24 + Math.random() * 0.24, 2);
}

// =========================================================================
// CAPA 2: PANTALLA DE CINE CON "¿VAMOS?"
// =========================================================================

// Luz de la pantalla (relleno suave)
dibujoAParticulas({
  ancho: 640, alto: 280, paso: 7, escala: 0.0095, centroX: 0, centroY: 1.15, z: -1.4, grosor: 0.05,
  tamano: 0.1, tipo: 0,
  dibujar: (ctx) => {
    ctx.fillStyle = "#0f3018";
    ctx.fillRect(10, 10, 620, 260);
  },
});

// Marco y texto (tipo energía: brillan y pulsan)
dibujoAParticulas({
  ancho: 640, alto: 280, paso: esCelular ? 4 : 3, escala: 0.0095, centroX: 0, centroY: 1.15, z: -1.38, grosor: 0.04,
  tamano: esCelular ? 0.09 : 0.075, tipo: 1,
  dibujar: (ctx) => {
    ctx.strokeStyle = "#ff3b4a";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 620, 260);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#d9ffe0";
    ctx.font = "bold 120px sans-serif";
    ctx.fillText("¿VAMOS?", 320, 120);

    ctx.fillStyle = "#ff5a66";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("25 · DIC · FUNCIÓN ESPECIAL", 320, 222);
  },
});

// =========================================================================
// CAPA 3: BUTACAS Y DOS PERSONAS DE ESPALDAS CON PALOMITAS
// Se dibujan oscuras para que tapen la luz de la pantalla (efecto contraluz)
// =========================================================================
function dibujarPersona(ctx, x, inclinacion) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(inclinacion);
  // hombros
  ctx.beginPath(); ctx.roundRect(-70, 150, 140, 120, 50); ctx.fill(); ctx.stroke();
  // cuello
  ctx.fillRect(-16, 120, 32, 40);
  // cabeza
  ctx.beginPath(); ctx.arc(0, 95, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

dibujoAParticulas({
  ancho: 760, alto: 330, paso: esCelular ? 4 : 3, escala: 0.0095, centroX: 0, centroY: -1.5, z: 1.2, grosor: 0.25,
  tamano: esCelular ? 0.07 : 0.055, tipo: 0,
  dibujar: (ctx) => {
    // fila de 4 butacas
    ctx.fillStyle = "#3a070b";
    ctx.strokeStyle = "#c21f2e";
    ctx.lineWidth = 4;
    [95, 285, 475, 665].forEach((x) => {
      ctx.beginPath(); ctx.roundRect(x - 80, 190, 160, 140, 24); ctx.fill(); ctx.stroke();
    });

    // dos personas (contorno iluminado por la pantalla)
    ctx.fillStyle = "#050a06";
    ctx.strokeStyle = "#7dff9a";
    ctx.lineWidth = 4;
    dibujarPersona(ctx, 285, 0.06);   // un poquito inclinada hacia la otra
    dibujarPersona(ctx, 475, -0.04);

    // cubeta de palomitas entre los dos
    ctx.fillStyle = "#fff3c4";
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.arc(345 + i * 9, 196 + Math.sin(i * 2.1) * 8, 13, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(338, 205); ctx.lineTo(422, 205); ctx.lineTo(410, 285); ctx.lineTo(350, 285);
    ctx.closePath();
    ctx.fillStyle = "#e8fbe9";
    ctx.fill();
    ctx.fillStyle = "#e0202f";
    [352, 376, 400].forEach((x) => ctx.fillRect(x, 205, 10, 80));
  },
});

// =========================================================================
// CAPA 4 (ENCIMA): HAZ DEL PROYECTOR Y BRASAS
// =========================================================================

// Haz de luz del proyector: cono que sale de atrás hacia la pantalla
for (let i = 0; i < (esCelular ? 1000 : 1800); i++) {
  const s = Math.random();                        // 0 = proyector, 1 = pantalla
  const ang = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * (0.05 + s * 1.1);
  const x = Math.cos(ang) * r * 2.4;
  const y = 3.4 - s * 2.2 + Math.sin(ang) * r;
  const z = 3.0 - s * 4.3;
  const color = cVerdeBrillo.clone().lerp(cHumoClaro, s);
  agregarParticula(x, y, z, color, 0.05 + s * 0.06, 2);
}

// Brasas y chispas (rellena hasta llegar a CANTIDAD)
while (idx < CANTIDAD) {
  const x = (Math.random() - 0.5) * 9;
  const y = -3 + Math.random() * 6;
  const z = -0.8 + Math.random() * 2.8;
  const esChispa = Math.random() < 0.5;
  const color = esChispa
    ? (Math.random() < 0.5 ? cVerdeBrillo : cRojoBrillo)
    : (Math.random() < 0.5 ? cRojo : cHumoClaro);
  agregarParticula(x, y, z, color, esChispa ? 0.045 : 0.12, 2);
}

// Tamaño base de las partículas: si la cámara se alejó (celular), las agrandamos un poco
function escalaBase() {
  return window.innerHeight * 0.65 * Math.sqrt(camara.position.z / 7.6);
}

// ---- Geometría y ShaderMaterial ----
const geometria = new THREE.BufferGeometry();
geometria.setAttribute("position", new THREE.BufferAttribute(posDestino, 3));
geometria.setAttribute("aPosInicial", new THREE.BufferAttribute(posInicial, 3));
geometria.setAttribute("aColor", new THREE.BufferAttribute(colores, 3));
geometria.setAttribute("aTamano", new THREE.BufferAttribute(tamanos, 1));
geometria.setAttribute("aTipo", new THREE.BufferAttribute(tipos, 1));
geometria.setAttribute("aFase", new THREE.BufferAttribute(fases, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.NormalBlending,
  uniforms: {
    uTiempo: { value: 0 },
    uProgreso: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uEscalaBase: { value: escalaBase() },
  },
  vertexShader: /* glsl */ `
    uniform float uTiempo;
    uniform float uProgreso;
    uniform float uPixelRatio;
    uniform float uEscalaBase;

    attribute vec3 aPosInicial;
    attribute vec3 aColor;
    attribute float aTamano;
    attribute float aTipo;
    attribute float aFase;

    varying vec3 vColor;
    varying float vTipo;
    varying float vAlfa;

    void main() {
      float p = clamp(uProgreso, 0.0, 1.0);
      float ease = p < 0.5 ? 4.0 * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 3.0) * 0.5;

      // Vórtice girando + remolino durante la transición
      float angulo = (1.0 - ease) * uTiempo * 0.55 + sin(ease * 3.14159265) * (1.2 + aFase * 0.25);
      float s = sin(angulo);
      float c = cos(angulo);
      vec3 posVortice = vec3(
        aPosInicial.x * c - aPosInicial.z * s,
        aPosInicial.y,
        aPosInicial.x * s + aPosInicial.z * c
      );

      vec3 pos = mix(posVortice, position, ease);

      vAlfa = 1.0;
      if (aTipo > 1.5) {
        // Humo y brasas subiendo
        float ciclo = fract(uTiempo * 0.085 + aFase * 0.15915);
        pos.y += (ciclo - 0.5) * 1.45 * ease;
        pos.x += sin(uTiempo * 0.65 + aFase) * 0.16 * ease;
        vAlfa = mix(0.65, sin(ciclo * 3.14159265), ease);
      } else if (aTipo > 0.5) {
        // Energía: pulso suave
        vAlfa = 0.8 + 0.2 * sin(uTiempo * 4.0 + aFase);
      } else {
        // Sólidos: respiran un poquito
        pos.y += sin(uTiempo * 1.4 + aFase) * 0.006 * ease;
      }

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      float dist = max(0.5, -mvPosition.z);
      gl_PointSize = clamp(aTamano * uPixelRatio * uEscalaBase / dist, 1.2, 64.0);

      vColor = aColor;
      vTipo = aTipo;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vTipo;
    varying float vAlfa;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv) * 2.0;
      if (d > 1.0) discard;

      vec3 col = vColor;
      float alfa;

      if (vTipo > 1.5) {
        alfa = pow(1.0 - d, 2.2) * 0.36 * vAlfa;
      } else if (vTipo > 0.5) {
        float nucleo = exp(-d * d * 7.5);
        float halo = pow(1.0 - d, 1.8) * 0.72;
        col = mix(vColor, vec3(1.0), nucleo * 0.6);
        alfa = clamp(nucleo + halo, 0.0, 1.0) * vAlfa;
      } else {
        alfa = smoothstep(1.0, 0.22, d) * 0.95;
      }

      gl_FragColor = vec4(col, alfa);
      #include <colorspace_fragment>
    }
  `,
});

const particulas = new THREE.Points(geometria, material);
escena.add(particulas);

// ---- Parallax con mouse / dedo ----
const punteroObjetivo = { x: 0, y: 0 };
const punteroActual = { x: 0, y: 0 };

window.addEventListener("pointermove", (e) => {
  punteroObjetivo.x = (e.clientX / window.innerWidth) * 2 - 1;
  punteroObjetivo.y = (e.clientY / window.innerHeight) * 2 - 1;
});

// ---- Bucle de animación ----
const reloj = new THREE.Clock();
let progreso = 0;

function animar() {
  requestAnimationFrame(animar);

  const dt = Math.min(reloj.getDelta(), 0.05);
  const t = reloj.elapsedTime;

  const velocidad = 0.45; // ~2.2 s para armarse
  if (formarEscena && progreso < 1) {
    progreso = Math.min(1, progreso + dt * velocidad);
  } else if (!formarEscena && progreso > 0) {
    progreso = Math.max(0, progreso - dt * velocidad);
  }

  material.uniforms.uTiempo.value = t;
  material.uniforms.uProgreso.value = progreso;

  const factorPuntero = 1 - Math.exp(-5 * dt);
  punteroActual.x += (punteroObjetivo.x - punteroActual.x) * factorPuntero;
  punteroActual.y += (punteroObjetivo.y - punteroActual.y) * factorPuntero;

  const ease = progreso < 0.5 ? 4 * progreso ** 3 : 1 - Math.pow(-2 * progreso + 2, 3) / 2;

  // De vórtice inclinado a escena de frente
  particulas.rotation.y = Math.sin(t * 0.4) * 0.08 + punteroActual.x * 0.16;
  particulas.rotation.x = (1 - ease) * 0.92 + punteroActual.y * 0.08;
  particulas.position.y = Math.sin(t * 1.15) * 0.04;

  renderer.render(escena, camara);
}
animar();

// ---- Resize ----
window.addEventListener("resize", () => {
  actualizarCamara();
  const pr = Math.min(window.devicePixelRatio, esCelular ? 1.5 : 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uPixelRatio.value = pr;
  material.uniforms.uEscalaBase.value = escalaBase();
});

// =========================================================================
// PASO 7: TARJETA FINAL
// =========================================================================

const FECHA_FUNCION = new Date(CONFIG.fecha);
const HORA_TEXTO = CONFIG.horaTexto;

const btnDetalles = document.getElementById("btnDetalles");
const final = document.getElementById("final");
const btnCerrar = document.getElementById("btnCerrar");
const btnSi = document.getElementById("btnSi");
const btnNo = document.getElementById("btnNo");
const respuesta = document.getElementById("respuesta");
const aceptado = document.getElementById("aceptado");

document.getElementById("hora").textContent = HORA_TEXTO;

// Abrir / cerrar la tarjeta
btnDetalles.addEventListener("click", () => final.classList.add("abierta"));
btnCerrar.addEventListener("click", () => final.classList.remove("abierta"));
final.addEventListener("click", (e) => {
  if (e.target === final) final.classList.remove("abierta"); // clic afuera de la tarjeta
});

// ---- Cuenta regresiva ----
const dosDigitos = (n) => String(n).padStart(2, "0");

function actualizarCuenta() {
  const falta = Math.max(0, FECHA_FUNCION - new Date()); // milisegundos que faltan
  const seg = Math.floor(falta / 1000);

  document.getElementById("dias").textContent = Math.floor(seg / 86400);
  document.getElementById("horas").textContent = dosDigitos(Math.floor((seg % 86400) / 3600));
  document.getElementById("minutos").textContent = dosDigitos(Math.floor((seg % 3600) / 60));
  document.getElementById("segundos").textContent = dosDigitos(seg % 60);
}
actualizarCuenta();
setInterval(actualizarCuenta, 1000);

// ---- El botón "No" que se escapa ----
const textosNo = ["No", "¿Segur@?", "Piénsalo 🥺", "Nop", "Ni modo 😏", "¡Atrápame!"];
let intentosNo = 0;

function escapar(e) {
  e.preventDefault();
  intentosNo++;
  btnNo.textContent = textosNo[intentosNo % textosNo.length];

  const margen = 20;
  const maxX = window.innerWidth - btnNo.offsetWidth - margen;
  const maxY = window.innerHeight - btnNo.offsetHeight - margen;

  btnNo.style.position = "fixed";
  btnNo.style.zIndex = 25;
  btnNo.style.left = margen + Math.random() * maxX + "px";
  btnNo.style.top = margen + Math.random() * maxY + "px";

  // cada vez que intenta, el "Sí" crece un poquito
  btnSi.style.transform = `scale(${1 + Math.min(intentosNo, 6) * 0.08})`;
}

btnNo.addEventListener("pointerenter", escapar); // mouse: se va antes de que llegues
btnNo.addEventListener("pointerdown", escapar);  // celular: se va al tocarlo

// ---- Link de WhatsApp con el mensaje ya escrito ----
document.getElementById("btnWhats").href =
  `https://wa.me/${CONFIG.telefono}?text=${encodeURIComponent(CONFIG.mensajeWhats)}`;

// ---- Cuando dice que SÍ ----
btnSi.addEventListener("click", () => {
  respuesta.style.display = "none";
  btnNo.style.display = "none";
  aceptado.classList.add("visible");
  lluviaDePalomitas();
});

function lluviaDePalomitas() {
  for (let i = 0; i < 40; i++) {
    const p = document.createElement("span");
    p.className = "palomita";
    p.textContent = Math.random() < 0.8 ? "🍿" : "🎬";
    p.style.left = Math.random() * 100 + "vw";
    p.style.animationDuration = 2 + Math.random() * 3 + "s";
    p.style.animationDelay = Math.random() * 1.5 + "s";
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 7000); // limpiar cuando termine de caer
  }
}