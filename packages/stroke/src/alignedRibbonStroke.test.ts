import { describe, it, expect } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import { alignedRibbonStroke } from './alignedRibbonStroke';
import { strokeInsets } from './markerInset';

const paint = { kind: 'solid', color: '#000' } as const;

describe('alignedRibbonStroke', () => {
  it('doubles the width and centers the stroke', () => {
    const out = alignedRibbonStroke({ paint, width: 4, align: 'outer' });
    expect(out).toMatchObject({ width: 8, align: 'center' });
  });

  it('stops the doubled ribbon short of each head by what the head drawn at the line\'s width needs', () => {
    const stroke: Stroke = { paint, width: 4, align: 'outer', markerStart: 'diamond', markerEnd: 'arrow' };
    expect(strokeInsets(alignedRibbonStroke(stroke), 8)).toEqual(strokeInsets(stroke, 4));
  });

  it('leaves a marker its own size', () => {
    const stroke: Stroke = { paint, width: 4, markerEnd: { key: 'arrow', size: 3 } };
    expect(alignedRibbonStroke(stroke).markerEnd).toEqual({ key: 'arrow', size: 3 });
  });

  it('hands back the same doubled vertex widths for the same array', () => {
    const vertexWidths = [2, 3];
    const a = alignedRibbonStroke({ paint, width: 4, vertexWidths });
    const b = alignedRibbonStroke({ paint, width: 4, vertexWidths });
    expect(a.vertexWidths).toEqual([4, 6]);
    expect(a.vertexWidths).toBe(b.vertexWidths);
  });
});
