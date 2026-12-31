/** A held key's repeat is its binding's only within the binding's reach, as its press and its release are. */
import { expect, it, vi } from 'vitest';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const down: InputEvent = {
  kind: 'keyHeld', phase: 'down', key: 'h', code: 'KeyH', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
};
const FOCUSED = { held: true, over: false };
const OVER = { held: false, over: true };

it.each([
  ['a focused binding', undefined, FOCUSED, OVER],
  ['an over binding', { over: true }, OVER, FOCUSED],
])('%s takes a repeat that reaches it and leaves one that does not, starting nothing again', (_name, opts, covers, misses) => {
  const start = vi.fn(() => ({ onEnd }));
  const onEnd = vi.fn();
  const elsewhere = vi.fn(() => ({ onEnd: vi.fn() }));
  const spec = { kind: 'keyHeld', key: 'h' } as const;
  const d = createDispatcher();
  // An action within the other reach, which the held slot keeps from starting in its place.
  const actions = makeRegistry([
    ongoingAction('hold', [{ spec, ...(opts ? { opts } : {}) }], start),
    ongoingAction('elsewhere', [{ spec, ...(opts ? {} : { opts: { over: true } }) }], elsewhere),
  ]);
  const at = (keyReach: typeof FOCUSED) => makeCtx({ actions, keyReach });
  d.handleInput(down, at(covers));
  for (const [reach, outcome] of [[covers, 'handled'], [misses, 'unhandled']] as const) {
    expect(d.explain(down, at(reach))).toMatchObject({ outcome, fired: null });
    expect(d.resolveOnly(down, at(reach))).toBeNull();
    expect(d.resolveAll(down, at(reach))).toEqual([]);
    expect(d.handleInput(down, at(reach))).toBe(outcome);
  }
  expect(start).toHaveBeenCalledOnce();
  expect(elsewhere).not.toHaveBeenCalled();
  expect(onEnd).not.toHaveBeenCalled();
});

it.each([false, true])('takes a repeat inside a field only with inFields (%s)', (inFields) => {
  const onEnd = vi.fn();
  const start = vi.fn(() => ({ onEnd }));
  const event = { ...down, ctrlKey: true } as InputEvent;
  const actions = makeRegistry([ongoingAction('hold', [{
    spec: { kind: 'keyHeld', key: 'h', mods: { ctrl: true } }, opts: { inFields },
  }], start)]);
  const d = createDispatcher();
  const ctx = makeCtx({ actions });
  expect(d.handleInput(event, ctx)).toBe('handled');
  const field = { ...ctx, keyReach: { ...FOCUSED, field: true } };
  const outcome = inFields ? 'handled' : 'unhandled';
  expect(d.explain(event, field).outcome).toBe(outcome);
  expect(d.handleInput(event, field)).toBe(outcome);
  expect(start).toHaveBeenCalledOnce();
  d.handleInput({ ...event, kind: 'keyHeld', key: 'h', phase: 'up' }, ctx);
  expect(onEnd).toHaveBeenCalledOnce();
});
