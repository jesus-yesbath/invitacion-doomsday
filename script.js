import * as THREE from "three";

// =========================================================================
// ⚙️ CONFIGURACIÓN: cambia aquí tus datos
// =========================================================================
const CONFIG = {
  nombre: "Pequeña Agente Nutria 🦦",                 // ej. "Agente Sofía"
  telefono: "527201876545",               // TU WhatsApp: 52 + tus 10 dígitos, sin espacios
  fecha: "2026-12-25T00:00:00",           // cuando sepas la hora: "2026-12-25T19:30:00"
  horaTexto: "Hora por confirmar",        // ej. "7:30 pm"
  musica: "musica.mp3",                   // archivo de audio en la misma carpeta (opcional)
  mensajeWhats: "¡Misión aceptada! 🍿 Nos vemos el 25 en el cine.",
};

const esCelular = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

// ---- Intro ----
const intro = document.getElementById("intro");
const boton = document.getElementById("btnAceptar");
const contenido = document.getElementById("contenido");
const canvas = document.getElementById("escena");
const btnDetalles = document.getElementById("btnDetalles");

let formarEscena = false;

// ---- Máquina de escribir ----
const tituloIntro = document.getElementById("tituloIntro");
const textoTitulo = `${CONFIG.nombre}, tienes una misión`;

function escribir(i = 0) {
  if (!tituloIntro) return;
  tituloIntro.textContent = textoTitulo.slice(0, i);
  if (i < textoTitulo.length) {
    setTimeout(() => escribir(i + 1), 70 + Math.random() * 60);
  } else {
    setTimeout(() => {
      tituloIntro.classList.remove("escribiendo");
      document.querySelectorAll(".aparece-despues").forEach((el) => el.classList.add("listo"));
    }, 500);
  }
}
setTimeout(() => escribir(), 900);

// ---- Desintegrar un texto en partículas ----
function desintegrar(elemento) {
  if (!elemento) return;
  const rect = elemento.getBoundingClientRect();
  const estilo = getComputedStyle(elemento);

  const ancho = Math.ceil(rect.width);
  const alto = Math.ceil(rect.height);
  if (ancho <= 0 || alto <= 0) return;

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext("2d");
  c.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  c.fillStyle = estilo.color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(elemento.textContent, ancho / 2, alto / 2);

  const datos = c.getImageData(0, 0, ancho, alto).data;
  const colores = ["#b6ff9e", "#b6ff9e", "#b6ff9e", "#6dff8f", "#ff5a66"];
  const particulasTexto = [];
  for (let y = 0; y < alto; y += 2) {
    for (let x = 0; x < ancho; x += 2) {
      if (datos[(y * ancho + x) * 4 + 3] < 128) continue;
      particulasTexto.push({
        x: rect.left + x,
        y: rect.top + y,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -Math.random() * 0.6,
        alfa: 1,
        retraso: (x / ancho) * 40 + Math.random() * 10,
        color: colores[Math.floor(Math.random() * colores.length)],
      });
    }
  }

  elemento.style.visibility = "hidden";
  const capa = document.createElement("canvas");
  capa.width = window.innerWidth;
  capa.height = window.innerHeight;
  capa.style.cssText = "position:fixed;inset:0;z-index:3;pointer-events:none;";
  document.body.appendChild(capa);
  const ctx = capa.getContext("2d");

  function cuadro() {
    ctx.clearRect(0, 0, capa.width, capa.height);
    let vivas = 0;
    for (const p of particulasTexto) {
      if (p.alfa <= 0) continue;
      vivas++;
      if (p.retraso > 0) {
        p.retraso--;
      } else {
        p.vx += (Math.random() - 0.5) * 0.15;
        p.vy -= 0.04;
        p.x += p.vx;
        p.y += p.vy;
        p.alfa -= 0.012;
      }
      ctx.globalAlpha = Math.max(0, p.alfa);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 2, 2);
    }
    if (vivas > 0) requestAnimationFrame(cuadro);
    else capa.remove();
  }
  cuadro();
}

