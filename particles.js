import { noise3D } from './utils.js';

export class ParticleSystem {
  constructor(count, width, height) {
    this.count = count;
    this.maxCount = count;
    // Data: x, y, z, vx, vy, vz, size, alpha
    this.data = new Float32Array(count * 8);
    
    for (let i = 0; i < count; i++) {
      const idx = i * 8;
      this.data[idx] = Math.random() * width - width / 2;
      this.data[idx + 1] = Math.random() * height - height / 2;
      this.data[idx + 2] = Math.random() * 400 - 200;
      this.data[idx + 3] = 0;
      this.data[idx + 4] = 0;
      this.data[idx + 5] = 0;
      this.data[idx + 6] = 3 + Math.random() * 4;
      this.data[idx + 7] = 0.3 + Math.random() * 0.7;
    }
    
    this.time = 0;
  }
  
  update(dt, mouseX, mouseY, width, height) {
    this.time += dt;
    const noiseScale = 0.002;
    const noiseSpeed = 0.3;
    
    for (let i = 0; i < this.count; i++) {
      const idx = i * 8;
      const x = this.data[idx];
      const y = this.data[idx + 1];
      const z = this.data[idx + 2];
      
      // Noise-based movement
      const nx = noise3D(x * noiseScale, y * noiseScale, this.time * noiseSpeed);
      const ny = noise3D(x * noiseScale + 100, y * noiseScale, this.time * noiseSpeed);
      const nz = noise3D(x * noiseScale, y * noiseScale + 100, this.time * noiseSpeed);
      
      // Mouse attraction
      const dx = (mouseX - width / 2) - x;
      const dy = (mouseY - height / 2) - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const attractionStrength = dist > 0 ? Math.min(500 / (dist + 1), 2) : 0;
      
      const ax = nx * 20 + dx * attractionStrength * 0.01;
      const ay = ny * 20 + dy * attractionStrength * 0.01;
      const az = nz * 20;
      
      // Update velocity
      this.data[idx + 3] += ax * dt;
      this.data[idx + 4] += ay * dt;
      this.data[idx + 5] += az * dt;
      
      // Damping
      this.data[idx + 3] *= 0.95;
      this.data[idx + 4] *= 0.95;
      this.data[idx + 5] *= 0.95;
      
      // Update position
      this.data[idx] += this.data[idx + 3] * dt;
      this.data[idx + 1] += this.data[idx + 4] * dt;
      this.data[idx + 2] += this.data[idx + 5] * dt;
      
      // Bounds wrapping
      const hw = width / 2;
      const hh = height / 2;
      if (this.data[idx] < -hw) this.data[idx] = hw;
      if (this.data[idx] > hw) this.data[idx] = -hw;
      if (this.data[idx + 1] < -hh) this.data[idx + 1] = hh;
      if (this.data[idx + 1] > hh) this.data[idx + 1] = -hh;
      if (this.data[idx + 2] < -200) this.data[idx + 2] = 200;
      if (this.data[idx + 2] > 200) this.data[idx + 2] = -200;
    }
  }
  
  reduceCount(amount) {
    this.count = Math.max(50, this.count - amount);
  }
}