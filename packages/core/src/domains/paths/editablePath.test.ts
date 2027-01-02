import { describe, expect, it } from 'vitest';
import { asPolygonPath, pathInWorld, polygonFromPoints, rectPath, worldCoords, type PolygonPath } from '@weasel-js/geom';
import type { GesturePreviewSource } from 'canvas/frame/gestureBounds';
import {
  classifyPathStorage, liveAnchorMarkers, liveDrawnPath, liveEditablePath, pathEditPathOf, resolveEditablePathOf, storeEditablePath,
} from './editablePath';
import type { PathEditExtension } from './pathEditExtension';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';

/** A triangle filling a 10x10 box, with its apex at `apexX` along the bottom edge. */
const tri = (apexX = 10): PolygonPath =>
  polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: apexX, y: 10 }]) as PolygonPath;
const coords = (p: PolygonPath | null): number[] => Array.from(p!.coords);
const rect = (x: number) => ({ x, y: 0, width: 10, height: 10 });

describe('liveEditablePath', () => {
  it('is null for a node that is gone, and for one with no polygon', () => {
    expect(liveEditablePath('a', undefined, [], null)).toBeNull();
    expect(liveEditablePath('a', { pose: rect(0), data: {} }, [], null)).toBeNull();
  });

  it('is the committed path in world coords when nothing previews the node', () => {
    const node = { pose: rect(100), data: { path: tri() } };
    const other: GesturePreviewSource = { previewIds: () => ['b'], previewPose: () => rect(500) };
    expect(coords(liveEditablePath('a', node, [other], null))).toEqual([100, 0, 110, 0, 110, 10]);
  });

  it('follows the pose and the data a handle previews for the node', () => {
    const node = { pose: rect(100), data: { path: tri() } };
    const moving: GesturePreviewSource = { previewIds: () => ['a'], previewPose: () => rect(200) };
    expect(coords(liveEditablePath('a', node, [moving], null))).toEqual([200, 0, 210, 0, 210, 10]);

    const editing: GesturePreviewSource = { previewIds: () => ['a'], previewData: () => ({ base: undefined, value: { path: tri(5) } }) };
    expect(coords(liveEditablePath('a', node, [editing], null))).toEqual([100, 0, 110, 0, 105, 10]);
  });

  it('takes the first previewed pose and the first previewed data, each on its own, as the drawn preview does', () => {
    const node = { pose: rect(0), data: { path: tri() } };
    const first: GesturePreviewSource = {
      previewIds: () => ['a'], previewPose: () => rect(200), previewData: () => ({ base: undefined, value: { path: tri(1) } }),
    };
    const second: GesturePreviewSource = {
      previewIds: () => ['a'], previewPose: () => rect(900), previewData: () => ({ base: undefined, value: { path: tri(2) } }),
    };
    expect(coords(liveEditablePath('a', node, [first, second], null))).toEqual([200, 0, 210, 0, 201, 10]);
    const dataOnly: GesturePreviewSource = { previewIds: () => ['a'], previewData: () => ({ base: undefined, value: { path: tri(3) } }) };
    expect(coords(liveEditablePath('a', node, [dataOnly, second], null))).toEqual([900, 0, 910, 0, 903, 10]);
  });

  it('carries a path stored in a parallax plane into the asking camera', () => {
    const node = { pose: tri(), data: null };
    const plane = { scale: { x: 2, y: 2 }, offset: { x: 10, y: 0 } };
    // plane = world * 2 + 10, so world = (plane - 10) / 2.
    expect(coords(liveEditablePath('a', node, [], plane))).toEqual([-5, 0, 0, 0, 0, 5]);
  });
});

describe('storeEditablePath', () => {
  it('stores a world path back where the node keeps its polygon', () => {
    expect(storeEditablePath({ pose: tri(), data: { tag: 1 } }, tri(4))).toEqual({ pose: tri(4), data: { tag: 1 } });
    const node = { pose: { ...rect(100), rotation: Math.PI / 2 }, data: { path: tri(), tag: 1 } };
    const world = resolveEditablePathOf(node)!;
    const stored = storeEditablePath(node, world)!;
    expect((stored.data as { tag: number }).tag).toBe(1);
    expect((stored.pose as { rotation: number }).rotation).toBe(Math.PI / 2);
    const back = coords(resolveEditablePathOf(stored));
    for (const [i, v] of coords(world).entries()) expect(back[i]).toBeCloseTo(v, 4);
  });

  it('is null for a node with no polygon', () => {
    expect(storeEditablePath({ pose: rect(0), data: {} }, tri())).toBeNull();
  });
});

