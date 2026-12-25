import { describe, it, expect } from 'vitest';
import { ANCHOR_RADIUS_PX, createPenPreviewLayer } from './penPreviewLayer';
import { createKitSettingsStore } from '@weasel-js/react';
import { boundsOfPath } from '@weasel-js/geom';
import type { PenDraftAnchor, PenScratch } from './usePenTool';
import { type PolygonPath, anchorsToPath, resolveCorners, transformPath } from '@weasel-js/geom';

const DIMS = { width: 400, height: 400, dpr: 1 };

function setup(kitSettings?: ReturnType<typeof createKitSettingsStore>) {
  const scratch: PenScratch = {
    finishedSubpaths: [],
    current: null,
    cursor: null,
    draggingHandleAt: null,
    closeHintActive: false,
    continuing: null,
    plane: null,
  };
  const layer = createPenPreviewLayer({ state: scratch, ...(kitSettings ? { kitSettings: () => kitSettings } : {}) });
  return { scratch, layer };
}

describe('createPenPreviewLayer', () => {
  it('sizes its anchor dots by targets.penAnchorRadiusPx, read each frame, else ANCHOR_RADIUS_PX', () => {
    const kit = createKitSettingsStore({ targets: { penAnchorRadiusPx: 7 } });
    const { scratch, layer } = setup(kit);
    scratch.current = { anchors: [{ x: 50, y: 50 }], closed: false };
    const dotWidth = () => {
      const dot = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS).find((c) => c.kind === 'path' && c.fill);
      return dot?.kind === 'path' ? Math.round(boundsOfPath(dot.path).width) : 0;
    };
    expect(dotWidth()).toBe(14);
    kit.set({});
    expect(dotWidth()).toBe(2 * ANCHOR_RADIUS_PX);
  });

  it('returns a screen-space RenderLayer with a stable id', () => {
    const { layer } = setup();
    expect(layer.space).toBe('screen');
    expect(layer.id).toBe('penPreview');
  });

  it('returns [] in idle state (no anchors, no cursor)', () => {
    const { layer } = setup();
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toEqual([]);
  });

  it('emits paths for current subpath + rubber-band + anchor dots', () => {
    const { scratch, layer } = setup();
    scratch.current = {
      anchors: [{ x: 0, y: 0 }, { x: 100, y: 100 }],
      closed: false,
    };
    scratch.cursor = { x: 200, y: 200 };
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    // current subpath + rubber-band + 2 anchor dots = 4 path commands minimum.
    expect(tree.length).toBeGreaterThanOrEqual(4);
    expect(tree.every((c) => c.kind === 'path')).toBe(true);
  });

  it('emits an extra path for the close-hint ring when active', () => {
    const { scratch, layer } = setup();
    scratch.current = {
      anchors: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 25, y: 50 }],
      closed: false,
    };
    scratch.cursor = { x: 1, y: 1 };
    scratch.closeHintActive = true;
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    // current subpath + rubber-band + 3 anchor dots + close-hint = 6 paths.
    expect(tree.length).toBeGreaterThanOrEqual(6);
  });

  it('emits a mirrored in-handle line + dot for the latest anchor while dragging an outHandle', () => {
    const linked = setup();
    linked.scratch.current = {
      anchors: [{ x: 50, y: 50, outHandle: { x: 80, y: 50 }, inHandle: { x: 20, y: 50 } }],
      closed: false,
    };
    linked.scratch.cursor = { x: 80, y: 50 };
    linked.scratch.draggingHandleAt = 0;
    const linkedTree = linked.layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);

    const broken = setup();
    broken.scratch.current = {
      anchors: [{ x: 50, y: 50, outHandle: { x: 80, y: 50 }, altBroken: true }],
      closed: false,
    };
    broken.scratch.cursor = { x: 80, y: 50 };
    broken.scratch.draggingHandleAt = 0;
    const brokenTree = broken.layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);

    // Mirror contributes exactly 2 extra commands (line + dot) over the
    // alt-broken case.
    expect(linkedTree.length - brokenTree.length).toBe(2);
  });


  it('draws each segment from the start anchor\'s out-handle to the end anchor\'s in-handle, as the commit does', () => {
    const { scratch, layer } = setup();
    const anchors = [
      { x: 0, y: 0 },
      { x: 100, y: 0, outHandle: { x: 150, y: 50 }, inHandle: { x: 50, y: -50 } },
      { x: 200, y: 0 },
    ];
    scratch.current = { anchors, closed: false };
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const drawn = (tree[0] as { path: PolygonPath }).path;
    const committed = anchorsToPath([anchors], [false]);
    expect(Array.from(drawn.commands)).toEqual(Array.from(committed.commands));
    expect(Array.from(drawn.coords)).toEqual([0, 0, 0, 0, 50, -50, 100, 0, 150, 50, 200, 0, 200, 0]);
    expect(Array.from(drawn.coords)).toEqual(Array.from(committed.coords));
  });

  it('draws the latest anchor\'s in-handle where the anchor holds it, not a fresh mirror of its out-handle', () => {
    const { scratch, layer } = setup();
    // Alt pressed mid-drag froze the in-handle off the out-handle's line.
    scratch.current = {
      anchors: [{ x: 50, y: 50, outHandle: { x: 80, y: 50 }, inHandle: { x: 50, y: 20 }, altBroken: true }],
      closed: false,
    };
    scratch.draggingHandleAt = 0;
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const lines = tree
      .map((c) => (c as { path: PolygonPath }).path)
      .filter((p) => p.commands.length === 2)
      .map((p) => Array.from(p.coords));
    expect(lines).toContainEqual([50, 50, 50, 20]);
    expect(lines).not.toContainEqual([50, 50, 20, 50]);
  });

  it('keeps a picked-up anchor\'s corner, its radius scaled to the screen', () => {
    const { scratch, layer } = setup();
    const corner = { shape: 'round' as const, radius: 10 };
    scratch.current = { anchors: [{ x: 0, y: 0 }, { x: 100, y: 0, corner } as PenDraftAnchor, { x: 100, y: 100 }], closed: false };
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 2, y: 2 } }, DIMS);
    expect((tree[0] as { path: PolygonPath }).path.corners).toEqual([null, { shape: 'round', radius: 20 }]);
  });

  it('draws a corner under a view scaling its axes apart as the source corner resolved, then mapped', () => {
    const { scratch, layer } = setup();
    const corner = { shape: 'round' as const, radius: 10 };
    const anchors = [{ x: 0, y: 0 }, { x: 100, y: 0, corner } as PenDraftAnchor, { x: 100, y: 100 }];
    scratch.current = { anchors, closed: false };
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 4, y: 1 } }, DIMS);
    const drawn = (tree[0] as { path: PolygonPath }).path;
    const expected = transformPath(resolveCorners(anchorsToPath([anchors], [false])), [4, 0, 0, 1, 0, 0]) as PolygonPath;
    expect(drawn.corners ?? []).toEqual([]);
    expect(Array.from(drawn.commands)).toEqual(Array.from(expected.commands));
    expect(Array.from(drawn.coords)).toEqual(Array.from(expected.coords));
  });

  it('draws the latest anchor\'s in-handle when it has no out-handle', () => {
    const { scratch, layer } = setup();
    // A picked-up cubic end: the curve into it shapes its in-handle, and nothing leaves it yet.
    scratch.current = { anchors: [{ x: 0, y: 0, outHandle: { x: 20, y: 40 } }, { x: 100, y: 0, inHandle: { x: 80, y: 40 } }], closed: false };
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const lines = tree
      .map((c) => (c as { path: PolygonPath }).path)
      .filter((p) => p.commands.length === 2)
      .map((p) => Array.from(p.coords));
    expect(lines).toContainEqual([100, 0, 80, 40]);
  });

  it('draws the handles of the anchor being dragged, the first one on a closing drag', () => {
    const { scratch, layer } = setup();
    scratch.current = {
      anchors: [{ x: 0, y: 0, outHandle: { x: 30, y: 0 }, inHandle: { x: -30, y: 0 } }, { x: 100, y: 0 }, { x: 50, y: 80 }],
      closed: false,
    };
    scratch.draggingHandleAt = 0;
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const lines = tree
      .map((c) => (c as { path: PolygonPath }).path)
      .filter((p) => p.commands.length === 2)
      .map((p) => Array.from(p.coords));
    expect(lines).toContainEqual([0, 0, 30, 0]);
    expect(lines).toContainEqual([0, 0, -30, 0]);
  });

  it('outlines a closing drag\'s subpath closed, through the first anchor\'s in-handle', () => {
    const { scratch, layer } = setup();
    const anchors = [{ x: 0, y: 0, inHandle: { x: -30, y: 40 }, outHandle: { x: 30, y: -40 } }, { x: 100, y: 0 }, { x: 50, y: 80 }];
    scratch.current = { anchors, closed: false };
    scratch.draggingHandleAt = 0;
    scratch.closingDrag = true;
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const drawn = (tree[0] as { path: PolygonPath }).path;
    expect(Array.from(drawn.coords)).toEqual(Array.from(anchorsToPath([anchors], [true]).coords));
    expect(Array.from(drawn.coords).slice(-6)).toEqual([50, 80, -30, 40, 0, 0]);
  });

  it('outlines the subpath closed while the close hint is up, through the first anchor\'s in-handle, with no rubber band', () => {
    const { scratch, layer } = setup();
    const anchors = [{ x: 0, y: 0, inHandle: { x: -30, y: 40 }, outHandle: { x: 30, y: -40 } }, { x: 100, y: 0 }, { x: 50, y: 80 }];
    scratch.current = { anchors, closed: false };
    scratch.cursor = { x: 0, y: 0 };
    scratch.closeHintActive = true;
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const drawn = (tree[0] as { path: PolygonPath }).path;
    expect(Array.from(drawn.coords)).toEqual(Array.from(anchorsToPath([anchors], [true]).coords));
    expect(Array.from(drawn.coords).slice(-6)).toEqual([50, 80, -30, 40, 0, 0]);
    // No band runs from the last anchor to the cursor.
    const paths = tree.map((c) => Array.from((c as { path: PolygonPath }).path.coords));
    expect(paths.filter((coords) => coords[0] === 50 && coords[1] === 80 && coords.length <= 8)).toEqual([]);
  });

  it('emits one path for each finished subpath', () => {
    const { scratch, layer } = setup();
    scratch.finishedSubpaths = [
      { anchors: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }], closed: true },
      { anchors: [{ x: 20, y: 20 }, { x: 40, y: 30 }], closed: false },
    ];
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree.map((c) => c.kind)).toEqual(['path', 'path']);
    const drawn = tree.map((c) => Array.from((c as { path: PolygonPath }).path.coords));
    expect(drawn).toEqual(
      scratch.finishedSubpaths.map((sp) => Array.from(anchorsToPath([sp.anchors], [sp.closed]).coords)),
    );
    expect(drawn[1]).toEqual([20, 20, 40, 30]);
  });

  it('draws a draft held in a parallax plane through that plane\'s view, writing nothing to the draft', () => {
    const { scratch, layer } = setup();
    scratch.plane = { layer: 'back', parallax: () => ({ pan: 0.5 }) };
    scratch.current = { anchors: [{ x: 0, y: 0 }, { x: 100, y: 0 }], closed: false };
    // The camera at x 40 puts the half-pan plane's view at x 20.
    const tree = layer.draw(undefined, { x: 40, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(Array.from((tree[0] as { path: PolygonPath }).path.coords)).toEqual([-20, 0, 80, 0]);
    expect(scratch.current.anchors).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
  });
});
