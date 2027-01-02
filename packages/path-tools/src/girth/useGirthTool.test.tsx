import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { extractPolylines } from '@weasel-js/geom/tessellate';
import { boundsOfPath, countPathAnchors, PathBuilder, pathDistanceToPoint, polylineFromPoints, type Path } from '@weasel-js/geom';
import type { OngoingHandle } from '@weasel-js/routing';
import { defaultPaintBounds, resolveEditablePathOf } from '@weasel-js/core';
import { useGirthTool } from './useGirthTool';
import { centerOf, LINE, setup, VIEW, type Data } from './girthTool.fixture';

// Its apex is (50, -45), where it runs in +x: its left edge is above it.
const ARC = new PathBuilder().moveTo(0, 0).curveTo(30, -60, 70, -60, 100, 0).build();

/** The largest distance from a point of one path's flattening to the other path, both ways. */
function shapeGap(a: Path, b: Path): number {
  let worst = 0;
  for (const [from, to] of [[a, b], [b, a]] as const) {
    for (const pl of extractPolylines(from, { flattenTolerance: 0.01 })) {
      for (let i = 0; i < pl.points.length; i += 2) {
        worst = Math.max(worst, pathDistanceToPoint(to, pl.points[i], pl.points[i + 1]));
      }
    }
  }
  return worst;
}

