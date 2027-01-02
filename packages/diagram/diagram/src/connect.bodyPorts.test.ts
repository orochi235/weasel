import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { createConnectAction } from './connect';
import type { DiagramNodeLike } from './trait';

interface Rect { x: number; y: number; width: number; height: number }

const node = (data: unknown, id: string): DiagramNodeLike => ({ id, kind: 'mark', data });
const box = (x: number) => ({ x, y: 0, width: 100, height: 40 }) as Rect;

function ctxAt(x: number, y: number): InvocationCtx {
  return {
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, shift: false, meta: false, ctrl: false }, deps: {},
    drag: { start: { x, y }, current: { x, y }, delta: { x: 0, y: 0 } },
  } as InvocationCtx;
}

function startAt(opts: Parameters<typeof createConnectAction<Rect>>[0], x: number, y: number) {
  const invoker = createConnectAction<Rect>({ ...opts, startFrom: 'body', bodies: true }).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  return invoker.start(ctxAt(x, y));
}

describe('a connect from or to a body with no port to show', () => {
  it('does not start from a body with no ports', () => {
    const participants = () => [
      { node: node({ diagram: { ports: [] } }, 'a'), pose: box(0) },
      { node: node({ diagram: {} }, 'b'), pose: box(300) },
    ];
    expect(startAt({ participants, commit: vi.fn() }, 50, 20)).toEqual({});
  });

  it('neither starts from nor lands on a body whose every port showsPort hides', () => {
    const participants = () => [
      { node: node({ diagram: {} }, 'a'), pose: box(0) },
      { node: node({ diagram: { ports: [{ id: 'w', at: { u: 0, v: 0.5 }, type: 'data' }] } }, 'b'), pose: box(300) },
    ];
    const showsPort = (p: { type?: string }) => p.type === 'data';
    expect(startAt({ participants, commit: vi.fn(), showsPort }, 50, 20)).toEqual({});
    const commit = vi.fn();
    const from = startAt({ participants, commit, showsPort }, 350, 20);
    expect(from).not.toEqual({});
    from.onEnd!(ctxAt(50, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('lands on the body under one it cannot land on', () => {
    // `c` lies over `b`'s right side; the release point is inside both, clear of every port's snap radius.
    const participants = () => [
      { node: node({ diagram: {} }, 'a'), pose: box(0) },
      { node: node({ diagram: {} }, 'b'), pose: box(300) },
      { node: node({ diagram: {} }, 'c'), pose: box(320) },
    ];
    const hidesC = (p: { nodeId: string }) => p.nodeId !== 'c';
    const notC = (_from: unknown, to: { nodeId: string }) => to.nodeId !== 'c';
    for (const opts of [{ showsPort: hidesC }, { canConnect: notC }]) {
      const commit = vi.fn();
      startAt({ participants, commit, ...opts }, 50, 20).onEnd!(ctxAt(340, 15), 'commit');
      expect(commit).toHaveBeenCalledTimes(1);
      expect(commit.mock.calls[0]![0].to).toMatchObject({ kind: 'body', nodeId: 'b' });
    }
  });
});
