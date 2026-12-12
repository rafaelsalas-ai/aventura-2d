// =====================================================
//  AVENTURA DE MONEDAS - Juego de plataformas 2D
//  Todo se dibuja con código (no necesitas imágenes).
// =====================================================

// ---------- 1. CONFIGURACIÓN BÁSICA ----------
const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");   // "pincel" para dibujar

const ANCHO = canvas.width;      // 960
const ALTO = canvas.height;      // 540
const ANCHO_NIVEL = 3200;        // el nivel es más largo que la pantalla

const GRAVEDAD = 0.6;            // qué tan rápido cae el personaje
const VELOCIDAD = 4.2;           // velocidad al caminar
const FUERZA_SALTO = -13;        // negativo = hacia arriba
const COLOR_LINEA = "#2b2b3a";   // color del contorno estilo caricatura

// ---------- 2. TECLADO ----------
const teclas = {};   // aquí guardamos qué teclas están presionadas

window.addEventListener("keydown", function (e) {
  // Evita que las flechas y el espacio muevan la página
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
    e.preventDefault();
  }
  teclas[e.key] = true;

  // Enter reinicia cuando ganaste o perdiste
  if (e.key === "Enter" && estado !== "jugando") {
    iniciarJuego();
  }
});

window.addEventListener("keyup", function (e) {
  teclas[e.key] = false;
});

// Si cambias de ventana, soltamos todas las teclas
window.addEventListener("blur", function () {
  for (const k in teclas) teclas[k] = false;
});

// ---------- 3. SONIDOS SENCILLOS (pitidos) ----------
let audio = null;

function sonido(frecuencia, duracion, tipo) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const volumen = audio.createGain();
    osc.type = tipo || "sine";
    osc.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.08, audio.currentTime);
    volumen.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duracion);
    osc.connect(volumen);
    volumen.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duracion);
  } catch (error) {
    // Si el navegador no permite audio, el juego sigue sin sonido
  }
}

// ---------- 4. DATOS DEL NIVEL ----------

// Suelos: pares [inicio, fin]. Entre uno y otro hay huecos (¡cuidado!)
const suelos = [
  [0, 700],
  [830, 1500],
  [1630, 2300],
  [2430, 3200]
];

// Lista de todas las plataformas (suelo + plataformas flotantes)
const plataformas = [];

for (const s of suelos) {
  plataformas.push({ x: s[0], y: 480, ancho: s[1] - s[0], alto: 80, suelo: true });
}

// Plataformas flotantes: x, y, ancho
const flotantes = [
  [260, 380, 150], [480, 300, 140],
  [900, 390, 160], [1150, 310, 150], [1380, 390, 120],
  [1750, 380, 160], [1980, 300, 150], [2200, 380, 120],
  [2550, 390, 150], [2780, 310, 150], [3000, 390, 140]
];

for (const f of flotantes) {
  plataformas.push({ x: f[0], y: f[1], ancho: f[2], alto: 22, suelo: false });
}

// La bandera de la meta
const meta = { x: 3080, y: 340, ancho: 60, alto: 140 };

// Nubes decorativas (x, y, tamaño)
const nubes = [
  { x: 100, y: 70, t: 1 }, { x: 450, y: 120, t: 0.8 },
  { x: 800, y: 60, t: 1.2 }, { x: 1150, y: 110, t: 0.9 }
];

// Estas variables se llenan cada vez que empieza una partida
let jugador, monedas, enemigos, totalMonedas;
let estado = "jugando";   // "jugando", "perdido" o "ganado"
let camaraX = 0;          // desplazamiento de la cámara
let tiempo = 0;           // contador de cuadros (para animaciones)
let checkpoint = { x: 40, y: 400 };   // dónde reaparecemos si caemos

// Crea una fila de monedas
function filaDeMonedas(x, y, cantidad, separacion) {
  for (let i = 0; i < cantidad; i++) {
    monedas.push({ x: x + i * (separacion || 40), y: y, cogida: false });
  }
}

