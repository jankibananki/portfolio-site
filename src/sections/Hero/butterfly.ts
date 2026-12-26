/**
 * A swallowtail built from curved sheets. Wings, body and antennae are small grids of points
 * that are recomputed each frame, so the wings can bend as they beat.
 */
type Vec = [number, number, number];
/** open unfolds the wings, beat is the phase of the wing beat, x and y move it, roll banks it. */
export type Pose = { open: number; beat: number; x: number; y: number; roll: number };

/** Position (3), normal (3), place on the sheet (2), kind of part (1). */
export const STRIDE = 9;
const FOREWING = 0, HINDWING = 1, BODY = 2, ANTENNA = 3;
/** How the butterfly is held: leaning to one side and tipped away from the viewer. */
const LEAN = -.3, TIP = -.42, TURN = -.24;

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Outer edges of the right wings, seen from the root: from the leading edge to the trailing edge.
const foreEdge = [[.3, .4], [.55, .68], [.86, .9], [1.12, .98], [1.2, .9], [1.17, .7], [1.09, .47], [1.03, .26], [.97, .07], [.7, .0], [.36, -.03]];
const hindEdge = [[.34, .06], [.68, .03], [.89, -.12], [.96, -.34], [.9, -.56], [.78, -.74], [.66, -.88], [.62, -1.1], [.56, -1.16], [.5, -1.06], [.43, -.89], [.29, -.76], [.15, -.58], [.07, -.36]];
const SPAN = 60;
/** Smooths the points into a curve (Catmull-Rom), with a slightly scalloped outline. */
function curve(points: number[][], scallops: number) {
  return Array.from({ length: SPAN + 1 }, (_, n) => {
    const at = n / SPAN * (points.length - 1), i = Math.min(points.length - 2, Math.floor(at)), t = at - i;
    const p = [-1, 0, 1, 2].map(k => points[Math.min(points.length - 1, Math.max(0, i + k))]);
    const wave = 1 - .022 * Math.abs(Math.cos(n / SPAN * scallops * Math.PI)) * Math.sin(Math.PI * n / SPAN);
    return [0, 1].map(k => wave * .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t
      + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t));
  });
}
export const fore = curve(foreEdge, 9), hind = curve(hindEdge, 8);

export class Butterfly {
  vertices: Float32Array<ArrayBufferLike> = new Float32Array(0);
  indices = new Uint16Array(0);
  private list: number[] = [];
  private cursor = 0;
  private building = true;

  constructor() {
    const draft: number[] = [];
    this.vertices = draft as unknown as Float32Array;
    this.update({ open: 1, beat: 0, x: 0, y: 0, roll: 0 });
    this.vertices = Float32Array.from(draft);
    this.indices = Uint16Array.from(this.list);
    this.building = false;
  }

  /** Fills a grid of (nu + 1) x (nv + 1) points and works out the normals from their neighbours. */
  private sheet(nu: number, nv: number, kind: number, point: (u: number, v: number) => Vec) {
    const start = this.cursor, row = nv + 1, out = this.vertices;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [x, y, z] = point(i / nu, j / nv * 2 - 1);
      const o = this.cursor++ * STRIDE;
      out[o] = x; out[o + 1] = y; out[o + 2] = z;
      out[o + 6] = i / nu; out[o + 7] = j / nv * 2 - 1; out[o + 8] = kind;
    }
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = (start + Math.min(nu, i + 1) * row + j) * STRIDE, b = (start + Math.max(0, i - 1) * row + j) * STRIDE;
      const c = (start + i * row + Math.min(nv, j + 1)) * STRIDE, d = (start + i * row + Math.max(0, j - 1)) * STRIDE;
      const ux = out[a] - out[b], uy = out[a + 1] - out[b + 1], uz = out[a + 2] - out[b + 2];
      const vx = out[c] - out[d], vy = out[c + 1] - out[d + 1], vz = out[c + 2] - out[d + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      const o = (start + i * row + j) * STRIDE;
      out[o + 3] = nx / l; out[o + 4] = ny / l; out[o + 5] = nz / l;
      if (this.building && i < nu && j < nv) {
        const p = start + i * row + j;
        this.list.push(p, p + 1, p + row, p + 1, p + row + 1, p + row);
      }
    }
  }

  private tube(steps: number, kind: number, radius: (u: number) => number, path: (u: number) => Vec) {
    this.sheet(steps, 6, kind, (u, v) => {
      const at = path(u), along = unit(add(path(Math.min(1, u + .02)), path(Math.max(0, u - .02)), -1));
      const side = unit(cross(along, [.13, .21, .97])), other = cross(along, side), r = radius(u);
      return add(add(at, side, Math.cos(v * Math.PI) * r), other, Math.sin(v * Math.PI) * r);
    });
  }

  update(pose: Pose) {
    this.cursor = 0;
    const spin = LEAN + pose.roll, cr = Math.cos(spin), sr = Math.sin(spin);
    const ct = Math.cos(TIP), st = Math.sin(TIP), cy = Math.cos(TURN), sy = Math.sin(TURN);
    /** From the butterfly's own space, where the head is up and the wings spread sideways, to the scene. */
    const place = (x: number, y: number, z: number): Vec => {
      const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
      const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      return [x1 * cr - y2 * sr + pose.x, x1 * sr + y2 * cr + pose.y, z2];
    };
    for (const side of [-1, 1]) for (const back of [true, false]) {
      const edge = back ? hind : fore;
      this.sheet(20, SPAN, back ? HINDWING : FOREWING, (u, v) => {
        const [ex, ey] = edge[Math.round((v + 1) / 2 * SPAN)];
        // The tips lag behind the root and the hindwings behind the forewings.
        const beat = .34 + .46 * Math.sin(pose.beat - u * .55 - (back ? .35 : 0));
        const angle = beat * pose.open + 1.5 * (1 - pose.open);
        const reach = ex * u, camber = .07 * Math.sin(Math.PI * u) + .012 * Math.cos(v * 28) * u;
        const x = .035 + reach * Math.cos(angle) - camber * Math.sin(angle);
        const z = reach * Math.sin(angle) + camber * Math.cos(angle) + (back ? -.012 : .012);
        return place(side * x, .06 + ey * u, z);
      });
    }
    // Abdomen, thorax and head in one profile, from tail to head.
    const profile = (u: number) => {
      const abdomen = .052 * Math.sin(Math.PI * Math.min(1, u / .62 * .9 + .06)), thorax = .075 * Math.exp(-(((u - .68) / .12) ** 2)), head = .045 * Math.exp(-(((u - .92) / .055) ** 2));
      return Math.max(u < .6 ? abdomen : 0, thorax, head, .008) * (u > .985 || u < .01 ? .3 : 1);
    };
    this.tube(44, BODY, profile, u => place(0, -.5 + u * .8, .02 - .1 * (1 - u) ** 2));
    for (const side of [-1, 1]) {
      this.tube(16, ANTENNA, u => .006 + .013 * Math.exp(-(((u - .95) / .06) ** 2)), u => place(side * (.02 + .27 * u ** 1.25), .27 + .47 * u - .07 * u * u, .03 + .12 * u));
    }
  }
}
