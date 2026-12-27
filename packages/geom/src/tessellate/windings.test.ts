import { describe, it, expect } from 'vitest';
import type { OutlinePiece } from './boundary';
import { endsOf, type Node } from './outlineEdges';
import { createReadable } from './windings';

describe('the pieces a winding count reads', () => {
  it('are those of the shapes around it, not of a whole column', () => {
    const pieces: OutlinePiece[] = [];
    let id = 0;
    for (let i = 0; i < 2000; i++) {
      const nodes = [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, y]): Node =>
        ({ x, y: y + i * 20, a: 0, b: 0, t: 0, eps: 1e-9, id: id++ }));
      nodes.forEach((from, k) => pieces.push({ from, to: nodes[(k + 1) % 4], count: 1 }));
    }
    const readable = createReadable(pieces, endsOf(pieces));
    let read = 0;
    for (let i = 0; i < 2000; i++) readable(5, i * 20, 1, 0, (near) => { read += near.length; });
    expect(read).toBe(2000 * 4);
  });
});