// ---- Música con efecto de "señal interceptada" ----
const musica = document.getElementById("musica");
const btnSonido = document.getElementById("btnSonido");
let hayMusica = false;

if (musica) {
  musica.src = CONFIG.musica;
  musica.addEventListener("canplay", () => { hayMusica = true; });
  musica.addEventListener("error", () => { hayMusica = false; });
}

let audioCtx, mezclaSucia, mezclaLimpia, volumenGeneral, intervaloGlitch;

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

  fuente.connect(distorsion).connect(radio).connect(mezclaSucia).connect(volumenGeneral);
  fuente.connect(mezclaLimpia).connect(volumenGeneral);
  volumenGeneral.connect(audioCtx.destination);
}

function iniciarGlitch() {
  clearInterval(intervaloGlitch);
  intervaloGlitch = setInterval(() => {
    if (Math.random() < 0.45 && audioCtx && mezclaSucia) {
      const ahora = audioCtx.currentTime;
      const corte = 0.04 + Math.random() * 0.12;
      mezclaSucia.gain.setValueAtTime(0.05, ahora);
      mezclaSucia.gain.setValueAtTime(0.5, ahora + corte);
    }
  }, 250);
}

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
  if (!hayMusica || !musica) return;
  try {
    prepararEfectos();
  } catch (e) {
    musica.play().catch(() => {});
    btnSonido?.classList.add("visible");
    return;
  }
  musica.play().then(() => {
    btnSonido?.classList.add("visible");
    cambiarSenal(false, 1);
    setTimeout(() => cambiarSenal(true, 2.8), 1200);
  }).catch(() => {});
}

btnSonido?.addEventListener("click", () => {
  const silenciar = btnSonido.textContent === "🔊";
  btnSonido.textContent = silenciar ? "🔇" : "🔊";
  if (volumenGeneral) volumenGeneral.gain.value = silenciar ? 0 : 0.7;
  else if (musica) musica.muted = silenciar;
});

boton?.addEventListener("click", () => {
  intro?.classList.add("oculta");
  contenido?.classList.add("visible");
  iniciarMusica();
  setTimeout(() => { formarEscena = true; }, 800);
  setTimeout(() => {
    btnDetalles?.classList.add("visible");
    desintegrar(document.querySelector(".titulo"));
  }, 4500);
});

canvas?.addEventListener("click", () => {
  formarEscena = !formarEscena;
  cambiarSenal(formarEscena);
});

// ---- Escena, cámara y renderer ----
const escena = new THREE.Scene();
escena.background = new THREE.Color(0x030704);

const camara = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1000);

function actualizarCamara() {
  const aspect = window.innerWidth / window.innerHeight;
  camara.aspect = aspect;
  const mitadAncho = 4.15;
  const tanMitadFov = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const distancia = Math.max(8.6, mitadAncho / (tanMitadFov * aspect));
  camara.position.set(0, 0.0, distancia);
  camara.lookAt(0, 0.0, 0);
  camara.updateProjectionMatrix();
}
actualizarCamara();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
const pixelRatio = Math.min(window.devicePixelRatio, esCelular ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);

// ---- Datos de las partículas ----
const CANTIDAD = esCelular ? 29000 : 42000;
const posInicial = new Float32Array(CANTIDAD * 3);
const posDestino = new Float32Array(CANTIDAD * 3);
const colores = new Float32Array(CANTIDAD * 3);
const tamanos = new Float32Array(CANTIDAD);
const tipos = new Float32Array(CANTIDAD); // 0 = sólido, 1 = energía, 2 = humo/brasas
const fases = new Float32Array(CANTIDAD);

// Paleta cine y atmósfera
const cHumoOscuro = new THREE.Color(0x06140a);
const cHumoClaro = new THREE.Color(0x1f6b35);
const cVerdeBrillo = new THREE.Color(0x9dffb0);
const cRojoOscuro = new THREE.Color(0x2a0507);
const cRojo = new THREE.Color(0xff2a3a);
const cRojoBrillo = new THREE.Color(0xff7a85);

