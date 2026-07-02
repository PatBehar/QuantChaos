const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  score: document.getElementById("scoreValue"),
  lives: document.getElementById("livesValue"),
  wave: document.getElementById("waveValue"),
  difficulty: document.getElementById("difficultyValue"),
  combo: document.getElementById("comboValue"),
  power: document.getElementById("powerValue"),
  overlay: document.getElementById("screenOverlay"),
  action: document.getElementById("primaryAction"),
  mobilePause: document.getElementById("mobilePause"),
  mobileRestart: document.getElementById("mobileRestart"),
  hint: document.getElementById("screenHint"),
  title: document.querySelector(".screen__panel h1"),
  copy: document.querySelector(".screen__copy"),
};

const TAU = Math.PI * 2;
const keys = new Set();
const mouse = { x: 0, y: 0, down: false };
const touchControls = {
  move: {
    el: document.getElementById("moveStick"),
    knob: document.querySelector("#moveStick .joystick__knob"),
    pointerId: null,
    x: 0,
    y: 0,
  },
  aim: {
    el: document.getElementById("aimStick"),
    knob: document.querySelector("#aimStick .joystick__knob"),
    pointerId: null,
    active: false,
    x: 1,
    y: 0,
  },
};

let width = 0;
let height = 0;
let dpr = 1;
let lastTime = 0;
let state = "start";
let shake = 0;
let flash = 0;

const game = {
  score: 0,
  lives: 3,
  wave: 1,
  difficulty: 1,
  elapsed: 0,
  waveTimer: 0,
  waveInterval: 4,
  combo: 1,
  comboTimer: 0,
  spawnQueue: 0,
  spawnTimer: 0,
  spawnDelay: 0.18,
  weaponLevel: 1,
  weaponNotice: 0,
};

const player = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  radius: 13,
  invulnerable: 0,
  fireCooldown: 0,
  fireRate: 0.15,
  power: "Ready",
  rapid: 0,
  spread: 0,
  shield: 0,
  trail: [],
};

const bullets = [];
const enemies = [];
const particles = [];
const powerUps = [];

const enemyTypes = [
  {
    name: "square",
    color: "#ff42f8",
    radius: 16,
    speed: 78,
    score: 100,
    sides: 4,
  },
  {
    name: "diamond",
    color: "#ffe66d",
    radius: 17,
    speed: 92,
    score: 125,
    sides: 4,
    rotation: Math.PI / 4,
  },
  {
    name: "circle",
    color: "#32f7ff",
    radius: 15,
    speed: 102,
    score: 150,
    sides: 0,
  },
  {
    name: "triangle",
    color: "#79ff6b",
    radius: 18,
    speed: 118,
    score: 175,
    sides: 3,
  },
];

const powerTypes = [
  { name: "Rapid", color: "#32f7ff", duration: 8 },
  { name: "Spread", color: "#ffe66d", duration: 9 },
  { name: "Shield", color: "#79ff6b", duration: 7 },
];

const weaponTiers = [
  {
    name: "Pulse",
    unlockWave: 1,
    color: "#32f7ff",
    shape: "circle",
    fireRate: 0.105,
    bulletSpeed: 780,
    radius: 4,
    shots: [{ angle: 0, lateral: 0 }],
  },
  {
    name: "Twin",
    unlockWave: 3,
    color: "#32f7ff",
    shape: "bolt",
    fireRate: 0.095,
    bulletSpeed: 810,
    radius: 4,
    shots: [
      { angle: 0, lateral: -7 },
      { angle: 0, lateral: 7 },
    ],
  },
  {
    name: "Prism",
    unlockWave: 5,
    color: "#ffe66d",
    shape: "diamond",
    fireRate: 0.085,
    bulletSpeed: 840,
    radius: 4.5,
    shots: [
      { angle: 0, lateral: 0 },
      { angle: -0.18, lateral: -6 },
      { angle: 0.18, lateral: 6 },
    ],
  },
  {
    name: "Shard",
    unlockWave: 7,
    color: "#ff42f8",
    shape: "triangle",
    fireRate: 0.078,
    bulletSpeed: 870,
    radius: 5,
    shots: [
      { angle: 0, lateral: 0 },
      { angle: -0.22, lateral: -7 },
      { angle: 0.22, lateral: 7 },
      { angle: -0.45, lateral: -11, speed: 0.78 },
      { angle: 0.45, lateral: 11, speed: 0.78 },
    ],
  },
  {
    name: "Nova",
    unlockWave: 10,
    color: "#79ff6b",
    shape: "hex",
    fireRate: 0.068,
    bulletSpeed: 910,
    radius: 5.2,
    shots: [
      { angle: 0, lateral: 0 },
      { angle: -0.16, lateral: -6 },
      { angle: 0.16, lateral: 6 },
      { angle: -0.36, lateral: -11, speed: 0.86 },
      { angle: 0.36, lateral: 11, speed: 0.86 },
      { angle: Math.PI, lateral: 0, speed: 0.74, color: "#ff42f8", shape: "diamond" },
    ],
  },
];

