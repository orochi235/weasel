import { describe, expect, it, vi } from 'vitest';
import type { StencilGroup } from '../diagramTypes/types';
import { icon } from '../icons.gen';
import { expectStencilsBuild } from './stencils.fixture';

const group = (stencil: StencilGroup['stencils'][number]): StencilGroup => ({ id: 'probe', label: 'Probe', stencils: [stencil] });

describe('expectStencilsBuild', () => {
  it.each([false, true])('checks a diamond header and aside with a body row present: %s', (body) => {
    expectStencilsBuild(group({
      id: 'table', label: 'Table', outline: 'diamond', size: { width: 160, height: 100 }, verticalAlign: 'top', icon: icon('shape:diamond'),
      rows: [{ kind: 'header', text: 'Table', aside: 'T' }, ...(body ? [{ kind: 'label' as const, text: 'ID' }] : [])],
    }));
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
