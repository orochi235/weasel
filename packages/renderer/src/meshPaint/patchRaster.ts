/**
 * Mesh patches rasterized one at a time and laid over each other in order.
 *
 * A texel whose center lies on a patch's outline is half in it, or a quarter at a corner. Two patches that
 * share the edge cover it from opposite sides, and two with the same outline from the same side, so such a
 * texel keeps what has been painted on each side of its center: every patch goes source-over onto the sides
 * it covers alone.
 */

/** Directions out of a texel's center, one a quadrant, at slopes no edge is likely to take. */
const SIDES: readonly (readonly [number, number])[] = [[1, 0.8391], [-0.7813, 1], [-1, -0.8693], [0.7431, -1]];
const ALL_SIDES = 0b1111;

/** How near an edge, in barycentric weight, a texel center counts as on it. */
const EDGE_EPS = 1e-6;

export interface PatchVertex {
  at: { x: number; y: number };
  color: number[];
}

export interface TexelRegion { minX: number; minY: number; maxX: number; maxY: number }

/** What the patches painted so far come to on each side of the texels an outline crossed. */
class SplitTexels {
  /** One more than a texel's place in `sides`, 0 for a texel no outline crossed. */
  private readonly slots: Uint32Array;
  /** Premultiplied RGBA, four sides a texel. */
  private sides = new Uint8ClampedArray(64 * 16);
  /** The side each texel shows. */
  private shown = new Uint8Array(64);
  private count = 0;

  constructor(texels: number) {
    this.slots = new Uint32Array(texels);
  }

  has(t: number): boolean { return this.slots[t] !== 0; }

  /** Lay `layer`'s texel `t` over the sides in `covers`, and leave in `pixels` a side it covers. */
  paint(t: number, covers: number, layer: Uint8ClampedArray, pixels: Uint8ClampedArray): void {
    const slot = this.slotOf(t, pixels);
    const k = t * 4;
    const keep = 1 - layer[k + 3] / 255;
    for (let side = 0; side < 4; side++) {
      if (!(covers & (1 << side))) continue;
      const s = slot * 16 + side * 4;
      for (let ch = 0; ch < 4; ch++) this.sides[s + ch] = layer[k + ch] + this.sides[s + ch] * keep;
    }
    // Staying on the side shown keeps the patch that was on top there under this one.
    if (!(covers & (1 << this.shown[slot]))) this.shown[slot] = 31 - Math.clz32(covers & -covers);
    const from = slot * 16 + this.shown[slot] * 4;
    for (let ch = 0; ch < 4; ch++) pixels[k + ch] = this.sides[from + ch];
  }

  private slotOf(t: number, pixels: Uint8ClampedArray): number {
    if (this.slots[t] !== 0) return this.slots[t] - 1;
    const slot = this.count++;
    this.slots[t] = this.count;
    if (slot === this.shown.length) {
      const { sides, shown } = this;
      this.sides = new Uint8ClampedArray(sides.length * 2);
      this.sides.set(sides);
      this.shown = new Uint8Array(shown.length * 2);
      this.shown.set(shown);
    }
    for (let side = 0; side < 4; side++) for (let ch = 0; ch < 4; ch++) this.sides[slot * 16 + side * 4 + ch] = pixels[t * 4 + ch];
    return slot;
  }
}

/** A `size` × `size` bitmap painted a patch at a time: triangles into the patch, then the patch over the rest. */
export class PatchRaster {
  /** Premultiplied RGBA. */
  readonly pixels: Uint8ClampedArray;
  /** Nonzero where any patch painted. */
  readonly covered: Uint8Array;
  /** The patch being rasterized. */
  private readonly layer: Uint8ClampedArray;
  /** The sides of each texel the patch covers, in bits 0-3; for a wedge too thin to reach any, the nearest
   *  in bits 4-7. */
  private readonly covers: Uint8Array;
  private readonly split: SplitTexels;

  constructor(private readonly size: number) {
    const texels = size * size;
    this.pixels = new Uint8ClampedArray(texels * 4);
    this.covered = new Uint8Array(texels);
    this.layer = new Uint8ClampedArray(texels * 4);
    this.covers = new Uint8Array(texels);
    this.split = new SplitTexels(texels);
  }