// Crea un enemigo que camina entre xMin y xMax sobre una superficie en "ySuelo"
function crearEnemigo(xMin, xMax, ySuelo) {
  const ancho = 44;
  const alto = 34;
  return {
    x: (xMin + xMax) / 2,
    y: ySuelo - alto,
    ancho: ancho,
    alto: alto,
    vx: Math.random() < 0.5 ? 1.3 : -1.3,
    minX: xMin,
    maxX: xMax - ancho,
    vivo: true,
    aplastado: 0
  };
}

// ---------- 5. INICIAR / REINICIAR PARTIDA ----------
function iniciarJuego() {
  estado = "jugando";
  tiempo = 0;
  camaraX = 0;
  checkpoint = { x: 40, y: 480 - 48 };

  jugador = {
    x: 40, y: 480 - 48,
    ancho: 36, alto: 48,
    vx: 0, vy: 0,
    dir: 1,               // 1 = derecha, -1 = izquierda
    enSuelo: false,
    vidas: 3,
    puntos: 0,
    monedas: 0,
    invulnerable: 0       // tiempo en que no puede ser herido
  };

  // Monedas
  monedas = [];
  filaDeMonedas(120, 430, 4);
  filaDeMonedas(280, 340, 3);
  filaDeMonedas(500, 260, 3);
  filaDeMonedas(720, 380, 3, 45);
  filaDeMonedas(920, 350, 3);
  filaDeMonedas(1170, 270, 3);
  filaDeMonedas(1400, 350, 2);
  filaDeMonedas(1550, 400, 3, 45);
  filaDeMonedas(1770, 340, 3);
  filaDeMonedas(2000, 260, 3);
  filaDeMonedas(2210, 340, 2);
  filaDeMonedas(2340, 400, 3, 45);
  filaDeMonedas(2570, 350, 3);
  filaDeMonedas(2800, 270, 3);
  filaDeMonedas(3020, 350, 2);
  totalMonedas = monedas.length;

  // Enemigos
  enemigos = [
    crearEnemigo(200, 650, 480),
    crearEnemigo(870, 1450, 480),
    crearEnemigo(1150, 1300, 310),
    crearEnemigo(1680, 2250, 480),
    crearEnemigo(1980, 2130, 300),
    crearEnemigo(2480, 3000, 480),
    crearEnemigo(2780, 2930, 310)
  ];
}

// ---------- 6. FUNCIONES AUXILIARES ----------

// ¿Se tocan dos rectángulos?
function chocan(a, b) {
  return a.x < b.x + b.ancho &&
         a.x + a.ancho > b.x &&
         a.y < b.y + b.alto &&
         a.y + a.alto > b.y;
}

// El jugador recibe daño de un enemigo
function herir() {
  jugador.vidas--;
  jugador.invulnerable = 100;
  jugador.vy = -8;
  sonido(150, 0.3, "sawtooth");
  if (jugador.vidas <= 0) {
    estado = "perdido";
  }
}

// El jugador cae a un hueco
function caerEnHueco() {
  jugador.vidas--;
  sonido(120, 0.4, "sawtooth");
  if (jugador.vidas <= 0) {
    estado = "perdido";
    return;
  }
  // Reaparece en el último suelo donde estuvo parado
  jugador.x = checkpoint.x;
  jugador.y = checkpoint.y;
  jugador.vx = 0;
  jugador.vy = 0;
  jugador.invulnerable = 90;
}

