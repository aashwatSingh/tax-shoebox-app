/**
 * The hero background: violet smoke, one hard light, interference bands and a light that follows the
 * pointer, on a slow heartbeat. Raw WebGL, no dependencies.
 *
 * `startSmoke(canvas)` returns a stop function, or null when the device should keep the static CSS
 * bloom behind the canvas (no WebGL, software rendering, Save-Data, reduced motion). It pauses
 * offscreen and in hidden tabs. `localStorage["smoke:gl"] = "force"` skips the software check for tests.
 */
const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uTime;
uniform float uIntro;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return v;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 st = uv;

  // Interference bands: rare on an idle page, dense while the picture tunes in.
  float row = floor(st.y * 48.0);
  float band = step(0.988 - (1.0 - uIntro) * 0.25, hash(vec2(row, floor(uTime * 7.0))));
  st.x += band * (hash(vec2(row, floor(uTime * 13.0))) - 0.5) * 0.06;

  vec2 p = vec2(st.x * aspect, st.y);
  vec2 q = vec2(fbm(p * 1.6 + uTime * 0.05), fbm(p * 1.6 + vec2(5.2, 1.3) - uTime * 0.04));
  float smoke = fbm(p * 1.7 + q * 2.1 + vec2(uTime * 0.03, -uTime * 0.05));
  float body = smoothstep(0.34, 0.9, smoke);
  float edge = smoothstep(0.5, 0.86, smoke) * smoothstep(0.35, 0.75, q.x);

  vec3 abyss = vec3(0.141, 0.0, 0.275);
  vec3 volt = vec3(0.545, 0.0, 1.0);
  vec3 signal = vec3(1.0, 0.0, 0.5);

  // One lamp, upper right, with a hard streak through it.
  vec2 lamp = vec2(0.76 * aspect, 0.74);
  vec2 d = p - lamp;
  float r = length(d);
  float beat = pow(max(0.0, sin(uTime * 1.35)), 12.0) + 0.6 * pow(max(0.0, sin(uTime * 1.35 - 0.7)), 12.0);
  float glow = exp(-r * r * 5.5) * (0.85 + 0.25 * beat);
  float core = exp(-r * r * 900.0);
  float ang = d.y * 0.87 - d.x * 0.5;
  float ray = exp(-ang * ang * 130.0) * exp(-r * 1.5);

  vec3 col = abyss * (0.18 + 1.15 * body);
  col += volt * (0.42 * body * body + 0.6 * glow * (0.3 + 0.8 * body) + 0.5 * ray * (0.4 + smoke));
  col += signal * 0.13 * edge * (0.35 + 0.6 * glow);
  col += vec3(0.93, 0.86, 1.0) * (core + 0.24 * ray * glow);

  // The pointer carries a second, softer light.
  vec2 m = (st - uMouse) * vec2(aspect, 1.0);
  col += volt * 0.34 * exp(-dot(m, m) * 9.0) * (0.35 + body);

  // Dark floor for the type, vignette, scanlines, and dither so the gradients do not band.
  col *= mix(0.12, 1.0, smoothstep(0.0, 0.62, uv.y));
  col *= smoothstep(1.25, 0.3, length((uv - vec2(0.6, 0.62)) * vec2(1.0, 1.15)));
  col *= 0.95 + 0.05 * sin(gl_FragCoord.y * 1.6);
  col += band * 0.03;
  col += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.03;
  gl_FragColor = vec4(mix(vec3(0.0196), max(col, 0.0) + 0.0196, uIntro), 1.0);
}
`;

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** The picture is soft, so it is drawn at reduced resolution and scaled up. */
const SCALE = 0.6;

function forced(): boolean {
  try {
    return localStorage.getItem('smoke:gl') === 'force';
  } catch {
    return false;
  }
}

function build(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

export function startSmoke(canvas: HTMLCanvasElement): (() => void) | null {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && SOFTWARE.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) && !forced()) return null;
  const program = build(gl);
  if (!program) return null;

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uRes = uniform('uRes');
  const uMouse = uniform('uMouse');
  const uTime = uniform('uTime');
  const uIntro = uniform('uIntro');

  const target = { x: 0.42, y: 0.5 };
  const mouse = { ...target };
  let raf = 0;
  let last = 0;
  let time = 0;
  let visible = true;

  const resize = () => {
    const width = Math.max(1, Math.round(canvas.clientWidth * SCALE));
    const height = Math.max(1, Math.round(canvas.clientHeight * SCALE));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  };
  const frame = (now: number) => {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += delta;
    const ease = 1 - Math.pow(0.0015, delta);
    mouse.x += (target.x - mouse.x) * ease;
    mouse.y += (target.y - mouse.y) * ease;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uIntro, Math.min(1, time / 1.4));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  };
  const update = () => {
    const run = visible && !document.hidden;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  const onMove = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    target.x = (e.clientX - box.left) / box.width;
    target.y = 1 - (e.clientY - box.top) / box.height;
  };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const views = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  views.observe(canvas);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pointermove', onMove, { passive: true });
  resize();
  update();

  return () => {
    cancelAnimationFrame(raf);
    raf = 0;
    sizes.disconnect();
    views.disconnect();
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('pointermove', onMove);
  };
}
