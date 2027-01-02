import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { linePath, type Path } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { RECT_POSE_COMPOSITION, RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import type { PoseRemoval } from 'core/scene/poseWrites/poseWrites';
import { asNodeId, type Node, type RectPose } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { Departures, ShownDeparture } from '../../animation/departures';
import { scenePaintPathOf } from '../nodeDraw/derivedPath';
import { useDepartureGhostLayer } from './useDepartureGhostLayer';

type N = Node<null, 'main', RectPose>;
const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

const drawOne = (_n: N, pose: RectPose): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
  fill: { paint: { color: '#000' } },
}];

function departing(shown: ShownDeparture<RectPose, N>[]): Departures<RectPose, N> {
  return { leave: () => {}, recall: () => undefined, shown: () => shown, subscribe: () => () => {}, dispose: () => {} };
}

const rectsIn = (cmds: readonly DrawCommand[]): number[] => cmds.flatMap((c) =>
  c.kind === 'group' ? rectsIn((c as GroupDrawCommand).children) : c.kind === 'path' && c.path.kind === 'rect' ? [c.path.x] : []);

function removal(node: N, pose: RectPose, children: PoseRemoval<RectPose, N>['children'] = []): PoseRemoval<RectPose, N> {
  return { id: node.id, parent: node.parent, node, pose, children, origin: 'call' };
}