// Paleta Doctor Doom
const cDoomCapuchaOsc = new THREE.Color(0x101a12);
const cDoomCapuchaMed = new THREE.Color(0x283a2b);
const cDoomMetalOsc = new THREE.Color(0x2b2927);
const cDoomMetalLuz = new THREE.Color(0xa69688);
const cLuzCalidaBorde = new THREE.Color(0xf08c3a);

// Paleta Iron Man
const cIronRojoOsc = new THREE.Color(0x4a0905);
const cIronRojo = new THREE.Color(0xd12619);
const cIronOro = new THREE.Color(0xe3a542);
const cIronOroBrillo = new THREE.Color(0xffe6a3);
const cArcReactor = new THREE.Color(0x9beeff);
const cBlancoEnergia = new THREE.Color(0xffffff);

// 1) Posiciones iniciales: vórtice en espiral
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

// Pantalla gigante: 6.8 x 3.6 unidades (x: [-3.40, +3.40], y: [-0.35, +3.25])
// Personajes en la mitad superior (y: [1.05, 3.18]); texto en zona oscura limpia abajo (y: [-0.30, 0.98])
const ESCALA_PANTALLA = 0.56;
const OFFSET_Y_PANTALLA = 1.85;
const Z_PANTALLA = -1.38;
const escalaTamMovil = esCelular ? 1.2 : 1;

function agregarEnPantalla(xOrig, yOrig, zOrig, color, tamano, tipo = 0) {
  const x = xOrig * ESCALA_PANTALLA;
  const y = OFFSET_Y_PANTALLA + yOrig * ESCALA_PANTALLA;
  if (x < -3.25 || x > 3.25 || y < 1.05 || y > 3.18) return;
  const z = Z_PANTALLA + zOrig * 0.14;
  agregarParticula(x, y, z, color, tamano * escalaTamMovil, tipo);
}

function dibujoAParticulas({
  ancho,
  alto,
  paso,
  escala,
  centroX,
  centroY,
  z,
  grosor,
  tamano,
  tipo,
  dispersion = 1,
  dibujar,
}) {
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
      if (datos[p + 3] < 128) continue;

      color.setRGB(datos[p] / 255, datos[p + 1] / 255, datos[p + 2] / 255, THREE.SRGBColorSpace);

      const px = centroX + (x - ancho / 2 + (Math.random() - 0.5) * paso * dispersion) * escala;
      const py = centroY - (y - alto / 2 + (Math.random() - 0.5) * paso * dispersion) * escala;
      const pz = z + (Math.random() - 0.5) * grosor;
      agregarParticula(px, py, pz, color, tamano, tipo);
    }
  }
}

// =========================================================================
// CAPA 1 (FONDO): HUMO VERDE Y ROJO
// =========================================================================
for (let i = 0; i < (esCelular ? 1200 : 1800); i++) {
  const x = (Math.random() - 0.5) * 11;
  const y = (Math.random() - 0.5) * 7.5;
  const z = -2.2 - Math.random() * 2.5;
  const cercania = Math.max(0, 1 - Math.hypot(x * 0.2, (y - 1.2) * 0.35));
  const esRojo = Math.random() < 0.35;
  const color = (esRojo ? cRojoOscuro : cHumoOscuro).clone()
    .lerp(esRojo ? cRojo : cHumoClaro, cercania * (0.4 + 0.6 * Math.random()) * (esRojo ? 0.6 : 1));
  agregarParticula(x, y, z, color, 0.24 + Math.random() * 0.24, 2);
}

// =========================================================================
// CAPA 2: PANTALLA GRANDE CON DOOM VS IRON MAN ARRIBA + "¿VAMOS?" ABAJO
// =========================================================================