describe('useGirthTool', () => {
  it('declares stroke.edit', () => {
    const { result } = renderHook(() => useGirthTool());
    expect(result.current.eligibility?.capabilities).toEqual(['stroke.edit']);
  });

  it('drags an edge along the normal, the other edge mirroring it, as one undo entry', () => {
    const t = setup();
    // The right edge sits 2 below the path; pull it to 10, 3 along the way:
    // 10 from the path along the normal, so 20 wide, not twice the radial 10.4.
    t.drag([[100, 2], [103, 10]]);
    expect(t.widths()).toEqual([NaN, 20]);
    t.scene.undo();
    expect(t.widths()).toBeUndefined();
  });

  it('takes no edge of a stroke with no width, which draws nothing whatever its per-vertex widths', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 0, vertexWidths: [4, 4] });
    t.drag([[100, 2], [103, 10]]);
    expect(t.widths()).toEqual([4, 4]);
  });

  it('pinches the stroke when an edge is dragged inward, and stops at zero', () => {
    const t = setup();
    t.drag([[100, -2], [100, 1], [100, 5]]);
    expect(t.widths()).toEqual([NaN, 0]);
  });

  it('moves only the grabbed edge on an Alt-drag, the other going on taking the stroke\'s own width', () => {
    const t = setup();
    t.drag([[100, 2], [100, 10]], { alt: true });
    expect(t.widths()).toEqual([NaN, { left: NaN, right: 10 }]);
  });

  it('collapses a pair whose sides meet on an Alt-drag', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 4, vertexWidths: [NaN, { left: 2, right: 10 }] });
    t.drag([[100, 10], [100, 2]], { alt: true });
    expect(t.widths()).toEqual([NaN, 4]);
  });

  it('replays the drag, once undone, moving only the grabbed edge when asked to', () => {
    const t = setup();
    let handle: OngoingHandle | null = null;
    t.drag([[100, 2], [100, 10]], { peek: (h) => { handle = h; } });
    expect(t.widths()).toEqual([NaN, 20]);
    t.scene.undo();
    handle!.replay!({ oneSided: true });
    expect(t.widths()).toEqual([NaN, { left: NaN, right: 10 }]);
  });

  it('replays the drag with a smaller grab reach, adding a width point instead of taking the anchor', () => {
    const t = setup();
    let handle: OngoingHandle | null = null;
    t.drag([[96, 2], [96, 10]], { peek: (h) => { handle = h; } });
    expect(t.widths()).toEqual([NaN, 20]);
    t.scene.undo();
    handle!.replay!({ reachPx: 2 });
    expect(t.widths()).toHaveLength(3);
  });

  it('replays the drag at the zoom it was made at', () => {
    const t = setup();
    let handle: OngoingHandle | null = null;
    t.drag([[96, 2], [96, 10]], { peek: (h) => { handle = h; } });
    expect(t.widths()).toEqual([NaN, 20]);
    t.scene.undo();
    t.zoom(4);
    handle!.replay!({});
    expect(t.widths()).toEqual([NaN, 20]);
  });

  it('inserts an anchor where an edge is grabbed between two, without changing the shape', () => {
    const t = setup(ARC);
    const world = () => resolveEditablePathOf(t.scene.get(t.line) as never)!;
    const before = world();
    // The left edge at the apex is 2 above it; pull it 5 farther out.
    t.drag([[50, -47], [50, -52]]);
    const after = world();
    expect(countPathAnchors(after)).toBe(3);
    expect(shapeGap(before, after)).toBeLessThan(0.05);
    const w = t.widths()!;
    expect(w).toHaveLength(3);
    expect(w[1]).toBeCloseTo(14, 1);
    expect(Number.isNaN(w[0]) && Number.isNaN(w[2])).toBe(true);
    t.scene.undo();
    expect(countPathAnchors(t.data().path!)).toBe(2);
  });

  it('commits the width at the release when it lands past the last move', () => {
    const t = setup();
    let handle: OngoingHandle | null = null;
    t.drag([[100, 2], [100, 7]], { release: [100, 12], peek: (h) => { handle = h; } });
    expect(t.widths()).toEqual([NaN, 24]);
    t.scene.undo();
    handle!.replay!({});
    expect(t.widths()).toEqual([NaN, 24]);
  });

  it('commits both edges when Alt is let go before a release at the last point', () => {
    const t = setup();
    t.drag([[100, 2], [100, 10]], { alt: true, releaseAlt: false });
    expect(t.widths()).toEqual([NaN, 20]);
  });

  it('shows the dragged width live and writes nothing until the drag ends', () => {
    const t = setup();
    t.drag([[100, 2], [100, 10]], {
      peek: (h) => {
        expect(t.widths()).toBeUndefined();
        expect(h.previewIds?.()).toEqual([t.line]);
        expect((h.previewData?.(t.line)?.value as Data | undefined)?.stroke?.vertexWidths?.[1]).toBe(20);
      },
    });
  });

  it('leaves the stroke as it was on a canceled drag', () => {
    const t = setup();
    t.drag([[50, 2], [50, 10]], { reason: 'cancel' });
    expect(t.widths()).toBeUndefined();
    expect(countPathAnchors(t.data().path!)).toBe(2);
  });

  it('leaves the marks a tool switch cleared when the drag it interrupts cancels', () => {
    const t = setup();
    // The tool deactivates before the dispatcher cancels its drags.
    t.drag([[100, 2], [100, 10]], { reason: 'cancel', peek: () => t.tool.current.onDeactivate?.() });
    expect(t.marks()).toEqual([]);
  });

  it('passes over a press away from any edge', () => {
    const t = setup();
    t.drag([[50, 40], [50, 60]]);
    expect(t.widths()).toBeUndefined();
  });

  it('grows the stroke\'s paint bounds with the width, a one-sided one included, live and committed', () => {
    const t = setup();
    const before = t.bounds();
    t.drag([[100, 2], [100, 60]], {
      alt: true,
      peek: (h) => {
        const node = { ...t.scene.get(t.line)!, data: h.previewData?.(t.line)?.value as Data };
        expect(defaultPaintBounds(node, node.pose, VIEW)!.height).toBeGreaterThan(before.height);
      },
    });
    expect(t.widths()).toEqual([NaN, { left: NaN, right: 60 }]);
    const after = t.bounds();
    expect(after.y + after.height).toBeGreaterThanOrEqual(60);
    expect(after.height).toBeGreaterThan(before.height);
  });

  it('clears an anchor\'s width on an Alt-click, and the list with its last entry', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 4, vertexWidths: [8, { left: 1, right: 3 }] });
    t.altClick(0, 0);
    expect(t.widths()).toEqual([NaN, { left: 1, right: 3 }]);
    t.altClick(100, 0);
    expect(t.widths()).toBeUndefined();
  });

  it('clears a width point under a stroke drawn over it that has none there', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 4, vertexWidths: [NaN, 8] });
    // A diagonal stroke on top, crossing the width point at (100, 0).
    const path = polylineFromPoints([{ x: 50, y: -50 }, { x: 150, y: 50 }]);
    t.scene.add({ kind: 'mark', layer: 'main', pose: { x: 50, y: -50, width: 100, height: 100 }, data: { path, stroke: { paint: { color: '#000' }, width: 4 } } });
    t.altClick(100, 3);
    expect(t.widths()).toBeUndefined();
  });

  it('marks the grab point on the edge under a hover and the width point it moves', () => {
    const t = setup();
    expect(t.marks()).toEqual([]);
    t.hover(50, 3);
    const marks = t.marks();
    // The grab point is on the right edge, 2 below the path; the width point on the path.
    expect(marks.some((m) => Math.hypot(centerOf(m).x - 50, centerOf(m).y - 2) < 0.5)).toBe(true);
    expect(marks.some((m) => Math.hypot(centerOf(m).x - 50, centerOf(m).y) < 0.5)).toBe(true);
    t.hover(50, 40);
    expect(t.marks().some((m) => Math.hypot(centerOf(m).x - 50, centerOf(m).y - 2) < 0.5)).toBe(false);
    t.hover(100, -3);
    t.run('girth.unhover', {});
    expect(t.marks().some((m) => Math.hypot(centerOf(m).x - 100, centerOf(m).y + 2) < 0.5)).toBe(false);
  });

  it('marks the grab point on the tip of a round cap under a hover there', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 20, cap: 'round' });
    t.hover(110, 0);
    const marks = t.marks();
    expect(centerOf(marks[marks.length - 1]).x).toBeCloseTo(110);
    expect(centerOf(marks[marks.length - 1]).y).toBeCloseTo(0);
  });

  it('keeps the default reach for a press given a reach that is not a finite number', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 4, vertexWidths: [NaN, 8] });
    const grabbed = () => t.marks().some((m) => Math.abs(centerOf(m).x - 50) < 0.5 && centerOf(m).y > 1);
    for (const reachPx of [Infinity, Number.NaN]) t.pressWith({ x: 50, y: 300 }, { reachPx });
    t.hover(50, 15);
    expect(grabbed()).toBe(false);
  });

  it('hovers and clears within the reach a drag last took from the panel', () => {
    const t = setup(LINE, { paint: { color: '#000' }, width: 4, vertexWidths: [NaN, 8] });
    const grabbed = () => t.marks().some((m) => Math.abs(centerOf(m).x - 50) < 0.5 && centerOf(m).y > 1);
    t.hover(50, 15);
    expect(grabbed()).toBe(false);
    t.pressWith({ x: 50, y: 2 }, { reachPx: 20 });
    t.hover(50, 15);
    expect(grabbed()).toBe(true);
    t.altClick(100, 15);
    expect(t.widths()).toBeUndefined();
  });

  it('marks each anchor of the stroke it last touched, and the edges of the ones with a width', () => {
    const t = setup();
    t.drag([[100, 2], [100, 6]]);
    t.run('girth.unhover', {});
    // A dot per anchor, and a line across the stroke for the one with a width.
    expect(t.marks()).toHaveLength(3);
  });

  it('drops a width point an undo takes out from the anchors it marks', () => {
    const t = setup();
    t.drag([[50, 2], [50, 10]]);
    // Three dots and the new width point's line.
    expect(t.marks()).toHaveLength(4);
    t.scene.undo();
    expect(t.marks()).toHaveLength(2);
  });

  describe('on a drawn rectangle', () => {
    const RECT: Path = { kind: 'rect', x: 0, y: 0, width: 100, height: 50 };
    const BOX = { x: 0, y: 0, width: 100, height: 50 };
    const rectSetup = (align?: 'inner' | 'outer') =>
      setup(RECT, { paint: { color: '#000' }, width: 4, ...(align ? { align } : {}) }, BOX);
    const setWidths = (t: ReturnType<typeof setup>) => t.widths()!.filter((w) => !Number.isNaN(w));

    it('widens the stroke where an edge is grabbed, adding an anchor to the rectangle', () => {
      const t = rectSetup();
      // The outer edge of the top side is 2 above it; pull it out to 10.
      t.drag([[50, -2], [50, -10]]);
      expect(countPathAnchors(t.data().path!)).toBe(5);
      expect(t.widths()).toHaveLength(5);
      expect(setWidths(t)).toEqual([20]);
      t.scene.undo();
      expect(t.data().path).toEqual(RECT);
    });

    it('grabs an inner stroke by the edge it draws inside the rectangle', () => {
      const t = rectSetup('inner');
      // Drawn 4 inside the top side; pulled 4 farther in, it is 8 wide.
      t.drag([[50, 4], [50, 8]]);
      expect(setWidths(t)).toEqual([8]);
    });

    it('draws an inner stroke\'s width line across the ink inside the rectangle', () => {
      const t = rectSetup('inner');
      t.drag([[50, 4], [50, 8]]);
      t.run('girth.unhover', {});
      // The line comes first, ahead of the dots, and runs from the path 8 inward.
      const b = boundsOfPath((t.marks()[0] as { path: Path }).path);
      expect(b.y).toBeCloseTo(0);
      expect(b.y + b.height).toBeCloseTo(8);
    });

    it('grabs an outer stroke by the edge it draws outside the rectangle', () => {
      const t = rectSetup('outer');
      t.drag([[50, -4], [50, -8]]);
      expect(setWidths(t)).toEqual([8]);
    });
  });
});
