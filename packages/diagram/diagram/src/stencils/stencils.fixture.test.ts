import { describe, expect, it, vi } from 'vitest';
import type { StencilGroup } from '../diagramTypes/types';
import { icon } from '../icons.gen';
import { expectStencilsBuild, measure } from './stencils.fixture';

const group = (stencil: StencilGroup['stencils'][number]): StencilGroup => ({ id: 'probe', label: 'Probe', stencils: [stencil] });

describe('expectStencilsBuild', () => {
  it.each([false, true])('checks a diamond header and aside with a body row present: %s', (body) => {
    expectStencilsBuild(group({
      id: 'table', label: 'Table', outline: 'diamond', size: { width: 160, height: 120 }, verticalAlign: 'top', icon: icon('shape:diamond'),
      rows: [{ kind: 'header', text: 'Table', aside: 'T' }, ...(body ? [{ kind: 'label' as const, text: 'ID' }] : [])],
    }));
  });

  it('measures a multiline label line by line, as the builder fits it', () => {
    expectStencilsBuild(group({
      id: 'two-lines', label: 'Two lines', outline: 'rect', size: { width: 90, height: 60 }, icon: icon('shape:diamond'),
      rows: [{ kind: 'label', text: 'abcdefgh\nijklmnop' }],
    }));
  });

  it('counts a row\'s tracking in the width it checks', () => {
    expect(measure('ABCD', { fontSize: 10, tracking: 0.1 }).width).toBe(Math.ceil(4 * 10 * 0.56 + 4));
  });

  it('restores console.warn when an assertion fails', () => {
    const before = console.warn;
    expect(() => expectStencilsBuild(group({
      id: 'sized', label: 'Sized', outline: 'rect', size: { width: 10, height: 10 }, icon: icon('shape:diamond'),
      rows: [{ kind: 'label', text: 'Far too long for its box' }],
    }))).toThrow();
    expect(vi.isMockFunction(console.warn)).toBe(false);
    expect(console.warn).toBe(before);
  });
});
