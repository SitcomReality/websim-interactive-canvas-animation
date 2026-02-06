import { ParticleSystem, MODES } from './particles.js';
import { Renderer } from './renderer.js';
import { isMobile } from './utils.js';

const canvas = document.getElementById('canvas');
const mobile = isMobile();

const PARTICLE_COUNT = mobile ? 120 : 200;
const MAX_CONNECTIONS = mobile ? 2 : 4;
const CONNECTION_DISTANCE = mobile ? 80 : 120;

let width, height;
let renderer, particles;
let mouseX = 0, mouseY = 0;
let lastTime = performance.now();

const modeConfigs = [
  { mode: MODES.NEURAL, color: [0.2, 0.6, 1.0], lineOpacity: 0.3 },
  { mode: MODES.VORTEX, color: [1.0, 0.3, 0.6], lineOpacity: 0.1 },
  { mode: MODES.GRID, color: [0.3, 1.0, 0.5], lineOpacity: 0.4 },
  { mode: MODES.EXPLODE, color: [1.0, 0.8, 0.2], lineOpacity: 0.05 }
];
let currentConfigIndex = 0;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  if (renderer) renderer.resize(width, height);
}

function nextMode() {
  currentConfigIndex = (currentConfigIndex + 1) % modeConfigs.length;
  const config = modeConfigs[currentConfigIndex];
  particles.setMode(config.mode);
  renderer.setColor(...config.color);
}

function init() {
  renderer = new Renderer(canvas);
  resize();
  particles = new ParticleSystem(PARTICLE_COUNT, width, height);
  
  const handleMove = (x, y) => { mouseX = x; mouseY = y; };
  canvas.addEventListener('mousemove', (e) => handleMove(e.clientX, e.clientY));
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });

  canvas.addEventListener('mousedown', nextMode);
  canvas.addEventListener('touchstart', (e) => {
    // We don't preventDefault here so clicks work, but we want to switch
    nextMode();
  });

  animate();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  
  particles.update(dt, mouseX, mouseY, width, height);
  const config = modeConfigs[currentConfigIndex];
  const connections = config.lineOpacity > 0 ? buildConnections() : [];
  
  renderer.clear();
  renderer.render(particles.data, connections, config.lineOpacity);
}

function buildConnections() {
  const connections = [];
  const data = particles.data;
  const count = particles.count;
  for (let i = 0; i < count; i++) {
    const px = data[i * 8], py = data[i * 8 + 1], pz = data[i * 8 + 2];
    let connCount = 0;
    for (let j = i + 1; j < count && connCount < MAX_CONNECTIONS; j++) {
      const qx = data[j * 8], qy = data[j * 8 + 1], qz = data[j * 8 + 2];
      const dx = px - qx, dy = py - qy, dz = pz - qz;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < CONNECTION_DISTANCE * CONNECTION_DISTANCE) {
        const dist = Math.sqrt(distSq);
        connections.push(px, py, pz, qx, qy, qz, 1 - (dist / CONNECTION_DISTANCE));
        connCount++;
      }
    }
  }
  return connections;
}

window.addEventListener('resize', resize);
init();