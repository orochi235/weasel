import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import type { CanvasViewProps } from '../CanvasView';
import type { SurfaceContribution } from '../surfaceContribution';
import { SurfaceDeclarations } from './SurfaceDeclarations';

const mounted: string[] = [];
vi.mock('../CanvasView', () => ({ CanvasView: (p: { id: string }) => { mounted.push(`view:${p.id}`); return null; } }));
vi.mock('../ViewMarker', () => ({ ViewMarker: (p: { id: string }) => { mounted.push(`marker:${p.id}`); return null; } }));

afterEach(() => { mounted.length = 0; vi.restoreAllMocks(); });

describe('SurfaceDeclarations', () => {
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
