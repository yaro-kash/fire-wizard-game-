const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  } else if (req.url === '/style.css') {
    res.writeHead(200, { 'Content-Type': 'text/css' });
    res.end(fs.readFileSync(path.join(__dirname, 'style.css')));
  } else if (req.url === '/script.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' });
    res.end(fs.readFileSync(path.join(__dirname, 'script-client.js')));
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

const wss = new WebSocket.Server({ server });

const gameState = {
  width: 960,
  height: 540,
  groundY: 440,
  wizard1: {
    id: 1,
    x: 120,
    y: 380,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    skin: 0,
  },
  wizard2: {
    id: 2,
    x: 800,
    y: 380,
    vx: 0,
    vy: 0,
    facing: -1,
    onGround: true,
    skin: 1,
  },
  fireballs: [],
  pendingShots: [], // buffered shots waiting to be processed/merged
  monsters: [],
  score1: 0,
  score2: 0,
  wave: 1,
  waveMonstersRemaining: 0,
  bossActive: false,
  roundReady: false,
};

let clients = new Map();
let nextClientId = 1;
let gameLoopInterval;

const GRAVITY = 0.8;
const WIZARD_SPEED = 4.2;
const JUMP_POWER = -15;
const WIZARD_WIDTH = 40;
const WIZARD_HEIGHT = 60;
const MONSTER_SPAWN_INTERVAL = 2600;
const FIREBALL_LIFETIME = 140;
const WAVE_BASE_MONSTERS = 4;
const WAVE_MONSTER_INCREMENT = 1;
const WAVE_BOSS_START = 10;
const MIN_BOSS_SPEED = 0.8;
const NORMAL_MONSTER_SPEED_BASE = 2.0;
const NORMAL_MONSTER_SPEED_VARIANCE = 1.4;

// Merge settings: if 2+ players shoot within this many ms, combine into a mega fireball
const MERGE_WINDOW = 180; // milliseconds
const SHOOT_COOLDOWN = 250; // per-player debounce (ms)

let nextMonsterSpawn = Date.now() + 2000;
let nextBossSpawn = Date.now() + 22000;

// track last shoot time per player to avoid continuous-fire from holding the button
gameState.lastShootTimes = { 1: 0, 2: 0 };

let currentInputs = {
  1: { left: false, right: false, jump: false, shoot: false },
  2: { left: false, right: false, jump: false, shoot: false },
};

const SKIN_COUNT = 4;

startWave();

function clampSkinIndex(skin) {
  if (typeof skin !== 'number' || isNaN(skin)) return 0;
  return Math.max(0, Math.min(SKIN_COUNT - 1, Math.floor(skin)));
}

function processInputs(inputs) {
  if (!inputs) return;
  if (inputs[1]) {
    currentInputs[1] = {
      left: !!inputs[1].left,
      right: !!inputs[1].right,
      jump: !!inputs[1].jump,
      shoot: !!inputs[1].shoot,
    };
  }
  if (inputs[2]) {
    currentInputs[2] = {
      left: !!inputs[2].left,
      right: !!inputs[2].right,
      jump: !!inputs[2].jump,
      shoot: !!inputs[2].shoot,
    };
  }
  if (inputs.skins) {
    if (typeof inputs.skins[1] === 'number') {
      gameState.wizard1.skin = clampSkinIndex(inputs.skins[1]);
    }
    if (typeof inputs.skins[2] === 'number') {
      gameState.wizard2.skin = clampSkinIndex(inputs.skins[2]);
    }
  }
}

// Process buffered shots to create normal or merged fireballs
function processPendingShots(now) {
  if (!gameState.pendingShots || gameState.pendingShots.length === 0) return;

  // sort by time
  gameState.pendingShots.sort((a, b) => a.time - b.time);

  while (gameState.pendingShots.length > 0) {
    const first = gameState.pendingShots[0];
    // only process shots that are older than the merge window
    if (now - first.time < MERGE_WINDOW) break;

    // gather shots within MERGE_WINDOW of first.time
    const group = gameState.pendingShots.filter(s => Math.abs(s.time - first.time) <= MERGE_WINDOW);

    // unique owners
    const owners = Array.from(new Set(group.map(s => s.owner)));

    if (owners.length >= 2) {
      // create a mega fireball
      const avgX = group.reduce((acc, s) => acc + s.x, 0) / group.length;
      const avgY = group.reduce((acc, s) => acc + s.y, 0) / group.length;
      const avgFacing = group.reduce((acc, s) => acc + s.facing, 0) / group.length;
      const radius = 24 + (owners.length - 1) * 8;
      const vx = 12 * Math.sign(avgFacing || 1);
      gameState.fireballs.push({
        id: Math.random(),
        x: avgX,
        y: avgY,
        radius: radius,
        vx: vx,
        life: Math.floor(FIREBALL_LIFETIME * 2.2),
        owner: 0, // mega
        hitCooldown: 0,
      });
      // remove all shots belonging to the grouped owners
      gameState.pendingShots = gameState.pendingShots.filter(s => !owners.includes(s.owner) || Math.abs(s.time - first.time) > MERGE_WINDOW);
    } else {
      // single shot -> create normal fireball
      const s = first;
      gameState.fireballs.push({
        id: Math.random(),
        x: s.x,
        y: s.y,
        radius: 10,
        vx: 10 * s.facing,
        life: FIREBALL_LIFETIME,
        owner: s.owner,
        hitCooldown: 0,
      });
      // remove this shot only
      gameState.pendingShots.shift();
    }
  }
}

