const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

const groundY = height - 100;

const SKIN_PALETTES = [
  { body: '#5a2d86', hat: '#f4d442', face: '#2f213f' },
  { body: '#2d86a4', hat: '#f4d442', face: '#2f213f' },
  { body: '#a42d2d', hat: '#f4d442', face: '#2f213f' },
  { body: '#4c8c2b', hat: '#ffe871', face: '#2f213f' },
];

let gameState = {
  width: width,
  height: height,
  groundY: groundY,
  wizard1: { x: 120, y: groundY - 60, vx: 0, vy: 0, facing: 1, onGround: true, skin: 0 },
  wizard2: { x: width - 160, y: groundY - 60, vx: 0, vy: 0, facing: -1, onGround: true, skin: 1 },
  fireballs: [],
  monsters: [],
  score1: 0,
  score2: 0,
  wave: 1,
  gameOver: false,
  roundReady: false,
};

const selectedSkins = { 1: 0, 2: 1 };
const keys = {};
let ws = null;

function connectWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  ws = new WebSocket(`${protocol}//${host}`);

  ws.onopen = () => {
    console.log('Connected to server');
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'gameState') {
        gameState = msg.data;
        selectedSkins[1] = gameState.wizard1?.skin ?? selectedSkins[1];
        selectedSkins[2] = gameState.wizard2?.skin ?? selectedSkins[2];
      }
    } catch (e) {
      console.error('Error parsing message:', e);
    }
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
  };

  ws.onclose = () => {
    console.log('Disconnected from server');
    setTimeout(connectWebSocket, 3000);
  };
}

window.addEventListener('keydown', (event) => {
  keys[event.code] = true;
  if (event.code === 'Space') {
    event.preventDefault();
  }

  if (event.code === 'KeyZ') {
    selectedSkins[1] = (selectedSkins[1] + 1) % SKIN_PALETTES.length;
  }
  if (event.code === 'KeyC') {
    selectedSkins[2] = (selectedSkins[2] + 1) % SKIN_PALETTES.length;
  }
});

window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
});

