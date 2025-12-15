import { GestureControls } from './tm_controls.js';

// --- Assets (Embedded SVG for convenience and speed) ---
// Detailed Red Sports Car Top View
const PLAYER_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200">
  <defs>
    <linearGradient id="bodyGrad" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0%" stop-color="#cc0000"/>
      <stop offset="50%" stop-color="#ff0000"/>
      <stop offset="100%" stop-color="#cc0000"/>
    </linearGradient>
    <linearGradient id="glassGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#111"/>
      <stop offset="100%" stop-color="#444"/>
    </linearGradient>
  </defs>
  <!-- Shadows -->
  <rect x="5" y="10" width="90" height="180" rx="15" fill="#000" opacity="0.3"/>
  <!-- Tires -->
  <rect x="0" y="30" width="10" height="30" fill="#111"/>
  <rect x="90" y="30" width="10" height="30" fill="#111"/>
  <rect x="0" y="140" width="10" height="30" fill="#111"/>
  <rect x="90" y="140" width="10" height="30" fill="#111"/>
  <!-- Body -->
  <path d="M10,180 Q5,190 20,195 L80,195 Q95,190 90,180 L90,20 Q95,5 50,0 Q5,5 10,20 Z" fill="url(#bodyGrad)"/>
  <!-- Windshield -->
  <path d="M15,60 Q50,50 85,60 L80,90 Q50,85 20,90 Z" fill="url(#glassGrad)"/>
  <path d="M20,130 L80,130 L85,150 L15,150 Z" fill="url(#glassGrad)"/>
  <!-- Roof -->
  <rect x="15" y="90" width="70" height="40" fill="#900"/>
  <!-- Spoiler -->
  <rect x="10" y="185" width="80" height="5" fill="#500"/>
</svg>`;

// Detailed Blue Enemy Car
const ENEMY_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200">
  <defs>
    <linearGradient id="enemyGrad" x1="0" x2="1">
      <stop offset="0%" stop-color="#003366"/>
      <stop offset="50%" stop-color="#0055aa"/>
      <stop offset="100%" stop-color="#003366"/>
    </linearGradient>
  </defs>
  <!-- Shadows -->
  <rect x="5" y="10" width="90" height="180" rx="10" fill="#000" opacity="0.3"/>
  <!-- Tires -->
  <rect x="0" y="30" width="10" height="30" fill="#111"/>
  <rect x="90" y="30" width="10" height="30" fill="#111"/>
  <rect x="0" y="140" width="10" height="30" fill="#111"/>
  <rect x="90" y="140" width="10" height="30" fill="#111"/>
  <!-- Body -->
  <path d="M10,190 L90,190 L90,20 Q50,-10 10,20 Z" fill="url(#enemyGrad)"/>
  <!-- Glass -->
  <rect x="15" y="50" width="70" height="30" fill="#222"/>
  <rect x="15" y="130" width="70" height="20" fill="#222"/>
  <!-- Roof -->
  <rect x="10" y="80" width="80" height="50" fill="#002244"/>
</svg>`;


// --- Config ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const uiScore = document.getElementById('score');
const startBtn = document.getElementById('start-btn');
const loadingScreen = document.getElementById('loading-screen');
const gameUI = document.getElementById('game-ui');
const gameOverScreen = document.getElementById('game-over');
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const pauseBtn = document.getElementById('pause-btn');
const restartGameBtn = document.getElementById('restart-game-btn');

const LANE_COUNT = 4;
let LANE_WIDTH = 100; // Calibrated on resize
let CAR_WIDTH = 60;
let CAR_HEIGHT = 120;

let gestureControls;
let playerImg = new Image();
let enemyImg = new Image();
let isGameRunning = false;
let isPaused = false;
let score = 0;
let speed = 5; // Base scrolling speed

let player = {
    lane: 1, // 0 to 3
    x: 0,
    y: 0,
    targetX: 0
};

let enemies = [];
let roadOffset = 0;

function init() {
    // Load Images
    playerImg.src = 'data:image/svg+xml;base64,' + btoa(PLAYER_SVG);
    enemyImg.src = 'data:image/svg+xml;base64,' + btoa(ENEMY_SVG);

    // Setup Inputs
    gestureControls = new GestureControls("https://teachablemachine.withgoogle.com/models/ZC-cHTYJR/");

    startBtn.addEventListener('click', () => {
        startBtn.innerText = "¡Go!";
        startGame();
        gestureControls.init('webcam-container', 'label-container').catch(console.warn);
    });

    pauseBtn.addEventListener('click', () => {
        isPaused = !isPaused;
        pauseBtn.innerText = isPaused ? "▶️ Seguir" : "⏸️ Pausa";
    });

    restartGameBtn.addEventListener('click', () => {
        isPaused = false;
        pauseBtn.innerText = "⏸️ Pausa";
        startGame();
    });

    const retryBtn = document.getElementById('retry-btn');
    if (retryBtn) {
        retryBtn.addEventListener('click', startGame);
    }

    startBtn.disabled = false;
    window.addEventListener('resize', resize);
    resize();
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    LANE_WIDTH = Math.min(canvas.width / LANE_COUNT, 150);
    // Center road
    player.y = canvas.height - 200;
}