describe('useDepartureGhostLayer', () => {
  it("draws each ghost through the scene slot's drawOne, at its pose and opacity, its descendants with it", () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: null, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(30), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 0.25 }]),
    }));
    const out = result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[];
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'group', alpha: 0.25 });
    // The child is stored in the ghost's frame.
    expect(rectsIn(out)).toEqual([30, 34]);
  });

  it('composes a ghost into the frame of a parent still in the scene, and its descendants into its own', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: p, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(30), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 1 }]),
    }));
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([130, 134]);
  });

  it('places a departing child before the first draw, using its ancestors’ final frames', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const outer = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
    const parent = scene.add({ kind: 'group', layer: 'main', pose: at(20), data: null, parent: outer });
    const child = scene.add({ kind: 'mark', layer: 'main', pose: at(4), data: null, parent });
    const leaving: ShownDeparture<RectPose, N>[] = [];
    const off = scene.onPoseWrite((_writes, removed) => {
      for (const removal of removed) if (removal.id === child) leaving.push({ removal, pose: removal.pose, alpha: 1 });
    });
    const { result } = renderHook(() => useDepartureGhostLayer({ scene, sceneSlot: { drawOne }, departures: departing(leaving) }));
    scene.remove(child);
    scene.setPose(parent, at(30));
    scene.setPose(outer, at(200));
    scene.remove(parent);
    scene.setPose(outer, at(300));
    scene.remove(outer);
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([234]);
    off();
  });

  it('keeps a ghost in the frame of a parent that leaves during its glide', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: p } as unknown as N;
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: removal(k, at(4)), pose: at(4), alpha: 1 }]),
    }));
    const draw = () => rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[]);
    expect(draw()).toEqual([104]);
    scene.remove(p);
    expect(draw()).toEqual([104]);
  });

  it("draws a removed container's children moved by the scroll it had when it went", () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
    scene.scroll.set(p, { x: 20, y: 0 });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: p, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = { ...removal(g, at(30), [{ id: k.id, node: k, pose: at(4), children: [] }]), scroll: { x: 2, y: 0 } };
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 1 }]),
    }));
    // p's own scroll is still in the store; g's rides on the removal.
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([110, 112]);
  });

  it("composes a ghost under an envelope, and an envelope ghost's children, in the envelope's parent's frame", () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(100), data: null });
    const envelope = { dependsOn: 'children', derivePose: () => at(50) } as const;
    const e = scene.add({ kind: 'group', layer: 'main', pose: at(50), data: null, parent: p, ...envelope } as never);
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: e } as unknown as N;
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(50), data: null, parent: p, children: [], ...envelope } as unknown as N;
    const j = { id: asNodeId('j'), kind: 'mark', layer: 'main', pose: at(6), data: null, parent: g.id } as unknown as N;
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([
        { removal: removal(k, at(4)), pose: at(4), alpha: 1 },
        { removal: removal(g, at(50), [{ id: j.id, node: j, pose: at(6), children: [] }]), pose: at(50), alpha: 1 },
      ]),
    }));
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([104, 150, 106]);
  });

  it('draws a ghost in each copy a container still in the scene draws, and a departing container\'s copies of its children', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: null, copiesFromPose: () => [[1, 0, 0, 1, 200, 0]] } as never);
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: p, children: [], copiesFromPose: () => [[1, 0, 0, 1, 0, 50]] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(0), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(0), alpha: 1 }]),
    }));
    const out = result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[];
    const placed = (cmds: readonly DrawCommand[], dx = 0, dy = 0): string[] => cmds.flatMap((c) => {
      if (c.kind === 'path' && c.path.kind === 'rect') return [`${c.path.x + dx},${c.path.y + dy}`];
      if (c.kind !== 'group') return [];
      const t = (c as GroupDrawCommand).transform as unknown as number[] | undefined;
      return placed((c as GroupDrawCommand).children, dx + (t ? t[6]! : 0), dy + (t ? t[7]! : 0));
    });
    expect(placed(out).sort()).toEqual(['0,0', '200,0', '204,0', '204,50', '4,0', '4,50'].sort());
  });

  it('draws a ghost on a parallax layer where its plane draws it', () => {
    const scene = createScene<null, 'main' | 'far', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'far', parallax: { pan: 0.5 } }],
    });
    const g = { id: asNodeId('g'), kind: 'mark', layer: 'far', pose: at(0), data: null, parent: null } as unknown as N;
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene: scene as never, sceneSlot: { drawOne }, departures: departing([{ removal: removal(g, at(0)), pose: at(0), alpha: 1 }]),
    }));
    const panned: View = { x: 100, y: 0, scale: { x: 1, y: 1 } };
    const out = result.current.draw(undefined, panned, { width: 100, height: 100, dpr: 1 }) as DrawCommand[];
    const transformed = (cmds: readonly DrawCommand[]): boolean => cmds.some((c) =>
      c.kind === 'group' && ((c as GroupDrawCommand).transform !== undefined || transformed((c as GroupDrawCommand).children)));
    expect(transformed(out)).toBe(true);
  });

  it('draws no ghost of a node on a hidden layer, but still its descendants on a shown one', () => {
    const scene = createScene<null, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off' }] });
    scene.setLayerVisible('off', false);
    const g = { id: asNodeId('g'), kind: 'group', layer: 'off', pose: at(0), data: null, parent: null, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(30), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene: scene as never, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 1 }]),
    }));
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([34]);
  });

  it("draws no ghost of a node on a layer the drawing view's layerVisibility hides", () => {
    const scene = createScene<null, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off' }] });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'off', pose: at(0), data: null, parent: null, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(30), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene: scene as never, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 1 }]),
    }));
    const data = { getChromeState: () => ({ layerIsPainted: (layer: string) => layer !== 'off' }) };
    expect(rectsIn(result.current.draw(data, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([34]);
  });

  it('draws no ghost of a hidden node, nor of anything under it', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: null, children: [] } as unknown as N;
    const h = { id: asNodeId('h'), kind: 'group', layer: 'main', pose: at(4), data: null, parent: g.id, hidden: true } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(5), data: null, parent: h.id } as unknown as N;
    const ghost = removal(g, at(30), [{ id: h.id, node: h, pose: at(4), children: [{ id: k.id, node: k, pose: at(5), children: [] }] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(30), alpha: 1 }]),
    }));
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([30]);
  });

  it("draws a ghost at the slot's drawn pose", () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = { id: asNodeId('g'), kind: 'mark', layer: 'main', pose: at(0), data: null, parent: null } as unknown as N;
    const drawnPose = (_n: N, pose: RectPose): RectPose => ({ ...pose, x: pose.x + 1000 });
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne, drawnPose }, departures: departing([{ removal: removal(g, at(30)), pose: at(30), alpha: 1 }]),
    }));
    expect(rectsIn(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([1030]);
  });

  it('draws nothing with no ghost leaving', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const { result } = renderHook(() => useDepartureGhostLayer({ scene, sceneSlot: { drawOne }, departures: departing([]) }));
    expect(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 })).toEqual([]);
  });

  it('clips a departing container\'s children to its outline, as the scene does', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null, parent: null, children: [], clip: 'outline' } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: g.id } as unknown as N;
    const ghost = removal(g, at(0), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: ghost, pose: at(0), alpha: 1 }]),
    }));
    const out = result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[];
    const clipped = (cmds: readonly DrawCommand[]): number[] => cmds.flatMap((c) => c.kind !== 'group' ? []
      : (c as GroupDrawCommand).clip ? rectsIn((c as GroupDrawCommand).children) : clipped((c as GroupDrawCommand).children));
    expect(clipped(out)).toEqual([4]);
  });

  it('draws no ghost of a node removed from under a hidden container still in the scene', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const top = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: null });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: null, parent: top });
    scene.setHidden(top, true);
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: null, parent: p } as unknown as N;
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: removal(k, at(4)), pose: at(4), alpha: 1 }]),
    }));
    expect(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 })).toEqual([]);
  });
  it("passes a departing child the paint it inherits from its departing container", () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: { fill: { paint: { color: '#f00' } } }, parent: null, children: [] } as unknown as N;
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: { fill: 'inherit' }, parent: g.id } as unknown as N;
    const ghost = removal(g, at(0), [{ id: k.id, node: k, pose: at(4), children: [] }]);
    const seen: unknown[] = [];
    const spy = (n: N, pose: RectPose, _v: View, ctx?: { inherited?: unknown }): DrawCommand[] => {
      if (n.id === k.id) seen.push(ctx?.inherited);
      return drawOne(n, pose);
    };
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne: spy as never }, departures: departing([{ removal: ghost, pose: at(0), alpha: 1 }]),
    }));
    result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
    expect(seen).toEqual([{ fill: { paint: { color: '#f00' } }, stroke: null }]);
  });

  it('keeps the paint a ghost inherits from a parent that leaves during its glide', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const p = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: { fill: { paint: { color: '#f00' } } } });
    const k = { id: asNodeId('k'), kind: 'mark', layer: 'main', pose: at(4), data: { fill: 'inherit' }, parent: p } as unknown as N;
    const seen: unknown[] = [];
    const spy = (_n: N, _pose: RectPose, _v: View, ctx?: { inherited?: { fill?: unknown } }): DrawCommand[] => {
      seen.push(ctx?.inherited?.fill);
      return [];
    };
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene: scene as never, sceneSlot: { drawOne: spy as never }, departures: departing([{ removal: removal(k, at(4)), pose: at(4), alpha: 1 }]),
    }));
    const draw = () => result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
    draw();
    scene.remove(p);
    draw();
    expect(seen).toEqual([{ paint: { color: '#f00' } }, { paint: { color: '#f00' } }]);
  });

  it('fades nodes leaving one after another each by its own glide, and by what an override faded it', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const mark = (id: string, parent: string | null = null) => ({ id: asNodeId(id), kind: 'mark', layer: 'main', pose: at(0), data: null, parent }) as unknown as N;
    // The child is stored in its parent's frame.
    const g = removal(mark('g'), at(1), [{ id: asNodeId('k'), node: mark('k', 'g'), pose: at(2), alpha: 0.5, children: [] }]);
    const { result } = renderHook(() => useDepartureGhostLayer({
      scene, sceneSlot: { drawOne }, departures: departing([{ removal: g, pose: at(1), alpha: 0.5 }, { removal: removal(mark('h'), at(5)), pose: at(5), alpha: 1 }]),
    }));
    const fades = (cmds: readonly DrawCommand[], a = 1): Array<[number, number]> => cmds.flatMap((c): Array<[number, number]> =>
      c.kind === 'group' ? fades((c as GroupDrawCommand).children, a * ((c as GroupDrawCommand).alpha ?? 1))
        : c.kind === 'path' && c.path.kind === 'rect' ? [[c.path.x, a]] : []);
    expect(fades(result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 }) as DrawCommand[])).toEqual([[1, 0.5], [3, 0.25], [5, 1]]);
  });
});

