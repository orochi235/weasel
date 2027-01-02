import { describe, expect, it, vi } from 'vitest';
import { PATH_L, PATH_M, PATH_Z, PathBuilder, boundsOfPath, countPathAnchors, pathToAnchors, rectPath, type PolygonPath } from '@weasel-js/geom';
import type { ImmediateInvoker, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { tryParseColor } from '@weasel-js/paint';
import { ActionDisabledReason } from '@weasel-js/routing';
import type { Op } from '@weasel-js/core';
import { asNodeId, createScene, defaultCommitAdapter, type NodeId } from '@weasel-js/core';
import { simplifyPathAction, offsetPathAction } from './simplifyOffset';
import { createJoinPathsAction, joinPathsAction, snipAtCrossingsAction } from './cutJoin';

interface StubNode { id: NodeId; kind: 'mark'; layer: string; pose: unknown; data: unknown; parent: NodeId | null }

type Stored = { pose: unknown; data: unknown };

/** A scene whose nodes store their polygon as the pose, or as given, in the order given. */
function setup(paths: Record<string, PolygonPath | Stored>, selected: string[], extra: Record<string, unknown> = {}) {
  const nodes = new Map<string, StubNode>();
  for (const [id, path] of Object.entries(paths)) {
    const stored = 'kind' in path ? { pose: path, data: { tag: id, skin: [1], constraints: [{ kind: 'fixed', anchor: 0 }] } } : path;
    nodes.set(id, { id: asNodeId(id), kind: 'mark', layer: 'main', ...stored, parent: null });
  }
  let minted = 0;
  const scene = {
    overrides: { read: () => undefined },
    get: (id: NodeId) => nodes.get(id),
    childrenOf: () => [],
    isLocked: () => false,
    removalClosure: (ids: readonly NodeId[]) => ids,
    get roots() { return [...nodes.keys()].map(asNodeId); },
    mintId: () => asNodeId(`new-${++minted}`),
    applyBatch: vi.fn(),
  };
  let current = selected;
  const selection = { get: () => current, set: vi.fn((next: string[]) => { current = next; }) };
  const batches: Array<{ ops: Op[]; label: string }> = [];
  const applyOps = vi.fn((ops: Op[], label: string) => { batches.push({ ops, label }); });
  const deps = { scene, operands: selection, applyOps, ...extra } as unknown as InvocationCtx['deps'];
  return { deps, batches, operands: selection };
}

const ctx = (deps: InvocationCtx['deps'], params?: Record<string, unknown>): InvocationCtx => ({
  world: { x: 0, y: 0 },
  screen: { x: 0, y: 0 },
  modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  deps,
  ...(params ? { params } : {}),
});

const args = (op: Op) => op.args as { id?: string; to?: unknown; node?: StubNode; slot?: unknown };

function circle(n: number, r: number): PolygonPath {
  const b = new PathBuilder();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (i === 0) b.moveTo(r * Math.cos(a), r * Math.sin(a)); else b.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  return b.close().build();
}
const square = (s: number) => new PathBuilder().moveTo(0, 0).lineTo(s, 0).lineTo(s, s).lineTo(0, s).close().build();
const line = (x0: number, y0: number, x1: number, y1: number) => new PathBuilder().moveTo(x0, y0).lineTo(x1, y1).build();

describe('simplifyPathAction', () => {
  const ongoing = simplifyPathAction.invoker as OngoingInvoker;

  it('answers the same preview objects until the tolerance moves', () => {
    const { deps } = setup({ a: circle(120, 50) }, ['a']);
    const handle = ongoing.start(ctx(deps, { tolerance: 0.01 }), {});
    expect(handle.previewPose!('a')).toBe(handle.previewPose!('a'));
    expect(handle.previewData!('a')?.value).toBe(handle.previewData!('a')?.value);
  });

  it('previews the refit as the tolerance moves and commits once', () => {
    const { deps, batches } = setup({ a: circle(120, 50) }, ['a']);
    const handle = ongoing.start(ctx(deps, { tolerance: 0.01 }), {});
    const tight = pathToAnchors(handle.previewPose!('a') as PolygonPath).anchors[0].length;
    handle.onMove!(ctx(deps, { tolerance: 2 }));
    const loose = pathToAnchors(handle.previewPose!('a') as PolygonPath).anchors[0].length;
    expect(loose).toBeLessThan(tight);
    expect(batches).toHaveLength(0);
    handle.onEnd!(ctx(deps), 'commit');
    expect(batches).toHaveLength(1);
    expect(batches[0].label).toBe('Simplify');
    const [reshape, data] = batches[0].ops.map(args);
    expect(pathToAnchors(reshape.to as PolygonPath).anchors[0]).toHaveLength(loose);
    expect(data.to).toEqual({ tag: 'a' });
  });

  it('commits through the deps it started with, as a dispatcher-ended gesture carries none', () => {
    const { deps, batches } = setup({ a: circle(120, 50) }, ['a']);
    const handle = ongoing.start(ctx(deps, { tolerance: 2 }), {});
    handle.onEnd!(ctx({}), 'commit');
    expect(batches).toHaveLength(1);
  });

  it('commits nothing on cancel, and is disabled with no path selected', () => {
    const { deps, batches } = setup({ a: circle(60, 50) }, ['a']);
    const handle = ongoing.start(ctx(deps, { tolerance: 1 }), {});
    handle.onEnd!(ctx(deps), 'cancel');
    expect(batches).toHaveLength(0);
    expect(simplifyPathAction.enabled!(setup({ a: circle(60, 50) }, []).deps)).toBe(ActionDisabledReason.SelectionRequired);
  });
});

describe('offsetPathAction', () => {
  const ongoing = offsetPathAction.invoker as OngoingInvoker;

  it('adds a grown copy behind the source, keeping the source in view, and selects it', () => {
    const { deps, batches } = setup({ a: square(100), b: square(10) }, ['b']);
    const handle = ongoing.start(ctx(deps, { distance: 0 }), {});
    expect(handle.previewIds!()).toBeNull();
    expect(handle.previewHidesSource).toBe(false);
    handle.onMove!(ctx(deps, { distance: 5 }));
    expect([...handle.previewIds!()!]).toEqual(['b']);
    handle.onEnd!(ctx(deps), 'commit');
    const [insert] = batches[0].ops.map(args);
    expect(insert.node!.id).toBe('new-1');
    expect(insert.slot).toEqual({ index: 1 });
    expect(insert.node!.data).toEqual({ tag: 'b' });
    expect((batches[0].ops.at(-1)!.args as { to: readonly string[] }).to).toEqual(['new-1']);
  });

  it('offsets a rectangle stored as a rect path, the copy holding a polygon', () => {
    const rect = { pose: { x: 10, y: 10, width: 20, height: 20 }, data: { path: rectPath(0, 0, 20, 20) } };
    const { deps, batches } = setup({ a: rect }, ['a']);
    const handle = ongoing.start(ctx(deps, { distance: 5 }), {});
    handle.onEnd!(ctx(deps), 'commit');
    const copy = args(batches[0].ops[0]).node!;
    const path = (copy.data as { path: PolygonPath }).path;
    expect(path.kind).toBe('polygon');
    expect(copy.pose).toMatchObject({ x: 5, y: 5, width: 30, height: 30 });
    expect(boundsOfPath(path)).toMatchObject({ width: 30, height: 30 });
  });

  it('gives a copy of a mark whose pose is derived its own outline, deriving nothing', () => {
    const scene = createScene<{ path: PolygonPath }, 'main', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'main' }] });
    const at = { x: 10, y: 10, width: 20, height: 20 };
    const source = scene.add({ kind: 'mark', layer: 'main', pose: at, data: { path: rectPath(0, 0, 20, 20) as unknown as PolygonPath } });
    const derived = scene.add({
      kind: 'mark', layer: 'main', pose: at, data: { path: rectPath(0, 0, 20, 20) as unknown as PolygonPath },
      dependsOn: [source], derivePose: () => at,
    });
    let held: readonly NodeId[] = [derived];
    const adapter = defaultCommitAdapter(scene as never, { getSelection: () => held, setSelection: (next) => { held = [...next] as NodeId[]; } });
    const applyOps = vi.fn((ops: Op[], label: string) => scene.applyBatch(ops, label, adapter));
    const deps = { scene, operands: { get: () => held, set: (next: readonly NodeId[]) => { held = next; } }, applyOps } as unknown as InvocationCtx['deps'];
    const handle = ongoing.start(ctx(deps, { distance: 5 }), {});
    handle.onEnd!(ctx(deps), 'commit');
    const copy = scene.get(asNodeId(held[0]!))!;
    expect(copy.id).not.toBe(derived);
    expect(copy.derivePose).toBeUndefined();
    expect(copy.dependsOn).toBeUndefined();
    expect(copy.pose).toMatchObject({ x: 5, y: 5, width: 30, height: 30 });
  });

  it('puts a shrunk copy in front of its source', () => {
    const { deps, batches } = setup({ a: square(100) }, ['a']);
    const handle = ongoing.start(ctx(deps, { distance: -10 }), {});
    handle.onEnd!(ctx(deps), 'commit');
    expect(args(batches[0].ops[0]).slot).toEqual({ index: 1 });
  });
});