// ---------- 7. ACTUALIZAR (la lógica, 60 veces por segundo) ----------
function actualizar() {
  if (estado !== "jugando") return;
  tiempo++;

  // --- Movimiento horizontal ---
  jugador.vx = 0;
  if (teclas["ArrowLeft"]) {
    jugador.vx = -VELOCIDAD;
    jugador.dir = -1;
  }
  if (teclas["ArrowRight"]) {
    jugador.vx = VELOCIDAD;
    jugador.dir = 1;
  }
  jugador.x += jugador.vx;

  // No salir de los bordes del nivel
  if (jugador.x < 0) jugador.x = 0;
  if (jugador.x > ANCHO_NIVEL - jugador.ancho) jugador.x = ANCHO_NIVEL - jugador.ancho;

  // --- Salto ---
  if ((teclas["ArrowUp"] || teclas[" "]) && jugador.enSuelo) {
    jugador.vy = FUERZA_SALTO;
    jugador.enSuelo = false;
    sonido(520, 0.12, "square");
  }

  // --- Gravedad y movimiento vertical ---
  const bajoAntes = jugador.y + jugador.alto;   // pies antes de moverse
  jugador.vy += GRAVEDAD;
  jugador.y += jugador.vy;
  jugador.enSuelo = false;

  // --- Colisión con plataformas (solo se aterriza desde arriba) ---
  for (const p of plataformas) {
    const bajoAhora = jugador.y + jugador.alto;
    const dentroEnX = jugador.x + jugador.ancho > p.x && jugador.x < p.x + p.ancho;

    if (dentroEnX && jugador.vy >= 0 && bajoAntes <= p.y + 1 && bajoAhora >= p.y) {
      jugador.y = p.y - jugador.alto;
      jugador.vy = 0;
      jugador.enSuelo = true;
      if (p.suelo) {
        // Guardamos este lugar por si caemos a un hueco
        checkpoint = { x: p.x + 40, y: p.y - jugador.alto };
      }
    }
  }

  // --- Caer al vacío ---
  if (jugador.y > ALTO + 60) {
    caerEnHueco();
    if (estado !== "jugando") return;
  }

  // --- Tiempo de invulnerabilidad ---
  if (jugador.invulnerable > 0) jugador.invulnerable--;

  // --- Monedas ---
  for (const m of monedas) {
    if (m.cogida) continue;
    const cerca = Math.abs(m.x - (jugador.x + jugador.ancho / 2)) < jugador.ancho / 2 + 12 &&
                  Math.abs(m.y - (jugador.y + jugador.alto / 2)) < jugador.alto / 2 + 12;
    if (cerca) {
      m.cogida = true;
      jugador.monedas++;
      jugador.puntos += 10;
      sonido(880, 0.15, "triangle");
    }
  }

  // --- Enemigos ---
  for (const e of enemigos) {
    if (!e.vivo) {
      if (e.aplastado > 0) e.aplastado--;
      continue;
    }

    // Patrullan de un lado a otro
    e.x += e.vx;
    if (e.x < e.minX) { e.x = e.minX; e.vx *= -1; }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx *= -1; }

    if (chocan(jugador, e)) {
      // Si el jugador viene cayendo desde arriba, aplasta al enemigo
      if (jugador.vy > 0 && bajoAntes <= e.y + 14) {
        e.vivo = false;
        e.aplastado = 25;
        jugador.vy = -9;
        jugador.puntos += 100;
        sonido(300, 0.15, "square");
      } else if (jugador.invulnerable <= 0) {
        herir();
        if (estado !== "jugando") return;
      }
    }
  }

  // --- Llegar a la meta ---
  if (chocan(jugador, meta)) {
    estado = "ganado";
    jugador.puntos += 500;
    sonido(660, 0.4, "triangle");
  }

  // --- Cámara: sigue al jugador ---
  camaraX = jugador.x + jugador.ancho / 2 - ANCHO / 2;
  if (camaraX < 0) camaraX = 0;
  if (camaraX > ANCHO_NIVEL - ANCHO) camaraX = ANCHO_NIVEL - ANCHO;
}

// ---------- 8. FUNCIONES DE DIBUJO ----------

