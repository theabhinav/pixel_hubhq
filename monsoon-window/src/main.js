import { VERT_SRC, FRAG_SRC } from './shader.js';
import { DUR, sm, updateOverlay } from './editor.js';

const params = new URLSearchParams(window.location.search);
const CODE = params.has('code') || !params.has('nocode');
const RENDER = params.has('render');
if (CODE) document.body.classList.add('code-mode');

const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
if (!gl) throw new Error('WebGL2 is required for Monsoon Window.');

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
  throw new Error(gl.getProgramInfoLog(prog) || 'Program link error');
}
gl.useProgram(prog);

const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const aPos = gl.getAttribLocation(prog, 'aPos');
gl.enableVertexAttribArray(aPos);
gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

const U = {};
for (const name of ['uRes', 'uTime', 'uNight', 'uMist', 'uRain', 'uFlash', 'uFlashX', 'uWrite', 'uMouse', 'uDuskTex', 'uNightTex', 'uWriteTex']) {
  U[name] = gl.getUniformLocation(prog, name);
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Failed to load ' + src));
    im.src = src;
  });
}

function uploadTexture(unit, imgOrCanvas) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgOrCanvas);
  return tex;
}

function buildWriteCanvas(text = 'for you') {
  const cv = document.createElement('canvas');
  cv.width = 1280;
  cv.height = 460;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '245px "Great Vibes", cursive';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft outer glow halo
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.fillText(text, 595, 240);

  // Crisp finger-drawn script
  ctx.filter = 'blur(0.7px)';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeText(text, 595, 240);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 595, 240);

  // Delicate hand-drawn heart beside the script
  ctx.save();
  ctx.translate(945, 195);
  ctx.scale(0.95, 0.95);
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3 * 2.15;
    const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 2.15;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.filter = 'blur(5px)';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.stroke();
  ctx.filter = 'blur(0.8px)';
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();

  return cv;
}

// Double sheet-lightning + distant roll envelope
function lightningAt(t) {
  const pulse = (t0, dur) => {
    const dt = t - t0;
    if (dt < 0 || dt > dur) return 0;
    return Math.min(1, dt / 0.032) * Math.exp(-dt * 10.5);
  };
  return Math.min(1.0, pulse(12.22, 0.55) * 1.0 + pulse(12.66, 0.65) * 0.80 + pulse(14.12, 0.80) * 0.42);
}

let mouseX = 0;
let mouseY = 0;
if (!RENDER) {
  window.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2.0;
    mouseY = -(e.clientY / window.innerHeight - 0.5) * 2.0;
  });
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
}
window.addEventListener('resize', resize);

function renderAt(t) {
  resize();
  const night = sm(5.4, 12.2, t);          // smooth real-photo dusk -> midnight transition
  const mist = 0.50 + 0.36 * sm(2.5, 16.0, t); // gentle condensation builds softly
  const rain = 0.38 + 0.62 * sm(1.8, 6.2, t);
  const flash = lightningAt(t);
  const flashX = t < 13.6 ? 0.36 : 0.62;
  const write = sm(14.9, 17.7, t);

  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniform1f(U.uTime, t);
  gl.uniform1f(U.uNight, night);
  gl.uniform1f(U.uMist, mist);
  gl.uniform1f(U.uRain, rain);
  gl.uniform1f(U.uFlash, flash);
  gl.uniform1f(U.uFlashX, flashX);
  gl.uniform1f(U.uWrite, write);
  gl.uniform2f(U.uMouse, mouseX, mouseY);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  updateOverlay(t);
}

window.setTime = (t) => renderAt(t);

async function init() {
  const [duskImg, nightImg] = await Promise.all([
    loadImage('./assets/window-dusk.jpg'),
    loadImage('./assets/window-night.jpg'),
    document.fonts.load('245px "Great Vibes"'),
    document.fonts.load('600 50px "Cormorant Garamond"'),
    document.fonts.load('italic 500 32px "Cormorant Garamond"'),
    document.fonts.load('500 15px "Manrope"'),
    document.fonts.load('600 17px "Manrope"'),
    document.fonts.load('400 16px "JetBrains Mono"'),
    document.fonts.ready,
  ]);
  uploadTexture(0, duskImg);
  uploadTexture(1, nightImg);
  uploadTexture(2, buildWriteCanvas('for you'));
  gl.uniform1i(U.uDuskTex, 0);
  gl.uniform1i(U.uNightTex, 1);
  gl.uniform1i(U.uWriteTex, 2);

  resize();
  renderAt(0);
  window.reelReady = true;

  if (!RENDER) {
    const start = performance.now();
    const loop = () => {
      renderAt(((performance.now() - start) / 1000) % DUR);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

init().catch((err) => {
  console.error(err);
  window.__initError = String(err);
});
