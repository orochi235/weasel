/** Moves the sweep property test shrank to. */
import { afterEach, expect, it, vi } from 'vitest';
import type { InvocationCtx, OngoingInvoker } from '../actions/invoker';
import { createSweepAction, createSweepDrag, type SweepRun } from './sweep';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

/** A row of 10px cells from x = 0, swept along `xs`; how many hit tests each move took, and the cells entered. */
function sweepRow(xs: number[]): { entered: string[]; hits: number[] } {
  const host = document.createElement('div');
  const cells = ['a', 'b', 'c'].map((k) => { const el = document.createElement('span'); el.dataset.key = k; host.append(el); return el; });
  document.body.append(host);
  let hit = 0;
  document.elementFromPoint = (x: number) => {
    if (++hit > 100_000) throw new Error('runaway');
    return cells[Math.floor(x / 10)] ?? document.body;
  };
  const entered: string[] = [];
  const invoker = createSweepAction<string>({
    surface: () => host, keyOf: (el) => (el as HTMLElement).dataset.key,
    begin: () => ({ enter: (item) => { entered.push(item.key); } }),
  }).invoker as OngoingInvoker;
  const ctx = (x: number) => ({ world: { x, y: 0 }, modifiers: {}, deps: {}, drag: { start: { x: xs[0], y: 0 } } }) as unknown as InvocationCtx;
  const handle = invoker.start(ctx(xs[0]!));
  const hits: number[] = [];
  for (const x of xs.slice(1)) { hit = 0; handle.onMove?.(ctx(x)); hits.push(hit); }
  host.remove();
  return { entered, hits };
}

it('hit-tests a jump a long way off at a bounded number of points, and lands where it went', () => {
  const { entered, hits } = sweepRow([0, 1e12, 15]);
  expect(Math.max(...hits)).toBeLessThanOrEqual(4096);
  expect(entered.at(-1)).toBe('b');
});

function sweepRun(makeRun: (cancel: () => void) => SweepRun<number>, control: boolean) {
  const host = document.createElement('div');
  const cells = Array.from({ length: 5 }, () => host.appendChild(document.createElement('span')));
  document.elementFromPoint = (x: number) => cells[Math.floor(x / 10)] ?? null;
  const point = (x: number) => ({ x, y: 0 });
  const ctx = (x: number) => ({ world: point(x), modifiers: {}, deps: {} }) as InvocationCtx;
  let cancel = (): void => {};
  const opts = {
    surface: () => host,
    keyOf: (el: Element) => {
      const key = cells.findIndex((cell) => cell === el);
      return key < 0 ? undefined : key;
    },
    begin: () => makeRun(() => { cancel(); }),
  };
  if (control) {
    const handle = createSweepDrag(opts).begin({ at: point(0), element: cells[0]!, event: new PointerEvent('pointerdown') }, ctx(0))!;
    cancel = () => { handle.end('cancel', undefined, 'lost'); };
    return {
      move: (x: number) => { handle.move(point(x), ctx(x)); },
      release: (x: number) => { handle.end('commit', { at: point(x), moved: true, ctx: ctx(x) }, 'release'); },
    };
  }
  const handle = (createSweepAction(opts).invoker as OngoingInvoker).start(ctx(0));
  cancel = () => { handle.onEnd?.(ctx(0), 'cancel'); };
  return {
    move: (x: number) => { handle.onMove?.(ctx(x)); },
    release: (x: number) => { handle.onEnd?.(ctx(x), 'commit'); },
  };
}

it.each([
  { control: true, at: 0 },
  { control: true, at: 1 },
  { control: false, at: 1 },
])('stops sampling when an enter callback cancels at item $at (control=$control)', ({ control, at }) => {
  const entered: number[] = [];
  const end = vi.fn();
  const handle = sweepRun((cancel) => ({
    enter({ key }) {
      entered.push(key);
      if (key === at) cancel();
    },
    end,
  }), control);
  handle.move(39);
  expect(entered).toEqual(at === 0 ? [0] : [0, 1]);
  expect(end.mock.calls).toEqual([['cancel']]);
});

it.each([true, false])('finalizes when an enter callback throws on release (control=%s)', (control) => {
  const end = vi.fn();
  const handle = sweepRun(() => ({
    enter({ key }) {
      if (key === 1) throw new Error('release failed');
    },
    end,
  }), control);
  handle.move(1);
  expect(() => { handle.release(19); }).toThrow('release failed');
  expect(end.mock.calls).toEqual([['commit']]);
});
