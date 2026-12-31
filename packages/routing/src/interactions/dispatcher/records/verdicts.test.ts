/** `resolveAll`'s verdicts say what the walk recorded, and ask nothing the walk did not. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import { BETWEEN_GESTURES } from '../../actions/betweenGestures';
import { buildToolOffhandBindings, heldKeySpec, TOOL_OFFHAND_ID } from '../../actions/toolOffhand';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from '../routes/matcher';
import { immediateAction, keyAEvent, makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const at = { x: 0, y: 0, clientX: 0, clientY: 0, ...MODS };
const carryEnter: InputEvent = { kind: 'carry', stage: 'enter', pointerId: 1, type: 'part', value: 1, ...at };
const hover: InputEvent = { kind: 'hover', ...at };
const live = () => vi.fn().mockReturnValue({ onEnd: vi.fn() });

const bound = (id: string, spec: Action['defaultBinding']): Action => ({ ...immediateAction(id, 'a'), defaultBinding: spec });
const verdicts = (event: InputEvent, actions: Action[], evaluateShadowed = false) =>
  createDispatcher().resolveAll(event, makeCtx({ actions: makeRegistry(actions) }), { evaluateShadowed })
    .map((c) => [c.actionId, c.verdict]);

describe('resolveAll and params thunks', () => {
  it('reads a reached one once, and one below the winner never', () => {
    const reached = vi.fn(() => ({ sides: 5 }));
    const below = vi.fn(() => ({ sides: 6 }));
    const thunked = (id: string, params: () => Record<string, unknown>): Action =>
      ({ ...immediateAction(id, 'a'), defaultBinding: [{ spec: { kind: 'key', key: 'a' }, opts: { params } }] });
    expect(verdicts(keyAEvent, [thunked('first', reached), thunked('second', below)]))
      .toEqual([['first', { kind: 'would-fire' }], ['second', { kind: 'shadowed' }]]);
    expect(reached).toHaveBeenCalledOnce();
    expect(below).not.toHaveBeenCalled();
  });
});

it('only checks the mode of a shadowed offhand binding when asked', () => {
  const spec = { ...heldKeySpec(' '), phase: BETWEEN_GESTURES };
  const bindings = buildToolOffhandBindings([{ toolId: 'pen', key: ' ', capabilities: ['scene.edit'] }]);
  const winner = ongoingAction('hold-space', [{ spec, opts: { views: ['main'] } }], live());
  const params = vi.fn(() => ({ toolId: 'pen', capabilities: ['scene.edit'] }));
  const offhand = ongoingAction(TOOL_OFFHAND_ID, [...bindings, {
    spec, opts: { id: 'offhand-thunk', params },
  }], live());
  const ctx = makeCtx({
    actions: makeRegistry([winner, offhand]),
    viewId: 'main',
    getRuleCtx: () => ({
      focused: true, selection: [], multiActive: false,
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      action: { kind: null, id: null }, hover: null, zoom: 1, mode: 'normal', allowedCapabilities: new Set(),
    }),
  });
  const event: InputEvent = { kind: 'keyHeld', key: ' ', phase: 'down', ...MODS };
  const dispatcher = createDispatcher();
  expect(dispatcher.resolveAll(event, ctx).map((c) => c.verdict))
    .toEqual([{ kind: 'would-fire' }, { kind: 'shadowed' }, { kind: 'shadowed' }]);
  expect(params).not.toHaveBeenCalled();
  const refused = vi.fn();
  const onKey = { ...offhand, defaultBinding: [{ spec: { kind: 'key' as const, key: 'a' }, opts: { params } }] };
  expect(dispatcher.handleInput(keyAEvent, { ...ctx, actions: makeRegistry([onKey]), refused })).toBe('unhandled');
  expect(refused).not.toHaveBeenCalled();
  expect(dispatcher.resolveAll(event, ctx, { evaluateShadowed: true }).map((c) => c.verdict))
    .toEqual([{ kind: 'would-fire' }, { kind: 'barred', reason: 'mode' }, { kind: 'barred', reason: 'mode' }]);
});

describe('a hover, which every binding that matches it hears', () => {
  const both = (): Action[] => [bound('highlight', { kind: 'hover' }), bound('readout', { kind: 'hover' })];

  it('is predicted to run each action it runs', () => {
    const actions = both();
    const ctx = makeCtx({ actions: makeRegistry(actions) });
    const d = createDispatcher();
    expect(d.handleInput(hover, ctx)).toBe('handled');
    for (const a of actions) expect((a.invoker as { run: unknown }).run).toHaveBeenCalledOnce();
    expect(d.resolveAll(hover, ctx).map((c) => c.verdict.kind)).toEqual(['would-fire', 'would-fire']);
    expect(d.resolveOnly(hover, ctx)?.actionId).toBe('highlight');
    const record = d.explain(hover, ctx);
    expect(record.fired).toBe('highlight');
    expect(record.ranked.map((c) => c.walk.kind)).toEqual(['would-fire', 'would-fire']);
  });
});

describe('an action whose invoker does not run on the input', () => {
  it('is not called shadowed when nothing won', () => {
    expect(verdicts(carryEnter, [bound('drop', { kind: 'carry' })]))
      .toEqual([['drop', { kind: 'cannot-run', reason: 'wrong-stage' }]]);
    expect(verdicts(hover, [ongoingAction('held', { kind: 'hover' }, live())]))
      .toEqual([['held', { kind: 'cannot-run', reason: 'misbound' }]]);
  });

  it('is told apart from an outranked one below the winner', () => {
    const place = ongoingAction('place', { kind: 'carry' }, live());
    expect(verdicts(carryEnter, [place, bound('drop', { kind: 'carry' })], true))
      .toEqual([['place', { kind: 'would-fire' }], ['drop', { kind: 'cannot-run', reason: 'wrong-stage' }]]);
  });

  it('is a step of its own in the record', () => {
    const ctx = makeCtx({ actions: makeRegistry([bound('drop', { kind: 'carry' })]) });
    expect(createDispatcher().explain(carryEnter, ctx).ranked.map((c) => c.walk.kind)).toEqual(['wrong-stage']);
  });
});