describe('a rectangle path', () => {
  const node = { pose: { x: 100, y: 50, width: 20, height: 10 }, data: { path: rectPath(0, 0, 20, 10), tag: 1 } };

  it('is editable, with its four corners as anchors in world coords', () => {
    expect(classifyPathStorage(node)?.kind).toBe('data');
    expect(coords(resolveEditablePathOf(node))).toEqual([100, 50, 120, 50, 120, 60, 100, 60]);
  });

  it('follows a pose resized past the stored rect', () => {
    const resized = { ...node, pose: { x: 0, y: 0, width: 40, height: 40 } };
    expect(coords(resolveEditablePathOf(resized))).toEqual([0, 0, 40, 0, 40, 40, 0, 40]);
  });

  it('is stored as a polygon once edited, keeping the rest of its data', () => {
    const world = resolveEditablePathOf(node)!;
    const moved = new Float32Array(world.coords);
    moved[0] = 90;
    const stored = storeEditablePath(node, { ...world, coords: moved })!;
    const data = stored.data as { path: PolygonPath; tag: number };
    expect(data.path.kind).toBe('polygon');
    expect(data.tag).toBe(1);
    expect(stored.pose).toMatchObject({ x: 90, y: 50, width: 30, height: 10 });
    expect(coords(resolveEditablePathOf(stored))).toEqual([90, 50, 120, 50, 120, 60, 100, 60]);
  });

  it.each([[0, 10, 40, 20, 0], [20, 0, 40, 20, 0], [-20, 10, 40, 20, 0], [20, 10, -40, 20, 0.4]])(
    'edits the painted rectangle corners in order (%s, %s, %s, %s, %s)',
    (storedWidth, storedHeight, width, height, rotation) => {
      const pose = { x: 100, y: 50, width, height, rotation };
      const path = rectPath(0, 0, storedWidth, storedHeight);
      const fitted = asPolygonPath(pathInWorld(path, pose));
      expect(worldCoords(resolveEditablePathOf({ pose, data: { path } })!)).toEqual(worldCoords(fitted));
    },
  );

  it('is left a rect by reading it', () => {
    resolveEditablePathOf(node);
    expect(node.data.path.kind).toBe('rect');
  });
});

describe('a path drawn from a form', () => {
  // A form whose edit path is the drawn triangle's apex alone, and which draws an edit as the
  // triangle with its apex there.
  const apex = (path: PolygonPath) => polygonFromPoints([{ x: path.coords[4], y: path.coords[5] }]) as PolygonPath;
  const marker = () => tri();
  const extensions: PathEditExtension[] = [{
    id: 'apex',
    representation: {
      kind: 'apex',
      editPath: (path, form) => (form.valid ? apex(path) : null),
      store: (_path, form, edited) => (form.valid ? { path: tri(edited.coords[0]), form: { ...form, edits: 1 } } : null),
      anchorMarkers: () => [marker],
    },
  }];
  const node = { pose: tri(), data: { representation: { kind: 'apex', valid: true }, tag: 1 } };

  it('is edited through the form, by the representation that reads it', () => {
    expect(coords(pathEditPathOf(node, extensions))).toEqual([10, 10]);
    const stored = storeEditablePath(node, apex(tri(4)), extensions)!;
    expect(coords(stored.pose as PolygonPath)).toEqual(coords(tri(4)));
    expect(stored.data).toEqual({ representation: { kind: 'apex', valid: true, edits: 1 }, tag: 1 });
    expect(liveAnchorMarkers('a', node, [], extensions)).toEqual([marker]);
  });

  it('is edited as drawn, and loses the form, where no representation reads it or it no longer holds', () => {
    expect(pathEditPathOf(node)).toBe(node.pose);
    expect(storeEditablePath(node, tri(4))).toEqual({ pose: tri(4), data: { tag: 1 } });
    const stale = { ...node, data: { representation: { kind: 'apex', valid: false } } };
    expect(pathEditPathOf(stale, extensions)).toBe(stale.pose);
    const staleExtensions: PathEditExtension[] = [{
      ...extensions[0],
      representation: { ...extensions[0].representation!, store: () => { throw new Error('stale form'); } },
    }];
    expect(storeEditablePath(stale, tri(4), staleExtensions)).toEqual({ pose: tri(4), data: {} });
    expect(liveAnchorMarkers('a', node, [], [])).toBeNull();
    expect(liveAnchorMarkers('a', stale, [], extensions)).toBeNull();
  });

  it('paints the drawn path, not the edit path, at rest, mid-drag, on a plane, and in a moved frame', () => {
    // At rest: the triangle, where path edit shows the apex alone.
    expect(coords(liveEditablePath('a', node, [], null, extensions))).toEqual([10, 10]);
    expect(coords(liveDrawnPath('a', node, [], null, extensions))).toEqual(coords(tri()));
    // Mid-drag: the pose a handle previews.
    const dragging: GesturePreviewSource = { previewIds: () => ['a'], previewPose: () => tri(4) };
    expect(coords(liveDrawnPath('a', node, [dragging], null, extensions))).toEqual(coords(tri(4)));
    // On a parallax plane: world = (plane - 10) / 2.
    const plane = { scale: { x: 2, y: 2 }, offset: { x: 10, y: 0 } };
    expect(coords(liveDrawnPath('a', node, [], plane, extensions))).toEqual([-5, 0, 0, 0, 0, 5]);
    // In a container scrolled by (100, 0).
    const scrolled = { world: (stored: unknown) => {
      const p = stored as PolygonPath;
      return polygonFromPoints(Array.from({ length: p.coords.length / 2 }, (_, k) => ({ x: p.coords[2 * k]! + 100, y: p.coords[2 * k + 1]! })));
    } };
    expect(coords(liveDrawnPath('a', node, [], null, extensions, scrolled))).toEqual([100, 0, 110, 0, 110, 10]);
  });

  it('has no drawn path apart from the edit path where no representation is in use', () => {
    expect(liveDrawnPath('a', node, [], null, [])).toBeNull();
    expect(liveDrawnPath('a', { ...node, data: { representation: { kind: 'apex', valid: false } } }, [], null, extensions)).toBeNull();
    expect(liveDrawnPath('a', undefined, [], null, extensions)).toBeNull();
  });
});

