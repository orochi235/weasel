import { render } from '@testing-library/react';
import type { Tool } from '@weasel-js/core';
import { buildRouteRegistry } from '@weasel-js/core/routing';
import { describe, expect, it } from 'vitest';
import { RouteTable } from './RouteTable';

const rowsOf = (tools: Tool[]): string[] => {
  const { container } = render(<RouteTable routes={buildRouteRegistry(tools)} slots={{ registry: tools.map((t) => t.id), ambient: [] }} />);
  return [...container.querySelectorAll('tbody tr')].map((tr) => tr.textContent ?? '');
};

describe('RouteTable', () => {
  it('tells apart two otherwise alike routes by their action and their views', () => {
    const rows = rowsOf([{
      id: 'nav', bindings: [
        { spec: { kind: 'drag' }, actionId: 'minimap.pan', opts: { views: ['minimap'] } },
        { spec: { kind: 'drag' }, actionId: 'viewport.pan', opts: { views: [null] } },
      ],
    } as unknown as Tool]);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.includes('minimap.pan'))).toContain('minimap');
    expect(rows.find((r) => r.includes('viewport.pan'))).toContain('(root)');
  });

  it('shows the channels a phase is gated on, not only the collapsed phase', () => {
    const rows = rowsOf([{
      id: 'edit', bindings: [
        { spec: { kind: 'click', phase: [{ channel: 'pen', phase: 'engaged' }] }, actionId: 'a' },
        { spec: { kind: 'click', phase: [{ channel: 'brush', phase: 'engaged' }] }, actionId: 'b' },
      ],
    } as unknown as Tool]);
    expect(rows.find((r) => r.includes('pen'))).toBeDefined();
    expect(rows.find((r) => r.includes('brush'))).toBeDefined();
  });
});