// Canvas setup keeps game coordinates in CSS pixels, even on high-DPI screens.
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (player.x === 0 && player.y === 0) {
    player.x = width / 2;
    player.y = height / 2;
  } else {
    player.x = clamp(player.x, 40, width - 40);
    player.y = clamp(player.y, 40, height - 40);
  }

  if (mouse.x === 0 && mouse.y === 0) {
    mouse.x = player.x + 120;
    mouse.y = player.y;
  }
}

// Reset only the arcade state; DOM and listeners stay in place.
function resetGame() {
  game.score = 0;
  game.lives = 3;
  game.wave = 1;
  game.difficulty = 1;
  game.elapsed = 0;
  game.waveTimer = 0;
  game.waveInterval = 4;
  game.combo = 1;
  game.comboTimer = 0;
  game.spawnQueue = 0;
  game.spawnTimer = 0;
  game.spawnDelay = 0.18;
  game.weaponLevel = 1;
  game.weaponNotice = 0;

  player.x = width / 2;
  player.y = height / 2;
  player.vx = 0;
  player.vy = 0;
  player.invulnerable = 1.5;
  player.fireCooldown = 0;
  player.fireRate = weaponTiers[0].fireRate;
  player.power = "L1 Pulse";
  player.rapid = 0;
  player.spread = 0;
  player.shield = 0;
  player.trail.length = 0;

  bullets.length = 0;
  enemies.length = 0;
  particles.length = 0;
  powerUps.length = 0;
  shake = 0;
  flash = 0;

  queueWave(1);
  updateHud();
}

function startGame() {
  resetGame();
  state = "playing";
  setPlayingClass(true);
  resetTouchControls();
  ui.overlay.classList.remove("screen--visible");
}

function showStartScreen() {
  state = "start";
  setPlayingClass(false);
  resetTouchControls();
  ui.title.textContent = "Vector Chaos";
  ui.copy.textContent =
    "Drift through the grid, burn down incoming shapes, and evolve your weapon into sharper neon patterns every few waves.";
  ui.action.textContent = "Start Game";
  ui.hint.textContent = isTouchMode()
    ? "Tap Start Game, then use the two joysticks"
    : "Press Space or click Start Game";
  ui.overlay.classList.add("screen--visible");
}

function showPauseScreen() {
  state = "paused";
  setPlayingClass(false);
  resetTouchControls();
  ui.title.textContent = "Paused";
  ui.copy.textContent = "The grid is holding still. Press P to resume.";
  ui.action.textContent = "Resume";
  ui.hint.textContent = isTouchMode()
    ? "Tap Resume or R to restart"
    : "Press P to resume or R to restart";
  ui.overlay.classList.add("screen--visible");
}

function resumeGame() {
  state = "playing";
  setPlayingClass(true);
  resetTouchControls();
  ui.overlay.classList.remove("screen--visible");
  lastTime = performance.now();
}

function showGameOverScreen() {
  state = "gameover";
  setPlayingClass(false);
  resetTouchControls();
  ui.title.textContent = "Game Over";
  ui.copy.textContent = `Final score: ${formatNumber(game.score)}. The next run starts one spark sharper.`;
  ui.action.textContent = "Restart";
  ui.hint.textContent = isTouchMode() ? "Tap Restart to play again" : "Press R or click Restart";
  ui.overlay.classList.add("screen--visible");
}

function setPlayingClass(isPlaying) {
  document.body?.classList.toggle("is-playing", isPlaying);
}

function isTouchMode() {
  return window.matchMedia?.("(hover: none), (pointer: coarse)").matches || width <= 900;
}