// 2A) Fondo oscuro de la pantalla
dibujoAParticulas({
  ancho: 700, alto: 380, paso: esCelular ? 14 : 12, escala: 0.01,
  centroX: 0, centroY: 1.45, z: -1.48, grosor: 0.04,
  tamano: esCelular ? 0.11 : 0.095, tipo: 0,
  dibujar: (ctx) => {
    ctx.fillStyle = "#08170c";
    ctx.fillRect(10, 10, 680, 360);
  },
});

// 2B) Doctor Doom arriba a la izquierda
const shiftDoom = -0.35;
const metaCapucha = idx + (esCelular ? 2400 : 3600);
let intentos = 0;
while (idx < metaCapucha && intentos < 45000) {
  intentos++;
  const y = -1.43 + Math.random() * 3.8;
  let xMin, xMax;
  if (y > 0.35) {
    const t = (y - 0.35) / 2.15;
    xMin = -2.6 + Math.pow(t, 1.75) * 1.72;
    xMax = t > 0.72 ? -0.4 - (t - 0.72) * 1.65 : -1.16 + Math.sin(t * Math.PI) * 0.28;
  } else {
    const t = (0.35 - y) / 3.2;
    xMin = -3.45 - t * 0.4;
    xMax = -0.82 + t * 0.24;
  }

  const rSesgado = Math.random() < 0.45 ? 1 - Math.pow(Math.random(), 2.2) : Math.random();
  const x = xMin + rSesgado * (xMax - xMin);
  const relX = (x - xMin) / Math.max(0.01, xMax - xMin);

  const profundidad = Math.sin(Math.min(1, relX * 1.08) * Math.PI) * 1.12;
  const z = (Math.random() < 0.5 ? 1 : -1) * profundidad * Math.pow(Math.random(), 0.5);

  const pliegue = 0.5 + 0.5 * Math.sin(y * 5.8 + x * 4.2);
  const color = cDoomCapuchaOsc.clone().lerp(cDoomCapuchaMed, pliegue * 0.75);
  if (relX > 0.85) {
    color.lerp(cLuzCalidaBorde, Math.pow((relX - 0.85) / 0.15, 1.2) * 0.85);
  }
  agregarEnPantalla(x + shiftDoom, y, z, color, relX > 0.88 ? 0.032 : 0.04, 0);
}

const metaMascara = idx + (esCelular ? 1700 : 2500);
intentos = 0;
while (idx < metaMascara && intentos < 40000) {
  intentos++;
  const y = 0.36 + Math.random() * 1.58;
  const t = (y - 0.36) / 1.58;

  let perfilX = -0.55;
  if (t > 0.68) perfilX = -0.5 - (t - 0.68) * 0.36;
  else if (t > 0.54) perfilX = -0.59;
  else if (t > 0.36) {
    const nt = 1 - Math.abs(t - 0.44) / 0.1;
    perfilX = -0.56 + Math.max(0, nt) * 0.19;
  } else if (t > 0.22) perfilX = -0.53;
  else perfilX = -0.51 - (0.22 - t) * 0.34;

  const xBack = -1.32 + Math.abs(t - 0.5) * 0.24;
  const u = Math.random() < 0.65 ? 1 - Math.pow(Math.random(), 2.6) : Math.random();
  const x = xBack + u * (perfilX - xBack);
  const relFront = (x - xBack) / Math.max(0.01, perfilX - xBack);

  if (t > 0.55 && t < 0.65 && relFront > 0.55 && relFront < 0.88) continue;

  const zMax = Math.sqrt(Math.max(0, 1 - Math.pow(relFront, 2.15))) * 0.72;
  const z = (Math.random() < 0.5 ? 1 : -1) * zMax * Math.pow(Math.random(), 0.55);

  const color = cDoomMetalOsc.clone().lerp(cDoomMetalLuz, Math.pow(relFront, 0.85) * 0.72);
  if (t < 0.27 && relFront > 0.42 && Math.sin(x * 52) <= 0.15) {
    color.multiplyScalar(0.28);
  }
  if (relFront > 0.83) {
    color.lerp(cLuzCalidaBorde, ((relFront - 0.83) / 0.17) * 0.9);
  }
  agregarEnPantalla(x + shiftDoom, y, z, color, relFront > 0.8 ? 0.028 : 0.034, 0);
}

