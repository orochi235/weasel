import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import type { CanvasViewProps } from '../subviews/CanvasView';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import { SurfaceDeclarations } from './SurfaceDeclarations';

const mounted: string[] = [];
const viewOrders = new Map<string, number | undefined>();
vi.mock('../subviews/CanvasView', () => ({
  CanvasView: ({ id, order }: CanvasViewProps) => {
    mounted.push(`view:${id}`);
    viewOrders.set(id, order);
    return null;
  },
}));
vi.mock('../subviews/ViewMarker', () => ({ ViewMarker: (p: { id: string }) => { mounted.push(`marker:${p.id}`); return null; } }));

afterEach(() => { mounted.length = 0; viewOrders.clear(); vi.restoreAllMocks(); });

describe('SurfaceDeclarations', () => {
  it('updates default paint and hit order when contributed views move', () => {
    const views = [{ id: 'prop' }] as CanvasViewProps[];
    const first = { id: 'first' } as CanvasViewProps;
    const second = { id: 'second' } as CanvasViewProps;
    const explicit = { id: 'explicit', order: -1 } as CanvasViewProps;
    const entries = (ordered: CanvasViewProps[]): SurfaceContribution[] => [
      { id: 'insets', eligibility: { always: true }, views: ordered },
      { id: 'pinned', eligibility: { always: true }, views: [explicit] },
    ];
    const { rerender } = render(
      <SurfaceDeclarations views={views} entries={entries([first, second])} added={[]} />,
    );
    expect(Object.fromEntries(viewOrders)).toEqual({ prop: 0, first: 1, second: 2, explicit: -1 });
    rerender(<SurfaceDeclarations views={views} entries={entries([second, first])} added={[]} />);
    expect(Object.fromEntries(viewOrders)).toEqual({ prop: 0, first: 2, second: 1, explicit: -1 });
  });

  it('mounts each of two contributions declaring one view or marker id under a key of its own', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const entry = (id: string) => ({ id, views: [{ id: 'inset' }], markers: [{ id: 'pin' }] }) as unknown as SurfaceContribution;
    render(<SurfaceDeclarations views={undefined} entries={[entry('a'), entry('b')]} added={[]} />);
    expect(mounted).toEqual(['view:inset', 'view:inset', 'marker:pin', 'marker:pin']);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
  });

  it('keys a repeated id apart from an id that looks like its repeat', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const views = [{ id: 'a' }, { id: 'a' }, { id: 'a#1' }] as unknown as CanvasViewProps[];
    render(<SurfaceDeclarations views={views} entries={[]} added={[]} />);
    expect(mounted).toEqual(['view:a', 'view:a', 'view:a#1']);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
  });
});
