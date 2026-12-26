import { Butterfly, STRIDE } from './butterfly';
import type { Pose } from './butterfly';

const GLYPHS = ' .:-=+*#%@';

const modelVertex = `
attribute vec3 position; attribute vec3 normal; attribute vec3 part;
uniform vec4 view; // centre x, centre y, scale x, scale y
varying vec3 vNormal; varying vec3 vPart; varying float vDepth;
void main() {
  float near = 1. / (1. - position.z * .14);
  vNormal = normal; vPart = part; vDepth = position.z;
  gl_Position = vec4(view.xy + position.xy * near * view.zw, -position.z * .3, 1.);
}`;
const modelFragment = `
precision highp float;
varying vec3 vNormal; varying vec3 vPart; varying float vDepth;
void main() {
  vec3 n = normalize(vNormal);
  if (n.z < 0.) n = -n;
  float light = clamp(dot(n, normalize(vec3(-.45, .5, .74))), 0., 1.);
  float u = vPart.x, v = vPart.y, value;
  if (vPart.z < 1.5) {
    bool back = vPart.z > .5;
    // Veins fan out from the root, so each one is a line of constant v.
    float count = back ? 8. : 9.;
    float place = (v * .5 + .5) * count, f = fract(place) - .5, cell = floor(place);
    float vein = smoothstep(.085, .02, (.5 - abs(f)) * (.25 + u));
    // Light pours out of the root, fades, and returns in a band before the dark border.
    float glow = 1.05 * exp(-u * u * 5.5);
    float edge = .8 - .05 * cos(f * 6.28) + (back ? -.04 : 0.);
    float band = smoothstep(.42, .66, u + .05 * sin(cell * 2.3)) * smoothstep(edge + .02, edge - .03, u);
    value = .13 + glow + band * (.62 - .5 * f * f);
    value += .1 * sin(v * 95.) * (1. - u);
    value = mix(value, back || u > .45 ? max(value * .55, .3) : value + .2, vein);
    float border = smoothstep(edge - .015, edge + .02, u);
    value = mix(value, .1 + .22 * vein, border);
    // One pale spot between every two veins.
    float spot = length(vec2(f * .3, (u - .895) * 1.25));
    value = mix(value, 1., smoothstep(.062, .04, spot));
    value = max(value, .55 * smoothstep(.972, .99, u));
    value *= .3 + .82 * light;
  } else if (vPart.z < 2.5) {
    value = (.18 + .75 * light) * (u < .6 ? .7 + .3 * sin(u * 95.) : 1.);
  } else value = .55 + .4 * light;
  value *= mix(.6, 1.05, smoothstep(-.9, .4, vDepth));
  gl_FragColor = vec4(vec3(clamp(value, 0., 1.)), 1.);
}`;
const screenVertex = `
attribute vec2 position; varying vec2 uv;
void main() { uv = position * .5 + .5; gl_Position = vec4(position, 0., 1.); }`;
const blurFragment = `
precision highp float;
varying vec2 uv; uniform sampler2D image; uniform sampler2D before; uniform vec2 direction; uniform float keep;
void main() {
  float sum = 0., total = 0.;
  for (int i = -8; i <= 8; i++) {
    float w = exp(-float(i * i) / 22.);
    sum += texture2D(image, uv + direction * float(i)).r * w; total += w;
  }
  // The glow fades slowly, like phosphor, so moving parts leave a trail.
  gl_FragColor = vec4(vec3(max(sum / total, texture2D(before, uv).r * keep - .004)), 1.);
}`;
const copyFragment = `
precision highp float; varying vec2 uv; uniform sampler2D image;
void main() { gl_FragColor = texture2D(image, uv); }`;
const finalFragment = `
precision highp float;
uniform sampler2D image; uniform sampler2D glow; uniform sampler2D glyphs;
uniform vec2 size; uniform float ratio; uniform float mode; uniform float last; uniform float line; uniform float cut; uniform float time;
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
const vec3 back = vec3(.031, .027, .047);
vec3 ramp(float v) {
  vec3 c = mix(back, vec3(.25, .15, .40), smoothstep(.0, .24, v));
  c = mix(c, vec3(.655, .482, .831), smoothstep(.2, .55, v));
  c = mix(c, vec3(.831, .690, .961), smoothstep(.5, .76, v));
  return mix(c, vec3(.985, .96, 1.), smoothstep(.72, 1., v));
}
float at(vec2 p) { return texture2D(image, p / size).r; }
void main() {
  vec2 p = gl_FragCoord.xy / ratio;
  float y = size.y - p.y, chosen = y < line ? mode : last;
  float halo = texture2D(glow, p / size).r;
  vec3 color = back;
  if (chosen < -.5) {
    // A recording that barely survived: torn lines, smeared highlights, grain.
    float tick = floor(time * 11.), row = floor(y / 2.);
    float band = floor((y + 40. * sin(floor(time * .7))) / 27.), slow = floor(time * 1.9);
    float torn = step(.83, hash(vec2(band, slow)));
    float shift = torn * (hash(vec2(band, slow + 9.)) - .5) * 260. + (hash(vec2(row, tick)) - .5) * 9.;
    shift += step(.965, hash(vec2(row, slow))) * 90. * hash(vec2(row, 4.));
    vec2 from = p + vec2(shift, 0.);
    // Whole blocks decoded from the wrong place, some of them negative.
    vec2 block = floor(p / vec2(96., 54.)); float moment = floor(time * 1.3 + hash(block) * 3.);
    float wrong = step(.92, hash(block * 1.7 + moment));
    from += wrong * (vec2(hash(block + moment), hash(block + moment + 5.)) - .5) * vec2(620., 300.);
    float negative = wrong * step(.62, hash(block + 11. + moment));
    float v = at(from), drag = hash(vec2(row, slow + 3.));
    drag = drag * drag * 34.;
    for (int i = 1; i < 9; i++) {
      float s = at(from - vec2(float(i) * drag, 0.));
      v = max(v, s * smoothstep(.5, .85, s) * (1. - float(i) / 10.));
    }
    float fog = texture2D(glow, from / size).r;
    v = pow(v, .72) * 1.2 + fog * .5;
    // Pale shapes left over from some other recording.
    vec2 q = (p + vec2(shift * 1.6, 0.)) / size.y;
    v += .2 * smoothstep(.34, .31, length((q - vec2(size.x / size.y * .16, .62)) * vec2(.8, 1.)));
    v *= 1. - .8 * smoothstep(.022, .014, abs(q.y - .47 - q.x * .16 + .05 * sin(q.x * 6.)));
    v = mix(v, .78 - v, negative);
    float line = hash(vec2(row, floor(tick / 2.) + 2.));
    v *= mix(1., .28, step(.8, line));
    vec2 dot2 = floor(p / vec2(2.5, 1.5));
    float grain = hash(dot2 + tick * 5.31);
    v = (v + .055) * (.42 + 1.05 * grain) + step(.994, line) * .25;
    color = ramp(clamp(v, 0., 1.));
    float hue = hash(dot2 * 1.31 + tick), tint = smoothstep(.06, .3, v) * .75;
    if (hue > .88) color = mix(color, color * vec3(1.2, .55, .85), tint);
    else if (hue < .07) color = mix(color, color * vec3(.5, 1.15, .9), tint);
  } else if (chosen < .5) {
    vec2 pitch = vec2(4., 3.), middle = (floor(p / pitch) + .5) * pitch;
    float v = (at(middle + vec2(-1., 0.)) + at(middle + vec2(1., 0.)) + at(middle) * 2.) * .25;
    vec2 q = abs(p / pitch - floor(p / pitch) - .5);
    // Brighter phosphor stripes are wider, as on a real tube.
    float stripe = smoothstep(.2 + v * .36, .06 + v * .3, q.x) * (1. - .42 * smoothstep(.2, .5, q.y) * (1. - v * .6));
    color += (ramp(v) - back) * stripe * 1.12 + vec3(.40, .22, .68) * halo * .42;
  } else if (chosen < 1.5) {
    vec2 pitch = vec2(7., 12.), cell = floor(vec2(p.x, y) / pitch), middle = (cell + .5) * pitch;
    middle.y = size.y - middle.y;
    float v = (at(middle + vec2(-1.5, 2.)) + at(middle + vec2(1.5, -2.)) + at(middle)) / 3.;
    vec2 inside = vec2(p.x, y) / pitch - cell;
    float index = floor(clamp(v * 1.15, 0., .999) * 10.);
    float ink = texture2D(glyphs, vec2((index + inside.x) / 10., inside.y)).r;
    color += (ramp(.25 + v * .8) - back) * ink + vec3(.40, .22, .68) * halo * .14;
  } else if (chosen < 2.5) {
    float d = 1.1;
    float a = at(p + vec2(-d, d)), b = at(p + vec2(0., d)), c = at(p + vec2(d, d));
    float e = at(p + vec2(-d, 0.)), f = at(p + vec2(d, 0.));
    float g = at(p + vec2(-d, -d)), h = at(p + vec2(0., -d)), i = at(p + vec2(d, -d));
    float edge = length(vec2(c + 2. * f + i - a - 2. * e - g, a + 2. * b + c - g - 2. * h - i));
    color += (ramp(.3 + edge * .5) - back) * smoothstep(.16, .5, edge);
  } else {
    vec2 middle = (floor(p / 5.) + .5) * 5., q = abs(p / 5. - floor(p / 5.) - .5);
    color = mix(back, vec3(.831, .690, .961), step(cut, at(middle)) * step(max(q.x, q.y), .4));
  }
  if (abs(y - line) < 1.) color = vec3(.91, .88, .93);
  gl_FragColor = vec4(color, 1.);
}`;