for (let i = 0; i < (esCelular ? 880 : 1240); i++) {
  const u = Math.random() * Math.PI * 0.86;
  const v = (Math.random() - 0.35) * Math.PI * 0.86;
  const r = 0.93 + (Math.random() - 0.5) * 0.035;
  const x = -2.42 + Math.cos(u) * Math.cos(v) * r;
  const y = -0.82 + Math.sin(u) * r;
  const z = 0.25 + Math.cos(u) * Math.sin(v) * r;

  const factorLuz = THREE.MathUtils.clamp((x + 2.75) * 0.72 + (y + 0.8) * 0.62, 0, 1);
  const color = cDoomMetalOsc
    .clone()
    .lerp(cDoomMetalLuz, factorLuz * 0.65)
    .lerp(cLuzCalidaBorde, Math.pow(factorLuz, 2.1) * 0.82);
  agregarEnPantalla(x + shiftDoom, y, z, color, 0.034, 0);
}

for (let i = 0; i < (esCelular ? 120 : 160); i++) {
  const ang = Math.random() * Math.PI * 2;
  const rad = Math.pow(Math.random(), 0.4) * 0.24;
  agregarEnPantalla(
    -1.1 + shiftDoom + Math.cos(ang) * rad * 0.78,
    -0.24 + Math.sin(ang) * rad,
    0.68,
    rad > 0.17 ? cIronOroBrillo : cIronOro,
    0.032,
    0
  );
}

// 2C) Iron Man arriba a la derecha
const shiftIron = 0.35;
const metaCasco = idx + (esCelular ? 1700 : 2500);
intentos = 0;
while (idx < metaCasco && intentos < 40000) {
  intentos++;
  const y = 0.42 + Math.random() * 1.65;
  const t = (y - 0.42) / 1.65;

  let frenteX;
  if (t > 0.72) frenteX = 0.48 + Math.pow((t - 0.72) / 0.28, 1.55) * 0.78;
  else if (t > 0.44) frenteX = 0.42 + (t - 0.44) * 0.21;
  else if (t > 0.22) frenteX = 0.44 + (0.44 - t) * 0.14;
  else frenteX = 0.47 + (0.22 - t) * 0.48;

  const nucaX =
    t > 0.55
      ? 2.12 - Math.pow((t - 0.55) / 0.45, 2.0) * 0.82
      : 2.12 - Math.pow((0.55 - t) / 0.55, 1.8) * 0.55;

  if (frenteX >= nucaX) continue;

  const u = Math.random() < 0.55 ? Math.pow(Math.random(), 1.9) : Math.random();
  const x = frenteX + u * (nucaX - frenteX);
  const relFrente = 1 - (x - frenteX) / (nucaX - frenteX);

  if (t > 0.43 && t < 0.52 && relFrente > 0.64 && relFrente < 0.89) continue;

  const perfilZ = Math.sin(Math.pow(relFrente, 0.75) * Math.PI);
  const zMax = Math.sqrt(Math.max(0.015, perfilZ)) * 0.72;
  const z = (Math.random() < 0.5 ? 1 : -1) * zMax * Math.pow(Math.random(), 0.55);

  const esMascaraDorada =
    relFrente > 0.64 && t > 0.06 && t < 0.74 && !(t < 0.25 && relFrente < 0.76);
  const bordePlaca = Math.abs(relFrente - 0.64) < 0.015 && t > 0.08 && t < 0.72;

  let color;
  if (bordePlaca) {
    color = cIronRojoOsc.clone().multiplyScalar(0.5);
  } else if (esMascaraDorada) {
    color = cIronOro.clone().lerp(cIronOroBrillo, Math.pow(relFrente, 1.8) * 0.8);
  } else {
    const brilloRojo = THREE.MathUtils.clamp(relFrente * 0.85 + t * 0.28, 0, 1);
    color = cIronRojoOsc.clone().lerp(cIronRojo, brilloRojo);
    if (relFrente > 0.86) color.lerp(cIronOroBrillo, 0.5);
  }

  agregarEnPantalla(x + shiftIron, y, z, color, relFrente > 0.78 ? 0.028 : 0.034, 0);
}