function updateHud() {
  ui.score.textContent = formatNumber(game.score);
  ui.lives.textContent = game.lives;
  ui.wave.textContent = game.wave;
  ui.difficulty.textContent = `${game.difficulty.toFixed(1)}x`;
  ui.combo.textContent = `${game.combo}x`;
  ui.power.textContent = player.power;
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;

  if (state === "playing") {
    update(dt);
  }

  draw();
  requestAnimationFrame(loop);
}

// Main update loop: input, waves, movement, collision, then HUD sync.
function update(dt) {
  game.elapsed += dt;
  game.difficulty = 1 + game.elapsed / 42 + game.wave * 0.08;
  game.waveTimer += dt;
  game.comboTimer = Math.max(0, game.comboTimer - dt);
  shake = Math.max(0, shake - dt * 14);
  flash = Math.max(0, flash - dt * 2);

  if (game.comboTimer <= 0) {
    game.combo = 1;
  }

  updateWaves(dt);
  updateWeaponProgression(dt);
  updatePlayer(dt);
  updateAimTarget();
  updateShooting(dt);
  updateBullets(dt);
  updateEnemies(dt);
  updatePowerUps(dt);
  updateParticles(dt);
  handleCollisions();
  updateHud();
}

function updateWeaponProgression(dt) {
  const nextLevel = weaponTiers.reduce((level, tier, index) => {
    return game.wave >= tier.unlockWave ? index + 1 : level;
  }, 1);

  if (nextLevel !== game.weaponLevel) {
    game.weaponLevel = nextLevel;
    game.weaponNotice = 2.2;
    const tier = getWeaponTier();
    burst(player.x, player.y, tier.color, 42, 330);
    shake = Math.min(1, shake + 0.28);
  }

  game.weaponNotice = Math.max(0, game.weaponNotice - dt);
}

// Movement has acceleration and friction so the ship feels fast but controllable.
function updatePlayer(dt) {
  const move = getMoveVector();
  const acceleration = 1280 + game.weaponLevel * 35;
  const friction = Math.pow(0.0006, dt);
  const maxSpeed = 380 + Math.min(95, (game.wave - 1) * 8);

  player.vx += move.x * acceleration * dt;
  player.vy += move.y * acceleration * dt;
  player.vx *= friction;
  player.vy *= friction;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }

  player.x = clamp(player.x + player.vx * dt, player.radius + 4, width - player.radius - 4);
  player.y = clamp(player.y + player.vy * dt, player.radius + 4, height - player.radius - 4);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.rapid = Math.max(0, player.rapid - dt);
  player.spread = Math.max(0, player.spread - dt);
  player.shield = Math.max(0, player.shield - dt);

  updateWeaponStats();

  player.trail.unshift({ x: player.x, y: player.y, age: 0 });
  if (player.trail.length > 24) {
    player.trail.pop();
  }
  for (const point of player.trail) {
    point.age += dt;
  }
}

function updateWeaponStats() {
  const tier = getWeaponTier();
  const waveRateBonus = Math.min(0.018, Math.max(0, game.wave - tier.unlockWave) * 0.002);
  let fireRate = Math.max(0.052, tier.fireRate - waveRateBonus);
  const activeBoosts = [];

  if (player.rapid > 0) {
    fireRate = Math.max(0.04, fireRate * 0.56);
    activeBoosts.push("Rapid");
  }

  if (player.spread > 0) {
    activeBoosts.push("Spread");
  }

  if (player.shield > 0) {
    activeBoosts.push("Shield");
  }

  player.fireRate = fireRate;
  player.power = activeBoosts.length
    ? `L${game.weaponLevel} ${tier.name}+${activeBoosts[0]}`
    : `L${game.weaponLevel} ${tier.name}`;
}

function getWeaponTier() {
  return weaponTiers[game.weaponLevel - 1] || weaponTiers[0];
}

function updateAimTarget() {
  if (!touchControls.aim.active) {
    return;
  }

  const aimDistance = Math.max(width, height);
  mouse.x = player.x + touchControls.aim.x * aimDistance;
  mouse.y = player.y + touchControls.aim.y * aimDistance;
}

function updateShooting(dt) {
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  if ((mouse.down || keys.has("Space") || touchControls.aim.active) && player.fireCooldown <= 0) {
    shoot();
    player.fireCooldown = player.fireRate;
  }
}

