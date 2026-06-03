const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

const groundY = height - 100;
const gravity = 0.8;

const wizard = {
  id: 1,
  x: 120,
  y: groundY - 60,
  width: 40,
  height: 60,
  vx: 0,
  vy: 0,
  speed: 4.2,
  jumpPower: -15,
  onGround: true,
  facing: 1,
  color: '#5a2d86',
};

const wizard2 = {
  id: 2,
  x: width - 160,
  y: groundY - 60,
  width: 40,
  height: 60,
  vx: 0,
  vy: 0,
  speed: 4.2,
  jumpPower: -15,
  onGround: true,
  facing: -1,
  color: '#2d86a4',
};

const fireballs = [];
const monsters = [];
const keys = {};
let gameOver = false;
let score1 = 0;
let score2 = 0;
let bossActive = false;
let nextBossSpawn = performance.now() + 22000;
const bossSpawnInterval = 20000;
const bossHealth = 6;

let nextMonsterSpawn = performance.now() + 2000;
const monsterSpawnInterval = 2600;

window.addEventListener('keydown', (event) => {
  keys[event.code] = true;
  if (event.code === 'Space') {
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
});

function createFireball(player) {
  const fireball = {
    x: player.x + player.width / 2 + player.facing * 24,
    y: player.y + 22,
    radius: 10,
    vx: 10 * player.facing,
    life: 140,
    owner: player.id,
    hitCooldown: 0,
  };
  fireballs.push(fireball);
}

let lastShot1 = 0;
let lastShot2 = 0;
const shotCooldown = 2500;
let roundReady = false;
let intermissionEnd = performance.now() + 2500;
let restartAvailableTime = 0;

function restartGame() {
  wizard.x = 120;
  wizard.y = groundY - 60;
  wizard.vx = 0;
  wizard.vy = 0;
  wizard.onGround = true;
  wizard.facing = 1;

  wizard2.x = width - 160;
  wizard2.y = groundY - 60;
  wizard2.vx = 0;
  wizard2.vy = 0;
  wizard2.onGround = true;
  wizard2.facing = -1;

  fireballs.length = 0;
  monsters.length = 0;
  score1 = 0;
  score2 = 0;
  gameOver = false;
  bossActive = false;
  roundReady = false;
  intermissionEnd = performance.now() + 2500;
  restartAvailableTime = 0;
  nextMonsterSpawn = performance.now() + 2000;
  nextBossSpawn = performance.now() + 22000;
}

function spawnMonster() {
  const now = performance.now();
  if (now > nextBossSpawn && !bossActive) {
    const fromRightBoss = true;
    monsters.push({
      type: 'boss',
      x: width + 140,
      y: groundY - 100,
      baseY: groundY - 110,
      width: 100,
      height: 80,
      vx: -1.2,
      color: '#d4a63f',
      life: bossHealth,
      entered: false,
      phase: Math.random() * Math.PI * 2,
    });
    bossActive = true;
    nextBossSpawn = now + bossSpawnInterval * 2;
    return;
  }

  const speed = 2.2 + Math.random() * 1.4;
  const monster = {
    type: 'ground',
    x: width + 12,
    y: groundY - 42,
    baseY: groundY - 42,
    width: 42,
    height: 42,
    vx: -speed,
    color: '#bb3535',
    life: 1,
    entered: false,
    phase: Math.random() * Math.PI * 2,
  };
  monsters.push(monster);
}

function update() {
  if (gameOver) {
    if (performance.now() >= restartAvailableTime && keys.KeyR) restartGame();
    return;
  }

  if (!roundReady) {
    if (performance.now() >= intermissionEnd) {
      roundReady = true;
    }
    return;
  }

  // Player 1 controls
  if (keys.ArrowLeft) {
    wizard.vx = -wizard.speed;
    wizard.facing = -1;
  } else if (keys.ArrowRight) {
    wizard.vx = wizard.speed;
    wizard.facing = 1;
  } else {
    wizard.vx = 0;
  }

  if (keys.ArrowUp && wizard.onGround) {
    wizard.vy = wizard.jumpPower;
    wizard.onGround = false;
  }

  if (keys.Space && performance.now() - lastShot1 > shotCooldown) {
    createFireball(wizard);
    lastShot1 = performance.now();
  }

  // Player 2 controls
  if (keys.KeyA) {
    wizard2.vx = -wizard2.speed;
    wizard2.facing = -1;
  } else if (keys.KeyD) {
    wizard2.vx = wizard2.speed;
    wizard2.facing = 1;
  } else {
    wizard2.vx = 0;
  }

  if (keys.KeyW && wizard2.onGround) {
    wizard2.vy = wizard2.jumpPower;
    wizard2.onGround = false;
  }

  if (keys.KeyF && performance.now() - lastShot2 > shotCooldown) {
    createFireball(wizard2);
    lastShot2 = performance.now();
  }

  wizard.x += wizard.vx;
  wizard.y += wizard.vy;
  wizard2.x += wizard2.vx;
  wizard2.y += wizard2.vy;

  wizard.vy += gravity;
  wizard2.vy += gravity;
  if (wizard.y + wizard.height >= groundY) {
    wizard.y = groundY - wizard.height;
    wizard.vy = 0;
    wizard.onGround = true;
  }
  if (wizard2.y + wizard2.height >= groundY) {
    wizard2.y = groundY - wizard2.height;
    wizard2.vy = 0;
    wizard2.onGround = true;
  }

  if (wizard.x < 20) wizard.x = 20;
  if (wizard.x + wizard.width > width - 20) wizard.x = width - 20 - wizard.width;
  if (wizard2.x < 20) wizard2.x = 20;
  if (wizard2.x + wizard2.width > width - 20) wizard2.x = width - 20 - wizard2.width;

  fireballs.forEach((fireball, index) => {
    fireball.x += fireball.vx;
    fireball.life -= 1;
    if (fireball.hitCooldown > 0) fireball.hitCooldown -= 1;
    if (fireball.life <= 0 || fireball.x < -20 || fireball.x > width + 20) {
      fireballs.splice(index, 1);
    }
  });

  const now = performance.now();
  if (now > nextMonsterSpawn) {
    nextMonsterSpawn = now + monsterSpawnInterval;
    spawnMonster();
  }

  monsters.forEach((monster, mIndex) => {
    if (monster.type === 'boss') {
      monster.y = monster.baseY + Math.sin(now / 450 + monster.phase) * 12;
    } else if (monster.type === 'flying') {
      monster.y = monster.baseY + Math.sin(now / 220 + monster.phase) * 8;
    }

    monster.x += monster.vx;

    if (!monster.entered) {
      if (monster.x + monster.width >= 0 && monster.x <= width) {
        monster.entered = true;
      }
    } else {
      const leftTouch = monster.vx < 0 && monster.x <= 0;
      const rightTouch = monster.vx > 0 && monster.x + monster.width >= width;
      if (leftTouch || rightTouch) {
        gameOver = true;
        restartAvailableTime = performance.now() + 2500;
        return;
      }
    }

    if (monster.x + monster.width < -20 || monster.x > width + 20) {
      monsters.splice(mIndex, 1);
      if (monster.type === 'boss') bossActive = false;
      return;
    }

    fireballs.forEach((fireball, fIndex) => {
      if (fireball.hitCooldown > 0) return;
      const dx = fireball.x - (monster.x + monster.width / 2);
      const dy = fireball.y - (monster.y + monster.height / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < fireball.radius + Math.min(monster.width, monster.height) * 0.4) {
        monster.life -= 1;
        if (monster.life <= 0) {
          if (monster.type === 'boss') {
            if (fireball.owner === 1) score1 += 10;
            else score2 += 10;
            bossActive = false;
          } else {
            if (fireball.owner === 1) score1 += 1;
            else score2 += 1;
          }
          monsters.splice(mIndex, 1);
        }
        fireball.hitCooldown = 4;
      }
    });
  });
}

function checkPlayerCollision(monster, player) {
  return (
    player.x < monster.x + monster.width &&
    player.x + player.width > monster.x &&
    player.y < monster.y + monster.height &&
    player.y + player.height > monster.y
  );
}

function drawGround() {
  ctx.fillStyle = '#2f6e46';
  ctx.fillRect(0, groundY, width, height - groundY);
  const grassHeight = 10;
  ctx.fillStyle = '#57a05f';
  ctx.fillRect(0, groundY, width, grassHeight);
  for (let i = 0; i < width; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, groundY);
    ctx.lineTo(i + 20, groundY - 18);
    ctx.lineTo(i + 40, groundY);
    ctx.fill();
  }
}

