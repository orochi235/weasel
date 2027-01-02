import { describe, expect, it, vi } from 'vitest';
import {
  AUTO_POSE_DESCRIPTOR, createScene, documentDepOf, documentPose, effectivePose, worldPoseOf,
  type ActionDeps, type InvocationCtx, type OngoingHandle, type Scene,
} from '@weasel-js/core';
import type { Path, Vec2 } from '@weasel-js/core/math';
import { worldCoords } from '@weasel-js/geom';
import { EDGE_DERIVE_PATH } from './edge';
import { edgeLabelSpec, createEditEdgeLabelAction } from './edgeLabel';
import { LABEL_PLACEMENT, diagramLabelOf, type DiagramLabel } from './labelTrait';
import { labelCenter, labelSpotAt } from './labels/station';
import { createMoveLabelAction, type MoveLabelOptions } from './moveLabelAction';
import { LABEL_DRAG_AFFORDANCE_KIND, draggableLabels, labelUnder, type LabelScratch } from './labelDragLayer';

interface Rect { x: number; y: number; width: number; height: number }
type Sc = Scene<unknown, 'main', Rect>;

const LABEL = 'ab/label';
const KEYS = { alt: false, shift: false, meta: false, ctrl: false };

/** Boxes a and b, and `ab` running straight from (100, 20) to (300, 20), labeled "Yes". */
function load(): Sc {
  const scene = createScene<unknown, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  for (const [id, x] of [['a', 0], ['b', 300]] as const) {
    scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
  }
  scene.add({
    id: 'ab' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { diagram: { from: { nodeId: 'a' }, to: { nodeId: 'b' }, router: 'straight' } },
    dependsOn: ['a' as never, 'b' as never], derivePath: EDGE_DERIVE_PATH as never,
  });
  scene.add(edgeLabelSpec('ab', 'Yes', { layer: 'main' }) as never);
  return scene;
}

const pathOf = (scene: Sc): Path => documentDepOf(scene as never, 'ab' as never)!.path!;
const boxOf = (scene: Sc, id: string) => AUTO_POSE_DESCRIPTOR.getBounds(effectivePose(scene as never, scene.get(id as never)! as never));
const centerOf = (b: Rect): Vec2 => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const labelOf = (scene: Sc) => diagramLabelOf(scene.get(LABEL as never)!)!;

function drag(scene: Sc, press: Vec2, opts?: MoveLabelOptions) {
  const deps = { scene } as unknown as ActionDeps;
  const ctxAt = (p: Vec2) => ({
    world: p, screen: p, modifiers: KEYS, deps,
    drag: {
      start: press, current: p, delta: { x: p.x - press.x, y: p.y - press.y },
      affordance: { kind: LABEL_DRAG_AFFORDANCE_KIND, payload: { targetId: LABEL, labelId: LABEL, edgeId: 'ab' } satisfies LabelScratch },
    },
  }) as unknown as InvocationCtx;
  const invoker = createMoveLabelAction(opts).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = invoker.start(ctxAt(press), undefined) as OngoingHandle;
  return { handle, ctxAt };
}