function shoot() {
  const tier = getWeaponTier();
  const aimAngle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  const shots = [...tier.shots];

  if (player.spread > 0) {
    shots.push(
      { angle: -0.66, lateral: -14, speed: 0.76, color: "#ffe66d", shape: "diamond" },
      { angle: 0.66, lateral: 14, speed: 0.76, color: "#ffe66d", shape: "diamond" }
    );
  }

  for (const shot of shots) {
    addBullet(aimAngle, shot, tier);
  }

  if (bullets.length > 260) {
    bullets.splice(0, bullets.length - 260);
  }
}

function addBullet(aimAngle, shot, tier) {
  const shotAngle = aimAngle + shot.angle;
  const forward = shot.forward ?? 18;
  const lateral = shot.lateral ?? 0;
  const sideAngle = shotAngle + Math.PI / 2;
  const speedBoost = 1 + Math.min(0.14, game.weaponLevel * 0.018 + game.wave * 0.004);
  const speed = tier.bulletSpeed * (shot.speed || 1) * speedBoost * (player.rapid > 0 ? 1.08 : 1);
  const color = shot.color || tier.color;
  const x = player.x + Math.cos(shotAngle) * forward + Math.cos(sideAngle) * lateral;
  const y = player.y + Math.sin(shotAngle) * forward + Math.sin(sideAngle) * lateral;

  bullets.push({
    x,
    y,
    prevX: x,
    prevY: y,
    vx: Math.cos(shotAngle) * speed,
    vy: Math.sin(shotAngle) * speed,
    radius: tier.radius + (shot.radiusBonus || 0),
    life: 0.82 + game.weaponLevel * 0.025,
    color,
    shape: shot.shape || tier.shape,
    angle: shotAngle,
    spin: randomRange(-7, 7),
    trail: [],
  });
}

// Waves come in short bursts, then breathe for a moment before escalating.
function updateWaves(dt) {
  if (game.spawnQueue > 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnEnemy();
      game.spawnQueue -= 1;
      game.spawnTimer = Math.max(0.06, game.spawnDelay / game.difficulty);
    }
  }

  const readyForNextWave = game.spawnQueue <= 0 && enemies.length < Math.max(2, game.wave + 1);
  if (readyForNextWave && game.waveTimer >= game.waveInterval) {
    game.wave += 1;
    game.waveTimer = 0;
    queueWave(game.wave);
  }
}

function queueWave(wave) {
  game.spawnQueue += Math.floor(5 + wave * 2.1);
  game.spawnDelay = Math.max(0.08, 0.22 - wave * 0.006);
}

function spawnEnemy() {
  const type = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
  const edge = Math.floor(Math.random() * 4);
  const margin = 42;
  let x = 0;
  let y = 0;

  if (edge === 0) {
    x = Math.random() * width;
    y = -margin;
  } else if (edge === 1) {
    x = width + margin;
    y = Math.random() * height;
  } else if (edge === 2) {
    x = Math.random() * width;
    y = height + margin;
  } else {
    x = -margin;
    y = Math.random() * height;
  }

  const radius = type.radius + Math.random() * 4;
  enemies.push({
    ...type,
    x,
    y,
    radius,
    hp: 1,
    angle: Math.random() * TAU,
    spin: randomRange(-2.6, 2.6),
    pulse: Math.random() * TAU,
  });
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const bullet = bullets[i];
    bullet.prevX = bullet.x;
    bullet.prevY = bullet.y;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.angle += bullet.spin * dt;
    bullet.life -= dt;
    bullet.trail.unshift({ x: bullet.x, y: bullet.y });
    if (bullet.trail.length > 8) {
      bullet.trail.pop();
    }

    const offscreen =
      bullet.x < -30 || bullet.x > width + 30 || bullet.y < -30 || bullet.y > height + 30;
    if (bullet.life <= 0 || offscreen) {
      bullets.splice(i, 1);
    }
  }
}

function updateEnemies(dt) {
  for (const enemy of enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    const speed = enemy.speed * game.difficulty;
    enemy.x += (dx / distance) * speed * dt;
    enemy.y += (dy / distance) * speed * dt;
    enemy.angle += enemy.spin * dt;
    enemy.pulse += dt * 4;
  }
}

