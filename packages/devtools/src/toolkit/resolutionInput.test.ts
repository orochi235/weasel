import { describe, it, expect } from 'vitest';
import { matchSpec, type GestureSpec } from '@weasel-js/gestures';
import { synthesizeInput, isPredicateTarget, keyNamesOf, RESOLUTION_GESTURES, RESOLUTION_BODY_TARGETS } from './resolutionInput';
import { hitPredicate } from '@weasel-js/core';

describe('synthesizeInput', () => {
  it('builds a drag-matching event with no modifiers held', () => {
    const e = synthesizeInput({ gesture: 'drag', target: 'empty', mods: {} });
    expect(e.altKey).toBe(false);
    expect(e.shiftKey).toBe(false);
    expect((e as { bodyTarget?: string }).bodyTarget).toBe('empty');
    expect((e as { affordance?: unknown }).affordance).toBeUndefined();
  });

  it('carries held modifiers onto the event', () => {
    const e = synthesizeInput({ gesture: 'click', target: 'empty', mods: { shift: true, alt: true } });
    expect(e.shiftKey).toBe(true);
    expect(e.altKey).toBe(true);
    expect(e.metaKey).toBe(false);
    expect(e.ctrlKey).toBe(false);
  });

  it('synthesizes a minimal AffordanceHit for a chrome target', () => {
    const e = synthesizeInput({ gesture: 'drag', target: 'affordance:rotate-handle', mods: {} });
    expect((e as { affordance?: { kind: string } }).affordance).toEqual({ kind: 'rotate-handle' });
    // bodyTarget is absent: the press landed on chrome, not on a body.
    expect((e as { bodyTarget?: string }).bodyTarget).toBeUndefined();
  });

  it('matches a double-click or context menu on a chrome target', () => {
    for (const gesture of ['doubleClick', 'contextMenu'] as const) {
      const e = synthesizeInput({ gesture, target: 'affordance:layer:a', mods: {} });
      expect(matchSpec(e, { kind: gesture, target: 'affordance:layer:a' } as GestureSpec, false)).toBe(true);
    }
  });

  it('sets a key for key gestures so the spec key matcher has something to compare', () => {
    const e = synthesizeInput({ gesture: 'key', target: 'empty', mods: {}, key: 'Escape' });
    expect(e.kind).toBe('key');
    expect((e as { key?: string }).key).toBe('Escape');
  });

  it('exposes the pickable gesture kinds and body targets', () => {
    expect(RESOLUTION_GESTURES).toContain('drag');
    expect(RESOLUTION_GESTURES).toContain('click');
    expect(RESOLUTION_BODY_TARGETS).toEqual(['empty', 'selected-body', 'unselected-body']);
  });

  it('sets bodyKind for a node-kind target so kind: specs resolve', () => {
    const e = synthesizeInput({ gesture: 'click', target: 'kind:text', mods: {} });
    expect((e as { bodyKind?: string }).bodyKind).toBe('text');
    expect(matchSpec(e, { kind: 'click', target: 'kind:text' } as GestureSpec, false)).toBe(true);
    expect(matchSpec(e, { kind: 'click', target: 'kind:rect' } as GestureSpec, false)).toBe(false);
  });

  it('a node-kind target lands on an unselected body by default', () => {
    const e = synthesizeInput({ gesture: 'click', target: 'kind:text', mods: {} });
    expect((e as { bodyTarget?: string }).bodyTarget).toBe('unselected-body');
    expect(matchSpec(e, { kind: 'click', target: 'kind:text:selected' } as GestureSpec, false)).toBe(false);
  });

  it('the :selected node-kind target lands on a selected body', () => {
    const e = synthesizeInput({ gesture: 'click', target: 'kind:text:selected', mods: {} });
    expect((e as { bodyTarget?: string }).bodyTarget).toBe('selected-body');
    expect((e as { bodyKind?: string }).bodyKind).toBe('text');
    expect(matchSpec(e, { kind: 'click', target: 'kind:text:selected' } as GestureSpec, false)).toBe(true);
  });

  it('a chrome target matches a literal affordance: spec, not only a predicate', () => {
    const e = synthesizeInput({ gesture: 'drag', target: 'affordance:rotate-handle', mods: {} });
    expect(matchSpec(e, { kind: 'drag', target: 'affordance:rotate-handle' } as GestureSpec, false)).toBe(true);
  });

  it('produces a drag event that the real matcher matches against a bare drag spec', () => {
    // This is the test that would have caught the fixture bug this task's
    // prompt warns about: a `drag` GestureSpec matches a `pointerdown`
    // InputEvent, not a `kind: 'drag'` event (there is no such arm).
    const e = synthesizeInput({ gesture: 'drag', target: 'empty', mods: {} });
    const spec: GestureSpec = { kind: 'drag' };
    expect(matchSpec(e, spec, false)).toBe(true);
  });

  it('makes a pointerDown press primary whatever button is picked, as only a primary press dispatches one', () => {
    const e = synthesizeInput({ gesture: 'pointerDown', target: 'empty', mods: {}, button: 'middle' });
    expect(matchSpec(e, { kind: 'pointerDown', target: 'empty' } as GestureSpec, false)).toBe(true);
  });

  it('gives a wheel its target, so a target-gated wheel binding can match', () => {
    const onEmpty = synthesizeInput({ gesture: 'wheel', target: 'empty', mods: {} });
    expect(matchSpec(onEmpty, { kind: 'wheel', target: 'empty' } as GestureSpec, false)).toBe(true);
    expect(matchSpec(onEmpty, { kind: 'wheel', target: 'affordance:hud' } as GestureSpec, false)).toBe(false);
    const onHud = synthesizeInput({ gesture: 'wheel', target: 'affordance:hud', mods: {} });
    expect(matchSpec(onHud, { kind: 'wheel', target: 'affordance:hud' } as GestureSpec, false)).toBe(true);
  });

  it('scrolls the way the picked wheel direction says, so a directional wheel binding can match', () => {
    const up: GestureSpec = { kind: 'wheel', direction: 'up' };
    const down: GestureSpec = { kind: 'wheel', direction: 'down' };
    const e = synthesizeInput({ gesture: 'wheel', target: 'empty', mods: {}, direction: 'up' });
    expect(matchSpec(e, up)).toBe(true);
    expect(matchSpec(e, down)).toBe(false);
    expect(matchSpec(synthesizeInput({ gesture: 'wheel', target: 'empty', mods: {} }), down)).toBe(true);
  });

  it('presses the picked button, so a middle-button drag binding can match', () => {
    const middle: GestureSpec = { kind: 'drag', button: 'middle' };
    const primary: GestureSpec = { kind: 'drag' };
    const e = synthesizeInput({ gesture: 'drag', target: 'empty', mods: {}, button: 'middle' });
    expect(matchSpec(e, middle)).toBe(true);
    expect(matchSpec(e, primary)).toBe(false);
    expect(matchSpec(synthesizeInput({ gesture: 'drag', target: 'empty', mods: {} }), primary)).toBe(true);
  });
});

describe('isPredicateTarget', () => {
  it('is true for a kindOf predicate', () => {
    expect(isPredicateTarget({ kind: 'drag', target: { kindOf: hitPredicate(() => true) } })).toBe(true);
  });

  it('is false for string targets and for no target', () => {
    expect(isPredicateTarget({ kind: 'drag', target: 'empty' })).toBe(false);
    expect(isPredicateTarget({ kind: 'drag' })).toBe(false);
  });
});

describe('keyNamesOf', () => {
  it('lists case variants of one key once, as the matcher folds case', () => {
    expect(keyNamesOf([{ kind: 'key', key: 'z' }, { kind: 'key', key: 'Z' }, { kind: 'key', key: 'a' }] as GestureSpec[])).toEqual(['a', 'z']);
  });
});