const metaTorso = idx + (esCelular ? 1500 : 2100);
intentos = 0;
while (idx < metaTorso && intentos < 35000) {
  intentos++;
  const esBrazo = Math.random() < 0.45;

  if (!esBrazo) {
    const y = -1.43 + Math.random() * 1.83;
    const t = (0.4 - y) / 3.25;
    const xMin = 0.72 + Math.pow(t - 0.25, 2) * 0.66;
    const xMax = 2.78 + t * 0.45;
    const u = Math.random() < 0.5 ? Math.pow(Math.random(), 2.0) : Math.random();
    const x = xMin + u * (xMax - xMin);
    const relPecho = 1 - (x - xMin) / (xMax - xMin);
    const zMax = Math.sin(relPecho * Math.PI) * 1.1;
    const z = (Math.random() < 0.5 ? 1 : -1) * zMax * Math.pow(Math.random(), 0.5);

    const placaDorada = relPecho > 0.67 && y > -1.35 && y < 0.08;
    const color = placaDorada
      ? cIronOro.clone().lerp(cIronOroBrillo, relPecho * 0.65)
      : cIronRojoOsc.clone().lerp(cIronRojo, relPecho * 0.92);
    agregarEnPantalla(x + shiftIron, y, z, color, 0.036, 0);
  } else {
    const s = Math.random();
    const radioBrazo = 0.17 - s * 0.03;
    const ang = Math.random() * Math.PI * 2;
    const x = 2.05 + s * 0.58 + Math.cos(ang) * radioBrazo;
    const y = -0.82 + s * 1.28 + Math.sin(ang) * radioBrazo * 0.85;
    const z = 0.42 + s * 1.12 + Math.sin(ang + 1.1) * radioBrazo;
    const color =
      s > 0.78
        ? cIronOro.clone().lerp(cBlancoEnergia, (s - 0.78) / 0.22)
        : cIronRojo.clone().lerp(cIronOro, s * 0.5);
    agregarEnPantalla(x + shiftIron, y, z, color, 0.034, 0);
  }
}

// 2D) Ojos, Arc Reactor y Repulsor
for (let i = 0; i < (esCelular ? 130 : 180); i++) {
  agregarEnPantalla(
    -0.78 + shiftDoom + Math.random() * 0.16,
    1.28 + (Math.random() - 0.5) * 0.045,
    0.36,
    cIronOroBrillo,
    0.04,
    1
  );
}

for (let i = 0; i < (esCelular ? 170 : 240); i++) {
  const u = Math.random();
  agregarEnPantalla(
    0.62 + shiftIron + u * 0.36,
    1.17 + u * 0.08 + (Math.random() - 0.5) * 0.032,
    0.36 + u * 0.22,
    cBlancoEnergia,
    0.038,
    1
  );
}

const cantReactor = esCelular ? 220 : 320;
for (let i = 0; i < cantReactor; i++) {
  const esAnillo = i < cantReactor * 0.6;
  const ang = Math.random() * Math.PI * 2;
  const rad = esAnillo ? 0.14 + (Math.random() - 0.5) * 0.03 : Math.random() * 0.085;
  agregarEnPantalla(
    1.1 + shiftIron + Math.cos(ang) * rad * 0.55,
    -0.42 + Math.sin(ang) * rad,
    0.62 + Math.cos(ang) * rad * 0.72,
    esAnillo ? cArcReactor : cBlancoEnergia,
    esAnillo ? 0.042 : 0.052,
    1
  );
}

