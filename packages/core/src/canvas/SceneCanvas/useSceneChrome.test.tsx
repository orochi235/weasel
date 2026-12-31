import { describe, expect, it } from 'vitest';
import { fireEvent, renderHook } from '@testing-library/react';
import type { NodeId } from '@weasel-js/routing';
import { never } from 'domains/chrome-caps';
import type { EnabledPresets } from './features';
import { useChromeRules, useSceneCanvasChrome } from './useSceneChrome';

describe('useSceneCanvasChrome', () => {
  it('tracks hover with no chromeVisibility prop and no hover callback, for the rules a dep or a binding sets', () => {
    const el = document.createElement('div');
    const { result } = renderHook(() => useSceneCanvasChrome({
      source: {
        getMode: () => ({ id: 'default' }) as never, getFocused: undefined, resizable: undefined,
        editingAnchors: () => false, device: { canHover: true } as never,
      },
      rules: { enabled: { presets: [] } as never, selectable: true, chromeVisibility: undefined },
      hover: {
        canvasApiRef: { current: { clientToWorld: (x: number, y: number) => [x, y] } as never },
        nodeAtPointRef: { current: (() => ({ id: 'n' })) as never },
        scene: { subscribe: () => () => {} }, subscribeView: () => () => {},
      },
      selection: [] as readonly NodeId[],
      viewRef: { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } },
      dispatcher: { getActiveAction: () => ({ kind: null, id: null }) },
    }));
    result.current.trackHoverOn(el);
    fireEvent.pointerMove(el, { clientX: 5, clientY: 5 });
    expect(result.current.getRuleCtx()?.hover).toBe('n');
  });

  it('reports a hover change when the scene or the camera moves under a still pointer', () => {
    const el = document.createElement('div');
    const sceneHeard = new Set<() => void>(), viewHeard = new Set<() => void>();
    const listen = (into: Set<() => void>) => (fn: () => void) => { into.add(fn); return () => { into.delete(fn); }; };
    let under: string | null = 'n';
    const seen: (string | null)[] = [];
    const { result } = renderHook(() => useSceneCanvasChrome({
      source: {
        getMode: undefined, getFocused: undefined, resizable: undefined,
        editingAnchors: () => false, device: { canHover: true } as never,
      },
      rules: { enabled: { presets: [] } as never, selectable: true, chromeVisibility: undefined },
      hover: {
        canvasApiRef: { current: { clientToWorld: (x: number, y: number) => [x, y] } as never },
        nodeAtPointRef: { current: (() => (under ? { id: under } : null)) as never },
        scene: { subscribe: listen(sceneHeard) }, subscribeView: listen(viewHeard),
        onChange: (id) => { seen.push(id); },
      },
      selection: [] as readonly NodeId[],
      viewRef: { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } },
      dispatcher: { getActiveAction: () => ({ kind: null, id: null }) },
    }));
    result.current.trackHoverOn(el);
    fireEvent.pointerMove(el, { clientX: 5, clientY: 5 });
    under = null;
    for (const fn of viewHeard) fn();
    under = 'm';
    for (const fn of sceneHeard) fn();
    expect(seen).toEqual(['n', null, 'm']);
  });
});

describe('useChromeRules', () => {
  it('keeps the canvas rule for a chromeVisibility key given as undefined', () => {
    const enabled = { presets: [] } as unknown as EnabledPresets;
    const { result } = renderHook(() =>
      useChromeRules({ enabled, selectable: false, chromeVisibility: { 'action.marquee': undefined } }),
    );
    expect(result.current['action.marquee']).toBe(never);
  });
});
