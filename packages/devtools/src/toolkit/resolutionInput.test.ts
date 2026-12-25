import { describe, it, expect } from 'vitest';
import { matchSpec, type GestureSpec } from '@weasel-js/gestures';
import {
  fingerCountsOf, gestureCarriesTarget, ingestTypesOf, isPredicateTarget, keyOptionsOf, synthesizeInput,
  RESOLUTION_BODY_TARGETS, RESOLUTION_GESTURES, type ResolutionGesture, type ResolutionInput,
} from './resolutionInput';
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

describe('every gesture kind', () => {
  // One spec per kind and the input that should reach it: a kind the picker can't synthesize fails here.
  const CASES: Record<ResolutionGesture, { spec: GestureSpec; input: Partial<ResolutionInput> }> = {
    click: { spec: { kind: 'click', target: 'empty' }, input: { target: 'empty' } },
    doubleClick: { spec: { kind: 'doubleClick', target: 'empty' }, input: { target: 'empty' } },
    pointerDown: { spec: { kind: 'pointerDown', target: 'empty' }, input: { target: 'empty' } },
    drag: { spec: { kind: 'drag', target: 'empty' }, input: { target: 'empty' } },
    longPress: { spec: { kind: 'longPress', target: 'affordance:anchor' }, input: { target: 'affordance:anchor' } },
    contextMenu: { spec: { kind: 'contextMenu', target: 'empty' }, input: { target: 'empty' } },
    hover: { spec: { kind: 'hover', target: 'affordance:anchor' }, input: { target: 'affordance:anchor' } },
    wheel: { spec: { kind: 'wheel', direction: 'up' }, input: { direction: 'up' } },
    pinch: { spec: { kind: 'pinch', direction: 'in' }, input: { pinch: 'in' } },
    carry: { spec: { kind: 'carry', types: ['image/*'], target: 'empty' }, input: { type: 'image/*', target: 'empty' } },
    key: { spec: { kind: 'key', key: 'k' }, input: { key: 'k' } },
    keyHeld: { spec: { kind: 'keyHeld', key: ' ' }, input: { key: ' ' } },
    multiTouch: { spec: { kind: 'multiTouch', fingers: 3 }, input: { fingers: 3 } },
    multiTouchTap: { spec: { kind: 'multiTouchTap', fingers: 2 }, input: { fingers: 2 } },
    drop: { spec: { kind: 'drop', types: ['text/uri-list'] }, input: { type: 'text/uri-list' } },
    paste: { spec: { kind: 'paste', types: ['image/png'] }, input: { type: 'image/png' } },
  };

  it('offers every spec kind', () => {
    expect([...RESOLUTION_GESTURES].sort()).toEqual(Object.keys(CASES).sort());
  });

  it.each(Object.entries(CASES))('synthesizes a %s the matcher takes', (gesture, { spec, input }) => {
    const e = synthesizeInput({ gesture: gesture as ResolutionGesture, target: 'empty', mods: {}, ...input });
    expect(matchSpec(e, spec, false)).toBe(true);
  });

  it('a hover leave comes off the picked target and is not a move over it', () => {
    const leave = synthesizeInput({ gesture: 'hover', target: 'affordance:anchor', mods: {}, motion: 'leave' });
    expect(matchSpec(leave, { kind: 'hover', motion: 'leave', target: 'affordance:anchor' }, false)).toBe(true);
    expect(matchSpec(leave, { kind: 'hover', target: 'affordance:anchor' }, false)).toBe(false);
  });

  it('a hover with a button held reaches only a binding that allows one', () => {
    const held = synthesizeInput({ gesture: 'hover', target: 'empty', mods: {}, held: true });
    expect(matchSpec(held, { kind: 'hover' }, false)).toBe(false);
    expect(matchSpec(held, { kind: 'hover', held: true }, false)).toBe(true);
    expect(matchSpec(held, { kind: 'hover', held: 'optional' }, false)).toBe(true);
  });

  it('a pinch scales the picked way', () => {
    const out = synthesizeInput({ gesture: 'pinch', target: 'empty', mods: {}, pinch: 'out' });
    expect(matchSpec(out, { kind: 'pinch', direction: 'out' }, false)).toBe(true);
    expect(matchSpec(out, { kind: 'pinch', direction: 'in' }, false)).toBe(false);
  });

  it('a touch with another finger count misses', () => {
    const e = synthesizeInput({ gesture: 'multiTouch', target: 'empty', mods: {}, fingers: 2 });
    expect(matchSpec(e, { kind: 'multiTouch', fingers: 3 }, false)).toBe(false);
  });

  it('applies the target picker only to gestures whose event carries a target', () => {
    for (const g of ['key', 'keyHeld', 'multiTouch', 'multiTouchTap', 'drop', 'paste'] as const) expect(gestureCarriesTarget(g)).toBe(false);
    for (const g of ['hover', 'longPress', 'pinch', 'carry', 'drag'] as const) expect(gestureCarriesTarget(g)).toBe(true);
  });

  it('offers the finger counts and types the bindings name', () => {
    const specs: GestureSpec[] = [{ kind: 'multiTouch', fingers: 3 }, { kind: 'multiTouchTap', fingers: 4 }, { kind: 'drop', types: ['image/*', 'text/plain'] }];
    expect(fingerCountsOf(specs, 'multiTouch')).toEqual([3]);
    expect(fingerCountsOf(specs, 'multiTouchTap')).toEqual([4]);
    expect(ingestTypesOf(specs, 'drop')).toEqual(['image/*', 'text/plain']);
    expect(ingestTypesOf(specs, 'paste')).toEqual(['text/plain']);
  });
});