function broadcastGameState() {
  const state = JSON.stringify({
    type: 'gameState',
    data: gameState,
  });
  
  for (const [clientId, ws] of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(state);
    }
  }
}

function getWaveMonsterCount(wave) {
  return WAVE_BASE_MONSTERS + wave * WAVE_MONSTER_INCREMENT;
}

function getBossLifeForWave(wave) {
  return 2 + Math.floor((wave - WAVE_BOSS_START) / 2);
}

function getBossSpeedForWave(wave) {
  return -Math.max(MIN_BOSS_SPEED, 1.1 - (wave - WAVE_BOSS_START) * 0.02);
}

function spawnNormalMonster() {
  const speed = NORMAL_MONSTER_SPEED_BASE + Math.random() * NORMAL_MONSTER_SPEED_VARIANCE + gameState.wave * 0.05;
  gameState.monsters.push({
    id: Math.random(),
    type: 'ground',
    x: gameState.width + 12,
    y: gameState.groundY - 42,
    baseY: gameState.groundY - 42,
    width: 42,
    height: 42,
    vx: -speed,
    life: 1,
    entered: false,
    phase: Math.random() * Math.PI * 2,
  });
}

function spawnBoss() {
  const bossLife = getBossLifeForWave(gameState.wave);
  const bossSpeed = getBossSpeedForWave(gameState.wave);
  gameState.monsters.push({
    id: Math.random(),
    type: 'boss',
    x: gameState.width + 140,
    y: gameState.groundY - 100,
    baseY: gameState.groundY - 110,
    width: 100,
    height: 80,
    vx: bossSpeed,
    life: bossLife,
    entered: false,
    phase: Math.random() * Math.PI * 2,
  });
  gameState.bossActive = true;
}

function startWave() {
  gameState.waveMonstersRemaining = gameState.wave >= WAVE_BOSS_START ? 0 : getWaveMonsterCount(gameState.wave);
  gameState.bossActive = false;
  if (gameState.wave >= WAVE_BOSS_START) {
    spawnBoss();
  }
}

function updateWizards(inputs, now) {
  if (!inputs) return;

  if (inputs[1]) {
    if (inputs[1].left) {
      gameState.wizard1.vx = -WIZARD_SPEED;
      gameState.wizard1.facing = -1;
    } else if (inputs[1].right) {
      gameState.wizard1.vx = WIZARD_SPEED;
      gameState.wizard1.facing = 1;
    } else {
      gameState.wizard1.vx = 0;
    }

    if (inputs[1].jump && gameState.wizard1.onGround) {
      gameState.wizard1.vy = JUMP_POWER;
      gameState.wizard1.onGround = false;
    }

    if (inputs[1].shoot) {
      if (now - gameState.lastShootTimes[1] > SHOOT_COOLDOWN) {
        gameState.lastShootTimes[1] = now;
        gameState.pendingShots.push({
          owner: 1,
          time: now,
          x: gameState.wizard1.x + WIZARD_WIDTH / 2 + gameState.wizard1.facing * 24,
          y: gameState.wizard1.y + 22,
          facing: gameState.wizard1.facing,
        });
      }
    }
  }

  if (inputs[2]) {
    if (inputs[2].left) {
      gameState.wizard2.vx = -WIZARD_SPEED;
      gameState.wizard2.facing = -1;
    } else if (inputs[2].right) {
      gameState.wizard2.vx = WIZARD_SPEED;
      gameState.wizard2.facing = 1;
    } else {
      gameState.wizard2.vx = 0;
    }

    if (inputs[2].jump && gameState.wizard2.onGround) {
      gameState.wizard2.vy = JUMP_POWER;
      gameState.wizard2.onGround = false;
    }

    if (inputs[2].shoot) {
      if (now - gameState.lastShootTimes[2] > SHOOT_COOLDOWN) {
        gameState.lastShootTimes[2] = now;
        gameState.pendingShots.push({
          owner: 2,
          time: now,
          x: gameState.wizard2.x + WIZARD_WIDTH / 2 + gameState.wizard2.facing * 24,
          y: gameState.wizard2.y + 22,
          facing: gameState.wizard2.facing,
        });
      }
    }
  }
}

