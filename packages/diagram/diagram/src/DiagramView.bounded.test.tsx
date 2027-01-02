import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { unionRects } from '@weasel-js/geom';
import type { View } from '@weasel-js/core';
import { createRef } from 'react';
import { DiagramView, fitDiagram, type DiagramViewApi } from './DiagramView';
import { DEFAULT_FIT_PADDING, diagramViewBounds } from './diagramFit';
import type { LayoutPlanner } from './layout';
import { diagramScene, type DiagramData } from './fromData';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const DATA: DiagramData = {
  nodes: [{ id: 'a', lines: [], width: 400, height: 40, at: { x: 0, y: 0 } }, { id: 'b', lines: [], width: 40, height: 40, at: { x: 600, y: 0 } }],
  edges: [],
};
const SPECS = diagramScene(DATA, { layout: 'none' });
const withB = (x: number) =>
  diagramScene({ ...DATA, nodes: DATA.nodes.map((n) => (n.id === 'b' ? { ...n, at: { x, y: 0 } } : n)) }, { layout: 'none' });
const BOX = { width: 800, height: 300 };

describe('DiagramView bounded', () => {
  it('takes in where a layout run moved the nodes, for its pan limits and its settle fit', async () => {
    const views: View[] = [];
    const clock = makeClock();
    const api = createRef<DiagramViewApi>();
    render(
      <DiagramView
        ref={api} specs={SPECS} {...BOX} bounded onViewChange={(v) => views.push(v)}
        live={{ frames: 2, requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame }}
      />,
    );
    await act(async () => { api.current!.layout(FAR); });
    await act(async () => { clock.run(); });
    const moved = withB(2000);
    const bounds = unionRects([diagramViewBounds(SPECS, DEFAULT_FIT_PADDING)!, diagramViewBounds(moved, DEFAULT_FIT_PADDING)!])!;
    expect(views.at(-1)).toEqual(fitDiagram(moved, BOX, { bounds }));
  });

  it('refits in a box of another size, which the canvas has already clamped the last fit to', async () => {
    const api = createRef<DiagramViewApi>();
    const views: View[] = [];
    const at = (box: { width: number; height: number }) =>
      <DiagramView ref={api} specs={SPECS} {...box} bounded onViewChange={(v) => views.push(v)} />;
    const bounds = diagramViewBounds(SPECS, DEFAULT_FIT_PADDING)!;
    const { rerender } = render(at(BOX));
    const small = { width: 300, height: 200 };
    await act(async () => { rerender(at(small)); });
    expect(views.at(-1)).toEqual(fitDiagram(SPECS, small, { bounds }));
    const wide = { width: 1200, height: 500 };
    await act(async () => { rerender(at(wide)); });
    expect(views.at(-1)).toEqual(fitDiagram(SPECS, wide, { bounds }));
  });
});

describe('DiagramView with no width or height, not yet measured', () => {
  it('neither fits into a 0 × 0 box on fit() nor warns, and fits once measured', async () => {
    let box = { width: 0, height: 0 };
    const observers: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(private cb: () => void) {}
      observe() { observers.push(this.cb); }
      unobserve() {}
      disconnect() {}
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ x: 0, y: 0, left: 0, top: 0, right: box.width, bottom: box.height, ...box, toJSON() {} }) as DOMRect,
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const views: View[] = [];
    const api = createRef<DiagramViewApi>();
    await act(async () => { render(<DiagramView ref={api} specs={SPECS} onViewChange={(v) => views.push(v)} />); });
    await act(async () => { api.current!.fit(); });
    expect(warn).not.toHaveBeenCalled();
    expect(views).toEqual([]);
    box = BOX;
    await act(async () => { for (const cb of observers) cb(); });
    expect(views.at(-1)).toEqual(fitDiagram(SPECS, BOX));
  });
});

/** Sends `b` far off to the right. */
const FAR: LayoutPlanner = { plan: () => ({ moves: new Map([['b', { x: 2000, y: 0 }]]) }) };

function makeClock() {
  const callbacks = new Map<number, (t: number) => void>();
  let next = 1;
  return {
    requestFrame: (cb: (t: number) => void) => { callbacks.set(next, cb); return next++; },
    cancelFrame: (h: number) => { callbacks.delete(h); },
    run() {
      for (let i = 0; i < 50 && callbacks.size > 0; i++) {
        const due = [...callbacks.values()];
        callbacks.clear();
        for (const cb of due) cb(0);
      }
    },
  };
}
