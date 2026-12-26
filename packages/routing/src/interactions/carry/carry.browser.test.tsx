import { cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { ActionsProvider, useActionsRegistry, ActiveToolContextProvider, DepRegistryProvider, useGestureDispatcher } from '@weasel-js/routing/react';
import { startCarry, swallowNextClick } from '@weasel-js/routing';
import type { Action } from '../actions/action';
import s from './carry.browser.test.module.css';

// A carry holds the press captured to its source, which jsdom only records:
// here the browser retargets every move to the source, so the canvas's own
// pointer listeners hear nothing and the carry still reaches its bindings.

afterEach(cleanup);
beforeEach(async () => {
  await page.viewport(800, 600);
});

function Surface({ actions, onPointerMove }: { actions: Action[]; onPointerMove?: () => void }) {
  const registry = useActionsRegistry();
  const ref = useRef<HTMLDivElement | null>(null);
  for (const a of actions) registry?.register(a);
  useGestureDispatcher({
    canvasRef: ref,
    actions: registry!,
    entriesById: new Map(),
    clientToWorld: (x, y) => {
      const r = ref.current!.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    },
  });
  return <div ref={ref} data-testid="surface" className={s.surface} onPointerMove={onPointerMove} />;
}

function Source({ onEnd }: { onEnd?: (r: { taken: boolean }) => void }) {
  return (
    <button
      type="button"
      className={s.source}
      onPointerDown={(e) => {
        startCarry(e.currentTarget, e, { type: 'test/part', value: 'a' }, { onEnd });
      }}
    >
      part
    </button>
  );
}

function setup(ui: React.ReactNode) {
  render(
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>{ui}</ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>,
  );
}

const immediate = (id: string, run: (p: unknown) => void, binding: Action['defaultBinding']): Action => ({
  id, label: id, defaultBinding: binding, invoker: { timing: 'immediate', run: (_d, p) => run(p) },
});

it('a release over the surface reaches its carry binding while no move reaches the surface itself', async () => {
  const dropped = vi.fn();
  const moved = vi.fn();
  const onEnd = vi.fn();
  setup(
    <>
      <Source onEnd={onEnd} />
      <Surface actions={[immediate('place', dropped, { kind: 'carry' })]} onPointerMove={moved} />
    </>,
  );
  await userEvent.dragAndDrop(screen.getByRole('button', { name: 'part' }), screen.getByTestId('surface'), {
    targetPosition: { x: 40, y: 60 },
  });
  expect(dropped).toHaveBeenCalledOnce();
  expect(dropped.mock.calls[0]![0]).toMatchObject({ world: { x: 40, y: 60 }, carry: { type: 'test/part', value: 'a' } });
  expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ taken: true }));
  expect(moved).not.toHaveBeenCalled();
});

it('a surface covered by another element at the release point does not take it', async () => {
  const dropped = vi.fn();
  setup(
    <>
      <Source />
      <Surface actions={[immediate('place', dropped, { kind: 'carry' })]} />
      <div data-testid="cover" className={s.cover} />
    </>,
  );
  await userEvent.dragAndDrop(screen.getByRole('button', { name: 'part' }), screen.getByTestId('cover'));
  expect(dropped).not.toHaveBeenCalled();
});

/** A source carrying with a 4px slop, as a palette's button does: a release past the slop swallows its click. */
function SlopSource({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className={s.source}
      onClick={onClick}
      onPointerDown={(e) => {
        const from = { x: e.clientX, y: e.clientY };
        startCarry(e.currentTarget, e, { type: 'test/part', value: 'a' }, {
          onEnd: ({ event }) => {
            if (Math.hypot(event.clientX - from.x, event.clientY - from.y) >= 4) swallowNextClick(window);
          },
        }, { slop: 4 });
      }}
    >
      part
    </button>
  );
}

// The source is 80 by 30 at (20, 20): its right edge is at x = 100.
it.each([
  ['a release within the slop outside the button does not click it', [98, 35], [102, 35], 0],
  ['a release within the slop inside the button clicks it', [60, 35], [62, 35], 1],
  ['a release past the slop has its click swallowed', [60, 35], [60, 80], 0],
] as const)('%s', async (_name, down, up, clicks) => {
  const onClick = vi.fn();
  setup(<SlopSource onClick={onClick} />);
  await commands.pointer([{ to: [down[0], down[1]] }, { down: true }, { to: [up[0], up[1]] }, { up: true }]);
  // A click comes in the release's task; one frame is past it.
  await new Promise((done) => requestAnimationFrame(done));
  expect(onClick).toHaveBeenCalledTimes(clicks);
  await commands.pointer([{ to: [790, 590] }]);
});

/** A source whose carry is a click until the pointer moves 6 pixels, counting the clicks it gets and the releases
 *  that reach it. Its box is (20, 20) to (100, 50). */
function CountingSlopSource({ onClick, onUp, onEnd }: { onClick: () => void; onUp: () => void; onEnd: (r: { taken: boolean }) => void }) {
  return (
    <button
      type="button"
      className={s.source}
      onClick={onClick}
      onPointerUp={onUp}
      onPointerDown={(e) => {
        startCarry(e.currentTarget, e, { type: 'test/part', value: 'a' }, { onEnd }, { slop: 6 });
      }}
    >
      slop
    </button>
  );
}

it.each<[string, [number, number], [number, number], number]>([
  ['on the source short of the slop clicks it', [60, 35], [62, 35], 1],
  ['off the source short of the slop clicks nothing', [97, 35], [102, 35], 0],
])('a release %s, as the browser would with no carry', async (_, down, up, clicks) => {
  const onClick = vi.fn();
  const onEnd = vi.fn();
  setup(<CountingSlopSource onClick={onClick} onUp={() => {}} onEnd={onEnd} />);
  await commands.pointer([{ to: down }, { down: true }, { to: up }, { up: true }]);
  await commands.parkMouse();
  expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ taken: false }));
  expect(onClick).toHaveBeenCalledTimes(clicks);
});

it('captures the pointer once it passes the slop, so its release goes to the source', async () => {
  const onUp = vi.fn();
  const onEnd = vi.fn();
  setup(<CountingSlopSource onClick={() => {}} onUp={onUp} onEnd={onEnd} />);
  await commands.pointer([{ to: [60, 35] }, { down: true }, { to: [60, 60] }, { to: [60, 90] }, { up: true }]);
  await commands.parkMouse();
  expect(onEnd).toHaveBeenCalledOnce();
  expect(onUp).toHaveBeenCalledOnce();
});
