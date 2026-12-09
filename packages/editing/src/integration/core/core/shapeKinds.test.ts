import { describe, it, expect } from 'vitest';
import {
  KIT_SHAPE_KINDS,
  kitShapeKindsOf,
  SHAPE_KINDS,
  shapeKindInfo,
  shapeKindsWhere,
} from '@weasel-js/core/engine';
import type { ShapeKindsWhere } from '@weasel-js/core/engine';
import { KIT_TOOL_IDS } from '@weasel-js/editing';
import { defaultNodeRouting } from '@weasel-js/core';
import { defaultNodeProperties } from '@weasel-js/core';

/** A tenth kind, added the way a real one would be. */
const EXTENDED = {
  ...SHAPE_KINDS,
  hexagon: { tool: true, insertPreview: true },
} as const;

describe('shape-kind table', () => {
  it('carries a tenth kind into every derived list and union', () => {
    expect(shapeKindsWhere(EXTENDED, 'tool')).toContain('hexagon');
    expect(shapeKindsWhere(EXTENDED, 'insertPreview')).toContain('hexagon');
    // Compile-time half: the unions are the same derivation, so a kind the
    // runtime lists is a kind the types admit.
    const toolId: ShapeKindsWhere<typeof EXTENDED, 'tool'> = 'hexagon';
    const insertShape: ShapeKindsWhere<typeof EXTENDED, 'insertPreview'> = 'hexagon';
    expect([toolId, insertShape]).toEqual(['hexagon', 'hexagon']);
  });

  it('is the source of every shipped list', () => {
    expect([...KIT_SHAPE_KINDS]).toEqual(shapeKindsWhere(SHAPE_KINDS, 'tool'));
    // The node-kind tables cover every kind but the selection tools', which make no node.
    const nodeKinds = Object.keys(SHAPE_KINDS).filter((k) => !kitShapeKindsOf('select').includes(k as never));
    expect(defaultNodeRouting.map((e) => e.name)).toEqual(nodeKinds);
    expect(defaultNodeProperties.map((e) => e.name)).toEqual(nodeKinds);
    expect(KIT_SHAPE_KINDS.filter((k) => !KIT_TOOL_IDS.includes(k))).toEqual([]);
  });

  it('answers per-kind questions through one accessor', () => {
    expect(shapeKindInfo('rect')).toEqual({ tool: true, insertPreview: true, family: 'shape' });
    expect(shapeKindInfo('image')?.tool).toBe(false);
    expect(shapeKindInfo('lasso')?.insertPreview).toBe(false);
    expect(shapeKindInfo('sticky-note')).toBeUndefined();
  });

  it('lists each family\'s tool kinds in table order', () => {
    expect(kitShapeKindsOf('shape')).toEqual(['rect', 'ellipse', 'line', 'polygon', 'star']);
    expect(kitShapeKindsOf('select')).toEqual(['lasso']);
    expect(KIT_SHAPE_KINDS).not.toContain('text');
    expect(KIT_SHAPE_KINDS).not.toContain('sticky');
  });
});
