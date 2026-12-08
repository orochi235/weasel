import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { pieceOrigins } from './pieceOrigins';

describe('pieceOrigins', () => {
  it('reads a piece cut at a crossing on its own subpath, not the one crossing it', () => {
    // Two subpaths crossing at (5, 5): anchors 0 and 1 across, 2 and 3 down.
    const whole = new PathBuilder().moveTo(0, 5).lineTo(10, 5).moveTo(5, 0).lineTo(5, 10).build();
    const piece = new PathBuilder().moveTo(5, 0).lineTo(5, 5).build();
    expect(pieceOrigins(whole, piece)).toEqual([{ a: 2, b: 2, t: 0 }, { a: 2, b: 3, t: 0.5 }]);
  });
});
