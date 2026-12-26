import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../reducedMotion';
import './Static.css';

const vertex = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
/** A picture nobody can make out any more: pale discs and dark wires under tearing and grain. */
const fragment = `
precision highp float;
uniform vec2 size; uniform float time; uniform float scroll; uniform float rush;
float hash(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wire(vec2 p, vec2 a, vec2 b, float w) {
  vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.);
  return smoothstep(w, w * .7, length(p - a - d * t));
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float y = px.y + scroll, tick = floor(time * 9.);
  float band = floor(y / 23.), torn = step(.8, hash(vec2(band, floor(time * 1.6))));
  px.x += torn * (hash(vec2(band, 3.)) - .5) * size.x * (.22 + rush) + (hash(vec2(floor(y), tick)) - .5) * (5. + rush * 60.);
  // The picture repeats every so often down the page, each time a little different.
  float tall = 760., part = floor(y / tall);
  vec2 q = vec2(px.x / size.x, mod(y, tall) / tall);
  vec2 look = vec2((q.x - .5) * size.x / tall, q.y - .5);
  float a = hash(vec2(part, 1.)), b = hash(vec2(part, 2.));
  float disc = smoothstep(.36, .33, length((look - vec2((a - .5) * 1.3, (b - .5) * .2)) * vec2(.78, 1.)));
  float second = smoothstep(.16, .1, length(look - vec2((.5 - a) * 1.5, .22)));
  float v = .07 + .1 * hash(vec2(part, 5.)) + disc * (.62 + .2 * sin(look.x * 5. + a * 6.)) + second * .3;
  float flip = a > .5 ? 1. : -1.;
  v *= 1. - .95 * wire(look, vec2(-1.6 * flip, .24), vec2((a - .5) * .9, .13), .036);
  v *= 1. - .95 * wire(look, vec2((a - .5) * .9, .13), vec2(1.5 * flip, -.42), .032);
  float line = hash(vec2(floor(y / 2.), floor(tick / 2.)));
  v *= mix(1., .22, step(.72, line));
  v += step(.988, line) * .3;
  vec2 cell = floor(px / vec2(2., 1.));
  float grain = hash(cell + tick * 7.13);
  v = v * (.35 + 1.1 * grain);
  vec3 color = mix(vec3(.031, .027, .047), vec3(.40, .28, .54), smoothstep(0., .45, v));
  color = mix(color, vec3(.86, .77, .95), smoothstep(.4, .95, v));
  float hue = hash(cell * 1.7 + tick);
  if (hue > .9) color *= vec3(1.25, .62, .95); else if (hue < .06) color *= vec3(.6, 1.12, .95);
  gl_FragColor = vec4(color * .8, 1.);
}`;

/** The noise behind the page. Scrolling fast tears it apart. */
export default function Static() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, gl = canvas?.getContext('webgl', { alpha: false, antialias: false });
    if (!canvas || !gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const size = at('size'), time = at('time'), scroll = at('scroll'), rush = at('rush');
    const still = prefersReducedMotion();
    let frame = 0, last = 0, lastScroll = window.scrollY, speed = 0;
    const resize = () => {
      // Half resolution: the grain should be coarse anyway.
      canvas.width = Math.ceil(window.innerWidth / 1.5);
      canvas.height = Math.ceil(window.innerHeight / 1.5);
      gl.viewport(0, 0, canvas.width, canvas.height);
      last = 0;
      if (still) draw(1000);
    };
    function draw(now: number) {
      gl!.uniform2f(size, canvas!.width, canvas!.height);
      gl!.uniform1f(time, still ? 1 : now / 1000 % 600);
      gl!.uniform1f(scroll, window.scrollY / 1.5);
      gl!.uniform1f(rush, speed);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const moved = window.scrollY - lastScroll, moving = moved !== 0;
      lastScroll = window.scrollY;
      speed = Math.max(speed * .82, Math.min(1, Math.abs(moved) / 220));
      // The hero covers the noise completely, so nothing is drawn behind it.
      if ((!moving && now - last < 110) || (location.hash.slice(0, 2) !== '#/' && window.scrollY < 40 && now - last < 1000)) return;
      last = now;
      draw(now);
    }
    const scrolled = () => { if (still) draw(1000); };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', scrolled, { passive: true });
    if (!still) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', scrolled);
    };
  }, []);
  return <canvas className="static" ref={ref} aria-hidden="true" />;
}
