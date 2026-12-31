/**
 * Scope is the outermost sort key, so an active-scope binding as vague as
 * `{ kind: 'drag' }` beats an ambient-scope binding that names its target
 * precisely. That is why a HUD window wouldn't drag while `rect` was active.
 * An exclusive claim reverses it: only bindings that consult the affordance
 * are candidates at all.
 */
import { describe, expect, it, vi } from 'vitest';
import { matchSorted, targetConsultsAffordance, type ScopedBinding } from './matcher';
import { isBody, isEmpty, isResizeHandle, isSelectedBody, isUnselectedBody } from './predicates';
import type { AffordanceHit } from '../../actions/invoker';
import type { InputEvent } from '@weasel-js/gestures';
import { hitPredicate, bodyPredicate } from '@weasel-js/gestures';

const vagueActive: ScopedBinding = {
  binding: { spec: { kind: 'drag' }, actionId: 'insert' },
  scope: 'active',
  ownerId: 'rect',
};

const namedAmbient: ScopedBinding = {
  binding: {
    spec: {
      kind: 'drag',
      target: { kindOf: hitPredicate((h: unknown) => (h as { owner?: string })?.owner === 'weasel-hud') },
    },
    actionId: 'hud.drag',
  },
  scope: 'ambient',
  ownerId: 'weasel-hud',
};

function dragOn(affordance: unknown): InputEvent {
  return {
    kind: 'pointerdown', x: 0, y: 0, clientX: 0, clientY: 0,
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    affordance,
  } as unknown as InputEvent;
}

const BINDINGS = [vagueActive, namedAmbient];

describe('exclusive claims outrank the scope tier', () => {
  it('lets an exclusive claim reach its owner past a vague active binding', () => {
    const hit = { kind: 'layer:weasel-hud', owner: 'weasel-hud', strength: 'exclusive' };
    const sorted = matchSorted(dragOn(hit), BINDINGS, false);
    expect(sorted.map(m => m.binding.actionId)).toEqual(['hud.drag']);
  });

  it('leaves shared claims on today’s scope ordering', () => {
    const hit = { kind: 'handle:top-left', owner: 'corner-resize', strength: 'shared' };
    const sorted = matchSorted(dragOn(hit), BINDINGS, false);
    expect(sorted[0]?.binding.actionId).toBe('insert');
  });

  it('does not bar a middle drag: the claim is on the primary press', () => {
    const pan: ScopedBinding = { binding: { spec: { kind: 'drag', button: 'middle' }, actionId: 'pan' }, scope: 'ambient', ownerId: 'view' };
    const hit = { kind: 'layer:weasel-hud', owner: 'weasel-hud', strength: 'exclusive' };
    const e = { ...dragOn(hit), pointerButton: 'middle' } as unknown as InputEvent;
    expect(matchSorted(e, [...BINDINGS, pan], false).map(m => m.binding.actionId)).toEqual(['pan']);
  });

  it('leaves unclaimed presses on today’s scope ordering', () => {
    const sorted = matchSorted(dragOn(undefined), BINDINGS, false);
    expect(sorted[0]?.binding.actionId).toBe('insert');
  });

  it('drops a body-only target from contention under an exclusive claim', () => {
    // `target: 'empty'` reads bodyTarget and never sees the affordance, so a
    // marquee must not win a press on chrome floating over empty canvas.
    const bodyOnly: ScopedBinding = {
      binding: { spec: { kind: 'drag', target: 'empty' }, actionId: 'areaSelect' },
      scope: 'active',
      ownerId: 'select',
    };
    const e = { ...dragOn({ kind: 'layer:weasel-hud', owner: 'weasel-hud', strength: 'exclusive' }), bodyTarget: 'empty' } as unknown as InputEvent;
    const sorted = matchSorted(e, [bodyOnly, namedAmbient], false);
    expect(sorted.map(m => m.binding.actionId)).toEqual(['hud.drag']);
  });

  it('admits the `affordance:<kind>` string form, not just predicates', () => {
    const namedByString: ScopedBinding = {
      binding: { spec: { kind: 'drag', target: 'affordance:layer:weasel-hud' }, actionId: 'hud.drag' },
      scope: 'ambient',
      ownerId: 'weasel-hud',
    };
    const hit = { kind: 'layer:weasel-hud', owner: 'weasel-hud', strength: 'exclusive' };
    const sorted = matchSorted(dragOn(hit), [vagueActive, namedByString], false);
    expect(sorted.map(m => m.binding.actionId)).toEqual(['hud.drag']);
  });

  it('keeps scope ordering among the survivors', () => {
    // Ambient is listed first, so registration order would put it first; scope
    // ordering inside the filtered set is what makes the active binding win.
    const activeConsulting: ScopedBinding = {
      binding: { spec: { kind: 'drag', target: 'affordance:layer:weasel-hud' }, actionId: 'tool.onHud' },
      scope: 'active',
      ownerId: 'rect',
    };
    const hit = { kind: 'layer:weasel-hud', owner: 'weasel-hud', strength: 'exclusive' };
    const sorted = matchSorted(dragOn(hit), [namedAmbient, activeConsulting], false);
    expect(sorted.map(m => m.binding.actionId)).toEqual(['tool.onHud', 'hud.drag']);
  });

  it('returns nothing when no binding consults the affordance', () => {
    const hit = { kind: 'layer:no-taker', owner: 'no-taker', strength: 'exclusive' };
    expect(matchSorted(dragOn(hit), [vagueActive], false, undefined, () => {})).toEqual([]);
  });
});

