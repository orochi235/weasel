/** What a gesture in flight takes, prediction gives to no binding, as a dispatch does. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const at = { x: 0, y: 0, clientX: 0, clientY: 0, pointerId: 1, ...MODS };
const carry = (stage: 'enter' | 'move' | 'drop' | 'leave'): InputEvent => ({ kind: 'carry', stage, type: 'part', value: 1, bodyTarget: 'empty', ...at });
const held = (phase: 'down' | 'up'): InputEvent => ({ kind: 'keyHeld', key: 'h', phase, ...MODS });
const down: InputEvent = { kind: 'pointerdown', ...at };
const touch = (more: object): InputEvent => ({ kind: 'multitouch', fingers: 2, ...MODS, ...more }) as InputEvent;
const pinch = touch({ centroid: { x: 0, y: 0 }, spread: 10 });

/** An event, what opens the gesture it continues, and whether bindings are asked with and without that gesture. */
const CASES: Array<[name: string, opener: InputEvent, event: InputEvent, askedLive: boolean, askedIdle: boolean]> = [
  ['a move', down, { kind: 'pointermove', ...at }, false, false],
  ['a release', down, { kind: 'pointerup', ...at }, false, false],
  ['a cancel', down, { kind: 'pointercancel', pointerId: 1, ...MODS }, false, false],
  ['a held key pressed again', held('down'), held('down'), false, true],
  ["a held key's release", held('down'), held('up'), false, false],
  ["a carry's move", carry('enter'), carry('move'), false, true],
  ["a carry's drop", carry('enter'), carry('drop'), false, true],
  ["a carry's leave", carry('enter'), carry('leave'), false, false],
  ["a multitouch's next step", pinch, pinch, false, true],
  ["a multitouch's end", pinch, touch({ end: 'commit' }), false, false],
];

function setup() {
  const start = vi.fn(() => ({ onMove: vi.fn(), onEnd: vi.fn() }));
  const run = vi.fn();
  const specs: Action['defaultBinding'] = [
    { kind: 'drag' }, { kind: 'keyHeld', key: 'h' }, { kind: 'carry', target: 'empty' }, { kind: 'multiTouch', fingers: 2 },
  ];
  const place: Action = { id: 'place', label: 'place', defaultBinding: { kind: 'carry' }, invoker: { timing: 'immediate', run } };
  const enabled = vi.fn(() => true as const);
  const ctx = makeCtx({ actions: makeRegistry([{ ...ongoingAction('follow', specs, start), enabled }, { ...place, enabled }]) });
  return { d: createDispatcher(), ctx, start, run, enabled };
}

describe('prediction beside a dispatch', () => {
  for (const [name, opener, event, askedLive, askedIdle] of CASES) {
    for (const [state, live, asked] of [['with its gesture in flight', true, askedLive], ['with none', false, askedIdle]] as const) {
      it(`agrees on ${name} ${state}`, () => {
        const { d, ctx, start, run, enabled } = setup();
        if (live) d.handleInput(opener, ctx);
        expect(d.inFlight().size).toBe(live ? 1 : 0);
        for (const spy of [start, run, enabled]) spy.mockClear();

        const only = d.resolveOnly(event, ctx);
        const all = d.resolveAll(event, ctx);
        const record = d.explain(event, ctx);
        expect(only !== null).toBe(asked);
        expect(all.length > 0).toBe(asked);
        if (!asked) expect(enabled).not.toHaveBeenCalled();

        expect(d.handleInput(event, ctx)).toBe(record.outcome);
        expect(start.mock.calls.length + run.mock.calls.length > 0).toBe(asked);
      });
    }
  }

  it('marks the walk skipped when a gesture in flight takes the input, and walked when none does', () => {
    const { d, ctx } = setup();
    expect(d.explain(held('down'), ctx).skipped).toBeUndefined();
    d.handleInput(held('down'), ctx);
    const record = d.explain(held('down'), ctx);
    expect(record).toMatchObject({ skipped: 'in-flight', ranked: [] });
  });

  it("agrees that a held key's release out of its binding's reach ends nothing", () => {
    const { d, ctx } = setup();
    d.handleInput(held('down'), ctx);
    const away = { ...ctx, keyReach: { held: false, over: true } };
    expect(d.explain(held('up'), away).outcome).toBe('unhandled');
    expect(d.handleInput(held('up'), away)).toBe('unhandled');
    expect(d.inFlight().size).toBe(1);
  });
});


it('predicts a new finger count after the gesture it would cancel', () => {
  const onEnd = vi.fn();
  const two = ongoingAction('two', { kind: 'multiTouch', fingers: 2 }, vi.fn(() => ({ onEnd })));
  const three = ongoingAction('three', {
    kind: 'multiTouch', fingers: 3, phase: [{ channel: '*', phase: 'initial' }],
  }, vi.fn(() => ({ onEnd: vi.fn() })));
  const ctx = makeCtx({ actions: makeRegistry([two, three]) });
  const d = createDispatcher();
  expect(d.handleInput(pinch, ctx)).toBe('handled');
  const next = touch({ fingers: 3, centroid: { x: 0, y: 0 }, spread: 10 });
  expect(d.resolveOnly(next, ctx)?.actionId).toBe('three');
  expect(d.resolveAll(next, ctx).map((row) => row.verdict.kind)).toEqual(['would-fire']);
  expect(d.explain(next, ctx).fired).toBe('three');
  expect(onEnd).not.toHaveBeenCalled();
  expect(d.handleInput(next, ctx)).toBe('handled');
  expect(onEnd).toHaveBeenCalledWith(expect.anything(), 'cancel');
});
