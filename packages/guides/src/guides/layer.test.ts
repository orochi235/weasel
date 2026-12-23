import { describe, expect, it } from 'vitest';
import type { DrawCommand, PathDrawCommand, TextDrawCommand } from '@weasel-js/core';
import { createGuidesLayer, type GuidesLayerOptions } from './layer';
import type { Guide, SpacingGap } from './types';

describe('createGuidesLayer', () => {
  const coords = (c: DrawCommand) => {
    const p = (c as PathDrawCommand).path;
    return p.kind === 'polygon' ? Array.from(p.coords) : [];
  };

  it('exposes default id "guides", label "Guides", and screen space', () => {
    const layer = createGuidesLayer({ getGuides: () => [] });
    expect(layer.id).toBe('guides');
    expect(layer.label).toBe('Guides');
    expect(layer.space).toBe('screen');
  });

  it('returns [] when there are no guides', () => {
    const layer = createGuidesLayer({ getGuides: () => [] });
    expect(layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 100, dpr: 1 })).toEqual([]);
  });

  it('dashes guide lines with `dash`', () => {
    const layer = createGuidesLayer({ getGuides: () => [{ id: 'vx', axis: 'x', offset: 50 }], dash: [4, 2] });
    const [line] = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 100, dpr: 1 });
    expect((line as PathDrawCommand).stroke?.dash).toEqual([4, 2]);
  });

  it('draws a vertical line for an x-axis guide and a horizontal line for a y-axis guide', () => {
    const guides: Guide[] = [
      { id: 'vx', axis: 'x', offset: 50 },
      { id: 'hy', axis: 'y', offset: 25 },
    ];
    const layer = createGuidesLayer({ getGuides: () => guides });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 100, dpr: 1 });
    expect(tree).toHaveLength(2);

    expect(tree[0].kind).toBe('path');
    // Vertical: same X, full canvas height.
    expect(coords(tree[0])).toEqual([50, 0, 50, 100]);
    // Horizontal: full canvas width, same Y.
    expect(coords(tree[1])).toEqual([0, 25, 200, 25]);
  });

  it('projects world offset through the view (pan + scale)', () => {
    const guides: Guide[] = [{ id: 'vx', axis: 'x', offset: 100 }];
    const layer = createGuidesLayer({ getGuides: () => guides });
    // view.x = 30, scale = 2 → screen x = (100 - 30) * 2 = 140.
    const tree = layer.draw(undefined, { x: 30, y: 0, scale: { x: 2, y: 2 } }, { width: 200, height: 100, dpr: 1 });
    expect(coords(tree[0])).toEqual([140, 0, 140, 100]);
  });

  it('skips guides outside the visible canvas', () => {
    const guides: Guide[] = [
      { id: 'in', axis: 'x', offset: 50 },
      { id: 'out', axis: 'x', offset: 1000 },
    ];
    const layer = createGuidesLayer({ getGuides: () => guides });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 100, dpr: 1 });
    expect(tree).toHaveLength(1);
  });

  it('honors lineWidth and color overrides', () => {
    const guides: Guide[] = [{ id: 'g', axis: 'x', offset: 50 }];
    const layer = createGuidesLayer({
      getGuides: () => guides,
      lineWidth: 2,
      color: '#ff00aa',
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 100, dpr: 1 });
    const v = tree[0] as PathDrawCommand;
    expect(v.stroke?.width).toBe(2);
    expect((v.stroke?.paint as { color: string } | undefined)?.color).toBe('#ff00aa');
  });

  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const dims = { width: 200, height: 100, dpr: 1 };

  it('draws a guide with a span as a segment with end ticks', () => {
    const guides: Guide[] = [{ id: 'g', axis: 'x', offset: 50, span: { min: 10, max: 60 } }];
    const [v] = createGuidesLayer({ getGuides: () => guides, ticks: 6 }).draw(undefined, view, dims);
    expect(coords(v)).toEqual([50, 10, 50, 60, 47, 10, 53, 10, 47, 60, 53, 60]);
  });

  it('draws a guide off the canvas while its ticks still reach in', () => {
    const drawn = (axis: 'x' | 'y', offset: number, ticks: number) => createGuidesLayer({
      getGuides: () => [{ id: 'g', axis, offset, span: { min: 10, max: 60 } }], ticks,
    }).draw(undefined, view, dims).length;
    expect([drawn('x', -2, 6), drawn('x', 202, 6), drawn('y', -2, 6), drawn('y', 102, 6)]).toEqual([1, 1, 1, 1]);
    expect([drawn('x', -2, 0), drawn('x', -5, 6), drawn('y', 105, 6)]).toEqual([0, 0, 0]);
  });

  it('runs the ticks across a guide whose span has no length', () => {
    const ends = (axis: 'x' | 'y') => coords(createGuidesLayer({
      getGuides: () => [{ id: 'g', axis, offset: 50, span: { min: 20, max: 20 } }], ticks: 6,
    }).draw(undefined, view, dims)[0]).slice(4, 8);
    expect(ends('y')).toEqual([20, 47, 20, 53]);
    expect(ends('x')).toEqual([47, 20, 53, 20]);
  });

  it('projects a span through the view', () => {
    const guides: Guide[] = [{ id: 'g', axis: 'y', offset: 20, span: { min: 10, max: 60 } }];
    const tree = createGuidesLayer({ getGuides: () => guides, ticks: 0 })
      .draw(undefined, { x: 5, y: 0, scale: { x: 2, y: 2 } }, dims);
    expect(coords(tree[0])).toEqual([10, 40, 110, 40]);
  });

  it("extent: 'full' draws a spanned guide across the canvas", () => {
    const guides: Guide[] = [{ id: 'g', axis: 'x', offset: 50, span: { min: 10, max: 60 } }];
    const [v] = createGuidesLayer({ getGuides: () => guides, extent: 'full' }).draw(undefined, view, dims);
    expect(coords(v)).toEqual([50, 0, 50, 100]);
  });

  it('draws each gap as a ticked segment with its size labeled', () => {
    const gaps: SpacingGap[] = [{ axis: 'x', min: 20, max: 40, at: 30 }];
    const tree = createGuidesLayer({ getGuides: () => [], getGaps: () => gaps, ticks: 6 }).draw(undefined, view, dims);
    expect(coords(tree[0])).toEqual([20, 30, 40, 30, 20, 27, 20, 33, 40, 27, 40, 33]);
    const text = tree.find((c): c is TextDrawCommand => c.kind === 'text');
    expect(text?.runs.map((r) => r.text).join('')).toBe('20');
  });

  it('gapLabels formats or drops the label', () => {
    const gaps: SpacingGap[] = [{ axis: 'y', min: 0, max: 12.5, at: 30 }];
    const text = (opt: boolean | ((n: number) => string)) =>
      createGuidesLayer({ getGuides: () => [], getGaps: () => gaps, gapLabels: opt })
        .draw(undefined, view, dims)
        .filter((c): c is TextDrawCommand => c.kind === 'text')
        .map((c) => c.runs.map((r) => r.text).join(''));
    expect(text(false)).toEqual([]);
    expect(text((n) => `${n.toFixed(1)}px`)).toEqual(['12.5px']);
  });

  it('id and label can be overridden', () => {
    const layer = createGuidesLayer({
      getGuides: () => [],
      id: 'user-guides',
      label: 'User guides',
    });
    expect(layer.id).toBe('user-guides');
    expect(layer.label).toBe('User guides');
  });
});