function sendInput() {
  const inputs = {
    1: {
      left: keys.ArrowLeft || false,
      right: keys.ArrowRight || false,
      jump: keys.ArrowUp || false,
      shoot: keys.Space ? true : false,
    },
    2: {
      left: keys.KeyA || false,
      right: keys.KeyD || false,
      jump: keys.KeyW || false,
      shoot: keys.KeyF ? true : false,
    },
    skins: {
      1: selectedSkins[1],
      2: selectedSkins[2],
    },
  };

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'input', inputs }));
  }

  if (keys.KeyR && gameState.gameOver) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'restart' }));
    }
  }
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
  const skin = SKIN_PALETTES[player.skin || 0] || SKIN_PALETTES[0];

  ctx.fillStyle = skin.body;
  ctx.fillRect(x, y + 14, 40, 46);

  ctx.fillStyle = skin.hat;
  ctx.beginPath();
  ctx.arc(x + 20, y + 18, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2f213f';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 4);
  ctx.lineTo(x + 38, y + 4);
  ctx.lineTo(x + 20, y - 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + 10, y - 4, 20, 12);

  ctx.fillStyle = '#11121d';
  ctx.beginPath();
  ctx.arc(x + 14, y + 18, 3, 0, Math.PI * 2);
  ctx.arc(x + 26, y + 18, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#be946b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + (player.facing === 1 ? 36 : 4), y + 22);
  ctx.lineTo(x + (player.facing === 1 ? 56 : -16), y + 10);
  ctx.stroke();
}

function drawFireballs() {
  gameState.fireballs.forEach((fireball) => {
    if (fireball.owner === 0) {
      const auraRadius = fireball.radius * 1.7;
      const auraGradient = ctx.createRadialGradient(fireball.x, fireball.y, fireball.radius * 0.3, fireball.x, fireball.y, auraRadius);
      auraGradient.addColorStop(0, 'rgba(140, 234, 255, 0.45)');
      auraGradient.addColorStop(0.4, 'rgba(81, 183, 255, 0.27)');
      auraGradient.addColorStop(1, 'rgba(35, 82, 141, 0)');
      ctx.fillStyle = auraGradient;
      ctx.beginPath();
      ctx.arc(fireball.x, fireball.y, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      const coreGradient = ctx.createRadialGradient(fireball.x, fireball.y, 2, fireball.x, fireball.y, fireball.radius);
      coreGradient.addColorStop(0, '#e8fbff');
      coreGradient.addColorStop(0.25, '#99e8ff');
      coreGradient.addColorStop(0.55, '#4eb8ff');
      coreGradient.addColorStop(0.9, '#1a72c4');
      coreGradient.addColorStop(1, '#0b3f6a');
      ctx.fillStyle = coreGradient;
      ctx.beginPath();
      ctx.arc(fireball.x, fireball.y, fireball.radius, 0, Math.PI * 2);
      ctx.fill();

      // ice shards
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI * 2 * i) / 6 + performance.now() * 0.001 * (i % 2 ? -1 : 1);
        const distance = fireball.radius * (1.1 + Math.sin(performance.now() * 0.005 + i) * 0.08);
        const shardLength = fireball.radius * 0.7;
        const nx = fireball.x + Math.cos(angle) * distance;
        const ny = fireball.y + Math.sin(angle) * distance;

        ctx.strokeStyle = 'rgba(191, 234, 255, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(angle) * shardLength, ny + Math.sin(angle) * shardLength);
        ctx.stroke();
      }

      // electric arcs
      for (let i = 0; i < 4; i += 1) {
        const startAngle = Math.random() * Math.PI * 2;
        const length = fireball.radius * (1.2 + Math.random() * 0.5);
        const sx = fireball.x + Math.cos(startAngle) * (fireball.radius * 0.8);
        const sy = fireball.y + Math.sin(startAngle) * (fireball.radius * 0.8);
        let px = sx;
        let py = sy;

        ctx.strokeStyle = 'rgba(238, 255, 255, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let j = 0; j < 4; j += 1) {
          const angle = startAngle + (Math.random() - 0.5) * 1.2;
          const step = length / 4;
          px += Math.cos(angle) * step;
          py += Math.sin(angle) * step;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // floating rock chunks
      for (let i = 0; i < 5; i += 1) {
        const angle = (Math.PI * 2 * i) / 5 + performance.now() * 0.0008;
        const rockRadius = fireball.radius * 0.18;
        const rockDist = fireball.radius * 1.2;
        const rx = fireball.x + Math.cos(angle) * rockDist;
        const ry = fireball.y + Math.sin(angle) * rockDist;

        ctx.fillStyle = '#6f6f70';
        ctx.strokeStyle = '#313233';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx + rockRadius * 0.2, ry - rockRadius * 0.8);
        ctx.lineTo(rx - rockRadius * 0.9, ry - rockRadius * 0.2);
        ctx.lineTo(rx - rockRadius * 0.3, ry + rockRadius * 0.9);
        ctx.lineTo(rx + rockRadius * 0.95, ry + rockRadius * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      const gradient = ctx.createRadialGradient(fireball.x, fireball.y, 2, fireball.x, fireball.y, fireball.radius);
      gradient.addColorStop(0, '#fff2ce');
      gradient.addColorStop(0.3, '#ffb549');
      gradient.addColorStop(1, '#ff3d00');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(fireball.x, fireball.y, fireball.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawMonsters() {
  gameState.monsters.forEach((monster) => {
    ctx.fillStyle = monster.color || '#bb3535';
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
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(16, 16, 260, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px Segoe UI';
  ctx.fillText(`P1: ${gameState.score1}  P2: ${gameState.score2}`, 24, 42);
}

function drawGameOver() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f4f4f4';
  ctx.font = '48px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('Game Over', width / 2, height / 2 - 20);
  ctx.font = '20px Segoe UI';
  ctx.fillText(`Final Score: ${gameState.score1 + gameState.score2}`, width / 2, height / 2 + 20);
  ctx.fillText(`P1: ${gameState.score1}  P2: ${gameState.score2}`, width / 2, height / 2 + 48);
  ctx.fillText('Press R to restart', width / 2, height / 2 + 76);
  ctx.textAlign = 'left';
}

function drawIntermission() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '42px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('Round starts in 2.5s', width / 2, height / 2);
  ctx.textAlign = 'left';
}

function drawScene() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#11121d';
  ctx.fillRect(0, 0, width, height);
  drawGround();
  drawWizard(gameState.wizard1);
  drawWizard(gameState.wizard2);
  drawFireballs();
  drawMonsters();
  drawScore();
  if (gameState.gameOver) {
    drawGameOver();
  } else if (!gameState.roundReady) {
    drawIntermission();
  }
}

function loop() {
  sendInput();
  drawScene();
  requestAnimationFrame(loop);
}

connectWebSocket();
loop();
