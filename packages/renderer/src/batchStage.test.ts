import { describe, expect, it } from 'vitest';
import { batchCut } from './batchClip';
import { BatchStage, FLOATS_PER_VERTEX as F } from './batchStage';

class Stage extends BatchStage {
  mesh(tris: readonly (readonly [number, number])[][]): boolean {
    const v0 = this.nVerts, i0 = this.nIdx;
    this.reserve(tris.length * 3, tris.length * 3);
    let i = v0 * F;
    for (const t of tris) {
      for (const [x, y] of t) {
        i = this.writeVertex(i, x, y, 1, 1, 1, 1, 0, 0, 0, 0);
        this.idx[this.nIdx++] = this.nVerts++;
      }
    }
    return this.fitMesh(v0, i0);
  }

  get staged(): { verts: number; indexed: number[][] } {
    const indexed = Array.from(this.idx.subarray(0, this.nIdx), (k) => [this.verts[k * F], this.verts[k * F + 1]]);
    return { verts: this.nVerts, indexed };
  }
}

describe('a mesh staged under a slanted cut', () => {
  const clip = batchCut({ x0: 0, y0: 0, x1: 10, y1: 10 }, [], true);

  it('stages no vertices for triangles the cut leaves nothing of', () => {
    const stage = new Stage();
    stage.clip = clip;
    expect(stage.mesh([[[9, 12], [12, 9], [12, 12]]])).toBe(true);
    expect(stage.staged.verts).toBe(0);
  });

  it('keeps only the vertices its kept and cut triangles name, its indices following them', () => {
    const stage = new Stage();
    stage.clip = clip;
    stage.mesh([[[9, 12], [12, 9], [12, 12]], [[5, 5], [15, 5], [5, 15]]]);
    const { verts, indexed } = stage.staged;
    expect(indexed.length).toBeGreaterThan(0);
    expect(Math.max(...indexed.flat())).toBeLessThanOrEqual(10);
    expect(verts).toBe(4);
  });

  it('keeps a whole triangle\'s vertices beside the cut corners of another', () => {
    const stage = new Stage();
    stage.clip = clip;
    stage.mesh([[[1, 1], [2, 1], [1, 2]], [[5, 5], [15, 5], [5, 15]], [[9, 12], [12, 9], [12, 12]]]);
    const { verts, indexed } = stage.staged;
    expect(indexed.slice(0, 3)).toEqual([[1, 1], [2, 1], [1, 2]]);
    expect(Math.max(...indexed.flat())).toBeLessThanOrEqual(10);
    expect(verts).toBe(7);
  });
});