it('reads a turned departure through recorded children and scene dependencies', () => {
  const scene = createScene<null, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
  });
  const moving = scene.add({ kind: 'mark', layer: 'main', pose: at(20), data: null });
  const bridge = scene.add({
    kind: 'mark', layer: 'main', pose: at(0), data: null, dependsOn: [moving],
    derivePath: (_node, [dep]) => dep ? linePath(dep.pose, { x: 60, y: 3 }) : null,
  });
  const group = scene.add({
    kind: 'group', layer: 'main', pose: at(0), data: null, dependsOn: 'children',
    derivePath: (_node, [child]) => child?.path ?? null,
  });
  const child = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: at(0), data: null, dependsOn: [bridge],
    derivePath: (_node, [dep]) => dep?.path ?? null,
  });

  const turned = { ...at(0), rotation: Math.PI / 2 };
  scene.setPose(moving, at(40));
  scene.setPose(group, turned);
  const expected = scenePaintPathOf(scene)(scene.get(group)!, turned);
  expect(expected).toBeTruthy();

  scene.setPose(group, at(0));
  scene.setPose(moving, at(20));
  const leaving = [
    { removal: removal(scene.get(moving)!, at(20)), pose: at(40), alpha: 1 },
    {
      removal: removal(scene.get(group)!, at(0), [{ id: child, node: scene.get(child)!, pose: at(0), children: [] }]),
      pose: turned, alpha: 1,
    },
  ];
  scene.removeMany([moving, group], { keep: [bridge] });
  let seen: Path | null | undefined;
  const { result } = renderHook(() => useDepartureGhostLayer({
    scene,
    sceneSlot: { drawOne: (node, _pose, _view, ctx) => { if (node.id === group) seen = ctx?.derivedPath; return []; } },
    departures: departing(leaving),
  }));
  result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
  expect(seen).toEqual(expected);
});