describe('snipAtCrossingsAction', () => {
  it('replaces each crossed path with its pieces and selects them', () => {
    const { deps, batches } = setup({ a: line(0, 0, 10, 10), b: line(0, 10, 10, 0) }, ['a', 'b']);
    (snipAtCrossingsAction.invoker as ImmediateInvoker).run(deps);
    const ops = batches[0].ops;
    expect(ops.map((o) => o.name)).toEqual(['insert', 'insert', 'insert', 'insert', 'delete', 'delete', 'setSelection']);
    expect((ops.at(-1)!.args as { to: readonly string[] }).to).toEqual(['new-1', 'new-2', 'new-3', 'new-4']);
  });

  it('needs two paths', () => {
    expect(snipAtCrossingsAction.enabled!(setup({ a: line(0, 0, 1, 1) }, ['a']).deps)).toBe(ActionDisabledReason.SelectionRequired);
  });

  it('is off for paths that do not cross', () => {
    const { deps } = setup({ a: line(0, 0, 10, 0), b: line(0, 5, 10, 5) }, ['a', 'b']);
    expect(snipAtCrossingsAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
    expect(snipAtCrossingsAction.enabled!(setup({ a: line(0, 0, 10, 10), b: line(0, 10, 10, 0) }, ['a', 'b']).deps)).toBe(true);
  });
});

describe('joinPathsAction', () => {
  const run = (deps: InvocationCtx['deps']) => (joinPathsAction.invoker as ImmediateInvoker).run(deps);

  it('joins two paths at their nearest ends into the first and deletes the second', () => {
    const { deps, batches } = setup({ a: line(0, 0, 10, 0), b: line(30, 0, 12, 0) }, ['a', 'b']);
    run(deps);
    const ops = batches[0].ops;
    expect(ops.map((o) => o.name)).toEqual(['transform', 'setData', 'delete', 'setSelection']);
    const joined = pathToAnchors(args(ops[0]).to as PolygonPath);
    expect(joined.anchors[0].map((a) => a.x)).toEqual([0, 10, 12, 30]);
    expect((ops.at(-1)!.args as { to: readonly string[] }).to).toEqual(['a']);
  });

  it('closes a lone open path', () => {
    const open = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    const { deps, batches } = setup({ a: open }, ['a']);
    run(deps);
    expect(pathToAnchors(args(batches[0].ops[0]).to as PolygonPath).closed).toEqual([true]);
  });

  it('has nothing to join on a closed path, three paths, or in path edit', () => {
    expect(joinPathsAction.enabled!(setup({ a: square(10) }, ['a']).deps)).toBe(ActionDisabledReason.NotApplicable);
    const three = setup({ a: line(0, 0, 1, 0), b: line(2, 0, 3, 0), c: line(4, 0, 5, 0) }, ['a', 'b', 'c']);
    expect(joinPathsAction.enabled!(three.deps)).toBe(ActionDisabledReason.NotApplicable);
    const editing = setup({ a: line(0, 0, 1, 0) }, ['a'], { editAnchors: { editingId: 'a' } });
    expect(joinPathsAction.enabled!(editing.deps)).toBe(ActionDisabledReason.NotApplicable);
  });
});

/** A closed triangle, then a line drawn from where its `Z` left the pen, (0,0) → (2,0), with no `M` of its own unless
 *  `explicit`, and an open line (100,0) → (2,0), first when `lineFirst`. */
function closeThenDraw(explicit: boolean, lineFirst: boolean): PolygonPath {
  const tri = [[PATH_M, 0, 0], [PATH_L, 10, 10], [PATH_L, 0, 10], [PATH_Z], ...(explicit ? [[PATH_M, 0, 0]] : []), [PATH_L, 2, 0]];
  const open = [[PATH_M, 100, 0], [PATH_L, 2, 0]];
  const all = lineFirst ? [...open, ...tri] : [...tri, ...open];
  return {
    kind: 'polygon', commands: new Uint8Array(all.map(([c]) => c!)), coords: new Float32Array(all.flatMap(([, ...xy]) => xy)),
    fillRule: 'nonzero',
  } as PolygonPath;
}

describe('Join of a subpath drawn on after a Z', () => {
  const run = (deps: InvocationCtx['deps']) => (joinPathsAction.invoker as ImmediateInvoker).run(deps);
  const widthsAfter = (explicit: boolean, lineFirst: boolean) => {
    // One width per anchor a command stores: the line drawn on starts at the triangle's first anchor, which an `M`
    // repeats.
    const start = { left: 1, right: 2 };
    const own = [start, 5, 5, ...(explicit ? [start] : []), { left: 3, right: 4 }];
    const line = [{ left: 7, right: 8 }, { left: 9, right: 10 }];
    const pose = closeThenDraw(explicit, lineFirst);
    const { deps, batches } = setup({ a: { pose, data: { stroke: { width: 2, vertexWidths: lineFirst ? [...line, ...own] : [...own, ...line] } } } }, ['a']);
    run(deps);
    return (args(batches[0].ops.find((o) => o.name === 'setData')!).to as { stroke: { vertexWidths: unknown[] } }).stroke.vertexWidths;
  };

  it('turns its widths as it would with an M, where a coincident end merges its only neighbor away', () => {
    const variants = [false, true].map((lineFirst) => {
      const implicit = widthsAfter(false, lineFirst);
      expect(implicit).toEqual(widthsAfter(true, lineFirst));
      return implicit;
    });
    expect(variants.flat()).toContainEqual({ left: 2, right: 1 });
  });
});

describe('Join of two paths, one with a subpath drawn on after a Z', () => {
  const run = (deps: InvocationCtx['deps']) => (joinPathsAction.invoker as ImmediateInvoker).run(deps);
  /** A closed triangle, then a line drawn from where its `Z` left the pen, (0,0) → (-10,0), with no `M` of its own
   *  unless `explicit`, which repeats the pen's anchor in each array. */
  const drawnOn = (explicit: boolean) => {
    const all = [[PATH_M, 0, 0], [PATH_L, 10, 10], [PATH_L, 0, 10], [PATH_Z], ...(explicit ? [[PATH_M, 0, 0]] : []), [PATH_L, -10, 0]];
    const pose = {
      kind: 'polygon', commands: new Uint8Array(all.map(([c]) => c!)), coords: new Float32Array(all.flatMap(([, ...xy]) => xy)),
      fillRule: 'nonzero',
    } as PolygonPath;
    const per = <T>(values: T[][]) => (explicit ? [...values.slice(0, 3), values[0]!, values[3]!] : values).flat();
    const rgba = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], [1, 1, 0, 1]];
    return {
      pose,
      data: {
        vertexColors: per([...rgba].reverse()), fill: { paint: { color: '#ffffff' } },
        stroke: { width: 2, paint: { color: '#ffffff' }, vertexWidths: per<number | { left: number; right: number }>([[1], [2], [3], [{ left: 4, right: 5 }]]), vertexColors: per(rgba) },
      },
    };
  };
  const other = {
    pose: line(-12, 0, -30, 0),
    data: {
      vertexColors: [0.5, 0.5, 0.5, 1, 0.2, 0.2, 0.2, 1], fill: { paint: { color: '#ffffff' } },
      stroke: { width: 2, paint: { color: '#ffffff' }, vertexWidths: [6, 7], vertexColors: [0, 1, 1, 1, 1, 0, 1, 1] },
    },
  };
  const joined = (paths: Record<string, Stored>) => {
    const { deps, batches } = setup(paths, ['a', 'b']);
    run(deps);
    const to = args(batches[0].ops.find((o) => o.name === 'setData')!).to as { vertexColors: number[]; stroke: { vertexWidths: unknown[]; vertexColors: number[] } };
    return { fill: to.vertexColors, widths: to.stroke.vertexWidths, stroke: to.stroke.vertexColors };
  };

  it('carries widths and both colors to the anchors they name, the drawn-on path kept', () => {
    const got = joined({ a: drawnOn(false), b: other });
    expect(got).toEqual(joined({ a: drawnOn(true), b: other }));
    expect(got.widths).toHaveLength(7);
  });

  it('carries widths and both colors to the anchors they name, the drawn-on path dropped', () => {
    const got = joined({ a: other, b: drawnOn(false) });
    expect(got).toEqual(joined({ a: other, b: drawnOn(true) }));
    expect(got.widths).toHaveLength(7);
  });
});