type Target = { texture: WebGLTexture; buffer: WebGLFramebuffer; width: number; height: number; depth?: WebGLRenderbuffer };
export type Look = { mode: number; last: number; line: number; cut: number; time: number };

/** Draws the butterfly into a grayscale image, then shows that image the way an old tube would. */
export class Renderer {
  private gl: WebGLRenderingContext | WebGL2RenderingContext;
  private pixels: WebGLBuffer | null = null;
  private waiting: WebGLSync | null = null;
  private ready: Float32Array | null = null;
  private butterfly = new Butterfly();
  private programs: Record<'model' | 'blur' | 'copy' | 'final', WebGLProgram>;
  private places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private vertices: WebGLBuffer;
  private quad: WebGLBuffer;
  private glyphs: WebGLTexture;
  private targets: Target[] = [];
  private width = 0;
  private height = 0;
  private ratio = 1;
  cols = 0;
  rows = 0;

  constructor(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.gl = gl;
    this.programs = {
      model: this.program(modelVertex, modelFragment), blur: this.program(screenVertex, blurFragment),
      copy: this.program(screenVertex, copyFragment), final: this.program(screenVertex, finalFragment),
    };
    this.vertices = gl.createBuffer()!;
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.butterfly.indices, gl.STATIC_DRAW);
    this.glyphs = gl.createTexture()!;
    this.drawGlyphs();
  }

  private program(vertex: string, fragment: string) {
    const gl = this.gl, program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    ['position', 'normal', 'part'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) || 'Shader error');
    return program;
  }
  private place(program: WebGLProgram, name: string) {
    let names = this.places.get(program);
    if (!names) this.places.set(program, names = new Map());
    if (!names.has(name)) names.set(name, this.gl.getUniformLocation(program, name));
    return names.get(name)!;
  }
  private texture(width: number, height: number, source?: HTMLCanvasElement) {
    const gl = this.gl, texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }
  private target(width: number, height: number, deep = false): Target {
    const gl = this.gl, texture = this.texture(width, height), buffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (!deep) return { texture, buffer, width, height };
    const depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return { texture, buffer, width, height, depth };
  }

  /** Called again once the web font has loaded. */
  drawGlyphs() {
    const sheet = document.createElement('canvas'), w = 28, h = 48;
    sheet.width = w * GLYPHS.length;
    sheet.height = h;
    const ctx = sheet.getContext('2d')!;
    ctx.fillRect(0, 0, sheet.width, h);
    ctx.fillStyle = '#fff';
    ctx.font = '700 44px "JetBrains Mono Variable", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [...GLYPHS].forEach((char, i) => ctx.fillText(char, (i + .5) * w, h * .54));
    this.gl.deleteTexture(this.glyphs);
    this.glyphs = this.texture(0, 0, sheet);
  }

  resize(width: number, height: number, ratio: number, cell: number) {
    const gl = this.gl;
    for (const old of this.targets) {
      gl.deleteTexture(old.texture);
      gl.deleteFramebuffer(old.buffer);
      if (old.depth) gl.deleteRenderbuffer(old.depth);
    }
    Object.assign(this, { width, height, ratio });
    // A picture still on its way has the old size.
    if (this.waiting && gl instanceof WebGL2RenderingContext) gl.deleteSync(this.waiting);
    this.waiting = this.ready = null;
    const fine = Math.min(1.5, ratio), small = [Math.ceil(width / 5), Math.ceil(height / 5)] as const;
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(height / cell);
    this.targets = [this.target(Math.round(width * fine), Math.round(height * fine), true),
      this.target(...small), this.target(...small), this.target(...small), this.target(this.cols, this.rows)];
  }

  private pass(program: WebGLProgram, to: Target | null, textures: Record<string, WebGLTexture>, numbers: Record<string, number | number[]> = {}) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
    gl.viewport(0, 0, to?.width ?? gl.drawingBufferWidth, to?.height ?? gl.drawingBufferHeight);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program);
    Object.entries(textures).forEach(([name, texture], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(this.place(program, name), i);
    });
    for (const [name, value] of Object.entries(numbers)) {
      if (typeof value === 'number') gl.uniform1f(this.place(program, name), value);
      else gl.uniform2f(this.place(program, name), value[0], value[1]);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** x and y place the butterfly on the canvas in pixels, scale is one unit of the model. */
  draw(pose: Pose, view: { x: number; y: number; scale: number }, look: Look, keep: number) {
    const gl = this.gl, { width, height, programs } = this;
    const [scene, half, trail, glow] = this.targets;
    if (!scene || gl.isContextLost()) return;
    this.butterfly.update(pose);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.buffer);
    gl.viewport(0, 0, scene.width, scene.height);
    gl.clearColor(0, 0, 0, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(programs.model);
    gl.uniform4f(this.place(programs.model, 'view'), view.x / width * 2 - 1, 1 - view.y / height * 2, view.scale / width * 2, view.scale / height * 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, this.butterfly.vertices as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, STRIDE * 4, i * 12);
    }
    gl.drawElements(gl.TRIANGLES, this.butterfly.indices.length, gl.UNSIGNED_SHORT, 0);

    this.pass(programs.blur, half, { image: scene.texture, before: trail.texture }, { direction: [1.6 / half.width, 0], keep: 0 });
    this.pass(programs.blur, glow, { image: half.texture, before: trail.texture }, { direction: [0, 1.6 / half.height], keep });
    this.targets[2] = glow;
    this.targets[3] = trail;
    this.pass(programs.final, null, { image: scene.texture, glow: glow.texture, glyphs: this.glyphs }, { size: [width, height], ratio: this.ratio, ...look });
  }

  /** The image as the tracker sees it: a small grid of brightness, top row first. Waits for the graphics card. */
  read() {
    const gl = this.gl, { cols, rows } = this, bytes = new Uint8Array(cols * rows * 4);
    this.pass(this.programs.copy, this.targets[4], { image: this.targets[0].texture });
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return this.brightness(bytes);
  }

  /** Asks for the same image without waiting; collect() has it a frame or two later. */
  request() {
    const gl = this.gl, { cols, rows } = this;
    if (this.waiting || gl.isContextLost()) return;
    if (!(gl instanceof WebGL2RenderingContext)) { this.ready = this.read(); return; }
    this.pass(this.programs.copy, this.targets[4], { image: this.targets[0].texture });
    this.pixels ??= gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pixels);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, cols * rows * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.waiting = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  collect() {
    const gl = this.gl;
    if (this.waiting && gl instanceof WebGL2RenderingContext) {
      const state = gl.clientWaitSync(this.waiting, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED) return null;
      gl.deleteSync(this.waiting);
      this.waiting = null;
      if (state === gl.WAIT_FAILED) return null;
      const bytes = new Uint8Array(this.cols * this.rows * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pixels);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return this.brightness(bytes);
    }
    const light = this.ready;
    this.ready = null;
    return light;
  }

  private brightness(bytes: Uint8Array) {
    const { cols, rows } = this, light = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) light[r * cols + c] = bytes[((rows - 1 - r) * cols + c) * 4] / 255;
    return light;
  }
}
