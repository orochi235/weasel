import { describe, expect, it, vi } from 'vitest';
import { countPathAnchors, lerp, pathFromD, pathToAnchors, type PolygonPath } from '@weasel-js/geom';
import type { InvocationCtx, OngoingInvoker, NodeId } from '@weasel-js/routing';
import { asNodeId, IDENTITY_POSE_COMPOSITION } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { brushRing } from '@weasel-js/cursor';
import { DEFAULT_KNEAD_RADIUS_PX, kneadAction } from './knead';

/** One node storing its polygon as the pose, selected, at a view scale of `zoom`. */
function setup(d: string, zoom: number | { x: number; y: number } = 1, data: object = {}) {
  const node = { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: pathFromD(d), data, parent: null };
  const scene = {
    overrides: { read: () => undefined },
    get: (id: NodeId) => (id === node.id ? node : undefined),
    childrenOf: () => [],
  };
  const selection = { get: () => ['a'], set: vi.fn() };
  const view = { get: () => ({ scale: typeof zoom === 'number' ? { x: zoom, y: zoom } : zoom }) };
  const batches: Array<{ ops: Op[]; label: string }> = [];
  const applyOps = vi.fn((ops: Op[], label: string) => { batches.push({ ops, label }); });
  return { deps: { scene, operands: selection, view, applyOps } as never, batches };
}

const at = (deps: never, x: number, y: number, params?: Record<string, unknown>) =>
  ({ deps, world: { x, y }, ...(params ? { params } : {}) }) as unknown as InvocationCtx;
const invoker = kneadAction.invoker as OngoingInvoker;

