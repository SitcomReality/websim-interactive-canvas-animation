export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: true
    });
    
    const gl = this.gl;
    
    // Enable blending for glow
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    // Disable depth mask for better additive blending of particles
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    
    this.initShaders();
    this.initBuffers();
    this.projection = new Float32Array(16);
  }
  
  initShaders() {
    const gl = this.gl;
    
    // Particle shader
    const particleVS = `
      attribute vec3 position;
      attribute float size;
      attribute float alpha;
      varying float vAlpha;
      varying float vDepth;
      uniform mat4 projection;
      
      void main() {
        gl_Position = projection * vec4(position, 1.0);
        gl_PointSize = size * (1.5 + (1.0 - gl_Position.z)); 
        vAlpha = alpha;
        vDepth = gl_Position.z;
      }
    `;
    
    const particleFS = `
      precision mediump float;
      varying float vAlpha;
      varying float vDepth;
      
      void main() {
        vec2 coord = gl_PointCoord - vec2(0.5);
        float dist = length(coord);
        if (dist > 0.5) discard;
        
        float intensity = 1.0 - smoothstep(0.0, 0.5, dist);
        intensity = pow(intensity, 2.0);
        
        vec3 color = vec3(0.2, 0.6, 1.0);
        float depthFade = 1.0 - clamp(vDepth * 0.5, 0.0, 0.5);
        
        gl_FragColor = vec4(color, intensity * vAlpha * depthFade);
      }
    `;
    
    // Line shader
    const lineVS = `
      attribute vec3 position;
      attribute float alpha;
      varying float vAlpha;
      uniform mat4 projection;
      
      void main() {
        gl_Position = projection * vec4(position, 1.0);
        vAlpha = alpha;
      }
    `;
    
    const lineFS = `
      precision mediump float;
      varying float vAlpha;
      
      void main() {
        vec3 color = vec3(0.2, 0.6, 1.0);
        gl_FragColor = vec4(color, vAlpha * 0.3);
      }
    `;
    
    this.particleProgram = this.createProgram(particleVS, particleFS);
    this.lineProgram = this.createProgram(lineVS, lineFS);
  }
  
  createProgram(vsSource, fsSource) {
    const gl = this.gl;
    
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSource);
    gl.compileShader(vs);
    
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSource);
    gl.compileShader(fs);
    
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    
    return program;
  }
  
  initBuffers() {
    const gl = this.gl;
    
    this.particleBuffer = gl.createBuffer();
    this.lineBuffer = gl.createBuffer();
  }
  
  resize(width, height) {
    this.width = width;
    this.height = height;
    
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    
    // Correct Orthographic projection for centered world coordinates
    // This maps [-width/2, width/2] to [-1, 1] and flips Y for screen-space consistency
    const near = -1000;
    const far = 1000;
    this.projection = new Float32Array([
      2 / width, 0, 0, 0,
      0, -2 / height, 0, 0,
      0, 0, 2 / (far - near), 0,
      0, 0, 0, 1
    ]);
  }
  
  clear() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  
  render(particleData, connections) {
    const gl = this.gl;
    
    // Render lines
    if (connections.length > 0) {
      gl.useProgram(this.lineProgram);
      
      const lineData = new Float32Array(connections.length / 7 * 8);
      for (let i = 0; i < connections.length / 7; i++) {
        const src = i * 7;
        const dst = i * 8;
        lineData[dst] = connections[src];
        lineData[dst + 1] = connections[src + 1];
        lineData[dst + 2] = connections[src + 2];
        lineData[dst + 3] = connections[src + 6];
        lineData[dst + 4] = connections[src + 3];
        lineData[dst + 5] = connections[src + 4];
        lineData[dst + 6] = connections[src + 5];
        lineData[dst + 7] = connections[src + 6];
      }
      
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, lineData, gl.DYNAMIC_DRAW);
      
      const posLoc = gl.getAttribLocation(this.lineProgram, 'position');
      const alphaLoc = gl.getAttribLocation(this.lineProgram, 'alpha');
      const projLoc = gl.getUniformLocation(this.lineProgram, 'projection');
      
      if (posLoc !== -1) {
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 16, 0);
      }
      if (alphaLoc !== -1) {
        gl.enableVertexAttribArray(alphaLoc);
        gl.vertexAttribPointer(alphaLoc, 1, gl.FLOAT, false, 16, 12);
      }
      if (projLoc) {
        gl.uniformMatrix4fv(projLoc, false, this.projection);
      }
      
      gl.drawArrays(gl.LINES, 0, lineData.length / 4);
    }
    
    // Render particles
    gl.useProgram(this.particleProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particleData, gl.DYNAMIC_DRAW);
    
    const posLoc = gl.getAttribLocation(this.particleProgram, 'position');
    const sizeLoc = gl.getAttribLocation(this.particleProgram, 'size');
    const alphaLoc = gl.getAttribLocation(this.particleProgram, 'alpha');
    const projLoc = gl.getUniformLocation(this.particleProgram, 'projection');
    
    if (posLoc !== -1) {
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 32, 0);
    }
    if (sizeLoc !== -1) {
      gl.enableVertexAttribArray(sizeLoc);
      gl.vertexAttribPointer(sizeLoc, 1, gl.FLOAT, false, 32, 24);
    }
    if (alphaLoc !== -1) {
      gl.enableVertexAttribArray(alphaLoc);
      gl.vertexAttribPointer(alphaLoc, 1, gl.FLOAT, false, 32, 28);
    }
    
    if (projLoc) {
      gl.uniformMatrix4fv(projLoc, false, this.projection);
    }
    
    gl.drawArrays(gl.POINTS, 0, particleData.length / 8);
  }
}