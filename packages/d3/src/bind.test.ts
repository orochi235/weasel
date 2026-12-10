import { describe, expect, expectTypeOf, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { asNodeId, useScene } from '@weasel-js/core';
import { d3Bind } from './bind';
import type { D3Binding } from './types';

interface Datum {
  id: string;
  label: string;
  x: number;
}
interface Pose {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The node data type a binding maps payloads to. */
type PayloadOf<B> = B extends D3Binding<infer _D, infer _P, infer P, infer _M> ? P : never;

function setupScene() {
  const { result } = renderHook(() =>
    useScene<{ label: string }, 'graph', Pose>({
      systemLayers: [{ id: 'graph' }],
      initial: [],
    }),
  );
  return result;
}

describe('d3Bind — diff and op emission', () => {
  it('enter: data with no scene leaves emits one add per datum', () => {
    const scene = setupScene();
    const data: Datum[] = [
      { id: 'a', label: 'A', x: 10 },
      { id: 'b', label: 'B', x: 20 },
    ];
    act(() => {
      d3Bind(scene.current, data, { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(scene.current.nodes.size).toBe(2);
    expect(scene.current.get('a' as never)?.data).toEqual({ label: 'A' });
    expect(scene.current.get('b' as never)?.pose).toEqual({ x: 20, y: 0, width: 10, height: 10 });
  });

  it('update: re-binding with changed pose patches the existing leaf', () => {
    const scene = setupScene();
    act(() => {
      d3Bind(scene.current, [{ id: 'a', label: 'A', x: 10 }] as Datum[], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    act(() => {
      d3Bind(scene.current, [{ id: 'a', label: 'A', x: 99 }] as Datum[], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(scene.current.nodes.size).toBe(1);
    expect(scene.current.get('a' as never)?.pose.x).toBe(99);
  });

  it('exit: leaves absent from new data are removed', () => {
    const scene = setupScene();
    act(() => {
      d3Bind(
        scene.current,
        [{ id: 'a', label: 'A', x: 10 }, { id: 'b', label: 'B', x: 20 }] as Datum[],
        { key: (d) => d.id },
      )
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(scene.current.nodes.size).toBe(2);
    act(() => {
      d3Bind(scene.current, [{ id: 'b', label: 'B', x: 20 }] as Datum[], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(scene.current.nodes.size).toBe(1);
    expect(scene.current.get('a' as never)).toBeUndefined();
    expect(scene.current.get('b' as never)).toBeDefined();
  });

  it('mixed: enter + update + exit in one join is one undo entry', () => {
    const scene = setupScene();
    act(() => {
      d3Bind(
        scene.current,
        [{ id: 'a', label: 'A', x: 10 }, { id: 'b', label: 'B', x: 20 }] as Datum[],
        { key: (d) => d.id },
      )
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    // b stays (update), c is new (enter), a goes away (exit).
    act(() => {
      d3Bind(
        scene.current,
        [{ id: 'b', label: 'B!', x: 21 }, { id: 'c', label: 'C', x: 30 }] as Datum[],
        { key: (d) => d.id },
      )
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(scene.current.nodes.size).toBe(2);
    expect(scene.current.get('a' as never)).toBeUndefined();
    expect(scene.current.get('b' as never)?.pose.x).toBe(21);
    expect(scene.current.get('b' as never)?.data).toEqual({ label: 'B!' });
    expect(scene.current.get('c' as never)?.data).toEqual({ label: 'C' });

    // One undo step rewinds the whole second join (b restored, c gone, a back).
    act(() => {
      scene.current.undo();
    });
    expect(scene.current.nodes.size).toBe(2);
    expect(scene.current.get('a' as never)).toBeDefined();
    expect(scene.current.get('b' as never)?.pose.x).toBe(20);
    expect(scene.current.get('c' as never)).toBeUndefined();
  });

  it('respects custom layer option', () => {
    const { result } = renderHook(() =>
      useScene<{ label: string }, 'a' | 'b', Pose>({
        systemLayers: [{ id: 'a' }, { id: 'b' }],
        initial: [],
      }),
    );
    act(() => {
      d3Bind(result.current, [{ id: 'x', label: 'X', x: 5 }] as Datum[], {
        key: (d) => d.id,
        layer: 'b',
      })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(result.current.get('x' as never)?.layer).toBe('b');
  });

  it('throws when no pose() is set and data is non-empty', () => {
    const scene = setupScene();
    expect(() => {
      d3Bind(scene.current, [{ id: 'a', label: 'A', x: 10 }] as Datum[], { key: (d) => d.id })
        .payload((d) => ({ label: d.label }))
        .join();
    }).toThrow(/pose/);
  });

  it('throws on two data sharing a key, whether they enter or update', () => {
    const scene = setupScene();
    const twice: Datum[] = [
      { id: 'a', label: 'A', x: 1 },
      { id: 'a', label: 'A2', x: 2 },
    ];
    const join = () =>
      d3Bind(scene.current, twice, { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    expect(() => act(() => void join())).toThrow(/key "a".*0 and 1/);
    act(() => {
      d3Bind(scene.current, [twice[0]], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    expect(() => act(() => void join())).toThrow(/key "a".*0 and 1/);
    expect(scene.current.get('a' as never)?.pose.x).toBe(1);
  });
});

describe('d3Bind selection — filter / each', () => {
  it('returns merged selection (enter + update) in data order', () => {
    const scene = setupScene();
    const data: Datum[] = [
      { id: 'a', label: 'A', x: 10 },
      { id: 'b', label: 'B', x: 20 },
      { id: 'c', label: 'C', x: 30 },
    ];
    let sel: ReturnType<typeof binding.join>;
    const binding = d3Bind(scene.current, data, { key: (d) => d.id })
      .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
      .payload((d) => ({ label: d.label }));
    act(() => {
      sel = binding.join();
    });
    expect(sel!.ids).toEqual(['a', 'b', 'c']);
    expect(sel!.data).toEqual(data);
  });

  it('filter() narrows to matching data without re-mutating scene', () => {
    const scene = setupScene();
    let sel: ReturnType<typeof binding.join>;
    const binding = d3Bind(
      scene.current,
      [
        { id: 'a', label: 'A', x: 10 },
        { id: 'b', label: 'B', x: 20 },
        { id: 'c', label: 'C', x: 30 },
      ] as Datum[],
      { key: (d) => d.id },
    )
      .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
      .payload((d) => ({ label: d.label }));
    act(() => {
      sel = binding.join();
    });
    const filtered = sel!.filter((d) => d.x > 15);
    expect(filtered.ids).toEqual(['b', 'c']);
    expect(filtered.data.map((d) => d.id)).toEqual(['b', 'c']);
    // Scene state unchanged by filter.
    expect(scene.current.nodes.size).toBe(3);
  });

  it('each() walks the selection in order', () => {
    const scene = setupScene();
    const data: Datum[] = [
      { id: 'a', label: 'A', x: 10 },
      { id: 'b', label: 'B', x: 20 },
    ];
    let sel: ReturnType<typeof binding.join>;
    const binding = d3Bind(scene.current, data, { key: (d) => d.id })
      .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
      .payload((d) => ({ label: d.label }));
    act(() => {
      sel = binding.join();
    });
    const seen: Array<{ id: string; i: number }> = [];
    sel!.each((d, id, i) => seen.push({ id: d.id + ':' + id, i }));
    expect(seen).toEqual([
      { id: 'a:a', i: 0 },
      { id: 'b:b', i: 1 },
    ]);
  });

  it('transition() throws without an animator in D3BindOptions', () => {
    const scene = setupScene();
    let sel: ReturnType<typeof binding.join>;
    const binding = d3Bind(scene.current, [{ id: 'a', label: 'A', x: 10 }] as Datum[], {
      key: (d) => d.id,
    })
      .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
      .payload((d) => ({ label: d.label }));
    act(() => {
      sel = binding.join();
    });
    expect(() => sel!.transition()).toThrow(/animator/);
  });
});

describe('d3Bind — the diff is scoped to the target layer', () => {
  it('leaves another layer and containers on this one alone', () => {
    const { result } = renderHook(() =>
      useScene<{ label: string }, 'graph' | 'other', Pose>({
        systemLayers: [{ id: 'graph' }, { id: 'other' }],
        initial: [],
      }),
    );
    const scene = result.current;
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    act(() => {
      scene.add({ id: asNodeId('elsewhere'), kind: 'mark', layer: 'other', pose, data: { label: 'E' } });
      scene.add({ id: asNodeId('box'), kind: 'group', layer: 'graph', pose, data: { label: 'C' } });
      scene.add({ id: asNodeId('stale'), kind: 'mark', layer: 'graph', pose, data: { label: 'S' } });
    });

    act(() => {
      d3Bind(scene, [{ id: 'a', label: 'A', x: 0 }] as Datum[], { key: (d) => d.id, layer: 'graph' })
        .pose((d) => ({ x: d.x, y: 0, width: 10, height: 10 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });

    expect(scene.get(asNodeId('elsewhere'))).toBeDefined();
    expect(scene.get(asNodeId('box'))).toBeDefined();
    expect(scene.get(asNodeId('stale'))).toBeUndefined();
    expect(scene.get(asNodeId('a'))).toBeDefined();
  });
});

describe('d3Bind — typed data payload', () => {
  it("types .payload()'s return as the scene's node data", () => {
    const scene = setupScene();
    const binding = d3Bind(scene.current, [] as Datum[], { key: (d) => d.id });
    expectTypeOf<PayloadOf<typeof binding>>().toEqualTypeOf<{ label: string }>();
    expectTypeOf<Parameters<typeof binding.payload>[0]>().returns.toEqualTypeOf<{
      label: string;
    }>();
    // @ts-expect-error — `label` must be a string on this scene.
    binding.payload((d) => ({ label: d.x }));
    // @ts-expect-error — this scene's node data requires `label`.
    binding.payload(() => ({}));
  });

  it('carries the payload type through the builder chain', () => {
    const scene = setupScene();
    const chained = d3Bind(scene.current, [] as Datum[], { key: (d) => d.id })
      .pose((d) => ({ x: d.x, y: 0, width: 1, height: 1 }))
      .enterFrom(() => ({ x: 0, y: 0, width: 0, height: 0 }))
      .payload((d) => ({ label: d.label }));
    expectTypeOf(chained).toEqualTypeOf<D3Binding<Datum, Pose, { label: string }, true>>();
  });

  it('refuses .join() without .payload() where the scene\'s node data has a required field', () => {
    const scene = setupScene();
    const binding = d3Bind(scene.current, [] as Datum[], { key: (d) => d.id })
      .pose((d) => ({ x: d.x, y: 0, width: 1, height: 1 }));
    // @ts-expect-error — an entering leaf's data would be `{}`, with no `label`.
    act(() => void binding.join());
    act(() => void binding.payload((d) => ({ label: d.label })).join());
    const { result } = renderHook(() =>
      useScene<{ label?: string }, 'graph', Pose>({ systemLayers: [{ id: 'graph' }], initial: [] }),
    );
    act(() => void d3Bind(result.current, [] as Datum[], { key: (d) => d.id }).join());
  });

  it('writes the typed payload to entering and updating leaves', () => {
    const scene = setupScene();
    act(() => {
      d3Bind(scene.current, [{ id: 'a', label: 'A', x: 0 }] as Datum[], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 1, height: 1 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    act(() => {
      d3Bind(scene.current, [{ id: 'a', label: 'B', x: 0 }] as Datum[], { key: (d) => d.id })
        .pose((d) => ({ x: d.x, y: 0, width: 1, height: 1 }))
        .payload((d) => ({ label: d.label }))
        .join();
    });
    const data = scene.current.get(asNodeId('a'))?.data;
    expectTypeOf(data).toEqualTypeOf<{ label: string } | undefined>();
    expect(data).toEqual({ label: 'B' });
  });

  it('keeps accepting any record on a scene typed with unknown data', () => {
    const { result } = renderHook(() =>
      useScene<unknown, 'graph', Pose>({ systemLayers: [{ id: 'graph' }], initial: [] }),
    );
    const binding = d3Bind(result.current, [] as Datum[], { key: (d) => d.id });
    binding.payload((d) => ({ anything: d.x }));
    expectTypeOf(binding).toEqualTypeOf<D3Binding<Datum, Pose, unknown>>();
  });
});
