/**
 * The page background: light on moving water, pink on the left and violet on the right. It is the
 * water from Amended and LineCheck in Shoebox's colors, on black or on bone depending on the theme.
 * Raw WebGL, no dependencies.
 *
 * It answers to touch: a click sends out a ring (a stronger one from a button or a row), a moving
 * pointer carries a light and leaves a wake, and scrolling drifts the whole surface.
 *
 * With reduced motion, Save-Data or a software renderer it draws one still picture instead.
 * `localStorage["water:gl"] = "force"` skips the software check for screenshots.
 */
const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

const CLICKS = 4;
const WAKES = 4;
const RINGS = CLICKS + WAKES;

const FRAGMENT = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_scroll;
uniform float u_dark;     // 0 on bone, 1 on black, in between while the theme changes
uniform float u_text;     // half the text column's width, as a share of the window
uniform float u_quiet;    // how much of the light stays on behind that column
uniform vec3 u_pointer;   // where the pointer is, and how lit it is
uniform vec4 u_ring[${RINGS}];

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
// Distance to the nearest cell edge of moving Worley cells: zero along the bright lines.
float edge(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = 0.5 + 0.42 * sin(t + 6.2831853 * hash2(i + g));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}
// Slow currents bend the cells so the lines curve like light through moving water.
vec2 warp(vec2 p, float t, float a) {
  p += a * vec2(sin(p.y * 1.9 + t * 0.31), cos(p.x * 1.7 - t * 0.27));
  p += a * 0.5 * vec2(sin(p.y * 3.3 - t * 0.23 + 1.7), cos(p.x * 3.1 + t * 0.29 + 0.4));
  return p;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 s = frag / u_res;
  float t = u_time;

  vec2 disp = vec2(0.0);
  float ring = 0.0;
  for (int k = 0; k < ${RINGS}; k++) {
    vec4 r = u_ring[k];
    float age = t - r.z;
    if (r.w > 0.0 && age > 0.0 && age < 4.0) {
      vec2 v = (frag - r.xy) / u_res.y;
      float dist = length(v);
      float front = age * 0.32;
      float env = exp(-abs(dist - front) * 12.0) * exp(-age * 0.9) * r.w;
      float w = sin((dist - front) * 60.0);
      disp += v / max(dist, 0.001) * w * env * 0.05;
      ring += env * (0.55 + 0.45 * w);
    }
  }
  ring = clamp(ring, 0.0, 1.0);

  // The pointer's light, and the small lens it presses into the surface.
  vec2 m = (frag - u_pointer.xy) / u_res.y;
  float lamp = exp(-dot(m, m) * 14.0) * u_pointer.z;
  disp -= m * lamp * 0.12;

  vec2 q = frag / u_res.y * 4.2 - vec2(0.0, u_scroll) + disp * 4.2;
  vec2 p = warp(q, t, 0.3);
  float a = edge(p, t * 0.5);
  float b = edge(warp(p * 1.35 + vec2(2.3, 7.1), t * 1.2, 0.18), t * 0.65);
  float la = pow(smoothstep(0.17, 0.0, a), 1.6), lb = pow(smoothstep(0.13, 0.0, b), 1.6);
  // Two layers of lines, brightest where they cross: the glints of a pool floor.
  float c = pow(la * 0.55 + lb * 0.35 + la * lb * 1.3, 1.35) * 1.15;
  float glow = c / (1.0 + 0.9 * c);  // soft shoulder, so crossings glow and never fill in flat

  float light = smoothstep(1.25, 0.05, length((s - vec2(0.5, 1.08)) * vec2(0.9, 1.25)));
  float breathe = 0.85 + 0.15 * sin(t * 0.25);
  float side = smoothstep(0.36, 0.64, s.x);
  // Full strength in the margins, quiet behind the text column so it stays readable.
  float margin = smoothstep(u_text - 0.01, u_text + 0.09, abs(s.x - 0.5));
  float open = max(u_quiet, margin);
  float stir = mix(0.3, 1.0, margin);

  // On bone the water is colored ink; on black it is colored light.
  vec3 ink = mix(vec3(1.0, 0.0, 0.5), vec3(0.545, 0.0, 1.0), side);
  vec3 lit = mix(vec3(1.0, 0.03, 0.5), vec3(0.56, 0.1, 1.0), side);

  vec3 bone = vec3(0.929);
  float depth = glow * 0.62 * mix(0.6, 1.0, light) * breathe * mix(0.34, 1.0, open);
  depth += 0.03 * light + (ring * 0.22 + lamp * (0.07 + 0.35 * glow)) * stir;
  vec3 day = mix(bone, ink, clamp(depth, 0.0, 0.72));

  vec3 night = vec3(0.0196);
  night += lit * glow * 1.05 * mix(0.55, 1.0, light) * breathe * mix(0.24, 1.0, open);
  night += lit * 0.05 * light * mix(0.4, 1.0, open);
  night += lit * (ring * 0.36 + lamp * (0.1 + 0.9 * glow)) * stir;

  // The shine: each line is a thin glass thread with colored edges and a white core. Gleams travel
  // along it, and its bright side follows a slowly swinging light.
  if (a < 0.09) {  // most of the page has no line on it, so skip the work there
    vec2 slope = vec2(edge(warp(q + vec2(0.02, 0.0), t, 0.3), t * 0.5), edge(warp(q + vec2(0.0, 0.02), t, 0.3), t * 0.5)) - a;
    float steep = length(slope) / 0.02;
    float d = a / max(steep, 0.6) / 0.036;  // 0 on the line, 1 at the thread's edge, the same width everywhere
    vec2 sun = normalize(vec2(0.8 * cos(t * 0.21), 1.0));
    float facing = dot(slope / max(length(slope), 1e-5), sun);
    float gleam = pow(0.5 + 0.5 * sin(dot(p, vec2(1.7, 1.1)) - t * 0.9), 3.5) * mix(0.5, 1.0, light);
    gleam = min(1.0, gleam + lamp * 0.8 * stir);
    float rim = smoothstep(0.1, 0.7, d) * smoothstep(1.15, 0.75, d) * (0.62 - 0.38 * facing);
    float off = (d - 0.28 * facing) * 2.6, core = exp(-off * off);
    day = mix(day, ink * 0.92, rim * (0.12 + 0.68 * gleam) * mix(0.22, 1.0, open));
    day = mix(day, vec3(1.0), core * (0.3 + 0.7 * gleam) * mix(0.75, 1.0, open));
    night += lit * rim * (0.1 + 0.6 * gleam) * mix(0.12, 1.0, open);
    night += mix(lit, vec3(1.0), 0.72) * core * (0.08 + 0.85 * gleam) * mix(0.1, 1.0, open);
  }

  vec3 col = mix(day, night, u_dark);
  col += (fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`;

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** Canvas pixels per CSS pixel, on every screen. Soft light needs no more, and it spares the battery. */
const SCALE = 0.85;
/** Water this slow looks the same at 30 frames a second. */
const FRAME_MS = 31;
/** The moment shown when the water stands still. */
const STILL = 14;

export type Water = {
  /** Call after the page's layout changes, so the quiet band matches the text column. */
  measure: () => void;
  stop: () => void;
};

function forced(): boolean {
  try {
    return localStorage.getItem('water:gl') === 'force';
  } catch {
    return false;
  }
}

function build(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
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

/** Starts the water, or returns null when there is no WebGL and the CSS background should stay. */
export function startWater(canvas: HTMLCanvasElement): Water | null {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const program = build(gl);
  if (!program) return null;

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uRes = uniform('u_res');
  const uTime = uniform('u_time');
  const uScroll = uniform('u_scroll');
  const uDark = uniform('u_dark');
  const uText = uniform('u_text');
  const uQuiet = uniform('u_quiet');
  const uPointer = uniform('u_pointer');
  const uRing = uniform('u_ring');

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software = !!info && SOFTWARE.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) && !forced();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  const still = () => software || !!connection?.saveData || reduce.matches;
  const isDark = () => {
    const chosen = document.documentElement.getAttribute('data-theme');
    return chosen ? chosen === 'dark' : prefersDark.matches;
  };

  const rings = new Float32Array(RINGS * 4);
  const pointer = { x: 0, y: 0, light: 0, toX: 0, toY: 0, toLight: 0, wakeX: 0, wakeY: 0, wakeAt: 0, seen: false };
  const t0 = performance.now();
  const seconds = () => (performance.now() - t0) / 1000;
  let dark = isDark() ? 1 : 0;
  let raf = 0;
  let last = 0;
  let clicks = 0;
  let wakes = 0;

  const measure = () => {
    const column = (document.querySelector('main')?.clientWidth ?? 0) / Math.max(window.innerWidth, 1);
    gl.uniform1f(uText, column / 2);
    // On a phone the column is the whole screen, so more of the light stays on behind it.
    gl.uniform1f(uQuiet, column > 0.9 ? 0.3 : 0.08);
    if (still()) draw(STILL);
  };
  const resize = () => {
    const width = Math.max(1, Math.round(window.innerWidth * SCALE));
    const height = Math.max(1, Math.round(window.innerHeight * SCALE));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  };
  const draw = (time: number) => {
    resize();
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, time);
    // Drifts at about a third of the page's speed.
    gl.uniform1f(uScroll, still() ? 0 : (window.scrollY / Math.max(window.innerHeight, 1)) * 1.2);
    gl.uniform1f(uDark, dark);
    gl.uniform3f(uPointer, pointer.x * SCALE, (window.innerHeight - pointer.y) * SCALE, pointer.light);
    gl.uniform4fv(uRing, rings);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_MS) return;
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const follow = 1 - Math.pow(0.002, delta);
    pointer.x += (pointer.toX - pointer.x) * follow;
    pointer.y += (pointer.toY - pointer.y) * follow;
    pointer.light += (pointer.toLight - pointer.light) * (1 - Math.pow(0.05, delta));
    const theme = isDark() ? 1 : 0;
    dark = Math.abs(theme - dark) < 0.01 ? theme : dark + (theme - dark) * (1 - Math.pow(0.0005, delta));
    draw(seconds());
  };
  const update = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (document.hidden) return;
    if (still()) {
      rings.fill(0);
      pointer.light = 0;
      dark = isDark() ? 1 : 0;
      draw(STILL);
    } else {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  const addRing = (slot: number, x: number, y: number, strength: number) => {
    rings.set([x * SCALE, (window.innerHeight - y) * SCALE, seconds(), strength], slot * 4);
  };
  const onDown = (e: PointerEvent) => {
    if (still()) return;
    const strong = e.target instanceof Element && e.target.closest('a, button, summary, label, [role="button"]');
    addRing(clicks++ % CLICKS, e.clientX, e.clientY, strong ? 1 : 0.65);
  };
  const onMove = (e: PointerEvent) => {
    if (still()) return;
    pointer.toX = e.clientX;
    pointer.toY = e.clientY;
    pointer.toLight = e.pointerType === 'touch' ? 0 : 1;
    if (!pointer.seen) {
      pointer.seen = true;
      pointer.x = pointer.wakeX = e.clientX;
      pointer.y = pointer.wakeY = e.clientY;
    }
    // A wake: a faint ring every so often along a long enough stroke.
    const now = performance.now();
    if (now - pointer.wakeAt > 220 && Math.hypot(e.clientX - pointer.wakeX, e.clientY - pointer.wakeY) > 110) {
      pointer.wakeAt = now;
      pointer.wakeX = e.clientX;
      pointer.wakeY = e.clientY;
      addRing(CLICKS + (wakes++ % WAKES), e.clientX, e.clientY, 0.28);
    }
  };
  const onLeave = () => {
    pointer.toLight = 0;
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    canvas.dataset.live = 'false';
  };

  const themes = new MutationObserver(() => still() && update());
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', update);
  document.documentElement.addEventListener('pointerleave', onLeave);
  reduce.addEventListener('change', update);
  prefersDark.addEventListener('change', update);
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('webglcontextlost', onLost);
  measure();
  update();

  return {
    measure,
    stop: () => {
      cancelAnimationFrame(raf);
      themes.disconnect();
      document.removeEventListener('visibilitychange', update);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      reduce.removeEventListener('change', update);
      prefersDark.removeEventListener('change', update);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
    },
  };
}