function drawWizard(player) {
  const x = player.x;
  const y = player.y;

  // robe
  ctx.fillStyle = player.color;
  ctx.fillRect(x, y + 14, player.width, player.height - 14);

  // head
  ctx.fillStyle = '#f4d442';
  ctx.beginPath();
  ctx.arc(x + player.width / 2, y + 18, 16, 0, Math.PI * 2);
  ctx.fill();

  // hat
  ctx.fillStyle = '#2f213f';
  ctx.beginPath();
  ctx.moveTo(x + player.width / 2 - 18, y + 4);
  ctx.lineTo(x + player.width / 2 + 18, y + 4);
  ctx.lineTo(x + player.width / 2, y - 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + player.width / 2 - 10, y - 4, 20, 12);

  // eyes
  ctx.fillStyle = '#11121d';
  ctx.beginPath();
  ctx.arc(x + player.width / 2 - 6, y + 18, 3, 0, Math.PI * 2);
  ctx.arc(x + player.width / 2 + 6, y + 18, 3, 0, Math.PI * 2);
  ctx.fill();

  // staff
  ctx.strokeStyle = '#be946b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + (player.facing === 1 ? 36 : 4), y + 22);
  ctx.lineTo(x + (player.facing === 1 ? 56 : -16), y + 10);
  ctx.stroke();
}

