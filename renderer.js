export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true
    });
    
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    
    this.currentColor = [0.2, 0.6, 1.0];
    this.targetColor = [0.2, 0.6, 1.0];
    
    this.initShaders();
    this.initBuffers();
    this.projection = new Float32Array(16);
  }
  
  initShaders() {
    const gl = this.gl;
    
    const particleVS = `
      attribute vec3 position;
      attribute float size;
      attribute float alpha;
      varying float vAlpha;
      varying float vDepth;
      uniform mat4 projection;
      
      void main() {
        gl_Position = projection * vec4(position, 1.0);
        gl_PointSize = size * (2.0 - gl_Position.z * 0.5); 
        vAlpha = alpha;
        vDepth = gl_Position.z;
      }
    `;
    
    const particleFS = `
      precision mediump float;
      varying float vAlpha;
      varying float vDepth;
      uniform vec3 color;
      
      void main() {
        vec2 coord = gl_PointCoord - vec2(0.5);
        float dist = length(coord);
        if (dist > 0.5) discard;
        float intensity = (1.0 - smoothstep(0.0, 0.5, dist)) * vAlpha;
        gl_FragColor = vec4(color, intensity);
      }
    `;
    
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
      uniform vec3 color;
      uniform float opacityMultiplier;
      
      void main() {
        gl_FragColor = vec4(color, vAlpha * opacityMultiplier);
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
    this.particleBuffer = this.gl.createBuffer();
    this.lineBuffer = this.gl.createBuffer();
  }
  
  resize(width, height) {
    this.width = width;
    this.height = height;
    this.gl.viewport(0, 0, width, height);
    
    const aspect = width / height;
    const size = Math.max(width, height);
    this.projection.set([
      2 / width, 0, 0, 0,
      0, -2 / height, 0, 0,
      0, 0, 0.001, 0,
      0, 0, 0, 1
    ]);
  }
  
  setColor(r, g, b) {
    this.targetColor = [r, g, b];
  }

  clear() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    // Smooth color transition
    for (let i = 0; i < 3; i++) {
      this.currentColor[i] += (this.targetColor[i] - this.currentColor[i]) * 0.05;
    }
  }
  
  render(particleData, connections, lineOpacity = 0.3) {
    const gl = this.gl;
    
    if (connections.length > 0 && lineOpacity > 0.01) {
      gl.useProgram(this.lineProgram);
      const lineData = new Float32Array(connections.length / 7 * 8);
      for (let i = 0; i < connections.length / 7; i++) {
        const s = i * 7, d = i * 8;
        lineData[d] = connections[s]; lineData[d+1] = connections[s+1]; lineData[d+2] = connections[s+2]; lineData[d+3] = connections[s+6];
        lineData[d+4] = connections[s+3]; lineData[d+5] = connections[s+4]; lineData[d+6] = connections[s+5]; lineData[d+7] = connections[s+6];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, lineData, gl.STREAM_DRAW);
      
      const posLoc = gl.getAttribLocation(this.lineProgram, 'position');
      const alphaLoc = gl.getAttribLocation(this.lineProgram, 'alpha');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(alphaLoc);
      gl.vertexAttribPointer(alphaLoc, 1, gl.FLOAT, false, 16, 12);
      
      gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProgram, 'projection'), false, this.projection);
      gl.uniform3fv(gl.getUniformLocation(this.lineProgram, 'color'), this.currentColor);
      gl.uniform1f(gl.getUniformLocation(this.lineProgram, 'opacityMultiplier'), lineOpacity);
      gl.drawArrays(gl.LINES, 0, lineData.length / 4);
    }
    
    gl.useProgram(this.particleProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particleData, gl.STREAM_DRAW);
    
    const pPosLoc = gl.getAttribLocation(this.particleProgram, 'position');
    const pSizeLoc = gl.getAttribLocation(this.particleProgram, 'size');
    const pAlphaLoc = gl.getAttribLocation(this.particleProgram, 'alpha');
    gl.enableVertexAttribArray(pPosLoc);
    gl.vertexAttribPointer(pPosLoc, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(pSizeLoc);
    gl.vertexAttribPointer(pSizeLoc, 1, gl.FLOAT, false, 32, 24);
    gl.enableVertexAttribArray(pAlphaLoc);
    gl.vertexAttribPointer(pAlphaLoc, 1, gl.FLOAT, false, 32, 28);
    
    gl.uniformMatrix4fv(gl.getUniformLocation(this.particleProgram, 'projection'), false, this.projection);
    gl.uniform3fv(gl.getUniformLocation(this.particleProgram, 'color'), this.currentColor);
    gl.drawArrays(gl.POINTS, 0, particleData.length / 8);
  }
}