function updatePowerUps(dt) {
  for (let i = powerUps.length - 1; i >= 0; i -= 1) {
    const powerUp = powerUps[i];
    powerUp.life -= dt;
    powerUp.angle += dt * 2.6;
    if (powerUp.life <= 0) {
      powerUps.splice(i, 1);
    }
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(0.08, dt);
    particle.vy *= Math.pow(0.08, dt);
    particle.life -= dt;
    particle.age += dt;
    if (particle.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function handleCollisions() {
  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const enemy = enemies[i];

    for (let j = bullets.length - 1; j >= 0; j -= 1) {
      const bullet = bullets[j];
      if (bulletHitEnemy(bullet, enemy)) {
        bullets.splice(j, 1);
        destroyEnemy(i, enemy);
        break;
      }
    }
  }

  for (let i = powerUps.length - 1; i >= 0; i -= 1) {
    const powerUp = powerUps[i];
    if (circleHit(player, powerUp, player.radius + powerUp.radius + 6)) {
      activatePowerUp(powerUp);
      powerUps.splice(i, 1);
      burst(powerUp.x, powerUp.y, powerUp.color, 26, 240);
    }
  }

  if (player.shield > 0) {
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      if (circleHit(player, enemy, player.radius + enemy.radius + 12)) {
        destroyEnemy(i, enemy);
      }
    }
    return;
  }

  if (player.invulnerable > 0) {
    return;
  }

  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const enemy = enemies[i];
    const fairRadius = player.radius * 0.72 + enemy.radius * 0.78;
    if (circleHit(player, enemy, fairRadius)) {
      damagePlayer(i, enemy);
      break;
    }
  }
}

// Enemy bursts feed both the score system and the visual feedback loop.
function destroyEnemy(index, enemy) {
  enemies.splice(index, 1);
  const quickKill = game.comboTimer > 0;
  game.combo = quickKill ? Math.min(9, game.combo + 1) : 1;
  game.comboTimer = 1.55;
  game.score += enemy.score * game.combo;
  shake = Math.min(1.2, shake + 0.35);
  burst(enemy.x, enemy.y, enemy.color, 34, 360);

  if (Math.random() < 0.08) {
    spawnPowerUp(enemy.x, enemy.y);
  }
}

function damagePlayer(index, enemy) {
  enemies.splice(index, 1);
  game.lives -= 1;
  game.combo = 1;
  game.comboTimer = 0;
  player.invulnerable = 1.65;
  player.vx = (player.x - enemy.x) * 7;
  player.vy = (player.y - enemy.y) * 7;
  shake = 1.4;
  flash = 0.45;
  burst(player.x, player.y, "#ff4868", 54, 460);

  if (game.lives <= 0) {
    showGameOverScreen();
  }
}

function spawnPowerUp(x, y) {
  const type = powerTypes[Math.floor(Math.random() * powerTypes.length)];
  powerUps.push({
    ...type,
    x,
    y,
    radius: 13,
    life: 9,
    angle: 0,
  });
}

function activatePowerUp(powerUp) {
  if (powerUp.name === "Rapid") {
    player.rapid = powerUp.duration;
    player.spread = 0;
  } else if (powerUp.name === "Spread") {
    player.spread = powerUp.duration;
    player.rapid = 0;
  } else {
    player.shield = powerUp.duration;
  }
}

function burst(x, y, color, count, force) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * TAU;
    const speed = randomRange(force * 0.18, force);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: randomRange(1.6, 4.6),
      color,
      life: randomRange(0.35, 0.9),
      age: 0,
    });
  }
}