function tickGameState(now) {
  if (!gameState.roundReady || gameState.gameOver) {
    return;
  }

  updateWizards(currentInputs, now);
  processPendingShots(now);

  gameState.wizard1.x += gameState.wizard1.vx;
  gameState.wizard1.y += gameState.wizard1.vy;
  gameState.wizard1.vy += GRAVITY;

  gameState.wizard2.x += gameState.wizard2.vx;
  gameState.wizard2.y += gameState.wizard2.vy;
  gameState.wizard2.vy += GRAVITY;

  if (gameState.wizard1.y + WIZARD_HEIGHT >= gameState.groundY) {
    gameState.wizard1.y = gameState.groundY - WIZARD_HEIGHT;
    gameState.wizard1.vy = 0;
    gameState.wizard1.onGround = true;
  }
  if (gameState.wizard2.y + WIZARD_HEIGHT >= gameState.groundY) {
    gameState.wizard2.y = gameState.groundY - WIZARD_HEIGHT;
    gameState.wizard2.vy = 0;
    gameState.wizard2.onGround = true;
  }

  if (gameState.wizard1.x < 20) gameState.wizard1.x = 20;
  if (gameState.wizard1.x + WIZARD_WIDTH > gameState.width - 20) gameState.wizard1.x = gameState.width - 20 - WIZARD_WIDTH;
  if (gameState.wizard2.x < 20) gameState.wizard2.x = 20;
  if (gameState.wizard2.x + WIZARD_WIDTH > gameState.width - 20) gameState.wizard2.x = gameState.width - 20 - WIZARD_WIDTH;

  gameState.fireballs = gameState.fireballs.filter(fb => {
    fb.x += fb.vx;
    fb.life -= 1;
    if (fb.hitCooldown > 0) fb.hitCooldown -= 1;
    return fb.life > 0 && fb.x > -20 && fb.x < gameState.width + 20;
  });

  if (gameState.waveMonstersRemaining > 0 && now > nextMonsterSpawn) {
    nextMonsterSpawn = now + MONSTER_SPAWN_INTERVAL;
    spawnNormalMonster();
    gameState.waveMonstersRemaining -= 1;
  }

  const activeNormalMonsters = gameState.monsters.filter(m => m.type === 'ground').length;
  if (gameState.waveMonstersRemaining === 0 && activeNormalMonsters === 0 && !gameState.bossActive) {
    gameState.wave += 1;
    startWave();
  }

  gameState.monsters.forEach((monster, mIndex) => {
    if (monster.type === 'boss') {
      monster.y = monster.baseY + Math.sin(now / 450 + monster.phase) * 12;
    }
    monster.x += monster.vx;

    if (!monster.entered && monster.x + monster.width >= 0 && monster.x <= gameState.width) {
      monster.entered = true;
    }

    if (monster.entered) {
      const leftTouch = monster.vx < 0 && monster.x <= 0;
      const rightTouch = monster.vx > 0 && monster.x + monster.width >= gameState.width;
      if (leftTouch || rightTouch) {
        gameState.gameOver = true;
      }
    }

    gameState.fireballs.forEach((fb) => {
      if (fb.hitCooldown > 0) return;
      const dx = fb.x - (monster.x + monster.width / 2);
      const dy = fb.y - (monster.y + monster.height / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < fb.radius + Math.min(monster.width, monster.height) * 0.4) {
        const damage = monster.type === 'boss' && fb.owner === 0 ? 2 : 1;
        monster.life -= damage;
        if (monster.life <= 0) {
          if (monster.type === 'boss') {
            if (fb.owner === 1) gameState.score1 += 10;
            else if (fb.owner === 2) gameState.score2 += 10;
            else if (fb.owner === 0) {
              gameState.score1 += 10;
              gameState.score2 += 10;
            }
            gameState.bossActive = false;
          } else {
            if (fb.owner === 1) gameState.score1 += 1;
            else gameState.score2 += 1;
          }
          gameState.monsters.splice(mIndex, 1);
        }
        fb.hitCooldown = 4;
      }
    });
  });

  gameState.monsters = gameState.monsters.filter(m => !(m.x + m.width < -20 || m.x > gameState.width + 20));
}

function updateGameState(inputs) {
  processInputs(inputs);
}

wss.on('connection', (ws) => {
  const clientId = nextClientId++;
  clients.set(clientId, ws);

  console.log(`Client ${clientId} connected. Total clients: ${clients.size}`);

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message);
      if (msg.type === 'input') {
        updateGameState(msg.inputs);
      } else if (msg.type === 'restart') {
        gameState.gameOver = false;
        gameState.roundReady = false;
        gameState.score1 = 0;
        gameState.score2 = 0;
        gameState.fireballs = [];
        gameState.monsters = [];
        gameState.bossActive = false;
        gameState.wave = 1;
        gameState.waveMonstersRemaining = 0;
        gameState.pendingShots = [];
        gameState.lastShootTimes = { 1: 0, 2: 0 };
        startWave();
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });

  ws.on('close', () => {
    clients.delete(clientId);
    console.log(`Client ${clientId} disconnected. Total clients: ${clients.size}`);
  });
});

// Game loop
setInterval(() => {
  const now = Date.now();
  if (!gameState.gameOver && !gameState.roundReady && now > 2500) {
    gameState.roundReady = true;
  }
  tickGameState(now);
  broadcastGameState();
}, 1000 / 60); // 60 FPS

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`Wizard Fireball Server running on port ${PORT}`);
});
