import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { drawPrefs } from './prefs';
import { useGrid } from './useGrid';

const PAGE = { width: 600, height: 800 };
const PAGES = [{ ...PAGE, id: 'page-1', x: 0, y: 0, index: 0 }];
const mount = () => renderHook(() => useGrid(PAGE, PAGES, '#ffffff'));

beforeEach(() => act(() => drawPrefs().reset()));

describe('useGrid', () => {
  it('starts hidden and not snapping, as a first run has no preference set', () => {
    const { result } = mount();
    expect(result.current.commands.gridVisible).toBe(false);
    expect(result.current.commands.snapToGrid).toBe(false);
    expect(result.current.layer).toBeUndefined();
    expect(result.current.snapSource).toBeUndefined();
  });

  it('starts with snapping on, and toggles it through the preferences', () => {
    const { result } = mount();
    expect(result.current.commands.snapping).toBe(true);
    act(() => result.current.commands.toggleSnapping());
    expect(drawPrefs().get('view.snapping')).toBe(false);
    expect(result.current.commands.snapping).toBe(false);
  });

  it('shows the grid when the preference says so', () => {
    act(() => drawPrefs().set('view.grid.visible', true));
    expect(mount().result.current.layer).toBeDefined();
  });

  it('writes the toggles to the preferences', () => {
    const { result } = mount();
    act(() => result.current.commands.toggleGrid());
    act(() => result.current.commands.toggleSnap());
    expect(drawPrefs().get('view.grid.visible')).toBe(true);
    expect(drawPrefs().get('view.grid.snap')).toBe(true);
    expect(result.current.commands.gridVisible).toBe(true);
    act(() => result.current.commands.toggleGrid());
    expect(drawPrefs().get('view.grid.visible')).toBe(false);
  });

  it('snaps to the grid density the preference names', () => {
    act(() => {
      drawPrefs().set('view.grid.snap', true);
      drawPrefs().set('view.grid.spacing', 36);
    });
    const { result } = mount();
    const at = () => [...result.current.snapSource!.collect({ probes: [{ id: 'pointer', at: { x: 50, y: 19 }, role: 'pointer' }] } as never)]
      .map((c) => c.locus.at);
    expect(at()).toContainEqual({ x: 36, y: 19 });
    act(() => drawPrefs().set('view.grid.spacing', 8));
    expect(at()).toContainEqual({ x: 48, y: 19 });
  });

  it('hands the canvas a grid snap source at the grid density while snapping is on', () => {
    act(() => {
      drawPrefs().set('view.grid.snap', true);
      drawPrefs().set('view.grid.spacing', 36);
    });
    const source = mount().result.current.snapSource!;
    expect(source).toMatchObject({ id: 'grid', tier: 'fallback' });
    const probes = [{ id: 'pointer', at: { x: 50, y: 19 }, role: 'pointer' as const }];
    const lines = [...source.collect({ probes } as never)].map((c) => c.locus.at);
    expect(lines).toContainEqual({ x: 36, y: 19 });
    expect(lines).toContainEqual({ x: 50, y: 36 });
  });
});