const cantRepulsor = esCelular ? 630 : 960;
const cantRayo = Math.floor(cantRepulsor * 0.3);
for (let i = 0; i < cantRepulsor; i++) {
  if (i < cantRayo) {
    const esDiag = i >= cantRayo * 0.7;
    const dist = (Math.random() - 0.5) * (esDiag ? 1.2 : 1.9);
    const color = cBlancoEnergia
      .clone()
      .lerp(cIronOroBrillo, Math.min(1, Math.abs(dist) * 0.85));
    agregarEnPantalla(
      2.63 + shiftIron + dist,
      0.46 + (esDiag ? dist * 0.35 : 0) + (Math.random() - 0.5) * 0.08,
      1.54,
      color,
      0.046,
      1
    );
  } else {
    const r = Math.pow(Math.random(), 2.1) * 0.55;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const color = cBlancoEnergia.clone().lerp(cLuzCalidaBorde, r / 0.55);
    agregarEnPantalla(
      2.63 + shiftIron + r * Math.sin(phi) * Math.cos(theta),
      0.46 + r * Math.sin(phi) * Math.sin(theta),
      1.54 + r * Math.cos(phi),
      color,
      0.042 + (1 - r / 0.55) * 0.032,
      1
    );
  }
}

// 2E) Texto súper nítido en la zona inferior limpia de la pantalla
dibujoAParticulas({
  ancho: 700, alto: 380, paso: esCelular ? 3 : 2, escala: 0.01,
  centroX: 0, centroY: 1.45, z: -1.2, grosor: 0.01,
  tamano: esCelular ? 0.058 : 0.044, tipo: 1, dispersion: 0.2,
  dibujar: (ctx) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#d9ffe0";
    ctx.font = "bold 88px sans-serif";
    ctx.fillText("¿VAMOS?", 350, 274);

    ctx.fillStyle = "#ff5a66";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("25 · DIC · FUNCIÓN ESPECIAL", 350, 338);
  },
});

// 2F) Marco luminoso de la pantalla grande
dibujoAParticulas({
  ancho: 700, alto: 380, paso: esCelular ? 4 : 3, escala: 0.01,
  centroX: 0, centroY: 1.45, z: -1.2, grosor: 0.03,
  tamano: esCelular ? 0.082 : 0.066, tipo: 1, dispersion: 0.4,
  dibujar: (ctx) => {
    ctx.strokeStyle = "#ff3b4a";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 680, 360);
  },
});