describe('a leaf drawn as its rect pose alone', () => {
  const node = { kind: 'mark', pose: { x: 100, y: 50, width: 20, height: 10 }, data: { tag: 1 } };

  it('reads as the rectangle it draws, changing nothing', () => {
    expect(classifyPathStorage(node)?.kind).toBe('data');
    expect(coords(resolveEditablePathOf(node))).toEqual([100, 50, 120, 50, 120, 60, 100, 60]);
    expect(coords(liveEditablePath('a', node, [], null))).toEqual([100, 50, 120, 50, 120, 60, 100, 60]);
    expect(node.data).toEqual({ tag: 1 });
  });

  it('gains a data.path on its first edit, keeping the rest of its data', () => {
    const world = resolveEditablePathOf(node)!;
    const moved = new Float32Array(world.coords);
    moved[0] = 90;
    const stored = storeEditablePath(node, { ...world, coords: moved })!;
    expect((stored.data as { tag: number }).tag).toBe(1);
    expect(coords(resolveEditablePathOf({ ...node, ...stored }))).toEqual([90, 50, 120, 50, 120, 60, 100, 60]);
  });

  it('is not a container, nor a leaf another painter draws', () => {
    expect(classifyPathStorage({ ...node, kind: 'group' })).toBeNull();
    expect(classifyPathStorage({ ...node, data: { shape: 'ellipse' } })).toBeNull();
  });
});

describe('a rect leaf in one of two scenes', () => {
  it('keeps painter metadata when reading a live path', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const shapes = nodeShapesOf(scene);
    const node = { kind: 'mark', layer: 'main', pose: rect(0), data: {} };
    const release = shapes.register({ id: 'test:layer', matches: (n) => n.layer === 'main', paint: () => [] });
    try {
      expect(resolveEditablePathOf(node, shapes)).toBeNull();
      expect(liveEditablePath('a', node, [], null, [], undefined, shapes)).toBeNull();
    } finally {
      release();
    }
  });

  it('is editable where its scene draws it as its rect, whatever painter another scene holds', () => {
    const scene = () => createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const claimed = scene();
    const plain = scene();
    const node = { kind: 'mark', pose: { x: 0, y: 0, width: 20, height: 10 }, data: { tag: 1 } };
    const release = nodeShapesOf(claimed).register({ id: 'test:tagged', matches: (n) => (n.data as { tag?: number } | null)?.tag === 1, paint: () => [] });
    try {
      expect(classifyPathStorage(node, nodeShapesOf(plain))?.kind).toBe('data');
      expect(resolveEditablePathOf(node, nodeShapesOf(plain))).not.toBeNull();
      const stored = storeEditablePath(node, resolveEditablePathOf(node, nodeShapesOf(plain))!, [], undefined, nodeShapesOf(plain));
      expect(stored).not.toBeNull();
      expect(classifyPathStorage(node, nodeShapesOf(claimed))).toBeNull();
      // With no scene to ask, a rect some scene's painter claims is not taken for one.
      expect(classifyPathStorage(node)).toBeNull();
    } finally {
      release();
    }
    expect(classifyPathStorage(node)?.kind).toBe('data');
  });
});
