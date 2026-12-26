/**
 * Property test of inputRouteOf's contract over events of every kind: `null` exactly when no untargeted route matches
 * the event, and otherwise a route whose spec, read back through the grammar, matches it.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { modifiers, runs, timeoutFor } from '../pbt.fixture';
import type { InputEvent } from '../ui/inputEvent';
import type { GestureSpec } from '../ui/spec';
import { matchSpec } from '../ui/match';
import { GESTURE_DESCRIPTORS, isKeyGesture } from './gestures';
import { inputRouteOf } from './inputRoute';
import { keyRouteName } from './keyRouteGrammar';
import { formatRoute, parseRoute } from './routeGrammar';
import { routeToSpec } from './routeToSpec';

const RUNS = 400;

const key = fc.constantFrom('a', 'Z', 'Escape', ' ', '*', '?', ')', '(', '\\', 'Enter', 'Shift', 'Control', 'Meta', 'Alt');
const mime = fc.constantFrom('text/plain', 'Image/PNG', 'text/plain; charset=utf-8', '', '*/*', 'a|b', 'x"y', 'app/(x)');
const items = fc.array(mime.map((m) => ({ kind: 'string' as const, mime: m, text: '' })), { maxLength: 3 });
const where = fc.constantFrom(undefined, {}, { bodyTarget: 'empty' as const });

const event: fc.Arbitrary<InputEvent> = fc.tuple(modifiers, fc.integer({ min: 0, max: 17 }), key, mime, items, where, fc.integer({ min: 0, max: 5 }))
  .map(([m, k, keyName, type, its, from, n]): InputEvent => {
    const pick = <T,>(xs: readonly T[]): T => xs[n % xs.length]!;
    switch (k) {
      case 0: return { kind: 'key', key: keyName, ...m };
      case 1: return { kind: 'keyHeld', key: keyName, phase: pick(['down', 'up'] as const), ...m };
      case 2: return { kind: 'wheel', deltaX: 0, deltaY: pick([-1, 0, 1]), clientX: 0, clientY: 0, ...m };
      case 3: return { kind: 'pinch', scale: pick([0.5, 1, 1.1]), rotation: 0, clientX: 0, clientY: 0, ...m };
      case 4: return { kind: 'pointerdown', pointerButton: pick([undefined, 'primary', 'middle', 'secondary'] as const), ...(n % 2 ? { stage: 'press' as const } : {}), ...m };
      case 5: return { kind: 'pointermove', x: 0, y: 0, ...m };
      case 6: return { kind: 'pointerup', x: 0, y: 0, ...m };
      case 7: return { kind: 'pointercancel', ...m };
      case 8: return { kind: 'click', ...m };
      case 9: return { kind: 'doubleclick', ...m };
      case 10: return { kind: 'contextmenu', ...m };
      case 11: return { kind: 'longpress', ...m };
      case 12: return {
        kind: 'hover', x: 0, y: 0, ...m, ...(from ? { from } : {}),
        ...(n & 1 ? { off: true, ...(n & 2 ? { crossed: true } : {}) } : n & 2 ? { held: true } : {}),
      };
      case 13: return { kind: 'multitouch', fingers: pick([2, 3, 5, 10, 11, 40]), ...(n % 3 === 0 ? {} : { end: pick(['commit', 'cancel'] as const) }), ...m };
      case 14: return { kind: 'multitouchtap', fingers: pick([2, 3, 5, 10, 11, 40]), ...m };
      case 15: return { kind: 'drop', items: its, ...m };
      case 16: return { kind: 'carry', stage: pick(['enter', 'move', 'drop', 'leave'] as const), type, value: null, x: 0, y: 0, clientX: 0, clientY: 0, ...m };
      default: return { kind: 'paste', items: its, ...m };
    }
  });

/** Every untargeted spec a route can write that could take `e`, any modifier allowed. */
function untargetedSpecs(e: InputEvent): GestureSpec[] {
  const keyArg = 'key' in e ? keyRouteName(e.key) : 'a';
  const out: GestureSpec[] = [];
  for (const d of GESTURE_DESCRIPTORS) {
    const args = !d.arg ? [undefined]
      : isKeyGesture(d.name) ? [keyArg]
        : d.arg.values === 'free' ? ['*']
          : d.arg.values === 'count' ? ['2', ...('fingers' in e ? [String(e.fingers)] : [])]
            : [...d.arg.values];
    for (const arg of args) {
      for (const held of d.name === 'hover' ? ['', ' ?held', ' +held'] : ['']) {
        const route = `[*:*] ${d.name}${arg === undefined ? '' : `(${arg})`} ?mod ?shift ?alt ?ctrl ?meta${held}`;
        try { out.push(routeToSpec(parseRoute(route))); } catch { /* a route no spec expresses */ }
      }
    }
  }
  return out;
}

describe('inputRouteOf', () => {
  it('answers null exactly when no untargeted route matches, and otherwise a route that matches', async () => {
    await fc.assert(fc.property(event, fc.boolean(), (e, apple) => {
      const route = inputRouteOf(e, apple);
      if (route === null) {
        for (const spec of untargetedSpecs(e)) expect(matchSpec(e, spec, apple), JSON.stringify(spec)).toBe(false);
        return;
      }
      expect(matchSpec(e, routeToSpec(route), apple)).toBe(true);
      expect(matchSpec(e, routeToSpec(parseRoute(formatRoute(route))), apple)).toBe(true);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 3));
});