// =========================================================================
// CAPA 3: BUTACAS Y DOS PERSONAS DE ESPALDAS ABAJO DE LA PANTALLA
// =========================================================================
function dibujarPersona(ctx, x, inclinacion) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(inclinacion);
  ctx.beginPath(); ctx.roundRect(-70, 150, 140, 120, 50); ctx.fill(); ctx.stroke();
  ctx.fillRect(-16, 120, 32, 40);
  ctx.beginPath(); ctx.arc(0, 95, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

dibujoAParticulas({
  ancho: 760, alto: 330, paso: esCelular ? 4 : 3, escala: 0.0085,
  centroX: 0, centroY: -1.95, z: 1.2, grosor: 0.25,
  tamano: esCelular ? 0.068 : 0.052, tipo: 0,
  dibujar: (ctx) => {
    ctx.fillStyle = "#3a070b";
    ctx.strokeStyle = "#c21f2e";
    ctx.lineWidth = 4;
    [95, 285, 475, 665].forEach((x) => {
      ctx.beginPath(); ctx.roundRect(x - 80, 190, 160, 140, 24); ctx.fill(); ctx.stroke();
    });

    ctx.fillStyle = "#050a06";
    ctx.strokeStyle = "#7dff9a";
    ctx.lineWidth = 4;
    dibujarPersona(ctx, 285, 0.06);
    dibujarPersona(ctx, 475, -0.04);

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
for (let i = 0; i < (esCelular ? 1000 : 1500); i++) {
  const s = Math.random();
  const ang = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * (0.05 + s * 1.25);
  const x = Math.cos(ang) * r * 2.5;
  const y = 3.8 - s * 2.25 + Math.sin(ang) * r;
  const z = 3.0 - s * 4.3;
  const color = cVerdeBrillo.clone().lerp(cHumoClaro, s);
  agregarParticula(x, y, z, color, 0.05 + s * 0.06, 2);
}

while (idx < CANTIDAD) {
  const x = (Math.random() - 0.5) * 9.5;
  const y = -3.4 + Math.random() * 6.8;
  const z = -0.8 + Math.random() * 2.8;
  const esChispa = Math.random() < 0.5;
  const color = esChispa
    ? (Math.random() < 0.5 ? cVerdeBrillo : cRojoBrillo)
    : (Math.random() < 0.5 ? cRojo : cHumoClaro);
  agregarParticula(x, y, z, color, esChispa ? 0.045 : 0.12, 2);
}

function escalaBase() {
  return window.innerHeight * 0.65 * Math.sqrt(camara.position.z / 8.6);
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
        float ciclo = fract(uTiempo * 0.085 + aFase * 0.15915);
        pos.y += (ciclo - 0.5) * 1.45 * ease;
        pos.x += sin(uTiempo * 0.65 + aFase) * 0.16 * ease;
        vAlfa = mix(0.65, sin(ciclo * 3.14159265), ease);
      } else if (aTipo > 0.5) {
        vAlfa = 0.85 + 0.15 * sin(uTiempo * 4.0 + aFase);
      } else {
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
        col = mix(vColor, vec3(1.0), nucleo * 0.65);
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

  const velocidad = 0.45;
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

const final = document.getElementById("final");
const btnCerrar = document.getElementById("btnCerrar");
const btnSi = document.getElementById("btnSi");
const btnNo = document.getElementById("btnNo");
const respuesta = document.getElementById("respuesta");
const aceptado = document.getElementById("aceptado");

const elHora = document.getElementById("hora");
if (elHora) elHora.textContent = HORA_TEXTO;

btnDetalles?.addEventListener("click", () => final?.classList.add("abierta"));
btnCerrar?.addEventListener("click", () => final?.classList.remove("abierta"));
final?.addEventListener("click", (e) => {
  if (e.target === final) final.classList.remove("abierta");
});

const dosDigitos = (n) => String(n).padStart(2, "0");

function actualizarCuenta() {
  const falta = Math.max(0, FECHA_FUNCION - new Date());
  const seg = Math.floor(falta / 1000);

  document.getElementById("dias").textContent = Math.floor(seg / 86400);
  document.getElementById("horas").textContent = dosDigitos(Math.floor((seg % 86400) / 3600));
  document.getElementById("minutos").textContent = dosDigitos(Math.floor((seg % 3600) / 60));
  document.getElementById("segundos").textContent = dosDigitos(seg % 60);
}
actualizarCuenta();
setInterval(actualizarCuenta, 1000);

const textosNo = ["No", "¿Segur@?", "Piénsalo 🥺", "Nop", "Ni modo 😏", "¡Atrápame!"];
let intentosNo = 0;

function escapar(e) {
  e.preventDefault();
  intentosNo++;
  btnNo.textContent = textosNo[intentosNo % textosNo.length];

  const margen = 20;
  const maxX = Math.max(0, window.innerWidth - btnNo.offsetWidth - margen * 2);
  const maxY = Math.max(0, window.innerHeight - btnNo.offsetHeight - margen * 2);

  btnNo.style.position = "fixed";
  btnNo.style.zIndex = 25;
  btnNo.style.left = margen + Math.random() * maxX + "px";
  btnNo.style.top = margen + Math.random() * maxY + "px";

  btnSi.style.transform = `scale(${1 + Math.min(intentosNo, 6) * 0.08})`;
}

btnNo?.addEventListener("pointerenter", escapar);
btnNo?.addEventListener("pointerdown", escapar);

const btnWhats = document.getElementById("btnWhats");
if (btnWhats) {
  btnWhats.href = `https://wa.me/${CONFIG.telefono}?text=${encodeURIComponent(CONFIG.mensajeWhats)}`;
}

btnSi?.addEventListener("click", () => {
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
    setTimeout(() => p.remove(), 7000);
  }
}