describe('createGuidesLayer subscriptions', () => {
  it('repaints when the gaps change as well as the guides', () => {
    const listeners = { guides: new Set<() => void>(), gaps: new Set<() => void>() };
    const on = (set: Set<() => void>) => (l: () => void) => { set.add(l); return () => { set.delete(l); }; };
    const layer = createGuidesLayer({
      getGuides: () => [], subscribe: on(listeners.guides),
      getGaps: () => [], subscribeGaps: on(listeners.gaps),
    });
    let repaints = 0;
    const off = layer.subscribe!(() => { repaints++; });
    for (const l of listeners.gaps) l();
    for (const l of listeners.guides) l();
    expect(repaints).toBe(2);
    off();
    expect(listeners.gaps.size + listeners.guides.size).toBe(0);
  });

  it('calls each subscription on its options object', () => {
    class Options implements GuidesLayerOptions {
      heard: string[] = [];
      constructor(readonly subscribeGaps?: GuidesLayerOptions['subscribeGaps']) {}
      getGuides() { return []; }
      subscribe(_listener: () => void) { this.heard.push('guides'); return () => { this.heard.push('off'); }; }
    }
    for (const opts of [new Options(), new Options(() => () => {})]) {
      createGuidesLayer(opts).subscribe!(() => {})();
      expect(opts.heard).toEqual(['guides', 'off']);
    }
  });

  it('lets go of the guides when the gaps cannot be subscribed to', () => {
    const held = new Set<() => void>();
    const layer = createGuidesLayer({
      getGuides: () => [],
      subscribe: (l) => { held.add(l); return () => { held.delete(l); }; },
      subscribeGaps: () => { throw new Error('closed'); },
    });
    expect(() => layer.subscribe!(() => {})).toThrow('closed');
    expect(held.size).toBe(0);
  });
});