describe('keyOptionsOf', () => {
  const keysOf = (specs: GestureSpec[], gesture: 'key' | 'keyHeld' = 'key') => keyOptionsOf(specs, gesture).map((o) => o.key);

  it('offers only the keys of the gesture asked for', () => {
    const specs: GestureSpec[] = [{ kind: 'key', key: 'a' }, { kind: 'keyHeld', key: 'h' }];
    expect(keysOf(specs, 'key')).toEqual(['a']);
    expect(keysOf(specs, 'keyHeld')).toEqual(['h']);
  });

  it('lists case variants of one key once, as the matcher folds case', () => {
    expect(keysOf([{ kind: 'key', key: 'z' }, { kind: 'key', key: 'Z' }, { kind: 'key', key: 'a' }])).toEqual(['a', 'z']);
  });

  it('presses the key a binding alias stands for, labelled as a route names it', () => {
    for (const [name, key, label] of [['Space', ' ', 'Space'], ['Esc', 'Escape', 'Escape']] as const) {
      const spec: GestureSpec = { kind: 'key', key: name };
      const [option] = keyOptionsOf([spec]);
      expect(option).toMatchObject({ key, label });
      expect(matchSpec(synthesizeInput({ gesture: 'key', target: 'empty', mods: {}, key: option!.key }), spec, false)).toBe(true);
    }
    // One option for an alias and the key it stands for.
    expect(keysOf([{ kind: 'key', key: 'Space' }, { kind: 'key', key: ' ' }])).toEqual([' ']);
  });

  it('presses a physical key a binding names by code, typing what that key types', () => {
    const byCode: GestureSpec = { kind: 'key', key: 'g', code: 'Digit3', mods: { shift: true } };
    const options = keyOptionsOf([byCode], 'key', true);
    const physical = options.find((o) => o.code === 'Digit3')!;
    expect(physical).toMatchObject({ label: 'Digit3', key: '#' });
    const e = synthesizeInput({ gesture: 'key', target: 'empty', mods: { shift: true }, key: physical.key, code: physical.code! });
    expect(e).toMatchObject({ key: '#', code: 'Digit3' });
    // Matched by its code, though its key is not the one the binding spells.
    expect(matchSpec(e, byCode, false)).toBe(true);
    expect(matchSpec(e, { kind: 'key', key: '3', mods: { shift: true } }, false)).toBe(false);
    expect(keyOptionsOf([byCode], 'key', false).find((o) => o.code === 'Digit3')!.key).toBe('3');
  });
});