describe('an exclusive claim no binding can receive warns in dev', () => {
  it('names the owner, once per owner', () => {
    const warn = vi.fn();
    const hit = { kind: 'layer:silent-widget', owner: 'silent-widget', strength: 'exclusive' };
    matchSorted(dragOn(hit), [vagueActive], false, undefined, warn);
    matchSorted(dragOn(hit), [vagueActive], false, undefined, warn);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('exclusive claim by "silent-widget"');
  });

  it('keeps only the latest owners it warned of, so owners minted per instance cannot grow it without end', () => {
    const warn = vi.fn();
    const claim = (owner: string) => dragOn({ kind: `layer:${owner}`, owner, strength: 'exclusive' });
    for (let i = 0; i < 300; i++) matchSorted(claim(`minted-${i}`), [vagueActive], false, undefined, warn);
    expect(warn).toHaveBeenCalledTimes(300);
    matchSorted(claim('minted-0'), [vagueActive], false, undefined, warn);
    expect(warn).toHaveBeenCalledTimes(301);
  });

  it('stays silent for a shared claim', () => {
    const warn = vi.fn();
    const hit = { kind: 'layer:quiet-widget', owner: 'quiet-widget', strength: 'shared' };
    matchSorted(dragOn(hit), [vagueActive], false, undefined, warn);
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent when there were no bindings to begin with', () => {
    const warn = vi.fn();
    const hit = { kind: 'layer:empty-set', owner: 'empty-set', strength: 'exclusive' };
    matchSorted(dragOn(hit), [], false, undefined, warn);
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent on the eager press stage, which the press’s drag or click dispatches again', () => {
    // A claim owner binding only click and drag matches nothing at the
    // press stage, but the press is not dropped: it settles later.
    const ownClick: ScopedBinding = {
      binding: { spec: { kind: 'click', target: 'affordance:layer:press-only' }, actionId: 'own.click' },
      scope: 'ambient',
      ownerId: 'press-only',
    };
    const warn = vi.fn();
    const hit = { kind: 'layer:press-only', owner: 'press-only', strength: 'exclusive' };
    const press = { ...dragOn(hit), stage: 'press' } as unknown as InputEvent;
    expect(matchSorted(press, [vagueActive, ownClick], false, undefined, warn)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns even when a binding declares a kindOf target, if that target rejects the claim', () => {
    // The old guard checked "does any binding declare a target that consults
    // the affordance" — a syntactic question a `kindOf` predicate always
    // answers yes to, even when it goes on to reject this particular hit.
    // A near-miss like this used to read as handled; it must not.
    const nearMiss: ScopedBinding = {
      binding: { spec: { kind: 'drag', target: { kindOf: hitPredicate(() => false) } }, actionId: 'never' },
      scope: 'active',
      ownerId: 'some-tool',
    };
    const warn = vi.fn();
    const hit = { kind: 'layer:almost-taken', owner: 'almost-taken', strength: 'exclusive' };
    matchSorted(dragOn(hit), [nearMiss], false, undefined, warn);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('exclusive claim by "almost-taken"');
  });
});

describe('per-kind claims', () => {
  const wheelOn = (affordance: unknown): InputEvent => ({
    kind: 'wheel', deltaX: 0, deltaY: 10, clientX: 0, clientY: 0,
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    affordance,
  } as unknown as InputEvent);

  const viewportZoom: ScopedBinding = {
    binding: { spec: { kind: 'wheel' }, actionId: 'viewport.zoom' },
    scope: 'ambient',
    ownerId: null,
  };

  it('a claim that lists only pointer does not bar a wheel binding', () => {
    const e = wheelOn({ kind: 'layer:weasel-hud', strength: 'exclusive', claimedKinds: ['pointer'] });
    const out = matchSorted(e, [viewportZoom], false, undefined, () => {});
    expect(out.map((m) => m.binding.actionId)).toEqual(['viewport.zoom']);
  });

  it('a claim that lists wheel bars a wheel binding that ignores the affordance', () => {
    const e = wheelOn({
      kind: 'layer:weasel-hud', strength: 'exclusive', claimedKinds: ['pointer', 'wheel'],
    });
    expect(matchSorted(e, [viewportZoom], false, undefined, () => {})).toEqual([]);
  });

  it('omitted claimedKinds bars every kind, as before', () => {
    const e = wheelOn({ kind: 'layer:weasel-hud', strength: 'exclusive' });
    expect(matchSorted(e, [viewportZoom], false, undefined, () => {})).toEqual([]);
  });

  it('a shared claim never bars, whatever it lists', () => {
    // @ts-expect-error Shared claims cannot declare gesture restrictions.
    const e = wheelOn({ kind: 'layer:weasel-hud', strength: 'shared', claimedKinds: ['wheel'] } satisfies AffordanceHit);
    const out = matchSorted(e, [viewportZoom], false, undefined, () => {});
    expect(out.map((m) => m.binding.actionId)).toEqual(['viewport.zoom']);
  });
});

describe('body predicates do not survive an exclusive claim', () => {
  const dblOn = (affordance: unknown): InputEvent => ({
    kind: 'doubleclick', x: 0, y: 0,
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    bodyTarget: 'selected-body',
    affordance,
  } as unknown as InputEvent);

  const enterPathEdit: ScopedBinding = {
    binding: { spec: { kind: 'doubleClick', target: { kindOf: isBody } }, actionId: 'enterPathEdit' },
    scope: 'ambient',
    ownerId: null,
  };

  it('targetConsultsAffordance is false for the kit body predicates', () => {
    expect(targetConsultsAffordance({ kindOf: isBody })).toBe(false);
    expect(targetConsultsAffordance({ kindOf: isSelectedBody })).toBe(false);
    expect(targetConsultsAffordance({ kindOf: isUnselectedBody })).toBe(false);
    expect(targetConsultsAffordance({ kindOf: isEmpty })).toBe(false);
  });

  it('stays true for a predicate that reads the hit', () => {
    expect(targetConsultsAffordance({ kindOf: isResizeHandle })).toBe(true);
  });

  it('takes the declaration and never guesses: an undeclared predicate does not read the hit', () => {
    const undeclared = (hit: unknown): boolean => hit != null;
    // @ts-expect-error a bare function declares nothing, so it is not a TargetPredicate
    expect(targetConsultsAffordance({ kindOf: undeclared })).toBe(false);
    expect(targetConsultsAffordance({ kindOf: hitPredicate(undeclared) })).toBe(true);
    expect(targetConsultsAffordance({ kindOf: bodyPredicate((body) => body === 'empty') })).toBe(false);
  });

  it('an isBody doubleClick binding is barred by a chrome claim', () => {
    const e = dblOn({
      kind: 'layer:weasel-hud', strength: 'exclusive',
      claimedKinds: ['pointer', 'doubleClick'],
    });
    expect(matchSorted(e, [enterPathEdit], false, undefined, () => {})).toEqual([]);
  });

  it('and still matches with no claim in play', () => {
    const out = matchSorted(dblOn(undefined), [enterPathEdit], false, undefined, () => {});
    expect(out.map((m) => m.binding.actionId)).toEqual(['enterPathEdit']);
  });
});