  /** The patch's triangles over what was painted before it, inside `region`, which holds them all. */
  compositePatch(region: TexelRegion): void {
    const { pixels, layer, covers, covered, split, size } = this;
    for (let y = region.minY; y <= region.maxY; y++) {
      for (let x = region.minX; x <= region.maxX; x++) {
        const t = y * size + x;
        if (covers[t] === 0) continue;
        const sides = covers[t] & ALL_SIDES || covers[t] >> 4;
        const k = t * 4;
        if (sides !== ALL_SIDES || split.has(t)) split.paint(t, sides, layer, pixels);
        else {
          const keep = 1 - layer[k + 3] / 255;
          for (let ch = 0; ch < 4; ch++) pixels[k + ch] = layer[k + ch] + pixels[k + ch] * keep;
        }
        covered[t] = 1;
        covers[t] = 0;
      }
    }
  }

  /**
   * One triangle of the patch, barycentric, premultiplied colors interpolated across it. A texel
   * center exactly on an edge two cells share is claimed by both — harmless, because both carry
   * the same color there.
   */
  fillTriangle(a: PatchVertex, b: PatchVertex, c: PatchVertex): void {
    const { layer, covers, size } = this;
    const minX = Math.max(0, Math.floor(Math.min(a.at.x, b.at.x, c.at.x)));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(a.at.x, b.at.x, c.at.x)));
    const minY = Math.max(0, Math.floor(Math.min(a.at.y, b.at.y, c.at.y)));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(a.at.y, b.at.y, c.at.y)));
    if (maxX < minX || maxY < minY) return;

    const area = (b.at.x - a.at.x) * (c.at.y - a.at.y) - (c.at.x - a.at.x) * (b.at.y - a.at.y);
    // A degenerate cell — a patch collapsed to a line — covers nothing.
    if (Math.abs(area) < 1e-9) return;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((b.at.x - px) * (c.at.y - py) - (c.at.x - px) * (b.at.y - py)) / area;
        const w1 = ((c.at.x - px) * (a.at.y - py) - (a.at.x - px) * (c.at.y - py)) / area;
        const w2 = 1 - w0 - w1;
        // An edge texel's center sits exactly on the boundary, where rounding
        // can put it a hair outside; the epsilon is what keeps the border row
        // from dropping out.
        if (w0 < -EDGE_EPS || w1 < -EDGE_EPS || w2 < -EDGE_EPS) continue;
        const t = y * size + x;
        covers[t] |= w0 > EDGE_EPS && w1 > EDGE_EPS && w2 > EDGE_EPS
          ? ALL_SIDES
          : sidesCovered(a, b, c, area, [w0, w1, w2], px, py);
        const k = t * 4;
        const alpha = w0 * a.color[3] + w1 * b.color[3] + w2 * c.color[3];
        for (let ch = 0; ch < 3; ch++) {
          layer[k + ch] = (w0 * a.color[ch] * a.color[3] + w1 * b.color[ch] * b.color[3] + w2 * c.color[ch] * c.color[3]) * 255;
        }
        layer[k + 3] = alpha * 255;
      }
    }
  }
}

/** The sides of (`px`, `py`), on an edge of the triangle, that lie inside it, as {@link PatchRaster} keeps them. */
function sidesCovered(
  { at: a }: PatchVertex, { at: b }: PatchVertex, { at: c }: PatchVertex, area: number,
  weights: readonly [number, number, number], px: number, py: number,
): number {
  let covered = 0;
  let nearest = 0;
  let best = -Infinity;
  const cx = (a.x + b.x + c.x) / 3 - px, cy = (a.y + b.y + c.y) / 3 - py;
  SIDES.forEach(([nx, ny], side) => {
    // How each weight changes along the side: inward is where the edges the point lies on gain.
    const inward = (weights[0] > EDGE_EPS || (nx * (b.y - c.y) + ny * (c.x - b.x)) / area > 0)
      && (weights[1] > EDGE_EPS || (nx * (c.y - a.y) + ny * (a.x - c.x)) / area > 0)
      && (weights[2] > EDGE_EPS || (nx * (a.y - b.y) + ny * (b.x - a.x)) / area > 0);
    if (inward) covered |= 1 << side;
    const toward = (nx * cx + ny * cy) / Math.hypot(nx, ny);
    if (toward > best) {
      best = toward;
      nearest = 1 << side;
    }
  });
  return covered || nearest << 4;
}