describe('createMoveLabelAction', () => {
  it('previews the label under the pointer and commits at, offset, dodge: false, and where it came from', () => {
    const scene = load();
    const size = boxOf(scene, LABEL);
    const press = centerOf(size);
    const to = { x: press.x, y: press.y + 40 };
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt(to));
    expect([...handle.previewIds!()!]).toEqual([LABEL]);
    const previewed = (handle.previewData!(LABEL)?.value as { diagram: { label: DiagramLabel } }).diagram.label;
    const pose = handle.previewPose!(LABEL) as Rect;
    expect(centerOf(pose)).toEqual(labelCenter(pathOf(scene), previewed, size));
    handle.onEnd!(ctxAt(to), 'commit');
    expect(labelOf(scene)).toEqual({ ...labelSpotAt(pathOf(scene), to, size)!, dodge: false, draggedFrom: LABEL_PLACEMENT });
    expect(labelOf(scene)).not.toHaveProperty('placed');
  });

  it('drags a label over a line jump to a spot on the route under it, and leaves it where it was let go', () => {
    const scene = load();
    const press = centerOf(boxOf(scene, LABEL));
    scene.update('ab' as never, { data: { diagram: {
      ...(scene.get('ab' as never)!.data as { diagram: object }).diagram, hops: [{ at: { x: 200, y: 20 }, over: ['x'], r: 15 }],
    } } });
    const size = boxOf(scene, LABEL);
    expect(centerOf(size)).toEqual(press);
    const to = { x: 205, y: -30 };
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt(to));
    handle.onEnd!(ctxAt(to), 'commit');
    const { at, offset } = labelOf(scene);
    expect(at).toBeCloseTo(0.525, 6);
    expect(offset).toBeCloseTo(50 - size.height / 2, 6);
    const rested = centerOf(boxOf(scene, LABEL));
    expect(rested.x).toBeCloseTo(to.x, 4);
    expect(rested.y).toBeCloseTo(to.y, 4);
  });

  it.each(['node', 'layer', 'deleted'])('drops a label edit when its edge becomes unavailable through its %s', (change) => {
    const scene = load();
    const press = centerOf(boxOf(scene, LABEL));
    const to = { x: press.x, y: press.y + 40 };
    const commit = vi.fn();
    const { handle, ctxAt } = drag(scene, press, { commit });
    handle.onMove!(ctxAt(to));
    if (change === 'node') scene.setLocked('ab' as never, true);
    else if (change === 'layer') scene.setLayerLocked('main', true);
    else scene.remove('ab' as never);
    expect(handle.previewIds!()).toBeNull();
    handle.onEnd!(ctxAt(to), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it.each(['locked', 'hidden'])('drops a label edit when the label becomes %s', (change) => {
    const scene = load();
    const press = centerOf(boxOf(scene, LABEL));
    const to = { x: press.x, y: press.y + 40 };
    const commit = vi.fn();
    const { handle, ctxAt } = drag(scene, press, { commit });
    handle.onMove!(ctxAt(to));
    if (change === 'locked') scene.setLocked(LABEL as never, true);
    else scene.setHidden(LABEL as never, true);
    expect(handle.previewIds!()).toBeNull();
    handle.onEnd!(ctxAt(to), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('previews and commits against the route the edge takes after an end moves mid-drag', () => {
    const scene = load();
    const size = boxOf(scene, LABEL);
    const press = centerOf(size);
    const to = { x: press.x + 20, y: press.y + 30 };
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt(to));
    scene.setPose('b' as never, { x: 300, y: 200, width: 100, height: 40 });
    const previewed = (handle.previewData!(LABEL)?.value as { diagram: { label: DiagramLabel } }).diagram.label;
    expect(previewed).toEqual({ ...labelSpotAt(pathOf(scene), to, size)!, dodge: false, draggedFrom: LABEL_PLACEMENT });
    expect(centerOf(handle.previewPose!(LABEL) as Rect)).toEqual(labelCenter(pathOf(scene), previewed, size));
    handle.onEnd!(ctxAt(to), 'commit');
    expect(labelOf(scene)).toEqual(previewed);
  });

  it('keeps the grab offset when pressed off center, across the line too', () => {
    const scene = load();
    const center = centerOf(boxOf(scene, LABEL));
    const press = { x: center.x + 10, y: center.y + 3 };
    const { handle, ctxAt } = drag(scene, press);
    const followsPointer = (d: Vec2) => {
      handle.onMove!(ctxAt({ x: press.x + d.x, y: press.y + d.y }));
      const at = centerOf(handle.previewPose!(LABEL) as Rect);
      expect(at.x).toBeCloseTo(center.x + d.x);
      expect(at.y).toBeCloseTo(center.y + d.y);
      return (handle.previewData!(LABEL)?.value as { diagram: { label: DiagramLabel } }).diagram.label.offset!;
    };
    const above = followsPointer({ x: 5, y: -20 });
    const below = followsPointer({ x: 5, y: 40 });
    expect(Math.sign(above)).toBe(1);
    expect(Math.sign(below)).toBe(-1);
  });

  it('is one history entry, undone in one', () => {
    const scene = load();
    const before = labelOf(scene);
    const depth = scene.historyEntries().length;
    const press = centerOf(boxOf(scene, LABEL));
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt({ x: press.x + 30, y: press.y + 40 }));
    handle.onEnd!(ctxAt({ x: press.x + 30, y: press.y + 40 }), 'commit');
    expect(scene.historyEntries().length).toBe(depth + 1);
    expect(scene.historyEntries().at(-1)?.label).toBe('Move label');
    scene.undo();
    expect(labelOf(scene)).toEqual(before);
  });

  it('commits nothing on a click with no movement', () => {
    const scene = load();
    const before = labelOf(scene);
    const depth = scene.historyEntries().length;
    const press = centerOf(boxOf(scene, LABEL));
    const { handle, ctxAt } = drag(scene, press);
    expect(handle.previewIds!()).toBeNull();
    handle.onEnd!(ctxAt(press), 'commit');
    expect(labelOf(scene)).toEqual(before);
    expect(scene.historyEntries().length).toBe(depth);
  });

  it('commits nothing when canceled', () => {
    const scene = load();
    const before = labelOf(scene);
    const depth = scene.historyEntries().length;
    const press = centerOf(boxOf(scene, LABEL));
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt({ x: press.x, y: press.y + 40 }));
    handle.onEnd!(ctxAt({ x: press.x, y: press.y + 40 }), 'cancel');
    expect(labelOf(scene)).toEqual(before);
    expect(scene.historyEntries().length).toBe(depth);
  });

  it('keeps its fraction when the edge is rerouted', () => {
    const scene = load();
    const size = boxOf(scene, LABEL);
    const press = centerOf(size);
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt({ x: press.x, y: press.y + 40 }));
    handle.onEnd!(ctxAt({ x: press.x, y: press.y + 40 }), 'commit');
    scene.setPose('b' as never, { x: 300, y: 120, width: 100, height: 40 });
    const label = labelOf(scene);
    expect(centerOf(boxOf(scene, LABEL))).toEqual(labelCenter(pathOf(scene), label, size));
    expect(label.at).toBeCloseTo(0.5);
  });
});

