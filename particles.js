import { noise3D } from './utils.js';

export const MODES = {
  NEURAL: 'NEURAL',
  VORTEX: 'VORTEX',
  GRID: 'GRID',
  EXPLODE: 'EXPLODE'
};

export class ParticleSystem {
  constructor(count, width, height) {
    this.count = count;
    this.maxCount = count;
    // Data: x, y, z, vx, vy, vz, size, alpha
    this.data = new Float32Array(count * 8);
    this.initialData = new Float32Array(count * 8);
    
    this.mode = MODES.NEURAL;
    this.time = 0;
    this.reset(width, height);
  }

  reset(width, height) {
    for (let i = 0; i < this.count; i++) {
      const idx = i * 8;
      this.data[idx] = (Math.random() - 0.5) * width;
      this.data[idx + 1] = (Math.random() - 0.5) * height;
      this.data[idx + 2] = (Math.random() - 0.5) * 400;
      this.data[idx + 3] = 0;
      this.data[idx + 4] = 0;
      this.data[idx + 5] = 0;
      this.data[idx + 6] = 2 + Math.random() * 4;
      this.data[idx + 7] = 0.4 + Math.random() * 0.6;
      
      // Store initials for some modes
      this.initialData[idx] = this.data[idx];
      this.initialData[idx + 1] = this.data[idx + 1];
      this.initialData[idx + 2] = this.data[idx + 2];
    }
  }
  
  setMode(mode) {
    this.mode = mode;
  }
  
  update(dt, mouseX, mouseY, width, height) {
    this.time += dt;
    const mx = mouseX - width / 2;
    const my = mouseY - height / 2;

    for (let i = 0; i < this.count; i++) {
      const idx = i * 8;
      let x = this.data[idx];
      let y = this.data[idx + 1];
      let z = this.data[idx + 2];
      
      let ax = 0, ay = 0, az = 0;
      let damp = 0.95;

      switch (this.mode) {
        case MODES.NEURAL: {
          const noiseScale = 0.002;
          ax = noise3D(x * noiseScale, y * noiseScale, this.time * 0.2) * 15;
          ay = noise3D(x * noiseScale + 100, y * noiseScale, this.time * 0.2) * 15;
          az = noise3D(x * noiseScale, y * noiseScale + 100, this.time * 0.2) * 15;
          
          const dx = mx - x;
          const dy = my - y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < 300) {
            ax += dx * 0.02;
            ay += dy * 0.02;
          }
          break;
        }
        case MODES.VORTEX: {
          const angle = Math.atan2(y, x);
          const dist = Math.sqrt(x * x + y * y);
          const force = 1000 / (dist + 50);
          ax = Math.cos(angle + 1.5) * force * 10 - x * 0.01;
          ay = Math.sin(angle + 1.5) * force * 10 - y * 0.01;
          az = noise3D(x * 0.01, y * 0.01, this.time) * 5;
          damp = 0.98;
          break;
        }
        case MODES.GRID: {
          const gx = Math.round(this.initialData[idx] / 50) * 50;
          const gy = Math.round(this.initialData[idx + 1] / 50) * 50;
          ax = (gx - x) * 5;
          ay = (gy - y) * 5;
          az = (0 - z) * 5;
          damp = 0.8;
          break;
        }
        case MODES.EXPLODE: {
          const dx = x - mx;
          const dy = y - my;
          const d = Math.sqrt(dx * dx + dy * dy) + 1;
          const force = 5000 / (d * d);
          ax = (dx / d) * force * 100;
          ay = (dy / d) * force * 100;
          damp = 0.92;
          break;
        }
      }
      
      this.data[idx + 3] += ax * dt;
      this.data[idx + 4] += ay * dt;
      this.data[idx + 5] += az * dt;
      
      this.data[idx + 3] *= damp;
      this.data[idx + 4] *= damp;
      this.data[idx + 5] *= damp;
      
      this.data[idx] += this.data[idx + 3];
      this.data[idx + 1] += this.data[idx + 4];
      this.data[idx + 2] += this.data[idx + 5];

      // Bounce/Wrap
      const hw = width / 2 + 50;
      const hh = height / 2 + 50;
      if (this.mode === MODES.NEURAL || this.mode === MODES.VORTEX) {
        if (this.data[idx] < -hw) this.data[idx] = hw;
        if (this.data[idx] > hw) this.data[idx] = -hw;
        if (this.data[idx + 1] < -hh) this.data[idx + 1] = hh;
        if (this.data[idx + 1] > hh) this.data[idx + 1] = -hh;
      }
    }
  }
  
  reduceCount(amount) {
    this.count = Math.max(50, this.count - amount);
  }
}