function draw() {
  const shakeX = shake > 0 ? randomRange(-shake, shake) * 7 : 0;
  const shakeY = shake > 0 ? randomRange(-shake, shake) * 7 : 0;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(shakeX, shakeY);

  drawBackground();
  drawPowerUps();
  drawParticles();
  drawBullets();
  drawEnemies();
  drawPlayer();
  drawWeaponNotice();

  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 72, 104, ${flash * 0.22})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawWeaponNotice() {
  if (state !== "playing" || game.weaponNotice <= 0) {
    return;
  }

  const tier = getWeaponTier();
  const alpha = clamp(game.weaponNotice / 1.8, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.font = "800 16px 'SFMono-Regular', Consolas, monospace";
  ctx.fillStyle = tier.color;
  ctx.shadowColor = tier.color;
  ctx.shadowBlur = 18;
  ctx.fillText(`WEAPON UPGRADE: ${tier.name}`, width / 2, 96);
  ctx.restore();
}

// The grid is drawn in canvas so it can subtly drift with the player.
function drawBackground() {
  ctx.fillStyle = "#010208";
  ctx.fillRect(-80, -80, width + 160, height + 160);

  const spacing = 48;
  const offsetX = (player.x * -0.045) % spacing;
  const offsetY = (player.y * -0.045) % spacing;

  ctx.save();
  ctx.strokeStyle = "rgba(50, 247, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX - spacing; x < width + spacing; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = offsetY - spacing; y < height + spacing; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 66, 248, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);
  ctx.restore();
}

function drawPlayer() {
  const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

  ctx.save();
  for (let i = player.trail.length - 1; i >= 0; i -= 1) {
    const point = player.trail[i];
    const alpha = Math.max(0, 0.2 - i * 0.008);
    glowCircle(point.x, point.y, 8 + i * 0.3, `rgba(50, 247, 255, ${alpha})`);
  }

  if (player.shield > 0 || player.invulnerable > 0) {
    const alpha = player.shield > 0 ? 0.62 : 0.28 + Math.sin(performance.now() / 70) * 0.18;
    ctx.strokeStyle = `rgba(121, 255, 107, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = "#79ff6b";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 25, 0, TAU);
    ctx.stroke();
  }

  ctx.translate(player.x, player.y);
  ctx.rotate(angle);
  ctx.shadowColor = "#32f7ff";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#32f7ff";
  ctx.fillStyle = "rgba(50, 247, 255, 0.1)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-13, -11);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-13, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = "#ff42f8";
  ctx.shadowBlur = 15;
  ctx.strokeStyle = "#ff42f8";
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-23, 0);
  ctx.lineTo(-14, 6);
  ctx.stroke();
  ctx.restore();
}

function drawBullets() {
  for (const bullet of bullets) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = bullet.color;
    ctx.shadowBlur = 14;

    for (let i = 0; i < bullet.trail.length - 1; i += 1) {
      const a = bullet.trail[i];
      const b = bullet.trail[i + 1];
      ctx.strokeStyle = colorWithAlpha(bullet.color, 0.36 - i * 0.035);
      ctx.lineWidth = Math.max(1, 5 - i * 0.5);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    drawBulletCore(bullet);
    ctx.restore();
  }
}

function drawBulletCore(bullet) {
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  ctx.rotate(bullet.angle);
  ctx.fillStyle = bullet.color;
  ctx.strokeStyle = bullet.color;
  ctx.lineWidth = 1.8;

  if (bullet.shape === "bolt") {
    ctx.beginPath();
    ctx.moveTo(-bullet.radius * 1.7, 0);
    ctx.lineTo(bullet.radius * 1.9, 0);
    ctx.stroke();
  } else if (bullet.shape === "diamond") {
    polygon(0, 0, bullet.radius * 1.45, 4);
    ctx.fill();
  } else if (bullet.shape === "triangle") {
    polygon(0, 0, bullet.radius * 1.55, 3);
    ctx.fill();
  } else if (bullet.shape === "hex") {
    polygon(0, 0, bullet.radius * 1.5, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, bullet.radius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawEnemies() {
  for (const enemy of enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle + (enemy.rotation || 0));
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 17;
    ctx.strokeStyle = enemy.color;
    ctx.fillStyle = colorWithAlpha(enemy.color, 0.08);
    ctx.lineWidth = 2.2;

    const pulse = Math.sin(enemy.pulse) * 1.6;
    if (enemy.sides === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius + pulse, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, enemy.radius * 0.44), 0, TAU);
      ctx.stroke();
    } else {
      polygon(0, 0, enemy.radius + pulse, enemy.sides);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(Math.PI / enemy.sides);
      polygon(0, 0, enemy.radius * 0.48, enemy.sides);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPowerUps() {
  for (const powerUp of powerUps) {
    ctx.save();
    ctx.translate(powerUp.x, powerUp.y);
    ctx.rotate(powerUp.angle);
    ctx.shadowColor = powerUp.color;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = powerUp.color;
    ctx.fillStyle = colorWithAlpha(powerUp.color, 0.12);
    ctx.lineWidth = 2;
    polygon(0, 0, powerUp.radius + Math.sin(powerUp.angle * 2) * 2, 6);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-powerUp.angle * 2);
    polygon(0, 0, powerUp.radius * 0.55, 3);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles() {
  for (const particle of particles) {
    const alpha = clamp(particle.life / (particle.life + particle.age), 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 13;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius * alpha, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function getMoveVector() {
  let x = touchControls.move.x;
  let y = touchControls.move.y;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;

  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}

function polygon(x, y, radius, sides) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const angle = -Math.PI / 2 + (i / sides) * TAU;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function glowCircle(x, y, radius, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function colorWithAlpha(hex, alpha) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function circleHit(a, b, radius) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;
}

function bulletHitEnemy(bullet, enemy) {
  const radius = enemy.radius + bullet.radius;
  if (circleHit(enemy, bullet, radius)) {
    return true;
  }
  return segmentCircleHit(
    bullet.prevX,
    bullet.prevY,
    bullet.x,
    bullet.y,
    enemy.x,
    enemy.y,
    radius
  );
}

function segmentCircleHit(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lengthSq, 0, 1);
  const closestX = x1 + dx * t;
  const closestY = y1 + dy * t;
  return (closestX - cx) ** 2 + (closestY - cy) ** 2 <= radius ** 2;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function formatNumber(number) {
  return number.toLocaleString("en-US");
}

function updateMouse(event) {
  const rect = canvas.getBoundingClientRect();
  mouse.x = event.clientX - rect.left;
  mouse.y = event.clientY - rect.top;
}

function setupJoystick(stick, type) {
  stick.el.addEventListener("pointerdown", (event) => {
    if (state !== "playing") {
      return;
    }

    event.preventDefault();
    stick.pointerId = event.pointerId;
    stick.el.setPointerCapture?.(event.pointerId);
    stick.el.classList.add("is-active");
    updateJoystick(stick, type, event);
  });

  stick.el.addEventListener("pointermove", (event) => {
    if (stick.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    updateJoystick(stick, type, event);
  });

  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stick.el.addEventListener(eventName, (event) => {
      if (stick.pointerId !== event.pointerId) {
        return;
      }

      event.preventDefault?.();
      releaseJoystick(stick, type);
    });
  }
}

function updateJoystick(stick, type, event) {
  const rect = stick.el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = event.clientX - centerX;
  const dy = event.clientY - centerY;
  const maxDistance = rect.width * 0.34;
  const distance = Math.hypot(dx, dy);
  const clamped = Math.min(distance, maxDistance);
  const unitX = distance > 0 ? dx / distance : 0;
  const unitY = distance > 0 ? dy / distance : 0;
  const knobX = unitX * clamped;
  const knobY = unitY * clamped;

  stick.knob.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;

  if (type === "move") {
    stick.x = maxDistance > 0 ? knobX / maxDistance : 0;
    stick.y = maxDistance > 0 ? knobY / maxDistance : 0;
    return;
  }

  stick.active = true;
  if (distance > 8) {
    stick.x = unitX;
    stick.y = unitY;
  }
}

function releaseJoystick(stick, type) {
  stick.pointerId = null;
  stick.el.classList.remove("is-active");
  stick.knob.style.transform = "translate(-50%, -50%)";

  if (type === "move") {
    stick.x = 0;
    stick.y = 0;
  } else {
    stick.active = false;
  }
}

function resetTouchControls() {
  releaseJoystick(touchControls.move, "move");
  releaseJoystick(touchControls.aim, "aim");
  mouse.down = false;
}

function togglePause() {
  if (state === "playing") {
    showPauseScreen();
  } else if (state === "paused") {
    resumeGame();
  }
}

window.addEventListener("resize", resize);
window.addEventListener("mousemove", updateMouse);
window.addEventListener("mousedown", (event) => {
  updateMouse(event);
  if (event.button === 0) {
    mouse.down = state === "playing";
  }
});
window.addEventListener("mouseup", () => {
  mouse.down = false;
});

window.addEventListener("keydown", (event) => {
  keys.add(event.code);

  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "Space" && (state === "start" || state === "gameover")) {
    startGame();
  }

  if (event.code === "KeyP") {
    togglePause();
  }

  if (event.code === "KeyR") {
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

window.addEventListener("blur", () => {
  keys.clear();
  resetTouchControls();
});

ui.action.addEventListener("click", () => {
  if (state === "paused") {
    resumeGame();
  } else {
    startGame();
  }
});

ui.mobilePause.addEventListener("click", (event) => {
  event.preventDefault();
  togglePause();
});

ui.mobileRestart.addEventListener("click", (event) => {
  event.preventDefault();
  startGame();
});

setupJoystick(touchControls.move, "move");
setupJoystick(touchControls.aim, "aim");

resize();
showStartScreen();
requestAnimationFrame(loop);
