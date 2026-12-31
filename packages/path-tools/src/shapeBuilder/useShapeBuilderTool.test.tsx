import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { PathDrawCommand } from '@weasel-js/renderer';
import {
  matchModifiers, reportRouteConflicts, type Action, type ActionDeps, type InvocationCtx, type OngoingHandle,
  type NodeId,
} from '@weasel-js/routing';
import { NodeOutlineError, type NodeOutline, type RenderLayer } from '@weasel-js/core';
import { rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';
import { useShapeBuilderTool } from './useShapeBuilderTool';
import { type BooleansAdapter } from '@weasel-js/editing';

const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const noMods = { shift: false, alt: false, meta: false, ctrl: false };

/** a (back) at 0..10, b in front at 5..15. */
function setup(ids: string[] = ['a', 'b'], opts: Parameters<typeof useShapeBuilderTool>[0] = {}, operandIds = ids) {
  const { result } = renderHook(() => useShapeBuilderTool(opts));
  const paths: Record<string, Path> = { a: rect(0, 0, 10, 10), b: rect(5, 0, 10, 10) };
  let n = 0;
  let z = 1;
  const createPathNode = vi.fn((path: Path, _op: string, sourceId: string) => ({ id: `made${n++}`, path, sourceId }));
  const applyOps = vi.fn();
  const adapter: BooleansAdapter = {
    ...rootsTree(['a', 'b']),
    getSelection: () => ids as NodeId[],
    getWorldPath: (id) => paths[id],
    compareZ: (x, y) => z * x.localeCompare(y),
    getNode: (id) => ({ id }),
    createPathNode,
    applyOps,
  };
  const deps = {
    booleansAdapter: adapter,
    operands: { get: () => operandIds, set: (next: string[]) => { operandIds = next; } },
    view: { get: () => VIEW, set: () => {} },
  } as unknown as ActionDeps;
  const actionOf = (id: string): Action => {
    const a = (result.current.actions ?? []).find((x) => x.id === id);
    if (!a) throw new Error(`${id} not declared on the tool`);
    return a;
  };
  const enabled = (id: string) => actionOf(id).enabled?.(deps) ?? true;
  const fire = (id: string, params?: Record<string, unknown>) => {
    const inv = actionOf(id).invoker;
    if (inv?.timing !== 'immediate') throw new Error(`${id} is not immediate`);
    inv.run(deps, params);
  };
  const at = (x: number, y: number, alt = false): InvocationCtx =>
    ({ world: { x, y }, modifiers: { ...noMods, alt }, deps } as InvocationCtx);
  /** Drag through `run`, holding Alt from the start when `alt`. */
  const drag = (run: [number, number][], alt = false): OngoingHandle => {
    const inv = actionOf('shapeBuilder').invoker;
    if (inv?.timing !== 'ongoing') throw new Error('shapeBuilder is not ongoing');
    const [first, ...rest] = run;
    const handle = inv.start(at(first![0], first![1], alt));
    for (const [x, y] of rest) handle.onMove?.(at(x, y, alt));
    return handle;
  };
  const painted = () =>
    ((result.current.overlay as RenderLayer<unknown>).draw(null, VIEW, { width: 100, height: 100, dpr: 1 }) as PathDrawCommand[])
      .map((c) => [c.fill?.paint, boundsOfPath(c.path).x, boundsOfPath(c.path).width]);
  const made = () => createPathNode.mock.calls.map(([path, op, src]) => [op, src, boundsOfPath(path).x, boundsOfPath(path).width]);
  const restack = () => { z = -z; };
  return { deps, actionOf, tool: () => result.current, enabled, fire, drag, painted, made, applyOps, restack, operands: () => operandIds };
}

describe('useShapeBuilderTool', () => {
  it('declares capabilities: [path.edit]', () => {
    expect(setup().tool().eligibility.capabilities).toEqual(['path.edit']);
  });

  it('shows the face under the pointer, red while Alt is held, and nothing off every face', () => {
    const s = setup();
    s.fire('shapeBuilder.showFace', { world: { x: 7, y: 5 }, mods: noMods });
    expect(s.painted()).toEqual([[expect.anything(), 5, 5]]);
    const plain = s.painted()[0]![0];
    s.fire('shapeBuilder.showFace', { world: { x: 7, y: 5 }, mods: { ...noMods, alt: true } });
    expect(s.painted()[0]![0]).not.toEqual(plain);
    s.fire('shapeBuilder.showFace', { world: { x: 40, y: 5 }, mods: noMods });
    expect(s.painted()).toEqual([]);
  });

  it('unites the faces a drag crosses and keeps the face it misses, as one undo step', () => {
    const s = setup();
    const handle = s.drag([[13, 5], [7, 5]]);
    expect(s.painted().map(([, x, w]) => [x, w])).toEqual([[10, 5], [5, 5]]);
    handle.onEnd?.(handleEndCtx(7, 5), 'commit');
    expect(s.made()).toEqual([['divide', 'a', 0, 5], ['union', 'b', 5, 10]]);
    expect(s.applyOps).toHaveBeenCalledTimes(1);
    expect(s.painted()).toEqual([]);
  });

  it('deletes the faces an Alt-drag crosses', () => {
    const s = setup();
    s.drag([[7, 5], [7, 8]], true).onEnd?.(handleEndCtx(7, 8, true), 'commit');
    expect(s.made()).toEqual([['divide', 'a', 0, 5], ['divide', 'b', 10, 5]]);
  });

  it('deletes on a plain drag and unites on an Alt-drag under mode delete', () => {
    const plain = setup(['a', 'b'], { mode: 'delete' });
    plain.drag([[7, 5], [7, 8]]).onEnd?.(handleEndCtx(7, 8), 'commit');
    expect(plain.made()).toEqual([['divide', 'a', 0, 5], ['divide', 'b', 10, 5]]);
    const alt = setup(['a', 'b'], { mode: 'delete' });
    alt.drag([[13, 5], [7, 5]], true).onEnd?.(handleEndCtx(7, 5, true), 'commit');
    expect(alt.made()).toEqual([['divide', 'a', 0, 5], ['union', 'b', 5, 10]]);
  });

  it('takes a face from the source on top when the stacking changed since it was shown', () => {
    const s = setup();
    s.fire('shapeBuilder.showFace', { world: { x: 7, y: 5 }, mods: noMods });
    s.restack();
    s.fire('shapeBuilder.takeFace', { press: { x: 7, y: 5 }, mods: noMods });
    expect(s.made()).toContainEqual(['union', 'a', 5, 5]);
  });

  it('cuts the operands a host supplies, not the selection', () => {
    const s = setup(['elsewhere'], {}, ['a', 'b']);
    expect(s.enabled('shapeBuilder.takeFace')).toBe(true);
    s.fire('shapeBuilder.takeFace', { press: { x: 7, y: 5 }, mods: noMods });
    expect(s.made()).toContainEqual(['union', 'b', 5, 5]);
  });

  it('leaves page structure among the operands out of the cut, and out of the count', () => {
    /** `s`'s deps over an adapter on which `pg` is a page holding a path round everything. */
    const withPage = (s: ReturnType<typeof setup>): ActionDeps => {
      const first = s.deps.booleansAdapter!;
      const booleansAdapter: BooleansAdapter = {
        ...first,
        getWorldPath: (id) => (id === 'pg' ? rect(-50, -50, 200, 200) : first.getWorldPath(id)),
        getNode: (id) => (id === 'pg' ? { id, page: {} } as { id: string } : { id }),
      };
      return { ...s.deps, booleansAdapter } as ActionDeps;
    };
    const s = setup(['a', 'b'], {}, ['a', 'b', 'pg']);
    const deps = withPage(s);
    const inv = s.actionOf('shapeBuilder.takeFace').invoker;
    if (inv?.timing !== 'immediate') throw new Error('takeFace is not immediate');
    inv.run(deps, { press: { x: 7, y: 5 }, mods: noMods });
    expect(s.applyOps).toHaveBeenCalledTimes(1);
    expect(s.made().map(([, src]) => src)).not.toContain('pg');
    const one = setup(['a'], {}, ['a', 'pg']);
    expect(one.actionOf('shapeBuilder').enabled!(withPage(one))).not.toBe(true);
  });

  describe('with b known only by its outline', () => {
    /** `s`'s deps over an adapter giving `b` no world path, only an outline whose path `outline` answers. */
    const outlined = (s: ReturnType<typeof setup>, outline: () => Path): ActionDeps => {
      const first = s.deps.booleansAdapter!;
      const booleansAdapter: BooleansAdapter = {
        ...first,
        getWorldPath: (id) => (id === 'b' ? undefined : first.getWorldPath(id)),
        getOutline: (id) => (id === 'b'
          ? { path: outline, parts: () => [{ path: outline(), fill: { paint: { kind: 'solid', color: '#000' } } }], load: async () => {} } as unknown as NodeOutline
          : undefined),
      };
      return { ...s.deps, booleansAdapter } as ActionDeps;
    };
    const hover = (s: ReturnType<typeof setup>, deps: ActionDeps, x: number) => {
      const inv = s.actionOf('shapeBuilder.showFace').invoker;
      if (inv?.timing !== 'immediate') throw new Error('showFace is not immediate');
      inv.run(deps, { world: { x, y: 5 }, mods: noMods });
    };

    it('cuts faces afresh when the outline moves with its parent between two hovers', () => {
      const s = setup();
      let b = rect(5, 0, 10, 10);
      const deps = outlined(s, () => b);
      hover(s, deps, 7);
      expect(s.painted().map(([, x, w]) => [x, w])).toEqual([[5, 5]]);
      b = rect(20, 0, 10, 10);
      hover(s, deps, 7);
      expect(s.painted().map(([, x, w]) => [x, w])).toEqual([[0, 10]]);
    });

    it('tries again once the font an outline waits on has landed', () => {
      const s = setup();
      let loaded = false;
      const deps = outlined(s, () => {
        if (!loaded) throw new NodeOutlineError('font loading', { summary: 'text', pending: true });
        return rect(5, 0, 10, 10);
      });
      hover(s, deps, 7);
      expect(s.painted()).toEqual([]);
      loaded = true;
      hover(s, deps, 7);
      expect(s.painted().map(([, x, w]) => [x, w])).toEqual([[5, 5]]);
    });
  });

  it('commits with the Alt state held at release', () => {
    const s = setup();
    s.drag([[13, 5], [7, 5]]).onEnd?.(handleEndCtx(7, 5, true), 'commit');
    expect(s.made()).toEqual([['divide', 'a', 0, 5]]);
  });

  it('takes the face the release lands on past the last move', () => {
    const s = setup();
    s.drag([[13, 5]]).onEnd?.(handleEndCtx(7, 5), 'commit');
    expect(s.made()).toEqual([['divide', 'a', 0, 5], ['union', 'b', 5, 10]]);
  });

  it('plans afresh when the same operands arrive through another adapter', () => {
    const s = setup();
    s.fire('shapeBuilder.showFace', { world: { x: 7, y: 5 }, mods: noMods });
    const first = s.deps.booleansAdapter!;
    const createPathNode = vi.fn((path: Path, _op: string, sourceId: string) => ({ id: 'other', path, sourceId }));
    const applyOps = vi.fn();
    const deps = { ...s.deps, booleansAdapter: { ...first, createPathNode, applyOps } } as ActionDeps;
    const inv = s.actionOf('shapeBuilder.takeFace').invoker;
    if (inv?.timing !== 'immediate') throw new Error('takeFace is not immediate');
    inv.run(deps, { press: { x: 7, y: 5 }, mods: noMods });
    expect(s.applyOps).not.toHaveBeenCalled();
    expect(applyOps).toHaveBeenCalledTimes(1);
  });

  it('commits nothing for a canceled drag', () => {
    const s = setup();
    s.drag([[13, 5], [2, 5]]).onEnd?.(handleEndCtx(2, 5), 'cancel');
    expect(s.applyOps).not.toHaveBeenCalled();
    expect(s.painted()).toEqual([]);
  });

  it('takes the one face a click lands on', () => {
    const s = setup();
    s.fire('shapeBuilder.takeFace', { press: { x: 2, y: 5 }, mods: { ...noMods, alt: true } });
    expect(s.made()).toEqual([['divide', 'b', 10, 5], ['divide', 'b', 5, 5]]);
  });

  it('declines its drag and click with fewer than two selected, so the drag marquee-selects', () => {
    const s = setup(['a']);
    expect(s.enabled('shapeBuilder')).not.toBe(true);
    expect(s.enabled('shapeBuilder.takeFace')).not.toBe(true);
    expect(s.tool().bindings!.map((b) => b.actionId)).toContain('areaSelect');
  });

  it('marquee-selects on an Alt-drag with fewer than two selected', () => {
    const s = setup(['a']);
    expect(s.enabled('shapeBuilder')).not.toBe(true);
    const alt = { altKey: true, ctrlKey: false, metaKey: false, shiftKey: false };
    const marquee = s.tool().bindings!.find((b) => b.actionId === 'areaSelect')!;
    expect(marquee.spec.kind).toBe('drag');
    const { mods } = marquee.spec as { mods?: Parameters<typeof matchModifiers>[1] };
    expect(matchModifiers(alt, mods)).toBe(true);
    expect(matchModifiers({ ...alt, shiftKey: true }, mods)).toBe(true);
  });

  it('clears what it shows when the tool is put down', () => {
    const s = setup();
    s.fire('shapeBuilder.showFace', { world: { x: 7, y: 5 }, mods: noMods });
    s.tool().onDeactivate?.();
    expect(s.painted()).toEqual([]);
  });

  it('reports no route conflicts for the drag declared ahead of the marquee', () => {
    const { result } = renderHook(() => useShapeBuilderTool());
    expect(reportRouteConflicts({ registry: [result.current] }, () => {})).toEqual([]);
  });
});

/** The release, at world `(x, y)`, with Alt held when `alt`. */
function handleEndCtx(x: number, y: number, alt = false): InvocationCtx {
  return { world: { x, y }, modifiers: { ...noMods, alt }, deps: {} } as InvocationCtx;
}