function drawFireballs() {
  fireballs.forEach((fireball) => {
    const gradient = ctx.createRadialGradient(fireball.x, fireball.y, 2, fireball.x, fireball.y, fireball.radius);
    gradient.addColorStop(0, '#fff2ce');
    gradient.addColorStop(0.3, '#ffb549');
    gradient.addColorStop(1, '#ff3d00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(fireball.x, fireball.y, fireball.radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawMonsters() {
  monsters.forEach((monster) => {
    ctx.fillStyle = monster.color;
    ctx.fillRect(monster.x, monster.y, monster.width, monster.height);
    ctx.fillStyle = '#2a0a0a';
    ctx.fillRect(monster.x + 8, monster.y + 12, 8, 8);
    ctx.fillRect(monster.x + 26, monster.y + 12, 8, 8);
    ctx.strokeStyle = '#fa9b9b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(monster.x + 12, monster.y + 32);
    ctx.quadraticCurveTo(monster.x + 21, monster.y + 40, monster.x + 30, monster.y + 32);
    ctx.stroke();
  });
}

function drawScore() {
  const now = performance.now();
  const ready1 = now - lastShot1 >= shotCooldown;
  const ready2 = now - lastShot2 >= shotCooldown;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(16, 16, 260, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px Segoe UI';
  ctx.fillText(`P1: ${score1}  P2: ${score2}`, 24, 42);
  ctx.fillText(`P1: ${ready1 ? 'Ready' : 'Cooldown'}  P2: ${ready2 ? 'Ready' : 'Cooldown'}`, 24, 68);
}

function drawGameOver() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f4f4f4';
  ctx.font = '48px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('Game Over', width / 2, height / 2 - 20);
  ctx.font = '20px Segoe UI';
  ctx.fillText(`Final Score: ${score1 + score2}`, width / 2, height / 2 + 20);
  ctx.fillText(`P1: ${score1}  P2: ${score2}`, width / 2, height / 2 + 48);
  const now = performance.now();
  if (now < restartAvailableTime) {
    const remaining = ((restartAvailableTime - now) / 1000).toFixed(1);
    ctx.fillText(`Restart in ${remaining}s`, width / 2, height / 2 + 76);
  } else {
    ctx.fillText('Press R to restart', width / 2, height / 2 + 76);
  }
  ctx.textAlign = 'left';
}

function drawIntermission() {
  const remaining = Math.max(0, intermissionEnd - performance.now());
  const seconds = Math.ceil(remaining / 1000);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '42px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText(`Round starts in ${seconds}`, width / 2, height / 2);
  ctx.textAlign = 'left';
}

function drawScene() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#11121d';
  ctx.fillRect(0, 0, width, height);
  drawGround();
  drawWizard(wizard);
  drawWizard(wizard2);
  drawFireballs();
  drawMonsters();
  drawScore();
  if (gameOver) {
    drawGameOver();
  } else if (!roundReady) {
    drawIntermission();
  }
}

function loop() {
  update();
  drawScene();
  requestAnimationFrame(loop);
}

loop();
