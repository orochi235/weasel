import { describe, expect, it } from 'vitest';
import { heldModifiersOf, inputRouteOf } from '../index';
import { formatRoute, parseRoute } from './routeGrammar';
import { routeToSpec } from './routeToSpec';
import { matchSpec } from '../ui/match';
import type { InputEvent } from '../ui/inputEvent';

const NONE = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('inputRouteOf', () => {
  it('writes a key event as the route it matches, the command key as `mod`', () => {
    const e: InputEvent = { kind: 'key', key: 'z', ...NONE, metaKey: true, shiftKey: true };
    const route = inputRouteOf(e, true)!;
    expect(route).toMatchObject({ gesture: 'keyDown', modifiers: { mod: 'required', shift: 'required' } });
    expect(matchSpec(e, routeToSpec(route), true)).toBe(true);
  });

  it('names Ctrl on an Apple platform as itself, and as `mod` elsewhere', () => {
    expect(heldModifiersOf({ ...NONE, ctrlKey: true }, true)).toEqual({ ctrl: 'required' });
    expect(heldModifiersOf({ ...NONE, ctrlKey: true }, false)).toEqual({ mod: 'required' });
  });

  it('writes a held-back press as a drag of its button, over any target', () => {
    const e: InputEvent = { kind: 'pointerdown', pointerButton: 'secondary', ...NONE, altKey: true };
    expect(formatRoute(inputRouteOf(e, false)!)).toBe(formatRoute({
      phases: [{ channel: '*', phase: '*' }], gesture: 'drag', arg: 'secondary', target: '*', modifiers: { alt: 'required' },
    }));
  });

  it('answers null for an event that is no gesture', () => {
    expect(inputRouteOf({ kind: 'pointerup', ...NONE } as InputEvent, false)).toBeNull();
  });

  it('writes a trackpad pinch, a held key, a hover, and arriving content as the routes they match', () => {
    expect(formatRoute(inputRouteOf({ kind: 'pinch', scale: 1.1, rotation: 0, clientX: 0, clientY: 0, ...NONE }, false)!)).toBe('[*:*] pinch(out)');
    expect(formatRoute(inputRouteOf({ kind: 'keyHeld', key: ' ', phase: 'down', ...NONE }, false)!)).toBe('[*:*] keyHeld(Space)');
    expect(formatRoute(inputRouteOf({ kind: 'hover', x: 0, y: 0, held: true, ...NONE }, false)!)).toBe('[*:*] hover +held');
    expect(formatRoute(inputRouteOf({ kind: 'paste', items: [{ kind: 'string', mime: 'text/plain', text: 'x' }], ...NONE }, false)!))
      .toBe('[*:*] paste(text/plain)');
  });

  it('answers null for the end of a multi-touch gesture, a held key\'s release, and a carry\'s leave', () => {
    expect(inputRouteOf({ kind: 'multitouch', fingers: 2, end: 'commit', ...NONE }, false)).toBeNull();
    expect(inputRouteOf({ kind: 'keyHeld', key: ' ', phase: 'up', ...NONE }, false)).toBeNull();
    expect(inputRouteOf({ kind: 'carry', stage: 'leave', type: 'x', value: 0, x: 0, y: 0, clientX: 0, clientY: 0, ...NONE }, false)).toBeNull();
    expect(inputRouteOf({ kind: 'hover', x: 0, y: 0, off: true, crossed: true, from: {}, ...NONE }, false)).toBeNull();
  });

  it('hands each call a route of its own, so editing one leaves the next as it was', () => {
    const e: InputEvent = { kind: 'click', ...NONE };
    const first = inputRouteOf(e, false)!;
    (first.phases[0] as { phase: string }).phase = 'initial';
    expect(inputRouteOf(e, false)!.phases).toEqual([{ channel: '*', phase: '*' }]);
  });

  it('answers null for an eager press of a button other than the primary, which no route matches', () => {
    for (const pointerButton of ['secondary', 'middle'] as const) {
      expect(inputRouteOf({ kind: 'pointerdown', pointerButton, stage: 'press', ...NONE }, false)).toBeNull();
    }
    expect(formatRoute(inputRouteOf({ kind: 'pointerdown', stage: 'press', ...NONE }, false)!)).toBe('[*:*] pointerDown');
  });

  it('writes an eleven-finger touch or tap as a route that reads back and matches it', () => {
    for (const e of [
      { kind: 'multitouch', fingers: 11, ...NONE },
      { kind: 'multitouchtap', fingers: 11, ...NONE },
    ] as InputEvent[]) {
      const text = formatRoute(inputRouteOf(e, false)!);
      expect(text).toMatch(/\(11\)$/);
      const spec = routeToSpec(parseRoute(text));
      expect(spec).toMatchObject({ fingers: 11 });
      expect(matchSpec(e, spec, false)).toBe(true);
    }
  });
});