// Dibuja un rectángulo con esquinas redondeadas (solo traza el camino)
function rectRedondo(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Rellena la forma actual con color y le pone contorno oscuro
function relleno(color) {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLOR_LINEA;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function dibujarNube(x, y, t) {
  const circulos = [
    [0, 0, 30], [32, -12, 38], [70, 0, 30], [35, 8, 30]
  ];
  // Primero los contornos (más gruesos)...
  ctx.fillStyle = COLOR_LINEA;
  for (const c of circulos) {
    ctx.beginPath();
    ctx.arc(x + c[0] * t, y + c[1] * t, c[2] * t + 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // ...y luego el relleno blanco encima
  ctx.fillStyle = "#ffffff";
  for (const c of circulos) {
    ctx.beginPath();
    ctx.arc(x + c[0] * t, y + c[1] * t, c[2] * t, 0, Math.PI * 2);
    ctx.fill();
  }
}

function dibujarFondo() {
  // Cielo con degradado
  const cielo = ctx.createLinearGradient(0, 0, 0, ALTO);
  cielo.addColorStop(0, "#4fc3ff");
  cielo.addColorStop(1, "#d9f6ff");
  ctx.fillStyle = cielo;
  ctx.fillRect(0, 0, ANCHO, ALTO);

  // Sol (no se mueve)
  ctx.beginPath();
  ctx.arc(820, 100, 50, 0, Math.PI * 2);
  relleno("#ffe14d");

  // Nubes (se mueven más lento que el jugador = efecto de profundidad)
  for (const n of nubes) {
    const x = (((n.x - camaraX * 0.25) % 1400) + 1400) % 1400 - 200;
    dibujarNube(x, n.y, n.t);
  }

  // Colinas lejanas
  for (let i = -1; i < 5; i++) {
    const x = i * 300 - (camaraX * 0.5 % 300);
    const radio = i % 2 === 0 ? 150 : 110;
    ctx.beginPath();
    ctx.arc(x + 150, 520, radio, Math.PI, 0);
    ctx.closePath();
    relleno(i % 2 === 0 ? "#8fe388" : "#6fd37a");
  }
  // Franja inferior (bajo las colinas, visible en los huecos)
  ctx.fillStyle = "#6fd37a";
  ctx.fillRect(0, 520, ANCHO, 20);
}

function dibujarPlataformas() {
  for (const p of plataformas) {
    // No dibujamos lo que está fuera de la pantalla
    if (p.x + p.ancho < camaraX - 20 || p.x > camaraX + ANCHO + 20) continue;

    // Tierra
    rectRedondo(p.x, p.y, p.ancho, p.alto, 12);
    relleno("#b0703a");

    // Manchitas de tierra en el suelo grande
    if (p.suelo) {
      ctx.fillStyle = "#8c5528";
      for (let i = p.x + 40; i < p.x + p.ancho - 20; i += 70) {
        ctx.beginPath();
        ctx.arc(i, p.y + 40 + (i % 3) * 8, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Capa de pasto encima
    rectRedondo(p.x, p.y, p.ancho, 16, 8);
    relleno("#55d65a");
  }
}

function dibujarMeta() {
  // Palo
  rectRedondo(meta.x + 8, meta.y, 8, meta.alto, 3);
  relleno("#d9d9e3");
  // Bolita arriba
  ctx.beginPath();
  ctx.arc(meta.x + 12, meta.y - 4, 8, 0, Math.PI * 2);
  relleno("#ffe14d");
  // Bandera que ondea
  const onda = Math.sin(tiempo * 0.1) * 5;
  ctx.beginPath();
  ctx.moveTo(meta.x + 16, meta.y + 8);
  ctx.lineTo(meta.x + 60 + onda, meta.y + 28);
  ctx.lineTo(meta.x + 16, meta.y + 48);
  ctx.closePath();
  relleno("#ff5fa2");
}

function dibujarMonedas() {
  for (const m of monedas) {
    if (m.cogida) continue;
    if (m.x < camaraX - 30 || m.x > camaraX + ANCHO + 30) continue;

    // La moneda "gira" cambiando su ancho
    const giro = Math.abs(Math.cos(tiempo * 0.07 + m.x * 0.05));
    const radioX = Math.max(3, 12 * giro);
    const y = m.y + Math.sin(tiempo * 0.08 + m.x) * 3;   // sube y baja suavemente

    ctx.beginPath();
    ctx.ellipse(m.x, y, radioX, 12, 0, 0, Math.PI * 2);
    relleno("#ffd21f");

    // Brillo en el centro
    if (radioX > 7) {
      ctx.beginPath();
      ctx.ellipse(m.x, y, radioX * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff3a0";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
}

function dibujarEnemigo(e) {
  const cx = e.x + e.ancho / 2;

  // Si fue aplastado, lo dibujamos aplanado un momento
  if (!e.vivo) {
    if (e.aplastado > 0) {
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.alto - 6, 24, 6, 0, 0, Math.PI * 2);
      relleno("#e5484d");
    }
    return;
  }

  const rebote = Math.sin(tiempo * 0.2 + e.x) * 2;   // late como gelatina

  // Pies
  ctx.beginPath();
  ctx.ellipse(cx - 12, e.y + e.alto, 9, 5, 0, 0, Math.PI * 2);
  relleno("#8a2a2e");
  ctx.beginPath();
  ctx.ellipse(cx + 12, e.y + e.alto, 9, 5, 0, 0, Math.PI * 2);
  relleno("#8a2a2e");

  // Cuerpo (forma de gota)
  ctx.beginPath();
  ctx.moveTo(e.x, e.y + e.alto);
  ctx.bezierCurveTo(e.x, e.y - 8 - rebote, e.x + e.ancho, e.y - 8 - rebote, e.x + e.ancho, e.y + e.alto);
  ctx.closePath();
  relleno("#e5484d");

  // Ojos
  const mira = e.vx > 0 ? 2 : -2;
  for (const lado of [-9, 9]) {
    ctx.beginPath();
    ctx.arc(cx + lado, e.y + 17, 7, 0, Math.PI * 2);
    relleno("#ffffff");
    ctx.beginPath();
    ctx.arc(cx + lado + mira, e.y + 18, 3, 0, Math.PI * 2);
    ctx.fillStyle = COLOR_LINEA;
    ctx.fill();
  }

  // Cejas enojadas
  ctx.strokeStyle = COLOR_LINEA;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 17, e.y + 6);
  ctx.lineTo(cx - 3, e.y + 11);
  ctx.moveTo(cx + 17, e.y + 6);
  ctx.lineTo(cx + 3, e.y + 11);
  ctx.stroke();
}

function dibujarJugador() {
  // Parpadea mientras es invulnerable
  if (jugador.invulnerable > 0 && Math.floor(tiempo / 5) % 2 === 0) return;

  const j = jugador;
  const cx = j.x + j.ancho / 2;

  ctx.save();
  ctx.translate(cx, j.y);   // el origen (0,0) es arriba-centro del personaje
  ctx.scale(j.dir, 1);      // voltea según hacia dónde mira

  // Animación de piernas al caminar
  const caminando = j.enSuelo && j.vx !== 0;
  const paso = caminando ? Math.sin(tiempo * 0.35) * 7 : 0;
  const alturaPies = j.enSuelo ? 43 : 39;

  // Zapatos
  ctx.beginPath();
  ctx.ellipse(-6 + paso, alturaPies, 8, 5, 0, 0, Math.PI * 2);
  relleno("#7a4a1e");
  ctx.beginPath();
  ctx.ellipse(6 - paso, alturaPies, 8, 5, 0, 0, Math.PI * 2);
  relleno("#7a4a1e");

  // Cuerpo (overol azul)
  rectRedondo(-11, 29, 22, 14, 5);
  relleno("#3b6ef5");

  // Manos
  ctx.beginPath();
  ctx.arc(-14, 36 + paso * 0.3, 4, 0, Math.PI * 2);
  relleno("#ffd6a5");
  ctx.beginPath();
  ctx.arc(14, 36 - paso * 0.3, 4, 0, Math.PI * 2);
  relleno("#ffd6a5");

  // Cabeza
  ctx.beginPath();
  ctx.arc(0, 16, 15, 0, Math.PI * 2);
  relleno("#ffd6a5");

  // Ojos
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(3, 17, 4, 0, Math.PI * 2);
  ctx.arc(11, 17, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR_LINEA;
  ctx.beginPath();
  ctx.arc(4, 17, 2, 0, Math.PI * 2);
  ctx.arc(12, 17, 2, 0, Math.PI * 2);
  ctx.fill();

  // Gorra roja
  ctx.beginPath();
  ctx.arc(0, 13, 16, Math.PI, 0);
  ctx.closePath();
  relleno("#e5484d");
  rectRedondo(2, 10, 20, 6, 3);
  relleno("#c93338");

  ctx.restore();
}

function dibujarHUD() {
  // Panel de información
  rectRedondo(12, 12, 250, 74, 16);
  relleno("rgba(255, 255, 255, 0.88)");

  ctx.font = "bold 22px 'Comic Sans MS', 'Chalkboard SE', cursive, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = COLOR_LINEA;
  ctx.fillText("Monedas: " + jugador.monedas + " / " + totalMonedas, 28, 42);

  ctx.fillStyle = "#e5484d";
  let corazones = "";
  for (let i = 0; i < jugador.vidas; i++) corazones += "♥ ";
  ctx.fillText(corazones, 28, 72);

  // Puntos a la derecha
  rectRedondo(ANCHO - 192, 12, 180, 44, 16);
  relleno("rgba(255, 255, 255, 0.88)");
  ctx.fillStyle = COLOR_LINEA;
  ctx.textAlign = "right";
  ctx.fillText("Puntos: " + jugador.puntos, ANCHO - 28, 42);
  ctx.textAlign = "left";
}

function dibujarMensaje(titulo, subtitulo) {
  ctx.fillStyle = "rgba(20, 20, 50, 0.6)";
  ctx.fillRect(0, 0, ANCHO, ALTO);

  ctx.textAlign = "center";
  ctx.lineJoin = "round";

  ctx.font = "bold 64px 'Comic Sans MS', 'Chalkboard SE', cursive, sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = COLOR_LINEA;
  ctx.strokeText(titulo, ANCHO / 2, ALTO / 2 - 20);
  ctx.fillStyle = "#ffe14d";
  ctx.fillText(titulo, ANCHO / 2, ALTO / 2 - 20);

  ctx.font = "bold 26px 'Comic Sans MS', 'Chalkboard SE', cursive, sans-serif";
  ctx.lineWidth = 6;
  ctx.strokeText(subtitulo, ANCHO / 2, ALTO / 2 + 30);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(subtitulo, ANCHO / 2, ALTO / 2 + 30);

  ctx.font = "bold 22px 'Comic Sans MS', 'Chalkboard SE', cursive, sans-serif";
  ctx.lineWidth = 5;
  ctx.strokeText("Pulsa Enter para jugar otra vez", ANCHO / 2, ALTO / 2 + 75);
  ctx.fillText("Pulsa Enter para jugar otra vez", ANCHO / 2, ALTO / 2 + 75);

  ctx.textAlign = "left";
}

// ---------- 9. DIBUJAR TODO ----------
function dibujar() {
  ctx.clearRect(0, 0, ANCHO, ALTO);

  dibujarFondo();

  // Todo lo que está dentro de save/restore se mueve con la cámara
  ctx.save();
  ctx.translate(-camaraX, 0);
  dibujarPlataformas();
  dibujarMeta();
  dibujarMonedas();
  for (const e of enemigos) dibujarEnemigo(e);
  dibujarJugador();
  ctx.restore();

  // El HUD no se mueve con la cámara
  dibujarHUD();

  if (estado === "perdido") {
    dibujarMensaje("¡GAME OVER!", "Conseguiste " + jugador.puntos + " puntos");
  } else if (estado === "ganado") {
    dibujarMensaje("¡GANASTE!", jugador.monedas + " de " + totalMonedas + " monedas - " + jugador.puntos + " puntos");
  }
}

// ---------- 10. BUCLE PRINCIPAL ----------
// Hacemos que la lógica corra siempre a 60 veces por segundo,
// aunque tu pantalla sea más rápida (por ejemplo 144 Hz).
let ultimoTiempo = 0;
let acumulado = 0;
const PASO = 1000 / 60;

function bucle(ahora) {
  if (!ultimoTiempo) ultimoTiempo = ahora;
  acumulado += Math.min(ahora - ultimoTiempo, 100);
  ultimoTiempo = ahora;

  while (acumulado >= PASO) {
    actualizar();
    acumulado -= PASO;
  }

  dibujar();
  requestAnimationFrame(bucle);
}

// ¡Arrancamos!
iniciarJuego();
requestAnimationFrame(bucle);