describe('labelUnder', () => {
  it('offers no region for a locked label or a label on a locked edge', () => {
    const scene = load();
    const at = centerOf(boxOf(scene, LABEL));
    scene.setLocked(LABEL as never, true);
    expect(labelUnder(scene as never, at)).toBeNull();
    scene.setLocked(LABEL as never, false);
    scene.setLocked('ab' as never, true);
    expect(labelUnder(scene as never, at)).toBeNull();
    scene.setLocked('ab' as never, false);
    expect(labelUnder(scene as never, at)).toEqual({ targetId: LABEL, labelId: LABEL, edgeId: 'ab' });
  });
});

describe('a label inside a group', () => {
  const G = { x: 50, y: 70, width: 400, height: 100 };
  const C = centerOf(G);
  /** The scene of `load`, its label moved into group `g` at `G`, turned by `turn`. */
  function grouped(turn: number): Sc {
    const scene = load();
    scene.add({ id: 'g' as never, kind: 'group', layer: 'main', pose: { ...G, ...(turn !== 0 ? { rotation: turn } : {}) } as Rect, data: {} } as never);
    scene.remove(LABEL as never);
    scene.add({ ...(edgeLabelSpec('ab', 'Yes', { layer: 'main' }) as object), parent: 'g' } as never);
    return scene;
  }
  /** A point of `g`'s frame in world: moved by the group's corner, then turned about its center. */
  const worldOf = (turn: number, p: Vec2): Vec2 => {
    const x = p.x + G.x - C.x;
    const y = p.y + G.y - C.y;
    return { x: C.x + x * Math.cos(turn) - y * Math.sin(turn), y: C.y + x * Math.sin(turn) + y * Math.cos(turn) };
  };
  const storedBox = (scene: Sc) => documentPose(scene as never, scene.get(LABEL as never)! as never) as Rect;

  it.each([['translated', 0], ['turned', Math.PI / 2]] as const)('is hit where it is drawn, %s', (_, turn) => {
    const scene = grouped(turn);
    const box = storedBox(scene);
    const drawn = worldOf(turn, centerOf(box));
    expect(labelUnder(scene as never, drawn)).toEqual({ targetId: LABEL, labelId: LABEL, edgeId: 'ab' });
    expect(labelUnder(scene as never, centerOf(box))).toBeNull();
    const [shown] = [...draggableLabels(scene as never)];
    expect(centerOf(shown!.box).x).toBeCloseTo(drawn.x);
    expect(centerOf(shown!.box).y).toBeCloseTo(drawn.y);
    expect(shown!.box.rotation ?? 0).toBeCloseTo(turn);
    // Along the label's own width, and across it, where turning it puts its short side.
    const along = worldOf(turn, { x: centerOf(box).x + box.width / 2 - 1, y: centerOf(box).y });
    expect(labelUnder(scene as never, along)).not.toBeNull();
    if (turn !== 0) expect(labelUnder(scene as never, { x: drawn.x + box.width / 2 - 1, y: drawn.y })).toBeNull();
  });



  it.each(['outside', 'shared', 'rotated', 'scaled'])('reads a world anchor after moving a %s frame', (frame) => {
    const scene = grouped(0);
    if (frame === 'shared') for (const id of ['a', 'b', 'ab']) scene.move(id as never, 'g' as never);
    const pose = {
      ...G, ...(frame === 'rotated' ? { rotation: Math.PI / 4 } : {}),
      ...(frame === 'scaled' ? { transform: [2, 0, 0, 1] as const } : {}),
    };
    scene.setPose('g' as never, pose);
    const node = scene.get(LABEL as never)!;
    scene.update(node.id, { data: { ...(node.data as object), diagram: { label: { at: { near: { x: 180, y: 20 } } } } } });
    const worldX = () => centerOf(worldPoseOf(scene, LABEL as never, 'document')!).x;
    expect(worldX()).toBeCloseTo(180);
    scene.setPose('g' as never, { ...pose, x: G.x + 20 });
    expect(worldX()).toBeCloseTo(180);
  });

  it('routes through the same world waypoint after its group moves', () => {
    const scene = grouped(0);
    const edgeId = 'ab' as never;
    scene.move(edgeId, 'g' as never);
    scene.update(edgeId, { data: { diagram: { from: {}, to: {}, router: 'straight', waypoints: [{ x: 180, y: 40 }] } } });
    const stops = () => {
      const path = pathOf(scene);
      if (path.kind !== 'polygon') throw new Error('expected a routed path');
      return Array.from(worldCoords(path)).slice(2, 4);
    };
    expect(stops()).toEqual([180 - G.x, 40 - G.y]);
    scene.setPose('g' as never, { ...G, x: G.x + 20 });
    expect(stops()).toEqual([160 - G.x, 40 - G.y]);
  });

  it('moves the hit target with scroll and drags from the drawn label', () => {
    const scene = grouped(0);
    const original = worldOf(0, centerOf(storedBox(scene)));
    expect(labelUnder(scene as never, original)).not.toBeNull();
    scene.scroll.set('g' as never, { x: 0, y: 40 });
    const drawn = { x: original.x, y: original.y - 40 };
    expect(labelUnder(scene as never, original)).toBeNull();
    expect(labelUnder(scene as never, drawn)).not.toBeNull();
    const deps = { scene, nodeAtPoint: () => null } as unknown as ActionDeps;
    expect(createEditEdgeLabelAction().enabled!(deps, drawn)).toBe(true);
    const to = { x: drawn.x + 3, y: drawn.y - 2 };
    const { handle, ctxAt } = drag(scene, drawn);
    handle.onMove!(ctxAt(to));
    handle.onEnd!(ctxAt(to), 'commit');
    const moved = worldOf(0, centerOf(storedBox(scene)));
    expect(moved.x).toBeCloseTo(to.x);
    expect(moved.y - 40).toBeCloseTo(to.y);
  });

  it.each([['translated', 0], ['turned', Math.PI / 2]] as const)('follows a small drag without a jump, and commits where it previewed, %s', (_, turn) => {
    const scene = grouped(turn);
    const box = storedBox(scene);
    const press = worldOf(turn, centerOf(box));
    const to = { x: press.x + 3, y: press.y - 2 };
    const { handle, ctxAt } = drag(scene, press);
    handle.onMove!(ctxAt(to));
    const previewed = centerOf(handle.previewPose!(LABEL) as Rect);
    const shown = worldOf(turn, previewed);
    expect(shown.x).toBeCloseTo(to.x);
    expect(shown.y).toBeCloseTo(to.y);
    handle.onEnd!(ctxAt(to), 'commit');
    const committed = centerOf(storedBox(scene));
    expect(committed.x).toBeCloseTo(previewed.x);
    expect(committed.y).toBeCloseTo(previewed.y);
  });
});

describe('createEditEdgeLabelAction on a label', () => {
  it('edits the text on a double-click on the label', () => {
    const scene = load();
    const at = labelCenter(pathOf(scene), labelOf(scene), boxOf(scene, LABEL))!;
    const deps = { scene, nodeAtPoint: () => null } as unknown as ActionDeps;
    expect(createEditEdgeLabelAction().enabled!(deps, at)).toBe(true);
  });
});

it.each([false, true])('drops a drag after reattachment (preview started: %s)', (preview) => {
  const scene = load();
  scene.add({ ...scene.get('ab' as never)!, id: 'other' as never });
  const press = centerOf(boxOf(scene, LABEL));
  const to = { ...press, y: press.y + 40 };
  const commit = vi.fn();
  const { handle, ctxAt } = drag(scene, press, { commit });
  if (preview) handle.onMove!(ctxAt(to));
  scene.setDependsOn(LABEL as never, ['other' as never]);
  if (!preview) handle.onMove!(ctxAt(to));
  expect(handle.previewIds!()).toBeNull();
  handle.onEnd!(ctxAt(to), 'commit');
  expect(commit).not.toHaveBeenCalled();
});