describe('createJoinPathsAction', () => {
  it('answers enabled from the params a run would get', () => {
    const options = vi.fn(() => ({}));
    const join = createJoinPathsAction({ id: 'join', label: 'Join' }, options);
    join.enabled!(setup({ a: line(0, 0, 10, 0), b: line(12, 0, 30, 0) }, ['a', 'b']).deps, undefined, undefined, { tension: 2 });
    expect(options).toHaveBeenCalledWith({ tension: 2 });
  });
});

describe('per-anchor stroke data on the pieces a command makes', () => {
  const tapered = (path: PolygonPath, vertexWidths: number[], vertexColors: number[]): Stored => ({
    pose: path, data: { stroke: { width: 2, vertexWidths, vertexColors } },
  });
  const strokeOf = (node: StubNode | undefined) =>
    (node!.data as { stroke: { width: number; vertexWidths?: unknown; vertexColors?: unknown } }).stroke;

  it('cuts a tapered stroke\'s widths and colors to each piece Cut at Crossings makes, blending at the cut', () => {
    const a = tapered(line(0, 0, 10, 0), [1, 3], [0, 0, 0, 1, 1, 1, 1, 1]);
    const { deps, batches } = setup({ a, b: line(5, -5, 5, 5) }, ['a', 'b']);
    (snipAtCrossingsAction.invoker as ImmediateInvoker).run(deps);
    const pieces = batches[0].ops.filter((o) => o.name === 'insert').map((o) => args(o).node!)
      .filter((n) => (n.data as { stroke?: unknown }).stroke !== undefined)
      .map(strokeOf);
    expect(pieces).toHaveLength(2);
    const byStart = pieces.sort((p, q) => (p.vertexWidths as number[])[0] - (q.vertexWidths as number[])[0]);
    expect(byStart[0].vertexWidths).toEqual([1, 2]);
    expect(byStart[1].vertexWidths).toEqual([2, 3]);
    expect(byStart[0].vertexColors).toEqual([0, 0, 0, 1, 0.5, 0.5, 0.5, 1]);
    expect(byStart[0].width).toBe(2);
  });

  it('blends a closed stroke\'s widths where a cut opens it, the closing edge included', () => {
    const a = tapered(square(10), [1, 2, 3, 4], []);
    const { deps, batches } = setup({ a, b: line(-5, 5, 15, 5) }, ['a', 'b']);
    (snipAtCrossingsAction.invoker as ImmediateInvoker).run(deps);
    const pieces = batches[0].ops.filter((o) => o.name === 'insert').map((o) => args(o).node!)
      .filter((n) => (n.data as { stroke?: unknown }).stroke !== undefined);
    const widths = pieces.map((n) => strokeOf(n).vertexWidths as number[]);
    pieces.forEach((n, i) => { expect(widths[i]).toHaveLength(countPathAnchors(n.pose as PolygonPath)); });
    expect(widths.flat().filter((w) => !Number.isInteger(w)).sort()).toEqual([2.5, 2.5, 2.5, 2.5]);
  });

  it('gives an offset copy no widths or colors, whose anchors are others even where there are as many', () => {
    const { deps, batches } = setup({ a: tapered(square(20), [1, 2, 3, 4], new Array(16).fill(1)) }, ['a']);
    const handle = (offsetPathAction.invoker as OngoingInvoker).start(ctx(deps, { distance: 3 }), {});
    const preview = handle.previewData!('a')?.value;
    handle.onEnd!(ctx(deps), 'commit');
    const copy = args(batches[0].ops[0]).node!;
    expect(countPathAnchors(copy.pose as PolygonPath)).toBe(4);
    expect(copy.data).toEqual({ stroke: { width: 2 } });
    expect(preview).toEqual(copy.data);
  });

  it('carries widths and colors to the anchors a simplified path keeps, in its preview and its commit', () => {
    const { deps, batches } = setup({ a: tapered(circle(120, 50), new Array(120).fill(3), new Array(480).fill(0.5)) }, ['a']);
    const handle = (simplifyPathAction.invoker as OngoingInvoker).start(ctx(deps, { tolerance: 2 }), {});
    const preview = (handle.previewData!('a')?.value as { stroke: { vertexWidths?: number[] } }).stroke;
    handle.onEnd!(ctx(deps), 'commit');
    const ops = batches[0].ops.map(args);
    const anchors = countPathAnchors(ops.find((x) => x.to && (x.to as PolygonPath).kind === 'polygon')!.to as PolygonPath);
    const stroke = (ops.find((x) => x.to && (x.to as { stroke?: unknown }).stroke)!.to as { stroke: { vertexWidths?: number[]; vertexColors?: number[] } }).stroke;
    expect(anchors).toBeLessThan(120);
    expect(stroke.vertexWidths).toEqual(new Array(anchors).fill(3));
    expect(stroke.vertexColors).toEqual(new Array(anchors * 4).fill(0.5));
    expect(preview.vertexWidths).toEqual(stroke.vertexWidths);
  });
});

