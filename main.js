import { ParticleSystem } from './particles.js';
import { Renderer } from './renderer.js';
import { isMobile, clamp } from './utils.js';

const canvas = document.getElementById('canvas');
const mobile = isMobile();

// Adaptive quality settings
const PARTICLE_COUNT = mobile ? 80 : 150;
const MAX_CONNECTIONS = mobile ? 3 : 5;
const CONNECTION_DISTANCE = mobile ? 120 : 150;

let width, height;
let renderer, particles;
let mouseX = 0, mouseY = 0;
let targetFPS = 60;
let frameCount = 0;
let lastTime = performance.now();

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  
  if (renderer) {
    renderer.resize(width, height);
  }
}

function init() {
  resize();
  
  renderer = new Renderer(canvas);
  particles = new ParticleSystem(PARTICLE_COUNT, width, height);
  
  // Touch/mouse interaction
  const handleMove = (x, y) => {
    mouseX = x;
    mouseY = y;
  };
  
  canvas.addEventListener('mousemove', (e) => {
    handleMove(e.clientX, e.clientY);
  });
  
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    handleMove(touch.clientX, touch.clientY);
  });
  
  animate();
}

function animate() {
  requestAnimationFrame(animate);
  
  const now = performance.now();
  const deltaTime = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  
  // Monitor performance
  frameCount++;
  if (frameCount % 60 === 0) {
    const fps = 1 / deltaTime;
    if (fps < 30 && particles.count > 50) {
      particles.reduceCount(10);
    }
  }
  
  // Update particles
  particles.update(deltaTime, mouseX, mouseY, width, height);
  
  // Build connections
  const connections = buildConnections();
  
  // Render
  renderer.clear();
  renderer.render(particles.data, connections);
}

function buildConnections() {
  const connections = [];
  const data = particles.data;
  const count = particles.count;
  
  for (let i = 0; i < count; i++) {
    const px = data[i * 8];
    const py = data[i * 8 + 1];
    const pz = data[i * 8 + 2];
    let connectionCount = 0;
    
    for (let j = i + 1; j < count && connectionCount < MAX_CONNECTIONS; j++) {
      const qx = data[j * 8];
      const qy = data[j * 8 + 1];
      const qz = data[j * 8 + 2];
      
      const dx = px - qx;
      const dy = py - qy;
      const dz = pz - qz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      if (dist < CONNECTION_DISTANCE) {
        const alpha = 1 - (dist / CONNECTION_DISTANCE);
        connections.push(px, py, pz, qx, qy, qz, alpha);
        connectionCount++;
      }
    }
  }
  
  return connections;
}

window.addEventListener('resize', resize);
init();