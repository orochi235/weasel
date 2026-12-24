/**
 * The rotate badge under non-uniform zoom on a rotated selection.
 *
 * It sits a fixed number of screen pixels off the top edge, along that edge's
 * normal as it lands on screen, and the painted glyph, the grab region and the
 * slops overlay all put it in the same place.
 */
import { describe, expect, it } from 'vitest';
import type { GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { createSelectionOverlayLayer, rotationBadgeOf } from './overlay';
import { createRotationAffordance } from './affordances/rotationHandle';
import { hitAffordanceRegions } from '@weasel-js/core';
import { createSlopsDebugLayerForTests as createSlopsDebugLayer } from '@weasel-js/core/test-seams';
import { chromeAffordancesForTests as chromeAffordances } from '@weasel-js/core/test-seams';
import { rotationHandle } from './rotationHandleGeometry';
import { SELECTION_CHROME } from './selectionChrome';
import { rotatePoint } from '@weasel-js/core';
import { viewToTransform } from '@weasel-js/core/engine';
import { worldToScreen, screenToWorld } from '@weasel-js/core/engine';
import { asNodeId } from '@weasel-js/core/engine';
import type { ChromeState } from '@weasel-js/core';

const B = { x: 10, y: 20, width: 40, height: 20, rotation: Math.PI / 6 };
const VIEW = { x: 5, y: -3, scale: { x: 4, y: 1 } };
const DIST = 24;
const SIZE = 8;
const DIMS = { width: 800, height: 600, dpr: 1 };
const T = viewToTransform(VIEW);

const state = {
  selection: [asNodeId('a')],
  multiActive: false,
  boundsOf: () => B,
  unionBounds: null,
  modifiers: { shift: false, alt: false, meta: false, ctrl: false },
} as unknown as ChromeState;
const envelope = { getChromeState: () => state };

const toScreen = (p: { x: number; y: number }) => {
  const [x, y] = worldToScreen(p.x, p.y, T);
  return { x, y };
};
const toWorld = (p: { x: number; y: number }) => {
  const [x, y] = screenToWorld(p.x, p.y, T);
  return { x, y };
};

/** The top edge's screen endpoints and the selection's screen center. */
function topEdgeOnScreen() {
  const cx = B.x + B.width / 2, cy = B.y + B.height / 2;
  const a = toScreen(rotatePoint(B.x, B.y, cx, cy, B.rotation));
  const b = toScreen(rotatePoint(B.x + B.width, B.y, cx, cy, B.rotation));
  return { a, b, c: toScreen({ x: cx, y: cy }) };
}

describe('rotate badge under 4:1 zoom on a rotated selection', () => {
  const h = rotationHandle(B, DIST, VIEW.scale);
  const H = toScreen({ x: h.cx, y: h.cy });

  it('sits DIST screen px off the top edge, along its on-screen normal', () => {
    const { a, b, c } = topEdgeOnScreen();
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ex = b.x - a.x, ey = b.y - a.y;
    const dx = H.x - mx, dy = H.y - my;
    expect(Math.hypot(dx, dy)).toBeCloseTo(DIST, 6);
    expect((dx * ex + dy * ey) / Math.hypot(ex, ey)).toBeCloseTo(0, 6);
    // Outward: away from the center.
    expect(dx * (mx - c.x) + dy * (my - c.y)).toBeGreaterThan(0);
  });

  it('is painted where it sits, turned to the edge it sits on', () => {
    const layer = createSelectionOverlayLayer({
      getSelection: () => [asNodeId('a')],
      handles: { size: SIZE },
      rotationHandle: { distance: DIST },
    });
    const tree = layer.draw(envelope, VIEW, DIMS);
    const badge = tree[tree.length - 1] as GroupDrawCommand;
    expect(badge.kind).toBe('group');
    const m = badge.transform!;
    expect(m[6]).toBeCloseTo(H.x, 4);
    expect(m[7]).toBeCloseTo(H.y, 4);
    // Its local x axis runs along the edge as it lands on screen.
    const { a, b } = topEdgeOnScreen();
    const ex = b.x - a.x, ey = b.y - a.y;
    const l = Math.hypot(ex, ey);
    expect(m[0]).toBeCloseTo(ex / l, 4);
    expect(m[1]).toBeCloseTo(ey / l, 4);
  });

  it('is grabbable exactly where it is painted', () => {
    const aff = createRotationAffordance({
      paint: null,
      handle: { distancePx: DIST, hitRadiusPx: SIZE },
    });
    const at = (sx: number, sy: number) => {
      const w = toWorld({ x: H.x + sx, y: H.y + sy });
      return hitAffordanceRegions([aff], w.x, w.y, state, VIEW)?.regionId ?? null;
    };
    for (const [sx, sy] of [[0, 0], [SIZE - 0.5, 0], [-(SIZE - 0.5), 0], [0, -(SIZE - 0.5)]]) {
      expect(at(sx, sy)).toBe('rotation-badge');
    }
    expect(at(SIZE + 0.5, 0)).not.toBe('rotation-badge');
    expect(at(0, -(SIZE + 0.5))).not.toBe('rotation-badge');
  });

  it.each([[8, 1], [8, 6], [20, 1], [3, 2]])('covers all it paints at size %d with a %d px outline, however it is turned', (size, width) => {
    const handles = { size, outline: { paint: { kind: 'solid', color: '#000' } as const, width } };
    const reach = rotationBadgeOf({ handles, rotationHandle: true })!.sizePx;
    let furthest = 0;
    for (let i = 0; i < 48; i++) {
      const rotation = (i * Math.PI) / 24;
      const layer = createSelectionOverlayLayer({
        getSelection: () => [asNodeId('a')], getPose: () => ({ ...B, rotation }), handles, rotationHandle: true,
      });
      const badge = layer.draw(undefined, VIEW, DIMS).at(-1) as GroupDrawCommand;
      const m = badge.transform!;
      for (const c of badge.children as PathDrawCommand[]) {
        const { coords } = c.path as { coords: ArrayLike<number> };
        const half = ((c.stroke?.width as number | undefined) ?? 0) / 2;
        for (let k = 0; k < coords.length; k += 2) {
          const dx = m[0] * coords[k] + m[3] * coords[k + 1], dy = m[1] * coords[k] + m[4] * coords[k + 1];
          furthest = Math.max(furthest, Math.abs(dx) + half, Math.abs(dy) + half);
        }
      }
    }
    expect(furthest).toBeLessThanOrEqual(reach + 1e-4);
    // And is no bigger than that takes.
    expect(furthest).toBeGreaterThan(reach * 0.98);
  });

  it('shows its slop where it is grabbable', () => {
    const layer = createSlopsDebugLayer({
      getAffordances: () => chromeAffordances({ rotationBadge: { distancePx: DIST, sizePx: SIZE }, selectionChrome: SELECTION_CHROME }),
    });
    const tree = layer.draw(envelope, VIEW, DIMS);
    // The rotation affordance walks first, so its badge is the first halo; its
    // center is the mean of its corners.
    const q = (tree[0] as PathDrawCommand).path as { coords: ArrayLike<number> };
    const c = {
      x: (q.coords[0] + q.coords[2] + q.coords[4] + q.coords[6]) / 4,
      y: (q.coords[1] + q.coords[3] + q.coords[5] + q.coords[7]) / 4,
    };
    expect(c.x).toBeCloseTo(H.x, 4);
    expect(c!.y).toBeCloseTo(H.y, 4);
  });
});