describe('per-anchor stroke data through Join', () => {
  const run = (deps: InvocationCtx['deps']) => (joinPathsAction.invoker as ImmediateInvoker).run(deps);
  const joinedData = (batches: Array<{ ops: Op[] }>) =>
    args(batches[0].ops.find((o) => o.name === 'setData')!).to as {
      stroke: { width: number; vertexWidths?: unknown; vertexColors?: unknown };
    };

  it('carries both strokes\' widths and colors, reversing the one joined from its far end', () => {
    // a runs 0 → 10; b runs 30 → 10, so it joins end to end, reversed, its 10 merging into a's.
    const a = { pose: line(0, 0, 10, 0), data: { stroke: { width: 2, vertexWidths: [1, 3], vertexColors: [1, 0, 0, 1, 0, 1, 0, 1] } } };
    const b = { pose: line(30, 0, 10, 0), data: { stroke: { width: 2, vertexWidths: [{ left: 5, right: 6 }, 7], vertexColors: [0, 0, 1, 1, 1, 1, 1, 1] } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const stroke = joinedData(batches).stroke;
    expect(stroke.vertexWidths).toEqual([1, 3, { left: 6, right: 5 }]);
    expect(stroke.vertexColors).toEqual([1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1]);
  });

  it('fills a stroke with no widths or colors from its own width and paint', () => {
    const a = { pose: line(0, 0, 10, 0), data: { stroke: { width: 2, vertexWidths: [1, 3], paint: { color: '#ff0000' } } } };
    const b = { pose: line(12, 0, 30, 0), data: { stroke: { width: 4, paint: { color: '#0000ff' } } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const stroke = joinedData(batches).stroke;
    expect(stroke.vertexWidths).toEqual([1, 3, 4, 4]);
    expect(stroke.vertexColors).toBeUndefined();
  });

  it('fills a stroke that sets no width at the default width of 1, not the other path\'s', () => {
    const a = { pose: line(0, 0, 10, 0), data: { stroke: { width: 8, vertexWidths: [6, 10] } } };
    const b = { pose: line(12, 0, 30, 0), data: { stroke: { paint: { color: '#0000ff' } } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    expect(joinedData(batches).stroke.vertexWidths).toEqual([6, 10, 1, 1]);
  });

  /** Each anchor's color as the renderer shows it: its entry times the solid paint's color and opacity. */
  const shown = (colors: readonly number[], paint: { color: string; opacity?: number }) => {
    const [r, g, b, a] = tryParseColor(paint.color)!;
    const base = [r, g, b, a * (paint.opacity ?? 1)];
    return colors.map((v, i) => v * base[i % 4]!);
  };

  it('shows a path with no vertex colors in its solid fill, where the fills differ', () => {
    const a = { pose: line(0, 0, 10, 0), data: { vertexColors: [1, 0, 0, 1, 0, 1, 0, 1], fill: { paint: { color: '#ff0000' } } } };
    const b = { pose: line(12, 0, 30, 0), data: { fill: { paint: { kind: 'solid', color: '#0000ff' } } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const data = args(batches[0].ops.find((o) => o.name === 'setData')!).to as { vertexColors: number[]; fill: { paint: { color: string } } };
    expect(shown(data.vertexColors, data.fill.paint)).toEqual([
      ...shown([1, 0, 0, 1, 0, 1, 0, 1], { color: '#ff0000' }), ...shown([1, 1, 1, 1, 1, 1, 1, 1], { color: '#0000ff' }),
    ]);
  });

  it('keeps a stroke paint both paths share, filling the path with no colors with white', () => {
    const gray = { color: '#808080', opacity: 0.5 };
    const a = { pose: line(0, 0, 10, 0), data: { stroke: { width: 2, paint: gray, vertexColors: [1, 0, 0, 1, 1, 1, 1, 1] } } };
    const b = { pose: line(10, 0, 30, 0), data: { stroke: { width: 2, paint: { ...gray } } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const stroke = joinedData(batches).stroke as unknown as { paint: typeof gray; vertexColors: number[] };
    expect(stroke.paint).toEqual(gray);
    expect(shown(stroke.vertexColors, stroke.paint)).toEqual(shown([1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1], gray));
  });

  it('shows each path\'s own stroke colors over its own paint, where the paints differ', () => {
    const red = { color: '#ff0000' };
    const blue = { color: '#0000ff', opacity: 0.5 };
    const a = { pose: line(0, 0, 10, 0), data: { stroke: { width: 2, paint: red, vertexColors: [1, 1, 1, 1, 0.5, 0.5, 0.5, 1] } } };
    const b = { pose: line(12, 0, 30, 0), data: { stroke: { width: 2, paint: blue, vertexColors: [1, 1, 1, 0.5, 1, 1, 1, 1] } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const stroke = joinedData(batches).stroke as unknown as { paint: { color: string }; vertexColors: number[] };
    expect(shown(stroke.vertexColors, stroke.paint)).toEqual([
      ...shown([1, 1, 1, 1, 0.5, 0.5, 0.5, 1], red), ...shown([1, 1, 1, 0.5, 1, 1, 1, 1], blue),
    ]);
  });

  it('drops a channel the other path cannot fill while another channel joins', () => {
    const gradient = { kind: 'linear', stops: [] };
    const a = {
      pose: line(0, 0, 10, 0),
      data: { vertexColors: [1, 0, 0, 1, 0, 1, 0, 1], fill: { paint: { color: '#ff0000' } }, stroke: { width: 2, vertexWidths: [1, 3], vertexColors: [1, 0, 0, 1, 0, 1, 0, 1], paint: { color: '#ff0000' } } },
    };
    const b = { pose: line(12, 0, 30, 0), data: { fill: { paint: gradient }, stroke: { width: 4, paint: gradient } } };
    const { deps, batches } = setup({ a, b }, ['a', 'b']);
    run(deps);
    const data = joinedData(batches) as ReturnType<typeof joinedData> & { vertexColors?: unknown };
    expect(data.stroke.vertexWidths).toEqual([1, 3, 4, 4]);
    expect(data.stroke.vertexColors).toBeUndefined();
    expect(data.vertexColors).toBeUndefined();
  });
});