describe('kneadAction', () => {
  it('pushes the edge under the brush along the stroke, as one undo step', () => {
    const { deps, batches } = setup('M0 0 H100 V100 H0 Z');
    const handle = invoker.start(at(deps, 50, 0), { params: { radiusPx: 20, strength: 1 } });
    handle.onMove!(at(deps, 50, -5));
    handle.onMove!(at(deps, 50, -10));
    expect(handle.previewIds!()).toEqual(['a']);
    handle.onEnd!(at(deps, 50, -10), 'commit');
    expect(batches).toHaveLength(1);
    expect(batches[0].label).toBe('Knead');
    const pushed = pathToAnchors((batches[0].ops[0].args as { to: PolygonPath }).to).anchors[0];
    expect(pushed.length).toBeGreaterThan(4);
    expect(Math.min(...pushed.map((p) => p.y))).toBeLessThan(-5);
  });

  it('carries per-anchor widths and colors to the anchors its dabs add, the preview showing what the commit writes', () => {
    const red = [1, 0, 0, 1], green = [0, 1, 0, 1];
    const { deps, batches } = setup('M0 0 H100 V100 H0 Z', 1, {
      vertexColors: [...red, ...green, ...red, ...green],
      stroke: { paint: { color: '#000' }, width: 2, vertexWidths: [1, 2, 3, 4], vertexColors: [...green, ...red, ...green, ...red] },
    });
    const handle = invoker.start(at(deps, 50, 0), { params: { radiusPx: 20, strength: 1 } });
    for (let y = -2; y >= -10; y -= 2) handle.onMove!(at(deps, 50, y));
    const preview = handle.previewData!('a') as { vertexColors: number[]; stroke: { vertexWidths: number[]; vertexColors: number[] } };
    handle.onEnd!(at(deps, 50, -10), 'commit');
    const path = (batches[0].ops.find((o) => o.name === 'transform')!.args as { to: PolygonPath }).to;
    const data = (batches[0].ops.find((o) => o.name === 'setData')!.args as { to: typeof preview }).to;
    expect(data).toEqual(preview);
    const n = countPathAnchors(path);
    expect(n).toBeGreaterThan(4);
    const widths = data.stroke.vertexWidths;
    expect(widths).toHaveLength(n);
    expect(data.vertexColors).toHaveLength(4 * n);
    expect(data.stroke.vertexColors).toHaveLength(4 * n);
    // The four corners keep theirs; each anchor added along the top edge blends the two at its ends, alike in every array.
    expect(widths.filter((w) => Number.isInteger(w)).sort()).toEqual([1, 2, 3, 4]);
    widths.forEach((w, i) => {
      if (Number.isInteger(w)) return;
      const t = w - 1;
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThan(1);
      const fill = data.vertexColors.slice(4 * i, 4 * i + 4);
      const line = data.stroke.vertexColors.slice(4 * i, 4 * i + 4);
      red.forEach((c, k) => { expect(fill[k]).toBeCloseTo(lerp(c, green[k]!, t)); });
      green.forEach((c, k) => { expect(line[k]).toBeCloseTo(lerp(c, red[k]!, t)); });
    });
  });

  it('pushes on to where the pointer is released', () => {
    const { deps, batches } = setup('M0 0 H100 V100 H0 Z');
    const handle = invoker.start(at(deps, 50, 0), { params: { radiusPx: 20, strength: 1 } });
    handle.onMove!(at(deps, 50, -1));
    const release = { ...at(deps, 50, -10), drag: { start: { x: 50, y: 0 }, current: { x: 50, y: -10 }, delta: { x: 0, y: -10 } } } as InvocationCtx;
    handle.onEnd!(release, 'commit');
    const pushed = pathToAnchors((batches[0].ops[0].args as { to: PolygonPath }).to).anchors[0];
    expect(Math.min(...pushed.map((p) => p.y))).toBeLessThan(-5);
  });

  it('leaves the path as it was when the stroke is canceled', () => {
    const { deps, batches } = setup('M0 0 H100 V100 H0 Z');
    const handle = invoker.start(at(deps, 50, 0), {});
    handle.onMove!(at(deps, 50, -10));
    handle.onEnd!(at(deps, 50, -10), 'cancel');
    expect(batches).toHaveLength(0);
  });

  it('measures its radius on screen, so zooming in shrinks its reach on the page', () => {
    const { deps, batches } = setup('M0 0 H100 V100 H0 Z', 4);
    // 20 screen px at 4× is 5 units: a stroke 8 units off the edge never meets it.
    const handle = invoker.start(at(deps, 50, 8), { params: { radiusPx: 20 } });
    handle.onMove!(at(deps, 50, 12));
    handle.onEnd!(at(deps, 50, 12), 'commit');
    expect(batches).toHaveLength(0);
  });

  it('reaches as far as its ring on screen along each axis of a view that scales them apart', () => {
    // 40 px at 4× across is 10 units: an edge 20 units to the side is 80 px off and stays put.
    const { deps, batches } = setup('M20 -100 V100 H200 V-100 Z', { x: 4, y: 1 });
    const handle = invoker.start(at(deps, 0, 0), { params: { radiusPx: 40, strength: 1 } });
    handle.onMove!(at(deps, 0, 5));
    handle.onEnd!(at(deps, 0, 5), 'commit');
    expect(batches).toHaveLength(0);
  });

  it('shows a ring the size of the brush, before the press and through the stroke', () => {
    const cursor = kneadAction.cursor as (p?: Record<string, unknown>) => unknown;
    expect(cursor({ radiusPx: 25 })).toEqual(brushRing(25));
    expect(cursor(undefined)).toEqual(brushRing(DEFAULT_KNEAD_RADIUS_PX));
    const { deps } = setup('M0 0 H100 V100 H0 Z');
    let radiusPx = 10;
    const handle = invoker.start(at(deps, 50, 0), { params: () => ({ radiusPx }) });
    expect(handle.cursor!()).toEqual(brushRing(10));
    radiusPx = 30;
    handle.onMove!(at(deps, 50, -2));
    expect(handle.cursor!()).toEqual(brushRing(30));
  });

  it('pushes a path once when both it and a group holding it are selected', () => {
    const run = (operands: string[]) => {
      const leaf = { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: pathFromD('M0 0 H100 V100 H0 Z'), data: {}, parent: asNodeId('g') };
      const group = { id: asNodeId('g'), kind: 'group', layer: 'main', pose: leaf.pose, data: {}, parent: null };
      const scene = {
        composition: IDENTITY_POSE_COMPOSITION,
        overrides: { read: () => undefined },
        get: (id: NodeId) => [group, leaf].find((n) => n.id === id),
        childrenOf: (id: NodeId) => (id === 'g' ? [leaf.id] : []),
      };
      const batches: Array<{ ops: Op[] }> = [];
      const deps = { scene, operands: { get: () => operands, set: vi.fn() }, view: { get: () => ({ scale: { x: 1, y: 1 } }) },
        applyOps: (ops: Op[]) => { batches.push({ ops }); } } as never;
      const handle = invoker.start(at(deps, 50, 0), { params: { radiusPx: 20, strength: 1 } });
      handle.onMove!(at(deps, 50, -10));
      handle.onEnd!(at(deps, 50, -10), 'commit');
      return batches[0].ops.map((op) => op.args);
    };
    expect(run(['g', 'a'])).toEqual(run(['a']));
  });

  it('with only artwork it cannot push selected, pushes nothing rather than everything', () => {
    const mk = (id: string, kind: string) => ({ id: asNodeId(id), kind, layer: 'main', pose: pathFromD('M0 0 H100 V100 H0 Z'), data: {}, parent: null });
    const nodes = [mk('path', 'mark'), mk('image', 'sprite')];
    const scene = {
      overrides: { read: () => undefined },
      get: (id: NodeId) => nodes.find((n) => n.id === id),
      childrenOf: () => [],
      renderOrderNodes: () => nodes,
    };
    const deps = { scene, operands: { get: () => ['image'], set: vi.fn() }, view: { get: () => ({ scale: { x: 1, y: 1 } }) }, applyOps: vi.fn() } as never;
    expect(kneadAction.enabled!(deps)).not.toBe(true);
  });

  it('with nothing selected, pushes every path under the brush but locked and hidden ones', () => {
    const mk = (id: string) => ({ id: asNodeId(id), kind: 'mark', layer: 'main', pose: pathFromD('M0 0 H100 V100 H0 Z'), data: {}, parent: null });
    const nodes = [mk('free'), mk('locked'), mk('hidden')];
    const scene = {
      overrides: { read: () => undefined },
      get: (id: NodeId) => nodes.find((n) => n.id === id),
      childrenOf: () => [],
      renderOrderNodes: () => nodes,
      isLocked: (id: string) => id === 'locked',
      isHidden: (id: string) => id === 'hidden',
    };
    const deps = { scene, operands: { get: () => [], set: vi.fn() }, view: { get: () => ({ scale: { x: 1, y: 1 } }) }, applyOps: vi.fn() } as never;
    expect(kneadAction.enabled!(deps)).toBe(true);
    const handle = invoker.start(at(deps, 50, 0), { params: { radiusPx: 20, strength: 1 } });
    handle.onMove!(at(deps, 50, -10));
    expect(handle.previewIds!()).toEqual(['free']);
  });
});
