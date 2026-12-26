/** Blob tracking: finds spots brighter than their surroundings and keeps their number from frame to frame. */
export type Box = { left: number; top: number; right: number; bottom: number };
export type Track = Box & { id: number; seen: number; born: number };

/** Anything larger is the whole butterfly, not a part of it. */
const LARGEST = 32;
const overlap = (a: Box, b: Box) => {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  const area = (box: Box) => (box.right - box.left) * (box.bottom - box.top);
  return w > 0 && h > 0 ? w * h / (area(a) + area(b) - w * h) : 0;
};

/** Marks cells brighter than the average around them, then groups touching cells into boxes. */
export function findBlobs(light: Float32Array, cols: number, rows: number) {
  const sums = new Float64Array((cols + 1) * (rows + 1));
  for (let r = 0; r < rows; r++) for (let c = 0, line = 0; c < cols; c++) {
    line += light[r * cols + c];
    sums[(r + 1) * (cols + 1) + c + 1] = sums[r * (cols + 1) + c + 1] + line;
  }
  const found: (Box & { weight: number })[] = [];
  // Two sizes of neighbourhood: fine details and whole patches of a wing.
  for (const [radius, contrast, smallest, limit] of [[3, .1, 4, 12], [11, .2, 26, 4]]) {
    const over = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = Math.max(0, r - radius), b = Math.min(rows, r + radius + 1), l = Math.max(0, c - radius), e = Math.min(cols, c + radius + 1);
      const sum = sums[b * (cols + 1) + e] - sums[t * (cols + 1) + e] - sums[b * (cols + 1) + l] + sums[t * (cols + 1) + l];
      over[r * cols + c] = Math.max(0, light[r * cols + c] - sum / ((b - t) * (e - l)) - contrast);
    }
    const sized: typeof found = [];
    for (let start = 0; start < over.length; start++) {
      if (!over[start]) continue;
      const box = { left: cols, top: rows, right: 0, bottom: 0, weight: 0 }, stack = [start];
      let area = 0;
      while (stack.length) {
        const i = stack.pop()!;
        if (!over[i]) continue;
        const r = Math.floor(i / cols), c = i % cols;
        box.weight += over[i]; over[i] = 0; area++;
        box.left = Math.min(box.left, c); box.right = Math.max(box.right, c + 1);
        box.top = Math.min(box.top, r); box.bottom = Math.max(box.bottom, r + 1);
        if (c) stack.push(i - 1);
        if (c < cols - 1) stack.push(i + 1);
        if (r) stack.push(i - cols);
        if (r < rows - 1) stack.push(i + cols);
      }
      if (area >= smallest && Math.max(box.right - box.left, box.bottom - box.top) <= LARGEST) sized.push(box);
    }
    let kept = 0;
    for (const box of sized.sort((a, b) => b.weight - a.weight)) {
      if (kept === limit) break;
      if (found.some(other => overlap(box, other) > .2)) continue;
      found.push(box);
      kept++;
    }
  }
  return found;
}

export class Tracker {
  tracks: Track[] = [];
  private next = 1;

  update(boxes: Box[], now: number) {
    const free = new Set(this.tracks);
    for (const box of boxes) {
      let match: Track | null = null, best = 7;
      for (const track of free) {
        const gap = Math.hypot(track.left + track.right - box.left - box.right, track.top + track.bottom - box.top - box.bottom) / 2
          + Math.abs(track.right - track.left - box.right + box.left) * .3 + Math.abs(track.bottom - track.top - box.bottom + box.top) * .3;
        if (gap < best) { best = gap; match = track; }
      }
      if (match) {
        free.delete(match);
        match.seen = now;
        for (const side of ['left', 'top', 'right', 'bottom'] as const) match[side] += (box[side] - match[side]) * .7;
      } else this.tracks.push({ left: box.left, top: box.top, right: box.right, bottom: box.bottom, id: this.next++ % 100, seen: now, born: now });
    }
    // A lost blob keeps its box for a moment in case it comes back.
    this.tracks = this.tracks.filter(track => now - track.seen < 160);
  }
}

/** Otsu's method: the threshold that best separates dark from light. */
export function otsu(light: Float32Array) {
  const bins = new Array<number>(64).fill(0);
  light.forEach(value => { bins[Math.min(63, Math.floor(value * 64))]++; });
  const total = bins.reduce((sum, count, i) => sum + count * i, 0);
  let below = 0, belowSum = 0, best = 0, threshold = 0;
  bins.forEach((count, i) => {
    below += count;
    belowSum += count * i;
    const above = light.length - below;
    if (!below || !above) return;
    const gap = belowSum / below - (total - belowSum) / above;
    const variance = below * above * gap * gap;
    if (variance > best) { best = variance; threshold = (i + 1) / 64; }
  });
  return threshold;
}
