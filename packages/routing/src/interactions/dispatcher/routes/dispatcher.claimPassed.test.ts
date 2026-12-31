/** An exclusive claim whose own binding answers `'pass'` gives the input up to the bindings it barred. */
import { describe, expect, it, vi } from 'vitest';
import { hitPredicate } from '@weasel-js/gestures';
import { createDispatcher, createDispatchTrace } from '../dispatcher';
import type { InputEvent } from './matcher';
import type { DispatchRecord } from '../records/dispatchRecord';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';
import type { Action } from '../../actions/action';
import type { Contribution } from '../../../contributions/types';
import { createKeymapStack } from '../../../keymaps/keymapStack';

const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const owner = 'chrome';
const onChrome = { kindOf: hitPredicate((h: unknown) => (h as { owner?: string } | null)?.owner === owner) };
const affordance = { kind: `layer:${owner}`, owner, strength: 'exclusive' };
const at = { x: 0, y: 0, clientX: 0, clientY: 0, ...mods, affordance };
const wheel = { kind: 'wheel', deltaX: 5, deltaY: 0, ...at } as unknown as InputEvent;

/** An action that logs its run, and answers `said`. */
function act(log: string[], id: string, said?: 'pass', spec?: Action['defaultBinding']): Action {
  return {
    id, label: id, ...(spec ? { defaultBinding: spec } : {}),
    invoker: { timing: 'immediate', run: () => { log.push(id); return said; } },
  };
}

const tool = (id: string, actionId: string): Contribution<never> => ({
  id, eligibility: { focus: true }, bindings: [{ spec: { kind: 'wheel' }, actionId }],
});

describe('an exclusive claim passed on', () => {
  it('walks every admitted binding, then the barred ones by tier', () => {
    const log: string[] = [];
    const ctx = makeCtx({
      actions: makeRegistry([
        act(log, 'pan', undefined, { kind: 'wheel' }), act(log, 'step', 'pass'),
        act(log, 'scroll', 'pass', { kind: 'wheel', target: onChrome }), act(log, 'scroll2', 'pass', { kind: 'wheel', target: onChrome }),
      ]),
      activeToolId: 'brush', entriesById: new Map([['brush', tool('brush', 'step')]]),
    });
    expect(createDispatcher().handleInput(wheel, ctx)).toBe('handled');
    expect(log).toEqual(['scroll', 'scroll2', 'step', 'pan']);
  });

  it('keeps the barred ones, an active tool included, from an input the claim takes', () => {
    const log: string[] = [];
    const ctx = makeCtx({
      actions: makeRegistry([act(log, 'step'), act(log, 'scroll', undefined, { kind: 'wheel', target: onChrome })]),
      activeToolId: 'brush', entriesById: new Map([['brush', tool('brush', 'step')]]),
    });
    expect(createDispatcher().handleInput(wheel, ctx)).toBe('handled');
    expect(log).toEqual(['scroll']);
  });

  it('is unhandled, with no dead claim said, when no barred binding takes it either', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log: string[] = [];
    const ctx = makeCtx({ actions: makeRegistry([act(log, 'scroll', 'pass', { kind: 'wheel', target: onChrome })]) });
    expect(createDispatcher().handleInput(wheel, ctx)).toBe('unhandled');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stands when the binding it admitted refuses, or starts nothing', () => {
    const log: string[] = [];
    const refused: Action = { ...act(log, 'scroll', undefined, { kind: 'wheel', target: onChrome }), enabled: () => 'off' };
    const refusing = makeCtx({ actions: makeRegistry([refused, act(log, 'pan', undefined, { kind: 'wheel' })]) });
    expect(createDispatcher().handleInput(wheel, refusing)).toBe('unhandled');

    const start = vi.fn(() => ({ onMove: vi.fn() }));
    const press = { kind: 'pointerdown', pointerId: 1, ...at } as unknown as InputEvent;
    const empty = makeCtx({
      actions: makeRegistry([ongoingAction('grab', { kind: 'drag', target: onChrome }), ongoingAction('marquee', { kind: 'drag' }, start)]),
    });
    expect(createDispatcher().handleInput(press, empty)).toBe('unhandled');
    expect(start).not.toHaveBeenCalled();
    expect(log).toEqual([]);
  });

  it('goes to the open keymap ahead of the bindings outside it, after the claim has passed', () => {
    const log: string[] = [];
    const run = (inKeymap?: 'pass') => {
      log.length = 0;
      const stack = createKeymapStack();
      stack.push('loupe', 'Loupe');
      const keymap: Contribution<never> = {
        id: 'loupe', eligibility: { keymap: true }, bindings: [{ spec: { kind: 'wheel' }, actionId: 'zoomLens' }],
      };
      const ctx = makeCtx({
        actions: makeRegistry([
          act(log, 'pan', undefined, { kind: 'wheel' }), act(log, 'zoomLens', inKeymap),
          act(log, 'scroll', 'pass', { kind: 'wheel', target: onChrome }),
        ]),
        entriesById: new Map([['loupe', keymap]]), keymaps: stack,
      });
      return stack.batch(() => createDispatcher().handleInput(wheel, ctx));
    };
    expect(run()).toBe('handled');
    expect(log).toEqual(['scroll', 'zoomLens']);
    expect(run('pass')).toBe('handled');
    expect(log).toEqual(['scroll', 'zoomLens', 'pan']);
  });

  it('records the barred binding as dropped by the claim, then as ranked and fired without it', () => {
    const log: string[] = [];
    const trace = createDispatchTrace(50, true);
    const ctx = makeCtx({
      actions: makeRegistry([act(log, 'pan', undefined, { kind: 'wheel' }), act(log, 'scroll', 'pass', { kind: 'wheel', target: onChrome })]),
      trace,
    });
    createDispatcher().handleInput(wheel, ctx);
    const record = trace.since(0).entries.find((e) => e.kind === 'dispatch') as DispatchRecord;
    expect(record).toMatchObject({ passes: ['all', 'all-unclaimed'], fired: 'pan', outcome: 'handled' });
    expect(record.matched.map((c) => c.actionId).sort()).toEqual(['pan', 'scroll']);
    expect(record.dropped).toMatchObject([{ candidate: { actionId: 'pan' }, filter: 'claim', pass: 'all', owner }]);
    expect(record.ranked.map((r) => [r.candidate.actionId, r.pass, r.walk.kind]))
      .toEqual([['scroll', 'all', 'empty-handle'], ['pan', 'all-unclaimed', 'fired']]);
  });
});