function startGame() {
    isGameRunning = true;
    isPaused = false;
    score = 0;
    uiScore.innerText = "0";
    speed = 5; // Slower start
    enemies = [];
    player.lane = 1;

    loadingScreen.classList.add('hidden');
    gameUI.classList.remove('hidden');
    gameOverScreen.classList.add('hidden');

    animate();
}

function spawnEnemy() {
    let lane = Math.floor(Math.random() * LANE_COUNT);

    // Safety check: Don't spawn if already occupied nearby
    for (let e of enemies) {
        if (e.lane === lane && e.y < -50) return;
    }

    enemies.push({
        lane: lane,
        x: getLaneCenter(lane),
        y: -200, // Above screen
        speed: speed * (0.8 + Math.random() * 0.4) // Varying speeds
    });
}

function getLaneCenter(laneIndex) {
    const roadWidth = LANE_WIDTH * LANE_COUNT;
    const startX = (canvas.width - roadWidth) / 2;
    return startX + (laneIndex * LANE_WIDTH) + (LANE_WIDTH / 2);
}

function update() {
    // 1. Inputs
    const inputs = gestureControls.getControls();
    if (inputs.steering > 0.5) player.lane -= 0.05; // Left
    if (inputs.steering < -0.5) player.lane += 0.05; // Right

    // Clamp
    player.lane = Math.max(0, Math.min(LANE_COUNT - 1, player.lane));

    // Smooth X
    const targetX = getLaneCenter(Math.floor(player.lane + 0.5)); // Snap to visual lane center roughly or smooth?
    // Let's allow smooth float
    const roadWidth = LANE_WIDTH * LANE_COUNT;
    const startX = (canvas.width - roadWidth) / 2;
    player.targetX = startX + (player.lane * LANE_WIDTH) + (LANE_WIDTH / 2);

    player.x += (player.targetX - player.x) * 0.1;

    // 2. Enemies
    if (Math.random() < 0.003) spawnEnemy();

    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];
        e.y += e.speed;

        // Collision Logic (AABB)
        // Hitbox slightly smaller than graphic
        if (
            player.x - CAR_WIDTH / 2 < e.x + CAR_WIDTH / 2 - 10 &&
            player.x + CAR_WIDTH / 2 > e.x - CAR_WIDTH / 2 + 10 &&
            player.y - CAR_HEIGHT / 2 < e.y + CAR_HEIGHT / 2 - 10 &&
            player.y + CAR_HEIGHT / 2 > e.y - CAR_HEIGHT / 2 + 10
        ) {
            speed = 0;
            playCrashSound();
            endGame();
        }

        if (e.y > canvas.height + 100) {
            enemies.splice(i, 1);
            score++;
            uiScore.innerText = score;
            speed += 0.01; // Slower acceleration
        }
    }

    // 3. Road Scroll
    roadOffset += speed;
    if (roadOffset > 100) roadOffset = 0;
}

function draw() {
    // Clear
    ctx.fillStyle = "#228b22"; // Grass
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Road
    const roadW = LANE_WIDTH * LANE_COUNT;
    const roadX = (canvas.width - roadW) / 2;

    ctx.fillStyle = "#555";
    ctx.fillRect(roadX, 0, roadW, canvas.height);

    // Lane markers
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.setLineDash([40, 40]);
    ctx.lineDashOffset = -roadOffset;

    for (let i = 1; i < LANE_COUNT; i++) {
        ctx.beginPath();
        const lx = roadX + i * LANE_WIDTH;
        ctx.moveTo(lx, -50);
        ctx.lineTo(lx, canvas.height + 50);
        ctx.stroke();
    }

    // Draw Player
    // Rotate slightly if moving lanes
    ctx.save();
    ctx.translate(player.x, player.y);
    const tilt = (player.targetX - player.x) * 0.005;
    ctx.rotate(tilt);
    ctx.drawImage(playerImg, -CAR_WIDTH / 2, -CAR_HEIGHT / 2, CAR_WIDTH, CAR_HEIGHT);
    ctx.restore();

    // Draw Enemies
    for (let e of enemies) {
        ctx.drawImage(enemyImg, e.x - CAR_WIDTH / 2, e.y - CAR_HEIGHT / 2, CAR_WIDTH, CAR_HEIGHT);
    }

    if (isPaused) {
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "white";
        ctx.font = "bold 40px Arial";
        ctx.textAlign = "center";
        ctx.fillText("PAUSA", canvas.width / 2, canvas.height / 2);
    }
}

function animate() {
    if (!isGameRunning) return;

    if (!isPaused) {
        update();
    }

    draw(); // Draw even if paused to show state
    requestAnimationFrame(animate);
}

function endGame() {
    isGameRunning = false;
    gameUI.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
    resultTitle.innerText = "¡CHOQUE!";
    resultMessage.innerText = `Puntaje Final: ${score}`;
}

init();

function playCrashSound() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();

        const bufferSize = ctx.sampleRate * 0.5; // 0.5 sec
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);

        // White noise
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

        noise.connect(gain);
        gain.connect(ctx.destination);
        noise.start();
    } catch (e) {
        console.warn("Audio error:", e);
    }
}
